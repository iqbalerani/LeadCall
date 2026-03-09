from __future__ import annotations

import asyncio
import base64
import logging
from collections.abc import Awaitable, Callable
from datetime import datetime, timezone
from typing import Any

from google import genai
from google.genai import types
from websockets.exceptions import ConnectionClosed, ConnectionClosedOK

from agent.conversation import build_opening_prompt, build_system_prompt
from agent.context_loader import LeadContext
from config import settings

logger = logging.getLogger(__name__)

_STREAM_END = object()
_STOP_STREAM = object()

_config_kwargs = {
    "response_modalities": ["AUDIO"],
    "speech_config": types.SpeechConfig(
        voice_config=types.VoiceConfig(
            prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name="Aoede")
        )
    ),
    "realtime_input_config": types.RealtimeInputConfig(
        automatic_activity_detection=types.AutomaticActivityDetection(
            disabled=False,
            prefix_padding_ms=180,
            silence_duration_ms=650,
        ),
        activity_handling=types.ActivityHandling.START_OF_ACTIVITY_INTERRUPTS,
        turn_coverage=types.TurnCoverage.TURN_INCLUDES_ONLY_ACTIVITY,
    ),
    "input_audio_transcription": types.AudioTranscriptionConfig(),
    "output_audio_transcription": types.AudioTranscriptionConfig(),
}

INPUT_AUDIO_CONFIG = types.LiveConnectConfig(**_config_kwargs)


class GeminiLiveSession:
    def __init__(self, lead_context: LeadContext, call_id: str):
        self.lead_context = lead_context
        self.call_id = call_id
        self.client = genai.Client(api_key=settings.gemini_api_key)
        self.session = None
        self.is_active = False
        self.transcript: list[dict[str, Any]] = []
        self._send_queue: asyncio.Queue[bytes | object] = asyncio.Queue()
        self._receive_callbacks: list[Callable[[str, dict[str, Any]], Awaitable[None]]] = []
        self._logged_first_inbound_audio = False
        self._logged_first_outbound_audio = False

    def on_receive(self, callback: Callable[[str, dict[str, Any]], Awaitable[None]]) -> None:
        self._receive_callbacks.append(callback)

    async def _notify(self, event_type: str, data: dict[str, Any]) -> None:
        for callback in self._receive_callbacks:
            await callback(event_type, data)

    async def start(self) -> None:
        try:
            if settings.gemini_mock_enabled:
                await self._run_mock_session()
                return
            if self.lead_context.demo_mode == "inbound":
                await self._run_inbound_two_phase_session()
                return
            config = INPUT_AUDIO_CONFIG.model_copy(deep=True)
            config.system_instruction = build_system_prompt(self.lead_context)
            async with self.client.aio.live.connect(
                model=settings.gemini_live_model,
                config=config,
            ) as session:
                self.session = session
                self.is_active = True
                logger.info("Gemini Live session opened for %s (%s)", self.call_id, self.lead_context.demo_mode)
                await self._send_opening_turn()
                await asyncio.gather(self._send_loop(), self._receive_loop())
        except ConnectionClosedOK:
            logger.info("Gemini Live session closed normally for %s", self.call_id)
        except ConnectionClosed as exc:
            logger.warning("Gemini Live connection closed for %s: %s", self.call_id, exc)
        except Exception as exc:
            logger.exception("Gemini Live connect failed for %s", self.call_id, exc_info=exc)
            if self.is_active:
                await self._run_mock_session()
        finally:
            self.is_active = False
            await self._notify("session_complete", {})

    async def _run_inbound_two_phase_session(self) -> None:
        greeting_config = INPUT_AUDIO_CONFIG.model_copy(deep=True)
        greeting_config.system_instruction = build_system_prompt(self.lead_context)

        async with self.client.aio.live.connect(
            model=settings.gemini_live_model,
            config=greeting_config,
        ) as greeting_session:
            self.session = greeting_session
            self.is_active = True
            logger.info("Gemini Live greeting phase opened for %s (%s)", self.call_id, self.lead_context.demo_mode)
            await self._send_opening_turn()
            await self._receive_until_turn_complete()

        if not self.is_active:
            return

        intake_config = INPUT_AUDIO_CONFIG.model_copy(deep=True)
        intake_config.system_instruction = _build_inbound_followup_instruction(self.lead_context)

        async with self.client.aio.live.connect(
            model=settings.gemini_live_model,
            config=intake_config,
        ) as intake_session:
            self.session = intake_session
            logger.info("Gemini Live intake phase opened for %s (%s)", self.call_id, self.lead_context.demo_mode)
            await self._run_turn_based_loop()

    async def _run_turn_based_loop(self) -> None:
        while self.is_active:
            sent_audio = await self._send_until_stream_end()
            if not sent_audio or not self.is_active:
                break
            await self._receive_until_turn_complete()

    async def _send_until_stream_end(self) -> bool:
        sent_audio = False
        while self.is_active:
            try:
                chunk = await asyncio.wait_for(self._send_queue.get(), timeout=1.0)
            except asyncio.TimeoutError:
                continue

            if chunk is _STOP_STREAM:
                return False

            if chunk is _STREAM_END:
                if sent_audio:
                    await self.session.send_realtime_input(audio_stream_end=True)
                    return True
                continue

            try:
                if not self._logged_first_inbound_audio:
                    logger.info("First inbound audio chunk sent for %s", self.call_id)
                    self._logged_first_inbound_audio = True
                await self.session.send_realtime_input(
                    audio={
                        "data": chunk,
                        "mime_type": "audio/pcm;rate=16000",
                    }
                )
                sent_audio = True
            except (ConnectionClosed, RuntimeError):
                return False
            except Exception as exc:
                logger.exception("Gemini send turn failed for %s", self.call_id, exc_info=exc)
                return False
        return False

    async def _send_loop(self) -> None:
        while self.is_active:
            try:
                chunk = await asyncio.wait_for(self._send_queue.get(), timeout=1.0)
            except asyncio.TimeoutError:
                continue
            if chunk is _STOP_STREAM:
                break
            if chunk is _STREAM_END:
                try:
                    await self.session.send_realtime_input(audio_stream_end=True)
                except (ConnectionClosed, RuntimeError):
                    break
                except Exception as exc:
                    logger.exception("Gemini stream-end send failed for %s", self.call_id, exc_info=exc)
                    break
                continue
            try:
                if not self._logged_first_inbound_audio:
                    logger.info("First inbound audio chunk sent for %s", self.call_id)
                    self._logged_first_inbound_audio = True
                await self.session.send_realtime_input(
                    audio={
                        "data": chunk,
                        "mime_type": "audio/pcm;rate=16000",
                    }
                )
            except (ConnectionClosed, RuntimeError):
                break
            except Exception as exc:
                logger.exception("Gemini send loop failed for %s", self.call_id, exc_info=exc)
                break

    async def _receive_loop(self) -> None:
        try:
            async for response in self.session.receive():
                if not self.is_active:
                    break
                await self._handle_response(response)
        except ConnectionClosedOK:
            logger.info("Gemini receive loop ended normally for %s", self.call_id)
        except ConnectionClosed as exc:
            logger.warning("Gemini receive loop closed for %s: %s", self.call_id, exc)

    async def _receive_until_turn_complete(self) -> None:
        try:
            async for response in self.session.receive():
                if not self.is_active:
                    break
                if await self._handle_response(response):
                    break
        except ConnectionClosedOK:
            logger.info("Gemini greeting phase ended normally for %s", self.call_id)
        except ConnectionClosed as exc:
            logger.warning("Gemini greeting phase closed for %s: %s", self.call_id, exc)

    async def _handle_response(self, response: Any) -> bool:
        server_content = getattr(response, "server_content", None)
        delivered_audio = False
        if getattr(response, "data", None):
            delivered_audio = await self._emit_agent_audio(response.data)
        if not server_content:
            return False

        model_turn = getattr(server_content, "model_turn", None)
        if model_turn and getattr(model_turn, "parts", None):
            for part in model_turn.parts:
                text = getattr(part, "text", None)
                if text and not getattr(part, "thought", False):
                    self._upsert_transcript_entry("agent", text)
                    await self._notify("transcript_update", {"speaker": "agent", "text": self.transcript[-1]["text"]})
                inline_data = getattr(part, "inline_data", None)
                if inline_data and getattr(inline_data, "data", None) and not delivered_audio:
                    await self._emit_agent_audio(inline_data.data)

        await self._record_transcription("agent", getattr(server_content, "output_transcription", None))
        await self._record_transcription("lead", getattr(server_content, "input_transcription", None))

        turn_complete = (
            getattr(server_content, "generation_complete", False)
            or getattr(server_content, "turn_complete", False)
        )
        if turn_complete:
            await self._notify("agent_turn_complete", {})
        return turn_complete

    async def _record_transcription(self, speaker: str, transcription: Any) -> None:
        text = getattr(transcription, "text", None)
        if not text:
            return
        merged_text = self._upsert_transcript_entry(speaker, text)
        await self._notify("transcript_update", {"speaker": speaker, "text": merged_text})

    def _upsert_transcript_entry(self, speaker: str, text: str) -> str:
        last_entry = self.transcript[-1] if self.transcript else None
        if last_entry and last_entry.get("speaker") == speaker:
            last_entry["text"] = _merge_transcript_text(last_entry["text"], text)
            last_entry["timestamp"] = datetime.now(timezone.utc).isoformat()
            return last_entry["text"]

        entry = {
            "speaker": speaker,
            "text": text.strip(),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
        self.transcript.append(entry)
        return entry["text"]

    async def _emit_agent_audio(self, audio_bytes: bytes) -> bool:
        if not audio_bytes:
            return False
        if not self._logged_first_outbound_audio:
            logger.info("First outbound audio chunk received for %s", self.call_id)
            self._logged_first_outbound_audio = True
        await self._notify(
            "agent_audio",
            {"data": base64.b64encode(audio_bytes).decode("utf-8")},
        )
        return True

    async def _send_opening_turn(self) -> None:
        """Kick off the call so the agent speaks first in inbound and outbound demos."""
        await self.session.send_client_content(
            turns=types.Content(
                role="user",
                parts=[types.Part(text=build_opening_prompt(self.lead_context))],
            ),
            turn_complete=True,
        )

    async def send_audio(self, audio_bytes: bytes) -> None:
        await self._send_queue.put(audio_bytes)

    async def send_audio_stream_end(self) -> None:
        await self._send_queue.put(_STREAM_END)

    async def stop(self) -> None:
        self.is_active = False
        await self._send_queue.put(_STOP_STREAM)
        if self.session:
            await self.session.close()

    async def _run_mock_session(self) -> None:
        self.is_active = True
        if self.lead_context.demo_mode == "inbound":
            scripted_turns = [
                ("agent", f"Thanks for calling {self.lead_context.business_name}. This is {self.lead_context.agent_name}. Who am I speaking with today?"),
                ("lead", "Hi, this is Ahmed Khan from Crescent Health. We need help handling inbound leads faster."),
                ("agent", "Happy to help, Ahmed. What is the best email and phone number for you?"),
                ("lead", "Use ahmed@crescenthealth.com and plus nine two three zero zero one two three four five six seven."),
                ("agent", "Perfect. What is your company looking for, and what should our team know before following up?"),
                ("lead", "We want an AI voice agent for our sales desk, and we would like a demo for our team next week."),
                ("agent", "Great. I have everything I need and our team will follow up shortly with the right next steps."),
            ]
        else:
            scripted_turns = [
                ("agent", f"Hi {self.lead_context.name}, this is {self.lead_context.agent_name} from {self.lead_context.business_name}. You recently asked about {self.lead_context.interest or 'our services'}. Do you have two minutes to chat?"),
                ("lead", "Yes, I have a minute. We need faster lead follow-up and a better qualification workflow."),
                ("agent", "Understood. What timeline are you working with, and how many people are on the sales team?"),
                ("lead", "We want to move this month, and we have a five person sales team with budget approved."),
                ("agent", "That sounds like a strong fit. I will recommend a follow-up meeting with the team and share the transcript summary."),
            ]
        for speaker, text in scripted_turns:
            if not self.is_active:
                break
            self._upsert_transcript_entry(speaker, text)
            if speaker == "agent":
                await self._notify("agent_audio", {"data": base64.b64encode(b"mock-audio").decode("utf-8")})
            await self._notify("transcript_update", {"speaker": speaker, "text": text})
            if speaker == "agent":
                await self._notify("agent_turn_complete", {})
            await asyncio.sleep(0.6)
        self.is_active = False


def _merge_transcript_text(existing: str, incoming: str) -> str:
    existing = existing.strip()
    incoming = incoming.strip()
    if not incoming:
        return existing
    if not existing:
        return incoming
    if incoming.startswith(existing):
        return incoming
    if existing.endswith(incoming):
        return existing
    if incoming.startswith(("'", ",", ".", "?", "!", ":", ";")):
        return f"{existing}{incoming}"
    return f"{existing} {incoming}"


def _build_inbound_followup_instruction(lead_context: LeadContext) -> str:
    return (
        f"{build_system_prompt(lead_context)}\n\n"
        "The opening greeting and self-introduction have already happened. "
        "The caller will respond next. Continue naturally from their answer without restarting the call."
    )

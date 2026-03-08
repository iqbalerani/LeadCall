from __future__ import annotations

import asyncio

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from starlette.websockets import WebSocketState

from agent.context_loader import load_inbound_demo_context, load_lead_context
from agent.gemini_live import GeminiLiveSession
from agent.lead_scorer import score_call
from agent.session_manager import active_sessions
from config import settings
from db.firestore import get_call_settings, get_lead, save_transcript, update_call_status
from utils.audio import decode_audio_chunk

router = APIRouter()


@router.websocket("/ws/call/{call_id}")
async def call_websocket(websocket: WebSocket, call_id: str):
    await websocket.accept()
    session: GeminiLiveSession | None = None
    gemini_task: asyncio.Task | None = None
    session_complete = asyncio.Event()
    client_disconnected = False
    resolved_status = "completed"

    try:
        init_message = await websocket.receive_json()
        if init_message.get("type") != "audio_start":
            await websocket.send_json({"type": "error", "message": "Expected audio_start"})
            return

        settings = await get_call_settings()
        mode = init_message.get("mode", "outbound")
        lead_id = init_message.get("lead_id", "")
        if mode == "inbound_demo":
            if not settings_module_has_valid_gemini_live():
                await websocket.send_json({
                    "type": "error",
                    "message": "Inbound live voice requires a valid GEMINI_API_KEY and MOCK_GEMINI_LIVE=false.",
                })
                return
            context = load_inbound_demo_context(settings)
        else:
            lead = await get_lead(lead_id)
            if not lead:
                await websocket.send_json({"type": "error", "message": "Lead not found"})
                return
            context = load_lead_context(lead, settings)

        session = GeminiLiveSession(context, call_id)
        active_sessions[call_id] = session

        async def on_gemini_event(event_type: str, data: dict):
            if event_type == "session_complete":
                session_complete.set()
                return
            if websocket.client_state != WebSocketState.CONNECTED:
                return
            try:
                await websocket.send_json({"type": event_type, **data})
            except (RuntimeError, WebSocketDisconnect):
                return

        session.on_receive(on_gemini_event)
        await update_call_status(call_id, "in_progress")
        await websocket.send_json({"type": "call_status", "status": "in_progress"})
        gemini_task = asyncio.create_task(session.start())

        loop = asyncio.get_running_loop()
        idle_deadline = loop.time() + 45

        while True:
            if session_complete.is_set() or gemini_task.done():
                if gemini_task.exception():
                    raise gemini_task.exception()
                break

            try:
                message = await asyncio.wait_for(websocket.receive_json(), timeout=1)
            except asyncio.TimeoutError:
                if session_complete.is_set() or gemini_task.done():
                    if gemini_task.exception():
                        raise gemini_task.exception()
                    break
                if loop.time() >= idle_deadline:
                    raise asyncio.TimeoutError
                continue

            idle_deadline = loop.time() + 45
            msg_type = message.get("type")
            if msg_type == "audio_chunk" and session:
                await session.send_audio(decode_audio_chunk(message["data"]))
            elif msg_type == "audio_stream_end" and session:
                await session.send_audio_stream_end()
            elif msg_type == "audio_end":
                break
    except asyncio.TimeoutError:
        resolved_status = "failed"
        try:
            await websocket.send_json({"type": "call_status", "status": "failed"})
        except (RuntimeError, WebSocketDisconnect):
            pass
    except WebSocketDisconnect:
        client_disconnected = True
    except Exception as exc:
        resolved_status = "failed"
        if not client_disconnected and websocket.client_state == WebSocketState.CONNECTED:
            try:
                await websocket.send_json({"type": "error", "message": str(exc) or "Call session failed."})
                await websocket.send_json({"type": "call_status", "status": "failed"})
            except (RuntimeError, WebSocketDisconnect):
                pass
    finally:
        if session:
            await session.stop()
            score_result = await score_call(session.transcript)
            await save_transcript(call_id, session.transcript, score_result)
            current_call = await update_call_status(call_id, resolved_status)
            if not client_disconnected and websocket.client_state == WebSocketState.CONNECTED:
                try:
                    await websocket.send_json(
                        {
                            "type": "lead_score",
                            "score": score_result.get("score", 0),
                            "reasoning": score_result.get("reasoning", ""),
                            "booking_made": score_result.get("booking_recommended", False),
                            "follow_up_notes": score_result.get("follow_up_notes", ""),
                        }
                    )
                    await websocket.send_json(
                        {
                            "type": "call_status",
                            "status": current_call.status if current_call else resolved_status,
                        }
                    )
                except (RuntimeError, WebSocketDisconnect):
                    pass
        if gemini_task:
            gemini_task.cancel()
        active_sessions.pop(call_id, None)


def settings_module_has_valid_gemini_live() -> bool:
    return settings.has_valid_gemini_live_config

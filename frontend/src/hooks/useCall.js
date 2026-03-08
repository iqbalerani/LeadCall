import { useRef, useState } from "react";
import { WS_BASE_URL } from "../config/constants";
import useStore from "../store/useStore";

const USER_SPEECH_RMS_THRESHOLD = 0.006;
const USER_SPEECH_SILENCE_MS = 1200;
const AGENT_TURN_FALLBACK_MS = 900;

export function useCall(callId) {
  const wsRef = useRef(null);
  const audioContextRef = useRef(null);
  const processorRef = useRef(null);
  const processorSinkRef = useRef(null);
  const sourceRef = useRef(null);
  const streamRef = useRef(null);
  const pendingMockSpeechRef = useRef(false);
  const inboundAudioTimeoutRef = useRef(null);
  const playbackCursorRef = useRef(0);
  const playbackMonitorRef = useRef(null);
  const listeningFallbackRef = useRef(null);
  const activePlaybackRef = useRef(0);
  const agentTurnCompleteRef = useRef(false);
  const micStreamingEnabledRef = useRef(false);
  const userSpeechActiveRef = useRef(false);
  const lastSpeechDetectedAtRef = useRef(0);
  const audioStreamEndedRef = useRef(false);
  const statusRef = useRef("idle");
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [isAgentSpeaking, setIsAgentSpeaking] = useState(false);
  const [hasAgentAudio, setHasAgentAudio] = useState(false);
  const { addTranscriptEntry, clearTranscript, setLeadScore, setCallStatus, setActiveCall } = useStore();

  async function startCall(leadIdOrOptions) {
    const options = typeof leadIdOrOptions === "object" ? leadIdOrOptions : { leadId: leadIdOrOptions };
    const leadId = options?.leadId || "";
    const mode = options?.mode || "outbound";
    const sessionCallId = options?.callId || callId;
    const allowMockSpeech = options?.allowMockSpeech ?? mode !== "inbound_demo";
    const requireLiveAudio = Boolean(options?.requireLiveAudio);
    if (!sessionCallId) return false;
    if (mode !== "inbound_demo" && !leadId) return false;
    if (wsRef.current?.readyState === WebSocket.OPEN) return true;

    try {
      setError("");
      setHasAgentAudio(false);
      setIsAgentSpeaking(false);
      clearInboundTimers();
      resetAudioFlowState();
      clearTranscript(sessionCallId);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = stream;
      const audioContext = new window.AudioContext();
      audioContextRef.current = audioContext;
      if (audioContext.state === "suspended") {
        await audioContext.resume();
      }
      const source = audioContext.createMediaStreamSource(stream);
      sourceRef.current = source;
      const processor = audioContext.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;
      const processorSink = audioContext.createGain();
      processorSink.gain.value = 0;
      processorSinkRef.current = processorSink;

      const socket = new WebSocket(`${WS_BASE_URL}/ws/call/${sessionCallId}`);
      wsRef.current = socket;

      socket.onopen = () => {
        updateLocalStatus("connecting");
        setActiveCall({ id: sessionCallId, leadId: leadId || null, mode, status: "connecting" });
        micStreamingEnabledRef.current = false;
        socket.send(JSON.stringify({ type: "audio_start", lead_id: leadId, call_id: sessionCallId, mode }));
        if (requireLiveAudio) {
          inboundAudioTimeoutRef.current = window.setTimeout(() => {
            setError("Connected, but the AI has not spoken yet. Verify the Live model, Gemini access, and backend logs.");
          }, 12000);
        }
      };

      socket.onmessage = async (event) => {
        const message = JSON.parse(event.data);
        if (message.type === "call_status") {
          updateLocalStatus(message.status);
          setCallStatus(sessionCallId, message.status);
          setActiveCall(
            message.status === "completed" || message.status === "failed"
              ? null
              : { id: sessionCallId, leadId: leadId || null, mode, status: message.status }
          );
        }
        if (message.type === "transcript_update") {
          addTranscriptEntry(sessionCallId, message);
          if (message.speaker === "agent" && pendingMockSpeechRef.current && allowMockSpeech) {
            speakMockAgent(message.text);
            pendingMockSpeechRef.current = false;
          }
        }
        if (message.type === "lead_score") {
          setLeadScore(sessionCallId, message);
        }
        if (message.type === "agent_audio") {
          markAgentAudio();
          if (message.data === window.btoa("mock-audio")) {
            if (!allowMockSpeech) {
              setError("Inbound live voice is unavailable. Provide a valid GEMINI_API_KEY to hear the AI.");
              return;
            }
            pendingMockSpeechRef.current = true;
          } else {
            await queueAgentAudio(message.data, audioContext);
          }
        }
        if (message.type === "agent_turn_complete") {
          agentTurnCompleteRef.current = true;
          scheduleListeningResume();
        }
        if (message.type === "error") {
          setError(message.message || "Call failed");
        }
      };

      socket.onerror = () => {
        setError("WebSocket connection failed.");
      };

      socket.onclose = () => {
        if (!["completed", "failed"].includes(statusRef.current)) {
          updateLocalStatus("ended");
        }
        setActiveCall(null);
        clearInboundTimers();
        resetAudioFlowState();
        releaseAudioResources();
        setIsAgentSpeaking(false);
      };

      processor.onaudioprocess = (event) => {
        if (socket.readyState !== WebSocket.OPEN || !micStreamingEnabledRef.current) return;
        const input = event.inputBuffer.getChannelData(0);
        const rms = getRmsLevel(input);
        const now = window.performance.now();
        const detectedSpeech = rms >= USER_SPEECH_RMS_THRESHOLD;

        if (detectedSpeech) {
          lastSpeechDetectedAtRef.current = now;
          userSpeechActiveRef.current = true;
          audioStreamEndedRef.current = false;
        } else if (userSpeechActiveRef.current && now - lastSpeechDetectedAtRef.current >= USER_SPEECH_SILENCE_MS) {
          userSpeechActiveRef.current = false;
          if (!audioStreamEndedRef.current) {
            socket.send(JSON.stringify({ type: "audio_stream_end" }));
            audioStreamEndedRef.current = true;
          }
        }

        const pcm = float32ToPCM16(
          resampleFloat32(input, audioContext.sampleRate, 16000)
        );
        socket.send(JSON.stringify({ type: "audio_chunk", data: arrayBufferToBase64(pcm) }));
      };

      source.connect(processor);
      processor.connect(processorSink);
      processorSink.connect(audioContext.destination);
      updateLocalStatus("in_progress");
      return true;
    } catch (caughtError) {
      updateLocalStatus("error");
      setError(caughtError?.message || "Microphone access failed.");
      return false;
    }
  }

  function endCall() {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "audio_end" }));
      wsRef.current.close();
    }
    releaseAudioResources();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    clearInboundTimers();
    resetAudioFlowState();
    updateLocalStatus("ended");
    setActiveCall(null);
    pendingMockSpeechRef.current = false;
    setIsAgentSpeaking(false);
  }

  function markAgentAudio() {
    setHasAgentAudio(true);
    setIsAgentSpeaking(true);
    if (
      wsRef.current?.readyState === WebSocket.OPEN &&
      userSpeechActiveRef.current &&
      !audioStreamEndedRef.current
    ) {
      wsRef.current.send(JSON.stringify({ type: "audio_stream_end" }));
      audioStreamEndedRef.current = true;
    }
    userSpeechActiveRef.current = false;
    micStreamingEnabledRef.current = false;
    agentTurnCompleteRef.current = false;
    scheduleListeningFallback();
    if (inboundAudioTimeoutRef.current) {
      window.clearTimeout(inboundAudioTimeoutRef.current);
      inboundAudioTimeoutRef.current = null;
    }
  }

  function clearInboundTimers() {
    if (inboundAudioTimeoutRef.current) {
      window.clearTimeout(inboundAudioTimeoutRef.current);
      inboundAudioTimeoutRef.current = null;
    }
    if (playbackMonitorRef.current) {
      window.clearTimeout(playbackMonitorRef.current);
      playbackMonitorRef.current = null;
    }
    if (listeningFallbackRef.current) {
      window.clearTimeout(listeningFallbackRef.current);
      listeningFallbackRef.current = null;
    }
  }

  function updateLocalStatus(nextStatus) {
    statusRef.current = nextStatus;
    setStatus(nextStatus);
  }

  function releaseAudioResources() {
    processorRef.current?.disconnect();
    processorRef.current = null;
    processorSinkRef.current?.disconnect();
    processorSinkRef.current = null;
    sourceRef.current?.disconnect();
    sourceRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    wsRef.current = null;
  }

  function resetAudioFlowState() {
    playbackCursorRef.current = 0;
    activePlaybackRef.current = 0;
    agentTurnCompleteRef.current = false;
    micStreamingEnabledRef.current = false;
    userSpeechActiveRef.current = false;
    lastSpeechDetectedAtRef.current = 0;
    audioStreamEndedRef.current = false;
    if (playbackMonitorRef.current) {
      window.clearTimeout(playbackMonitorRef.current);
      playbackMonitorRef.current = null;
    }
    if (listeningFallbackRef.current) {
      window.clearTimeout(listeningFallbackRef.current);
      listeningFallbackRef.current = null;
    }
  }

  function scheduleListeningResume() {
    if (!audioContextRef.current) return;
    if (playbackMonitorRef.current) {
      window.clearTimeout(playbackMonitorRef.current);
    }
    const remainingMs = Math.max(0, (playbackCursorRef.current - audioContextRef.current.currentTime) * 1000);
    playbackMonitorRef.current = window.setTimeout(() => {
      maybeResumeListening();
    }, remainingMs + 40);
  }

  function scheduleListeningFallback() {
    if (listeningFallbackRef.current) {
      window.clearTimeout(listeningFallbackRef.current);
    }
    listeningFallbackRef.current = window.setTimeout(() => {
      agentTurnCompleteRef.current = true;
      maybeResumeListening();
    }, AGENT_TURN_FALLBACK_MS);
  }

  function maybeResumeListening() {
    const audioContext = audioContextRef.current;
    if (!audioContext || !agentTurnCompleteRef.current) return;
    if (activePlaybackRef.current > 0) return;
    if (playbackCursorRef.current > audioContext.currentTime + 0.02) {
      scheduleListeningResume();
      return;
    }
    micStreamingEnabledRef.current = true;
    userSpeechActiveRef.current = false;
    lastSpeechDetectedAtRef.current = 0;
    audioStreamEndedRef.current = false;
    if (listeningFallbackRef.current) {
      window.clearTimeout(listeningFallbackRef.current);
      listeningFallbackRef.current = null;
    }
    setIsAgentSpeaking(false);
  }

  async function queueAgentAudio(base64Data, audioContext) {
    const binary = window.atob(base64Data);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    try {
      const audioBuffer = pcm16ToAudioBuffer(bytes.buffer, audioContext);
      const source = audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContext.destination);
      const now = audioContext.currentTime + 0.02;
      const startAt = Math.max(now, playbackCursorRef.current || now);
      activePlaybackRef.current += 1;
      playbackCursorRef.current = startAt + audioBuffer.duration;
      source.onended = () => {
        activePlaybackRef.current = Math.max(0, activePlaybackRef.current - 1);
        maybeResumeListening();
      };
      source.start(startAt);
      scheduleListeningResume();
    } catch {
      return;
    }
  }

  return { status, error, startCall, endCall, isAgentSpeaking, hasAgentAudio };
}

function float32ToPCM16(float32Array) {
  const buffer = new ArrayBuffer(float32Array.length * 2);
  const view = new DataView(buffer);
  for (let index = 0; index < float32Array.length; index += 1) {
    const sample = Math.max(-1, Math.min(1, float32Array[index]));
    view.setInt16(index * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  return buffer;
}

function resampleFloat32(input, inputSampleRate, targetSampleRate) {
  if (inputSampleRate === targetSampleRate) {
    return input;
  }

  const ratio = inputSampleRate / targetSampleRate;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(outputLength);

  for (let index = 0; index < outputLength; index += 1) {
    const start = Math.floor(index * ratio);
    const end = Math.min(input.length, Math.floor((index + 1) * ratio));
    let total = 0;
    let count = 0;

    for (let sourceIndex = start; sourceIndex < end; sourceIndex += 1) {
      total += input[sourceIndex];
      count += 1;
    }

    output[index] = count > 0 ? total / count : input[Math.min(start, input.length - 1)] || 0;
  }

  return output;
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return window.btoa(binary);
}

function getRmsLevel(input) {
  let total = 0;
  for (let index = 0; index < input.length; index += 1) {
    total += input[index] * input[index];
  }
  return Math.sqrt(total / input.length);
}

function pcm16ToAudioBuffer(buffer, audioContext, sampleRate = 24000) {
  const view = new DataView(buffer);
  const frameCount = Math.floor(view.byteLength / 2);
  const audioBuffer = audioContext.createBuffer(1, frameCount, sampleRate);
  const channel = audioBuffer.getChannelData(0);

  for (let index = 0; index < frameCount; index += 1) {
    channel[index] = view.getInt16(index * 2, true) / 0x8000;
  }

  return audioBuffer;
}

function speakMockAgent(text) {
  if (!("speechSynthesis" in window) || !text) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = 1;
  utterance.pitch = 1;
  utterance.volume = 1;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

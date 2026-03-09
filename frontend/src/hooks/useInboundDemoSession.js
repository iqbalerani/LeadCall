import { useRef, useState } from "react";
import {
  Behavior,
  FunctionResponseScheduling,
  GoogleGenAI,
  Modality,
} from "@google/genai";
import { API_BASE_URL } from "../config/constants";
import useStore from "../store/useStore";

const USER_SPEECH_RMS_THRESHOLD = 0.006;
const USER_SPEECH_SILENCE_MS = 1200;
const AGENT_TURN_FALLBACK_MS = 900;
const AUTO_COMPLETE_CLOSE_MS = 3200;

const EMPTY_CAPTURE = {
  name: "",
  phone: "",
  email: "",
  company: "",
  interest: "",
  need_summary: "",
  follow_up_notes: "",
  qualification_score: "",
};

export function useInboundDemoSession() {
  const sessionRef = useRef(null);
  const aiRef = useRef(null);
  const metadataRef = useRef(null);
  const activeSessionIdRef = useRef(null);
  const expectedCloseRef = useRef(null);
  const sessionSequenceRef = useRef(0);
  const transcriptRef = useRef([]);
  const captureRef = useRef({ ...EMPTY_CAPTURE });
  const audioContextRef = useRef(null);
  const processorRef = useRef(null);
  const processorSinkRef = useRef(null);
  const sourceRef = useRef(null);
  const streamRef = useRef(null);
  const playbackCursorRef = useRef(0);
  const playbackMonitorRef = useRef(null);
  const listeningFallbackRef = useRef(null);
  const activePlaybackRef = useRef(0);
  const completionTimeoutRef = useRef(null);
  const micStreamingEnabledRef = useRef(false);
  const userSpeechActiveRef = useRef(false);
  const lastSpeechDetectedAtRef = useRef(0);
  const audioStreamEndedRef = useRef(false);
  const completionStartedRef = useRef(false);
  const pendingAgentWrapRef = useRef(false);
  const phaseRef = useRef("idle");
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [isAgentSpeaking, setIsAgentSpeaking] = useState(false);
  const [hasAgentAudio, setHasAgentAudio] = useState(false);
  const {
    addTranscriptEntry,
    clearTranscript,
    setLeadScore,
    setCallStatus,
    setActiveCall,
    prependLead,
    prependCall,
  } = useStore();

  async function startCall(options) {
    if (!options?.callId || !options?.authToken || !options?.liveModel) {
      return false;
    }

    try {
      setError("");
      setStatus("connecting");
      setHasAgentAudio(false);
      setIsAgentSpeaking(false);
      metadataRef.current = options;
      transcriptRef.current = [];
      captureRef.current = { ...EMPTY_CAPTURE };
      completionStartedRef.current = false;
      pendingAgentWrapRef.current = false;
      phaseRef.current = "live";
      clearTimers();
      resetAudioFlowState();
      clearTranscript(options.callId);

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

      processor.onaudioprocess = (event) => {
        if (!sessionRef.current || phaseRef.current !== "live" || !micStreamingEnabledRef.current) {
          return;
        }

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
            sessionRef.current.sendRealtimeInput({ audioStreamEnd: true });
            audioStreamEndedRef.current = true;
          }
        }

        const pcm = float32ToPCM16(resampleFloat32(input, audioContext.sampleRate, 16000));
        sessionRef.current.sendRealtimeInput({
          audio: {
            data: arrayBufferToBase64(pcm),
            mimeType: "audio/pcm;rate=16000",
          },
        });
      };

      source.connect(processor);
      processor.connect(processorSink);
      processorSink.connect(audioContext.destination);

      aiRef.current = new GoogleGenAI({
        apiKey: options.authToken,
        httpOptions: {
          apiVersion: "v1alpha",
        },
      });

      setActiveCall({ id: options.callId, leadId: null, mode: "inbound_demo", status: "connecting" });
      await openLiveSession();
      triggerInitialGreetingTurn();
      setStatus("in_progress");
      return true;
    } catch (caughtError) {
      await failSession(caughtError?.message || "Unable to start the inbound live session.");
      return false;
    }
  }

  async function endCall() {
    pendingAgentWrapRef.current = false;
    completionStartedRef.current = false;
    await closeActiveSession();
    releaseAudioResources();
    clearTimers();
    resetAudioFlowState();
    setStatus("ended");
    setActiveCall(null);
    setIsAgentSpeaking(false);
  }

  async function openLiveSession() {
    const metadata = metadataRef.current;
    const sessionId = ++sessionSequenceRef.current;
    const session = await aiRef.current.live.connect({
      model: metadata.liveModel,
      config: buildInboundConfig(metadata),
      callbacks: buildCallbacks("live", sessionId),
    });
    sessionRef.current = session;
    activeSessionIdRef.current = sessionId;
    setStatus("in_progress");
    setActiveCall({ id: metadata.callId, leadId: null, mode: "inbound_demo", status: "in_progress" });
  }

  function triggerInitialGreetingTurn() {
    if (!sessionRef.current) {
      return;
    }
    sessionRef.current.sendRealtimeInput({
      audio: createSilentAudioChunk(320),
    });
    sessionRef.current.sendRealtimeInput({ audioStreamEnd: true });
  }

  function buildCallbacks(phase, sessionId) {
    return {
      onmessage: (message) => {
        void handleMessage(message, phase);
      },
      onerror: (event) => {
        console.error("Inbound Gemini session error", {
          phase,
          sessionId,
          message: event?.message,
        });
        void failSession(event?.message || "Gemini live session failed.");
      },
      onclose: (event) => {
        if (expectedCloseRef.current?.sessionId === sessionId) {
          expectedCloseRef.current?.resolve?.();
          expectedCloseRef.current = null;
          return;
        }
        console.warn("Inbound Gemini session closed unexpectedly", {
          phase,
          sessionId,
          code: event?.code,
          reason: event?.reason,
          wasClean: event?.wasClean,
        });
        if (!completionStartedRef.current) {
          void failSession("The live session closed before the intake completed.");
        }
      },
    };
  }

  async function handleMessage(message, phase) {
    if (message.serverContent?.interrupted) {
      clearPlaybackQueue();
    }

    if (message.serverContent?.outputTranscription?.text) {
      appendTranscript("agent", message.serverContent.outputTranscription.text);
    } else if (message.text) {
      appendTranscript("agent", message.text);
    }

    if (message.serverContent?.inputAudioTranscription?.text) {
      appendTranscript("lead", message.serverContent.inputAudioTranscription.text);
    } else if (message.serverContent?.inputTranscription?.text) {
      appendTranscript("lead", message.serverContent.inputTranscription.text);
    }

    if (message.data) {
      markAgentAudio();
      await queueAgentAudio(message.data);
    }

    if (message.toolCall?.functionCalls?.length) {
      await handleToolCalls(message.toolCall.functionCalls);
    }

    if (message.serverContent?.turnComplete) {
      if (pendingAgentWrapRef.current) {
        scheduleCompletionClose();
      } else {
        scheduleListeningResume();
      }
    }
  }

  async function handleToolCalls(functionCalls) {
    const responses = [];

    for (const call of functionCalls) {
      const args = normalizeCapture(call.args || {});
      if (call.name === "update_inbound_capture") {
        const nextCapture = mergeCapture(captureRef.current, args);
        captureRef.current = nextCapture;
        metadataRef.current?.onCapture?.(nextCapture);
        responses.push({
          id: call.id,
          name: call.name,
          response: { output: { status: "updated" } },
          scheduling: FunctionResponseScheduling.SILENT,
          willContinue: false,
        });
      }

      if (call.name === "complete_inbound_capture") {
        const nextCapture = mergeCapture(captureRef.current, args);
        captureRef.current = nextCapture;
        metadataRef.current?.onCapture?.(nextCapture);

        if (completionStartedRef.current) {
          responses.push({
            id: call.id,
            name: call.name,
            response: { output: { status: "already_saved" } },
            scheduling: FunctionResponseScheduling.SILENT,
          });
          continue;
        }

        completionStartedRef.current = true;
        try {
          const completion = await persistCompletion(nextCapture);
          const resolvedScore = {
            score: completion.score ?? completion.lead_capture?.qualification_score ?? 0,
            reasoning: completion.reasoning ?? "",
            follow_up_notes: completion.follow_up_notes ?? "",
          };

          setLeadScore(metadataRef.current.callId, resolvedScore);
          setCallStatus(metadataRef.current.callId, completion.status);
          setActiveCall(null);
          prependLead(completion.lead);
          prependCall(completion.call);
          metadataRef.current?.onComplete?.(completion);
          pendingAgentWrapRef.current = true;

          responses.push({
            id: call.id,
            name: call.name,
            response: {
              output: {
                status: "saved",
                lead_id: completion.lead?.id,
                follow_up_notes: completion.follow_up_notes ?? "",
              },
            },
            scheduling: FunctionResponseScheduling.WHEN_IDLE,
          });
        } catch (caughtError) {
          completionStartedRef.current = false;
          responses.push({
            id: call.id,
            name: call.name,
            response: {
              error: {
                message: caughtError?.message || "Unable to save the captured lead.",
              },
            },
            scheduling: FunctionResponseScheduling.INTERRUPT,
          });
        }
      }
    }

    if (responses.length > 0 && sessionRef.current) {
      sessionRef.current.sendToolResponse({
        functionResponses: responses,
      });
    }
  }

  async function persistCompletion(capture) {
    const response = await fetch(`${API_BASE_URL}/api/demo/inbound-call/${metadataRef.current.callId}/complete`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        transcript: transcriptRef.current,
        capture,
        completion_reason: "ai_completed",
      }),
    });
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.detail || "Unable to save the inbound lead.");
    }
    return payload;
  }

  function appendTranscript(speaker, text) {
    const entry = {
      speaker,
      text: text?.trim() || "",
      timestamp: new Date().toISOString(),
    };
    if (!entry.text) {
      return;
    }

    const current = [...transcriptRef.current];
    const previous = current[current.length - 1];
    if (previous && previous.speaker === speaker) {
      previous.text = mergeTranscriptText(previous.text, entry.text);
      previous.timestamp = entry.timestamp;
      transcriptRef.current = current;
      addTranscriptEntry(metadataRef.current.callId, {
        speaker,
        text: previous.text,
      });
      return;
    }

    current.push(entry);
    transcriptRef.current = current;
    addTranscriptEntry(metadataRef.current.callId, entry);
  }

  function markAgentAudio() {
    setHasAgentAudio(true);
    setIsAgentSpeaking(true);
    userSpeechActiveRef.current = false;
    micStreamingEnabledRef.current = false;
    audioStreamEndedRef.current = false;
    clearListeningTimers();
  }

  function scheduleListeningResume() {
    if (!audioContextRef.current || phaseRef.current !== "live") {
      return;
    }
    if (playbackMonitorRef.current) {
      window.clearTimeout(playbackMonitorRef.current);
    }
    const remainingMs = Math.max(0, (playbackCursorRef.current - audioContextRef.current.currentTime) * 1000);
    playbackMonitorRef.current = window.setTimeout(() => {
      maybeResumeListening();
    }, remainingMs + 40);
  }

  function scheduleListeningFallback(callback = maybeResumeListening) {
    if (listeningFallbackRef.current) {
      window.clearTimeout(listeningFallbackRef.current);
    }
    listeningFallbackRef.current = window.setTimeout(() => {
      callback();
    }, AGENT_TURN_FALLBACK_MS);
  }

  function maybeResumeListening() {
    const audioContext = audioContextRef.current;
    if (!audioContext || phaseRef.current !== "live") {
      return;
    }
    if (activePlaybackRef.current > 0) {
      scheduleListeningResume();
      return;
    }
    if (playbackCursorRef.current > audioContext.currentTime + 0.02) {
      scheduleListeningResume();
      return;
    }
    micStreamingEnabledRef.current = true;
    userSpeechActiveRef.current = false;
    lastSpeechDetectedAtRef.current = 0;
    audioStreamEndedRef.current = false;
    setIsAgentSpeaking(false);
  }

  function scheduleCompletionClose() {
    if (completionTimeoutRef.current) {
      window.clearTimeout(completionTimeoutRef.current);
    }
    completionTimeoutRef.current = window.setTimeout(() => {
      void finalizeCompletedSession();
    }, AUTO_COMPLETE_CLOSE_MS);
  }

  async function finalizeCompletedSession() {
    pendingAgentWrapRef.current = false;
    await closeActiveSession();
    releaseAudioResources();
    clearTimers();
    resetAudioFlowState();
    setStatus("completed");
    setIsAgentSpeaking(false);
  }

  async function failSession(message) {
    await closeActiveSession();
    releaseAudioResources();
    clearTimers();
    resetAudioFlowState();
    setError(message);
    setStatus("failed");
    if (metadataRef.current?.callId) {
      setCallStatus(metadataRef.current.callId, "failed");
    }
    setActiveCall(null);
    setIsAgentSpeaking(false);
  }

  async function closeActiveSession() {
    if (!sessionRef.current) {
      return;
    }
    const activeSession = sessionRef.current;
    const activeSessionId = activeSessionIdRef.current;
    let expectedClosePromise = Promise.resolve();

    if (activeSessionId !== null) {
      expectedClosePromise = new Promise((resolve) => {
        expectedCloseRef.current = { sessionId: activeSessionId, resolve };
      });
    }

    sessionRef.current = null;
    activeSessionIdRef.current = null;
    activeSession.close();
    await Promise.race([expectedClosePromise, waitFor(1000)]);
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
    aiRef.current = null;
    metadataRef.current = null;
    sessionRef.current = null;
    activeSessionIdRef.current = null;
    expectedCloseRef.current = null;
    phaseRef.current = "idle";
  }

  function clearTimers() {
    clearListeningTimers();
    if (completionTimeoutRef.current) {
      window.clearTimeout(completionTimeoutRef.current);
      completionTimeoutRef.current = null;
    }
  }

  function clearListeningTimers() {
    if (playbackMonitorRef.current) {
      window.clearTimeout(playbackMonitorRef.current);
      playbackMonitorRef.current = null;
    }
    if (listeningFallbackRef.current) {
      window.clearTimeout(listeningFallbackRef.current);
      listeningFallbackRef.current = null;
    }
  }

  function resetAudioFlowState() {
    playbackCursorRef.current = 0;
    activePlaybackRef.current = 0;
    micStreamingEnabledRef.current = false;
    userSpeechActiveRef.current = false;
    lastSpeechDetectedAtRef.current = 0;
    audioStreamEndedRef.current = false;
  }

  function clearPlaybackQueue() {
    playbackCursorRef.current = audioContextRef.current?.currentTime || 0;
    activePlaybackRef.current = 0;
    setIsAgentSpeaking(false);
  }

  async function queueAgentAudio(base64Data) {
    const audioContext = audioContextRef.current;
    if (!audioContext) {
      return;
    }
    const audioBuffer = pcm16ToAudioBuffer(base64ToArrayBuffer(base64Data), audioContext);
    const source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContext.destination);
    const now = audioContext.currentTime + 0.02;
    const startAt = Math.max(now, playbackCursorRef.current || now);
    activePlaybackRef.current += 1;
    playbackCursorRef.current = startAt + audioBuffer.duration;
    source.onended = () => {
      activePlaybackRef.current = Math.max(0, activePlaybackRef.current - 1);
      if (pendingAgentWrapRef.current) {
        scheduleCompletionClose();
        return;
      }
      maybeResumeListening();
    };
    source.start(startAt);
    if (phaseRef.current === "live") {
      scheduleListeningResume();
    }
  }

  return {
    status,
    error,
    startCall,
    endCall,
    isAgentSpeaking,
    hasAgentAudio,
  };
}

function buildInboundConfig({ businessName, agentName, agentVoice }) {
  return {
    responseModalities: [Modality.AUDIO],
    speechConfig: {
      voiceConfig: {
        prebuiltVoiceConfig: {
          voiceName: agentVoice,
        },
      },
    },
    outputAudioTranscription: {},
    thinkingConfig: {
      thinkingBudget: 0,
    },
    inputAudioTranscription: {},
    systemInstruction: `You are ${agentName}, the warm inbound AI intake specialist for ${businessName}.

This is a live inbound phone call. Start the conversation yourself with a warm greeting, introduce yourself, and ask who is calling.

Your job is to:
- capture the caller's full name
- capture a phone number or email address
- capture the company name if they share it
- capture what they are interested in
- capture a short summary of the problem they want solved

Behavior rules:
- sound human, brief, and calm
- ask one question at a time
- confirm important details back to the caller
- start speaking first after the first silent caller turn arrives
- use update_inbound_capture silently whenever you learn or refine a field
- call complete_inbound_capture as soon as you have the caller's name, one contact method, and a useful need summary
- after complete_inbound_capture succeeds, tell the caller the team will follow up shortly and end politely`,
    tools: [
      {
        functionDeclarations: [
          {
            name: "update_inbound_capture",
            description: "Silently updates the marketing lead card with any caller details learned so far.",
            behavior: Behavior.NON_BLOCKING,
            parametersJsonSchema: {
              type: "object",
              properties: {
                name: { type: "string" },
                phone: { type: "string" },
                email: { type: "string" },
                company: { type: "string" },
                interest: { type: "string" },
                need_summary: { type: "string" },
                follow_up_notes: { type: "string" },
                qualification_score: { type: "number" },
              },
              additionalProperties: false,
            },
          },
          {
            name: "complete_inbound_capture",
            description: "Saves the completed inbound lead once the key contact details and need summary are captured.",
            parametersJsonSchema: {
              type: "object",
              properties: {
                name: { type: "string" },
                phone: { type: "string" },
                email: { type: "string" },
                company: { type: "string" },
                interest: { type: "string" },
                need_summary: { type: "string" },
                follow_up_notes: { type: "string" },
                qualification_score: { type: "number" },
              },
              required: ["name", "need_summary"],
              additionalProperties: false,
            },
          },
        ],
      },
    ],
  };
}

function createSilentAudioChunk(durationMs, sampleRate = 16000) {
  const frameCount = Math.max(1, Math.round((sampleRate * durationMs) / 1000));
  return {
    data: arrayBufferToBase64(new ArrayBuffer(frameCount * 2)),
    mimeType: `audio/pcm;rate=${sampleRate}`,
  };
}

function mergeCapture(current, update) {
  return {
    ...current,
    ...Object.fromEntries(
      Object.entries(update).filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== "")
    ),
  };
}

function normalizeCapture(args) {
  return {
    name: typeof args.name === "string" ? args.name : "",
    phone: typeof args.phone === "string" ? args.phone : "",
    email: typeof args.email === "string" ? args.email : "",
    company: typeof args.company === "string" ? args.company : "",
    interest: typeof args.interest === "string" ? args.interest : "",
    need_summary: typeof args.need_summary === "string" ? args.need_summary : "",
    follow_up_notes: typeof args.follow_up_notes === "string" ? args.follow_up_notes : "",
    qualification_score:
      typeof args.qualification_score === "number" ? Math.round(args.qualification_score) : "",
  };
}

function mergeTranscriptText(existing, incoming) {
  const current = (existing || "").trim();
  const next = (incoming || "").trim();

  if (!next) return current;
  if (!current) return next;
  if (next.startsWith(current)) return next;
  if (current.endsWith(next)) return current;
  if (next.startsWith("'") || next.startsWith(",") || next.startsWith(".") || next.startsWith("?") || next.startsWith("!")) {
    return `${current}${next}`;
  }
  return `${current} ${next}`;
}

function waitFor(durationMs) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, durationMs);
  });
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

function base64ToArrayBuffer(base64Data) {
  const binary = window.atob(base64Data);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return bytes.buffer;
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

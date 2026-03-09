import { useEffect, useRef, useState } from "react";
import { Mic, PhoneCall, PhoneOff, Sparkles, Waves } from "lucide-react";
import { API_BASE_URL, DEMO_API_KEY } from "../config/constants";
import CallTranscript from "../components/calls/CallTranscript";
import DemoLeadForm from "../components/forms/DemoLeadForm";
import Button from "../components/shared/Button";
import { useCall } from "../hooks/useCall";
import useStore from "../store/useStore";

const EMPTY_TRANSCRIPT = [];
const FALLBACK_DEMO_SCORE = {
  score: 82,
  reasoning: "Strong buying intent, confirmed budget, and a near-term timeline.",
  booking_made: true,
  follow_up_notes: "Lead is ready for a fast human follow-up call.",
};

const EMPTY_CAPTURE = {
  name: "",
  phone: "",
  email: "",
  company: "",
  interest: "",
  need_summary: "",
  qualification_score: "",
  follow_up_notes: "",
};

export default function DemoPage() {
  const lastInboundExtractionRef = useRef("");
  const lastAutoSaveSignatureRef = useRef("");
  const [demoMode, setDemoMode] = useState("outbound");
  const [leadId, setLeadId] = useState("");
  const [callId, setCallId] = useState("");
  const [countdown, setCountdown] = useState(60);
  const [submitting, setSubmitting] = useState(false);
  const [initiatingCall, setInitiatingCall] = useState(false);
  const [finalizingCall, setFinalizingCall] = useState(false);
  const [autoStartAttempted, setAutoStartAttempted] = useState(false);
  const [taskEnqueued, setTaskEnqueued] = useState(false);
  const [pageError, setPageError] = useState("");
  const [pendingStart, setPendingStart] = useState(null);
  const [inboundStage, setInboundStage] = useState("idle");
  const [inboundCapture, setInboundCapture] = useState(EMPTY_CAPTURE);
  const [savedLead, setSavedLead] = useState(null);
  const transcriptsByCall = useStore((state) => state.transcripts);
  const transcripts = transcriptsByCall[callId] ?? EMPTY_TRANSCRIPT;
  const leadScore = useStore((state) => state.leadScores[callId]);
  const setLeadScore = useStore((state) => state.setLeadScore);
  const setCallStatus = useStore((state) => state.setCallStatus);
  const appSettings = useStore((state) => state.settings);
  const { status, error, startCall, endCall, isAgentSpeaking, hasAgentAudio } = useCall(callId);

  useEffect(() => {
    if (demoMode !== "outbound") return undefined;
    if (!leadId || countdown <= 0 || callId) return undefined;
    const timer = window.setInterval(() => {
      setCountdown((current) => current - 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [demoMode, leadId, countdown, callId]);

  useEffect(() => {
    async function initiate() {
      if (demoMode !== "outbound") return;
      if (!leadId || countdown > 0 || callId || initiatingCall) return;
      await initiateOutboundCall();
    }
    initiate();
  }, [demoMode, leadId, countdown, callId, initiatingCall]);

  useEffect(() => {
    if (!callId || !pendingStart || autoStartAttempted) return;
    const nextStart = pendingStart;
    setAutoStartAttempted(true);
    setPendingStart(null);
    void startCall(nextStart);
  }, [callId, pendingStart, autoStartAttempted, startCall]);

  useEffect(() => {
    if (demoMode !== "inbound" || !callId) return;

    if (status === "connecting" || (status === "in_progress" && !hasAgentAudio)) {
      setInboundStage((current) => (current === "saved" ? current : "connecting"));
      return;
    }

    if (status === "in_progress") {
      setInboundStage((current) => (current === "saved" ? current : "active"));
      return;
    }

    if (status === "failed") {
      setInboundStage((current) => (current === "saved" ? current : "ringing"));
    }
  }, [demoMode, callId, status, hasAgentAudio]);

  useEffect(() => {
    if (demoMode !== "inbound" || !callId || inboundStage === "saved" || finalizingCall) {
      return undefined;
    }
    const leadTranscript = transcripts
      .filter((entry) => entry.speaker === "lead")
      .map((entry) => entry.text)
      .join(" ")
      .trim();
    if (leadTranscript.length < 24 || leadTranscript === lastInboundExtractionRef.current) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      void syncInboundCapture(leadTranscript, transcripts);
    }, 900);

    return () => window.clearTimeout(timer);
  }, [demoMode, callId, inboundStage, transcripts, finalizingCall]);

  useEffect(() => {
    if (demoMode !== "inbound" || inboundStage !== "active" || !callId || finalizingCall) {
      return undefined;
    }
    const leadTranscript = transcripts
      .filter((entry) => entry.speaker === "lead")
      .map((entry) => entry.text)
      .join(" ")
      .trim();
    if (!isCaptureComplete(inboundCapture) || leadTranscript.length < 80) {
      return undefined;
    }

    const signature = [
      inboundCapture.name,
      inboundCapture.phone,
      inboundCapture.email,
      inboundCapture.need_summary,
      leadTranscript.length,
    ].join("|");
    if (signature === lastAutoSaveSignatureRef.current) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      lastAutoSaveSignatureRef.current = signature;
      void finalizeInboundCall("ai_completed");
    }, 1800);

    return () => window.clearTimeout(timer);
  }, [demoMode, inboundStage, callId, inboundCapture, transcripts, finalizingCall]);

  useEffect(() => {
    if (demoMode !== "outbound") return undefined;
    if (!callId || status !== "in_progress" || leadScore || finalizingCall) return undefined;
    if (transcripts.length < 5) return undefined;

    const timer = window.setTimeout(() => {
      finalizeOutboundCall();
    }, 3000);

    return () => window.clearTimeout(timer);
  }, [demoMode, callId, status, transcripts, leadScore, finalizingCall]);

  async function initiateOutboundCall() {
    if (!leadId || callId || initiatingCall) return;
    setInitiatingCall(true);
    setPageError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/calls/initiate/${leadId}`, {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Unable to initiate the call.");
      }
      setCallId(data.call_id);
      setCountdown(0);
      setPendingStart({ leadId, mode: "outbound" });
      setAutoStartAttempted(false);
    } catch (caughtError) {
      setPageError(caughtError?.message || "Unable to initiate the call.");
    } finally {
      setInitiatingCall(false);
    }
  }

  async function handleOutboundSubmit(form) {
    setSubmitting(true);
    setPageError("");
    resetSessionState();
    setCountdown(60);
    try {
      const response = await fetch(`${API_BASE_URL}/api/leads`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-demo-api-key": DEMO_API_KEY,
        },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Unable to create the lead.");
      }
      setLeadId(data.id);
      setTaskEnqueued(Boolean(data.task_enqueued));
      setCountdown(data.call_scheduled_in_seconds ?? 60);
    } catch (caughtError) {
      setPageError(caughtError?.message || "Unable to create the lead.");
    } finally {
      setSubmitting(false);
    }
  }

  async function finalizeOutboundCall() {
    if (!callId || finalizingCall) return;
    setFinalizingCall(true);
    try {
      endCall();
      const response = await fetch(`${API_BASE_URL}/api/calls/${callId}/end`, {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Unable to finalize the call.");
      }
      const resolvedScore = data.score === undefined ? FALLBACK_DEMO_SCORE : data;
      setLeadScore(callId, resolvedScore);
      setCallStatus(callId, data.status);
    } catch (caughtError) {
      setPageError(caughtError?.message || "Unable to finalize the call.");
    } finally {
      setFinalizingCall(false);
    }
  }

  function triggerIncomingCall() {
    resetSessionState();
    setInboundStage("ringing");
    setInboundCapture(EMPTY_CAPTURE);
    setSavedLead(null);
    setPageError("");
  }

  async function acceptIncomingCall() {
    setInitiatingCall(true);
    setPageError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/demo/inbound-call`, {
        method: "POST",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Unable to start the inbound demo.");
      }
      setCallId(data.call_id);
      setInboundStage("connecting");
      const started = await startCall({
        callId: data.call_id,
        mode: "inbound_demo",
        requireLiveAudio: true,
        allowMockSpeech: false,
      });
      if (!started) {
        throw new Error("Unable to start the live voice session.");
      }
    } catch (caughtError) {
      setPageError(caughtError?.message || "Unable to start the inbound demo.");
      setInboundStage("ringing");
    } finally {
      setInitiatingCall(false);
    }
  }

  async function syncInboundCapture(leadTranscript, transcriptSnapshot) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/demo/inbound-call/extract`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          transcript: transcriptSnapshot,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Unable to extract the inbound lead yet.");
      }
      lastInboundExtractionRef.current = leadTranscript;
      setInboundCapture((current) => ({
        ...current,
        ...data,
        qualification_score: data.qualification_score ?? current.qualification_score,
        follow_up_notes: data.follow_up_notes ?? current.follow_up_notes,
      }));
    } catch (caughtError) {
      console.error(caughtError);
    }
  }

  async function finalizeInboundCall(completionReason = "ai_completed") {
    if (!callId || finalizingCall) return;
    setFinalizingCall(true);
    setInboundStage("finalizing");
    try {
      endCall();
      const response = await fetch(`${API_BASE_URL}/api/demo/inbound-call/${callId}/complete`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          transcript: transcripts,
          capture: inboundCapture,
          completion_reason: completionReason,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail || "Unable to finalize the inbound demo.");
      }

      const resolvedScore = {
        score: data.score ?? data.lead_capture?.qualification_score ?? FALLBACK_DEMO_SCORE.score,
        reasoning: data.reasoning ?? FALLBACK_DEMO_SCORE.reasoning,
        follow_up_notes: data.follow_up_notes ?? FALLBACK_DEMO_SCORE.follow_up_notes,
      };

      setLeadScore(callId, resolvedScore);
      setCallStatus(callId, data.status);
      setInboundCapture((current) => ({
        ...current,
        ...data.lead_capture,
        qualification_score: data.lead_capture?.qualification_score ?? resolvedScore.score,
        follow_up_notes: data.follow_up_notes ?? data.lead_capture?.follow_up_notes ?? current.follow_up_notes,
      }));
      setSavedLead(data.lead);
      setInboundStage("saved");
    } catch (caughtError) {
      lastAutoSaveSignatureRef.current = "";
      setPageError(caughtError?.message || "Unable to finalize the inbound demo.");
      setInboundStage("active");
    } finally {
      setFinalizingCall(false);
    }
  }

  function declineIncomingCall() {
    resetSessionState();
    setInboundStage("declined");
  }

  function changeMode(nextMode) {
    if (nextMode === demoMode) return;
    resetSessionState();
    setDemoMode(nextMode);
  }

  function resetSessionState() {
    endCall();
    setLeadId("");
    setCallId("");
    setPendingStart(null);
    setAutoStartAttempted(false);
    setTaskEnqueued(false);
    setFinalizingCall(false);
    setInitiatingCall(false);
    setPageError("");
    setInboundCapture(EMPTY_CAPTURE);
    setSavedLead(null);
    setInboundStage("idle");
    lastInboundExtractionRef.current = "";
    lastAutoSaveSignatureRef.current = "";
  }

  return (
    <div className="space-y-4">
      <section className="glass-panel overflow-hidden rounded-[32px] border border-cyan-400/10 p-8">
        <div className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm uppercase tracking-[0.35em] text-cyan-300">Live Demo</p>
            <h2 className="mt-4 font-display text-5xl font-semibold">
              Demo both sides of the call
            </h2>
            <p className="mt-4 text-lg leading-8 text-slate-300">
              Switch between the original outbound flow and a new inbound customer-perspective
              experience where the AI answers, listens, and auto-builds the lead record for your team.
            </p>
          </div>
          <div className="grid gap-3 rounded-[28px] border border-white/10 bg-black/20 p-2 md:grid-cols-2">
            {[
              { id: "outbound", label: "Outbound Demo", copy: "AI calls the lead after form submit" },
              { id: "inbound", label: "Inbound Customer", copy: "You become the caller and AI captures the lead" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => changeMode(item.id)}
                className={`rounded-[24px] px-5 py-4 text-left transition ${
                  demoMode === item.id
                    ? "bg-cyan-400/15 text-white shadow-[0_0_0_1px_rgba(34,211,238,0.25)]"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <p className="font-display text-lg font-semibold">{item.label}</p>
                <p className="mt-1 text-sm">{item.copy}</p>
              </button>
            ))}
          </div>
        </div>
      </section>

      {demoMode === "outbound" ? (
        <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-4">
              <section className="glass-panel rounded-[32px] p-8">
                <p className="text-sm uppercase tracking-[0.3em] text-blue-300">Outbound Narrative</p>
                <h3 className="mt-4 font-display text-4xl font-semibold">See LeadCall call a fresh lead</h3>
                <p className="mt-4 max-w-2xl text-lg text-slate-300">
                  Submit a lead, let {appSettings.businessName} place the call, listen to the
                  live conversation, and review the score.
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-4">
                  <div className="rounded-full border border-white/10 bg-white/5 px-5 py-3 text-sm text-slate-300">
                    AI calling in {String(Math.max(countdown, 0)).padStart(2, "0")}s
                  </div>
                  <div className="rounded-full border border-cyan-400/20 bg-cyan-500/10 px-5 py-3 text-sm text-cyan-100">
                    Voice: {appSettings.agentVoice}
                  </div>
                  {leadId ? (
                    <div className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-5 py-3 text-sm text-emerald-200">
                      {taskEnqueued ? "Cloud Task queued" : "Frontend timer fallback active"}
                  </div>
                ) : null}
                {leadId && !callId ? (
                  <Button onClick={initiateOutboundCall} disabled={initiatingCall}>
                    {initiatingCall ? "Starting..." : "Call now"}
                  </Button>
                ) : null}
                {callId ? (
                  <Button onClick={() => startCall({ leadId, mode: "outbound" })}>Start Browser Voice Session</Button>
                ) : null}
                {status === "in_progress" ? (
                  <Button className="bg-red-500 hover:bg-red-400" onClick={finalizeOutboundCall}>
                    End Call
                  </Button>
                ) : null}
              </div>
              {pageError ? <p className="mt-4 text-sm text-amber-300">{pageError}</p> : null}
              {error ? <p className="mt-4 text-sm text-amber-300">{error}</p> : null}
            </section>
            <DemoLeadForm onSubmit={handleOutboundSubmit} submitting={submitting} />
          </div>
          <div className="space-y-4">
            <CallTranscript entries={transcripts} />
            <ScorePanel leadScore={leadScore} />
          </div>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
          <div className="space-y-4">
            <section className="glass-panel relative overflow-hidden rounded-[34px] border border-cyan-400/20 p-8">
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(34,211,238,0.18),transparent_32%),radial-gradient(circle_at_bottom_left,rgba(59,130,246,0.12),transparent_28%)]" />
              <div className="relative">
                <p className="text-sm uppercase tracking-[0.35em] text-cyan-300">Inbound Customer Demo</p>
                <h3 className="mt-4 font-display text-4xl font-semibold">Experience LeadCall like a real caller</h3>
                <p className="mt-4 max-w-2xl text-lg leading-8 text-slate-300">
                  The AI answers as {appSettings.businessName}, speaks back using{" "}
                  {appSettings.agentVoice}, understands your voice, and builds the lead card
                  live for marketing.
                </p>

                {inboundStage === "idle" ? (
                  <div className="mt-8 rounded-[30px] border border-white/10 bg-black/20 p-6">
                    <p className="text-sm uppercase tracking-[0.25em] text-slate-400">Scenario</p>
                    <p className="mt-3 text-lg text-slate-200">
                      You are the prospect. Tap below to simulate an incoming call from a customer reaching your AI line.
                    </p>
                    <Button className="mt-6 inline-flex items-center gap-2" onClick={triggerIncomingCall}>
                      <PhoneCall size={16} />
                      Simulate Incoming Call
                    </Button>
                  </div>
                ) : null}

                {inboundStage === "ringing" ? (
                  <div className="mt-8 rounded-[34px] border border-cyan-400/20 bg-slate-950/70 p-8">
                    <div className="flex items-center gap-4">
                      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-cyan-400/15 text-cyan-200 shadow-[0_0_0_10px_rgba(34,211,238,0.08)]">
                        <PhoneCall size={24} />
                      </div>
                      <div>
                        <p className="text-sm uppercase tracking-[0.3em] text-cyan-300">Incoming Call</p>
                        <h4 className="mt-2 font-display text-3xl font-semibold">Prospect calling your AI desk</h4>
                        <p className="mt-1 text-slate-400">New inbound opportunity · customer-perspective demo</p>
                      </div>
                    </div>
                    <div className="mt-8 flex flex-wrap gap-4">
                      <Button className="inline-flex items-center gap-2" onClick={acceptIncomingCall} disabled={initiatingCall}>
                        <Mic size={16} />
                        {initiatingCall ? "Connecting..." : "Accept Call"}
                      </Button>
                      <Button className="inline-flex items-center gap-2 bg-red-500 hover:bg-red-400" onClick={declineIncomingCall}>
                        <PhoneOff size={16} />
                        Decline
                      </Button>
                    </div>
                  </div>
                ) : null}

                {inboundStage === "declined" ? (
                  <div className="mt-8 rounded-[30px] border border-amber-400/20 bg-amber-500/10 p-6 text-amber-100">
                    <p className="font-display text-2xl font-semibold">Call declined</p>
                    <p className="mt-2 text-sm text-amber-100/80">
                      Restart the scenario whenever you want to show the inbound experience again.
                    </p>
                    <Button className="mt-5" onClick={triggerIncomingCall}>Ring Again</Button>
                  </div>
                ) : null}

                {["connecting", "active", "finalizing", "saved"].includes(inboundStage) ? (
                  <div className="mt-8 rounded-[34px] border border-cyan-400/15 bg-slate-950/60 p-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className={`h-3 w-3 rounded-full ${inboundStage === "saved" ? "bg-emerald-400" : "animate-pulse bg-cyan-400"}`} />
                        <div>
                          <p className="font-display text-2xl font-semibold">
                            {inboundStage === "saved" ? "Lead captured" : "Live intake conversation"}
                          </p>
                          <p className="text-sm text-slate-400">
                            {inboundStage === "finalizing"
                              ? "Finalizing lead for the team..."
                              : inboundStage === "connecting"
                              ? "Opening Gemini Live voice..."
                              : inboundStage === "saved"
                                ? "Lead card saved into the app"
                                : "Speak naturally as the caller. LeadCall will save the lead as soon as the intake is complete."}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 flex flex-wrap gap-3">
                      <StatusPill
                        icon={<Waves size={14} />}
                        label={
                          inboundStage === "connecting"
                            ? "Connecting voice"
                            : isAgentSpeaking
                              ? "AI speaking"
                              : hasAgentAudio
                                ? "Voice active"
                                : "Waiting for AI audio"
                        }
                      />
                      <StatusPill icon={<Mic size={14} />} label="Mic capture enabled" />
                      <StatusPill icon={<Sparkles size={14} />} label={appSettings.agentVoice} />
                      <StatusPill icon={<Sparkles size={14} />} label="Lead card auto-filling" />
                    </div>
                  </div>
                ) : null}

                {pageError ? <p className="mt-4 text-sm text-amber-300">{pageError}</p> : null}
                {error ? <p className="mt-4 text-sm text-amber-300">{error}</p> : null}
              </div>
            </section>

            <CallTranscript entries={transcripts} />
          </div>

          <div className="space-y-4">
            <LeadCapturePanel capture={inboundCapture} stage={inboundStage} savedLead={savedLead} />
            <ScorePanel leadScore={leadScore} title="Qualification Snapshot" emptyCopy="Score appears once the AI completes and saves the inbound intake." />
          </div>
        </div>
      )}
    </div>
  );
}

function ScorePanel({ leadScore, title = "Lead Score", emptyCopy = "Score appears after the live call finishes." }) {
  return (
    <div className="glass-panel rounded-[30px] p-6">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {leadScore ? (
        <div className="mt-5 space-y-3">
          <p className="font-display text-5xl font-semibold text-emerald-300">{leadScore.score}</p>
          <p className="text-sm text-slate-300">{leadScore.reasoning}</p>
          <p className="text-sm text-slate-400">{leadScore.follow_up_notes}</p>
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-400">{emptyCopy}</p>
      )}
    </div>
  );
}

function LeadCapturePanel({ capture, stage, savedLead }) {
  const fields = [
    ["name", "Caller Name"],
    ["phone", "Phone"],
    ["email", "Email"],
    ["company", "Company"],
    ["interest", "Interest"],
  ];

  return (
    <div className="glass-panel rounded-[32px] border border-cyan-400/10 p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.3em] text-cyan-300">Marketing Lead Card</p>
          <h2 className="mt-3 font-display text-2xl font-semibold">Auto-filled from the live call</h2>
        </div>
        <div className={`rounded-full px-4 py-2 text-xs uppercase tracking-[0.24em] ${
          stage === "saved" ? "bg-emerald-500/15 text-emerald-200" : "bg-white/5 text-slate-300"
        }`}>
          {stage === "saved" ? "Saved" : "Listening"}
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {fields.map(([key, label]) => (
          <div key={key} className="rounded-[24px] border border-white/10 bg-black/20 p-4">
            <p className="text-xs uppercase tracking-[0.25em] text-slate-500">{label}</p>
            <p className="mt-3 min-h-6 text-sm text-slate-100">{capture[key] || "Waiting for caller..."}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-[24px] border border-white/10 bg-black/20 p-4">
        <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Need Summary</p>
        <p className="mt-3 text-sm leading-7 text-slate-100">{capture.need_summary || "The AI will summarize the caller's need here."}</p>
      </div>

      <div className="mt-4 rounded-[24px] border border-white/10 bg-black/20 p-4">
        <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Follow-up Notes</p>
        <p className="mt-3 text-sm leading-7 text-slate-100">{capture.follow_up_notes || "Follow-up recommendations appear as the call completes."}</p>
      </div>

      <div className="mt-4 flex flex-wrap gap-3">
        <StatusPill label={`Qualification ${capture.qualification_score || "--"}`} />
        {savedLead ? <StatusPill label={`Lead ID ${savedLead.id.slice(0, 8)}`} /> : null}
      </div>
    </div>
  );
}

function StatusPill({ icon, label }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-200">
      {icon}
      {label}
    </div>
  );
}

function isCaptureComplete(capture) {
  return Boolean(capture.name && (capture.phone || capture.email) && capture.need_summary);
}

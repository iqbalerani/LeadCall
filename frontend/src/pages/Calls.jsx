import { PhoneCall, Sparkles, TimerReset, Waves } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { API_BASE_URL } from "../config/constants";
import AudioVisualizer from "../components/calls/AudioVisualizer";
import CallHistory from "../components/calls/CallHistory";
import CallTranscript from "../components/calls/CallTranscript";
import Modal from "../components/shared/Modal";
import useStore from "../store/useStore";

export default function Calls() {
  const { calls, setCalls, activeCall, transcripts, leadScores } = useStore();
  const [selectedCall, setSelectedCall] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");

  useEffect(() => {
    async function load() {
      const response = await fetch(`${API_BASE_URL}/api/calls`);
      const data = await response.json();
      setCalls(data.calls || []);
    }
    load();
    const timer = window.setInterval(load, 8000);
    return () => window.clearInterval(timer);
  }, [setCalls]);

  const activeSession = useMemo(() => {
    if (activeCall) {
      return calls.find((call) => call.id === activeCall.id) || activeCall;
    }
    return calls.find((call) => call.status === "in_progress") || null;
  }, [activeCall, calls]);

  const filteredCalls = useMemo(() => {
    if (statusFilter === "all") return calls;
    return calls.filter((call) => call.status === statusFilter);
  }, [calls, statusFilter]);

  const liveTranscript = activeSession ? transcripts[activeSession.id] || activeSession.transcript || [] : [];

  const metrics = useMemo(() => {
    const total = calls.length;
    const connected = calls.filter((call) => ["in_progress", "completed"].includes(call.status)).length;
    const booked = calls.filter((call) => call.booking_made).length;
    const avgScore = total
      ? Math.round(calls.reduce((sum, call) => sum + (leadScores[call.id]?.score ?? call.lead_score ?? 0), 0) / total)
      : 0;
    const avgDuration = total
      ? Math.round(calls.reduce((sum, call) => sum + (call.duration_seconds || 0), 0) / total)
      : 0;

    return [
      {
        label: "Calls logged",
        value: total,
        copy: `${connected} reached a live conversation`,
        icon: PhoneCall,
      },
      {
        label: "Average score",
        value: total ? avgScore : "--",
        copy: "Qualification signal across recent calls",
        icon: Sparkles,
      },
      {
        label: "Avg duration",
        value: total ? `${avgDuration}s` : "--",
        copy: "Measured from completed and active sessions",
        icon: TimerReset,
      },
      {
        label: "Meetings booked",
        value: booked,
        copy: booked ? "Calls converted into scheduled follow-up" : "No bookings captured yet",
        icon: Waves,
      },
    ];
  }, [calls, leadScores]);

  const audioBars = useMemo(() => {
    const seedSource = activeSession?.transcript?.length || liveTranscript.length || calls.length || 8;
    return Array.from({ length: 20 }, (_, index) => {
      const base = 44 + ((index * 13 + seedSource * 7) % 92);
      return activeSession ? base + ((index % 4) * 8) : 34 + ((index * 11) % 72);
    });
  }, [activeSession, calls.length, liveTranscript.length]);

  return (
    <>
      <div className="space-y-4">
        <section className="grid gap-4 xl:grid-cols-4">
          {metrics.map((item) => (
            <div
              key={item.label}
              className="glass-panel rounded-[28px] border border-white/10 bg-[linear-gradient(180deg,rgba(15,23,42,0.95),rgba(8,15,30,0.92))] p-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.26em] text-slate-500">{item.label}</p>
                  <p className="mt-4 font-display text-4xl font-semibold text-white">{item.value}</p>
                </div>
                <div className="rounded-2xl border border-cyan-400/15 bg-cyan-400/10 p-3 text-cyan-200">
                  <item.icon size={18} />
                </div>
              </div>
              <p className="mt-4 text-sm leading-6 text-slate-400">{item.copy}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-4 2xl:grid-cols-[1.2fr_0.8fr]">
          <div className="glass-panel rounded-[34px] p-6">
            <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
              <AudioVisualizer
                active={Boolean(activeSession)}
                bars={audioBars}
                title={activeSession ? "Live voice monitor" : "Signal preview"}
                subtitle={
                  activeSession
                    ? "Watching the active session stream and transcript updates in real time."
                    : "No active session yet. The panel will animate when a lead is on the line."
                }
              />

              <div className="rounded-[30px] border border-white/10 bg-[linear-gradient(180deg,rgba(10,15,30,0.9),rgba(15,23,42,0.6))] p-6">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.28em] text-slate-500">Ops Snapshot</p>
                    <h2 className="mt-3 font-display text-2xl font-semibold">
                      {activeSession ? "Call on air" : "Awaiting next call"}
                    </h2>
                  </div>
                  <div className={`rounded-full px-4 py-2 text-xs uppercase tracking-[0.24em] ${activeSession ? "bg-emerald-400/15 text-emerald-200" : "bg-white/5 text-slate-400"}`}>
                    {activeSession ? "Live" : "Idle"}
                  </div>
                </div>

                <div className="mt-6 space-y-4">
                  <OpsRow label="Lead reference" value={activeSession?.lead_id?.slice(0, 8) || "No active lead"} />
                  <OpsRow label="Call status" value={formatStatus(activeSession?.status || "waiting")} />
                  <OpsRow label="Duration" value={activeSession ? `${activeSession.duration_seconds || 0}s` : "--"} />
                  <OpsRow label="Booking" value={activeSession?.booking_made ? "Booked" : "Not yet"} />
                </div>

                <div className="mt-6 rounded-[24px] border border-white/10 bg-black/20 p-4">
                  <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Conversation signal</p>
                  <p className="mt-3 text-sm leading-6 text-slate-300">
                    {activeSession?.score_reasoning ||
                      activeSession?.follow_up_notes ||
                      "When a call goes live, qualification notes and follow-up signals will surface here."}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="glass-panel rounded-[34px] p-6">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-slate-500">Transcript Watch</p>
                <h2 className="mt-3 font-display text-2xl font-semibold">Live conversation feed</h2>
              </div>
              <div className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs uppercase tracking-[0.24em] text-slate-300">
                {liveTranscript.length} entries
              </div>
            </div>
            <div className="mt-6">
              <CallTranscript entries={liveTranscript} />
            </div>
          </div>
        </section>

        <section className="glass-panel rounded-[34px] p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.28em] text-slate-500">Call Review Queue</p>
              <h2 className="mt-3 font-display text-2xl font-semibold">Recent call sessions</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {["all", "in_progress", "completed", "failed", "no_answer"].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setStatusFilter(value)}
                  className={`rounded-full border px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] transition ${
                    statusFilter === value
                      ? "border-cyan-400/30 bg-cyan-400/15 text-cyan-100"
                      : "border-white/10 bg-white/5 text-slate-400 hover:border-white/20 hover:text-white"
                  }`}
                >
                  {value.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <CallHistory calls={filteredCalls} onSelect={setSelectedCall} />
          </div>
        </section>
      </div>

      <Modal
        open={Boolean(selectedCall)}
        onClose={() => setSelectedCall(null)}
        contentClassName="max-w-5xl p-0 overflow-hidden"
      >
        {selectedCall ? (
          <div className="grid gap-px bg-white/10 xl:grid-cols-[0.92fr_1.08fr]">
            <div className="bg-[linear-gradient(180deg,rgba(9,14,28,0.98),rgba(5,10,24,0.98))] p-8">
              <p className="text-xs uppercase tracking-[0.3em] text-cyan-300">Call Detail</p>
              <h2 className="mt-4 font-display text-4xl font-semibold">{formatStatus(selectedCall.status)}</h2>
              <p className="mt-3 text-sm text-slate-400">Lead ID {selectedCall.lead_id || "Unavailable"}</p>

              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                <DetailMetric label="Score" value={selectedCall.lead_score || "--"} accentClassName="text-emerald-300" />
                <DetailMetric label="Duration" value={`${selectedCall.duration_seconds || 0}s`} />
                <DetailMetric label="Sentiment" value={selectedCall.sentiment || "neutral"} />
                <DetailMetric label="Meeting" value={selectedCall.booking_made ? "Booked" : "Not booked"} />
              </div>

              <div className="mt-6 rounded-[26px] border border-white/10 bg-white/5 p-5">
                <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Score reasoning</p>
                <p className="mt-3 text-sm leading-7 text-slate-300">
                  {selectedCall.score_reasoning || selectedCall.follow_up_notes || "No scoring narrative available for this call yet."}
                </p>
              </div>

              <div className="mt-6 rounded-[26px] border border-white/10 bg-white/5 p-5">
                <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Qualification snapshot</p>
                <div className="mt-4 space-y-3 text-sm text-slate-300">
                  <OpsRow label="Budget" value={booleanCopy(selectedCall.qualification_data?.budget_confirmed)} />
                  <OpsRow label="Timeline" value={formatStatus(selectedCall.qualification_data?.timeline || "unknown")} />
                  <OpsRow label="Decision maker" value={booleanCopy(selectedCall.qualification_data?.decision_maker)} />
                  <OpsRow label="Interest level" value={formatStatus(selectedCall.qualification_data?.interest_level || "unknown")} />
                </div>
              </div>
            </div>

            <div className="bg-[linear-gradient(180deg,rgba(15,23,42,0.98),rgba(12,20,38,0.98))] p-8">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-[0.28em] text-slate-500">Transcript</p>
                  <h3 className="mt-3 font-display text-2xl font-semibold">Full conversation</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCall(null)}
                  className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-300 transition hover:border-white/20 hover:text-white"
                >
                  Close
                </button>
              </div>

              <div className="mt-6 max-h-[560px] space-y-3 overflow-y-auto pr-2 scrollbar-thin">
                {(selectedCall.transcript || []).length ? (
                  <div className="space-y-3">
                    {selectedCall.transcript.map((entry, index) => (
                      <div
                        key={`${selectedCall.id}-${index}`}
                        className={`rounded-[24px] border p-4 ${
                          entry.speaker === "agent"
                            ? "border-cyan-400/15 bg-cyan-400/10"
                            : "border-white/10 bg-black/20"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-xs uppercase tracking-[0.24em] text-slate-400">{entry.speaker}</span>
                          <span className="text-xs text-slate-500">{formatDateTime(entry.timestamp)}</span>
                        </div>
                        <p className="mt-3 text-sm leading-7 text-slate-100">{entry.text}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-[26px] border border-dashed border-white/10 bg-black/20 p-8 text-sm text-slate-400">
                    No transcript captured yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}

function OpsRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-[18px] border border-white/10 bg-black/20 px-4 py-3">
      <span className="text-xs uppercase tracking-[0.24em] text-slate-500">{label}</span>
      <span className="text-sm font-medium text-slate-100">{value}</span>
    </div>
  );
}

function DetailMetric({ label, value, accentClassName = "text-white" }) {
  return (
    <div className="rounded-[24px] border border-white/10 bg-white/5 p-4">
      <p className="text-xs uppercase tracking-[0.24em] text-slate-500">{label}</p>
      <p className={`mt-3 font-display text-3xl font-semibold ${accentClassName}`}>{value}</p>
    </div>
  );
}

function formatStatus(value) {
  return String(value || "unknown")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function booleanCopy(value) {
  if (value === true) return "Confirmed";
  if (value === false) return "No";
  return "Unknown";
}

function formatDateTime(value) {
  if (!value) return "No timestamp";
  return new Date(value).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

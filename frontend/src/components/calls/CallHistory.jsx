const STATUS_STYLES = {
  initiated: "bg-slate-500/15 text-slate-200 border-slate-400/20",
  in_progress: "bg-blue-500/15 text-blue-200 border-blue-400/25",
  completed: "bg-emerald-500/15 text-emerald-200 border-emerald-400/25",
  failed: "bg-rose-500/15 text-rose-200 border-rose-400/25",
  no_answer: "bg-amber-500/15 text-amber-200 border-amber-400/25",
};

function formatTime(value) {
  if (!value) return "Waiting";
  return new Date(value).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function scoreTone(score) {
  if (score >= 80) return "text-emerald-300";
  if (score >= 60) return "text-cyan-300";
  if (score >= 40) return "text-amber-300";
  return "text-slate-300";
}

export default function CallHistory({ calls = [], onSelect }) {
  return (
    <div className="glass-panel rounded-[32px] p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.28em] text-slate-500">Recent Activity</p>
          <h2 className="mt-3 font-display text-2xl font-semibold">Call history</h2>
        </div>
        <p className="text-sm text-slate-400">{calls.length} records synced from the backend</p>
      </div>

      <div className="mt-6 grid gap-3">
        {calls.length === 0 ? (
          <div className="rounded-[28px] border border-dashed border-white/10 bg-black/20 p-8 text-center text-sm text-slate-400">
            Calls will appear here after the first lead is contacted.
          </div>
        ) : null}

        {calls.map((call, index) => (
          <button
            key={call.id}
            className="group grid w-full gap-4 rounded-[26px] border border-white/10 bg-[linear-gradient(135deg,rgba(15,23,42,0.9),rgba(15,23,42,0.55))] p-5 text-left transition hover:-translate-y-0.5 hover:border-cyan-400/30 hover:bg-[linear-gradient(135deg,rgba(15,23,42,0.98),rgba(8,47,73,0.55))]"
            onClick={() => onSelect?.(call)}
          >
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5 font-display text-lg text-slate-200">
                  {String(index + 1).padStart(2, "0")}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className={`rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.24em] ${STATUS_STYLES[call.status] || STATUS_STYLES.initiated}`}>
                      {String(call.status || "initiated").replace("_", " ")}
                    </span>
                    <span className="text-xs uppercase tracking-[0.22em] text-slate-500">Lead {call.lead_id?.slice(0, 8) || "demo"}</span>
                  </div>
                  <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">
                    {call.score_reasoning || call.follow_up_notes || "Scoring appears after the call completes."}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-right">
                <Metric label="Started" value={formatTime(call.started_at || call.created_at)} />
                <Metric label="Duration" value={`${call.duration_seconds || 0}s`} />
                <Metric label="Score" value={call.lead_score || "--"} valueClassName={scoreTone(call.lead_score || 0)} />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 text-xs uppercase tracking-[0.2em] text-slate-500">
              <span>{call.booking_made ? "Meeting booked" : "Open for follow-up"}</span>
              <span className="transition group-hover:text-cyan-200">Open detail</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function Metric({ label, value, valueClassName = "text-slate-100" }) {
  return (
    <div className="rounded-[18px] border border-white/10 bg-black/20 px-4 py-3">
      <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">{label}</p>
      <p className={`mt-2 font-display text-lg ${valueClassName}`}>{value}</p>
    </div>
  );
}

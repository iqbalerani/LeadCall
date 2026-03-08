export default function CallTranscript({ entries = [] }) {
  return (
    <div className="glass-panel scrollbar-thin h-[420px] overflow-y-auto rounded-[30px] p-6">
      <h2 className="font-display text-xl font-semibold">Live Transcript</h2>
      <div className="mt-6 space-y-4">
        {entries.length === 0 ? (
          <p className="text-sm text-slate-400">Transcript will appear here as the conversation streams.</p>
        ) : (
          entries.map((entry, index) => (
            <div
              key={`${entry.speaker}-${index}`}
              className={`rounded-[22px] p-4 ${entry.speaker === "agent" ? "bg-blue-500/10" : "bg-white/5"}`}
            >
              <p className="text-xs uppercase tracking-[0.2em] text-slate-400">{entry.speaker}</p>
              <p className="mt-2 text-sm leading-6 text-slate-100">{entry.text}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}


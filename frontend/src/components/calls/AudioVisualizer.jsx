export default function AudioVisualizer({ active = false, bars = [], title = "Audio Pulse", subtitle = "Voice response levels" }) {
  const resolvedBars = bars.length ? bars : Array.from({ length: 18 }, (_, index) => 30 + ((index % 6) + 1) * 12);
  return (
    <div className="glass-panel rounded-[30px] p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          <p className="mt-2 text-sm text-slate-400">{subtitle}</p>
        </div>
        <div className={`rounded-full px-4 py-2 text-xs uppercase tracking-[0.24em] ${active ? "bg-emerald-400/15 text-emerald-200" : "bg-white/5 text-slate-400"}`}>
          {active ? "Live" : "Standby"}
        </div>
      </div>
      <div className="mt-8 flex h-48 items-end gap-2">
        {resolvedBars.map((height, index) => (
          <div
            key={`${height}-${index}`}
            className={`w-full rounded-full bg-gradient-to-t from-blue-500 via-sky-400 to-cyan-200 ${active ? "call-bar-live" : "opacity-70"}`}
            style={{
              height: `${height}px`,
              animationDelay: `${index * 90}ms`,
            }}
          />
        ))}
      </div>
    </div>
  );
}

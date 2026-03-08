export default function StatsCard({ label, value, detail, accent = "from-blue-500/20 to-cyan-500/10" }) {
  return (
    <div className={`glass-panel rounded-[28px] bg-gradient-to-br ${accent} p-5`}>
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-3 font-display text-4xl font-semibold">{value}</p>
      <p className="mt-2 text-sm text-slate-300">{detail}</p>
    </div>
  );
}


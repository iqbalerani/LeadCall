export default function Badge({ children, tone = "default" }) {
  const tones = {
    default: "bg-slate-500/15 text-slate-200",
    success: "bg-emerald-500/15 text-emerald-300",
    danger: "bg-rose-500/15 text-rose-300",
    warning: "bg-amber-500/15 text-amber-300",
    info: "bg-blue-500/15 text-blue-300",
    purple: "bg-fuchsia-500/15 text-fuchsia-300",
  };
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${tones[tone] || tones.default}`}>
      {children}
    </span>
  );
}


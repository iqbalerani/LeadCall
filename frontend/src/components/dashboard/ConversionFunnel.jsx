export default function ConversionFunnel({ stats }) {
  const today = stats?.today || {};
  const rows = [
    { label: "Leads", value: today.leads || 0, width: "100%" },
    { label: "Calls", value: today.calls_made || 0, width: "78%" },
    { label: "Qualified", value: today.qualified || 0, width: "54%" },
    { label: "Bookings", value: today.bookings || 0, width: "32%" },
  ];

  return (
    <div className="glass-panel rounded-[30px] p-6">
      <h2 className="font-display text-xl font-semibold">Conversion Funnel</h2>
      <p className="mt-2 text-sm text-slate-400">A quick read on how much intent survives each stage.</p>
      <div className="mt-6 space-y-4">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="mb-2 flex items-center justify-between text-sm">
              <span>{row.label}</span>
              <span className="text-slate-400">{row.value}</span>
            </div>
            <div className="h-12 rounded-full bg-white/5 p-1">
              <div
                className="flex h-full items-center rounded-full bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400 px-4 text-sm font-semibold text-slate-950"
                style={{ width: row.width }}
              >
                {row.label}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}


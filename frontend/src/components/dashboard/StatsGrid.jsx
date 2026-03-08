import StatsCard from "./StatsCard";

export default function StatsGrid({ stats }) {
  const today = stats?.today || {};
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <StatsCard label="Leads Today" value={today.leads || 0} detail="New submissions captured across the demo funnel." />
      <StatsCard label="Calls Made" value={today.calls_made || 0} detail="Outbound AI conversations initiated." accent="from-emerald-500/20 to-cyan-500/10" />
      <StatsCard label="Qualified" value={today.qualified || 0} detail="Leads scoring high enough for human follow-up." accent="from-amber-500/20 to-orange-500/10" />
      <StatsCard label="Conversion Rate" value={`${Math.round((today.conversion_rate || 0) * 100)}%`} detail="Qualified leads divided by total leads." accent="from-fuchsia-500/20 to-blue-500/10" />
    </div>
  );
}


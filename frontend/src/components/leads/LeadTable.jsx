import LeadRow from "./LeadRow";

export default function LeadTable({ leads, onSelect }) {
  return (
    <div className="glass-panel overflow-hidden rounded-[30px]">
      <table className="min-w-full">
        <thead className="bg-white/5 text-left text-xs uppercase tracking-[0.2em] text-slate-400">
          <tr>
            <th className="px-4 py-4">#</th>
            <th className="px-4 py-4">Name</th>
            <th className="px-4 py-4">Company</th>
            <th className="px-4 py-4">Status</th>
            <th className="px-4 py-4">Score</th>
            <th className="px-4 py-4">Called</th>
            <th className="px-4 py-4">Actions</th>
          </tr>
        </thead>
        <tbody>
          {leads.map((lead, index) => (
            <LeadRow key={lead.id} lead={lead} index={index} onSelect={onSelect} />
          ))}
        </tbody>
      </table>
    </div>
  );
}


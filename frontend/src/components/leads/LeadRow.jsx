import LeadStatusBadge from "./LeadStatusBadge";

export default function LeadRow({ lead, index, onSelect }) {
  return (
    <tr className="border-t border-white/5 text-sm">
      <td className="px-4 py-4 text-slate-400">{index + 1}</td>
      <td className="px-4 py-4 font-semibold">{lead.name}</td>
      <td className="px-4 py-4 text-slate-300">{lead.company || "Independent"}</td>
      <td className="px-4 py-4"><LeadStatusBadge status={lead.status} /></td>
      <td className="px-4 py-4 text-slate-300">{lead.lead_score || "-"}</td>
      <td className="px-4 py-4 text-slate-400">{new Date(lead.created_at).toLocaleDateString()}</td>
      <td className="px-4 py-4">
        <button className="text-blue-300 hover:text-blue-200" onClick={() => onSelect(lead)}>
          View
        </button>
      </td>
    </tr>
  );
}


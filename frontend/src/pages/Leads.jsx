import { useState } from "react";
import { API_BASE_URL } from "../config/constants";
import LeadDetailDrawer from "../components/leads/LeadDetailDrawer";
import LeadTable from "../components/leads/LeadTable";
import { useLeads } from "../hooks/useLeads";

export default function Leads() {
  const { leads } = useLeads();
  const [selectedLead, setSelectedLead] = useState(null);

  async function handleSelect(lead) {
    const response = await fetch(`${API_BASE_URL}/api/leads/${lead.id}`);
    const data = await response.json();
    setSelectedLead(data);
  }

  return (
    <div className="space-y-4">
      <LeadTable leads={leads} onSelect={handleSelect} />
      <LeadDetailDrawer lead={selectedLead} open={Boolean(selectedLead)} onClose={() => setSelectedLead(null)} />
    </div>
  );
}

import { useEffect } from "react";
import { API_BASE_URL } from "../config/constants";
import StatsGrid from "../components/dashboard/StatsGrid";
import CallVolumeChart from "../components/dashboard/CallVolumeChart";
import ConversionFunnel from "../components/dashboard/ConversionFunnel";
import LeadTable from "../components/leads/LeadTable";
import useStore from "../store/useStore";
import { useLeads } from "../hooks/useLeads";

export default function Dashboard() {
  const { leads } = useLeads();
  const { dashboardStats, callVolume, setDashboardStats, setCallVolume } = useStore();

  useEffect(() => {
    async function load() {
      const [statsResponse, volumeResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/api/dashboard/stats`),
        fetch(`${API_BASE_URL}/api/dashboard/call-volume`),
      ]);
      setDashboardStats(await statsResponse.json());
      setCallVolume(await volumeResponse.json());
    }
    load();
    const timer = window.setInterval(load, 10000);
    return () => window.clearInterval(timer);
  }, [setCallVolume, setDashboardStats]);

  return (
    <div className="space-y-4">
      <StatsGrid stats={dashboardStats} />
      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <CallVolumeChart data={callVolume} />
        <ConversionFunnel stats={dashboardStats} />
      </div>
      <LeadTable leads={leads.slice(0, 5)} onSelect={() => {}} />
    </div>
  );
}

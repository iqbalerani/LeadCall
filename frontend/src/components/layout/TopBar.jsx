import { Plus } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import Button from "../shared/Button";

const titles = {
  "/dashboard": "Dashboard",
  "/leads": "Leads",
  "/calls": "Calls",
  "/demo": "See LeadCall in Action",
  "/settings": "Settings",
};

export default function TopBar() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-4 rounded-[30px] border border-white/10 bg-white/5 p-6 md:flex-row md:items-center md:justify-between">
      <div>
        <h1 className="font-display text-3xl font-semibold">{titles[location.pathname] || "LeadCall"}</h1>
        <p className="mt-2 text-sm text-slate-400">Track live qualification, conversion, and call performance from one place.</p>
      </div>
      <Button className="inline-flex items-center gap-2" onClick={() => navigate("/demo")}>
        <Plus size={16} />
        New Lead Demo
      </Button>
    </div>
  );
}


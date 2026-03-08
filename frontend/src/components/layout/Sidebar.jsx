import { LayoutDashboard, Phone, PlayCircle, Settings, Users } from "lucide-react";
import { NavLink } from "react-router-dom";
import useStore from "../../store/useStore";

const items = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/leads", label: "Leads", icon: Users },
  { to: "/calls", label: "Calls", icon: Phone },
  { to: "/demo", label: "Live Demo", icon: PlayCircle },
  { to: "/settings", label: "Settings", icon: Settings },
];

export default function Sidebar() {
  const businessName = useStore((state) => state.settings.businessName);

  return (
    <aside className="glass-panel grid-shell flex min-h-[calc(100vh-32px)] w-full flex-col rounded-[32px] p-6 lg:w-[260px]">
      <div>
        <div className="mb-8">
          <p className="font-display text-2xl font-semibold">{businessName}</p>
          <p className="mt-2 text-sm text-slate-400">LeadCall for {businessName}. Gemini-powered lead response in 60 seconds.</p>
        </div>
        <nav className="space-y-2">
          {items.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-2xl px-4 py-3 text-sm transition ${
                  isActive ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
      </div>
      <div className="mt-auto rounded-[28px] border border-red-400/20 bg-red-500/10 p-4">
        <div className="flex items-center gap-3">
          <div className="h-3 w-3 animate-pulse rounded-full bg-red-400" />
          <p className="text-sm font-semibold">Live demo ready</p>
        </div>
        <p className="mt-2 text-sm text-slate-300">Use the Demo page to trigger a call and capture the transcript live.</p>
      </div>
    </aside>
  );
}

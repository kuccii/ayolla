import React from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import {
  LayoutDashboard, Building2, Users, Megaphone, PhoneCall,
  BarChart3, ListChecks, UserCog, Briefcase, Settings as SettingsIcon,
} from "lucide-react";

const ADMIN_NAV = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/companies", label: "Clients", icon: Building2 },
  { to: "/leads", label: "Leads", icon: Users },
  { to: "/campaigns", label: "Campaigns", icon: Megaphone },
  { to: "/interactions", label: "Interactions", icon: PhoneCall },
  { to: "/tasks", label: "Tasks", icon: ListChecks },
  { to: "/reports", label: "Reports", icon: BarChart3 },
  { to: "/team", label: "Team", icon: UserCog },
];

const AGENT_NAV = [
  { to: "/", label: "My Dashboard", icon: LayoutDashboard, end: true },
  { to: "/leads", label: "My Leads", icon: Briefcase },
  { to: "/interactions", label: "My Interactions", icon: PhoneCall },
  { to: "/tasks", label: "My Tasks", icon: ListChecks },
];

export default function Sidebar() {
  const { user } = useAuth();
  const nav = user?.role === "admin" ? ADMIN_NAV : AGENT_NAV;

  return (
    <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-slate-200 bg-white h-screen sticky top-0">
      <div className="px-6 h-16 flex items-center border-b border-slate-100">
        <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center mr-3">
          <PhoneCall className="w-4 h-4 text-white" />
        </div>
        <div>
          <div className="text-sm font-semibold text-slate-900 leading-tight">OpsCore</div>
          <div className="text-[11px] text-slate-400 leading-tight">
            {user?.role === "admin" ? "Admin Console" : "Agent Workspace"}
          </div>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {nav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`
            }
          >
            <item.icon className="w-[18px] h-[18px]" />
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="p-3 border-t border-slate-100 space-y-1">
        <NavLink to="/settings"
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive ? "bg-slate-100 text-slate-900" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
            }`
          }
        >
          <SettingsIcon className="w-[18px] h-[18px]" />
          Settings
        </NavLink>
        <div className="px-3 pt-1">
          <div className="text-xs text-slate-400">Signed in as</div>
          <div className="text-sm font-medium text-slate-700 truncate">{user?.full_name || user?.email}</div>
          <div className="text-[11px] text-slate-400 capitalize">{user?.role}</div>
        </div>
      </div>
    </aside>
  );
}
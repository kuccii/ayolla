import React from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import { LayoutDashboard, PhoneCall, ListChecks, Briefcase, Settings as SettingsIcon } from "lucide-react";

const ADMIN_NAV = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/companies", label: "Clients", icon: Briefcase },
  { to: "/interactions", label: "Calls", icon: PhoneCall },
  { to: "/tasks", label: "Tasks", icon: ListChecks },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

const AGENT_NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/leads", label: "Leads", icon: Briefcase },
  { to: "/interactions", label: "Calls", icon: PhoneCall },
  { to: "/tasks", label: "Tasks", icon: ListChecks },
  { to: "/settings", label: "Settings", icon: SettingsIcon },
];

export default function MobileNav() {
  const { user } = useAuth();
  const nav = user?.role === "admin" ? ADMIN_NAV : AGENT_NAV;

  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 flex justify-around">
      {nav.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 py-2.5 flex-1 text-[10px] font-medium active:bg-slate-100 min-h-[56px] ${
              isActive ? "text-slate-900" : "text-slate-400"
            }`
          }
        >
          <item.icon className="w-6 h-6" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
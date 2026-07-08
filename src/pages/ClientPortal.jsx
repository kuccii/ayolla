const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import React, { useEffect } from "react";
import { useParams, Link } from "react-router-dom";

import { useAuth } from "@/lib/AuthContext";
import StatCard from "@/components/common/StatCard";
import StatusBadge from "@/components/common/StatusBadge";
import ErrorState from "@/components/common/ErrorState";
import { SkeletonStat, SkeletonList } from "@/components/common/SkeletonCard";
import { useFetch } from "@/hooks/useFetch";
import { STATUS_STYLES, STAGE_STYLES, CAMPAIGN_STATUS_STYLES, fmtDuration } from "@/lib/format";
import { format } from "date-fns";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";
import { PhoneCall, Users, Megaphone, TrendingUp, ArrowLeft, Building2, ShieldAlert, Mail, Phone } from "lucide-react";

export default function ClientPortal() {
  const { id } = useParams();
  const { user } = useAuth();

  const { data, loading, error, refetch } = useFetch(async () => {
    const [c, i, cm, l, ct] = await Promise.all([
      db.entities.Company.get(id),
      db.entities.Interaction.filter({ company_id: id }, "-started_at", 500),
      db.entities.Campaign.filter({ company_id: id }, "-created_date", 100),
      db.entities.Lead.filter({ company_id: id }, "-created_date", 300),
      db.entities.ClientContact.filter({ company_id: id }, "-created_date", 100),
    ]);
    return { company: c, interactions: i, campaigns: cm, leads: l, contacts: ct };
  }, [id]);

  // Realtime: refetch when interactions change
  useEffect(() => {
    const unsub = db.entities.Interaction.subscribe(() => refetch());
    return () => unsub();
  }, [refetch]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center">
              <Building2 className="w-4 h-4 text-white" />
            </div>
            <div className="text-sm font-semibold text-slate-900">OpsCore</div>
          </div>
        </header>
        <main className="max-w-5xl mx-auto px-5 sm:px-8 py-8 space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => <SkeletonStat key={i} />)}
          </div>
          <SkeletonList rows={5} />
        </main>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50">
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center">
              <Building2 className="w-4 h-4 text-white" />
            </div>
            <div className="text-sm font-semibold text-slate-900">OpsCore</div>
          </div>
        </header>
        <main className="max-w-5xl mx-auto px-5 sm:px-8 py-8">
          <ErrorState message={error} onRetry={refetch} />
        </main>
      </div>
    );
  }

  const { company, interactions, campaigns, leads, contacts } = data;

  // Auth check: only admins or the assigned account manager can view this portal
  if (user?.role !== "admin" && company.assigned_account_manager_id !== user?.id) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center max-w-sm px-6">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 flex items-center justify-center mx-auto mb-5">
            <ShieldAlert className="w-7 h-7 text-rose-400" />
          </div>
          <h1 className="text-lg font-semibold text-slate-900">Access restricted</h1>
          <p className="text-sm text-slate-500 mt-1.5">
            You don't have permission to view this client portal. Contact your administrator if you need access.
          </p>
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 mt-6">
            <ArrowLeft className="w-4 h-4" /> Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const conversions = interactions.filter((i) => ["converted", "resolved"].includes(i.outcome)).length;
  const convRate = interactions.length ? Math.round((conversions / interactions.length) * 100) : 0;
  const activeCampaigns = campaigns.filter((c) => c.status === "active").length;

  // Lead pipeline breakdown
  const stages = ["new", "contacted", "qualified", "customer", "lost"];
  const pipeline = stages.map((s) => ({ stage: s, count: leads.filter((l) => l.lifecycle_stage === s).length }));

  const byDay = (() => {
    const m = {};
    interactions.forEach((i) => {
      const d = format(new Date(i.started_at || i.created_date), "MMM d");
      m[d] = (m[d] || 0) + 1;
    });
    return Object.entries(m).slice(-14).map(([name, count]) => ({ name, count }));
  })();

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center">
              <Building2 className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">{company.display_name}</div>
              <div className="text-[11px] text-slate-400">OpsCore · Client Portal</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge value={company.status} styles={STATUS_STYLES} />
            <Link to="/" className="text-sm text-slate-500 hover:text-slate-900 flex items-center gap-1">
              <ArrowLeft className="w-4 h-4" /> Back
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 sm:px-8 py-8 space-y-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Performance Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">Your account activity and results at a glance.</p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Interactions" value={interactions.length} icon={PhoneCall} />
          <StatCard label="Leads" value={leads.length} icon={Users} />
          <StatCard label="Active campaigns" value={activeCampaigns} icon={Megaphone} />
          <StatCard label="Conversion rate" value={`${convRate}%`} icon={TrendingUp} />
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-4">Activity over time</h3>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={byDay}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" fill="#0f172a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Lead pipeline */}
          <div className="bg-white rounded-xl border border-slate-200">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-900">Lead pipeline</h3>
            </div>
            {leads.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-sm">No leads yet.</div>
            ) : (
              <div className="p-5 space-y-3">
                {pipeline.map((p) => {
                  const max = Math.max(...pipeline.map((x) => x.count), 1);
                  return (
                    <div key={p.stage} className="flex items-center gap-3">
                      <span className="text-sm text-slate-600 w-24 capitalize">{p.stage.replace(/_/g, " ")}</span>
                      <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-slate-900 rounded-full" style={{ width: `${(p.count / max) * 100}%` }} />
                      </div>
                      <span className="text-sm font-medium text-slate-900 w-8 text-right">{p.count}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Campaigns */}
          <div className="bg-white rounded-xl border border-slate-200">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-900">Campaigns</h3>
            </div>
            {campaigns.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-sm">No campaigns yet.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {campaigns.slice(0, 6).map((c) => (
                  <div key={c.id} className="px-5 py-3">
                    <div className="text-sm font-medium text-slate-900">{c.name}</div>
                    <div className="text-xs text-slate-400 truncate">{c.goal || "—"}</div>
                    <div className="mt-1.5"><StatusBadge value={c.status} styles={CAMPAIGN_STATUS_STYLES} /></div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Client contacts */}
        {contacts.length > 0 && (
          <div className="bg-white rounded-xl border border-slate-200">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-slate-900">Your contacts</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {contacts.map((ct) => (
                <div key={ct.id} className="flex items-center justify-between px-5 py-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">{ct.full_name}</div>
                    <div className="text-xs text-slate-400">{ct.role_title || "—"}</div>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    {ct.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {ct.email}</span>}
                    {ct.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {ct.phone}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">Recent interactions</h3>
          </div>
          {interactions.length === 0 ? (
            <div className="p-10 text-center text-slate-400 text-sm">No interactions logged yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {interactions.slice(0, 10).map((i) => (
                <div key={i.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-slate-900 capitalize">{i.direction} {i.channel}</div>
                    <div className="text-xs text-slate-400">
                      {i.started_at ? format(new Date(i.started_at), "MMM d, HH:mm") : "—"} · {fmtDuration(i.duration_seconds)}
                    </div>
                  </div>
                  <StatusBadge value={i.outcome} styles={{
                    converted: "bg-emerald-50 text-emerald-700 border-emerald-200",
                    resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
                    follow_up_needed: "bg-amber-50 text-amber-700 border-amber-200",
                    not_interested: "bg-rose-50 text-rose-700 border-rose-200",
                    unresolved: "bg-rose-50 text-rose-700 border-rose-200",
                    n_a: "bg-slate-100 text-slate-500 border-slate-200",
                  }} />
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
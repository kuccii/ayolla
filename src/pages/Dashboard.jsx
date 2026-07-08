const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import React, { useEffect } from "react";

import { Link } from "react-router-dom";
import PageHeader from "@/components/layout/PageHeader";
import StatCard from "@/components/common/StatCard";
import StatusBadge from "@/components/common/StatusBadge";
import ErrorState from "@/components/common/ErrorState";
import { SkeletonStat, SkeletonList } from "@/components/common/SkeletonCard";
import { useFetch } from "@/hooks/useFetch";
import { STATUS_STYLES } from "@/lib/format";
import { Building2, Users, PhoneCall, Megaphone, ArrowRight, AlertTriangle, Clock } from "lucide-react";
import { differenceInMinutes, subDays } from "date-fns";

export default function Dashboard() {
  const { data, loading, error, refetch } = useFetch(async () => {
    const [companies, leads, interactions, campaigns] = await Promise.all([
      db.entities.Company.list("-created_date", 200),
      db.entities.Lead.list("-created_date", 500),
      db.entities.Interaction.list("-created_date", 500),
      db.entities.Campaign.list("-created_date", 200),
    ]);
    return { companies, leads, interactions, campaigns };
  }, []);

  // Realtime: refetch when interactions or leads change
  useEffect(() => {
    const unsubI = db.entities.Interaction.subscribe(() => refetch());
    const unsubL = db.entities.Lead.subscribe(() => refetch());
    const unsubC = db.entities.Company.subscribe(() => refetch());
    return () => { unsubI(); unsubL(); unsubC(); };
  }, [refetch]);

  if (loading) {
    return (
      <div>
        <PageHeader title="Overview" subtitle="Everything across all your client accounts at a glance." />
        <div className="p-5 sm:p-8 space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => <SkeletonStat key={i} />)}
          </div>
          <SkeletonList rows={5} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title="Overview" subtitle="Everything across all your client accounts at a glance." />
        <ErrorState message={error} onRetry={refetch} />
      </div>
    );
  }

  const { companies, leads, interactions, campaigns } = data;
  const activeClients = companies.filter((c) => c.status === "active").length;
  const conversions = interactions.filter((i) => i.outcome === "converted").length;
  const connected = interactions.filter((i) => i.status === "connected" || i.status === "completed").length;
  const convRate = interactions.length ? Math.round((conversions / interactions.length) * 100) : 0;

  // SLA breaches: only inbound interactions that are still open (not completed)
  // and within the last 7 days to avoid showing ancient stale items forever
  const sevenDaysAgo = subDays(new Date(), 7);
  const slaBreaches = companies.flatMap((c) => {
    if (!c.sla_response_time_mins) return [];
    return interactions
      .filter((i) =>
        i.company_id === c.id &&
        i.direction === "inbound" &&
        i.status !== "completed" &&
        i.outcome !== "resolved" &&
        i.started_at &&
        new Date(i.started_at) >= sevenDaysAgo &&
        differenceInMinutes(new Date(), new Date(i.started_at)) > c.sla_response_time_mins
      )
      .map((i) => ({
        ...i,
        companyName: c.display_name,
        slaMins: c.sla_response_time_mins,
        elapsedMins: differenceInMinutes(new Date(), new Date(i.started_at)),
      }));
  });

  return (
    <div>
      <PageHeader title="Overview" subtitle="Everything across all your client accounts at a glance." />
      <div className="p-5 sm:p-8 space-y-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Active clients" value={activeClients} icon={Building2} hint={`${companies.length} total`} />
          <StatCard label="Interactions" value={interactions.length} icon={PhoneCall} hint={`${connected} connected`} />
          <StatCard label="Conversion rate" value={`${convRate}%`} icon={Megaphone} hint={`${conversions} conversions`} />
          <StatCard label="Leads" value={leads.length} icon={Users} hint={`${campaigns.length} campaigns`} />
        </div>

        {slaBreaches.length > 0 && (
          <div className="bg-white rounded-xl border border-rose-200">
            <div className="flex items-center gap-2 px-5 py-4 border-b border-rose-100">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              <h2 className="font-semibold text-slate-900">SLA breaches</h2>
              <span className="text-xs px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">{slaBreaches.length}</span>
            </div>
            <div className="divide-y divide-slate-100">
              {slaBreaches.slice(0, 5).map((i) => (
                <Link key={i.id} to={`/companies/${i.company_id}`} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 capitalize">{i.direction} {i.channel}</div>
                    <div className="text-xs text-slate-400 truncate">{i.companyName} · SLA {i.slaMins}m · {i.elapsedMins}m elapsed</div>
                  </div>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 shrink-0 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Breached
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-900">Client accounts</h2>
            <Link to="/companies" className="text-sm text-slate-500 hover:text-slate-900 flex items-center gap-1">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {companies.length === 0 ? (
            <div className="p-10 text-center text-slate-400 text-sm">No clients yet.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {companies.slice(0, 6).map((c) => {
                const ci = interactions.filter((i) => i.company_id === c.id).length;
                return (
                  <Link
                    key={c.id}
                    to={`/companies/${c.id}`}
                    className="flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-xs font-semibold text-slate-600 shrink-0">
                        {(c.display_name || "?").slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">{c.display_name}</div>
                        <div className="text-xs text-slate-400 truncate">{c.industry || "—"} · {ci} interactions</div>
                      </div>
                    </div>
                    <StatusBadge value={c.status} styles={STATUS_STYLES} />
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
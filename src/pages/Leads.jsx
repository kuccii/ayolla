import { db } from '@/lib/db';

import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";

import { useCompanies } from "@/hooks/useCompanies";
import PageHeader from "@/components/layout/PageHeader";
import StatusBadge from "@/components/common/StatusBadge";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import { SkeletonList } from "@/components/common/SkeletonCard";
import LeadDialog from "@/components/leads/LeadDialog";
import BulkImportDialog from "@/components/companyhub/BulkImportDialog";
import { STAGE_STYLES } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Users, Plus, Ban, Upload, Search, Phone, LayoutList, Columns3 } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

export default function Leads() {
  const { companies } = useCompanies();
  const { user } = useAuth();
  const isAgent = user?.role !== "admin";
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dialog, setDialog] = useState(false);
  const [importDialog, setImportDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [viewMode, setViewMode] = useState("list");
  const mqRef = useRef(null);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    mqRef.current = mq;
    if (mq.matches) setViewMode("list");
    const handler = (e) => { if (e.matches) setViewMode("list"); };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const STAGES = ["new", "contacted", "qualified", "customer", "lost"];

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = isAgent
        ? await db.entities.Lead.filter({ owning_agent_id: user.id }, "-created_date", 500)
        : await db.entities.Lead.list("-created_date", 500);
      setLeads(data);
    } catch (err) {
      setError(err.message || "Failed to load leads");
    } finally {
      setLoading(false);
    }
  }, [isAgent, user?.id]);
  useEffect(() => { load(); }, [load]);

  const visibleCompanies = useMemo(() => {
    if (!isAgent) return companies;
    return companies.filter((c) => c.assigned_account_manager_id === user?.id);
  }, [companies, isAgent, user?.id]);

  const companyName = (id) => companies.find((c) => c.id === id)?.display_name || "—";

  const filtered = useMemo(() => {
    let result = filter === "all" ? leads : leads.filter((l) => l.company_id === filter);
    if (q.trim()) {
      const query = q.toLowerCase();
      result = result.filter((l) =>
        (l.full_name || "").toLowerCase().includes(query) ||
        (l.phone || "").toLowerCase().includes(query) ||
        (l.email || "").toLowerCase().includes(query) ||
        companyName(l.company_id).toLowerCase().includes(query)
      );
    }
    return result;
  }, [leads, filter, q, companies]);

  const groupedByStage = useMemo(() => {
    const groups = {};
    STAGES.forEach((s) => { groups[s] = []; });
    filtered.forEach((l) => {
      const stage = l.lifecycle_stage || "new";
      if (groups[stage]) groups[stage].push(l);
    });
    return groups;
  }, [filtered]);

  return (
    <div>
      <PageHeader title={isAgent ? "My Leads" : "Leads"} subtitle={isAgent ? "Leads assigned to you for outreach." : "People being contacted across your clients."}>
        <div className="flex gap-2">
          {!isAgent && (
            <Button variant="outline" onClick={() => setImportDialog(true)}>
              <Upload className="w-4 h-4 mr-1.5" /> Import CSV
            </Button>
          )}
          <Button onClick={() => { setEditing(null); setDialog(true); }}>
            <Plus className="w-4 h-4 mr-1.5" /> New lead
          </Button>
        </div>
      </PageHeader>
      <div className="p-5 sm:p-8">
        <div className="mb-5 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, email…" className="pl-9" />
          </div>
          <div className="w-48">
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All clients</SelectItem>
                {visibleCompanies.map((c) => <SelectItem key={c.id} value={c.id}>{c.display_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex rounded-lg border border-slate-200 overflow-hidden">
            <button onClick={() => setViewMode("list")}
              className={`p-2.5 ${viewMode === "list" ? "bg-slate-900 text-white" : "bg-white text-slate-400 hover:text-slate-600"}`}
              title="List view">
              <LayoutList className="w-4 h-4" />
            </button>
            <button onClick={() => setViewMode("kanban")}
              className={`p-2.5 ${viewMode === "kanban" ? "bg-slate-900 text-white" : "bg-white text-slate-400 hover:text-slate-600"}`}
              title="Kanban view">
              <Columns3 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {loading ? (
          <SkeletonList rows={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200">
            <EmptyState icon={Users} title="No leads yet" description="Add leads to start running outreach."
              actionLabel="New lead" onAction={() => { setEditing(null); setDialog(true); }} />
          </div>
        ) : viewMode === "kanban" ? (
          <div className="flex gap-4 overflow-x-auto pb-4">
            {STAGES.map((stage) => {
              const stageLeads = groupedByStage[stage] || [];
              return (
                <div key={stage} className="flex-shrink-0 w-72">
                  <div className={`rounded-t-lg px-4 py-2.5 border-b ${STAGE_STYLES[stage] || "bg-slate-50 text-slate-600 border-slate-200"}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold capitalize">{stage.replace(/_/g, " ")}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-white/60">{stageLeads.length}</span>
                    </div>
                  </div>
                  <div className="bg-slate-50 rounded-b-lg border border-t-0 border-slate-200 p-2 space-y-2 max-h-[calc(100vh-300px)] overflow-y-auto">
                    {stageLeads.length === 0 ? (
                      <div className="text-xs text-slate-400 text-center py-6">No leads</div>
                    ) : (
                      stageLeads.map((l) => (
                        <div key={l.id}
                          className="bg-white rounded-lg border border-slate-200 p-3 shadow-sm hover:shadow-md cursor-pointer transition-shadow"
                          onClick={() => { setEditing(l); setDialog(true); }}
                        >
                          <div className="flex items-center gap-2.5 mb-2">
                            <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-xs font-semibold text-slate-600 shrink-0">
                              {(l.full_name || "?").slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium text-slate-900 truncate flex items-center gap-1">
                                {l.full_name || "Unnamed lead"}
                                {l.do_not_contact && <Ban className="w-3 h-3 text-rose-500 shrink-0" />}
                              </div>
                              <div className="text-xs text-slate-400 truncate">{companyName(l.company_id)}</div>
                            </div>
                          </div>
                          <div className="text-xs text-slate-500 space-y-0.5">
                            {l.phone && <div className="flex items-center gap-1"><Phone className="w-3 h-3 text-slate-400" /><a href={`tel:${l.phone}`} className="hover:text-indigo-600 underline decoration-dotted underline-offset-2" onClick={(e) => e.stopPropagation()}>{l.phone}</a></div>}
                            {l.email && <div className="truncate">{l.email}</div>}
                          </div>
                          <div className="mt-2 pt-2 border-t border-slate-100">
                            <select
                              value={l.lifecycle_stage}
                              onChange={async (e) => {
                                e.stopPropagation();
                                await db.entities.Lead.update(l.id, { lifecycle_stage: e.target.value });
                                load();
                              }}
                              onClick={(e) => e.stopPropagation()}
                              className="w-full text-xs rounded border border-slate-200 px-2 py-1 bg-white text-slate-600 focus:outline-none focus:ring-1 focus:ring-slate-400"
                            >
                              {STAGES.map((s) => (
                                <option key={s} value={s} className="capitalize">{s.replace(/_/g, " ")}</option>
                              ))}
                            </select>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="divide-y divide-slate-100">
              {filtered.map((l) => (
                <button key={l.id} onClick={() => { setEditing(l); setDialog(true); }}
                  className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 text-left">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 flex items-center gap-2">
                      {l.full_name || "Unnamed lead"}
                      {l.do_not_contact && <Ban className="w-3.5 h-3.5 text-rose-500" />}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {companyName(l.company_id)} · {l.phone ? <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3 text-slate-400" /><a href={`tel:${l.phone}`} className="hover:text-indigo-600 underline decoration-dotted underline-offset-2">{l.phone}</a></span> : l.email || "no contact"}
                    </div>
                  </div>
                  <StatusBadge value={l.lifecycle_stage} styles={STAGE_STYLES} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <LeadDialog open={dialog} onOpenChange={setDialog} lead={editing} companies={visibleCompanies} defaultCompanyId={null} onSaved={load} />
      <BulkImportDialog open={importDialog} onOpenChange={setImportDialog} lockedEntity="Lead" defaultCompanyId={null} companies={visibleCompanies} onDone={load} />
    </div>
  );
}
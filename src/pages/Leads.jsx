const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import React, { useState, useEffect, useCallback, useMemo } from "react";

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
import { Users, Plus, Ban, Upload, Search } from "lucide-react";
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
                {companies.map((c) => <SelectItem key={c.id} value={c.id}>{c.display_name}</SelectItem>)}
              </SelectContent>
            </Select>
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
                      {companyName(l.company_id)} · {l.phone || l.email || "no contact"}
                    </div>
                  </div>
                  <StatusBadge value={l.lifecycle_stage} styles={STAGE_STYLES} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <LeadDialog open={dialog} onOpenChange={setDialog} lead={editing} companies={companies} onSaved={load} />
      <BulkImportDialog open={importDialog} onOpenChange={setImportDialog} lockedEntity="Lead" companies={companies} onDone={load} />
    </div>
  );
}
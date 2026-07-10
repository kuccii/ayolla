import { db } from '@/lib/db';

import React, { useState, useEffect, useCallback, useMemo } from "react";

import { useCompanies } from "@/hooks/useCompanies";
import PageHeader from "@/components/layout/PageHeader";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import { SkeletonList } from "@/components/common/SkeletonCard";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import InteractionRow from "@/components/interactions/InteractionRow";
import InteractionDialog from "@/components/interactions/InteractionDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { PhoneCall, Plus, Search, Trash2 } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";

export default function Interactions() {
  const { companies } = useCompanies();
  const { user } = useAuth();
  const { toast } = useToast();
  const isAgent = user?.role !== "admin";
  const [interactions, setInteractions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dialog, setDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = isAgent
        ? await db.entities.Interaction.filter({ agent_id: user.id }, "-started_at", 500)
        : await db.entities.Interaction.list("-started_at", 500);
      setInteractions(data);
    } catch (err) {
      setError(err.message || "Failed to load interactions");
    } finally {
      setLoading(false);
    }
  }, [isAgent, user?.id]);
  useEffect(() => { load(); }, [load]);

  // Realtime: refetch when interactions change
  useEffect(() => {
    const unsub = db.entities.Interaction.subscribe(() => load());
    return () => unsub();
  }, [load]);

  const visibleCompanies = useMemo(() => {
    if (!isAgent) return companies;
    return companies.filter((c) => c.assigned_account_manager_id === user?.id);
  }, [companies, isAgent, user?.id]);

  const companyName = (id) => companies.find((c) => c.id === id)?.display_name || "—";

  const filtered = useMemo(() => {
    let result = filter === "all" ? interactions : interactions.filter((i) => i.company_id === filter);
    if (q.trim()) {
      const query = q.toLowerCase();
      result = result.filter((i) =>
        (i.notes || "").toLowerCase().includes(query) ||
        (i.channel || "").toLowerCase().includes(query) ||
        (i.outcome || "").toLowerCase().includes(query) ||
        companyName(i.company_id).toLowerCase().includes(query)
      );
    }
    return result;
  }, [interactions, filter, q, companies]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await db.entities.Interaction.delete(deleteTarget.id);
    toast({ title: "Interaction deleted" });
    setDeleteTarget(null);
    load();
  };

  return (
    <div>
      <PageHeader title={isAgent ? "My Interactions" : "Interactions"} subtitle={isAgent ? "Calls and messages you've logged." : "Every logged call, email, and message."}>
        <Button onClick={() => { setEditing(null); setDialog(true); }}>
          <Plus className="w-4 h-4 mr-1.5" /> Log interaction
        </Button>
      </PageHeader>
      <div className="p-5 sm:p-8">
        <div className="mb-5 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes, channel, outcome…" className="pl-9" />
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
        </div>

        {loading ? (
          <SkeletonList rows={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200">
            <EmptyState icon={PhoneCall} title="No interactions logged"
              description="Log a call or message to build activity history and reporting."
              actionLabel="Log interaction" onAction={() => { setEditing(null); setDialog(true); }} />
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
            {filtered.map((i) => (
              <div key={i.id} className="relative group">
                <InteractionRow
                  interaction={i}
                  companyName={companyName(i.company_id)}
                  onEdit={() => { setEditing(i); setDialog(true); }}
                  onTranscribeRetry={load}
                />
                <button
                  onClick={() => setDeleteTarget(i)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity p-1.5 rounded-md hover:bg-rose-50 text-slate-300 hover:text-rose-500"
                  title="Delete interaction"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      <InteractionDialog
        open={dialog}
        onOpenChange={setDialog}
        interaction={editing}
        companies={visibleCompanies}
        defaultCompanyId={null}
        onSaved={load}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete interaction?"
        description="This will permanently remove the interaction and its transcript. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </div>
  );
}
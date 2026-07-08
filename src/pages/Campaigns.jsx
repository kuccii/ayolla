const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import React, { useState, useEffect, useCallback } from "react";

import { useCompanies } from "@/hooks/useCompanies";
import PageHeader from "@/components/layout/PageHeader";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import { SkeletonGrid } from "@/components/common/SkeletonCard";
import CampaignDialog from "@/components/campaigns/CampaignDialog";
import CampaignCard from "@/components/campaigns/CampaignCard";
import { Button } from "@/components/ui/button";
import { Megaphone, Plus, Upload } from "lucide-react";
import BulkImportDialog from "@/components/companyhub/BulkImportDialog";

export default function Campaigns() {
  const { companies } = useCompanies();
  const [campaigns, setCampaigns] = useState([]);
  const [interactions, setInteractions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dialog, setDialog] = useState(false);
  const [importDialog, setImportDialog] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [c, i] = await Promise.all([
        db.entities.Campaign.list("-created_date", 200),
        db.entities.Interaction.list("-created_date", 1000),
      ]);
      setCampaigns(c); setInteractions(i);
    } catch (err) {
      setError(err.message || "Failed to load campaigns");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const companyName = (id) => companies.find((c) => c.id === id)?.display_name || "";

  return (
    <div>
      <PageHeader title="Campaigns" subtitle="Live monitoring of every outreach push.">
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setImportDialog(true)}>
            <Upload className="w-4 h-4 mr-1.5" /> Import
          </Button>
          <Button onClick={() => { setEditing(null); setDialog(true); }}>
            <Plus className="w-4 h-4 mr-1.5" /> New campaign
          </Button>
        </div>
      </PageHeader>
      <div className="p-5 sm:p-8">
        {loading ? (
          <SkeletonGrid cards={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : campaigns.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200">
            <EmptyState icon={Megaphone} title="No campaigns yet"
              description="Create a campaign to organize outreach and monitor its progress."
              actionLabel="New campaign" onAction={() => { setEditing(null); setDialog(true); }} />
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {campaigns.map((c) => (
              <CampaignCard key={c.id} campaign={c} companyName={companyName(c.company_id)}
                interactions={interactions} onChanged={load}
                onEdit={(camp) => { setEditing(camp); setDialog(true); }} />
            ))}
          </div>
        )}
      </div>
      <CampaignDialog open={dialog} onOpenChange={setDialog} campaign={editing} companies={companies} onSaved={load} />
      <BulkImportDialog open={importDialog} onOpenChange={setImportDialog} lockedEntity="Campaign" companies={companies} onDone={load} />
    </div>
  );
}
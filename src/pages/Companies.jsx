import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useCompanies } from "@/hooks/useCompanies";
import PageHeader from "@/components/layout/PageHeader";
import StatusBadge from "@/components/common/StatusBadge";
import EmptyState from "@/components/common/EmptyState";
import CompanyDialog from "@/components/companies/CompanyDialog";
import { STATUS_STYLES } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Building2, Plus, Search, Upload } from "lucide-react";
import BulkImportDialog from "@/components/companyhub/BulkImportDialog";
import ErrorState from "@/components/common/ErrorState";
import { SkeletonGrid } from "@/components/common/SkeletonCard";

export default function Companies() {
  const { companies, loading, error, reload } = useCompanies();
  const [dialog, setDialog] = useState(false);
  const [importDialog, setImportDialog] = useState(false);
  const [q, setQ] = useState("");

  const filtered = companies.filter((c) =>
    (c.display_name || "").toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div>
      <PageHeader title="Clients" subtitle="Every company you serve.">
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setImportDialog(true)}>
            <Upload className="w-4 h-4 mr-1.5" /> Import
          </Button>
          <Button onClick={() => setDialog(true)}>
            <Plus className="w-4 h-4 mr-1.5" /> New client
          </Button>
        </div>
      </PageHeader>
      <div className="p-5 sm:p-8">
        <div className="relative mb-5 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search clients…" className="pl-9" />
        </div>

        {loading ? (
          <SkeletonGrid cards={4} />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200">
            <EmptyState
              icon={Building2}
              title="No clients yet"
              description="Add your first client company to start tracking its outreach and support."
              actionLabel="New client"
              onAction={() => setDialog(true)}
            />
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((c) => (
              <Link
                key={c.id}
                to={`/companies/${c.id}`}
                className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-md hover:border-slate-300 transition-all"
              >
                <div className="flex items-start justify-between">
                  <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center text-sm font-semibold">
                    {(c.display_name || "?").slice(0, 2).toUpperCase()}
                  </div>
                  <StatusBadge value={c.status} styles={STATUS_STYLES} />
                </div>
                <div className="mt-4 font-semibold text-slate-900">{c.display_name}</div>
                <div className="text-sm text-slate-400">{c.industry || "—"}</div>
                <div className="mt-4 flex items-center gap-2 text-xs">
                  <span className="px-2 py-1 rounded-md bg-slate-100 text-slate-600 capitalize">
                    {(c.contract_type || "").replace(/_/g, " ")}
                  </span>
                  <span className="px-2 py-1 rounded-md bg-slate-100 text-slate-600 capitalize">
                    {(c.billing_model || "").replace(/_/g, " ")}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
      <CompanyDialog open={dialog} onOpenChange={setDialog} onSaved={reload} />
      <BulkImportDialog open={importDialog} onOpenChange={setImportDialog} lockedEntity="Company" onDone={reload} />
    </div>
  );
}
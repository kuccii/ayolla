const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import React, { useState, useRef, useEffect } from "react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Loader2, UploadCloud, FileSpreadsheet, AlertCircle, CheckCircle2 } from "lucide-react";

const ENTITY_OPTIONS = [
  { value: "Lead", label: "Leads", needsCompany: true, fields: "full_name, phone, email, source, lifecycle_stage",
    schema: { type: "object", properties: {
      full_name: { type: "string" }, phone: { type: "string" }, email: { type: "string" },
      source: { type: "string" }, lifecycle_stage: { type: "string" }, do_not_contact: { type: "boolean" },
    } } },
  { value: "ClientContact", label: "Client Contacts", needsCompany: true, fields: "full_name, role_title, email, phone, is_primary",
    schema: { type: "object", properties: {
      full_name: { type: "string" }, role_title: { type: "string" }, email: { type: "string" },
      phone: { type: "string" }, is_primary: { type: "boolean" },
    } } },
  { value: "Company", label: "Companies", needsCompany: false, fields: "display_name, legal_name, industry, contract_type, status",
    schema: { type: "object", properties: {
      display_name: { type: "string" }, legal_name: { type: "string" }, industry: { type: "string" },
      contract_type: { type: "string" }, billing_model: { type: "string" }, status: { type: "string" },
      sla_response_time_mins: { type: "number" }, inbound_phone_number: { type: "string" }, notes: { type: "string" },
    } } },
  { value: "Campaign", label: "Campaigns", needsCompany: true, fields: "name, goal, status, start_date, end_date",
    schema: { type: "object", properties: {
      name: { type: "string" }, goal: { type: "string" }, status: { type: "string" },
      start_date: { type: "string", format: "date" }, end_date: { type: "string", format: "date" },
    } } },
  { value: "FollowUpTask", label: "Follow-up Tasks", needsCompany: true, fields: "description, due_date, status, assigned_to",
    schema: { type: "object", properties: {
      description: { type: "string" }, due_date: { type: "string", format: "date" },
      status: { type: "string" }, assigned_to: { type: "string" }, lead_id: { type: "string" }, interaction_id: { type: "string" },
    } } },
  { value: "Interaction", label: "Interactions", needsCompany: true, fields: "direction, channel, status, outcome, started_at, notes",
    schema: { type: "object", properties: {
      direction: { type: "string" }, channel: { type: "string" }, status: { type: "string" },
      outcome: { type: "string" }, started_at: { type: "string", format: "date-time" },
      ended_at: { type: "string", format: "date-time" }, duration_seconds: { type: "number" },
      notes: { type: "string" }, lead_id: { type: "string" }, agent_id: { type: "string" },
    } } },
];

export default function BulkImportDialog({ open, onOpenChange, defaultCompanyId, lockedEntity, companies, onDone }) {
  const [entityType, setEntityType] = useState(lockedEntity || "Lead");
  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [file, setFile] = useState(null);
  const [fileUrl, setFileUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (lockedEntity) setEntityType(lockedEntity);
  }, [lockedEntity]);

  const currentEntity = ENTITY_OPTIONS.find((e) => e.value === entityType);
  const needsCompanyPicker = currentEntity?.needsCompany && !defaultCompanyId;

  const reset = () => {
    setFile(null); setFileUrl(""); setResult(null); setError(""); setSelectedCompanyId("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const handleFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f); setError(""); setResult(null);
    setUploading(true);
    try {
      const { file_url } = await db.integrations.Core.UploadFile({ file: f });
      setFileUrl(file_url);
    } catch {
      setError("Failed to upload file. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleImport = async () => {
    if (!fileUrl) { setError("Please upload a file first."); return; }
    if (needsCompanyPicker && !selectedCompanyId) { setError("Please select a client first."); return; }
    setProcessing(true); setError(""); setResult(null);
    try {
      const schema = currentEntity.schema;
      const res = await db.integrations.Core.ExtractDataFromUploadedFile({
        file_url: fileUrl,
        json_schema: { type: "object", properties: { records: { type: "array", items: { type: "object", properties: schema.properties } } } },
      });
      if (res.status === "error") { setError(res.details || "Failed to parse file."); setProcessing(false); return; }
      const raw = res.output;
      let records;
      if (Array.isArray(raw)) {
        records = raw;
      } else if (raw && Array.isArray(raw.records)) {
        records = raw.records;
      } else if (raw && typeof raw === "object") {
        records = [raw];
      } else {
        records = [];
      }
      if (records.length === 0) { setError("No records found in file."); setProcessing(false); return; }

      const companyId = defaultCompanyId || selectedCompanyId;
      const finalRecords = currentEntity?.needsCompany && companyId
        ? records.map((r) => ({ ...r, company_id: r.company_id || companyId }))
        : records;

      const batchSize = 100;
      let totalSuccess = 0;
      for (let i = 0; i < finalRecords.length; i += batchSize) {
        const batch = finalRecords.slice(i, i + batchSize);
        await db.entities[entityType].bulkCreate(batch);
        totalSuccess += batch.length;
      }
      setResult({ total: finalRecords.length, imported: totalSuccess });
      onDone?.();
    } catch (err) {
      setError(err.message || "Import failed. Check the file format and try again.");
    } finally {
      setProcessing(false);
    }
  };

  const handleClose = (v) => {
    if (!v) reset();
    onOpenChange(v);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Bulk import {currentEntity?.label.toLowerCase() || "data"}</DialogTitle>
          <DialogDescription>Upload a CSV or Excel file to import records in bulk.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!lockedEntity && (
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1.5 block">What are you importing?</label>
              <Select value={entityType} onValueChange={(v) => { setEntityType(v); setResult(null); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ENTITY_OPTIONS.map((e) => <SelectItem key={e.value} value={e.value}>{e.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          {needsCompanyPicker && (
            <div>
              <label className="text-sm font-medium text-slate-700 mb-1.5 block">Assign to client</label>
              <Select value={selectedCompanyId} onValueChange={setSelectedCompanyId}>
                <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                <SelectContent>
                  {(companies || []).map((c) => <SelectItem key={c.id} value={c.id}>{c.display_name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}

          <div>
            <label className="text-sm font-medium text-slate-700 mb-1.5 block">File</label>
            <div
              onClick={() => inputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center cursor-pointer hover:border-slate-400 transition-colors"
            >
              {uploading ? (
                <div className="flex flex-col items-center gap-2 text-slate-500">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span className="text-sm">Uploading…</span>
                </div>
              ) : file ? (
                <div className="flex flex-col items-center gap-2 text-slate-700">
                  <FileSpreadsheet className="w-6 h-6 text-emerald-600" />
                  <span className="text-sm font-medium">{file.name}</span>
                  <span className="text-xs text-slate-400">Click to replace</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 text-slate-400">
                  <UploadCloud className="w-6 h-6" />
                  <span className="text-sm">Click to upload CSV or Excel</span>
                </div>
              )}
              <input ref={inputRef} type="file" accept=".csv,.xlsx,.xls,.json" onChange={handleFile} className="hidden" />
            </div>
            {currentEntity && (
              <p className="text-xs text-slate-400 mt-1.5">Expected columns: {currentEntity.fields}</p>
            )}
          </div>

          {defaultCompanyId && currentEntity?.needsCompany && (
            <p className="text-xs text-slate-400">Records will be linked to this company automatically.</p>
          )}

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-rose-50 text-rose-700 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" /> {error}
            </div>
          )}

          {result && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-50 text-emerald-700 text-sm">
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
              Successfully imported {result.imported} of {result.total} records.
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleClose(false)}>Close</Button>
          <Button onClick={handleImport} disabled={!fileUrl || processing || uploading || (needsCompanyPicker && !selectedCompanyId)}>
            {processing ? (
              <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Importing…</>
            ) : (
              "Import data"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
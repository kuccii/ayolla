const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import React, { useState, useEffect } from "react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";

export default function DocumentDialog({ open, onOpenChange, companyId, doc, onSaved }) {
  const [form, setForm] = useState({
    title: doc?.title || "",
    document_type: doc?.document_type || "other",
    file_url: doc?.file_url || "",
    notes: doc?.notes || "",
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  React.useEffect(() => {
    if (open) {
      setForm({
        title: doc?.title || "",
        document_type: doc?.document_type || "other",
        file_url: doc?.file_url || "",
        notes: doc?.notes || "",
      });
    }
  }, [open, doc]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await db.integrations.Core.UploadFile({ file });
      set("file_url", file_url);
      if (!form.title) set("title", file.name.replace(/\.[^.]+$/, ""));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (doc) {
        await db.entities.CompanyDocument.update(doc.id, { ...form, company_id: companyId });
      } else {
        await db.entities.CompanyDocument.create({ ...form, company_id: companyId });
      }
      onSaved?.();
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{doc ? "Edit document" : "Add document"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Title</Label>
            <Input value={form.title} onChange={(e) => set("title", e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label>Upload file</Label>
            <div className="flex items-center gap-2">
              <Input type="file" onChange={handleFile} disabled={uploading} className="flex-1" />
              {uploading && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
            </div>
            {form.file_url && (
              <p className="text-xs text-emerald-600 truncate">✓ {form.file_url.split("/").pop()}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={3} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving || !form.file_url}>
              {saving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />} Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
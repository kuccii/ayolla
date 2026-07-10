import { db } from '@/lib/db';

import React, { useState, useEffect } from "react";

import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Upload, CheckCircle2, Loader2, Phone, Mail } from "lucide-react";

const EMPTY = {
  company_id: "", direction: "outbound", channel: "call", campaign_id: "",
  lead_id: "", status: "attempted", outcome: "n_a",
  started_at: "", ended_at: "", duration_seconds: "", notes: "", recording_url: "",
};

export default function InteractionDialog({ open, onOpenChange, interaction, companies, defaultCompanyId, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [leads, setLeads] = useState([]);
  const [campaigns, setCampaigns] = useState([]);

  const isEditing = !!interaction;

  useEffect(() => {
    if (open) {
      if (interaction) {
        setForm({
          ...EMPTY,
          ...interaction,
          started_at: interaction.started_at ? interaction.started_at.slice(0, 16) : "",
          ended_at: interaction.ended_at ? interaction.ended_at.slice(0, 16) : "",
          duration_seconds: interaction.duration_seconds || "",
          campaign_id: interaction.campaign_id || "",
          lead_id: interaction.lead_id || "",
        });
      } else {
        setForm({ ...EMPTY, company_id: defaultCompanyId || "", started_at: new Date().toISOString().slice(0, 16) });
      }
    }
  }, [open, interaction, defaultCompanyId]);

  const companyId = form.company_id;
  useEffect(() => {
    if (!companyId) { setLeads([]); setCampaigns([]); return; }
    (async () => {
      const [l, c] = await Promise.all([
        db.entities.Lead.filter({ company_id: companyId }, "-created_date", 300),
        db.entities.Campaign.filter({ company_id: companyId }, "-created_date", 100),
      ]);
      setLeads(l); setCampaigns(c);
    })();
  }, [companyId]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const { file_url } = await db.integrations.Core.UploadFile({ file });
    set("recording_url", file_url);
    setUploading(false);
  };

  const submit = async () => {
    setSaving(true);
    let duration = form.duration_seconds !== "" && form.duration_seconds !== null && form.duration_seconds !== undefined
      ? Number(form.duration_seconds) : null;
    if ((duration === null || isNaN(duration)) && form.started_at && form.ended_at) {
      duration = Math.max(0, Math.round((new Date(form.ended_at) - new Date(form.started_at)) / 1000));
    }
    const payload = {
      ...form,
      duration_seconds: duration,
      campaign_id: form.campaign_id || null,
      lead_id: form.lead_id || null,
      ended_at: form.ended_at || null,
    };

    if (isEditing) {
      // Update existing interaction
      await db.entities.Interaction.update(interaction.id, payload);
      // If a new recording was added, queue transcription
      if (form.recording_url && form.recording_url !== interaction.recording_url) {
        db.integrations.Core.TranscribeAudio({ audio_url: form.recording_url })
          .then((res) => {
            const transcript = typeof res === "string" ? res : res?.text || res?.transcript || "";
            db.entities.Interaction.update(interaction.id, { transcript, transcript_status: "completed" })
              .then(() => onSaved?.());
          })
          .catch(() => {
            db.entities.Interaction.update(interaction.id, { transcript_status: "failed" });
          });
      }
    } else {
      // Create new interaction
      const user = await db.auth.me();
      const created = await db.entities.Interaction.create({
        ...payload,
        agent_id: user.id,
        transcript_status: form.recording_url ? "pending" : null,
      });

      if (form.recording_url) {
        db.integrations.Core.TranscribeAudio({ audio_url: form.recording_url })
          .then((res) => {
            const transcript = typeof res === "string" ? res : res?.text || res?.transcript || "";
            db.entities.Interaction.update(created.id, { transcript, transcript_status: "completed" })
              .then(() => onSaved?.());
          })
          .catch(() => {
            db.entities.Interaction.update(created.id, { transcript_status: "failed" });
          });
      }

      if (form.outcome === "follow_up_needed") {
        const due = new Date();
        due.setDate(due.getDate() + 2);
        await db.entities.FollowUpTask.create({
          company_id: form.company_id,
          interaction_id: created.id,
          lead_id: form.lead_id || null,
          assigned_to: user.id,
          due_date: due.toISOString().slice(0, 10),
          status: "open",
          description: `Follow up on interaction (${form.channel})`,
        });
      }
    }

    setSaving(false);
    onOpenChange(false);
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{isEditing ? "Edit interaction" : "Log interaction"}</DialogTitle></DialogHeader>
        <div className="grid gap-4 py-2">
          {!isEditing && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500 mr-0.5">Template:</span>
              {[
                { label: "Cold call", icon: Phone, vals: { channel: "call", direction: "outbound", outcome: "n_a" } },
                { label: "Follow-up", icon: Phone, vals: { channel: "call", direction: "outbound", outcome: "follow_up_needed" } },
                { label: "Welcome email", icon: Mail, vals: { channel: "email", direction: "outbound", notes: "Welcome! We're excited to work with you." } },
                { label: "Support call", icon: Phone, vals: { channel: "call", direction: "inbound", outcome: "resolved" } },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button key={t.label} type="button" onClick={() => setForm((f) => ({ ...f, ...t.vals }))}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-300 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100 transition-colors">
                    <Icon className="w-3 h-3" /> {t.label}
                  </button>
                );
              })}
            </div>
          )}
          {!defaultCompanyId && (
            <div className="grid gap-2">
              <Label>Client</Label>
              <Select value={form.company_id} onValueChange={(v) => set("company_id", v)}>
                <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                <SelectContent>
                  {(companies || []).map((c) => (
                    <SelectItem key={c.id} value={c.id}>{c.display_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Direction</Label>
              <Select value={form.direction} onValueChange={(v) => set("direction", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["outbound", "inbound"].map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Channel</Label>
              <Select value={form.channel} onValueChange={(v) => set("channel", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["call", "email", "sms", "chat", "social"].map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Lead</Label>
              <Select value={form.lead_id} onValueChange={(v) => set("lead_id", v)} disabled={!companyId}>
                <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                <SelectContent>
                  {leads.map((l) => <SelectItem key={l.id} value={l.id}>{l.full_name || l.phone || l.email || "Unnamed"}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Campaign</Label>
              <Select value={form.campaign_id} onValueChange={(v) => set("campaign_id", v)} disabled={!companyId}>
                <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                <SelectContent>
                  {campaigns.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["attempted", "connected", "no_answer", "voicemail", "completed", "escalated"].map((s) => (
                    <SelectItem key={s} value={s} className="capitalize">{s.replace(/_/g, " ")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Outcome</Label>
              <Select value={form.outcome} onValueChange={(v) => set("outcome", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["converted", "follow_up_needed", "not_interested", "resolved", "unresolved", "n_a"].map((s) => (
                    <SelectItem key={s} value={s} className="capitalize">{s.replace(/_/g, " ").replace("n a", "N/A")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Started</Label>
              <Input type="datetime-local" value={form.started_at} onChange={(e) => set("started_at", e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label>Ended</Label>
              <Input type="datetime-local" value={form.ended_at} onChange={(e) => set("ended_at", e.target.value)} />
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Notes</Label>
            <Textarea value={form.notes} onChange={(e) => set("notes", e.target.value)} rows={2} />
          </div>
          <div className="grid gap-2">
            <Label>Call recording</Label>
            <label className="flex items-center gap-3 rounded-lg border border-dashed border-slate-300 px-4 py-3 cursor-pointer hover:bg-slate-50">
              {uploading ? <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                : form.recording_url ? <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                : <Upload className="w-4 h-4 text-slate-400" />}
              <span className="text-sm text-slate-500">
                {uploading ? "Uploading…" : form.recording_url ? "Recording attached — queued for transcription" : "Upload audio file"}
              </span>
              <input type="file" accept="audio/*" className="hidden" onChange={upload} />
            </label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={saving || !form.company_id}>
            {saving ? "Saving..." : isEditing ? "Update interaction" : "Save interaction"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
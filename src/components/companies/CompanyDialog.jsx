const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import React, { useState, useEffect } from "react";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const EMPTY = {
  legal_name: "",
  display_name: "",
  industry: "",
  contract_type: "outreach",
  billing_model: "retainer",
  status: "prospect",
  sla_response_time_mins: "",
  inbound_phone_number: "",
  contract_start: "",
  contract_end: "",
  notes: "",
};

export default function CompanyDialog({ open, onOpenChange, company, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setForm(company ? { ...EMPTY, ...company } : EMPTY);
  }, [open, company]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = async () => {
    setSaving(true);
    const payload = {
      ...form,
      sla_response_time_mins: form.sla_response_time_mins
        ? Number(form.sla_response_time_mins)
        : null,
    };
    if (company?.id) await db.entities.Company.update(company.id, payload);
    else await db.entities.Company.create(payload);
    setSaving(false);
    onOpenChange(false);
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{company ? "Edit client" : "New client"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label>Display name</Label>
            <Input value={form.display_name} onChange={(e) => set("display_name", e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label>Legal name</Label>
            <Input value={form.legal_name} onChange={(e) => set("legal_name", e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Industry</Label>
              <Input value={form.industry} onChange={(e) => set("industry", e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => set("status", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["prospect", "active", "paused", "churned"].map((s) => (
                    <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Contract type</Label>
              <Select value={form.contract_type} onValueChange={(v) => set("contract_type", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["support", "outreach", "both"].map((s) => (
                    <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Billing model</Label>
              <Select value={form.billing_model} onValueChange={(v) => set("billing_model", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["per_seat", "per_call", "retainer", "commission"].map((s) => (
                    <SelectItem key={s} value={s} className="capitalize">{s.replace(/_/g, " ")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>Contract start</Label>
              <Input type="date" value={form.contract_start || ""} onChange={(e) => set("contract_start", e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label>Contract end</Label>
              <Input type="date" value={form.contract_end || ""} onChange={(e) => set("contract_end", e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label>SLA response (mins)</Label>
              <Input type="number" value={form.sla_response_time_mins ?? ""} onChange={(e) => set("sla_response_time_mins", e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label>Inbound number</Label>
              <Input value={form.inbound_phone_number || ""} onChange={(e) => set("inbound_phone_number", e.target.value)} />
            </div>
          </div>
          <div className="grid gap-2">
            <Label>Notes</Label>
            <Textarea value={form.notes || ""} onChange={(e) => set("notes", e.target.value)} rows={3} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={saving || !form.display_name || !form.contract_type}>
            {saving ? "Saving..." : "Save client"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
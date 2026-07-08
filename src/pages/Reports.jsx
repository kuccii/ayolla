const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import React, { useState, useEffect, useMemo } from "react";

import { useCompanies } from "@/hooks/useCompanies";
import PageHeader from "@/components/layout/PageHeader";
import StatCard from "@/components/common/StatCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend,
} from "recharts";
import { Download, PhoneCall, TrendingUp, Clock, AlertTriangle, Mail } from "lucide-react";
import ErrorState from "@/components/common/ErrorState";
import { SkeletonStat, SkeletonList } from "@/components/common/SkeletonCard";
import { format, subDays } from "date-fns";
import { useToast } from "@/components/ui/use-toast";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

const CHANNEL_COLORS = ["#0f172a", "#475569", "#94a3b8", "#cbd5e1", "#e2e8f0"];

export default function Reports() {
  const { companies } = useCompanies();
  const { toast } = useToast();
  const [interactions, setInteractions] = useState([]);
  const [users, setUsers] = useState([]);
  const [company, setCompany] = useState("all");
  const [view, setView] = useState("internal");
  const [from, setFrom] = useState(format(subDays(new Date(), 30), "yyyy-MM-dd"));
  const [to, setTo] = useState(format(new Date(), "yyyy-MM-dd"));
  const [emailDialog, setEmailDialog] = useState(false);
  const [emailTo, setEmailTo] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [i, u] = await Promise.all([
          db.entities.Interaction.list("-started_at", 2000),
          db.entities.User.list("-created_date", 200).catch(() => []),
        ]);
        setInteractions(i); setUsers(u);
      } catch (err) {
        setError(err.message || "Failed to load report data");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = useMemo(() => {
    const f = new Date(from); const t = new Date(to); t.setHours(23, 59, 59);
    return interactions.filter((i) => {
      if (company !== "all" && i.company_id !== company) return false;
      const d = i.started_at ? new Date(i.started_at) : new Date(i.created_date);
      return d >= f && d <= t;
    });
  }, [interactions, company, from, to]);

  const total = filtered.length;
  const conversions = filtered.filter((i) => ["converted", "resolved"].includes(i.outcome)).length;
  const convRate = total ? Math.round((conversions / total) * 100) : 0;
  const escalations = filtered.filter((i) => i.status === "escalated").length;
  const durations = filtered.filter((i) => i.duration_seconds).map((i) => i.duration_seconds);
  const avgHandle = durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0;

  const byChannel = useMemo(() => {
    const m = {};
    filtered.forEach((i) => { m[i.channel] = (m[i.channel] || 0) + 1; });
    return Object.entries(m).map(([name, value]) => ({ name, value }));
  }, [filtered]);

  const byDay = useMemo(() => {
    const m = {};
    filtered.forEach((i) => {
      const d = format(new Date(i.started_at || i.created_date), "MMM d");
      m[d] = (m[d] || 0) + 1;
    });
    return Object.entries(m).slice(-14).map(([name, count]) => ({ name, count }));
  }, [filtered]);

  const byAgent = useMemo(() => {
    const m = {};
    filtered.forEach((i) => { if (i.agent_id) m[i.agent_id] = (m[i.agent_id] || 0) + 1; });
    const name = (id) => users.find((u) => u.id === id)?.full_name || "Agent";
    return Object.entries(m).map(([id, count]) => ({ name: name(id), count })).sort((a, b) => b.count - a.count);
  }, [filtered, users]);

  const exportCsv = () => {
    const rows = [["Date", "Direction", "Channel", "Status", "Outcome", "Duration(s)"]];
    filtered.forEach((i) => rows.push([
      i.started_at || i.created_date, i.direction, i.channel, i.status, i.outcome, i.duration_seconds || "",
    ]));
    if (view === "internal") rows[0].push("Agent");
    if (view === "internal") filtered.forEach((i, idx) => {
      rows[idx + 1].push(users.find((u) => u.id === i.agent_id)?.full_name || "");
    });
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `report_${company}_${from}_${to}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const sendReport = async () => {
    setSending(true);
    try {
      const companyName = company === "all" ? "All clients" : companies.find((c) => c.id === company)?.display_name || "Client";
      const body = `<h2>Operations Report: ${companyName}</h2>
        <p><strong>Period:</strong> ${from} to ${to}</p>
        <ul>
          <li>Total interactions: ${total}</li>
          <li>Conversion rate: ${convRate}%</li>
          <li>Avg handle time: ${Math.floor(avgHandle / 60)}m ${avgHandle % 60}s</li>
          ${view === "internal" ? `<li>Escalations: ${escalations}</li>` : ""}
        </ul>
        <p>By channel: ${byChannel.map((c) => `${c.name}: ${c.value}`).join(", ")}</p>`;
      await db.integrations.Core.SendEmail({ to: emailTo, subject: `Operations Report — ${companyName}`, body });
      toast({ title: "Report sent", description: `Email sent to ${emailTo}` });
      setEmailDialog(false); setEmailTo("");
    } catch (err) {
      toast({ title: "Failed to send", description: err.message, variant: "destructive" });
    }
    setSending(false);
  };

  return (
    <div>
      <PageHeader title="Reports" subtitle="Explore performance, then export or share.">
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setEmailDialog(true)}>
            <Mail className="w-4 h-4 mr-1.5" /> Email report
          </Button>
          <Button variant="outline" onClick={exportCsv}>
            <Download className="w-4 h-4 mr-1.5" /> Export CSV
          </Button>
        </div>
      </PageHeader>
      <div className="p-5 sm:p-8 space-y-6">
        {loading ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => <SkeletonStat key={i} />)}
            </div>
            <SkeletonList rows={5} />
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => window.location.reload()} />
        ) : (
        <>
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-end gap-4">
          <div className="grid gap-1.5">
            <label className="text-xs text-slate-500">Client</label>
            <Select value={company} onValueChange={setCompany}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All clients</SelectItem>
                {companies.map((c) => <SelectItem key={c.id} value={c.id}>{c.display_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs text-slate-500">From</label>
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs text-slate-500">To</label>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
          </div>
          <div className="grid gap-1.5">
            <label className="text-xs text-slate-500">Audience</label>
            <div className="flex rounded-lg border border-slate-200 p-0.5">
              {["internal", "client"].map((v) => (
                <button key={v} onClick={() => setView(v)}
                  className={`px-3 py-1.5 rounded-md text-sm font-medium capitalize transition-colors ${
                    view === v ? "bg-slate-900 text-white" : "text-slate-500"}`}>
                  {v}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Interactions" value={total} icon={PhoneCall} />
          <StatCard label={view === "client" ? "Resolution / conversion" : "Conversion rate"} value={`${convRate}%`} icon={TrendingUp} />
          <StatCard label="Avg handle time" value={`${Math.floor(avgHandle / 60)}m ${avgHandle % 60}s`} icon={Clock} />
          {view === "internal" && <StatCard label="Escalations" value={escalations} icon={AlertTriangle} />}
          {view === "client" && <StatCard label="Conversions" value={conversions} icon={TrendingUp} />}
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 lg:col-span-2">
            <h3 className="font-semibold text-slate-900 mb-4">Volume over time</h3>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={byDay}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#0f172a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 mb-4">By channel</h3>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie data={byChannel} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80}>
                  {byChannel.map((_, i) => <Cell key={i} fill={CHANNEL_COLORS[i % CHANNEL_COLORS.length]} />)}
                </Pie>
                <Legend />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {view === "internal" && (
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="font-semibold text-slate-900 mb-4">Agent productivity</h3>
            {byAgent.length === 0 ? (
              <p className="text-sm text-slate-400">No agent activity in range.</p>
            ) : (
              <div className="space-y-3">
                {byAgent.map((a) => {
                  const max = byAgent[0].count || 1;
                  return (
                    <div key={a.name} className="flex items-center gap-3">
                      <span className="text-sm text-slate-600 w-40 truncate">{a.name}</span>
                      <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-slate-900 rounded-full" style={{ width: `${(a.count / max) * 100}%` }} />
                      </div>
                      <span className="text-sm font-medium text-slate-900 w-10 text-right">{a.count}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        </>
        )}
      </div>

      <Dialog open={emailDialog} onOpenChange={setEmailDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Email report</DialogTitle></DialogHeader>
          <div className="grid gap-4 py-2">
            <div className="grid gap-2">
              <Label>Recipient email</Label>
              <Input type="email" value={emailTo} onChange={(e) => setEmailTo(e.target.value)} placeholder="client@example.com" />
            </div>
            <p className="text-xs text-slate-400">Sends a summary of the current filtered report for {from} to {to}.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEmailDialog(false)}>Cancel</Button>
            <Button onClick={sendReport} disabled={sending || !emailTo}>
              {sending ? "Sending..." : "Send report"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
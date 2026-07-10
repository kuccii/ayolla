import { db } from '@/lib/db';

import React, { useEffect, useState, useRef } from "react";

import { useAuth } from "@/lib/AuthContext";
import { Link } from "react-router-dom";
import PageHeader from "@/components/layout/PageHeader";
import StatCard from "@/components/common/StatCard";
import StatusBadge from "@/components/common/StatusBadge";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import { SkeletonStat, SkeletonList } from "@/components/common/SkeletonCard";
import { useFetch } from "@/hooks/useFetch";
import { useCompanies } from "@/hooks/useCompanies";
import { TASK_STYLES, STAGE_STYLES, INTERACTION_STATUS_STYLES } from "@/lib/format";
import {
  BarChart, Bar, XAxis, ResponsiveContainer, Tooltip,
} from "recharts";
import {
  PhoneCall, ListChecks, Briefcase, TrendingUp, ArrowRight, Clock, CheckCircle2, Play, Square, Calendar, Phone,
} from "lucide-react";
import { differenceInDays, format, subDays, isSameDay } from "date-fns";

export default function AgentDashboard() {
  const { user } = useAuth();

  const { data, loading, error, refetch } = useFetch(async () => {
    if (!user?.id) return { interactions: [], tasks: [], leads: [] };
    const [interactions, tasks, leads] = await Promise.all([
      db.entities.Interaction.filter({ agent_id: user.id }, "-started_at", 200),
      db.entities.FollowUpTask.filter({ assigned_to: user.id }, "-due_date", 200),
      db.entities.Lead.filter({ owning_agent_id: user.id }, "-created_date", 200),
    ]);
    return { interactions, tasks, leads };
  }, [user?.id]);

  // Realtime: refetch when relevant entities change
  useEffect(() => {
    if (!user?.id) return;
    const unsubI = db.entities.Interaction.subscribe(() => refetch());
    const unsubT = db.entities.FollowUpTask.subscribe(() => refetch());
    const unsubL = db.entities.Lead.subscribe(() => refetch());
    return () => { unsubI(); unsubT(); unsubL(); };
  }, [refetch, user?.id]);

  const { companies } = useCompanies();

  const [presence, setPresence] = useState(() => localStorage.getItem("opscore_presence") || "available");

  useEffect(() => {
    localStorage.setItem("opscore_presence", presence);
  }, [presence]);

  const [timerRunning, setTimerRunning] = useState(false);
  const [timerStartedAt, setTimerStartedAt] = useState(null);
  const [timerElapsed, setTimerElapsed] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    if (timerRunning) {
      const start = timerStartedAt;
      timerRef.current = setInterval(() => {
        setTimerElapsed(Math.floor((new Date() - start) / 1000));
      }, 1000);
      return () => clearInterval(timerRef.current);
    }
  }, [timerRunning, timerStartedAt]);

  const [endCallForm, setEndCallForm] = useState({ show: false, channel: "call", notes: "", outcome: "connected", lead_id: "" });

  if (loading) {
    return (
      <div>
        <PageHeader title="My Dashboard" subtitle={`Welcome back, ${user?.full_name || "Agent"}. Here's your work today.`} />
        <div className="p-5 sm:p-8 space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => <SkeletonStat key={i} />)}
          </div>
          <SkeletonList rows={5} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title="My Dashboard" subtitle={`Welcome back, ${user?.full_name || "Agent"}.`} />
        <ErrorState message={error} onRetry={refetch} />
      </div>
    );
  }

  const { interactions, tasks, leads } = data;
  const myConversions = interactions.filter((i) => i.outcome === "converted").length;
  const myConnected = interactions.filter((i) => i.status === "connected" || i.status === "completed").length;
  const convRate = interactions.length ? Math.round((myConversions / interactions.length) * 100) : 0;
  const openTasks = tasks.filter((t) => t.status === "open" || t.status === "in_progress");
  const overdueTasks = openTasks.filter((t) => t.due_date && differenceInDays(new Date(t.due_date), new Date()) < 0);
  const activeLeads = leads.filter((l) => l.lifecycle_stage !== "lost" && l.lifecycle_stage !== "customer");

  const weekData = Array.from({ length: 7 }, (_, i) => {
    const day = subDays(new Date(), 6 - i);
    const count = interactions.filter((int) => int.started_at && isSameDay(new Date(int.started_at), day)).length;
    return { day: format(day, "EEE"), count };
  });

  const quickComplete = async (taskId) => {
    await db.entities.FollowUpTask.update(taskId, { status: "done" });
    refetch();
  };

  const companyName = (id) => companies.find((c) => c.id === id)?.name || "Unknown";

  const formatTimer = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const startCall = () => {
    setTimerStartedAt(new Date());
    setTimerElapsed(0);
    setTimerRunning(true);
    setEndCallForm({ show: false, channel: "call", notes: "", outcome: "connected", lead_id: "" });
  };

  const stopCall = () => {
    clearInterval(timerRef.current);
    setTimerRunning(false);
    setEndCallForm({ ...endCallForm, show: true });
  };

  const cancelEndCall = () => {
    setEndCallForm({ show: false, channel: "call", notes: "", outcome: "connected", lead_id: "" });
    setTimerElapsed(0);
    setTimerStartedAt(null);
  };

  const submitEndCall = async () => {
    const now = new Date().toISOString();
    const companyId = endCallForm.lead_id
      ? leads.find((l) => l.id === endCallForm.lead_id)?.company_id || null
      : null;
    await db.entities.Interaction.create({
      agent_id: user.id,
      company_id: companyId,
      lead_id: endCallForm.lead_id || null,
      started_at: timerStartedAt.toISOString(),
      ended_at: now,
      duration_seconds: timerElapsed,
      channel: endCallForm.channel,
      notes: endCallForm.notes,
      outcome: endCallForm.outcome,
      status: "completed",
    });
    setEndCallForm({ show: false, channel: "call", notes: "", outcome: "connected", lead_id: "" });
    setTimerElapsed(0);
    setTimerStartedAt(null);
    refetch();
  };

  const today = new Date();
  const myDayOpenTasks = tasks.filter(
    (t) => t.due_date && (t.status === "open" || t.status === "in_progress")
  );
  const overdueDayTasks = myDayOpenTasks.filter((t) => differenceInDays(new Date(t.due_date), today) < 0);
  const dueTodayTasks = myDayOpenTasks.filter((t) => isSameDay(new Date(t.due_date), today));
  const followUpLeads = leads.filter(
    (l) => l.lifecycle_stage === "new" || l.lifecycle_stage === "contacted"
  );

  const myDayItems = [
    ...overdueDayTasks.map((t) => ({ ...t, _type: "task", _priority: 0, _label: "Overdue" })),
    ...dueTodayTasks.map((t) => ({ ...t, _type: "task", _priority: 1, _label: "Due today" })),
    ...followUpLeads.map((l) => ({ ...l, _type: "lead", _priority: 2, _label: "Follow-up needed" })),
  ].sort((a, b) => a._priority - b._priority).slice(0, 10);

  return (
    <div>
      <PageHeader title="My Dashboard" subtitle={`Welcome back, ${user?.full_name || "Agent"}. Here's your work today.`} />
      <div className="p-5 sm:p-8 space-y-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="My interactions" value={interactions.length} icon={PhoneCall} hint={`${myConnected} connected`} />
          <StatCard label="Conversion rate" value={`${convRate}%`} icon={TrendingUp} hint={`${myConversions} conversions`} />
          <StatCard label="Open tasks" value={openTasks.length} icon={ListChecks} hint={`${overdueTasks.length} overdue`} />
          <StatCard label="Active leads" value={activeLeads.length} icon={Briefcase} hint={`${leads.length} total`} />
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-4">This week's activity</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={weekData}>
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: "#f1f5f9" }} contentStyle={{ borderRadius: 8, border: "1px solid #e2e8f0", fontSize: 12 }} />
              <Bar dataKey="count" fill="#0f172a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-xl border border-slate-200">
          <div className="flex items-center gap-2 px-5 py-4 border-b border-slate-100">
            <Calendar className="w-4 h-4 text-slate-600" />
            <h2 className="font-semibold text-slate-900">My Day</h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">Priority</span>
          </div>
          {myDayItems.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="All caught up!" description="Tasks with due dates and leads needing follow-up will appear here automatically. Create a task or log an interaction to get started." />
          ) : (
            <div className="divide-y divide-slate-100">
              {myDayItems.map((item) => (
                <div key={`${item._type}-${item.id}`} className="flex items-center gap-3 px-5 py-3">
                  {item._type === "task" && (
                    <button
                      onClick={() => quickComplete(item.id)}
                      className="w-5 h-5 rounded-md border-2 border-slate-300 hover:border-emerald-500 shrink-0 transition-colors"
                    />
                  )}
                  {item._type === "lead" && (
                    <div className="w-5 h-5 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                      <PhoneCall className="w-3 h-3 text-blue-600" />
                    </div>
                  )}
                  <div className="flex items-center justify-between flex-1 min-w-0">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {item._type === "task" ? (item.description || "Untitled task") : (item.full_name || "Unknown")}
                      </div>
                      <div className="text-xs text-slate-400 truncate">{companyName(item.company_id)}</div>
                    </div>
                    <span className={`text-xs shrink-0 ml-2 ${item._priority === 0 ? "text-rose-500" : item._priority === 1 ? "text-amber-500" : "text-blue-500"}`}>
                      {item._label}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {overdueTasks.length > 0 && (
          <div className="bg-white rounded-xl border border-rose-200">
            <div className="flex items-center gap-2 px-5 py-4 border-b border-rose-100">
              <Clock className="w-4 h-4 text-rose-500" />
              <h2 className="font-semibold text-slate-900">Overdue tasks</h2>
              <span className="text-xs px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">{overdueTasks.length}</span>
            </div>
            <div className="divide-y divide-slate-100">
              {overdueTasks.slice(0, 5).map((t) => (
                <div key={t.id} className="flex items-center gap-3 px-5 py-3">
                  <button
                    onClick={() => quickComplete(t.id)}
                    className="w-5 h-5 rounded-md border-2 border-slate-300 hover:border-emerald-500 shrink-0 transition-colors"
                  />
                  <Link to="/tasks" className="flex items-center justify-between flex-1 min-w-0 hover:bg-slate-50 -mx-1 px-1 py-0.5 rounded">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">{t.description || "Untitled task"}</div>
                      <div className="text-xs text-rose-500">Due {format(new Date(t.due_date), "MMM d")}</div>
                    </div>
                    <StatusBadge value={t.status} styles={TASK_STYLES} />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-900">Recent interactions</h2>
              <Link to="/interactions" className="text-sm text-slate-500 hover:text-slate-900 flex items-center gap-1">
                View all <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {interactions.length === 0 ? (
              <EmptyState icon={PhoneCall} title="No interactions yet" description="Log calls and messages to track your activity." />
            ) : (
              <div className="divide-y divide-slate-100">
                {interactions.slice(0, 6).map((i) => (
                  <div key={i.id} className="flex items-center justify-between px-5 py-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 capitalize">{i.channel} · {i.direction}</div>
                      <div className="text-xs text-slate-400 truncate">{i.started_at ? format(new Date(i.started_at), "MMM d, h:mm a") : "—"}</div>
                    </div>
                    <StatusBadge value={i.status} styles={INTERACTION_STATUS_STYLES} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-900">My open tasks</h2>
              <Link to="/tasks" className="text-sm text-slate-500 hover:text-slate-900 flex items-center gap-1">
                View all <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {openTasks.length === 0 ? (
              <EmptyState icon={CheckCircle2} title="All caught up" description="No open tasks assigned to you. Nice work!" />
            ) : (
              <div className="divide-y divide-slate-100">
                {openTasks.slice(0, 6).map((t) => (
                  <div key={t.id} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <button
                      onClick={() => quickComplete(t.id)}
                      className="w-5 h-5 rounded-md border-2 border-slate-300 hover:border-emerald-500 shrink-0 transition-colors"
                    />
                    <Link to="/tasks" className="flex items-center justify-between flex-1 min-w-0">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">{t.description || "Untitled task"}</div>
                        <div className="text-xs text-slate-400">{t.due_date ? `Due ${format(new Date(t.due_date), "MMM d")}` : "No due date"}</div>
                      </div>
                      <StatusBadge value={t.status} styles={TASK_STYLES} />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-900">My active leads</h2>
            <Link to="/leads" className="text-sm text-slate-500 hover:text-slate-900 flex items-center gap-1">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {activeLeads.length === 0 ? (
            <EmptyState icon={Briefcase} title="No active leads" description="Leads assigned to you will appear here." />
          ) : (
            <div className="divide-y divide-slate-100">
              {activeLeads.slice(0, 6).map((l) => (
                <Link key={l.id} to="/leads" className="flex items-center justify-between px-5 py-3.5 hover:bg-slate-50">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center text-xs font-semibold text-slate-600 shrink-0">
                      {(l.full_name || "?").slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">{l.full_name || "Unknown"}</div>
                      <div className="text-xs text-slate-400 truncate">{l.phone ? <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /><span onClick={(e) => { e.preventDefault(); e.stopPropagation(); window.location.href = `tel:${l.phone}`; }} className="hover:text-indigo-600 underline decoration-dotted underline-offset-2 cursor-pointer">{l.phone}</span></span> : l.email || "—"}</div>
                    </div>
                  </div>
                  <StatusBadge value={l.lifecycle_stage} styles={STAGE_STYLES} />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="fixed bottom-20 lg:bottom-4 left-4 right-4 sm:left-auto sm:w-64 z-50 bg-white rounded-xl border border-slate-200 shadow-lg p-3 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">Status</span>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${presence === "available" ? "bg-emerald-500" : presence === "busy" ? "bg-amber-500" : "bg-slate-400"}`} />
              <select
                value={presence}
                onChange={(e) => setPresence(e.target.value)}
                className="text-xs border border-slate-200 rounded-md px-2 py-1 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-400"
              >
                <option value="available">Available</option>
                <option value="busy">Busy</option>
                <option value="away">Away</option>
              </select>
            </div>
          </div>
          <div className="border-t border-slate-100 pt-3">
            {!timerRunning && !endCallForm.show && (
              <button
                onClick={startCall}
                className="w-full flex items-center justify-center gap-2 text-sm font-medium bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg px-3 py-2 transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                Start Call
              </button>
            )}
            {timerRunning && (
              <div className="space-y-2">
                <div className="text-center">
                  <span className="text-lg font-mono font-bold text-slate-900">{formatTimer(timerElapsed)}</span>
                </div>
                <button
                  onClick={stopCall}
                  className="w-full flex items-center justify-center gap-2 text-sm font-medium bg-rose-500 hover:bg-rose-600 text-white rounded-lg px-3 py-2 transition-colors"
                >
                  <Square className="w-3.5 h-3.5 fill-white" />
                  End Call
                </button>
              </div>
            )}
            {endCallForm.show && (
              <div className="space-y-2">
                <select
                  value={endCallForm.channel}
                  onChange={(e) => setEndCallForm({ ...endCallForm, channel: e.target.value })}
                  className="w-full text-xs border border-slate-200 rounded-md px-2 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-400"
                >
                  <option value="call">Call</option>
                  <option value="email">Email</option>
                  <option value="sms">SMS</option>
                </select>
                <select
                  value={endCallForm.lead_id}
                  onChange={(e) => setEndCallForm({ ...endCallForm, lead_id: e.target.value })}
                  className="w-full text-xs border border-slate-200 rounded-md px-2 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-400"
                >
                  <option value="">No lead</option>
                  {leads.filter((l) => l.lifecycle_stage !== "customer" && l.lifecycle_stage !== "lost").map((l) => (
                    <option key={l.id} value={l.id}>{l.full_name || l.phone || l.email}</option>
                  ))}
                </select>
                <select
                  value={endCallForm.outcome}
                  onChange={(e) => setEndCallForm({ ...endCallForm, outcome: e.target.value })}
                  className="w-full text-xs border border-slate-200 rounded-md px-2 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-400"
                >
                  <option value="connected">Connected</option>
                  <option value="no_answer">No Answer</option>
                  <option value="voicemail">Voicemail</option>
                  <option value="not_interested">Not Interested</option>
                  <option value="follow_up">Follow Up</option>
                </select>
                <textarea
                  value={endCallForm.notes}
                  onChange={(e) => setEndCallForm({ ...endCallForm, notes: e.target.value })}
                  placeholder="Notes..."
                  rows={2}
                  className="w-full text-xs border border-slate-200 rounded-md px-2 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-slate-400 resize-none"
                />
                <div className="flex gap-2">
                  <button
                    onClick={cancelEndCall}
                    className="flex-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg px-2 py-1.5 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={submitEndCall}
                    className="flex-1 text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white rounded-lg px-2 py-1.5 transition-colors"
                  >
                    Save
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
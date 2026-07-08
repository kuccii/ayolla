const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import React, { useEffect } from "react";

import { useAuth } from "@/lib/AuthContext";
import { Link } from "react-router-dom";
import PageHeader from "@/components/layout/PageHeader";
import StatCard from "@/components/common/StatCard";
import StatusBadge from "@/components/common/StatusBadge";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import { SkeletonStat, SkeletonList } from "@/components/common/SkeletonCard";
import { useFetch } from "@/hooks/useFetch";
import { TASK_STYLES, STAGE_STYLES, INTERACTION_STATUS_STYLES } from "@/lib/format";
import {
  BarChart, Bar, XAxis, ResponsiveContainer, Tooltip,
} from "recharts";
import {
  PhoneCall, ListChecks, Briefcase, TrendingUp, ArrowRight, Clock, CheckCircle2,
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
              <EmptyState icon={PhoneCall} title="No interactions yet" />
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
              <EmptyState icon={CheckCircle2} title="All caught up" description="No open tasks assigned to you." />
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
            <EmptyState icon={Briefcase} title="No active leads" />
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
                      <div className="text-xs text-slate-400 truncate">{l.phone || l.email || "—"}</div>
                    </div>
                  </div>
                  <StatusBadge value={l.lifecycle_stage} styles={STAGE_STYLES} />
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import React, { useState, useEffect, useCallback } from "react";

import { useCompanies } from "@/hooks/useCompanies";
import PageHeader from "@/components/layout/PageHeader";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import { SkeletonList } from "@/components/common/SkeletonCard";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import StatusBadge from "@/components/common/StatusBadge";
import TaskDialog from "@/components/tasks/TaskDialog";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { CheckCircle2, Plus, ListChecks, AlertTriangle, Upload, Trash2 } from "lucide-react";
import BulkImportDialog from "@/components/companyhub/BulkImportDialog";
import { useAuth } from "@/lib/AuthContext";
import { useToast } from "@/components/ui/use-toast";
import { isBefore, parseISO, formatDistanceToNow } from "date-fns";

const TASK_STYLES = {
  open: "bg-blue-50 text-blue-700 border-blue-200",
  in_progress: "bg-amber-50 text-amber-700 border-amber-200",
  done: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-slate-100 text-slate-500 border-slate-200",
};

export default function Tasks() {
  const { companies } = useCompanies();
  const { user } = useAuth();
  const { toast } = useToast();
  const isAgent = user?.role !== "admin";
  const [tasks, setTasks] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dialog, setDialog] = useState(false);
  const [importDialog, setImportDialog] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [filter, setFilter] = useState("open");
  const [assigneeFilter, setAssigneeFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [t, u] = await Promise.all([
        isAgent
          ? db.entities.FollowUpTask.filter({ assigned_to: user.id }, "-due_date", 500)
          : db.entities.FollowUpTask.list("-due_date", 500),
        db.entities.User.list("-created_date", 200).catch(() => []),
      ]);
      setTasks(t); setUsers(u);
    } catch (err) {
      setError(err.message || "Failed to load tasks");
    } finally {
      setLoading(false);
    }
  }, [isAgent, user?.id]);
  useEffect(() => { load(); }, [load]);

  const companyName = (id) => companies.find((c) => c.id === id)?.display_name || "—";
  const userName = (id) => users.find((u) => u.id === id)?.full_name || "Unassigned";
  const filtered = tasks
    .filter((t) => filter === "all" ? true : t.status === filter)
    .filter((t) => {
      if (isAgent || assigneeFilter === "all") return true;
      if (assigneeFilter === "unassigned") return !t.assigned_to;
      return t.assigned_to === assigneeFilter;
    });
  const overdue = tasks.filter((t) => t.status !== "done" && t.status !== "cancelled" && t.due_date && isBefore(parseISO(t.due_date), new Date()));

  const quickComplete = async (task) => {
    await db.entities.FollowUpTask.update(task.id, { status: "done" });
    load();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    await db.entities.FollowUpTask.delete(deleteTarget.id);
    toast({ title: "Task deleted" });
    setDeleteTarget(null);
    load();
  };

  return (
    <div>
      <PageHeader title={isAgent ? "My Tasks" : "Follow-up Tasks"} subtitle={isAgent ? "Tasks assigned to you." : "Track and complete outstanding follow-ups."}>
        {!isAgent && (
          <Button variant="outline" onClick={() => setImportDialog(true)}>
            <Upload className="w-4 h-4 mr-1.5" /> Import
          </Button>
        )}
        <Button onClick={() => { setEditing(null); setDialog(true); }}>
          <Plus className="w-4 h-4 mr-1.5" /> New task
        </Button>
      </PageHeader>
      <div className="p-5 sm:p-8">
        {overdue.length > 0 && (
          <div className="mb-5 flex items-center gap-2 rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {overdue.length} overdue task{overdue.length > 1 ? "s" : ""} need attention.
          </div>
        )}
        <div className="mb-5 flex flex-wrap gap-3">
          <div className="w-40">
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All tasks</SelectItem>
                <SelectItem value="open">Open</SelectItem>
                <SelectItem value="in_progress">In progress</SelectItem>
                <SelectItem value="done">Done</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {!isAgent && (
            <div className="w-56">
              <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
                <SelectTrigger><SelectValue placeholder="All assignees" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All assignees</SelectItem>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {users.map((u) => <SelectItem key={u.id} value={u.id}>{u.full_name || u.email}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {loading ? (
          <SkeletonList rows={6} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200">
            <EmptyState icon={ListChecks} title="No tasks" description="Create follow-up tasks to track what needs doing."
              actionLabel="New task" onAction={() => { setEditing(null); setDialog(true); }} />
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
            {filtered.map((t) => {
              const isOverdue = t.status !== "done" && t.status !== "cancelled" && t.due_date && isBefore(parseISO(t.due_date), new Date());
              return (
                <div key={t.id} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50 group">
                  <button
                    onClick={() => quickComplete(t)}
                    disabled={t.status === "done"}
                    className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-colors ${
                      t.status === "done" ? "bg-emerald-500 border-emerald-500" : "border-slate-300 hover:border-emerald-500"
                    }`}
                  >
                    {t.status === "done" && <CheckCircle2 className="w-3 h-3 text-white" />}
                  </button>
                  <button onClick={() => { setEditing(t); setDialog(true); }} className="min-w-0 flex-1 text-left">
                    <div className={`text-sm font-medium ${t.status === "done" ? "text-slate-400 line-through" : "text-slate-900"}`}>
                      {t.description || "Untitled task"}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {companyName(t.company_id)} · {userName(t.assigned_to)}
                      {t.due_date && ` · due ${formatDistanceToNow(parseISO(t.due_date), { addSuffix: true })}`}
                    </div>
                  </button>
                  {isOverdue && <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 shrink-0">Overdue</span>}
                  <StatusBadge value={t.status} styles={TASK_STYLES} />
                  <button
                    onClick={() => setDeleteTarget(t)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-md text-slate-300 hover:text-rose-500 hover:bg-rose-50 shrink-0"
                    title="Delete task"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <TaskDialog open={dialog} onOpenChange={setDialog} task={editing} companies={companies} users={users} onSaved={load} />
      <BulkImportDialog open={importDialog} onOpenChange={setImportDialog} lockedEntity="FollowUpTask" companies={companies} onDone={load} />
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title="Delete task?"
        description="This will permanently remove the follow-up task. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={handleDelete}
      />
    </div>
  );
}
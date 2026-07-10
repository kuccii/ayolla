import { db } from '@/lib/db';

import React, { useState, useEffect } from "react";
import { useAuth } from "@/lib/AuthContext";

import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { UserPlus, Shield } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import ErrorState from "@/components/common/ErrorState";

export default function Team() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("agent");
  const [inviting, setInviting] = useState(false);
  const { toast } = useToast();

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [u, c] = await Promise.all([
        db.entities.User.list("-created_date", 200),
        db.entities.Company.list("-created_date", 200),
      ]);
      setUsers(u); setCompanies(c);
    } catch (err) {
      setError(err.message || "Failed to load team data");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  if (user?.role !== "admin") {
    return (
      <div>
        <PageHeader title="Team" subtitle="Manage team members and client assignments." />
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="text-center max-w-sm px-6">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 flex items-center justify-center mx-auto mb-5">
              <Shield className="w-7 h-7 text-rose-400" />
            </div>
            <h1 className="text-lg font-semibold text-slate-900">Access restricted</h1>
            <p className="text-sm text-slate-500 mt-1.5">
              Only administrators can view and manage the team. Contact your administrator if you need access.
            </p>
          </div>
        </div>
      </div>
    );
  }


  const userName = (id) => users.find((u) => u.id === id)?.full_name || users.find((u) => u.id === id)?.name || "Unassigned";

  const assignManager = async (companyId, userId) => {
    await db.entities.Company.update(companyId, { assigned_account_manager_id: userId || null });
    load();
  };

  const invite = async () => {
    if (!inviteEmail) return;
    setInviting(true);
    try {
      await db.users.inviteUser(inviteEmail, inviteRole);
      toast({ title: "Invitation sent", description: `${inviteEmail} has been invited.` });
      setInviteEmail("");
      load();
    } catch (err) {
      toast({ title: "Failed to invite", description: err.message, variant: "destructive" });
    }
    setInviting(false);
  };

  const changeRole = async (userId, newRole) => {
    try {
      await db.users.updateRole(userId, newRole);
      toast({ title: "Role updated", description: `User role changed to ${newRole}.` });
      load();
    } catch (err) {
      toast({ title: "Failed to update role", description: err.message, variant: "destructive" });
    }
  };

  return (
    <div>
      <PageHeader title="Team" subtitle="Manage team members and client assignments." />
      <div className="p-5 sm:p-8 space-y-8">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <UserPlus className="w-4 h-4" /> Invite team member
          </h3>
          <div className="flex flex-wrap items-end gap-3">
            <div className="grid gap-1.5">
              <label className="text-xs text-slate-500">Email</label>
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="colleague@agency.com"
                className="h-9 w-full sm:w-64 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <div className="grid gap-1.5">
              <label className="text-xs text-slate-500">Role</label>
              <Select value={inviteRole} onValueChange={setInviteRole}>
                <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="agent">Agent</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button onClick={invite} disabled={inviting || !inviteEmail}>
              {inviting ? "Sending..." : "Send invite"}
            </Button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">Team members</h3>
          </div>
          {loading ? (
            <div className="p-10 text-center text-slate-400 text-sm">Loading…</div>
          ) : error ? (
            <div className="p-10"><ErrorState message={error} onRetry={load} /></div>
          ) : (
            <div className="divide-y divide-slate-100">
              {users.map((u) => {
                const assigned = companies.filter((c) => c.assigned_account_manager_id === u.id);
                return (
                  <div key={u.id} className="px-5 py-4 flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-sm font-semibold text-slate-600 shrink-0">
                        {(u.full_name || u.name || u.email || "?").slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 flex items-center gap-1.5">
                          {u.full_name || u.name || u.email}
                          {u.role === "admin" && <Shield className="w-3.5 h-3.5 text-indigo-500" />}
                        </div>
                        <div className="text-xs text-slate-400 truncate">
                          {assigned.length > 0 ? `${assigned.length} client${assigned.length > 1 ? "s" : ""} assigned` : "No clients assigned"}
                        </div>
                      </div>
                    </div>
                    <div className="w-28 shrink-0">
                      <Select value={u.role} onValueChange={(v) => changeRole(u.id, v)}>
                        <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="agent">Agent</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">Client assignments</h3>
          </div>
          {loading ? (
            <div className="p-10 text-center text-slate-400 text-sm">Loading…</div>
          ) : error ? (
            <div className="p-10"><ErrorState message={error} onRetry={load} /></div>
          ) : (
            <div className="divide-y divide-slate-100">
              {companies.map((c) => (
                <div key={c.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">{c.display_name}</div>
                    <div className="text-xs text-slate-400">Account manager: {userName(c.assigned_account_manager_id)}</div>
                  </div>
                  <div className="w-56 shrink-0">
                    <Select value={c.assigned_account_manager_id || ""} onValueChange={(v) => assignManager(c.id, v)}>
                      <SelectTrigger><SelectValue placeholder="Assign manager" /></SelectTrigger>
                      <SelectContent>
                        {users.map((u) => <SelectItem key={u.id} value={u.id}>{u.full_name || u.name || u.email}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
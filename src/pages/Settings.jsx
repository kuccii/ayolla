import { db } from '@/lib/db';

import React, { useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { Shield, Save, Key } from "lucide-react";

export default function Settings() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await db.auth.resetPassword({ newPassword });
      toast({ title: "Password updated", description: "Your password has been changed successfully." });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      toast({ title: "Failed to update password", description: err.message, variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <div>
      <PageHeader title="Settings" subtitle="Manage your account preferences." />
      <div className="p-5 sm:p-8 max-w-2xl space-y-8">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <Shield className="w-4 h-4" /> Profile
          </h3>
          <div className="space-y-3">
            <div>
              <Label>Name</Label>
              <div className="text-sm text-slate-700 mt-1">{user?.full_name || user?.name || "—"}</div>
            </div>
            <div>
              <Label>Email</Label>
              <div className="text-sm text-slate-700 mt-1">{user?.email || "—"}</div>
            </div>
            <div>
              <Label>Role</Label>
              <div className="text-sm text-slate-700 mt-1 capitalize">{user?.role || "—"}</div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <Key className="w-4 h-4" /> Change password
          </h3>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="new-password">New password</Label>
              <Input id="new-password" type="password" value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)} placeholder="••••••••" required />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <Input id="confirm-password" type="password" value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)} placeholder="••••••••" required />
            </div>
            <Button type="submit" disabled={saving || !newPassword || !confirmPassword}>
              <Save className="w-4 h-4 mr-1.5" /> {saving ? "Saving..." : "Update password"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
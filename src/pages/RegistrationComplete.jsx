import { supabase } from '@/lib/supabase';
import { db } from '@/lib/db';

import React, { useState, useEffect } from "react";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/components/ui/use-toast";
import AuthLayout from "@/components/AuthLayout";
import { UserPlus, Loader2 } from "lucide-react";

export default function RegistrationComplete() {
  const { user, checkUserAuth } = useAuth();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user?.full_name || user?.name) {
      setName(user.full_name || user.name || "");
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Please enter your name");
      return;
    }
    setSaving(true);
    try {
      const me = await db.auth.me();
      if (!me) throw new Error("Not authenticated");
      await db.entities.User.update(me.id, { name: name.trim(), role: "agent" });
      await checkUserAuth();
      toast({ title: "Profile updated", description: "Welcome to OpsCore!" });
      window.location.href = "/";
    } catch (err) {
      setError(err.message || "Failed to complete registration");
    }
    setSaving(false);
  };

  if (!user) {
    return (
      <AuthLayout icon={UserPlus} title="Complete registration" subtitle="Please wait...">
        <div className="flex justify-center py-8">
          <Loader2 className="w-8 h-8 animate-spin text-slate-400" />
        </div>
      </AuthLayout>
    );
  }

  if (user.role !== "user") {
    window.location.href = "/";
    return null;
  }

  return (
    <AuthLayout
      icon={UserPlus}
      title="Complete your profile"
      subtitle="Set up your account to get started with OpsCore."
    >
      {error && (
        <div className="mb-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="name">Your name</Label>
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)}
            placeholder="John Doe" autoFocus required />
        </div>
        <div className="space-y-2">
          <Label>Email</Label>
          <div className="text-sm text-slate-500 px-1">{user.email}</div>
        </div>
        <Button type="submit" className="w-full h-12 font-medium" disabled={saving}>
          {saving ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...</>
          ) : (
            "Get started"
          )}
        </Button>
      </form>
    </AuthLayout>
  );
}
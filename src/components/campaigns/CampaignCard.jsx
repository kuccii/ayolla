const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

import React from "react";

import StatusBadge from "@/components/common/StatusBadge";
import { CAMPAIGN_STATUS_STYLES } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Play, Pause, Pencil } from "lucide-react";

export default function CampaignCard({ campaign, companyName, interactions, onChanged, onEdit }) {
  const ci = interactions.filter((i) => i.campaign_id === campaign.id);
  const conversions = ci.filter((i) => i.outcome === "converted").length;
  const convRate = ci.length ? Math.round((conversions / ci.length) * 100) : 0;

  const toggle = async (status) => {
    await db.entities.Campaign.update(campaign.id, { status });
    onChanged?.();
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-semibold text-slate-900 truncate">{campaign.name}</div>
          {companyName && <div className="text-xs text-slate-400">{companyName}</div>}
        </div>
        <StatusBadge value={campaign.status} styles={CAMPAIGN_STATUS_STYLES} />
      </div>
      {campaign.goal && <p className="text-sm text-slate-500 mt-2 line-clamp-2">{campaign.goal}</p>}

      <div className="grid grid-cols-3 gap-2 mt-4 text-center">
        <div className="rounded-lg bg-slate-50 py-2.5">
          <div className="text-lg font-semibold text-slate-900">{ci.length}</div>
          <div className="text-[11px] text-slate-400">Interactions</div>
        </div>
        <div className="rounded-lg bg-slate-50 py-2.5">
          <div className="text-lg font-semibold text-slate-900">{conversions}</div>
          <div className="text-[11px] text-slate-400">Conversions</div>
        </div>
        <div className="rounded-lg bg-slate-50 py-2.5">
          <div className="text-lg font-semibold text-slate-900">{convRate}%</div>
          <div className="text-[11px] text-slate-400">Rate</div>
        </div>
      </div>

      <div className="flex items-center gap-2 mt-4">
        {campaign.status === "active" ? (
          <Button size="sm" variant="outline" className="flex-1" onClick={() => toggle("paused")}>
            <Pause className="w-3.5 h-3.5 mr-1.5" /> Pause
          </Button>
        ) : campaign.status !== "completed" ? (
          <Button size="sm" className="flex-1" onClick={() => toggle("active")}>
            <Play className="w-3.5 h-3.5 mr-1.5" /> {campaign.status === "paused" ? "Resume" : "Activate"}
          </Button>
        ) : (
          <div className="flex-1 text-center text-xs text-slate-400 py-2">Completed</div>
        )}
        <Button size="sm" variant="ghost" onClick={() => onEdit?.(campaign)}>
          <Pencil className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );
}
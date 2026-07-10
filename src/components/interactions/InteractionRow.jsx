import { db } from '@/lib/db';

import React, { useState } from "react";
import StatusBadge from "@/components/common/StatusBadge";
import { fmtDuration } from "@/lib/format";
import { format } from "date-fns";
import {
  PhoneCall, Mail, MessageSquare, Share2, Smartphone,
  ArrowUpRight, ArrowDownLeft, Mic, FileText, Loader2, ChevronDown, Pencil, RefreshCw,
} from "lucide-react";

const CHANNEL_ICON = { call: PhoneCall, email: Mail, sms: Smartphone, chat: MessageSquare, social: Share2 };

const OUTCOME_STYLES = {
  converted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  follow_up_needed: "bg-amber-50 text-amber-700 border-amber-200",
  not_interested: "bg-rose-50 text-rose-700 border-rose-200",
  unresolved: "bg-rose-50 text-rose-700 border-rose-200",
  n_a: "bg-slate-100 text-slate-500 border-slate-200",
};

export default function InteractionRow({ interaction, companyName, showCompany = true, onEdit, onTranscribeRetry }) {
  const [expanded, setExpanded] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const Icon = CHANNEL_ICON[interaction.channel] || PhoneCall;
  const Dir = interaction.direction === "inbound" ? ArrowDownLeft : ArrowUpRight;
  const hasTranscript = interaction.transcript && interaction.transcript.trim().length > 0;
  const isTranscribing = interaction.transcript_status === "pending";
  const isFailed = interaction.transcript_status === "failed";
  const showTranscriptToggle = hasTranscript || isTranscribing || isFailed;

  const handleRetry = async (e) => {
    e.stopPropagation();
    setRetrying(true);
    try {
      await db.integrations.Core.TranscribeAudio({ audio_url: interaction.recording_url, interaction_id: interaction.id });
    } catch {}
    setRetrying(false);
    onTranscribeRetry?.();
  };

  return (
    <div className="hover:bg-slate-50">
      <div className="flex items-center gap-3 px-3 sm:px-5 py-3.5">
        <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4 text-slate-500" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-slate-900 flex items-center gap-1.5">
            <Dir className="w-3.5 h-3.5 text-slate-400" />
            <span className="capitalize">{interaction.direction} {interaction.channel}</span>
            {interaction.recording_url && <Mic className="w-3.5 h-3.5 text-indigo-500" />}
          </div>
          <div className="text-xs text-slate-400 truncate">
            {showCompany && companyName ? `${companyName} · ` : ""}
            {interaction.started_at ? format(new Date(interaction.started_at), "MMM d, HH:mm") : "—"}
            {" · "}{fmtDuration(interaction.duration_seconds)}
          </div>
        </div>
        {showTranscriptToggle && (
          <div className="flex items-center gap-1 mr-2">
            {isFailed && (
              <button
                onClick={handleRetry}
                disabled={retrying}
                className="inline-flex items-center gap-1 text-xs text-rose-500 hover:text-rose-700"
                title="Retry transcription"
              >
                {retrying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{retrying ? "Retrying..." : "Failed"}</span>
                <span className="sm:hidden text-[10px]">{retrying ? "..." : "Fail"}</span>
              </button>
            )}
            {isTranscribing && (
              <span className="inline-flex items-center gap-1 text-xs text-amber-600">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Transcribing
              </span>
            )}
            {hasTranscript && (
              <button
                onClick={() => setExpanded((e) => !e)}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900"
              >
                <FileText className="w-3.5 h-3.5" /> Transcript <ChevronDown className={`w-3 h-3 transition-transform ${expanded ? "rotate-180" : ""}`} />
              </button>
            )}
          </div>
        )}
        {onEdit && (
          <button
            onClick={onEdit}
            className="p-1.5 rounded-md text-slate-300 hover:text-slate-700 hover:bg-slate-100 transition-colors"
            title="Edit interaction"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
        <StatusBadge value={interaction.outcome} styles={OUTCOME_STYLES} />
      </div>
      {expanded && hasTranscript && (
        <div className="px-5 pb-4 pl-[68px]">
          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">
            {interaction.transcript}
          </div>
        </div>
      )}
    </div>
  );
}
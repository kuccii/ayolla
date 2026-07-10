import { db } from '@/lib/db';

import React, { useState, useEffect, useCallback } from "react";

import { Button } from "@/components/ui/button";
import EmptyState from "@/components/common/EmptyState";
import GuidelineDialog from "@/components/companyhub/GuidelineDialog";
import DocumentDialog from "@/components/companyhub/DocumentDialog";
import QuestionnaireDialog from "@/components/companyhub/QuestionnaireDialog";
import { format } from "date-fns";
import { Plus, FileText, BookOpen, ClipboardList, ExternalLink, Pencil, Trash2, ChevronDown, ChevronRight } from "lucide-react";

const DOC_ICONS = {
  contract: FileText, agreement: FileText, sop: BookOpen, policy: BookOpen, questionnaire: ClipboardList, other: FileText,
};

export default function CompanyHubTab({ companyId }) {
  const [guidelines, setGuidelines] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [questionnaires, setQuestionnaires] = useState([]);
  const [questionsByQ, setQuestionsByQ] = useState({});
  const [expandedQ, setExpandedQ] = useState(null);
  const [loading, setLoading] = useState(true);

  const [guidelineDialog, setGuidelineDialog] = useState(false);
  const [editGuideline, setEditGuideline] = useState(null);
  const [docDialog, setDocDialog] = useState(false);
  const [editDoc, setEditDoc] = useState(null);
  const [qDialog, setQDialog] = useState(false);
  const [editQ, setEditQ] = useState(null);

  const load = useCallback(async () => {
    const [g, d, q] = await Promise.all([
      db.entities.CompanyGuideline.filter({ company_id: companyId }, "sort_order", 200),
      db.entities.CompanyDocument.filter({ company_id: companyId }, "-created_date", 200),
      db.entities.SurveyQuestionnaire.filter({ company_id: companyId }, "-created_date", 50),
    ]);
    setGuidelines(g); setDocuments(d); setQuestionnaires(q);
    setLoading(false);
  }, [companyId]);

  useEffect(() => { load(); }, [load]);

  const loadQuestions = async (qid) => {
    const qs = await db.entities.SurveyQuestion.filter({ questionnaire_id: qid }, "sort_order", 200);
    setQuestionsByQ((prev) => ({ ...prev, [qid]: qs }));
  };

  const toggleQ = (qid) => {
    if (expandedQ === qid) { setExpandedQ(null); return; }
    setExpandedQ(qid);
    if (!questionsByQ[qid]) loadQuestions(qid);
  };

  const deleteGuideline = async (id) => {
    if (!confirm("Delete this guideline?")) return;
    await db.entities.CompanyGuideline.delete(id);
    load();
  };

  const deleteDoc = async (id) => {
    if (!confirm("Delete this document?")) return;
    await db.entities.CompanyDocument.delete(id);
    load();
  };

  const deleteQuestionnaire = async (id) => {
    if (!confirm("Delete this questionnaire and all its questions?")) return;
    const qs = questionsByQ[id] || await db.entities.SurveyQuestion.filter({ questionnaire_id: id });
    if (qs.length) await db.entities.SurveyQuestion.deleteMany({ questionnaire_id: id });
    await db.entities.SurveyQuestionnaire.delete(id);
    load();
  };

  if (loading) return <div className="p-10 text-center text-slate-400 text-sm">Loading…</div>;

  return (
    <div className="space-y-6">
      {/* Guidelines */}
      <div className="bg-white rounded-xl border border-slate-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4" /> Guidelines & SOPs
          </h3>
          <Button size="sm" variant="outline" onClick={() => { setEditGuideline(null); setGuidelineDialog(true); }}>
            <Plus className="w-3.5 h-3.5 mr-1" /> Add guideline
          </Button>
        </div>
        {guidelines.length === 0 ? (
          <EmptyState icon={BookOpen} title="No guidelines" description="Add calling scripts, SOPs, and compliance rules." actionLabel="Add guideline" onAction={() => { setEditGuideline(null); setGuidelineDialog(true); }} />
        ) : (
          <div className="divide-y divide-slate-100">
            {guidelines.map((g) => (
              <div key={g.id} className="px-5 py-4 group">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-900">{g.title}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 capitalize">{(g.category || "").replace(/_/g, " ")}</span>
                    </div>
                    <p className="text-sm text-slate-500 mt-1 whitespace-pre-wrap line-clamp-3">{g.content}</p>
                  </div>
                  <div className="flex gap-1 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                    <Button size="icon" variant="ghost" onClick={() => { setEditGuideline(g); setGuidelineDialog(true); }}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => deleteGuideline(g.id)}>
                      <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Questionnaires */}
      <div className="bg-white rounded-xl border border-slate-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-900 flex items-center gap-2">
            <ClipboardList className="w-4 h-4" /> Survey Questionnaires
          </h3>
          <Button size="sm" variant="outline" onClick={() => { setEditQ(null); setQDialog(true); }}>
            <Plus className="w-3.5 h-3.5 mr-1" /> New questionnaire
          </Button>
        </div>
        {questionnaires.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No questionnaires" description="Build survey scripts for agents to follow during calls." actionLabel="New questionnaire" onAction={() => { setEditQ(null); setQDialog(true); }} />
        ) : (
          <div className="divide-y divide-slate-100">
            {questionnaires.map((q) => (
              <div key={q.id} className="px-5">
                <div className="flex items-center justify-between py-3 group">
                  <button onClick={() => toggleQ(q.id)} className="flex items-center gap-2 text-left min-w-0 flex-1">
                    {expandedQ === q.id ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900">{q.title}</div>
                      <div className="text-xs text-slate-400 truncate">{q.description}</div>
                    </div>
                  </button>
                  <div className="flex gap-1 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                    <Button size="icon" variant="ghost" onClick={() => { setEditQ(q); setQDialog(true); }}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => deleteQuestionnaire(q.id)}>
                      <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    </Button>
                  </div>
                </div>
                {expandedQ === q.id && (
                  <div className="pb-4 pl-6 space-y-2">
                    {(questionsByQ[q.id] || []).length === 0 ? (
                      <p className="text-xs text-slate-400">No questions yet.</p>
                    ) : (
                      (questionsByQ[q.id] || []).map((qq, i) => (
                        <div key={qq.id} className="text-sm border-l-2 border-slate-200 pl-3 py-1">
                          {qq.section && <div className="text-xs font-semibold text-slate-500 mb-0.5">{qq.section}</div>}
                          <div className="text-slate-700">
                            <span className="text-slate-400 mr-1.5">{i + 1}.</span>
                            {qq.question_text}
                            {qq.required && <span className="text-rose-500 ml-1">*</span>}
                            <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">{(qq.question_type || "").replace(/_/g, " ")}</span>
                          </div>
                          {qq.options?.length > 0 && (
                            <div className="text-xs text-slate-400 mt-0.5 ml-4">Options: {qq.options.join(", ")}</div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Documents */}
      <div className="bg-white rounded-xl border border-slate-200">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-900 flex items-center gap-2">
            <FileText className="w-4 h-4" /> Documents & Contracts
          </h3>
          <Button size="sm" variant="outline" onClick={() => { setEditDoc(null); setDocDialog(true); }}>
            <Plus className="w-3.5 h-3.5 mr-1" /> Upload document
          </Button>
        </div>
        {documents.length === 0 ? (
          <EmptyState icon={FileText} title="No documents" description="Upload contracts, agreements, and reference documents." actionLabel="Upload document" onAction={() => { setEditDoc(null); setDocDialog(true); }} />
        ) : (
          <div className="divide-y divide-slate-100">
            {documents.map((d) => {
              const Icon = DOC_ICONS[d.document_type] || FileText;
              return (
                <div key={d.id} className="px-5 py-3 group flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-slate-500" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-slate-900 truncate">{d.title}</div>
                    <div className="text-xs text-slate-400">
                      <span className="capitalize">{(d.document_type || "").replace(/_/g, " ")}</span>
                      {d.created_at && ` · ${format(new Date(d.created_at), "MMM d, yyyy")}`}
                    </div>
                  </div>
                  <div className="flex gap-1 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity">
                    <Button size="icon" variant="ghost" onClick={() => { setEditDoc(d); setDocDialog(true); }}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => deleteDoc(d.id)}>
                      <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    </Button>
                  </div>
                  {d.file_url && (
                    <a href={d.file_url} target="_blank" rel="noopener noreferrer">
                      <Button size="icon" variant="ghost">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Button>
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <GuidelineDialog open={guidelineDialog} onOpenChange={setGuidelineDialog} companyId={companyId} guideline={editGuideline} onSaved={load} />
      <DocumentDialog open={docDialog} onOpenChange={setDocDialog} companyId={companyId} doc={editDoc} onSaved={load} />
      <QuestionnaireDialog open={qDialog} onOpenChange={setQDialog} companyId={companyId} questionnaire={editQ} onSaved={load} />
    </div>
  );
}
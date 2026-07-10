import { db } from '@/lib/db';

import React, { useState } from "react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Plus, Trash2 } from "lucide-react";

const QUESTION_TYPES = [
  { value: "open_text", label: "Open text" },
  { value: "single_choice", label: "Single choice" },
  { value: "multiple_choice", label: "Multiple choice" },
  { value: "rating", label: "Rating (1-5)" },
  { value: "yes_no", label: "Yes / No" },
];

export default function QuestionnaireDialog({ open, onOpenChange, companyId, questionnaire, onSaved }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState([]);
  const [saving, setSaving] = useState(false);
  const [loadingQuestions, setLoadingQuestions] = useState(false);

  React.useEffect(() => {
    if (open) {
      setTitle(questionnaire?.title || "");
      setDescription(questionnaire?.description || "");
      if (questionnaire?.id) {
        setLoadingQuestions(true);
        db.entities.SurveyQuestion.filter({ questionnaire_id: questionnaire.id }, "sort_order", 200)
          .then((qs) => setQuestions(qs || []))
          .catch(() => setQuestions([]))
          .finally(() => setLoadingQuestions(false));
      } else {
        setQuestions([]);
      }
    }
  }, [open, questionnaire]);

  const addQuestion = () => {
    setQuestions((qs) => [...qs, {
      section: "",
      question_text: "",
      question_type: "open_text",
      options: [],
      required: false,
      sort_order: qs.length + 1,
    }]);
  };

  const updateQ = (idx, key, val) => {
    setQuestions((qs) => qs.map((q, i) => i === idx ? { ...q, [key]: val } : q));
  };

  const removeQ = (idx) => {
    setQuestions((qs) => qs.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const q = questionnaire
        ? await db.entities.SurveyQuestionnaire.update(questionnaire.id, { title, description, company_id: companyId })
        : await db.entities.SurveyQuestionnaire.create({ title, description, company_id: companyId, status: "active" });

      if (questions.length > 0) {
        await db.entities.SurveyQuestion.bulkCreate(
          questions.map((qq, i) => ({
            ...qq,
            questionnaire_id: q.id,
            sort_order: i + 1,
            options: qq.question_type === "single_choice" || qq.question_type === "multiple_choice"
              ? qq.options : [],
          }))
        );
      }
      onSaved?.();
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{questionnaire ? "Edit questionnaire" : "New questionnaire"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Savings Group Telephone Assessment" required />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </div>

          <div className="border-t pt-4">
            <div className="flex items-center justify-between mb-3">
              <Label>Questions</Label>
              <Button type="button" size="sm" variant="outline" onClick={addQuestion}>
                <Plus className="w-3.5 h-3.5 mr-1" /> Add question
              </Button>
            </div>
            {loadingQuestions ? (
              <div className="text-center py-4 text-sm text-slate-400">Loading questions...</div>
            ) : (
            <div className="space-y-3">
              {questions.map((q, idx) => (
                <div key={idx} className="border border-slate-200 rounded-lg p-3 space-y-2 bg-slate-50/50">
                  <div className="flex items-center gap-2">
                    <Input value={q.section} onChange={(e) => updateQ(idx, "section", e.target.value)} placeholder="Section (e.g. 2. Profile)" className="flex-1" />
                    <select
                      value={q.question_type}
                      onChange={(e) => updateQ(idx, "question_type", e.target.value)}
                      className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                    >
                      {QUESTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                    <Button type="button" size="icon" variant="ghost" onClick={() => removeQ(idx)}>
                      <Trash2 className="w-4 h-4 text-rose-500" />
                    </Button>
                  </div>
                  <Input value={q.question_text} onChange={(e) => updateQ(idx, "question_text", e.target.value)} placeholder="Question text" required />
                  {(q.question_type === "single_choice" || q.question_type === "multiple_choice") && (
                    <Input
                      value={q.options.join(", ")}
                      onChange={(e) => updateQ(idx, "options", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))}
                      placeholder="Options (comma-separated)"
                    />
                  )}
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input type="checkbox" checked={q.required} onChange={(e) => updateQ(idx, "required", e.target.checked)} />
                    Required
                  </label>
                </div>
              ))}
              {questions.length === 0 && (
                <p className="text-sm text-slate-400 text-center py-4">No questions added yet. Click "Add question" to start.</p>
              )}
            </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />} Save questionnaire
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
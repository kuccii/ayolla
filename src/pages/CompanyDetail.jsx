import { db } from '@/lib/db';

import { formatDistanceToNow, parseISO } from "date-fns";
import React, { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";

import PageHeader from "@/components/layout/PageHeader";
import StatusBadge from "@/components/common/StatusBadge";
import StatCard from "@/components/common/StatCard";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import InteractionRow from "@/components/interactions/InteractionRow";
import CampaignCard from "@/components/campaigns/CampaignCard";
import CompanyDialog from "@/components/companies/CompanyDialog";
import ContactDialog from "@/components/contacts/ContactDialog";
import LeadDialog from "@/components/leads/LeadDialog";
import CampaignDialog from "@/components/campaigns/CampaignDialog";
import InteractionDialog from "@/components/interactions/InteractionDialog";
import TaskDialog from "@/components/tasks/TaskDialog";
import CompanyHubTab from "@/components/companyhub/CompanyHubTab";
import BulkImportDialog from "@/components/companyhub/BulkImportDialog";
import { STATUS_STYLES, STAGE_STYLES } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  ArrowLeft, Pencil, Plus, Users, Megaphone, PhoneCall, Mail, Phone,
  Clock, Ban, Star, ExternalLink, FolderOpen, Upload,
  CheckCircle, FileText, UserPlus, Target, ListTodo,
} from "lucide-react";

export default function CompanyDetail() {
  const { id } = useParams();
  const [company, setCompany] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [leads, setLeads] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [interactions, setInteractions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [editCompany, setEditCompany] = useState(false);
  const [contactDialog, setContactDialog] = useState(false);
  const [editContact, setEditContact] = useState(null);
  const [leadDialog, setLeadDialog] = useState(false);
  const [editLead, setEditLead] = useState(null);
  const [campaignDialog, setCampaignDialog] = useState(false);
  const [editCampaign, setEditCampaign] = useState(null);
  const [interactionDialog, setInteractionDialog] = useState(false);
  const [editingInteraction, setEditingInteraction] = useState(null);
  const [importEntity, setImportEntity] = useState(null);
  const [followUpTasks, setFollowUpTasks] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [guidelines, setGuidelines] = useState([]);
  const [users, setUsers] = useState([]);
  const [taskDialog, setTaskDialog] = useState(false);
  const [editTask, setEditTask] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [c, ct, l, cm, it, t, d, g, u] = await Promise.all([
        db.entities.Company.get(id),
        db.entities.ClientContact.filter({ company_id: id }, "-created_date", 100),
        db.entities.Lead.filter({ company_id: id }, "-created_date", 300),
        db.entities.Campaign.filter({ company_id: id }, "-created_date", 100),
        db.entities.Interaction.filter({ company_id: id }, "-started_at", 300),
        db.entities.FollowUpTask.filter({ company_id: id }, "-due_date", 100),
        db.entities.CompanyDocument.filter({ company_id: id }, "-created_date", 100),
        db.entities.CompanyGuideline.filter({ company_id: id }, "-created_date", 100),
        db.entities.User.list("-created_date", 200),
      ]);
      setCompany(c); setContacts(ct); setLeads(l); setCampaigns(cm); setInteractions(it);
      setFollowUpTasks(t); setDocuments(d); setGuidelines(g); setUsers(u);
    } catch (err) {
      setError(err.message || "Failed to load company data");
    } finally {
      setLoading(false);
    }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (loading) {
    return <div className="p-10 text-center text-slate-400 text-sm">Loading…</div>;
  }
  if (error) {
    return <ErrorState message={error} onRetry={load} />;
  }
  if (!company) {
    return <div className="p-10 text-center text-slate-400 text-sm">Company not found.</div>;
  }

  const conversions = interactions.filter((i) => ["converted", "resolved"].includes(i.outcome)).length;
  const convRate = interactions.length ? Math.round((conversions / interactions.length) * 100) : 0;

  return (
    <div>
      <PageHeader title={company.display_name} subtitle={company.legal_name || company.industry}>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to={`/portal/${id}`} target="_blank"><ExternalLink className="w-4 h-4 mr-1.5" /> Client portal</Link>
          </Button>
          <Button variant="outline" onClick={() => setEditCompany(true)}>
            <Pencil className="w-4 h-4 mr-1.5" /> Edit
          </Button>
        </div>
      </PageHeader>

      <div className="p-5 sm:p-8 space-y-6">
        <Link to="/companies" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900">
          <ArrowLeft className="w-4 h-4" /> All clients
        </Link>

        <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center gap-3">
          <StatusBadge value={company.status} styles={STATUS_STYLES} />
          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border border-slate-200 bg-slate-50 text-slate-600 capitalize">
            {(company.contract_type || "").replace(/_/g, " ")}
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium border border-slate-200 bg-slate-50 text-slate-600 capitalize">
            {(company.billing_model || "").replace(/_/g, " ")}
          </span>
          {company.sla_response_time_mins != null && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border border-slate-200 bg-slate-50 text-slate-600">
              <Clock className="w-3 h-3" /> SLA {company.sla_response_time_mins}m
            </span>
          )}
          {company.inbound_phone_number && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border border-slate-200 bg-slate-50 text-slate-600">
              <Phone className="w-3 h-3" /> {company.inbound_phone_number}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard label="Leads" value={leads.length} icon={Users} />
          <StatCard label="Campaigns" value={campaigns.length} icon={Megaphone} />
          <StatCard label="Interactions" value={interactions.length} icon={PhoneCall} />
          <StatCard label="Conversion" value={`${convRate}%`} icon={PhoneCall} />
        </div>

        <Tabs defaultValue="360">
          <TabsList className="w-full overflow-x-auto flex-nowrap justify-start md:justify-center gap-0">
            <TabsTrigger value="360" className="whitespace-nowrap">360</TabsTrigger>
            <TabsTrigger value="activity" className="whitespace-nowrap">Activity</TabsTrigger>
            <TabsTrigger value="campaigns" className="whitespace-nowrap">Campaigns</TabsTrigger>
            <TabsTrigger value="leads" className="whitespace-nowrap">Leads</TabsTrigger>
            <TabsTrigger value="contacts" className="whitespace-nowrap">Contacts</TabsTrigger>
            <TabsTrigger value="hub" className="whitespace-nowrap"><FolderOpen className="w-3.5 h-3.5 mr-1 inline" />Hub</TabsTrigger>
          </TabsList>

          <TabsContent value="360" className="mt-4 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard label="Total Interactions" value={interactions.length} icon={PhoneCall} />
              <StatCard label="Active Leads" value={leads.filter((l) => !["lost", "customer"].includes(l.lifecycle_stage)).length} icon={Target} />
              <StatCard label="Open Tasks" value={followUpTasks.filter((t) => t.status !== "done" && t.status !== "cancelled").length} icon={ListTodo} />
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-4">Recent Activity</h3>
              {(() => {
                const items = [
                  ...interactions.map((i) => ({ ...i, _type: "interaction", _date: i.started_at || i.created_at })),
                  ...leads.map((l) => ({ ...l, _type: "lead", _date: l.created_at })),
                  ...followUpTasks.map((t) => ({ ...t, _type: "task", _date: t.created_at })),
                ].sort((a, b) => new Date(b._date) - new Date(a._date)).slice(0, 10);
                if (items.length === 0) return <EmptyState icon={Clock} title="No recent activity" description="Activity from interactions, leads, and tasks will appear here." />;
                return (
                  <div className="divide-y divide-slate-100">
                    {items.map((item) => {
                      const Icon = item._type === "interaction" ? PhoneCall
                        : item._type === "lead" ? UserPlus
                        : item._type === "task" ? CheckCircle
                        : FileText;
                      const title = item._type === "interaction" ? (item.subject || item.outcome || "Interaction")
                        : item._type === "lead" ? (item.full_name || "Lead")
                        : (item.description || "Task");
                      const desc = item._type === "interaction" ? (item.notes || "")
                        : item._type === "lead" ? (item.phone || item.email || "")
                        : (item.status || "");
                      return (
                        <div key={`${item._type}-${item.id}`} className="flex items-start gap-3 py-3">
                          <div className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4 text-slate-500" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium text-slate-900 truncate">{title}</div>
                            {desc && <div className="text-xs text-slate-500 truncate">{desc}</div>}
                          </div>
                          <div className="text-xs text-slate-400 whitespace-nowrap shrink-0">
                            {item._date ? formatDistanceToNow(parseISO(item._date), { addSuffix: true }) : ""}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            <div className="flex gap-3">
              <Button size="sm" onClick={() => { setEditingInteraction(null); setInteractionDialog(true); }}>
                <PhoneCall className="w-4 h-4 mr-1.5" /> Log Interaction
              </Button>
              <Button size="sm" onClick={() => { setEditLead(null); setLeadDialog(true); }}>
                <UserPlus className="w-4 h-4 mr-1.5" /> Create Lead
              </Button>
              <Button size="sm" onClick={() => { setEditTask(null); setTaskDialog(true); }}>
                <CheckCircle className="w-4 h-4 mr-1.5" /> Add Task
              </Button>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-slate-900">Key Contacts</h3>
                {contacts.length > 5 && (
                  <span className="text-xs text-slate-400">View all ({contacts.length})</span>
                )}
              </div>
              {contacts.length === 0 ? (
                <EmptyState icon={Users} title="No contacts" description="No contacts added yet." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-slate-400 border-b border-slate-100">
                        <th className="pb-2 font-medium">Name</th>
                        <th className="pb-2 font-medium">Email</th>
                        <th className="pb-2 font-medium">Phone</th>
                        <th className="pb-2 font-medium">Role</th>
                      </tr>
                    </thead>
                    <tbody>
                      {contacts.slice(0, 5).map((ct) => (
                        <tr key={ct.id} className="border-b border-slate-50 last:border-0">
                          <td className="py-2.5 text-slate-900 font-medium">{ct.full_name}</td>
                          <td className="py-2.5 text-slate-500">{ct.email || "—"}</td>
                          <td className="py-2.5 text-slate-500">{ct.phone || "—"}</td>
                          <td className="py-2.5 text-slate-500">{ct.role_title || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-4">Recent Documents</h3>
              {documents.length === 0 ? (
                <EmptyState icon={FileText} title="No documents" description="No documents uploaded yet." />
              ) : (
                <div className="divide-y divide-slate-100">
                  {documents.slice(0, 3).map((d) => (
                    <div key={d.id} className="flex items-center gap-3 py-3">
                      <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-slate-500" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-slate-900 truncate">{d.title}</div>
                        <div className="text-xs text-slate-400">
                          {d.created_at ? formatDistanceToNow(parseISO(d.created_at), { addSuffix: true }) : ""}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="activity" className="mt-4">
            <div className="flex justify-end mb-3">
              <Button size="sm" onClick={() => { setEditingInteraction(null); setInteractionDialog(true); }}>
                <Plus className="w-4 h-4 mr-1.5" /> Log interaction
              </Button>
            </div>
            {interactions.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200">
                <EmptyState icon={PhoneCall} title="No interactions" description="Log the first call or message for this client." />
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
                {interactions.map((i) => <InteractionRow key={i.id} interaction={i} companyName={company.display_name} showCompany={false} onEdit={() => { setEditingInteraction(i); setInteractionDialog(true); }} />)}
              </div>
            )}
          </TabsContent>

          <TabsContent value="campaigns" className="mt-4">
            <div className="flex justify-end mb-3">
              <Button size="sm" onClick={() => { setEditCampaign(null); setCampaignDialog(true); }}>
                <Plus className="w-4 h-4 mr-1.5" /> New campaign
              </Button>
            </div>
            {campaigns.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200">
                <EmptyState icon={Megaphone} title="No campaigns" description="Create a campaign for this client." />
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {campaigns.map((c) => (
                  <CampaignCard key={c.id} campaign={c} companyName={company.display_name} interactions={interactions} onChanged={load}
                    onEdit={(camp) => { setEditCampaign(camp); setCampaignDialog(true); }} />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="leads" className="mt-4">
            <div className="flex justify-end mb-3 gap-2">
              <Button size="sm" variant="outline" onClick={() => setImportEntity("Lead")}>
                <Upload className="w-4 h-4 mr-1.5" /> Import
              </Button>
              <Button size="sm" onClick={() => { setEditLead(null); setLeadDialog(true); }}>
                <Plus className="w-4 h-4 mr-1.5" /> New lead
              </Button>
            </div>
            {leads.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200">
                <EmptyState icon={Users} title="No leads" description="Add leads to run outreach for this client." />
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
                {leads.map((l) => (
                  <button key={l.id} onClick={() => { setEditLead(l); setLeadDialog(true); }}
                    className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 text-left">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 flex items-center gap-2">
                        {l.full_name || "Unnamed lead"}
                        {l.do_not_contact && <Ban className="w-3.5 h-3.5 text-rose-500" />}
                      </div>
                      <div className="text-xs text-slate-400 truncate">{l.phone ? <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /><a href={`tel:${l.phone}`} className="hover:text-indigo-600 underline decoration-dotted underline-offset-2">{l.phone}</a></span> : l.email || "no contact"}</div>
                    </div>
                    <StatusBadge value={l.lifecycle_stage} styles={STAGE_STYLES} />
                  </button>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="contacts" className="mt-4">
            <div className="flex justify-end mb-3 gap-2">
              <Button size="sm" variant="outline" onClick={() => setImportEntity("ClientContact")}>
                <Upload className="w-4 h-4 mr-1.5" /> Import
              </Button>
              <Button size="sm" onClick={() => { setEditContact(null); setContactDialog(true); }}>
                <Plus className="w-4 h-4 mr-1.5" /> New contact
              </Button>
            </div>
            {contacts.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200">
                <EmptyState icon={Users} title="No contacts" description="Add the client-side stakeholders you work with." />
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {contacts.map((ct) => (
                  <button key={ct.id} onClick={() => { setEditContact(ct); setContactDialog(true); }}
                    className="bg-white rounded-xl border border-slate-200 p-4 text-left hover:border-slate-300">
                    <div className="flex items-center justify-between">
                      <div className="font-medium text-slate-900 flex items-center gap-1.5">
                        {ct.full_name}
                        {ct.is_primary && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />}
                      </div>
                      {ct.portal_enabled && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">Portal</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">{ct.role_title || "—"}</div>
                    <div className="mt-3 space-y-1 text-xs text-slate-500">
                      {ct.email && <div className="flex items-center gap-1.5"><Mail className="w-3 h-3" /> {ct.email}</div>}
                      {ct.phone && <div className="flex items-center gap-1.5"><Phone className="w-3 h-3" /> <a href={`tel:${ct.phone}`} className="hover:text-indigo-600 underline decoration-dotted underline-offset-2">{ct.phone}</a></div>}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </TabsContent>
          <TabsContent value="hub" className="mt-4">
            <CompanyHubTab companyId={id} />
          </TabsContent>
        </Tabs>
      </div>

      <CompanyDialog open={editCompany} onOpenChange={setEditCompany} company={company} onSaved={load} />
      <ContactDialog open={contactDialog} onOpenChange={setContactDialog} contact={editContact} companyId={id} onSaved={load} />
      <LeadDialog open={leadDialog} onOpenChange={setLeadDialog} lead={editLead} defaultCompanyId={id} onSaved={load} />
      <CampaignDialog open={campaignDialog} onOpenChange={setCampaignDialog} campaign={editCampaign} defaultCompanyId={id} onSaved={load} />
      <InteractionDialog open={interactionDialog} onOpenChange={setInteractionDialog} interaction={editingInteraction} defaultCompanyId={id} onSaved={load} />
      <TaskDialog open={taskDialog} onOpenChange={setTaskDialog} task={editTask} users={users} defaultCompanyId={id} onSaved={load} />
      <BulkImportDialog open={!!importEntity} onOpenChange={(v) => !v && setImportEntity(null)} lockedEntity={importEntity || "Lead"} defaultCompanyId={id} onDone={load} />
    </div>
  );
}
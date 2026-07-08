const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };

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
import CompanyHubTab from "@/components/companyhub/CompanyHubTab";
import BulkImportDialog from "@/components/companyhub/BulkImportDialog";
import { STATUS_STYLES, STAGE_STYLES } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  ArrowLeft, Pencil, Plus, Users, Megaphone, PhoneCall, Mail, Phone,
  Clock, Ban, Star, ExternalLink, FolderOpen, Upload,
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

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [c, ct, l, cm, it] = await Promise.all([
        db.entities.Company.get(id),
        db.entities.ClientContact.filter({ company_id: id }, "-created_date", 100),
        db.entities.Lead.filter({ company_id: id }, "-created_date", 300),
        db.entities.Campaign.filter({ company_id: id }, "-created_date", 100),
        db.entities.Interaction.filter({ company_id: id }, "-started_at", 300),
      ]);
      setCompany(c); setContacts(ct); setLeads(l); setCampaigns(cm); setInteractions(it);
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

        <Tabs defaultValue="activity">
          <TabsList>
            <TabsTrigger value="activity">Activity</TabsTrigger>
            <TabsTrigger value="campaigns">Campaigns</TabsTrigger>
            <TabsTrigger value="leads">Leads</TabsTrigger>
            <TabsTrigger value="contacts">Contacts</TabsTrigger>
            <TabsTrigger value="hub"><FolderOpen className="w-3.5 h-3.5 mr-1 inline" />Hub</TabsTrigger>
          </TabsList>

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
                {interactions.map((i) => <InteractionRow key={i.id} interaction={i} showCompany={false} onEdit={() => { setEditingInteraction(i); setInteractionDialog(true); }} />)}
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
                  <CampaignCard key={c.id} campaign={c} interactions={interactions} onChanged={load}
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
                      <div className="text-xs text-slate-400 truncate">{l.phone || l.email || "no contact"}</div>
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
                      {ct.phone && <div className="flex items-center gap-1.5"><Phone className="w-3 h-3" /> {ct.phone}</div>}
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
      <BulkImportDialog open={!!importEntity} onOpenChange={(v) => !v && setImportEntity(null)} lockedEntity={importEntity || "Lead"} defaultCompanyId={id} onDone={load} />
    </div>
  );
}
-- OpsCore CRM — Seed Data
-- Run with: npx supabase db seed
-- Creates sample data for development/testing

-- Companies (5 seed records with stable UUIDs)
INSERT INTO companies (id, display_name, legal_name, industry, status, contract_type, billing_model, sla_response_time_mins, assigned_account_manager_id)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'TechStart Inc', 'TechStart Incorporated',           'Technology',     'active',  'outreach', 'retainer', 60,  NULL),
  ('22222222-2222-2222-2222-222222222222', 'GreenLeaf Co', 'GreenLeaf Solutions LLC',           'Sustainability', 'active',  'both',     'per_seat', 120, NULL),
  ('33333333-3333-3333-3333-333333333333', 'Urban Eats',   'Urban Eats Holdings',               'Food & Beverage','prospect','outreach', 'per_call', NULL, NULL),
  ('44444444-4444-4444-4444-444444444444', 'FinSecure',    'FinSecure Financial Services',       'Finance',        'active',  'support',  'retainer', 30,  NULL),
  ('55555555-5555-5555-5555-555555555555', 'HealthFirst',  'HealthFirst Medical Group',          'Healthcare',     'paused',  'both',     'retainer', 15,  NULL)
ON CONFLICT (id) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  legal_name = EXCLUDED.legal_name,
  industry = EXCLUDED.industry,
  status = EXCLUDED.status;

-- Client Contacts
INSERT INTO client_contacts (company_id, full_name, role_title, email, phone, is_primary, portal_enabled)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'Alice Chen',    'CTO',          'alice@techstart.io',         '+1-555-0101', true,  true),
  ('11111111-1111-1111-1111-111111111111', 'Bob Martinez',  'VP Engineering','bob@techstart.io',          '+1-555-0102', false, false),
  ('22222222-2222-2222-2222-222222222222', 'Carol Wang',    'CEO',          'carol@greenleaf.co',         '+1-555-0201', true,  true),
  ('33333333-3333-3333-3333-333333333333', 'David Kim',     'Owner',        'david@urbaneats.com',        '+1-555-0301', true,  false),
  ('44444444-4444-4444-4444-444444444444', 'Eve Johnson',   'CFO',          'eve@finsecure.com',          '+1-555-0401', true,  true),
  ('55555555-5555-5555-5555-555555555555', 'Frank Lee',     'COO',          'frank@healthfirst.org',      '+1-555-0501', true,  true)
ON CONFLICT DO NOTHING;

-- Leads
INSERT INTO leads (company_id, full_name, phone, email, source, lifecycle_stage, do_not_contact)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'Grace Patel',    '+1-555-0103', 'grace.p@techstart.io',    'website',     'new',       false),
  ('22222222-2222-2222-2222-222222222222', 'Henry Nguyen',   '+1-555-0202', 'henry.n@greenleaf.co',    'referral',    'contacted', false),
  ('33333333-3333-3333-3333-333333333333', 'Iris Thompson',  '+1-555-0302', 'iris.t@urbaneats.com',    'event',       'qualified', false),
  ('44444444-4444-4444-4444-444444444444', 'Jack Wilson',    '+1-555-0402', 'jack.w@finsecure.com',    'linkedin',    'customer',  false),
  ('55555555-5555-5555-5555-555555555555', 'Karen Davis',    '+1-555-0502', 'karen.d@healthfirst.org', 'website',     'lost',      true)
ON CONFLICT DO NOTHING;

-- Campaigns
INSERT INTO campaigns (company_id, name, goal, status, start_date, end_date)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'Q3 Product Launch',   'Generate 50 qualified leads',  'active',   '2026-07-01', '2026-09-30'),
  ('22222222-2222-2222-2222-222222222222', 'Green Initiative',    'Expand to 10 new accounts',    'active',   '2026-06-01', '2026-08-31'),
  ('44444444-4444-4444-4444-444444444444', 'Enterprise Outreach', 'Secure 5 enterprise clients',  'draft',    '2026-08-01', '2026-10-31')
ON CONFLICT DO NOTHING;

-- Interactions
INSERT INTO interactions (company_id, direction, channel, campaign_id, lead_id, agent_id, status, outcome, duration_seconds, transcript_status)
SELECT
  '11111111-1111-1111-1111-111111111111', 'inbound', 'call',    id, NULL, NULL, 'completed', 'resolved', 245, 'completed' FROM companies WHERE id = '11111111-1111-1111-1111-111111111111'
UNION ALL SELECT
  '22222222-2222-2222-2222-222222222222', 'outbound','email',   NULL, NULL, NULL, 'completed', 'converted', NULL, 'pending' FROM companies WHERE id = '22222222-2222-2222-2222-222222222222'
UNION ALL SELECT
  '44444444-4444-4444-4444-444444444444', 'inbound', 'chat',    NULL, NULL, NULL, 'completed', 'resolved', 180,  'pending' FROM companies WHERE id = '44444444-4444-4444-4444-444444444444'
UNION ALL SELECT
  '55555555-5555-5555-5555-555555555555', 'outbound','sms',     NULL, NULL, NULL, 'completed', 'no_answer',30,   'pending' FROM companies WHERE id = '55555555-5555-5555-5555-555555555555'
UNION ALL SELECT
  '11111111-1111-1111-1111-111111111111', 'inbound', 'social',  NULL, NULL, NULL, 'completed', 'converted', NULL, 'pending' FROM companies WHERE id = '11111111-1111-1111-1111-111111111111'
ON CONFLICT DO NOTHING;

-- Company Guidelines
INSERT INTO company_guidelines (company_id, title, category, content, sort_order)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'TechStack Preferences',    'technical', 'Preferred stack: React, Node, PostgreSQL. Avoid legacy PHP.', 1),
  ('11111111-1111-1111-1111-111111111111', 'SLA Response Protocol',    'process',   'Critical issues: 15min response. Standard: 2hr response.',    2),
  ('22222222-2222-2222-2222-222222222222', 'Sustainability Goals',     'company',   'All campaigns must highlight carbon offset options.',           1),
  ('44444444-4444-4444-4444-444444444444', 'Compliance Requirements',  'legal',     'All communications must be recorded for FINRA compliance.',    1),
  ('55555555-5555-5555-5555-555555555555', 'HIPAA Handling',           'legal',     'No PHI in unsecured channels. Use encrypted email only.',      1)
ON CONFLICT DO NOTHING;

-- Follow-up Tasks
INSERT INTO follow_up_tasks (company_id, status, description, due_date)
VALUES
  ('11111111-1111-1111-1111-111111111111', 'pending',  'Send Q3 proposal package to Alice Chen',                CURRENT_DATE + 3),
  ('22222222-2222-2222-2222-222222222222', 'in_progress', 'Prepare Green Initiative case study for Carol Wang',  CURRENT_DATE + 7),
  ('33333333-3333-3333-3333-333333333333', 'pending',  'Follow up on Urban Eats website inquiry',                CURRENT_DATE + 1),
  ('44444444-4444-4444-4444-444444444444', 'completed','Deploy FinSecure portal access',                         CURRENT_DATE - 2),
  ('55555555-5555-5555-5555-555555555555', 'pending',  'Schedule quarterly review with HealthFirst',              CURRENT_DATE + 14)
ON CONFLICT DO NOTHING;

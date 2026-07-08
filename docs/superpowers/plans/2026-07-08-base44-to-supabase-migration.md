# Base44 → Supabase Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Base44 backend (auth, database, file storage, integrations) with a self-hosted Supabase stack + Deepgram + Resend while preserving all existing UI behavior.

**Architecture:** A compatibility adapter (`src/lib/db.js`) implements the same `db.auth`, `db.entities`, `db.integrations.Core` interface the 29 existing components use, backed by Supabase (PostgreSQL + Auth + Storage), Supabase Edge Functions (Deepgram, Resend), and client-side papaparse (CSV import). The 29 component files get one import line change each.

**Tech Stack:** Supabase (PostgreSQL, Auth, Storage, Realtime, Edge Functions), Deepgram (free tier), Resend (free tier), papaparse (client-side CSV), Vite + React (unchanged frontend)

## Global Constraints

- All 11 entity PascalCase names map to snake_case plural table names (e.g., `Company` → `companies`, `ClientContact` → `client_contacts`)
- `User` entity maps to `profiles` table (special case)
- Edge Function secrets: `DEEPGRAM_API_KEY`, `RESEND_API_KEY`
- Supabase anon key and URL go in `.env` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
- All component file changes are limited to: replace the `const db = globalThis.__B44_DB__` line with `import { db } from '@/lib/db'` — no other logic changes in components
- The adapter must return the exact same data shapes the components expect (arrays for `.list()/.filter()`, single objects for `.get()`, `{ file_url }` for UploadFile, `{ transcript }` for TranscribeAudio)

---

### Task 1: Initialize Supabase Project

**Files:**
- Create: `supabase/.gitignore`
- Create: `supabase/config.toml`
- Create: `.env.example`
- Modify: `.gitignore`

- [ ] **Step 1: Create supabase/.gitignore**

```
# Supabase
supabase/.branches
supabase/.temp
supabase/.bun
```

- [ ] **Step 2: Create .env.example**

```bash
# Supabase
VITE_SUPABASE_URL=http://localhost:54321
VITE_SUPABASE_ANON_KEY=your-anon-key

# Deepgram (for audio transcription)
DEEPGRAM_API_KEY=your-deepgram-api-key

# Resend (for sending emails)
RESEND_API_KEY=your-resend-api-key
```

- [ ] **Step 3: Create supabase/config.toml**

```toml
[AUTH]
enabled = true

[AUTH.EMAIL]
enable_confirmations = false

[AUTH.EXTERNAL]
enabled = true

[AUTH.EXTERNAL.GOOGLE]
enabled = true
client_id = ""
client_secret = ""

[API]
enabled = true
port = 54321

[DB]
port = 54322

[STORAGE]
enabled = true

[EDGE_FUNILITIES]
enabled = true
```

- [ ] **Step 4: Update .gitignore** — Add `supabase/.branches`, `supabase/.temp`, `supabase/.bun`

- [ ] **Step 5: Run supabase init**

Run: `npx supabase init --force` in project root
Expected: Creates `supabase/config.toml` (verify it matches above)

- [ ] **Step 6: Commit**

```bash
git add supabase/ .env.example .gitignore
git commit -m "chore: initialize Supabase project scaffold"
```

---

### Task 2: Create Database Migrations (All Tables + RLS)

**Files:**
- Create: `supabase/migrations/20260708000001_create_profiles.sql`
- Create: `supabase/migrations/20260708000002_create_companies.sql`
- Create: `supabase/migrations/20260708000003_create_leads.sql`
- Create: `supabase/migrations/20260708000004_create_campaigns.sql`
- Create: `supabase/migrations/20260708000005_create_interactions.sql`
- Create: `supabase/migrations/20260708000006_create_client_contacts.sql`
- Create: `supabase/migrations/20260708000007_create_follow_up_tasks.sql`
- Create: `supabase/migrations/20260708000008_create_company_guidelines.sql`
- Create: `supabase/migrations/20260708000009_create_company_documents.sql`
- Create: `supabase/migrations/20260708000010_create_survey_questionnaires.sql`
- Create: `supabase/migrations/20260708000011_create_survey_questions.sql`
- Create: `supabase/migrations/20260708000012_create_rls_policies.sql`

- [ ] **Step 1: Create 20260708000001_create_profiles.sql**

```sql
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'agent', 'user')),
  name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, email, role)
  VALUES (NEW.id, NEW.email, 'user');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Admins can view all profiles"
  ON profiles FOR SELECT
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);
```

- [ ] **Step 2: Create 20260708000002_create_companies.sql**

```sql
CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name TEXT NOT NULL,
  legal_name TEXT,
  industry TEXT,
  status TEXT NOT NULL DEFAULT 'prospect' CHECK (status IN ('prospect', 'active', 'paused', 'churned')),
  contract_type TEXT,
  billing_model TEXT,
  sla_response_time_mins INTEGER,
  inbound_phone_number TEXT,
  assigned_account_manager_id UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE companies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything on companies"
  ON companies FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Agents can view companies"
  ON companies FOR SELECT
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'agent')));
```

- [ ] **Step 3: Create 20260708000003_create_leads.sql**

```sql
CREATE TABLE leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  source TEXT,
  lifecycle_stage TEXT NOT NULL DEFAULT 'new' CHECK (lifecycle_stage IN ('new', 'contacted', 'qualified', 'customer', 'lost')),
  do_not_contact BOOLEAN NOT NULL DEFAULT FALSE,
  owning_agent_id UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything on leads"
  ON leads FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Agents can view leads assigned to them"
  ON leads FOR SELECT
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'agent' AND (owning_agent_id = auth.uid() OR owning_agent_id IS NULL)));

CREATE POLICY "Agents can create leads"
  ON leads FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'agent'));

CREATE POLICY "Agents can update leads assigned to them"
  ON leads FOR UPDATE
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'agent' AND (owning_agent_id = auth.uid() OR owning_agent_id IS NULL)));
```

- [ ] **Step 4: Create 20260708000004_create_campaigns.sql**

```sql
CREATE TABLE campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  goal TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'completed')),
  start_date DATE,
  end_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything on campaigns"
  ON campaigns FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Agents can view campaigns"
  ON campaigns FOR SELECT
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'agent')));
```

- [ ] **Step 5: Create 20260708000005_create_interactions.sql**

```sql
CREATE TABLE interactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  channel TEXT NOT NULL CHECK (channel IN ('call', 'email', 'sms', 'chat', 'social')),
  campaign_id UUID REFERENCES campaigns(id),
  lead_id UUID REFERENCES leads(id),
  agent_id UUID REFERENCES profiles(id),
  status TEXT,
  outcome TEXT,
  duration_seconds INTEGER,
  recording_url TEXT,
  transcript TEXT,
  transcript_status TEXT DEFAULT 'pending' CHECK (transcript_status IN ('pending', 'processing', 'completed', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE interactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything on interactions"
  ON interactions FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Agents can view interactions they're part of"
  ON interactions FOR SELECT
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'agent' AND (agent_id = auth.uid() OR agent_id IS NULL)));

CREATE POLICY "Agents can create interactions"
  ON interactions FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'agent'));
```

- [ ] **Step 6: Create 20260708000006_create_client_contacts.sql**

```sql
CREATE TABLE client_contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  role_title TEXT,
  email TEXT,
  phone TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  portal_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE client_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything on client_contacts"
  ON client_contacts FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Agents can view client_contacts"
  ON client_contacts FOR SELECT
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('admin', 'agent')));
```

- [ ] **Step 7: Create 20260708000007_create_follow_up_tasks.sql**

```sql
CREATE TABLE follow_up_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  interaction_id UUID REFERENCES interactions(id),
  lead_id UUID REFERENCES leads(id),
  assigned_to UUID REFERENCES profiles(id),
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'done', 'cancelled')),
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE follow_up_tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything on follow_up_tasks"
  ON follow_up_tasks FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));

CREATE POLICY "Agents can view tasks assigned to them"
  ON follow_up_tasks FOR SELECT
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'agent' AND (assigned_to = auth.uid() OR assigned_to IS NULL)));

CREATE POLICY "Agents can create tasks"
  ON follow_up_tasks FOR INSERT
  WITH CHECK (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'agent'));

CREATE POLICY "Agents can update tasks assigned to them"
  ON follow_up_tasks FOR UPDATE
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'agent' AND (assigned_to = auth.uid() OR assigned_to IS NULL)));
```

- [ ] **Step 8: Create 20260708000008_create_company_guidelines.sql**

```sql
CREATE TABLE company_guidelines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('calling', 'data_management', 'onboarding', 'compliance', 'general')),
  content TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE company_guidelines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything on company_guidelines"
  ON company_guidelines FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));
```

- [ ] **Step 9: Create 20260708000009_create_company_documents.sql**

```sql
CREATE TABLE company_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  document_type TEXT NOT NULL CHECK (document_type IN ('contract', 'agreement', 'sop', 'policy', 'questionnaire', 'other')),
  file_url TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE company_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything on company_documents"
  ON company_documents FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));
```

- [ ] **Step 10: Create 20260708000010_create_survey_questionnaires.sql**

```sql
CREATE TABLE survey_questionnaires (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE survey_questionnaires ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything on survey_questionnaires"
  ON survey_questionnaires FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));
```

- [ ] **Step 11: Create 20260708000011_create_survey_questions.sql**

```sql
CREATE TABLE survey_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  questionnaire_id UUID NOT NULL REFERENCES survey_questionnaires(id) ON DELETE CASCADE,
  section TEXT,
  question_text TEXT NOT NULL,
  question_type TEXT NOT NULL CHECK (question_type IN ('open_text', 'single_choice', 'multiple_choice', 'rating', 'yes_no')),
  options JSONB,
  required BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE survey_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can do everything on survey_questions"
  ON survey_questions FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'));
```

- [ ] **Step 12: Create 20260708000012_create_storage_bucket.sql**

```sql
INSERT INTO storage.buckets (id, name, public)
VALUES ('company_files', 'company-files', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated users can upload files"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'company-files' AND auth.role() = 'authenticated');

CREATE POLICY "Anyone can view company files"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'company-files');

CREATE POLICY "Authenticated users can delete their files"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'company-files' AND auth.role() = 'authenticated');
```

- [ ] **Step 13: Verify migrations**

Run: `npx supabase start --debug`
Expected: Supabase starts with all 12 migrations applied. Check `npx supabase db diff` to confirm no schema drift.

- [ ] **Step 14: Commit**

```bash
git add supabase/migrations/
git commit -m "feat: create database schemas for all 11 entities + profiles + storage"
```

---

### Task 3: Create Supabase Edge Functions

**Files:**
- Create: `supabase/functions/deepgram-transcribe/index.ts`
- Create: `supabase/functions/send-email/index.ts`
- Create: `supabase/functions/invite-user/index.ts`
- Create: `supabase/functions/_shared/cors.ts`

- [ ] **Step 1: Create CORS helper (`supabase/functions/_shared/cors.ts`)**

```ts
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function handleCors(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  return null;
}
```

- [ ] **Step 2: Create `supabase/functions/deepgram-transcribe/index.ts`**

```ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { corsHeaders, handleCors } from '../_shared/cors.ts';

serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const { audio_url } = await req.json();
    if (!audio_url) {
      throw new Error('audio_url is required');
    }

    const apiKey = Deno.env.get('DEEPGRAM_API_KEY');
    if (!apiKey) {
      throw new Error('DEEPGRAM_API_KEY not configured');
    }

    const response = await fetch('https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true', {
      method: 'POST',
      headers: {
        'Authorization': `Token ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url: audio_url }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Deepgram error: ${error}`);
    }

    const result = await response.json();
    const transcript = result.results?.channels?.[0]?.alternatives?.[0]?.transcript || '';

    return new Response(JSON.stringify({ transcript }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});
```

- [ ] **Step 3: Create `supabase/functions/send-email/index.ts`**

```ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { corsHeaders, handleCors } from '../_shared/cors.ts';

serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const { to, subject, body } = await req.json();
    if (!to || !subject || !body) {
      throw new Error('to, subject, and body are required');
    }

    const apiKey = Deno.env.get('RESEND_API_KEY');
    if (!apiKey) {
      throw new Error('RESEND_API_KEY not configured');
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'reports@example.com', // TODO: replace with verified Resend domain
        to,
        subject,
        html: body,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Resend error: ${error}`);
    }

    const result = await response.json();
    return new Response(JSON.stringify({ id: result.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});
```

- [ ] **Step 4: Create `supabase/functions/invite-user/index.ts`**

```ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';
import { corsHeaders, handleCors } from '../_shared/cors.ts';

serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const { email, role } = await req.json();
    if (!email || !role) {
      throw new Error('email and role are required');
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Create user via Admin API
    const { data: user, error: createError } = await supabase.auth.admin.createUser({
      email,
      email_confirm: true,
    });

    if (createError) throw createError;

    // Update profile role
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ role })
      .eq('id', user.user.id);

    if (profileError) throw profileError;

    return new Response(JSON.stringify({ id: user.user.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 400,
    });
  }
});
```

- [ ] **Step 5: Add supabase/functions to .gitignore**

Append to `.gitignore`:
```
# Supabase functions build artifacts
supabase/functions/*/.dfy
```

- [ ] **Step 6: Test Edge Functions locally**

Run: `npx supabase functions serve --env-file .env`
Test with curl for each function.

- [ ] **Step 7: Commit**

```bash
git add supabase/functions/
git commit -m "feat: add edge functions for deepgram, resend, and invite-user"
```

---

### Task 4: Build Core DB Adapter (`src/lib/db.js`)

**Files:**
- Create: `src/lib/db.js`
- Create: `src/lib/supabase.js`
- Create: `src/lib/transcribe.js`

- [ ] **Step 1: Create `src/lib/supabase.js`** — Supabase client singleton

```js
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
```

- [ ] **Step 2: Create `src/lib/transcribe.js`** — Deepgram transcription helper

```js
import { supabase } from './supabase';

export async function transcribeAudio(audioUrl) {
  const { data, error } = await supabase.functions.invoke('deepgram-transcribe', {
    body: { audio_url: audioUrl },
  });

  if (error) throw error;
  return data;
}

export async function sendEmail({ to, subject, body }) {
  const { data, error } = await supabase.functions.invoke('send-email', {
    body: { to, subject, body },
  });

  if (error) throw error;
  return data;
}
```

- [ ] **Step 3: Create entity name mapping**

The entity name to table name mapping:
- `Company` → `companies`
- `Lead` → `leads`
- `Campaign` → `campaigns`
- `Interaction` → `interactions`
- `ClientContact` → `client_contacts`
- `FollowUpTask` → `follow_up_tasks`
- `CompanyGuideline` → `company_guidelines`
- `CompanyDocument` → `company_documents`
- `SurveyQuestionnaire` → `survey_questionnaires`
- `SurveyQuestion` → `survey_questions`
- `User` → `profiles`

- [ ] **Step 4: Create `src/lib/db.js`** — Main compatibility adapter

```js
import { supabase } from './supabase';
import { transcribeAudio, sendEmail } from './transcribe';

const ENTITY_TABLE_MAP = {
  Company: 'companies',
  Lead: 'leads',
  Campaign: 'campaigns',
  Interaction: 'interactions',
  ClientContact: 'client_contacts',
  FollowUpTask: 'follow_up_tasks',
  CompanyGuideline: 'company_guidelines',
  CompanyDocument: 'company_documents',
  SurveyQuestionnaire: 'survey_questionnaires',
  SurveyQuestion: 'survey_questions',
  User: 'profiles',
};

function createEntityAdapter(tableName) {
  return {
    async list(sort = '-created_at', limit = 100) {
      const sortField = sort.startsWith('-') ? sort.slice(1) : sort;
      const ascending = !sort.startsWith('-');
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .order(sortField || 'created_at', { ascending })
        .limit(limit);
      if (error) throw error;
      return data || [];
    },

    async filter(filters = {}, sort = '-created_at', limit = 100) {
      const sortField = sort.startsWith('-') ? sort.slice(1) : sort;
      const ascending = !sort.startsWith('-');
      let query = supabase.from(tableName).select('*');
      for (const [key, value] of Object.entries(filters)) {
        query = query.eq(key, value);
      }
      const { data, error } = await query
        .order(sortField || 'created_at', { ascending })
        .limit(limit);
      if (error) throw error;
      return data || [];
    },

    async get(id) {
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .eq('id', id)
        .single();
      if (error) throw error;
      return data;
    },

    async create(payload) {
      const { data, error } = await supabase
        .from(tableName)
        .insert(payload)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async update(id, payload) {
      const { data, error } = await supabase
        .from(tableName)
        .update(payload)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },

    async delete(id) {
      const { error } = await supabase
        .from(tableName)
        .delete()
        .eq('id', id);
      if (error) throw error;
    },

    async deleteMany(filters) {
      let query = supabase.from(tableName).delete();
      for (const [key, value] of Object.entries(filters)) {
        query = query.eq(key, value);
      }
      const { error } = await query;
      if (error) throw error;
    },

    async bulkCreate(batch) {
      const { data, error } = await supabase
        .from(tableName)
        .insert(batch)
        .select();
      if (error) throw error;
      return data || [];
    },

    subscribe(callback) {
      const channel = supabase
        .channel(`${tableName}-changes`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: tableName },
          (payload) => callback(payload)
        )
        .subscribe();
      return { unsubscribe: () => supabase.removeChannel(channel) };
    },
  };
}

export const db = {
  auth: {
    async isAuthenticated() {
      const { data: { session } } = await supabase.auth.getSession();
      return !!session;
    },

    async me() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();
      if (!profile) return null;
      return {
        id: profile.id,
        email: profile.email,
        role: profile.role,
        name: profile.name,
        ...profile,
      };
    },

    async loginViaEmailPassword(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return data;
    },

    async loginWithProvider(provider, redirectTo = '/') {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${window.location.origin}/` },
      });
      if (error) throw error;
    },

    async register({ email, password }) {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
      return data;
    },

    async verifyOtp({ email, otpCode, type = 'email' }) {
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: otpCode,
        type,
      });
      if (error) throw error;
      return data;
    },

    async setToken(accessToken) {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: session.refresh_token,
        });
      }
    },

    async resendOtp(email) {
      const { error } = await supabase.auth.resend({ email, type: 'signup' });
      if (error) throw error;
    },

    async resetPasswordRequest(email) {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
    },

    async resetPassword({ newPassword }) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
    },

    async logout(redirectUrl) {
      await supabase.auth.signOut();
      if (redirectUrl) {
        window.location.href = redirectUrl;
      }
    },

    redirectToLogin(redirectUrl) {
      window.location.href = `/login${redirectUrl ? `?from=${encodeURIComponent(redirectUrl)}` : ''}`;
    },
  },

  entities: new Proxy({}, {
    get(_, entityName) {
      const tableName = ENTITY_TABLE_MAP[entityName];
      if (!tableName) {
        throw new Error(`Unknown entity: ${entityName}`);
      }
      return createEntityAdapter(tableName);
    },
  }),

  integrations: {
    Core: {
      async UploadFile({ file, fileName }) {
        const filePath = `${Date.now()}-${fileName || file.name}`;
        const { data, error } = await supabase.storage
          .from('company-files')
          .upload(filePath, file);
        if (error) throw error;
        const { data: { publicUrl } } = supabase.storage
          .from('company-files')
          .getPublicUrl(filePath);
        return { file_url: publicUrl };
      },

      async TranscribeAudio({ audio_url }) {
        const result = await transcribeAudio(audio_url);
        // Update the interaction record with transcript
        const { data: interactions } = await supabase
          .from('interactions')
          .select('id')
          .eq('recording_url', audio_url)
          .limit(1);
        if (interactions && interactions.length > 0) {
          await supabase
            .from('interactions')
            .update({ transcript: result.transcript, transcript_status: 'completed' })
            .eq('id', interactions[0].id);
        }
        return result;
      },

      async ExtractDataFromUploadedFile({ file_url, json_schema }) {
        // Fetch the file, parse with papaparse
        const response = await fetch(file_url);
        const csvText = await response.text();
        const Papa = await import('papaparse');
        const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true });
        return parsed.data;
      },

      async SendEmail({ to, subject, body }) {
        return sendEmail({ to, subject, body });
      },
    },
  },

  users: {
    async inviteUser(email, role) {
      const { data, error } = await supabase.functions.invoke('invite-user', {
        body: { email, role },
      });
      if (error) throw error;
      return data;
    },
  },
};
```

- [ ] **Step 5: Add papaparse dependency**

Run: `npm install papaparse`

- [ ] **Step 6: Verify adapter compiles**

Run: `npm run build`
Expected: Build succeeds (may have unresolved imports from components still using old `db` pattern — that's expected, those get fixed in Task 8)

- [ ] **Step 7: Commit**

```bash
git add src/lib/db.js src/lib/supabase.js src/lib/transcribe.js package.json package-lock.json
git commit -m "feat: add Supabase compatibility adapter (db.js)"
```

---

### Task 5: Rewrite AuthContext

**Files:**
- Modify: `src/lib/AuthContext.jsx`
- Modify: `src/lib/PageNotFound.jsx`

- [ ] **Step 1: Rewrite `src/lib/AuthContext.jsx`**

Replace the entire file. Remove the `const db = globalThis.__B44_DB__` line and the `createAxiosClient` call. Use Supabase session directly.

```js
import { supabase } from '@/lib/supabase';
import React, { createContext, useState, useContext, useEffect } from 'react';
import { db } from '@/lib/db';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        checkAuth();
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
        setIsAuthenticated(false);
        setAuthChecked(true);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  const checkAuth = async () => {
    try {
      setIsLoadingAuth(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const currentUser = await db.auth.me();
        if (currentUser) {
          setUser(currentUser);
          setIsAuthenticated(true);
        }
      }
    } catch (err) {
      console.error('Auth check failed:', err);
      setAuthError({ type: 'unknown', message: err.message });
    } finally {
      setIsLoadingAuth(false);
      setAuthChecked(true);
    }
  };

  const logout = (shouldRedirect = true) => {
    setUser(null);
    setIsAuthenticated(false);
    db.auth.logout(shouldRedirect ? window.location.href : undefined);
  };

  const navigateToLogin = () => {
    db.auth.redirectToLogin(window.location.href);
  };

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      isLoadingAuth,
      isLoadingPublicSettings: false,
      authError,
      appPublicSettings: null,
      authChecked,
      logout,
      navigateToLogin,
      checkUserAuth: checkAuth,
      checkAppState: checkAuth,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
```

- [ ] **Step 2: Update `src/lib/PageNotFound.jsx`**

Replace the `const db = globalThis.__B44_DB__` line with:
```js
import { db } from '@/lib/db';
```

- [ ] **Step 3: Commit**

```bash
git add src/lib/AuthContext.jsx src/lib/PageNotFound.jsx
git commit -m "refactor: replace Base44 auth with Supabase auth in AuthContext"
```

---

### Task 6: Update Auth Pages (Login, Register, ForgotPassword, ResetPassword)

**Files:**
- Modify: `src/pages/Login.jsx`
- Modify: `src/pages/Register.jsx`
- Modify: `src/pages/ForgotPassword.jsx`
- Modify: `src/pages/ResetPassword.jsx`

- [ ] **Step 1: Update `src/pages/Login.jsx`** — Replace first line

Replace:
```js
const db = globalThis.__B44_DB__ || { ... };
```
with:
```js
import { db } from '@/lib/db';
```

- [ ] **Step 2: Update `src/pages/Register.jsx`** — Same change

Replace the first line with `import { db } from '@/lib/db';`. Also remove the `base44_`-prefixed token param handling since Supabase handles sessions automatically.

- [ ] **Step 3: Update `src/pages/ForgotPassword.jsx`** — Same change

Replace the first line with `import { db } from '@/lib/db';`.

- [ ] **Step 4: Update `src/pages/ResetPassword.jsx`** — Same change

Replace the first line with `import { db } from '@/lib/db';`.

- [ ] **Step 5: Commit**

```bash
git add src/pages/Login.jsx src/pages/Register.jsx src/pages/ForgotPassword.jsx src/pages/ResetPassword.jsx
git commit -m "refactor: update auth pages to use new db adapter"
```

---

### Task 7: Update Package Dependencies and Vite Config

**Files:**
- Modify: `package.json`
- Modify: `vite.config.js`
- Delete: `src/api/base44Client.js`

- [ ] **Step 1: Update `package.json`** — Remove Base44 deps, add Supabase

Remove from dependencies:
- `"@base44/sdk": "^0.8.36"`
- `"@base44/vite-plugin": "^1.0.30"`

The `papaparse` dependency was added in Task 4. Verify it's present. Add if needed:
- `"papaparse": "^5.4.1"`

Run: `npm uninstall @base44/sdk @base44/vite-plugin` and `npm install @supabase/supabase-js`

- [ ] **Step 2: Update `vite.config.js`** — Remove Base44 plugin

Replace the entire file with:
```js
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
```

- [ ] **Step 3: Delete `src/api/base44Client.js`**

Delete the file since it's just a re-export stub that nothing imports.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json vite.config.js
git rm src/api/base44Client.js
git commit -m "chore: remove Base44 deps, switch to Supabase SDK"
```

---

### Task 8: (Covered — adapter handles papaparse)

The `BulkImportDialog.jsx` calls `db.integrations.Core.ExtractDataFromUploadedFile`, which the adapter (Task 4) already implements using papaparse. No code changes needed beyond the `db` import update in Task 9.

---

### Task 9: Update All Remaining Component Imports

**Files:**
- Modify: All 23 remaining files that use `const db = globalThis.__B44_DB__`.
  - `src/hooks/useCompanies.js`
  - `src/components/contacts/ContactDialog.jsx`
  - `src/components/campaigns/CampaignCard.jsx`
  - `src/components/campaigns/CampaignDialog.jsx`
  - `src/components/companies/CompanyDialog.jsx`
  - `src/components/leads/LeadDialog.jsx`
  - `src/components/interactions/InteractionDialog.jsx`
  - `src/components/tasks/TaskDialog.jsx`
  - `src/components/companyhub/CompanyHubTab.jsx`
  - `src/components/companyhub/DocumentDialog.jsx`
  - `src/components/companyhub/GuidelineDialog.jsx`
  - `src/components/companyhub/QuestionnaireDialog.jsx`
  - `src/pages/AgentDashboard.jsx`
  - `src/pages/Campaigns.jsx`
  - `src/pages/ClientPortal.jsx`
  - `src/pages/CompanyDetail.jsx`
  - `src/pages/Dashboard.jsx`
  - `src/pages/Interactions.jsx`
  - `src/pages/Leads.jsx`
  - `src/pages/Reports.jsx`
  - `src/pages/Tasks.jsx`
  - `src/pages/Team.jsx`
  - `src/components/UserNotRegisteredError.jsx`

- [ ] **Step 1: Bulk find-replace all 23 files**

Use a script to process all files:
```bash
$files = @(
  'src/hooks/useCompanies.js',
  'src/components/campaigns/CampaignCard.jsx',
  'src/components/campaigns/CampaignDialog.jsx',
  'src/components/companies/CompanyDialog.jsx',
  'src/components/contacts/ContactDialog.jsx',
  'src/components/interactions/InteractionDialog.jsx',
  'src/components/leads/LeadDialog.jsx',
  'src/components/tasks/TaskDialog.jsx',
  'src/components/companyhub/BulkImportDialog.jsx',
  'src/components/companyhub/CompanyHubTab.jsx',
  'src/components/companyhub/DocumentDialog.jsx',
  'src/components/companyhub/GuidelineDialog.jsx',
  'src/components/companyhub/QuestionnaireDialog.jsx',
  'src/pages/AgentDashboard.jsx',
  'src/pages/Campaigns.jsx',
  'src/pages/ClientPortal.jsx',
  'src/pages/CompanyDetail.jsx',
  'src/pages/Dashboard.jsx',
  'src/pages/Interactions.jsx',
  'src/pages/Leads.jsx',
  'src/pages/Reports.jsx',
  'src/pages/Tasks.jsx',
  'src/pages/Team.jsx',
  'src/components/UserNotRegisteredError.jsx'
)

$oldLine = [regex]::Escape("const db = globalThis.__B44_DB__ || { auth:{ isAuthenticated: async()=>false, me: async()=>null }, entities:new Proxy({}, { get:()=>({ filter:async()=>[], get:async()=>null, create:async()=>({}), update:async()=>({}), delete:async()=>({}) }) }), integrations:{ Core:{ UploadFile:async()=>({ file_url:'' }) } } };")
$newLine = "import { db } from '@/lib/db';"

foreach ($file in $files) {
  $content = Get-Content $file -Raw
  if ($content -match [regex]::Escape($oldLine)) {
    $content = $content -replace [regex]::Escape($oldLine), $newLine
    Set-Content $file $content -NoNewline
    Write-Output "Updated: $file"
  } else {
    Write-Output "No match in: $file"
  }
}
```

- [ ] **Step 2: Verify the build works**

Run: `npm run build`
Expected: Build succeeds with no errors.

- [ ] **Step 3: Commit**

```bash
git add src/
git commit -m "refactor: replace globalThis.__B44_DB__ with import from @/lib/db across all components"
```

---

### Task 10: Update `app-params.js` and Remove Base44 Artifacts

**Files:**
- Modify: `src/lib/app-params.js`
- Delete: `base44/config.jsonc`
- Delete: `base44/entities/` (all files)
- Modify: `src/lib/utils.js`

- [ ] **Step 1: Rewrite `src/lib/app-params.js`** — Remove Base44 token handling

```js
export const appParams = {
  appId: import.meta.env.VITE_SUPABASE_URL || '',
  token: null,
  fromUrl: window.location.href,
};
```

- [ ] **Step 2: Remove `base44/` directory**

Delete `base44/config.jsonc` and all files in `base44/entities/`.

- [ ] **Step 3: Clean up `src/lib/utils.js`** — Remove the `isIframe` check (was for Base44 embedding)

```js
import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}
```

- [ ] **Step 4: Commit**

```bash
git add src/lib/app-params.js src/lib/utils.js
git rm -r base44/
git commit -m "chore: remove Base44 artifacts and obsolete app-params"
```

---

### Task 11: Final Build Verification and Lint

**Files:** None (verification only)

- [ ] **Step 1: Build the app**

Run: `npm run build`
Expected: Build succeeds. If errors, fix them.

- [ ] **Step 2: Run lint**

Run: `npm run lint`
Expected: No errors (or acceptable warnings).

- [ ] **Step 3: Verify no remaining Base44 references**

Search for remaining `__B44_DB__`, `base44`, `Base44` references:
```
rg -i "base44|__B44_DB__|base44_" src/ --type-add 'web:*.{jsx,js,ts,tsx}' -t web
```
Expected: No matches in `src/`.

- [ ] **Step 4: Final commit if fixes needed**

```bash
git commit -m "chore: final cleanup and build verification"
```

---

## Verification

After all tasks complete, the app should:
1. Start with `npm run dev` (no Base44 runtime needed)
2. Show login page at `/login`
3. Allow user registration (email/password)
4. Allow Google OAuth login (if configured)
5. Create user profiles on signup
6. Navigate to Dashboard after login
7. Browse Companies, Leads, Campaigns, Interactions, Tasks, Reports
8. CRUD operations on all entities
9. File uploads (interactions, documents) stored in Supabase Storage
10. Audio transcription via Deepgram Edge Function
11. CSV import via papaparse (client-side)
12. Email sending via Resend Edge Function
13. Team invite via invite-user Edge Function
14. Role-based access (admin sees all, agent sees own records)

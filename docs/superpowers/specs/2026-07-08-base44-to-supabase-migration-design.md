# Base44 → Supabase Migration Design

## Overview

Migrate the OpsCore CRM app from the Base44 platform to a self-hosted Supabase stack. The strategy is a **compatibility layer** (`src/lib/db.js`) that implements the exact same `db.auth`, `db.entities`, and `db.integrations.Core` interface the existing 60+ components already use, backed by Supabase + Deepgram + Resend.

## Architecture

```
Components & Pages (unchanged logic)
        │
        ▼
  src/lib/db.js  (compatibility adapter)
        │
        ├── Auth:      Supabase Auth
        ├── Entities:  Supabase PostgreSQL + RLS
        └── Integrations:
              ├── UploadFile  → Supabase Storage
              ├── TranscribeAudio → Supabase Edge Function → Deepgram
              ├── SendEmail      → Supabase Edge Function → Resend
              └── ExtractData   → Client-side papaparse
```

## Stack

| Layer | Choice | Notes |
|-------|--------|-------|
| Database | Supabase PostgreSQL | 11 tables matching current entity schemas |
| Auth | Supabase Auth | Email/password + Google OAuth |
| File Storage | Supabase Storage | Bucket: `company-files` |
| Real-time | Supabase Realtime | `postgres_changes` subscriptions |
| Audio Transcription | Deepgram (free tier) | Via Supabase Edge Function |
| Email (reports) | Resend (free tier) | Via Supabase Edge Function |
| CSV Parsing | papaparse (client-side) | No backend needed |
| Frontend | Vite + React 18 (unchanged) | Remove `@base44/vite-plugin` |
| Deployment | Vercel (frontend) | Supabase hosts backend |

## Auth System

The compatibility adapter maps `db.auth.*` calls to Supabase Auth:

| `db.auth` method | Supabase equivalent |
|---|---|
| `me()` | `supabase.auth.getUser()` + `SELECT * FROM profiles WHERE id = userId` |
| `loginViaEmailPassword(email, pw)` | `supabase.auth.signInWithPassword()` |
| `loginWithProvider("google", redirect)` | `supabase.auth.signInWithOAuth({ provider: 'google' })` |
| `register({ email, password })` | `supabase.auth.signUp()` |
| `verifyOtp({ email, otpCode })` | `supabase.auth.verifyOtp({ email, token, type: 'email' })` |
| `resendOtp(email)` | `supabase.auth.resend({ email, type: 'signup' })` |
| `setToken(token)` | `supabase.auth.setSession({ access_token: token, refresh_token })` |
| `resetPasswordRequest(email)` | `supabase.auth.resetPasswordForEmail(email)` |
| `resetPassword({ newPassword })` | `supabase.auth.updateUser({ password: newPassword })` |
| `logout(url?)` | `supabase.auth.signOut()` |
| `redirectToLogin(url)` | `supabase.auth.signOut()`, then `window.location.href = '/login'` |

### Profiles Table

Custom user data (`role`, `name`, etc.) stored in a `profiles` table:

```sql
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'agent', 'user')),
  name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

- Automatically created on user registration via `handle_new_user()` trigger
- Adapter fetches profile alongside `getUser()` to populate `db.auth.me()` response

### App Params

Remove `src/lib/app-params.js` Base44 token/URL reading. Replace with Supabase session persistence (uses localStorage internally via `@supabase/supabase-js`).

### AuthContext Changes

- Remove the `createAxiosClient` call (no Base44 public settings check)
- Simplify: check `supabase.auth.getSession()` on mount, if session exists fetch profile
- Remove `authError` types `user_not_registered` and `auth_required` (handled by Supabase)
- Keep `UserNotRegisteredError` component but simplify trigger

## Data Layer (Entities)

### Tables

All 11 entities become PostgreSQL tables with identical field names and types:

1. **companies** — `id UUID PK`, `display_name`, `legal_name`, `industry`, `status`, `contract_type`, `billing_model`, `sla_response_time_mins`, `inbound_phone_number`, `assigned_account_manager_id` (FK → profiles), timestamps
2. **leads** — `id UUID PK`, `company_id` (FK), `full_name`, `phone`, `email`, `source`, `lifecycle_stage`, `do_not_contact`, `owning_agent_id` (FK), timestamps
3. **campaigns** — `id UUID PK`, `company_id` (FK), `name`, `goal`, `status`, `start_date`, `end_date`, timestamps
4. **interactions** — `id UUID PK`, `company_id` (FK), `direction`, `channel`, `campaign_id`, `lead_id`, `agent_id`, `status`, `outcome`, `duration_seconds`, `recording_url`, `transcript`, `transcript_status`, timestamps
5. **client_contacts** — `id UUID PK`, `company_id` (FK), `full_name`, `role_title`, `email`, `phone`, `is_primary`, `portal_enabled`, timestamps
6. **follow_up_tasks** — `id UUID PK`, `company_id` (FK), `interaction_id`, `lead_id`, `assigned_to`, `due_date`, `status`, `description`, timestamps
7. **profiles** — (see above)
8. **company_guidelines** — `id UUID PK`, `company_id` (FK), `title`, `category`, `content`, `sort_order`, timestamps
9. **company_documents** — `id UUID PK`, `company_id` (FK), `title`, `document_type`, `file_url`, `notes`, timestamps
10. **survey_questionnaires** — `id UUID PK`, `company_id` (FK), `title`, `description`, `status`, timestamps
11. **survey_questions** — `id UUID PK`, `questionnaire_id` (FK), `section`, `question_text`, `question_type`, `options` (JSONB), `required`, `sort_order`, timestamps

### RLS Policies

Admins see all rows. Agents see only rows where `owning_agent_id = auth.uid()` or `assigned_account_manager_id = auth.uid()`. The adapter sets the request role context.

### Adapter Interface

```js
// src/lib/db.js
class SupabaseEntityAdapter {
  constructor(table, supabase) { ... }
  list(sort, limit)     → supabase.from(table).select('*').order(sort).limit(limit)
  filter(filters, sort, limit) → supabase.from(table).select('*').match(filters).order()
  get(id)               → supabase.from(table).select('*').eq('id', id).single()
  create(payload)       → supabase.from(table).insert(payload).select().single()
  update(id, payload)   → supabase.from(table).update(payload).eq('id', id).select().single()
  delete(id)            → supabase.from(table).delete().eq('id', id)
  bulkCreate(batch)     → supabase.from(table).insert(batch).select()
  deleteMany(filters)   → supabase.from(table).delete().match(filters)
  subscribe(callback)   → returns { unsubscribe: () => supabase.removeChannel(channel) }
}

export const db = {
  auth: new SupabaseAuthAdapter(supabase),
  entities: new Proxy({}, {
    get: (_, name) => new SupabaseEntityAdapter(snakeCase(name), supabase)
  }),
  integrations: {
    Core: {
      UploadFile: async ({ file, ... }) => ...,
      TranscribeAudio: async ({ audio_url }) => ...,
      ExtractDataFromUploadedFile: async ({ file_url, json_schema }) => ...,
      SendEmail: async ({ to, subject, body }) => ...,
    }
  },
  users: {
    inviteUser: async (email, role) => ...,
  }
};
```

## Supabase Edge Functions

Three edge functions, each a single file in `supabase/functions/`:

### 1. `deepgram-transcribe`
- **Input:** `{ audio_url: string }`
- **Action:** Downloads audio from URL, streams to Deepgram POST `/v1/listen`
- **Secrets:** `DEEPGRAM_API_KEY` (get from https://console.deepgram.com)
- **Output:** `{ transcript: string }`

### 2. `send-email`
- **Input:** `{ to: string, subject: string, body: string }`
- **Action:** Calls Resend POST `/emails`
- **Secrets:** `RESEND_API_KEY` (get from https://resend.com)
- **Output:** `{ id: string }`

### 3. `invite-user`
- **Input:** `{ email: string, role: string }`
- **Action:** Calls Supabase Admin API `POST /auth/v1/admin/users` + insert profile
- **Output:** `{ id: string }`

## File Storage

Supabase Storage bucket `company-files` with public read access. Upload path: `{company_id}/{uuid}-{filename}`. The adapter returns a public URL matching the old `{ file_url: string }` shape.

## Component Changes

### Every file using `globalThis.__B44_DB__`

Change the first line from:
```js
const db = globalThis.__B44_DB__ || { ... fallback ... };
```
to:
```js
import { db } from '@/lib/db';
```

This applies to 29 files (all pages, dialogs, hooks, and components that use `db`).

### `AuthContext.jsx`

- Remove `createAxiosClient()` call
- Replace with `supabase.auth.getSession()` → if session, fetch profile from `profiles` table
- Remove app public settings loading logic
- Simplify error handling (remove `user_not_registered` / `auth_required` distinction)

### `src/lib/app-params.js`

- Replace Base44 token/param reading with Supabase client initialization
- Keep only what's needed for Supabase URL and anon key (from env vars)

### `vite.config.js`

- Remove `@base44/vite-plugin` and its config options
- Remove `import base44 from '@base44/vite-plugin'`
- Keep only `@vitejs/plugin-react`

### `package.json`

- Remove `@base44/sdk`, `@base44/vite-plugin`
- Add `@supabase/supabase-js`, `papaparse`
- Add `@supabase/edge-runtime` as devDependency (for local Edge Function dev)

## Supabase Local Setup

- `supabase init` in project root
- `supabase start` for local PostgreSQL, Auth, Storage, Edge Functions
- Migration files for all 11 tables + RLS policies
- Seed data matching current test data patterns

## Migration Sequence

1. Install Supabase CLI and initialize
2. Create database migrations (11 tables + RLS + triggers)
3. Create Edge Functions (deepgram-transcribe, send-email, invite-user)
4. Build `src/lib/db.js` adapter (auth, entities, integrations)
5. Update `AuthContext.jsx` to use Supabase Auth
6. Update `vite.config.js` and `package.json`
7. Update all 29 component files to import from `@/lib/db`
8. Remove `src/lib/app-params.js` Base44 logic
9. Remove `base44/` and `src/api/base44Client.js`
10. Test auth flow (login, register, password reset)
11. Test entity CRUD for each entity type
12. Test file upload + transcription
13. Test email sending
14. Build + deploy to Vercel

## Out of Scope (for this phase)

- Migrating existing data from Base44 — handled manually via CSV export/import
- Custom email templates for Resend
- CI/CD pipeline configuration

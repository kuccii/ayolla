import Papa from 'papaparse';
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

const SORT_FIELD_MAP = { created_date: 'created_at' };

function createEntityAdapter(tableName) {
  return {
    async list(sort = '-created_at', limit = 100) {
      let sortField = sort.startsWith('-') ? sort.slice(1) : sort;
      const ascending = !sort.startsWith('-');
      sortField = SORT_FIELD_MAP[sortField] || sortField || 'created_at';
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .order(sortField, { ascending })
        .limit(limit);
      if (error) throw error;
      return data || [];
    },

    async filter(filters = {}, sort = '-created_at', limit = 100) {
      let sortField = sort.startsWith('-') ? sort.slice(1) : sort;
      const ascending = !sort.startsWith('-');
      sortField = SORT_FIELD_MAP[sortField] || sortField || 'created_at';
      let query = supabase.from(tableName).select('*');
      for (const [key, value] of Object.entries(filters)) {
        query = query.eq(key, value);
      }
      const { data, error } = await query
        .order(sortField, { ascending })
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

    async deleteMany(filters = {}) {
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
      return () => supabase.removeChannel(channel);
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
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return null;
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();
      if (!profile) return null;
      return {
        id: profile.id,
        email: profile.email,
        role: profile.role,
        name: profile.name,
        full_name: profile.name,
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
        options: { redirectTo: `${window.location.origin}${redirectTo}` },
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
      } else {
        console.warn('setToken: no active session to attach token to');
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
        const filePath = `${crypto.randomUUID()}-${Date.now()}-${fileName || file.name}`;
        let bucketId = 'company_files';
        const { data, error } = await supabase.storage
          .from(bucketId)
          .upload(filePath, file);
        if (error) {
          bucketId = 'company-files';
          const { data: d2, error: e2 } = await supabase.storage
            .from(bucketId)
            .upload(filePath, file);
          if (e2) throw e2;
        }
        const { data: { publicUrl } } = supabase.storage
          .from(bucketId)
          .getPublicUrl(filePath);
        return { file_url: publicUrl };
      },

      async TranscribeAudio({ audio_url, interaction_id }) {
        try {
          const result = await transcribeAudio(audio_url);
          const id = interaction_id || await supabase
            .from('interactions')
            .select('id')
            .eq('recording_url', audio_url)
            .limit(1)
            .then(r => r.data?.[0]?.id);
          if (id) {
            await supabase
              .from('interactions')
              .update({ transcript: result.transcript, transcript_status: 'completed' })
              .eq('id', id);
          }
          return result;
        } catch (err) {
          const id = interaction_id || await supabase
            .from('interactions')
            .select('id')
            .eq('recording_url', audio_url)
            .limit(1)
            .then(r => r.data?.[0]?.id);
          if (id) {
            await supabase
              .from('interactions')
              .update({ transcript_status: 'failed' })
              .eq('id', id);
          }
        }
      },

      async ExtractDataFromUploadedFile({ file_url, json_schema }) {
        // TODO: json_schema is currently accepted but not applied. Wire up
        // schema-driven extraction/validation of the parsed CSV rows before
        // returning data (e.g. map columns, coerce types, or validate against
        // the provided JSON schema) once the backend contract is finalized.
        const response = await fetch(file_url);
        const csvText = await response.text();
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
      if (error) throw new Error(error.message || 'Invitation failed');
      if (data?.error) throw new Error(data.error);
      return data;
    },

    async updateRole(userId, role) {
      const { data, error } = await supabase.functions.invoke('invite-user', {
        body: { email: null, role, user_id: userId },
      });
      if (error) throw new Error(error.message || 'Failed to update role');
      if (data?.error) throw new Error(data.error);
      return data;
    },
  },
};

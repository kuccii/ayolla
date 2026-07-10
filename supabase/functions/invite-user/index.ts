import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';
import { getCorsHeaders, handleCors } from '../_shared/cors.ts';

serve(async (req) => {
  const corsResult = handleCors(req);
  if (corsResult) return corsResult.response;

  const origin = req.headers.get('Origin') || '';
  const corsHeaders = getCorsHeaders(origin);

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 401,
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    // Caller-scoped client: validates the JWT and resolves auth.uid() for is_admin()
    const callerClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false },
      global: { headers: { Authorization: authHeader } },
    });

    const { data: caller, error: callerError } = await callerClient.auth.getUser();
    if (callerError || !caller.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 401,
      });
    }

    const { data: isAdmin, error: adminError } = await callerClient.rpc('is_admin');
    if (adminError || !isAdmin) {
      return new Response(
        JSON.stringify({ error: 'Forbidden: admin access required to invite users' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
      );
    }

    const { email, role, user_id } = await req.json();

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    if (user_id) {
      // Update existing user's role
      if (!role) throw new Error('role is required');
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ role })
        .eq('id', user_id);
      if (profileError) throw profileError;
      return new Response(JSON.stringify({ id: user_id }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      });
    }

    if (!email || !role) {
      throw new Error('email and role are required');
    }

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

export function getCorsHeaders(origin?: string): Record<string, string> {
  const allowedOrigins = (Deno.env.get('CORS_ALLOWED_ORIGINS') || '').split(',').map(s => s.trim()).filter(Boolean);
  const allowedOrigin = allowedOrigins.length > 0
    ? (origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0])
    : '*';

  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

export function handleCors(req: Request): { corsHeaders: Record<string, string>; response: Response } | null {
  if (req.method === 'OPTIONS') {
    const origin = req.headers.get('Origin') || '';
    const headers = getCorsHeaders(origin);
    return { corsHeaders: headers, response: new Response('ok', { headers }) };
  }
  return null;
}

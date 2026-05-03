import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { handleCors, jsonHeaders } from '../_shared/cors.ts';
import { createSupabaseAdmin } from '../_shared/supabase-client.ts';
import { hasApiScope, verifyApiKey } from '../_shared/api-auth.ts';
import { checkRateLimit } from '../_shared/rate-limit-pg.ts';
import { processEvent } from '../_shared/process-event.ts';
import { internalError } from '../_shared/error-response.ts';

/**
 * POS/external stamp collection via API key authentication.
 * Calls processEvent() directly (no HTTP hop).
 */
serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  try {
    const auth = await verifyApiKey(req.headers.get('Authorization') ?? '');
    if (!auth) {
      return new Response(JSON.stringify({ error: 'Invalid API key' }), {
        status: 401,
        headers: jsonHeaders(req),
      });
    }

    if (!hasApiScope(auth, 'events:write')) {
      return new Response(JSON.stringify({ error: 'API key missing required scope: events:write' }), {
        status: 403,
        headers: jsonHeaders(req),
      });
    }

    const supabase = createSupabaseAdmin();

    const rateLimit = await checkRateLimit(`api:${auth.businessId}`, 1000, 86400, supabase);
    if (!rateLimit.allowed) {
      return new Response(JSON.stringify({ error: 'Rate limit exceeded', resetAt: rateLimit.resetAt }), {
        status: 429,
        headers: {
          ...jsonHeaders(req),
          'X-RateLimit-Remaining': String(rateLimit.remaining),
          'X-RateLimit-Reset': rateLimit.resetAt.toISOString(),
        },
      });
    }

    const { program_id, customer_id, event_type, value, metadata } = await req.json();

    if (!program_id || !event_type) {
      return new Response(JSON.stringify({ error: 'Missing required fields: program_id, event_type' }), {
        status: 400,
        headers: jsonHeaders(req),
      });
    }

    // Verify program belongs to this business
    const { data: program } = await supabase
      .from('loyalty_programs')
      .select('id, business_id')
      .eq('id', program_id)
      .eq('business_id', auth.businessId)
      .single();

    if (!program) {
      return new Response(JSON.stringify({ error: 'Program not found' }), {
        status: 404,
        headers: jsonHeaders(req),
      });
    }

    // Process event directly (no HTTP hop)
    const result = await processEvent(supabase, {
      program_id,
      source: 'pos_api',
      customer_id,
      event_type,
      value: value ?? 1,
      metadata: { ...metadata, api_key_id: auth.keyId },
    });

    if (!result.success) {
      return new Response(JSON.stringify({ error: result.error }), {
        status: 400,
        headers: jsonHeaders(req),
      });
    }

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: jsonHeaders(req),
    });
  } catch (error) {
    return internalError(error, 'transaction-event', req);
  }
});

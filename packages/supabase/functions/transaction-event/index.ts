import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { corsHeaders, handleCors } from '../_shared/cors.ts';
import { createSupabaseAdmin } from '../_shared/supabase-client.ts';
import { verifyApiKey } from '../_shared/api-auth.ts';
import { checkRateLimit } from '../_shared/rate-limit.ts';

serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  try {
    // 1. Authenticate API key
    const auth = await verifyApiKey(req.headers.get('Authorization') ?? '');
    if (!auth) {
      return new Response(
        JSON.stringify({ error: 'Invalid API key' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 2. Check rate limit
    const rateLimit = await checkRateLimit(`api:${auth.businessId}`, 1000, 86400);
    if (!rateLimit.allowed) {
      return new Response(
        JSON.stringify({ error: 'Rate limit exceeded', resetAt: rateLimit.resetAt }),
        {
          status: 429,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
            'X-RateLimit-Remaining': String(rateLimit.remaining),
            'X-RateLimit-Reset': rateLimit.resetAt.toISOString(),
          },
        },
      );
    }

    // 3. Validate request body
    const { program_id, customer_id, event_type, value, metadata } = await req.json();

    if (!program_id || !event_type) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: program_id, event_type' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 4. Verify program belongs to this business
    const supabase = createSupabaseAdmin();
    const { data: program } = await supabase
      .from('loyalty_programs')
      .select('id, business_id')
      .eq('id', program_id)
      .eq('business_id', auth.businessId)
      .single();

    if (!program) {
      return new Response(
        JSON.stringify({ error: 'Program not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 5. Forward to process-event
    const { data: result, error: processError } = await supabase.functions.invoke('process-event', {
      body: {
        program_id,
        source: 'pos_api',
        customer_id,
        event_type,
        value: value ?? 1,
        metadata: { ...metadata, api_key_id: auth.keyId },
      },
    });

    if (processError) throw processError;

    return new Response(
      JSON.stringify(result),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});

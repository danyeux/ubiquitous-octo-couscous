import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { corsHeaders, handleCors } from '../_shared/cors.ts';
import { createSupabaseAdmin } from '../_shared/supabase-client.ts';
import { verifyTotp, checkSingleUse } from '../_shared/totp-qr.ts';

serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  try {
    const { program_id, code, device_id } = await req.json();

    if (!program_id || !code) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: program_id, code' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const supabase = createSupabaseAdmin();

    // 1. Look up QR config
    const { data: qrConfig, error: configError } = await supabase
      .from('qr_configs')
      .select('id, secret_key, rotation_interval_seconds, is_active')
      .eq('program_id', program_id)
      .eq('is_active', true)
      .single();

    if (configError || !qrConfig) {
      return new Response(
        JSON.stringify({ error: 'QR not configured for this program' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 2. Verify TOTP code
    if (!verifyTotp(code, qrConfig.secret_key, qrConfig.rotation_interval_seconds)) {
      return new Response(
        JSON.stringify({ error: 'Invalid or expired QR code' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 3. Check single-use via Redis
    const redisUrl = Deno.env.get('UPSTASH_REDIS_REST_URL')!;
    const redisToken = Deno.env.get('UPSTASH_REDIS_REST_TOKEN')!;
    const isFirstUse = await checkSingleUse(redisUrl, redisToken, `qr:${code}`);

    if (!isFirstUse) {
      return new Response(
        JSON.stringify({ error: 'QR code already used' }),
        { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 4. Forward to process-event
    const { data: result, error: processError } = await supabase.functions.invoke('process-event', {
      body: {
        program_id,
        source: 'qr',
        device_id,
        metadata: { qr_config_id: qrConfig.id },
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

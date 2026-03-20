import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { corsHeaders, handleCors } from '../_shared/cors.ts';
import { createSupabaseAdmin } from '../_shared/supabase-client.ts';
import { verifyCmac, getAesKeyFromVault } from '../_shared/ntag424.ts';

serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  try {
    const { uid, counter, cmac, device_id } = await req.json();

    if (!uid || !counter || !cmac) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: uid, counter, cmac' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const supabase = createSupabaseAdmin();

    // 1. Look up NFC tag
    const { data: tag, error: tagError } = await supabase
      .from('nfc_tags')
      .select('id, business_id, program_id, aes_key_ref, counter, is_active')
      .eq('tag_uid', uid)
      .single();

    if (tagError || !tag || !tag.is_active) {
      return new Response(
        JSON.stringify({ error: 'Unknown or inactive NFC tag' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 2. Verify counter is strictly increasing (replay protection)
    const counterValue = parseInt(counter, 16);
    if (counterValue <= tag.counter) {
      return new Response(
        JSON.stringify({ error: 'Replay detected: counter not increasing' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 3. Verify CMAC
    const aesKey = await getAesKeyFromVault(tag.aes_key_ref);
    const verification = await verifyCmac(uid, counter, cmac, aesKey);

    if (!verification.valid) {
      return new Response(
        JSON.stringify({ error: 'Invalid CMAC signature' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 4. Update tag counter
    await supabase
      .from('nfc_tags')
      .update({ counter: counterValue })
      .eq('id', tag.id);

    // 5. Forward to process-event
    const { data: result, error: processError } = await supabase.functions.invoke('process-event', {
      body: {
        program_id: tag.program_id,
        source: 'nfc',
        device_id,
        metadata: { tag_uid: uid, counter: counterValue },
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

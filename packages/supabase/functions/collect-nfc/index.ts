import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { handleCors, jsonHeaders } from '../_shared/cors.ts';
import { createSupabaseAdmin, createSupabaseClient } from '../_shared/supabase-client.ts';
import { verifyCmac, getAesKeyForBusiness } from '../_shared/ntag424.ts';
import { checkRateLimit } from '../_shared/rate-limit-pg.ts';
import { processEvent } from '../_shared/process-event.ts';
import { errorResponse, internalError } from '../_shared/error-response.ts';
import { Errors } from '../_shared/errors.ts';

/**
 * NFC stamp collection endpoint.
 * Verifies NTAG 424 DNA SUN CMAC + atomic counter update.
 * Calls processEvent() directly (no HTTP hop).
 */
serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  try {
    const { uid, counter, cmac, device_id } = await req.json();
    let customerId: string | null = null;

    if (!uid || !counter || !cmac) {
      return Errors.invalidRequest(req);
    }

    const supabase = createSupabaseAdmin();

    const rateLimit = await checkRateLimit(`nfc:${uid}`, 10, 60, supabase);
    if (!rateLimit.allowed) {
      return Errors.rateLimited(rateLimit.resetAt, req);
    }

    const counterValue = parseInt(counter, 16);

    const authorization = req.headers.get('Authorization');
    if (authorization) {
      const authClient = createSupabaseClient(req);
      const { data: { user }, error: authError } = await authClient.auth.getUser();

      if (authError) {
        console.error('[collect-nfc] Failed to resolve authenticated user:', authError);
      } else {
        customerId = user?.id ?? null;
      }
    }

    if (isNaN(counterValue) || counterValue < 0) {
      return Errors.invalidRequest(req);
    }

    const { data: tag, error: tagError } = await supabase
      .from('nfc_tags')
      .select('id, business_id, program_id, aes_key_ref, counter')
      .eq('tag_uid', uid)
      .eq('is_active', true)
      .maybeSingle();

    // Tag not found / inactive / counter replay all collapse into
    // VERIFICATION_FAILED. Distinguishing leaks attacker-useful state.
    if (tagError || !tag || counterValue <= tag.counter) {
      return Errors.verificationFailed(req);
    }

    const aesKey = await getAesKeyForBusiness(tag.business_id);
    const verification = await verifyCmac(uid, counter, cmac, aesKey);

    if (!verification.valid) {
      return Errors.verificationFailed(req);
    }

    const { data: updatedTag, error: updateError } = await supabase.rpc('atomic_nfc_counter_update', {
      p_tag_uid: uid,
      p_new_counter: counterValue,
    });

    if (updateError || !updatedTag) {
      return Errors.verificationFailed(req);
    }

    // Process event directly (no HTTP hop)
    const result = await processEvent(supabase, {
      program_id: updatedTag.program_id,
      source: 'nfc',
      device_id,
      customer_id: customerId,
      metadata: { tag_uid: uid, counter: counterValue },
    });

    if (!result.success) {
      return errorResponse(
        result.error ?? 'Collection failed',
        400,
        result.code ?? 'INTERNAL_ERROR',
        req,
      );
    }

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: jsonHeaders(req),
    });
  } catch (error) {
    return internalError(error, 'collect-nfc', req);
  }
});

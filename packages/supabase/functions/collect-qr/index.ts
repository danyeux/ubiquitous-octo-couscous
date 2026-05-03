import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { handleCors, jsonHeaders } from '../_shared/cors.ts';
import { createSupabaseAdmin, createSupabaseClient } from '../_shared/supabase-client.ts';
import { verifyQrHmac, checkSingleUseDb } from '../_shared/hmac-qr.ts';
import { checkRateLimit } from '../_shared/rate-limit-pg.ts';
import { processEvent } from '../_shared/process-event.ts';
import { errorResponse, internalError } from '../_shared/error-response.ts';
import { Errors } from '../_shared/errors.ts';

/**
 * QR stamp collection endpoint.
 *
 * Accepts: { uid: "qr_{businessId}", counter: "{nonce}", cmac: "{hmac}", ts: "{timestamp}", device_id? }
 * Verifies HMAC_SHA256 using business AES key from Vault.
 * Enforces single-use via Postgres used_qr_tokens table.
 * Calls processEvent() directly (no HTTP hop to process-event function).
 */
serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  try {
    const { uid, counter: nonce, cmac, device_id, ts } = await req.json();
    let customerId: string | null = null;

    // ts is mandatory — fail-closed
    if (!uid || !nonce || !cmac || !ts) {
      return Errors.invalidRequest(req);
    }

    if (!uid.startsWith('qr_')) {
      return Errors.invalidRequest(req);
    }

    const businessId = uid.substring(3);

    const supabase = createSupabaseAdmin();

    // Rate limit: 30 scans per minute per business (pass existing client)
    const rateLimit = await checkRateLimit(`qr:${businessId}`, 30, 60, supabase);
    if (!rateLimit.allowed) {
      return Errors.rateLimited(rateLimit.resetAt, req);
    }

    // Enforce token expiry: reject tokens older than 90 seconds
    const tokenAge = Math.floor(Date.now() / 1000) - parseInt(ts, 10);
    if (isNaN(tokenAge) || tokenAge > 90 || tokenAge < -10) {
      return Errors.qrExpired(req);
    }

    const authorization = req.headers.get('Authorization');
    if (authorization) {
      const authClient = createSupabaseClient(req);
      const { data: { user }, error: authError } = await authClient.auth.getUser();

      if (authError) {
        console.error('[collect-qr] Failed to resolve authenticated user:', authError);
      } else {
        customerId = user?.id ?? null;
      }
    }

    // 1. Fetch business AES key from Vault
    const { data: aesKeyHex, error: keyError } = await supabase.rpc('get_business_aes_key', {
      p_business_id: businessId,
    });

    if (keyError || !aesKeyHex) {
      return Errors.verificationFailed(req);
    }

    // 2. Verify HMAC_SHA256 signature (includes timestamp)
    const isValid = await verifyQrHmac(businessId, nonce, cmac, aesKeyHex, ts);
    if (!isValid) {
      return Errors.verificationFailed(req);
    }

    // 3. Single-use enforcement via DB unique constraint
    const { firstUse } = await checkSingleUseDb(supabase, cmac, businessId);
    if (!firstUse) {
      return Errors.qrAlreadyUsed(req);
    }

    // 4. Find the active program for this business with QR enabled
    const { data: program } = await supabase
      .from('loyalty_programs')
      .select('id')
      .eq('business_id', businessId)
      .contains('collection_methods', ['qr'])
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    if (!program) {
      return Errors.programInactive(req);
    }

    // 5. Process event directly (no HTTP hop)
    const result = await processEvent(supabase, {
      program_id: program.id,
      source: 'qr',
      device_id,
      customer_id: customerId,
      metadata: { business_id: businessId, nonce },
    });

    if (!result.success) {
      return errorResponse(
        result.error ?? 'Collection failed',
        400,
        result.code ?? 'INTERNAL_ERROR',
        req,
      );
    }

    // Broadcast to QR display for instant rotation
    await supabase
      .channel(`qr-stamps:${businessId}`)
      .send({
        type: 'broadcast',
        event: 'stamp_collected',
        payload: { source: 'qr', program_id: program.id },
      });

    return new Response(
      JSON.stringify(result),
      { status: 200, headers: jsonHeaders(req) },
    );
  } catch (error) {
    return internalError(error, 'collect-qr', req);
  }
});

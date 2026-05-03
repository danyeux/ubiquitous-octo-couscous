import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { jsonHeaders } from '../_shared/cors.ts';
import { verifyInternalSecret } from '../_shared/crypto-utils.ts';
import { createSupabaseAdmin } from '../_shared/supabase-client.ts';
import { internalError } from '../_shared/error-response.ts';

/**
 * Cron function: expires unclaimed rewards past their expiry date.
 * Should be scheduled to run daily.
 * INTERNAL ONLY — gated by X-Internal-Secret header.
 */
serve(async (req) => {
  try {
    if (!verifyInternalSecret(req)) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), {
        status: 403,
        headers: jsonHeaders(req),
      });
    }

    const supabase = createSupabaseAdmin();

    // Count server-side instead of fetching all IDs
    const { count, error } = await supabase
      .from('rewards')
      .update({ status: 'expired' })
      .eq('status', 'available')
      .lt('expires_at', new Date().toISOString())
      .select('id', { count: 'exact', head: true });

    if (error) throw error;

    const expired = count ?? 0;
    console.log(`Expired ${expired} rewards`);

    return new Response(
      JSON.stringify({ expired }),
      { status: 200, headers: jsonHeaders(req) },
    );
  } catch (error) {
    return internalError(error, 'expire-rewards', req);
  }
});

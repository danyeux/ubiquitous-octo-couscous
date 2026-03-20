import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { corsHeaders } from '../_shared/cors.ts';
import { createSupabaseAdmin } from '../_shared/supabase-client.ts';

/**
 * Cron function: expires unclaimed rewards past their expiry date.
 * Should be scheduled to run daily.
 */
serve(async (_req) => {
  try {
    const supabase = createSupabaseAdmin();

    const { data: expired, error } = await supabase
      .from('rewards')
      .update({ status: 'expired' })
      .eq('status', 'available')
      .lt('expires_at', new Date().toISOString())
      .select('id');

    if (error) throw error;

    const count = expired?.length ?? 0;
    console.log(`Expired ${count} rewards`);

    return new Response(
      JSON.stringify({ expired: count }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});

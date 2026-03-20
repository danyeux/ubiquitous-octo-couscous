import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { corsHeaders, handleCors } from '../_shared/cors.ts';
import { createSupabaseClient } from '../_shared/supabase-client.ts';

/**
 * Merges anonymous device-based cards into an authenticated user's account.
 * Called after user registration/login when device_id is known.
 */
serve(async (req) => {
  const corsResponse = handleCors(req);
  if (corsResponse) return corsResponse;

  try {
    const supabase = createSupabaseClient(req);
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    const { device_id } = await req.json();
    if (!device_id) {
      return new Response(
        JSON.stringify({ error: 'device_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // Find anonymous cards for this device
    const { data: anonymousCards } = await supabase
      .from('customer_cards')
      .select('*')
      .eq('device_id', device_id)
      .eq('is_anonymous', true)
      .gt('anonymous_expires_at', new Date().toISOString());

    if (!anonymousCards?.length) {
      return new Response(
        JSON.stringify({ merged: 0 }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    let merged = 0;

    for (const anonCard of anonymousCards) {
      // Check if user already has a card for this program
      const { data: existingCard } = await supabase
        .from('customer_cards')
        .select('*')
        .eq('program_id', anonCard.program_id)
        .eq('customer_id', user.id)
        .single();

      if (existingCard) {
        // Merge stamps/points into existing card
        await supabase
          .from('customer_cards')
          .update({
            current_stamps: existingCard.current_stamps + anonCard.current_stamps,
            current_points: existingCard.current_points + anonCard.current_points,
          })
          .eq('id', existingCard.id);

        // Re-assign events to existing card
        await supabase
          .from('loyalty_events')
          .update({ card_id: existingCard.id })
          .eq('card_id', anonCard.id);

        // Create merge event
        await supabase.from('loyalty_events').insert({
          card_id: existingCard.id,
          program_id: anonCard.program_id,
          event_type: 'merge',
          source: 'merge',
          value: anonCard.current_stamps,
          metadata: { merged_from: anonCard.id, device_id },
        });

        // Delete anonymous card
        await supabase.from('customer_cards').delete().eq('id', anonCard.id);
      } else {
        // Convert anonymous card to authenticated
        await supabase
          .from('customer_cards')
          .update({
            customer_id: user.id,
            is_anonymous: false,
            anonymous_expires_at: null,
          })
          .eq('id', anonCard.id);
      }

      merged++;
    }

    return new Response(
      JSON.stringify({ merged }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});

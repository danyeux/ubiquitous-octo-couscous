import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { corsHeaders } from '../_shared/cors.ts';
import { createSupabaseAdmin } from '../_shared/supabase-client.ts';
import { evaluateRules } from '../_shared/rules-engine.ts';

/**
 * Core event processing function.
 * All collection methods (NFC, QR, POS API, Web Widget, Manual) converge here.
 *
 * Flow:
 * 1. Find or create customer card
 * 2. Load program rules
 * 3. Evaluate rules to determine stamp/point value
 * 4. Create loyalty event
 * 5. Update card counters
 * 6. Check reward thresholds
 * 7. Trigger webhook if configured
 */
serve(async (req) => {
  try {
    const { program_id, source, device_id, customer_id, event_type, value, metadata } = await req.json();

    const supabase = createSupabaseAdmin();

    // 1. Load program
    const { data: program, error: programError } = await supabase
      .from('loyalty_programs')
      .select('*, businesses(id, name, subscription_tier)')
      .eq('id', program_id)
      .eq('is_active', true)
      .single();

    if (programError || !program) {
      return new Response(
        JSON.stringify({ error: 'Program not found or inactive' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 2. Find or create customer card
    let card;
    if (customer_id) {
      const { data } = await supabase
        .from('customer_cards')
        .select('*')
        .eq('program_id', program_id)
        .eq('customer_id', customer_id)
        .single();
      card = data;
    }

    if (!card && device_id) {
      const { data } = await supabase
        .from('customer_cards')
        .select('*')
        .eq('program_id', program_id)
        .eq('device_id', device_id)
        .eq('is_anonymous', true)
        .single();
      card = data;
    }

    if (!card) {
      // Create new card (anonymous if no customer_id)
      const { data: newCard, error: cardError } = await supabase
        .from('customer_cards')
        .insert({
          program_id,
          customer_id: customer_id ?? null,
          device_id: device_id ?? null,
          is_anonymous: !customer_id,
          anonymous_expires_at: !customer_id
            ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
            : null,
        })
        .select()
        .single();

      if (cardError) throw cardError;
      card = newCard;
    }

    // 3. Evaluate rules
    const ruleResult = await evaluateRules([], {
      programId: program_id,
      source,
      timestamp: new Date(),
      metadata: metadata ?? {},
      currentStamps: card.current_stamps,
      currentPoints: card.current_points,
    });

    const stampValue = value ?? ruleResult.value;

    // 4. Create loyalty event
    const { error: eventError } = await supabase
      .from('loyalty_events')
      .insert({
        card_id: card.id,
        program_id,
        event_type: event_type ?? 'stamp',
        source,
        value: stampValue,
        metadata: metadata ?? {},
      });

    if (eventError) throw eventError;

    // 5. Update card counters
    const newStamps = card.current_stamps + (program.program_type === 'stamps' ? stampValue : 0);
    const newPoints = card.current_points + (program.program_type === 'points' ? stampValue : 0);

    await supabase
      .from('customer_cards')
      .update({
        current_stamps: newStamps,
        current_points: newPoints,
      })
      .eq('id', card.id);

    // 6. Check reward threshold
    let rewardEarned = false;
    if (program.program_type === 'stamps' && program.stamp_target && newStamps >= program.stamp_target) {
      // Create reward and reset stamps
      await supabase.from('rewards').insert({
        card_id: card.id,
        program_id,
        reward_type: 'stamp_completion',
        reward_code: crypto.randomUUID().slice(0, 8).toUpperCase(),
        expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      });

      await supabase
        .from('customer_cards')
        .update({ current_stamps: newStamps - program.stamp_target })
        .eq('id', card.id);

      rewardEarned = true;
    }

    return new Response(
      JSON.stringify({
        success: true,
        card_id: card.id,
        stamp_count: program.program_type === 'stamps' ? newStamps : undefined,
        point_count: program.program_type === 'points' ? newPoints : undefined,
        reward_earned: rewardEarned,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});

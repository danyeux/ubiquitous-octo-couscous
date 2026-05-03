import { afterEach, describe, expect, it } from 'vitest';

import {
  cleanupIntegrationContext,
  createBusinessAndProgram,
  createIntegrationContext,
  createUser,
  hasIntegrationEnv,
  signInUser,
} from '../test-helpers/integration';

const describeIfIntegration = hasIntegrationEnv() ? describe : describe.skip;

describeIfIntegration('reward and merge SQL integration', () => {
  const contexts: ReturnType<typeof createIntegrationContext>[] = [];

  afterEach(async () => {
    while (contexts.length > 0) {
      const ctx = contexts.pop();
      if (ctx) await cleanupIntegrationContext(ctx);
    }
  });

  it('issues rewards only when crossing thresholds and supports multi-threshold jumps', async () => {
    const ctx = createIntegrationContext('thresholds');
    contexts.push(ctx);

    const owner = await createUser(ctx, 'owner');
    const { programId } = await createBusinessAndProgram(ctx, owner.id, { stampTarget: 10 });

    const { data: card } = await ctx.service
      .from('customer_cards')
      .insert({
        program_id: programId,
        device_id: `${ctx.prefix}_device`,
        is_anonymous: true,
        current_stamps: 9,
      })
      .select('id')
      .single();

    expect(card?.id).toBeTruthy();

    const { data: firstResult, error: firstError } = await ctx.service.rpc('process_collection_event', {
      p_program_id: programId,
      p_card_id: card!.id,
      p_event_type: 'stamp',
      p_source: 'qr',
      p_value: 1,
      p_metadata: {},
      p_device_id: `${ctx.prefix}_device`,
    });

    expect(firstError).toBeNull();
    expect(firstResult.success).toBe(true);
    expect(firstResult.rewards_granted).toBe(1);

    const { data: cardAfterFirst } = await ctx.service
      .from('customer_cards')
      .select('current_stamps')
      .eq('id', card!.id)
      .single();
    expect(cardAfterFirst?.current_stamps).toBe(10);

    const { count: rewardCountAfterFirst } = await ctx.service
      .from('rewards')
      .select('*', { count: 'exact', head: true })
      .eq('card_id', card!.id)
      .eq('status', 'available');
    expect(rewardCountAfterFirst).toBe(1);

    const { data: secondResult, error: secondError } = await ctx.service.rpc('process_collection_event', {
      p_program_id: programId,
      p_card_id: card!.id,
      p_event_type: 'stamp',
      p_source: 'qr',
      p_value: 1,
      p_metadata: {},
      p_device_id: `${ctx.prefix}_device`,
    });

    expect(secondError).toBeNull();
    expect(secondResult.success).toBe(true);
    expect(secondResult.rewards_granted).toBe(0);

    const { data: secondCard } = await ctx.service
      .from('customer_cards')
      .select('current_stamps')
      .eq('id', card!.id)
      .single();
    expect(secondCard?.current_stamps).toBe(11);

    const { count: rewardCountAfterSecond } = await ctx.service
      .from('rewards')
      .select('*', { count: 'exact', head: true })
      .eq('card_id', card!.id)
      .eq('status', 'available');
    expect(rewardCountAfterSecond).toBe(1);

    const { data: jumpCard } = await ctx.service
      .from('customer_cards')
      .insert({
        program_id: programId,
        device_id: `${ctx.prefix}_jump_device`,
        is_anonymous: true,
        current_stamps: 9,
      })
      .select('id')
      .single();

    const { data: jumpResult, error: jumpError } = await ctx.service.rpc('process_collection_event', {
      p_program_id: programId,
      p_card_id: jumpCard!.id,
      p_event_type: 'stamp',
      p_source: 'qr',
      p_value: 11,
      p_metadata: {},
      p_device_id: `${ctx.prefix}_jump_device`,
    });

    expect(jumpError).toBeNull();
    expect(jumpResult.success).toBe(true);
    expect(jumpResult.rewards_granted).toBe(2);

    const { count: jumpRewardCount } = await ctx.service
      .from('rewards')
      .select('*', { count: 'exact', head: true })
      .eq('card_id', jumpCard!.id)
      .eq('status', 'available');
    expect(jumpRewardCount).toBe(2);
  }, 20000);

  it('redeems rewards only for the authenticated owner and subtracts one threshold', async () => {
    const ctx = createIntegrationContext('redeem');
    contexts.push(ctx);

    const owner = await createUser(ctx, 'owner');
    const intruder = await createUser(ctx, 'intruder');
    const { programId, stampTarget } = await createBusinessAndProgram(ctx, owner.id, { stampTarget: 10 });

    const { data: card } = await ctx.service
      .from('customer_cards')
      .insert({
        program_id: programId,
        customer_id: owner.id,
        is_anonymous: false,
        current_stamps: stampTarget,
      })
      .select('id')
      .single();

    const { data: reward } = await ctx.service
      .from('rewards')
      .insert({
        card_id: card!.id,
        program_id: programId,
        reward_type: 'stamp_completion',
        reward_code: `${ctx.prefix}_reward`,
        status: 'available',
        reward: 'Free coffee',
      })
      .select('id')
      .single();

    const ownerClient = await signInUser(ctx, owner);
    const intruderClient = await signInUser(ctx, intruder);

    const { data: anonResult, error: anonError } = await ctx.anon.rpc('redeem_reward', {
      p_reward_id: reward!.id,
    });
    expect(anonResult).toBeNull();
    expect(anonError).toBeTruthy();
    expect(anonError?.message).toContain('permission denied');

    const { data: intruderResult, error: intruderError } = await intruderClient.rpc('redeem_reward', {
      p_reward_id: reward!.id,
    });
    expect(intruderError).toBeNull();
    expect(intruderResult.success).toBe(false);
    expect(intruderResult.error).toBe('not_authorized');

    const { data: ownerResult, error: ownerError } = await ownerClient.rpc('redeem_reward', {
      p_reward_id: reward!.id,
    });
    expect(ownerError).toBeNull();
    expect(ownerResult.success).toBe(true);
    expect(ownerResult.stamps_remaining).toBe(0);

    const { data: redeemedReward } = await ctx.service
      .from('rewards')
      .select('status, redeemed_at')
      .eq('id', reward!.id)
      .single();
    expect(redeemedReward?.status).toBe('redeemed');
    expect(redeemedReward?.redeemed_at).toBeTruthy();

    const { data: cardAfterRedeem } = await ctx.service
      .from('customer_cards')
      .select('current_stamps')
      .eq('id', card!.id)
      .single();
    expect(cardAfterRedeem?.current_stamps).toBe(0);

    const { data: redeemEvents } = await ctx.service
      .from('loyalty_events')
      .select('event_type, source, value')
      .eq('card_id', card!.id)
      .eq('event_type', 'redeem');
    expect(redeemEvents).toHaveLength(1);
    expect(redeemEvents?.[0]).toMatchObject({ event_type: 'redeem', source: 'manual', value: stampTarget });
  }, 20000);

  it('merges anonymous cards through trusted-device reconciliation and preserves activity identity linkage', async () => {
    const ctx = createIntegrationContext('merge');
    contexts.push(ctx);

    const owner = await createUser(ctx, 'owner');
    const { programId } = await createBusinessAndProgram(ctx, owner.id, { stampTarget: 10 });
    const deviceId = `${ctx.prefix}_device`;

    const { data: anonCard } = await ctx.service
      .from('customer_cards')
      .insert({
        program_id: programId,
        device_id: deviceId,
        is_anonymous: true,
        current_stamps: 7,
      })
      .select('id')
      .single();

    await ctx.service.from('loyalty_events').insert({
      card_id: anonCard!.id,
      program_id: programId,
      event_type: 'stamp',
      source: 'qr',
      value: 7,
      metadata: {},
    });

    await ctx.service.from('rewards').insert({
      card_id: anonCard!.id,
      program_id: programId,
      reward_type: 'stamp_completion',
      reward_code: `${ctx.prefix}_anon_reward`,
      status: 'available',
      reward: 'Free coffee',
    });

    const authClient = await signInUser(ctx, owner);

    const { data: claimResult, error: claimError } = await authClient.rpc('reconcile_device_on_auth', {
      p_device_id: deviceId,
    });
    expect(claimError).toBeNull();
    expect(claimResult.status).toBe('merged');
    expect(claimResult.claimed_cards).toBe(1);

    const { data: claimedCard } = await ctx.service
      .from('customer_cards')
      .select('id, customer_id, is_anonymous, device_id, current_stamps')
      .eq('id', anonCard!.id)
      .single();
    expect(claimedCard).toMatchObject({
      id: anonCard!.id,
      customer_id: owner.id,
      is_anonymous: false,
      device_id: null,
      current_stamps: 7,
    });

    const { data: claimedEvents } = await ctx.service
      .from('loyalty_events')
      .select('card_id')
      .eq('card_id', anonCard!.id);
    expect(claimedEvents).toHaveLength(1);

    const secondDeviceId = `${ctx.prefix}_device_second`;
    const { data: secondAnonCard } = await ctx.service
      .from('customer_cards')
      .insert({
        program_id: programId,
        device_id: secondDeviceId,
        is_anonymous: true,
        current_stamps: 4,
      })
      .select('id')
      .single();

    await ctx.service.from('loyalty_events').insert({
      card_id: secondAnonCard!.id,
      program_id: programId,
      event_type: 'stamp',
      source: 'nfc',
      value: 4,
      metadata: {},
    });

    await ctx.service.from('rewards').insert({
      card_id: secondAnonCard!.id,
      program_id: programId,
      reward_type: 'stamp_completion',
      reward_code: `${ctx.prefix}_second_reward`,
      status: 'available',
      reward: 'Free coffee',
    });

    await ctx.service
      .from('account_devices')
      .update({ is_current: false })
      .eq('user_id', owner.id);

    await ctx.service.from('account_devices').insert({
      user_id: owner.id,
      device_id: secondDeviceId,
      is_current: true,
    });

    const { data: mergeResult, error: mergeError } = await authClient.rpc('reconcile_device_on_auth', {
      p_device_id: secondDeviceId,
    });
    expect(mergeError).toBeNull();
    expect(mergeResult.status).toBe('merged');
    expect(mergeResult.merged_events).toBe(1);
    expect(mergeResult.transferred_rewards).toBe(1);

    const { data: mergedCard } = await ctx.service
      .from('customer_cards')
      .select('current_stamps')
      .eq('id', anonCard!.id)
      .single();
    expect(mergedCard?.current_stamps).toBe(11);

    const { data: deletedAnonCard } = await ctx.service
      .from('customer_cards')
      .select('id')
      .eq('id', secondAnonCard!.id)
      .maybeSingle();
    expect(deletedAnonCard).toBeNull();

    const { data: movedReward } = await ctx.service
      .from('rewards')
      .select('card_id')
      .eq('reward_code', `${ctx.prefix}_second_reward`)
      .single();
    expect(movedReward?.card_id).toBe(anonCard!.id);

    const { data: movedEvents } = await ctx.service
      .from('loyalty_events')
      .select('card_id')
      .eq('program_id', programId)
      .eq('source', 'nfc');
    expect(movedEvents?.[0]?.card_id).toBe(anonCard!.id);
  }, 30000);

  it('compensates first_visit_double on repeat sign-out → anon → sign-in cycles', async () => {
    const ctx = createIntegrationContext('compensate');
    contexts.push(ctx);

    const owner = await createUser(ctx, 'owner');
    const { businessId, programId } = await createBusinessAndProgram(ctx, owner.id, { stampTarget: 2 });

    await ctx.service
      .from('loyalty_programs')
      .update({ modifiers: { first_visit_double: { enabled: true } } })
      .eq('id', programId);

    const deviceA = `${ctx.prefix}_device_a`;
    const deviceB = `${ctx.prefix}_device_b`;

    const { data: authedCard } = await ctx.service
      .from('customer_cards')
      .insert({
        program_id: programId,
        customer_id: owner.id,
        is_anonymous: false,
        current_stamps: 0,
      })
      .select('id')
      .single();

    const { data: authedCollect, error: authedCollectError } = await ctx.service.rpc('process_collection_event', {
      p_program_id: programId,
      p_card_id: authedCard!.id,
      p_event_type: 'stamp',
      p_source: 'qr',
      p_value: 1,
      p_metadata: {},
      p_customer_id: owner.id,
      p_device_id: deviceA,
    });
    expect(authedCollectError).toBeNull();
    expect(authedCollect.success).toBe(true);
    expect(authedCollect.applied_modifiers).toContain('first_visit_double');
    expect(authedCollect.stamps_collected).toBe(2);
    expect(authedCollect.rewards_granted).toBe(1);

    const { count: customerClaimCount } = await ctx.service
      .from('business_modifier_claims')
      .select('*', { count: 'exact', head: true })
      .eq('business_id', businessId)
      .eq('modifier_code', 'first_visit_double')
      .eq('customer_id', owner.id);
    expect(customerClaimCount).toBe(1);

    const { data: anonCard } = await ctx.service
      .from('customer_cards')
      .insert({
        program_id: programId,
        device_id: deviceB,
        is_anonymous: true,
        current_stamps: 0,
      })
      .select('id')
      .single();

    const { data: anonCollect, error: anonCollectError } = await ctx.service.rpc('process_collection_event', {
      p_program_id: programId,
      p_card_id: anonCard!.id,
      p_event_type: 'stamp',
      p_source: 'qr',
      p_value: 1,
      p_metadata: {},
      p_device_id: deviceB,
    });
    expect(anonCollectError).toBeNull();
    expect(anonCollect.success).toBe(true);
    expect(anonCollect.applied_modifiers).toContain('first_visit_double');
    expect(anonCollect.stamps_collected).toBe(2);
    expect(anonCollect.rewards_granted).toBe(1);

    await ctx.service.from('account_devices').insert({
      user_id: owner.id,
      device_id: deviceB,
      is_current: true,
    });

    const authClient = await signInUser(ctx, owner);
    const { data: mergeResult, error: mergeError } = await authClient.rpc('reconcile_device_on_auth', {
      p_device_id: deviceB,
    });
    expect(mergeError).toBeNull();
    expect(mergeResult.status).toBe('merged');
    expect(mergeResult.merged_cards).toBe(1);
    expect(mergeResult.compensated_bonuses).toBe(1);

    const { data: finalCard } = await ctx.service
      .from('customer_cards')
      .select('current_stamps, is_anonymous, device_id, customer_id')
      .eq('id', authedCard!.id)
      .single();
    expect(finalCard).toMatchObject({
      current_stamps: 3,
      is_anonymous: false,
      device_id: null,
      customer_id: owner.id,
    });

    const { data: deletedAnon } = await ctx.service
      .from('customer_cards')
      .select('id')
      .eq('id', anonCard!.id)
      .maybeSingle();
    expect(deletedAnon).toBeNull();

    const { data: rewardRows } = await ctx.service
      .from('rewards')
      .select('status')
      .eq('card_id', authedCard!.id);
    expect(rewardRows).toHaveLength(2);
    const statusCounts = (rewardRows ?? []).reduce<Record<string, number>>((acc, r) => {
      acc[r.status] = (acc[r.status] ?? 0) + 1;
      return acc;
    }, {});
    expect(statusCounts).toEqual({ available: 1, expired: 1 });

    const { data: compensatedEvents } = await ctx.service
      .from('loyalty_events')
      .select('id, value, metadata')
      .eq('card_id', authedCard!.id);
    const compensatedMarkers = (compensatedEvents ?? []).filter(
      (e) => (e.metadata as Record<string, unknown> | null)?.compensated_first_visit_double === true,
    );
    expect(compensatedMarkers).toHaveLength(1);

    const compensatedEvent = compensatedMarkers[0] as {
      id: string;
      value: number | string;
      metadata: Record<string, unknown>;
    };
    expect(Number(compensatedEvent.value)).toBe(1);
    expect(compensatedEvent.metadata.value_adjusted_at_merge).toBe(true);

    const { data: activityRows } = await ctx.service.rpc('get_paginated_activity', {
      p_business_id: businessId,
      p_limit: 25,
    });
    const compensatedActivityRow = (activityRows as Array<{ event_id: string; value: number | string }> | null ?? []).find(
      (r) => r.event_id === compensatedEvent.id,
    );
    expect(Number(compensatedActivityRow?.value)).toBe(1);

    const { data: allClaims } = await ctx.service
      .from('business_modifier_claims')
      .select('customer_id, device_id')
      .eq('business_id', businessId)
      .eq('modifier_code', 'first_visit_double');
    expect(allClaims).toHaveLength(1);
    expect(allClaims?.[0]).toMatchObject({ customer_id: owner.id, device_id: null });
  }, 30000);

  it('locks down direct function execution and anonymous card table reads while exposing narrow RPC access', async () => {
    const ctx = createIntegrationContext('security');
    contexts.push(ctx);

    const owner = await createUser(ctx, 'owner');
    const { programId } = await createBusinessAndProgram(ctx, owner.id, { stampTarget: 10 });
    const deviceId = `${ctx.prefix}_device`;

    const { data: anonCard } = await ctx.service
      .from('customer_cards')
      .insert({
        program_id: programId,
        device_id: deviceId,
        is_anonymous: true,
        current_stamps: 6,
      })
      .select('id')
      .single();

    const { error: anonDirectMergeError } = await ctx.anon.rpc('merge_trusted_device_cards', {
      p_customer_id: owner.id,
      p_device_id: deviceId,
    });
    expect(anonDirectMergeError).toBeTruthy();

    const ownerClient = await signInUser(ctx, owner);
    const { error: authDirectPromoteError } = await ownerClient.rpc('promote_authenticated_collection_device', {
      p_user_id: owner.id,
      p_device_id: deviceId,
    });
    expect(authDirectPromoteError).toBeTruthy();

    const { data: anonCards, error: anonCardsError } = await ctx.anon
      .from('customer_cards')
      .select('id')
      .eq('id', anonCard!.id);
    expect(anonCardsError).toBeNull();
    expect(anonCards).toEqual([]);

    const { data: visibleCards, error: visibleCardsError } = await ctx.anon.rpc('get_visible_stamp_cards', {
      p_device_id: deviceId,
    });
    expect(visibleCardsError).toBeNull();
    expect(Array.isArray(visibleCards)).toBe(true);
    expect(visibleCards).toHaveLength(1);
    expect(visibleCards?.[0]).toMatchObject({
      card_id: anonCard!.id,
      is_anonymous: true,
      current_stamps: 6,
      has_available_reward: false,
    });
  }, 20000);
});

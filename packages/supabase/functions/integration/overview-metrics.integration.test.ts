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

type SeriesRow = {
  range_key: 'today' | 'week' | 'month' | 'all';
  metric_key: 'stamps' | 'first_visits' | 'return_visits' | 'redeemed';
  bucket_start: string;
  bucket_value: number | null;
  is_complete: boolean;
};

describeIfIntegration('overview KPI metric series SQL integration', () => {
  const contexts: ReturnType<typeof createIntegrationContext>[] = [];

  afterEach(async () => {
    while (contexts.length > 0) {
      const ctx = contexts.pop();
      if (ctx) await cleanupIntegrationContext(ctx);
    }
  });

  it('returns timezone-aware series buckets and hides data from non-owners', async () => {
    const ctx = createIntegrationContext('overview_series');
    contexts.push(ctx);

    const owner = await createUser(ctx, 'owner');
    const intruder = await createUser(ctx, 'intruder');
    const { businessId, programId } = await createBusinessAndProgram(
      ctx,
      owner.id,
      undefined,
      { timezone: 'UTC' },
    );

    const ownerClient = await signInUser(ctx, owner);
    const intruderClient = await signInUser(ctx, intruder);

    const now = new Date();
    const currentHourStart = new Date(now);
    currentHourStart.setUTCMinutes(0, 0, 0);
    const oneHourAgo = new Date(currentHourStart.getTime() - 60 * 60 * 1000);
    const todayStart = new Date(currentHourStart);
    todayStart.setUTCHours(0, 0, 0, 0);
    const previousDayLateUtc = new Date(todayStart.getTime() - 30 * 60 * 1000);

    const { data: firstVisitCard } = await ctx.service
      .from('customer_cards')
      .insert({
        program_id: programId,
        device_id: `${ctx.prefix}_first_visit`,
        is_anonymous: true,
        created_at: oneHourAgo.toISOString(),
      })
      .select('id')
      .single();

    const { data: returningCard } = await ctx.service
      .from('customer_cards')
      .insert({
        program_id: programId,
        device_id: `${ctx.prefix}_returning`,
        is_anonymous: true,
        created_at: previousDayLateUtc.toISOString(),
      })
      .select('id')
      .single();

    await ctx.service.from('loyalty_events').insert([
      {
        card_id: firstVisitCard!.id,
        program_id: programId,
        event_type: 'stamp',
        source: 'qr',
        value: 3,
        metadata: {},
        created_at: oneHourAgo.toISOString(),
      },
      {
        card_id: returningCard!.id,
        program_id: programId,
        event_type: 'stamp',
        source: 'qr',
        value: 5,
        metadata: {},
        created_at: previousDayLateUtc.toISOString(),
      },
    ]);

    await ctx.service.from('rewards').insert({
      card_id: returningCard!.id,
      program_id: programId,
      reward_type: 'stamp_completion',
      reward_code: `${ctx.prefix}_redeemed_reward`,
      status: 'redeemed',
      reward: 'Free coffee',
      redeemed_at: oneHourAgo.toISOString(),
    });

    const { data: intruderRows, error: intruderError } = await intruderClient.rpc(
      'get_overview_metric_series',
      { p_business_id: businessId },
    );

    expect(intruderError).toBeNull();
    expect(intruderRows ?? []).toHaveLength(0);

    const { data: ownerRows, error: ownerError } = await ownerClient.rpc('get_overview_metric_series', {
      p_business_id: businessId,
    });

    expect(ownerError).toBeNull();

    const series = (ownerRows ?? []) as SeriesRow[];
    expect(series.length).toBeGreaterThan(0);

    const todayStampRows = series.filter(
      (row) => row.range_key === 'today' && row.metric_key === 'stamps',
    );
    const weekStampRows = series.filter(
      (row) => row.range_key === 'week' && row.metric_key === 'stamps',
    );
    const monthStampRows = series.filter(
      (row) => row.range_key === 'month' && row.metric_key === 'stamps',
    );
    const allStampRows = series.filter(
      (row) => row.range_key === 'all' && row.metric_key === 'stamps',
    );

    expect(todayStampRows).toHaveLength(24);
    expect(weekStampRows).toHaveLength(7);
    expect(allStampRows).toHaveLength(12);

    const currentMonthDays = new Date(now.getUTCFullYear(), now.getUTCMonth() + 1, 0).getDate();
    expect(monthStampRows).toHaveLength(currentMonthDays);

    const futureTodayRows = todayStampRows.filter(
      (row) => new Date(row.bucket_start).getTime() > currentHourStart.getTime(),
    );
    expect(futureTodayRows.every((row) => row.bucket_value === null)).toBe(true);

    const currentHourRow = todayStampRows.find(
      (row) => new Date(row.bucket_start).getTime() === currentHourStart.getTime(),
    );
    expect(currentHourRow?.is_complete).toBe(false);

    const firstVisitTodayRows = series.filter(
      (row) => row.range_key === 'today' && row.metric_key === 'first_visits',
    );
    const redeemedTodayRows = series.filter(
      (row) => row.range_key === 'today' && row.metric_key === 'redeemed',
    );

    expect(todayStampRows.some((row) => row.bucket_value === 3)).toBe(true);
    expect(firstVisitTodayRows.some((row) => row.bucket_value === 1)).toBe(true);
    expect(redeemedTodayRows.some((row) => row.bucket_value === 1)).toBe(true);
  }, 30000);

  it('shifts buckets when the business timezone changes', async () => {
    const ctx = createIntegrationContext('timezone_shift');
    contexts.push(ctx);

    const owner = await createUser(ctx, 'owner');
    const { businessId, programId } = await createBusinessAndProgram(
      ctx,
      owner.id,
      undefined,
      { timezone: 'UTC' },
    );
    const ownerClient = await signInUser(ctx, owner);

    const now = new Date();
    const utcDayStart = new Date(now);
    utcDayStart.setUTCHours(0, 0, 0, 0);
    const previousDayLateUtc = new Date(utcDayStart.getTime() - 30 * 60 * 1000);

    const { data: card } = await ctx.service
      .from('customer_cards')
      .insert({
        program_id: programId,
        device_id: `${ctx.prefix}_shift_card`,
        is_anonymous: true,
        created_at: previousDayLateUtc.toISOString(),
      })
      .select('id')
      .single();

    await ctx.service.from('loyalty_events').insert({
      card_id: card!.id,
      program_id: programId,
      event_type: 'stamp',
      source: 'qr',
      value: 7,
      metadata: {},
      created_at: previousDayLateUtc.toISOString(),
    });

    const { data: utcRows } = await ownerClient.rpc('get_overview_metric_series', {
      p_business_id: businessId,
    });

    const utcTodayStamps = ((utcRows ?? []) as SeriesRow[]).filter(
      (row) => row.range_key === 'today' && row.metric_key === 'stamps',
    );
    expect(utcTodayStamps.some((row) => row.bucket_value === 7)).toBe(false);

    await ctx.service.from('businesses').update({ timezone: 'Europe/Prague' }).eq('id', businessId);

    const { data: pragueRows } = await ownerClient.rpc('get_overview_metric_series', {
      p_business_id: businessId,
    });

    const pragueTodayStamps = ((pragueRows ?? []) as SeriesRow[]).filter(
      (row) => row.range_key === 'today' && row.metric_key === 'stamps',
    );
    expect(pragueTodayStamps.some((row) => row.bucket_value === 7)).toBe(true);
  }, 30000);
});

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { processEvent } from './process-event';

type Query = {
  select: ReturnType<typeof vi.fn>;
  eq: ReturnType<typeof vi.fn>;
  single: ReturnType<typeof vi.fn>;
  upsert: ReturnType<typeof vi.fn>;
};

function createQuery(result: unknown) {
  const query: Query = {
    select: vi.fn(() => query),
    eq: vi.fn(() => query),
    single: vi.fn().mockResolvedValue(result),
    upsert: vi.fn(() => ({
      select: vi.fn(() => ({
        single: vi.fn().mockResolvedValue(result),
      })),
    })),
  };

  return query;
}

describe('processEvent', () => {
  const rpc = vi.fn();
  const from = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects missing required fields', async () => {
    const result = await processEvent({ from, rpc }, { program_id: '', source: '' });

    expect(result).toEqual({
      success: false,
      error: 'Missing required fields: program_id, source',
      code: 'INVALID_REQUEST',
    });
  });

  it('rejects invalid sources', async () => {
    const result = await processEvent({ from, rpc }, { program_id: 'program-1', source: 'email' });

    expect(result).toEqual({ success: false, error: 'Invalid source', code: 'INVALID_REQUEST' });
  });

  it('promotes the authenticated device before processing and enriches the response', async () => {
    const programQuery = createQuery({
      data: {
        id: 'program-1',
        business_id: 'business-1',
        program_type: 'stamps',
        stamp_target: 10,
        is_active: true,
        reward: 'Free coffee',
      },
      error: null,
    });

    const cardLookupQuery = createQuery({ data: { id: 'card-1' }, error: null });

    from.mockImplementation((table: string) => {
      if (table === 'loyalty_programs') return programQuery;
      if (table === 'customer_cards') return cardLookupQuery;
      throw new Error(`Unexpected table ${table}`);
    });

    rpc
      .mockResolvedValueOnce({ data: { status: 'promoted' }, error: null })
      .mockResolvedValueOnce({
        data: {
          success: true,
          card_id: 'card-1',
          stamps_collected: 10,
          reward_granted: true,
        },
        error: null,
      });

    const result = await processEvent(
      { from, rpc },
      {
        program_id: 'program-1',
        source: 'qr',
        customer_id: 'user-1',
        device_id: 'device-1',
      },
    );

    expect(rpc).toHaveBeenNthCalledWith(1, 'promote_authenticated_collection_device', {
      p_user_id: 'user-1',
      p_device_id: 'device-1',
    });
    expect(rpc).toHaveBeenNthCalledWith(2, 'process_collection_event', {
      p_program_id: 'program-1',
      p_card_id: 'card-1',
      p_event_type: 'stamp',
      p_source: 'qr',
      p_value: 1,
      p_metadata: {},
      p_customer_id: 'user-1',
      p_device_id: 'device-1',
    });
    expect(result).toEqual({
      success: true,
      card_id: 'card-1',
      stamps_collected: 10,
      reward_granted: true,
      reward: 'Free coffee',
      stamp_target: 10,
    });
  });

  it('returns a trust error when authenticated device promotion fails', async () => {
    const programQuery = createQuery({
      data: {
        id: 'program-1',
        business_id: 'business-1',
        program_type: 'stamps',
        stamp_target: 10,
        is_active: true,
        reward: 'Free coffee',
      },
      error: null,
    });

    from.mockImplementation((table: string) => {
      if (table === 'loyalty_programs') return programQuery;
      throw new Error(`Unexpected table ${table}`);
    });

    rpc.mockResolvedValueOnce({ data: null, error: new Error('trust failed') });

    const result = await processEvent(
      { from, rpc },
      {
        program_id: 'program-1',
        source: 'qr',
        customer_id: 'user-1',
        device_id: 'device-1',
      },
    );

    expect(result).toEqual({
      success: false,
      error: 'Failed to establish trusted device',
      code: 'INTERNAL_ERROR',
    });
  });

  it('creates an anonymous card when none exists and processes the event', async () => {
    const programQuery = createQuery({
      data: {
        id: 'program-1',
        business_id: 'business-1',
        program_type: 'stamps',
        stamp_target: 10,
        is_active: true,
        reward: 'Free coffee',
      },
      error: null,
    });

    const existingCardQuery = {
      select: vi.fn(() => existingCardQuery),
      eq: vi.fn(() => existingCardQuery),
      single: vi.fn().mockResolvedValue({ data: null, error: new Error('not found') }),
      upsert: vi.fn(() => ({
        select: vi.fn(() => ({
          single: vi.fn().mockResolvedValue({ data: { id: 'card-created' }, error: null }),
        })),
      })),
    };

    from.mockImplementation((table: string) => {
      if (table === 'loyalty_programs') return programQuery;
      if (table === 'customer_cards') return existingCardQuery;
      throw new Error(`Unexpected table ${table}`);
    });

    rpc.mockResolvedValueOnce({
      data: {
        success: true,
        card_id: 'card-created',
        stamps_collected: 1,
        reward_granted: false,
      },
      error: null,
    });

    const result = await processEvent(
      { from, rpc },
      {
        program_id: 'program-1',
        source: 'nfc',
        device_id: 'device-1',
      },
    );

    expect(existingCardQuery.upsert).toHaveBeenCalled();
    expect(result.success).toBe(true);
    expect(result.card_id).toBe('card-created');
  });

  it('returns processing failed when the atomic rpc errors', async () => {
    const programQuery = createQuery({
      data: {
        id: 'program-1',
        business_id: 'business-1',
        program_type: 'stamps',
        stamp_target: 10,
        is_active: true,
        reward: 'Free coffee',
      },
      error: null,
    });

    const cardLookupQuery = createQuery({ data: { id: 'card-1' }, error: null });

    from.mockImplementation((table: string) => {
      if (table === 'loyalty_programs') return programQuery;
      if (table === 'customer_cards') return cardLookupQuery;
      throw new Error(`Unexpected table ${table}`);
    });

    rpc.mockResolvedValueOnce({ data: null, error: new Error('boom') });

    const result = await processEvent({ from, rpc }, { program_id: 'program-1', source: 'qr' });

    expect(result).toEqual({ success: false, error: 'Processing failed', code: 'INTERNAL_ERROR' });
  });

  it('maps known DB-function error strings to stable ErrorCode values', async () => {
    const programQuery = createQuery({
      data: {
        id: 'program-1',
        business_id: 'business-1',
        program_type: 'stamps',
        stamp_target: 10,
        is_active: true,
        reward: 'Free coffee',
      },
      error: null,
    });

    const cardLookupQuery = createQuery({ data: { id: 'card-1' }, error: null });

    from.mockImplementation((table: string) => {
      if (table === 'loyalty_programs') return programQuery;
      if (table === 'customer_cards') return cardLookupQuery;
      throw new Error(`Unexpected table ${table}`);
    });

    rpc.mockResolvedValueOnce({
      data: { success: false, error: 'Card does not belong to program' },
      error: null,
    });

    const result = await processEvent({ from, rpc }, { program_id: 'program-1', source: 'qr' });

    expect(result).toEqual({
      success: false,
      error: 'Card does not belong to program',
      code: 'CARD_INVALID',
    });
  });
});

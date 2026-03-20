import { describe, it, expect } from 'vitest';
import { transactionEventSchema, collectionEventSchema } from '../transaction';

describe('transactionEventSchema', () => {
  const validEvent = {
    card_id: '550e8400-e29b-41d4-a716-446655440000',
    program_id: '550e8400-e29b-41d4-a716-446655440001',
    event_type: 'stamp_collected',
    value: 1,
    source: 'nfc' as const,
  };

  it('accepts valid transaction event', () => {
    const result = transactionEventSchema.safeParse(validEvent);
    expect(result.success).toBe(true);
  });

  it('accepts all valid source types', () => {
    const sources = ['nfc', 'qr', 'pos_api', 'web_widget', 'manual', 'merge'] as const;
    for (const source of sources) {
      const result = transactionEventSchema.safeParse({ ...validEvent, source });
      expect(result.success).toBe(true);
    }
  });

  it('rejects invalid source', () => {
    const result = transactionEventSchema.safeParse({ ...validEvent, source: 'invalid' });
    expect(result.success).toBe(false);
  });

  it('rejects negative value', () => {
    const result = transactionEventSchema.safeParse({ ...validEvent, value: -1 });
    expect(result.success).toBe(false);
  });

  it('rejects non-UUID card_id', () => {
    const result = transactionEventSchema.safeParse({ ...validEvent, card_id: 'not-a-uuid' });
    expect(result.success).toBe(false);
  });

  it('accepts optional metadata', () => {
    const result = transactionEventSchema.safeParse({
      ...validEvent,
      metadata: { nfc_uid: 'abc123' },
    });
    expect(result.success).toBe(true);
  });
});

describe('collectionEventSchema', () => {
  const validCollection = {
    method: 'nfc' as const,
    program_id: '550e8400-e29b-41d4-a716-446655440001',
    customer_id: '550e8400-e29b-41d4-a716-446655440002',
  };

  it('accepts valid collection event', () => {
    const result = collectionEventSchema.safeParse(validCollection);
    expect(result.success).toBe(true);
  });

  it('defaults value to 1', () => {
    const result = collectionEventSchema.safeParse(validCollection);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.value).toBe(1);
    }
  });

  it('accepts NFC metadata', () => {
    const result = collectionEventSchema.safeParse({
      ...validCollection,
      metadata: {
        nfc_uid: '04AABBCCDDEE',
        nfc_counter: 42,
        nfc_cmac: '1234567890ABCDEF',
      },
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid method', () => {
    const result = collectionEventSchema.safeParse({ ...validCollection, method: 'bluetooth' });
    expect(result.success).toBe(false);
  });

  it('rejects value less than 1', () => {
    const result = collectionEventSchema.safeParse({ ...validCollection, value: 0 });
    expect(result.success).toBe(false);
  });
});

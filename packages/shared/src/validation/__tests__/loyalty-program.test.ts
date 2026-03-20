import { describe, it, expect } from 'vitest';
import { createProgramSchema, updateProgramSchema } from '../loyalty-program';

describe('createProgramSchema', () => {
  const validStampProgram = {
    name: 'Coffee Loyalty',
    program_type: 'stamps' as const,
    stamp_target: 10,
    collection_methods: ['nfc'] as const,
  };

  const validPointsProgram = {
    name: 'Points Program',
    program_type: 'points' as const,
    point_ratio: 1.5,
    collection_methods: ['pos_api'] as const,
  };

  it('accepts valid stamp program', () => {
    const result = createProgramSchema.safeParse(validStampProgram);
    expect(result.success).toBe(true);
  });

  it('accepts valid points program', () => {
    const result = createProgramSchema.safeParse(validPointsProgram);
    expect(result.success).toBe(true);
  });

  it('requires stamp_target for stamp programs', () => {
    const result = createProgramSchema.safeParse({
      name: 'No Target',
      program_type: 'stamps',
      collection_methods: ['nfc'],
    });
    expect(result.success).toBe(false);
  });

  it('requires at least one collection method', () => {
    const result = createProgramSchema.safeParse({
      ...validStampProgram,
      collection_methods: [],
    });
    expect(result.success).toBe(false);
  });

  it('rejects invalid collection method', () => {
    const result = createProgramSchema.safeParse({
      ...validStampProgram,
      collection_methods: ['invalid_method'],
    });
    expect(result.success).toBe(false);
  });

  it('rejects more than 5 collection methods', () => {
    const result = createProgramSchema.safeParse({
      ...validStampProgram,
      collection_methods: ['nfc', 'qr', 'pos_api', 'web_widget', 'manual', 'nfc'],
    });
    expect(result.success).toBe(false);
  });

  it('accepts multiple collection methods', () => {
    const result = createProgramSchema.safeParse({
      ...validStampProgram,
      collection_methods: ['nfc', 'qr', 'pos_api'],
    });
    expect(result.success).toBe(true);
  });

  it('rejects stamp_target over 100', () => {
    const result = createProgramSchema.safeParse({
      ...validStampProgram,
      stamp_target: 101,
    });
    expect(result.success).toBe(false);
  });

  it('rejects stamp_target of 0', () => {
    const result = createProgramSchema.safeParse({
      ...validStampProgram,
      stamp_target: 0,
    });
    expect(result.success).toBe(false);
  });

  it('defaults is_active to true', () => {
    const result = createProgramSchema.safeParse(validStampProgram);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.is_active).toBe(true);
    }
  });
});

describe('updateProgramSchema', () => {
  it('accepts partial updates', () => {
    const result = updateProgramSchema.safeParse({ name: 'Updated Name' });
    expect(result.success).toBe(true);
  });

  it('accepts empty object', () => {
    const result = updateProgramSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it('validates collection methods on update', () => {
    const result = updateProgramSchema.safeParse({ collection_methods: ['invalid'] });
    expect(result.success).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { upsertBusinessLocationSchema } from '../location';

const validLocation = {
  business_id: '11111111-1111-4111-8111-111111111111',
  city_id: '22222222-2222-4222-8222-222222222222',
  status: 'draft' as const,
  address_line1: 'Vodickova 12',
  country_code: 'CZ',
};

describe('upsertBusinessLocationSchema', () => {
  it('accepts a draft location without coordinates', () => {
    const result = upsertBusinessLocationSchema.safeParse(validLocation);

    expect(result.success).toBe(true);
  });

  it('accepts a published location with coordinates', () => {
    const result = upsertBusinessLocationSchema.safeParse({
      ...validLocation,
      status: 'published',
      latitude: 50.0755,
      longitude: 14.4378,
    });

    expect(result.success).toBe(true);
  });

  it('rejects a published location without coordinates', () => {
    const result = upsertBusinessLocationSchema.safeParse({
      ...validLocation,
      status: 'published',
    });

    expect(result.success).toBe(false);
  });

  it('rejects one-sided coordinates', () => {
    const result = upsertBusinessLocationSchema.safeParse({
      ...validLocation,
      latitude: 50.0755,
    });

    expect(result.success).toBe(false);
  });
});

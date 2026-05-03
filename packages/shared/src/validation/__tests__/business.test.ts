import { describe, it, expect } from 'vitest';
import { createBusinessSchema, updateBusinessSchema } from '../business';

describe('createBusinessSchema', () => {
  const validBusiness = {
    name: 'Coffee House',
    slug: 'coffee-house',
    country_code: 'CZ',
    timezone: 'Europe/Prague',
  };

  it('accepts valid business data', () => {
    const result = createBusinessSchema.safeParse(validBusiness);
    expect(result.success).toBe(true);
  });

  it('accepts optional fields', () => {
    const result = createBusinessSchema.safeParse({
      ...validBusiness,
      description: 'Best coffee in town',
      logo_url: 'https://example.com/logo.png',
      currency_code: 'CZK',
    });
    expect(result.success).toBe(true);
  });

  it('rejects name shorter than 2 chars', () => {
    const result = createBusinessSchema.safeParse({ ...validBusiness, name: 'A' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid slug format', () => {
    const result = createBusinessSchema.safeParse({ ...validBusiness, slug: 'INVALID SLUG!' });
    expect(result.success).toBe(false);
  });

  it('rejects slug with uppercase', () => {
    const result = createBusinessSchema.safeParse({ ...validBusiness, slug: 'Coffee-House' });
    expect(result.success).toBe(false);
  });

  it('rejects unsupported country code', () => {
    const result = createBusinessSchema.safeParse({ ...validBusiness, country_code: 'XX' });
    expect(result.success).toBe(false);
  });

  it('rejects invalid logo URL', () => {
    const result = createBusinessSchema.safeParse({ ...validBusiness, logo_url: 'not-a-url' });
    expect(result.success).toBe(false);
  });

  it('rejects currency code with wrong length', () => {
    const result = createBusinessSchema.safeParse({ ...validBusiness, currency_code: 'ABCD' });
    expect(result.success).toBe(false);
  });

  it('rejects unsupported timezone', () => {
    const result = createBusinessSchema.safeParse({ ...validBusiness, timezone: 'Mars/Olympus' });
    expect(result.success).toBe(false);
  });
});

describe('updateBusinessSchema', () => {
  it('accepts partial updates', () => {
    const result = updateBusinessSchema.safeParse({ name: 'New Name' });
    expect(result.success).toBe(true);
  });

  it('accepts empty object', () => {
    const result = updateBusinessSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it('accepts timezone-only updates', () => {
    const result = updateBusinessSchema.safeParse({ timezone: 'UTC' });
    expect(result.success).toBe(true);
  });
});

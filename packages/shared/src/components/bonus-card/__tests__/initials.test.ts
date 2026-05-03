import { describe, expect, it } from 'vitest';
import { getBusinessInitials } from '../initials';

describe('getBusinessInitials', () => {
  it('takes the first letter of the first two words', () => {
    expect(getBusinessInitials('Artisan Coffee')).toBe('AC');
    expect(getBusinessInitials('Iron & Oak Gym')).toBe('I&');
  });

  it('uppercases the result', () => {
    expect(getBusinessInitials('artisan coffee')).toBe('AC');
  });

  it('returns the first two characters for single-word names', () => {
    expect(getBusinessInitials('Bonjour')).toBe('BO');
    expect(getBusinessInitials('A')).toBe('A');
  });

  it('falls back to ? for empty / whitespace input', () => {
    expect(getBusinessInitials('')).toBe('?');
    expect(getBusinessInitials('   ')).toBe('?');
    expect(getBusinessInitials(null)).toBe('?');
    expect(getBusinessInitials(undefined)).toBe('?');
  });

  it('ignores excess whitespace between words', () => {
    expect(getBusinessInitials('  Mane    Studio  ')).toBe('MS');
  });
});

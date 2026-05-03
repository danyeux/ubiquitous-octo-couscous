import { describe, it, expect } from 'vitest';
import { createProgramSchema, updateProgramSchema, modifiersSchema, cardThemeSchema } from '../loyalty-program';

const VALID_MODIFIERS = {
  stack_bonuses: false,
  first_visit_double: { enabled: false },
  streak_bonus: { enabled: false, required_streak: 3, period: 'day' as const, bonus_stamps: 1 },
  lucky_double: { enabled: false, chance_percent: 10 },
};

describe('createProgramSchema', () => {
  const validStampProgram = {
    reward: 'Free coffee',
    program_type: 'stamps' as const,
    stamp_target: 10,
    collection_methods: ['nfc'] as const,
  };

  const validPointsProgram = {
    reward: 'Points discount',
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
      reward: 'No Target',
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

  it('accepts stamp_target of 5 (min)', () => {
    const result = createProgramSchema.safeParse({
      ...validStampProgram,
      stamp_target: 5,
    });
    expect(result.success).toBe(true);
  });

  it('accepts stamp_target of 12 (max)', () => {
    const result = createProgramSchema.safeParse({
      ...validStampProgram,
      stamp_target: 12,
    });
    expect(result.success).toBe(true);
  });

  it('rejects stamp_target of 4', () => {
    const result = createProgramSchema.safeParse({
      ...validStampProgram,
      stamp_target: 4,
    });
    expect(result.success).toBe(false);
  });

  it('rejects stamp_target of 13', () => {
    const result = createProgramSchema.safeParse({
      ...validStampProgram,
      stamp_target: 13,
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

  it('accepts program creation with modifiers', () => {
    const result = createProgramSchema.safeParse({
      ...validStampProgram,
      modifiers: {
        ...VALID_MODIFIERS,
        first_visit_double: { enabled: true },
      },
    });
    expect(result.success).toBe(true);
  });
});

describe('updateProgramSchema', () => {
  it('accepts partial updates', () => {
    const result = updateProgramSchema.safeParse({ reward: 'Updated Reward' });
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

  it('strips program_type from update (immutable after creation)', () => {
    const result = updateProgramSchema.safeParse({ program_type: 'points', reward: 'Test' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).not.toHaveProperty('program_type');
    }
  });

  it('rejects stamp_target of 0', () => {
    const result = updateProgramSchema.safeParse({ stamp_target: 0 });
    expect(result.success).toBe(false);
  });

  it('rejects negative stamp_target', () => {
    const result = updateProgramSchema.safeParse({ stamp_target: -5 });
    expect(result.success).toBe(false);
  });

  it('accepts valid stamp_target update', () => {
    const result = updateProgramSchema.safeParse({ stamp_target: 8 });
    expect(result.success).toBe(true);
  });

  it('rejects stamp_target of 13', () => {
    const result = updateProgramSchema.safeParse({ stamp_target: 13 });
    expect(result.success).toBe(false);
  });

  it('accepts is_active toggle', () => {
    const result = updateProgramSchema.safeParse({ is_active: false });
    expect(result.success).toBe(true);
  });

  it('accepts full modifiers in update', () => {
    const result = updateProgramSchema.safeParse({
      modifiers: {
        ...VALID_MODIFIERS,
        first_visit_double: { enabled: true },
        lucky_double: { enabled: true, chance_percent: 15 },
      },
    });
    expect(result.success).toBe(true);
  });

  it('accepts update without modifiers', () => {
    const result = updateProgramSchema.safeParse({ reward: 'Test' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.modifiers).toBeUndefined();
    }
  });
});

describe('modifiersSchema', () => {
  it('accepts full valid modifiers', () => {
    const result = modifiersSchema.safeParse(VALID_MODIFIERS);
    expect(result.success).toBe(true);
  });

  it('rejects partial modifiers (missing fields)', () => {
    const result = modifiersSchema.safeParse({
      first_visit_double: { enabled: true },
    });
    expect(result.success).toBe(false);
  });

  it('rejects empty object', () => {
    const result = modifiersSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it('accepts first_visit_double enabled', () => {
    const result = modifiersSchema.safeParse({
      ...VALID_MODIFIERS,
      first_visit_double: { enabled: true },
    });
    expect(result.success).toBe(true);
  });

  it('accepts fully configured streak_bonus', () => {
    const result = modifiersSchema.safeParse({
      ...VALID_MODIFIERS,
      streak_bonus: {
        enabled: true,
        required_streak: 3,
        period: 'day',
        bonus_stamps: 1,
      },
    });
    expect(result.success).toBe(true);
  });

  it('rejects streak_bonus with missing required fields', () => {
    const result = modifiersSchema.safeParse({
      ...VALID_MODIFIERS,
      streak_bonus: { enabled: true },
    });
    expect(result.success).toBe(false);
  });

  it('rejects streak_bonus with invalid period', () => {
    const result = modifiersSchema.safeParse({
      ...VALID_MODIFIERS,
      streak_bonus: {
        enabled: true,
        required_streak: 3,
        period: 'year',
        bonus_stamps: 1,
      },
    });
    expect(result.success).toBe(false);
  });

  it('rejects streak required_streak below 2', () => {
    const result = modifiersSchema.safeParse({
      ...VALID_MODIFIERS,
      streak_bonus: {
        enabled: true,
        required_streak: 1,
        period: 'day',
        bonus_stamps: 1,
      },
    });
    expect(result.success).toBe(false);
  });

  it('accepts lucky_double with valid chance', () => {
    const result = modifiersSchema.safeParse({
      ...VALID_MODIFIERS,
      lucky_double: { enabled: true, chance_percent: 10 },
    });
    expect(result.success).toBe(true);
  });

  it('rejects lucky_double with missing chance_percent', () => {
    const result = modifiersSchema.safeParse({
      ...VALID_MODIFIERS,
      lucky_double: { enabled: true },
    });
    expect(result.success).toBe(false);
  });

  it('accepts lucky_double chance up to 100', () => {
    const result = modifiersSchema.safeParse({
      ...VALID_MODIFIERS,
      lucky_double: { enabled: true, chance_percent: 100 },
    });
    expect(result.success).toBe(true);
  });

  it('rejects lucky_double chance over 100', () => {
    const result = modifiersSchema.safeParse({
      ...VALID_MODIFIERS,
      lucky_double: { enabled: true, chance_percent: 101 },
    });
    expect(result.success).toBe(false);
  });

  it('accepts all modifiers with stacking', () => {
    const result = modifiersSchema.safeParse({
      stack_bonuses: true,
      first_visit_double: { enabled: true },
      streak_bonus: {
        enabled: true,
        required_streak: 5,
        period: 'week',
        bonus_stamps: 2,
      },
      lucky_double: { enabled: true, chance_percent: 25 },
    });
    expect(result.success).toBe(true);
  });

  it('round-trips cleanly through parse', () => {
    const input = {
      ...VALID_MODIFIERS,
      first_visit_double: { enabled: true },
    };
    const result = modifiersSchema.safeParse(input);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual(input);
    }
  });
});

describe('cardThemeSchema (v2)', () => {
  it('requires theme_mode', () => {
    const result = cardThemeSchema.safeParse({});
    expect(result.success).toBe(false);
  });

  it('accepts a basic-mode theme', () => {
    const result = cardThemeSchema.safeParse({
      theme_mode: 'basic',
      primary_color: '#16A34A',
      secondary_color: '#F0FDF4',
    });
    expect(result.success).toBe(true);
  });

  it('accepts an advanced-mode theme', () => {
    const result = cardThemeSchema.safeParse({
      theme_mode: 'advanced',
      filled_stamp_bg: '#17C964',
      filled_stamp_color: '#FFFFFF',
      empty_stamp_bg: '#D4D4D8',
      card_bg_color: null,
      complete_border_color: null,
    });
    expect(result.success).toBe(true);
  });

  it('accepts both value sets in storage (toggle preservation)', () => {
    const result = cardThemeSchema.safeParse({
      theme_mode: 'basic',
      primary_color: '#16A34A',
      secondary_color: '#F0FDF4',
      filled_stamp_bg: '#17C964',
      filled_stamp_color: '#FFFFFF',
      empty_stamp_bg: '#D4D4D8',
    });
    expect(result.success).toBe(true);
  });

  it('rejects unknown theme_mode', () => {
    const result = cardThemeSchema.safeParse({ theme_mode: 'super' });
    expect(result.success).toBe(false);
  });

  it('rejects legacy accent_color', () => {
    const result = cardThemeSchema.safeParse({
      theme_mode: 'advanced',
      accent_color: '#FF5500',
    });
    expect(result.success).toBe(false);
  });

  it('rejects legacy empty_stamp_color', () => {
    const result = cardThemeSchema.safeParse({
      theme_mode: 'advanced',
      empty_stamp_color: '#D4D4D8',
    });
    expect(result.success).toBe(false);
  });

  it('rejects legacy stamp_shape values rounded and square', () => {
    expect(cardThemeSchema.safeParse({ theme_mode: 'basic', stamp_shape: 'rounded' }).success).toBe(false);
    expect(cardThemeSchema.safeParse({ theme_mode: 'basic', stamp_shape: 'square' }).success).toBe(false);
  });

  it('accepts the new stamp_shape values', () => {
    for (const shape of ['auto', 'circle', 'pill']) {
      const result = cardThemeSchema.safeParse({ theme_mode: 'basic', stamp_shape: shape });
      expect(result.success).toBe(true);
    }
  });

  it('rejects invalid hex color', () => {
    const result = cardThemeSchema.safeParse({
      theme_mode: 'basic',
      primary_color: 'FF5500',
    });
    expect(result.success).toBe(false);
  });

  it('rejects short hex color', () => {
    const result = cardThemeSchema.safeParse({
      theme_mode: 'basic',
      primary_color: '#F50',
    });
    expect(result.success).toBe(false);
  });

  it('accepts lowercase hex colors', () => {
    const result = cardThemeSchema.safeParse({
      theme_mode: 'basic',
      primary_color: '#16a34a',
    });
    expect(result.success).toBe(true);
  });

  it('accepts nullable card_bg_color and complete_border_color', () => {
    const result = cardThemeSchema.safeParse({
      theme_mode: 'advanced',
      card_bg_color: null,
      complete_border_color: null,
    });
    expect(result.success).toBe(true);
  });

  it('rejects unknown stamp_icon', () => {
    const result = cardThemeSchema.safeParse({
      theme_mode: 'basic',
      stamp_icon: 'unknown_icon',
    });
    expect(result.success).toBe(false);
  });

  it('accepts curated stamp_icon keys', () => {
    for (const icon of ['coffee', 'hamburger', 'barbell', 'crown', 'seal-check']) {
      const result = cardThemeSchema.safeParse({
        theme_mode: 'basic',
        stamp_icon: icon,
      });
      expect(result.success).toBe(true);
    }
  });

  it('round-trips cleanly', () => {
    const input = {
      theme_mode: 'basic' as const,
      primary_color: '#16A34A',
      stamp_icon: 'flower' as const,
      stamp_shape: 'auto' as const,
    };
    const result = cardThemeSchema.safeParse(input);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual(input);
    }
  });

  it('works in createProgramSchema', () => {
    const result = createProgramSchema.safeParse({
      reward: 'Themed reward',
      program_type: 'stamps',
      stamp_target: 10,
      collection_methods: ['nfc'],
      card_theme: { theme_mode: 'basic', primary_color: '#FF5500', stamp_icon: 'coffee' },
    });
    expect(result.success).toBe(true);
  });

  it('works in updateProgramSchema', () => {
    const result = updateProgramSchema.safeParse({
      card_theme: { theme_mode: 'advanced', filled_stamp_color: '#FF0000' },
    });
    expect(result.success).toBe(true);
  });
});


import { z } from 'zod';
import { COLLECTION_METHODS } from '../constants/collection-methods';
import { STAMP_ICON_KEYS, STAMP_SHAPES, THEME_MODES } from '../constants/card-theme';

const collectionMethodEnum = z.enum(COLLECTION_METHODS);

// ---------------------------------------------------------------------------
// Modifier schemas
// ---------------------------------------------------------------------------

const firstVisitDoubleSchema = z.object({
  enabled: z.boolean(),
});

const streakBonusSchema = z.object({
  enabled: z.boolean(),
  required_streak: z.number().int().min(2).max(30),
  period: z.enum(['day', 'week', 'month']),
  bonus_stamps: z.number().int().min(1).max(5),
});

const luckyDoubleSchema = z.object({
  enabled: z.boolean(),
  chance_percent: z.number().int().min(1).max(100),
});

export const modifiersSchema = z.object({
  stack_bonuses: z.boolean(),
  first_visit_double: firstVisitDoubleSchema,
  streak_bonus: streakBonusSchema,
  lucky_double: luckyDoubleSchema,
});

export type Modifiers = z.infer<typeof modifiersSchema>;

// ---------------------------------------------------------------------------
// Card theme schema
// ---------------------------------------------------------------------------

const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;
const hexColor = z.string().regex(hexColorRegex, 'Must be a valid hex color (e.g. #FF5500)');

// v2 schema: `theme_mode` drives whether basic (primary/secondary) or advanced
// (granular per-element) fields are the source of truth. Both value sets are
// kept on disk so toggling modes in the editor preserves customizations.
export const cardThemeSchema = z.object({
  theme_mode: z.enum(THEME_MODES),
  // Basic mode
  primary_color: hexColor.optional(),
  secondary_color: hexColor.optional(),
  // Advanced mode
  card_bg_color: hexColor.nullable().optional(),
  filled_stamp_color: hexColor.optional(),
  filled_stamp_bg: hexColor.optional(),
  empty_stamp_bg: hexColor.optional(),
  complete_border_color: hexColor.nullable().optional(),
  // Common
  stamp_icon: z.enum(STAMP_ICON_KEYS).optional(),
  stamp_shape: z.enum(STAMP_SHAPES).optional(),
}).strict();

export type CardThemeSchema = z.infer<typeof cardThemeSchema>;

// ---------------------------------------------------------------------------
// Program schemas
// ---------------------------------------------------------------------------

export const createProgramSchema = z.object({
  reward: z.string().min(2).max(100),
  program_type: z.enum(['stamps', 'points']),
  stamp_target: z.number().int().min(5).max(12).optional(),
  point_ratio: z.number().min(0.01).max(1000).optional(),
  collection_methods: z
    .array(collectionMethodEnum)
    .min(1, 'At least one collection method is required')
    .max(5),
  is_active: z.boolean().default(true),
  modifiers: modifiersSchema.optional(),
  card_theme: cardThemeSchema.optional(),
}).refine(
  (data) => {
    if (data.program_type === 'stamps' && !data.stamp_target) {
      return false;
    }
    return true;
  },
  { message: 'stamp_target is required for stamp-based programs', path: ['stamp_target'] }
);

export const updateProgramSchema = z.object({
  reward: z.string().min(2).max(100).optional(),
  stamp_target: z.number().int().min(5).max(12).optional(),
  point_ratio: z.number().min(0.01).max(1000).optional(),
  collection_methods: z
    .array(collectionMethodEnum)
    .min(1, 'At least one collection method is required')
    .max(5)
    .optional(),
  is_active: z.boolean().optional(),
  modifiers: modifiersSchema.optional(),
  card_theme: cardThemeSchema.optional(),
});

export type CreateProgramSchemaType = z.infer<typeof createProgramSchema>;
export type UpdateProgramSchemaType = z.infer<typeof updateProgramSchema>;


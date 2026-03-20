import { z } from 'zod';
import { COLLECTION_METHODS } from '../constants/collection-methods';

const collectionMethodEnum = z.enum(COLLECTION_METHODS);

export const createProgramSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
  type: z.enum(['stamps', 'points']),
  target_stamps: z.number().int().min(1).max(100).optional(),
  points_per_currency: z.number().min(0.01).max(1000).optional(),
  collection_methods: z
    .array(collectionMethodEnum)
    .min(1, 'At least one collection method is required')
    .max(5),
  reward_description: z.string().max(500).optional(),
  is_active: z.boolean().default(true),
  starts_at: z.string().datetime().optional(),
  expires_at: z.string().datetime().optional(),
}).refine(
  (data) => {
    if (data.type === 'stamps' && !data.target_stamps) {
      return false;
    }
    return true;
  },
  { message: 'target_stamps is required for stamp-based programs', path: ['target_stamps'] }
).refine(
  (data) => {
    if (data.expires_at && data.starts_at && data.expires_at <= data.starts_at) {
      return false;
    }
    return true;
  },
  { message: 'expires_at must be after starts_at', path: ['expires_at'] }
);

export const updateProgramSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional(),
  type: z.enum(['stamps', 'points']).optional(),
  target_stamps: z.number().int().min(1).max(100).optional(),
  points_per_currency: z.number().min(0.01).max(1000).optional(),
  collection_methods: z
    .array(collectionMethodEnum)
    .min(1, 'At least one collection method is required')
    .max(5)
    .optional(),
  reward_description: z.string().max(500).optional(),
  is_active: z.boolean().optional(),
  starts_at: z.string().datetime().optional(),
  expires_at: z.string().datetime().optional(),
});

export type CreateProgramSchemaType = z.infer<typeof createProgramSchema>;
export type UpdateProgramSchemaType = z.infer<typeof updateProgramSchema>;

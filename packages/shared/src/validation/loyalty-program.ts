import { z } from 'zod';
import { COLLECTION_METHODS } from '../constants/collection-methods';

const collectionMethodEnum = z.enum(COLLECTION_METHODS);

export const createProgramSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
  program_type: z.enum(['stamps', 'points']),
  stamp_target: z.number().int().min(1).max(100).optional(),
  point_ratio: z.number().min(0.01).max(1000).optional(),
  collection_methods: z
    .array(collectionMethodEnum)
    .min(1, 'At least one collection method is required')
    .max(5),
  is_active: z.boolean().default(true),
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
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional(),
  program_type: z.enum(['stamps', 'points']).optional(),
  stamp_target: z.number().int().min(1).max(100).optional(),
  point_ratio: z.number().min(0.01).max(1000).optional(),
  collection_methods: z
    .array(collectionMethodEnum)
    .min(1, 'At least one collection method is required')
    .max(5)
    .optional(),
  is_active: z.boolean().optional(),
});

export type CreateProgramSchemaType = z.infer<typeof createProgramSchema>;
export type UpdateProgramSchemaType = z.infer<typeof updateProgramSchema>;

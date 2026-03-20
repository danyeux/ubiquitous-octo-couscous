import { z } from 'zod';
import { SUPPORTED_COUNTRY_CODES } from '../constants/countries';

export const createBusinessSchema = z.object({
  name: z.string().min(2).max(100),
  slug: z
    .string()
    .min(3)
    .max(50)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens'),
  description: z.string().max(500).optional(),
  logo_url: z.string().url().optional(),
  website: z.string().url().optional(),
  country: z.string().refine((val) => SUPPORTED_COUNTRY_CODES.includes(val), {
    message: 'Unsupported country code',
  }),
  vat_id: z.string().max(20).optional(),
});

export const updateBusinessSchema = createBusinessSchema.partial();

export type CreateBusinessSchemaType = z.infer<typeof createBusinessSchema>;
export type UpdateBusinessSchemaType = z.infer<typeof updateBusinessSchema>;

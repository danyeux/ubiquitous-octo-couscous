import { z } from 'zod';
import { SUPPORTED_COUNTRY_CODES } from '../constants/countries';
import { isValidTimeZone } from '../constants/timezones';

export const createBusinessSchema = z.object({
  name: z.string().min(2).max(100),
  slug: z
    .string()
    .min(3)
    .max(50)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase alphanumeric with hyphens'),
  description: z.string().max(500).optional(),
  logo_url: z.string().url().optional(),
  country_code: z.string().refine((val) => SUPPORTED_COUNTRY_CODES.includes(val), {
    message: 'Unsupported country code',
  }),
  currency_code: z.string().length(3).optional(),
  timezone: z.string().refine(isValidTimeZone, {
    message: 'Unsupported timezone',
  }),
});

export const updateBusinessSchema = createBusinessSchema.partial();

export type CreateBusinessSchemaType = z.infer<typeof createBusinessSchema>;
export type UpdateBusinessSchemaType = z.infer<typeof updateBusinessSchema>;

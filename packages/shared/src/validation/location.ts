import { z } from 'zod';
import { SUPPORTED_COUNTRY_CODES } from '../constants/countries';

export const businessLocationStatusSchema = z.enum(['draft', 'published', 'paused', 'archived']);
export const businessLocationGeocodingStatusSchema = z.enum(['pending', 'ready', 'failed', 'stale']);

export const businessLocationCoordinatesSchema = z.object({
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
}).refine(
  (value) => (value.latitude === undefined) === (value.longitude === undefined),
  { message: 'Latitude and longitude must be provided together' },
);

export const upsertBusinessLocationSchema = z.object({
  id: z.string().uuid().optional(),
  business_id: z.string().uuid(),
  city_id: z.string().uuid(),
  name: z.string().max(100).optional(),
  status: businessLocationStatusSchema.default('draft'),
  address_line1: z.string().min(2).max(200),
  address_line2: z.string().max(200).optional(),
  region: z.string().max(100).optional(),
  postal_code: z.string().max(32).optional(),
  country_code: z.string().refine((val) => SUPPORTED_COUNTRY_CODES.includes(val), {
    message: 'Unsupported country code',
  }),
  formatted_address: z.string().max(500).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
}).refine(
  (value) => (value.latitude === undefined) === (value.longitude === undefined),
  { message: 'Latitude and longitude must be provided together' },
).refine(
  (value) => value.status !== 'published' || (value.latitude !== undefined && value.longitude !== undefined),
  { message: 'Published locations require coordinates' },
);

export type UpsertBusinessLocationInput = z.infer<typeof upsertBusinessLocationSchema>;
export type BusinessLocationStatusInput = z.infer<typeof businessLocationStatusSchema>;

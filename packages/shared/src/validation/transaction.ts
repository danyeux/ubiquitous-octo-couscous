import { z } from 'zod';
import { COLLECTION_METHODS } from '../constants/collection-methods';

export const transactionEventSchema = z.object({
  card_id: z.string().uuid(),
  program_id: z.string().uuid(),
  customer_id: z.string().uuid(),
  business_id: z.string().uuid(),
  type: z.enum(['stamp', 'points_earn', 'points_redeem', 'reward_claimed']),
  value: z.number().min(0),
  source: z.enum(['nfc', 'qr', 'pos_api', 'web_widget', 'manual', 'merge']),
  metadata: z.record(z.unknown()).optional(),
});

export const collectionEventSchema = z.object({
  method: z.enum(COLLECTION_METHODS),
  program_id: z.string().uuid(),
  customer_id: z.string().uuid(),
  value: z.number().min(1).default(1),
  timestamp: z.string().datetime().optional(),
  metadata: z.object({
    nfc_uid: z.string().optional(),
    nfc_counter: z.number().int().min(0).optional(),
    nfc_cmac: z.string().optional(),
    qr_code: z.string().optional(),
    totp_code: z.string().length(6).optional(),
    api_key_id: z.string().uuid().optional(),
    widget_origin: z.string().url().optional(),
    operator_id: z.string().uuid().optional(),
  }).optional(),
});

export type TransactionEventSchemaType = z.infer<typeof transactionEventSchema>;
export type CollectionEventSchemaType = z.infer<typeof collectionEventSchema>;

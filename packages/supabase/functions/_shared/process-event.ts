/**
 * Core stamp/point processing logic — shared module.
 *
 * All collection methods (NFC, QR, POS API, etc.) call processEvent() directly.
 * This eliminates the HTTP hop to the process-event Edge Function.
 *
 * Flow:
 * 1. Load program
 * 2. Find or create customer card (upsert to avoid race condition)
 * 3. Call atomic DB function process_collection_event()
 *
 * On failure, returns `code: ErrorCode` so callers can forward a stable
 * machine-readable code to the client (see ../_shared/errors.ts).
 */

import type { ErrorCode } from './errors.ts';

const VALID_SOURCES = ['nfc', 'qr', 'pos_api', 'web_widget', 'manual'];

export interface ProcessEventInput {
  program_id: string;
  source: string;
  device_id?: string | null;
  customer_id?: string | null;
  event_type?: string;
  value?: number;
  metadata?: Record<string, unknown>;
}

export interface ProcessEventResult {
  success: boolean;
  error?: string;
  code?: ErrorCode;
  reward?: string;
  stamp_target?: number;
  [key: string]: unknown;
}

function dbErrorToCode(error: string | undefined): ErrorCode {
  switch (error) {
    case 'Card not found':
    case 'Card does not belong to program':
      return 'CARD_INVALID';
    case 'Program not found':
    case 'Program is not active':
      return 'PROGRAM_INACTIVE';
    default:
      return 'INTERNAL_ERROR';
  }
}

/**
 * Process a stamp/point collection event.
 *
 * @param supabase - Supabase admin client (caller provides, avoids duplicate creation)
 * @param input - Event details
 * @returns ProcessEventResult with success/error and enriched program data
 */
export async function processEvent(
  supabase: { from: (t: string) => any; rpc: (fn: string, params: any) => any },
  input: ProcessEventInput,
): Promise<ProcessEventResult> {
  const { program_id, source, device_id, customer_id, event_type, value, metadata } = input;

  // Validate source
  if (!program_id || !source) {
    return { success: false, error: 'Missing required fields: program_id, source', code: 'INVALID_REQUEST' };
  }

  if (!VALID_SOURCES.includes(source)) {
    return { success: false, error: 'Invalid source', code: 'INVALID_REQUEST' };
  }

  // Clamp value to safe range
  const safeValue = Math.min(Math.max(Number(value) || 1, 1), 100);

  // 1. Load program
  const { data: program, error: programError } = await supabase
    .from('loyalty_programs')
    .select('id, business_id, program_type, stamp_target, is_active, reward')
    .eq('id', program_id)
    .eq('is_active', true)
    .single();

  if (programError || !program) {
    return { success: false, error: 'Program not found or inactive', code: 'PROGRAM_INACTIVE' };
  }

  if (customer_id && device_id) {
    const { error: trustError } = await supabase.rpc('promote_authenticated_collection_device', {
      p_user_id: customer_id,
      p_device_id: device_id,
    });

    if (trustError) {
      return { success: false, error: 'Failed to establish trusted device', code: 'INTERNAL_ERROR' };
    }
  }

  // 2. Find or create customer card (handles race condition with conflict check)
  let card;
  if (customer_id) {
    const { data } = await supabase
      .from('customer_cards')
      .select('id')
      .eq('program_id', program_id)
      .eq('customer_id', customer_id)
      .single();
    card = data;
  }

  if (!card && !customer_id && device_id) {
    const { data } = await supabase
      .from('customer_cards')
      .select('id')
      .eq('program_id', program_id)
      .eq('device_id', device_id)
      .eq('is_anonymous', true)
      .single();
    card = data;
  }

  if (!card) {
    // Use upsert pattern: INSERT ... ON CONFLICT to handle concurrent requests
    const insertData: Record<string, unknown> = {
      program_id,
      customer_id: customer_id ?? null,
      device_id: device_id ?? null,
      is_anonymous: !customer_id,
      anonymous_expires_at: !customer_id
        ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        : null,
    };

    const { data: newCard, error: cardError } = await supabase
      .from('customer_cards')
      .upsert(insertData, {
        onConflict: customer_id
          ? 'program_id,customer_id'
          : 'program_id,device_id',
        ignoreDuplicates: true,
      })
      .select('id')
      .single();

    if (cardError) {
      // If upsert failed, try to fetch the existing card (concurrent insert won)
      const retryQuery = customer_id
        ? supabase.from('customer_cards').select('id').eq('program_id', program_id).eq('customer_id', customer_id).single()
        : supabase.from('customer_cards').select('id').eq('program_id', program_id).eq('device_id', device_id).eq('is_anonymous', true).single();

      const { data: existingCard, error: retryError } = await retryQuery;
      if (retryError || !existingCard) {
        return { success: false, error: 'Failed to create customer card', code: 'CARD_INVALID' };
      }
      card = existingCard;
    } else {
      card = newCard;
    }
  }

  // 3. Call atomic DB function
  const { data: result, error: rpcError } = await supabase.rpc('process_collection_event', {
    p_program_id: program_id,
    p_card_id: card.id,
    p_event_type: event_type ?? 'stamp',
    p_source: source,
    p_value: safeValue,
    p_metadata: metadata ?? {},
    p_customer_id: customer_id ?? null,
    p_device_id: device_id ?? null,
  });

  if (rpcError) {
    return { success: false, error: 'Processing failed', code: 'INTERNAL_ERROR' };
  }

  if (!result.success) {
    return { ...result, code: dbErrorToCode(result.error) };
  }

  // Enrich response with program details for the mobile UI
  return {
    ...result,
    reward: program.reward,
    stamp_target: program.stamp_target,
  };
}

// SYNC WITH: packages/supabase/functions/_shared/errors.ts
//
// Client-side taxonomy for QR/NFC collection errors. The union mirrors the
// backend `ErrorCode` plus three client-synthesized codes (NETWORK,
// NFC_NO_TAG, NFC_UNRECOGNIZED) that never appear in an HTTP body.
//
// The `CODE_TO_INFO` Record<> forces compile-time exhaustiveness: adding a
// code to ScanErrorCode without adding a row here is a type error, which
// guards against drift between this file and the backend taxonomy.

import { isTransientNetworkError } from './network-retry';

export type ScanErrorCode =
  | 'INVALID_REQUEST'
  | 'RATE_LIMITED'
  | 'QR_EXPIRED'
  | 'QR_ALREADY_USED'
  | 'VERIFICATION_FAILED'
  | 'PROGRAM_INACTIVE'
  | 'CARD_INVALID'
  | 'INTERNAL_ERROR'
  | 'NETWORK'
  | 'NFC_NO_TAG'
  | 'NFC_UNRECOGNIZED';

export interface ScanErrorInfo {
  key: string;
  retriable: boolean;
  code: ScanErrorCode;
}

const CODE_TO_INFO: Record<ScanErrorCode, Omit<ScanErrorInfo, 'code'>> = {
  INVALID_REQUEST:     { key: 'scan.errors.invalidCode',        retriable: false },
  RATE_LIMITED:        { key: 'scan.errors.rateLimited',        retriable: false },
  QR_EXPIRED:          { key: 'scan.errors.qrExpired',          retriable: false },
  QR_ALREADY_USED:     { key: 'scan.errors.qrAlreadyUsed',      retriable: false },
  VERIFICATION_FAILED: { key: 'scan.errors.verificationFailed', retriable: false },
  PROGRAM_INACTIVE:    { key: 'scan.errors.programInactive',    retriable: false },
  CARD_INVALID:        { key: 'scan.errors.cardInvalid',        retriable: false },
  INTERNAL_ERROR:      { key: 'scan.errors.generic',            retriable: true  },
  NETWORK:             { key: 'scan.errors.network',            retriable: true  },
  NFC_NO_TAG:          { key: 'scan.errors.nfcNoTag',           retriable: true  },
  NFC_UNRECOGNIZED:    { key: 'scan.errors.nfcUnrecognized',    retriable: false },
};

const VALID_CODES = new Set<string>(Object.keys(CODE_TO_INFO));

function isScanErrorCode(value: unknown): value is ScanErrorCode {
  return typeof value === 'string' && VALID_CODES.has(value);
}

/** Build a ScanErrorInfo for client-synthesized errors (e.g. NFC_NO_TAG). */
export function makeScanError(code: ScanErrorCode): ScanErrorInfo {
  return { code, ...CODE_TO_INFO[code] };
}

/**
 * Read the JSON body off a supabase-js FunctionsHttpError.
 *
 * supabase-js 2.x exposes the raw Response as `err.context`. We clone the
 * response so the body can be consumed without consuming the original.
 * Guard against shape drift: if anything throws or the shape differs,
 * return an empty object so the caller falls back to INTERNAL_ERROR.
 */
async function readFunctionsErrorBody(err: unknown): Promise<{ code?: string; error?: string }> {
  try {
    const ctx = (err as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      return (await ctx.clone().json()) as { code?: string; error?: string };
    }
  } catch {
    // fall through
  }
  return {};
}

/**
 * Classify an unknown thrown value into a ScanErrorInfo.
 *
 * Classification order (first match wins):
 * 1. Transient network errors → NETWORK
 * 2. Client-synthesized errors carrying .scanCode → that code
 * 3. FunctionsHttpError with a known `code` in the body → that code
 * 4. Anything else → INTERNAL_ERROR (generic retriable)
 */
export async function mapScanError(err: unknown): Promise<ScanErrorInfo> {
  if (isTransientNetworkError(err)) {
    return logAndReturn(makeScanError('NETWORK'));
  }

  if (err && typeof err === 'object') {
    const tagged = (err as { scanCode?: unknown }).scanCode;
    if (isScanErrorCode(tagged)) {
      return logAndReturn(makeScanError(tagged));
    }
  }

  const body = await readFunctionsErrorBody(err);
  if (isScanErrorCode(body.code)) {
    return logAndReturn(makeScanError(body.code));
  }

  return logAndReturn(makeScanError('INTERNAL_ERROR'));
}

function logAndReturn(info: ScanErrorInfo): ScanErrorInfo {
  if (__DEV__) {
    console.warn(`[scan] failed: code=${info.code}`);
  }
  return info;
}

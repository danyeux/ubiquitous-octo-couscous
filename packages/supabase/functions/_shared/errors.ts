// SYNC WITH: apps/mobile/lib/scan-errors.ts
//
// Single source of truth for public collection-path error codes emitted by the
// edge layer. Clients map `code` → localized message. The English `error`
// string is only for logs and legacy consumers.
//
// Security-safe collapsing: verification-class failures (HMAC/CMAC mismatch,
// missing AES key, tag unknown/inactive, counter replay) all return
// VERIFICATION_FAILED with identical status and body so attackers cannot
// distinguish which gate rejected a forged request.

import { errorResponse } from './error-response.ts';

export type ErrorCode =
  | 'INVALID_REQUEST'
  | 'RATE_LIMITED'
  | 'QR_EXPIRED'
  | 'QR_ALREADY_USED'
  | 'VERIFICATION_FAILED'
  | 'PROGRAM_INACTIVE'
  | 'CARD_INVALID'
  | 'INTERNAL_ERROR';

export const Errors = {
  invalidRequest: (req?: Request) =>
    errorResponse('Invalid request', 400, 'INVALID_REQUEST', req),

  rateLimited: (resetAt: Date, req?: Request) =>
    errorResponse('Too many requests', 429, 'RATE_LIMITED', req, {
      'Retry-After': Math.max(
        1,
        Math.ceil((resetAt.getTime() - Date.now()) / 1000),
      ).toString(),
    }),

  qrExpired: (req?: Request) =>
    errorResponse('QR code expired', 410, 'QR_EXPIRED', req),

  qrAlreadyUsed: (req?: Request) =>
    errorResponse('QR code already used', 409, 'QR_ALREADY_USED', req),

  verificationFailed: (req?: Request) =>
    errorResponse('Verification failed', 403, 'VERIFICATION_FAILED', req),

  programInactive: (req?: Request) =>
    errorResponse('Program inactive', 404, 'PROGRAM_INACTIVE', req),

  cardInvalid: (req?: Request) =>
    errorResponse('Card invalid', 400, 'CARD_INVALID', req),
} as const;

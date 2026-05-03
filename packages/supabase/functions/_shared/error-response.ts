/**
 * Standardized error response helpers for Edge Functions.
 *
 * All client-facing error responses carry a stable machine-readable `code`
 * alongside a generic English `error` string. Clients map `code` to i18n keys
 * (see apps/mobile/lib/scan-errors.ts). The English string is for logs and
 * legacy consumers only.
 */

import { jsonHeaders } from './cors.ts';

/**
 * Return a client-safe error response with the given message, status, and code.
 *
 * The `code` is a stable machine-readable identifier the client maps to
 * i18n. The scan/collection taxonomy lives in `errors.ts` (`ErrorCode` +
 * `Errors.*` builders). Other endpoints (e.g. delete-account) define their
 * own codes inline — this param is typed as `string` to accommodate both
 * without coupling the scan taxonomy to unrelated flows.
 */
export function errorResponse(
  message: string,
  status: number,
  code: string,
  req?: Request,
  extraHeaders?: Record<string, string>,
): Response {
  const headers = req
    ? { ...jsonHeaders(req), ...extraHeaders }
    : { 'Content-Type': 'application/json', ...extraHeaders };
  return new Response(
    JSON.stringify({ error: message, code }),
    { status, headers },
  );
}

/** Log the real error server-side and return a generic 500 to the client. */
export function internalError(error: unknown, context: string, req?: Request): Response {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[${context}] Internal error:`, message);
  return errorResponse('Internal error', 500, 'INTERNAL_ERROR', req);
}

export function isTransientNetworkError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;

  const name = 'name' in err && typeof err.name === 'string' ? err.name : '';
  if (name === 'AbortError' || name === 'TimeoutError') return true;

  const message = 'message' in err && typeof err.message === 'string' ? err.message : '';
  if (/network request failed/i.test(message)) return true;
  if (/fetch failed/i.test(message)) return true;
  if (/ECONNRESET|ETIMEDOUT|ENETUNREACH|ECONNREFUSED|EAI_AGAIN/.test(message)) return true;
  if (/network error/i.test(message)) return true;

  const status = 'status' in err && typeof (err as { status: unknown }).status === 'number'
    ? (err as { status: number }).status
    : null;
  if (status === 502 || status === 503 || status === 504) return true;

  return false;
}

export interface RetryOptions {
  maxAttempts?: number;
  baseMs?: number;
  shouldRetry?: (err: unknown) => boolean;
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  opts: RetryOptions = {},
): Promise<T> {
  const maxAttempts = opts.maxAttempts ?? 3;
  const baseMs = opts.baseMs ?? 400;
  const shouldRetry = opts.shouldRetry ?? isTransientNetworkError;

  let attempt = 0;

  while (true) {
    try {
      return await fn();
    } catch (err) {
      attempt++;
      if (attempt >= maxAttempts || !shouldRetry(err)) throw err;

      const backoff = baseMs * 2 ** (attempt - 1);
      const jitter = backoff * 0.2 * (Math.random() * 2 - 1);
      const delay = Math.max(0, backoff + jitter);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

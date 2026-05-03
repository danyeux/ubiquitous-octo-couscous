import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { isTransientNetworkError, retryWithBackoff } from './network-retry';

describe('isTransientNetworkError', () => {
  it('detects React Native fetch transport failure', () => {
    expect(isTransientNetworkError(new TypeError('Network request failed'))).toBe(true);
  });

  it('detects Node fetch failed', () => {
    expect(isTransientNetworkError(new Error('fetch failed'))).toBe(true);
  });

  it('detects AbortError by name', () => {
    const err = new Error('aborted');
    err.name = 'AbortError';
    expect(isTransientNetworkError(err)).toBe(true);
  });

  it('detects lower-level socket errors by message', () => {
    expect(isTransientNetworkError(new Error('connect ECONNRESET'))).toBe(true);
    expect(isTransientNetworkError(new Error('ETIMEDOUT'))).toBe(true);
    expect(isTransientNetworkError(new Error('ENETUNREACH'))).toBe(true);
  });

  it('detects 5xx transient statuses', () => {
    expect(isTransientNetworkError({ status: 502, message: 'bad gateway' })).toBe(true);
    expect(isTransientNetworkError({ status: 503, message: 'unavailable' })).toBe(true);
    expect(isTransientNetworkError({ status: 504, message: 'gateway timeout' })).toBe(true);
  });

  it('does not retry permanent auth errors', () => {
    expect(isTransientNetworkError({ status: 400, message: 'invalid login credentials' })).toBe(false);
    expect(isTransientNetworkError({ status: 401, message: 'unauthorized' })).toBe(false);
    expect(isTransientNetworkError({ status: 422, message: 'user already registered' })).toBe(false);
    expect(isTransientNetworkError({ status: 429, message: 'rate limit' })).toBe(false);
  });

  it('does not retry non-error values', () => {
    expect(isTransientNetworkError(null)).toBe(false);
    expect(isTransientNetworkError(undefined)).toBe(false);
    expect(isTransientNetworkError('network request failed')).toBe(false);
    expect(isTransientNetworkError(42)).toBe(false);
  });
});

describe('retryWithBackoff', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns immediately when fn succeeds on first attempt', async () => {
    const fn = vi.fn().mockResolvedValue('ok');

    await expect(retryWithBackoff(fn)).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('retries on transient failure and eventually succeeds', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new TypeError('Network request failed'))
      .mockResolvedValue('ok');

    const promise = retryWithBackoff(fn, { baseMs: 100 });
    await vi.runAllTimersAsync();

    await expect(promise).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('gives up after maxAttempts and throws the last error', async () => {
    const err = new TypeError('Network request failed');
    const fn = vi.fn().mockRejectedValue(err);

    const promise = retryWithBackoff(fn, { maxAttempts: 3, baseMs: 50 }).catch((e) => e);
    await vi.runAllTimersAsync();

    await expect(promise).resolves.toBe(err);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('does not retry non-transient errors', async () => {
    const permanent = { status: 401, message: 'Invalid login credentials' };
    const fn = vi.fn().mockRejectedValue(permanent);

    await expect(retryWithBackoff(fn)).rejects.toBe(permanent);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('respects custom shouldRetry predicate', async () => {
    const err = new Error('custom');
    const fn = vi.fn().mockRejectedValue(err);

    const promise = retryWithBackoff(fn, {
      maxAttempts: 2,
      baseMs: 10,
      shouldRetry: () => true,
    }).catch((e) => e);
    await vi.runAllTimersAsync();

    await expect(promise).resolves.toBe(err);
    expect(fn).toHaveBeenCalledTimes(2);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { makeScanError, mapScanError, type ScanErrorCode } from './scan-errors';

// React Native injects __DEV__ globally; stub it for Node/Vitest.
(globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;

function fakeFunctionsHttpError(body: Record<string, unknown>): Error {
  // Real Response exposes both .json() and .clone(); our helper reads .json
  // shape-guard + .clone().json() pattern, so mimic both.
  const response = {
    json: () => Promise.resolve(body),
    clone: () => ({
      json: () => Promise.resolve(body),
    }),
  };
  const err = new Error('Edge Function returned a non-2xx status code');
  (err as unknown as { context: unknown; name: string }).context = response;
  (err as unknown as { name: string }).name = 'FunctionsHttpError';
  return err;
}

describe('makeScanError', () => {
  it.each<ScanErrorCode>([
    'INVALID_REQUEST',
    'RATE_LIMITED',
    'QR_EXPIRED',
    'QR_ALREADY_USED',
    'VERIFICATION_FAILED',
    'PROGRAM_INACTIVE',
    'CARD_INVALID',
    'INTERNAL_ERROR',
    'NETWORK',
    'NFC_NO_TAG',
    'NFC_UNRECOGNIZED',
  ])('returns a ScanErrorInfo with a matching i18n key for %s', (code) => {
    const info = makeScanError(code);
    expect(info.code).toBe(code);
    expect(info.key).toMatch(/^scan\.errors\./);
    expect(typeof info.retriable).toBe('boolean');
  });

  it('marks NETWORK and INTERNAL_ERROR and NFC_NO_TAG as retriable', () => {
    expect(makeScanError('NETWORK').retriable).toBe(true);
    expect(makeScanError('INTERNAL_ERROR').retriable).toBe(true);
    expect(makeScanError('NFC_NO_TAG').retriable).toBe(true);
  });

  it('marks lifecycle and verification failures as non-retriable', () => {
    expect(makeScanError('QR_EXPIRED').retriable).toBe(false);
    expect(makeScanError('QR_ALREADY_USED').retriable).toBe(false);
    expect(makeScanError('RATE_LIMITED').retriable).toBe(false);
    expect(makeScanError('VERIFICATION_FAILED').retriable).toBe(false);
  });
});

describe('mapScanError', () => {
  it('classifies a network-like error as NETWORK', async () => {
    const err = new Error('Network request failed');
    const info = await mapScanError(err);
    expect(info.code).toBe('NETWORK');
    expect(info.retriable).toBe(true);
  });

  it('honors a client-synthesized .scanCode tag', async () => {
    const err = { scanCode: 'NFC_NO_TAG' };
    const info = await mapScanError(err);
    expect(info.code).toBe('NFC_NO_TAG');
  });

  it('reads a known code from FunctionsHttpError.context', async () => {
    const err = fakeFunctionsHttpError({ error: 'QR code expired', code: 'QR_EXPIRED' });
    const info = await mapScanError(err);
    expect(info.code).toBe('QR_EXPIRED');
  });

  it('falls back to INTERNAL_ERROR on unknown backend codes', async () => {
    const err = fakeFunctionsHttpError({ error: '???', code: 'MADE_UP_CODE' });
    const info = await mapScanError(err);
    expect(info.code).toBe('INTERNAL_ERROR');
  });

  it('falls back to INTERNAL_ERROR when body is missing', async () => {
    const err = new Error('non-2xx');
    const info = await mapScanError(err);
    expect(info.code).toBe('INTERNAL_ERROR');
  });

  it('falls back to INTERNAL_ERROR when body parsing throws', async () => {
    const err = new Error('non-2xx');
    (err as unknown as {
      context: {
        json: () => Promise<unknown>;
        clone: () => { json: () => Promise<unknown> };
      };
    }).context = {
      json: () => Promise.reject(new Error('bad json')),
      clone: () => ({
        json: () => Promise.reject(new Error('bad json')),
      }),
    };
    const info = await mapScanError(err);
    expect(info.code).toBe('INTERNAL_ERROR');
  });

  it('logs code under __DEV__ only', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      (globalThis as unknown as { __DEV__: boolean }).__DEV__ = true;
      await mapScanError(new Error('Network request failed'));
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('code=NETWORK'));
    } finally {
      (globalThis as unknown as { __DEV__: boolean }).__DEV__ = false;
      warn.mockRestore();
    }
  });
});

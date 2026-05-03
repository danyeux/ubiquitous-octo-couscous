import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  getDeviceId: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    functions: {
      invoke: mocks.invoke,
    },
  },
}));

vi.mock('../lib/device-id', () => ({
  getDeviceId: mocks.getDeviceId,
}));

import { collectStampFromQR } from './useStampCollection';

describe('collectStampFromQR', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getDeviceId.mockResolvedValue('device-123');
  });

  it('rejects invalid QR payloads with a scanCode tag', async () => {
    await expect(collectStampFromQR('not-a-valid-code')).rejects.toMatchObject({
      message: 'Invalid QR code',
      scanCode: 'INVALID_REQUEST',
    });
    expect(mocks.invoke).not.toHaveBeenCalled();
  });

  it('invokes the collect-qr function with parsed payload and returns mapped data', async () => {
    mocks.invoke.mockResolvedValue({
      data: {
        success: true,
        stamps_collected: 2,
        reward_granted: true,
        reward_code: 'ABC123',
        card_id: 'card-1',
        reward: 'Free coffee',
        stamp_target: 10,
        effective_value: 2,
        applied_modifiers: ['first_visit_double'],
      },
      error: null,
    });

    const result = await collectStampFromQR(
      'https://bonuscard.cz/s?uid=qr_business-1&ctr=nonce-1&ts=1710000000&cmac=hmac-1',
    );

    expect(mocks.invoke).toHaveBeenCalledWith('collect-qr', {
      body: {
        uid: 'qr_business-1',
        counter: 'nonce-1',
        cmac: 'hmac-1',
        device_id: 'device-123',
        ts: '1710000000',
      },
    });
    expect(result).toEqual({
      success: true,
      stampsCollected: 2,
      rewardGranted: true,
      rewardCode: 'ABC123',
      cardId: 'card-1',
      reward: 'Free coffee',
      stampTarget: 10,
      effectiveValue: 2,
      appliedModifiers: ['first_visit_double'],
    });
  });

  it('accepts relative stamp URLs as QR payloads', async () => {
    mocks.invoke.mockResolvedValue({
      data: { success: true, stamps_collected: 1 },
      error: null,
    });

    const result = await collectStampFromQR('/s?uid=qr_business-1&ctr=nonce-1&cmac=hmac-1');

    expect(result.success).toBe(true);
    expect(result.stampsCollected).toBe(1);
  });

  it('rejects QR payloads that are missing the qr_ uid prefix', async () => {
    await expect(
      collectStampFromQR('https://bonuscard.cz/s?uid=nfc_business-1&ctr=nonce-1&cmac=hmac-1'),
    ).rejects.toMatchObject({
      message: 'Invalid QR code',
      scanCode: 'INVALID_REQUEST',
    });
  });

  it('bubbles the raw supabase-js error on non-2xx so callers can map to ScanErrorInfo', async () => {
    const functionsError = Object.assign(new Error('Edge Function returned a non-2xx status code'), {
      name: 'FunctionsHttpError',
    });
    mocks.invoke.mockResolvedValue({ data: null, error: functionsError });

    await expect(
      collectStampFromQR('https://bonuscard.cz/s?uid=qr_business-1&ctr=nonce-1&cmac=hmac-1'),
    ).rejects.toBe(functionsError);
  });

  it('returns unsuccessful collection payloads without turning them into transport errors', async () => {
    mocks.invoke.mockResolvedValue({
      data: {
        success: false,
        error: 'Already collected',
        stamps_collected: 0,
      },
      error: null,
    });

    const result = await collectStampFromQR(
      'https://bonuscard.cz/s?uid=qr_business-1&ctr=nonce-1&cmac=hmac-1',
    );

    expect(result.success).toBe(false);
    expect(result.stampsCollected).toBe(0);
  });
});

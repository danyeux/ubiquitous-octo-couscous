import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  signOut: vi.fn(),
  clearDeviceId: vi.fn(),
  clearLocalStamps: vi.fn(),
  clearOfflineQueue: vi.fn(),
}));

vi.mock('./supabase', () => ({
  supabase: {
    auth: {
      signOut: mocks.signOut,
    },
    functions: {
      invoke: mocks.invoke,
    },
    from: vi.fn(),
  },
}));

vi.mock('./device-id', () => ({
  clearDeviceId: mocks.clearDeviceId,
}));

vi.mock('./local-stamps', () => ({
  clearAll: mocks.clearLocalStamps,
}));

vi.mock('./offline-queue', () => ({
  clearAll: mocks.clearOfflineQueue,
}));

import {
  clearLocalAccountState,
  deleteAccount,
  getAccountDeletionErrorMessage,
} from './account-deletion';

describe('account deletion helpers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('maps backend error codes to user-facing messages', () => {
    expect(getAccountDeletionErrorMessage(new Error('OWNER_DELETE_WEB_ONLY'))).toBe(
      'Business owner accounts must be deleted from the web app.',
    );
    expect(getAccountDeletionErrorMessage(new Error('REAUTH_FAILED'))).toBe(
      'Password is incorrect.',
    );
    expect(getAccountDeletionErrorMessage(new Error('INVALID_CONFIRMATION'))).toBe(
      'Type DELETE to confirm account removal.',
    );
  });

  it('clears auth and local state when account cleanup runs', async () => {
    mocks.signOut.mockResolvedValue(undefined);
    mocks.clearDeviceId.mockResolvedValue(undefined);
    mocks.clearLocalStamps.mockResolvedValue(undefined);
    mocks.clearOfflineQueue.mockResolvedValue(undefined);

    await clearLocalAccountState();

    expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(mocks.clearDeviceId).toHaveBeenCalled();
    expect(mocks.clearLocalStamps).toHaveBeenCalled();
    expect(mocks.clearOfflineQueue).toHaveBeenCalled();
  });

  it('still clears local state when local sign-out fails', async () => {
    mocks.signOut.mockRejectedValue(new Error('sign-out failed'));
    mocks.clearDeviceId.mockResolvedValue(undefined);
    mocks.clearLocalStamps.mockResolvedValue(undefined);
    mocks.clearOfflineQueue.mockResolvedValue(undefined);

    await expect(clearLocalAccountState()).resolves.toBeUndefined();

    expect(mocks.clearDeviceId).toHaveBeenCalled();
    expect(mocks.clearLocalStamps).toHaveBeenCalled();
    expect(mocks.clearOfflineQueue).toHaveBeenCalled();
  });

  it('returns a successful response when the backend confirms deletion', async () => {
    mocks.invoke.mockResolvedValue({
      data: { ok: true },
      error: null,
    });

    await expect(
      deleteAccount({ password: 'correct-password', platform: 'mobile' }),
    ).resolves.toEqual({ ok: true });
  });

  it('throws the backend error code when delete-account rejects the request', async () => {
    const response = new Response(
      JSON.stringify({ code: 'REAUTH_FAILED', error: 'Password mismatch' }),
      {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      },
    );

    mocks.invoke.mockResolvedValue({
      data: null,
      error: { context: response },
    });

    await expect(deleteAccount({ password: 'bad-password', platform: 'mobile' })).rejects.toThrow(
      'REAUTH_FAILED',
    );
  });

  it('falls back to a generic message for unknown non-error values', () => {
    expect(getAccountDeletionErrorMessage({ code: 'UNKNOWN' })).toBe('Could not delete account');
  });
});

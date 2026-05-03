import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const asyncStorageStore = new Map<string, string>();

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: vi.fn(async (key: string) => asyncStorageStore.get(key) ?? null),
    setItem: vi.fn(async (key: string, value: string) => {
      asyncStorageStore.set(key, value);
    }),
    removeItem: vi.fn(async (key: string) => {
      asyncStorageStore.delete(key);
    }),
  },
}));

const mocks = vi.hoisted(() => ({
  mergeDeviceCardsToAccount: vi.fn(),
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  authStateChangeCallback: null as ((event: string, session: any) => void) | null,
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  unsubscribe: vi.fn(),
}));

vi.mock('../lib/account-merge', () => ({
  mergeDeviceCardsToAccount: mocks.mergeDeviceCardsToAccount,
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: mocks.getSession,
      onAuthStateChange: mocks.onAuthStateChange,
      signInWithPassword: mocks.signInWithPassword,
      signUp: mocks.signUp,
      signOut: mocks.signOut,
    },
  },
}));

import { useAuth } from './useAuth';

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

async function renderAuthHook() {
  let current: ReturnType<typeof useAuth> | undefined;

  function Probe() {
    current = useAuth();
    return null;
  }

  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(React.createElement(Probe));
  });
  await flush();

  return {
    result: () => current!,
    unmount: async () => {
      await act(async () => {
        renderer.unmount();
      });
    },
  };
}

describe('useAuth', () => {
  beforeEach(() => {
    asyncStorageStore.clear();
    vi.clearAllMocks();
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
    mocks.onAuthStateChange.mockImplementation((callback) => {
      mocks.authStateChangeCallback = callback;
      return {
        data: { subscription: { unsubscribe: mocks.unsubscribe } },
      };
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads an existing session into public auth state', async () => {
    const session = { user: { id: 'user-1', email: 'owner@example.com' } };
    mocks.getSession.mockResolvedValue({ data: { session }, error: null });

    const hook = await renderAuthHook();

    expect(hook.result().isLoading).toBe(false);
    expect(hook.result().user).toEqual(session.user);
    expect(hook.result().session).toEqual(session);

    await hook.unmount();
  });

  it('clears invalid refresh-token sessions into a signed-out state', async () => {
    mocks.getSession.mockResolvedValue({
      data: { session: null },
      error: new Error('Invalid refresh token'),
    });

    const hook = await renderAuthHook();

    expect(hook.result().isLoading).toBe(false);
    expect(hook.result().user).toBeNull();
    expect(hook.result().session).toBeNull();
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'local' });

    await hook.unmount();
  });

  it('signs in and merges anonymous cards for authenticated users', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null,
    });
    mocks.mergeDeviceCardsToAccount.mockResolvedValue({
      mergedCards: 2,
      mergedEvents: 4,
      claimedCards: 1,
      transferredRewards: 3,
      status: 'merged',
    });

    const hook = await renderAuthHook();

    await expect(hook.result().signIn('owner@example.com', 'password123')).resolves.toEqual({
      mergedCards: 2,
      mergedEvents: 4,
      claimedCards: 1,
      transferredRewards: 3,
      status: 'merged',
    });

    await hook.unmount();
  });

  it('keeps sign-in successful even when anonymous-card merge fails', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null,
    });
    mocks.mergeDeviceCardsToAccount.mockRejectedValue(new Error('merge failed'));

    const hook = await renderAuthHook();

    await expect(hook.result().signIn('owner@example.com', 'password123')).resolves.toBeNull();

    await hook.unmount();
  });

  it('returns blocked merge status without failing sign-in', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: { id: 'user-1' } },
      error: null,
    });
    mocks.mergeDeviceCardsToAccount.mockResolvedValue({
      mergedCards: 0,
      mergedEvents: 0,
      claimedCards: 0,
      transferredRewards: 0,
      status: 'blocked_untrusted',
    });

    const hook = await renderAuthHook();

    await expect(hook.result().signIn('owner@example.com', 'password123')).resolves.toEqual({
      mergedCards: 0,
      mergedEvents: 0,
      claimedCards: 0,
      transferredRewards: 0,
      status: 'blocked_untrusted',
    });

    await hook.unmount();
  });

  it('propagates sign-in errors to the caller', async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: new Error('Invalid login credentials'),
    });

    const hook = await renderAuthHook();

    await expect(hook.result().signIn('owner@example.com', 'bad-password')).rejects.toThrow(
      'Invalid login credentials',
    );

    await hook.unmount();
  });

  it('signs up with profile data and returns no merge result until a session exists', async () => {
    mocks.signUp.mockResolvedValue({
      data: { user: { id: 'user-2' }, session: null },
      error: null,
    });

    const hook = await renderAuthHook();

    await expect(
      hook.result().signUp('new@example.com', 'password123', 'New User'),
    ).resolves.toBeNull();
    expect(mocks.signUp).toHaveBeenCalledWith({
      email: 'new@example.com',
      password: 'password123',
      options: { data: { full_name: 'New User' } },
    });

    await hook.unmount();
  });

  it('propagates sign-up errors to the caller', async () => {
    mocks.signUp.mockResolvedValue({
      data: { user: null, session: null },
      error: new Error('User already registered'),
    });

    const hook = await renderAuthHook();

    await expect(hook.result().signUp('new@example.com', 'password123')).rejects.toThrow(
      'User already registered',
    );

    await hook.unmount();
  });

  it('updates auth state when Supabase emits a new session', async () => {
    const hook = await renderAuthHook();
    const nextSession = { user: { id: 'user-2', email: 'next@example.com' } };

    await act(async () => {
      mocks.authStateChangeCallback?.('SIGNED_IN', nextSession);
    });

    expect(hook.result().user).toEqual(nextSession.user);
    expect(hook.result().session).toEqual(nextSession);

    await hook.unmount();
  });

  it('signs out through the public auth API', async () => {
    mocks.signOut.mockResolvedValue({ error: null });

    const hook = await renderAuthHook();

    await expect(hook.result().signOut()).resolves.toBeUndefined();
    expect(mocks.signOut).toHaveBeenCalledWith();

    await hook.unmount();
  });

  it('unsubscribes from auth-state changes on unmount', async () => {
    const hook = await renderAuthHook();

    await hook.unmount();

    expect(mocks.unsubscribe).toHaveBeenCalled();
  });
});

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  rpc: vi.fn(),
  getDeviceId: vi.fn(),
  getCards: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: mocks.getUser,
    },
    rpc: mocks.rpc,
  },
}));

vi.mock('../lib/device-id', () => ({
  getDeviceId: mocks.getDeviceId,
}));

vi.mock('../lib/local-stamps', () => ({
  getCards: mocks.getCards,
}));

import { useStamps } from './useStamps';

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

async function renderStampsHook() {
  let current: ReturnType<typeof useStamps> | undefined;

  function Probe() {
    current = useStamps();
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

describe('useStamps', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } } });
    mocks.getDeviceId.mockResolvedValue('device-1');
    mocks.getCards.mockResolvedValue([]);
    mocks.rpc.mockResolvedValue({ data: [], error: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('maps authenticated cards using available reward rows', async () => {
    mocks.rpc.mockResolvedValue({
      data: [
        {
          card_id: 'card-1',
          program_id: 'program-1',
          business_id: 'business-1',
          reward: 'Free coffee',
          current_stamps: 11,
          is_anonymous: false,
          target_stamps: 10,
          card_theme: null,
          has_available_reward: true,
          oldest_available_reward_id: 'reward-1',
          oldest_available_reward: 'Free coffee',
          oldest_available_reward_code: 'ABC123',
          oldest_available_reward_expires_at: null,
        },
      ],
      error: null,
    });

    const hook = await renderStampsHook();

    expect(hook.result().cards).toEqual([
      {
        id: 'card-1',
        programId: 'program-1',
        businessId: 'business-1',
        businessName: '',
        businessLogo: null,
        reward: 'Free coffee',
        currentStamps: 11,
        targetStamps: 10,
        isAnonymous: false,
        cardTheme: undefined,
        hasAvailableReward: true,
        oldestAvailableReward: {
          id: 'reward-1',
          reward: 'Free coffee',
          rewardCode: 'ABC123',
          expiresAt: null,
        },
      },
    ]);

    await hook.unmount();
  });

  it('marks anonymous cards redeem-eligible from stamp balance without reward rows', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    mocks.rpc.mockResolvedValue({
      data: [
        {
          card_id: 'card-1',
          program_id: 'program-1',
          business_id: 'business-1',
          reward: 'Free coffee',
          current_stamps: 10,
          is_anonymous: true,
          target_stamps: 10,
          card_theme: null,
          has_available_reward: true,
          oldest_available_reward_id: null,
          oldest_available_reward: null,
          oldest_available_reward_code: null,
          oldest_available_reward_expires_at: null,
        },
      ],
      error: null,
    });

    const hook = await renderStampsHook();

    expect(mocks.rpc).toHaveBeenCalledWith('get_visible_stamp_cards', {
      p_device_id: 'device-1',
    });
    expect(hook.result().cards[0]?.hasAvailableReward).toBe(true);
    expect(hook.result().cards[0]?.oldestAvailableReward).toBeNull();

    await hook.unmount();
  });

  it('keeps anonymous cards below threshold non-redeemable', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    mocks.rpc.mockResolvedValue({
      data: [
        {
          card_id: 'card-1',
          program_id: 'program-1',
          business_id: 'business-1',
          reward: 'Free coffee',
          current_stamps: 9,
          is_anonymous: true,
          target_stamps: 10,
          card_theme: null,
          has_available_reward: false,
          oldest_available_reward_id: null,
          oldest_available_reward: null,
          oldest_available_reward_code: null,
          oldest_available_reward_expires_at: null,
        },
      ],
      error: null,
    });

    const hook = await renderStampsHook();

    expect(hook.result().cards[0]?.hasAvailableReward).toBe(false);
    expect(hook.result().cards[0]?.oldestAvailableReward).toBeNull();

    await hook.unmount();
  });

  it('falls back to local storage when the remote query fails', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error('boom') });
    mocks.getCards.mockResolvedValue([
      {
        id: 'local-card',
        programId: 'program-1',
        businessId: 'business-1',
        reward: 'Free coffee',
        currentStamps: 3,
        targetStamps: 10,
        isAnonymous: true,
        hasAvailableReward: false,
        oldestAvailableReward: null,
      },
    ]);

    const hook = await renderStampsHook();

    expect(hook.result().error).toBe('boom');
    expect(hook.result().cards[0]?.id).toBe('local-card');

    await hook.unmount();
  });
});

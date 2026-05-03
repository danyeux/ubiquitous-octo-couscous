import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  listEq: vi.fn(),
  listLimit: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: mocks.getUser,
    },
    from: (table: string) => {
      if (table !== 'rewards') throw new Error(`Unexpected table ${table}`);

      return {
        select: (selection: string) => {
          if (selection.includes('reward_type,')) {
            return {
              order: () => {
                const query = {
                  eq: mocks.listEq,
                  limit: mocks.listLimit,
                };

                mocks.listEq.mockImplementation(() => query);

                return query;
              },
            };
          }

          throw new Error(`Unexpected selection ${selection}`);
        },
      };
    },
    rpc: mocks.rpc,
  },
}));

import { useRewards } from './useRewards';

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

async function renderRewardsHook(cardId?: string) {
  let current: ReturnType<typeof useRewards> | undefined;

  function Probe(props: { cardId?: string }) {
    current = useRewards(props.cardId);
    return null;
  }

  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(React.createElement(Probe, { cardId }));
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

describe('useRewards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'user-1' } } });
    mocks.listLimit.mockResolvedValue({ data: [], error: null });
    mocks.rpc.mockResolvedValue({ data: { success: true, stamps_remaining: 0 }, error: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads and maps rewards for signed-in users', async () => {
    mocks.listLimit.mockResolvedValue({
      data: [
        {
          id: 'reward-1',
          reward_type: 'free_coffee',
          reward_code: 'ABC123',
          card_id: 'card-1',
          status: 'available',
          redeemed_at: null,
          expires_at: null,
          created_at: '2026-04-06T15:00:00.000Z',
          reward: null,
          program: [{ id: 'program-1', reward: 'Free coffee' }],
        },
      ],
      error: null,
    });

    const hook = await renderRewardsHook();

    expect(hook.result().isLoading).toBe(false);
    expect(hook.result().error).toBeNull();
    expect(hook.result().rewards).toEqual([
      {
        id: 'reward-1',
        cardId: 'card-1',
        reward: 'Free coffee',
        programId: 'program-1',
        rewardType: 'free_coffee',
        rewardCode: 'ABC123',
        status: 'available',
        redeemedAt: null,
        expiresAt: null,
        createdAt: '2026-04-06T15:00:00.000Z',
      },
    ]);
    expect(hook.result().getReward('reward-1')?.reward).toBe('Free coffee');

    await hook.unmount();
  });

  it('stops loading without rewards when the user is signed out', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    const hook = await renderRewardsHook();

    expect(hook.result().isLoading).toBe(false);
    expect(hook.result().rewards).toEqual([]);
    expect(hook.result().error).toBeNull();

    await hook.unmount();
  });

  it('rejects redeeming rewards that are no longer available', async () => {
    mocks.rpc.mockResolvedValue({
      data: { success: false, error: 'Reward is no longer available' },
      error: null,
    });

    const hook = await renderRewardsHook();

    await expect(hook.result().redeemReward('reward-1')).rejects.toThrow(
      'Reward is no longer available',
    );

    await hook.unmount();
  });

  it('redeems available rewards and refreshes the list', async () => {
    mocks.listLimit
      .mockResolvedValueOnce({
        data: [
          {
            id: 'reward-1',
            reward_type: 'free_coffee',
            reward_code: 'ABC123',
            card_id: 'card-1',
            status: 'available',
            redeemed_at: null,
            expires_at: null,
            created_at: '2026-04-06T15:00:00.000Z',
            reward: 'Free coffee',
            program: { id: 'program-1', reward: 'Free coffee' },
          },
        ],
        error: null,
      })
      .mockResolvedValueOnce({
        data: [
          {
            id: 'reward-1',
            reward_type: 'free_coffee',
            reward_code: 'ABC123',
            card_id: 'card-1',
            status: 'redeemed',
            redeemed_at: '2026-04-06T15:00:00.000Z',
            expires_at: null,
            created_at: '2026-04-06T15:00:00.000Z',
            reward: 'Free coffee',
            program: { id: 'program-1', reward: 'Free coffee' },
          },
        ],
        error: null,
      });
    mocks.rpc.mockResolvedValue({
      data: { success: true, stamps_remaining: 3 },
      error: null,
    });

    const hook = await renderRewardsHook();

    await act(async () => {
      await hook.result().redeemReward('reward-1');
    });

    expect(hook.result().getReward('reward-1')?.status).toBe('redeemed');

    await hook.unmount();
  });

  it('stores fetch errors in public hook state', async () => {
    mocks.listLimit.mockResolvedValue({ data: null, error: new Error('Failed to load rewards') });

    const hook = await renderRewardsHook();

    expect(hook.result().isLoading).toBe(false);
    expect(hook.result().error).toBe('Failed to load rewards');

    await hook.unmount();
  });

  it('filters reward loading by card id when provided', async () => {
    const hook = await renderRewardsHook('card-123');

    expect(mocks.listEq).toHaveBeenCalledWith('card_id', 'card-123');

    await hook.unmount();
  });

  it('rejects redeeming expired rewards', async () => {
    mocks.rpc.mockResolvedValue({
      data: { success: false, error: 'Reward has expired' },
      error: null,
    });

    const hook = await renderRewardsHook();

    await expect(hook.result().redeemReward('reward-1')).rejects.toThrow('Reward has expired');

    await hook.unmount();
  });

  it('propagates update failures during redemption', async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error('Row update failed') });

    const hook = await renderRewardsHook();

    await expect(hook.result().redeemReward('reward-1')).rejects.toThrow('Row update failed');

    await hook.unmount();
  });
});

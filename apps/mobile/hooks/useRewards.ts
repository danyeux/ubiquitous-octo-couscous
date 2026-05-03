import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export interface Reward {
  id: string;
  cardId: string;
  reward: string;
  programId: string;
  rewardType: string;
  rewardCode: string;
  status: 'available' | 'redeemed' | 'expired';
  redeemedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface UseRewardsResult {
  rewards: Reward[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  getReward: (id: string) => Reward | undefined;
  redeemReward: (rewardId: string) => Promise<{ stampsRemaining: number }>;
}

function firstRelation<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export function useRewards(cardId?: string): UseRewardsResult {
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!supabase) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setRewards([]);
        setIsLoading(false);
        return;
      }

      let query = supabase
        .from('rewards')
        .select(
          `
          id,
          card_id,
          reward_type,
          reward_code,
          status,
          redeemed_at,
          expires_at,
          reward,
          created_at,
          program:loyalty_programs (
            id,
            reward
          )
        `,
        )
        .order('created_at', { ascending: false });

      if (cardId) {
        query = query.eq('card_id', cardId);
      }

      const { data, error: fetchError } = await query.limit(50);

      if (fetchError) throw fetchError;

      const mapped: Reward[] = (data ?? []).map((row) => {
        const program = firstRelation(row.program);

        return {
          id: row.id,
          cardId: row.card_id,
          reward: row.reward ?? program?.reward ?? row.reward_type,
          programId: program?.id ?? '',
          rewardType: row.reward_type,
          rewardCode: row.reward_code,
          status: row.status,
          redeemedAt: row.redeemed_at,
          expiresAt: row.expires_at,
          createdAt: row.created_at,
        };
      });

      setRewards(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load rewards');
    } finally {
      setIsLoading(false);
    }
  }, [cardId]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch when cardId changes
  useEffect(() => {
    refresh();
  }, [cardId]);

  const getReward = useCallback(
    (id: string) => {
      return rewards.find((r) => r.id === id);
    },
    [rewards],
  );

  const redeemReward = useCallback(
    async (rewardId: string): Promise<{ stampsRemaining: number }> => {
      if (!supabase) throw new Error('Supabase not configured');

      const { data, error: rpcError } = await supabase.rpc('redeem_reward', {
        p_reward_id: rewardId,
      });

      if (rpcError) throw rpcError;

      const result = data as { success: boolean; error?: string; stamps_remaining?: number } | null;
      if (!result?.success) {
        throw new Error(result?.error ?? 'Redemption failed');
      }

      await refresh();
      return { stampsRemaining: result.stamps_remaining ?? 0 };
    },
    [refresh],
  );

  return { rewards, isLoading, error, refresh, getReward, redeemReward };
}

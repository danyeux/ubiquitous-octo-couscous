import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export interface Reward {
  id: string;
  programId: string;
  rewardType: string;
  rewardCode: string;
  status: 'available' | 'redeemed' | 'expired';
  redeemedAt: string | null;
  expiresAt: string | null;
}

export interface UseRewardsResult {
  rewards: Reward[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  redeemReward: (rewardId: string) => Promise<void>;
}

export function useRewards(): UseRewardsResult {
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setIsLoading(true);
      const { data, error: queryError } = await supabase
        .from('rewards')
        .select('*')
        .order('created_at', { ascending: false });

      if (queryError) throw queryError;
      setRewards(data as unknown as Reward[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load rewards');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const redeemReward = useCallback(async (rewardId: string) => {
    const { error } = await supabase
      .from('rewards')
      .update({ status: 'redeemed', redeemed_at: new Date().toISOString() })
      .eq('id', rewardId);

    if (error) throw error;
    await refresh();
  }, [refresh]);

  return { rewards, isLoading, error, refresh, redeemReward };
}

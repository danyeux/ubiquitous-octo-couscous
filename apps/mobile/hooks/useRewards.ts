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
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  redeemReward: (rewardId: string) => Promise<void>;
}

export function useRewards(_cardId?: string): UseRewardsResult {
  return {
    rewards: [],
    isLoading: false,
    loading: false,
    error: null,
    refresh: async () => {},
    redeemReward: async () => {},
  };
}

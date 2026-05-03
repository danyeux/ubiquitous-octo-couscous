import { useState, useEffect, useCallback } from 'react';
import type { CardTheme } from '@bonuscard/shared';
import { supabase } from '../lib/supabase';
import * as localStamps from '../lib/local-stamps';
import { getDeviceId } from '../lib/device-id';

export interface AvailableReward {
  id: string;
  reward: string;
  rewardCode: string;
  expiresAt: string | null;
}

export interface StampCard {
  id: string;
  programId: string;
  businessId: string;
  businessName: string;
  /** Resolved logo: logo_url ?? avatar_url ?? null. null → initials fallback. */
  businessLogo: string | null;
  reward: string;
  currentStamps: number;
  targetStamps: number;
  isAnonymous: boolean;
  cardTheme?: CardTheme;
  hasAvailableReward: boolean;
  oldestAvailableReward: AvailableReward | null;
}

export interface UseStampsResult {
  cards: StampCard[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  getCard: (id: string) => StampCard | undefined;
}

export function useStamps(): UseStampsResult {
  const [cards, setCards] = useState<StampCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      if (!supabase) {
        // Fallback to local storage if Supabase not configured
        const all = await localStamps.getCards();
        setCards(all);
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();

      const deviceId = user ? null : await getDeviceId();
      const { data, error: fetchError } = await supabase.rpc('get_visible_stamp_cards', {
        p_device_id: deviceId,
      });

      if (fetchError) throw fetchError;

      const mapped: StampCard[] = ((data as Array<Record<string, unknown>> | null) ?? []).map((row) => {
        const isAnonymous = Boolean(row.is_anonymous);
        const oldestRewardId = typeof row.oldest_available_reward_id === 'string'
          ? row.oldest_available_reward_id
          : null;
        const logoUrl = typeof row.business_logo_url === 'string' ? row.business_logo_url : null;
        const avatarUrl = typeof row.business_avatar_url === 'string' ? row.business_avatar_url : null;

        return {
          id: String(row.card_id),
          programId: String(row.program_id),
          businessId: String(row.business_id),
          businessName: String(row.business_name ?? ''),
          businessLogo: logoUrl ?? avatarUrl,
          reward: String(row.reward ?? ''),
          currentStamps: Number(row.current_stamps ?? 0),
          targetStamps: Number(row.target_stamps ?? 10),
          isAnonymous,
          cardTheme: (row.card_theme as CardTheme | null | undefined) ?? undefined,
          hasAvailableReward: Boolean(row.has_available_reward),
          oldestAvailableReward: !isAnonymous && oldestRewardId
            ? {
                id: oldestRewardId,
                reward: String(row.oldest_available_reward ?? row.reward ?? ''),
                rewardCode: String(row.oldest_available_reward_code ?? ''),
                expiresAt:
                  typeof row.oldest_available_reward_expires_at === 'string'
                    ? row.oldest_available_reward_expires_at
                    : null,
              }
            : null,
        };
      });

      setCards(mapped);
    } catch (err) {
      // On network error, fall back to local storage
      try {
        const local = await localStamps.getCards();
        if (local.length > 0) {
          setCards(local);
        }
      } catch {
        // Ignore local storage errors
      }
      setError(err instanceof Error ? err.message : 'Failed to load stamps');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: only fetch on mount
  useEffect(() => { refresh(); }, []);

  const getCard = useCallback((id: string) => {
    return cards.find((card) => card.id === id);
  }, [cards]);

  return { cards, isLoading, error, refresh, getCard };
}

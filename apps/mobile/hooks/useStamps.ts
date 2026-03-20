import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export interface StampCard {
  id: string;
  programId: string;
  businessName: string;
  programName: string;
  currentStamps: number;
  targetStamps: number;
  isAnonymous: boolean;
}

export interface UseStampsResult {
  cards: StampCard[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useStamps(): UseStampsResult {
  const [cards, setCards] = useState<StampCard[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const { data, error: queryError } = await supabase
        .from('customer_cards')
        .select(`
          id, current_stamps, is_anonymous,
          loyalty_programs (id, name, stamp_target, businesses (name))
        `);

      if (queryError) throw queryError;

      // TODO: Transform data to StampCard[]
      setCards(data as unknown as StampCard[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load stamps');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  return { cards, isLoading, error, refresh };
}

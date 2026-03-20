import { useState, useEffect, useCallback } from 'react';
import * as localStamps from '../lib/local-stamps';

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
  loading: boolean;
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
      const all = await localStamps.getCards();
      setCards(all);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load stamps');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const getCard = useCallback((id: string) => {
    return cards.find((card) => card.id === id);
  }, [cards]);

  return { cards, isLoading, loading: isLoading, error, refresh, getCard };
}

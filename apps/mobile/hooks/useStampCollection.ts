import { useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { getDeviceId } from '../lib/device-identity';

export type CollectionSource = 'nfc' | 'qr';

export interface StampCollectionResult {
  success: boolean;
  newStampCount?: number;
  rewardEarned?: boolean;
  error?: string;
}

export interface UseStampCollectionResult {
  isCollecting: boolean;
  lastResult: StampCollectionResult | null;
  collectStamp: (source: CollectionSource, payload: Record<string, unknown>) => Promise<StampCollectionResult>;
}

export function useStampCollection(): UseStampCollectionResult {
  const [isCollecting, setIsCollecting] = useState(false);
  const [lastResult, setLastResult] = useState<StampCollectionResult | null>(null);

  const collectStamp = useCallback(async (
    source: CollectionSource,
    payload: Record<string, unknown>,
  ): Promise<StampCollectionResult> => {
    setIsCollecting(true);
    try {
      const deviceId = await getDeviceId();
      const functionName = source === 'nfc' ? 'collect-nfc' : 'collect-qr';

      const { data, error } = await supabase.functions.invoke(functionName, {
        body: { ...payload, device_id: deviceId },
      });

      if (error) throw error;

      const result: StampCollectionResult = {
        success: true,
        newStampCount: data?.stamp_count,
        rewardEarned: data?.reward_earned,
      };
      setLastResult(result);
      return result;
    } catch (err) {
      const result: StampCollectionResult = {
        success: false,
        error: err instanceof Error ? err.message : 'Collection failed',
      };
      setLastResult(result);
      return result;
    } finally {
      setIsCollecting(false);
    }
  }, []);

  return { isCollecting, lastResult, collectStamp };
}

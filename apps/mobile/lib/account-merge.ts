import { getDeviceId } from './device-id';
import { supabase } from './supabase';

export interface AccountMergeResult {
  mergedCards: number;
  mergedEvents: number;
  claimedCards: number;
  transferredRewards: number;
  status: string;
}

export async function mergeDeviceCardsToAccount(): Promise<AccountMergeResult | null> {
  if (!supabase) return null;

  const deviceId = await getDeviceId();
  const { data, error } = await supabase.rpc('reconcile_device_on_auth', {
    p_device_id: deviceId,
  });

  if (error) throw error;

  return {
    mergedCards: Number(data?.merged_cards ?? 0),
    mergedEvents: Number(data?.merged_events ?? 0),
    claimedCards: Number(data?.claimed_cards ?? 0),
    transferredRewards: Number(data?.transferred_rewards ?? 0),
    status: String(data?.status ?? 'unknown'),
  };
}

import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { getDeviceId } from '../lib/device-id';
import { retryWithBackoff, isTransientNetworkError } from '../lib/network-retry';
import { makeScanError, mapScanError, type ScanErrorInfo } from '../lib/scan-errors';

export interface StampResult {
  success: boolean;
  stampsCollected?: number;
  rewardGranted?: boolean;
  rewardCode?: string;
  cardId?: string;
  reward?: string;
  stampTarget?: number;
  error?: string;
  effectiveValue?: number;
  appliedModifiers?: string[];
}

export interface UseStampCollectionResult {
  result: StampResult | null;
  collecting: boolean;
  collected: boolean;
  error: ScanErrorInfo | null;
  collectStamp: () => Promise<void>;
}

/**
 * Parse a QR code URL in the unified format:
 *   bonuscard.cz/s?uid=qr_{businessId}&ctr={nonce}&cmac={hmac}
 *
 * Returns the URL params or null if not a valid BonusCard QR URL.
 */
function parseQrUrl(data: string): { uid: string; ctr: string; cmac: string; ts?: string } | null {
  try {
    // Handle both full URLs and partial paths
    const url = data.startsWith('http') ? new URL(data) : new URL(`https://bonuscard.cz${data.startsWith('/') ? data : `/${data}`}`);
    const uid = url.searchParams.get('uid');
    const ctr = url.searchParams.get('ctr');
    const cmac = url.searchParams.get('cmac');
    const ts = url.searchParams.get('ts');

    if (!uid || !ctr || !cmac) return null;
    if (!uid.startsWith('qr_')) return null;

    return { uid, ctr, cmac, ...(ts ? { ts } : {}) };
  } catch {
    return null;
  }
}

/**
 * Hook for collecting stamps from QR codes.
 * Parses the unified URL format and calls the collect-qr edge function.
 */
export function useStampCollection(data: string | undefined): UseStampCollectionResult {
  const [result, setResult] = useState<StampResult | null>(null);
  const [collecting, setCollecting] = useState(false);
  const [collected, setCollected] = useState(false);
  const [error, setError] = useState<ScanErrorInfo | null>(null);
  const [params, setParams] = useState<{ uid: string; ctr: string; cmac: string; ts?: string } | null>(null);

  useEffect(() => {
    if (!data) return;

    const parsed = parseQrUrl(data);
    if (!parsed) {
      setError(makeScanError('INVALID_REQUEST'));
      return;
    }

    setParams(parsed);
    setError(null);
  }, [data]);

  const collectStamp = useCallback(async () => {
    if (!params) return;

    setCollecting(true);
    setError(null);

    try {
      if (!supabase) {
        setError(makeScanError('INTERNAL_ERROR'));
        return;
      }

      const deviceId = await getDeviceId();

      const stampResult = await retryWithBackoff(
        () => invokeCollectQr(params, deviceId),
        { shouldRetry: isTransientNetworkError },
      );

      setResult(stampResult);
      setCollected(true);
    } catch (err) {
      setError(await mapScanError(err));
    } finally {
      setCollecting(false);
    }
  }, [params]);

  return { result, collecting, collected, error, collectStamp };
}

async function invokeCollectQr(
  params: { uid: string; ctr: string; cmac: string; ts?: string },
  deviceId: string,
): Promise<StampResult> {
  if (!supabase) {
    throw new Error('Not connected to server');
  }

  const { data: response, error } = await supabase.functions.invoke('collect-qr', {
    body: {
      uid: params.uid,
      counter: params.ctr,
      cmac: params.cmac,
      device_id: deviceId,
      ts: params.ts,
    },
  });

  if (error) {
    throw error;
  }

  return {
    success: response?.success ?? true,
    stampsCollected: response?.stamps_collected,
    rewardGranted: response?.reward_granted,
    rewardCode: response?.reward_code,
    cardId: response?.card_id,
    reward: response?.reward,
    stampTarget: response?.stamp_target,
    error: response?.error,
    effectiveValue: response?.effective_value,
    appliedModifiers: response?.applied_modifiers,
  };
}

/**
 * Standalone function for auto-collect from QR scan.
 *
 * Throws the raw supabase-js error on non-2xx responses so callers can feed it
 * to `mapScanError` for localized classification. An invalid QR payload is
 * synthesized as an error object with `scanCode: 'INVALID_REQUEST'` so the
 * same classifier handles it without a parallel branch.
 */
export async function collectStampFromQR(data: string): Promise<StampResult> {
  const params = parseQrUrl(data);
  if (!params) {
    const err = new Error('Invalid QR code') as Error & { scanCode: string };
    err.scanCode = 'INVALID_REQUEST';
    throw err;
  }

  const deviceId = await getDeviceId();

  return retryWithBackoff(
    () => invokeCollectQr(params, deviceId),
    { shouldRetry: isTransientNetworkError },
  );
}

import { useState, useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import type { NdefRecord } from 'react-native-nfc-manager';
import { parseNfcUrl, isValidNfcPayload } from '../lib/nfc';
import { supabase } from '../lib/supabase';
import { getDeviceId } from '../lib/device-id';
import { retryWithBackoff, isTransientNetworkError } from '../lib/network-retry';
import { makeScanError, mapScanError, type ScanErrorInfo } from '../lib/scan-errors';

export interface NFCTagData {
  uid: string;
  cmac: string;
  counter: number;
}

export interface NFCCollectionResult {
  success: boolean;
  stampsCollected?: number;
  rewardGranted?: boolean;
  rewardCode?: string;
  error?: string;
  effectiveValue?: number;
  appliedModifiers?: string[];
}

export interface UseNFCResult {
  isSupported: boolean;
  isScanning: boolean;
  lastTag: NFCTagData | null;
  result: NFCCollectionResult | null;
  error: ScanErrorInfo | null;
  startScan: () => Promise<void>;
  stopScan: () => void;
}

export interface UseNFCOptions {
  onTagRead?: (tag: NFCTagData) => void;
}

function decodeNdefRecord(record: NdefRecord): string | null {
  if (!record.payload?.length) return null;

  const payloadBytes = Array.from(record.payload);
  const prefix = payloadBytes[0];
  const text = String.fromCharCode(...payloadBytes.slice(1));

  if (prefix === 4) return `https://${text}`;
  if (prefix === 3) return `http://${text}`;
  return text;
}

export function useNFC(options?: UseNFCOptions): UseNFCResult {
  const [isScanning, setIsScanning] = useState(false);
  const [lastTag, setLastTag] = useState<NFCTagData | null>(null);
  const [result, setResult] = useState<NFCCollectionResult | null>(null);
  const [error, setError] = useState<ScanErrorInfo | null>(null);
  const scanningRef = useRef(false);

  const isSupported = Platform.OS === 'ios' || Platform.OS === 'android';

  const startScan = useCallback(async () => {
    if (scanningRef.current) return;

    try {
      setIsScanning(true);
      setError(null);
      setResult(null);
      scanningRef.current = true;

      const nfcModule = await import('react-native-nfc-manager');
      const NfcManager = nfcModule.default;
      await NfcManager.start();
      await NfcManager.requestTechnology(nfcModule.NfcTech.Ndef);
      const tag = await NfcManager.getTag();

      if (!tag) {
        setError(makeScanError('NFC_NO_TAG'));
        return;
      }

      // Parse NTAG 424 DNA URL from NDEF message
      const ndefRecords = tag.ndefMessage ?? [];
      let nfcPayload: ReturnType<typeof parseNfcUrl> = null;

      for (const record of ndefRecords) {
        const url = decodeNdefRecord(record);
        if (!url) continue;

        nfcPayload = parseNfcUrl(url);
        if (nfcPayload) break;
      }

      if (!nfcPayload || !isValidNfcPayload(nfcPayload)) {
        setError(makeScanError('NFC_UNRECOGNIZED'));
        return;
      }

      const tagData: NFCTagData = {
        uid: nfcPayload.uid,
        cmac: nfcPayload.cmac,
        counter: nfcPayload.counter,
      };
      setLastTag(tagData);
      options?.onTagRead?.(tagData);

      // Call collect-nfc edge function with retry on transient transport failures
      const collectionResult = await retryWithBackoff(
        () => invokeCollectNfc(tagData),
        { shouldRetry: isTransientNetworkError },
      );
      setResult(collectionResult);
    } catch (err) {
      setError(await mapScanError(err));
    } finally {
      await import('react-native-nfc-manager')
        .then(m => m.default.cancelTechnologyRequest().catch(() => {}))
        .catch(() => {});
      setIsScanning(false);
      scanningRef.current = false;
    }
  }, [options]);

  const stopScan = useCallback(() => {
    setIsScanning(false);
    scanningRef.current = false;
    import('react-native-nfc-manager')
      .then(m => m.default.cancelTechnologyRequest())
      .catch(() => {}); // Intentional: unregisterTagEvent can fail if NFC session already ended
  }, []);

  return { isSupported, isScanning, lastTag, result, error, startScan, stopScan };
}

/**
 * Call the collect-nfc edge function to validate and collect a stamp.
 * Throws the raw supabase-js error on non-2xx so callers can feed it to
 * `mapScanError` for localized classification.
 */
async function invokeCollectNfc(tagData: NFCTagData): Promise<NFCCollectionResult> {
  if (!supabase) {
    throw new Error('Not connected to server');
  }

  const deviceId = await getDeviceId();

  const { data, error } = await supabase.functions.invoke('collect-nfc', {
    body: {
      uid: tagData.uid,
      counter: tagData.counter.toString(16),
      cmac: tagData.cmac,
      device_id: deviceId,
    },
  });

  if (error) {
    throw error;
  }

  return {
    success: data?.success ?? true,
    stampsCollected: data?.stamps_collected,
    rewardGranted: data?.reward_granted,
    rewardCode: data?.reward_code,
    error: data?.error,
    effectiveValue: data?.effective_value,
    appliedModifiers: data?.applied_modifiers,
  };
}

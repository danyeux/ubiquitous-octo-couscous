import { useState, useCallback, useRef } from 'react';
import { Platform } from 'react-native';
import { parseNfcUrl, type NfcPayload } from '../lib/nfc';

export interface NFCTagData {
  uid: string;
  cmac: string;
  counter: number;
}

export interface UseNFCOptions {
  onTagRead?: (tagData: NFCTagData) => void;
}

export interface UseNFCResult {
  isSupported: boolean;
  isScanning: boolean;
  lastTag: NFCTagData | null;
  error: string | null;
  startScan: () => Promise<void>;
  stopScan: () => void;
}

export function useNFC(options?: UseNFCOptions): UseNFCResult {
  const [isScanning, setIsScanning] = useState(false);
  const [lastTag, setLastTag] = useState<NFCTagData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scanningRef = useRef(false);

  // NFC is supported on iOS and Android
  const isSupported = Platform.OS === 'ios' || Platform.OS === 'android';

  const startScan = useCallback(async () => {
    if (scanningRef.current) return;

    try {
      setIsScanning(true);
      setError(null);
      scanningRef.current = true;

      // Dynamic import to avoid crashes on unsupported platforms
      const NfcManager = await import('react-native-nfc-manager').then(m => m.default);
      await NfcManager.start();

      const tag = await NfcManager.registerTagEvent();

      if (!tag) {
        setError('No NFC tag detected');
        return;
      }

      // NTAG 424 DNA encodes a URL in the NDEF message with uid, ctr, cmac params
      const ndefRecords = tag.ndefMessage ?? [];
      let nfcPayload: NfcPayload | null = null;

      for (const record of ndefRecords) {
        if (record.payload) {
          // NDEF URI record: first byte is URI prefix code, rest is the URL
          const payloadBytes = record.payload as number[];
          const text = String.fromCharCode(...payloadBytes.slice(1));
          // Prepend https:// if URI prefix code indicates it
          const url = payloadBytes[0] === 4 ? `https://${text}` : payloadBytes[0] === 3 ? `http://${text}` : text;
          nfcPayload = parseNfcUrl(url);
          if (nfcPayload) break;
        }
      }

      if (!nfcPayload) {
        setError('Unrecognized NFC tag format');
        return;
      }

      const tagData: NFCTagData = {
        uid: nfcPayload.uid,
        cmac: nfcPayload.cmac,
        counter: nfcPayload.counter,
      };

      setLastTag(tagData);
      options?.onTagRead?.(tagData);

      await NfcManager.unregisterTagEvent();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'NFC scan failed');
    } finally {
      setIsScanning(false);
      scanningRef.current = false;
    }
  }, [options]);

  const stopScan = useCallback(() => {
    setIsScanning(false);
    scanningRef.current = false;
    import('react-native-nfc-manager')
      .then(m => m.default.unregisterTagEvent())
      .catch(() => {});
  }, []);

  return { isSupported, isScanning, lastTag, error, startScan, stopScan };
}

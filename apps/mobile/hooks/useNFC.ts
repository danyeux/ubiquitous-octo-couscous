import { useState, useCallback } from 'react';

export interface NFCTagData {
  uid: string;
  cmac: string;
  counter: number;
}

export interface UseNFCResult {
  isSupported: boolean;
  isScanning: boolean;
  lastTag: NFCTagData | null;
  error: string | null;
  startScan: () => Promise<void>;
  stopScan: () => void;
}

export function useNFC(): UseNFCResult {
  const [isScanning, setIsScanning] = useState(false);
  const [lastTag, setLastTag] = useState<NFCTagData | null>(null);
  const [error, setError] = useState<string | null>(null);

  // TODO: Check NFC hardware support via expo-nfc
  const isSupported = true;

  const startScan = useCallback(async () => {
    try {
      setIsScanning(true);
      setError(null);
      // TODO: Implement NFC scanning with expo-nfc
      // Parse NTAG 424 DNA NDEF message for UID, CMAC, counter
    } catch (err) {
      setError(err instanceof Error ? err.message : 'NFC scan failed');
    } finally {
      setIsScanning(false);
    }
  }, []);

  const stopScan = useCallback(() => {
    setIsScanning(false);
    // TODO: Cancel ongoing NFC scan
  }, []);

  return { isSupported, isScanning, lastTag, error, startScan, stopScan };
}

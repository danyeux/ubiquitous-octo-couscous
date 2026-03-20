import { useState, useCallback } from 'react';

export interface UseQRScanResult {
  isScanning: boolean;
  scannedData: string | null;
  error: string | null;
  startScan: () => void;
  stopScan: () => void;
  resetScan: () => void;
}

export function useQRScan(): UseQRScanResult {
  const [isScanning, setIsScanning] = useState(false);
  const [scannedData, setScannedData] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const startScan = useCallback(() => {
    setIsScanning(true);
    setError(null);
    setScannedData(null);
  }, []);

  const stopScan = useCallback(() => {
    setIsScanning(false);
  }, []);

  const resetScan = useCallback(() => {
    setScannedData(null);
    setError(null);
  }, []);

  return { isScanning, scannedData, error, startScan, stopScan, resetScan };
}

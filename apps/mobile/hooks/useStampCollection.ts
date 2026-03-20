import { useState, useEffect, useCallback } from 'react';
import * as localStamps from '../lib/local-stamps';

export interface StampInfo {
  businessName: string;
  currentStamps: number;
  totalStamps: number;
  cardId: string;
  rewardEarned: boolean;
}

export interface UseStampCollectionResult {
  stampInfo: StampInfo | null;
  collecting: boolean;
  collected: boolean;
  error: string | null;
  collectStamp: () => Promise<void>;
}

interface QRPayload {
  programId: string;
  businessName: string;
  programName: string;
  targetStamps: number;
}

function parseQR(data: string): QRPayload | null {
  try {
    const parsed = JSON.parse(data);
    if (parsed.programId && parsed.businessName && parsed.targetStamps) {
      return parsed as QRPayload;
    }
    return null;
  } catch {
    return null;
  }
}

export function useStampCollection(data: string | undefined): UseStampCollectionResult {
  const [stampInfo, setStampInfo] = useState<StampInfo | null>(null);
  const [collecting, setCollecting] = useState(false);
  const [collected, setCollected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<QRPayload | null>(null);

  useEffect(() => {
    if (!data) return;

    const qr = parseQR(data);
    if (!qr) {
      setError('Invalid QR code data');
      return;
    }

    setPayload(qr);

    localStamps.getCard(qr.programId).then((card) => {
      setStampInfo({
        businessName: qr.businessName,
        currentStamps: card?.currentStamps ?? 0,
        totalStamps: qr.targetStamps,
        cardId: qr.programId,
        rewardEarned: false,
      });
    });
  }, [data]);

  const collectStamp = useCallback(async () => {
    if (!payload) return;

    setCollecting(true);
    setError(null);

    try {
      const card = await localStamps.addStamp(payload);

      setStampInfo({
        businessName: payload.businessName,
        currentStamps: card.currentStamps,
        totalStamps: payload.targetStamps,
        cardId: payload.programId,
        rewardEarned: card.currentStamps >= payload.targetStamps,
      });
      setCollected(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Collection failed');
    } finally {
      setCollecting(false);
    }
  }, [payload]);

  return { stampInfo, collecting, collected, error, collectStamp };
}

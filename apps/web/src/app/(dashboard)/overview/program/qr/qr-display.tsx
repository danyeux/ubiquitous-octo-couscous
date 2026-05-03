'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { Card, Button, Badge, Spinner } from '@heroui/react';
import QRCode from 'qrcode';
import { createBrowserClient } from '@supabase/ssr';

const FALLBACK_ROTATION_MS = 30_000; // 30 seconds

interface QrDisplayProps {
  programId: string;
  programName: string;
  businessId: string;
  businessName: string;
  stampTarget: number;
}

export function QrDisplay({
  programId,
  programName,
  businessId,
  businessName,
  stampTarget,
}: QrDisplayProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [stampUrl, setStampUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRotated, setLastRotated] = useState<Date | null>(null);
  const [stampCount, setStampCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const channelRef = useRef<any>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  const fetchToken = useCallback(async () => {
    try {
      const res = await fetch(`/api/qr-token?programId=${programId}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `HTTP ${res.status}`);
      }

      const { url } = await res.json();
      setStampUrl(url);

      const qrDataUrl = await QRCode.toDataURL(url, {
        width: 400,
        margin: 2,
        color: { dark: '#000000', light: '#ffffff' },
        errorCorrectionLevel: 'M',
      });

      setDataUrl(qrDataUrl);
      setLastRotated(new Date());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate QR code');
    } finally {
      setLoading(false);
    }
  }, [programId]);

  useEffect(() => {
    fetchToken();
    timerRef.current = setInterval(fetchToken, FALLBACK_ROTATION_MS);

    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    );

    channelRef.current = supabase
      .channel(`qr-stamps:${businessId}`)
      .on('broadcast', { event: 'stamp_collected' }, () => {
        setStampCount((c) => c + 1);
        fetchToken();
      })
      .subscribe();

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
      }
    };
  }, [fetchToken, programId]);

  const toggleFullscreen = () => setIsFullscreen((f) => !f);

  useEffect(() => {
    if (!isFullscreen) return;

    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsFullscreen(false);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  if (isFullscreen) {
    return (
      <div
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background px-6 py-8 text-foreground"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`qr-title-${programId}`}
        aria-describedby={`qr-description-${programId}`}
      >
        <div className="absolute right-4 top-4">
          <button
            ref={closeButtonRef}
            type="button"
            onClick={toggleFullscreen}
            className="text-sm text-muted hover:text-foreground"
          >
            Close
          </button>
        </div>
        <h2 id={`qr-title-${programId}`} className="mb-2 text-2xl font-bold">
          {businessName}
        </h2>
        <p id={`qr-description-${programId}`} className="mb-6 text-center text-lg text-muted">
          {programName} — {stampTarget} stamps
        </p>
        {dataUrl ? (
          <img src={dataUrl} alt="QR Code" width={400} height={400} />
        ) : (
          <Spinner size="lg" />
        )}
        <p className="mt-6 text-sm text-muted">
          Press Escape or use Close to exit fullscreen
        </p>
        {stampCount > 0 && (
          <Badge color="success" className="mt-4" aria-live="polite">
            {stampCount} stamp{stampCount !== 1 ? 's' : ''} collected this session
          </Badge>
        )}
      </div>
    );
  }

  return (
    <Card>
      <Card.Content className="p-6">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-semibold text-lg">{programName}</h3>
          {stampCount > 0 && (
            <Badge color="success" size="sm">
              {stampCount} collected
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted mb-4">
          {stampTarget} stamps to reward — QR rotates automatically
        </p>

        <div className="flex justify-center mb-4">
          {loading ? (
            <div className="flex h-[300px] w-[300px] items-center justify-center rounded bg-surface">
              <Spinner size="lg" />
            </div>
          ) : error ? (
            <div className="flex h-[300px] w-[300px] items-center justify-center rounded bg-danger/10 p-4 text-center">
              <div>
                <p className="text-danger text-sm mb-2">{error}</p>
                <Button size="sm" onPress={fetchToken}>Retry</Button>
              </div>
            </div>
          ) : dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR code for ${programName}`}
              width={300}
              height={300}
              className="rounded cursor-pointer hover:opacity-90 transition-opacity"
              onClick={toggleFullscreen}
            />
          ) : null}
        </div>

        {lastRotated && (
          <p className="mb-4 text-center text-xs text-muted" role="status" aria-live="polite">
            Rotates every 30s or instantly on stamp collection
          </p>
        )}

        <div className="flex gap-2">
          <Button size="sm" onPress={toggleFullscreen}>Fullscreen</Button>
          <Button variant="ghost" size="sm" onPress={fetchToken}>Rotate Now</Button>
        </div>
      </Card.Content>
    </Card>
  );
}

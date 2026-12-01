import { useEffect, useState, useCallback } from 'react';
import { classifyPingQuality, NetworkQuality } from '../utils/storeAndDifficulty';

export interface NetworkStatusState {
  isOnline: boolean;
  pingMs: number | null;
  quality: NetworkQuality;
  lastCheckedAt: number | null;
  refreshPing: () => Promise<void>;
}

export function useNetworkStatus(pollIntervalMs: number = 6000): NetworkStatusState {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pingMs, setPingMs] = useState<number | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);

  const measurePing = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
      setPingMs(null);
      return;
    }

    const start = performance.now();
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 4500);
      const res = await fetch('/api/health', {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      if (res.ok) {
        const elapsed = Math.max(1, Math.round(performance.now() - start));
        setIsOnline(true);
        setPingMs(elapsed);
        setLastCheckedAt(Date.now());
      } else {
        setIsOnline(false);
        setPingMs(null);
      }
    } catch {
      setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : false);
      setPingMs(null);
    }
  }, []);

  useEffect(() => {
    measurePing();
    const timer = window.setInterval(measurePing, pollIntervalMs);

    const handleOnline = () => {
      setIsOnline(true);
      measurePing();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setPingMs(null);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [measurePing, pollIntervalMs]);

  return {
    isOnline,
    pingMs,
    quality: classifyPingQuality(pingMs, isOnline),
    lastCheckedAt,
    refreshPing: measurePing,
  };
}

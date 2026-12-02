import { useEffect, useState, useCallback, useRef } from 'react';
import {
  classifyPingQuality,
  NetworkQuality,
  normalizeServerRegion,
  RegionalServerStatus,
  SERVER_REGIONS,
  ServerRegionId,
} from '../utils/storeAndDifficulty';

const SERVER_REGION_STORAGE_KEY = 'ilyas_server_region';

export interface NetworkStatusState {
  isOnline: boolean;
  pingMs: number | null;
  quality: NetworkQuality;
  selectedRegion: ServerRegionId;
  onSelectRegion: (region: ServerRegionId) => void;
  servers: Record<ServerRegionId, RegionalServerStatus>;
  lastCheckedAt: number | null;
  refreshPing: () => Promise<void>;
}

async function probeRegionLatency(
  region: ServerRegionId
): Promise<{ isOnline: boolean; pingMs: number | null }> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { isOnline: false, pingMs: null };
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 4500);

  try {
    const start = performance.now();
    const res = await fetch(`/api/health?region=${region}&t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    const contentType = res.headers.get('content-type') || '';

    if (res.ok && contentType.toLowerCase().includes('application/json')) {
      const payload = (await res.json().catch(() => null)) as { ok?: boolean } | null;
      if (payload?.ok) {
        const elapsed = Math.max(1, Math.round(performance.now() - start));
        return { isOnline: true, pingMs: elapsed };
      }
    }

    // Static host fallback (e.g., Vercel static hosting where /api/health returns 404 or SPA HTML)
    const fallbackStart = performance.now();
    let fallbackRes = await fetch(`${window.location.origin}/?ping=${region}_${Date.now()}`, {
      method: 'HEAD',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (fallbackRes.status === 405) {
      fallbackRes = await fetch(`${window.location.origin}/?ping=${region}_${Date.now()}`, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
    }
    if (fallbackRes.status > 0 && fallbackRes.status < 500) {
      const elapsed = Math.max(1, Math.round(performance.now() - fallbackStart));
      return { isOnline: true, pingMs: elapsed };
    }

    return {
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : false,
      pingMs: null,
    };
  } catch {
    return { isOnline: false, pingMs: null };
  } finally {
    window.clearTimeout(timeout);
  }
}

function buildServerRecord(
  region: ServerRegionId,
  probe: { isOnline: boolean; pingMs: number | null }
): RegionalServerStatus {
  return {
    ...SERVER_REGIONS[region],
    isOnline: probe.isOnline,
    pingMs: probe.pingMs,
    quality: classifyPingQuality(probe.pingMs, probe.isOnline),
  };
}

export function useNetworkStatus(pollIntervalMs: number = 6000): NetworkStatusState {
  const [selectedRegion, setSelectedRegion] = useState<ServerRegionId>(() => {
    if (typeof window !== 'undefined') {
      return normalizeServerRegion(localStorage.getItem(SERVER_REGION_STORAGE_KEY));
    }
    return 'eu';
  });

  const initialOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const [servers, setServers] = useState<Record<ServerRegionId, RegionalServerStatus>>(() => ({
    eu: buildServerRecord('eu', { isOnline: initialOnline, pingMs: null }),
    me: buildServerRecord('me', { isOnline: initialOnline, pingMs: null }),
  }));
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const probingRef = useRef(false);

  const measurePing = useCallback(async () => {
    if (probingRef.current) return;
    probingRef.current = true;
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setServers({
          eu: buildServerRecord('eu', { isOnline: false, pingMs: null }),
          me: buildServerRecord('me', { isOnline: false, pingMs: null }),
        });
        return;
      }

      const [euProbe, meProbe] = await Promise.all([
        probeRegionLatency('eu'),
        probeRegionLatency('me'),
      ]);

      setServers({
        eu: buildServerRecord('eu', euProbe),
        me: buildServerRecord('me', meProbe),
      });
      setLastCheckedAt(Date.now());
    } finally {
      probingRef.current = false;
    }
  }, []);

  const handleSelectRegion = useCallback(
    (region: ServerRegionId) => {
      const clean = normalizeServerRegion(region);
      setSelectedRegion(clean);
      try {
        localStorage.setItem(SERVER_REGION_STORAGE_KEY, clean);
      } catch {
        // ignore storage errors
      }
      void measurePing();
    },
    [measurePing]
  );

  useEffect(() => {
    void measurePing();
    const timer = window.setInterval(() => {
      void measurePing();
    }, pollIntervalMs);

    const handleOnline = () => {
      void measurePing();
    };
    const handleOffline = () => {
      setServers({
        eu: buildServerRecord('eu', { isOnline: false, pingMs: null }),
        me: buildServerRecord('me', { isOnline: false, pingMs: null }),
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [measurePing, pollIntervalMs]);

  const activeServer = servers[selectedRegion];

  return {
    isOnline: activeServer.isOnline,
    pingMs: activeServer.pingMs,
    quality: activeServer.quality,
    selectedRegion,
    onSelectRegion: handleSelectRegion,
    servers,
    lastCheckedAt,
    refreshPing: measurePing,
  };
}

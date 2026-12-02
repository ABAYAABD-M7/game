import React, { useEffect, useRef, useState } from 'react';
import { Wifi, WifiOff, Globe, RefreshCw, Check, ChevronDown } from 'lucide-react';
import { Language } from '../locales/translations';
import {
  NetworkQuality,
  RegionalServerStatus,
  SERVER_REGIONS,
  ServerRegionId,
} from '../utils/storeAndDifficulty';
import { sfx } from '../utils/audio';

interface NetworkPingBadgeProps {
  lang: Language;
  theme?: string;
  isOnline: boolean;
  pingMs: number | null;
  quality: NetworkQuality;
  selectedRegion?: ServerRegionId;
  onSelectRegion?: (region: ServerRegionId) => void;
  servers?: Record<ServerRegionId, RegionalServerStatus>;
  compact?: boolean;
  onRefresh?: () => void;
}

export const NetworkPingBadge: React.FC<NetworkPingBadgeProps> = ({
  lang,
  theme = 'dark',
  isOnline,
  pingMs,
  quality,
  selectedRegion = 'eu',
  onSelectRegion,
  servers,
  compact = false,
  onRefresh,
}) => {
  const isAr = lang === 'ar';
  const isLight = theme === 'light';
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [menuOpen]);

  const qualityColors: Record<
    NetworkQuality,
    { icon: string; text: string; bar: string; labelEn: string; labelAr: string }
  > = {
    excellent: {
      icon: 'text-emerald-400',
      text: isLight ? 'text-emerald-700' : 'text-emerald-300',
      bar: 'bg-emerald-400',
      labelEn: 'Wi-Fi Strong',
      labelAr: 'متصل ممتاز',
    },
    good: {
      icon: 'text-amber-400',
      text: isLight ? 'text-amber-700' : 'text-amber-300',
      bar: 'bg-amber-400',
      labelEn: 'Wi-Fi Good',
      labelAr: 'متصل جيد',
    },
    fair: {
      icon: 'text-orange-400',
      text: isLight ? 'text-orange-700' : 'text-orange-300',
      bar: 'bg-orange-400',
      labelEn: 'High Ping',
      labelAr: 'تأخر مرتفع',
    },
    offline: {
      icon: 'text-rose-400',
      text: isLight ? 'text-rose-700' : 'text-rose-300',
      bar: 'bg-rose-500',
      labelEn: 'Offline',
      labelAr: 'منقطع',
    },
  };

  const cfg = qualityColors[quality];
  const activeBars =
    quality === 'excellent' ? 3 : quality === 'good' ? 2 : quality === 'fair' ? 1 : 0;
  const activeMeta = SERVER_REGIONS[selectedRegion];

  const serverList: RegionalServerStatus[] = servers
    ? [servers.eu, servers.me]
    : [
        {
          ...SERVER_REGIONS.eu,
          isOnline,
          pingMs,
          quality,
        },
        {
          ...SERVER_REGIONS.me,
          isOnline,
          pingMs,
          quality,
        },
      ];

  const handleToggleOrRefresh = () => {
    sfx.playClick();
    if (servers || onSelectRegion) {
      setMenuOpen((prev) => !prev);
      onRefresh?.();
    } else {
      onRefresh?.();
    }
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        data-testid="network-ping-indicator"
        aria-expanded={menuOpen}
        onClick={handleToggleOrRefresh}
        title={`${isAr ? activeMeta.nameAr : activeMeta.nameEn} · ${pingMs !== null ? `${pingMs} ms` : '--'}`}
        aria-label={`${isAr ? activeMeta.nameAr : activeMeta.nameEn}, ${pingMs !== null ? `${pingMs} ms` : 'offline'}`}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
          isLight
            ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
            : 'bg-slate-800/80 hover:bg-slate-800 border-slate-700 text-slate-200'
        }`}
      >
        {isOnline ? (
          <Wifi className={`w-3.5 h-3.5 ${cfg.icon}`} />
        ) : (
          <WifiOff className="w-3.5 h-3.5 text-rose-400" />
        )}

        {/* 3-bar Signal Strength Meter */}
        <span className="flex items-end gap-0.5 h-3" aria-hidden="true">
          {[1, 2, 3].map((barIdx) => (
            <span
              key={barIdx}
              className={`w-1 rounded-xs transition-colors ${
                barIdx <= activeBars
                  ? cfg.bar
                  : isLight
                  ? 'bg-slate-300'
                  : 'bg-slate-700'
              }`}
              style={{ height: `${barIdx * 4}px` }}
            />
          ))}
        </span>

        <span
          data-testid="network-server-code"
          className={`px-1 py-0.2 rounded text-[10px] font-black tracking-tight ${
            isLight ? 'bg-slate-200 text-slate-700' : 'bg-slate-700/80 text-cyan-300'
          }`}
        >
          {activeMeta.code}
        </span>

        <span className={`font-mono tabular-nums text-[11px] font-semibold ${cfg.text}`}>
          {isOnline ? (pingMs !== null ? `${pingMs} ms` : isAr ? 'متصل' : 'Online') : isAr ? 'منقطع' : 'Offline'}
        </span>

        {!compact && (
          <span className={`hidden xl:inline text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
            · {isAr ? cfg.labelAr : cfg.labelEn}
          </span>
        )}

        {(servers || onSelectRegion) && (
          <ChevronDown
            className={`w-3 h-3 opacity-70 transition-transform ${menuOpen ? 'rotate-180' : ''}`}
          />
        )}
      </button>

      {menuOpen && (
        <div
          data-testid="network-servers-dropdown"
          className={`absolute ${
            isAr ? 'left-0 sm:right-0 sm:left-auto' : 'right-0'
          } top-full mt-2 w-72 rounded-2xl border p-3 z-50 shadow-2xl space-y-2 ${
            isLight
              ? 'bg-white border-slate-200 text-slate-900'
              : 'bg-slate-900 border-slate-700 text-slate-100'
          }`}
        >
          <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-800/40">
            <div className="flex items-center gap-1.5 text-xs font-black">
              <Globe className="w-3.5 h-3.5 text-cyan-400" />
              <span>{isAr ? 'سيرفرات الشبكة' : 'Network Servers'}</span>
            </div>
            {onRefresh && (
              <button
                type="button"
                data-testid="refresh-servers-ping-btn"
                onClick={() => {
                  sfx.playClick();
                  onRefresh();
                }}
                className="px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-400 text-[10px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                <span>{isAr ? 'فحص' : 'Ping'}</span>
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {serverList.map((srv) => {
              const isSelected = srv.id === selectedRegion;
              const srvCfg = qualityColors[srv.quality];
              return (
                <button
                  key={srv.id}
                  type="button"
                  data-testid={`server-option-${srv.id}`}
                  onClick={() => {
                    sfx.playClick();
                    onSelectRegion?.(srv.id);
                    setMenuOpen(false);
                  }}
                  className={`w-full text-start p-2.5 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer ${
                    isSelected
                      ? 'bg-cyan-500/15 border-cyan-400/60'
                      : isLight
                      ? 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                      : 'bg-slate-950/70 hover:bg-slate-800/80 border-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          srv.isOnline ? 'bg-emerald-400' : 'bg-rose-500'
                        }`}
                      />
                      <span className="text-xs font-black truncate">
                        {isAr ? srv.nameAr : srv.nameEn}
                      </span>
                      <span className="px-1.5 py-0.2 rounded bg-slate-800 text-cyan-300 font-mono text-[10px] font-bold">
                        {srv.code}
                      </span>
                    </div>
                    <div className={`text-[10px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                      {isAr ? srv.locationAr : srv.locationEn}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`font-mono tabular-nums text-[11px] font-bold ${srvCfg.text}`} dir="ltr">
                      {srv.isOnline
                        ? srv.pingMs !== null
                          ? `${srv.pingMs} ms`
                          : 'OK'
                        : isAr
                        ? 'منقطع'
                        : 'Offline'}
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

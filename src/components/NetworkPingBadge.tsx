import React from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { Language } from '../locales/translations';
import { NetworkQuality } from '../utils/storeAndDifficulty';

interface NetworkPingBadgeProps {
  lang: Language;
  theme?: string;
  isOnline: boolean;
  pingMs: number | null;
  quality: NetworkQuality;
  compact?: boolean;
  onRefresh?: () => void;
}

export const NetworkPingBadge: React.FC<NetworkPingBadgeProps> = ({
  lang,
  theme = 'dark',
  isOnline,
  pingMs,
  quality,
  compact = false,
  onRefresh,
}) => {
  const isAr = lang === 'ar';
  const isLight = theme === 'light';

  const qualityColors: Record<NetworkQuality, { icon: string; text: string; bar: string; labelEn: string; labelAr: string }> = {
    excellent: {
      icon: 'text-emerald-400',
      text: isLight ? 'text-emerald-700' : 'text-emerald-300',
      bar: 'bg-emerald-400',
      labelEn: 'Wi-Fi Strong',
      labelAr: 'واي فاي ممتاز',
    },
    good: {
      icon: 'text-amber-400',
      text: isLight ? 'text-amber-700' : 'text-amber-300',
      bar: 'bg-amber-400',
      labelEn: 'Wi-Fi Good',
      labelAr: 'واي فاي جيد',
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
      labelAr: 'غير متصل',
    },
  };

  const cfg = qualityColors[quality];
  const activeBars = quality === 'excellent' ? 3 : quality === 'good' ? 2 : quality === 'fair' ? 1 : 0;

  return (
    <button
      type="button"
      data-testid="network-ping-indicator"
      onClick={onRefresh}
      title={`${isAr ? cfg.labelAr : cfg.labelEn} · ${pingMs !== null ? `${pingMs} ms` : '--'}`}
      aria-label={`${isAr ? cfg.labelAr : cfg.labelEn}, ${pingMs !== null ? `${pingMs} ms` : 'offline'}`}
      className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer whitespace-nowrap shrink-0 ${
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

      <span className={`font-mono tabular-nums text-[11px] font-semibold ${cfg.text}`}>
        {isOnline && pingMs !== null ? `${pingMs} ms` : isAr ? 'منقطع' : 'Offline'}
      </span>

      {!compact && (
        <span className={`hidden xl:inline text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
          · {isAr ? cfg.labelAr : cfg.labelEn}
        </span>
      )}
    </button>
  );
};

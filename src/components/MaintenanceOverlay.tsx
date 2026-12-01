import React from 'react';
import { Wrench, Clock, ShieldAlert } from 'lucide-react';
import { Language } from '../locales/translations';
import { formatCountdownMmSs } from '../utils/storeAndDifficulty';

interface MaintenanceOverlayProps {
  lang: Language;
  remainingSeconds: number;
}

export const MaintenanceOverlay: React.FC<MaintenanceOverlayProps> = ({
  lang,
  remainingSeconds,
}) => {
  const isAr = lang === 'ar';

  return (
    <div
      data-testid="maintenance-lock-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="maintenance-title"
      className="fixed inset-0 z-[100] bg-slate-950/95 backdrop-blur-xl flex items-center justify-center p-4"
    >
      <div className="max-w-lg w-full rounded-3xl border border-amber-500/40 bg-slate-900 p-8 text-center shadow-2xl space-y-6">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
          <Wrench className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-400">
            <ShieldAlert className="w-4 h-4" />
            <span>
              {isAr
                ? 'صيانة يومية مجدولة (01:00 - 01:05 صباحاً بتوقيت UTC)'
                : 'Scheduled Daily Maintenance (01:00 - 01:05 AM UTC)'}
            </span>
          </div>
          <h1 id="maintenance-title" className="text-2xl sm:text-3xl font-black text-white">
            {isAr ? 'البوابة قيد الصيانة اليومية' : 'Portal Under Daily Maintenance'}
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            {isAr
              ? 'نجري الآن تحديثات يومية تلقائية لتحسين جودة الألعاب واستقرار الخوادم. سيتم فتح الوصول تلقائياً بعد انتهاء الدقائق الخمس.'
              : 'We are performing our daily 5-minute maintenance window at 1:00 AM UTC to optimize game servers and save player leaderboards. Access will unlock automatically.'}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
          <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
            <Clock className="w-4 h-4 text-amber-400" />
            <span>{isAr ? 'الوقت المتبقي لعودة الخدمة' : 'Estimated Time Remaining'}</span>
          </div>
          <div
            data-testid="maintenance-countdown"
            className="text-4xl font-black font-mono tabular-nums text-amber-400 tracking-wider"
          >
            {formatCountdownMmSs(remainingSeconds)}
          </div>
        </div>
      </div>
    </div>
  );
};

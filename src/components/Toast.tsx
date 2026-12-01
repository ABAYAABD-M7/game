import React, { useState, useEffect } from 'react';
import { Sparkles, Trophy, Zap, CheckCircle2, Award, X, Share2, Check } from 'lucide-react';
import { translations } from '../locales/translations';
import { sfx } from '../utils/audio';

export interface ToastMessage {
  id: string;
  type: 'score' | 'steal' | 'win' | 'mission' | 'achievement' | 'info';
  titleEn: string;
  titleAr: string;
  descEn?: string;
  descAr?: string;
  points?: number;
  teamName?: string;
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
  lang: 'en' | 'ar';
}

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onDismiss, lang }) => {
  return (
    <div className="fixed top-20 right-4 left-4 sm:left-auto sm:right-6 z-[100] flex flex-col gap-2.5 max-w-sm pointer-events-none">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} lang={lang} />
      ))}
    </div>
  );
};

const ToastItem: React.FC<{
  toast: ToastMessage;
  onDismiss: (id: string) => void;
  lang: 'en' | 'ar';
}> = ({ toast, onDismiss, lang }) => {
  const [copied, setCopied] = useState(false);
  const isArabic = lang === 'ar';
  const t = translations[lang];

  useEffect(() => {
    // Give achievement toasts longer duration (7s) so user has time to view & click share
    const timeoutDuration = toast.type === 'achievement' ? 7000 : 4000;
    const timer = setTimeout(() => {
      onDismiss(toast.id);
    }, timeoutDuration);
    return () => clearTimeout(timer);
  }, [toast.id, toast.type, onDismiss]);

  const handleShareAchievement = async (e: React.MouseEvent) => {
    e.stopPropagation();
    sfx.playClick();
    const title = isArabic ? toast.titleAr : toast.titleEn;
    const desc = isArabic ? toast.descAr : toast.descEn;
    const summary = isArabic
      ? `🏆 إنجاز جديد في بوابة ألعاب إلياس: ${title}${desc ? ` — ${desc}` : ''}`
      : `🏆 Achievement Unlocked in Bawabat Al-A'ab Ilyas: ${title}${desc ? ` — ${desc}` : ''}`;

    let success = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(summary);
        success = true;
      }
    } catch {
      // fallback to execCommand below
    }

    if (!success) {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = summary;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      } catch {
        // ignore
      }
    }

    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const getIcon = () => {
    switch (toast.type) {
      case 'win':
        return <Trophy className="w-6 h-6 text-amber-400" />;
      case 'steal':
        return <Zap className="w-6 h-6 text-orange-400" />;
      case 'mission':
        return <CheckCircle2 className="w-6 h-6 text-emerald-400" />;
      case 'achievement':
        return <Award className="w-6 h-6 text-amber-300" />;
      case 'score':
      default:
        return <Sparkles className="w-6 h-6 text-amber-400" />;
    }
  };

  const getBorderColor = () => {
    switch (toast.type) {
      case 'win':
        return 'border-amber-500/60 bg-slate-900/95 shadow-amber-500/20';
      case 'steal':
        return 'border-orange-500/60 bg-slate-900/95 shadow-orange-500/20';
      case 'mission':
        return 'border-emerald-500/60 bg-slate-900/95 shadow-emerald-500/20';
      case 'achievement':
        return 'border-amber-400/70 bg-slate-900/95 shadow-amber-400/25';
      case 'score':
      default:
        return 'border-amber-500/50 bg-slate-900/95 shadow-amber-500/15';
    }
  };

  return (
    <div
      className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl border shadow-2xl backdrop-blur-xl transition-all transform animate-in slide-in-from-top-4 duration-300 ${getBorderColor()}`}
      role="alert"
    >
      <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700/60 shrink-0">
        {getIcon()}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <h4 className="font-extrabold text-sm text-white truncate">
            {isArabic ? toast.titleAr : toast.titleEn}
          </h4>
          {toast.points !== undefined && (
            <span className="px-2 py-0.5 rounded-full text-xs font-black bg-amber-500/20 text-amber-400 border border-amber-500/30 shrink-0">
              +{toast.points} pts
            </span>
          )}
        </div>
        {(toast.descAr || toast.descEn) && (
          <p className="text-xs text-slate-300 mt-1 leading-snug">
            {isArabic ? toast.descAr : toast.descEn}
          </p>
        )}

        {/* Social Sharing Button for Achievement Notifications */}
        {toast.type === 'achievement' && (
          <div className="mt-2.5 pt-2 border-t border-amber-500/20 flex items-center">
            <button
              type="button"
              data-testid="share-achievement-btn"
              onClick={handleShareAchievement}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow-sm ${
                copied
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 hover:border-amber-400/60'
              }`}
              title={isArabic ? 'مشاركة ملخص الإنجاز ونسخه للحافظة' : 'Copy achievement summary to clipboard'}
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t.toast.copiedToClipboard}</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t.toast.shareAchievement}</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>

      <button
        onClick={() => onDismiss(toast.id)}
        className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition shrink-0"
        aria-label="Dismiss"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

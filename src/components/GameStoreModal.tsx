import React, { useEffect, useState } from 'react';
import {
  X,
  ShoppingBag,
  Lightbulb,
  FastForward,
  Clock,
  Snowflake,
  Zap,
  CheckCircle2,
  Coins,
  Sparkles,
  Shield,
  Repeat,
} from 'lucide-react';
import { Language } from '../locales/translations';
import { sfx } from '../utils/audio';
import {
  POWER_UP_CATALOG,
  PlayerStoreState,
  PowerUpId,
  TURN_STEAL_MAX_USES_24H,
  formatCountdownHhMmSs,
  formatCountdownMmSs,
  getDoublePointsRemainingMs,
  getTurnStealNextResetMs,
  getTurnStealRemainingUses,
} from '../utils/storeAndDifficulty';

interface GameStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  theme?: string;
  storeState: PlayerStoreState;
  onPurchase: (itemId: PowerUpId) => { ok: boolean; error?: string };
  onUseInGame?: (itemId: Exclude<PowerUpId, 'doublePoints'>) => void;
  isInsideGame?: boolean;
}

const POWER_UP_ICONS: Record<PowerUpId, React.ReactNode> = {
  hint: <Lightbulb className="w-5 h-5 text-amber-400" />,
  skip: <FastForward className="w-5 h-5 text-cyan-400" />,
  extraTime: <Clock className="w-5 h-5 text-emerald-400" />,
  freezeTime: <Snowflake className="w-5 h-5 text-sky-300" />,
  shadowShield: <Shield className="w-5 h-5 text-violet-400" />,
  turnSteal: <Repeat className="w-5 h-5 text-amber-400" />,
  doublePoints: <Zap className="w-5 h-5 text-violet-400" />,
};

export const GameStoreModal: React.FC<GameStoreModalProps> = ({
  isOpen,
  onClose,
  lang,
  theme = 'dark',
  storeState,
  onPurchase,
  onUseInGame,
  isInsideGame = false,
}) => {
  const isAr = lang === 'ar';
  const isLight = theme === 'light';
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; ok: boolean } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const doubleRemainingMs = getDoublePointsRemainingMs(storeState, nowMs);
  const doubleActive = doubleRemainingMs > 0;
  const turnStealRemaining = getTurnStealRemainingUses(storeState, nowMs);
  const turnStealResetMs = getTurnStealNextResetMs(storeState, nowMs);

  const handleBuy = (itemId: PowerUpId, title: string) => {
    const res = onPurchase(itemId);
    if (res.ok) {
      sfx.playSuccess();
      setFeedbackMsg({
        ok: true,
        text: isAr ? `تم شراء ${title} بنجاح!` : `Purchased ${title}!`,
      });
    } else {
      sfx.playError();
      setFeedbackMsg({
        ok: false,
        text: isAr
          ? 'نقاطك غير كافية! العب الألعاب لكسب المزيد من النقاط.'
          : res.error || 'Not enough points! Play games to earn more points.',
      });
    }
    window.setTimeout(() => setFeedbackMsg(null), 2600);
  };

  return (
    <div
      data-testid="game-store-modal"
      className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-md"
    >
      <div
        className={`relative w-full max-w-3xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh] ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-slate-900 border-slate-800 text-slate-100'
        }`}
      >
        {/* Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6 border-b ${
            isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950/60'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black">
                {isAr ? 'متجر القدرات والمعززات الموحّد' : 'Unified Power-Up Store'}
              </h2>
              <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                {isAr
                  ? 'متاح داخل الألعاب وخارجها لتعزيز أدائك ومضاعفة نقاطك'
                  : 'Accessible both in-portal and mid-game to boost every run'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              data-testid="store-wallet-balance"
              className={`px-4 py-2 rounded-xl border flex items-center gap-2 font-mono tabular-nums text-sm font-black ${
                isLight
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-amber-500/15 border-amber-500/35 text-amber-300'
              }`}
            >
              <Coins className="w-4 h-4 text-amber-400" />
              <span>{storeState.walletPoints.toLocaleString()}</span>
              <span className="text-xs font-sans font-semibold">{isAr ? 'نقطة' : 'pts'}</span>
            </div>

            <button
              type="button"
              data-testid="close-store-modal-btn"
              onClick={() => {
                sfx.playClick();
                onClose();
              }}
              aria-label={isAr ? 'إغلاق المتجر' : 'Close Store'}
              className={`p-2 rounded-xl border transition ${
                isLight
                  ? 'border-slate-200 hover:bg-slate-200 text-slate-600'
                  : 'border-slate-800 hover:bg-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Active 2x Multiplier Banner */}
        {doubleActive && (
          <div
            data-testid="store-double-active-banner"
            className="px-6 py-2.5 bg-violet-500/15 border-b border-violet-500/30 flex items-center justify-between text-xs font-bold text-violet-300"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-400" />
              <span>
                {isAr
                  ? 'مضاعفة النقاط (×2) مفعّلة حالياً في جميع الألعاب!'
                  : '2x Point Doubler Active Across All Games!'}
              </span>
            </div>
            <span className="font-mono tabular-nums text-violet-200">
              {formatCountdownMmSs(Math.ceil(doubleRemainingMs / 1000))}
            </span>
          </div>
        )}

        {/* Toast Feedback Bar */}
        {feedbackMsg && (
          <div
            className={`px-6 py-2.5 text-xs font-bold flex items-center gap-2 border-b ${
              feedbackMsg.ok
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedbackMsg.text}</span>
          </div>
        )}

        {/* Catalog Grid */}
        <div className="p-5 sm:p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4">
          {POWER_UP_CATALOG.map((item) => {
            const isDouble = item.id === 'doublePoints';
            const isTurnSteal = item.id === 'turnSteal';
            const ownedCount =
              item.id === 'doublePoints'
                ? doubleActive
                  ? 1
                  : 0
                : storeState.inventory[item.id] ?? 0;
            const canAfford = storeState.walletPoints >= item.cost;
            const canUseTurnSteal = !isTurnSteal || turnStealRemaining > 0;

            return (
              <div
                key={item.id}
                data-testid={`store-item-${item.id}`}
                className={`p-4 rounded-2xl border flex flex-col justify-between gap-4 transition ${
                  isDouble ? 'md:col-span-2' : ''
                } ${
                  isLight
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-slate-950/60 border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${
                        isLight
                          ? 'bg-white border-slate-200'
                          : 'bg-slate-900 border-slate-700'
                      }`}
                    >
                      {POWER_UP_ICONS[item.id]}
                    </div>
                    <div>
                      <h3 className="font-bold text-sm sm:text-base">
                        {isAr ? item.titleAr : item.titleEn}
                      </h3>
                      <p className={`text-xs mt-1 leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                        {isAr ? item.descAr : item.descEn}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span>{isAr ? item.badgeAr : item.badgeEn}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums font-semibold text-amber-400">
                          {isDouble
                            ? doubleActive
                              ? isAr
                                ? `متبقي ${formatCountdownMmSs(Math.ceil(doubleRemainingMs / 1000))}`
                                : `${formatCountdownMmSs(Math.ceil(doubleRemainingMs / 1000))} left`
                              : isAr
                              ? 'غير مفعّل'
                              : 'Inactive'
                            : isAr
                            ? `المملوك: ${ownedCount}`
                            : `Owned: ${ownedCount}`}
                        </span>
                        {isTurnSteal && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums font-semibold text-cyan-400" dir="ltr">
                              {turnStealRemaining}/{TURN_STEAL_MAX_USES_24H} (24h)
                              {turnStealRemaining === 0 && turnStealResetMs > 0
                                ? ` · ${formatCountdownHhMmSs(Math.ceil(turnStealResetMs / 1000))}`
                                : ''}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-end shrink-0 font-mono tabular-nums font-black text-sm text-amber-400">
                    {item.cost.toLocaleString()} {isAr ? 'نقطة' : 'pts'}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid={`buy-powerup-${item.id}`}
                    onClick={() => handleBuy(item.id, isAr ? item.titleAr : item.titleEn)}
                    disabled={!canAfford}
                    className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      canAfford
                        ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/15'
                        : isLight
                        ? 'bg-slate-200 text-slate-500'
                        : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    {isDouble && doubleActive
                      ? isAr
                        ? `تمديد +10 دقائق (${item.cost.toLocaleString()} نقطة)`
                        : `Extend +10m (${item.cost.toLocaleString()} pts)`
                      : isAr
                      ? `شراء (${item.cost.toLocaleString()} نقطة)`
                      : `Buy (${item.cost.toLocaleString()} pts)`}
                  </button>

                  {isInsideGame && !isDouble && !isTurnSteal && onUseInGame && ownedCount > 0 && canUseTurnSteal && (
                    <button
                      type="button"
                      data-testid={`store-use-${item.id}`}
                      onClick={() => {
                        onUseInGame(item.id as Exclude<PowerUpId, 'doublePoints'>);
                        onClose();
                      }}
                      className="py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm transition cursor-pointer whitespace-nowrap"
                    >
                      {isAr ? 'استخدام الآن' : 'Use Now'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

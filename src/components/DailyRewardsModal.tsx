import React, { useState } from 'react';
import { Language, translations } from '../locales/translations';
import {
  DAY_FOUR_CUSTOM_FEATURES,
  DayFourCustomFeatureId,
  SEVEN_DAY_REWARDS,
  SevenDayRewardState,
  getDateKey,
  getSevenDayStatus,
} from '../utils/dailyStreak';
import { ARCADE_GAMES_META, ArcadeGameId } from '../utils/arcadeProgress';
import { sfx } from '../utils/audio';
import {
  X,
  Gift,
  Coins,
  FastForward,
  Sparkles,
  Crown,
  CheckCircle2,
  Zap,
  Calendar,
} from 'lucide-react';

interface DailyRewardsModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  theme?: string;
  rewardState: SevenDayRewardState;
  bankedStageSkips: number;
  vipExpiresAt: number;
  onClaimReward: (options?: {
    customFeatureId?: DayFourCustomFeatureId;
    skipGameId?: ArcadeGameId;
  }) => void;
  onApplyBankedSkipToGame?: (gameId: ArcadeGameId, count?: number) => void;
}

export const DailyRewardsModal: React.FC<DailyRewardsModalProps> = ({
  isOpen,
  onClose,
  lang,
  theme = 'dark',
  rewardState,
  bankedStageSkips,
  vipExpiresAt,
  onClaimReward,
  onApplyBankedSkipToGame,
}) => {
  const isAr = lang === 'ar';
  const isLight = theme === 'light';
  const t = translations[lang];

  const [selectedFeatureId, setSelectedFeatureId] = useState<DayFourCustomFeatureId>(
    DAY_FOUR_CUSTOM_FEATURES[0].id
  );
  const [selectedSkipGame, setSelectedSkipGame] = useState<ArcadeGameId>('stealth');

  if (!isOpen) return null;

  const todayKey = getDateKey();
  const status = getSevenDayStatus(rewardState, todayKey);
  const nowMs = Date.now();
  const vipHoursRemaining = vipExpiresAt > nowMs ? Math.ceil((vipExpiresAt - nowMs) / 3600000) : 0;

  const dayIcon = (day: number) => {
    if (day === 1 || day === 3 || day === 5) return <Coins className="w-5 h-5 text-amber-400" />;
    if (day === 2) return <FastForward className="w-5 h-5 text-cyan-400" />;
    if (day === 4) return <Sparkles className="w-5 h-5 text-violet-400" />;
    if (day === 6) return <Crown className="w-5 h-5 text-amber-400" />;
    return <Zap className="w-6 h-6 text-amber-300" />;
  };

  return (
    <div
      data-testid="daily-rewards-modal"
      className="fixed inset-0 z-[70] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`relative w-full max-w-4xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-slate-900 border-slate-800 text-slate-100'
        }`}
      >
        {/* Header */}
        <div
          className={`p-5 sm:p-6 border-b flex flex-wrap items-center justify-between gap-4 ${
            isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950/70'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black flex items-center gap-2">
                <span>{isAr ? 'مكافآت الدخول اليومي (7 أيام)' : '7-Day Daily Login Rewards'}</span>
              </h2>
              <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                {isAr
                  ? `التقدم الحالي: اليوم ${status.claimedDaysInView} من 7 · سجل دخولك يومياً لفتح الجائزة الكبرى`
                  : `Progress: ${status.claimedDaysInView} / 7 Days Claimed · Log in daily for the Day 7 Jackpot`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {vipHoursRemaining > 0 && (
              <span
                dir="ltr"
                className="px-3 py-1.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-300 font-bold text-xs inline-flex items-center gap-1.5"
              >
                <Crown className="w-3.5 h-3.5 text-amber-400" />
                <span>VIP · {vipHoursRemaining}h</span>
              </span>
            )}
            <button
              type="button"
              data-testid="close-daily-rewards-btn"
              onClick={() => {
                sfx.playClick();
                onClose();
              }}
              aria-label={isAr ? 'إغلاق' : 'Close'}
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

        {/* Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* 7-Day Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {SEVEN_DAY_REWARDS.map((tier) => {
              const isClaimed = tier.day <= status.claimedDaysInView;
              const isTodayTarget = status.canClaimToday && tier.day === status.nextClaimDay;
              const isDay7 = tier.day === 7;

              return (
                <div
                  key={tier.day}
                  data-testid={`daily-reward-day-${tier.day}`}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition ${
                    isDay7 ? 'sm:col-span-2' : ''
                  } ${
                    isClaimed
                      ? 'bg-emerald-500/10 border-emerald-500/40'
                      : isTodayTarget
                      ? 'bg-gradient-to-br from-amber-500/20 via-amber-500/10 to-orange-500/10 border-amber-400 shadow-lg shadow-amber-500/15'
                      : isLight
                      ? 'bg-slate-50 border-slate-200 opacity-85'
                      : 'bg-slate-950/70 border-slate-800 opacity-85'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-xl bg-slate-900/90 border border-slate-700/80 flex items-center justify-center shrink-0">
                        {dayIcon(tier.day)}
                      </div>
                      <div>
                        <div className="text-[11px] font-black uppercase tracking-wider text-amber-400">
                          {isAr ? `اليوم ${tier.day}` : `DAY ${tier.day}`}
                        </div>
                        <div className="text-sm font-black leading-tight mt-0.5">
                          {isAr ? tier.descAr : tier.descEn}
                        </div>
                      </div>
                    </div>

                    {isClaimed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    ) : isTodayTarget ? (
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-400 text-slate-950">
                        {isAr ? 'اليوم' : 'Ready'}
                      </span>
                    ) : (
                      <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                  </div>

                  {/* Interactive Day 2 Game Picker if Today is Day 2 */}
                  {isTodayTarget && tier.day === 2 && (
                    <div className="pt-2 border-t border-amber-500/25">
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">
                        {isAr ? 'اختر اللعبة لتخطي مرحلتين فيها:' : 'Choose game for +2 stage skips:'}
                      </label>
                      <select
                        data-testid="day2-skip-game-select"
                        value={selectedSkipGame}
                        onChange={(e) => setSelectedSkipGame(e.target.value as ArcadeGameId)}
                        className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-400"
                      >
                        {ARCADE_GAMES_META.map((m) => (
                          <option key={m.id} value={m.id}>
                            {t.games[m.id]?.title || m.id}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Claim Button on Today's Target (unless Day 4 needs picker below) */}
                  {isTodayTarget && tier.day !== 4 && (
                    <button
                      type="button"
                      data-testid={`claim-daily-day-${tier.day}-btn`}
                      onClick={() => {
                        sfx.playSuccess();
                        onClaimReward(tier.day === 2 ? { skipGameId: selectedSkipGame } : undefined);
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition cursor-pointer"
                    >
                      {isAr ? 'استلام المكافأة الآن' : 'Claim Reward'}
                    </button>
                  )}

                  {isClaimed && (
                    <div className="text-[11px] font-bold text-emerald-400">
                      {isAr ? 'تم الاستلام' : 'Claimed'}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Day 4 Interactive Custom Feature Selection Panel (visible when Day 4 is claimable today) */}
          {status.canClaimToday && status.nextClaimDay === 4 && (
            <div
              data-testid="day4-custom-feature-panel"
              className="p-5 rounded-2xl border border-violet-500/40 bg-violet-500/10 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-black text-violet-300 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-violet-400" />
                    <span>
                      {isAr
                        ? 'مكافأة اليوم 4: اختر ميزتك المخصصة'
                        : 'Day 4 Reward: Select Your Custom Feature'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {isAr
                      ? 'اختر إحدى الميزات الحصرية التالية لتفعيلها على حسابك فوراً:'
                      : 'Choose one custom perk to unlock permanently or boost your inventory:'}
                  </p>
                </div>

                <button
                  type="button"
                  data-testid="claim-daily-day-4-btn"
                  onClick={() => {
                    sfx.playSuccess();
                    onClaimReward({ customFeatureId: selectedFeatureId });
                  }}
                  className="px-5 py-2.5 rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-black text-xs transition cursor-pointer"
                >
                  {isAr ? 'تأكيد واستلام الميزة المختارة' : 'Confirm & Claim Selected Feature'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DAY_FOUR_CUSTOM_FEATURES.map((feat) => {
                  const selected = selectedFeatureId === feat.id;
                  return (
                    <button
                      key={feat.id}
                      type="button"
                      data-testid={`custom-feature-opt-${feat.id}`}
                      onClick={() => {
                        sfx.playClick();
                        setSelectedFeatureId(feat.id);
                      }}
                      className={`p-3.5 rounded-xl border text-start transition cursor-pointer ${
                        selected
                          ? 'bg-violet-500/25 border-violet-400 text-white'
                          : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="font-black text-xs sm:text-sm">
                        {isAr ? feat.titleAr : feat.titleEn}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        {isAr ? feat.descAr : feat.descEn}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Banked Stage Skips Redeemer (if player holds unused stage skips) */}
          {bankedStageSkips > 0 && onApplyBankedSkipToGame && (
            <div
              data-testid="banked-stage-skips-panel"
              className="p-4 rounded-2xl border border-cyan-500/35 bg-cyan-500/10 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="text-xs">
                <div className="font-black text-cyan-300">
                  {isAr
                    ? `تخطي المراحل المتاح: ${bankedStageSkips} مرحلة`
                    : `Available Stage Skips: ${bankedStageSkips} Stage(s)`}
                </div>
                <div className="text-slate-400 mt-0.5">
                  {isAr
                    ? 'استخدم تخطي المراحل لفتح مرحلتين إضافيتين فوراً في اللعبة المختارة.'
                    : 'Redeem skips now to advance unlocked stages in any selected game.'}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedSkipGame}
                  onChange={(e) => setSelectedSkipGame(e.target.value as ArcadeGameId)}
                  className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                >
                  {ARCADE_GAMES_META.map((m) => (
                    <option key={m.id} value={m.id}>
                      {t.games[m.id]?.title || m.id}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  data-testid="redeem-banked-skips-btn"
                  onClick={() => {
                    sfx.playSuccess();
                    onApplyBankedSkipToGame(selectedSkipGame, Math.min(2, bankedStageSkips));
                  }}
                  className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs transition cursor-pointer"
                >
                  {isAr
                    ? `تخطي ${Math.min(2, bankedStageSkips)} مرحلة`
                    : `Skip ${Math.min(2, bankedStageSkips)} Stage(s)`}
                </button>
              </div>
            </div>
          )}

          {status.alreadyClaimedToday && (
            <div className="px-4 py-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-300 text-xs font-bold flex items-center justify-between">
              <span>
                {isAr
                  ? 'لقد استلمت مكافأة اليوم! عد غداً لمواصلة التقدم نحو مكافأة اليوم 7.'
                  : "Today's reward has been claimed! Return tomorrow for the next day in the 7-day cycle."}
              </span>
              <span className="font-mono tabular-nums" dir="ltr">
                {status.claimedDaysInView} / 7
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

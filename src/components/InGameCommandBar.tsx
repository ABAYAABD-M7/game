import React, { useState } from 'react';
import {
  ShoppingBag,
  Lightbulb,
  FastForward,
  Clock,
  Snowflake,
  Shield,
  Zap,
  Coins,
  Gauge,
  Layers,
  Lock,
  CheckCircle2,
  Sparkles,
  X,
} from 'lucide-react';
import { Language } from '../locales/translations';
import { sfx } from '../utils/audio';
import {
  DIFFICULTY_CONFIGS,
  DifficultyLevel,
  PlayerStoreState,
  PowerUpId,
  formatCountdownMmSs,
} from '../utils/storeAndDifficulty';
import {
  MAX_GAME_LEVEL,
  canAccessStage,
  getStageBasePoints,
  getStageTier,
} from '../utils/stageProgression';
import { NetworkPingBadge } from './NetworkPingBadge';
import { NetworkQuality, RegionalServerStatus, ServerRegionId } from '../utils/storeAndDifficulty';

interface InGameCommandBarProps {
  lang: Language;
  theme?: string;
  difficulty: DifficultyLevel;
  onChangeDifficulty: (diff: DifficultyLevel) => void;
  storeState: PlayerStoreState;
  doubleRemainingSeconds: number;
  freezeRemainingSeconds: number;
  onUsePowerUp: (itemId: Exclude<PowerUpId, 'doublePoints'>) => void;
  onOpenStore: () => void;
  activeGameId?: string | null;
  currentLevel?: number;
  unlockedLevel?: number;
  gameXp?: number;
  gameLevel?: number;
  onSelectStage?: (level: number) => void;
  onUseStageSkips?: () => void;
  network: {
    isOnline: boolean;
    pingMs: number | null;
    quality: NetworkQuality;
    selectedRegion?: ServerRegionId;
    onSelectRegion?: (region: ServerRegionId) => void;
    servers?: Record<ServerRegionId, RegionalServerStatus>;
    refreshPing: () => void;
  };
}

export const InGameCommandBar: React.FC<InGameCommandBarProps> = ({
  lang,
  theme = 'dark',
  difficulty,
  onChangeDifficulty,
  storeState,
  doubleRemainingSeconds,
  freezeRemainingSeconds,
  onUsePowerUp,
  onOpenStore,
  activeGameId,
  currentLevel = 1,
  unlockedLevel = 1,
  gameXp = 0,
  gameLevel = 1,
  onSelectStage,
  onUseStageSkips,
  network,
}) => {
  const isAr = lang === 'ar';
  const isLight = theme === 'light';
  const [showStageModal, setShowStageModal] = useState(false);

  const stagePts = getStageBasePoints(currentLevel);
  const stageTier = getStageTier(currentLevel);

  const powerButtons: Array<{
    id: Exclude<PowerUpId, 'doublePoints' | 'turnSteal'>;
    labelEn: string;
    labelAr: string;
    icon: React.ReactNode;
    count: number;
  }> = [
    {
      id: 'hint',
      labelEn: 'Hint',
      labelAr: 'تلميح',
      icon: <Lightbulb className="w-3.5 h-3.5 text-amber-400" />,
      count: storeState.inventory.hint,
    },
    {
      id: 'skip',
      labelEn: 'Skip',
      labelAr: 'تخطي',
      icon: <FastForward className="w-3.5 h-3.5 text-cyan-400" />,
      count: storeState.inventory.skip,
    },
    {
      id: 'extraTime',
      labelEn: '+15s',
      labelAr: '+15ث',
      icon: <Clock className="w-3.5 h-3.5 text-emerald-400" />,
      count: storeState.inventory.extraTime,
    },
    {
      id: 'freezeTime',
      labelEn: 'Freeze',
      labelAr: 'تجميد',
      icon: <Snowflake className="w-3.5 h-3.5 text-sky-300" />,
      count: storeState.inventory.freezeTime,
    },
    ...(activeGameId === 'stealth'
      ? [
          {
            id: 'shadowShield' as const,
            labelEn: 'Shield 3s',
            labelAr: 'درع 3ث',
            icon: <Shield className="w-3.5 h-3.5 text-violet-400" />,
            count: storeState.inventory.shadowShield ?? 0,
          },
        ]
      : []),
  ];

  const renderStageRange = (start: number, end: number) => {
    const items: number[] = [];
    for (let i = start; i <= end; i++) items.push(i);
    return (
      <div className="grid grid-cols-5 sm:grid-cols-10 gap-2" dir="ltr">
        {items.map((lvl) => {
          const unlocked = canAccessStage(unlockedLevel, lvl);
          const completed = lvl < unlockedLevel;
          const active = lvl === currentLevel;
          return (
            <button
              key={lvl}
              type="button"
              data-testid={`stage-btn-${lvl}`}
              data-locked={unlocked ? 'false' : 'true'}
              disabled={!unlocked}
              aria-disabled={!unlocked}
              title={
                unlocked
                  ? isAr
                    ? `المرحلة ${lvl} (${getStageBasePoints(lvl)} نقطة)`
                    : `Level ${lvl} (${getStageBasePoints(lvl)} pts)`
                  : isAr
                  ? `مغلقة — أكمل المرحلة ${lvl - 1} أولاً`
                  : `Locked — Beat Level ${lvl - 1} first`
              }
              onClick={() => {
                if (!unlocked || !onSelectStage) return;
                sfx.playClick();
                onSelectStage(lvl);
                setShowStageModal(false);
              }}
              className={`h-10 rounded-xl border text-xs font-black flex items-center justify-center gap-1 transition ${
                active
                  ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow-lg'
                  : !unlocked
                  ? isLight
                    ? 'bg-slate-100 border-slate-200 text-slate-400 opacity-55 cursor-not-allowed'
                    : 'bg-slate-950/70 border-slate-800/80 text-slate-600 opacity-55 cursor-not-allowed'
                  : completed
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25 cursor-pointer'
                  : isLight
                  ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100 cursor-pointer'
                  : 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25 cursor-pointer'
              }`}
            >
              <span>{lvl}</span>
              {!unlocked ? (
                <Lock className="w-3 h-3 opacity-80" />
              ) : completed ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : null}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <>
      <div
        data-testid="ingame-command-bar"
        className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-1"
      >
        <div
          className={`rounded-2xl border px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 shadow-md ${
            isLight
              ? 'bg-white border-slate-200 text-slate-800'
              : 'bg-slate-900/90 border-slate-800 text-slate-100'
          }`}
        >
          {/* 100-Level Stage Trigger, Private Game XP & Difficulty Selector */}
          <div className="flex flex-wrap items-center gap-2">
            {onSelectStage && (
              <button
                type="button"
                data-testid="open-stage-selector-btn"
                onClick={() => {
                  sfx.playClick();
                  setShowStageModal(true);
                }}
                className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  stageTier === 'challenging'
                    ? 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-500/40 text-rose-300'
                    : 'bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-500/40 text-cyan-300'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span data-testid="active-stage-label" className="tabular-nums">
                  {isAr ? `المرحلة ${currentLevel}/${MAX_GAME_LEVEL}` : `Lv ${currentLevel}/${MAX_GAME_LEVEL}`}
                </span>
                <span className="opacity-85 font-mono text-[11px]" dir="ltr">
                  · +{stagePts} {isAr ? 'ن' : 'pts'}
                </span>
              </button>
            )}

            <span
              data-testid="ingame-private-xp"
              dir="ltr"
              title={isAr ? 'نقاط الخبرة الخاصة بهذه اللعبة' : 'Private XP for this game'}
              className="px-2.5 py-1.5 rounded-xl border bg-violet-500/15 border-violet-500/35 text-violet-300 text-xs font-black flex items-center gap-1.5 tabular-nums whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-violet-400" />
              <span>XP Lv {gameLevel}/100</span>
              <span className="opacity-80 text-[11px]">· {gameXp.toLocaleString()}</span>
            </span>

            <div className="flex items-center gap-1.5">
              <span className={`text-xs font-semibold flex items-center gap-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                <Gauge className="w-3.5 h-3.5 text-cyan-400" />
                <span className="hidden sm:inline">{isAr ? 'الصعوبة:' : 'Diff:'}</span>
              </span>
              <div
                role="group"
                aria-label={isAr ? 'مستوى الصعوبة' : 'Difficulty Level'}
                className={`inline-flex p-0.5 rounded-xl border ${
                  isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'
                }`}
              >
                {(['easy', 'medium', 'challenging'] as DifficultyLevel[]).map((level) => {
                  const active = difficulty === level;
                  const cfg = DIFFICULTY_CONFIGS[level];
                  return (
                    <button
                      key={level}
                      type="button"
                      data-testid={`difficulty-btn-${level}`}
                      onClick={() => {
                        sfx.playClick();
                        onChangeDifficulty(level);
                      }}
                      title={isAr ? cfg.descAr : cfg.descEn}
                      className={`px-2 py-1 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                        active
                          ? level === 'challenging'
                            ? 'bg-rose-500 text-white shadow-sm'
                            : level === 'medium'
                            ? 'bg-amber-500 text-slate-950 shadow-sm'
                            : 'bg-emerald-500 text-slate-950 shadow-sm'
                          : isLight
                          ? 'text-slate-600 hover:text-slate-900'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {isAr ? cfg.labelAr : cfg.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Active Power-Up Triggers */}
          <div className="flex flex-wrap items-center gap-1.5">
            {powerButtons.map((btn) => (
              <button
                key={btn.id}
                type="button"
                data-testid={`ingame-use-${btn.id}`}
                onClick={() => {
                  if (btn.count > 0) {
                    onUsePowerUp(btn.id);
                  } else {
                    sfx.playClick();
                    onOpenStore();
                  }
                }}
                title={
                  btn.count > 0
                    ? `${isAr ? btn.labelAr : btn.labelEn} (${btn.count})`
                    : isAr
                    ? 'افتح المتجر للشراء'
                    : 'Open store to purchase'
                }
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  btn.count > 0
                    ? isLight
                      ? 'bg-slate-100 hover:bg-amber-50 border-slate-300 text-slate-800'
                      : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-100'
                    : isLight
                    ? 'bg-slate-50 border-slate-200 text-slate-400'
                    : 'bg-slate-950/60 border-slate-800 text-slate-500'
                }`}
              >
                {btn.icon}
                <span>{isAr ? btn.labelAr : btn.labelEn}</span>
                <span className="font-mono tabular-nums text-[11px] opacity-80">({btn.count})</span>
              </button>
            ))}

            {freezeRemainingSeconds > 0 && (
              <span
                data-testid="ingame-freeze-badge"
                className="px-2.5 py-1 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-300 font-mono tabular-nums text-xs font-bold flex items-center gap-1"
              >
                <Snowflake className="w-3.5 h-3.5" />
                {freezeRemainingSeconds}s
              </span>
            )}

            {doubleRemainingSeconds > 0 && (
              <span
                data-testid="ingame-double-badge"
                className="px-2.5 py-1 rounded-xl bg-violet-500/20 border border-violet-400/40 text-violet-300 font-mono tabular-nums text-xs font-bold flex items-center gap-1"
              >
                <Zap className="w-3.5 h-3.5" />
                2x · {formatCountdownMmSs(doubleRemainingSeconds)}
              </span>
            )}
          </div>

          {/* Store Trigger, Balance & Wi-Fi/Ping */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="ingame-open-store-btn"
              onClick={() => {
                sfx.playClick();
                onOpenStore();
              }}
              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{isAr ? 'المتجر' : 'Store'}</span>
              <span className="font-mono tabular-nums opacity-85 flex items-center gap-0.5">
                · <Coins className="w-3 h-3 inline" /> {storeState.walletPoints.toLocaleString()}
              </span>
            </button>

            <NetworkPingBadge
              lang={lang}
              theme={theme}
              isOnline={network.isOnline}
              pingMs={network.pingMs}
              quality={network.quality}
              selectedRegion={network.selectedRegion}
              onSelectRegion={network.onSelectRegion}
              servers={network.servers}
              compact
              onRefresh={network.refreshPing}
            />
          </div>
        </div>
      </div>

      {/* 100-Stage Selector Modal */}
      {showStageModal && onSelectStage && (
        <div
          data-testid="stage-selector-modal"
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            className={`w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl border p-6 shadow-2xl ${
              isLight
                ? 'bg-white border-slate-200 text-slate-900'
                : 'bg-slate-900 border-slate-800 text-slate-100'
            }`}
          >
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="text-lg sm:text-xl font-black flex items-center gap-2">
                  <Layers className="w-5 h-5 text-cyan-400" />
                  <span>{isAr ? `مراحل اللعبة الـ ${MAX_GAME_LEVEL}` : `${MAX_GAME_LEVEL} Progressive Stages`}</span>
                </h3>
                <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  {isAr
                    ? `المراحل المفتوحة: ${unlockedLevel} / ${MAX_GAME_LEVEL} · لا يمكنك تجربة أي مرحلة حتى تتجاوز السابقة`
                    : `Unlocked: ${unlockedLevel} / ${MAX_GAME_LEVEL} · Stages remain locked until you reach them`}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowStageModal(false)}
                className={`p-2 rounded-xl border transition ${
                  isLight ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(storeState.stageSkips ?? 0) > 0 && onUseStageSkips && unlockedLevel < MAX_GAME_LEVEL && (
              <div className="mb-4 p-3.5 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <div className="font-black text-emerald-400">
                    {isAr
                      ? `لديك ${storeState.stageSkips} تخطي مراحل متاح!`
                      : `You have ${storeState.stageSkips} Stage Skip(s) available!`}
                  </div>
                  <div className="text-slate-400 mt-0.5">
                    {isAr
                      ? 'تخطى المرحلة الحالية وافتح المرحلة التالية فوراً.'
                      : 'Advance and unlock the next stage immediately.'}
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="use-stage-skip-btn"
                  onClick={() => {
                    sfx.playSuccess();
                    onUseStageSkips();
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  <span>{isAr ? 'استخدام تخطي مرحلة' : 'Use 1 Stage Skip'}</span>
                </button>
              </div>
            )}

            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black text-emerald-400">
                    {isAr ? 'المستويات 1 – 25 · المرحلة السهلة والمتدرجة' : 'Levels 1 – 25 · Easy & Escalating Tier'}
                  </span>
                  <span className="text-xs font-extrabold text-amber-400 tabular-nums">
                    {isAr ? '25 نقطة / مرحلة' : '25 pts / level'}
                  </span>
                </div>
                {renderStageRange(1, 25)}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black text-amber-400">
                    {isAr ? 'المستويات 26 – 50 · المرحلة المتقدمة' : 'Levels 26 – 50 · Advanced Challenger Tier'}
                  </span>
                  <span className="text-xs font-extrabold text-amber-400 tabular-nums">
                    {isAr ? '50 نقطة / مرحلة' : '50 pts / level'}
                  </span>
                </div>
                {renderStageRange(26, 50)}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black text-orange-400">
                    {isAr ? 'المستويات 51 – 75 · مرحلة النخبة' : 'Levels 51 – 75 · Elite Master Tier'}
                  </span>
                  <span className="text-xs font-extrabold text-amber-400 tabular-nums">
                    {isAr ? '50 نقطة / مرحلة' : '50 pts / level'}
                  </span>
                </div>
                {renderStageRange(51, 75)}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black text-rose-400">
                    {isAr ? 'المستويات 76 – 100 · القمة الأسطورية' : 'Levels 76 – 100 · Sovereign Legend Tier'}
                  </span>
                  <span className="text-xs font-extrabold text-amber-400 tabular-nums">
                    {isAr ? '50 نقطة / مرحلة' : '50 pts / level'}
                  </span>
                </div>
                {renderStageRange(76, 100)}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

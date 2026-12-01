import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../locales/translations';
import { sfx } from '../utils/audio';
import { DIFFICULTY_CONFIGS, GamePowerUpProps } from '../utils/storeAndDifficulty';
import {
  MAX_GAME_LEVEL,
  calculateStageRewardPoints,
  getStageDifficultyParams,
} from '../utils/stageProgression';
import { Zap, Play, RotateCcw, Trophy, Crosshair, Timer, ArrowRight } from 'lucide-react';

interface NeonReflexProps extends GamePowerUpProps {
  lang: Language;
  theme?: string;
  bestScore: number;
  onRecordScore: (score: number, won: boolean) => void;
}

interface TargetSpot {
  id: number;
  xPct: number;
  yPct: number;
  kind: 'core' | 'bonus';
  spawnedAt: number;
}

export const NeonReflex: React.FC<NeonReflexProps> = ({
  lang,
  theme,
  bestScore,
  onRecordScore,
  difficulty = 'medium',
  scoreMultiplier = 1,
  isTimeFrozen = false,
  hintTick = 0,
  skipTick = 0,
  extraTimeTick = 0,
  currentLevel = 1,
  onSelectStage,
}) => {
  const isAr = lang === 'ar';
  const isLight = theme === 'light';
  const diffCfg = DIFFICULTY_CONFIGS[difficulty];
  const stageParams = getStageDifficultyParams(currentLevel);
  const stageReward = calculateStageRewardPoints(currentLevel, scoreMultiplier);
  const targetHitsGoal = Math.min(24, 4 + Math.floor((currentLevel - 1) / 3));
  const baseDuration = Math.max(
    10,
    Math.round((26 - (currentLevel - 1) * 0.24) * diffCfg.timeMultiplier)
  );

  const [phase, setPhase] = useState<'title' | 'playing' | 'gameover'>('title');
  const [stageWon, setStageWon] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number>(baseDuration);
  const [score, setScore] = useState<number>(0);
  const [hits, setHits] = useState<number>(0);
  const [misses, setMisses] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [lastReactionMs, setLastReactionMs] = useState<number | null>(null);
  const [bestReactionMs, setBestReactionMs] = useState<number | null>(null);
  const [target, setTarget] = useState<TargetSpot | null>(null);

  const hitsRef = useRef(0);
  const reportedRef = useRef(false);

  const spawnTarget = (nextId: number, forceBonus = false): TargetSpot => {
    const isBonus = forceBonus || (nextId > 0 && nextId % 5 === 0);
    return {
      id: nextId,
      xPct: 12 + Math.random() * 76,
      yPct: 14 + Math.random() * 70,
      kind: isBonus ? 'bonus' : 'core',
      spawnedAt: performance.now(),
    };
  };

  const startGame = () => {
    sfx.playClick();
    hitsRef.current = 0;
    reportedRef.current = false;
    setStageWon(false);
    setScore(0);
    setHits(0);
    setMisses(0);
    setCombo(0);
    setLastReactionMs(null);
    setBestReactionMs(null);
    setTimeLeft(baseDuration);
    setTarget(spawnTarget(1));
    setPhase('playing');
  };

  useEffect(() => {
    hitsRef.current = 0;
    reportedRef.current = false;
    setStageWon(false);
    setHits(0);
    setMisses(0);
    setCombo(0);
    setScore(0);
    setTimeLeft(baseDuration);
    setPhase('title');
  }, [currentLevel, baseDuration]);

  // Extra time (+15s)
  useEffect(() => {
    if (extraTimeTick > 0 && phase === 'playing') {
      setTimeLeft((prev) => prev + 15);
    }
  }, [extraTimeTick, phase]);

  // Hint: Upgrade active target to golden bonus centered
  useEffect(() => {
    if (hintTick > 0 && phase === 'playing' && target) {
      setTarget({ ...target, kind: 'bonus', xPct: 50, yPct: 50 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintTick]);

  const completeStage = (won: boolean) => {
    setStageWon(won);
    setPhase('gameover');
    if (!reportedRef.current) {
      reportedRef.current = true;
      const earned = won ? stageReward : 0;
      setScore(earned);
      onRecordScore(earned, won);
    }
  };

  // Skip: Auto-score toward goal
  useEffect(() => {
    if (skipTick > 0 && phase === 'playing' && target) {
      const nextHits = hitsRef.current + 2;
      hitsRef.current = nextHits;
      setHits(nextHits);
      setCombo((c) => c + 1);
      if (nextHits >= targetHitsGoal) {
        sfx.playSuccess();
        completeStage(true);
      } else {
        setTarget(spawnTarget(target.id + 1));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipTick]);

  useEffect(() => {
    if (phase !== 'playing' || isTimeFrozen) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          completeStage(hitsRef.current >= targetHitsGoal);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, isTimeFrozen, targetHitsGoal, stageReward]);

  const handleHitTarget = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (phase !== 'playing' || !target) return;

    const reaction = Math.max(80, Math.round(performance.now() - target.spawnedAt));
    const nextHits = hitsRef.current + 1;
    hitsRef.current = nextHits;

    sfx.playSuccess();
    setHits(nextHits);
    setCombo((c) => c + 1);
    setLastReactionMs(reaction);
    setBestReactionMs((prev) => (prev === null ? reaction : Math.min(prev, reaction)));

    if (nextHits >= targetHitsGoal) {
      completeStage(true);
    } else {
      setTarget(spawnTarget(target.id + 1));
    }
  };

  const handleArenaMiss = () => {
    if (phase !== 'playing') return;
    sfx.playError();
    setMisses((m) => m + 1);
    setCombo(0);
  };

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-950/90 border-cyan-500/30 text-slate-100';

  const accuracy = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 100;
  // Target size shrinks progressively with stage level (74px down to 40px) + difficulty
  const rawSizePx = Math.round(
    (74 - stageParams.progressT * 28) *
      (difficulty === 'easy' ? 1.15 : difficulty === 'challenging' ? 0.85 : 1)
  );
  const clampedTargetPx = Math.max(38, Math.min(84, rawSizePx));

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className={`rounded-3xl border p-6 sm:p-8 shadow-2xl ${cardBg}`}>
        {/* Header HUD */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black">
                {isAr ? 'وميض ردة الفعل النيوني' : 'Neon Reflex Dash'}
              </h2>
              <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {isAr
                  ? `المرحلة ${currentLevel}/${MAX_GAME_LEVEL} · الهدف: ${targetHitsGoal} إصابة · مكافأة الفوز: +${stageReward} نقطة`
                  : `Stage ${currentLevel}/${MAX_GAME_LEVEL} · Goal: ${targetHitsGoal} hits · Win Reward: +${stageReward} pts`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap" dir="ltr">
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <span className="text-slate-400 me-1.5">GOAL:</span>
              <span className="text-emerald-400" data-testid="reflex-goal">{hits}/{targetHitsGoal}</span>
            </div>
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <span className="text-slate-400 me-1.5">{isAr ? 'الأفضل' : 'BEST'}:</span>
              <span className="text-amber-400">{Math.max(bestScore, score)}</span>
            </div>
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums flex items-center gap-1.5 ${isTimeFrozen ? 'bg-sky-500/20 border-sky-400 text-sky-300' : timeLeft <= 5 && phase === 'playing' ? 'bg-rose-500/20 border-rose-500/50 text-rose-400' : isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <Timer className="w-3.5 h-3.5" />
              <span>{timeLeft}s</span>
            </div>
          </div>
        </div>

        {/* Sub-metrics strip */}
        <div className="grid grid-cols-3 gap-3 mb-5 text-center" dir="ltr">
          <div className={`rounded-2xl border py-2.5 px-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/80 border-slate-800'}`}>
            <div className="text-[11px] text-slate-400 font-semibold">{isAr ? 'السلسلة' : 'Combo'}</div>
            <div className="text-lg font-black text-emerald-400 tabular-nums">{combo}x</div>
          </div>
          <div className={`rounded-2xl border py-2.5 px-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/80 border-slate-800'}`}>
            <div className="text-[11px] text-slate-400 font-semibold">{isAr ? 'سرعة الاستجابة' : 'Reaction'}</div>
            <div className="text-lg font-black text-cyan-400 tabular-nums">
              {lastReactionMs !== null ? `${lastReactionMs} ms` : '—'}
            </div>
          </div>
          <div className={`rounded-2xl border py-2.5 px-3 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/80 border-slate-800'}`}>
            <div className="text-[11px] text-slate-400 font-semibold">{isAr ? 'الدقة' : 'Accuracy'}</div>
            <div className="text-lg font-black text-amber-400 tabular-nums">{accuracy}%</div>
          </div>
        </div>

        {/* Interactive Arena */}
        <div
          data-testid="reflex-arena"
          onClick={handleArenaMiss}
          className={`relative w-full h-80 sm:h-96 rounded-3xl border overflow-hidden select-none cursor-crosshair ${
            isLight
              ? 'bg-gradient-to-br from-slate-100 to-cyan-50 border-slate-300'
              : 'bg-gradient-to-br from-slate-900 via-slate-950 to-cyan-950/30 border-slate-800'
          }`}
        >
          {phase === 'title' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center z-10">
              <Crosshair className="w-14 h-14 text-cyan-400 mb-3" />
              <h3 className="text-xl sm:text-2xl font-black mb-2">
                {isAr ? `المرحلة ${currentLevel}: اختبر سرعة البديهة` : `Stage ${currentLevel}: Reflex Test`}
              </h3>
              <p className={`text-xs sm:text-sm max-w-md mb-6 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                {isAr
                  ? `أصب ${targetHitsGoal} أهداف خلال ${baseDuration} ثانية للفوز بالمرحلة والحصول على +${stageReward} نقطة.`
                  : `Hit ${targetHitsGoal} targets within ${baseDuration}s to clear Stage ${currentLevel} for +${stageReward} pts.`}
              </p>
              <button
                type="button"
                data-start="true"
                onClick={(e) => {
                  e.stopPropagation();
                  startGame();
                }}
                className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-black text-sm shadow-xl flex items-center gap-2 transition"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>{isAr ? `ابدأ المرحلة ${currentLevel}` : `Start Stage ${currentLevel}`}</span>
              </button>
            </div>
          )}

          {phase === 'playing' && target && (
            <button
              type="button"
              data-testid="reflex-target"
              onClick={handleHitTarget}
              style={{
                left: `${target.xPct}%`,
                top: `${target.yPct}%`,
                width: `${clampedTargetPx}px`,
                height: `${clampedTargetPx}px`,
                transform: 'translate(-50%, -50%)',
              }}
              aria-label={target.kind === 'bonus' ? 'Bonus target' : 'Reflex target'}
              className={`absolute rounded-full border-2 flex items-center justify-center shadow-2xl transition-transform active:scale-90 cursor-pointer ${
                target.kind === 'bonus'
                  ? 'bg-amber-400/25 border-amber-400 text-amber-300 shadow-amber-500/40'
                  : 'bg-cyan-400/25 border-cyan-400 text-cyan-300 shadow-cyan-500/40'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full ${
                  target.kind === 'bonus' ? 'bg-amber-400' : 'bg-cyan-400'
                }`}
              />
            </button>
          )}

          {phase === 'gameover' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center z-10 bg-slate-950/90 text-white">
              <Trophy className={`w-12 h-12 mb-3 ${stageWon ? 'text-emerald-400' : 'text-rose-400'}`} />
              <h3 className="text-2xl font-black mb-1">
                {stageWon
                  ? isAr
                    ? `اكتملت المرحلة ${currentLevel}! (+${stageReward} نقطة)`
                    : `Stage ${currentLevel} Cleared! (+${stageReward} pts)`
                  : isAr
                  ? 'انتهى الوقت قبل بلوغ الهدف!'
                  : 'Time Up — Stage Incomplete'}
              </h3>
              <p className="text-sm text-slate-300 mb-5" dir="ltr">
                {hits}/{targetHitsGoal} hits · {bestReactionMs ? `${bestReactionMs} ms best` : `${accuracy}% acc`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {stageWon && currentLevel < MAX_GAME_LEVEL && onSelectStage && (
                  <button
                    type="button"
                    data-testid="next-stage-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectStage(currentLevel + 1);
                    }}
                    className="px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm flex items-center gap-2 transition"
                  >
                    <span>{isAr ? `المرحلة ${currentLevel + 1}` : `Next Stage (${currentLevel + 1})`}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  data-start="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    startGame();
                  }}
                  className="px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm flex items-center gap-2 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{isAr ? 'أعد المحاولة' : 'Replay Stage'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

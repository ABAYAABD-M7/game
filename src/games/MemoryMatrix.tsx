import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../locales/translations';
import { sfx } from '../utils/audio';
import { DIFFICULTY_CONFIGS, GamePowerUpProps } from '../utils/storeAndDifficulty';
import {
  MAX_GAME_LEVEL,
  calculateStageRewardPoints,
} from '../utils/stageProgression';
import { Grid, Play, RotateCcw, Trophy, ArrowRight } from 'lucide-react';

interface MemoryMatrixProps extends GamePowerUpProps {
  lang: Language;
  theme?: string;
  bestScore: number;
  onRecordScore: (score: number, won: boolean) => void;
}

export const MemoryMatrix: React.FC<MemoryMatrixProps> = ({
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
  const stageReward = calculateStageRewardPoints(currentLevel, scoreMultiplier);
  const gridSize = currentLevel >= 31 ? 5 : currentLevel >= 13 ? 4 : 3;
  const targetCount = Math.min(16, gridSize * gridSize - 2, 2 + Math.floor((currentLevel - 1) / 6));

  const [phase, setPhase] = useState<'title' | 'showing' | 'input' | 'gameover'>('title');
  const [stageWon, setStageWon] = useState(false);
  const [score, setScore] = useState(0);
  const [pattern, setPattern] = useState<number[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [wrongTile, setWrongTile] = useState<number | null>(null);
  const [hintTile, setHintTile] = useState<number | null>(null);

  const timeoutRef = useRef<number | null>(null);
  const reportedRef = useRef(false);

  const clearTimer = () => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  useEffect(() => () => clearTimer(), []);

  useEffect(() => {
    clearTimer();
    reportedRef.current = false;
    setStageWon(false);
    setPattern([]);
    setSelected([]);
    setWrongTile(null);
    setHintTile(null);
    setPhase('title');
  }, [currentLevel]);

  const startGame = () => {
    sfx.playClick();
    clearTimer();
    reportedRef.current = false;
    const totalCells = gridSize * gridSize;
    const indices = Array.from({ length: totalCells }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    const chosen = indices.slice(0, targetCount);

    setStageWon(false);
    setPattern(chosen);
    setSelected([]);
    setWrongTile(null);
    setHintTile(null);
    setPhase('showing');

    const baseShowMs = Math.max(680, 1850 - (currentLevel - 1) * 22);
    const showMs = Math.round(baseShowMs * diffCfg.timeMultiplier + (isTimeFrozen ? 1200 : 0));
    timeoutRef.current = window.setTimeout(() => {
      setPhase('input');
    }, showMs);
  };

  // Hint: reveal one remaining unpicked tile
  useEffect(() => {
    if (hintTick > 0 && phase === 'input') {
      const remaining = pattern.filter((idx) => !selected.includes(idx));
      if (remaining.length > 0) {
        setHintTile(remaining[0]);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintTick]);

  // Extra time: briefly re-flash the full pattern for 1.2s
  useEffect(() => {
    if (extraTimeTick > 0 && phase === 'input') {
      clearTimer();
      setPhase('showing');
      timeoutRef.current = window.setTimeout(() => setPhase('input'), 1200);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extraTimeTick]);

  const finishStage = (won: boolean) => {
    clearTimer();
    setStageWon(won);
    setPhase('gameover');
    if (!reportedRef.current) {
      reportedRef.current = true;
      const earned = won ? stageReward : 0;
      setScore(earned);
      onRecordScore(earned, won);
    }
  };

  // Skip: complete current stage immediately
  useEffect(() => {
    if (skipTick > 0 && (phase === 'showing' || phase === 'input')) {
      sfx.playSuccess();
      setSelected(pattern);
      finishStage(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipTick]);

  const handleTileClick = (idx: number) => {
    if (phase !== 'input') return;
    if (selected.includes(idx)) return;

    if (pattern.includes(idx)) {
      sfx.playClick();
      if (hintTile === idx) setHintTile(null);
      const nextSelected = [...selected, idx];
      setSelected(nextSelected);

      if (nextSelected.length === pattern.length) {
        sfx.playSuccess();
        finishStage(true);
      }
    } else {
      sfx.playError();
      setWrongTile(idx);
      finishStage(false);
    }
  };

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-950/90 border-amber-500/30 text-slate-100';

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className={`rounded-3xl border p-6 sm:p-8 shadow-2xl ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Grid className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black">
                {isAr ? 'مصفوفة الذاكرة النيونية' : 'Neon Memory Matrix'}
              </h2>
              <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {isAr
                  ? `المرحلة ${currentLevel}/${MAX_GAME_LEVEL} · شبكة ${gridSize}×${gridSize} · ${targetCount} مربعات · +${stageReward} نقطة`
                  : `Stage ${currentLevel}/${MAX_GAME_LEVEL} · ${gridSize}×${gridSize} grid · ${targetCount} cells · +${stageReward} pts`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5" dir="ltr">
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <span className="text-slate-400 me-1.5">{isAr ? 'الأفضل' : 'BEST'}:</span>
              <span className="text-amber-400">{Math.max(bestScore, score)}</span>
            </div>
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              Lv {currentLevel} ({gridSize}×{gridSize})
            </div>
          </div>
        </div>

        {/* Status banner */}
        <div className="text-center mb-5 min-h-[28px]">
          {phase === 'showing' && (
            <span className="text-sm font-bold text-amber-400">
              {isAr ? 'ركّز واحفظ النمط المضيء...' : 'Memorize the glowing tiles...'}
            </span>
          )}
          {phase === 'input' && (
            <span className="text-sm font-bold text-cyan-400">
              {isAr
                ? `اختر المربعات (${selected.length} / ${pattern.length})`
                : `Recall tiles (${selected.length} / ${pattern.length})`}
            </span>
          )}
        </div>

        {phase === 'title' ? (
          <div className="py-14 text-center flex flex-col items-center">
            <p className={`text-sm max-w-md mb-6 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              {isAr
                ? `تضم هذه المرحلة ${targetCount} مربعات مضيئة على شبكة ${gridSize}×${gridSize}. أعد تحديدها بدقة لكسب +${stageReward} نقطة.`
                : `Memorize ${targetCount} illuminated cells on a ${gridSize}×${gridSize} grid to earn +${stageReward} pts.`}
            </p>
            <button
              type="button"
              data-start="true"
              onClick={startGame}
              className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm shadow-xl flex items-center gap-2 transition"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>{isAr ? `ابدأ المرحلة ${currentLevel}` : `Start Stage ${currentLevel}`}</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <div
              className="grid gap-2.5 sm:gap-3 w-full max-w-sm mx-auto"
              style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: gridSize * gridSize }, (_, idx) => {
                const isTarget = pattern.includes(idx);
                const isLit =
                  (phase === 'showing' && isTarget) ||
                  selected.includes(idx) ||
                  (phase === 'gameover' && isTarget);
                const isWrong = wrongTile === idx;
                const isHinted = hintTile === idx && !selected.includes(idx);

                return (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`memory-tile-${idx}`}
                    onClick={() => handleTileClick(idx)}
                    disabled={phase !== 'input'}
                    className={`aspect-square rounded-2xl border-2 transition-all duration-150 ${
                      isWrong
                        ? 'bg-rose-500 border-rose-300 shadow-lg shadow-rose-500/40'
                        : isLit
                        ? 'bg-cyan-400 border-cyan-200 shadow-lg shadow-cyan-500/40 scale-[0.98]'
                        : isHinted
                        ? 'bg-emerald-500/35 border-emerald-400 ring-2 ring-emerald-400'
                        : isLight
                        ? 'bg-slate-100 border-slate-300 hover:border-cyan-400'
                        : 'bg-slate-900 border-slate-800 hover:border-cyan-500/60'
                    }`}
                    aria-label={`Tile ${idx + 1}`}
                  />
                );
              })}
            </div>

            {phase === 'gameover' && (
              <div className="mt-6 text-center">
                <div className={`inline-flex items-center gap-2 font-black text-lg mb-4 ${stageWon ? 'text-emerald-400' : 'text-rose-400'}`}>
                  <Trophy className="w-5 h-5" />
                  <span>
                    {stageWon
                      ? isAr
                        ? `اجتزت المرحلة ${currentLevel}! (+${stageReward} نقطة)`
                        : `Stage ${currentLevel} Cleared! (+${stageReward} pts)`
                      : isAr
                      ? 'اختيار خاطئ! حاول مجدداً'
                      : 'Wrong tile! Try again'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {stageWon && currentLevel < MAX_GAME_LEVEL && onSelectStage && (
                    <button
                      type="button"
                      data-testid="next-stage-btn"
                      onClick={() => onSelectStage(currentLevel + 1)}
                      className="px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm inline-flex items-center gap-2 transition"
                    >
                      <span>{isAr ? `المرحلة ${currentLevel + 1}` : `Next Stage (${currentLevel + 1})`}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    data-start="true"
                    onClick={startGame}
                    className="px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm inline-flex items-center gap-2 transition"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{isAr ? 'أعد المحاولة' : 'Replay Stage'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../locales/translations';
import { sfx } from '../utils/audio';
import { Grid, Play, RotateCcw, Trophy } from 'lucide-react';

interface MemoryMatrixProps {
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
}) => {
  const isAr = lang === 'ar';
  const isLight = theme === 'light';

  const [phase, setPhase] = useState<'title' | 'showing' | 'input' | 'gameover'>('title');
  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);
  const [gridSize, setGridSize] = useState(3);
  const [pattern, setPattern] = useState<number[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [wrongTile, setWrongTile] = useState<number | null>(null);

  const timeoutRef = useRef<number | null>(null);
  const reportedRef = useRef(false);

  const clearTimer = () => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  useEffect(() => () => clearTimer(), []);

  const setupRound = (nextRound: number) => {
    clearTimer();
    const nextSize = nextRound >= 6 ? 5 : nextRound >= 3 ? 4 : 3;
    const totalCells = nextSize * nextSize;
    const targetCount = Math.min(totalCells - 2, 2 + nextRound);

    const indices = Array.from({ length: totalCells }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    const chosen = indices.slice(0, targetCount);

    setRound(nextRound);
    setGridSize(nextSize);
    setPattern(chosen);
    setSelected([]);
    setWrongTile(null);
    setPhase('showing');

    timeoutRef.current = window.setTimeout(() => {
      setPhase('input');
    }, Math.max(950, 1750 - nextRound * 65));
  };

  const startGame = () => {
    sfx.playClick();
    reportedRef.current = false;
    setScore(0);
    setupRound(1);
  };

  const handleTileClick = (idx: number) => {
    if (phase !== 'input') return;
    if (selected.includes(idx)) return;

    if (pattern.includes(idx)) {
      sfx.playClick();
      const nextSelected = [...selected, idx];
      setSelected(nextSelected);

      if (nextSelected.length === pattern.length) {
        sfx.playSuccess();
        const roundPoints = 120 + round * 60 + gridSize * 20;
        const nextScore = score + roundPoints;
        setScore(nextScore);

        timeoutRef.current = window.setTimeout(() => {
          setupRound(round + 1);
        }, 550);
      }
    } else {
      sfx.playError();
      setWrongTile(idx);
      setPhase('gameover');
      if (!reportedRef.current) {
        reportedRef.current = true;
        onRecordScore(score, round >= 3);
      }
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
                  ? 'احفظ مواقع المربعات المضيئة ثم أعد تحديدها بدقة'
                  : 'Memorize the illuminated neon cells and recall the full pattern'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5" dir="ltr">
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <span className="text-slate-400 me-1.5">{isAr ? 'الأفضل' : 'BEST'}:</span>
              <span className="text-amber-400">{Math.max(bestScore, score)}</span>
            </div>
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <span className="text-slate-400 me-1.5">{isAr ? 'النقاط' : 'SCORE'}:</span>
              <span className="text-emerald-400">{score}</span>
            </div>
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              R{round} ({gridSize}×{gridSize})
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
                ? 'تبدأ المصفوفة بحجم 3×3 وتتوسع إلى 4×4 ثم 5×5 مع تقدم الجولات.'
                : 'Starts at 3×3 and expands to 4×4 and 5×5 grids as your memory streak climbs.'}
            </p>
            <button
              type="button"
              data-start="true"
              onClick={startGame}
              className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm shadow-xl flex items-center gap-2 transition"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>{isAr ? 'ابدأ الاختبار' : 'Start Memory Matrix'}</span>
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
                <div className="inline-flex items-center gap-2 text-amber-400 font-black text-lg mb-3">
                  <Trophy className="w-5 h-5" />
                  <span>
                    {isAr
                      ? `وصلت إلى الجولة ${round} (${score} نقطة)`
                      : `Reached Round ${round} (${score} pts)`}
                  </span>
                </div>
                <div>
                  <button
                    type="button"
                    data-start="true"
                    onClick={startGame}
                    className="px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm inline-flex items-center gap-2 transition"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{isAr ? 'العب مرة أخرى' : 'Play Again'}</span>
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

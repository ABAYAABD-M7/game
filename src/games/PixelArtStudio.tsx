import React, { useEffect, useMemo, useState } from 'react';
import { Language } from '../locales/translations';
import {
  PIXEL_ART_LEVELS,
  calculatePixelArtAccuracy,
  createEmptyPixelGrid,
  floodFillPixelGrid,
} from '../utils/pixelArtLevels';
import { getArcadeProgress, savePixelArtDraft } from '../utils/arcadeProgress';
import { DIFFICULTY_CONFIGS, GamePowerUpProps } from '../utils/storeAndDifficulty';
import {
  MAX_GAME_LEVEL,
  calculateStageRewardPoints,
  clampStageLevel,
} from '../utils/stageProgression';
import { sfx } from '../utils/audio';
import {
  Palette,
  PaintBucket,
  Eraser,
  Pencil,
  Eye,
  EyeOff,
  RotateCcw,
  Download,
  CheckCircle2,
  Sparkles,
  Lock,
  ArrowRight,
} from 'lucide-react';

interface PixelArtStudioProps extends GamePowerUpProps {
  lang: Language;
  theme?: string;
  currentUser: string | null;
  bestScore: number;
  onRecordScore: (score: number, won: boolean, meta?: { completedPixelLevel?: number }) => void;
}

export const PixelArtStudio: React.FC<PixelArtStudioProps> = ({
  lang,
  theme,
  currentUser,
  bestScore,
  onRecordScore,
  difficulty = 'medium',
  scoreMultiplier = 1,
  hintTick = 0,
  skipTick = 0,
  currentLevel = 1,
  unlockedLevel = 1,
  onSelectStage,
}) => {
  const isAr = lang === 'ar';
  const isLight = theme === 'light';
  const diffCfg = DIFFICULTY_CONFIGS[difficulty];
  const maxUnlocked = clampStageLevel(unlockedLevel);

  const initialProgress = useMemo(() => getArcadeProgress(currentUser), [currentUser]);
  const [completedLevels, setCompletedLevels] = useState<number[]>(
    initialProgress.pixelCompletedLevels
  );
  const [activeLevelNum, setActiveLevelNum] = useState<number>(() =>
    Math.min(clampStageLevel(currentLevel), maxUnlocked)
  );
  const level = PIXEL_ART_LEVELS[activeLevelNum - 1] ?? PIXEL_ART_LEVELS[0];
  const stageReward = calculateStageRewardPoints(level.level, scoreMultiplier);

  const [grid, setGrid] = useState<number[][]>(() => {
    const draft = initialProgress.pixelArtDrafts[activeLevelNum];
    if (draft && draft.length === level.size) return draft;
    return createEmptyPixelGrid(level.size);
  });

  const [selectedColorIdx, setSelectedColorIdx] = useState<number>(1);
  const [tool, setTool] = useState<'paint' | 'fill' | 'erase'>('paint');
  const [showGhostGuide, setShowGhostGuide] = useState<boolean>(difficulty !== 'challenging');
  const [isDrawing, setIsDrawing] = useState<boolean>(false);
  const [justCompleted, setJustCompleted] = useState<boolean>(false);

  useEffect(() => {
    if (difficulty === 'easy') setShowGhostGuide(true);
    if (difficulty === 'challenging') setShowGhostGuide(false);
  }, [difficulty]);

  useEffect(() => {
    const safeLvl = Math.min(clampStageLevel(currentLevel), maxUnlocked);
    if (safeLvl !== activeLevelNum) {
      const targetLvl = PIXEL_ART_LEVELS[safeLvl - 1] ?? PIXEL_ART_LEVELS[0];
      const progress = getArcadeProgress(currentUser);
      const saved = progress.pixelArtDrafts[safeLvl];
      setActiveLevelNum(safeLvl);
      setGrid(
        saved && saved.length === targetLvl.size
          ? saved
          : createEmptyPixelGrid(targetLvl.size)
      );
      setSelectedColorIdx(1);
      setTool('paint');
      setJustCompleted(false);
    }
  }, [currentLevel, maxUnlocked, activeLevelNum, currentUser]);

  const accuracy = useMemo(
    () => calculatePixelArtAccuracy(grid, level.target),
    [grid, level.target]
  );

  const selectLevel = (lvlNum: number) => {
    if (lvlNum > maxUnlocked) {
      onSelectStage?.(lvlNum);
      return;
    }
    sfx.playClick();
    onSelectStage?.(lvlNum);
    const targetLvl = PIXEL_ART_LEVELS[lvlNum - 1] ?? PIXEL_ART_LEVELS[0];
    const progress = getArcadeProgress(currentUser);
    const saved = progress.pixelArtDrafts[lvlNum];
    setActiveLevelNum(lvlNum);
    setGrid(
      saved && saved.length === targetLvl.size
        ? saved
        : createEmptyPixelGrid(targetLvl.size)
    );
    setSelectedColorIdx(1);
    setTool('paint');
    setJustCompleted(false);
  };

  const commitGrid = (nextGrid: number[][]) => {
    setGrid(nextGrid);
    savePixelArtDraft(currentUser, level.level, nextGrid);
    const stats = calculatePixelArtAccuracy(nextGrid, level.target);
    if (stats.isComplete && !justCompleted) {
      setJustCompleted(true);
      sfx.playSuccess();
      const updatedCompleted = completedLevels.includes(level.level)
        ? completedLevels
        : [...completedLevels, level.level].sort((a, b) => a - b);
      setCompletedLevels(updatedCompleted);
      onRecordScore(stageReward, true, { completedPixelLevel: level.level });
    }
  };

  // Store Smart Hint: auto-fill up to 6 missing target pixels
  React.useEffect(() => {
    if (hintTick <= 0) return;
    let remaining = 6;
    const next = grid.map((row, r) =>
      row.map((cell, c) => {
        if (remaining > 0 && level.target[r][c] !== 0 && cell !== level.target[r][c]) {
          remaining--;
          return level.target[r][c];
        }
        return cell;
      })
    );
    commitGrid(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintTick]);

  // Store Skip: complete current level artwork cleanly
  React.useEffect(() => {
    if (skipTick <= 0) return;
    const solved = level.target.map((row) => [...row]);
    commitGrid(solved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipTick]);

  const applyCellAction = (r: number, c: number) => {
    const colorToUse = tool === 'erase' ? 0 : selectedColorIdx;
    if (tool === 'fill') {
      const filled = floodFillPixelGrid(grid, r, c, colorToUse);
      sfx.playClick();
      commitGrid(filled);
      return;
    }

    if (grid[r]?.[c] === colorToUse) return;
    const next = grid.map((row, ri) =>
      ri === r ? row.map((cell, ci) => (ci === c ? colorToUse : cell)) : row
    );
    commitGrid(next);
  };

  const handleClear = () => {
    sfx.playClick();
    setJustCompleted(false);
    commitGrid(createEmptyPixelGrid(level.size));
  };

  const handleAutoSnapDemo = () => {
    // Helpful "Template Trace" button that fills 1 subtle missing pixel as a hint
    for (let r = 0; r < level.size; r++) {
      for (let c = 0; c < level.size; c++) {
        if (level.target[r][c] !== 0 && grid[r][c] !== level.target[r][c]) {
          sfx.playClick();
          const next = grid.map((row, ri) =>
            ri === r
              ? row.map((cell, ci) => (ci === c ? level.target[r][c] : cell))
              : row
          );
          commitGrid(next);
          return;
        }
      }
    }
  };

  const handleExportPng = () => {
    sfx.playClick();
    const scale = 32;
    const out = document.createElement('canvas');
    out.width = level.size * scale;
    out.height = level.size * scale;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    for (let r = 0; r < level.size; r++) {
      for (let c = 0; c < level.size; c++) {
        const idx = grid[r][c];
        if (idx > 0 && level.palette[idx]) {
          ctx.fillStyle = level.palette[idx];
          ctx.fillRect(c * scale, r * scale, scale, scale);
        }
      }
    }
    const link = document.createElement('a');
    link.download = `oasis-pixel-level-${level.level}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
  };

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-950/90 border-violet-500/30 text-slate-100';

  return (
    <div
      className="max-w-6xl mx-auto px-4 py-8"
      onMouseUp={() => setIsDrawing(false)}
      onMouseLeave={() => setIsDrawing(false)}
    >
      <div className={`rounded-3xl border p-6 sm:p-8 shadow-2xl ${cardBg}`}>
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-violet-500/15 border border-violet-500/40 flex items-center justify-center text-violet-400">
              <Palette className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black">
                {isAr ? `استوديو فن البكسل (${MAX_GAME_LEVEL} مستوى)` : `${MAX_GAME_LEVEL}-Level Pixel Art Studio`}
              </h2>
              <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {isAr
                  ? `${diffCfg.labelAr} · المرحلة ${level.level}/${MAX_GAME_LEVEL} · مكافأة الفوز: +${stageReward} نقطة`
                  : `${diffCfg.labelEn} · Level ${level.level}/${MAX_GAME_LEVEL} · Win Reward: +${stageReward} pts`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap" dir="ltr">
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              LEVELS: <span className="text-emerald-400" data-testid="pixel-levels-completed">{completedLevels.length} / {MAX_GAME_LEVEL}</span>
            </div>
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              BEST: <span className="text-amber-400">{bestScore}</span>
            </div>
          </div>
        </div>

        {/* 50-Level Sequential Selector Strip */}
        <div className="mb-6">
          <div className="text-xs font-bold text-slate-400 mb-2">
            {isAr ? `اختر المستوى المتاح (1 إلى ${MAX_GAME_LEVEL}) — تُفتح المراحل بالتسلسل` : `Select Unlocked Level (1–${MAX_GAME_LEVEL}) — Sequential Progression`}
          </div>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 max-h-48 overflow-y-auto pe-1" dir="ltr">
            {PIXEL_ART_LEVELS.map((lvl) => {
              const done = completedLevels.includes(lvl.level);
              const isActive = lvl.level === activeLevelNum;
              const isLocked = lvl.level > maxUnlocked;
              return (
                <button
                  key={lvl.level}
                  type="button"
                  disabled={isLocked}
                  data-locked={isLocked ? 'true' : 'false'}
                  data-testid={`pixel-level-btn-${lvl.level}`}
                  onClick={() => selectLevel(lvl.level)}
                  className={`py-2 px-2 rounded-xl border text-xs font-black flex items-center justify-center gap-1 transition ${
                    isLocked
                      ? isLight
                        ? 'bg-slate-100/60 border-slate-200 text-slate-400 cursor-not-allowed opacity-55'
                        : 'bg-slate-950/60 border-slate-800/70 text-slate-600 cursor-not-allowed opacity-55'
                      : isActive
                      ? 'bg-violet-500 text-white border-violet-300 shadow-lg'
                      : done
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25'
                      : isLight
                      ? 'bg-slate-100 border-slate-200 text-slate-700 hover:border-violet-400'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-violet-500/60'
                  }`}
                >
                  <span>{lvl.level}</span>
                  {isLocked ? <Lock className="w-3 h-3" /> : done && <CheckCircle2 className="w-3 h-3" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Workspace: Canvas + Reference & Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Pixel Grid */}
          <div className="lg:col-span-7 flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-violet-400">
                  {isAr ? `المستوى ${level.level}` : `Level ${level.level}`} · {level.size}×{level.size}
                </span>
                <h3 className="text-lg font-black">
                  {isAr ? level.titleAr : level.titleEn}
                </h3>
              </div>
              <div className="text-end" dir="ltr">
                <div className="text-xs text-slate-400 font-semibold">{isAr ? 'التطابق' : 'Match'}</div>
                <div
                  data-testid="pixel-match-pct"
                  className={`text-xl font-black tabular-nums ${
                    accuracy.isComplete ? 'text-emerald-400' : 'text-cyan-400'
                  }`}
                >
                  {accuracy.matchPct}%
                </div>
              </div>
            </div>

            {/* Grid Surface */}
            <div
              dir="ltr"
              className={`w-full max-w-md aspect-square p-2 rounded-2xl border select-none touch-none ${
                isLight ? 'bg-slate-100 border-slate-300' : 'bg-slate-900 border-slate-800'
              }`}
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${level.size}, minmax(0, 1fr))`,
                gap: '2px',
              }}
            >
              {grid.map((row, r) =>
                row.map((val, c) => {
                  const targetVal = level.target[r][c];
                  const fillColor = val > 0 ? level.palette[val] : undefined;
                  const ghostColor =
                    showGhostGuide && val === 0 && targetVal > 0
                      ? level.palette[targetVal]
                      : undefined;

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      data-testid={`pixel-cell-${r}-${c}`}
                      onMouseDown={() => {
                        setIsDrawing(true);
                        applyCellAction(r, c);
                      }}
                      onMouseEnter={() => {
                        if (isDrawing && tool !== 'fill') applyCellAction(r, c);
                      }}
                      style={{
                        backgroundColor: fillColor || (isLight ? '#ffffff' : '#0f172a'),
                      }}
                      aria-label={`Row ${r + 1} Column ${c + 1}`}
                      className={`relative w-full h-full rounded-[3px] border transition-colors ${
                        isLight ? 'border-slate-200' : 'border-slate-800/80'
                      }`}
                    >
                      {ghostColor && (
                        <span
                          style={{ backgroundColor: ghostColor }}
                          className="absolute inset-1 rounded-[2px] opacity-25 pointer-events-none"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {accuracy.isComplete && (
              <div className="mt-4 w-full max-w-md p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-between gap-3">
                <span className="text-sm font-black">
                  {isAr ? `عمل متقن! (+${stageReward} نقطة)` : `Masterpiece! Level Complete (+${stageReward} pts)`}
                </span>
                {level.level < MAX_GAME_LEVEL && (
                  <button
                    type="button"
                    data-testid="next-stage-btn"
                    onClick={() => selectLevel(level.level + 1)}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs hover:bg-emerald-400 inline-flex items-center gap-1 transition"
                  >
                    <span>{isAr ? `المستوى ${level.level + 1}` : `Next Level (${level.level + 1})`}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right Toolbox & Reference Preview */}
          <div className="lg:col-span-5 space-y-4">
            {/* Color Palette */}
            <div className={`p-4 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <div className="text-xs font-bold text-slate-400 mb-2.5">
                {isAr ? 'لوحة الألوان' : 'Color Palette'}
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {level.palette.slice(1).map((hex, i) => {
                  const colorIndex = i + 1;
                  const active = selectedColorIdx === colorIndex && tool !== 'erase';
                  return (
                    <button
                      key={hex + colorIndex}
                      type="button"
                      onClick={() => {
                        sfx.playClick();
                        setSelectedColorIdx(colorIndex);
                        if (tool === 'erase') setTool('paint');
                      }}
                      style={{ backgroundColor: hex }}
                      aria-label={`Color ${colorIndex}`}
                      className={`w-10 h-10 rounded-xl border-2 transition ${
                        active
                          ? 'border-white scale-110 shadow-lg ring-2 ring-violet-400'
                          : 'border-slate-600/50 hover:scale-105'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Tools */}
            <div className={`p-4 rounded-2xl border ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <div className="text-xs font-bold text-slate-400 mb-2.5">
                {isAr ? 'أدوات الرسم' : 'Studio Tools'}
              </div>
              <div className="grid grid-cols-3 gap-2 mb-3">
                <button
                  type="button"
                  onClick={() => { sfx.playClick(); setTool('paint'); }}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                    tool === 'paint'
                      ? 'bg-violet-500 text-white border-violet-400'
                      : isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-800'
                  }`}
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{isAr ? 'قلم' : 'Draw'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => { sfx.playClick(); setTool('fill'); }}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                    tool === 'fill'
                      ? 'bg-violet-500 text-white border-violet-400'
                      : isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-800'
                  }`}
                >
                  <PaintBucket className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تعبئة' : 'Fill'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => { sfx.playClick(); setTool('erase'); }}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                    tool === 'erase'
                      ? 'bg-rose-500 text-white border-rose-400'
                      : isLight ? 'bg-white border-slate-300' : 'bg-slate-950 border-slate-800'
                  }`}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>{isAr ? 'ممحاة' : 'Erase'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => { sfx.playClick(); setShowGhostGuide((v) => !v); }}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                    isLight ? 'bg-white border-slate-300 hover:bg-slate-100' : 'bg-slate-950 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  {showGhostGuide ? <Eye className="w-3.5 h-3.5 text-cyan-400" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                  <span>{isAr ? 'دليل الشبح' : 'Ghost Guide'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleAutoSnapDemo}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                    isLight ? 'bg-white border-slate-300 hover:bg-slate-100' : 'bg-slate-950 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isAr ? 'تلميح بكسل' : 'Hint Pixel'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                    isLight ? 'bg-white border-slate-300 hover:bg-slate-100' : 'bg-slate-950 border-slate-800 hover:bg-slate-800'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5 text-rose-400" />
                  <span>{isAr ? 'مسح' : 'Clear'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPng}
                  className="py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حفظ PNG' : 'Export PNG'}</span>
                </button>
              </div>
            </div>

            {/* Target Blueprint Preview */}
            <div className={`p-4 rounded-2xl border flex items-center justify-between gap-4 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <div>
                <div className="text-xs font-bold text-slate-400 mb-1">
                  {isAr ? 'النموذج المطلوب' : 'Target Blueprint'}
                </div>
                <p className="text-xs text-slate-400">
                  {accuracy.matchedPaintCells} / {accuracy.totalPaintCells}{' '}
                  {isAr ? 'بكسل مطابق' : 'pixels matched'}
                </p>
              </div>
              <div
                dir="ltr"
                className="w-24 h-24 p-1 rounded-xl bg-slate-950 border border-slate-800 shrink-0"
                style={{
                  display: 'grid',
                  gridTemplateColumns: `repeat(${level.size}, minmax(0, 1fr))`,
                  gap: '1px',
                }}
              >
                {level.target.flatMap((row, r) =>
                  row.map((val, c) => (
                    <div
                      key={`ref-${r}-${c}`}
                      style={{
                        backgroundColor: val > 0 ? level.palette[val] : '#0f172a',
                      }}
                      className="w-full h-full rounded-[1px]"
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

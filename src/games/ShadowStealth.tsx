import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Language } from '../locales/translations';
import { sfx } from '../utils/audio';
import { DIFFICULTY_CONFIGS, GamePowerUpProps } from '../utils/storeAndDifficulty';
import {
  MAX_GAME_LEVEL,
  calculateStageRewardPoints,
  clampStageLevel,
  getStageDifficultyParams,
} from '../utils/stageProgression';
import { Eye, Play, RotateCcw, Trophy, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';

interface ShadowStealthProps extends GamePowerUpProps {
  lang: Language;
  theme?: string;
  bestScore: number;
  onRecordScore: (score: number, won: boolean) => void;
}

interface Guard {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  dx: number;
  dy: number;
  phase: number;
  angle: number;
}

function buildStealthLayout(level: number) {
  const lv = clampStageLevel(level);
  const coreCount = lv <= 10 ? 2 : lv <= 25 ? 3 : lv <= 40 ? 4 : 5;
  const guardCount = lv <= 8 ? 2 : lv <= 22 ? 3 : lv <= 38 ? 4 : 5;

  const coreSpots = [
    { x: 210, y: 72 },
    { x: 400, y: 265 },
    { x: 540, y: 80 },
    { x: 280, y: 215 },
    { x: 510, y: 245 },
  ];
  const cores = coreSpots.slice(0, coreCount).map((c, idx) => ({
    x: Math.max(85, Math.min(620, c.x + ((lv * (idx + 3) * 11) % 36) - 18)),
    y: Math.max(45, Math.min(285, c.y + ((lv * (idx + 5) * 13) % 30) - 15)),
    taken: false,
  }));

  const guardSpots: Guard[] = [
    { x: 200, y: 180, baseX: 200, baseY: 180, dx: 0, dy: 75, phase: 0, angle: 0 },
    { x: 380, y: 120, baseX: 380, baseY: 120, dx: 85, dy: 0, phase: 1.5, angle: Math.PI / 2 },
    { x: 540, y: 205, baseX: 540, baseY: 205, dx: 0, dy: 75, phase: 3.1, angle: Math.PI },
    { x: 270, y: 95, baseX: 270, baseY: 95, dx: 65, dy: 0, phase: 0.9, angle: 0.4 },
    { x: 465, y: 125, baseX: 465, baseY: 125, dx: 55, dy: 50, phase: 2.2, angle: 2.1 },
  ];

  return {
    cores,
    guards: guardSpots.slice(0, guardCount).map((g, i) => ({
      ...g,
      phase: g.phase + (lv * 0.25 + i * 0.15),
    })),
  };
}

export const ShadowStealth: React.FC<ShadowStealthProps> = ({
  lang,
  theme,
  bestScore,
  onRecordScore,
  difficulty = 'medium',
  scoreMultiplier = 1,
  isTimeFrozen = false,
  hintTick = 0,
  skipTick = 0,
  currentLevel = 1,
  onSelectStage,
}) => {
  const isAr = lang === 'ar';
  const isLight = theme === 'light';
  const diffCfg = DIFFICULTY_CONFIGS[difficulty];
  const stageParams = getStageDifficultyParams(currentLevel);
  const stageReward = calculateStageRewardPoints(currentLevel, scoreMultiplier);
  const baseCone = 80 + stageParams.progressT * 46;
  const coneDist = Math.round(
    baseCone * (difficulty === 'easy' ? 0.85 : difficulty === 'challenging' ? 1.15 : 1.0)
  );

  const initialLayout = useMemo(() => buildStealthLayout(currentLevel), [currentLevel]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'title' | 'playing' | 'gameover'>('title');
  const [won, setWon] = useState(false);
  const [coresCollected, setCoresCollected] = useState(0);
  const [score, setScore] = useState(0);
  const [showRadar, setShowRadar] = useState(false);

  const frozenRef = useRef(isTimeFrozen);
  frozenRef.current = isTimeFrozen;
  const radarRef = useRef(showRadar);
  radarRef.current = showRadar;

  const keysRef = useRef<Set<string>>(new Set());
  const stateRef = useRef({
    px: 48,
    py: 260,
    cores: initialLayout.cores.map((c) => ({ ...c })),
    exit: { x: 660, y: 170, r: 22 },
    guards: initialLayout.guards.map((g) => ({ ...g })),
    elapsed: 0,
    reported: false,
  });

  useEffect(() => {
    keysRef.current.clear();
    const layout = buildStealthLayout(currentLevel);
    stateRef.current = {
      px: 48,
      py: 260,
      cores: layout.cores,
      exit: { x: 660, y: 170, r: 22 },
      guards: layout.guards,
      elapsed: 0,
      reported: false,
    };
    setWon(false);
    setCoresCollected(0);
    setScore(0);
    setShowRadar(false);
    setPhase('title');
  }, [currentLevel]);

  const startGame = () => {
    sfx.playClick();
    keysRef.current.clear();
    const layout = buildStealthLayout(currentLevel);
    stateRef.current = {
      px: 48,
      py: 260,
      cores: layout.cores,
      exit: { x: 660, y: 170, r: 22 },
      guards: layout.guards,
      elapsed: 0,
      reported: false,
    };
    setWon(false);
    setCoresCollected(0);
    setScore(0);
    setShowRadar(false);
    setPhase('playing');
  };

  // Hint: draw radar path to nearest uncollected core / exit
  useEffect(() => {
    if (hintTick > 0 && phase === 'playing') {
      setShowRadar(true);
    }
  }, [hintTick, phase]);

  // Skip: remotely collect 1 remaining core (or extract if all collected)
  useEffect(() => {
    if (skipTick > 0 && phase === 'playing') {
      const nextCore = stateRef.current.cores.find((c) => !c.taken);
      if (nextCore) {
        nextCore.taken = true;
        sfx.playSuccess();
        setCoresCollected(stateRef.current.cores.filter((c) => c.taken).length);
      } else {
        stateRef.current.px = stateRef.current.exit.x;
        stateRef.current.py = stateRef.current.exit.y;
      }
    }
  }, [skipTick, phase]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
        if (phase === 'playing') e.preventDefault();
        keysRef.current.add(e.key.toLowerCase());
      }
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    const clear = () => keysRef.current.clear();

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'playing') return;

    let rafId = 0;
    let lastTime = performance.now();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');

    const walls = [
      { x: 130, y: 95, w: 20, h: 150 },
      { x: 300, y: 30, w: 20, h: 145 },
      { x: 465, y: 155, w: 20, h: 155 },
    ];

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const st = stateRef.current;
      if (!frozenRef.current) {
        st.elapsed += dt * diffCfg.speedMultiplier * stageParams.speedScale;
      }

      let mx = 0;
      let my = 0;
      const keys = keysRef.current;
      if (keys.has('arrowleft') || keys.has('a')) mx -= 1;
      if (keys.has('arrowright') || keys.has('d')) mx += 1;
      if (keys.has('arrowup') || keys.has('w')) my -= 1;
      if (keys.has('arrowdown') || keys.has('s')) my += 1;
      if (mx !== 0 && my !== 0) {
        mx *= 0.7071;
        my *= 0.7071;
      }

      const speed = 175;
      const nextX = Math.max(16, Math.min(704, st.px + mx * speed * dt));
      const nextY = Math.max(16, Math.min(314, st.py + my * speed * dt));

      const hitsWall = (x: number, y: number) =>
        walls.some(
          (wl) => x + 11 > wl.x && x - 11 < wl.x + wl.w && y + 11 > wl.y && y - 11 < wl.y + wl.h
        );

      if (!hitsWall(nextX, st.py)) st.px = nextX;
      if (!hitsWall(st.px, nextY)) st.py = nextY;

      let takenCount = 0;
      for (const c of st.cores) {
        if (!c.taken && Math.hypot(st.px - c.x, st.py - c.y) < 22) {
          c.taken = true;
          sfx.playSuccess();
        }
        if (c.taken) takenCount++;
      }
      setCoresCollected(takenCount);

      let detected = false;
      for (const g of st.guards) {
        const wave = Math.sin(st.elapsed * 1.35 + g.phase);
        g.x = g.baseX + g.dx * wave;
        g.y = g.baseY + g.dy * wave;
        g.angle = st.elapsed * 1.25 + g.phase;

        if (frozenRef.current) continue;
        const dx = st.px - g.x;
        const dy = st.py - g.y;
        const dist = Math.hypot(dx, dy);
        if (dist < coneDist) {
          const angleToPlayer = Math.atan2(dy, dx);
          let diff = Math.abs(angleToPlayer - g.angle) % (Math.PI * 2);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff < 0.44 || dist < 18) {
            detected = true;
          }
        }
      }

      const extracted =
        takenCount === st.cores.length &&
        Math.hypot(st.px - st.exit.x, st.py - st.exit.y) < st.exit.r + 10;

      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = isLight ? '#e2e8f0' : '#050814';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = isLight ? '#475569' : '#1e293b';
        for (const wl of walls) {
          ctx.fillRect(wl.x, wl.y, wl.w, wl.h);
        }

        for (const g of st.guards) {
          ctx.fillStyle = frozenRef.current ? 'rgba(56, 189, 248, 0.22)' : 'rgba(244, 63, 94, 0.22)';
          ctx.beginPath();
          ctx.moveTo(g.x, g.y);
          ctx.arc(g.x, g.y, coneDist, g.angle - 0.44, g.angle + 0.44);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = frozenRef.current ? '#38bdf8' : '#f43f5e';
          ctx.beginPath();
          ctx.arc(g.x, g.y, 10, 0, Math.PI * 2);
          ctx.fill();
        }

        if (radarRef.current) {
          const target = st.cores.find((c) => !c.taken) ?? st.exit;
          ctx.save();
          ctx.strokeStyle = '#34d399';
          ctx.setLineDash([6, 6]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(st.px, st.py);
          ctx.lineTo(target.x, target.y);
          ctx.stroke();
          ctx.restore();
        }

        for (const c of st.cores) {
          if (c.taken) continue;
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(c.x, c.y, 8, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.strokeStyle = takenCount === st.cores.length ? '#10b981' : '#64748b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(st.exit.x, st.exit.y, st.exit.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(st.px, st.py, 11, 0, Math.PI * 2);
        ctx.fill();
      }

      if (detected || extracted) {
        const finalScore = extracted ? stageReward : 0;
        setScore(finalScore);
        setWon(extracted);
        if (extracted) sfx.playSuccess();
        else sfx.playError();
        setPhase('gameover');
        if (!st.reported) {
          st.reported = true;
          onRecordScore(finalScore, extracted);
        }
        return;
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, isLight, onRecordScore, coneDist, diffCfg.speedMultiplier, stageParams.speedScale, stageReward]);

  const bindTouchKey = (key: string) => ({
    onPointerDown: () => keysRef.current.add(key),
    onPointerUp: () => keysRef.current.delete(key),
    onPointerLeave: () => keysRef.current.delete(key),
  });

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-950/90 border-violet-500/30 text-slate-100';

  const totalCores = initialLayout.cores.length;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className={`rounded-3xl border p-6 sm:p-8 shadow-2xl ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-violet-500/15 border border-violet-500/40 flex items-center justify-center text-violet-400">
              <Eye className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black">
                {isAr ? 'التسلل الخفي بالظلال' : 'Neon Shadow Stealth'}
              </h2>
              <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {isAr
                  ? `المرحلة ${currentLevel}/${MAX_GAME_LEVEL} · الحراس: ${initialLayout.guards.length} · مكافأة الفوز: +${stageReward} نقطة`
                  : `Stage ${currentLevel}/${MAX_GAME_LEVEL} · Guards: ${initialLayout.guards.length} · Win Reward: +${stageReward} pts`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5" dir="ltr">
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              CORES: <span className="text-amber-400">{coresCollected}/{totalCores}</span>
            </div>
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              BEST: <span className="text-violet-400">{Math.max(bestScore, score)}</span>
            </div>
          </div>
        </div>

        <div className="relative rounded-2xl border border-slate-800 overflow-hidden mb-4" dir="ltr">
          <canvas ref={canvasRef} width={720} height={330} className="w-full h-64 sm:h-80 block" />

          {phase === 'title' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 text-white p-6 text-center">
              <Eye className="w-12 h-12 text-violet-400 mb-3" />
              <h3 className="text-xl font-black mb-2">
                {isAr ? `المرحلة ${currentLevel}: مهمة التسلل` : `Stage ${currentLevel}: Security Grid`}
              </h3>
              <p className="text-xs text-slate-300 max-w-md mb-5">
                {isAr
                  ? `اجمع ${totalCores} نوى ذهبية وتجنب ${initialLayout.guards.length} حراس مقابل +${stageReward} نقطة.`
                  : `Collect ${totalCores} gold core(s) while evading ${initialLayout.guards.length} guards to win +${stageReward} pts.`}
              </p>
              <button
                type="button"
                data-start="true"
                onClick={startGame}
                className="px-7 py-3 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 text-white font-black text-sm inline-flex items-center gap-2 transition"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>{isAr ? `ابدأ المرحلة ${currentLevel}` : `Start Stage ${currentLevel}`}</span>
              </button>
            </div>
          )}

          {phase === 'gameover' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-white p-6 text-center">
              <Trophy className={`w-11 h-11 mb-2 ${won ? 'text-emerald-400' : 'text-rose-400'}`} />
              <h3 className="text-2xl font-black mb-1">
                {won
                  ? isAr
                    ? `اكتملت المرحلة ${currentLevel}! (+${stageReward} نقطة)`
                    : `Stage ${currentLevel} Cleared! (+${stageReward} pts)`
                  : isAr
                  ? 'تم رصدك!'
                  : 'Spotted by Security!'}
              </h3>
              <p className="text-sm text-slate-300 mb-4">{score} pts</p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {won && currentLevel < MAX_GAME_LEVEL && onSelectStage && (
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
                  className="px-6 py-3 rounded-2xl bg-violet-500 hover:bg-violet-400 text-white font-black text-sm inline-flex items-center gap-2 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{isAr ? 'أعد المحاولة' : 'Replay Stage'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Touch D-Pad for Mobile / Accessibility */}
        <div className="flex items-center justify-center gap-2" dir="ltr">
          <button
            type="button"
            aria-label="Move Left"
            {...bindTouchKey('arrowleft')}
            className={`p-3 rounded-xl border ${isLight ? 'bg-slate-100 border-slate-300' : 'bg-slate-900 border-slate-800'}`}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Move Up"
            {...bindTouchKey('arrowup')}
            className={`p-3 rounded-xl border ${isLight ? 'bg-slate-100 border-slate-300' : 'bg-slate-900 border-slate-800'}`}
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Move Down"
            {...bindTouchKey('arrowdown')}
            className={`p-3 rounded-xl border ${isLight ? 'bg-slate-100 border-slate-300' : 'bg-slate-900 border-slate-800'}`}
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Move Right"
            {...bindTouchKey('arrowright')}
            className={`p-3 rounded-xl border ${isLight ? 'bg-slate-100 border-slate-300' : 'bg-slate-900 border-slate-800'}`}
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};


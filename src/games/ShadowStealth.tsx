import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../locales/translations';
import { sfx } from '../utils/audio';
import { Eye, Play, RotateCcw, Trophy, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';

interface ShadowStealthProps {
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

export const ShadowStealth: React.FC<ShadowStealthProps> = ({
  lang,
  theme,
  bestScore,
  onRecordScore,
}) => {
  const isAr = lang === 'ar';
  const isLight = theme === 'light';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'title' | 'playing' | 'gameover'>('title');
  const [won, setWon] = useState(false);
  const [coresCollected, setCoresCollected] = useState(0);
  const [score, setScore] = useState(0);

  const keysRef = useRef<Set<string>>(new Set());
  const stateRef = useRef({
    px: 48,
    py: 260,
    cores: [
      { x: 210, y: 72, taken: false },
      { x: 400, y: 265, taken: false },
      { x: 540, y: 80, taken: false },
    ],
    exit: { x: 660, y: 170, r: 22 },
    guards: [
      { x: 200, y: 180, baseX: 200, baseY: 180, dx: 0, dy: 75, phase: 0, angle: 0 },
      { x: 380, y: 120, baseX: 380, baseY: 120, dx: 90, dy: 0, phase: 1.5, angle: Math.PI / 2 },
      { x: 540, y: 205, baseX: 540, baseY: 205, dx: 0, dy: 75, phase: 3.1, angle: Math.PI },
    ] as Guard[],
    elapsed: 0,
    reported: false,
  });

  const startGame = () => {
    sfx.playClick();
    keysRef.current.clear();
    stateRef.current = {
      px: 48,
      py: 260,
      cores: [
        { x: 210, y: 72, taken: false },
        { x: 400, y: 265, taken: false },
        { x: 540, y: 80, taken: false },
      ],
      exit: { x: 660, y: 170, r: 22 },
      guards: [
        { x: 200, y: 180, baseX: 200, baseY: 180, dx: 0, dy: 75, phase: 0, angle: 0 },
        { x: 380, y: 120, baseX: 380, baseY: 120, dx: 90, dy: 0, phase: 1.5, angle: Math.PI / 2 },
        { x: 540, y: 205, baseX: 540, baseY: 205, dx: 0, dy: 75, phase: 3.1, angle: Math.PI },
      ],
      elapsed: 0,
      reported: false,
    };
    setWon(false);
    setCoresCollected(0);
    setScore(0);
    setPhase('playing');
  };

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
      st.elapsed += dt;

      // Player Movement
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

      // Collect cores
      let takenCount = 0;
      for (const c of st.cores) {
        if (!c.taken && Math.hypot(st.px - c.x, st.py - c.y) < 22) {
          c.taken = true;
          sfx.playSuccess();
        }
        if (c.taken) takenCount++;
      }
      setCoresCollected(takenCount);

      // Update guards & check vision cone detection
      let detected = false;
      for (const g of st.guards) {
        const wave = Math.sin(st.elapsed * 1.4 + g.phase);
        g.x = g.baseX + g.dx * wave;
        g.y = g.baseY + g.dy * wave;
        g.angle = st.elapsed * 1.3 + g.phase;

        const dx = st.px - g.x;
        const dy = st.py - g.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 108) {
          const angleToPlayer = Math.atan2(dy, dx);
          let diff = Math.abs(angleToPlayer - g.angle) % (Math.PI * 2);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff < 0.44 || dist < 18) {
            detected = true;
          }
        }
      }

      // Check extraction
      const extracted =
        takenCount === st.cores.length &&
        Math.hypot(st.px - st.exit.x, st.py - st.exit.y) < st.exit.r + 10;

      // Render
      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = isLight ? '#e2e8f0' : '#050814';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Walls
        ctx.fillStyle = isLight ? '#475569' : '#1e293b';
        for (const wl of walls) {
          ctx.fillRect(wl.x, wl.y, wl.w, wl.h);
        }

        // Guard Vision Cones
        for (const g of st.guards) {
          ctx.fillStyle = 'rgba(244, 63, 94, 0.22)';
          ctx.beginPath();
          ctx.moveTo(g.x, g.y);
          ctx.arc(g.x, g.y, 108, g.angle - 0.44, g.angle + 0.44);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.arc(g.x, g.y, 10, 0, Math.PI * 2);
          ctx.fill();
        }

        // Data Cores
        for (const c of st.cores) {
          if (c.taken) continue;
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(c.x, c.y, 8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Exit Portal
        ctx.strokeStyle = takenCount === st.cores.length ? '#10b981' : '#64748b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(st.exit.x, st.exit.y, st.exit.r, 0, Math.PI * 2);
        ctx.stroke();

        // Player Operative
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(st.px, st.py, 11, 0, Math.PI * 2);
        ctx.fill();
      }

      if (detected || extracted) {
        const finalScore = extracted
          ? Math.max(400, 1200 - Math.round(st.elapsed * 20))
          : takenCount * 150;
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
  }, [phase, isLight, onRecordScore]);

  const bindTouchKey = (key: string) => ({
    onPointerDown: () => keysRef.current.add(key),
    onPointerUp: () => keysRef.current.delete(key),
    onPointerLeave: () => keysRef.current.delete(key),
  });

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-950/90 border-violet-500/30 text-slate-100';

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
                  ? 'تجنب أضواء الحراس الحمراء، اجمع 3 نوى ذهبية ثم توجه لبوابة الخروج'
                  : 'Evade red guard vision cones, grab all 3 gold cores, and reach the green exit'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5" dir="ltr">
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              CORES: <span className="text-amber-400">{coresCollected}/3</span>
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
                {isAr ? 'مهمة التسلل الليلية' : 'Infiltrate the Security Grid'}
              </h3>
              <p className="text-xs text-slate-300 max-w-md mb-5">
                {isAr
                  ? 'تحرك بـ WASD أو الأسهم أو أزرار اللمس. تجنب مخاريط المراقبة الحمراء.'
                  : 'Move with WASD, Arrow Keys, or the D-pad below. Stay out of red vision cones.'}
              </p>
              <button
                type="button"
                data-start="true"
                onClick={startGame}
                className="px-7 py-3 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 text-white font-black text-sm inline-flex items-center gap-2 transition"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>{isAr ? 'ابدأ المهمة' : 'Start Stealth Mission'}</span>
              </button>
            </div>
          )}

          {phase === 'gameover' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-white p-6 text-center">
              <Trophy className={`w-11 h-11 mb-2 ${won ? 'text-emerald-400' : 'text-rose-400'}`} />
              <h3 className="text-2xl font-black mb-1">
                {won
                  ? isAr
                    ? 'تم التسلل بنجاح!'
                    : 'Extraction Complete!'
                  : isAr
                  ? 'تم رصدك!'
                  : 'Spotted by Security!'}
              </h3>
              <p className="text-sm text-slate-300 mb-4">{score} pts</p>
              <button
                type="button"
                data-start="true"
                onClick={startGame}
                className="px-6 py-3 rounded-2xl bg-violet-500 hover:bg-violet-400 text-white font-black text-sm inline-flex items-center gap-2 transition"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isAr ? 'أعد المحاولة' : 'Play Again'}</span>
              </button>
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

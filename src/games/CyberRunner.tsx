import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../locales/translations';
import { sfx } from '../utils/audio';
import { DIFFICULTY_CONFIGS, GamePowerUpProps } from '../utils/storeAndDifficulty';
import {
  MAX_GAME_LEVEL,
  calculateStageRewardPoints,
  getStageDifficultyParams,
} from '../utils/stageProgression';
import { Zap, Play, RotateCcw, Trophy, Pause, ArrowRight } from 'lucide-react';

interface CyberRunnerProps extends GamePowerUpProps {
  lang: Language;
  theme?: string;
  bestScore: number;
  onRecordScore: (score: number, won: boolean) => void;
}

interface Obstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'spike' | 'platform' | 'orb';
  collected?: boolean;
}

export const CyberRunner: React.FC<CyberRunnerProps> = ({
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
  const goalDistance = 85 + (currentLevel - 1) * 9;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'title' | 'playing' | 'paused' | 'gameover'>('title');
  const [stageWon, setStageWon] = useState(false);
  const [distancePct, setDistancePct] = useState(0);
  const [score, setScore] = useState(0);
  const [orbsCount, setOrbsCount] = useState(0);

  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const frozenRef = useRef(isTimeFrozen);
  frozenRef.current = isTimeFrozen;
  const speedScaleRef = useRef(stageParams.speedScale * diffCfg.speedMultiplier);
  speedScaleRef.current = stageParams.speedScale * diffCfg.speedMultiplier;

  const simRef = useRef({
    py: 230,
    vy: 0,
    jumpsLeft: 2,
    coyoteTimer: 0,
    jumpBuffer: 0,
    grounded: true,
    squashX: 1,
    squashY: 1,
    speed: 245,
    distance: 0,
    orbs: 0,
    spawnTimer: 0.9,
    obstacles: [] as Obstacle[],
    reported: false,
  });

  const triggerJump = () => {
    if (phaseRef.current !== 'playing') return;
    simRef.current.jumpBuffer = 0.12;
  };

  const startGame = () => {
    sfx.playClick();
    simRef.current = {
      py: 230,
      vy: 0,
      jumpsLeft: 2,
      coyoteTimer: 0.1,
      jumpBuffer: 0,
      grounded: true,
      squashX: 1,
      squashY: 1,
      speed: Math.round(240 * speedScaleRef.current),
      distance: 0,
      orbs: 0,
      spawnTimer: 0.9,
      obstacles: [],
      reported: false,
    };
    setStageWon(false);
    setDistancePct(0);
    setScore(0);
    setOrbsCount(0);
    setPhase('playing');
  };

  useEffect(() => {
    setStageWon(false);
    setDistancePct(0);
    setScore(0);
    setOrbsCount(0);
    setPhase('title');
  }, [currentLevel]);

  // Power-ups: Hint clears active spikes, Skip completes stage obstacle dash, Extra Time slows speed
  useEffect(() => {
    if (hintTick > 0 && phase === 'playing') {
      simRef.current.obstacles = simRef.current.obstacles.filter((o) => o.kind !== 'spike');
    }
  }, [hintTick, phase]);

  useEffect(() => {
    if (skipTick > 0 && phase === 'playing') {
      simRef.current.distance = goalDistance;
    }
  }, [skipTick, phase, goalDistance]);

  useEffect(() => {
    if (extraTimeTick > 0 && phase === 'playing') {
      simRef.current.speed = Math.max(195, simRef.current.speed * 0.72);
    }
  }, [extraTimeTick, phase]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current === 'playing') {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.key.toLowerCase() === 'w') {
          e.preventDefault();
          triggerJump();
        } else if (e.code === 'Escape' || e.key.toLowerCase() === 'p') {
          setPhase('paused');
        }
      } else if (phaseRef.current === 'paused' && (e.code === 'Escape' || e.key.toLowerCase() === 'p')) {
        setPhase('playing');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;

    let rafId = 0;
    let lastTime = performance.now();
    let lastPct = -1;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const groundY = 266;
    const playerX = 96;
    const playerSize = 32;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = simRef.current;
      const speedCap = Math.round(520 * speedScaleRef.current);
      const freezeFactor = frozenRef.current ? 0.45 : 1;
      s.speed = Math.min(speedCap, s.speed + dt * 6 * speedScaleRef.current);
      s.distance += s.speed * freezeFactor * dt * 0.14;

      // Coyote time & jump buffer
      if (s.grounded) {
        s.coyoteTimer = 0.1;
        s.jumpsLeft = 2;
      } else {
        s.coyoteTimer = Math.max(0, s.coyoteTimer - dt);
      }

      if (s.jumpBuffer > 0) {
        s.jumpBuffer = Math.max(0, s.jumpBuffer - dt);
        if (s.coyoteTimer > 0 || s.jumpsLeft > 0) {
          s.vy = -520;
          s.grounded = false;
          s.coyoteTimer = 0;
          s.jumpBuffer = 0;
          s.jumpsLeft = Math.max(0, s.jumpsLeft - 1);
          s.squashX = 0.82;
          s.squashY = 1.22;
          sfx.playClick();
        }
      }

      s.vy += 1420 * dt;
      s.py += s.vy * dt;

      let landedOnPlatform = false;
      for (const ob of s.obstacles) {
        if (ob.kind !== 'platform') continue;
        const withinX = playerX + playerSize - 6 > ob.x && playerX + 6 < ob.x + ob.w;
        const prevBottom = s.py - s.vy * dt + playerSize;
        const currBottom = s.py + playerSize;
        if (withinX && s.vy >= 0 && prevBottom <= ob.y + 8 && currBottom >= ob.y) {
          s.py = ob.y - playerSize;
          s.vy = 0;
          landedOnPlatform = true;
          break;
        }
      }

      if (!landedOnPlatform && s.py + playerSize >= groundY) {
        if (!s.grounded && s.vy > 180) {
          s.squashX = 1.22;
          s.squashY = 0.78;
        }
        s.py = groundY - playerSize;
        s.vy = 0;
        s.grounded = true;
      } else {
        s.grounded = landedOnPlatform;
      }

      const damp = 1 - Math.exp(-14 * dt);
      s.squashX += (1 - s.squashX) * damp;
      s.squashY += (1 - s.squashY) * damp;

      // Spawn obstacles & orbs — spawn rate scales cleanly with level
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        const minGap = Math.max(0.55, 1.05 - stageParams.progressT * 0.42);
        s.spawnTimer = minGap + Math.random() * 0.65;
        const roll = Math.random();
        if (roll < 0.5) {
          const h = 26 + Math.random() * 18;
          s.obstacles.push({ x: 740, y: groundY - h, w: 24, h, kind: 'spike' });
          if (Math.random() < 0.6) {
            s.obstacles.push({ x: 744, y: groundY - 108, w: 18, h: 18, kind: 'orb' });
          }
        } else if (roll < 0.82) {
          const platY = groundY - 68;
          s.obstacles.push({ x: 740, y: platY, w: 110, h: 14, kind: 'platform' });
          s.obstacles.push({ x: 785, y: platY - 34, w: 18, h: 18, kind: 'orb' });
        } else {
          s.obstacles.push({ x: 740, y: groundY - 46, w: 18, h: 18, kind: 'orb' });
        }
      }

      let hitHazard = false;
      const kept: Obstacle[] = [];
      for (const ob of s.obstacles) {
        ob.x -= s.speed * freezeFactor * dt;
        if (ob.x + ob.w < -40) continue;

        if (ob.kind === 'orb' && !ob.collected) {
          const overlap =
            playerX < ob.x + ob.w &&
            playerX + playerSize > ob.x &&
            s.py < ob.y + ob.h &&
            s.py + playerSize > ob.y;
          if (overlap) {
            ob.collected = true;
            s.orbs += 1;
            setOrbsCount(s.orbs);
            sfx.playSuccess();
            continue;
          }
        }

        if (ob.kind === 'spike') {
          const pad = 6;
          const overlap =
            playerX + pad < ob.x + ob.w - 4 &&
            playerX + playerSize - pad > ob.x + 4 &&
            s.py + pad < ob.y + ob.h &&
            s.py + playerSize - 2 > ob.y + 4;
          if (overlap) hitHazard = true;
        }

        kept.push(ob);
      }
      s.obstacles = kept;

      const pct = Math.min(100, Math.round((s.distance / goalDistance) * 100));
      if (pct !== lastPct) {
        lastPct = pct;
        setDistancePct(pct);
      }

      if (canvas && ctx) {
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        ctx.fillStyle = isLight ? '#f8fafc' : '#060a14';
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = isLight ? '#e2e8f0' : '#0f172a';
        ctx.lineWidth = 1;
        const offset = (s.distance * 5) % 48;
        for (let gx = -offset; gx < w; gx += 48) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, groundY);
          ctx.stroke();
        }

        ctx.fillStyle = isLight ? '#cbd5e1' : '#0f172a';
        ctx.fillRect(0, groundY, w, h - groundY);
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(w, groundY);
        ctx.stroke();

        for (const ob of s.obstacles) {
          if (ob.kind === 'spike') {
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.moveTo(ob.x, ob.y + ob.h);
            ctx.lineTo(ob.x + ob.w / 2, ob.y);
            ctx.lineTo(ob.x + ob.w, ob.y + ob.h);
            ctx.closePath();
            ctx.fill();
          } else if (ob.kind === 'platform') {
            ctx.fillStyle = '#06b6d4';
            ctx.fillRect(ob.x, ob.y, ob.w, ob.h);
          } else if (ob.kind === 'orb') {
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(ob.x + ob.w / 2, ob.y + ob.h / 2, ob.w / 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.save();
        const cx = playerX + playerSize / 2;
        const by = s.py + playerSize;
        ctx.translate(cx, by);
        ctx.scale(s.squashX, s.squashY);
        ctx.fillStyle = '#10b981';
        ctx.fillRect(-playerSize / 2, -playerSize, playerSize, playerSize);
        ctx.fillStyle = '#022c22';
        ctx.fillRect(2, -playerSize + 7, 8, 6);
        ctx.restore();
      }

      if (s.distance >= goalDistance) {
        sfx.playSuccess();
        setStageWon(true);
        setScore(stageReward);
        setPhase('gameover');
        if (!s.reported) {
          s.reported = true;
          onRecordScore(stageReward, true);
        }
        return;
      }

      if (hitHazard) {
        sfx.playError();
        setStageWon(false);
        setScore(0);
        setPhase('gameover');
        if (!s.reported) {
          s.reported = true;
          onRecordScore(0, false);
        }
        return;
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, isLight, onRecordScore, goalDistance, stageReward, stageParams.progressT]);

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-950/90 border-emerald-500/30 text-slate-100';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className={`rounded-3xl border p-6 sm:p-8 shadow-2xl ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Zap className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black">
                {isAr ? 'عدّاء الواحة النيونية' : 'Cyber Oasis Runner'}
              </h2>
              <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {isAr
                  ? `المرحلة ${currentLevel}/${MAX_GAME_LEVEL} · الهدف: ${goalDistance}م · المكافأة: +${stageReward} نقطة`
                  : `Stage ${currentLevel}/${MAX_GAME_LEVEL} · Goal: ${goalDistance}m · Reward: +${stageReward} pts`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5" dir="ltr">
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              DIST: <span className="text-emerald-400">{distancePct}%</span>
            </div>
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              BEST: <span className="text-amber-400">{Math.max(bestScore, score)}</span>
            </div>
            {phase === 'playing' && (
              <button
                type="button"
                onClick={() => setPhase('paused')}
                aria-label="Pause"
                className={`p-2 rounded-xl border ${isLight ? 'bg-slate-100 border-slate-300' : 'bg-slate-900 border-slate-800'}`}
              >
                <Pause className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        <div
          className="relative rounded-2xl border border-slate-800 overflow-hidden cursor-pointer select-none"
          dir="ltr"
          onClick={triggerJump}
        >
          <canvas
            ref={canvasRef}
            width={720}
            height={320}
            className="w-full h-64 sm:h-80 block"
          />

          {phase === 'title' && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 text-white p-6 text-center"
            >
              <h3 className="text-2xl font-black mb-2">
                {isAr ? `المرحلة ${currentLevel}: مسار النيون` : `Stage ${currentLevel}: Neon Dash`}
              </h3>
              <p className="text-xs text-slate-300 mb-5">
                {isAr
                  ? `اقطع مسافة ${goalDistance} متر عبر الأشواك للانتقال للمرحلة التالية (+${stageReward} نقطة)`
                  : `Clear ${goalDistance}m across neon spikes to unlock Stage ${Math.min(MAX_GAME_LEVEL, currentLevel + 1)} (+${stageReward} pts)`}
              </p>
              <button
                type="button"
                data-start="true"
                onClick={startGame}
                className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 font-black text-sm inline-flex items-center gap-2 transition"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>{isAr ? `ابدأ المرحلة ${currentLevel}` : `Start Stage ${currentLevel}`}</span>
              </button>
            </div>
          )}

          {phase === 'paused' && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 text-white p-6 text-center"
            >
              <h3 className="text-xl font-black mb-4">{isAr ? 'متوقف مؤقتاً' : 'Paused'}</h3>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPhase('playing')}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-sm"
                >
                  {isAr ? 'استمرار' : 'Resume'}
                </button>
                <button
                  type="button"
                  onClick={startGame}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold text-sm"
                >
                  {isAr ? 'إعادة' : 'Restart'}
                </button>
              </div>
            </div>
          )}

          {phase === 'gameover' && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-white p-6 text-center"
            >
              <Trophy className={`w-11 h-11 mb-2 ${stageWon ? 'text-emerald-400' : 'text-rose-400'}`} />
              <h3 className="text-2xl font-black mb-1">
                {stageWon
                  ? isAr
                    ? `اكتملت المرحلة ${currentLevel}! (+${stageReward} نقطة)`
                    : `Stage ${currentLevel} Cleared! (+${stageReward} pts)`
                  : isAr
                  ? 'اصطدام! حاول مجدداً'
                  : 'Crashed! Try Again'}
              </h3>
              <p className="text-sm text-slate-300 mb-4">
                {distancePct}% · {orbsCount} orbs
              </p>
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
      </div>
    </div>
  );
};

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
import { Orbit, Play, RotateCcw, Trophy, ArrowRight } from 'lucide-react';

interface GravitySlingProps extends GamePowerUpProps {
  lang: Language;
  theme?: string;
  bestScore: number;
  onRecordScore: (score: number, won: boolean) => void;
}

interface GravityWell {
  x: number;
  y: number;
  strength: number; // positive = attract, negative = repel
  radius: number;
}

interface PhysicsStage {
  launch: { x: number; y: number };
  portal: { x: number; y: number; r: number };
  wells: GravityWell[];
}

const BASE_STAGES: PhysicsStage[] = [
  {
    launch: { x: 100, y: 260 },
    portal: { x: 610, y: 120, r: 24 },
    wells: [{ x: 350, y: 190, strength: 170000, radius: 24 }],
  },
  {
    launch: { x: 95, y: 180 },
    portal: { x: 615, y: 240, r: 22 },
    wells: [
      { x: 290, y: 120, strength: 150000, radius: 22 },
      { x: 460, y: 250, strength: -120000, radius: 20 },
    ],
  },
  {
    launch: { x: 90, y: 270 },
    portal: { x: 620, y: 75, r: 22 },
    wells: [
      { x: 320, y: 210, strength: 190000, radius: 24 },
      { x: 480, y: 115, strength: 140000, radius: 20 },
    ],
  },
  {
    launch: { x: 100, y: 160 },
    portal: { x: 610, y: 160, r: 20 },
    wells: [
      { x: 355, y: 160, strength: -200000, radius: 28 },
      { x: 355, y: 65, strength: 130000, radius: 18 },
    ],
  },
];

function buildStageForLevel(level: number): PhysicsStage {
  const lv = clampStageLevel(level);
  if (lv <= BASE_STAGES.length) {
    return BASE_STAGES[lv - 1];
  }
  const params = getStageDifficultyParams(lv);
  const launchY = 85 + ((lv * 47) % 180);
  const portalY = 70 + ((lv * 73) % 200);
  const portalR = Math.max(13, Math.round(23 - params.progressT * 9));
  const wellCount = lv <= 15 ? 2 : lv <= 34 ? 3 : 4;
  const wells: GravityWell[] = [];
  for (let i = 0; i < wellCount; i++) {
    const x = Math.round(215 + ((i + 0.5) / wellCount) * 300 + ((lv * 19 + i * 31) % 36) - 18);
    const y = Math.round(70 + ((lv * 53 + i * 97) % 200));
    const attract = (lv + i) % 2 === 0;
    const magnitude = Math.round(135000 + params.progressT * 115000 + i * 18000);
    wells.push({
      x,
      y,
      strength: attract ? magnitude : -magnitude,
      radius: Math.min(30, 17 + Math.floor(lv / 8) + (i % 2) * 3),
    });
  }
  return {
    launch: { x: 90, y: launchY },
    portal: { x: 620, y: portalY, r: portalR },
    wells,
  };
}

export const GravitySling: React.FC<GravitySlingProps> = ({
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
  const portalScale = difficulty === 'easy' ? 1.25 : difficulty === 'challenging' ? 0.85 : 1.0;
  const stageReward = calculateStageRewardPoints(currentLevel, scoreMultiplier);
  const stageParams = getStageDifficultyParams(currentLevel);

  const stage = useMemo(() => buildStageForLevel(currentLevel), [currentLevel]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'title' | 'aiming' | 'flying' | 'gameover'>('title');
  const [score, setScore] = useState(0);
  const [shots, setShots] = useState(0);
  const [angleDeg, setAngleDeg] = useState(-28);
  const [powerPct, setPowerPct] = useState(65);
  const [showLongTrajectory, setShowLongTrajectory] = useState(false);

  const ballRef = useRef({ x: stage.launch.x, y: stage.launch.y, vx: 0, vy: 0, trail: [] as { x: number; y: number }[] });
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });
  const shotsRef = useRef(0);
  const reportedRef = useRef(false);

  const resetBall = (st: PhysicsStage) => {
    ballRef.current = { x: st.launch.x, y: st.launch.y, vx: 0, vy: 0, trail: [] };
  };

  useEffect(() => {
    shotsRef.current = 0;
    reportedRef.current = false;
    setScore(0);
    setShots(0);
    setShowLongTrajectory(false);
    resetBall(stage);
    setPhase('title');
  }, [currentLevel, stage]);

  const startGame = () => {
    sfx.playClick();
    shotsRef.current = 0;
    reportedRef.current = false;
    setScore(0);
    setShots(0);
    setShowLongTrajectory(false);
    resetBall(stage);
    setPhase('aiming');
  };

  // Hint: show full long orbital trajectory prediction
  useEffect(() => {
    if (hintTick > 0 && (phase === 'aiming' || phase === 'flying')) {
      setShowLongTrajectory(true);
    }
  }, [hintTick, phase]);

  // Skip: clear current stage immediately
  useEffect(() => {
    if (skipTick > 0 && (phase === 'aiming' || phase === 'flying')) {
      sfx.playSuccess();
      setScore(stageReward);
      setPhase('gameover');
      if (!reportedRef.current) {
        reportedRef.current = true;
        onRecordScore(stageReward, true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipTick]);

  const launchOrb = (vx: number, vy: number) => {
    if (phase !== 'aiming') return;
    sfx.playClick();
    shotsRef.current += 1;
    setShots(shotsRef.current);
    ballRef.current = {
      x: stage.launch.x,
      y: stage.launch.y,
      vx,
      vy,
      trail: [],
    };
    setPhase('flying');
  };

  const handleLaunchFromControls = () => {
    const rad = (angleDeg * Math.PI) / 180;
    const speed = 180 + (powerPct / 100) * 340;
    launchOrb(Math.cos(rad) * speed, Math.sin(rad) * speed);
  };

  // Draw static / aiming frame
  useEffect(() => {
    if (phase !== 'aiming' && phase !== 'title') return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isLight ? '#f8fafc' : '#070b16';
    ctx.fillRect(0, 0, w, h);

    for (const well of stage.wells) {
      ctx.beginPath();
      ctx.arc(well.x, well.y, well.radius + 14, 0, Math.PI * 2);
      ctx.fillStyle = well.strength > 0 ? 'rgba(245, 158, 11, 0.16)' : 'rgba(244, 63, 94, 0.16)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(well.x, well.y, well.radius, 0, Math.PI * 2);
      ctx.fillStyle = well.strength > 0 ? '#f59e0b' : '#f43f5e';
      ctx.fill();
    }

    const effectivePortalR = Math.round(stage.portal.r * portalScale);
    ctx.beginPath();
    ctx.arc(stage.portal.x, stage.portal.y, effectivePortalR, 0, Math.PI * 2);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
    ctx.fill();

    const rad = (angleDeg * Math.PI) / 180;
    const previewLen = (showLongTrajectory ? 240 : 35) + (powerPct / 100) * 75;
    ctx.strokeStyle = showLongTrajectory ? '#10b981' : '#38bdf8';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(stage.launch.x, stage.launch.y);
    ctx.lineTo(stage.launch.x + Math.cos(rad) * previewLen, stage.launch.y + Math.sin(rad) * previewLen);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(stage.launch.x, stage.launch.y, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fill();
  }, [phase, stage, angleDeg, powerPct, isLight, portalScale, showLongTrajectory]);

  // Physics flight loop
  useEffect(() => {
    if (phase !== 'flying') return;

    let rafId = 0;
    let lastTime = performance.now();
    let flightTime = 0;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');

    const loop = (now: number) => {
      const rawDt = Math.min(0.035, (now - lastTime) / 1000);
      const dt = isTimeFrozen ? rawDt * 0.5 : rawDt;
      lastTime = now;
      flightTime += dt;

      const b = ballRef.current;
      let collidedWell = false;
      for (const well of stage.wells) {
        const dx = well.x - b.x;
        const dy = well.y - b.y;
        const distSq = Math.max(400, dx * dx + dy * dy);
        const dist = Math.sqrt(distSq);
        if (dist < well.radius + 9) {
          collidedWell = true;
          break;
        }
        const accel = (well.strength * diffCfg.speedMultiplier * stageParams.speedScale) / distSq;
        b.vx += (dx / dist) * accel * dt;
        b.vy += (dy / dist) * accel * dt;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.y < 12) { b.y = 12; b.vy = Math.abs(b.vy) * 0.8; }
      if (b.y > 328) { b.y = 328; b.vy = -Math.abs(b.vy) * 0.8; }

      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 28) b.trail.shift();

      const effectivePortalR = Math.round(stage.portal.r * portalScale);
      const pdx = stage.portal.x - b.x;
      const pdy = stage.portal.y - b.y;
      const reachedPortal = Math.hypot(pdx, pdy) <= effectivePortalR + 8;

      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = isLight ? '#f8fafc' : '#070b16';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        for (const well of stage.wells) {
          ctx.beginPath();
          ctx.arc(well.x, well.y, well.radius + 14, 0, Math.PI * 2);
          ctx.fillStyle = well.strength > 0 ? 'rgba(245, 158, 11, 0.16)' : 'rgba(244, 63, 94, 0.16)';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(well.x, well.y, well.radius, 0, Math.PI * 2);
          ctx.fillStyle = well.strength > 0 ? '#f59e0b' : '#f43f5e';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(stage.portal.x, stage.portal.y, effectivePortalR, 0, Math.PI * 2);
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 4;
        ctx.stroke();

        for (let i = 0; i < b.trail.length; i++) {
          const pt = b.trail[i];
          ctx.fillStyle = `rgba(56, 189, 248, ${(i / b.trail.length) * 0.6})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(b.x, b.y, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fill();
      }

      if (reachedPortal) {
        sfx.playSuccess();
        setScore(stageReward);
        setPhase('gameover');
        if (!reportedRef.current) {
          reportedRef.current = true;
          onRecordScore(stageReward, true);
        }
        return;
      }

      if (collidedWell || b.x < -30 || b.x > 750 || flightTime > 6) {
        sfx.playError();
        resetBall(stage);
        setPhase('aiming');
        return;
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, stage, isLight, onRecordScore, isTimeFrozen, portalScale, diffCfg.speedMultiplier, stageParams.speedScale, stageReward]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'aiming') return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current = {
      active: true,
      x: ((e.clientX - rect.left) / rect.width) * 720,
      y: ((e.clientY - rect.top) / rect.height) * 340,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active || phase !== 'aiming') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * 720;
    const py = ((e.clientY - rect.top) / rect.height) * 340;
    const dx = px - stage.launch.x;
    const dy = py - stage.launch.y;
    const deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
    const pwr = Math.min(100, Math.max(20, Math.round((Math.hypot(dx, dy) / 180) * 100)));
    setAngleDeg(Math.max(-80, Math.min(80, deg)));
    setPowerPct(pwr);
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-950/90 border-orange-500/30 text-slate-100';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className={`rounded-3xl border p-6 sm:p-8 shadow-2xl ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-orange-500/15 border border-orange-500/40 flex items-center justify-center text-orange-400">
              <Orbit className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black">
                {isAr ? 'مقلاع الجاذبية الفيزيائي' : 'Gravity Sling Physics'}
              </h2>
              <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {isAr
                  ? `المرحلة ${currentLevel}/${MAX_GAME_LEVEL} · حقول الجاذبية: ${stage.wells.length} · مكافأة الفوز: +${stageReward} نقطة`
                  : `Stage ${currentLevel}/${MAX_GAME_LEVEL} · Gravity Wells: ${stage.wells.length} · Win Reward: +${stageReward} pts`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5" dir="ltr">
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              STAGE {currentLevel}/{MAX_GAME_LEVEL}
            </div>
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              BEST: <span className="text-amber-400">{Math.max(bestScore, score)}</span>
            </div>
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              REWARD: <span className="text-orange-400">+{stageReward}</span>
            </div>
          </div>
        </div>

        <div className="relative rounded-2xl border border-slate-800 overflow-hidden mb-4" dir="ltr">
          <canvas
            ref={canvasRef}
            width={720}
            height={340}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className="w-full h-64 sm:h-80 block cursor-crosshair touch-none"
          />

          {phase === 'title' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 text-white p-6 text-center">
              <Orbit className="w-12 h-12 text-orange-400 mb-3" />
              <h3 className="text-xl font-black mb-2">
                {isAr ? `المرحلة ${currentLevel}: مدار الجاذبية` : `Stage ${currentLevel}: Orbital Trajectory`}
              </h3>
              <p className="text-xs text-slate-300 max-w-md mb-5">
                {isAr
                  ? `وجّه المسبار حول ${stage.wells.length} حقل جاذبية للوصول إلى البوابة الخضراء مقابل +${stageReward} نقطة.`
                  : `Curve past ${stage.wells.length} gravity well(s) into the green portal to earn +${stageReward} pts.`}
              </p>
              <button
                type="button"
                data-start="true"
                onClick={startGame}
                className="px-7 py-3 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 font-black text-sm inline-flex items-center gap-2 transition"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>{isAr ? `ابدأ المرحلة ${currentLevel}` : `Start Stage ${currentLevel}`}</span>
              </button>
            </div>
          )}

          {phase === 'gameover' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-white p-6 text-center">
              <Trophy className="w-11 h-11 text-amber-400 mb-2" />
              <h3 className="text-2xl font-black mb-1">
                {isAr
                  ? `اجتزت المرحلة ${currentLevel}! (+${stageReward} نقطة)`
                  : `Stage ${currentLevel} Cleared! (+${stageReward} pts)`}
              </h3>
              <p className="text-sm text-slate-300 mb-4">
                {shots} {isAr ? 'إطلاق' : 'launches'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {currentLevel < MAX_GAME_LEVEL && onSelectStage && (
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
                  className="px-6 py-3 rounded-2xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-black text-sm inline-flex items-center gap-2 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{isAr ? 'إعادة المرحلة' : 'Replay Stage'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sliders & Launch CTA */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center" dir="ltr">
          <div>
            <div className="flex justify-between text-xs font-bold mb-1">
              <span>{isAr ? 'الزاوية' : 'Angle'}</span>
              <span className="text-cyan-400 tabular-nums">{angleDeg}°</span>
            </div>
            <input
              type="range"
              min={-75}
              max={75}
              value={angleDeg}
              onChange={(e) => setAngleDeg(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs font-bold mb-1">
              <span>{isAr ? 'القوة' : 'Power'}</span>
              <span className="text-orange-400 tabular-nums">{powerPct}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              value={powerPct}
              onChange={(e) => setPowerPct(Number(e.target.value))}
              className="w-full accent-orange-400"
            />
          </div>
          <button
            type="button"
            disabled={phase !== 'aiming'}
            onClick={handleLaunchFromControls}
            className="py-3 px-5 rounded-2xl bg-gradient-to-r from-cyan-500 to-emerald-500 disabled:opacity-40 text-slate-950 font-black text-sm transition"
          >
            {phase === 'flying'
              ? isAr
                ? 'في المدار...'
                : 'In Flight...'
              : isAr
              ? 'إطلاق المسبار'
              : 'Launch Core'}
          </button>
        </div>
      </div>
    </div>
  );
};


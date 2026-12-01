import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../locales/translations';
import { DIFFICULTY_CONFIGS, GamePowerUpProps } from '../utils/storeAndDifficulty';
import {
  MAX_GAME_LEVEL,
  calculateStageRewardPoints,
  getStageDifficultyParams,
} from '../utils/stageProgression';
import { Music, Play, RotateCcw, Trophy, ArrowRight } from 'lucide-react';

interface BeatPulseProps extends GamePowerUpProps {
  lang: Language;
  theme?: string;
  bestScore: number;
  onRecordScore: (score: number, won: boolean) => void;
}

interface BeatNote {
  id: number;
  lane: 0 | 1 | 2 | 3;
  y: number;
  hit: boolean;
}

const LANE_KEYS = ['d', 'f', 'j', 'k'];
const LANE_LABELS = ['D', 'F', 'J', 'K'];
const LANE_FREQS = [261.63, 329.63, 392.0, 523.25];
const LANE_COLORS = ['#06b6d4', '#10b981', '#f59e0b', '#f43f5e'];
const TRACK_SECONDS = 26;

export const BeatPulse: React.FC<BeatPulseProps> = ({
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
  const targetHits = Math.min(34, 6 + Math.floor((currentLevel - 1) * 0.55));
  const hitWindow = Math.max(
    9,
    Math.round((18 - stageParams.progressT * 6) * (difficulty === 'easy' ? 1.15 : difficulty === 'challenging' ? 0.85 : 1))
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'title' | 'playing' | 'gameover'>('title');
  const [stageWon, setStageWon] = useState(false);
  const [score, setScore] = useState(0);
  const [hitsCount, setHitsCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TRACK_SECONDS);
  const [judgement, setJudgement] = useState<string>('');

  const audioCtxRef = useRef<AudioContext | null>(null);
  const notesRef = useRef<BeatNote[]>([]);
  const hitsRef = useRef(0);
  const comboRef = useRef(0);
  const flashRef = useRef<number[]>([0, 0, 0, 0]);
  const trackDurationRef = useRef<number>(TRACK_SECONDS);
  const reportedRef = useRef(false);
  const frozenRef = useRef(isTimeFrozen);
  frozenRef.current = isTimeFrozen;

  useEffect(() => {
    notesRef.current = [];
    hitsRef.current = 0;
    comboRef.current = 0;
    flashRef.current = [0, 0, 0, 0];
    trackDurationRef.current = TRACK_SECONDS;
    reportedRef.current = false;
    setStageWon(false);
    setScore(0);
    setHitsCount(0);
    setCombo(0);
    setTimeLeft(TRACK_SECONDS);
    setJudgement('');
    setPhase('title');
  }, [currentLevel]);

  const playLaneTone = (lane: number, accurate: boolean) => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = accurate ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(accurate ? LANE_FREQS[lane] : 130, ctx.currentTime);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    } catch {
      // ignore audio errors
    }
  };

  const finishStage = (won: boolean) => {
    const earned = won ? stageReward : 0;
    setStageWon(won);
    setScore(earned);
    setPhase('gameover');
    if (!reportedRef.current) {
      reportedRef.current = true;
      onRecordScore(earned, won);
    }
  };

  const triggerLaneHit = (lane: 0 | 1 | 2 | 3) => {
    if (phase !== 'playing') return;
    flashRef.current[lane] = 1;

    let closest: BeatNote | null = null;
    let bestDist = Infinity;
    for (const n of notesRef.current) {
      if (n.hit || n.lane !== lane) continue;
      const dist = Math.abs(n.y - 84);
      if (dist < bestDist) {
        bestDist = dist;
        closest = n;
      }
    }

    if (closest && bestDist <= hitWindow) {
      closest.hit = true;
      const isPerfect = bestDist <= 5.5;
      const isGreat = bestDist <= 10;
      comboRef.current += 1;
      hitsRef.current += 1;
      setHitsCount(hitsRef.current);
      setCombo(comboRef.current);
      setJudgement(isPerfect ? 'PERFECT' : isGreat ? 'GREAT' : 'GOOD');
      playLaneTone(lane, true);

      if (hitsRef.current >= targetHits) {
        finishStage(true);
      }
    } else {
      comboRef.current = 0;
      setCombo(0);
      setJudgement('MISS');
      playLaneTone(lane, false);
    }
  };

  const startGame = () => {
    notesRef.current = [];
    hitsRef.current = 0;
    comboRef.current = 0;
    flashRef.current = [0, 0, 0, 0];
    trackDurationRef.current = TRACK_SECONDS;
    reportedRef.current = false;
    setStageWon(false);
    setScore(0);
    setHitsCount(0);
    setCombo(0);
    setTimeLeft(TRACK_SECONDS);
    setJudgement('');
    setPhase('playing');
  };

  // Extra time (+15s track duration)
  useEffect(() => {
    if (extraTimeTick > 0 && phase === 'playing') {
      trackDurationRef.current += 15;
      setTimeLeft((t) => t + 15);
    }
  }, [extraTimeTick, phase]);

  // Hint / Skip auto-clears active notes cleanly toward stage goal
  useEffect(() => {
    if ((hintTick > 0 || skipTick > 0) && phase === 'playing') {
      let cleared = 0;
      for (const n of notesRef.current) {
        if (!n.hit) {
          n.hit = true;
          cleared++;
        }
      }
      const added = Math.max(2, cleared);
      hitsRef.current += added;
      comboRef.current += added;
      setHitsCount(hitsRef.current);
      setCombo(comboRef.current);
      setJudgement('PERFECT');
      if (hitsRef.current >= targetHits) {
        finishStage(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintTick, skipTick]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const idx = LANE_KEYS.indexOf(e.key.toLowerCase());
      if (idx !== -1) {
        e.preventDefault();
        triggerLaneHit(idx as 0 | 1 | 2 | 3);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    if (phase !== 'playing') return;

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let spawnTimer = 0.2;
    let noteId = 1;
    let lastSec = TRACK_SECONDS;

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      const dt = frozenRef.current ? rawDt * 0.45 : rawDt;
      lastTime = now;
      elapsed += dt;
      spawnTimer -= dt;

      const rem = Math.max(0, Math.ceil(trackDurationRef.current - elapsed));
      if (rem !== lastSec) {
        lastSec = rem;
        setTimeLeft(rem);
      }

      if (elapsed >= trackDurationRef.current) {
        finishStage(hitsRef.current >= targetHits);
        return;
      }

      if (spawnTimer <= 0 && elapsed < trackDurationRef.current - 1.2) {
        const baseInterval = Math.max(0.24, 0.56 - stageParams.progressT * 0.24);
        spawnTimer = baseInterval * (difficulty === 'easy' ? 1.15 : difficulty === 'challenging' ? 0.85 : 1);
        const lane = Math.floor(Math.random() * 4) as 0 | 1 | 2 | 3;
        notesRef.current.push({ id: noteId++, lane, y: -4, hit: false });
      }

      const speed = Math.round(42 * diffCfg.speedMultiplier * stageParams.speedScale);
      const nextNotes: BeatNote[] = [];
      for (const n of notesRef.current) {
        if (n.hit) continue;
        n.y += speed * dt;
        if (n.y > 102) {
          comboRef.current = 0;
          setCombo(0);
          setJudgement('MISS');
        } else {
          nextNotes.push(n);
        }
      }
      notesRef.current = nextNotes;

      for (let i = 0; i < 4; i++) {
        flashRef.current[i] = Math.max(0, flashRef.current[i] - dt * 5);
      }

      if (canvas && ctx) {
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        ctx.fillStyle = isLight ? '#f1f5f9' : '#090d1a';
        ctx.fillRect(0, 0, w, h);

        const laneW = w / 4;
        const hitY = h * 0.84;

        for (let i = 0; i < 4; i++) {
          const x = i * laneW;
          if (flashRef.current[i] > 0) {
            ctx.fillStyle = `${LANE_COLORS[i]}33`;
            ctx.fillRect(x, 0, laneW, h);
          }
          ctx.strokeStyle = isLight ? '#cbd5e1' : '#1e293b';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();

          ctx.strokeStyle = LANE_COLORS[i];
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(x + laneW / 2, hitY, 18, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.strokeStyle = isLight ? '#0f172a33' : '#ffffff33';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, hitY);
        ctx.lineTo(w, hitY);
        ctx.stroke();

        for (const n of notesRef.current) {
          const cx = n.lane * laneW + laneW / 2;
          const cy = (n.y / 100) * h;
          ctx.fillStyle = LANE_COLORS[n.lane];
          ctx.beginPath();
          ctx.arc(cx, cy, 15, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(cx, cy, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, isLight, difficulty, diffCfg.speedMultiplier, stageParams.speedScale, stageParams.progressT, targetHits, stageReward]);

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-950/90 border-rose-500/30 text-slate-100';

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className={`rounded-3xl border p-6 sm:p-8 shadow-2xl ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center text-rose-400">
              <Music className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black">
                {isAr ? 'إيقاع النيون الموسيقي' : 'Neon Beat Pulse'}
              </h2>
              <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {isAr
                  ? `المرحلة ${currentLevel}/${MAX_GAME_LEVEL} · الهدف: ${targetHits} نبضة · مكافأة الفوز: +${stageReward} نقطة`
                  : `Stage ${currentLevel}/${MAX_GAME_LEVEL} · Goal: ${targetHits} hits · Win Reward: +${stageReward} pts`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5" dir="ltr">
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              HITS: <span className="text-emerald-400">{hitsCount}/{targetHits}</span>
            </div>
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              BEST: <span className="text-amber-400">{Math.max(bestScore, score)}</span>
            </div>
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              {timeLeft}s
            </div>
          </div>
        </div>

        <div className="relative rounded-2xl border border-slate-800 overflow-hidden mb-3" dir="ltr">
          <canvas
            ref={canvasRef}
            width={560}
            height={340}
            className="w-full h-72 sm:h-80 block"
          />

          {phase === 'playing' && judgement && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-xl bg-slate-950/80 border border-slate-700 text-xs font-black text-amber-400 pointer-events-none">
              {judgement} · {combo}x
            </div>
          )}

          {phase === 'title' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 text-white p-6 text-center">
              <Music className="w-12 h-12 text-rose-400 mb-3" />
              <h3 className="text-xl font-black mb-2">
                {isAr ? `المرحلة ${currentLevel}: تحدي الإيقاع` : `Stage ${currentLevel}: Beat Sync`}
              </h3>
              <p className="text-xs text-slate-300 max-w-sm mb-5">
                {isAr
                  ? `أصب ${targetHits} نبضات خلال ${TRACK_SECONDS}ث للفوز بمكافأة +${stageReward} نقطة.`
                  : `Hit ${targetHits} notes within ${TRACK_SECONDS}s using D/F/J/K or lane pads for +${stageReward} pts.`}
              </p>
              <button
                type="button"
                data-start="true"
                onClick={startGame}
                className="px-7 py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 text-slate-950 font-black text-sm inline-flex items-center gap-2 transition"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>{isAr ? `ابدأ المرحلة ${currentLevel}` : `Start Stage ${currentLevel}`}</span>
              </button>
            </div>
          )}

          {phase === 'gameover' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-white p-6 text-center">
              <Trophy className={`w-11 h-11 mb-2 ${stageWon ? 'text-emerald-400' : 'text-rose-400'}`} />
              <h3 className="text-2xl font-black mb-1">
                {stageWon
                  ? isAr
                    ? `اكتملت المرحلة ${currentLevel}! (+${stageReward} نقطة)`
                    : `Stage ${currentLevel} Cleared! (+${stageReward} pts)`
                  : isAr
                  ? 'لم تكتمل النبضات المطلوبة'
                  : 'Stage Incomplete'}
              </h3>
              <p className="text-sm text-slate-300 mb-4">{hitsCount}/{targetHits} hits</p>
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
                  className="px-6 py-3 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-black text-sm inline-flex items-center gap-2 transition"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{isAr ? 'أعد التشغيل' : 'Replay Stage'}</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Interactive Touch/Click Lane Pads */}
        <div className="grid grid-cols-4 gap-2.5" dir="ltr">
          {LANE_LABELS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => triggerLaneHit(idx as 0 | 1 | 2 | 3)}
              disabled={phase !== 'playing'}
              style={{ borderColor: LANE_COLORS[idx] }}
              className={`py-3.5 rounded-2xl border-2 font-black text-sm transition active:scale-95 ${
                isLight ? 'bg-slate-100 text-slate-900' : 'bg-slate-900 text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};


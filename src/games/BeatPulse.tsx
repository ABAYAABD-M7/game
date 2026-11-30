import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../locales/translations';
import { Music, Play, RotateCcw, Trophy } from 'lucide-react';

interface BeatPulseProps {
  lang: Language;
  theme?: string;
  bestScore: number;
  onRecordScore: (score: number, won: boolean) => void;
}

interface BeatNote {
  id: number;
  lane: 0 | 1 | 2 | 3;
  y: number; // 0..100 (% height, hit line at 84)
  hit: boolean;
}

const LANE_KEYS = ['d', 'f', 'j', 'k'];
const LANE_LABELS = ['D', 'F', 'J', 'K'];
const LANE_FREQS = [261.63, 329.63, 392.0, 523.25]; // C4, E4, G4, C5
const LANE_COLORS = ['#06b6d4', '#10b981', '#f59e0b', '#f43f5e'];
const TRACK_SECONDS = 28;

export const BeatPulse: React.FC<BeatPulseProps> = ({
  lang,
  theme,
  bestScore,
  onRecordScore,
}) => {
  const isAr = lang === 'ar';
  const isLight = theme === 'light';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'title' | 'playing' | 'gameover'>('title');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TRACK_SECONDS);
  const [judgement, setJudgement] = useState<string>('');

  const audioCtxRef = useRef<AudioContext | null>(null);
  const notesRef = useRef<BeatNote[]>([]);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const flashRef = useRef<number[]>([0, 0, 0, 0]);
  const reportedRef = useRef(false);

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

  const triggerLaneHit = (lane: 0 | 1 | 2 | 3) => {
    if (phase !== 'playing') return;
    flashRef.current[lane] = 1;

    // Hit line is y = 84%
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

    if (closest && bestDist <= 14) {
      closest.hit = true;
      const isPerfect = bestDist <= 5.5;
      const isGreat = bestDist <= 10;
      const base = isPerfect ? 150 : isGreat ? 100 : 60;
      comboRef.current += 1;
      const gained = base + Math.min(120, comboRef.current * 10);
      scoreRef.current += gained;
      setScore(scoreRef.current);
      setCombo(comboRef.current);
      setJudgement(isPerfect ? 'PERFECT' : isGreat ? 'GREAT' : 'GOOD');
      playLaneTone(lane, true);
    } else {
      comboRef.current = 0;
      setCombo(0);
      setJudgement('MISS');
      playLaneTone(lane, false);
    }
  };

  const startGame = () => {
    notesRef.current = [];
    scoreRef.current = 0;
    comboRef.current = 0;
    flashRef.current = [0, 0, 0, 0];
    reportedRef.current = false;
    setScore(0);
    setCombo(0);
    setTimeLeft(TRACK_SECONDS);
    setJudgement('');
    setPhase('playing');
  };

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
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;
      spawnTimer -= dt;

      const rem = Math.max(0, Math.ceil(TRACK_SECONDS - elapsed));
      if (rem !== lastSec) {
        lastSec = rem;
        setTimeLeft(rem);
      }

      if (elapsed >= TRACK_SECONDS) {
        setPhase('gameover');
        if (!reportedRef.current) {
          reportedRef.current = true;
          onRecordScore(scoreRef.current, scoreRef.current >= 900);
        }
        return;
      }

      if (spawnTimer <= 0 && elapsed < TRACK_SECONDS - 1.5) {
        spawnTimer = 0.44;
        const lane = Math.floor(Math.random() * 4) as 0 | 1 | 2 | 3;
        notesRef.current.push({ id: noteId++, lane, y: -4, hit: false });
      }

      const speed = 46; // % height per second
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

        // Background
        ctx.fillStyle = isLight ? '#f1f5f9' : '#090d1a';
        ctx.fillRect(0, 0, w, h);

        const laneW = w / 4;
        const hitY = h * 0.84;

        // Lanes & Hit pads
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

          // Receptor circle
          ctx.strokeStyle = LANE_COLORS[i];
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(x + laneW / 2, hitY, 18, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Hit line
        ctx.strokeStyle = isLight ? '#0f172a33' : '#ffffff33';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, hitY);
        ctx.lineTo(w, hitY);
        ctx.stroke();

        // Falling Notes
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
  }, [phase, isLight, onRecordScore]);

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
                  ? 'اضغط D F J K أو انقر المسارات عند وصول النبضات للدائرة'
                  : 'Hit D, F, J, K or tap the 4 lanes when notes align with the receptors'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5" dir="ltr">
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              BEST: <span className="text-amber-400">{Math.max(bestScore, score)}</span>
            </div>
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              SCORE: <span className="text-rose-400">{score}</span>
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
                {isAr ? 'تحدى الإيقاع!' : 'Sync With the Beat!'}
              </h3>
              <p className="text-xs text-slate-300 max-w-sm mb-5">
                {isAr
                  ? 'استخدم المفاتيح D و F و J و K أو اضغط على الأزرار الأربعة بالأسفل.'
                  : 'Press D / F / J / K on your keyboard or tap the 4 pads below in time.'}
              </p>
              <button
                type="button"
                data-start="true"
                onClick={startGame}
                className="px-7 py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 text-slate-950 font-black text-sm inline-flex items-center gap-2 transition"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>{isAr ? 'ابدأ الإيقاع' : 'Start Beat Track'}</span>
              </button>
            </div>
          )}

          {phase === 'gameover' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-white p-6 text-center">
              <Trophy className="w-11 h-11 text-amber-400 mb-2" />
              <h3 className="text-2xl font-black mb-1">
                {isAr ? 'انتهى المقطع!' : 'Track Complete!'}
              </h3>
              <p className="text-sm text-slate-300 mb-4">{score} pts</p>
              <button
                type="button"
                data-start="true"
                onClick={startGame}
                className="px-6 py-3 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-black text-sm inline-flex items-center gap-2 transition"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isAr ? 'أعد التشغيل' : 'Play Again'}</span>
              </button>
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

import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../locales/translations';
import {
  TYPING_WORDS_AR,
  TYPING_WORDS_EN,
  calculateTypingAccuracy,
  calculateTypingWpm,
} from '../utils/typingWords';
import { sfx } from '../utils/audio';
import { Keyboard, Play, RotateCcw, Trophy, Heart } from 'lucide-react';

interface TypingBlitzProps {
  lang: Language;
  theme?: string;
  bestScore: number;
  onRecordScore: (score: number, won: boolean) => void;
}

interface ActiveWord {
  id: number;
  text: string;
  xPct: number; // progress from 0 (right/spawn) to 100 (left breach)
  lane: number;
  speed: number;
}

export const TypingBlitz: React.FC<TypingBlitzProps> = ({
  lang,
  theme,
  bestScore,
  onRecordScore,
}) => {
  const isAr = lang === 'ar';
  const isLight = theme === 'light';

  const [wordLang, setWordLang] = useState<'en' | 'ar'>(lang);
  const [phase, setPhase] = useState<'title' | 'playing' | 'gameover'>('title');
  const [typed, setTyped] = useState('');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [combo, setCombo] = useState(0);
  const [wpm, setWpm] = useState(0);
  const [accuracy, setAccuracy] = useState(100);
  const [wordsCleared, setWordsCleared] = useState(0);
  const [activeWords, setActiveWords] = useState<ActiveWord[]>([]);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const startTimeRef = useRef<number>(0);
  const correctCharsRef = useRef(0);
  const totalKeysRef = useRef(0);
  const correctKeysRef = useRef(0);
  const nextIdRef = useRef(1);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const reportedRef = useRef(false);

  const pickWord = (currentCleared: number): string => {
    const bank = wordLang === 'ar' ? TYPING_WORDS_AR : TYPING_WORDS_EN;
    const maxTier = currentCleared >= 14 ? 3 : currentCleared >= 6 ? 2 : 1;
    const pool = bank.filter((w) => w.tier <= maxTier);
    return pool[Math.floor(Math.random() * pool.length)].text;
  };

  const startGame = () => {
    sfx.playClick();
    startTimeRef.current = performance.now();
    correctCharsRef.current = 0;
    totalKeysRef.current = 0;
    correctKeysRef.current = 0;
    nextIdRef.current = 1;
    scoreRef.current = 0;
    livesRef.current = 3;
    reportedRef.current = false;

    setTyped('');
    setScore(0);
    setLives(3);
    setCombo(0);
    setWpm(0);
    setAccuracy(100);
    setWordsCleared(0);
    setActiveWords([
      {
        id: nextIdRef.current++,
        text: pickWord(0),
        xPct: 4,
        lane: 0,
        speed: 9.5,
      },
      {
        id: nextIdRef.current++,
        text: pickWord(0),
        xPct: 18,
        lane: 1,
        speed: 8.5,
      },
    ]);
    setPhase('playing');
    window.setTimeout(() => inputRef.current?.focus(), 40);
  };

  useEffect(() => {
    if (phase !== 'playing') return;

    let lastTick = performance.now();
    let spawnCooldown = 1.6;

    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTick) / 1000);
      lastTick = now;
      spawnCooldown -= dt;

      const elapsedSec = (now - startTimeRef.current) / 1000;
      setWpm(calculateTypingWpm(correctCharsRef.current, elapsedSec));

      setActiveWords((prev) => {
        let breached = 0;
        const moved: ActiveWord[] = [];
        for (const w of prev) {
          const nx = w.xPct + w.speed * dt;
          if (nx >= 92) {
            breached++;
          } else {
            moved.push({ ...w, xPct: nx });
          }
        }

        if (breached > 0) {
          sfx.playError();
          livesRef.current = Math.max(0, livesRef.current - breached);
          setLives(livesRef.current);
          setCombo(0);

          if (livesRef.current <= 0) {
            setPhase('gameover');
            if (!reportedRef.current) {
              reportedRef.current = true;
              onRecordScore(scoreRef.current, scoreRef.current >= 500);
            }
            return [];
          }
        }

        if ((spawnCooldown <= 0 || moved.length === 0) && moved.length < 4) {
          spawnCooldown = Math.max(1.1, 2.3 - wordsCleared * 0.04);
          const usedLanes = new Set(moved.map((m) => m.lane));
          const freeLanes = [0, 1, 2].filter((l) => !usedLanes.has(l));
          const lane = freeLanes.length > 0 ? freeLanes[Math.floor(Math.random() * freeLanes.length)] : Math.floor(Math.random() * 3);
          moved.push({
            id: nextIdRef.current++,
            text: pickWord(wordsCleared),
            xPct: 2,
            lane,
            speed: 8.5 + Math.min(8, wordsCleared * 0.35) + Math.random() * 2.5,
          });
        }

        return moved;
      });
    }, 60);

    return () => window.clearInterval(timer);
  }, [phase, wordsCleared, wordLang, onRecordScore]);

  const handleInputChange = (value: string) => {
    if (phase !== 'playing') return;
    totalKeysRef.current++;

    const cleaned = value.trim();
    const matched = activeWords.find(
      (w) => w.text.toLowerCase() === cleaned.toLowerCase()
    );

    if (matched) {
      sfx.playSuccess();
      correctKeysRef.current++;
      correctCharsRef.current += matched.text.length;
      const nextCombo = combo + 1;
      const pts = matched.text.length * 22 + Math.min(100, nextCombo * 12);
      scoreRef.current += pts;
      setScore(scoreRef.current);
      setCombo(nextCombo);
      setWordsCleared((c) => c + 1);
      setTyped('');
      setActiveWords((prev) => prev.filter((w) => w.id !== matched.id));
    } else {
      const hasPrefix = activeWords.some((w) =>
        w.text.toLowerCase().startsWith(cleaned.toLowerCase())
      );
      if (hasPrefix || cleaned.length === 0) {
        correctKeysRef.current++;
      }
      setTyped(value);
    }

    setAccuracy(calculateTypingAccuracy(correctKeysRef.current, totalKeysRef.current));
  };

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-950/90 border-cyan-500/30 text-slate-100';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className={`rounded-3xl border p-6 sm:p-8 shadow-2xl ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
              <Keyboard className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black">
                {isAr ? 'تحدي الطباعة السريعة' : 'Cyber Typing Blitz'}
              </h2>
              <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {isAr
                  ? 'اكتب الكلمات المندفعة قبل اختراق جدار الحماية'
                  : 'Type incoming neon data words before they breach the firewall'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap" dir="ltr">
            <div className="flex items-center gap-1 p-1 rounded-xl border border-slate-700/50 bg-slate-900/60">
              <button
                type="button"
                onClick={() => setWordLang('en')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                  wordLang === 'en' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setWordLang('ar')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                  wordLang === 'ar' ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                AR
              </button>
            </div>
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              BEST: <span className="text-amber-400">{Math.max(bestScore, score)}</span>
            </div>
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              SCORE: <span className="text-cyan-400">{score}</span>
            </div>
          </div>
        </div>

        {/* Live Telemetry */}
        <div className="grid grid-cols-4 gap-2.5 mb-5 text-center" dir="ltr">
          <div className={`rounded-2xl border py-2 px-2 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
            <div className="text-[10px] text-slate-400 uppercase font-bold">WPM</div>
            <div className="text-base font-black text-cyan-400 tabular-nums">{wpm}</div>
          </div>
          <div className={`rounded-2xl border py-2 px-2 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
            <div className="text-[10px] text-slate-400 uppercase font-bold">ACC</div>
            <div className="text-base font-black text-emerald-400 tabular-nums">{accuracy}%</div>
          </div>
          <div className={`rounded-2xl border py-2 px-2 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
            <div className="text-[10px] text-slate-400 uppercase font-bold">COMBO</div>
            <div className="text-base font-black text-amber-400 tabular-nums">{combo}x</div>
          </div>
          <div className={`rounded-2xl border py-2 px-2 flex flex-col items-center justify-center ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
            <div className="text-[10px] text-slate-400 uppercase font-bold mb-0.5">SHIELD</div>
            <div className="flex items-center gap-1">
              {[0, 1, 2].map((i) => (
                <Heart
                  key={i}
                  className={`w-3.5 h-3.5 ${
                    i < lives ? 'fill-rose-500 text-rose-500' : 'text-slate-600'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Word Stream Lanes */}
        <div
          dir="ltr"
          className={`relative h-56 rounded-2xl border overflow-hidden mb-4 ${
            isLight ? 'bg-slate-100 border-slate-300' : 'bg-slate-900 border-slate-800'
          }`}
        >
          {/* Breach Danger Line on Right */}
          <div className="absolute right-4 top-0 bottom-0 w-0.5 bg-rose-500/50" />

          {phase === 'title' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center z-10">
              <p className={`text-sm mb-4 max-w-md ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                {isAr
                  ? 'اختر لغة الكلمات (EN / AR) ثم اكتب الكلمات المتجهة نحو الخط الأحمر.'
                  : 'Pick EN or AR word stream above and type words before they cross the red firewall line.'}
              </p>
              <button
                type="button"
                data-start="true"
                onClick={startGame}
                className="px-6 py-3 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-sm inline-flex items-center gap-2 transition"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>{isAr ? 'ابدأ الطباعة' : 'Start Typing Blitz'}</span>
              </button>
            </div>
          )}

          {phase === 'playing' &&
            activeWords.map((w) => {
              const isMatching =
                typed.trim().length > 0 &&
                w.text.toLowerCase().startsWith(typed.trim().toLowerCase());
              return (
                <div
                  key={w.id}
                  style={{
                    left: `${w.xPct}%`,
                    top: `${16 + w.lane * 28}%`,
                  }}
                  dir={wordLang === 'ar' ? 'rtl' : 'ltr'}
                  className={`absolute px-3.5 py-1.5 rounded-xl border text-sm font-black tracking-wide shadow-md transition-colors ${
                    isMatching
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                      : isLight
                      ? 'bg-white text-slate-900 border-slate-300'
                      : 'bg-slate-950 text-cyan-300 border-cyan-500/40'
                  }`}
                >
                  {w.text}
                </div>
              );
            })}

          {phase === 'gameover' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 text-white p-4 text-center z-10">
              <Trophy className="w-10 h-10 text-amber-400 mb-2" />
              <h3 className="text-xl font-black mb-1">
                {isAr ? 'اخترق الجدار!' : 'Firewall Breached!'}
              </h3>
              <p className="text-xs text-slate-300 mb-4">
                {score} pts · {wordsCleared} words · {wpm} WPM · {accuracy}% acc
              </p>
              <button
                type="button"
                data-start="true"
                onClick={startGame}
                className="px-6 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs inline-flex items-center gap-2 transition"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isAr ? 'أعد المحاولة' : 'Play Again'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Typing Input */}
        <input
          ref={inputRef}
          type="text"
          data-testid="typing-blitz-input"
          disabled={phase !== 'playing'}
          value={typed}
          dir={wordLang === 'ar' ? 'rtl' : 'ltr'}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder={
            phase === 'playing'
              ? wordLang === 'ar'
                ? 'اكتب الكلمة هنا...'
                : 'Type active word here...'
              : isAr
              ? 'اضغط ابدأ للعب...'
              : 'Press Start to type...'
          }
          className={`w-full px-4 py-3.5 rounded-2xl border text-base font-bold focus:outline-none focus:border-cyan-400 transition ${
            isLight
              ? 'bg-slate-50 border-slate-300 text-slate-900 placeholder-slate-400'
              : 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
          }`}
        />
      </div>
    </div>
  );
};

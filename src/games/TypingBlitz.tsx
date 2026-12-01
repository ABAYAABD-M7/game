import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../locales/translations';
import {
  TYPING_WORDS_AR,
  TYPING_WORDS_EN,
  calculateTypingAccuracy,
  calculateTypingWpm,
} from '../utils/typingWords';
import { sfx } from '../utils/audio';
import { DIFFICULTY_CONFIGS, GamePowerUpProps } from '../utils/storeAndDifficulty';
import {
  MAX_GAME_LEVEL,
  calculateStageRewardPoints,
  getStageDifficultyParams,
} from '../utils/stageProgression';
import { Keyboard, Play, RotateCcw, Trophy, Heart, ArrowRight } from 'lucide-react';

interface TypingBlitzProps extends GamePowerUpProps {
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
  const targetWordsGoal = Math.min(18, 3 + Math.floor((currentLevel - 1) / 3));
  const baseSpeed = (7.2 + stageParams.progressT * 7.5) * diffCfg.speedMultiplier;

  const [wordLang, setWordLang] = useState<'en' | 'ar'>(lang);
  const [phase, setPhase] = useState<'title' | 'playing' | 'gameover'>('title');
  const [stageWon, setStageWon] = useState(false);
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
  const livesRef = useRef(3);
  const clearedRef = useRef(0);
  const reportedRef = useRef(false);

  const pickWord = (): string => {
    const bank = wordLang === 'ar' ? TYPING_WORDS_AR : TYPING_WORDS_EN;
    const maxTier = currentLevel >= 26 ? 3 : currentLevel >= 12 ? 2 : 1;
    const pool = bank.filter((w) => w.tier <= maxTier);
    return pool[Math.floor(Math.random() * pool.length)].text;
  };

  const finishStage = (won: boolean) => {
    setStageWon(won);
    setPhase('gameover');
    setActiveWords([]);
    if (!reportedRef.current) {
      reportedRef.current = true;
      const earned = won ? stageReward : 0;
      setScore(earned);
      onRecordScore(earned, won);
    }
  };

  const startGame = () => {
    sfx.playClick();
    startTimeRef.current = performance.now();
    correctCharsRef.current = 0;
    totalKeysRef.current = 0;
    correctKeysRef.current = 0;
    nextIdRef.current = 1;
    livesRef.current = 3;
    clearedRef.current = 0;
    reportedRef.current = false;

    setStageWon(false);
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
        text: pickWord(),
        xPct: 4,
        lane: 0,
        speed: baseSpeed + 0.8,
      },
      {
        id: nextIdRef.current++,
        text: pickWord(),
        xPct: 18,
        lane: 1,
        speed: baseSpeed,
      },
    ]);
    setPhase('playing');
    window.setTimeout(() => inputRef.current?.focus(), 40);
  };

  useEffect(() => {
    clearedRef.current = 0;
    reportedRef.current = false;
    setStageWon(false);
    setWordsCleared(0);
    setScore(0);
    setActiveWords([]);
    setPhase('title');
  }, [currentLevel]);

  // Extra time restores +1 shield heart (max 4)
  useEffect(() => {
    if (extraTimeTick > 0 && phase === 'playing') {
      livesRef.current = Math.min(4, livesRef.current + 1);
      setLives(livesRef.current);
    }
  }, [extraTimeTick, phase]);

  // Hint clears closest incoming word
  useEffect(() => {
    if (hintTick > 0 && phase === 'playing') {
      setActiveWords((prev) => {
        if (prev.length === 0) return prev;
        const sorted = [...prev].sort((a, b) => b.xPct - a.xPct);
        const target = sorted[0];
        const nextCleared = clearedRef.current + 1;
        clearedRef.current = nextCleared;
        setWordsCleared(nextCleared);
        if (nextCleared >= targetWordsGoal) {
          finishStage(true);
          return [];
        }
        return prev.filter((w) => w.id !== target.id);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintTick]);

  // Skip clears all active words toward goal
  useEffect(() => {
    if (skipTick > 0 && phase === 'playing') {
      setActiveWords((prev) => {
        const nextCleared = clearedRef.current + Math.max(1, prev.length);
        clearedRef.current = nextCleared;
        setWordsCleared(nextCleared);
        if (nextCleared >= targetWordsGoal) {
          finishStage(true);
        }
        return [];
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipTick]);

  useEffect(() => {
    if (phase !== 'playing') return;

    let lastTick = performance.now();
    let spawnCooldown = 1.5;

    const timer = window.setInterval(() => {
      const now = performance.now();
      const rawDt = Math.min(0.1, (now - lastTick) / 1000);
      const dt = isTimeFrozen ? 0 : rawDt;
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
            finishStage(false);
            return [];
          }
        }

        if ((spawnCooldown <= 0 || moved.length === 0) && moved.length < 4) {
          spawnCooldown = Math.max(0.95, 2.2 - stageParams.progressT * 0.9);
          const usedLanes = new Set(moved.map((m) => m.lane));
          const freeLanes = [0, 1, 2].filter((l) => !usedLanes.has(l));
          const lane = freeLanes.length > 0 ? freeLanes[Math.floor(Math.random() * freeLanes.length)] : Math.floor(Math.random() * 3);
          moved.push({
            id: nextIdRef.current++,
            text: pickWord(),
            xPct: 2,
            lane,
            speed: baseSpeed + Math.random() * 2.2,
          });
        }

        return moved;
      });
    }, 60);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, wordLang, isTimeFrozen, baseSpeed, stageReward]);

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
      const nextCleared = clearedRef.current + 1;
      clearedRef.current = nextCleared;

      setCombo(nextCombo);
      setWordsCleared(nextCleared);
      setTyped('');
      setActiveWords((prev) => prev.filter((w) => w.id !== matched.id));

      if (nextCleared >= targetWordsGoal) {
        finishStage(true);
      }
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
                  ? `المرحلة ${currentLevel}/${MAX_GAME_LEVEL} · الهدف: ${targetWordsGoal} كلمة · المكافأة: +${stageReward} نقطة`
                  : `Stage ${currentLevel}/${MAX_GAME_LEVEL} · Goal: ${targetWordsGoal} words · Reward: +${stageReward} pts`}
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
              WORDS: <span className="text-emerald-400">{wordsCleared}/{targetWordsGoal}</span>
            </div>
            <div className={`px-3 py-1.5 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              BEST: <span className="text-amber-400">{Math.max(bestScore, score)}</span>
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
          <div className="absolute right-4 top-0 bottom-0 w-0.5 bg-rose-500/50" />

          {phase === 'title' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center z-10">
              <p className={`text-sm mb-4 max-w-md ${isLight ? 'text-slate-700' : 'text-slate-300'}`}>
                {isAr
                  ? `المرحلة ${currentLevel}: اكتب ${targetWordsGoal} كلمات قبل اختراق الجدار للفوز بـ +${stageReward} نقطة.`
                  : `Stage ${currentLevel}: Type ${targetWordsGoal} words before firewall breach to earn +${stageReward} pts.`}
              </p>
              <button
                type="button"
                data-start="true"
                onClick={startGame}
                className="px-6 py-3 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-sm inline-flex items-center gap-2 transition"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                <span>{isAr ? `ابدأ المرحلة ${currentLevel}` : `Start Stage ${currentLevel}`}</span>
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
              <Trophy className={`w-10 h-10 mb-2 ${stageWon ? 'text-emerald-400' : 'text-rose-400'}`} />
              <h3 className="text-xl font-black mb-1">
                {stageWon
                  ? isAr
                    ? `اكتملت المرحلة ${currentLevel}! (+${stageReward} نقطة)`
                    : `Stage ${currentLevel} Cleared! (+${stageReward} pts)`
                  : isAr
                  ? 'اخترق الجدار!'
                  : 'Firewall Breached!'}
              </h3>
              <p className="text-xs text-slate-300 mb-4">
                {wordsCleared}/{targetWordsGoal} words · {wpm} WPM · {accuracy}% acc
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {stageWon && currentLevel < MAX_GAME_LEVEL && onSelectStage && (
                  <button
                    type="button"
                    data-testid="next-stage-btn"
                    onClick={() => onSelectStage(currentLevel + 1)}
                    className="px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 transition"
                  >
                    <span>{isAr ? `المرحلة ${currentLevel + 1}` : `Next Stage (${currentLevel + 1})`}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  data-start="true"
                  onClick={startGame}
                  className="px-5 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs inline-flex items-center gap-2 transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isAr ? 'أعد المحاولة' : 'Replay Stage'}</span>
                </button>
              </div>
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

import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../locales/translations';
import { GEO_QUESTIONS, GeoQuestion } from '../utils/geographyQuestions';
import { DIFFICULTY_CONFIGS, GamePowerUpProps } from '../utils/storeAndDifficulty';
import {
  MAX_GAME_LEVEL,
  calculateStageRewardPoints,
} from '../utils/stageProgression';
import { sfx } from '../utils/audio';
import { Globe, Play, RotateCcw, Trophy, CheckCircle2, XCircle, Compass, ArrowRight } from 'lucide-react';

interface GeographyTriviaProps extends GamePowerUpProps {
  lang: Language;
  theme?: string;
  bestScore: number;
  onRecordScore: (score: number, won: boolean) => void;
}

export const GeographyTrivia: React.FC<GeographyTriviaProps> = ({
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
  const stageReward = calculateStageRewardPoints(currentLevel, scoreMultiplier);
  const roundSize = Math.min(7, 3 + Math.floor((currentLevel - 1) / 10));
  const requiredCorrect = currentLevel <= 25
    ? Math.max(2, Math.ceil(roundSize * 0.65))
    : Math.max(3, Math.ceil(roundSize * 0.8));
  const secondsPerQ = Math.max(
    8,
    Math.round((22 - (currentLevel - 1) * 0.25) * diffCfg.timeMultiplier)
  );

  const [phase, setPhase] = useState<'title' | 'playing' | 'gameover'>('title');
  const [stageWon, setStageWon] = useState(false);
  const [questions, setQuestions] = useState<GeoQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(secondsPerQ);
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);
  const [eliminatedIndices, setEliminatedIndices] = useState<number[]>([]);

  const reportedRef = useRef(false);
  const currentQ = questions[index];

  useEffect(() => {
    reportedRef.current = false;
    setStageWon(false);
    setQuestions([]);
    setIndex(0);
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    setTimeLeft(secondsPerQ);
    setPickedIndex(null);
    setEliminatedIndices([]);
    setPhase('title');
  }, [currentLevel, secondsPerQ]);

  const startQuiz = () => {
    sfx.playClick();
    const total = GEO_QUESTIONS.length;
    const picked: GeoQuestion[] = [];
    for (let i = 0; i < roundSize; i++) {
      picked.push(GEO_QUESTIONS[((currentLevel - 1) * 3 + i * 5) % total]);
    }
    reportedRef.current = false;
    setStageWon(false);
    setQuestions(picked);
    setIndex(0);
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    setTimeLeft(secondsPerQ);
    setPickedIndex(null);
    setEliminatedIndices([]);
    setPhase('playing');
  };

  // Extra time (+15s)
  useEffect(() => {
    if (extraTimeTick > 0 && phase === 'playing' && pickedIndex === null) {
      setTimeLeft((prev) => prev + 15);
    }
  }, [extraTimeTick, phase, pickedIndex]);

  // Smart Hint: Eliminate 2 wrong options
  useEffect(() => {
    if (hintTick > 0 && phase === 'playing' && pickedIndex === null && currentQ) {
      const wrongOpts = [0, 1, 2, 3].filter(
        (idx) => idx !== currentQ.correctIndex && !eliminatedIndices.includes(idx)
      );
      setEliminatedIndices((prev) => [...prev, ...wrongOpts.slice(0, 2)]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintTick]);

  const finishStage = (finalCorrect: number) => {
    const won = finalCorrect >= requiredCorrect;
    const earned = won ? stageReward : 0;
    setStageWon(won);
    setScore(earned);
    setPhase('gameover');
    if (!reportedRef.current) {
      reportedRef.current = true;
      onRecordScore(earned, won);
    }
  };

  // Question Skip: Count question as correct and advance
  useEffect(() => {
    if (skipTick > 0 && phase === 'playing' && currentQ) {
      const nextCorrect = correctCount + 1;
      setCorrectCount(nextCorrect);
      if (index + 1 >= questions.length) {
        finishStage(nextCorrect);
      } else {
        setIndex((i) => i + 1);
        setPickedIndex(null);
        setEliminatedIndices([]);
        setTimeLeft(secondsPerQ);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipTick]);

  useEffect(() => {
    if (phase !== 'playing' || pickedIndex !== null || isTimeFrozen) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          sfx.playError();
          setPickedIndex(-1);
          setStreak(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, pickedIndex, index, isTimeFrozen]);

  const handleSelectOption = (optIdx: number) => {
    if (phase !== 'playing' || pickedIndex !== null || !currentQ) return;
    setPickedIndex(optIdx);

    const isCorrect = optIdx === currentQ.correctIndex;
    if (isCorrect) {
      sfx.playSuccess();
      setStreak((st) => st + 1);
      setCorrectCount((c) => c + 1);
    } else {
      sfx.playError();
      setStreak(0);
    }
  };

  const handleNextQuestion = () => {
    sfx.playClick();
    if (index + 1 >= questions.length) {
      finishStage(correctCount);
    } else {
      setIndex((i) => i + 1);
      setPickedIndex(null);
      setEliminatedIndices([]);
      setTimeLeft(secondsPerQ);
    }
  };

  const cardBg = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-950/90 border-emerald-500/30 text-slate-100';

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className={`rounded-3xl border p-6 sm:p-8 shadow-2xl ${cardBg}`}>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Globe className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black">
                {isAr ? 'تحدي الجغرافيا العالمية' : 'World Geography Trivia'}
              </h2>
              <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {isAr
                  ? `المرحلة ${currentLevel}/${MAX_GAME_LEVEL} · المطلوب ${requiredCorrect}/${roundSize} · ${secondsPerQ}ث/سؤال · +${stageReward} نقطة`
                  : `Stage ${currentLevel}/${MAX_GAME_LEVEL} · Pass ${requiredCorrect}/${roundSize} · ${secondsPerQ}s/Q · +${stageReward} pts`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5" dir="ltr">
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <span className="text-slate-400 me-1.5">PASS:</span>
              <span className="text-emerald-400">{correctCount}/{requiredCorrect}</span>
            </div>
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <span className="text-slate-400 me-1.5">{isAr ? 'الأفضل' : 'BEST'}:</span>
              <span className="text-amber-400">{Math.max(bestScore, score)}</span>
            </div>
          </div>
        </div>

        {phase === 'title' && (
          <div className="py-12 text-center flex flex-col items-center">
            <Compass className="w-14 h-14 text-emerald-400 mb-3" />
            <h3 className="text-xl font-black mb-2">
              {isAr ? `المرحلة ${currentLevel}: ${roundSize} أسئلة جغرافية` : `Stage ${currentLevel}: ${roundSize}-Question Atlas`}
            </h3>
            <p className={`text-sm max-w-md mb-6 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              {isAr
                ? `أجب عن ${requiredCorrect} من أصل ${roundSize} أسئلة بشكل صحيح خلال ${secondsPerQ}ث لكل سؤال لتربح +${stageReward} نقطة.`
                : `Answer at least ${requiredCorrect} of ${roundSize} questions within ${secondsPerQ}s each to win +${stageReward} pts.`}
            </p>
            <button
              type="button"
              data-start="true"
              onClick={startQuiz}
              className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-sm shadow-xl flex items-center gap-2 transition"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>{isAr ? `ابدأ المرحلة ${currentLevel}` : `Start Stage ${currentLevel}`}</span>
            </button>
          </div>
        )}

        {phase === 'playing' && currentQ && (
          <div>
            <div className="flex items-center justify-between text-xs font-bold mb-3" dir="ltr">
              <span className="text-emerald-400">
                Q {index + 1} / {questions.length} · {isAr ? currentQ.regionAr : currentQ.regionEn}
              </span>
              <span className={isTimeFrozen ? 'text-sky-400' : timeLeft <= 4 ? 'text-rose-400' : 'text-amber-400'}>
                {isTimeFrozen ? '❄️ ' : ''}{timeLeft}s · {streak}x {isAr ? 'سلسلة' : 'Streak'}
              </span>
            </div>

            <div className={`p-5 rounded-2xl border mb-5 ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <h3 className="text-lg sm:text-xl font-bold leading-relaxed">
                {isAr ? currentQ.questionAr : currentQ.questionEn}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
              {(isAr ? currentQ.optionsAr : currentQ.optionsEn).map((opt, optIdx) => {
                const answered = pickedIndex !== null;
                const isEliminated = eliminatedIndices.includes(optIdx);
                const isCorrectOpt = optIdx === currentQ.correctIndex;
                const isPickedWrong = answered && pickedIndex === optIdx && !isCorrectOpt;

                let btnClass = isLight
                  ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-100';

                if (isEliminated && !answered) {
                  btnClass = 'opacity-30 line-through border-slate-800 bg-slate-900/30 text-slate-500 cursor-not-allowed';
                } else if (answered) {
                  if (isCorrectOpt) {
                    btnClass = 'bg-emerald-500/20 border-emerald-500 text-emerald-400';
                  } else if (isPickedWrong) {
                    btnClass = 'bg-rose-500/20 border-rose-500 text-rose-400';
                  } else {
                    btnClass = isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-400'
                      : 'bg-slate-900/50 border-slate-800 text-slate-500';
                  }
                }

                return (
                  <button
                    key={optIdx}
                    type="button"
                    data-testid={`geo-option-${optIdx}`}
                    disabled={answered || isEliminated}
                    onClick={() => handleSelectOption(optIdx)}
                    className={`p-4 rounded-2xl border text-start font-bold text-sm flex items-center justify-between gap-2 transition ${btnClass}`}
                  >
                    <span>{opt}</span>
                    {answered && isCorrectOpt && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                    {answered && isPickedWrong && <XCircle className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {pickedIndex !== null && (
              <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isLight ? 'bg-emerald-50 border-emerald-200' : 'bg-emerald-950/30 border-emerald-500/30'}`}>
                <p className={`text-xs sm:text-sm ${isLight ? 'text-slate-700' : 'text-slate-200'}`}>
                  {isAr ? currentQ.factAr : currentQ.factEn}
                </p>
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs shrink-0 transition"
                >
                  {index + 1 >= questions.length
                    ? isAr
                      ? 'عرض النتيجة'
                      : 'Finish Stage'
                    : isAr
                    ? 'السؤال التالي'
                    : 'Next Question'}
                </button>
              </div>
            )}
          </div>
        )}

        {phase === 'gameover' && (
          <div className="py-10 text-center flex flex-col items-center">
            <Trophy className={`w-12 h-12 mb-3 ${stageWon ? 'text-emerald-400' : 'text-rose-400'}`} />
            <h3 className="text-2xl font-black mb-1">
              {stageWon
                ? isAr
                  ? `اجتزت المرحلة ${currentLevel}! (+${stageReward} نقطة)`
                  : `Stage ${currentLevel} Cleared! (+${stageReward} pts)`
                : isAr
                ? 'لم يتحقق شرط الاجتياز'
                : 'Stage Incomplete'}
            </h3>
            <p className={`text-sm mb-5 ${isLight ? 'text-slate-600' : 'text-slate-300'}`} dir="ltr">
              {correctCount} / {questions.length} {isAr ? `صحيح (المطلوب ${requiredCorrect})` : `correct (needed ${requiredCorrect})`}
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
                onClick={startQuiz}
                className="px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm inline-flex items-center gap-2 transition"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isAr ? 'أعد المرحلة' : 'Replay Stage'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};


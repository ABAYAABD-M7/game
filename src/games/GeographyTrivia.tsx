import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../locales/translations';
import { GEO_QUESTIONS, GeoQuestion, scoreGeographyAnswer } from '../utils/geographyQuestions';
import { sfx } from '../utils/audio';
import { Globe, Play, RotateCcw, Trophy, CheckCircle2, XCircle, Compass } from 'lucide-react';

interface GeographyTriviaProps {
  lang: Language;
  theme?: string;
  bestScore: number;
  onRecordScore: (score: number, won: boolean) => void;
}

const ROUND_SIZE = 8;
const SECONDS_PER_Q = 15;

export const GeographyTrivia: React.FC<GeographyTriviaProps> = ({
  lang,
  theme,
  bestScore,
  onRecordScore,
}) => {
  const isAr = lang === 'ar';
  const isLight = theme === 'light';

  const [phase, setPhase] = useState<'title' | 'playing' | 'gameover'>('title');
  const [questions, setQuestions] = useState<GeoQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SECONDS_PER_Q);
  const [pickedIndex, setPickedIndex] = useState<number | null>(null);

  const reportedRef = useRef(false);
  const currentQ = questions[index];

  const startQuiz = () => {
    sfx.playClick();
    const shuffled = [...GEO_QUESTIONS].sort(() => Math.random() - 0.5).slice(0, ROUND_SIZE);
    reportedRef.current = false;
    setQuestions(shuffled);
    setIndex(0);
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    setTimeLeft(SECONDS_PER_Q);
    setPickedIndex(null);
    setPhase('playing');
  };

  useEffect(() => {
    if (phase !== 'playing' || pickedIndex !== null) return;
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
  }, [phase, pickedIndex, index]);

  const handleSelectOption = (optIdx: number) => {
    if (phase !== 'playing' || pickedIndex !== null || !currentQ) return;
    setPickedIndex(optIdx);

    const isCorrect = optIdx === currentQ.correctIndex;
    if (isCorrect) {
      sfx.playSuccess();
      const { points, nextStreak } = scoreGeographyAnswer(true, timeLeft, streak);
      setScore((s) => s + points);
      setStreak(nextStreak);
      setCorrectCount((c) => c + 1);
    } else {
      sfx.playError();
      setStreak(0);
    }
  };

  const handleNextQuestion = () => {
    sfx.playClick();
    if (index + 1 >= questions.length) {
      setPhase('gameover');
      if (!reportedRef.current) {
        reportedRef.current = true;
        onRecordScore(score, correctCount >= Math.ceil(questions.length / 2));
      }
    } else {
      setIndex((i) => i + 1);
      setPickedIndex(null);
      setTimeLeft(SECONDS_PER_Q);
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
                  ? 'اختبر معلوماتك عن العواصم والأنهار والمعالم العربية والعالمية'
                  : 'Explore capitals, rivers, peaks, and landmarks across continents'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5" dir="ltr">
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <span className="text-slate-400 me-1.5">{isAr ? 'الأفضل' : 'BEST'}:</span>
              <span className="text-amber-400">{Math.max(bestScore, score)}</span>
            </div>
            <div className={`px-3.5 py-2 rounded-xl border text-xs font-bold tabular-nums ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'}`}>
              <span className="text-slate-400 me-1.5">{isAr ? 'النقاط' : 'SCORE'}:</span>
              <span className="text-emerald-400">{score}</span>
            </div>
          </div>
        </div>

        {phase === 'title' && (
          <div className="py-12 text-center flex flex-col items-center">
            <Compass className="w-14 h-14 text-emerald-400 mb-3" />
            <h3 className="text-xl font-black mb-2">
              {isAr ? `${ROUND_SIZE} جولات جغرافية سريعة` : `${ROUND_SIZE}-Question Atlas Challenge`}
            </h3>
            <p className={`text-sm max-w-md mb-6 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
              {isAr
                ? 'كل إجابة سريعة وصحيحة تضاعف رصيدك وتبني سلسلة الانتصارات مع حقائق جغرافية ممتعة.'
                : 'Fast answers and unbroken streaks boost your multiplier, with bite-sized atlas facts on every turn.'}
            </p>
            <button
              type="button"
              data-start="true"
              onClick={startQuiz}
              className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-sm shadow-xl flex items-center gap-2 transition"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>{isAr ? 'ابدأ الرحلة الجغرافية' : 'Start Geography Quiz'}</span>
            </button>
          </div>
        )}

        {phase === 'playing' && currentQ && (
          <div>
            <div className="flex items-center justify-between text-xs font-bold mb-3" dir="ltr">
              <span className="text-emerald-400">
                Q {index + 1} / {questions.length} · {isAr ? currentQ.regionAr : currentQ.regionEn}
              </span>
              <span className={timeLeft <= 4 ? 'text-rose-400' : 'text-amber-400'}>
                {timeLeft}s · {streak}x {isAr ? 'سلسلة' : 'Streak'}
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
                const isCorrectOpt = optIdx === currentQ.correctIndex;
                const isPickedWrong = answered && pickedIndex === optIdx && !isCorrectOpt;

                let btnClass = isLight
                  ? 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-900'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-100';

                if (answered) {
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
                    disabled={answered}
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
                      : 'Finish Quiz'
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
            <Trophy className="w-12 h-12 text-amber-400 mb-3" />
            <h3 className="text-2xl font-black mb-1">
              {isAr ? 'اكتمل التحدي الجغرافي!' : 'Atlas Round Complete!'}
            </h3>
            <p className={`text-sm mb-5 ${isLight ? 'text-slate-600' : 'text-slate-300'}`} dir="ltr">
              {score} pts · {correctCount} / {questions.length} {isAr ? 'إجابات صحيحة' : 'correct'}
            </p>
            <button
              type="button"
              data-start="true"
              onClick={startQuiz}
              className="px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm inline-flex items-center gap-2 transition"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isAr ? 'جولة جديدة' : 'Play Again'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

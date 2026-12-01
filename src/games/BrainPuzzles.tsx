import React, { useState, useEffect, useRef } from 'react';
import { Language, translations } from '../locales/translations';
import { sfx } from '../utils/audio';
import { updateMissionProgress } from '../utils/missions';
import { AchievementCounters } from '../utils/achievements';
import { DIFFICULTY_CONFIGS, GamePowerUpProps } from '../utils/storeAndDifficulty';
import {
  MAX_GAME_LEVEL,
  calculateStageRewardPoints,
} from '../utils/stageProgression';
import { RefreshCw, CheckCircle2, AlertCircle, Lightbulb, Puzzle, Award, ArrowRight } from 'lucide-react';

interface BrainPuzzlesProps extends GamePowerUpProps {
  lang: Language;
  theme?: string;
  currentUser?: string | null;
  onToast?: (toast: {
    type: 'win' | 'score' | 'steal' | 'mission' | 'achievement' | 'info';
    titleEn: string;
    titleAr: string;
    descEn?: string;
    descAr?: string;
  }) => void;
  onShake?: () => void;
  onAchievementProgress?: (delta: Partial<AchievementCounters>) => void;
  onRecordScore?: (score: number, won: boolean) => void;
}

interface WordItem {
  en: string;
  ar: string;
  hintEn: string;
  hintAr: string;
}

const wordList: WordItem[] = [
  { en: "DESERT", ar: "صحراء", hintEn: "Vast sandy landscape with oases", hintAr: "منطقة رملية واسعة ذات واحات" },
  { en: "PALACE", ar: "قصر", hintEn: "Grand royal residence", hintAr: "مقر ملكي فاخر وواسع" },
  { en: "SCIENCE", ar: "علوم", hintEn: "Systematic study of knowledge", hintAr: "دراسة منهجية للمعرفة" },
  { en: "WISDOM", ar: "حكمة", hintEn: "Quality of having experience and good judgment", hintAr: "التعقل وحسن التقدير والخبرة" },
  { en: "GARDEN", ar: "حديقة", hintEn: "A space of flowers and greenery", hintAr: "مساحة من الزهور والخضرة" },
  { en: "LANTERN", ar: "فانوس", hintEn: "Traditional illuminating light fixture", hintAr: "مصباح تقليدي مضيء" },
  { en: "COMPASS", ar: "بوصلة", hintEn: "Navigation tool pointing north", hintAr: "أداة ملاحية تحدد الشمال" },
  { en: "HORIZON", ar: "أفق", hintEn: "Where earth meets the sky", hintAr: "خط التقاء السماء بالأرض" },
  { en: "GALAXY", ar: "مجرة", hintEn: "Massive system of stars and nebulae", hintAr: "تجمع ضخم من النجوم والسدم" },
  { en: "CRYSTAL", ar: "بلورة", hintEn: "Clear geometric mineral structure", hintAr: "معدن شفاف منتظم الشكل" },
  { en: "TREASURE", ar: "كنز", hintEn: "Hidden collection of jewels and gold", hintAr: "مجموعة ثمينة مخبأة" },
  { en: "MYSTERY", ar: "لغز", hintEn: "Something intriguing waiting to be solved", hintAr: "أمر غامض ينتظر الحل" },
  { en: "FOUNTAIN", ar: "نافورة", hintEn: "Decorative water jet in a courtyard", hintAr: "تدفق مائي جميل وسط الساحة" },
  { en: "PHOENIX", ar: "عنقاء", hintEn: "Mythical bird reborn from ashes", hintAr: "طائر أسطوري يتجدد من الرماد" },
  { en: "ISLAND", ar: "جزيرة", hintEn: "Land surrounded completely by water", hintAr: "أرض تحيط بها المياه من كل جانب" },
  { en: "CASTLE", ar: "قلعة", hintEn: "Fortified stone stronghold", hintAr: "حصن حجري منيع" },
];

export const BrainPuzzles: React.FC<BrainPuzzlesProps> = ({
  lang,
  theme,
  currentUser,
  onToast,
  onShake,
  onAchievementProgress,
  onRecordScore,
  difficulty = 'medium',
  scoreMultiplier = 1,
  hintTick = 0,
  skipTick = 0,
  currentLevel = 1,
  onSelectStage,
}) => {
  const t = translations[lang];
  const isAr = lang === 'ar';
  const diffCfg = DIFFICULTY_CONFIGS[difficulty];
  const stageReward = calculateStageRewardPoints(currentLevel, scoreMultiplier);
  const wordsGoal = 1 + Math.floor((currentLevel - 1) / 16);

  const [puzzleType, setPuzzleType] = useState<'word' | 'sliding'>('word');
  const [currentWordIdx, setCurrentWordIdx] = useState((currentLevel - 1) % wordList.length);
  const [wordsSolvedInStage, setWordsSolvedInStage] = useState(0);
  const [stageCleared, setStageCleared] = useState(false);

  const [scrambled, setScrambled] = useState<string[]>([]);
  const [userAnswer, setUserAnswer] = useState<string[]>([]);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);
  const [isShaking, setIsShaking] = useState(false);

  const [slidingTiles, setSlidingTiles] = useState<(number | null)[]>([1, 2, 3, 4, 5, 6, 7, null, 8]);
  const [slidingMoves, setSlidingMoves] = useState(0);
  const [isSlidingSolved, setIsSlidingSolved] = useState(false);

  const reportedRef = useRef(false);

  const triggerShakeEffect = () => {
    setIsShaking(true);
    if (onShake) onShake();
    setTimeout(() => setIsShaking(false), 500);
  };

  const loadWord = (idx: number) => {
    const item = wordList[idx % wordList.length];
    const targetWord = lang === 'ar' ? item.ar : item.en;
    const letters = targetWord.split('');
    let shuffled = [...letters];
    do {
      shuffled = shuffled.sort(() => Math.random() - 0.5);
    } while (shuffled.join('') === targetWord && shuffled.length > 1);

    setScrambled(shuffled);
    setUserAnswer(Array(targetWord.length).fill(''));
    setIsCorrect(null);
    setShowHint(false);
  };

  useEffect(() => {
    reportedRef.current = false;
    setWordsSolvedInStage(0);
    setStageCleared(false);
    setScore(0);
    const startIdx = (currentLevel - 1) % wordList.length;
    setCurrentWordIdx(startIdx);
    loadWord(startIdx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentLevel]);

  useEffect(() => {
    if (puzzleType === 'word') {
      loadWord(currentWordIdx);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentWordIdx, lang, puzzleType]);

  const completeStageWin = () => {
    setStageCleared(true);
    setScore(stageReward);
    if (onRecordScore && !reportedRef.current) {
      reportedRef.current = true;
      onRecordScore(stageReward, true);
    }
  };

  // Store Smart Hint: reveal clue & place 1 correct letter automatically
  useEffect(() => {
    if (hintTick <= 0) return;
    if (puzzleType === 'word') {
      setShowHint(true);
      const item = wordList[currentWordIdx % wordList.length];
      const targetWord = lang === 'ar' ? item.ar : item.en;
      const targetIdx = userAnswer.findIndex((ch, i) => ch !== targetWord[i]);
      if (targetIdx !== -1) {
        const neededChar = targetWord[targetIdx];
        const nextAnswer = [...userAnswer];
        const nextScrambled = [...scrambled];
        const scrIdx = nextScrambled.indexOf(neededChar);
        if (scrIdx !== -1) {
          nextScrambled[scrIdx] = '';
        }
        nextAnswer[targetIdx] = neededChar;
        setUserAnswer(nextAnswer);
        setScrambled(nextScrambled);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintTick]);

  // Store Skip: advance word or solve sliding puzzle stage
  useEffect(() => {
    if (skipTick <= 0) return;
    if (puzzleType === 'word') {
      const nextSolved = wordsSolvedInStage + 1;
      setWordsSolvedInStage(nextSolved);
      if (nextSolved >= wordsGoal) {
        sfx.playSuccess();
        completeStageWin();
      } else {
        setCurrentWordIdx((i) => i + 1);
      }
    } else {
      setSlidingTiles([1, 2, 3, 4, 5, 6, 7, 8, null]);
      setIsSlidingSolved(true);
      completeStageWin();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipTick]);

  const shuffleSliding = () => {
    sfx.playClick();
    const solved = [1, 2, 3, 4, 5, 6, 7, 8, null];
    const current = [...solved];
    const baseSteps = 16 + (currentLevel - 1) * 3;
    const shuffleSteps = Math.round(
      baseSteps * (difficulty === 'easy' ? 0.7 : difficulty === 'challenging' ? 1.25 : 1)
    );
    for (let i = 0; i < shuffleSteps; i++) {
      const emptyIdx = current.indexOf(null);
      const validMoves: number[] = [];
      const row = Math.floor(emptyIdx / 3);
      const col = emptyIdx % 3;
      if (row > 0) validMoves.push(emptyIdx - 3);
      if (row < 2) validMoves.push(emptyIdx + 3);
      if (col > 0) validMoves.push(emptyIdx - 1);
      if (col < 2) validMoves.push(emptyIdx + 1);

      const randomMove = validMoves[Math.floor(Math.random() * validMoves.length)];
      current[emptyIdx] = current[randomMove];
      current[randomMove] = null;
    }
    setSlidingTiles(current);
    setSlidingMoves(0);
    setIsSlidingSolved(false);
  };

  const handleSlidingClick = (idx: number) => {
    if (isSlidingSolved) return;
    const emptyIdx = slidingTiles.indexOf(null);
    const row = Math.floor(idx / 3);
    const col = idx % 3;
    const emptyRow = Math.floor(emptyIdx / 3);
    const emptyCol = emptyIdx % 3;

    if (Math.abs(row - emptyRow) + Math.abs(col - emptyCol) === 1) {
      sfx.playClick();
      const newTiles = [...slidingTiles];
      newTiles[emptyIdx] = newTiles[idx];
      newTiles[idx] = null;
      setSlidingTiles(newTiles);
      setSlidingMoves((m) => m + 1);

      const winningState = [1, 2, 3, 4, 5, 6, 7, 8, null];
      if (newTiles.every((val, i) => val === winningState[i])) {
        sfx.playSuccess();
        triggerShakeEffect();
        setIsSlidingSolved(true);
        completeStageWin();

        if (onAchievementProgress) {
          onAchievementProgress({ puzzlesSolved: 1 });
        }

        const { newlyCompletedMission } = updateMissionProgress(currentUser || null, 'solve_puzzle', 1);
        if (newlyCompletedMission && onToast) {
          onToast({
            type: 'mission',
            titleEn: 'Daily Mission Completed!',
            titleAr: 'اكتملت مهمة يومية!',
            descEn: `${newlyCompletedMission.titleEn} (+${newlyCompletedMission.xpReward} XP)`,
            descAr: `${newlyCompletedMission.titleAr} (+${newlyCompletedMission.xpReward} نقطة خبرة)`,
          });
        }
      }
    } else {
      sfx.playError();
    }
  };

  const handleLetterPick = (letter: string, fromIndex: number) => {
    sfx.playClick();
    const firstEmpty = userAnswer.indexOf('');
    if (firstEmpty !== -1) {
      const newUserAnswer = [...userAnswer];
      newUserAnswer[firstEmpty] = letter;
      setUserAnswer(newUserAnswer);

      const newScrambled = [...scrambled];
      newScrambled[fromIndex] = '';
      setScrambled(newScrambled);
    }
  };

  const handleRemoveLetter = (letter: string, fromIndex: number) => {
    if (!letter) return;
    sfx.playClick();
    const newUserAnswer = [...userAnswer];
    newUserAnswer[fromIndex] = '';
    setUserAnswer(newUserAnswer);

    const firstEmptyScrambled = scrambled.indexOf('');
    if (firstEmptyScrambled !== -1) {
      const newScrambled = [...scrambled];
      newScrambled[firstEmptyScrambled] = letter;
      setScrambled(newScrambled);
    }
  };

  const checkWordAnswer = () => {
    const item = wordList[currentWordIdx % wordList.length];
    const targetWord = lang === 'ar' ? item.ar : item.en;
    const formed = userAnswer.join('');
    if (formed === targetWord) {
      sfx.playSuccess();
      triggerShakeEffect();
      setIsCorrect(true);
      const nextSolved = wordsSolvedInStage + 1;
      setWordsSolvedInStage(nextSolved);

      if (nextSolved >= wordsGoal) {
        completeStageWin();
      } else {
        setTimeout(() => {
          setCurrentWordIdx((i) => i + 1);
        }, 650);
      }

      if (onAchievementProgress) {
        onAchievementProgress({ puzzlesSolved: 1 });
      }

      const { newlyCompletedMission } = updateMissionProgress(currentUser || null, 'solve_puzzle', 1);
      if (newlyCompletedMission && onToast) {
        onToast({
          type: 'mission',
          titleEn: 'Daily Mission Completed!',
          titleAr: 'اكتملت مهمة يومية!',
          descEn: `${newlyCompletedMission.titleEn} (+${newlyCompletedMission.xpReward} XP)`,
          descAr: `${newlyCompletedMission.titleAr} (+${newlyCompletedMission.xpReward} نقطة خبرة)`,
        });
      }
    } else {
      sfx.playError();
      setIsCorrect(false);
    }
  };

  const cardBg = theme === 'light' ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900/90 border-slate-800 text-slate-100';

  return (
    <div className={`max-w-4xl mx-auto px-4 py-8 transition-transform duration-300 ${isShaking ? 'animate-subtle-shake' : ''}`}>
      <div className={`${cardBg} border rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl`}>
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-amber-500 flex items-center gap-3">
              <Puzzle className="w-7 h-7 text-cyan-400" />
              <span>{t.games.puzzles.title}</span>
            </h2>
            <p className={`text-sm mt-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
              {isAr
                ? `المرحلة ${currentLevel}/${MAX_GAME_LEVEL} · ${diffCfg.labelAr} · الهدف: ${puzzleType === 'word' ? `${wordsGoal} كلمات` : 'حل الشبكة'} · مكافأة: +${stageReward} نقطة`
                : `Stage ${currentLevel}/${MAX_GAME_LEVEL} · ${diffCfg.labelEn} · Goal: ${puzzleType === 'word' ? `${wordsGoal} word(s)` : 'Solve Grid'} · +${stageReward} pts`}
            </p>
          </div>

          <div className={`flex items-center gap-2 ${theme === 'light' ? 'bg-slate-100 border-slate-300' : 'bg-slate-950 border-slate-800'} p-1.5 rounded-2xl border`}>
            <button
              onClick={() => { sfx.playClick(); setPuzzleType('word'); }}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                puzzleType === 'word' ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20' : theme === 'light' ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.puzzles.wordScramble}
            </button>
            <button
              onClick={() => { sfx.playClick(); setPuzzleType('sliding'); shuffleSliding(); }}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                puzzleType === 'sliding' ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20' : theme === 'light' ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.puzzles.slidingPuzzle}
            </button>
          </div>
        </div>

        {stageCleared && (
          <div className="mb-6 p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-black text-sm">
              <Award className="w-5 h-5" />
              <span>
                {isAr
                  ? `اجتزت المرحلة ${currentLevel}! (+${stageReward} نقطة)`
                  : `Stage ${currentLevel} Cleared! (+${stageReward} pts)`}
              </span>
            </div>
            {currentLevel < MAX_GAME_LEVEL && onSelectStage && (
              <button
                type="button"
                data-testid="next-stage-btn"
                onClick={() => onSelectStage(currentLevel + 1)}
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 transition"
              >
                <span>{isAr ? `المرحلة ${currentLevel + 1}` : `Next Stage (${currentLevel + 1})`}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {puzzleType === 'word' && (
          <div className="max-w-xl mx-auto text-center">
            <div className={`flex items-center justify-between mb-6 ${theme === 'light' ? 'bg-slate-100 border-slate-300' : 'bg-slate-950 border-slate-800'} p-4 rounded-2xl border`}>
              <span className={`text-sm font-semibold ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>
                {isAr ? 'التقدم:' : 'Progress:'} <strong className="text-emerald-400 text-lg">{wordsSolvedInStage}/{wordsGoal}</strong>
                {score > 0 && <span className="ms-3 text-amber-400 font-black">+{score}</span>}
              </span>
              <button
                onClick={() => { sfx.playClick(); setCurrentWordIdx((i) => i + 1); }}
                className={`flex items-center gap-1.5 ${theme === 'light' ? 'bg-slate-200 hover:bg-slate-300 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'} px-3 py-1.5 rounded-xl text-xs font-bold transition border`}
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-500" />
                <span>{t.puzzles.nextWord}</span>
              </button>
            </div>

            <p className={`${theme === 'light' ? 'text-slate-700' : 'text-slate-300'} text-sm mb-6 font-medium`}>{t.puzzles.unscramblePrompt}</p>

            <div className="mb-6">
              {!showHint ? (
                <button
                  onClick={() => { sfx.playClick(); setShowHint(true); }}
                  className="inline-flex items-center gap-2 text-amber-500 hover:text-amber-400 text-xs font-bold bg-amber-500/10 px-4 py-2 rounded-xl border border-amber-500/20 transition"
                >
                  <Lightbulb className="w-4 h-4" />
                  <span>{t.puzzles.hint}</span>
                </button>
              ) : (
                <div className="bg-amber-500/10 border border-amber-500/30 p-3 rounded-2xl text-amber-500 text-xs font-medium">
                  💡 {lang === 'ar' ? wordList[currentWordIdx % wordList.length].hintAr : wordList[currentWordIdx % wordList.length].hintEn}
                </div>
              )}
            </div>

            <div className="flex items-center justify-center gap-2 sm:gap-3 mb-8 min-h-[60px]">
              {userAnswer.map((letter, idx) => (
                <button
                  key={idx}
                  onClick={() => handleRemoveLetter(letter, idx)}
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border flex items-center justify-center text-xl sm:text-2xl font-black transition ${
                    letter
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/20'
                      : `${theme === 'light' ? 'bg-slate-100 border-slate-300 text-slate-400' : 'bg-slate-950 border-slate-800 text-slate-600'}`
                  }`}
                >
                  {letter}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-center gap-2 sm:gap-3 flex-wrap mb-8">
              {scrambled.map((letter, idx) => (
                <button
                  key={idx}
                  disabled={!letter}
                  onClick={() => handleLetterPick(letter, idx)}
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border flex items-center justify-center text-xl sm:text-2xl font-black transition ${
                    letter
                      ? `${theme === 'light' ? 'bg-slate-100 hover:bg-slate-200 text-slate-900 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-700'} shadow-md active:scale-95`
                      : 'opacity-20 bg-slate-900 border-slate-800 cursor-not-allowed'
                  }`}
                >
                  {letter}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              <button
                onClick={checkWordAnswer}
                disabled={userAnswer.includes('')}
                className={`w-full py-3.5 rounded-2xl font-bold text-sm transition shadow-lg ${
                  userAnswer.includes('')
                    ? `${theme === 'light' ? 'bg-slate-200 text-slate-400 border-slate-300' : 'bg-slate-800 text-slate-500 border-slate-700'} cursor-not-allowed`
                    : 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 hover:from-amber-400 hover:to-orange-400 shadow-amber-500/20'
                }`}
              >
                {t.puzzles.check}
              </button>

              {isCorrect === true && (
                <div className="flex items-center justify-center gap-2 bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 p-3 rounded-2xl text-sm font-bold">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span>{t.puzzles.correct}</span>
                </div>
              )}
              {isCorrect === false && (
                <div className="flex items-center justify-center gap-2 bg-rose-500/20 border border-rose-500/40 text-rose-400 p-3 rounded-2xl text-sm font-bold">
                  <AlertCircle className="w-5 h-5 text-rose-400" />
                  <span>{t.puzzles.incorrect}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {puzzleType === 'sliding' && (
          <div className="max-w-sm mx-auto text-center">
            <div className={`flex items-center justify-between mb-6 ${theme === 'light' ? 'bg-slate-100 border-slate-300' : 'bg-slate-950 border-slate-800'} p-4 rounded-2xl border`}>
              <span className={`text-sm font-semibold ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>{t.puzzles.moves}: <strong className="text-amber-500 text-lg">{slidingMoves}</strong></span>
              <button
                onClick={shuffleSliding}
                className={`flex items-center gap-1.5 ${theme === 'light' ? 'bg-slate-200 hover:bg-slate-300 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'} px-3 py-1.5 rounded-xl text-xs font-bold transition border`}
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-500" />
                <span>{t.puzzles.restart}</span>
              </button>
            </div>

            {isSlidingSolved && (
              <div className="mb-6 bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 p-3 rounded-2xl text-sm font-bold flex items-center justify-center gap-2">
                <Award className="w-5 h-5 text-emerald-400" />
                <span>{t.puzzles.solved} {slidingMoves} {t.puzzles.moves}!</span>
              </div>
            )}

            <div className="grid grid-cols-3 gap-3 aspect-square mb-6">
              {slidingTiles.map((tile, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSlidingClick(idx)}
                  className={`flex items-center justify-center text-3xl font-black rounded-2xl border transition ${
                    tile === null
                      ? 'bg-transparent border-transparent cursor-default'
                      : `${theme === 'light' ? 'bg-slate-100 hover:bg-slate-200 text-amber-600 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-amber-400 border-slate-700'} shadow-lg active:scale-95`
                  }`}
                >
                  {tile}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};


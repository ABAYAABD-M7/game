import React, { useState, useEffect } from 'react';
import { Language, translations } from '../locales/translations';
import { sfx } from '../utils/audio';
import { updateMissionProgress } from '../utils/missions';
import {
  GamePowerUpProps,
  TURN_STEAL_COST,
  TURN_STEAL_MAX_USES_24H,
  formatCountdownHhMmSs,
} from '../utils/storeAndDifficulty';
import {
  MAX_GAME_LEVEL,
  calculateStageRewardPoints,
} from '../utils/stageProgression';
import { RotateCcw, Bot, Users, Trophy, Sparkles, Clock, ArrowRight, Wifi, Repeat, ShoppingBag } from 'lucide-react';

interface TicTacToeProps extends GamePowerUpProps {
  lang: Language;
  onGameWin?: (winner: 'X' | 'O' | 'draw', stageScore?: number) => void;
  onOpenOnlineRoom?: () => void;
  theme?: string;
  currentUser?: string | null;
  onToast?: (toast: {
    type: 'win' | 'score' | 'steal' | 'mission' | 'info';
    titleEn: string;
    titleAr: string;
    descEn?: string;
    descAr?: string;
  }) => void;
  onShake?: () => void;
}

type Player = 'X' | 'O' | null;

export const TicTacToe: React.FC<TicTacToeProps> = ({
  lang,
  onGameWin,
  onOpenOnlineRoom,
  theme,
  currentUser,
  onToast,
  onShake,
  difficulty: portalDifficulty = 'medium',
  scoreMultiplier = 1,
  isTimeFrozen = false,
  hintTick = 0,
  skipTick = 0,
  extraTimeTick = 0,
  turnStealOwned = 0,
  turnStealRemainingToday = TURN_STEAL_MAX_USES_24H,
  turnStealResetMs = 0,
  onExecuteTurnSteal,
  onOpenStore,
  currentLevel = 1,
  onSelectStage,
}) => {
  const t = translations[lang];
  const isAr = lang === 'ar';
  const stageReward = calculateStageRewardPoints(currentLevel, scoreMultiplier);

  const [board, setBoard] = useState<Player[]>(Array(9).fill(null));
  const [isXNext, setIsXNext] = useState<boolean>(true);
  const [gameMode, setGameMode] = useState<'pvp' | 'pve'>('pve');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>(
    portalDifficulty === 'challenging' ? 'hard' : portalDifficulty
  );
  const [scores, setScores] = useState({ X: 0, O: 0, draws: 0 });
  const [winningLine, setWinningLine] = useState<number[] | null>(null);
  const [winner, setWinner] = useState<Player | 'draw' | null>(null);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [aiCountdown, setAiCountdown] = useState<number>(3);
  const [isShaking, setIsShaking] = useState(false);
  const [hintCell, setHintCell] = useState<number | null>(null);
  const [isStealingTurn, setIsStealingTurn] = useState<boolean>(false);

  useEffect(() => {
    const mapped = portalDifficulty === 'challenging' ? 'hard' : portalDifficulty;
    setDifficulty(mapped);
  }, [portalDifficulty]);

  useEffect(() => {
    setBoard(Array(9).fill(null));
    setIsXNext(true);
    setWinner(null);
    setWinningLine(null);
    setHintCell(null);
    setIsAiThinking(false);
    setIsStealingTurn(false);
  }, [currentLevel]);

  const triggerShakeEffect = () => {
    setIsShaking(true);
    if (onShake) onShake();
    setTimeout(() => setIsShaking(false), 500);
  };

  const winningCombinations = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  const checkWinner = (currentBoard: Player[]) => {
    for (const combo of winningCombinations) {
      const [a, b, c] = combo;
      if (currentBoard[a] && currentBoard[a] === currentBoard[b] && currentBoard[a] === currentBoard[c]) {
        return { winner: currentBoard[a], line: combo };
      }
    }
    if (currentBoard.every((cell) => cell !== null)) {
      return { winner: 'draw' as const, line: null };
    }
    return null;
  };

  const minimax = (newBoard: Player[], depth: number, isMaximizing: boolean): number => {
    const res = checkWinner(newBoard);
    if (res?.winner === 'O') return 10 - depth;
    if (res?.winner === 'X') return depth - 10;
    if (res?.winner === 'draw') return 0;

    if (isMaximizing) {
      let maxEval = -Infinity;
      for (let i = 0; i < newBoard.length; i++) {
        if (newBoard[i] === null) {
          newBoard[i] = 'O';
          const evaluation = minimax(newBoard, depth + 1, false);
          newBoard[i] = null;
          maxEval = Math.max(maxEval, evaluation);
        }
      }
      return maxEval;
    } else {
      let minEval = Infinity;
      for (let i = 0; i < newBoard.length; i++) {
        if (newBoard[i] === null) {
          newBoard[i] = 'X';
          const evaluation = minimax(newBoard, depth + 1, true);
          newBoard[i] = null;
          minEval = Math.min(minEval, evaluation);
        }
      }
      return minEval;
    }
  };

  const getBestMove = (currentBoard: Player[]): number => {
    const emptyIndices = currentBoard
      .map((val, idx) => (val === null ? idx : null))
      .filter((val) => val !== null) as number[];
    if (emptyIndices.length === 0) return -1;

    const baseOptChance = Math.min(0.9, 0.14 + (currentLevel - 1) * 0.0155);
    const diffFactor = difficulty === 'easy' ? 0.72 : difficulty === 'hard' ? 1.08 : 1.0;
    const optimalChance = Math.min(0.93, baseOptChance * diffFactor);

    if (Math.random() > optimalChance) {
      return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
    }

    let bestVal = -Infinity;
    let bestMove = -1;
    for (let i = 0; i < currentBoard.length; i++) {
      if (currentBoard[i] === null) {
        currentBoard[i] = 'O';
        const moveEval = minimax(currentBoard, 0, false);
        currentBoard[i] = null;
        if (moveEval > bestVal) {
          bestVal = moveEval;
          bestMove = i;
        }
      }
    }
    return bestMove;
  };

  // Smart Hint: highlight optimal cell for X
  useEffect(() => {
    if (hintTick > 0 && !winner && isXNext) {
      let bestVal = Infinity;
      let bestMove = -1;
      const copy = [...board];
      for (let i = 0; i < copy.length; i++) {
        if (copy[i] === null) {
          copy[i] = 'X';
          const score = minimax(copy, 0, true);
          copy[i] = null;
          if (score < bestVal) {
            bestVal = score;
            bestMove = i;
          }
        }
      }
      if (bestMove !== -1) setHintCell(bestMove);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hintTick]);

  // Skip AI Turn power-up
  useEffect(() => {
    if (skipTick > 0 && gameMode === 'pve' && !isXNext && !winner) {
      setIsAiThinking(false);
      setIsXNext(true);
    }
  }, [skipTick, gameMode, isXNext, winner]);

  // Extra time / freeze extends AI thinking pause
  useEffect(() => {
    if (extraTimeTick > 0 && isAiThinking) {
      setAiCountdown((c) => c + 15);
    }
  }, [extraTimeTick, isAiThinking]);

  useEffect(() => {
    if (gameMode === 'pve' && !isXNext && !winner && !isTimeFrozen && !isStealingTurn) {
      const thinkSeconds = difficulty === 'easy' ? 1 : difficulty === 'medium' ? 2 : 3;
      setIsAiThinking(true);
      setAiCountdown(thinkSeconds);

      const interval = setInterval(() => {
        setAiCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      const timer = setTimeout(() => {
        const aiMove = getBestMove(board);
        if (aiMove !== -1 && board[aiMove] === null) {
          const nextBoard = [...board];
          nextBoard[aiMove] = 'O';
          setBoard(nextBoard);
          sfx.playClick();

          const result = checkWinner(nextBoard);
          if (result) {
            setWinner(result.winner);
            setWinningLine(result.line);
            if (result.winner === 'O') {
              sfx.playError();
              triggerShakeEffect();
              setScores((s) => ({ ...s, O: s.O + 1 }));
              if (onGameWin) onGameWin('O', 0);
              if (onToast) {
                onToast({
                  type: 'win',
                  titleEn: 'Ilyas AI Victory!',
                  titleAr: 'انتصار ذكاء إلياس!',
                  descEn: 'The AI prevailed in Tactical XO round.',
                  descAr: 'تمكن ذكاء إلياس من حسم الجولة لصالحه.',
                });
              }
            } else if (result.winner === 'draw') {
              sfx.playError();
              setScores((s) => ({ ...s, draws: s.draws + 1 }));
              if (onGameWin) onGameWin('draw', 0);
            }
          } else {
            setIsXNext(true);
          }
        }
        setIsAiThinking(false);
      }, thinkSeconds * 1000);

      return () => {
        clearTimeout(timer);
        clearInterval(interval);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isXNext, gameMode, winner, isTimeFrozen, isStealingTurn, difficulty, currentLevel]);

  const finalizeBoardAfterPlacement = (nextBoard: Player[], returnTurnToX: boolean) => {
    const result = checkWinner(nextBoard);
    if (result) {
      setWinner(result.winner);
      setWinningLine(result.line);
      if (result.winner === 'X' || result.winner === 'O') {
        sfx.playSuccess();
        triggerShakeEffect();
        setScores((s) => ({ ...s, [result.winner as 'X' | 'O']: s[result.winner as 'X' | 'O'] + 1 }));
        if (onGameWin) onGameWin(result.winner as 'X' | 'O', result.winner === 'X' ? stageReward : 0);

        if (result.winner === 'X') {
          const { newlyCompletedMission } = updateMissionProgress(currentUser || null, 'win_xo', 1);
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
        setScores((s) => ({ ...s, draws: s.draws + 1 }));
        if (onGameWin) onGameWin('draw', 0);
      }
    } else {
      setIsXNext(returnTurnToX);
    }
  };

  const handleArmTurnSteal = () => {
    if (winner !== null) return;
    if (turnStealRemainingToday <= 0) {
      sfx.playError();
      onToast?.({
        type: 'info',
        titleEn: '24-Hour Limit Reached',
        titleAr: 'تم استنفاد الحد اليومي (2/2)',
        descEn: 'Turn Steal can only be used 2 times every 24 hours.',
        descAr: 'يمكن استخدام سرقة الدور مرتين فقط كل 24 ساعة.',
      });
      return;
    }
    if (turnStealOwned <= 0) {
      sfx.playClick();
      onOpenStore?.();
      return;
    }
    sfx.playButtonSound2();
    setIsAiThinking(false);
    setIsStealingTurn(true);
  };

  const handleCellClick = (index: number) => {
    if (board[index] !== null || winner !== null) return;

    // Executing Turn Steal: Player hijacks opponent's turn and places opponent's mark ('O' vs AI, or opposing mark in PvP)
    if (isStealingTurn) {
      const execRes = onExecuteTurnSteal ? onExecuteTurnSteal() : { ok: true };
      if (!execRes.ok) {
        setIsStealingTurn(false);
        sfx.playError();
        onToast?.({
          type: 'info',
          titleEn: execRes.reason === 'daily_limit' ? '24h Usage Limit Reached' : 'No Turn Steal Owned',
          titleAr: execRes.reason === 'daily_limit' ? 'وصلت للحد الأقصى كل 24 ساعة' : 'لا تملك سرقة الدور',
          descEn:
            execRes.reason === 'daily_limit'
              ? 'Maximum 2 uses per 24-hour cycle.'
              : 'Purchase Turn Steal in the Store for 5,000 pts.',
          descAr:
            execRes.reason === 'daily_limit'
              ? 'الحد الأقصى هو مرتان كل 24 ساعة.'
              : 'اشترِ سرقة الدور من المتجر مقابل 5,000 نقطة.',
        });
        return;
      }

      const stolenMark: 'X' | 'O' = gameMode === 'pve' ? 'O' : isXNext ? 'O' : 'X';
      const newBoard = [...board];
      newBoard[index] = stolenMark;
      setBoard(newBoard);
      setHintCell(null);
      setIsStealingTurn(false);
      sfx.playSuccess();
      triggerShakeEffect();

      onToast?.({
        type: 'steal',
        titleEn: `Turn Stolen! Placed '${stolenMark}'`,
        titleAr: `تمت سرقة الدور! تم وضع '${stolenMark}'`,
        descEn: 'You seized your opponent’s turn and chose their placement.',
        descAr: 'استوليت على دور خصمك ووضعت علامته حيث أردت.',
      });

      // Return turn cleanly to Player X in PvE, or keep active player turn
      finalizeBoardAfterPlacement(newBoard, gameMode === 'pve' ? true : isXNext);
      return;
    }

    if (gameMode === 'pve' && !isXNext) return;

    const newBoard = [...board];
    const currentPlayer = isXNext ? 'X' : 'O';
    newBoard[index] = currentPlayer;
    setBoard(newBoard);
    setHintCell(null);
    sfx.playClick();

    finalizeBoardAfterPlacement(newBoard, !isXNext);
  };

  const resetGame = () => {
    sfx.playClick();
    setBoard(Array(9).fill(null));
    setIsXNext(true);
    setWinner(null);
    setWinningLine(null);
    setHintCell(null);
    setIsAiThinking(false);
    setIsStealingTurn(false);
  };

  const cardBg = theme === 'light' ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900/90 border-slate-800 text-slate-100';

  return (
    <div className={`max-w-4xl mx-auto px-4 py-8 transition-transform duration-300 ${isShaking ? 'animate-subtle-shake' : ''}`}>
      <div className={`${cardBg} border rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl`}>
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-amber-500 flex items-center gap-3">
              <Sparkles className="w-7 h-7 text-orange-500" />
              <span>{t.games.tictactoe.title}</span>
            </h2>
            <p className={`text-sm mt-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>
              {isAr
                ? `المرحلة ${currentLevel}/${MAX_GAME_LEVEL} · مكافأة الفوز: +${stageReward} نقطة`
                : `Stage ${currentLevel}/${MAX_GAME_LEVEL} · Win Reward: +${stageReward} pts`}
            </p>
          </div>

          <div className={`flex items-center gap-2 ${theme === 'light' ? 'bg-slate-100 border-slate-300' : 'bg-slate-950 border-slate-800'} p-1.5 rounded-2xl border`}>
            <button
              onClick={() => { sfx.playClick(); setGameMode('pve'); resetGame(); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                gameMode === 'pve'
                  ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                  : theme === 'light' ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Bot className="w-4 h-4" />
              <span>{t.xo.pve}</span>
            </button>
            <button
              onClick={() => { sfx.playClick(); setGameMode('pvp'); resetGame(); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
                gameMode === 'pvp'
                  ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                  : theme === 'light' ? 'text-slate-600 hover:text-slate-900' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>{t.xo.pvp}</span>
            </button>
            {onOpenOnlineRoom && (
              <button
                type="button"
                onClick={() => { sfx.playClick(); onOpenOnlineRoom(); }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 transition"
              >
                <Wifi className="w-4 h-4" />
                <span>{isAr ? 'أونلاين' : 'Online'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Turn Steal Tactical Control Panel (5,000 pts, Max 2 / 24h) */}
        <div
          data-testid="xo-turn-steal-panel"
          className={`mb-6 p-3.5 sm:p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${
            isStealingTurn
              ? 'bg-violet-500/20 border-violet-400 text-violet-100'
              : theme === 'light'
              ? 'bg-amber-50 border-amber-200 text-slate-800'
              : 'bg-slate-950/75 border-amber-500/30 text-slate-200'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
              <Repeat className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <div className="font-black flex flex-wrap items-center gap-2">
                <span>{isAr ? 'قدرة سرقة الدور (Turn Steal)' : 'Turn Steal Ability'}</span>
                <span className="font-mono tabular-nums text-amber-400" dir="ltr">
                  {TURN_STEAL_COST.toLocaleString()} {isAr ? 'نقطة' : 'pts'}
                </span>
                <span className="text-slate-500">·</span>
                <span data-testid="xo-turn-steal-daily-remaining" className="font-mono tabular-nums text-cyan-400" dir="ltr">
                  {turnStealRemainingToday}/{TURN_STEAL_MAX_USES_24H} (24h)
                </span>
                <span className="text-slate-500">·</span>
                <span data-testid="xo-turn-steal-owned" className="font-mono tabular-nums text-emerald-400" dir="ltr">
                  {isAr ? `المملوك: ${turnStealOwned}` : `Owned: ${turnStealOwned}`}
                </span>
              </div>
              <p className={`text-[11px] mt-0.5 ${isStealingTurn ? 'text-violet-200 font-bold' : 'text-slate-400'}`}>
                {isStealingTurn
                  ? isAr
                    ? "سرقة الدور مفعّلة! اضغط على أي خانة فارغة لوضع علامة الخصم 'O' مكانها."
                    : "TURN STEAL ACTIVE! Click any empty cell to place opponent's 'O' mark there."
                  : isAr
                  ? 'استولِ على دور خصمك وضع علامته في المكان الذي تختاره (حد أقصى مرتين كل 24 ساعة).'
                  : "Hijack your opponent's turn and place their mark anywhere you choose (max 2 times per 24h)."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isStealingTurn ? (
              <button
                type="button"
                data-testid="xo-cancel-turn-steal-btn"
                onClick={() => setIsStealingTurn(false)}
                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            ) : turnStealRemainingToday <= 0 ? (
              <span
                data-testid="xo-turn-steal-cooldown"
                dir="ltr"
                className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-rose-300 font-mono tabular-nums text-xs font-bold"
              >
                {isAr ? 'متجدد خلال ' : 'Reset in '}
                {formatCountdownHhMmSs(Math.ceil(turnStealResetMs / 1000))}
              </span>
            ) : turnStealOwned > 0 ? (
              <button
                type="button"
                data-testid="xo-use-turn-steal-btn"
                disabled={winner !== null || board.every((c) => c !== null)}
                onClick={handleArmTurnSteal}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-500 to-amber-500 hover:from-violet-400 hover:to-amber-400 disabled:opacity-45 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 shadow-md transition cursor-pointer"
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>{isAr ? 'سرقة دور الخصم الآن' : 'Steal Turn Now'}</span>
              </button>
            ) : (
              onOpenStore && (
                <button
                  type="button"
                  data-testid="xo-buy-turn-steal-btn"
                  onClick={() => {
                    sfx.playClick();
                    onOpenStore();
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>{isAr ? 'شراء من المتجر (5,000)' : 'Buy in Store (5,000)'}</span>
                </button>
              )
            )}
          </div>
        </div>

        {gameMode === 'pve' && (
          <div className={`flex items-center justify-center gap-3 mb-6 ${theme === 'light' ? 'bg-slate-100 border-slate-300' : 'bg-slate-950/50 border-slate-800'} p-3 rounded-2xl border`}>
            <span className={`text-xs font-semibold ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>{t.xo.difficulty}:</span>
            {(['easy', 'medium', 'hard'] as const).map((diff) => (
              <button
                key={diff}
                onClick={() => { sfx.playClick(); setDifficulty(diff); resetGame(); }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition capitalize ${
                  difficulty === diff
                    ? 'bg-orange-500 text-slate-950 shadow-md shadow-orange-500/20'
                    : theme === 'light' ? 'bg-slate-200 text-slate-700 hover:bg-slate-300' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {t.xo[diff]}
              </button>
            ))}
          </div>
        )}

        {/* Scoreboard */}
        <div className="grid grid-cols-3 gap-4 mb-6 text-center">
          <div className={`${theme === 'light' ? 'bg-slate-100 border-slate-300' : 'bg-slate-950/80 border-slate-800'} border p-4 rounded-2xl`}>
            <div className="text-amber-500 font-bold text-sm sm:text-base">{t.xo.playerX}</div>
            <div className={`text-2xl sm:text-3xl font-black ${theme === 'light' ? 'text-slate-900' : 'text-white'} mt-1`}>{scores.X}</div>
          </div>
          <div className={`${theme === 'light' ? 'bg-slate-100 border-slate-300' : 'bg-slate-950/80 border-slate-800'} border p-4 rounded-2xl`}>
            <div className={`font-bold text-sm sm:text-base ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>{lang === 'ar' ? 'تعادل' : 'Draws'}</div>
            <div className={`text-2xl sm:text-3xl font-black ${theme === 'light' ? 'text-slate-800' : 'text-slate-300'} mt-1`}>{scores.draws}</div>
          </div>
          <div className={`${theme === 'light' ? 'bg-slate-100 border-slate-300' : 'bg-slate-950/80 border-slate-800'} border p-4 rounded-2xl`}>
            <div className="text-orange-500 font-bold text-sm sm:text-base">
              {gameMode === 'pve' ? t.xo.aiPlayer : t.xo.playerO}
            </div>
            <div className={`text-2xl sm:text-3xl font-black ${theme === 'light' ? 'text-slate-900' : 'text-white'} mt-1`}>{scores.O}</div>
          </div>
        </div>

        {/* Status & AI Thinking State */}
        <div className="text-center mb-6">
          {winner ? (
            <div className="inline-flex items-center gap-2 bg-amber-500/20 border border-amber-500/40 text-amber-500 px-6 py-2.5 rounded-2xl font-bold text-base sm:text-lg">
              <Trophy className="w-5 h-5 text-amber-500" />
              {winner === 'draw'
                ? t.xo.draw
                : winner === 'X'
                ? isAr
                  ? `فزت بالمرحلة ${currentLevel}! (+${stageReward} نقطة)`
                  : `Stage ${currentLevel} Cleared! (+${stageReward} pts)`
                : `${gameMode === 'pve' ? t.xo.aiPlayer : t.xo.playerO} ${t.xo.win}`}
            </div>
          ) : isStealingTurn ? (
            <div
              data-testid="xo-stealing-banner"
              className="inline-flex items-center gap-2 bg-violet-500/20 border border-violet-400 text-violet-300 px-6 py-2.5 rounded-2xl font-black text-sm sm:text-base"
            >
              <Repeat className="w-4 h-4" />
              <span>
                {isAr
                  ? "سرقة الدور: اختر خانة لوضع 'O' للخصم!"
                  : "TURN STEAL: Choose where opponent places 'O'!"}
              </span>
            </div>
          ) : isAiThinking ? (
            <div className="inline-flex items-center gap-3 bg-amber-500/15 border border-amber-500/40 text-amber-500 px-6 py-3 rounded-2xl font-bold text-sm sm:text-base">
              <Clock className="w-5 h-5 text-amber-500 animate-spin" />
              <span>
                {lang === 'ar'
                  ? `ذكاء إلياس يفكر... (تتبقى ${aiCountdown} ثوانٍ)`
                  : `Ilyas AI is thinking... (${aiCountdown}s remaining)`}
              </span>
            </div>
          ) : (
            <div className={`inline-flex items-center gap-2 ${theme === 'light' ? 'bg-slate-100 border-slate-300 text-slate-700' : 'bg-slate-950 border-slate-800 text-slate-300'} px-6 py-2 rounded-2xl border text-sm font-semibold`}>
              <span>{t.xo.turn}:</span>
              <span className={`font-bold px-2 py-0.5 rounded-lg ${isXNext ? 'bg-amber-500 text-slate-950' : 'bg-orange-500 text-slate-950'}`}>
                {isXNext ? 'X (أ)' : (gameMode === 'pve' ? '🤖 AI' : 'O (ب)')}
              </span>
            </div>
          )}
        </div>

        {/* 3x3 Grid */}
        <div className="grid grid-cols-3 gap-3.5 max-w-sm mx-auto aspect-square mb-8">
          {board.map((cell, idx) => {
            const isWinningCell = winningLine?.includes(idx);
            const isHinted = hintCell === idx && cell === null;
            const disabled = cell !== null || winner !== null || (!isStealingTurn && isAiThinking);
            return (
              <button
                key={idx}
                data-testid={`xo-cell-${idx}`}
                disabled={disabled}
                onClick={() => handleCellClick(idx)}
                className={`flex items-center justify-center text-4xl sm:text-6xl font-black rounded-2xl border transition transform active:scale-95 ${
                  isWinningCell
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xl shadow-amber-500/30 scale-105'
                    : isStealingTurn && cell === null
                    ? 'bg-violet-500/15 border-violet-400 hover:bg-violet-500/30 text-violet-300 cursor-pointer'
                    : isHinted
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-400 ring-2 ring-emerald-400/60'
                    : cell === 'X'
                    ? `${theme === 'light' ? 'bg-slate-100 border-slate-300 text-amber-600' : 'bg-slate-950 border-slate-800 text-amber-400'} shadow-inner`
                    : cell === 'O'
                    ? `${theme === 'light' ? 'bg-slate-100 border-slate-300 text-orange-600' : 'bg-slate-950 border-slate-800 text-orange-400'} shadow-inner`
                    : `${theme === 'light' ? 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-300' : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800/80 text-slate-700'}`
                }`}
              >
                {cell ?? (isHinted ? '✦' : null)}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {winner === 'X' && currentLevel < MAX_GAME_LEVEL && onSelectStage && (
            <button
              type="button"
              data-testid="next-stage-btn"
              onClick={() => onSelectStage(currentLevel + 1)}
              className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-6 py-3 rounded-2xl font-black text-sm shadow-lg transition"
            >
              <span>{isAr ? `المرحلة ${currentLevel + 1}` : `Next Stage (${currentLevel + 1})`}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={resetGame}
            className={`inline-flex items-center gap-2 ${theme === 'light' ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'} px-6 py-3 rounded-2xl font-bold text-sm border shadow-lg transition`}
          >
            <RotateCcw className="w-4 h-4 text-amber-500" />
            <span>{t.xo.restart}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

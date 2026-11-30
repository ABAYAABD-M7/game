import React, { useState, useEffect } from 'react';
import { Language, translations } from '../locales/translations';
import { sfx } from '../utils/audio';
import { updateMissionProgress } from '../utils/missions';
import { RotateCcw, Bot, Users, Trophy, Sparkles, Clock } from 'lucide-react';

interface TicTacToeProps {
  lang: Language;
  onGameWin?: (winner: 'X' | 'O' | 'draw') => void;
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
  theme,
  currentUser,
  onToast,
  onShake,
}) => {
  const t = translations[lang];

  const [board, setBoard] = useState<Player[]>(Array(9).fill(null));
  const [isXNext, setIsXNext] = useState<boolean>(true);
  const [gameMode, setGameMode] = useState<'pvp' | 'pve'>('pve');
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('hard');
  const [scores, setScores] = useState({ X: 0, O: 0, draws: 0 });
  const [winningLine, setWinningLine] = useState<number[] | null>(null);
  const [winner, setWinner] = useState<Player | 'draw' | null>(null);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [aiCountdown, setAiCountdown] = useState<number>(5);
  const [isShaking, setIsShaking] = useState(false);

  const triggerShakeEffect = () => {
    setIsShaking(true);
    if (onShake) onShake();
    setTimeout(() => setIsShaking(false), 500);
  };

  const winningCombinations = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
    [0, 4, 8], [2, 4, 6]            // diagonals
  ];

  const checkWinner = (currentBoard: Player[]) => {
    for (const combo of winningCombinations) {
      const [a, b, c] = combo;
      if (currentBoard[a] && currentBoard[a] === currentBoard[b] && currentBoard[a] === currentBoard[c]) {
        return { winner: currentBoard[a], line: combo };
      }
    }
    if (currentBoard.every(cell => cell !== null)) {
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
    if (difficulty === 'easy') {
      const emptyIndices = currentBoard.map((val, idx) => val === null ? idx : null).filter(val => val !== null) as number[];
      return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
    }

    if (difficulty === 'medium') {
      if (Math.random() > 0.5) {
        const emptyIndices = currentBoard.map((val, idx) => val === null ? idx : null).filter(val => val !== null) as number[];
        return emptyIndices[Math.floor(Math.random() * emptyIndices.length)];
      }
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

  useEffect(() => {
    if (gameMode === 'pve' && !isXNext && !winner) {
      setIsAiThinking(true);
      setAiCountdown(5);

      const interval = setInterval(() => {
        setAiCountdown(prev => {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      // 5 seconds delay for AI move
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
              sfx.playSuccess();
              triggerShakeEffect();
              setScores(s => ({ ...s, O: s.O + 1 }));
              if (onGameWin) onGameWin('O');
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
              setScores(s => ({ ...s, draws: s.draws + 1 }));
              if (onGameWin) onGameWin('draw');
            }
          } else {
            setIsXNext(true);
          }
        }
        setIsAiThinking(false);
      }, 5000);

      return () => {
        clearTimeout(timer);
        clearInterval(interval);
      };
    }
  }, [isXNext, gameMode, winner]);

  const handleCellClick = (index: number) => {
    if (board[index] !== null || winner !== null) return;
    if (gameMode === 'pve' && !isXNext) return;

    const newBoard = [...board];
    const currentPlayer = isXNext ? 'X' : 'O';
    newBoard[index] = currentPlayer;
    setBoard(newBoard);
    sfx.playClick();

    const result = checkWinner(newBoard);
    if (result) {
      setWinner(result.winner);
      setWinningLine(result.line);
      if (result.winner === 'X' || result.winner === 'O') {
        sfx.playSuccess();
        triggerShakeEffect();
        setScores(s => ({ ...s, [result.winner as 'X' | 'O']: s[result.winner as 'X' | 'O'] + 1 }));
        if (onGameWin) onGameWin(result.winner as 'X' | 'O');

        const winnerLabelEn = result.winner === 'X' ? 'Player X' : (gameMode === 'pve' ? 'Ilyas AI' : 'Player O');
        const winnerLabelAr = result.winner === 'X' ? 'اللاعب X (أ)' : (gameMode === 'pve' ? 'ذكاء إلياس' : 'اللاعب O (ب)');

        if (onToast) {
          onToast({
            type: 'win',
            titleEn: `Round Won: ${winnerLabelEn}!`,
            titleAr: `فوز بالجولة: ${winnerLabelAr}!`,
            descEn: 'Great alignment strategy on the board!',
            descAr: 'استراتيجية ممتازة وتنسيق رائع في شبكة إكس أو!',
          });
        }

        // Daily mission update if player X won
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
        setScores(s => ({ ...s, draws: s.draws + 1 }));
        if (onGameWin) onGameWin('draw');
      }
    } else {
      setIsXNext(!isXNext);
    }
  };

  const resetGame = () => {
    sfx.playClick();
    setBoard(Array(9).fill(null));
    setIsXNext(true);
    setWinner(null);
    setWinningLine(null);
    setIsAiThinking(false);
  };

  const cardBg = theme === 'light' ? 'bg-white border-slate-200 text-slate-800' : 'bg-slate-900/90 border-slate-800 text-slate-100';

  return (
    <div className={`max-w-4xl mx-auto px-4 py-8 transition-transform duration-300 ${isShaking ? 'animate-subtle-shake' : ''}`}>
      <div className={`${cardBg} border rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl`}>
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-8">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-amber-500 flex items-center gap-3">
              <Sparkles className="w-7 h-7 text-orange-500" />
              <span>{t.games.tictactoe.title}</span>
            </h2>
            <p className={`text-sm mt-1 ${theme === 'light' ? 'text-slate-500' : 'text-slate-400'}`}>{t.games.tictactoe.subtitle}</p>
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
          </div>
        </div>

        {gameMode === 'pve' && (
          <div className={`flex items-center justify-center gap-3 mb-8 ${theme === 'light' ? 'bg-slate-100 border-slate-300' : 'bg-slate-950/50 border-slate-800'} p-3 rounded-2xl border`}>
            <span className={`text-xs font-semibold ${theme === 'light' ? 'text-slate-600' : 'text-slate-400'}`}>{t.xo.difficulty}:</span>
            {(['easy', 'medium', 'hard'] as const).map(diff => (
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
        <div className="grid grid-cols-3 gap-4 mb-8 text-center">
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

        {/* Status & 5s AI Thinking State */}
        <div className="text-center mb-6">
          {winner ? (
            <div className="inline-flex items-center gap-2 bg-amber-500/20 border border-amber-500/40 text-amber-500 px-6 py-2.5 rounded-2xl font-bold text-base sm:text-lg">
              <Trophy className="w-5 h-5 text-amber-500" />
              {winner === 'draw' ? t.xo.draw : `${winner === 'X' ? t.xo.playerX : (gameMode === 'pve' ? t.xo.aiPlayer : t.xo.playerO)} ${t.xo.win}`}
            </div>
          ) : isAiThinking ? (
            <div className="inline-flex items-center gap-3 bg-amber-500/15 border border-amber-500/40 text-amber-500 px-6 py-3 rounded-2xl font-bold text-sm sm:text-base animate-pulse">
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
            return (
              <button
                key={idx}
                disabled={cell !== null || winner !== null || isAiThinking}
                onClick={() => handleCellClick(idx)}
                className={`flex items-center justify-center text-4xl sm:text-6xl font-black rounded-2xl border transition transform active:scale-95 ${
                  isWinningCell
                    ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xl shadow-amber-500/30 scale-105'
                    : cell === 'X'
                    ? `${theme === 'light' ? 'bg-slate-100 border-slate-300 text-amber-600' : 'bg-slate-950 border-slate-800 text-amber-400'} shadow-inner`
                    : cell === 'O'
                    ? `${theme === 'light' ? 'bg-slate-100 border-slate-300 text-orange-600' : 'bg-slate-950 border-slate-800 text-orange-400'} shadow-inner`
                    : `${theme === 'light' ? 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-300' : 'bg-slate-950/60 border-slate-800 hover:bg-slate-800/80 text-slate-700'}`
                }`}
              >
                {cell}
              </button>
            );
          })}
        </div>

        <div className="text-center">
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

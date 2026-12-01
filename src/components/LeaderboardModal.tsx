import React, { useState, useEffect, useCallback } from 'react';
import { LeaderboardEntry, getGlobalLeaderboard } from '../utils/leaderboard';
import { fetchCloudLeaderboard } from '../lib/firestoreSync';
import { Trophy, X, Sparkles, RefreshCw, UserCheck } from 'lucide-react';
import { PlayerNameBadge } from './PlayerNameBadge';

interface LeaderboardModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: 'en' | 'ar';
  theme: string;
  currentUser: string | null;
  profileLevel?: number;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  isOpen,
  onClose,
  lang,
  theme,
  currentUser,
  profileLevel = 1,
}) => {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const isArabic = lang === 'ar';

  const refreshData = useCallback(async () => {
    const localData = getGlobalLeaderboard();
    setLeaderboard(localData.slice(0, 10));
    setLoadingCloud(true);
    try {
      const cloudData = await fetchCloudLeaderboard();
      if (cloudData.length > 0) {
        const mergedMap = new Map<string, LeaderboardEntry>();
        for (const item of localData) {
          mergedMap.set(item.name.toLowerCase(), item);
        }
        for (const item of cloudData) {
          const key = item.name.toLowerCase();
          const prev = mergedMap.get(key);
          if (!prev || item.totalPoints > prev.totalPoints) {
            mergedMap.set(key, item);
          }
        }
        const sorted = Array.from(mergedMap.values())
          .sort((a, b) => b.totalPoints - a.totalPoints)
          .slice(0, 10);
        setLeaderboard(sorted);
      }
    } catch {
      // Keep local standings if cloud request is offline
    } finally {
      setLoadingCloud(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      refreshData();
    }
  }, [isOpen, refreshData]);

  if (!isOpen) return null;

  const cardBg =
    theme === 'light'
      ? 'bg-white text-slate-800 border-slate-200'
      : 'bg-slate-900 text-slate-100 border-slate-800';

  const itemBg =
    theme === 'light'
      ? 'bg-slate-50 hover:bg-slate-100 border-slate-200'
      : 'bg-slate-950/70 hover:bg-slate-800/80 border-slate-800';

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <span className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-400 to-yellow-300 text-slate-950 font-black text-sm flex items-center justify-center shadow-lg shadow-amber-500/30">
          🥇
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="w-8 h-8 rounded-full bg-gradient-to-tr from-slate-300 to-slate-100 text-slate-950 font-black text-sm flex items-center justify-center shadow-md">
          🥈
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-700 to-amber-500 text-white font-black text-sm flex items-center justify-center shadow-md">
          🥉
        </span>
      );
    }
    return (
      <span className="w-8 h-8 rounded-full bg-slate-800 text-slate-400 font-bold text-xs flex items-center justify-center border border-slate-700">
        #{rank}
      </span>
    );
  };

  const userRankIndex = leaderboard.findIndex(
    (item) => currentUser && item.name.toLowerCase() === currentUser.toLowerCase()
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div
        className={`${cardBg} border rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl relative max-h-[90vh] flex flex-col animate-in fade-in zoom-in-95`}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800/60 mb-6 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-amber-500/20 border border-amber-500/30 text-amber-500">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-black flex items-center gap-2">
                <span>{isArabic ? 'لوحة الشرف العالمية' : 'Global Trivia Leaderboard'}</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  TOP 10
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                {isArabic
                  ? 'أفضل 10 متسابقين حسب إجمالي نقاط المسابقات والتحديات'
                  : 'Top 10 players ranked by total trivia & battle points'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={refreshData}
              title={isArabic ? 'تحديث' : 'Refresh'}
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
            >
              <RefreshCw className={`w-4 h-4 ${loadingCloud ? 'animate-spin text-amber-400' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Current User Rank Bar if present */}
        {currentUser && (
          <div className="mb-4 p-3 rounded-2xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/5 border border-amber-500/30 flex items-center justify-between text-xs shrink-0">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-amber-400" />
              <span className="font-semibold text-slate-300">
                {isArabic ? 'حسابك النشط:' : 'Your Profile:'}{' '}
                <strong className="text-amber-400 font-bold">{currentUser}</strong>
              </span>
            </div>
            <span className="font-black text-amber-400">
              {userRankIndex !== -1
                ? isArabic
                  ? `المرتبة #${userRankIndex + 1} عالمياً`
                  : `Rank #${userRankIndex + 1} Globally`
                : isArabic
                ? 'العب وأحرز نقاطاً للتأهل للتوب 10'
                : 'Play trivia to break into Top 10'}
            </span>
          </div>
        )}

        {/* Leaderboard List */}
        <div className="space-y-2.5 overflow-y-auto pr-1 flex-1">
          {leaderboard.map((player, idx) => {
            const isUser =
              currentUser && player.name.toLowerCase() === currentUser.toLowerCase();
            const winRate =
              player.gamesPlayed > 0
                ? Math.round((player.wins / player.gamesPlayed) * 100)
                : 0;

            return (
              <div
                key={player.id}
                className={`flex items-center justify-between p-3.5 rounded-2xl border transition ${itemBg} ${
                  isUser ? 'ring-2 ring-amber-500/60 bg-amber-500/10' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="shrink-0">{getRankBadge(idx + 1)}</div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-base shrink-0">{player.avatar}</span>
                      <PlayerNameBadge
                        name={player.name}
                        level={isUser ? profileLevel : player.id === 'user_1' ? 100 : 1}
                        compact
                        nameClassName="font-bold text-sm"
                      />
                      {isUser && (
                        <span className="px-1.5 py-0.2 rounded text-[10px] bg-amber-500 text-slate-950 font-black">
                          YOU
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400 flex items-center gap-2 mt-0.5">
                      <span className="text-amber-400/90 font-medium">
                        {isArabic ? player.badgeAr : player.badgeEn}
                      </span>
                      <span>•</span>
                      <span>
                        {player.gamesPlayed} {isArabic ? 'ألعاب' : 'games'} ({winRate}% {isArabic ? 'فوز' : 'wins'})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-end shrink-0 pl-3">
                  <div className="text-base sm:text-lg font-black text-amber-400 flex items-center justify-end gap-1">
                    <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>{player.totalPoints.toLocaleString()}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
                    {isArabic ? 'نقطة' : 'points'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-slate-800/60 mt-4 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <span>{isArabic ? 'تحديث تلقائي عند انتهاء الجولات' : 'Auto-updates at the end of each trivia game'}</span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition"
          >
            {isArabic ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};

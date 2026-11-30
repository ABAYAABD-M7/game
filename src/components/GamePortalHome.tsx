import React, { useState } from 'react';
import { Language, translations } from '../locales/translations';
import { sfx } from '../utils/audio';
import { getDailyMissions, getUserProgress } from '../utils/missions';
import { getGlobalLeaderboard } from '../utils/leaderboard';
import {
  ARCADE_GAMES_META,
  ArcadeCategoryGroup,
  ArcadeGameId,
  computeArcadeRank,
  computeGamesPlayedCount,
  computeTotalArcadeScore,
  getArcadeProgress,
} from '../utils/arcadeProgress';
import {
  Sparkles,
  Search,
  Play,
  HelpCircle,
  Cpu,
  Puzzle,
  Trophy,
  ArrowRight,
  Target,
  Box,
  Bot,
  Star,
  Zap,
  Keyboard,
  Grid,
  Orbit,
  Eye,
  Music,
  Globe,
  Palette,
  Award,
} from 'lucide-react';

interface GamePortalHomeProps {
  lang: Language;
  theme?: string;
  currentUser?: string | null;
  arcadeVersion?: number;
  onSelectGame: (gameId: string) => void;
  onOpenLeaderboard?: () => void;
  onOpenMissions?: () => void;
  onOpenProfile?: () => void;
}

const GAME_ICON_MAP: Record<ArcadeGameId, React.ReactNode> = {
  reflex: <Zap className="w-7 h-7 text-cyan-400" />,
  puzzles: <Puzzle className="w-7 h-7 text-cyan-400" />,
  platformer: <Zap className="w-7 h-7 text-emerald-400" />,
  typing: <Keyboard className="w-7 h-7 text-cyan-400" />,
  memory: <Grid className="w-7 h-7 text-amber-400" />,
  tictactoe: <Cpu className="w-7 h-7 text-amber-500" />,
  physics: <Orbit className="w-7 h-7 text-orange-400" />,
  stealth: <Eye className="w-7 h-7 text-violet-400" />,
  rhythm: <Music className="w-7 h-7 text-rose-400" />,
  geography: <Globe className="w-7 h-7 text-emerald-400" />,
  pixelstudio: <Palette className="w-7 h-7 text-violet-400" />,
  trivia: <Trophy className="w-7 h-7 text-orange-500" />,
};

const ACCENT_STYLES: Record<
  'amber' | 'cyan' | 'emerald' | 'violet' | 'rose' | 'orange',
  { border: string; glow: string; kicker: string }
> = {
  amber: {
    border: 'border-amber-500/30 hover:border-amber-400/80',
    glow: 'from-amber-500/12 via-orange-500/6 to-transparent',
    kicker: 'text-amber-400',
  },
  cyan: {
    border: 'border-cyan-500/30 hover:border-cyan-400/80',
    glow: 'from-cyan-500/12 via-sky-500/6 to-transparent',
    kicker: 'text-cyan-400',
  },
  emerald: {
    border: 'border-emerald-500/30 hover:border-emerald-400/80',
    glow: 'from-emerald-500/12 via-teal-500/6 to-transparent',
    kicker: 'text-emerald-400',
  },
  violet: {
    border: 'border-violet-500/30 hover:border-violet-400/80',
    glow: 'from-violet-500/12 via-indigo-500/6 to-transparent',
    kicker: 'text-violet-400',
  },
  rose: {
    border: 'border-rose-500/30 hover:border-rose-400/80',
    glow: 'from-rose-500/12 via-pink-500/6 to-transparent',
    kicker: 'text-rose-400',
  },
  orange: {
    border: 'border-orange-500/30 hover:border-orange-400/80',
    glow: 'from-orange-500/12 via-amber-500/6 to-transparent',
    kicker: 'text-orange-400',
  },
};

export const GamePortalHome: React.FC<GamePortalHomeProps> = ({
  lang,
  theme,
  currentUser,
  onSelectGame,
  onOpenLeaderboard,
  onOpenMissions,
  onOpenProfile,
}) => {
  const t = translations[lang];
  const isLight = theme === 'light';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | ArcadeCategoryGroup>('all');
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [rating, setRating] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = Number(localStorage.getItem('ilyas_game_rating') || 0);
      return saved >= 1 && saved <= 5 ? saved : 0;
    }
    return 0;
  });
  const [hoverRating, setHoverRating] = useState<number>(0);

  const handleRateGame = (stars: number) => {
    sfx.playSuccess();
    setRating(stars);
    try {
      localStorage.setItem('ilyas_game_rating', String(stars));
    } catch {
      // ignore storage errors
    }
  };

  const missions = getDailyMissions(currentUser || null);
  const userProgress = getUserProgress(currentUser || null);
  const topLeader = getGlobalLeaderboard()[0];
  const completedMissions = missions.filter((m) => m.completed).length;

  const arcadeProgress = getArcadeProgress(currentUser || null);
  const totalArcadeScore = computeTotalArcadeScore(arcadeProgress.highScores);
  const gamesPlayedCount = computeGamesPlayedCount(arcadeProgress.highScores);
  const arcadeRank = computeArcadeRank(totalArcadeScore);

  const filteredMiniGames = ARCADE_GAMES_META.filter((meta) => {
    const info = t.games[meta.id];
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      info.title.toLowerCase().includes(q) ||
      info.desc.toLowerCase().includes(q) ||
      info.genre.toLowerCase().includes(q);
    const matchesCategory =
      selectedCategory === 'all' || meta.categoryGroup === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const cardSurface = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-slate-950/90 border-slate-800 text-slate-100';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 sm:py-10">
      {/* Hero Section */}
      <div
        className={`relative overflow-hidden rounded-3xl ${
          isLight
            ? 'bg-white border-slate-200 shadow-xl'
            : 'bg-gradient-to-r from-slate-900 via-slate-900/95 to-slate-950 border-cyan-500/20'
        } border p-7 sm:p-10 mb-7 shadow-2xl`}
      >
        <div className="absolute -right-20 -top-20 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-4xl mx-auto text-center flex flex-col items-center">
          <div className="inline-flex items-center gap-2 text-amber-500 text-xs font-bold mb-3">
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>{t.subtitle}</span>
          </div>

          <h1
            className={`text-3xl sm:text-5xl font-black ${
              isLight ? 'text-slate-900' : 'text-white'
            } mb-4 tracking-tight leading-tight`}
          >
            {t.appName}
          </h1>

          {/* Prominently Styled Centered Welcome Message */}
          <div
            data-testid="front-welcome-banner"
            className={`w-full max-w-3xl mx-auto my-4 rounded-3xl border-2 px-6 py-5 sm:px-8 sm:py-6 shadow-2xl ${
              isLight
                ? 'bg-gradient-to-br from-amber-50 via-white to-orange-50 border-amber-300 text-slate-900'
                : 'bg-gradient-to-br from-amber-500/15 via-slate-950/90 to-orange-500/10 border-amber-400/50 text-white'
            }`}
          >
            <p className="text-xl sm:text-2xl md:text-3xl font-black leading-relaxed bg-gradient-to-r from-amber-400 via-orange-300 to-yellow-300 bg-clip-text text-transparent">
              {t.frontWelcomeBanner.message}
            </p>

            <div className="mt-4 pt-3.5 border-t border-amber-500/25 flex flex-wrap items-center justify-center gap-3">
              <div className="flex items-center gap-1.5" role="group" aria-label={t.frontWelcomeBanner.rateLabel}>
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = (hoverRating || rating) >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => handleRateGame(star)}
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      aria-label={`${star} / 5`}
                      className="p-1 rounded-lg hover:scale-110 transition cursor-pointer"
                    >
                      <Star
                        className={`w-6 h-6 transition ${
                          filled ? 'fill-amber-400 text-amber-400' : 'text-slate-500'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <span className="text-xs font-extrabold text-amber-400">
                {rating > 0 ? `${rating} / 5 ⭐` : t.frontWelcomeBanner.rateCta}
              </span>
            </div>
          </div>

          <p
            className={`${
              isLight ? 'text-slate-600' : 'text-slate-300'
            } text-sm sm:text-base mb-6 max-w-2xl leading-relaxed`}
          >
            {t.tagline}
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onSelectGame('reflex');
              }}
              className="px-6 py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950 font-extrabold text-sm shadow-xl shadow-cyan-500/20 flex items-center gap-2 transition"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>{t.playNow}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onSelectGame('pixelstudio');
              }}
              className={`px-5 py-3 rounded-2xl ${
                isLight
                  ? 'bg-violet-50 hover:bg-violet-100 text-violet-800 border-violet-300'
                  : 'bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 border-violet-500/30'
              } font-bold text-sm border shadow-lg flex items-center gap-2 transition`}
            >
              <Palette className="w-4 h-4 text-violet-400" />
              <span>{lang === 'ar' ? 'استوديو البكسل (20)' : 'Pixel Studio (20)'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onSelectGame('3d');
              }}
              className={`px-5 py-3 rounded-2xl ${
                isLight
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30'
              } font-bold text-sm border shadow-lg flex items-center gap-2 transition`}
            >
              <Box className="w-4 h-4 text-emerald-400" />
              <span>{lang === 'ar' ? 'الواحة 3D' : '3D Sanctuary'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                setShowRulesModal(true);
              }}
              className={`px-5 py-3 rounded-2xl ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              } font-bold text-sm border shadow-lg flex items-center gap-2 transition`}
            >
              <HelpCircle className="w-4 h-4 text-amber-500" />
              <span>{t.rules}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Centralized Arcade Progression & High Score Summary Bar */}
      <div
        data-testid="arcade-progression-bar"
        className={`grid grid-cols-2 lg:grid-cols-4 gap-4 mb-7 p-5 rounded-3xl border shadow-xl ${
          isLight
            ? 'bg-white border-slate-200 text-slate-900'
            : 'bg-slate-950/90 border-cyan-500/25 text-slate-100'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-400">{t.arcadeHub.totalScore}</div>
            <div className="text-xl font-black text-cyan-400 tabular-nums" dir="ltr">
              {totalArcadeScore.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-400">{t.arcadeHub.rankLabel}</div>
            <div className="text-base sm:text-lg font-black text-amber-400">
              {lang === 'ar' ? arcadeRank.titleAr : arcadeRank.titleEn}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-400">{t.arcadeHub.masteredLabel}</div>
            <div className="text-xl font-black text-emerald-400 tabular-nums" dir="ltr">
              {gamesPlayedCount} / 12
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            sfx.playClick();
            onSelectGame('pixelstudio');
          }}
          className="flex items-center gap-3 text-start rounded-2xl hover:bg-violet-500/10 p-1 -m-1 transition"
        >
          <div className="w-11 h-11 rounded-2xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-400 shrink-0">
            <Palette className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-400">{t.arcadeHub.pixelProgressLabel}</div>
            <div className="text-xl font-black text-violet-400 tabular-nums" dir="ltr">
              {arcadeProgress.pixelCompletedLevels.length} / 20
            </div>
          </div>
        </button>
      </div>

      {/* Highlights: Daily Missions & Global Leaderboard Quick Access */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-9">
        <button
          type="button"
          onClick={() => {
            sfx.playClick();
            onOpenMissions?.();
          }}
          className={`text-start p-5 rounded-3xl ${
            isLight
              ? 'bg-gradient-to-br from-emerald-50 to-white border-emerald-200'
              : 'bg-gradient-to-br from-emerald-950/30 to-slate-900 border-emerald-500/30'
          } border hover:border-emerald-500/60 shadow-xl transition flex items-center justify-between gap-4`}
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Target className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-emerald-500">
                {lang === 'ar' ? 'المهام اليومية' : 'Daily Challenges'} ·{' '}
                <span dir="ltr">{completedMissions}/3</span>
              </div>
              <h3 className={`text-base sm:text-lg font-black ${isLight ? 'text-slate-900' : 'text-white'} mt-0.5`}>
                {userProgress.totalXp} XP · {lang === 'ar' ? `المستوى ${userProgress.level}` : `Level ${userProgress.level}`}
              </h3>
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-emerald-500 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => {
            sfx.playClick();
            onOpenLeaderboard?.();
          }}
          className={`text-start p-5 rounded-3xl ${
            isLight
              ? 'bg-gradient-to-br from-amber-50 to-white border-amber-200'
              : 'bg-gradient-to-br from-amber-950/30 to-slate-900 border-amber-500/30'
          } border hover:border-amber-500/60 shadow-xl transition flex items-center justify-between gap-4`}
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-amber-500">
                {lang === 'ar' ? 'لوحة المتصدرين العالمية' : 'Global Leaderboard'} · TOP 10
              </div>
              <h3 className={`text-base sm:text-lg font-black ${isLight ? 'text-slate-900' : 'text-white'} mt-0.5`}>
                🥇 {topLeader?.name || 'Ilyas_ElBatal'}{' '}
                <span className="text-amber-400 font-bold text-sm" dir="ltr">
                  ({topLeader?.totalPoints.toLocaleString()} pts)
                </span>
              </h3>
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-amber-500 shrink-0" />
        </button>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className={`text-xl sm:text-2xl font-black mb-3 ${isLight ? 'text-slate-900' : 'text-white'}`}>
            {t.arcadeHub.miniGamesHeading}
          </h2>
          <div
            className={`inline-flex flex-wrap items-center gap-1.5 ${
              isLight ? 'bg-white border-slate-200' : 'bg-slate-900/90 border-slate-800'
            } p-1.5 rounded-2xl border`}
          >
            {(['all', 'action', 'brain', 'strategy', 'creative'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  sfx.playClick();
                  setSelectedCategory(cat);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                  selectedCategory === cat
                    ? 'bg-cyan-400 text-slate-950 shadow-md'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.categories[cat]}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full lg:w-72 shrink-0 self-end">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder={t.searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full ${
              isLight
                ? 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                : 'bg-slate-900/90 border-slate-800 text-white placeholder-slate-500'
            } border rounded-2xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-cyan-400 transition`}
          />
        </div>
      </div>

      {/* 12 Mini-Games Neon-Arcade Grid */}
      <div
        data-testid="mini-games-grid"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mb-12"
      >
        {filteredMiniGames.map((meta) => {
          const gameInfo = t.games[meta.id];
          const accent = ACCENT_STYLES[meta.accentColor];
          const best = arcadeProgress.highScores[meta.id] || 0;
          const plays = arcadeProgress.playCounts[meta.id] || 0;

          return (
            <button
              key={meta.id}
              type="button"
              data-testid={`game-card-${meta.id}`}
              onClick={() => {
                sfx.playClick();
                onSelectGame(meta.id);
              }}
              className={`group text-start relative rounded-3xl bg-gradient-to-br ${accent.glow} ${cardSurface} border ${accent.border} p-6 shadow-xl hover:shadow-2xl transition-all duration-200 flex flex-col justify-between`}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div
                    className={`p-3 rounded-2xl ${
                      isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'
                    } border group-hover:scale-105 transition`}
                  >
                    {GAME_ICON_MAP[meta.id]}
                  </div>
                  <div className={`text-xs font-extrabold ${accent.kicker}`}>
                    {gameInfo.genre}
                  </div>
                </div>

                <h3
                  className={`text-lg font-extrabold ${
                    isLight ? 'text-slate-900' : 'text-white'
                  } mb-1.5 group-hover:text-cyan-400 transition`}
                >
                  {gameInfo.title}
                </h3>
                <p
                  className={`${
                    isLight ? 'text-slate-600' : 'text-slate-400'
                  } text-xs leading-relaxed mb-5`}
                >
                  {gameInfo.desc}
                </p>
              </div>

              <div
                className={`w-full flex items-center justify-between pt-3.5 border-t ${
                  isLight ? 'border-slate-200' : 'border-slate-800/80'
                }`}
              >
                <div className="flex items-center gap-3 text-xs font-bold tabular-nums" dir="ltr">
                  <span className="text-amber-400">
                    {t.arcadeHub.bestLabel}: {best.toLocaleString()}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-400">
                    {plays} {t.arcadeHub.playsLabel}
                  </span>
                </div>
                <div
                  className={`w-8 h-8 rounded-xl ${
                    isLight
                      ? 'bg-slate-100 border-slate-200 text-slate-700'
                      : 'bg-slate-900 border-slate-800 text-cyan-400'
                  } flex items-center justify-center group-hover:bg-cyan-400 group-hover:text-slate-950 transition border`}
                >
                  <ArrowRight className="w-4 h-4" />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Signature 3D Sanctuary & AI Studio Worlds */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className={`text-xl font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
            {t.arcadeHub.worldsHeading}
          </h2>
          {onOpenProfile && (
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onOpenProfile();
              }}
              className="text-xs font-bold text-cyan-400 hover:underline"
            >
              {t.stats}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {(['3d', 'aistudio'] as const).map((worldId) => {
            const info = t.games[worldId];
            const is3d = worldId === '3d';
            return (
              <button
                key={worldId}
                type="button"
                data-testid={`game-card-${worldId}`}
                onClick={() => {
                  sfx.playClick();
                  onSelectGame(worldId);
                }}
                className={`group text-start p-6 rounded-3xl border shadow-xl transition flex items-center justify-between gap-4 ${cardSurface} ${
                  is3d
                    ? 'border-emerald-500/30 hover:border-emerald-400'
                    : 'border-violet-500/30 hover:border-violet-400'
                }`}
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 border ${
                      is3d
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                        : 'bg-violet-500/15 border-violet-500/30 text-violet-400'
                    }`}
                  >
                    {is3d ? <Box className="w-7 h-7" /> : <Bot className="w-7 h-7" />}
                  </div>
                  <div>
                    <div className={`text-xs font-bold ${is3d ? 'text-emerald-400' : 'text-violet-400'}`}>
                      {info.genre}
                    </div>
                    <h3 className={`text-lg font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                      {info.title}
                    </h3>
                    <p className={`text-xs mt-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      {info.desc}
                    </p>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-cyan-400 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Rules Modal */}
      {showRulesModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className={`${cardSurface} border rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl`}>
            <h3 className="text-xl font-extrabold text-amber-500 mb-4">{t.rules}</h3>
            <div className={`space-y-3 ${isLight ? 'text-slate-700' : 'text-slate-300'} text-sm mb-6 leading-relaxed`}>
              <div className={`${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'} p-4 rounded-2xl border`}>
                <h4 className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'} mb-1`}>
                  {lang === 'ar' ? '12 لعبة أركيد متكاملة' : '12 Complete Neon-Arcade Mini-Games'}
                </h4>
                <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  {lang === 'ar'
                    ? 'ردة الفعل، الألغاز، المنصات، الطباعة، الذاكرة، إكس أو، الفيزياء، التسلل، الإيقاع، الجغرافيا، جيوباردي، واستوديو البكسل من 20 مستوى.'
                    : 'Reflexes, puzzles, platforming, typing, memory, strategy, physics, stealth, rhythm, geography trivia, Jeopardy, and a 20-level pixel art studio.'}
                </p>
              </div>
              <div className={`${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'} p-4 rounded-2xl border`}>
                <h4 className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'} mb-1`}>
                  {lang === 'ar' ? 'نظام حفظ مركزي للنقاط والرتب' : 'Centralized High Score & Rank Progression'}
                </h4>
                <p className={`text-xs ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                  {lang === 'ar'
                    ? 'يتم حفظ أعلى نقاطك تلقائياً في كل لعبة لرفع مجموع نقاطك ورتبتك وفتح الشارات.'
                    : 'Your personal best score in every game saves automatically, raising your total arcade score, rank, XP, and badges.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                setShowRulesModal(false);
              }}
              className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm shadow-lg transition"
            >
              {lang === 'ar' ? 'فهمت' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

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
  getGameXpSnapshot,
  getRecentGamesList,
} from '../utils/arcadeProgress';
import { MAX_GAME_LEVEL, MAX_XP_LEVEL } from '../utils/stageProgression';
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
  History,
  ShoppingBag,
  Gauge,
  Users,
  Crown,
  Gift,
} from 'lucide-react';
import { DIFFICULTY_CONFIGS, DifficultyLevel } from '../utils/storeAndDifficulty';

interface GamePortalHomeProps {
  lang: Language;
  theme?: string;
  currentUser?: string | null;
  arcadeVersion?: number;
  difficulty?: DifficultyLevel;
  onChangeDifficulty?: (diff: DifficultyLevel) => void;
  walletPoints?: number;
  onOpenStore?: () => void;
  onOpenDailyRewards?: () => void;
  hasClaimableDailyReward?: boolean;
  onOpenPlayroom?: () => void;
  onSelectGame: (gameId: string) => void;
  onOpenLeaderboard?: () => void;
  onOpenMissions?: () => void;
  onOpenProfile?: () => void;
  onOpenFeedback?: (initialTab?: 'submit' | 'owner') => void;
  onOpenOwnerDashboard?: () => void;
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
  difficulty = 'medium',
  onChangeDifficulty,
  walletPoints = 0,
  onOpenStore,
  onOpenDailyRewards,
  hasClaimableDailyReward = false,
  onOpenPlayroom,
  onSelectGame,
  onOpenLeaderboard,
  onOpenMissions,
  onOpenProfile,
  onOpenFeedback,
  onOpenOwnerDashboard,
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
    onOpenFeedback?.('submit');
  };

  const missions = getDailyMissions(currentUser || null);
  const userProgress = getUserProgress(currentUser || null);
  const topLeader = getGlobalLeaderboard()[0];
  const completedMissions = missions.filter((m) => m.completed).length;

  const arcadeProgress = getArcadeProgress(currentUser || null);
  const totalArcadeScore = computeTotalArcadeScore(arcadeProgress.highScores);
  const gamesPlayedCount = computeGamesPlayedCount(arcadeProgress.highScores);
  const arcadeRank = computeArcadeRank(totalArcadeScore);
  const recentGameIds = getRecentGamesList(arcadeProgress);

  const getGameMeta = (gameId: string) => {
    const found = ARCADE_GAMES_META.find((m) => m.id === gameId);
    if (found) return found;
    if (gameId === '3d') {
      return {
        id: '3d' as ArcadeGameId,
        categoryGroup: 'action' as ArcadeCategoryGroup,
        accentColor: 'emerald' as const,
        scoreUnitEn: 'pts',
        scoreUnitAr: 'نقطة',
      };
    }
    return {
      id: 'aistudio' as ArcadeGameId,
      categoryGroup: 'creative' as ArcadeCategoryGroup,
      accentColor: 'violet' as const,
      scoreUnitEn: 'pts',
      scoreUnitAr: 'نقطة',
    };
  };

  const getGameIcon = (gameId: string) => {
    if (gameId === '3d') return <Box className="w-6 h-6 text-emerald-400" />;
    if (gameId === 'aistudio') return <Bot className="w-6 h-6 text-violet-400" />;
    return GAME_ICON_MAP[gameId as ArcadeGameId] || <Zap className="w-6 h-6 text-cyan-400" />;
  };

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

        <div className="relative z-10 max-w-5xl mx-auto text-center flex flex-col items-center">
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

          <div className="w-full max-w-5xl grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onSelectGame('reflex');
              }}
              className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950 font-extrabold text-xs sm:text-sm shadow-xl shadow-cyan-500/20 flex items-center justify-center gap-2 transition whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-slate-950 shrink-0" />
              <span>{t.playNow}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onSelectGame('pixelstudio');
              }}
              className={`px-4 py-2.5 rounded-2xl ${
                isLight
                  ? 'bg-violet-50 hover:bg-violet-100 text-violet-800 border-violet-300'
                  : 'bg-violet-500/15 hover:bg-violet-500/25 text-violet-300 border-violet-500/30'
              } font-bold text-xs sm:text-sm border shadow-lg flex items-center justify-center gap-2 transition whitespace-nowrap`}
            >
              <Palette className="w-4 h-4 text-violet-400 shrink-0" />
              <span>{lang === 'ar' ? `استوديو البكسل (${MAX_GAME_LEVEL})` : `Pixel Studio (${MAX_GAME_LEVEL})`}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                onSelectGame('3d');
              }}
              className={`px-4 py-2.5 rounded-2xl ${
                isLight
                  ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30'
              } font-bold text-xs sm:text-sm border shadow-lg flex items-center justify-center gap-2 transition whitespace-nowrap`}
            >
              <Box className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{lang === 'ar' ? 'الواحة 3D' : '3D Sanctuary'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.playClick();
                setShowRulesModal(true);
              }}
              className={`px-4 py-2.5 rounded-2xl ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
              } font-bold text-xs sm:text-sm border shadow-lg flex items-center justify-center gap-2 transition whitespace-nowrap`}
            >
              <HelpCircle className="w-4 h-4 text-amber-500 shrink-0" />
              <span>{t.rules}</span>
            </button>
            {onOpenPlayroom && (
              <button
                type="button"
                data-testid="hero-open-playroom-btn"
                onClick={() => {
                  sfx.playClick();
                  onOpenPlayroom();
                }}
                className={`px-4 py-2.5 rounded-2xl ${
                  isLight
                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                    : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/40'
                } font-bold text-xs sm:text-sm border shadow-lg flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap`}
              >
                <Users className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{lang === 'ar' ? 'لعب أونلاين ومايك' : 'Online Playroom & Mic'}</span>
              </button>
            )}
            {onOpenStore && (
              <button
                type="button"
                data-testid="hero-open-store-btn"
                onClick={() => {
                  sfx.playClick();
                  onOpenStore();
                }}
                className={`px-4 py-2.5 rounded-2xl ${
                  isLight
                    ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border-amber-300'
                    : 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-500/40'
                } font-bold text-xs sm:text-sm border shadow-lg flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap`}
              >
                <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" />
                <span dir="auto">{lang === 'ar' ? `المتجر (${walletPoints.toLocaleString()})` : `Store (${walletPoints.toLocaleString()})`}</span>
              </button>
            )}
            {onOpenDailyRewards && (
              <button
                type="button"
                data-testid="hero-daily-rewards-btn"
                onClick={() => {
                  sfx.playClick();
                  onOpenDailyRewards();
                }}
                className={`px-4 py-2.5 rounded-2xl ${
                  isLight
                    ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border-emerald-300'
                    : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/40'
                } font-bold text-xs sm:text-sm border shadow-lg flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap`}
              >
                <Gift className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{lang === 'ar' ? 'المكافآت اليومية (7 أيام)' : '7-Day Rewards'}</span>
                {hasClaimableDailyReward && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black leading-none">
                    !
                  </span>
                )}
              </button>
            )}
            {onOpenFeedback && (
              <button
                type="button"
                data-testid="hero-feedback-btn"
                onClick={() => {
                  sfx.playClick();
                  onOpenFeedback('submit');
                }}
                className={`px-4 py-2.5 rounded-2xl ${
                  isLight
                    ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
                    : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border-amber-500/30'
                } font-bold text-xs sm:text-sm border shadow-lg flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap`}
              >
                <Star className="w-4 h-4 text-amber-400 fill-amber-400 shrink-0" />
                <span>{t.feedback.button}</span>
              </button>
            )}
          </div>

          {/* Global Difficulty Selector (Easy / Medium / Challenging) */}
          {onChangeDifficulty && (
            <div className="mt-5 pt-4 border-t border-slate-800/40 flex flex-wrap items-center justify-center gap-3">
              <span className={`text-xs font-bold flex items-center gap-1.5 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                <Gauge className="w-4 h-4 text-cyan-400" />
                <span>{lang === 'ar' ? 'مستوى التحدي لجميع الألعاب:' : 'All-Games Difficulty:'}</span>
              </span>
              <div
                role="group"
                aria-label={lang === 'ar' ? 'مستوى الصعوبة' : 'All Games Difficulty'}
                className={`inline-flex p-1 rounded-xl border ${
                  isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950/90 border-slate-800'
                }`}
              >
                {(['easy', 'medium', 'challenging'] as DifficultyLevel[]).map((level) => {
                  const active = difficulty === level;
                  const cfg = DIFFICULTY_CONFIGS[level];
                  return (
                    <button
                      key={level}
                      type="button"
                      data-testid={`home-difficulty-${level}`}
                      onClick={() => {
                        sfx.playClick();
                        onChangeDifficulty(level);
                      }}
                      title={lang === 'ar' ? cfg.descAr : cfg.descEn}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                        active
                          ? level === 'challenging'
                            ? 'bg-rose-500 text-white shadow-sm'
                            : level === 'medium'
                            ? 'bg-amber-500 text-slate-950 shadow-sm'
                            : 'bg-emerald-500 text-slate-950 shadow-sm'
                          : isLight
                          ? 'text-slate-600 hover:text-slate-900'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {lang === 'ar' ? cfg.labelAr : cfg.labelEn}
                    </button>
                  );
                })}
              </div>
              <span className="text-xs text-slate-400">
                {lang === 'ar' ? DIFFICULTY_CONFIGS[difficulty].descAr : DIFFICULTY_CONFIGS[difficulty].descEn}
              </span>
            </div>
          )}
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
              {arcadeProgress.pixelCompletedLevels.length} / {MAX_GAME_LEVEL}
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
                {userProgress.totalXp} XP ·{' '}
                <span data-testid="home-profile-level">
                  {lang === 'ar'
                    ? `المستوى ${userProgress.level}/${MAX_XP_LEVEL}`
                    : `Level ${userProgress.level}/${MAX_XP_LEVEL}`}
                </span>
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

      {/* Recent Games Section (Horizontal Scrollable List of Last 5 Played Games) */}
      <section data-testid="recent-games-section" className="mb-9" aria-label={t.arcadeHub.recentGamesHeading}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className={`text-xl font-black ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  {t.arcadeHub.recentGamesHeading}
                </h2>
                {recentGameIds.length > 0 && (
                  <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 tabular-nums">
                    {recentGameIds.length} / 5
                  </span>
                )}
              </div>
              <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {t.arcadeHub.recentGamesSubtitle}
              </p>
            </div>
          </div>
        </div>

        {recentGameIds.length === 0 ? (
          <div
            data-testid="no-recent-games"
            className={`p-6 rounded-3xl border border-dashed ${
              isLight ? 'border-slate-300 bg-slate-50/50 text-slate-500' : 'border-slate-800 bg-slate-950/40 text-slate-400'
            } text-center flex flex-col items-center justify-center gap-2 py-8`}
          >
            <History className="w-8 h-8 text-cyan-400/50 animate-pulse" />
            <p className="text-xs font-semibold">{t.arcadeHub.noRecentGames}</p>
          </div>
        ) : (
          <div
            data-testid="recent-games-scroll-list"
            className="flex gap-4 overflow-x-auto pb-3 pt-1 scroll-smooth"
            style={{ scrollbarWidth: 'thin' }}
          >
            {recentGameIds.slice(0, 5).map((gameId) => {
              const meta = getGameMeta(gameId);
              const gameInfo = t.games[gameId as keyof typeof t.games];
              if (!gameInfo) return null;
              const accent = ACCENT_STYLES[meta.accentColor];
              const bestScore = (arcadeProgress.highScores as Record<string, number>)[gameId] || 0;
              const playCount = (arcadeProgress.playCounts as Record<string, number>)[gameId] || 0;

              return (
                <button
                  key={gameId}
                  type="button"
                  data-testid={`recent-game-${gameId}`}
                  onClick={() => {
                    sfx.playClick();
                    onSelectGame(gameId);
                  }}
                  className={`group w-64 sm:w-72 shrink-0 text-start p-4 sm:p-5 rounded-3xl border shadow-lg transition-all duration-200 flex flex-col justify-between ${cardSurface} ${accent.border} hover:scale-[1.02] hover:shadow-cyan-500/10`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className={`p-2.5 rounded-2xl ${isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-900 border-slate-800'} border group-hover:scale-105 transition shrink-0`}>
                        {getGameIcon(gameId)}
                      </div>
                      <span className={`text-[10px] font-extrabold uppercase tracking-wider ${accent.kicker}`}>
                        {gameInfo.genre}
                      </span>
                    </div>

                    <h4 className={`text-base font-extrabold truncate ${isLight ? 'text-slate-900' : 'text-white'} group-hover:text-cyan-400 transition mb-1`}>
                      {gameInfo.title}
                    </h4>
                    <p className={`text-xs ${isLight ? 'text-slate-500' : 'text-slate-400'} line-clamp-2 leading-relaxed mb-4`}>
                      {gameInfo.desc}
                    </p>
                  </div>

                  <div className={`w-full flex items-center justify-between pt-3 border-t ${isLight ? 'border-slate-200' : 'border-slate-800/80'}`}>
                    <div className="text-[11px] font-bold tabular-nums" dir="ltr">
                      {bestScore > 0 ? (
                        <span className="text-amber-400">
                          {t.arcadeHub.bestLabel}: {bestScore.toLocaleString()}
                        </span>
                      ) : (
                        <span className="text-slate-400">
                          {playCount > 0 ? `${playCount} ${t.arcadeHub.playsLabel}` : (lang === 'ar' ? 'لعبة سريعة' : 'Quick Play')}
                        </span>
                      )}
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-cyan-500/15 group-hover:bg-cyan-400 group-hover:text-slate-950 text-cyan-300 text-xs font-bold transition">
                      <Play className="w-3 h-3 fill-current" />
                      <span>{t.arcadeHub.playAgain}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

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
          const unlockedStage = arcadeProgress.unlockedLevels?.[meta.id] || 1;
          const rawGameXp = arcadeProgress.gameXp?.[meta.id] || 0;
          const gameXpSnap = getGameXpSnapshot(rawGameXp);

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
                className={`w-full flex items-center justify-between gap-2 pt-3.5 border-t ${
                  isLight ? 'border-slate-200' : 'border-slate-800/80'
                }`}
              >
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-bold tabular-nums" dir="ltr">
                  <span className="text-cyan-400">
                    Lv {unlockedStage}/{MAX_GAME_LEVEL}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span data-testid={`card-game-xp-${meta.id}`} className="text-violet-400">
                    XP Lv {gameXpSnap.level} · {rawGameXp}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="text-amber-400">
                    {t.arcadeHub.bestLabel}: {best.toLocaleString()}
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

      {/* Interactive Portal Feedback & Owner Section */}
      <div
        data-testid="portal-feedback-section"
        className={`mt-10 p-6 sm:p-8 rounded-3xl border shadow-xl ${
          isLight
            ? 'bg-gradient-to-r from-amber-50 via-orange-50 to-amber-100/50 border-amber-200 text-slate-800'
            : 'bg-gradient-to-r from-amber-950/20 via-slate-900 to-slate-900 border-amber-500/20 text-slate-100'
        } flex flex-col md:flex-row items-center justify-between gap-6`}
      >
        <div className="flex items-center gap-4 text-start">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-xl shadow-amber-500/15 shrink-0">
            <Star className="w-8 h-8 fill-amber-400 text-amber-400" />
          </div>
          <div>
            <h3 className="text-lg font-black bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent">
              {t.feedback.modalTitle}
            </h3>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              {t.feedback.modalSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {onOpenFeedback && (
            <>
              <button
                type="button"
                data-testid="bottom-submit-feedback-btn"
                onClick={() => {
                  sfx.playClick();
                  onOpenFeedback('submit');
                }}
                className="px-5 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-lg shadow-amber-500/20 flex items-center gap-2 transition cursor-pointer"
              >
                <Star className="w-4 h-4 fill-slate-950" />
                <span>{t.feedback.tabSubmit}</span>
              </button>

              <button
                type="button"
                data-testid="feedback-owner-tab-btn"
                onClick={() => {
                  sfx.playClick();
                  onOpenFeedback('owner');
                }}
                className={`px-4 py-3 rounded-2xl ${
                  isLight
                    ? 'bg-slate-200 hover:bg-slate-300 text-slate-800 border-slate-300'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
                } font-bold text-xs sm:text-sm border shadow-lg flex items-center gap-2 transition cursor-pointer`}
              >
                <Award className="w-4 h-4 text-amber-400" />
                <span>{t.feedback.tabOwner}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Dedicated Owner Dashboard Card & Button Specifically Below Reviews & Feedback */}
      <section
        data-testid="portal-owner-dashboard-section"
        className={`mt-6 p-6 sm:p-7 rounded-3xl border shadow-2xl ${
          isLight
            ? 'bg-gradient-to-r from-amber-50 via-yellow-50 to-amber-100 border-amber-300 text-slate-900'
            : 'bg-gradient-to-r from-amber-950/40 via-slate-950 to-slate-900 border-amber-500/30 text-white'
        } flex flex-col md:flex-row items-center justify-between gap-5`}
      >
        <div className="flex items-center gap-4 text-start">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-400 shadow-xl shadow-amber-500/20 shrink-0">
            <Crown className="w-8 h-8 text-amber-400 animate-crown-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">
                VIP Access · PIN Protected
              </span>
            </div>
            <h3 className="text-lg sm:text-xl font-black bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 bg-clip-text text-transparent mt-0.5">
              {lang === 'ar' ? 'لوحة تحكم مالك اللعبة' : 'Game Owner Dashboard'}
            </h3>
            <p className="text-xs text-slate-400 mt-1 max-w-xl leading-relaxed">
              {lang === 'ar'
                ? 'لوحة إدارة متقدمة تتطلب رمز PIN: أموال غير محدودة، رفع كل الألعاب للمستوى 100، شارة VIP والاسم الذهبي المشع، معرض شخصي بدون تكرار، إدارة اللاعبين المتصلين وسجلات التدقيق.'
                : 'Advanced control panel requiring PIN access: Infinite currency, max all 12 games to Level 100, shining golden name & VIP crown, duplicate-free personal gallery, real-time player moderation, and audit logs.'}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="bottom-owner-dashboard-btn"
          onClick={() => {
            sfx.playClick();
            if (onOpenOwnerDashboard) {
              onOpenOwnerDashboard();
            } else if (onOpenFeedback) {
              onOpenFeedback('owner');
            }
          }}
          className="w-full md:w-auto px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-xs sm:text-sm shadow-xl shadow-amber-500/30 flex items-center justify-center gap-2.5 transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer shrink-0"
        >
          <Crown className="w-5 h-5 text-slate-950 animate-crown-pulse shrink-0" />
          <span>{lang === 'ar' ? 'دخول لوحة تحكم المالك' : 'Enter Owner Dashboard'}</span>
        </button>
      </section>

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
                    ? `كل لعبة تضم ${MAX_GAME_LEVEL} مرحلة متدرجة الصعوبة (25 نقطة للمراحل 1–25 و50 نقطة للمراحل 26–${MAX_GAME_LEVEL}) ولا تُفتح المرحلة حتى تجتاز السابقة، مع نظام خبرة خاص لكل لعبة وحساب يصل حتى المستوى ${MAX_XP_LEVEL}.`
                    : `Every mini-game features ${MAX_GAME_LEVEL} escalating stages (25 pts for Levels 1–25, 50 pts for Levels 26–${MAX_GAME_LEVEL}), locked sequentially until cleared, plus private per-game XP & Profile Levels up to ${MAX_XP_LEVEL}.`}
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

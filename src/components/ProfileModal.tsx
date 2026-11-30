import React, { useMemo, useState } from 'react';
import { Language, translations } from '../locales/translations';
import {
  AchievementIconKey,
  AchievementStatus,
  getAchievementStatuses,
} from '../utils/achievements';
import { getUserProgress } from '../utils/missions';
import { sfx } from '../utils/audio';
import {
  Award,
  Brain,
  CheckCircle2,
  Compass,
  Flame,
  Gamepad2,
  Lock,
  Puzzle,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  User,
  X,
} from 'lucide-react';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  theme: string;
  currentUser: string | null;
  stats: { played: number; wins: number };
  onResetStats: () => void;
  achievementsVersion: number;
}

type BadgeFilter = 'all' | 'unlocked' | 'locked';

function renderBadgeIcon(icon: AchievementIconKey, unlocked: boolean) {
  const colorClass = unlocked ? 'text-amber-400' : 'text-slate-500';
  switch (icon) {
    case 'trophy':
      return <Trophy className={`w-5 h-5 ${colorClass}`} />;
    case 'brain':
      return <Brain className={`w-5 h-5 ${colorClass}`} />;
    case 'gamepad':
      return <Gamepad2 className={`w-5 h-5 ${colorClass}`} />;
    case 'swords':
      return <Swords className={`w-5 h-5 ${colorClass}`} />;
    case 'puzzle':
      return <Puzzle className={`w-5 h-5 ${colorClass}`} />;
    case 'flame':
      return <Flame className={`w-5 h-5 ${colorClass}`} />;
    case 'compass':
      return <Compass className={`w-5 h-5 ${colorClass}`} />;
    case 'sparkles':
    default:
      return <Sparkles className={`w-5 h-5 ${colorClass}`} />;
  }
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  lang,
  theme,
  currentUser,
  stats,
  onResetStats,
  achievementsVersion,
}) => {
  const [filter, setFilter] = useState<BadgeFilter>('all');
  const t = translations[lang];
  const isArabic = lang === 'ar';

  const statuses: AchievementStatus[] = useMemo(() => {
    void achievementsVersion;
    const evaluated = getAchievementStatuses(currentUser, stats);
    return [...evaluated].sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
  }, [currentUser, stats, achievementsVersion]);

  const progress = useMemo(() => {
    void achievementsVersion;
    return getUserProgress(currentUser);
  }, [currentUser, achievementsVersion]);

  if (!isOpen) return null;

  const unlockedCount = statuses.filter((s) => s.unlocked).length;
  const totalCount = statuses.length;
  const winRate = stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) : 0;

  const xpRange = Math.max(1, progress.nextLevelXp - progress.prevLevelXp);
  const xpPct = Math.min(
    100,
    Math.max(4, Math.round(((progress.totalXp - progress.prevLevelXp) / xpRange) * 100))
  );

  const filteredBadges = statuses.filter((item) => {
    if (filter === 'unlocked') return item.unlocked;
    if (filter === 'locked') return !item.unlocked;
    return true;
  });

  const isLight = theme === 'light';
  const modalSurface = isLight
    ? 'bg-white text-slate-900 border-slate-200'
    : 'bg-slate-900 text-slate-100 border-slate-800';
  const tileSurface = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-slate-950 border-slate-800';

  const tierLabels = {
    bronze: isArabic ? 'برونزي' : 'Bronze',
    silver: isArabic ? 'فضي' : 'Silver',
    gold: isArabic ? 'ذهبي' : 'Gold',
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      data-testid="profile-modal"
    >
      <div
        className={`${modalSurface} border rounded-3xl max-w-3xl w-full p-5 sm:p-7 shadow-2xl relative max-h-[90vh] flex flex-col`}
      >
        {/* Modal Header */}
        <div
          className={`flex items-center justify-between pb-4 border-b ${
            isLight ? 'border-slate-200' : 'border-slate-800'
          } mb-4 shrink-0`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 shrink-0">
              <User className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 id="profile-modal-title" className="text-xl font-black truncate">
                {t.profile.title}
              </h3>
              <div
                className={`flex flex-wrap items-center gap-2 text-xs mt-0.5 ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                <span className="font-semibold text-amber-500">
                  {currentUser || (isArabic ? 'ضيف' : 'Guest')}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {isArabic ? `المستوى ${progress.level}` : `Level ${progress.level}`}{' '}
                  ({isArabic ? progress.levelTitleAr : progress.levelTitleEn})
                </span>
                <span aria-hidden="true">·</span>
                <span dir="ltr" className="tabular-nums font-semibold">
                  {progress.totalXp.toLocaleString()} XP
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
            data-testid="close-profile-btn"
            className={`p-2 rounded-xl border transition shrink-0 ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-600 border-slate-200'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
            }`}
            aria-label={isArabic ? 'إغلاق' : 'Close'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto space-y-4 pr-1 flex-1">
          {/* Level Progress Bar */}
          <div className={`${tileSurface} border rounded-2xl p-3.5`}>
            <div className="flex items-center justify-between text-xs mb-2">
              <span className={isLight ? 'text-slate-600 font-semibold' : 'text-slate-400 font-semibold'}>
                {isArabic ? 'تقدم الخبرة والمستوى' : 'Level & XP Progress'}
              </span>
              <span dir="ltr" className="font-bold text-amber-500 tabular-nums">
                {progress.totalXp} / {progress.nextLevelXp} XP
              </span>
            </div>
            <div
              className={`w-full h-2.5 rounded-full overflow-hidden border ${
                isLight ? 'bg-slate-200 border-slate-300' : 'bg-slate-900 border-slate-800'
              }`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400 transition-all duration-500"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>

          {/* Core Stats Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className={`${tileSurface} border rounded-2xl p-3 text-center`}>
              <div className={`text-xs font-semibold mb-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {t.played}
              </div>
              <div className="text-2xl font-black tabular-nums">{stats.played}</div>
            </div>
            <div className={`${tileSurface} border rounded-2xl p-3 text-center`}>
              <div className={`text-xs font-semibold mb-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {t.wins}
              </div>
              <div className="text-2xl font-black text-amber-500 tabular-nums">{stats.wins}</div>
            </div>
            <div className={`${tileSurface} border rounded-2xl p-3 text-center`}>
              <div className={`text-xs font-semibold mb-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {t.winRate}
              </div>
              <div dir="ltr" className="text-2xl font-black text-emerald-500 tabular-nums">{winRate}%</div>
            </div>
            <div className={`${tileSurface} border rounded-2xl p-3 text-center`}>
              <div className={`text-xs font-semibold mb-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {t.profile.badgesLabel}
              </div>
              <div
                dir="ltr"
                data-testid="achievements-count"
                className="text-2xl font-black text-amber-400 tabular-nums"
              >
                {unlockedCount} / {totalCount}
              </div>
            </div>
          </div>

          {/* Achievements Section */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
              <div>
                <h4 className="text-base font-extrabold flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500" />
                  <span>{t.profile.achievementsHeading}</span>
                </h4>
                <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                  {t.profile.achievementsSubtitle}
                </p>
              </div>

              {/* Filter Tabs */}
              <div
                className={`inline-flex items-center gap-1 p-1 rounded-xl border self-start sm:self-auto ${
                  isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'
                }`}
              >
                {(
                  [
                    { id: 'all', label: t.profile.filterAll, count: totalCount },
                    { id: 'unlocked', label: t.profile.filterUnlocked, count: unlockedCount },
                    {
                      id: 'locked',
                      label: t.profile.filterLocked,
                      count: totalCount - unlockedCount,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`achievement-filter-${tab.id}`}
                    onClick={() => {
                      sfx.playClick();
                      setFilter(tab.id);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition tabular-nums ${
                      filter === tab.id
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </button>
                ))}
              </div>
            </div>

            {filteredBadges.length === 0 ? (
              <div
                className={`${tileSurface} border rounded-2xl p-6 text-center text-xs ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {t.profile.emptyFilter}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" data-testid="achievements-grid">
                {filteredBadges.map((item) => {
                  const { definition, unlocked, unlockedAt, current, target, progressPct } = item;
                  const unlockedDate = unlockedAt ? unlockedAt.slice(0, 10) : '';

                  return (
                    <div
                      key={definition.id}
                      data-testid={`achievement-card-${definition.id}`}
                      data-unlocked={unlocked ? 'true' : 'false'}
                      className={`rounded-2xl border p-3.5 transition flex flex-col justify-between gap-2.5 ${
                        unlocked
                          ? isLight
                            ? 'bg-amber-50 border-amber-300'
                            : 'bg-slate-950 border-amber-500/50'
                          : isLight
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-slate-950 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                            unlocked
                              ? 'bg-amber-500/20 border-amber-500/40'
                              : isLight
                              ? 'bg-slate-200 border-slate-300'
                              : 'bg-slate-900 border-slate-800'
                          }`}
                        >
                          {renderBadgeIcon(definition.icon, unlocked)}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h5
                              className={`font-bold text-sm truncate ${
                                unlocked
                                  ? isLight
                                    ? 'text-slate-900'
                                    : 'text-white'
                                  : isLight
                                  ? 'text-slate-700'
                                  : 'text-slate-300'
                              }`}
                            >
                              {isArabic ? definition.titleAr : definition.titleEn}
                            </h5>
                            {unlocked ? (
                              <CheckCircle2
                                className="w-4 h-4 text-emerald-500 shrink-0"
                                aria-label={t.profile.unlockedStatus}
                              />
                            ) : (
                              <Lock
                                className="w-3.5 h-3.5 text-slate-500 shrink-0"
                                aria-label={t.profile.lockedStatus}
                              />
                            )}
                          </div>

                          <div
                            className={`text-[11px] mt-0.5 flex flex-wrap items-center gap-1.5 tabular-nums ${
                              isLight ? 'text-slate-500' : 'text-slate-400'
                            }`}
                          >
                            <span className={unlocked ? 'text-amber-500 font-semibold' : ''}>
                              {tierLabels[definition.tier]}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span dir="ltr">+{definition.xpReward} XP</span>
                            {unlocked && unlockedDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span dir="ltr">{unlockedDate}</span>
                              </>
                            )}
                          </div>

                          <p
                            className={`text-xs mt-1 leading-snug ${
                              unlocked
                                ? isLight
                                  ? 'text-slate-700'
                                  : 'text-slate-300'
                                : isLight
                                ? 'text-slate-500'
                                : 'text-slate-400'
                            }`}
                          >
                            {isArabic ? definition.descAr : definition.descEn}
                          </p>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div>
                        <div className="flex items-center justify-between text-[11px] mb-1 tabular-nums">
                          <span className={unlocked ? 'text-emerald-500 font-bold' : 'text-slate-400'}>
                            {unlocked ? t.profile.unlockedStatus : t.profile.lockedStatus}
                          </span>
                          <span dir="ltr" className="font-bold text-amber-500">
                            {current.toLocaleString()} / {target.toLocaleString()}
                          </span>
                        </div>
                        <div
                          className={`w-full h-1.5 rounded-full overflow-hidden ${
                            isLight ? 'bg-slate-200' : 'bg-slate-900'
                          }`}
                        >
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              unlocked ? 'bg-emerald-500' : 'bg-amber-500/80'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className={`flex gap-3 pt-4 mt-5 border-t ${
            isLight ? 'border-slate-200' : 'border-slate-800'
          } shrink-0`}
        >
          <button
            type="button"
            onClick={onResetStats}
            className={`flex-1 py-3 rounded-2xl font-bold text-xs border transition flex items-center justify-center gap-2 ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            <RotateCcw className="w-4 h-4 text-amber-500" />
            <span>{t.resetStats}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.playClick();
              onClose();
            }}
            className="flex-1 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg transition"
          >
            {isArabic ? 'إغلاق' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};

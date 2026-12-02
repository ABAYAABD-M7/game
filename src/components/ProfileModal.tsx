import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Language, translations } from '../locales/translations';
import {
  AchievementIconKey,
  AchievementStatus,
  getAchievementStatuses,
} from '../utils/achievements';
import { getUserProgress } from '../utils/missions';
import {
  ARCADE_GAMES_META,
  computeTotalPrivateGameXp,
  getArcadeProgress,
  getGameXpSnapshot,
} from '../utils/arcadeProgress';
import { MAX_GAME_LEVEL, MAX_XP_LEVEL } from '../utils/stageProgression';
import {
  calculateStreakRewardPoints,
  getDateKey,
  getEffectiveStreak,
  loadDailyStreak,
} from '../utils/dailyStreak';
import {
  GalleryCategory,
  MAX_CUSTOM_GALLERY_PHOTOS,
  MAX_GALLERY_PHOTOS,
  MAX_PHOTO_DESC_LENGTH,
  PERSONAL_PHOTOS,
  PersonalGalleryState,
  buildPersonalPhotoDataUrl,
  countDescribedPhotos,
  getAvatarPreviewUrl,
  getCustomPhotosFromState,
  loadPersonalGallery,
  savePhotoDescription,
  setUserAvatarPhoto,
} from '../utils/personalGallery';
import { sfx } from '../utils/audio';
import {
  Award,
  Brain,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  FileText,
  Flame,
  Gamepad2,
  Image as ImageIcon,
  Layers,
  Lock,
  Plus,
  Puzzle,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Swords,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { PlayerNameBadge } from './PlayerNameBadge';
import { derivePlayerId } from '../utils/socialAndMultiplayer';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  theme: string;
  currentUser: string | null;
  stats: { played: number; wins: number };
  onResetStats: () => void;
  achievementsVersion: number;
  arcadeVersion?: number;
  playerId?: string;
  isVip?: boolean;
  onGalleryUpdated?: (nextGallery: PersonalGalleryState) => void;
  onSyncGalleryEntry?: (entry: {
    photoId: string;
    title: string;
    description: string;
    isCustom?: boolean;
  }) => void;
}

type BadgeFilter = 'all' | 'unlocked' | 'locked';
type ProfileTab = 'overview' | 'gamesXp' | 'gallery';
type GalleryFilter = GalleryCategory | 'described';

interface RenderablePhoto {
  id: string;
  index: number;
  category: Exclude<GalleryCategory, 'all'> | 'custom';
  title: string;
  defaultPrompt: string;
  imageUrl: string;
  isCustom: boolean;
}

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
  arcadeVersion = 0,
  playerId,
  isVip,
  onGalleryUpdated,
  onSyncGalleryEntry,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [filter, setFilter] = useState<BadgeFilter>('all');
  const [copiedId, setCopiedId] = useState(false);

  // Private Gallery state
  const [galleryState, setGalleryState] = useState<PersonalGalleryState>(() =>
    loadPersonalGallery(currentUser)
  );
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>('all');
  const [gallerySearch, setGallerySearch] = useState('');
  const [selectedPhotoId, setSelectedPhotoId] = useState<string>('photo_001');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const t = translations[lang];
  const isArabic = lang === 'ar';

  // Reload personal gallery whenever modal opens or user/version changes
  useEffect(() => {
    if (!isOpen) return;
    const loaded = loadPersonalGallery(currentUser);
    setGalleryState(loaded);
    if (loaded.avatarPhotoId) {
      setSelectedPhotoId(loaded.avatarPhotoId);
    }
  }, [isOpen, currentUser, achievementsVersion]);

  const statuses: AchievementStatus[] = useMemo(() => {
    void achievementsVersion;
    const evaluated = getAchievementStatuses(currentUser, stats);
    return [...evaluated].sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
  }, [currentUser, stats, achievementsVersion]);

  const progress = useMemo(() => {
    void achievementsVersion;
    void arcadeVersion;
    return getUserProgress(currentUser);
  }, [currentUser, achievementsVersion, arcadeVersion]);

  const arcadeProgress = useMemo(() => {
    void achievementsVersion;
    void arcadeVersion;
    return getArcadeProgress(currentUser);
  }, [currentUser, achievementsVersion, arcadeVersion]);

  const dailyStreak = useMemo(() => {
    void achievementsVersion;
    const raw = loadDailyStreak(currentUser);
    const todayKey = getDateKey();
    const effective = getEffectiveStreak(raw, todayKey);
    const loggedInToday = raw.lastLoginDate === todayKey;
    const playedToday = raw.lastCompletedStreakDate === todayKey;
    const nextReward = calculateStreakRewardPoints(playedToday ? effective : effective + 1);
    return {
      currentStreak: effective,
      longestStreak: raw.longestStreak,
      loggedInToday,
      playedToday,
      nextReward,
      totalBonusPoints: raw.totalStreakBonusPoints,
    };
  }, [currentUser, achievementsVersion]);

  const allPhotos: RenderablePhoto[] = useMemo(() => {
    const curated: RenderablePhoto[] = PERSONAL_PHOTOS.map((p) => {
      const savedEntry = galleryState.descriptions[p.id];
      return {
        id: p.id,
        index: p.index,
        category: p.category,
        title: savedEntry?.title || (isArabic ? p.titleAr : p.titleEn),
        defaultPrompt: isArabic ? p.defaultPromptAr : p.defaultPromptEn,
        imageUrl: buildPersonalPhotoDataUrl(p),
        isCustom: false,
      };
    });

    const customs = getCustomPhotosFromState(galleryState).map((c, idx) => ({
      id: c.photoId,
      index: MAX_GALLERY_PHOTOS + idx + 1,
      category: 'custom' as const,
      title: c.title,
      defaultPrompt: isArabic ? 'صورة مخصصة من جهازك' : 'Custom personal photo upload',
      imageUrl: c.customDataUrl || '',
      isCustom: true,
    }));

    return [...customs, ...curated];
  }, [galleryState, isArabic]);

  const selectedPhoto = useMemo(() => {
    return allPhotos.find((p) => p.id === selectedPhotoId) || allPhotos[0];
  }, [allPhotos, selectedPhotoId]);

  const prevSyncKeyRef = useRef<string>('');
  useEffect(() => {
    if (!isOpen) {
      prevSyncKeyRef.current = '';
      return;
    }
    if (!selectedPhoto) return;
    const syncKey = `${currentUser || 'guest'}::${selectedPhoto.id}::${achievementsVersion}::${isArabic}`;
    if (prevSyncKeyRef.current !== syncKey) {
      prevSyncKeyRef.current = syncKey;
      const loaded = loadPersonalGallery(currentUser);
      const saved = loaded.descriptions[selectedPhoto.id];
      setDraftTitle(saved?.title || selectedPhoto.title);
      setDraftDescription(saved?.description || '');
      setSavedNotice(false);
    }
  }, [isOpen, currentUser, selectedPhoto, achievementsVersion, isArabic]);

  if (!isOpen) return null;

  const unlockedCount = statuses.filter((s) => s.unlocked).length;
  const totalCount = statuses.length;
  const winRate = stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) : 0;
  const xpPct = progress.isMaxLevel ? 100 : Math.max(4, progress.progressPct);

  const totalPrivateGameXp = computeTotalPrivateGameXp(arcadeProgress.gameXp);
  const highestGameLevel = ARCADE_GAMES_META.reduce((maxLv, meta) => {
    const snap = getGameXpSnapshot(arcadeProgress.gameXp?.[meta.id] ?? 0);
    return Math.max(maxLv, snap.level);
  }, 1);

  const describedCount = countDescribedPhotos(galleryState);
  const activeAvatarUrl = getAvatarPreviewUrl(galleryState);

  const filteredBadges = statuses.filter((item) => {
    if (filter === 'unlocked') return item.unlocked;
    if (filter === 'locked') return !item.unlocked;
    return true;
  });

  const filteredPhotos = allPhotos.filter((photo) => {
    const hasSavedDesc = Boolean(galleryState.descriptions[photo.id]?.description?.trim());
    if (galleryFilter === 'described' && !hasSavedDesc) return false;
    if (
      galleryFilter !== 'all' &&
      galleryFilter !== 'described' &&
      photo.category !== galleryFilter
    ) {
      return false;
    }
    const q = gallerySearch.trim().toLowerCase();
    if (!q) return true;
    const savedDesc = galleryState.descriptions[photo.id]?.description?.toLowerCase() || '';
    return (
      photo.title.toLowerCase().includes(q) ||
      photo.id.toLowerCase().includes(q) ||
      savedDesc.includes(q)
    );
  });

  const handleSaveDescription = () => {
    if (!selectedPhoto) return;
    sfx.playSuccess();
    const next = savePhotoDescription(
      currentUser,
      selectedPhoto.id,
      draftTitle || selectedPhoto.title,
      draftDescription,
      {
        isCustom: selectedPhoto.isCustom,
        customDataUrl: selectedPhoto.isCustom ? selectedPhoto.imageUrl : undefined,
      }
    );
    setGalleryState(next);
    setSavedNotice(true);
    onGalleryUpdated?.(next);
    onSyncGalleryEntry?.({
      photoId: selectedPhoto.id,
      title: draftTitle || selectedPhoto.title,
      description: draftDescription,
      isCustom: selectedPhoto.isCustom,
    });
  };

  const handleToggleAvatar = (photoId: string) => {
    sfx.playSuccess();
    const isCurrentlyAvatar = galleryState.avatarPhotoId === photoId;
    const next = setUserAvatarPhoto(currentUser, isCurrentlyAvatar ? null : photoId);
    setGalleryState(next);
    onGalleryUpdated?.(next);
  };

  const handleCustomPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const customList = getCustomPhotosFromState(galleryState);
    if (customList.length >= MAX_CUSTOM_GALLERY_PHOTOS) {
      setUploadError(
        isArabic
          ? `الحد الأقصى للصور المرفوعة هو ${MAX_CUSTOM_GALLERY_PHOTOS} صورة.`
          : `Custom upload limit (${MAX_CUSTOM_GALLERY_PHOTOS}) reached.`
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 256;
        const ratio = Math.min(maxDim / img.width, maxDim / img.height, 1);
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.78);
        const customId = `custom_${Date.now()}`;
        const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 60) || 'Custom Photo';
        const next = savePhotoDescription(currentUser, customId, cleanName, '', {
          isCustom: true,
          customDataUrl: compressedUrl,
        });
        setGalleryState(next);
        setSelectedPhotoId(customId);
        onGalleryUpdated?.(next);
        sfx.playSuccess();
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  };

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

  const galleryFilterLabels: Array<{ id: GalleryFilter; label: string }> = [
    { id: 'all', label: isArabic ? `الكل (${allPhotos.length})` : `All (${allPhotos.length})` },
    { id: 'described', label: isArabic ? `موصوفة (${describedCount})` : `Described (${describedCount})` },
    { id: 'desert', label: isArabic ? 'الواحة' : 'Desert' },
    { id: 'neon', label: isArabic ? 'نيون' : 'Neon' },
    { id: 'portraits', label: isArabic ? 'شخصيات' : 'Portraits' },
    { id: 'cosmos', label: isArabic ? 'الكون' : 'Cosmos' },
    { id: 'relics', label: isArabic ? 'آثار' : 'Relics' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/90 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      data-testid="profile-modal"
    >
      <div
        className={`${modalSurface} border rounded-3xl max-w-4xl w-full p-4 sm:p-6 shadow-2xl relative max-h-[92vh] flex flex-col`}
      >
        {/* Modal Header */}
        <div
          className={`flex items-center justify-between pb-3.5 border-b ${
            isLight ? 'border-slate-200' : 'border-slate-800'
          } mb-3.5 shrink-0 gap-3`}
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-2xl overflow-hidden bg-amber-500/15 border border-amber-500/35 flex items-center justify-center text-amber-500 shrink-0">
              {activeAvatarUrl ? (
                <img
                  src={activeAvatarUrl}
                  alt={currentUser || 'Profile Avatar'}
                  data-testid="profile-modal-avatar-img"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h3 id="profile-modal-title" className="text-lg sm:text-xl font-black truncate">
                {t.profile.title}
              </h3>
              <div
                className={`flex flex-wrap items-center gap-2 text-xs mt-0.5 ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                <PlayerNameBadge
                  name={currentUser || (isArabic ? 'ضيف' : 'Guest')}
                  level={progress.level}
                  isVip={isVip}
                  nameClassName="font-semibold text-amber-500"
                />
                <span aria-hidden="true">·</span>
                <span
                  data-testid="profile-player-id"
                  dir="ltr"
                  className="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/35 text-cyan-400 font-mono font-bold inline-flex items-center gap-1"
                >
                  ID: {playerId || derivePlayerId(currentUser || 'guest')}
                  <button
                    type="button"
                    onClick={() => {
                      const idToCopy = playerId || derivePlayerId(currentUser || 'guest');
                      try {
                        navigator.clipboard?.writeText(idToCopy);
                      } catch {
                        // ignore
                      }
                      sfx.playClick();
                      setCopiedId(true);
                      window.setTimeout(() => setCopiedId(false), 1800);
                    }}
                    aria-label="Copy Player ID"
                    className="hover:text-white"
                  >
                    {copiedId ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </span>
                <span aria-hidden="true">·</span>
                <span
                  data-testid="profile-level-badge"
                  className="px-2 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-400 font-black tabular-nums"
                  dir="ltr"
                >
                  {isArabic
                    ? `المستوى ${progress.level}/${MAX_XP_LEVEL}`
                    : `Level ${progress.level}/${MAX_XP_LEVEL}`}
                </span>
                <span>({isArabic ? progress.levelTitleAr : progress.levelTitleEn})</span>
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

        {/* Navigation Tabs */}
        <div
          className={`flex flex-wrap items-center gap-1.5 p-1 rounded-2xl border mb-4 shrink-0 ${
            isLight ? 'bg-slate-100 border-slate-200' : 'bg-slate-950 border-slate-800'
          }`}
        >
          <button
            type="button"
            data-testid="profile-tab-overview"
            onClick={() => {
              sfx.playClick();
              setActiveTab('overview');
            }}
            className={`flex-1 min-w-[120px] py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'overview'
                ? 'bg-amber-500 text-slate-950 shadow-sm'
                : isLight
                ? 'text-slate-600 hover:text-slate-900'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>{t.profile.tabOverview}</span>
          </button>

          <button
            type="button"
            data-testid="profile-tab-games-xp"
            onClick={() => {
              sfx.playClick();
              setActiveTab('gamesXp');
            }}
            className={`flex-1 min-w-[130px] py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'gamesXp'
                ? 'bg-violet-500 text-white shadow-sm'
                : isLight
                ? 'text-slate-600 hover:text-slate-900'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t.profile.tabGameXp}</span>
          </button>

          <button
            type="button"
            data-testid="profile-tab-gallery"
            onClick={() => {
              sfx.playClick();
              setActiveTab('gallery');
            }}
            className={`flex-1 min-w-[130px] py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              activeTab === 'gallery'
                ? 'bg-cyan-500 text-slate-950 shadow-sm'
                : isLight
                ? 'text-slate-600 hover:text-slate-900'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>{t.profile.tabGallery}</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto space-y-4 pr-1 flex-1">
          {activeTab === 'overview' && (
            <>
              {/* Profile Level Progress Bar (Cap 100) */}
              <div className={`${tileSurface} border rounded-2xl p-3.5`}>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
                  <span className={isLight ? 'text-slate-700 font-bold' : 'text-slate-300 font-bold'}>
                    {isArabic
                      ? `مستوى الحساب ${progress.level} / ${MAX_XP_LEVEL}`
                      : `Profile Level ${progress.level} / ${MAX_XP_LEVEL}`}
                  </span>
                  <span dir="ltr" className="font-bold text-amber-500 tabular-nums">
                    {progress.isMaxLevel
                      ? `${progress.totalXp.toLocaleString()} XP (MAX ${MAX_XP_LEVEL})`
                      : `${progress.totalXp.toLocaleString()} / ${progress.nextLevelXp.toLocaleString()} XP`}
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
                  <div dir="ltr" className="text-2xl font-black text-emerald-500 tabular-nums">
                    {winRate}%
                  </div>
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

              {/* Daily Streak Tracking Card */}
              <div
                data-testid="profile-daily-streak-card"
                className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  isLight
                    ? 'bg-amber-50/80 border-amber-200'
                    : 'bg-gradient-to-br from-amber-500/10 via-orange-500/5 to-slate-950 border-amber-500/30'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-slate-950 flex items-center justify-center shadow-lg shrink-0">
                    <Flame className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-black text-sm sm:text-base">
                        {isArabic ? 'سلسلة الحضور اليومية' : 'Daily Login & Play Streak'}
                      </h4>
                      <span
                        data-testid="profile-daily-streak"
                        dir="ltr"
                        className="px-2.5 py-0.5 rounded-lg bg-amber-500 text-slate-950 font-black text-xs tabular-nums"
                      >
                        {dailyStreak.currentStreak}{' '}
                        {isArabic ? 'أيام' : dailyStreak.currentStreak === 1 ? 'Day' : 'Days'}
                      </span>
                    </div>
                    <p className={`text-xs mt-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}>
                      {isArabic
                        ? `أطول سلسلة: ${dailyStreak.longestStreak} يوم · إجمالي المكافآت: +${dailyStreak.totalBonusPoints.toLocaleString()} نقطة متجر`
                        : `Best streak: ${dailyStreak.longestStreak} days · Total bonus earned: +${dailyStreak.totalBonusPoints.toLocaleString()} store pts`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs font-bold shrink-0">
                  <span
                    data-testid="profile-streak-login-status"
                    className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 ${
                      dailyStreak.loggedInToday
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                        : isLight
                        ? 'bg-white border-slate-200 text-slate-500'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isArabic ? 'دخول اليوم' : 'Login Today'}</span>
                  </span>

                  <span
                    data-testid="profile-streak-play-status"
                    className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 ${
                      dailyStreak.playedToday
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                        : 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                    }`}
                  >
                    <Gamepad2 className="w-3.5 h-3.5" />
                    <span>
                      {dailyStreak.playedToday
                        ? isArabic
                          ? 'لعب اليوم مكتمل'
                          : 'Played Today ✓'
                        : isArabic
                        ? `العب لعبة (+${dailyStreak.nextReward})`
                        : `Play 1 Game (+${dailyStreak.nextReward})`}
                    </span>
                  </span>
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
            </>
          )}

          {activeTab === 'gamesXp' && (
            <div data-testid="private-games-xp-panel" className="space-y-4">
              <div
                className={`${tileSurface} border rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3`}
              >
                <div>
                  <h4 className="text-base font-black flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-violet-400" />
                    <span>{t.profile.privateXpHeading}</span>
                  </h4>
                  <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    {t.profile.privateXpSubtitle}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 text-xs font-black tabular-nums" dir="ltr">
                  <span className="px-3 py-1.5 rounded-xl bg-violet-500/15 border border-violet-500/35 text-violet-400">
                    Total: {totalPrivateGameXp.toLocaleString()} XP
                  </span>
                  <span className="px-3 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-500/35 text-cyan-400">
                    Peak Lv {highestGameLevel}/{MAX_XP_LEVEL}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" data-testid="private-xp-grid">
                {ARCADE_GAMES_META.map((meta) => {
                  const gameInfo = t.games[meta.id];
                  const rawXp = arcadeProgress.gameXp?.[meta.id] ?? 0;
                  const snap = getGameXpSnapshot(rawXp);
                  const unlockedStage = arcadeProgress.unlockedLevels?.[meta.id] ?? 1;
                  const bestScore = arcadeProgress.highScores?.[meta.id] ?? 0;
                  const plays = arcadeProgress.playCounts?.[meta.id] ?? 0;

                  return (
                    <div
                      key={meta.id}
                      data-testid={`private-xp-card-${meta.id}`}
                      className={`${tileSurface} border rounded-2xl p-3.5 space-y-2.5`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <h5 className="font-black text-sm truncate">{gameInfo.title}</h5>
                          <div className={`text-[11px] flex items-center gap-2 mt-0.5 tabular-nums ${isLight ? 'text-slate-500' : 'text-slate-400'}`} dir="ltr">
                            <span className="inline-flex items-center gap-1 text-cyan-400 font-bold">
                              <Layers className="w-3 h-3" />
                              Stage {unlockedStage}/{MAX_GAME_LEVEL}
                            </span>
                            <span>·</span>
                            <span>{plays} {isArabic ? 'جولات' : 'plays'}</span>
                            <span>·</span>
                            <span className="text-amber-400 font-bold">Best {bestScore.toLocaleString()}</span>
                          </div>
                        </div>
                        <span
                          dir="ltr"
                          className="px-2.5 py-1 rounded-xl bg-violet-500/15 border border-violet-500/35 text-violet-400 font-black text-xs tabular-nums shrink-0"
                        >
                          Lv {snap.level}/{MAX_XP_LEVEL}
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-[11px] mb-1 tabular-nums" dir="ltr">
                          <span className="font-bold text-violet-400">{snap.totalXp.toLocaleString()} XP</span>
                          <span className={isLight ? 'text-slate-500' : 'text-slate-400'}>
                            {snap.isMaxLevel ? `MAX ${MAX_XP_LEVEL}` : `Next: ${snap.nextLevelXp.toLocaleString()} XP`}
                          </span>
                        </div>
                        <div
                          className={`w-full h-2 rounded-full overflow-hidden ${
                            isLight ? 'bg-slate-200' : 'bg-slate-900'
                          }`}
                        >
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-500"
                            style={{ width: `${snap.isMaxLevel ? 100 : Math.max(3, snap.progressPct)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'gallery' && (
            <div data-testid="private-gallery-panel" className="space-y-4">
              {/* Gallery Banner */}
              <div
                className={`${tileSurface} border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
              >
                <div>
                  <h4 className="text-base font-black flex items-center gap-2">
                    <ImageIcon className="w-5 h-5 text-cyan-400" />
                    <span>{t.profile.galleryHeading}</span>
                  </h4>
                  <p className={`text-xs mt-0.5 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                    {t.profile.gallerySubtitle}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleCustomPhotoUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    data-testid="gallery-upload-btn"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t.profile.galleryUploadCustom}</span>
                  </button>
                </div>
              </div>

              {uploadError && (
                <div className="px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold">
                  {uploadError}
                </div>
              )}

              {/* Selected Photo Inspector & Description Editor */}
              {selectedPhoto && (
                <div
                  data-testid="gallery-photo-inspector"
                  className={`${tileSurface} border rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-start`}
                >
                  <div className="md:col-span-4 flex flex-col items-center gap-2">
                    <div className="w-full aspect-square max-w-[200px] rounded-2xl overflow-hidden border border-cyan-500/40 shadow-lg bg-slate-900">
                      <img
                        src={selectedPhoto.imageUrl}
                        alt={selectedPhoto.title}
                        data-testid="inspector-photo-img"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-bold text-slate-400" dir="ltr">
                      <span>#{selectedPhoto.index}</span>
                      <span>·</span>
                      <span className="uppercase text-cyan-400">{selectedPhoto.category}</span>
                    </div>
                  </div>

                  <div className="md:col-span-8 space-y-3">
                    <div>
                      <label
                        htmlFor="gallery-photo-title"
                        className={`block text-[11px] font-bold mb-1 ${isLight ? 'text-slate-600' : 'text-slate-400'}`}
                      >
                        {isArabic ? 'عنوان الصورة' : 'Photo Title'}
                      </label>
                      <input
                        id="gallery-photo-title"
                        type="text"
                        maxLength={80}
                        value={draftTitle}
                        onChange={(e) => {
                          setDraftTitle(e.target.value);
                          setSavedNotice(false);
                        }}
                        data-testid="photo-title-input"
                        className={`w-full px-3 py-2 rounded-xl border text-xs font-bold focus:outline-none focus:ring-2 focus:ring-cyan-500/50 ${
                          isLight
                            ? 'bg-white border-slate-300 text-slate-900'
                            : 'bg-slate-900 border-slate-700 text-white'
                        }`}
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="gallery-photo-description"
                          className={`text-[11px] font-bold flex items-center gap-1.5 ${
                            isLight ? 'text-slate-600' : 'text-slate-400'
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5 text-cyan-400" />
                          <span>{isArabic ? 'الوصف الشخصي للصورة' : 'Personal Description'}</span>
                        </label>
                        <span className="text-[11px] text-slate-400 tabular-nums" dir="ltr">
                          {draftDescription.length} / {MAX_PHOTO_DESC_LENGTH}
                        </span>
                      </div>
                      <textarea
                        id="gallery-photo-description"
                        rows={3}
                        maxLength={MAX_PHOTO_DESC_LENGTH}
                        value={draftDescription}
                        onChange={(e) => {
                          setDraftDescription(e.target.value);
                          setSavedNotice(false);
                        }}
                        placeholder={t.profile.galleryDescribePlaceholder}
                        data-testid="photo-description-input"
                        className={`w-full px-3 py-2 rounded-xl border text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-cyan-500/50 ${
                          isLight
                            ? 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'
                            : 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
                        }`}
                      />
                      <p className={`text-[11px] mt-1 ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                        {selectedPhoto.defaultPrompt}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        data-testid="save-photo-desc-btn"
                        onClick={handleSaveDescription}
                        className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{t.profile.gallerySaveDesc}</span>
                      </button>

                      <button
                        type="button"
                        data-testid="set-avatar-btn"
                        onClick={() => handleToggleAvatar(selectedPhoto.id)}
                        className={`px-4 py-2 rounded-xl border font-extrabold text-xs flex items-center gap-1.5 transition cursor-pointer ${
                          galleryState.avatarPhotoId === selectedPhoto.id
                            ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-400'
                            : 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/40 text-amber-400'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {galleryState.avatarPhotoId === selectedPhoto.id
                            ? t.profile.galleryActiveAvatar
                            : t.profile.gallerySetAvatar}
                        </span>
                      </button>

                      {savedNotice && (
                        <span
                          data-testid="photo-desc-saved-badge"
                          className="text-xs font-bold text-emerald-400 flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isArabic ? 'تم الحفظ!' : 'Saved!'}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Search & Category Filter */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {galleryFilterLabels.map((gf) => (
                    <button
                      key={gf.id}
                      type="button"
                      data-testid={`gallery-filter-${gf.id}`}
                      onClick={() => {
                        sfx.playClick();
                        setGalleryFilter(gf.id);
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                        galleryFilter === gf.id
                          ? 'bg-cyan-500 text-slate-950 shadow-sm'
                          : isLight
                          ? 'bg-slate-100 text-slate-600 hover:text-slate-900'
                          : 'bg-slate-950 border border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      {gf.label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-56 shrink-0">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={gallerySearch}
                    onChange={(e) => setGallerySearch(e.target.value)}
                    placeholder={isArabic ? 'ابحث في الصور...' : 'Search gallery...'}
                    data-testid="gallery-search-input"
                    className={`w-full pl-8 pr-3 py-1.5 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/50 ${
                      isLight
                        ? 'bg-white border-slate-300 text-slate-900'
                        : 'bg-slate-950 border-slate-800 text-white'
                    }`}
                  />
                </div>
              </div>

              {/* 100-Photo Responsive Grid */}
              <div
                data-testid="gallery-grid"
                className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5 max-h-[340px] overflow-y-auto pe-1"
              >
                {filteredPhotos.map((photo) => {
                  const isSelected = selectedPhoto?.id === photo.id;
                  const isAvatar = galleryState.avatarPhotoId === photo.id;
                  const savedDesc = galleryState.descriptions[photo.id]?.description?.trim();

                  return (
                    <button
                      key={photo.id}
                      type="button"
                      data-testid={`photo-card-${photo.id}`}
                      data-described={savedDesc ? 'true' : 'false'}
                      onClick={() => {
                        sfx.playClick();
                        setSelectedPhotoId(photo.id);
                      }}
                      className={`group text-start rounded-2xl border p-1.5 transition flex flex-col gap-1.5 cursor-pointer ${
                        isSelected
                          ? 'border-cyan-400 bg-cyan-500/10 ring-2 ring-cyan-400/30'
                          : isAvatar
                          ? 'border-emerald-400 bg-emerald-500/10'
                          : isLight
                          ? 'border-slate-200 bg-white hover:border-cyan-400'
                          : 'border-slate-800 bg-slate-950 hover:border-cyan-500/60'
                      }`}
                    >
                      <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-slate-900">
                        <img
                          src={photo.imageUrl}
                          alt={photo.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-200"
                        />
                        <span
                          dir="ltr"
                          className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-slate-950/80 text-white text-[10px] font-black tabular-nums"
                        >
                          #{photo.index}
                        </span>
                        {isAvatar && (
                          <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded-md bg-emerald-500 text-slate-950 text-[9px] font-black">
                            {isArabic ? 'صورة' : 'AVATAR'}
                          </span>
                        )}
                        {savedDesc && (
                          <span
                            title={savedDesc}
                            className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-md bg-cyan-500 text-slate-950 text-[9px] font-black"
                          >
                            {t.profile.gallerySavedBadge}
                          </span>
                        )}
                      </div>
                      <div className="px-1">
                        <div className="text-[11px] font-bold truncate">{photo.title}</div>
                        {savedDesc && (
                          <div className="text-[10px] text-slate-400 truncate">{savedDesc}</div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className={`flex gap-3 pt-4 mt-4 border-t ${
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

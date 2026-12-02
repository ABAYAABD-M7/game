import React, { useState, useEffect, useCallback, useRef } from 'react';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import {
  auth,
  completeGoogleRedirectSignIn,
  ensureAuthPersistence,
  getFirebaseUserDisplayName,
  testFirestoreConnection,
  waitForAuthReady,
} from './lib/firebase';
import { safeFetchJson } from './utils/safeFetch';
import {
  CloudUserProfile,
  fetchCloudAchievements,
  fetchCloudGalleryEntries,
  fetchCloudGameProgress,
  fetchCloudUserProfile,
  mergeCloudAndLocalProfile,
  recordCloudGameOutcome,
  saveCloudGalleryEntry,
  syncFirebaseAndSqlProfile,
  syncGameProgressToCloud,
  syncUnlockedAchievementsToCloud,
} from './lib/firestoreSync';
import { Language, translations } from './locales/translations';
import { Header } from './components/Header';
import { AuthModal, ServerAuthUser } from './components/AuthModal';
import { GamePortalHome } from './components/GamePortalHome';
import { TicTacToe } from './games/TicTacToe';
import { BrainPuzzles } from './games/BrainPuzzles';
import { JeopardyTrivia } from './games/JeopardyTrivia';
import { ThreeDScene } from './games/ThreeDScene';
import { NeonReflex } from './games/NeonReflex';
import { CyberRunner } from './games/CyberRunner';
import { TypingBlitz } from './games/TypingBlitz';
import { MemoryMatrix } from './games/MemoryMatrix';
import { GravitySling } from './games/GravitySling';
import { ShadowStealth } from './games/ShadowStealth';
import { BeatPulse } from './games/BeatPulse';
import { GeographyTrivia } from './games/GeographyTrivia';
import { PixelArtStudio } from './games/PixelArtStudio';
import { AiStudio, AiStudioTab } from './components/AiStudio';
import { ToastContainer, ToastMessage } from './components/Toast';
import { LeaderboardModal } from './components/LeaderboardModal';
import { DailyMissionsModal } from './components/DailyMissionsModal';
import { DailyRewardsModal } from './components/DailyRewardsModal';
import { ProfileModal } from './components/ProfileModal';
import { FeedbackModal } from './components/FeedbackModal';
import { OwnerDashboardModal } from './components/OwnerDashboardModal';
import { GameStoreModal } from './components/GameStoreModal';
import { InGameCommandBar } from './components/InGameCommandBar';
import { MaintenanceOverlay } from './components/MaintenanceOverlay';
import { GlobalChatSidebar } from './components/GlobalChatSidebar';
import { OnlinePlayroomModal } from './components/OnlinePlayroomModal';
import { OasisParticles } from './components/OasisParticles';
import { motion, AnimatePresence } from 'motion/react';
import { recordLeaderboardScore } from './utils/leaderboard';
import { useNetworkStatus } from './hooks/useNetworkStatus';
import { useSocialMultiplayer } from './hooks/useSocialMultiplayer';
import {
  DifficultyLevel,
  PlayerStoreState,
  PowerUpId,
  consumePowerUp,
  earnStageStorePoints,
  getDoublePointsRemainingMs,
  getMaintenanceStatus,
  getScoreMultiplier,
  getTurnStealNextResetMs,
  getTurnStealRemainingUses,
  loadStoreState,
  purchasePowerUp,
  saveStoreState,
} from './utils/storeAndDifficulty';
import {
  DAY_FOUR_CUSTOM_FEATURES,
  DayFourCustomFeatureId,
  SevenDayRewardState,
  claimSevenDayReward,
  getDateKey,
  getSevenDayStatus,
  loadDailyStreak,
  loadSevenDayRewardState,
  recordDailyGamePlay,
  recordDailyLogin,
  saveDailyStreak,
  saveSevenDayRewardState,
} from './utils/dailyStreak';
import { addXp, getUserProgress, mergeCloudUserProgress } from './utils/missions';
import {
  ARCADE_GAMES_META,
  ArcadeGameId,
  getArcadeProgress,
  getGameXpSnapshot,
  recordArcadeGameRun,
  recordRecentGame,
  resetArcadeProgress,
  saveArcadeProgress,
  selectArcadeStage,
  skipArcadeStages,
} from './utils/arcadeProgress';
import { clampStageLevel } from './utils/stageProgression';
import { isVipPlayer } from './utils/socialAndMultiplayer';
import {
  PersonalGalleryState,
  getAvatarPreviewUrl,
  loadPersonalGallery,
  mergeCloudGalleryRecords,
  resetPersonalGallery,
  savePersonalGallery,
} from './utils/personalGallery';
import {
  AchievementCounters,
  getUnlockedAchievementsMap,
  mergeAchievementMaps,
  recordAchievementProgress,
  saveUnlockedAchievementsMap,
} from './utils/achievements';
import { sfx } from './utils/audio';

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const [theme, setTheme] = useState<string>('dark'); // 'dark' | 'light' | 'amber'
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [musicPlaying, setMusicPlaying] = useState<boolean>(false);
  const [aiInitialTab, setAiInitialTab] = useState<AiStudioTab>('chat');
  const [activeGameId, setActiveGameId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const gameParam = params.get('game');
      if (gameParam) return gameParam;
      if (params.get('autostart') === '1') return '3d';
    }
    return null;
  });

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const latestAuthUidRef = useRef<string | null>(null);
  const serverSessionActiveRef = useRef<boolean>(
    typeof window !== 'undefined' &&
      (localStorage.getItem('ilyas_auth_mode') === 'server' ||
        (!localStorage.getItem('ilyas_auth_mode') && Boolean(localStorage.getItem('ilyas_chat_username'))))
  );
  const [currentUser, setCurrentUser] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('ilyas_chat_username') || null;
    }
    return null;
  });
  const [showAuthModalExplicit, setShowAuthModalExplicit] = useState<boolean>(false);

  // Modals & Store state
  const [showStatsModal, setShowStatsModal] = useState<boolean>(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState<boolean>(false);
  const [showMissionsModal, setShowMissionsModal] = useState<boolean>(false);
  const [showDailyRewardsModal, setShowDailyRewardsModal] = useState<boolean>(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState<boolean>(false);
  const [feedbackInitialTab, setFeedbackInitialTab] = useState<'submit' | 'owner'>('submit');
  const [showOwnerDashboardModal, setShowOwnerDashboardModal] = useState<boolean>(false);
  const [showStoreModal, setShowStoreModal] = useState<boolean>(false);
  const [showPlayroomModal, setShowPlayroomModal] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return Boolean(new URLSearchParams(window.location.search).get('room'));
    }
    return false;
  });
  const [showChat, setShowChat] = useState<boolean>(false);
  const [achievementsVersion, setAchievementsVersion] = useState<number>(0);
  const [arcadeVersion, setArcadeVersion] = useState<number>(0);
  const [galleryState, setGalleryState] = useState<PersonalGalleryState>(() =>
    loadPersonalGallery(currentUser)
  );

  // Unified Store, Difficulty, Power-Up & Maintenance Timers
  const [storeState, setStoreState] = useState<PlayerStoreState>(() => loadStoreState(currentUser));
  const [sevenDayState, setSevenDayState] = useState<SevenDayRewardState>(() =>
    loadSevenDayRewardState(currentUser)
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeFreezeUntil, setActiveFreezeUntil] = useState<number>(0);
  const [hintTick, setHintTick] = useState<number>(0);
  const [skipTick, setSkipTick] = useState<number>(0);
  const [extraTimeTick, setExtraTimeTick] = useState<number>(0);
  const [shadowShieldTick, setShadowShieldTick] = useState<number>(0);

  const network = useNetworkStatus(6000);
  const maintenance = getMaintenanceStatus(new Date(nowMs));
  const doubleRemainingSeconds = Math.ceil(getDoublePointsRemainingMs(storeState, nowMs) / 1000);
  const freezeRemainingSeconds = Math.max(0, Math.ceil((activeFreezeUntil - nowMs) / 1000));
  const activeScoreMultiplier = getScoreMultiplier(storeState, nowMs);
  const turnStealRemainingToday = getTurnStealRemainingUses(storeState, nowMs);
  const turnStealResetMs = getTurnStealNextResetMs(storeState, nowMs);
  const sevenDayStatus = getSevenDayStatus(sevenDayState, getDateKey(new Date(nowMs)));

  // Screen shake & toast state
  const [isScreenShaking, setIsScreenShaking] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [stats, setStats] = useState(() => {
    if (typeof window !== 'undefined') {
      const savedStats = localStorage.getItem('ilyas_game_stats');
      if (savedStats) {
        try {
          return JSON.parse(savedStats) as { played: number; wins: number };
        } catch {
          // ignore
        }
      }
    }
    return { played: 0, wins: 0 };
  });
  const statsRef = useRef(stats);
  statsRef.current = stats;

  const triggerScreenShake = useCallback(() => {
    setIsScreenShaking(true);
    setTimeout(() => setIsScreenShaking(false), 480);
  }, []);

  const addToast = useCallback((toastData: Omit<ToastMessage, 'id'>) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newToast: ToastMessage = { ...toastData, id };
    setToasts((prev) => [...prev.slice(-3), newToast]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const triggerAchievementProgress = useCallback(
    (delta: Partial<AchievementCounters>, absoluteMin?: Partial<AchievementCounters>) => {
      const { newlyUnlocked } = recordAchievementProgress(currentUser, delta, absoluteMin);
      setAchievementsVersion((v) => v + 1);
      if (newlyUnlocked.length > 0) {
        sfx.playSuccess();
        for (const badge of newlyUnlocked) {
          addToast({
            type: 'achievement',
            titleEn: `Achievement Unlocked: ${badge.titleEn}!`,
            titleAr: `إنجاز جديد: ${badge.titleAr}!`,
            descEn: `${badge.descEn} (+${badge.xpReward} XP)`,
            descAr: `${badge.descAr} (+${badge.xpReward} نقطة خبرة)`,
          });
        }
        if (firebaseUser) {
          syncUnlockedAchievementsToCloud(
            firebaseUser,
            newlyUnlocked.map((b) => ({ id: b.id, xpReward: b.xpReward }))
          ).catch(() => {});
        }
      }
    },
    [currentUser, firebaseUser, addToast]
  );

  useEffect(() => {
    if (activeGameId === '3d') {
      triggerAchievementProgress({ oasisVisited: 1 });
    }
  }, [activeGameId, triggerAchievementProgress]);

  useEffect(() => {
    let isMounted = true;
    document.documentElement.setAttribute('dir', 'rtl');
    document.documentElement.setAttribute('lang', 'ar');

    // Configure durable Firebase Auth persistence, handle Google redirect return & verify Firestore connection on boot
    ensureAuthPersistence().catch(() => {});
    testFirestoreConnection().catch(() => {});
    completeGoogleRedirectSignIn().then((redirectRes) => {
      if (!isMounted) return;
      if (redirectRes.user) {
        localStorage.setItem('ilyas_auth_mode', 'firebase');
        serverSessionActiveRef.current = false;
      }
    });

    // Restore persistent server-side session cookie (if logged in with email/username/password)
    safeFetchJson<{
      ok?: boolean;
      authenticated?: boolean;
      token?: string;
      user?: ServerAuthUser | null;
    }>('/api/auth/session')
      .then((res) => {
        if (!isMounted) return;
        if (res.ok && res.data?.authenticated && res.data.user) {
          serverSessionActiveRef.current = true;
          localStorage.setItem('ilyas_auth_mode', 'server');
          if (res.data.token) {
            setSessionToken(res.data.token);
          }
          const verifiedName = res.data.user.displayName;
          setCurrentUser(verifiedName);
          localStorage.setItem('ilyas_chat_username', verifiedName);
          if (res.data.user.email) {
            localStorage.setItem('ilyas_chat_email', res.data.user.email);
          }
          setShowAuthModalExplicit(false);
        } else if (res.ok && res.data && res.data.authenticated === false) {
          waitForAuthReady().then((readyUser) => {
            if (!isMounted || readyUser || localStorage.getItem('ilyas_auth_mode') === 'firebase') return;
            if (localStorage.getItem('ilyas_auth_mode') === 'server') {
              serverSessionActiveRef.current = false;
              setSessionToken(null);
              localStorage.removeItem('ilyas_auth_mode');
              localStorage.removeItem('ilyas_chat_username');
              localStorage.removeItem('ilyas_chat_email');
              setCurrentUser(null);
            }
          });
        }
      })
      .catch(() => {});

    // Subscribe to Firebase Auth state: restore cloud profile FIRST on reload/device switch before syncing
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!isMounted) return;
      latestAuthUidRef.current = user ? user.uid : null;
      setFirebaseUser(user);

      if (user) {
        serverSessionActiveRef.current = false;
        localStorage.setItem('ilyas_auth_mode', 'firebase');
        const label = getFirebaseUserDisplayName(user);
        localStorage.setItem('ilyas_chat_username', label);
        if (user.email) {
          localStorage.setItem('ilyas_chat_email', user.email);
        }
        setCurrentUser(label);
        setShowAuthModalExplicit(false);

        const localGal = loadPersonalGallery(label);
        setGalleryState(localGal);

        const currentLocalStats = statsRef.current;
        const localProgress = getUserProgress(label);

        let cloudProfile: CloudUserProfile | null = null;
        try {
          cloudProfile = await fetchCloudUserProfile(user);
        } catch {
          cloudProfile = null;
        }
        if (!isMounted || latestAuthUidRef.current !== user.uid) return;

        const mergedProfile = mergeCloudAndLocalProfile(cloudProfile, {
          played: currentLocalStats.played,
          wins: currentLocalStats.wins,
          totalXp: localProgress.totalXp,
          level: localProgress.level,
          avatarPhotoId: localGal.avatarPhotoId || '',
        });

        if (
          mergedProfile.played !== currentLocalStats.played ||
          mergedProfile.wins !== currentLocalStats.wins
        ) {
          const restoredStats = {
            played: mergedProfile.played,
            wins: mergedProfile.wins,
          };
          statsRef.current = restoredStats;
          setStats(restoredStats);
          try {
            localStorage.setItem('ilyas_game_stats', JSON.stringify(restoredStats));
          } catch {
            // ignore storage quota errors
          }
        }

        const restoredProgress = mergeCloudUserProgress(label, mergedProfile.totalXp);
        setAchievementsVersion((v) => v + 1);

        let resolvedAvatarId = localGal.avatarPhotoId || '';
        if (mergedProfile.avatarPhotoId && !resolvedAvatarId) {
          resolvedAvatarId = mergedProfile.avatarPhotoId;
          const hydratedGallery: PersonalGalleryState = {
            ...localGal,
            avatarPhotoId: mergedProfile.avatarPhotoId,
            updatedAt: new Date().toISOString(),
          };
          savePersonalGallery(label, hydratedGallery);
          setGalleryState(hydratedGallery);
        }

        if (mergedProfile.needsCloudSync || !cloudProfile) {
          syncFirebaseAndSqlProfile(user, {
            played: mergedProfile.played,
            wins: mergedProfile.wins,
            totalXp: restoredProgress.totalXp,
            level: Math.max(mergedProfile.level, restoredProgress.level),
            avatarPhotoId: resolvedAvatarId,
          }).catch(() => {});
        }

        fetchCloudAchievements(user)
          .then((cloudMap) => {
            if (!isMounted || latestAuthUidRef.current !== user.uid) return;
            const localMap = getUnlockedAchievementsMap(label);
            const merged = mergeAchievementMaps(localMap, cloudMap);
            saveUnlockedAchievementsMap(label, merged);
            setAchievementsVersion((v) => v + 1);
          })
          .catch(() => {});

        fetchCloudGameProgress(user)
          .then((cloudGames) => {
            if (!isMounted || latestAuthUidRef.current !== user.uid) return;
            const entries = Object.values(cloudGames);
            if (entries.length === 0) return;
            const localProg = getArcadeProgress(label);
            let changed = false;
            for (const rec of entries) {
              const gid = rec.gameId as ArcadeGameId;
              if (!ARCADE_GAMES_META.some((m) => m.id === gid)) continue;
              if (rec.xp > (localProg.gameXp?.[gid] ?? 0)) {
                localProg.gameXp[gid] = rec.xp;
                changed = true;
              }
              if (rec.unlockedStage > (localProg.unlockedLevels?.[gid] ?? 1)) {
                localProg.unlockedLevels[gid] = rec.unlockedStage;
                changed = true;
              }
              if (rec.highScore > (localProg.highScores?.[gid] ?? 0)) {
                localProg.highScores[gid] = rec.highScore;
                changed = true;
              }
              if (rec.playCount > (localProg.playCounts?.[gid] ?? 0)) {
                localProg.playCounts[gid] = rec.playCount;
                changed = true;
              }
            }
            if (changed) {
              saveArcadeProgress(label, localProg);
              setArcadeVersion((v) => v + 1);
            }
          })
          .catch(() => {});

        fetchCloudGalleryEntries(user)
          .then((cloudEntries) => {
            if (!isMounted || latestAuthUidRef.current !== user.uid) return;
            if (cloudEntries.length === 0 && !resolvedAvatarId) return;
            const mergedGal = mergeCloudGalleryRecords(
              loadPersonalGallery(label),
              cloudEntries,
              resolvedAvatarId || null
            );
            savePersonalGallery(label, mergedGal);
            setGalleryState(mergedGal);
          })
          .catch(() => {});
      } else if (!serverSessionActiveRef.current) {
        const authMode = localStorage.getItem('ilyas_auth_mode');
        const savedLocal = localStorage.getItem('ilyas_chat_username');
        if (authMode === 'firebase' || !savedLocal) {
          localStorage.removeItem('ilyas_auth_mode');
          localStorage.removeItem('ilyas_chat_username');
          localStorage.removeItem('ilyas_chat_email');
          setCurrentUser(null);
          setGalleryState(loadPersonalGallery(null));
        }
      }
    });

    return () => {
      isMounted = false;
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme !== 'light');
  }, [theme]);

  // 1-second clock tick for Maintenance Lock, 2x Doubler countdown & Time Freeze countdown
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Reload store state, gallery & record daily login streak bonus whenever active user changes
  useEffect(() => {
    setGalleryState(loadPersonalGallery(currentUser));
    setSevenDayState(loadSevenDayRewardState(currentUser));
    let loadedStore = loadStoreState(currentUser);

    const savedEmail =
      firebaseUser?.email?.toLowerCase() ||
      (typeof window !== 'undefined' ? (localStorage.getItem('ilyas_chat_email') || '').toLowerCase() : '');
    const isOwner =
      currentUser?.toLowerCase() === 'aza12ghmi80' ||
      currentUser?.toLowerCase() === 'aza12ghmi80@gmail.com' ||
      savedEmail === 'aza12ghmi80@gmail.com';
    if (isOwner) {
      loadedStore = {
        ...loadedStore,
        walletPoints: 999999999,
        inventory: { hint: 99, skip: 99, extraTime: 99, freezeTime: 99, shadowShield: 99, turnSteal: 99 },
        doublePointsExpiresAt: Date.now() + 86400000,
        vipExpiresAt: Math.max(loadedStore.vipExpiresAt || 0, Date.now() + 86400000 * 365),
        updatedAt: new Date().toISOString(),
      };
      saveStoreState(currentUser, loadedStore);

      const arcProg = getArcadeProgress(currentUser);
      let changed = false;
      for (const meta of ARCADE_GAMES_META) {
        if ((arcProg.unlockedLevels[meta.id] ?? 1) < 100) {
          arcProg.unlockedLevels[meta.id] = 100;
          arcProg.activeLevels[meta.id] = 100;
          arcProg.gameXp[meta.id] = 999999;
          changed = true;
        }
      }
      if (changed) {
        saveArcadeProgress(currentUser, arcProg);
        setArcadeVersion((v) => v + 1);
      }
    }

    if (!currentUser) {
      setStoreState(loadedStore);
      return;
    }

    const todayKey = getDateKey();
    const currentStreak = loadDailyStreak(currentUser);
    const loginRes = recordDailyLogin(currentStreak, todayKey);
    saveDailyStreak(currentUser, loginRes.nextState);
    setAchievementsVersion((v) => v + 1);

    if (loginRes.loginBonusPoints > 0 && !isOwner) {
      const updatedStore: PlayerStoreState = {
        ...loadedStore,
        walletPoints: loadedStore.walletPoints + loginRes.loginBonusPoints,
        updatedAt: new Date().toISOString(),
      };
      saveStoreState(currentUser, updatedStore);
      setStoreState(updatedStore);
      addToast({
        type: 'score',
        titleEn: `Daily Login Bonus: +${loginRes.loginBonusPoints} pts!`,
        titleAr: `مكافأة الدخول اليومي: +${loginRes.loginBonusPoints} نقطة!`,
        descEn: 'Play 1 game today to advance your Daily Streak!',
        descAr: 'العب لعبة واحدة اليوم لرفع سلسلتك اليومية!',
      });
    } else {
      setStoreState(loadedStore);
    }
  }, [currentUser, addToast]);

  const handleChangeDifficulty = useCallback(
    (diff: DifficultyLevel) => {
      setStoreState((prev) => {
        const next: PlayerStoreState = {
          ...prev,
          difficulty: diff,
          updatedAt: new Date().toISOString(),
        };
        saveStoreState(currentUser, next);
        return next;
      });
    },
    [currentUser]
  );

  const handlePurchasePowerUp = useCallback(
    (itemId: PowerUpId): { ok: boolean; error?: string } => {
      const res = purchasePowerUp(storeState, itemId, Date.now());
      if (res.ok) {
        setStoreState(res.nextState);
        saveStoreState(currentUser, res.nextState);
      }
      return { ok: res.ok, error: res.error };
    },
    [storeState, currentUser]
  );

  const handleUsePowerUp = useCallback(
    (itemId: Exclude<PowerUpId, 'doublePoints'>) => {
      if (itemId === 'turnSteal') {
        setShowStoreModal(true);
        return;
      }
      const res = consumePowerUp(storeState, itemId, Date.now());
      if (!res.ok) {
        setShowStoreModal(true);
        return;
      }
      setStoreState(res.nextState);
      saveStoreState(currentUser, res.nextState);
      sfx.playSuccess();

      if (itemId === 'hint') setHintTick((t) => t + 1);
      else if (itemId === 'skip') setSkipTick((t) => t + 1);
      else if (itemId === 'extraTime') setExtraTimeTick((t) => t + 1);
      else if (itemId === 'freezeTime') setActiveFreezeUntil(Date.now() + 10_000);
      else if (itemId === 'shadowShield') setShadowShieldTick((t) => t + 1);
    },
    [storeState, currentUser]
  );

  const handleExecuteTurnSteal = useCallback((): {
    ok: boolean;
    reason?: 'no_inventory' | 'daily_limit';
  } => {
    const latest = loadStoreState(currentUser);
    const res = consumePowerUp(latest, 'turnSteal', Date.now());
    if (!res.ok) {
      return { ok: false, reason: res.reason };
    }
    setStoreState(res.nextState);
    saveStoreState(currentUser, res.nextState);
    return { ok: true };
  }, [currentUser]);

  const handleApplyStageSkips = useCallback(
    (gameId: ArcadeGameId, count: number = 1) => {
      const latestStore = loadStoreState(currentUser);
      const available = latestStore.stageSkips || 0;
      const toConsume = Math.min(available, Math.max(1, Math.floor(count)));
      if (toConsume <= 0) return;

      const arcProg = getArcadeProgress(currentUser);
      const skipped = skipArcadeStages(arcProg, gameId, toConsume);
      if (skipped.stagesSkipped <= 0) {
        addToast({
          type: 'info',
          titleEn: 'Stage Already Maxed',
          titleAr: 'وصلت لأقصى مرحلة بالفعل',
          descEn: 'This game has already unlocked up to Stage 100!',
          descAr: 'تم فتح المراحل حتى 100 بالفعل لهذه اللعبة!',
        });
        return;
      }

      saveArcadeProgress(currentUser, skipped.nextState);
      setArcadeVersion((v) => v + 1);

      const nextStore: PlayerStoreState = {
        ...latestStore,
        stageSkips: Math.max(0, available - skipped.stagesSkipped),
        updatedAt: new Date().toISOString(),
      };
      setStoreState(nextStore);
      saveStoreState(currentUser, nextStore);
      sfx.playSuccess();
      addToast({
        type: 'win',
        titleEn: `Skipped ${skipped.stagesSkipped} Stage(s)!`,
        titleAr: `تم تخطي ${skipped.stagesSkipped} مرحلة!`,
        descEn: `Unlocked Stage ${skipped.newUnlocked} in ${translations.en.games[gameId].title}.`,
        descAr: `تم فتح المرحلة ${skipped.newUnlocked} في ${translations.ar.games[gameId].title}.`,
      });
    },
    [currentUser, addToast]
  );

  const handleClaimSevenDayReward = useCallback(
    (options?: { customFeatureId?: DayFourCustomFeatureId; skipGameId?: ArcadeGameId }) => {
      const now = Date.now();
      const todayKey = getDateKey(new Date(now));
      const latestSevenDay = loadSevenDayRewardState(currentUser);
      const res = claimSevenDayReward(latestSevenDay, todayKey, options);
      if (!res.ok) {
        sfx.playError();
        addToast({
          type: 'info',
          titleEn: 'Already Claimed Today',
          titleAr: 'تم استلام مكافأة اليوم بالفعل',
          descEn: 'Come back tomorrow to unlock the next day in the 7-day calendar.',
          descAr: 'عد غداً لفتح اليوم التالي في تقويم الـ 7 أيام.',
        });
        return;
      }

      saveSevenDayRewardState(currentUser, res.nextState);
      setSevenDayState(res.nextState);

      const latestStore = loadStoreState(currentUser);
      let nextStore: PlayerStoreState = {
        ...latestStore,
        walletPoints: latestStore.walletPoints + res.coinsAwarded,
        updatedAt: new Date(now).toISOString(),
      };

      // Day 2: Skip 2 stages (immediately on selected game if provided, else banked)
      let immediatelySkippedTo: number | null = null;
      if (res.stageSkipsAwarded > 0) {
        if (options?.skipGameId) {
          const arcProg = getArcadeProgress(currentUser);
          const skipOutcome = skipArcadeStages(arcProg, options.skipGameId, res.stageSkipsAwarded);
          if (skipOutcome.stagesSkipped > 0) {
            saveArcadeProgress(currentUser, skipOutcome.nextState);
            setArcadeVersion((v) => v + 1);
            immediatelySkippedTo = skipOutcome.newUnlocked;
            const leftover = Math.max(0, res.stageSkipsAwarded - skipOutcome.stagesSkipped);
            if (leftover > 0) {
              nextStore.stageSkips = (nextStore.stageSkips || 0) + leftover;
            }
          } else {
            nextStore.stageSkips = (nextStore.stageSkips || 0) + res.stageSkipsAwarded;
          }
        } else {
          nextStore.stageSkips = (nextStore.stageSkips || 0) + res.stageSkipsAwarded;
        }
      }

      // Day 4: Custom Feature Selection perks
      if (res.customFeature) {
        const feat =
          DAY_FOUR_CUSTOM_FEATURES.find((f) => f.id === res.customFeature?.id) || res.customFeature;
        nextStore = {
          ...nextStore,
          inventory: {
            ...nextStore.inventory,
            shadowShield: nextStore.inventory.shadowShield + (feat.bonusShadowShields ?? 0),
            hint: nextStore.inventory.hint + (feat.bonusHints ?? 0),
          },
          unlockedCustomFeatures: Array.from(
            new Set([...(nextStore.unlockedCustomFeatures || []), feat.id])
          ),
        };
      }

      // Day 6 (1-day VIP) & Day 7 (3-day VIP)
      if (res.vipDaysAwarded > 0) {
        const vipBase = Math.max(now, nextStore.vipExpiresAt || 0);
        nextStore.vipExpiresAt = vipBase + res.vipDaysAwarded * 86_400_000;
      }

      saveStoreState(currentUser, nextStore);
      setStoreState(nextStore);

      // Day 4 or Day 7 XP
      if (res.xpAwarded > 0) {
        addXp(currentUser, res.xpAwarded, false);
        setAchievementsVersion((v) => v + 1);
      }

      sfx.playSuccess();
      const summaryPartsEn: string[] = [];
      const summaryPartsAr: string[] = [];
      if (res.coinsAwarded > 0) {
        summaryPartsEn.push(`+${res.coinsAwarded.toLocaleString()} Coins`);
        summaryPartsAr.push(`+${res.coinsAwarded.toLocaleString()} عملة`);
      }
      if (res.stageSkipsAwarded > 0) {
        summaryPartsEn.push(
          immediatelySkippedTo
            ? `Skipped to Stage ${immediatelySkippedTo}`
            : `+${res.stageSkipsAwarded} Stage Skips`
        );
        summaryPartsAr.push(
          immediatelySkippedTo
            ? `تم التخطي إلى المرحلة ${immediatelySkippedTo}`
            : `+${res.stageSkipsAwarded} تخطي مراحل`
        );
      }
      if (res.customFeature) {
        summaryPartsEn.push(res.customFeature.titleEn);
        summaryPartsAr.push(res.customFeature.titleAr);
      }
      if (res.vipDaysAwarded > 0) {
        summaryPartsEn.push(`${res.vipDaysAwarded}-Day VIP`);
        summaryPartsAr.push(`VIP لمدة ${res.vipDaysAwarded} يوم`);
      }
      if (res.xpAwarded > 0) {
        summaryPartsEn.push(`+${res.xpAwarded} XP`);
        summaryPartsAr.push(`+${res.xpAwarded} نقطة خبرة`);
      }

      addToast({
        type: 'win',
        titleEn: `Day ${res.claimedDay} Daily Reward Claimed!`,
        titleAr: `تم استلام مكافأة اليوم ${res.claimedDay}!`,
        descEn: summaryPartsEn.join(' • '),
        descAr: summaryPartsAr.join(' • '),
      });
    },
    [currentUser, addToast]
  );

  const handleSelectStage = useCallback(
    (gameId: ArcadeGameId, level: number) => {
      const res = selectArcadeStage(currentUser, gameId, level);
      if (res.ok) {
        setArcadeVersion((v) => v + 1);
      } else {
        sfx.playError();
        addToast({
          type: 'info',
          titleEn: `Level ${level} Locked`,
          titleAr: `المرحلة ${level} مغلقة`,
          descEn: 'Beat the preceding level first to unlock this stage.',
          descAr: 'أكمل المرحلة السابقة أولاً لفتح هذه المرحلة.',
        });
      }
    },
    [currentUser, addToast]
  );

  const handleRecordArcadeScore = useCallback(
    (
      gameId: ArcadeGameId,
      score: number,
      won: boolean,
      meta?: { completedPixelLevel?: number; stageLevel?: number }
    ) => {
      const currentProgress = getArcadeProgress(currentUser);
      const playedStage = clampStageLevel(
        meta?.completedPixelLevel ??
          meta?.stageLevel ??
          currentProgress.activeLevels?.[gameId] ??
          1
      );
      const outcome = recordArcadeGameRun(currentUser, gameId, score, {
        ...meta,
        won,
        stageLevel: playedStage,
      });
      setArcadeVersion((v) => v + 1);

      const newStats = {
        played: stats.played + 1,
        wins: won ? stats.wins + 1 : stats.wins,
      };
      setStats(newStats);
      localStorage.setItem('ilyas_game_stats', JSON.stringify(newStats));

      if (won || score > 0) {
        const profileXpEarned = won ? 45 + Math.floor(playedStage / 2) : 15;
        addXp(currentUser, profileXpEarned, false);
        recordLeaderboardScore(currentUser || 'Guest_Player', Math.max(score, won ? 25 : 0), won);
      }

      // Earn strict stage store points (25 for Lv 1-25, 50 for Lv 26-100; 0 on loss) + evaluate Daily Streak
      const latestStore = loadStoreState(currentUser);
      const earnedRes = earnStageStorePoints(latestStore, playedStage, won, Date.now());
      const streakRes = recordDailyGamePlay(loadDailyStreak(currentUser), getDateKey());
      saveDailyStreak(currentUser, streakRes.nextState);
      setAchievementsVersion((v) => v + 1);

      const nextStoreState: PlayerStoreState = {
        ...earnedRes.nextState,
        walletPoints: earnedRes.nextState.walletPoints + streakRes.bonusPointsAwarded,
      };
      setStoreState(nextStoreState);
      saveStoreState(currentUser, nextStoreState);

      if (won && earnedRes.earned > 0) {
        addToast({
          type: 'win',
          titleEn: outcome.unlockedNextStage
            ? `Level ${playedStage} Cleared! +${earnedRes.earned} pts`
            : `Level ${playedStage} Complete! +${earnedRes.earned} pts`,
          titleAr: outcome.unlockedNextStage
            ? `اجتزت المرحلة ${playedStage}! +${earnedRes.earned} نقطة`
            : `أكملت المرحلة ${playedStage}! +${earnedRes.earned} نقطة`,
          descEn: outcome.unlockedNextStage
            ? `Level ${outcome.unlockedLevel} is now unlocked!`
            : 'Stage reward added to your Store Wallet.',
          descAr: outcome.unlockedNextStage
            ? `تم فتح المرحلة ${outcome.unlockedLevel} الآن!`
            : 'تمت إضافة مكافأة المرحلة إلى محفظة المتجر.',
        });
      }

      if (streakRes.streakIncremented) {
        addToast({
          type: 'win',
          titleEn: `${streakRes.newStreak}-Day Streak! +${streakRes.bonusPointsAwarded} pts`,
          titleAr: `سلسلة ${streakRes.newStreak} يوم! +${streakRes.bonusPointsAwarded} نقطة`,
          descEn: 'Daily streak reward added to your Store Wallet.',
          descAr: 'تمت إضافة مكافأة السلسلة اليومية إلى محفظة المتجر.',
        });
      }

      if (outcome.isNewHighScore && outcome.newBest > 0) {
        addToast({
          type: 'score',
          titleEn: 'New Personal Best!',
          titleAr: 'رقم قياسي شخصي جديد!',
          descEn: `${translations.en.games[gameId].title}: ${outcome.newBest.toLocaleString()} pts`,
          descAr: `${translations.ar.games[gameId].title}: ${outcome.newBest.toLocaleString()} نقطة`,
        });
      }

      triggerAchievementProgress(
        {
          played: 1,
          wins: won ? 1 : 0,
          xoWins: gameId === 'tictactoe' && won ? 1 : 0,
          triviaPoints: gameId === 'trivia' || gameId === 'geography' ? score : 0,
          puzzlesSolved: gameId === 'puzzles' && won ? 1 : 0,
        },
        { played: newStats.played, wins: newStats.wins }
      );

      if (firebaseUser) {
        const progress = getUserProgress(currentUser);
        recordCloudGameOutcome(firebaseUser, {
          gameType: gameId,
          score,
          won,
          xpEarned: progress.totalXp,
        }).catch(() => {});

        syncGameProgressToCloud(firebaseUser, {
          gameId,
          xp: outcome.newGameXp,
          level: outcome.newGameLevel,
          unlockedStage: outcome.unlockedLevel,
          highScore: outcome.newBest,
          playCount: outcome.nextState.playCounts[gameId] || 1,
        }).catch(() => {});

        syncFirebaseAndSqlProfile(firebaseUser, {
          played: newStats.played,
          wins: newStats.wins,
          totalXp: progress.totalXp,
          level: progress.level,
          avatarPhotoId: galleryState.avatarPhotoId || '',
        }).catch(() => {});
      } else if (sessionToken || serverSessionActiveRef.current) {
        const progress = getUserProgress(currentUser);
        safeFetchJson('/api/game/result', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
          },
          body: JSON.stringify({
            gameType: gameId,
            score,
            won,
            xpEarned: progress.totalXp,
          }),
        }).catch(() => {});
      }
    },
    [currentUser, firebaseUser, sessionToken, stats, addToast, triggerAchievementProgress, galleryState.avatarPhotoId]
  );

  const recordGameResult = (won: boolean, gameType = 'tictactoe', score = 0, stageLevel?: number) => {
    handleRecordArcadeScore(gameType as ArcadeGameId, score, won, { stageLevel });
  };

  const resetStats = () => {
    sfx.playClick();
    const fresh = { played: 0, wins: 0 };
    setStats(fresh);
    localStorage.setItem('ilyas_game_stats', JSON.stringify(fresh));
    resetArcadeProgress(currentUser);
    setArcadeVersion((v) => v + 1);
  };

  const handleLogout = async () => {
    latestAuthUidRef.current = null;
    serverSessionActiveRef.current = false;
    setSessionToken(null);
    try {
      await safeFetchJson('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore server logout failure
    }
    try {
      await signOut(auth);
    } catch {
      // ignore signOut failure
    }
    localStorage.removeItem('ilyas_auth_mode');
    localStorage.removeItem('ilyas_game_user');
    localStorage.removeItem('ilyas_chat_username');
    localStorage.removeItem('ilyas_chat_email');
    setFirebaseUser(null);
    setCurrentUser(null);
  };

  const handleTriviaGameEnd = (winnerName: string, winningScore: number) => {
    recordGameResult(true, 'trivia', winningScore);
    const userToRecord = currentUser || winnerName;
    recordLeaderboardScore(userToRecord, winningScore, true);

    addToast({
      type: 'win',
      titleEn: `Victory for ${winnerName}!`,
      titleAr: `انتصار باهر لـ ${winnerName}!`,
      descEn: `Scored ${winningScore} pts and updated Global Leaderboard!`,
      descAr: `أحرز ${winningScore} نقطة وتصدر اللائحة العالمية!`,
      points: winningScore,
    });
  };

  const handleOwnerGrantInfiniteCurrency = useCallback(() => {
    const current = loadStoreState(currentUser);
    const updated: PlayerStoreState = {
      ...current,
      walletPoints: 999999999,
      inventory: { hint: 99, skip: 99, extraTime: 99, freezeTime: 99, shadowShield: 99, turnSteal: 99 },
      doublePointsExpiresAt: Date.now() + 86400000 * 365,
      updatedAt: new Date().toISOString(),
    };
    saveStoreState(currentUser, updated);
    setStoreState(updated);
    sfx.playSuccess();
    addToast({
      type: 'win',
      titleEn: 'Infinite Currency Granted!',
      titleAr: 'تم تفعيل العملات اللانهائية!',
      descEn: '999,999,999 Store Points & 99x of each Power-Up in inventory.',
      descAr: '999,999,999 نقطة متجر و99 من كل قوى التعزيز في المخزون.',
    });
  }, [currentUser, addToast]);

  const handleOwnerMaxAllLevels = useCallback(() => {
    const arcProg = getArcadeProgress(currentUser);
    for (const meta of ARCADE_GAMES_META) {
      arcProg.unlockedLevels[meta.id] = 100;
      arcProg.activeLevels[meta.id] = 100;
      arcProg.gameXp[meta.id] = 999999;
    }
    saveArcadeProgress(currentUser, arcProg);
    setArcadeVersion((v) => v + 1);

    addXp(currentUser, 999999, false);
    setAchievementsVersion((v) => v + 1);
    sfx.playSuccess();
    addToast({
      type: 'achievement',
      titleEn: 'All 12 Games Maxed to Level 100!',
      titleAr: 'تم ترقية جميع الـ 12 لعبة للمستوى 100!',
      descEn: 'All 100 stages unlocked with 999,999 XP on all mini-games.',
      descAr: 'تم فتح جميع الـ 100 مرحلة مع 999,999 نقطة خبرة لكل لعبة.',
    });
  }, [currentUser, addToast]);

  const handleOwnerGrantVipStatus = useCallback(() => {
    addXp(currentUser, 999999, false);
    setAchievementsVersion((v) => v + 1);
    const current = loadStoreState(currentUser);
    const updatedStore: PlayerStoreState = {
      ...current,
      vipExpiresAt: Math.max(current.vipExpiresAt || 0, Date.now() + 86400000 * 365),
      updatedAt: new Date().toISOString(),
    };
    saveStoreState(currentUser, updatedStore);
    setStoreState(updatedStore);
    if (typeof window !== 'undefined') {
      localStorage.setItem(`ilyas_vip_status_${currentUser || 'owner'}`, 'true');
    }
    sfx.playSuccess();
    addToast({
      type: 'win',
      titleEn: 'VIP Status Granted!',
      titleAr: 'تم تفعيل شارة ورتبة VIP الملكية!',
      descEn: 'Shining Golden Name, Crown Pulse icon, and VIP badge unlocked.',
      descAr: 'تم تفعيل الاسم الذهبي المشع، تاج النبض الملكي وشارة VIP.',
    });
  }, [currentUser, addToast]);

  const handleOwnerActivateAllSuperpowers = useCallback(() => {
    handleOwnerGrantInfiniteCurrency();
    handleOwnerMaxAllLevels();
    handleOwnerGrantVipStatus();
    addToast({
      type: 'win',
      titleEn: 'ALL OWNER SUPERPOWERS ACTIVATED!',
      titleAr: 'تم تفعيل جميع قوى المالك الخارقة بنجاح!',
      descEn: 'Infinite Coins, Max Level 100 on all 12 games, and Golden Crown VIP.',
      descAr: 'عملات لا نهائية، المستوى 100 لكل الألعاب، وشارة وتاج VIP الذهبي.',
    });
  }, [handleOwnerGrantInfiniteCurrency, handleOwnerMaxAllLevels, handleOwnerGrantVipStatus, addToast]);

  const handleOwnerResetGallery = useCallback(() => {
    const fresh = resetPersonalGallery(currentUser);
    setGalleryState(fresh);
    if (firebaseUser) {
      const p = getUserProgress(currentUser);
      syncFirebaseAndSqlProfile(firebaseUser, {
        played: stats.played,
        wins: stats.wins,
        totalXp: p.totalXp,
        level: p.level,
        avatarPhotoId: fresh.avatarPhotoId || '',
      }).catch(() => {});
    }
    sfx.playClick();
    addToast({
      type: 'info',
      titleEn: 'Gallery Reset to Default',
      titleAr: 'تمت استعادة المعرض الافتراضي',
      descEn: '100 curated unique African & neon artworks restored.',
      descAr: 'تمت استعادة 100 لوحة فنية مميزة وفريدة غير مكررة.',
    });
  }, [currentUser, firebaseUser, stats, addToast]);

  const t = translations[lang];
  void arcadeVersion;
  void achievementsVersion;
  const activeProfileProgress = getUserProgress(currentUser);
  const isVipCurrentlyActive = isVipPlayer(activeProfileProgress.level, storeState.vipExpiresAt, nowMs);
  const activeAvatarUrl = getAvatarPreviewUrl(galleryState);

  const social = useSocialMultiplayer({
    currentUser,
    firebaseUser,
    profileLevel: activeProfileProgress.level,
    vipExpiresAt: isVipCurrentlyActive ? Math.max(storeState.vipExpiresAt || 0, nowMs + 60_000) : 0,
    avatarPhotoId: galleryState.avatarPhotoId,
  });

  const themeClasses = {
    dark: 'bg-slate-950 text-slate-100',
    light: 'bg-slate-100 text-slate-900',
    amber: 'bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/20 text-slate-100',
  };

  const shouldShowAuthModal =
    !currentUser || showAuthModalExplicit;

  return (
    <div
      className={`relative min-h-screen overflow-x-hidden ${
        themeClasses[theme as keyof typeof themeClasses] || themeClasses.dark
      } transition-colors duration-500 ${isScreenShaking ? 'animate-subtle-shake' : ''}`}
    >
      {/* Subtle interactive Al-Waha background particles (paused in fullscreen 3D scene) */}
      <OasisParticles theme={theme} disabled={activeGameId === '3d'} />

      {/* Toast Notifications Overlay */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} lang={lang} />

      {/* Mandatory Authentication & Name Modal */}
      {shouldShowAuthModal && (
        <AuthModal
          lang={lang}
          onAuthenticate={(displayName, user, token, srvUser) => {
            const isServerMode = Boolean(srvUser || !user);
            serverSessionActiveRef.current = isServerMode;
            localStorage.setItem('ilyas_auth_mode', isServerMode ? 'server' : 'firebase');
            if (token) setSessionToken(token);
            setCurrentUser(displayName);
            if (user) {
              latestAuthUidRef.current = user.uid;
              setFirebaseUser(user);
            }
            setShowAuthModalExplicit(false);
            addToast({
              type: 'info',
              titleEn: `Welcome, ${displayName}!`,
              titleAr: `مرحباً بك، ${displayName}!`,
              descEn: 'Profile active! Ready for games, 3D Sanctuary & AI Studio.',
              descAr: 'تم تفعيل ملفك! استمتع بالألعاب والواحة ثلاثية الأبعاد واستوديو الذكاء الاصطناعي.',
            });
          }}
          theme={theme}
        />
      )}

      {/* Daily 1:00 AM UTC Maintenance Lock */}
      {maintenance.isLocked && (
        <MaintenanceOverlay lang={lang} remainingSeconds={maintenance.remainingLockSeconds} />
      )}

      {/* Navigation Header (hidden during fullscreen 3D experience) */}
      {activeGameId !== '3d' && (
        <Header
          lang={lang}
          setLang={setLang}
          theme={theme}
          setTheme={setTheme}
          soundEnabled={soundEnabled}
          setSoundEnabled={setSoundEnabled}
          musicPlaying={musicPlaying}
          setMusicPlaying={setMusicPlaying}
          onOpenStats={() => setShowStatsModal(true)}
          onOpenLeaderboard={() => setShowLeaderboardModal(true)}
          onOpenMissions={() => setShowMissionsModal(true)}
          onOpenFeedback={() => {
            setFeedbackInitialTab('submit');
            setShowFeedbackModal(true);
          }}
          onOpenStore={() => setShowStoreModal(true)}
          onOpenDailyRewards={() => setShowDailyRewardsModal(true)}
          hasClaimableDailyReward={sevenDayStatus.canClaimToday}
          walletPoints={storeState.walletPoints}
          network={network}
          onOpenAiStudio={() => {
            setAiInitialTab('chat');
            setActiveGameId('aistudio');
          }}
          onOpenAiMusic={() => {
            setAiInitialTab('music');
            setActiveGameId('aistudio');
          }}
          onOpenAuth={() => setShowAuthModalExplicit(true)}
          onOpenChat={() => setShowChat(true)}
          onOpenPlayroom={() => setShowPlayroomModal(true)}
          incomingFriendRequestsCount={social.incomingRequests.length}
          onGoHome={() => setActiveGameId(null)}
          activeGameId={activeGameId}
          currentUser={currentUser}
          profileLevel={activeProfileProgress.level}
          isVipActive={isVipCurrentlyActive}
          avatarUrl={activeAvatarUrl}
          onLogout={handleLogout}
        />
      )}

      {/* Main Content Area */}
      <main className={activeGameId === '3d' ? 'relative z-10' : 'relative z-10 pb-16'}>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeGameId || 'home'}
            initial={{ opacity: 0, y: 15, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -15, scale: 0.99 }}
            transition={{ duration: 0.22, ease: 'easeInOut' }}
          >
            {!activeGameId && (
              <GamePortalHome
                lang={lang}
                theme={theme}
                currentUser={currentUser}
                arcadeVersion={arcadeVersion}
                difficulty={storeState.difficulty}
                onChangeDifficulty={handleChangeDifficulty}
                walletPoints={storeState.walletPoints}
                onOpenStore={() => setShowStoreModal(true)}
                onOpenDailyRewards={() => setShowDailyRewardsModal(true)}
                hasClaimableDailyReward={sevenDayStatus.canClaimToday}
                onOpenPlayroom={() => setShowPlayroomModal(true)}
                onSelectGame={(gameId) => {
                  recordRecentGame(currentUser, gameId);
                  setArcadeVersion((v) => v + 1);
                  setActiveGameId(gameId);
                }}
                onOpenLeaderboard={() => setShowLeaderboardModal(true)}
                onOpenMissions={() => setShowMissionsModal(true)}
                onOpenProfile={() => setShowStatsModal(true)}
                onOpenFeedback={(tab = 'submit') => {
                  setFeedbackInitialTab(tab);
                  setShowFeedbackModal(true);
                }}
                onOpenOwnerDashboard={() => setShowOwnerDashboardModal(true)}
              />
            )}

            {activeGameId && activeGameId !== '3d' && activeGameId !== 'aistudio' && (() => {
              const isArcadeId = ARCADE_GAMES_META.some((m) => m.id === activeGameId);
              const arcProg = getArcadeProgress(currentUser);
              const gid = activeGameId as ArcadeGameId;
              const curStage = isArcadeId ? arcProg.activeLevels?.[gid] ?? 1 : 1;
              const unlStage = isArcadeId ? arcProg.unlockedLevels?.[gid] ?? 1 : 1;
              const rawGxp = isArcadeId ? arcProg.gameXp?.[gid] ?? 0 : 0;
              const gxpSnap = getGameXpSnapshot(rawGxp);
              return (
                <div className="max-w-6xl mx-auto px-4 pt-5">
                  <InGameCommandBar
                    lang={lang}
                    theme={theme}
                    difficulty={storeState.difficulty}
                    onChangeDifficulty={handleChangeDifficulty}
                    storeState={storeState}
                    doubleRemainingSeconds={doubleRemainingSeconds}
                    freezeRemainingSeconds={freezeRemainingSeconds}
                    onUsePowerUp={handleUsePowerUp}
                    onOpenStore={() => setShowStoreModal(true)}
                    activeGameId={activeGameId}
                    currentLevel={curStage}
                    unlockedLevel={unlStage}
                    gameXp={rawGxp}
                    gameLevel={gxpSnap.level}
                    onSelectStage={isArcadeId ? (lvl) => handleSelectStage(gid, lvl) : undefined}
                    onUseStageSkips={
                      isArcadeId && (storeState.stageSkips || 0) > 0
                        ? () => handleApplyStageSkips(gid, 1)
                        : undefined
                    }
                    network={network}
                  />
                </div>
              );
            })()}

            {(() => {
              void arcadeVersion;
              const arcProg = getArcadeProgress(currentUser);
              const stageFor = (gid: ArcadeGameId) => ({
                currentLevel: arcProg.activeLevels?.[gid] ?? 1,
                unlockedLevel: arcProg.unlockedLevels?.[gid] ?? 1,
                onSelectStage: (lvl: number) => handleSelectStage(gid, lvl),
              });
              return (
                <>
                  {activeGameId === 'reflex' && (
                    <NeonReflex
                      lang={lang}
                      theme={theme}
                      bestScore={arcProg.highScores.reflex}
                      onRecordScore={(score, won) => handleRecordArcadeScore('reflex', score, won)}
                      difficulty={storeState.difficulty}
                      scoreMultiplier={activeScoreMultiplier}
                      isTimeFrozen={freezeRemainingSeconds > 0}
                      hintTick={hintTick}
                      skipTick={skipTick}
                      extraTimeTick={extraTimeTick}
                      {...stageFor('reflex')}
                    />
                  )}

                  {activeGameId === 'platformer' && (
                    <CyberRunner
                      lang={lang}
                      theme={theme}
                      bestScore={arcProg.highScores.platformer}
                      onRecordScore={(score, won) => handleRecordArcadeScore('platformer', score, won)}
                      difficulty={storeState.difficulty}
                      scoreMultiplier={activeScoreMultiplier}
                      isTimeFrozen={freezeRemainingSeconds > 0}
                      hintTick={hintTick}
                      skipTick={skipTick}
                      extraTimeTick={extraTimeTick}
                      {...stageFor('platformer')}
                    />
                  )}

                  {activeGameId === 'typing' && (
                    <TypingBlitz
                      lang={lang}
                      theme={theme}
                      bestScore={arcProg.highScores.typing}
                      onRecordScore={(score, won) => handleRecordArcadeScore('typing', score, won)}
                      difficulty={storeState.difficulty}
                      scoreMultiplier={activeScoreMultiplier}
                      isTimeFrozen={freezeRemainingSeconds > 0}
                      hintTick={hintTick}
                      skipTick={skipTick}
                      extraTimeTick={extraTimeTick}
                      {...stageFor('typing')}
                    />
                  )}

                  {activeGameId === 'memory' && (
                    <MemoryMatrix
                      lang={lang}
                      theme={theme}
                      bestScore={arcProg.highScores.memory}
                      onRecordScore={(score, won) => handleRecordArcadeScore('memory', score, won)}
                      difficulty={storeState.difficulty}
                      scoreMultiplier={activeScoreMultiplier}
                      isTimeFrozen={freezeRemainingSeconds > 0}
                      hintTick={hintTick}
                      skipTick={skipTick}
                      extraTimeTick={extraTimeTick}
                      {...stageFor('memory')}
                    />
                  )}

                  {activeGameId === 'physics' && (
                    <GravitySling
                      lang={lang}
                      theme={theme}
                      bestScore={arcProg.highScores.physics}
                      onRecordScore={(score, won) => handleRecordArcadeScore('physics', score, won)}
                      difficulty={storeState.difficulty}
                      scoreMultiplier={activeScoreMultiplier}
                      isTimeFrozen={freezeRemainingSeconds > 0}
                      hintTick={hintTick}
                      skipTick={skipTick}
                      extraTimeTick={extraTimeTick}
                      {...stageFor('physics')}
                    />
                  )}

                  {activeGameId === 'stealth' && (
                    <ShadowStealth
                      lang={lang}
                      theme={theme}
                      bestScore={arcProg.highScores.stealth}
                      onRecordScore={(score, won) => handleRecordArcadeScore('stealth', score, won)}
                      difficulty={storeState.difficulty}
                      scoreMultiplier={activeScoreMultiplier}
                      isTimeFrozen={freezeRemainingSeconds > 0}
                      hintTick={hintTick}
                      skipTick={skipTick}
                      extraTimeTick={extraTimeTick}
                      shadowShieldTick={shadowShieldTick}
                      shadowShieldOwned={storeState.inventory.shadowShield}
                      onActivateShadowShield={() => handleUsePowerUp('shadowShield')}
                      onOpenStore={() => setShowStoreModal(true)}
                      onShake={triggerScreenShake}
                      network={network}
                      {...stageFor('stealth')}
                    />
                  )}

                  {activeGameId === 'rhythm' && (
                    <BeatPulse
                      lang={lang}
                      theme={theme}
                      bestScore={arcProg.highScores.rhythm}
                      onRecordScore={(score, won) => handleRecordArcadeScore('rhythm', score, won)}
                      difficulty={storeState.difficulty}
                      scoreMultiplier={activeScoreMultiplier}
                      isTimeFrozen={freezeRemainingSeconds > 0}
                      hintTick={hintTick}
                      skipTick={skipTick}
                      extraTimeTick={extraTimeTick}
                      {...stageFor('rhythm')}
                    />
                  )}

                  {activeGameId === 'geography' && (
                    <GeographyTrivia
                      lang={lang}
                      theme={theme}
                      bestScore={arcProg.highScores.geography}
                      onRecordScore={(score, won) => handleRecordArcadeScore('geography', score, won)}
                      difficulty={storeState.difficulty}
                      scoreMultiplier={activeScoreMultiplier}
                      isTimeFrozen={freezeRemainingSeconds > 0}
                      hintTick={hintTick}
                      skipTick={skipTick}
                      extraTimeTick={extraTimeTick}
                      {...stageFor('geography')}
                    />
                  )}

                  {activeGameId === 'pixelstudio' && (
                    <PixelArtStudio
                      lang={lang}
                      theme={theme}
                      currentUser={currentUser}
                      bestScore={arcProg.highScores.pixelstudio}
                      onRecordScore={(score, won, meta) =>
                        handleRecordArcadeScore('pixelstudio', score, won, meta)
                      }
                      difficulty={storeState.difficulty}
                      scoreMultiplier={activeScoreMultiplier}
                      isTimeFrozen={freezeRemainingSeconds > 0}
                      hintTick={hintTick}
                      skipTick={skipTick}
                      extraTimeTick={extraTimeTick}
                      {...stageFor('pixelstudio')}
                    />
                  )}

                  {activeGameId === 'tictactoe' && (
                    <TicTacToe
                      lang={lang}
                      theme={theme}
                      currentUser={currentUser}
                      onToast={addToast}
                      onShake={triggerScreenShake}
                      onOpenOnlineRoom={() => setShowPlayroomModal(true)}
                      onGameWin={(winner, stageRewardScore) => {
                        if (winner === 'X') recordGameResult(true, 'tictactoe', stageRewardScore ?? 25);
                        else if (winner === 'O' || winner === 'draw') recordGameResult(false, 'tictactoe', 0);
                      }}
                      difficulty={storeState.difficulty}
                      scoreMultiplier={activeScoreMultiplier}
                      isTimeFrozen={freezeRemainingSeconds > 0}
                      hintTick={hintTick}
                      skipTick={skipTick}
                      extraTimeTick={extraTimeTick}
                      turnStealOwned={storeState.inventory.turnSteal}
                      turnStealRemainingToday={turnStealRemainingToday}
                      turnStealResetMs={turnStealResetMs}
                      onExecuteTurnSteal={handleExecuteTurnSteal}
                      onOpenStore={() => setShowStoreModal(true)}
                      {...stageFor('tictactoe')}
                    />
                  )}

                  {activeGameId === 'puzzles' && (
                    <BrainPuzzles
                      lang={lang}
                      theme={theme}
                      currentUser={currentUser}
                      onToast={addToast}
                      onShake={triggerScreenShake}
                      onAchievementProgress={triggerAchievementProgress}
                      onRecordScore={(score, won) => handleRecordArcadeScore('puzzles', score, won)}
                      difficulty={storeState.difficulty}
                      scoreMultiplier={activeScoreMultiplier}
                      isTimeFrozen={freezeRemainingSeconds > 0}
                      hintTick={hintTick}
                      skipTick={skipTick}
                      extraTimeTick={extraTimeTick}
                      {...stageFor('puzzles')}
                    />
                  )}

                  {activeGameId === 'trivia' && (
                    <JeopardyTrivia
                      lang={lang}
                      theme={theme}
                      currentUser={currentUser}
                      onToast={addToast}
                      onShake={triggerScreenShake}
                      onTriviaGameEnd={handleTriviaGameEnd}
                      onRecordScore={(score, won) => handleRecordArcadeScore('trivia', score, won)}
                      onAchievementProgress={triggerAchievementProgress}
                      difficulty={storeState.difficulty}
                      scoreMultiplier={activeScoreMultiplier}
                      isTimeFrozen={freezeRemainingSeconds > 0}
                      hintTick={hintTick}
                      skipTick={skipTick}
                      extraTimeTick={extraTimeTick}
                      {...stageFor('trivia')}
                    />
                  )}
                </>
              );
            })()}

            {activeGameId === '3d' && (
              <ThreeDScene
                lang={lang}
                onExit={() => setActiveGameId(null)}
              />
            )}

            {activeGameId === 'aistudio' && (
              <AiStudio
                lang={lang}
                theme={theme}
                firebaseUser={firebaseUser}
                initialTab={aiInitialTab}
                onExit={() => setActiveGameId(null)}
                onAiAction={() => triggerAchievementProgress({ aiActions: 1 })}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Persistent Global Leaderboard Modal */}
      <LeaderboardModal
        isOpen={showLeaderboardModal}
        onClose={() => setShowLeaderboardModal(false)}
        lang={lang}
        theme={theme}
        currentUser={currentUser}
        profileLevel={activeProfileProgress.level}
      />

      {/* Daily Challenges & Missions Modal */}
      <DailyMissionsModal
        isOpen={showMissionsModal}
        onClose={() => setShowMissionsModal(false)}
        lang={lang}
        theme={theme}
        currentUser={currentUser}
      />

      {/* 7-Day Daily Login Rewards Modal */}
      <DailyRewardsModal
        isOpen={showDailyRewardsModal}
        onClose={() => setShowDailyRewardsModal(false)}
        lang={lang}
        theme={theme}
        rewardState={sevenDayState}
        bankedStageSkips={storeState.stageSkips || 0}
        vipExpiresAt={storeState.vipExpiresAt || 0}
        onClaimReward={handleClaimSevenDayReward}
        onApplyBankedSkipToGame={handleApplyStageSkips}
      />

      {/* Player Profile, Private Game XP & 100-Photo Gallery Modal */}
      <ProfileModal
        isOpen={showStatsModal}
        onClose={() => setShowStatsModal(false)}
        lang={lang}
        theme={theme}
        currentUser={currentUser}
        stats={stats}
        onResetStats={resetStats}
        achievementsVersion={achievementsVersion}
        arcadeVersion={arcadeVersion}
        playerId={social.myIdentity.playerId}
        isVip={isVipCurrentlyActive}
        onGalleryUpdated={(nextGallery) => {
          setGalleryState(nextGallery);
          if (firebaseUser) {
            const p = getUserProgress(currentUser);
            syncFirebaseAndSqlProfile(firebaseUser, {
              played: stats.played,
              wins: stats.wins,
              totalXp: p.totalXp,
              level: p.level,
              avatarPhotoId: nextGallery.avatarPhotoId || '',
            }).catch(() => {});
          }
        }}
        onSyncGalleryEntry={(entry) => {
          if (firebaseUser) {
            saveCloudGalleryEntry(firebaseUser, entry).catch(() => {});
          }
        }}
      />

      {/* Unified In-Game Power-Up Store Modal */}
      <GameStoreModal
        isOpen={showStoreModal}
        onClose={() => setShowStoreModal(false)}
        lang={lang}
        theme={theme}
        storeState={storeState}
        onPurchase={handlePurchasePowerUp}
        onUseInGame={handleUsePowerUp}
        isInsideGame={Boolean(activeGameId && activeGameId !== '3d' && activeGameId !== 'aistudio')}
      />

      {/* Feedback & Owner Analytics Modal */}
      <FeedbackModal
        isOpen={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
        lang={lang}
        theme={theme}
        currentUser={currentUser}
        initialTab={feedbackInitialTab}
        onSubmitted={() => {
          addToast({
            type: 'info',
            titleEn: 'Feedback Received!',
            titleAr: 'تم استلام تقييمك بنجاح!',
            descEn: 'Thank you for helping improve Bawabat Al-Aab Ilyas.',
            descAr: 'شكراً لمساهمتك في تطوير بوابة ألعاب إلياس.',
          });
        }}
      />

      {/* Comprehensive Owner Dashboard Modal (Protected with PIN) */}
      <OwnerDashboardModal
        isOpen={showOwnerDashboardModal}
        onClose={() => setShowOwnerDashboardModal(false)}
        lang={lang}
        theme={theme}
        currentUser={currentUser}
        activePlayerIdentity={
          currentUser
            ? {
                ...social.myIdentity,
                online: true,
                currency: storeState.walletPoints,
                isOwner:
                  currentUser.toLowerCase().includes('aza12ghmi80') ||
                  currentUser.toLowerCase().includes('aza12ghmi8'),
              }
            : undefined
        }
        walletPoints={storeState.walletPoints}
        onGrantInfiniteCurrency={handleOwnerGrantInfiniteCurrency}
        onMaxAllLevels={handleOwnerMaxAllLevels}
        onGrantVipStatus={handleOwnerGrantVipStatus}
        onActivateAllSuperpowers={handleOwnerActivateAllSuperpowers}
        galleryState={galleryState}
        onGalleryUpdated={(next) => {
          setGalleryState(next);
          if (firebaseUser) {
            const p = getUserProgress(currentUser);
            syncFirebaseAndSqlProfile(firebaseUser, {
              played: stats.played,
              wins: stats.wins,
              totalXp: p.totalXp,
              level: p.level,
              avatarPhotoId: next.avatarPhotoId || '',
            }).catch(() => {});
          }
        }}
        onResetGallery={handleOwnerResetGallery}
      />

      {/* Incoming Friend Room Invite Banner */}
      {social.incomingRoomInvite && (
        <div
          data-testid="room-invite-banner"
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-50 rounded-2xl bg-slate-900 border border-cyan-500/50 p-4 shadow-2xl flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <div className="text-xs font-black text-cyan-400">
              {lang === 'ar' ? 'دعوة لغرفة لعب أونلاين!' : 'Online Playroom Invite!'}
            </div>
            <p className="text-xs text-slate-300 truncate mt-0.5">
              {social.incomingRoomInvite.fromPlayer.displayName} →{' '}
              <span className="font-mono text-amber-400">
                #{social.incomingRoomInvite.roomCode}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                const code = social.incomingRoomInvite!.roomCode;
                social.dismissRoomInvite();
                social.joinOnlineRoom(code);
                setShowPlayroomModal(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-black text-xs"
            >
              {lang === 'ar' ? 'دخول' : 'Join'}
            </button>
            <button
              type="button"
              onClick={social.dismissRoomInvite}
              className="px-2 py-1.5 rounded-xl bg-slate-800 text-slate-400 text-xs"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Cross-Device Online Playrooms & Voice Chat Modal */}
      <OnlinePlayroomModal
        isOpen={showPlayroomModal}
        onClose={() => setShowPlayroomModal(false)}
        lang={lang}
        theme={theme}
        myIdentity={social.myIdentity}
        wsConnected={social.wsConnected}
        activeRoom={social.activeRoom}
        publicRooms={social.publicRooms}
        friends={social.friends}
        socialError={social.socialError}
        micEnabled={social.micEnabled}
        micMuted={social.micMuted}
        micLevel={social.micLevel}
        micError={social.micError}
        remoteAudioPeers={social.remoteAudioPeers}
        onCreateRoom={social.createOnlineRoom}
        onJoinRoom={social.joinOnlineRoom}
        onLeaveRoom={social.leaveOnlineRoom}
        onSendRoomChat={social.sendRoomChat}
        onSubmitMove={social.submitRoomMove}
        onResetRoom={social.resetRoomMatch}
        onInviteFriend={social.inviteFriendToRoom}
        onToggleMic={social.toggleMicrophone}
        onToggleMute={social.toggleMicMute}
      />

      {/* Social Drawer: General Chat, Friends by ID & 1-on-1 DMs */}
      <GlobalChatSidebar
        isOpen={showChat}
        onClose={() => setShowChat(false)}
        lang={lang}
        theme={theme}
        currentUser={currentUser}
        firebaseUser={firebaseUser}
        myIdentity={social.myIdentity}
        wsConnected={social.wsConnected}
        generalMessages={social.generalMessages}
        friends={social.friends}
        incomingRequests={social.incomingRequests}
        outgoingRequests={social.outgoingRequests}
        dmThreads={social.dmThreads}
        activeDmFriendId={social.activeDmFriendId}
        activeRoom={social.activeRoom}
        socialError={social.socialError}
        socialNotice={social.socialNotice}
        onSendGeneralMessage={social.sendGeneralMessage}
        onSendFriendRequestById={social.sendFriendRequestById}
        onRespondFriendRequest={social.respondFriendRequest}
        onOpenDmWithFriend={social.openDmWithFriend}
        onSendDirectMessage={social.sendDirectMessage}
        onInviteFriendToRoom={social.inviteFriendToRoom}
        onOpenPlayroomModal={() => {
          setShowChat(false);
          setShowPlayroomModal(true);
        }}
        onOpenAuth={() => setShowAuthModalExplicit(true)}
      />
    </div>
  );
}

import React, { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, signOut, User as FirebaseUser } from 'firebase/auth';
import { auth, testFirestoreConnection } from './lib/firebase';
import {
  fetchCloudAchievements,
  recordCloudGameOutcome,
  syncFirebaseAndSqlProfile,
  syncUnlockedAchievementsToCloud,
} from './lib/firestoreSync';
import { Language, translations } from './locales/translations';
import { Header } from './components/Header';
import { AuthModal } from './components/AuthModal';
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
import { ProfileModal } from './components/ProfileModal';
import { GlobalChatSidebar } from './components/GlobalChatSidebar';
import { OasisParticles } from './components/OasisParticles';
import { recordLeaderboardScore } from './utils/leaderboard';
import { addXp, getUserProgress } from './utils/missions';
import {
  ArcadeGameId,
  getArcadeProgress,
  recordArcadeGameRun,
  resetArcadeProgress,
} from './utils/arcadeProgress';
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
  const [currentUser, setCurrentUser] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('ilyas_chat_username') || null;
    }
    return null;
  });
  const [showAuthModalExplicit, setShowAuthModalExplicit] = useState<boolean>(false);

  // Modals state
  const [showStatsModal, setShowStatsModal] = useState<boolean>(false);
  const [showLeaderboardModal, setShowLeaderboardModal] = useState<boolean>(false);
  const [showMissionsModal, setShowMissionsModal] = useState<boolean>(false);
  const [showChat, setShowChat] = useState<boolean>(false);
  const [achievementsVersion, setAchievementsVersion] = useState<number>(0);
  const [arcadeVersion, setArcadeVersion] = useState<number>(0);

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
    document.documentElement.setAttribute('dir', 'rtl');
    document.documentElement.setAttribute('lang', 'ar');

    // Verify Firestore connection on boot
    testFirestoreConnection().catch(() => {});

    // Subscribe to Firebase Auth state
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (user) {
        const label = user.displayName || user.email || user.uid;
        setCurrentUser(label);
        setShowAuthModalExplicit(false);
        const progress = getUserProgress(label);
        syncFirebaseAndSqlProfile(user, {
          played: stats.played,
          wins: stats.wins,
          totalXp: progress.totalXp,
          level: progress.level,
        }).catch(() => {});

        fetchCloudAchievements(user)
          .then((cloudMap) => {
            const localMap = getUnlockedAchievementsMap(label);
            const merged = mergeAchievementMaps(localMap, cloudMap);
            saveUnlockedAchievementsMap(label, merged);
            setAchievementsVersion((v) => v + 1);
          })
          .catch(() => {});
      } else {
        setCurrentUser(null);
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme !== 'light');
  }, [theme]);

  const handleRecordArcadeScore = useCallback(
    (
      gameId: ArcadeGameId,
      score: number,
      won: boolean,
      meta?: { completedPixelLevel?: number }
    ) => {
      const outcome = recordArcadeGameRun(currentUser, gameId, score, meta);
      setArcadeVersion((v) => v + 1);

      const newStats = {
        played: stats.played + 1,
        wins: won ? stats.wins + 1 : stats.wins,
      };
      setStats(newStats);
      localStorage.setItem('ilyas_game_stats', JSON.stringify(newStats));

      if (score > 0) {
        addXp(currentUser, Math.min(120, Math.max(15, Math.round(score / 25))), false);
        recordLeaderboardScore(currentUser || 'Guest_Player', Math.round(score / 5), won);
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
      }
    },
    [currentUser, firebaseUser, stats, addToast, triggerAchievementProgress]
  );

  const recordGameResult = (won: boolean, gameType = 'tictactoe', score = 0) => {
    handleRecordArcadeScore(gameType as ArcadeGameId, score, won);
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
    try {
      await signOut(auth);
    } catch {
      // ignore signOut failure
    }
    localStorage.removeItem('ilyas_game_user');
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

  const t = translations[lang];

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
          onAuthenticate={(displayName, user) => {
            setCurrentUser(displayName);
            if (user) setFirebaseUser(user);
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
          onOpenAiStudio={() => {
            setAiInitialTab('chat');
            setActiveGameId('aistudio');
          }}
          onOpenAiMusic={() => {
            setAiInitialTab('music');
            setActiveGameId('aistudio');
          }}
          onOpenAuth={() => setShowAuthModalExplicit(true)}
          onGoHome={() => setActiveGameId(null)}
          activeGameId={activeGameId}
          currentUser={currentUser}
          onLogout={handleLogout}
        />
      )}

      {/* Main Content Area */}
      <main className={activeGameId === '3d' ? 'relative z-10' : 'relative z-10 pb-16'}>
        {!activeGameId && (
          <GamePortalHome
            lang={lang}
            theme={theme}
            currentUser={currentUser}
            arcadeVersion={arcadeVersion}
            onSelectGame={(gameId) => setActiveGameId(gameId)}
            onOpenLeaderboard={() => setShowLeaderboardModal(true)}
            onOpenMissions={() => setShowMissionsModal(true)}
            onOpenProfile={() => setShowStatsModal(true)}
          />
        )}

        {activeGameId === 'reflex' && (
          <NeonReflex
            lang={lang}
            theme={theme}
            bestScore={getArcadeProgress(currentUser).highScores.reflex}
            onRecordScore={(score, won) => handleRecordArcadeScore('reflex', score, won)}
          />
        )}

        {activeGameId === 'platformer' && (
          <CyberRunner
            lang={lang}
            theme={theme}
            bestScore={getArcadeProgress(currentUser).highScores.platformer}
            onRecordScore={(score, won) => handleRecordArcadeScore('platformer', score, won)}
          />
        )}

        {activeGameId === 'typing' && (
          <TypingBlitz
            lang={lang}
            theme={theme}
            bestScore={getArcadeProgress(currentUser).highScores.typing}
            onRecordScore={(score, won) => handleRecordArcadeScore('typing', score, won)}
          />
        )}

        {activeGameId === 'memory' && (
          <MemoryMatrix
            lang={lang}
            theme={theme}
            bestScore={getArcadeProgress(currentUser).highScores.memory}
            onRecordScore={(score, won) => handleRecordArcadeScore('memory', score, won)}
          />
        )}

        {activeGameId === 'physics' && (
          <GravitySling
            lang={lang}
            theme={theme}
            bestScore={getArcadeProgress(currentUser).highScores.physics}
            onRecordScore={(score, won) => handleRecordArcadeScore('physics', score, won)}
          />
        )}

        {activeGameId === 'stealth' && (
          <ShadowStealth
            lang={lang}
            theme={theme}
            bestScore={getArcadeProgress(currentUser).highScores.stealth}
            onRecordScore={(score, won) => handleRecordArcadeScore('stealth', score, won)}
          />
        )}

        {activeGameId === 'rhythm' && (
          <BeatPulse
            lang={lang}
            theme={theme}
            bestScore={getArcadeProgress(currentUser).highScores.rhythm}
            onRecordScore={(score, won) => handleRecordArcadeScore('rhythm', score, won)}
          />
        )}

        {activeGameId === 'geography' && (
          <GeographyTrivia
            lang={lang}
            theme={theme}
            bestScore={getArcadeProgress(currentUser).highScores.geography}
            onRecordScore={(score, won) => handleRecordArcadeScore('geography', score, won)}
          />
        )}

        {activeGameId === 'pixelstudio' && (
          <PixelArtStudio
            lang={lang}
            theme={theme}
            currentUser={currentUser}
            bestScore={getArcadeProgress(currentUser).highScores.pixelstudio}
            onRecordScore={(score, won, meta) =>
              handleRecordArcadeScore('pixelstudio', score, won, meta)
            }
          />
        )}

        {activeGameId === 'tictactoe' && (
          <TicTacToe
            lang={lang}
            theme={theme}
            currentUser={currentUser}
            onToast={addToast}
            onShake={triggerScreenShake}
            onGameWin={(winner) => {
              if (winner === 'X') recordGameResult(true, 'tictactoe', 150);
              else if (winner === 'O' || winner === 'draw') recordGameResult(false, 'tictactoe', 25);
            }}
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
            onAchievementProgress={triggerAchievementProgress}
          />
        )}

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
      </main>

      {/* Persistent Global Leaderboard Modal */}
      <LeaderboardModal
        isOpen={showLeaderboardModal}
        onClose={() => setShowLeaderboardModal(false)}
        lang={lang}
        theme={theme}
        currentUser={currentUser}
      />

      {/* Daily Challenges & Missions Modal */}
      <DailyMissionsModal
        isOpen={showMissionsModal}
        onClose={() => setShowMissionsModal(false)}
        lang={lang}
        theme={theme}
        currentUser={currentUser}
      />

      {/* Player Profile & Achievements Modal */}
      <ProfileModal
        isOpen={showStatsModal}
        onClose={() => setShowStatsModal(false)}
        lang={lang}
        theme={theme}
        currentUser={currentUser}
        stats={stats}
        onResetStats={resetStats}
        achievementsVersion={achievementsVersion}
      />

      {/* Global Chat Sidebar */}
      <GlobalChatSidebar
        isOpen={showChat}
        onClose={() => setShowChat(false)}
        lang={lang}
        theme={theme}
        currentUser={currentUser}
        onUpdateUser={(name) => setCurrentUser(name)}
        onOpenAuth={() => setShowAuthModalExplicit(true)}
      />
    </div>
  );
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  totalPoints: number;
  gamesPlayed: number;
  wins: number;
  avatar: string;
  badgeEn: string;
  badgeAr: string;
  lastPlayed: string;
}

const STORAGE_KEY = 'ilyas_global_leaderboard';

const DEFAULT_SEEDED_LEADERBOARD: LeaderboardEntry[] = [
  {
    id: 'user_1',
    name: 'Ilyas_ElBatal',
    totalPoints: 5400,
    gamesPlayed: 28,
    wins: 24,
    avatar: '👑',
    badgeEn: 'Grand Champion',
    badgeAr: 'البطل الأسطوري',
    lastPlayed: '2026-11-29',
  },
  {
    id: 'user_2',
    name: 'Fatima_Atlas',
    totalPoints: 4850,
    gamesPlayed: 25,
    wins: 20,
    avatar: '🦁',
    badgeEn: 'Atlas Lioness',
    badgeAr: 'لبوة الأطلس',
    lastPlayed: '2026-11-29',
  },
  {
    id: 'user_3',
    name: 'Youssef_TriviaKing',
    totalPoints: 4300,
    gamesPlayed: 22,
    wins: 18,
    avatar: '🧠',
    badgeEn: 'Master Scholar',
    badgeAr: 'عالم المعرفة',
    lastPlayed: '2026-11-28',
  },
  {
    id: 'user_4',
    name: 'Amine_Cyber',
    totalPoints: 3950,
    gamesPlayed: 20,
    wins: 16,
    avatar: '⚡',
    badgeEn: 'Lightning Mind',
    badgeAr: 'العقل الخارق',
    lastPlayed: '2026-11-28',
  },
  {
    id: 'user_5',
    name: 'Salma_Mind',
    totalPoints: 3600,
    gamesPlayed: 19,
    wins: 15,
    avatar: '⭐',
    badgeEn: 'Quiz Prodigy',
    badgeAr: 'عبقرية المسابقات',
    lastPlayed: '2026-11-27',
  },
  {
    id: 'user_6',
    name: 'Tariq_Marrakech',
    totalPoints: 3250,
    gamesPlayed: 17,
    wins: 13,
    avatar: '🌴',
    badgeEn: 'Oasis Strategist',
    badgeAr: 'استراتيجي الواحة',
    lastPlayed: '2026-11-27',
  },
  {
    id: 'user_7',
    name: 'Nour_Casablanca',
    totalPoints: 2900,
    gamesPlayed: 16,
    wins: 12,
    avatar: '🌊',
    badgeEn: 'Atlantic Wave',
    badgeAr: 'موجة الأطلسي',
    lastPlayed: '2026-11-26',
  },
  {
    id: 'user_8',
    name: 'Zayd_Phoenix',
    totalPoints: 2550,
    gamesPlayed: 14,
    wins: 10,
    avatar: '🔥',
    badgeEn: 'Flame Victor',
    badgeAr: 'فارس الشعلة',
    lastPlayed: '2026-11-26',
  },
  {
    id: 'user_9',
    name: 'Kenza_Pro',
    totalPoints: 2200,
    gamesPlayed: 12,
    wins: 9,
    avatar: '💎',
    badgeEn: 'Diamond Scholar',
    badgeAr: 'جوهرة الثقافة',
    lastPlayed: '2026-11-25',
  },
  {
    id: 'user_10',
    name: 'Omar_Fez',
    totalPoints: 1850,
    gamesPlayed: 11,
    wins: 8,
    avatar: '📜',
    badgeEn: 'Heritage Keeper',
    badgeAr: 'حارس التراث',
    lastPlayed: '2026-11-25',
  },
];

export const getGlobalLeaderboard = (): LeaderboardEntry[] => {
  if (typeof window === 'undefined') return DEFAULT_SEEDED_LEADERBOARD;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_SEEDED_LEADERBOARD));
      return DEFAULT_SEEDED_LEADERBOARD;
    }
    const parsed: LeaderboardEntry[] = JSON.parse(raw);
    return parsed.sort((a, b) => b.totalPoints - a.totalPoints);
  } catch {
    return DEFAULT_SEEDED_LEADERBOARD;
  }
};

export const recordLeaderboardScore = (
  userName: string,
  pointsScored: number,
  wonGame: boolean
): { updatedList: LeaderboardEntry[]; userRank: number } => {
  if (pointsScored <= 0 && !wonGame) {
    const current = getGlobalLeaderboard();
    const rank = current.findIndex((u) => u.name.toLowerCase() === userName.toLowerCase()) + 1;
    return { updatedList: current, userRank: rank || current.length + 1 };
  }

  const currentList = getGlobalLeaderboard();
  const cleanName = userName.trim() || 'Player_Guest';
  const existingIndex = currentList.findIndex(
    (item) => item.name.toLowerCase() === cleanName.toLowerCase()
  );

  const todayStr = new Date().toISOString().slice(0, 10);

  if (existingIndex !== -1) {
    currentList[existingIndex].totalPoints += pointsScored;
    currentList[existingIndex].gamesPlayed += 1;
    if (wonGame) currentList[existingIndex].wins += 1;
    currentList[existingIndex].lastPlayed = todayStr;
  } else {
    currentList.push({
      id: `user_${Date.now()}`,
      name: cleanName,
      totalPoints: pointsScored,
      gamesPlayed: 1,
      wins: wonGame ? 1 : 0,
      avatar: '🎯',
      badgeEn: 'Contender',
      badgeAr: 'المنافس الصاعد',
      lastPlayed: todayStr,
    });
  }

  // Sort descending by total points
  currentList.sort((a, b) => b.totalPoints - a.totalPoints);

  // Keep top entries persisted
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(currentList));
  } catch {
    // Ignore localStorage storage quota errors
  }

  const rank = currentList.findIndex((u) => u.name.toLowerCase() === cleanName.toLowerCase()) + 1;
  return { updatedList: currentList, userRank: rank };
};

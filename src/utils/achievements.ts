import { addXp } from './missions';

export type AchievementId =
  | 'first_win'
  | 'trivia_master'
  | 'game_enthusiast'
  | 'xo_tactician'
  | 'puzzle_genius'
  | 'high_scorer'
  | 'oasis_explorer'
  | 'ai_innovator';

export type AchievementTier = 'bronze' | 'silver' | 'gold';

export type AchievementIconKey =
  | 'trophy'
  | 'brain'
  | 'gamepad'
  | 'swords'
  | 'puzzle'
  | 'flame'
  | 'compass'
  | 'sparkles';

export interface AchievementCounters {
  played: number;
  wins: number;
  xoWins: number;
  triviaCorrect: number;
  triviaPoints: number;
  puzzlesSolved: number;
  oasisVisited: number;
  aiActions: number;
}

export interface AchievementDefinition {
  id: AchievementId;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  tier: AchievementTier;
  xpReward: number;
  icon: AchievementIconKey;
  target: number;
  metricKey: keyof AchievementCounters;
}

export interface AchievementStatus {
  definition: AchievementDefinition;
  unlocked: boolean;
  unlockedAt: string | null;
  current: number;
  target: number;
  progressPct: number;
}

export const DEFAULT_COUNTERS: AchievementCounters = {
  played: 0,
  wins: 0,
  xoWins: 0,
  triviaCorrect: 0,
  triviaPoints: 0,
  puzzlesSolved: 0,
  oasisVisited: 0,
  aiActions: 0,
};

export const ACHIEVEMENT_DEFINITIONS: AchievementDefinition[] = [
  {
    id: 'first_win',
    titleEn: 'First Win',
    titleAr: 'الفوز الأول',
    descEn: 'Win your very first game in Tactical XO or Jeopardy Trivia.',
    descAr: 'حقق انتصارك الأول في لعبة إكس أو أو مسابقة جيوباردي.',
    tier: 'bronze',
    xpReward: 100,
    icon: 'trophy',
    target: 1,
    metricKey: 'wins',
  },
  {
    id: 'trivia_master',
    titleEn: 'Trivia Master',
    titleAr: 'أستاذ المسابقات',
    descEn: 'Answer 5 trivia questions correctly in Jeopardy.',
    descAr: 'أجب بشكل صحيح على 5 أسئلة في مسابقة جيوباردي.',
    tier: 'gold',
    xpReward: 250,
    icon: 'brain',
    target: 5,
    metricKey: 'triviaCorrect',
  },
  {
    id: 'game_enthusiast',
    titleEn: 'Game Enthusiast',
    titleAr: 'شغوف الألعاب',
    descEn: 'Complete 5 games across the portal.',
    descAr: 'أكمل 5 مباريات عبر بوابة الألعاب.',
    tier: 'silver',
    xpReward: 150,
    icon: 'gamepad',
    target: 5,
    metricKey: 'played',
  },
  {
    id: 'xo_tactician',
    titleEn: 'XO Tactician',
    titleAr: 'محترف إكس أو',
    descEn: 'Win 3 Tactical XO matches against AI or friends.',
    descAr: 'فز في 3 جولات من إكس أو ضد الذكاء الاصطناعي أو الأصدقاء.',
    tier: 'silver',
    xpReward: 200,
    icon: 'swords',
    target: 3,
    metricKey: 'xoWins',
  },
  {
    id: 'puzzle_genius',
    titleEn: 'Puzzle Genius',
    titleAr: 'عبقري الألغاز',
    descEn: 'Solve 3 Word Scramble or Sliding Grid brain puzzles.',
    descAr: 'حل 3 ألغاز من ترتيب الكلمات أو الأرقام المنزلقة.',
    tier: 'silver',
    xpReward: 200,
    icon: 'puzzle',
    target: 3,
    metricKey: 'puzzlesSolved',
  },
  {
    id: 'high_scorer',
    titleEn: 'High Roller',
    titleAr: 'قناص النقاط',
    descEn: 'Accumulate 1,000 total points in Jeopardy Trivia.',
    descAr: 'اجمع 1,000 نقطة إجمالية في مسابقة جيوباردي.',
    tier: 'gold',
    xpReward: 250,
    icon: 'flame',
    target: 1000,
    metricKey: 'triviaPoints',
  },
  {
    id: 'oasis_explorer',
    titleEn: 'Oasis Explorer',
    titleAr: 'مستكشف الواحة',
    descEn: 'Step inside the 3D Oasis Sanctuary.',
    descAr: 'قم بزيارة واحة النصب ثلاثية الأبعاد.',
    tier: 'bronze',
    xpReward: 100,
    icon: 'compass',
    target: 1,
    metricKey: 'oasisVisited',
  },
  {
    id: 'ai_innovator',
    titleEn: 'AI Innovator',
    titleAr: 'مبدع الذكاء الاصطناعي',
    descEn: 'Create or converse inside Ilyas AI Creative Studio.',
    descAr: 'أنشئ محتوى أو تفاعل داخل استوديو الذكاء الاصطناعي.',
    tier: 'bronze',
    xpReward: 120,
    icon: 'sparkles',
    target: 1,
    metricKey: 'aiActions',
  },
];

export function evaluateAchievements(
  counters: AchievementCounters,
  alreadyUnlocked: Record<string, string>,
  nowIso: string = new Date().toISOString()
): {
  statuses: AchievementStatus[];
  newlyUnlocked: AchievementDefinition[];
  updatedUnlockedMap: Record<string, string>;
} {
  const updatedUnlockedMap: Record<string, string> = { ...alreadyUnlocked };
  const newlyUnlocked: AchievementDefinition[] = [];

  const statuses: AchievementStatus[] = ACHIEVEMENT_DEFINITIONS.map((def) => {
    const rawValue = Math.max(0, Number(counters[def.metricKey] || 0));
    const wasUnlocked = Boolean(updatedUnlockedMap[def.id]);
    const meetsCriteria = rawValue >= def.target;
    const isUnlocked = wasUnlocked || meetsCriteria;

    if (meetsCriteria && !wasUnlocked) {
      updatedUnlockedMap[def.id] = nowIso;
      newlyUnlocked.push(def);
    }

    const current = isUnlocked ? def.target : Math.min(def.target, rawValue);
    const progressPct = isUnlocked
      ? 100
      : Math.min(99, Math.round((current / Math.max(1, def.target)) * 100));

    return {
      definition: def,
      unlocked: isUnlocked,
      unlockedAt: updatedUnlockedMap[def.id] ?? null,
      current,
      target: def.target,
      progressPct,
    };
  });

  return { statuses, newlyUnlocked, updatedUnlockedMap };
}

export function mergeAchievementMaps(
  localMap: Record<string, string>,
  cloudMap: Record<string, string>
): Record<string, string> {
  const merged: Record<string, string> = { ...localMap };
  for (const [id, iso] of Object.entries(cloudMap)) {
    if (!merged[id] || (iso && iso < merged[id])) {
      merged[id] = iso;
    }
  }
  return merged;
}

function getStorageKeys(userKey: string | null) {
  const safeKey = userKey || 'guest';
  return {
    countersKey: `ilyas_achievement_counters_${safeKey}`,
    unlockedKey: `ilyas_unlocked_achievements_${safeKey}`,
  };
}

export function getAchievementCounters(userKey: string | null): AchievementCounters {
  if (typeof window === 'undefined') return { ...DEFAULT_COUNTERS };
  const { countersKey } = getStorageKeys(userKey);
  try {
    const raw = localStorage.getItem(countersKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AchievementCounters>;
      return {
        played: Math.max(0, Number(parsed.played || 0)),
        wins: Math.max(0, Number(parsed.wins || 0)),
        xoWins: Math.max(0, Number(parsed.xoWins || 0)),
        triviaCorrect: Math.max(0, Number(parsed.triviaCorrect || 0)),
        triviaPoints: Math.max(0, Number(parsed.triviaPoints || 0)),
        puzzlesSolved: Math.max(0, Number(parsed.puzzlesSolved || 0)),
        oasisVisited: Math.max(0, Number(parsed.oasisVisited || 0)),
        aiActions: Math.max(0, Number(parsed.aiActions || 0)),
      };
    }
  } catch {
    // ignore corrupted localStorage
  }
  return { ...DEFAULT_COUNTERS };
}

export function getUnlockedAchievementsMap(userKey: string | null): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const { unlockedKey } = getStorageKeys(userKey);
  try {
    const raw = localStorage.getItem(unlockedKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, string>;
      if (parsed && typeof parsed === 'object') {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted localStorage
  }
  return {};
}

export function saveUnlockedAchievementsMap(
  userKey: string | null,
  map: Record<string, string>
): void {
  if (typeof window === 'undefined') return;
  const { unlockedKey } = getStorageKeys(userKey);
  try {
    localStorage.setItem(unlockedKey, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function getAchievementStatuses(
  userKey: string | null,
  baseStats?: { played: number; wins: number }
): AchievementStatus[] {
  const counters = getAchievementCounters(userKey);
  if (baseStats) {
    counters.played = Math.max(counters.played, baseStats.played);
    counters.wins = Math.max(counters.wins, baseStats.wins);
  }
  const unlockedMap = getUnlockedAchievementsMap(userKey);
  return evaluateAchievements(counters, unlockedMap).statuses;
}

export function recordAchievementProgress(
  userKey: string | null,
  delta: Partial<AchievementCounters>,
  absoluteMin?: Partial<AchievementCounters>
): {
  statuses: AchievementStatus[];
  newlyUnlocked: AchievementDefinition[];
} {
  const currentCounters = getAchievementCounters(userKey);
  const nextCounters: AchievementCounters = {
    played: Math.max(currentCounters.played + (delta.played || 0), absoluteMin?.played || 0),
    wins: Math.max(currentCounters.wins + (delta.wins || 0), absoluteMin?.wins || 0),
    xoWins: Math.max(currentCounters.xoWins + (delta.xoWins || 0), absoluteMin?.xoWins || 0),
    triviaCorrect: Math.max(
      currentCounters.triviaCorrect + (delta.triviaCorrect || 0),
      absoluteMin?.triviaCorrect || 0
    ),
    triviaPoints: Math.max(
      currentCounters.triviaPoints + (delta.triviaPoints || 0),
      absoluteMin?.triviaPoints || 0
    ),
    puzzlesSolved: Math.max(
      currentCounters.puzzlesSolved + (delta.puzzlesSolved || 0),
      absoluteMin?.puzzlesSolved || 0
    ),
    oasisVisited: Math.max(
      currentCounters.oasisVisited + (delta.oasisVisited || 0),
      absoluteMin?.oasisVisited || 0
    ),
    aiActions: Math.max(
      currentCounters.aiActions + (delta.aiActions || 0),
      absoluteMin?.aiActions || 0
    ),
  };

  if (typeof window !== 'undefined') {
    const { countersKey } = getStorageKeys(userKey);
    try {
      localStorage.setItem(countersKey, JSON.stringify(nextCounters));
    } catch {
      // ignore storage errors
    }
  }

  const prevUnlocked = getUnlockedAchievementsMap(userKey);
  const { statuses, newlyUnlocked, updatedUnlockedMap } = evaluateAchievements(
    nextCounters,
    prevUnlocked
  );

  if (newlyUnlocked.length > 0) {
    saveUnlockedAchievementsMap(userKey, updatedUnlockedMap);
    const totalBonusXp = newlyUnlocked.reduce((sum, badge) => sum + badge.xpReward, 0);
    if (totalBonusXp > 0) {
      addXp(userKey, totalBonusXp, false);
    }
  }

  return { statuses, newlyUnlocked };
}

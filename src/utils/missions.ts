import {
  MAX_XP_LEVEL,
  computeLevelFromXp,
  getProfileLevelTitle,
  getXpThresholdForLevel,
} from './stageProgression';

export interface DailyMission {
  id: string;
  type: 'win_xo' | 'answer_trivia' | 'steal_points' | 'solve_puzzle' | 'voice_challenge' | 'score_high_trivia';
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  target: number;
  current: number;
  xpReward: number;
  completed: boolean;
  claimed: boolean;
  icon: string;
}

export interface UserProgress {
  totalXp: number;
  level: number;
  maxLevel: number;
  isMaxLevel: boolean;
  levelTitleEn: string;
  levelTitleAr: string;
  nextLevelXp: number;
  prevLevelXp: number;
  progressPct: number;
  completedMissionsCount: number;
}

const MISSIONS_POOL: Omit<DailyMission, 'current' | 'completed' | 'claimed'>[] = [
  {
    id: 'm_win_xo',
    type: 'win_xo',
    titleEn: 'Tactical XO Master',
    titleAr: 'سيد إكس أو التكتيكي',
    descEn: 'Win 2 rounds of Tactical XO against AI or friends',
    descAr: 'الفوز في جولتين من لعبة إكس أو ضد الذكاء الاصطناعي أو صديقك',
    target: 2,
    xpReward: 200,
    icon: '⚔️',
  },
  {
    id: 'm_answer_trivia',
    type: 'answer_trivia',
    titleEn: 'Trivia Challenger',
    titleAr: 'متحدي المعرفة',
    descEn: 'Correctly answer 5 questions in Jeopardy Trivia',
    descAr: 'الإجابة بشكل صحيح على 5 أسئلة في مسابقة جيوباردي',
    target: 5,
    xpReward: 250,
    icon: '🧠',
  },
  {
    id: 'm_steal_points',
    type: 'steal_points',
    titleEn: 'Isbiqhum Speed Bandit',
    titleAr: 'قناص إسبقهم السريع',
    descEn: 'Successfully steal points in an Isbiqhum rapid race',
    descAr: 'سرقة نقاط بنجاح في جولة إسبقهم السريعة',
    target: 1,
    xpReward: 180,
    icon: '⚡',
  },
  {
    id: 'm_solve_puzzle',
    type: 'solve_puzzle',
    titleEn: 'Bilingual Mind',
    titleAr: 'العقل ثنائي اللغة',
    descEn: 'Unscramble 2 vocabulary words or solve sliding grid',
    descAr: 'ترتيب كلمتين بنجاح أو تحريك شبكة الأرقام',
    target: 2,
    xpReward: 220,
    icon: '🧩',
  },
  {
    id: 'm_voice_challenge',
    type: 'voice_challenge',
    titleEn: 'Strict Voice Mimic',
    titleAr: 'التقليد الصوتي الدقيق',
    descEn: 'Pass a strict vocal mimicry challenge with high score',
    descAr: 'اجتياز تحدي التقليد الصوتي الدقيق بدرجة عالية',
    target: 1,
    xpReward: 300,
    icon: '🎙️',
  },
  {
    id: 'm_score_high_trivia',
    type: 'score_high_trivia',
    titleEn: 'High Stakes Scholar',
    titleAr: 'مغامر النقاط الكبرى',
    descEn: 'Answer a 400 or 500 point question correctly',
    descAr: 'الإجابة الصحيحة على سؤال بقيمة 400 أو 500 نقطة',
    target: 1,
    xpReward: 260,
    icon: '💎',
  },
];

export function evaluateProfileProgress(xp: number, completedCount: number = 0): UserProgress {
  const snap = computeLevelFromXp(xp, getXpThresholdForLevel, MAX_XP_LEVEL);
  const rankTitle = getProfileLevelTitle(snap.level);

  return {
    totalXp: snap.totalXp,
    level: snap.level,
    maxLevel: MAX_XP_LEVEL,
    isMaxLevel: snap.isMaxLevel,
    levelTitleEn: rankTitle.titleEn,
    levelTitleAr: rankTitle.titleAr,
    prevLevelXp: snap.prevLevelXp,
    nextLevelXp: snap.nextLevelXp,
    progressPct: snap.progressPct,
    completedMissionsCount: completedCount,
  };
}

export const getUserProgress = (userEmail: string | null): UserProgress => {
  const key = `ilyas_user_xp_${userEmail || 'guest'}`;
  let xp = 0;
  let completedCount = 0;
  if (typeof window !== 'undefined') {
    const raw = localStorage.getItem(key);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        xp = parsed.xp || 0;
        completedCount = parsed.completedCount || 0;
      } catch {
        // ignore
      }
    }
  }

  return evaluateProfileProgress(xp, completedCount);
};

export const addXp = (
  userEmail: string | null,
  amount: number,
  incrementMissions: boolean = true
): UserProgress => {
  const key = `ilyas_user_xp_${userEmail || 'guest'}`;
  const current = getUserProgress(userEmail);
  const newXp = Math.max(0, current.totalXp + Math.round(amount));
  if (typeof window !== 'undefined') {
    localStorage.setItem(
      key,
      JSON.stringify({
        xp: newXp,
        completedCount: incrementMissions
          ? current.completedMissionsCount + 1
          : current.completedMissionsCount,
      })
    );
  }
  return getUserProgress(userEmail);
};

export const mergeCloudUserProgress = (
  userEmail: string | null,
  cloudTotalXp: number,
  cloudCompletedCount: number = 0
): UserProgress => {
  const key = `ilyas_user_xp_${userEmail || 'guest'}`;
  const current = getUserProgress(userEmail);
  const safeCloudXp = Math.max(0, Math.round(Number(cloudTotalXp) || 0));
  const safeCloudCompleted = Math.max(0, Math.round(Number(cloudCompletedCount) || 0));
  const mergedXp = Math.max(current.totalXp, safeCloudXp);
  const mergedCompleted = Math.max(current.completedMissionsCount, safeCloudCompleted);

  if (
    typeof window !== 'undefined' &&
    (mergedXp !== current.totalXp || mergedCompleted !== current.completedMissionsCount)
  ) {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          xp: mergedXp,
          completedCount: mergedCompleted,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  return evaluateProfileProgress(mergedXp, mergedCompleted);
};

export const getDailyMissions = (userEmail: string | null): DailyMission[] => {
  if (typeof window === 'undefined') return [];
  const todayStr = new Date().toISOString().slice(0, 10);
  const key = `ilyas_daily_missions_${userEmail || 'guest'}_${todayStr}`;

  const saved = localStorage.getItem(key);
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // regenerate
    }
  }

  // Deterministically pick 3 distinct missions based on today's date string
  let seed = 0;
  for (let i = 0; i < todayStr.length; i++) {
    seed += todayStr.charCodeAt(i);
  }

  const shuffled = [...MISSIONS_POOL].sort((a, b) => {
    const valA = ((a.id.charCodeAt(2) * seed) % 100);
    const valB = ((b.id.charCodeAt(2) * seed) % 100);
    return valA - valB;
  });

  const selected: DailyMission[] = shuffled.slice(0, 3).map((m) => ({
    ...m,
    current: 0,
    completed: false,
    claimed: false,
  }));

  localStorage.setItem(key, JSON.stringify(selected));
  return selected;
};

export const updateMissionProgress = (
  userEmail: string | null,
  type: DailyMission['type'],
  amount: number = 1
): { missions: DailyMission[]; newlyCompletedMission: DailyMission | null } => {
  if (typeof window === 'undefined') return { missions: [], newlyCompletedMission: null };
  const todayStr = new Date().toISOString().slice(0, 10);
  const key = `ilyas_daily_missions_${userEmail || 'guest'}_${todayStr}`;

  const missions = getDailyMissions(userEmail);
  let newlyCompletedMission: DailyMission | null = null;

  const updated = missions.map((m) => {
    if (m.type === type && !m.completed) {
      const nextCount = Math.min(m.target, m.current + amount);
      const isNowDone = nextCount >= m.target;
      if (isNowDone && !m.completed) {
        newlyCompletedMission = { ...m, current: nextCount, completed: true };
      }
      return {
        ...m,
        current: nextCount,
        completed: isNowDone,
      };
    }
    return m;
  });

  localStorage.setItem(key, JSON.stringify(updated));

  // Automatically award XP if completed
  if (newlyCompletedMission) {
    addXp(userEmail, (newlyCompletedMission as DailyMission).xpReward);
  }

  return { missions: updated, newlyCompletedMission };
};

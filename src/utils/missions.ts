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
  levelTitleEn: string;
  levelTitleAr: string;
  nextLevelXp: number;
  prevLevelXp: number;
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

const LEVEL_THRESHOLDS = [
  { level: 1, xp: 0, titleEn: 'Novice Adventurer', titleAr: 'مغامر مبتدئ' },
  { level: 2, xp: 400, titleEn: 'Clever Strategist', titleAr: 'استراتيجي ذكي' },
  { level: 3, xp: 900, titleEn: 'Trivia Champion', titleAr: 'بطل المسابقات' },
  { level: 4, xp: 1600, titleEn: 'Master of Oasis', titleAr: 'سيد الواحة' },
  { level: 5, xp: 2500, titleEn: 'Legend of Ilyas', titleAr: 'أسطورة إلياس' },
  { level: 6, xp: 4000, titleEn: 'Supreme Grandmaster', titleAr: 'الأسطورة الخالدة' },
];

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

  let currentLevel = LEVEL_THRESHOLDS[0];
  let nextLevel = LEVEL_THRESHOLDS[1];

  for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
    if (xp >= LEVEL_THRESHOLDS[i].xp) {
      currentLevel = LEVEL_THRESHOLDS[i];
      nextLevel = LEVEL_THRESHOLDS[i + 1] || { level: currentLevel.level + 1, xp: currentLevel.xp + 2000, titleEn: 'Supreme Legend', titleAr: 'أسطورة لا تُقهر' };
      break;
    }
  }

  return {
    totalXp: xp,
    level: currentLevel.level,
    levelTitleEn: currentLevel.titleEn,
    levelTitleAr: currentLevel.titleAr,
    prevLevelXp: currentLevel.xp,
    nextLevelXp: nextLevel.xp,
    completedMissionsCount: completedCount,
  };
};

export const addXp = (
  userEmail: string | null,
  amount: number,
  incrementMissions: boolean = true
): UserProgress => {
  const key = `ilyas_user_xp_${userEmail || 'guest'}`;
  const current = getUserProgress(userEmail);
  const newXp = current.totalXp + amount;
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

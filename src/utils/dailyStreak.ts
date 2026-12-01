export interface DailyStreakState {
  currentStreak: number;
  longestStreak: number;
  lastLoginDate: string | null;
  lastPlayedDate: string | null;
  lastCompletedStreakDate: string | null;
  lastLoginBonusDate: string | null;
  totalStreakBonusPoints: number;
  historyDates: string[];
}

export const DAILY_LOGIN_BONUS_POINTS = 100;

export function createDefaultDailyStreak(): DailyStreakState {
  return {
    currentStreak: 0,
    longestStreak: 0,
    lastLoginDate: null,
    lastPlayedDate: null,
    lastCompletedStreakDate: null,
    lastLoginBonusDate: null,
    totalStreakBonusPoints: 0,
    historyDates: [],
  };
}

export function getDateKey(date: Date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return getDateKey(dt);
}

export function calculateStreakRewardPoints(streakDay: number): number {
  const clean = Math.max(1, Math.floor(streakDay));
  return Math.min(1250, 150 + clean * 100);
}

export function getEffectiveStreak(state: DailyStreakState, todayKey: string = getDateKey()): number {
  if (!state.lastCompletedStreakDate) return 0;
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  if (state.lastCompletedStreakDate === todayKey || state.lastCompletedStreakDate === yesterdayKey) {
    return state.currentStreak;
  }
  return 0;
}

export function recordDailyLogin(
  state: DailyStreakState,
  todayKey: string = getDateKey()
): {
  nextState: DailyStreakState;
  isNewLoginDay: boolean;
  loginBonusPoints: number;
  streakBroken: boolean;
} {
  const effectiveStreak = getEffectiveStreak(state, todayKey);
  const streakBroken = state.currentStreak > 0 && effectiveStreak === 0;
  const isNewLoginDay = state.lastLoginDate !== todayKey;
  const shouldGiveLoginBonus = state.lastLoginBonusDate !== todayKey;
  const loginBonusPoints = shouldGiveLoginBonus ? DAILY_LOGIN_BONUS_POINTS : 0;

  const nextState: DailyStreakState = {
    ...state,
    currentStreak: effectiveStreak,
    lastLoginDate: todayKey,
    lastLoginBonusDate: shouldGiveLoginBonus ? todayKey : state.lastLoginBonusDate,
    totalStreakBonusPoints: state.totalStreakBonusPoints + loginBonusPoints,
  };

  return {
    nextState,
    isNewLoginDay,
    loginBonusPoints,
    streakBroken,
  };
}

export function recordDailyGamePlay(
  state: DailyStreakState,
  todayKey: string = getDateKey()
): {
  nextState: DailyStreakState;
  streakIncremented: boolean;
  bonusPointsAwarded: number;
  newStreak: number;
} {
  const alreadyCompletedToday = state.lastCompletedStreakDate === todayKey;
  const ensuredLoginDate = state.lastLoginDate || todayKey;

  if (alreadyCompletedToday) {
    return {
      nextState: {
        ...state,
        lastLoginDate: ensuredLoginDate,
        lastPlayedDate: todayKey,
      },
      streakIncremented: false,
      bonusPointsAwarded: 0,
      newStreak: state.currentStreak,
    };
  }

  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  const continuesStreak = state.lastCompletedStreakDate === yesterdayKey;
  const newStreak = continuesStreak ? Math.max(1, state.currentStreak + 1) : 1;
  const longestStreak = Math.max(state.longestStreak, newStreak);
  const bonusPointsAwarded = calculateStreakRewardPoints(newStreak);
  const updatedHistory = Array.from(new Set([...state.historyDates, todayKey])).slice(-14);

  const nextState: DailyStreakState = {
    ...state,
    currentStreak: newStreak,
    longestStreak,
    lastLoginDate: ensuredLoginDate,
    lastPlayedDate: todayKey,
    lastCompletedStreakDate: todayKey,
    totalStreakBonusPoints: state.totalStreakBonusPoints + bonusPointsAwarded,
    historyDates: updatedHistory,
  };

  return {
    nextState,
    streakIncremented: true,
    bonusPointsAwarded,
    newStreak,
  };
}

function getDailyStreakStorageKey(user: string | null): string {
  const sanitized = (user || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `ilyas_daily_streak_${sanitized}`;
}

export function loadDailyStreak(user: string | null): DailyStreakState {
  if (typeof window === 'undefined') return createDefaultDailyStreak();
  try {
    const raw = localStorage.getItem(getDailyStreakStorageKey(user));
    if (!raw) return createDefaultDailyStreak();
    const parsed = JSON.parse(raw) as Partial<DailyStreakState>;
    const defaults = createDefaultDailyStreak();
    return {
      currentStreak:
        typeof parsed.currentStreak === 'number' && parsed.currentStreak >= 0
          ? Math.floor(parsed.currentStreak)
          : defaults.currentStreak,
      longestStreak:
        typeof parsed.longestStreak === 'number' && parsed.longestStreak >= 0
          ? Math.floor(parsed.longestStreak)
          : defaults.longestStreak,
      lastLoginDate: typeof parsed.lastLoginDate === 'string' ? parsed.lastLoginDate : null,
      lastPlayedDate: typeof parsed.lastPlayedDate === 'string' ? parsed.lastPlayedDate : null,
      lastCompletedStreakDate:
        typeof parsed.lastCompletedStreakDate === 'string' ? parsed.lastCompletedStreakDate : null,
      lastLoginBonusDate:
        typeof parsed.lastLoginBonusDate === 'string' ? parsed.lastLoginBonusDate : null,
      totalStreakBonusPoints:
        typeof parsed.totalStreakBonusPoints === 'number' && parsed.totalStreakBonusPoints >= 0
          ? Math.round(parsed.totalStreakBonusPoints)
          : 0,
      historyDates: Array.isArray(parsed.historyDates)
        ? parsed.historyDates.filter((d): d is string => typeof d === 'string').slice(-14)
        : [],
    };
  } catch {
    return createDefaultDailyStreak();
  }
}

export function saveDailyStreak(user: string | null, state: DailyStreakState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getDailyStreakStorageKey(user), JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

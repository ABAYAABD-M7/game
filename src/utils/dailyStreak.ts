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

// --- 7-Day Daily Login Reward Progression ---

export type DayFourCustomFeatureId =
  | 'golden_chat_aura'
  | 'stealth_power_pack'
  | 'coin_boost_stash'
  | 'xp_catalyst_pack';

export interface CustomFeatureOption {
  id: DayFourCustomFeatureId;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  bonusCoins?: number;
  bonusXp?: number;
  bonusShadowShields?: number;
  bonusHints?: number;
}

export const DAY_FOUR_CUSTOM_FEATURES: CustomFeatureOption[] = [
  {
    id: 'stealth_power_pack',
    titleEn: 'Shadow Ops Pack',
    titleAr: 'حزمة عمليات الظل',
    descEn: '+2 Shadow Shields (3s) & +1 Smart Hint',
    descAr: '+2 درع ظل (3 ثوانٍ) و +1 تلميح ذكي',
    bonusShadowShields: 2,
    bonusHints: 1,
  },
  {
    id: 'coin_boost_stash',
    titleEn: 'Royal Coin Stash',
    titleAr: 'خزنة العملات الملكية',
    descEn: '+1,500 Bonus Coins directly to Store Wallet',
    descAr: '+1,500 عملة إضافية مباشرة لمحفظة المتجر',
    bonusCoins: 1500,
  },
  {
    id: 'xp_catalyst_pack',
    titleEn: 'XP Catalyst Boost',
    titleAr: 'مسرّع الخبرة السريع',
    descEn: '+300 Profile XP & +1 Smart Hint',
    descAr: '+300 نقطة خبرة و +1 تلميح ذكي',
    bonusXp: 300,
    bonusHints: 1,
  },
  {
    id: 'golden_chat_aura',
    titleEn: 'Golden Neon Profile Aura',
    titleAr: 'هالة النيون الذهبية للحساب',
    descEn: 'Unlocks Golden Aura badge + 1,000 Bonus Coins',
    descAr: 'يفتح شارة الهالة الذهبية + 1,000 عملة إضافية',
    bonusCoins: 1000,
  },
];

export interface SevenDayRewardTier {
  day: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  coins: number;
  stageSkips: number;
  customFeatureSelectable: boolean;
  vipDays: number;
  xp: number;
}

export const SEVEN_DAY_REWARDS: SevenDayRewardTier[] = [
  {
    day: 1,
    titleEn: 'Day 1 Welcome Coins',
    titleAr: 'اليوم 1: عملات الترحيب',
    descEn: '1,000 Coins',
    descAr: '1,000 عملة',
    coins: 1000,
    stageSkips: 0,
    customFeatureSelectable: false,
    vipDays: 0,
    xp: 0,
  },
  {
    day: 2,
    titleEn: 'Day 2 Stage Jumper',
    titleAr: 'اليوم 2: تخطي المراحل',
    descEn: 'Skip 2 Stages',
    descAr: 'تخطي مرحلتين',
    coins: 0,
    stageSkips: 2,
    customFeatureSelectable: false,
    vipDays: 0,
    xp: 0,
  },
  {
    day: 3,
    titleEn: 'Day 3 Arcade Treasure',
    titleAr: 'اليوم 3: كنز الأركيد',
    descEn: '2,000 Coins',
    descAr: '2,000 عملة',
    coins: 2000,
    stageSkips: 0,
    customFeatureSelectable: false,
    vipDays: 0,
    xp: 0,
  },
  {
    day: 4,
    titleEn: 'Day 4 Custom Feature',
    titleAr: 'اليوم 4: ميزة مخصصة',
    descEn: 'Choose a Custom Feature',
    descAr: 'اختر ميزة مخصصة',
    coins: 0,
    stageSkips: 0,
    customFeatureSelectable: true,
    vipDays: 0,
    xp: 0,
  },
  {
    day: 5,
    titleEn: 'Day 5 Oasis Bounty',
    titleAr: 'اليوم 5: غنيمة الواحة',
    descEn: '3,000 Coins',
    descAr: '3,000 عملة',
    coins: 3000,
    stageSkips: 0,
    customFeatureSelectable: false,
    vipDays: 0,
    xp: 0,
  },
  {
    day: 6,
    titleEn: 'Day 6 Royal Preview',
    titleAr: 'اليوم 6: تجربة VIP الملكية',
    descEn: '1-Day VIP Access',
    descAr: 'دخول VIP ليوم واحد',
    coins: 0,
    stageSkips: 0,
    customFeatureSelectable: false,
    vipDays: 1,
    xp: 0,
  },
  {
    day: 7,
    titleEn: 'Day 7 Grand Jackpot',
    titleAr: 'اليوم 7: الجائزة الكبرى',
    descEn: '5,000 Coins + 3-Day VIP + 500 XP',
    descAr: '5,000 عملة + VIP 3 أيام + 500 XP',
    coins: 5000,
    stageSkips: 0,
    customFeatureSelectable: false,
    vipDays: 3,
    xp: 500,
  },
];

export interface SevenDayRewardState {
  claimedDaysCount: number; // 0..7 in active 7-day cycle
  lastClaimDateKey: string | null;
  selectedCustomFeature: DayFourCustomFeatureId | null;
  totalCyclesCompleted: number;
}

export function createDefaultSevenDayRewardState(): SevenDayRewardState {
  return {
    claimedDaysCount: 0,
    lastClaimDateKey: null,
    selectedCustomFeature: null,
    totalCyclesCompleted: 0,
  };
}

export function getSevenDayStatus(
  state: SevenDayRewardState,
  todayKey: string = getDateKey()
): {
  canClaimToday: boolean;
  nextClaimDay: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  claimedDaysInView: number;
  alreadyClaimedToday: boolean;
} {
  const alreadyClaimedToday = state.lastClaimDateKey === todayKey;
  if (alreadyClaimedToday) {
    const claimed = Math.max(1, Math.min(7, state.claimedDaysCount || 1));
    const nextDay = (claimed >= 7 ? 1 : claimed + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
    return {
      canClaimToday: false,
      nextClaimDay: nextDay,
      claimedDaysInView: claimed,
      alreadyClaimedToday: true,
    };
  }

  // If a full 7-day cycle was completed on a previous date, start fresh at Day 1 today
  const baseClaimed = state.claimedDaysCount >= 7 ? 0 : Math.max(0, state.claimedDaysCount);
  const nextClaimDay = Math.min(7, baseClaimed + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
  return {
    canClaimToday: true,
    nextClaimDay,
    claimedDaysInView: baseClaimed,
    alreadyClaimedToday: false,
  };
}

export function claimSevenDayReward(
  state: SevenDayRewardState,
  todayKey: string = getDateKey(),
  options?: { customFeatureId?: DayFourCustomFeatureId }
): {
  ok: boolean;
  error?: string;
  nextState: SevenDayRewardState;
  claimedDay?: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  reward?: SevenDayRewardTier;
  customFeature?: CustomFeatureOption;
  coinsAwarded: number;
  stageSkipsAwarded: number;
  vipDaysAwarded: number;
  xpAwarded: number;
} {
  const status = getSevenDayStatus(state, todayKey);
  if (!status.canClaimToday) {
    return {
      ok: false,
      error: 'Already claimed today.',
      nextState: state,
      coinsAwarded: 0,
      stageSkipsAwarded: 0,
      vipDaysAwarded: 0,
      xpAwarded: 0,
    };
  }

  const day = status.nextClaimDay;
  const tier = SEVEN_DAY_REWARDS[day - 1];
  let chosenFeature: CustomFeatureOption | undefined;

  if (tier.customFeatureSelectable) {
    const featureId = options?.customFeatureId;
    chosenFeature = DAY_FOUR_CUSTOM_FEATURES.find((f) => f.id === featureId) || DAY_FOUR_CUSTOM_FEATURES[0];
  }

  const coinsAwarded = tier.coins + (chosenFeature?.bonusCoins ?? 0);
  const stageSkipsAwarded = tier.stageSkips;
  const vipDaysAwarded = tier.vipDays;
  const xpAwarded = tier.xp + (chosenFeature?.bonusXp ?? 0);

  const nextState: SevenDayRewardState = {
    claimedDaysCount: day,
    lastClaimDateKey: todayKey,
    selectedCustomFeature: chosenFeature ? chosenFeature.id : (day === 1 ? null : state.selectedCustomFeature),
    totalCyclesCompleted: day === 7 ? state.totalCyclesCompleted + 1 : state.totalCyclesCompleted,
  };

  return {
    ok: true,
    nextState,
    claimedDay: day,
    reward: tier,
    customFeature: chosenFeature,
    coinsAwarded,
    stageSkipsAwarded,
    vipDaysAwarded,
    xpAwarded,
  };
}

function getSevenDayStorageKey(user: string | null): string {
  const sanitized = (user || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `ilyas_seven_day_rewards_${sanitized}`;
}

export function loadSevenDayRewardState(user: string | null): SevenDayRewardState {
  if (typeof window === 'undefined') return createDefaultSevenDayRewardState();
  try {
    const raw = localStorage.getItem(getSevenDayStorageKey(user));
    if (!raw) return createDefaultSevenDayRewardState();
    const parsed = JSON.parse(raw) as Partial<SevenDayRewardState>;
    return {
      claimedDaysCount:
        typeof parsed.claimedDaysCount === 'number' && Number.isFinite(parsed.claimedDaysCount)
          ? Math.max(0, Math.min(7, Math.floor(parsed.claimedDaysCount)))
          : 0,
      lastClaimDateKey: typeof parsed.lastClaimDateKey === 'string' ? parsed.lastClaimDateKey : null,
      selectedCustomFeature:
        typeof parsed.selectedCustomFeature === 'string'
          ? (parsed.selectedCustomFeature as DayFourCustomFeatureId)
          : null,
      totalCyclesCompleted:
        typeof parsed.totalCyclesCompleted === 'number' && Number.isFinite(parsed.totalCyclesCompleted)
          ? Math.max(0, Math.floor(parsed.totalCyclesCompleted))
          : 0,
    };
  } catch {
    return createDefaultSevenDayRewardState();
  }
}

export function saveSevenDayRewardState(user: string | null, state: SevenDayRewardState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getSevenDayStorageKey(user), JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

import { calculateStageRewardPoints } from './stageProgression';

export type DifficultyLevel = 'easy' | 'medium' | 'challenging';

export type PowerUpId =
  | 'hint'
  | 'skip'
  | 'extraTime'
  | 'freezeTime'
  | 'shadowShield'
  | 'turnSteal'
  | 'doublePoints';

export const SHADOW_SHIELD_DURATION_MS = 3000;
export const TURN_STEAL_COST = 5000;
export const TURN_STEAL_MAX_USES_24H = 2;
export const TURN_STEAL_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface PowerUpDefinition {
  id: PowerUpId;
  cost: number;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  badgeEn: string;
  badgeAr: string;
  durationMs?: number;
  dailyLimit?: number;
}

export const POWER_UP_CATALOG: PowerUpDefinition[] = [
  {
    id: 'hint',
    cost: 1000,
    titleEn: 'Smart Hint',
    titleAr: 'تلميح ذكي',
    descEn: 'Eliminates wrong options or reveals a key clue in puzzles & trivia.',
    descAr: 'يحذف خيارات خاطئة أو يكشف دليلاً مهماً في الألغاز والمسابقات.',
    badgeEn: 'Single Use',
    badgeAr: 'استخدام واحد',
  },
  {
    id: 'skip',
    cost: 1250,
    titleEn: 'Question Skip',
    titleAr: 'تخطي السؤال',
    descEn: 'Instantly bypass a tough question or stage while keeping your streak.',
    descAr: 'تجاوز سؤالاً أو مرحلة صعبة فوراً مع الحفاظ على سلسلة انتصاراتك.',
    badgeEn: 'Single Use',
    badgeAr: 'استخدام واحد',
  },
  {
    id: 'extraTime',
    cost: 750,
    titleEn: 'Extra Time (+15s)',
    titleAr: 'وقت إضافي (+15 ثانية)',
    descEn: 'Adds 15 extra seconds to the active round timer immediately.',
    descAr: 'يضيف 15 ثانية إضافية إلى مؤقت الجولة الحالية فوراً.',
    badgeEn: '+15 Seconds',
    badgeAr: '+15 ثانية',
  },
  {
    id: 'freezeTime',
    cost: 750,
    titleEn: 'Time Freeze (10s)',
    titleAr: 'تجميد الوقت (10 ثوانٍ)',
    descEn: 'Pauses countdown clocks and hazards for 10 seconds to let you think.',
    descAr: 'يوقف عداد الوقت والتهديدات لمدة 10 ثوانٍ لتمنحك فرصة للتفكير.',
    badgeEn: '10s Freeze',
    badgeAr: 'تجميد 10ث',
  },
  {
    id: 'shadowShield',
    cost: 1500,
    titleEn: 'Shadow Shield (3s)',
    titleAr: 'درع الظل (3 ثوانٍ)',
    descEn: 'Cloaks you in shadow energy for 3 seconds in Shadow Stealth, blocking all guard detection cones.',
    descAr: 'يمنحك درع ظل خفي لمدة 3 ثوانٍ في لعبة التسلل الخفي يحميك من أعين الحراس.',
    badgeEn: '3s Stealth Shield',
    badgeAr: 'درع 3 ثوانٍ',
    durationMs: SHADOW_SHIELD_DURATION_MS,
  },
  {
    id: 'turnSteal',
    cost: TURN_STEAL_COST,
    titleEn: 'Turn Steal (XO)',
    titleAr: 'سرقة الدور (XO)',
    descEn: "Take over your opponent's turn in XO and place their mark anywhere you choose (Max 2 uses / 24h).",
    descAr: 'استولِ على دور خصمك في لعبة إكس أو وضع علامته في الخانة التي تختارها (حد أقصى مرتين كل 24 ساعة).',
    badgeEn: 'Max 2 / 24h',
    badgeAr: 'حد مرتين / 24س',
    dailyLimit: TURN_STEAL_MAX_USES_24H,
  },
  {
    id: 'doublePoints',
    cost: 2500,
    titleEn: '2x Point Doubler',
    titleAr: 'مضاعفة النقاط (×2)',
    descEn: 'Doubles all points earned across every game for 10 full minutes.',
    descAr: 'يضاعف جميع النقاط المكتسبة في كل الألعاب لمدة 10 دقائق كاملة.',
    badgeEn: '10 Min Boost',
    badgeAr: 'لمدة 10 دقائق',
    durationMs: 10 * 60 * 1000,
  },
];

export interface DifficultyConfig {
  id: DifficultyLevel;
  labelEn: string;
  labelAr: string;
  descEn: string;
  descAr: string;
  speedMultiplier: number;
  timeMultiplier: number;
  scoreMultiplier: number;
  aiSkill: 'easy' | 'medium' | 'hard';
}

export const DIFFICULTY_CONFIGS: Record<DifficultyLevel, DifficultyConfig> = {
  easy: {
    id: 'easy',
    labelEn: 'Easy',
    labelAr: 'سهل',
    descEn: 'Relaxed pace, +35% timer, gentle AI',
    descAr: 'وتيرة مريحة، +35% وقت إضافي، ذكاء اصطناعي لطيف',
    speedMultiplier: 0.78,
    timeMultiplier: 1.35,
    scoreMultiplier: 1.0,
    aiSkill: 'easy',
  },
  medium: {
    id: 'medium',
    labelEn: 'Medium',
    labelAr: 'متوسط',
    descEn: 'Balanced arcade challenge & standard pace',
    descAr: 'تحدي أركيد متوازن وسرعة قياسية',
    speedMultiplier: 1.0,
    timeMultiplier: 1.0,
    scoreMultiplier: 1.25,
    aiSkill: 'medium',
  },
  challenging: {
    id: 'challenging',
    labelEn: 'Challenging',
    labelAr: 'صعب',
    descEn: 'High speed, -25% timer, 1.75x score bonus',
    descAr: 'سرعة عالية، وقت أقل بـ 25%، ومكافأة نقاط ×1.75',
    speedMultiplier: 1.32,
    timeMultiplier: 0.75,
    scoreMultiplier: 1.75,
    aiSkill: 'hard',
  },
};

export interface PlayerStoreInventory {
  hint: number;
  skip: number;
  extraTime: number;
  freezeTime: number;
  shadowShield: number;
  turnSteal: number;
}

export interface PlayerStoreState {
  walletPoints: number;
  inventory: PlayerStoreInventory;
  doublePointsExpiresAt: number; // epoch ms, 0 if inactive
  turnStealUsageTimestamps: number[]; // epoch ms of Turn Steal activations in rolling 24h cycle
  vipExpiresAt: number; // epoch ms from daily rewards or perks, 0 if inactive
  stageSkips: number; // banked stage skips (e.g., from Day 2 daily reward)
  unlockedCustomFeatures: string[]; // perks unlocked via Day 4 custom feature selection
  difficulty: DifficultyLevel;
  updatedAt: string;
}

export const DEFAULT_STARTER_POINTS = 3500;

export function createDefaultStoreState(): PlayerStoreState {
  return {
    walletPoints: DEFAULT_STARTER_POINTS,
    inventory: {
      hint: 1,
      skip: 0,
      extraTime: 1,
      freezeTime: 0,
      shadowShield: 1,
      turnSteal: 0,
    },
    doublePointsExpiresAt: 0,
    turnStealUsageTimestamps: [],
    vipExpiresAt: 0,
    stageSkips: 0,
    unlockedCustomFeatures: [],
    difficulty: 'medium',
    updatedAt: new Date(0).toISOString(),
  };
}

export function getDoublePointsRemainingMs(state: PlayerStoreState, nowMs: number = Date.now()): number {
  if (!state.doublePointsExpiresAt || state.doublePointsExpiresAt <= nowMs) {
    return 0;
  }
  return state.doublePointsExpiresAt - nowMs;
}

export function getScoreMultiplier(state: PlayerStoreState, nowMs: number = Date.now()): number {
  return getDoublePointsRemainingMs(state, nowMs) > 0 ? 2 : 1;
}

export function getActiveTurnStealTimestamps(
  state: PlayerStoreState,
  nowMs: number = Date.now()
): number[] {
  const cutoff = nowMs - TURN_STEAL_WINDOW_MS;
  return (state.turnStealUsageTimestamps || [])
    .filter((ts) => typeof ts === 'number' && Number.isFinite(ts) && ts > cutoff && ts <= nowMs + 60_000)
    .sort((a, b) => a - b);
}

export function getTurnStealRemainingUses(
  state: PlayerStoreState,
  nowMs: number = Date.now()
): number {
  const usedCount = getActiveTurnStealTimestamps(state, nowMs).length;
  return Math.max(0, TURN_STEAL_MAX_USES_24H - usedCount);
}

export function getTurnStealNextResetMs(
  state: PlayerStoreState,
  nowMs: number = Date.now()
): number {
  const active = getActiveTurnStealTimestamps(state, nowMs);
  if (active.length < TURN_STEAL_MAX_USES_24H) return 0;
  const oldestActive = active[0];
  return Math.max(0, oldestActive + TURN_STEAL_WINDOW_MS - nowMs);
}

export function getVipRemainingMs(state: PlayerStoreState, nowMs: number = Date.now()): number {
  if (!state.vipExpiresAt || state.vipExpiresAt <= nowMs) return 0;
  return state.vipExpiresAt - nowMs;
}

export function hasTimedVipAccess(state: PlayerStoreState, nowMs: number = Date.now()): boolean {
  return getVipRemainingMs(state, nowMs) > 0;
}

export function purchasePowerUp(
  state: PlayerStoreState,
  itemId: PowerUpId,
  nowMs: number = Date.now()
): { ok: boolean; nextState: PlayerStoreState; error?: string } {
  const def = POWER_UP_CATALOG.find((item) => item.id === itemId);
  if (!def) {
    return { ok: false, nextState: state, error: 'Unknown store item.' };
  }
  if (state.walletPoints < def.cost) {
    return { ok: false, nextState: state, error: 'Insufficient points.' };
  }

  const nextBalance = state.walletPoints - def.cost;
  if (itemId === 'doublePoints') {
    const baseTime = Math.max(nowMs, state.doublePointsExpiresAt || 0);
    const nextExpiresAt = baseTime + (def.durationMs ?? 10 * 60 * 1000);
    return {
      ok: true,
      nextState: {
        ...state,
        walletPoints: nextBalance,
        doublePointsExpiresAt: nextExpiresAt,
        updatedAt: new Date(nowMs).toISOString(),
      },
    };
  }

  return {
    ok: true,
    nextState: {
      ...state,
      walletPoints: nextBalance,
      inventory: {
        ...state.inventory,
        [itemId]: (state.inventory[itemId] || 0) + 1,
      },
      updatedAt: new Date(nowMs).toISOString(),
    },
  };
}

export function consumePowerUp(
  state: PlayerStoreState,
  itemId: Exclude<PowerUpId, 'doublePoints'>,
  nowMs: number = Date.now()
): { ok: boolean; nextState: PlayerStoreState; reason?: 'no_inventory' | 'daily_limit' } {
  const currentCount = state.inventory[itemId] || 0;
  if (currentCount <= 0) {
    return { ok: false, nextState: state, reason: 'no_inventory' };
  }

  if (itemId === 'turnSteal') {
    const activeTimestamps = getActiveTurnStealTimestamps(state, nowMs);
    if (activeTimestamps.length >= TURN_STEAL_MAX_USES_24H) {
      return { ok: false, nextState: state, reason: 'daily_limit' };
    }
    return {
      ok: true,
      nextState: {
        ...state,
        inventory: {
          ...state.inventory,
          turnSteal: currentCount - 1,
        },
        turnStealUsageTimestamps: [...activeTimestamps, nowMs],
        updatedAt: new Date(nowMs).toISOString(),
      },
    };
  }

  return {
    ok: true,
    nextState: {
      ...state,
      inventory: {
        ...state.inventory,
        [itemId]: currentCount - 1,
      },
      updatedAt: new Date(nowMs).toISOString(),
    },
  };
}

export function earnStorePoints(
  state: PlayerStoreState,
  basePoints: number,
  nowMs: number = Date.now()
): { nextState: PlayerStoreState; earned: number; multiplier: number } {
  const cleanBase = Math.max(0, Math.round(Number.isFinite(basePoints) ? basePoints : 0));
  const multiplier = getScoreMultiplier(state, nowMs);
  const diffMult = DIFFICULTY_CONFIGS[state.difficulty]?.scoreMultiplier ?? 1;
  const earned = Math.round(cleanBase * multiplier * diffMult);
  return {
    earned,
    multiplier,
    nextState: {
      ...state,
      walletPoints: state.walletPoints + earned,
      updatedAt: new Date(nowMs).toISOString(),
    },
  };
}

export function earnStageStorePoints(
  state: PlayerStoreState,
  stageLevel: number,
  won: boolean,
  nowMs: number = Date.now()
): { nextState: PlayerStoreState; earned: number; multiplier: number } {
  const multiplier = getScoreMultiplier(state, nowMs);
  if (!won) {
    return { nextState: state, earned: 0, multiplier };
  }
  const earned = calculateStageRewardPoints(stageLevel, multiplier);
  return {
    earned,
    multiplier,
    nextState: {
      ...state,
      walletPoints: state.walletPoints + earned,
      updatedAt: new Date(nowMs).toISOString(),
    },
  };
}

// --- Storage Helpers ---

function getStoreStorageKey(user: string | null): string {
  const sanitized = (user || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `ilyas_store_state_${sanitized}`;
}

export function loadStoreState(user: string | null): PlayerStoreState {
  if (typeof window === 'undefined') return createDefaultStoreState();
  try {
    const raw = localStorage.getItem(getStoreStorageKey(user));
    if (!raw) return createDefaultStoreState();
    const parsed = JSON.parse(raw) as Partial<PlayerStoreState>;
    const defaults = createDefaultStoreState();
    const validDiff: DifficultyLevel =
      parsed.difficulty === 'easy' || parsed.difficulty === 'medium' || parsed.difficulty === 'challenging'
        ? parsed.difficulty
        : 'medium';
    return {
      walletPoints:
        typeof parsed.walletPoints === 'number' && Number.isFinite(parsed.walletPoints) && parsed.walletPoints >= 0
          ? Math.round(parsed.walletPoints)
          : defaults.walletPoints,
      inventory: {
        hint: Math.max(0, Math.round(parsed.inventory?.hint ?? defaults.inventory.hint)),
        skip: Math.max(0, Math.round(parsed.inventory?.skip ?? defaults.inventory.skip)),
        extraTime: Math.max(0, Math.round(parsed.inventory?.extraTime ?? defaults.inventory.extraTime)),
        freezeTime: Math.max(0, Math.round(parsed.inventory?.freezeTime ?? defaults.inventory.freezeTime)),
        shadowShield: Math.max(0, Math.round(parsed.inventory?.shadowShield ?? defaults.inventory.shadowShield)),
        turnSteal: Math.max(0, Math.round(parsed.inventory?.turnSteal ?? defaults.inventory.turnSteal)),
      },
      doublePointsExpiresAt:
        typeof parsed.doublePointsExpiresAt === 'number' && Number.isFinite(parsed.doublePointsExpiresAt)
          ? parsed.doublePointsExpiresAt
          : 0,
      turnStealUsageTimestamps: Array.isArray(parsed.turnStealUsageTimestamps)
        ? parsed.turnStealUsageTimestamps.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
        : [],
      vipExpiresAt:
        typeof parsed.vipExpiresAt === 'number' && Number.isFinite(parsed.vipExpiresAt)
          ? parsed.vipExpiresAt
          : 0,
      stageSkips:
        typeof parsed.stageSkips === 'number' && Number.isFinite(parsed.stageSkips) && parsed.stageSkips >= 0
          ? Math.floor(parsed.stageSkips)
          : 0,
      unlockedCustomFeatures: Array.isArray(parsed.unlockedCustomFeatures)
        ? parsed.unlockedCustomFeatures.filter((id): id is string => typeof id === 'string')
        : [],
      difficulty: validDiff,
      updatedAt: parsed.updatedAt || defaults.updatedAt,
    };
  } catch {
    return createDefaultStoreState();
  }
}

export function saveStoreState(user: string | null, state: PlayerStoreState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getStoreStorageKey(user), JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

// --- Daily Maintenance Window (01:00 AM UTC for 5 minutes) ---

export const MAINTENANCE_UTC_HOUR = 1;
export const MAINTENANCE_DURATION_MINUTES = 5;

export interface MaintenanceStatus {
  isLocked: boolean;
  remainingLockSeconds: number;
  msUntilNext: number;
  nextWindowUtcIso: string;
}

export function isMaintenanceWindow(now: Date = new Date()): boolean {
  const hour = now.getUTCHours();
  const minute = now.getUTCMinutes();
  return hour === MAINTENANCE_UTC_HOUR && minute >= 0 && minute < MAINTENANCE_DURATION_MINUTES;
}

export function getMaintenanceStatus(now: Date = new Date()): MaintenanceStatus {
  const locked = isMaintenanceWindow(now);
  const utcMinutes = now.getUTCMinutes();
  const utcSeconds = now.getUTCSeconds();

  let remainingLockSeconds = 0;
  if (locked) {
    const elapsedSeconds = utcMinutes * 60 + utcSeconds;
    remainingLockSeconds = Math.max(0, MAINTENANCE_DURATION_MINUTES * 60 - elapsedSeconds);
  }

  const nextStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), MAINTENANCE_UTC_HOUR, 0, 0, 0)
  );
  if (now.getTime() >= nextStart.getTime()) {
    nextStart.setUTCDate(nextStart.getUTCDate() + 1);
  }

  return {
    isLocked: locked,
    remainingLockSeconds,
    msUntilNext: Math.max(0, nextStart.getTime() - now.getTime()),
    nextWindowUtcIso: nextStart.toISOString(),
  };
}

export function formatCountdownMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatCountdownHhMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// --- Network, Regional Servers (EU / ME) & Ping Quality Classifier ---

export type NetworkQuality = 'excellent' | 'good' | 'fair' | 'offline';
export type ServerRegionId = 'eu' | 'me';

export interface ServerRegionDefinition {
  id: ServerRegionId;
  code: 'EU' | 'ME';
  nameEn: string;
  nameAr: string;
  locationEn: string;
  locationAr: string;
}

export const SERVER_REGIONS: Record<ServerRegionId, ServerRegionDefinition> = {
  eu: {
    id: 'eu',
    code: 'EU',
    nameEn: 'Europe Server',
    nameAr: 'السيرفر الأوروبي',
    locationEn: 'London / Frankfurt (EU-West)',
    locationAr: 'لندن / فرانكفورت (EU)',
  },
  me: {
    id: 'me',
    code: 'ME',
    nameEn: 'Middle East Server',
    nameAr: 'سيرفر الشرق الأوسط',
    locationEn: 'Riyadh / Dubai (ME-Central)',
    locationAr: 'الرياض / دبي (ME)',
  },
};

export interface RegionalServerStatus extends ServerRegionDefinition {
  isOnline: boolean;
  pingMs: number | null;
  quality: NetworkQuality;
}

export function normalizeServerRegion(raw?: string | null): ServerRegionId {
  return raw === 'me' ? 'me' : 'eu';
}

export function classifyPingQuality(pingMs: number | null, isOnline: boolean): NetworkQuality {
  if (!isOnline || pingMs === null) return 'offline';
  if (pingMs <= 80) return 'excellent';
  if (pingMs <= 180) return 'good';
  return 'fair';
}

export interface GamePowerUpProps {
  difficulty?: DifficultyLevel;
  scoreMultiplier?: number;
  isTimeFrozen?: boolean;
  hintTick?: number;
  skipTick?: number;
  extraTimeTick?: number;
  shadowShieldTick?: number;
  shadowShieldOwned?: number;
  onActivateShadowShield?: () => void;
  turnStealOwned?: number;
  turnStealRemainingToday?: number;
  turnStealResetMs?: number;
  onExecuteTurnSteal?: () => { ok: boolean; reason?: 'no_inventory' | 'daily_limit' };
  onOpenStore?: () => void;
  onShake?: () => void;
  network?: {
    isOnline: boolean;
    pingMs: number | null;
    quality: NetworkQuality;
    selectedRegion?: ServerRegionId;
    onSelectRegion?: (region: ServerRegionId) => void;
    servers?: Record<ServerRegionId, RegionalServerStatus>;
    refreshPing: () => void;
  };
  currentLevel?: number;
  unlockedLevel?: number;
  onSelectStage?: (level: number) => void;
}

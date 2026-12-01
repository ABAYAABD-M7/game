export const MAX_GAME_LEVEL = 100;
export const MAX_XP_LEVEL = 100;
export const EARLY_STAGE_MAX_LEVEL = 25;
export const EARLY_STAGE_POINTS = 25;
export const HARD_STAGE_POINTS = 50;

export type StageTier = 'easy' | 'challenging';

export interface StageDifficultyParams {
  level: number;
  tier: StageTier;
  basePoints: number;
  progressT: number; // 0.0 at level 1 -> 1.0 at level 100
  speedScale: number;
  timePressureScale: number;
  goalScale: number;
}

export interface XpLevelSnapshot {
  level: number;
  totalXp: number;
  prevLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
  isMaxLevel: boolean;
}

export function clampStageLevel(level: number): number {
  if (!Number.isFinite(level)) return 1;
  return Math.max(1, Math.min(MAX_GAME_LEVEL, Math.floor(level)));
}

export function clampXpLevel(level: number): number {
  if (!Number.isFinite(level)) return 1;
  return Math.max(1, Math.min(MAX_XP_LEVEL, Math.floor(level)));
}

export function getStageTier(level: number): StageTier {
  const clamped = clampStageLevel(level);
  return clamped <= EARLY_STAGE_MAX_LEVEL ? 'easy' : 'challenging';
}

export function getStageBasePoints(level: number): number {
  const clamped = clampStageLevel(level);
  return clamped <= EARLY_STAGE_MAX_LEVEL ? EARLY_STAGE_POINTS : HARD_STAGE_POINTS;
}

export function calculateStageRewardPoints(level: number, storeMultiplier: number = 1): number {
  const base = getStageBasePoints(level);
  const mult = storeMultiplier >= 2 ? 2 : 1;
  return base * mult;
}

export function canAccessStage(unlockedLevel: number, targetLevel: number): boolean {
  if (!Number.isInteger(targetLevel)) return false;
  if (targetLevel < 1 || targetLevel > MAX_GAME_LEVEL) return false;
  const clampedUnlocked = clampStageLevel(unlockedLevel);
  return targetLevel <= clampedUnlocked;
}

export function getNextUnlockedLevel(
  currentUnlockedLevel: number,
  completedStageLevel: number,
  won: boolean
): number {
  const unlocked = clampStageLevel(currentUnlockedLevel);
  const played = clampStageLevel(completedStageLevel);
  if (!won) return unlocked;
  if (played > unlocked) return unlocked;
  return Math.min(MAX_GAME_LEVEL, Math.max(unlocked, played + 1));
}

export function getStageDifficultyParams(level: number): StageDifficultyParams {
  const clamped = clampStageLevel(level);
  const progressT = (clamped - 1) / (MAX_GAME_LEVEL - 1);
  // Subtle steepening after level 25 so higher stages feel noticeably tougher
  const tierBoost = clamped > EARLY_STAGE_MAX_LEVEL ? 0.14 : 0;

  return {
    level: clamped,
    tier: getStageTier(clamped),
    basePoints: getStageBasePoints(clamped),
    progressT,
    speedScale: Number((0.85 + progressT * 1.15 + tierBoost).toFixed(3)),
    timePressureScale: Number(Math.max(0.5, 1.18 - progressT * 0.56 - tierBoost * 0.35).toFixed(3)),
    goalScale: Number((1 + progressT * 1.85 + tierBoost * 0.5).toFixed(3)),
  };
}

/** Total Profile XP required to reach a given profile level (1..100). */
export function getXpThresholdForLevel(level: number): number {
  const lv = clampXpLevel(level);
  if (lv <= 1) return 0;
  const d = lv - 1;
  return Math.round(80 * d + 10 * d * d);
}

/** Total Private Game XP required to reach a given private game XP level (1..100). */
export function getGameXpThresholdForLevel(level: number): number {
  const lv = clampXpLevel(level);
  if (lv <= 1) return 0;
  const d = lv - 1;
  return Math.round(50 * d + 6 * d * d);
}

export function computeLevelFromXp(
  rawXp: number,
  thresholdFn: (level: number) => number = getXpThresholdForLevel,
  maxLevel: number = MAX_XP_LEVEL
): XpLevelSnapshot {
  const totalXp = Math.max(0, Math.round(Number.isFinite(rawXp) ? rawXp : 0));
  let matchedLevel = 1;
  for (let lv = maxLevel; lv >= 1; lv--) {
    if (totalXp >= thresholdFn(lv)) {
      matchedLevel = lv;
      break;
    }
  }

  const isMaxLevel = matchedLevel >= maxLevel;
  const prevLevelXp = thresholdFn(matchedLevel);
  const nextLevelXp = isMaxLevel ? prevLevelXp : thresholdFn(matchedLevel + 1);
  const span = Math.max(1, nextLevelXp - prevLevelXp);
  const progressPct = isMaxLevel
    ? 100
    : Math.min(100, Math.max(0, Math.round(((totalXp - prevLevelXp) / span) * 100)));

  return {
    level: matchedLevel,
    totalXp,
    prevLevelXp,
    nextLevelXp,
    progressPct,
    isMaxLevel,
  };
}

export function calculateGameXpEarned(won: boolean, stageLevel: number, score: number): number {
  const lv = clampStageLevel(stageLevel);
  const safeScore = Math.max(0, Math.round(Number.isFinite(score) ? score : 0));
  if (won) {
    return 60 + Math.min(100, lv) + Math.min(40, Math.floor(safeScore / 10));
  }
  return 18 + Math.min(25, Math.floor(safeScore / 20));
}

const PROFILE_RANK_TIERS: Array<{ maxLevel: number; titleEn: string; titleAr: string }> = [
  { maxLevel: 10, titleEn: 'Novice Adventurer', titleAr: 'مغامر مبتدئ' },
  { maxLevel: 20, titleEn: 'Oasis Explorer', titleAr: 'مستكشف الواحة' },
  { maxLevel: 30, titleEn: 'Neon Challenger', titleAr: 'متحدي النيون' },
  { maxLevel: 40, titleEn: 'Clever Strategist', titleAr: 'استراتيجي ذكي' },
  { maxLevel: 50, titleEn: 'Horizon Tactician', titleAr: 'تكتيكي الأفق' },
  { maxLevel: 60, titleEn: 'Mirage Vanguard', titleAr: 'طليعة السراب' },
  { maxLevel: 70, titleEn: 'Cyber Master', titleAr: 'سيد السايبر' },
  { maxLevel: 80, titleEn: 'Atlas Grandmaster', titleAr: 'أستاذ الأطلس الأعظم' },
  { maxLevel: 90, titleEn: 'Sovereign Guardian', titleAr: 'حارس السيادة' },
  { maxLevel: 100, titleEn: 'Eternal Oasis Legend', titleAr: 'أسطورة الواحة الخالدة' },
];

export function getProfileLevelTitle(level: number): { titleEn: string; titleAr: string } {
  const lv = clampXpLevel(level);
  for (const tier of PROFILE_RANK_TIERS) {
    if (lv <= tier.maxLevel) {
      return { titleEn: tier.titleEn, titleAr: tier.titleAr };
    }
  }
  return PROFILE_RANK_TIERS[PROFILE_RANK_TIERS.length - 1];
}

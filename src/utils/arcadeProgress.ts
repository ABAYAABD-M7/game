export type ArcadeGameId =
  | 'reflex'
  | 'puzzles'
  | 'platformer'
  | 'typing'
  | 'memory'
  | 'tictactoe'
  | 'physics'
  | 'stealth'
  | 'rhythm'
  | 'geography'
  | 'pixelstudio'
  | 'trivia';

export type ArcadeCategoryGroup = 'action' | 'brain' | 'strategy' | 'creative';

export interface ArcadeGameMeta {
  id: ArcadeGameId;
  categoryGroup: ArcadeCategoryGroup;
  accentColor: 'amber' | 'cyan' | 'emerald' | 'violet' | 'rose' | 'orange';
  scoreUnitEn: string;
  scoreUnitAr: string;
}

export const ARCADE_GAMES_META: ArcadeGameMeta[] = [
  { id: 'reflex', categoryGroup: 'action', accentColor: 'cyan', scoreUnitEn: 'pts', scoreUnitAr: 'نقطة' },
  { id: 'platformer', categoryGroup: 'action', accentColor: 'emerald', scoreUnitEn: 'pts', scoreUnitAr: 'نقطة' },
  { id: 'rhythm', categoryGroup: 'action', accentColor: 'rose', scoreUnitEn: 'pts', scoreUnitAr: 'نقطة' },
  { id: 'stealth', categoryGroup: 'action', accentColor: 'violet', scoreUnitEn: 'pts', scoreUnitAr: 'نقطة' },
  { id: 'typing', categoryGroup: 'brain', accentColor: 'cyan', scoreUnitEn: 'pts', scoreUnitAr: 'نقطة' },
  { id: 'memory', categoryGroup: 'brain', accentColor: 'amber', scoreUnitEn: 'pts', scoreUnitAr: 'نقطة' },
  { id: 'puzzles', categoryGroup: 'brain', accentColor: 'cyan', scoreUnitEn: 'pts', scoreUnitAr: 'نقطة' },
  { id: 'physics', categoryGroup: 'brain', accentColor: 'orange', scoreUnitEn: 'pts', scoreUnitAr: 'نقطة' },
  { id: 'tictactoe', categoryGroup: 'strategy', accentColor: 'amber', scoreUnitEn: 'pts', scoreUnitAr: 'نقطة' },
  { id: 'geography', categoryGroup: 'strategy', accentColor: 'emerald', scoreUnitEn: 'pts', scoreUnitAr: 'نقطة' },
  { id: 'trivia', categoryGroup: 'strategy', accentColor: 'orange', scoreUnitEn: 'pts', scoreUnitAr: 'نقطة' },
  { id: 'pixelstudio', categoryGroup: 'creative', accentColor: 'violet', scoreUnitEn: 'pts', scoreUnitAr: 'نقطة' },
];

export interface ArcadeRankInfo {
  id: string;
  titleEn: string;
  titleAr: string;
  minScore: number;
  nextThreshold: number | null;
}

export const ARCADE_RANKS: ArcadeRankInfo[] = [
  { id: 'rookie', titleEn: 'Oasis Rookie', titleAr: 'مبتدئ الواحة', minScore: 0, nextThreshold: 1500 },
  { id: 'challenger', titleEn: 'Neon Challenger', titleAr: 'متحدي النيون', minScore: 1500, nextThreshold: 5000 },
  { id: 'tactician', titleEn: 'Cyber Tactician', titleAr: 'تكتيكي سيبراني', minScore: 5000, nextThreshold: 12000 },
  { id: 'master', titleEn: 'Arcade Master', titleAr: 'سيد الأركيد', minScore: 12000, nextThreshold: 25000 },
  { id: 'legend', titleEn: 'Sovereign Legend', titleAr: 'أسطورة البوابة', minScore: 25000, nextThreshold: null },
];

export interface ArcadeProgressState {
  highScores: Record<ArcadeGameId, number>;
  playCounts: Record<ArcadeGameId, number>;
  pixelCompletedLevels: number[];
  pixelArtDrafts: Record<number, number[][]>;
  lastPlayedGameId: ArcadeGameId | null;
  updatedAt: string;
}

function createEmptyScores(): Record<ArcadeGameId, number> {
  return {
    reflex: 0,
    puzzles: 0,
    platformer: 0,
    typing: 0,
    memory: 0,
    tictactoe: 0,
    physics: 0,
    stealth: 0,
    rhythm: 0,
    geography: 0,
    pixelstudio: 0,
    trivia: 0,
  };
}

export function createDefaultArcadeProgress(): ArcadeProgressState {
  return {
    highScores: createEmptyScores(),
    playCounts: createEmptyScores(),
    pixelCompletedLevels: [],
    pixelArtDrafts: {},
    lastPlayedGameId: null,
    updatedAt: new Date(0).toISOString(),
  };
}

export function computeTotalArcadeScore(highScores: Record<ArcadeGameId, number>): number {
  return Object.values(highScores).reduce((sum, val) => sum + (Number.isFinite(val) ? Math.max(0, Math.round(val)) : 0), 0);
}

export function computeGamesPlayedCount(highScores: Record<ArcadeGameId, number>): number {
  return Object.values(highScores).filter((score) => score > 0).length;
}

export function computeArcadeRank(totalScore: number): ArcadeRankInfo {
  let matched = ARCADE_RANKS[0];
  for (const rank of ARCADE_RANKS) {
    if (totalScore >= rank.minScore) {
      matched = rank;
    }
  }
  return matched;
}

export function mergeHighScoreUpdate(
  state: ArcadeProgressState,
  gameId: ArcadeGameId,
  rawScore: number,
  options?: { completedPixelLevel?: number }
): {
  nextState: ArcadeProgressState;
  isNewHighScore: boolean;
  previousBest: number;
  newBest: number;
  totalArcadeScore: number;
} {
  const cleanScore = Math.max(0, Math.round(Number.isFinite(rawScore) ? rawScore : 0));
  const previousBest = state.highScores[gameId] || 0;
  const isNewHighScore = cleanScore > previousBest;
  const newBest = Math.max(previousBest, cleanScore);

  const nextCompleted =
    typeof options?.completedPixelLevel === 'number' &&
    !state.pixelCompletedLevels.includes(options.completedPixelLevel)
      ? [...state.pixelCompletedLevels, options.completedPixelLevel].sort((a, b) => a - b)
      : state.pixelCompletedLevels;

  const nextHighScores: Record<ArcadeGameId, number> = {
    ...state.highScores,
    [gameId]: newBest,
  };

  const nextPlayCounts: Record<ArcadeGameId, number> = {
    ...state.playCounts,
    [gameId]: (state.playCounts[gameId] || 0) + 1,
  };

  const nextState: ArcadeProgressState = {
    ...state,
    highScores: nextHighScores,
    playCounts: nextPlayCounts,
    pixelCompletedLevels: nextCompleted,
    lastPlayedGameId: gameId,
    updatedAt: new Date().toISOString(),
  };

  return {
    nextState,
    isNewHighScore,
    previousBest,
    newBest,
    totalArcadeScore: computeTotalArcadeScore(nextHighScores),
  };
}

function getStorageKey(user: string | null): string {
  const sanitized = (user || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `ilyas_arcade_progress_${sanitized}`;
}

export function getArcadeProgress(user: string | null): ArcadeProgressState {
  if (typeof window === 'undefined') return createDefaultArcadeProgress();
  try {
    const raw = localStorage.getItem(getStorageKey(user));
    if (!raw) return createDefaultArcadeProgress();
    const parsed = JSON.parse(raw) as Partial<ArcadeProgressState>;
    const defaults = createDefaultArcadeProgress();
    return {
      highScores: { ...defaults.highScores, ...(parsed.highScores || {}) },
      playCounts: { ...defaults.playCounts, ...(parsed.playCounts || {}) },
      pixelCompletedLevels: Array.isArray(parsed.pixelCompletedLevels)
        ? parsed.pixelCompletedLevels.filter((n) => Number.isInteger(n) && n >= 1 && n <= 20)
        : [],
      pixelArtDrafts: parsed.pixelArtDrafts && typeof parsed.pixelArtDrafts === 'object' ? parsed.pixelArtDrafts : {},
      lastPlayedGameId: parsed.lastPlayedGameId || null,
      updatedAt: parsed.updatedAt || defaults.updatedAt,
    };
  } catch {
    return createDefaultArcadeProgress();
  }
}

export function saveArcadeProgress(user: string | null, state: ArcadeProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getStorageKey(user), JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function recordArcadeGameRun(
  user: string | null,
  gameId: ArcadeGameId,
  score: number,
  options?: { completedPixelLevel?: number }
) {
  const current = getArcadeProgress(user);
  const result = mergeHighScoreUpdate(current, gameId, score, options);
  saveArcadeProgress(user, result.nextState);
  return result;
}

export function savePixelArtDraft(
  user: string | null,
  levelNumber: number,
  grid: number[][]
): void {
  const current = getArcadeProgress(user);
  const next: ArcadeProgressState = {
    ...current,
    pixelArtDrafts: {
      ...current.pixelArtDrafts,
      [levelNumber]: grid,
    },
    updatedAt: new Date().toISOString(),
  };
  saveArcadeProgress(user, next);
}

export function resetArcadeProgress(user: string | null): ArcadeProgressState {
  const fresh = createDefaultArcadeProgress();
  saveArcadeProgress(user, fresh);
  return fresh;
}

import {
  MAX_GAME_LEVEL,
  MAX_XP_LEVEL,
  XpLevelSnapshot,
  calculateGameXpEarned,
  canAccessStage,
  clampStageLevel,
  computeLevelFromXp,
  getGameXpThresholdForLevel,
  getNextUnlockedLevel,
} from './stageProgression';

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
  gameXp: Record<ArcadeGameId, number>;
  unlockedLevels: Record<ArcadeGameId, number>;
  activeLevels: Record<ArcadeGameId, number>;
  pixelCompletedLevels: number[];
  pixelArtDrafts: Record<number, number[][]>;
  lastPlayedGameId: ArcadeGameId | null;
  recentGames: string[];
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

function createDefaultLevels(): Record<ArcadeGameId, number> {
  return {
    reflex: 1,
    puzzles: 1,
    platformer: 1,
    typing: 1,
    memory: 1,
    tictactoe: 1,
    physics: 1,
    stealth: 1,
    rhythm: 1,
    geography: 1,
    pixelstudio: 1,
    trivia: 1,
  };
}

export function createDefaultArcadeProgress(): ArcadeProgressState {
  return {
    highScores: createEmptyScores(),
    playCounts: createEmptyScores(),
    gameXp: createEmptyScores(),
    unlockedLevels: createDefaultLevels(),
    activeLevels: createDefaultLevels(),
    pixelCompletedLevels: [],
    pixelArtDrafts: {},
    lastPlayedGameId: null,
    recentGames: [],
    updatedAt: new Date(0).toISOString(),
  };
}

export function getGameXpSnapshot(xp: number): XpLevelSnapshot {
  return computeLevelFromXp(xp, getGameXpThresholdForLevel, MAX_XP_LEVEL);
}

export function computeTotalPrivateGameXp(gameXp: Record<ArcadeGameId, number>): number {
  return Object.values(gameXp || {}).reduce(
    (sum, val) => sum + (Number.isFinite(val) ? Math.max(0, Math.round(val)) : 0),
    0
  );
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

export function applyStageSelection(
  state: ArcadeProgressState,
  gameId: ArcadeGameId,
  targetLevel: number
): { ok: boolean; nextState: ArcadeProgressState } {
  const unlocked = clampStageLevel(state.unlockedLevels?.[gameId] ?? 1);
  if (!canAccessStage(unlocked, targetLevel)) {
    return { ok: false, nextState: state };
  }
  return {
    ok: true,
    nextState: {
      ...state,
      activeLevels: {
        ...createDefaultLevels(),
        ...(state.activeLevels || {}),
        [gameId]: targetLevel,
      },
      updatedAt: new Date().toISOString(),
    },
  };
}

export function skipArcadeStages(
  state: ArcadeProgressState,
  gameId: ArcadeGameId,
  skipCount: number = 2
): {
  nextState: ArcadeProgressState;
  previousUnlocked: number;
  newUnlocked: number;
  stagesSkipped: number;
} {
  const cleanSkip = Math.max(1, Math.floor(skipCount));
  const previousUnlocked = clampStageLevel(state.unlockedLevels?.[gameId] ?? 1);
  const newUnlocked = clampStageLevel(Math.min(MAX_GAME_LEVEL, previousUnlocked + cleanSkip));
  const stagesSkipped = Math.max(0, newUnlocked - previousUnlocked);

  return {
    nextState: {
      ...state,
      unlockedLevels: {
        ...createDefaultLevels(),
        ...(state.unlockedLevels || {}),
        [gameId]: newUnlocked,
      },
      activeLevels: {
        ...createDefaultLevels(),
        ...(state.activeLevels || {}),
        [gameId]: newUnlocked,
      },
      updatedAt: new Date().toISOString(),
    },
    previousUnlocked,
    newUnlocked,
    stagesSkipped,
  };
}

export function mergeHighScoreUpdate(
  state: ArcadeProgressState,
  gameId: ArcadeGameId,
  rawScore: number,
  options?: { completedPixelLevel?: number; won?: boolean; stageLevel?: number }
): {
  nextState: ArcadeProgressState;
  isNewHighScore: boolean;
  previousBest: number;
  newBest: number;
  totalArcadeScore: number;
  unlockedLevel: number;
  unlockedNextStage: boolean;
  gameXpEarned: number;
  newGameXp: number;
  newGameLevel: number;
  gameLeveledUp: boolean;
} {
  const cleanScore = Math.max(0, Math.round(Number.isFinite(rawScore) ? rawScore : 0));
  const previousBest = state.highScores[gameId] || 0;
  const isNewHighScore = cleanScore > previousBest;
  const newBest = Math.max(previousBest, cleanScore);

  const currentUnlocked = clampStageLevel(state.unlockedLevels?.[gameId] ?? 1);
  const currentActive = clampStageLevel(state.activeLevels?.[gameId] ?? 1);
  const playedStage = clampStageLevel(
    options?.completedPixelLevel ?? options?.stageLevel ?? Math.min(currentActive, currentUnlocked)
  );
  const wonStage = Boolean(options?.won || typeof options?.completedPixelLevel === 'number');
  const nextUnlocked = getNextUnlockedLevel(currentUnlocked, playedStage, wonStage);
  const unlockedNextStage = nextUnlocked > currentUnlocked;

  const prevGameXp = Math.max(0, Math.round(state.gameXp?.[gameId] || 0));
  const prevGameSnap = getGameXpSnapshot(prevGameXp);
  const gameXpEarned = calculateGameXpEarned(wonStage, playedStage, cleanScore);
  const newGameXp = prevGameXp + gameXpEarned;
  const nextGameSnap = getGameXpSnapshot(newGameXp);
  const gameLeveledUp = nextGameSnap.level > prevGameSnap.level;

  const nextCompleted =
    typeof options?.completedPixelLevel === 'number' &&
    options.completedPixelLevel >= 1 &&
    options.completedPixelLevel <= MAX_GAME_LEVEL &&
    canAccessStage(currentUnlocked, options.completedPixelLevel) &&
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

  const nextGameXpMap: Record<ArcadeGameId, number> = {
    ...createEmptyScores(),
    ...(state.gameXp || {}),
    [gameId]: newGameXp,
  };

  const nextUnlockedLevels: Record<ArcadeGameId, number> = {
    ...createDefaultLevels(),
    ...(state.unlockedLevels || {}),
    [gameId]: nextUnlocked,
  };

  const nextActiveLevels: Record<ArcadeGameId, number> = {
    ...createDefaultLevels(),
    ...(state.activeLevels || {}),
    [gameId]: Math.min(currentActive, nextUnlocked),
  };

  const updatedRecent = [gameId, ...(state.recentGames || []).filter((id) => id !== gameId)].slice(0, 5);

  const nextState: ArcadeProgressState = {
    ...state,
    highScores: nextHighScores,
    playCounts: nextPlayCounts,
    gameXp: nextGameXpMap,
    unlockedLevels: nextUnlockedLevels,
    activeLevels: nextActiveLevels,
    pixelCompletedLevels: nextCompleted,
    lastPlayedGameId: gameId,
    recentGames: updatedRecent,
    updatedAt: new Date().toISOString(),
  };

  return {
    nextState,
    isNewHighScore,
    previousBest,
    newBest,
    totalArcadeScore: computeTotalArcadeScore(nextHighScores),
    unlockedLevel: nextUnlocked,
    unlockedNextStage,
    gameXpEarned,
    newGameXp,
    newGameLevel: nextGameSnap.level,
    gameLeveledUp,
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
    const unlockedLevels = createDefaultLevels();
    const activeLevels = createDefaultLevels();
    const gameXp = createEmptyScores();

    for (const meta of ARCADE_GAMES_META) {
      const gid = meta.id;
      const u = clampStageLevel(parsed.unlockedLevels?.[gid] ?? 1);
      const a = clampStageLevel(parsed.activeLevels?.[gid] ?? 1);
      unlockedLevels[gid] = u;
      activeLevels[gid] = Math.min(u, a);
      const rawXp = Number(parsed.gameXp?.[gid] ?? 0);
      gameXp[gid] = Number.isFinite(rawXp) ? Math.max(0, Math.round(rawXp)) : 0;
    }

    return {
      highScores: { ...defaults.highScores, ...(parsed.highScores || {}) },
      playCounts: { ...defaults.playCounts, ...(parsed.playCounts || {}) },
      gameXp,
      unlockedLevels,
      activeLevels,
      pixelCompletedLevels: Array.isArray(parsed.pixelCompletedLevels)
        ? parsed.pixelCompletedLevels.filter((n) => Number.isInteger(n) && n >= 1 && n <= MAX_GAME_LEVEL)
        : [],
      pixelArtDrafts: parsed.pixelArtDrafts && typeof parsed.pixelArtDrafts === 'object' ? parsed.pixelArtDrafts : {},
      lastPlayedGameId: parsed.lastPlayedGameId || null,
      recentGames: Array.isArray(parsed.recentGames)
        ? parsed.recentGames.filter((id): id is string => typeof id === 'string').slice(0, 5)
        : [],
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

export function selectArcadeStage(
  user: string | null,
  gameId: ArcadeGameId,
  targetLevel: number
): { ok: boolean; nextState: ArcadeProgressState } {
  const current = getArcadeProgress(user);
  const res = applyStageSelection(current, gameId, targetLevel);
  if (res.ok) {
    saveArcadeProgress(user, res.nextState);
  }
  return res;
}

export function recordArcadeGameRun(
  user: string | null,
  gameId: ArcadeGameId,
  score: number,
  options?: { completedPixelLevel?: number; won?: boolean; stageLevel?: number }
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

export function recordRecentGame(user: string | null, gameId: string): ArcadeProgressState {
  const current = getArcadeProgress(user);
  const updatedRecent = [gameId, ...(current.recentGames || []).filter((id) => id !== gameId)].slice(0, 5);
  const next: ArcadeProgressState = {
    ...current,
    lastPlayedGameId: (gameId as ArcadeGameId) || current.lastPlayedGameId,
    recentGames: updatedRecent,
    updatedAt: new Date().toISOString(),
  };
  saveArcadeProgress(user, next);
  return next;
}

export function getRecentGamesList(progress: ArcadeProgressState): string[] {
  if (progress.recentGames && progress.recentGames.length > 0) {
    return progress.recentGames.slice(0, 5);
  }
  const played = (Object.keys(progress.playCounts) as ArcadeGameId[]).filter(
    (id) => (progress.playCounts[id] || 0) > 0 || (progress.highScores[id] || 0) > 0
  );
  return played.slice(0, 5);
}

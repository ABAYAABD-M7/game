import test from 'node:test';
import assert from 'node:assert/strict';
import { validateChatPayload, parseUpstreamGeminiError } from './aiValidation';
import { groundHeightAt, dampValue, OASIS_CAMERA_PRESETS, FINISH_PALETTES } from './sceneMath';
import { floatTo16BitBase64, base64PcmToFloat32 } from './liveAudio';
import { MUSIC_TRACKS, getTrackDefinition, getStepIntervalMs, getTrackStepNotes } from './musicTracks';
import {
  ACHIEVEMENT_DEFINITIONS,
  DEFAULT_COUNTERS,
  evaluateAchievements,
  mergeAchievementMaps,
} from './achievements';
import {
  computeParticleCount,
  createParticleField,
  getOasisPalette,
  stepParticleField,
} from './oasisParticles';
import {
  ARCADE_GAMES_META,
  applyStageSelection,
  computeArcadeRank,
  computeTotalPrivateGameXp,
  createDefaultArcadeProgress,
  getGameXpSnapshot,
  mergeHighScoreUpdate,
  getRecentGamesList,
} from './arcadeProgress';
import {
  MAX_GAME_LEVEL,
  MAX_XP_LEVEL,
  canAccessStage,
  clampXpLevel,
  computeLevelFromXp,
  getGameXpThresholdForLevel,
  getProfileLevelTitle,
  getStageBasePoints,
  calculateStageRewardPoints,
  getNextUnlockedLevel,
  getStageDifficultyParams,
  getXpThresholdForLevel,
} from './stageProgression';
import { evaluateProfileProgress } from './missions';
import {
  MAX_GALLERY_PHOTOS,
  MAX_PHOTO_DESC_LENGTH,
  PERSONAL_PHOTOS,
  buildPersonalPhotoDataUrl,
  countDescribedPhotos,
  createDefaultGalleryState,
  getAvatarPreviewUrl,
  isDuplicateImage,
  mergeCloudGalleryRecords,
  resetPersonalGallery,
  sanitizePhotoDescription,
  savePhotoDescriptionToState,
  setAvatarPhotoInState,
} from './personalGallery';
import {
  clearAuditLogs,
  exportAuditLogsToCsv,
  filterAuditLogs,
  loadAuditLogs,
  recordAuditLog,
} from './auditLogs';
import {
  PIXEL_ART_LEVELS,
  calculatePixelArtAccuracy,
  createEmptyPixelGrid,
  floodFillPixelGrid,
} from './pixelArtLevels';
import { GEO_QUESTIONS, scoreGeographyAnswer } from './geographyQuestions';
import { calculateTypingAccuracy, calculateTypingWpm } from './typingWords';
import {
  validateFeedbackPayload,
  isOwnerAuthorized,
  calculateFeedbackSummary,
  filterFeedbacks,
  exportFeedbacksToCsv,
} from './feedback';
import {
  POWER_UP_CATALOG,
  DIFFICULTY_CONFIGS,
  createDefaultStoreState,
  purchasePowerUp,
  consumePowerUp,
  earnStorePoints,
  earnStageStorePoints,
  getScoreMultiplier,
  isMaintenanceWindow,
  getMaintenanceStatus,
  classifyPingQuality,
  formatCountdownMmSs,
} from './storeAndDifficulty';
import {
  DAILY_LOGIN_BONUS_POINTS,
  createDefaultDailyStreak,
  calculateStreakRewardPoints,
  getEffectiveStreak,
  recordDailyLogin,
  recordDailyGamePlay,
} from './dailyStreak';
import {
  derivePlayerId,
  deriveSafeUidFromName,
  isVipPlayer,
  makeDmThreadId,
  normalizeRoomCode,
  checkTicTacToeWinner,
} from './socialAndMultiplayer';
import { SocialMultiplayerHub } from '../server/socialHub';

test('validateChatPayload rejects empty messages and accepts valid multi-turn payloads', () => {
  const invalid = validateChatPayload({ model: 'gemini-4-hydrogen', message: '   ' });
  assert.equal(invalid.valid, false);

  const valid = validateChatPayload({
    model: 'gemini-4-carbon',
    message: 'Explain quantum entanglement simply.',
    systemInstruction: 'Be concise.',
    history: [
      { role: 'user', text: 'Hi' },
      { role: 'model', text: 'Hello!' },
    ],
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.model, 'gemini-4-carbon');
  assert.equal(valid.history.length, 2);
});

test('validateChatPayload defaults unknown models safely to gemini-4-hydrogen', () => {
  const res = validateChatPayload({
    model: 'unknown-model-xyz',
    message: 'Hello world',
  });
  assert.equal(res.valid, true);
  assert.equal(res.model, 'gemini-4-hydrogen');
});

test('parseUpstreamGeminiError identifies paid-model permission and quota errors cleanly', () => {
  const err403 = parseUpstreamGeminiError(new Error('403 PERMISSION_DENIED'), 'gemini-nano-banana-2.1');
  assert.equal(err403.status, 403);
  assert.equal(err403.requiresPaidKey, true);

  const err429Free = parseUpstreamGeminiError(new Error('429 RESOURCE_EXHAUSTED'), 'gemini-4-hydrogen');
  assert.equal(err429Free.status, 429);
  assert.equal(err429Free.requiresPaidKey, false);

  const err503Json = parseUpstreamGeminiError(
    new Error('{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'),
    'gemini-4-hydrogen'
  );
  assert.equal(err503Json.status, 503);
  assert.equal(err503Json.message.includes('{'), false);
});

test('groundHeightAt keeps central courtyard flat at y=0 and rises gently on outer dunes', () => {
  assert.equal(groundHeightAt(0, 0), 0);
  assert.equal(groundHeightAt(5, -5), 0);
  const outer = groundHeightAt(25, 18);
  assert.equal(outer >= 0, true);
});

test('dampValue approaches target smoothly and clamps dt', () => {
  const next = dampValue(0, 10, 8, 0.05);
  assert.equal(next > 0 && next < 10, true);
  assert.equal(OASIS_CAMERA_PRESETS.length, 4);
  assert.equal(FINISH_PALETTES.length, 3);
});

test('liveAudio PCM 16-bit encoding/decoding roundtrips cleanly and clamps out-of-range samples', () => {
  const input = new Float32Array([-1.5, -0.5, 0, 0.5, 1.5]);
  const b64 = floatTo16BitBase64(input);
  assert.equal(typeof b64, 'string');
  assert.equal(b64.length > 0, true);

  const output = base64PcmToFloat32(b64);
  assert.equal(output.length, input.length);
  assert.ok(Math.abs(output[0] - -1) < 0.001);
  assert.ok(Math.abs(output[1] - -0.5) < 0.001);
  assert.equal(output[2], 0);
  assert.ok(Math.abs(output[3] - 0.5) < 0.001);
  assert.ok(Math.abs(output[4] - 1) < 0.001);
});

test('musicTracks returns valid track definitions, clamped BPM intervals, and cyclic step notes', () => {
  assert.equal(MUSIC_TRACKS.length, 3);
  const oasis = getTrackDefinition('oasis');
  assert.equal(oasis.id, 'oasis');
  assert.equal(getStepIntervalMs(120), 250);
  assert.equal(getStepIntervalMs(500), getStepIntervalMs(220));
  const firstStep = getTrackStepNotes(oasis, 0);
  const wrappedStep = getTrackStepNotes(oasis, oasis.melodyHz.length);
  assert.deepEqual(firstStep, wrappedStep);
});

test('evaluateAchievements unlocks First Win, Trivia Master, and Game Enthusiast accurately without duplicates', () => {
  assert.equal(ACHIEVEMENT_DEFINITIONS.length, 8);

  const step1 = evaluateAchievements(
    { ...DEFAULT_COUNTERS, played: 1, wins: 1 },
    {},
    '2026-11-30T10:00:00.000Z'
  );
  assert.deepEqual(
    step1.newlyUnlocked.map((b) => b.id),
    ['first_win']
  );

  const firstWinStatus = step1.statuses.find((s) => s.definition.id === 'first_win');
  assert.equal(firstWinStatus?.unlocked, true);
  assert.equal(firstWinStatus?.progressPct, 100);

  const step2 = evaluateAchievements(
    { ...DEFAULT_COUNTERS, played: 5, wins: 1, triviaCorrect: 5 },
    step1.updatedUnlockedMap,
    '2026-11-30T10:05:00.000Z'
  );
  assert.deepEqual(
    step2.newlyUnlocked.map((b) => b.id),
    ['trivia_master', 'game_enthusiast']
  );
  assert.equal(step2.updatedUnlockedMap['first_win'], '2026-11-30T10:00:00.000Z');
});

test('mergeAchievementMaps preserves earliest unlock timestamps across local and cloud', () => {
  const merged = mergeAchievementMaps(
    { first_win: '2026-11-30T10:00:00.000Z', oasis_explorer: '2026-11-30T12:00:00.000Z' },
    { first_win: '2026-11-29T09:00:00.000Z', trivia_master: '2026-11-30T11:00:00.000Z' }
  );
  assert.equal(merged.first_win, '2026-11-29T09:00:00.000Z');
  assert.equal(merged.oasis_explorer, '2026-11-30T12:00:00.000Z');
  assert.equal(merged.trivia_master, '2026-11-30T11:00:00.000Z');
});

test('oasisParticles caps particle density for performance and adapts palettes by theme', () => {
  assert.equal(computeParticleCount(0, 900), 0);
  assert.equal(computeParticleCount(390, 844), 20);
  assert.equal(computeParticleCount(1440, 900), 38);
  assert.equal(computeParticleCount(3840, 2160), 52);

  const darkPalette = getOasisPalette('dark');
  const lightPalette = getOasisPalette('light');
  assert.equal(darkPalette.colors.length, 3);
  assert.ok(lightPalette.alphaScale < darkPalette.alphaScale);
});

test('stepParticleField reacts to pointer proximity, wraps edges, and decays tap pulse', () => {
  const field = createParticleField(1200, 800, 42);
  assert.equal(field.length, computeParticleCount(1200, 800));

  // Place a particle directly near pointer and verify repulsion impulse & alpha boost
  const target = field[0];
  target.x = 510;
  target.y = 400;
  target.vx = 0;
  target.vy = 0;
  const initialAlpha = target.alpha;

  const pointer = { x: 500, y: 400, active: true, pulse: 1 };
  stepParticleField(field, 1200, 800, pointer, 0.04, 1);

  assert.ok(target.vx > 0, 'particle to the right of pointer should be pushed further right');
  assert.ok(target.alpha > initialAlpha, 'nearby particle should subtly brighten on interaction');
  assert.ok(pointer.pulse < 1, 'tap pulse should decay smoothly');

  // Verify edge wrapping keeps particles inside [-24, width+24]
  target.x = -30;
  stepParticleField(field, 1200, 800, { x: 0, y: 0, active: false, pulse: 0 }, 0.016, 2);
  assert.ok(target.x > 1200, 'particle exiting left margin should wrap cleanly to right edge');
});

test('arcadeProgress manages all 12 mini-games, high score merges, and rank progression', () => {
  assert.equal(ARCADE_GAMES_META.length, 12);
  const initial = createDefaultArcadeProgress();
  const r1 = mergeHighScoreUpdate(initial, 'reflex', 850);
  assert.equal(r1.isNewHighScore, true);
  assert.equal(r1.newBest, 850);
  assert.equal(r1.nextState.playCounts.reflex, 1);

  // Lower score does not overwrite personal best
  const r2 = mergeHighScoreUpdate(r1.nextState, 'reflex', 400);
  assert.equal(r2.isNewHighScore, false);
  assert.equal(r2.newBest, 850);
  assert.equal(r2.nextState.playCounts.reflex, 2);

  // Pixel level completion accumulates uniquely
  const r3 = mergeHighScoreUpdate(r2.nextState, 'pixelstudio', 1200, { completedPixelLevel: 1 });
  assert.deepEqual(r3.nextState.pixelCompletedLevels, [1]);
  assert.equal(r3.totalArcadeScore, 2050);
  assert.equal(computeArcadeRank(r3.totalArcadeScore).id, 'challenger');

  // Recent games maintains last played in recency order capped at 5
  assert.deepEqual(r3.nextState.recentGames, ['pixelstudio', 'reflex']);
  assert.deepEqual(getRecentGamesList(r3.nextState), ['pixelstudio', 'reflex']);

  let recState = r3.nextState;
  for (const g of ['typing', 'memory', 'platformer', 'physics'] as const) {
    recState = mergeHighScoreUpdate(recState, g, 100).nextState;
  }
  // Should have at most 5 games with most recent first
  assert.equal(recState.recentGames.length, 5);
  assert.deepEqual(recState.recentGames, ['physics', 'platformer', 'memory', 'typing', 'pixelstudio']);
});

test('pixelArtLevels provides 100 valid levels and accurate match/flood-fill math', () => {
  assert.equal(PIXEL_ART_LEVELS.length, 100);
  for (let i = 0; i < PIXEL_ART_LEVELS.length; i++) {
    const lvl = PIXEL_ART_LEVELS[i];
    assert.equal(lvl.level, i + 1);
    assert.equal(lvl.target.length, lvl.size);
    assert.equal(lvl.target[0].length, lvl.size);
  }

  const lvl1 = PIXEL_ART_LEVELS[0];
  const empty = createEmptyPixelGrid(lvl1.size);
  assert.equal(calculatePixelArtAccuracy(empty, lvl1.target).matchPct, 0);
  assert.equal(calculatePixelArtAccuracy(lvl1.target, lvl1.target).isComplete, true);

  const filled = floodFillPixelGrid(empty, 0, 0, 1);
  assert.equal(filled[0][0], 1);
  assert.equal(filled[lvl1.size - 1][lvl1.size - 1], 1);
});

test('geographyQuestions and typingWords compute streaks, WPM, and accuracy accurately', () => {
  assert.ok(GEO_QUESTIONS.length >= 10);
  const wrong = scoreGeographyAnswer(false, 10, 3);
  assert.equal(wrong.points, 0);
  assert.equal(wrong.nextStreak, 0);

  const right = scoreGeographyAnswer(true, 10, 2);
  assert.equal(right.nextStreak, 3);
  assert.equal(right.points, 100 + 100 + 60);

  assert.equal(calculateTypingWpm(100, 30), 40);
  assert.equal(calculateTypingAccuracy(9, 10), 90);
});

test('feedback pure logic validates payloads and enforces author, star, category, and length constraints', () => {
  const invalidShort = validateFeedbackPayload({ authorName: '', rating: 5, category: 'gameplay', message: 'Hi' });
  assert.equal(invalidShort.valid, false);

  const invalidRating = validateFeedbackPayload({ authorName: 'Player1', rating: 6, category: 'gameplay', message: 'Great game!' });
  assert.equal(invalidRating.valid, false);

  const invalidCat = validateFeedbackPayload({ authorName: 'Player1', rating: 5, category: 'non_existent', message: 'Great game!' });
  assert.equal(invalidCat.valid, false);

  const valid = validateFeedbackPayload({
    authorName: 'Ilyas Fan',
    rating: 5,
    category: 'compliment',
    message: 'Truly fantastic gaming experience!',
  });
  assert.equal(valid.valid, true);
});

test('feedback owner authorization validates owner email, passcode, and username', () => {
  assert.equal(isOwnerAuthorized({ email: 'aza12ghmi80@gmail.com' }), true);
  assert.equal(isOwnerAuthorized({ passcode: 'ilyas4440' }), true);
  assert.equal(isOwnerAuthorized({ username: 'aza12ghmi80' }), true);
  assert.equal(isOwnerAuthorized({ email: 'random@test.com', passcode: 'wrong' }), false);
});

test('feedback aggregation, filtering, and CSV export function accurately', () => {
  const items = [
    { id: '1', authorName: 'Alice', rating: 5, category: 'gameplay' as const, message: 'Super cool', status: 'starred' as const, createdAt: '2026-11-30T10:00:00Z' },
    { id: '2', authorName: 'Bob', rating: 3, category: 'bug' as const, message: 'Found glitch', status: 'new' as const, createdAt: '2026-11-30T11:00:00Z' },
  ];

  const summary = calculateFeedbackSummary(items);
  assert.equal(summary.totalCount, 2);
  assert.equal(summary.averageRating, 4.0);
  assert.equal(summary.ratingDistribution[5], 1);
  assert.equal(summary.ratingDistribution[3], 1);
  assert.equal(summary.categoryDistribution.gameplay, 1);
  assert.equal(summary.categoryDistribution.bug, 1);

  const filtered = filterFeedbacks(items, { category: 'gameplay' });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].authorName, 'Alice');

  const csv = exportFeedbacksToCsv(items);
  assert.ok(csv.includes('Alice'));
  assert.ok(csv.includes('Bob'));
});

test('in-game store enforces exact power-up pricing, balance deduction, inventory consumption, and 10m 2x boost', () => {
  const prices = Object.fromEntries(POWER_UP_CATALOG.map((p) => [p.id, p.cost]));
  assert.equal(prices.hint, 1000);
  assert.equal(prices.skip, 1250);
  assert.equal(prices.extraTime, 750);
  assert.equal(prices.freezeTime, 750);
  assert.equal(prices.doublePoints, 2500);

  let state = { ...createDefaultStoreState(), walletPoints: 4000, inventory: { hint: 0, skip: 0, extraTime: 0, freezeTime: 0 } };
  const now = 1_700_000_000_000;

  // Buy Hint (1000)
  const r1 = purchasePowerUp(state, 'hint', now);
  assert.equal(r1.ok, true);
  assert.equal(r1.nextState.walletPoints, 3000);
  assert.equal(r1.nextState.inventory.hint, 1);

  // Buy Skip (1250)
  const r2 = purchasePowerUp(r1.nextState, 'skip', now);
  assert.equal(r2.ok, true);
  assert.equal(r2.nextState.walletPoints, 1750);
  assert.equal(r2.nextState.inventory.skip, 1);

  // Try buying 2x Doubler (2500) with insufficient funds
  const failDouble = purchasePowerUp(r2.nextState, 'doublePoints', now);
  assert.equal(failDouble.ok, false);

  // Earn points and buy 2x Doubler (2500 for 10 min)
  const boostedWallet = { ...r2.nextState, walletPoints: 3000 };
  const r3 = purchasePowerUp(boostedWallet, 'doublePoints', now);
  assert.equal(r3.ok, true);
  assert.equal(r3.nextState.walletPoints, 500);
  assert.equal(getScoreMultiplier(r3.nextState, now + 60_000), 2);
  assert.equal(getScoreMultiplier(r3.nextState, now + 10 * 60 * 1000 + 1), 1);

  // Earning points while 2x is active and medium difficulty (1.25x)
  const earnedRes = earnStorePoints({ ...r3.nextState, difficulty: 'medium' }, 100, now + 1000);
  assert.equal(earnedRes.earned, 250); // 100 * 2 * 1.25

  // Consume Hint
  const usedHint = consumePowerUp(r3.nextState, 'hint', now);
  assert.equal(usedHint.ok, true);
  assert.equal(usedHint.nextState.inventory.hint, 0);
  assert.equal(consumePowerUp(usedHint.nextState, 'hint', now).ok, false);
});

test('difficulty configurations cover easy, medium, and challenging with progressive scaling', () => {
  assert.ok(DIFFICULTY_CONFIGS.easy.speedMultiplier < DIFFICULTY_CONFIGS.medium.speedMultiplier);
  assert.ok(DIFFICULTY_CONFIGS.medium.speedMultiplier < DIFFICULTY_CONFIGS.challenging.speedMultiplier);
  assert.ok(DIFFICULTY_CONFIGS.easy.timeMultiplier > DIFFICULTY_CONFIGS.medium.timeMultiplier);
  assert.ok(DIFFICULTY_CONFIGS.challenging.scoreMultiplier > DIFFICULTY_CONFIGS.medium.scoreMultiplier);
});

test('daily maintenance locks access strictly from 01:00:00 UTC to 01:04:59 UTC (5 minutes)', () => {
  const before = new Date('2026-11-30T00:59:59Z');
  const start = new Date('2026-11-30T01:00:00Z');
  const mid = new Date('2026-11-30T01:02:30Z');
  const end = new Date('2026-11-30T01:05:00Z');

  assert.equal(isMaintenanceWindow(before), false);
  assert.equal(isMaintenanceWindow(start), true);
  assert.equal(isMaintenanceWindow(mid), true);
  assert.equal(isMaintenanceWindow(end), false);

  const midStatus = getMaintenanceStatus(mid);
  assert.equal(midStatus.isLocked, true);
  assert.equal(midStatus.remainingLockSeconds, 150);
  assert.equal(formatCountdownMmSs(150), '02:30');
});

test('classifyPingQuality classifies offline and latency tiers accurately', () => {
  assert.equal(classifyPingQuality(35, false), 'offline');
  assert.equal(classifyPingQuality(null, true), 'offline');
  assert.equal(classifyPingQuality(28, true), 'excellent');
  assert.equal(classifyPingQuality(120, true), 'good');
  assert.equal(classifyPingQuality(250, true), 'fair');
});

test('daily streak awards daily login bonus, increments once per day on game play, and resets after missed day', () => {
  let streak = createDefaultDailyStreak();

  // Day 1 login
  const loginDay1 = recordDailyLogin(streak, '2026-12-01');
  assert.equal(loginDay1.isNewLoginDay, true);
  assert.equal(loginDay1.loginBonusPoints, DAILY_LOGIN_BONUS_POINTS);
  streak = loginDay1.nextState;

  // Same-day second login gives 0 duplicate login bonus
  const repeatLoginDay1 = recordDailyLogin(streak, '2026-12-01');
  assert.equal(repeatLoginDay1.isNewLoginDay, false);
  assert.equal(repeatLoginDay1.loginBonusPoints, 0);

  // Day 1 first game play -> streak becomes 1 + reward points
  const playDay1 = recordDailyGamePlay(streak, '2026-12-01');
  assert.equal(playDay1.streakIncremented, true);
  assert.equal(playDay1.newStreak, 1);
  assert.equal(playDay1.bonusPointsAwarded, calculateStreakRewardPoints(1));
  streak = playDay1.nextState;

  // Day 1 second game play -> no extra streak increment today
  const playDay1Again = recordDailyGamePlay(streak, '2026-12-01');
  assert.equal(playDay1Again.streakIncremented, false);
  assert.equal(playDay1Again.bonusPointsAwarded, 0);
  assert.equal(playDay1Again.newStreak, 1);

  // Day 2 login + play -> streak becomes 2 with higher reward
  const loginDay2 = recordDailyLogin(streak, '2026-12-02');
  assert.equal(loginDay2.streakBroken, false);
  streak = loginDay2.nextState;
  const playDay2 = recordDailyGamePlay(streak, '2026-12-02');
  assert.equal(playDay2.streakIncremented, true);
  assert.equal(playDay2.newStreak, 2);
  assert.equal(playDay2.nextState.longestStreak, 2);
  assert.ok(playDay2.bonusPointsAwarded > playDay1.bonusPointsAwarded);
  streak = playDay2.nextState;

  // Missed Day 3, return Day 4 -> streak resets cleanly, longestStreak preserved
  assert.equal(getEffectiveStreak(streak, '2026-12-04'), 0);
  const loginDay4 = recordDailyLogin(streak, '2026-12-04');
  assert.equal(loginDay4.streakBroken, true);
  assert.equal(loginDay4.nextState.currentStreak, 0);
  assert.equal(loginDay4.nextState.longestStreak, 2);
  const playDay4 = recordDailyGamePlay(loginDay4.nextState, '2026-12-04');
  assert.equal(playDay4.newStreak, 1);
  assert.equal(playDay4.nextState.longestStreak, 2);
});

test('100-level progression enforces sequential stage locking, escalating difficulty, and exact 25/50 point rewards', () => {
  assert.equal(MAX_GAME_LEVEL, 100);

  // Points: 25 pts for levels 1..25, 50 pts for levels 26..100
  for (let lv = 1; lv <= 25; lv++) {
    assert.equal(getStageBasePoints(lv), 25);
    assert.equal(calculateStageRewardPoints(lv, 1), 25);
    assert.equal(calculateStageRewardPoints(lv, 2), 50);
  }
  for (let lv = 26; lv <= 100; lv++) {
    assert.equal(getStageBasePoints(lv), 50);
    assert.equal(calculateStageRewardPoints(lv, 1), 50);
    assert.equal(calculateStageRewardPoints(lv, 2), 100);
  }

  // Strict sequential stage lock: cannot jump to locked stage
  assert.equal(canAccessStage(1, 1), true);
  assert.equal(canAccessStage(1, 2), false);
  assert.equal(canAccessStage(1, 100), false);
  assert.equal(canAccessStage(50, 50), true);
  assert.equal(canAccessStage(50, 51), false);
  assert.equal(getNextUnlockedLevel(5, 5, false), 5);
  assert.equal(getNextUnlockedLevel(5, 5, true), 6);
  assert.equal(getNextUnlockedLevel(99, 99, true), 100);
  assert.equal(getNextUnlockedLevel(100, 100, true), 100);

  // Progressive difficulty strictly tightens across 1 -> 25 -> 26 -> 100
  const lv1 = getStageDifficultyParams(1);
  const lv25 = getStageDifficultyParams(25);
  const lv26 = getStageDifficultyParams(26);
  const lv100 = getStageDifficultyParams(100);
  assert.ok(lv1.speedScale < lv25.speedScale);
  assert.ok(lv25.speedScale < lv26.speedScale);
  assert.ok(lv26.speedScale < lv100.speedScale);
  assert.ok(lv1.timePressureScale > lv100.timePressureScale);

  // Arcade progress blocks selecting locked stage until beaten
  const progress = createDefaultArcadeProgress();
  assert.equal(progress.unlockedLevels.reflex, 1);
  const blockedSelect = applyStageSelection(progress, 'reflex', 2);
  assert.equal(blockedSelect.ok, false);
  assert.equal(blockedSelect.nextState.activeLevels.reflex, 1);

  // Losing level 1 keeps level 2 locked
  const lossRun = mergeHighScoreUpdate(progress, 'reflex', 0, { won: false, stageLevel: 1 });
  assert.equal(lossRun.unlockedLevel, 1);
  assert.equal(lossRun.unlockedNextStage, false);

  // Winning level 1 unlocks level 2 and permits selecting level 2
  const winRun = mergeHighScoreUpdate(lossRun.nextState, 'reflex', 25, { won: true, stageLevel: 1 });
  assert.equal(winRun.unlockedLevel, 2);
  assert.equal(winRun.unlockedNextStage, true);
  const validSelect = applyStageSelection(winRun.nextState, 'reflex', 2);
  assert.equal(validSelect.ok, true);
  assert.equal(validSelect.nextState.activeLevels.reflex, 2);

  // Store wallet points: +25 for Lv 1-25, +50 for Lv 26-100, +0 on loss
  const baseStore = createDefaultStoreState();
  const lossEarn = earnStageStorePoints(baseStore, 1, false);
  assert.equal(lossEarn.earned, 0);
  assert.equal(lossEarn.nextState.walletPoints, baseStore.walletPoints);

  const lv10Earn = earnStageStorePoints(baseStore, 10, true);
  assert.equal(lv10Earn.earned, 25);
  assert.equal(lv10Earn.nextState.walletPoints, baseStore.walletPoints + 25);

  const lv80Earn = earnStageStorePoints(lv10Earn.nextState, 80, true);
  assert.equal(lv80Earn.earned, 50);
  assert.equal(lv80Earn.nextState.walletPoints, baseStore.walletPoints + 75);
});

test('profile level and private per-game XP curves cap cleanly at Level 100 and accumulate independently', () => {
  assert.equal(MAX_XP_LEVEL, 100);
  assert.equal(clampXpLevel(150), 100);
  assert.equal(getXpThresholdForLevel(1), 0);
  assert.ok(getXpThresholdForLevel(100) > getXpThresholdForLevel(50));

  const p0 = evaluateProfileProgress(0);
  assert.equal(p0.level, 1);
  assert.equal(p0.maxLevel, 100);
  assert.equal(p0.isMaxLevel, false);

  const pMax = evaluateProfileProgress(999_999_999);
  assert.equal(pMax.level, 100);
  assert.equal(pMax.isMaxLevel, true);
  assert.equal(pMax.progressPct, 100);
  assert.equal(getProfileLevelTitle(100).titleEn, 'Eternal Oasis Legend');

  // Private per-game XP tracks independently per game and levels up from Lv 1 -> Lv 2 on first win
  const arc0 = createDefaultArcadeProgress();
  const reflexRun = mergeHighScoreUpdate(arc0, 'reflex', 100, { won: true, stageLevel: 1 });
  assert.ok(reflexRun.gameXpEarned >= 60);
  assert.equal(reflexRun.newGameLevel, 2);
  assert.equal(reflexRun.gameLeveledUp, true);
  assert.equal(reflexRun.nextState.gameXp.typing, 0);
  assert.equal(getGameXpSnapshot(reflexRun.nextState.gameXp.typing).level, 1);
  assert.equal(computeTotalPrivateGameXp(reflexRun.nextState.gameXp), reflexRun.gameXpEarned);

  const cappedGameSnap = computeLevelFromXp(99_999_999, getGameXpThresholdForLevel, MAX_XP_LEVEL);
  assert.equal(cappedGameSnap.level, 100);
  assert.equal(cappedGameSnap.isMaxLevel, true);
});

test('personal gallery provides 100 curated photos with SVG data URLs, descriptions, avatar selection, and cloud merge', () => {
  assert.equal(PERSONAL_PHOTOS.length, MAX_GALLERY_PHOTOS);
  assert.equal(MAX_GALLERY_PHOTOS, 100);
  const first = PERSONAL_PHOTOS[0];
  const last = PERSONAL_PHOTOS[99];
  assert.equal(first.id, 'photo_001');
  assert.equal(last.id, 'photo_100');
  assert.ok(buildPersonalPhotoDataUrl(first).startsWith('data:image/svg+xml;utf8,'));

  // Description sanitization caps at 500 chars and normalizes whitespace
  const longDesc = '  Oasis   sunset   ' + 'a'.repeat(600);
  const sanitized = sanitizePhotoDescription(longDesc);
  assert.equal(sanitized.length, MAX_PHOTO_DESC_LENGTH);

  let gallery = createDefaultGalleryState();
  assert.equal(countDescribedPhotos(gallery), 0);
  assert.equal(getAvatarPreviewUrl(gallery), null);

  gallery = savePhotoDescriptionToState(gallery, 'photo_012', 'Desert Sunrise', 'My favorite desert view!');
  assert.equal(countDescribedPhotos(gallery), 1);
  assert.equal(gallery.descriptions['photo_012'].description, 'My favorite desert view!');

  gallery = setAvatarPhotoInState(gallery, 'photo_012');
  assert.equal(gallery.avatarPhotoId, 'photo_012');
  assert.ok(getAvatarPreviewUrl(gallery)?.startsWith('data:image/svg+xml;utf8,'));

  const merged = mergeCloudGalleryRecords(
    gallery,
    [
      {
        photoId: 'photo_050',
        title: 'Cloud Memory',
        description: 'Synced from Firestore',
        updatedAt: '2099-01-01T00:00:00.000Z',
      },
    ],
    'photo_050'
  );
  assert.equal(countDescribedPhotos(merged), 2);
  assert.equal(merged.avatarPhotoId, 'photo_050');
  assert.equal(merged.descriptions['photo_050'].description, 'Synced from Firestore');
});

test('derivePlayerId generates distinct safe IDs for Arabic and English names and detects VIP crown at Lv 100', () => {
  const arId1 = derivePlayerId('إلياس البطل');
  const arId2 = derivePlayerId('سلمى النور');
  const enId = derivePlayerId('IlyasChampion');
  assert.ok(/^ILY-[A-Z2-9]{6}$/.test(arId1));
  assert.ok(/^ILY-[A-Z2-9]{6}$/.test(arId2));
  assert.ok(/^ILY-[A-Z2-9]{6}$/.test(enId));
  assert.notEqual(arId1, arId2);
  assert.notEqual(deriveSafeUidFromName('إلياس'), deriveSafeUidFromName('سلمى'));

  assert.equal(isVipPlayer(1), false);
  assert.equal(isVipPlayer(99), false);
  assert.equal(isVipPlayer(100), true);
  assert.equal(isVipPlayer(120), true);

  assert.equal(makeDmThreadId('ILY-BBBBBB', 'ILY-AAAAAA'), 'dm_ILY-AAAAAA_ILY-BBBBBB');
  assert.equal(normalizeRoomCode(' ab-12! '), 'AB-12');
  assert.equal(checkTicTacToeWinner(['X', 'X', 'X', null, null, null, null, null, null])?.winner, 'X');
});

test('SocialMultiplayerHub enforces Player ID friends, isolated 1-on-1 DMs, private room chat isolation, and multiplayer turns', () => {
  const hub = new SocialMultiplayerHub();
  const alice = hub.registerPlayer({ uid: 'user_alice', displayName: 'Alice_VIP', level: 100 });
  const bob = hub.registerPlayer({ uid: 'user_bob', displayName: 'Bob_Oasis', level: 14 });
  const carol = hub.registerPlayer({ uid: 'user_carol', displayName: 'Carol_Guest', level: 5 });

  assert.equal(alice.isVip, true);
  assert.equal(bob.isVip, false);

  // Lookup by Player ID (case-insensitive)
  assert.equal(hub.lookupPlayerById(alice.playerId.toLowerCase())?.displayName, 'Alice_VIP');

  // General chat
  const g1 = hub.postGeneralChat(alice.playerId, 'Hello everyone in the oasis!');
  assert.equal(g1.ok, true);
  if (g1.ok) {
    assert.equal(g1.message.isVip, true);
  }
  assert.equal(hub.getGeneralChatHistory().length, 1);

  // DMs blocked until friend request accepted
  const blockedDm = hub.sendDirectMessage(alice.playerId, bob.playerId, 'Secret hello');
  assert.equal(blockedDm.ok, false);

  // Bob adds Alice by typing Alice's Player ID
  const frRes = hub.sendFriendRequest(bob.playerId, alice.playerId);
  assert.equal(frRes.ok, true);
  if (!frRes.ok) throw new Error('Friend request failed');

  // Alice accepts
  const accRes = hub.respondFriendRequest(alice.playerId, frRes.request.id, 'accepted');
  assert.equal(accRes.ok, true);
  assert.equal(hub.areFriends(alice.playerId, bob.playerId), true);
  assert.equal(hub.areFriends(alice.playerId, carol.playerId), false);

  // Isolated 1-on-1 DM between Alice and Bob
  const dmRes = hub.sendDirectMessage(alice.playerId, bob.playerId, 'Let us team up!');
  assert.equal(dmRes.ok, true);
  assert.equal(hub.getDirectMessages(alice.playerId, bob.playerId).length, 1);
  assert.equal(hub.getDirectMessages(alice.playerId, carol.playerId).length, 0);
  assert.equal(hub.getGeneralChatHistory().length, 1); // DM did not leak to General Chat

  // Online XO Playroom: Alice creates, Bob joins, Private Room Chat stays isolated from Carol & General Chat
  const roomCreate = hub.createRoom(alice.playerId, { gameType: 'xo', isPrivate: true });
  assert.equal(roomCreate.ok, true);
  if (!roomCreate.ok) throw new Error('Room create failed');
  const roomCode = roomCreate.room.roomCode;

  const joinRes = hub.joinRoom(bob.playerId, roomCode);
  assert.equal(joinRes.ok, true);

  // Non-member Carol cannot post to private room chat
  const carolChat = hub.sendRoomChat(carol.playerId, roomCode, 'Intruder!');
  assert.equal(carolChat.ok, false);

  const roomChat = hub.sendRoomChat(bob.playerId, roomCode, 'GLHF inside room!');
  assert.equal(roomChat.ok, true);
  assert.equal(hub.getRoom(roomCode)?.messages.length, 1);
  assert.equal(hub.getGeneralChatHistory().length, 1); // Room chat never leaks into general chat

  // Authoritative turn enforcement & win detection in XO
  assert.equal(hub.submitRoomMove(bob.playerId, roomCode, { kind: 'xo_move', cellIndex: 0 }).ok, false); // Bob cannot move on X's turn
  assert.equal(hub.submitRoomMove(alice.playerId, roomCode, { kind: 'xo_move', cellIndex: 0 }).ok, true); // X: 0
  assert.equal(hub.submitRoomMove(bob.playerId, roomCode, { kind: 'xo_move', cellIndex: 3 }).ok, true); // O: 3
  assert.equal(hub.submitRoomMove(alice.playerId, roomCode, { kind: 'xo_move', cellIndex: 1 }).ok, true); // X: 1
  assert.equal(hub.submitRoomMove(bob.playerId, roomCode, { kind: 'xo_move', cellIndex: 4 }).ok, true); // O: 4
  const winMove = hub.submitRoomMove(alice.playerId, roomCode, { kind: 'xo_move', cellIndex: 2 }); // X: 2 -> WIN!
  assert.equal(winMove.ok, true);
  if (winMove.ok) {
    assert.equal(winMove.room.status, 'finished');
    assert.equal(winMove.room.winnerSeat, 0);
    assert.equal(winMove.room.participants[0].score, 50);
  }
});

test('personal gallery duplicate detection rejects duplicate data URLs and resetPersonalGallery creates clean state', () => {
  const existingEntries = [
    {
      photoId: 'custom_1',
      title: 'Sunrise',
      description: 'Morning view',
      customDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
  ];

  // Exact duplicate detected
  const isDup = isDuplicateImage(
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    existingEntries
  );
  assert.equal(isDup, true);

  // Different image allowed
  const notDup = isDuplicateImage(
    'data:image/png;base64,differentContentDataUrl',
    existingEntries
  );
  assert.equal(notDup, false);

  // Ignoring own photoId when updating existing photo description
  const ignoreSelf = isDuplicateImage(
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    existingEntries,
    'custom_1'
  );
  assert.equal(ignoreSelf, false);

  // resetPersonalGallery yields empty descriptions and null avatar
  const fresh = resetPersonalGallery('test_user');
  assert.equal(fresh.avatarPhotoId, null);
  assert.deepEqual(fresh.descriptions, {});
});

test('audit logs system records actions, filters by query/action/severity, exports to CSV, and moderation methods function on SocialMultiplayerHub', () => {
  clearAuditLogs();
  const log1 = recordAuditLog('OWNER_UNLOCKED', 'aza12ghmi8@gmail.com', 'Owner logged in with PIN', 'info');
  const log2 = recordAuditLog('GRANT_CURRENCY', 'ilyas_player', 'Granted 999999999 points', 'success');
  const log3 = recordAuditLog('BAN_PLAYER', 'spammer_99', 'Banned for abusive chat', 'critical');

  const allLogs = loadAuditLogs();
  assert.ok(allLogs.length >= 3);
  assert.equal(allLogs[0].id, log3.id); // Most recent first
  assert.equal(log1.action, 'OWNER_UNLOCKED');
  assert.equal(log2.action, 'GRANT_CURRENCY');

  // Filter by action
  const banLogs = filterAuditLogs(allLogs, { action: 'BAN_PLAYER' });
  assert.equal(banLogs.length, 1);
  assert.equal(banLogs[0].target, 'spammer_99');

  // Filter by search query
  const queryLogs = filterAuditLogs(allLogs, { query: 'points' });
  assert.equal(queryLogs.length, 1);
  assert.equal(queryLogs[0].action, 'GRANT_CURRENCY');

  // CSV export
  const csv = exportAuditLogsToCsv(allLogs);
  assert.ok(csv.includes('"BAN_PLAYER"'));
  assert.ok(csv.includes('"spammer_99"'));
  assert.ok(csv.includes('"critical"'));

  // Moderation on SocialMultiplayerHub
  const hub = new SocialMultiplayerHub();
  const target = hub.registerPlayer({ uid: 'target_uid', displayName: 'Mischief', level: 10 });
  assert.equal(hub.isBanned(target.playerId), false);

  // Ban
  hub.banPlayer(target.playerId, true);
  assert.equal(hub.isBanned(target.playerId), true);
  // Banned player cannot post in general chat
  const bannedChat = hub.postGeneralChat(target.playerId, 'Hello?');
  assert.equal(bannedChat.ok, false);

  // Unban
  hub.banPlayer(target.playerId, false);
  assert.equal(hub.isBanned(target.playerId), false);

  // Mute
  hub.mutePlayer(target.playerId, true);
  assert.equal(hub.isMuted(target.playerId), true);
  const mutedChat = hub.postGeneralChat(target.playerId, 'Can you hear me?');
  assert.equal(mutedChat.ok, false);

  // Unmute
  hub.mutePlayer(target.playerId, false);
  assert.equal(hub.isMuted(target.playerId), false);

  // Grant currency and level
  const currRes = hub.grantPlayerCurrency(target.playerId, 50000);
  assert.equal(currRes.ok, true);
  assert.equal(currRes.newBalance, 55000); // 5000 default + 50000
  const lvlRes = hub.grantPlayerLevel(target.playerId, 100);
  assert.equal(lvlRes.ok, true);
  assert.equal(lvlRes.newLevel, 100);
  assert.equal(hub.lookupPlayerById(target.playerId)?.isVip, true);
});

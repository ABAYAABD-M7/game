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
  computeArcadeRank,
  createDefaultArcadeProgress,
  mergeHighScoreUpdate,
} from './arcadeProgress';
import {
  PIXEL_ART_LEVELS,
  calculatePixelArtAccuracy,
  createEmptyPixelGrid,
  floodFillPixelGrid,
} from './pixelArtLevels';
import { GEO_QUESTIONS, scoreGeographyAnswer } from './geographyQuestions';
import { calculateTypingAccuracy, calculateTypingWpm } from './typingWords';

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
});

test('pixelArtLevels provides 20 valid levels and accurate match/flood-fill math', () => {
  assert.equal(PIXEL_ART_LEVELS.length, 20);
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



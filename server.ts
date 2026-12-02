import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, LiveServerMessage, Modality, ThinkingLevel } from '@google/genai';
import { requireAuth, AuthRequest } from './src/middleware/auth.ts';
import {
  getOrCreateUser,
  getTopLeaderboardSql,
  getUserCreationsSql,
  recordGameResultSql,
  saveAiCreationSql,
} from './src/db/users.ts';
import {
  ALLOWED_MUSIC_MODELS,
  MusicModelId,
  parseUpstreamGeminiError,
  validateChatPayload,
} from './src/utils/aiValidation.ts';
import {
  FeedbackItem,
  INITIAL_SEED_FEEDBACKS,
  isOwnerAuthorized,
  validateFeedbackPayload,
} from './src/utils/feedback.ts';
import {
  classifyDeviceInfo,
  DeviceType,
  normalizeRoomCode,
  OnlineGameType,
} from './src/utils/socialAndMultiplayer.ts';
import { SocialMultiplayerHub } from './src/server/socialHub.ts';
import {
  SESSION_COOKIE_NAME,
  ServerAuthStore,
  buildClearSessionCookieHeader,
  buildSessionCookieHeader,
  parseCookieHeader,
  signSessionToken,
  verifySessionToken,
} from './src/server/authStore.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY environment variable.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withDbTimeout<T>(promise: Promise<T>, timeoutMs: number = 3500): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Database timeout')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function isRequestSecure(req: express.Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') {
    return proto.split(',')[0].trim().toLowerCase() === 'https';
  }
  return false;
}

function classifyServerDevice(
  headers: http.IncomingHttpHeaders,
  explicitType?: unknown,
  explicitLabel?: unknown
): { deviceType: DeviceType; deviceLabel: string } {
  const ua = typeof headers['user-agent'] === 'string' ? headers['user-agent'] : '';
  const chMobileRaw = headers['sec-ch-ua-mobile'];
  const hintMobile =
    typeof chMobileRaw === 'string' ? chMobileRaw.includes('?1') : null;
  const fromHeaders = classifyDeviceInfo(ua, hintMobile);

  const cleanType: DeviceType =
    explicitType === 'mobile' || explicitType === 'pc'
      ? explicitType
      : fromHeaders.deviceType;
  const cleanLabel =
    typeof explicitLabel === 'string' && explicitLabel.trim().length > 0
      ? explicitLabel.trim().slice(0, 32)
      : fromHeaders.deviceLabel;

  return { deviceType: cleanType, deviceLabel: cleanLabel };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '35mb' }));

  // Ensure malformed JSON payloads return JSON instead of Express HTML error pages
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && typeof err === 'object' && 'status' in err && req.path.startsWith('/api')) {
      return res.status(400).json({ error: 'Invalid JSON request payload.' });
    }
    next(err);
  });

  // Health probe (supports EU and Middle East server selector)
  app.get('/api/health', (req, res) => {
    const rawRegion = typeof req.query.region === 'string' ? req.query.region.toLowerCase() : 'eu';
    const region = rawRegion === 'me' ? 'me' : 'eu';
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      region,
      hostRegion: 'europe-west2',
      serverTime: Date.now(),
    });
  });

  const authStore = new ServerAuthStore({
    storageFile: path.resolve(__dirname, '.data', 'auth-accounts.json'),
  });
  // --- Authoritative Social, Friends, Private DMs & Online Playroom Hub ---
  const socialHub = new SocialMultiplayerHub();

  // Hydrate previously persisted real accounts into socialHub (initially offline until heartbeat/WS)
  for (const acc of authStore.getAllAccounts()) {
    socialHub.registerPlayer({
      playerId: acc.playerId,
      uid: acc.uid,
      displayName: acc.displayName,
      level: 1,
      deviceType: acc.deviceType,
      deviceLabel: acc.deviceLabel,
      online: false,
      lastSeenAt: new Date(acc.updatedAt || acc.createdAt || Date.now()).toISOString(),
    });
  }

  // --- Custom Email, Username & Password Authentication + Persistent Session ---
  app.post('/api/auth/login', async (req, res) => {
    try {
      const emailInput = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
      const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';

      const authRes = authStore.loginOrRegister({
        email: emailInput,
        username,
        passcode,
      });

      if (!authRes.ok) {
        return res.status(authRes.status).json({ error: authRes.error });
      }

      const { account } = authRes;

      // Sync to PostgreSQL when available, without blocking cross-device login if DB is cold/unavailable
      try {
        await withDbTimeout(getOrCreateUser(account.uid, account.email, account.displayName));
      } catch (dbErr) {
        console.warn('SQL profile sync skipped during login:', dbErr instanceof Error ? dbErr.message : dbErr);
      }

      const device = classifyServerDevice(req.headers, req.body?.deviceType, req.body?.deviceLabel);
      authStore.updateAccountDevice(account.email, device.deviceType, device.deviceLabel);

      socialHub.registerPlayer({
        playerId: account.playerId,
        uid: account.uid,
        displayName: account.displayName,
        level: 1,
        deviceType: device.deviceType,
        deviceLabel: device.deviceLabel,
        online: true,
      });

      const token = signSessionToken({
        uid: account.uid,
        playerId: account.playerId,
        email: account.email,
        displayName: account.displayName,
      });

      res.setHeader('Set-Cookie', buildSessionCookieHeader(token, isRequestSecure(req)));
      res.setHeader('Cache-Control', 'no-store');

      res.json({
        ok: true,
        token,
        isNewAccount: authRes.isNewAccount,
        user: {
          uid: account.uid,
          playerId: account.playerId,
          email: account.email,
          displayName: account.displayName,
        },
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Authentication failed.';
      res.status(500).json({ error: msg });
    }
  });

  app.get('/api/auth/session', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const authHeader = req.headers.authorization;
    let rawToken: string | undefined;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      rawToken = authHeader.slice('Bearer '.length).trim();
    } else {
      const cookies = parseCookieHeader(req.headers.cookie);
      rawToken = cookies[SESSION_COOKIE_NAME];
    }

    const sessionUser = verifySessionToken(rawToken);
    if (!sessionUser) {
      return res.json({ ok: true, authenticated: false, user: null });
    }

    const device = classifyServerDevice(req.headers);
    authStore.updateAccountDevice(sessionUser.email, device.deviceType, device.deviceLabel);

    socialHub.registerPlayer({
      playerId: sessionUser.playerId,
      uid: sessionUser.uid,
      displayName: sessionUser.displayName,
      level: 1,
      deviceType: device.deviceType,
      deviceLabel: device.deviceLabel,
      online: true,
    });

    return res.json({
      ok: true,
      authenticated: true,
      token: rawToken,
      user: {
        uid: sessionUser.uid,
        playerId: sessionUser.playerId,
        email: sessionUser.email,
        displayName: sessionUser.displayName,
      },
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    res.setHeader('Set-Cookie', buildClearSessionCookieHeader(isRequestSecure(req)));
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  app.post('/api/auth/forgot/request', (req, res) => {
    const emailInput = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const result = authStore.requestPasswordReset(emailInput);
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      email: result.email,
      demoCode: result.code,
      expiresInSeconds: result.expiresInSeconds,
    });
  });

  app.post('/api/auth/forgot/reset', (req, res) => {
    const emailInput = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const codeInput = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const newPasscode = typeof req.body?.newPasscode === 'string' ? req.body.newPasscode.trim() : '';
    const result = authStore.resetPassword({
      email: emailInput,
      code: codeInput,
      newPasscode,
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true });
  });

  app.post('/api/social/presence', (req, res) => {
    const uid = typeof req.body?.uid === 'string' ? req.body.uid.trim() : '';
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
    if (!uid || !displayName) {
      return res.status(400).json({ error: 'uid and displayName are required.' });
    }
    const device = classifyServerDevice(req.headers, req.body?.deviceType, req.body?.deviceLabel);
    const player = socialHub.registerPlayer({
      playerId: typeof req.body?.playerId === 'string' ? req.body.playerId : undefined,
      uid,
      displayName,
      level: Number(req.body?.level || 1),
      avatarPhotoId: typeof req.body?.avatarPhotoId === 'string' ? req.body.avatarPhotoId : undefined,
      deviceType: device.deviceType,
      deviceLabel: device.deviceLabel,
      online: true,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, player });
  });

  app.get('/api/social/player/:playerId', (req, res) => {
    const found = socialHub.lookupPlayerById(req.params.playerId);
    if (!found) {
      return res.status(404).json({ error: 'Player ID not found.' });
    }
    res.json({ ok: true, player: found });
  });

  app.get('/api/social/rooms', (_req, res) => {
    res.json({ ok: true, rooms: socialHub.listPublicRooms() });
  });

  // --- Real-time Player Management & Owner Moderation ---
  app.get('/api/owner/players', (req, res) => {
    const ownerPasscode = (req.headers['x-owner-passcode'] as string) || (req.query.passcode as string) || '';
    const ownerEmail = (req.headers['x-owner-email'] as string) || (req.query.email as string) || '';
    if (!isOwnerAuthorized({ email: ownerEmail, passcode: ownerPasscode })) {
      return res.status(401).json({ error: 'Owner authorization required.' });
    }
    res.json({ ok: true, players: socialHub.getOnlinePlayers() });
  });

  app.post('/api/owner/player/action', (req, res) => {
    const ownerPasscode = (req.headers['x-owner-passcode'] as string) || (req.body?.passcode as string) || '';
    const ownerEmail = (req.headers['x-owner-email'] as string) || (req.body?.email as string) || '';
    if (!isOwnerAuthorized({ email: ownerEmail, passcode: ownerPasscode })) {
      return res.status(401).json({ error: 'Owner authorization required.' });
    }

    const { action, targetPlayerId } = req.body || {};
    if (!targetPlayerId) {
      return res.status(400).json({ error: 'Target player ID is required.' });
    }

    let result: unknown = { ok: true };
    if (action === 'ban') {
      result = socialHub.banPlayer(targetPlayerId, true);
    } else if (action === 'unban') {
      result = socialHub.banPlayer(targetPlayerId, false);
    } else if (action === 'mute') {
      result = socialHub.mutePlayer(targetPlayerId, true);
    } else if (action === 'unmute') {
      result = socialHub.mutePlayer(targetPlayerId, false);
    } else if (action === 'timeout') {
      result = socialHub.timeoutPlayer(targetPlayerId, Number(req.body?.minutes || 5));
    } else if (action === 'grant_currency') {
      result = socialHub.grantPlayerCurrency(targetPlayerId, Number(req.body?.amount || 10000));
    } else if (action === 'grant_level') {
      result = socialHub.grantPlayerLevel(targetPlayerId, Number(req.body?.level || 100));
    } else if (action === 'kick') {
      socialHub.setPlayerOnline(targetPlayerId, false);
      result = { ok: true, kicked: true };
    }

    res.json({ ok: true, action, targetPlayerId, result });
  });

  // Server-side audit logs store
  const serverAuditLogs: any[] = [];
  app.get('/api/owner/audit-logs', (_req, res) => {
    res.json({ ok: true, logs: serverAuditLogs });
  });

  app.post('/api/owner/audit-logs', (req, res) => {
    if (req.body?.action) {
      serverAuditLogs.unshift(req.body);
      if (serverAuditLogs.length > 200) serverAuditLogs.splice(200);
    }
    res.json({ ok: true });
  });

  // --- In-Memory Feedback & Ratings Storage ---
  const feedbackStore: FeedbackItem[] = [...INITIAL_SEED_FEEDBACKS];

  // 1. Submit Feedback (Public for all players & visitors)
  app.post('/api/feedback', (req, res) => {
    try {
      const validation = validateFeedbackPayload(req.body);
      if (!validation.valid) {
        return res.status(400).json({ error: validation.error });
      }

      const id = `fb_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const newFeedback: FeedbackItem = {
        id,
        authorName: String(req.body.authorName).trim(),
        email: typeof req.body.email === 'string' ? req.body.email.trim() : undefined,
        rating: Number(req.body.rating),
        category: req.body.category,
        message: String(req.body.message).trim(),
        status: 'new',
        createdAt: new Date().toISOString(),
      };

      feedbackStore.unshift(newFeedback);
      res.status(201).json({ ok: true, feedback: newFeedback });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to submit feedback.';
      res.status(500).json({ error: msg });
    }
  });

  // 2. View Feedbacks (Owner Dashboard Only)
  app.get('/api/feedback', (req, res) => {
    try {
      const ownerPasscode =
        (req.headers['x-owner-passcode'] as string) ||
        (req.query.passcode as string) ||
        '';
      const ownerEmail =
        (req.headers['x-owner-email'] as string) ||
        (req.query.email as string) ||
        '';
      const ownerUsername =
        (req.headers['x-owner-username'] as string) ||
        (req.query.username as string) ||
        '';

      const isAuthorized = isOwnerAuthorized({
        email: ownerEmail,
        passcode: ownerPasscode,
        username: ownerUsername,
      });

      if (!isAuthorized) {
        return res.status(401).json({
          error: 'Unauthorized: Owner access required to view user feedbacks.',
        });
      }

      res.json({
        ok: true,
        feedbacks: feedbackStore,
      });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to retrieve feedbacks.';
      res.status(500).json({ error: msg });
    }
  });

  // 3. Update Feedback Status (Owner Only)
  app.patch('/api/feedback/:id', (req, res) => {
    try {
      const ownerPasscode =
        (req.headers['x-owner-passcode'] as string) ||
        (req.query.passcode as string) ||
        '';
      const ownerEmail =
        (req.headers['x-owner-email'] as string) ||
        (req.query.email as string) ||
        '';
      const ownerUsername =
        (req.headers['x-owner-username'] as string) ||
        (req.query.username as string) ||
        '';

      if (!isOwnerAuthorized({ email: ownerEmail, passcode: ownerPasscode, username: ownerUsername })) {
        return res.status(401).json({ error: 'Unauthorized: Owner access required.' });
      }

      const id = req.params.id;
      const target = feedbackStore.find((f) => f.id === id);
      if (!target) {
        return res.status(404).json({ error: 'Feedback not found.' });
      }

      if (['new', 'reviewed', 'starred'].includes(req.body?.status)) {
        target.status = req.body.status;
      }

      res.json({ ok: true, feedback: target });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to update feedback.';
      res.status(500).json({ error: msg });
    }
  });

  // 4. Delete Feedback (Owner Only)
  app.delete('/api/feedback/:id', (req, res) => {
    try {
      const ownerPasscode =
        (req.headers['x-owner-passcode'] as string) ||
        (req.query.passcode as string) ||
        '';
      const ownerEmail =
        (req.headers['x-owner-email'] as string) ||
        (req.query.email as string) ||
        '';
      const ownerUsername =
        (req.headers['x-owner-username'] as string) ||
        (req.query.username as string) ||
        '';

      if (!isOwnerAuthorized({ email: ownerEmail, passcode: ownerPasscode, username: ownerUsername })) {
        return res.status(401).json({ error: 'Unauthorized: Owner access required.' });
      }

      const id = req.params.id;
      const index = feedbackStore.findIndex((f) => f.id === id);
      if (index === -1) {
        return res.status(404).json({ error: 'Feedback not found.' });
      }

      feedbackStore.splice(index, 1);
      res.json({ ok: true });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to delete feedback.';
      res.status(500).json({ error: msg });
    }
  });

  // --- Cloud SQL User & Game Persistence Routes ---
  app.post('/api/user/sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || `${uid}@firebase.local`;
      const displayName =
        (typeof req.body?.displayName === 'string' && req.body.displayName.trim()) ||
        req.user!.name ||
        email.split('@')[0];
      const user = await getOrCreateUser(uid, email, displayName);
      res.json({ user });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to sync user.';
      res.status(500).json({ error: msg });
    }
  });

  app.get('/api/leaderboard', async (_req, res) => {
    try {
      const entries = await withDbTimeout(getTopLeaderboardSql(10));
      res.json({ entries });
    } catch (error: unknown) {
      console.warn('Leaderboard SQL fallback:', error instanceof Error ? error.message : error);
      res.json({ entries: [] });
    }
  });

  app.post('/api/game/result', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || `${uid}@firebase.local`;
      const displayName = req.user!.name || email.split('@')[0];
      const gameType = typeof req.body?.gameType === 'string' ? req.body.gameType : 'trivia';
      const score = Number(req.body?.score || 0);
      const won = Boolean(req.body?.won);
      const xpEarned = typeof req.body?.xpEarned === 'number' ? req.body.xpEarned : undefined;

      const user = await recordGameResultSql({
        uid,
        email,
        displayName,
        gameType,
        score,
        won,
        xpEarned,
      });
      res.json({ user });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to save game result.';
      res.status(500).json({ error: msg });
    }
  });

  app.get('/api/creations', requireAuth, async (req: AuthRequest, res) => {
    try {
      const creations = await getUserCreationsSql(req.user!.uid);
      res.json({ creations });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to load creations.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/creations', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || `${uid}@firebase.local`;
      const displayName = req.user!.name || email.split('@')[0];
      const kind = typeof req.body?.kind === 'string' ? req.body.kind : 'chat';
      const model = typeof req.body?.model === 'string' ? req.body.model : 'gemini-4-hydrogen';
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt : '';
      const summary = typeof req.body?.summary === 'string' ? req.body.summary : '';
      if (!prompt.trim()) {
        return res.status(400).json({ error: 'Prompt is required.' });
      }
      const created = await saveAiCreationSql({
        uid,
        email,
        displayName,
        kind,
        model,
        prompt,
        summary,
      });
      res.json({ creation: created });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to save creation.';
      res.status(500).json({ error: msg });
    }
  });

  // --- Gemini AI Studio Endpoints (Strictly Server-Side) ---

  // 1. Multi-turn Gemini Chatbot
  app.post('/api/ai/chat', async (req, res) => {
    const parsed = validateChatPayload(req.body);
    if (!parsed.valid) {
      return res.status(400).json({ error: parsed.error });
    }

    try {
      const ai = getAiClient();
      const contents = [
        ...parsed.history.map((turn) => ({
          role: turn.role,
          parts: [{ text: turn.text }],
        })),
        {
          role: 'user' as const,
          parts: [{ text: parsed.message }],
        },
      ];

      const config: {
        systemInstruction?: string;
        thinkingConfig?: { thinkingLevel: ThinkingLevel };
      } = {};

      if (parsed.systemInstruction) {
        config.systemInstruction = parsed.systemInstruction;
      }

      if (parsed.model === 'gemini-4-carbon') {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
      } else if (parsed.model === 'gemini-4-neon') {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.MEDIUM };
      } else if (parsed.model === 'gemini-3.1-flash-lite') {
        config.thinkingConfig = { thinkingLevel: ThinkingLevel.MINIMAL };
      }

      let usedModel = parsed.model;
      let response;
      try {
        response = await ai.models.generateContent({
          model: parsed.model,
          contents,
          config,
        });
      } catch (primaryErr) {
        const primaryParsed = parseUpstreamGeminiError(primaryErr, parsed.model);
        if (primaryParsed.status === 503 && parsed.model === 'gemini-4-hydrogen') {
          usedModel = 'gemini-3.1-flash-lite';
          response = await ai.models.generateContent({
            model: usedModel,
            contents,
            config: {
              ...(parsed.systemInstruction ? { systemInstruction: parsed.systemInstruction } : {}),
              thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
            },
          });
        } else {
          throw primaryErr;
        }
      }

      res.json({
        text: response.text ?? '',
        model: usedModel,
      });
    } catch (err) {
      const parsedErr = parseUpstreamGeminiError(err, parsed.model);
      res.status(parsedErr.status).json({
        error: parsedErr.message,
        requiresPaidKey: parsedErr.requiresPaidKey,
      });
    }
  });

  // 2. Create & Edit Images (gemini-nano-banana-2.1)
  app.post('/api/ai/image', async (req, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const aspectRatio =
      typeof req.body?.aspectRatio === 'string' &&
      ['1:1', '16:9', '9:16', '4:3', '3:4'].includes(req.body.aspectRatio)
        ? req.body.aspectRatio
        : '1:1';
    const imageSize =
      typeof req.body?.imageSize === 'string' && ['1K', '2K'].includes(req.body.imageSize)
        ? req.body.imageSize
        : '1K';
    const sourceImageBase64 =
      typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const sourceMimeType =
      typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'image/png';

    const modelId = 'gemini-nano-banana-2.1';

    if (!prompt || prompt.length > 2000) {
      return res.status(400).json({ error: 'Prompt must be between 1 and 2000 characters.' });
    }

    try {
      const ai = getAiClient();
      const parts: Array<{ text?: string; inlineData?: { data: string; mimeType: string } }> = [];

      if (sourceImageBase64) {
        parts.push({
          inlineData: {
            data: sourceImageBase64,
            mimeType: sourceMimeType,
          },
        });
      }
      parts.push({ text: prompt });

      const response = await ai.models.generateContent({
        model: modelId,
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio,
            imageSize,
          },
        },
      });

      let imageDataUrl: string | null = null;
      let caption = '';

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          imageDataUrl = `data:${mime};base64,${part.inlineData.data}`;
        } else if (part.text) {
          caption += part.text;
        }
      }

      if (!imageDataUrl) {
        return res.status(502).json({
          error: caption || 'The model did not return an image part.',
        });
      }

      res.json({
        imageDataUrl,
        caption,
        model: modelId,
      });
    } catch (err) {
      const parsedErr = parseUpstreamGeminiError(err, modelId);
      res.status(parsedErr.status).json({
        error: parsedErr.message,
        requiresPaidKey: parsedErr.requiresPaidKey,
      });
    }
  });

  // 3. Music Generation (lyria-3-clip-preview / lyria-3-pro-preview)
  app.post('/api/ai/music', async (req, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const rawModel = typeof req.body?.model === 'string' ? req.body.model : 'lyria-3-clip-preview';
    const modelId: MusicModelId = ALLOWED_MUSIC_MODELS.includes(rawModel as MusicModelId)
      ? (rawModel as MusicModelId)
      : 'lyria-3-clip-preview';
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const mimeTypeInput = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'image/jpeg';

    if (!prompt || prompt.length > 2000) {
      return res.status(400).json({ error: 'Music prompt must be between 1 and 2000 characters.' });
    }

    try {
      const ai = getAiClient();
      const contents = imageBase64
        ? {
            parts: [
              { text: prompt },
              { inlineData: { data: imageBase64, mimeType: mimeTypeInput } },
            ],
          }
        : prompt;

      const stream = await ai.models.generateContentStream({
        model: modelId,
        contents,
      });

      const audioChunks: Buffer[] = [];
      let lyrics = '';
      let mimeType = 'audio/mpeg';

      for await (const chunk of stream) {
        const parts = chunk.candidates?.[0]?.content?.parts;
        if (!parts) continue;
        for (const part of parts) {
          if (part.inlineData?.data) {
            if (audioChunks.length === 0 && part.inlineData.mimeType) {
              mimeType = part.inlineData.mimeType;
            }
            audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
          }
          if (part.text) {
            lyrics += part.text;
          }
        }
      }

      if (audioChunks.length === 0) {
        return res.status(502).json({
          error: 'No audio data returned by Lyria.',
        });
      }

      const audioBase64 = Buffer.concat(audioChunks).toString('base64');
      res.json({
        audioDataUrl: `data:${mimeType};base64,${audioBase64}`,
        lyrics: lyrics.trim(),
        mimeType,
        model: modelId,
      });
    } catch (err) {
      const parsedErr = parseUpstreamGeminiError(err, modelId);
      res.status(parsedErr.status).json({
        error: parsedErr.message,
        requiresPaidKey: parsedErr.requiresPaidKey,
      });
    }
  });

  // 4. Video Generation from Text or Image Animation (gemini-omni-1.2-flash via Interactions API)
  app.post('/api/ai/video', async (req, res) => {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const aspectRatio = req.body?.aspectRatio === '9:16' ? '9:16' : '16:9';
    const imageBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64.trim() : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'image/png';
    const modelId = 'gemini-omni-1.2-flash';

    if (!prompt || prompt.length > 2000) {
      return res.status(400).json({ error: 'Video prompt must be between 1 and 2000 characters.' });
    }

    try {
      const ai = getAiClient();
      const input = imageBase64
        ? [
            {
              type: 'image' as const,
              mime_type: mimeType,
              data: imageBase64,
            },
            {
              type: 'text' as const,
              text: prompt,
            },
          ]
        : prompt;

      const interaction = await ai.interactions.create(
        {
          model: modelId,
          input,
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: aspectRatio,
          },
        },
        { timeout: 300000 }
      );

      const videoPart = interaction.output_video;
      if (videoPart?.data) {
        const outMime = videoPart.mime_type || 'video/mp4';
        return res.json({
          videoDataUrl: `data:${outMime};base64,${videoPart.data}`,
          mimeType: outMime,
          model: modelId,
        });
      }
      if (videoPart?.uri) {
        return res.json({
          videoUri: videoPart.uri,
          mimeType: videoPart.mime_type || 'video/mp4',
          model: modelId,
        });
      }

      return res.status(502).json({
        error: 'Video interaction completed without video output.',
      });
    } catch (err) {
      const parsedErr = parseUpstreamGeminiError(err, modelId);
      res.status(parsedErr.status).json({
        error: parsedErr.message,
        requiresPaidKey: parsedErr.requiresPaidKey,
      });
    }
  });

  // 5. Audio Transcription (gemini-3.5-transcribe)
  app.post('/api/ai/transcribe', async (req, res) => {
    const audioBase64 = typeof req.body?.audioBase64 === 'string' ? req.body.audioBase64.trim() : '';
    const mimeType = typeof req.body?.mimeType === 'string' ? req.body.mimeType.trim() : 'audio/webm';
    const languageHint = typeof req.body?.lang === 'string' ? req.body.lang : 'auto';
    const modelId = 'gemini-3.5-transcribe';

    if (!audioBase64) {
      return res.status(400).json({ error: 'Audio recording data is required.' });
    }

    try {
      const ai = getAiClient();
      const promptText =
        languageHint === 'ar'
          ? 'Transcribe this audio accurately in its spoken language (Arabic/English).'
          : 'Transcribe this audio accurately.';

      const response = await ai.models.generateContent({
        model: modelId,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: audioBase64,
              },
            },
            { text: promptText },
          ],
        },
      });

      res.json({
        transcript: response.text ?? '',
        model: modelId,
      });
    } catch (err) {
      const parsedErr = parseUpstreamGeminiError(err, modelId);
      res.status(parsedErr.status).json({
        error: parsedErr.message,
        requiresPaidKey: parsedErr.requiresPaidKey,
      });
    }
  });

  // Ensure unknown /api/* routes ALWAYS return JSON rather than SPA HTML
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // JSON error handler for any uncaught Express API errors
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (req.path.startsWith('/api')) {
      const msg = err instanceof Error ? err.message : 'Internal server error.';
      return res.status(500).json({ error: msg });
    }
    next(err);
  });

  // Frontend middleware / static serving
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);

  // --- Live Voice Conversations WebSocket Bridge (gemini-3.8-live) & Social Multiplayer Hub (/ws/social) ---
  const wss = new WebSocketServer({ noServer: true });
  const socialWss = new WebSocketServer({ noServer: true });

  const socketToPlayerId = new Map<WebSocket, string>();
  const playerSockets = new Map<string, Set<WebSocket>>();
  const socketRoomCode = new Map<WebSocket, string>();
  const socketDeviceInfo = new WeakMap<WebSocket, { deviceType: DeviceType; deviceLabel: string }>();

  const sendJson = (ws: WebSocket, payload: unknown) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const broadcastAllSocial = (payload: unknown) => {
    const serialized = JSON.stringify(payload);
    for (const client of socialWss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  };

  const sendToPlayer = (playerId: string, payload: unknown) => {
    const sockets = playerSockets.get(playerId);
    if (!sockets) return;
    const serialized = JSON.stringify(payload);
    for (const s of sockets) {
      if (s.readyState === WebSocket.OPEN) {
        s.send(serialized);
      }
    }
  };

  const broadcastToRoom = (roomCode: string, payload: unknown) => {
    const room = socialHub.getRoom(roomCode);
    if (!room) return;
    const serialized = JSON.stringify(payload);
    const seen = new Set<WebSocket>();
    for (const p of room.participants) {
      const sockets = playerSockets.get(p.playerId);
      if (!sockets) continue;
      for (const s of sockets) {
        if (!seen.has(s) && s.readyState === WebSocket.OPEN) {
          seen.add(s);
          s.send(serialized);
        }
      }
    }
  };

  const sendFriendsUpdate = (playerId: string) => {
    sendToPlayer(playerId, {
      type: 'friends:state',
      ...socialHub.getFriendsStateForPlayer(playerId),
    });
  };

  socialWss.on('connection', (ws: WebSocket) => {
    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          [key: string]: unknown;
        };
        const type = msg.type;
        if (!type) return;

        if (type === 'social:register') {
          const prevPid = socketToPlayerId.get(ws);
          const wsDevice = socketDeviceInfo.get(ws);
          const resolvedDeviceType: DeviceType | undefined =
            msg.deviceType === 'mobile' || msg.deviceType === 'pc'
              ? msg.deviceType
              : wsDevice?.deviceType;
          const resolvedDeviceLabel =
            typeof msg.deviceLabel === 'string' && msg.deviceLabel.trim()
              ? msg.deviceLabel.trim().slice(0, 32)
              : wsDevice?.deviceLabel;

          const profile = socialHub.registerPlayer({
            playerId: typeof msg.playerId === 'string' ? msg.playerId : undefined,
            uid: typeof msg.uid === 'string' ? msg.uid : 'guest',
            displayName: typeof msg.displayName === 'string' ? msg.displayName : 'Player',
            level: Number(msg.level || 1),
            avatarPhotoId: typeof msg.avatarPhotoId === 'string' ? msg.avatarPhotoId : undefined,
            deviceType: resolvedDeviceType,
            deviceLabel: resolvedDeviceLabel,
            online: true,
          });

          if (prevPid && prevPid !== profile.playerId) {
            playerSockets.get(prevPid)?.delete(ws);
            if (playerSockets.get(prevPid)?.size === 0) {
              socialHub.setPlayerOnline(prevPid, false);
            }
          }

          socketToPlayerId.set(ws, profile.playerId);
          if (!playerSockets.has(profile.playerId)) {
            playerSockets.set(profile.playerId, new Set());
          }
          playerSockets.get(profile.playerId)!.add(ws);

          sendJson(ws, {
            type: 'social:welcome',
            player: profile,
            generalChat: socialHub.getGeneralChatHistory(),
            publicRooms: socialHub.listPublicRooms(),
            friendsState: socialHub.getFriendsStateForPlayer(profile.playerId),
          });
          broadcastAllSocial({ type: 'rooms:public_list', rooms: socialHub.listPublicRooms() });
          return;
        }

        const myPlayerId = socketToPlayerId.get(ws);
        if (!myPlayerId) {
          sendJson(ws, { type: 'social:error', error: 'Register your player first.' });
          return;
        }

        if (type === 'chat:general:send') {
          const res = socialHub.postGeneralChat(myPlayerId, String(msg.text || ''));
          if (!res.ok) {
            sendJson(ws, { type: 'social:error', error: res.error });
            return;
          }
          broadcastAllSocial({ type: 'chat:general:new', message: res.message });
          return;
        }

        if (type === 'friend:lookup') {
          const found = socialHub.lookupPlayerById(String(msg.targetPlayerId || ''));
          sendJson(ws, { type: 'friend:lookup_result', player: found });
          return;
        }

        if (type === 'friend:request') {
          const res = socialHub.sendFriendRequest(myPlayerId, String(msg.targetPlayerId || ''));
          if (!res.ok) {
            sendJson(ws, { type: 'social:error', error: res.error });
            return;
          }
          sendFriendsUpdate(res.request.fromPlayerId);
          sendFriendsUpdate(res.request.toPlayerId);
          sendJson(ws, {
            type: 'social:notice',
            message: res.autoAccepted
              ? `You are now friends with ${res.request.toName}!`
              : `Friend request sent to ${res.request.toName} (${res.request.toPlayerId}).`,
          });
          return;
        }

        if (type === 'friend:respond') {
          const action = msg.action === 'accepted' ? 'accepted' : 'declined';
          const res = socialHub.respondFriendRequest(myPlayerId, String(msg.requestId || ''), action);
          if (!res.ok) {
            sendJson(ws, { type: 'social:error', error: res.error });
            return;
          }
          sendFriendsUpdate(res.request.fromPlayerId);
          sendFriendsUpdate(res.request.toPlayerId);
          return;
        }

        if (type === 'dm:history') {
          const friendPid = String(msg.friendPlayerId || '');
          const messages = socialHub.getDirectMessages(myPlayerId, friendPid);
          sendJson(ws, { type: 'dm:history', friendPlayerId: friendPid, messages });
          return;
        }

        if (type === 'dm:send') {
          const friendPid = String(msg.friendPlayerId || '');
          const res = socialHub.sendDirectMessage(myPlayerId, friendPid, String(msg.text || ''));
          if (!res.ok) {
            sendJson(ws, { type: 'social:error', error: res.error });
            return;
          }
          sendToPlayer(myPlayerId, {
            type: 'dm:new',
            peerPlayerId: friendPid,
            message: res.message,
          });
          sendToPlayer(friendPid, {
            type: 'dm:new',
            peerPlayerId: myPlayerId,
            message: res.message,
          });
          return;
        }

        if (type === 'room:create') {
          const prevCode = socketRoomCode.get(ws);
          if (prevCode) {
            const left = socialHub.leaveRoom(myPlayerId, prevCode);
            socketRoomCode.delete(ws);
            if (left) broadcastToRoom(prevCode, { type: 'room:state', room: left });
          }

          const res = socialHub.createRoom(myPlayerId, {
            gameType: (msg.gameType as OnlineGameType) || 'xo',
            isPrivate: Boolean(msg.isPrivate),
            roomCode: typeof msg.roomCode === 'string' ? msg.roomCode : undefined,
          });
          if (!res.ok) {
            sendJson(ws, { type: 'social:error', error: res.error });
            return;
          }
          socketRoomCode.set(ws, res.room.roomCode);
          sendJson(ws, { type: 'room:state', room: res.room });
          broadcastAllSocial({ type: 'rooms:public_list', rooms: socialHub.listPublicRooms() });
          return;
        }

        if (type === 'room:join') {
          const targetCode = normalizeRoomCode(String(msg.roomCode || ''));
          const prevCode = socketRoomCode.get(ws);
          if (prevCode && prevCode !== targetCode) {
            const left = socialHub.leaveRoom(myPlayerId, prevCode);
            socketRoomCode.delete(ws);
            if (left) broadcastToRoom(prevCode, { type: 'room:state', room: left });
          }

          const res = socialHub.joinRoom(myPlayerId, targetCode);
          if (!res.ok) {
            sendJson(ws, { type: 'social:error', error: res.error });
            return;
          }
          socketRoomCode.set(ws, res.room.roomCode);
          broadcastToRoom(res.room.roomCode, { type: 'room:state', room: res.room });
          broadcastAllSocial({ type: 'rooms:public_list', rooms: socialHub.listPublicRooms() });
          return;
        }

        if (type === 'room:leave') {
          const code = normalizeRoomCode(String(msg.roomCode || socketRoomCode.get(ws) || ''));
          if (code) {
            const updated = socialHub.leaveRoom(myPlayerId, code);
            socketRoomCode.delete(ws);
            sendJson(ws, { type: 'room:left', roomCode: code });
            if (updated) {
              broadcastToRoom(code, { type: 'room:state', room: updated });
            }
            broadcastAllSocial({ type: 'rooms:public_list', rooms: socialHub.listPublicRooms() });
          }
          return;
        }

        if (type === 'room:move') {
          const code = String(msg.roomCode || socketRoomCode.get(ws) || '');
          const res = socialHub.submitRoomMove(myPlayerId, code, {
            kind: msg.kind as 'xo_move' | 'trivia_answer' | 'word_guess',
            cellIndex: typeof msg.cellIndex === 'number' ? msg.cellIndex : undefined,
            optionIndex: typeof msg.optionIndex === 'number' ? msg.optionIndex : undefined,
            guess: typeof msg.guess === 'string' ? msg.guess : undefined,
          });
          if (!res.ok) {
            sendJson(ws, { type: 'social:error', error: res.error });
            return;
          }
          broadcastToRoom(res.room.roomCode, { type: 'room:state', room: res.room });
          return;
        }

        if (type === 'room:reset') {
          const code = String(msg.roomCode || socketRoomCode.get(ws) || '');
          const nextGame =
            typeof msg.gameType === 'string' ? (msg.gameType as OnlineGameType) : undefined;
          const res = socialHub.resetRoomMatch(myPlayerId, code, nextGame);
          if (!res.ok) {
            sendJson(ws, { type: 'social:error', error: res.error });
            return;
          }
          broadcastToRoom(res.room.roomCode, { type: 'room:state', room: res.room });
          return;
        }

        if (type === 'room:chat:send') {
          const code = String(msg.roomCode || socketRoomCode.get(ws) || '');
          const res = socialHub.sendRoomChat(myPlayerId, code, String(msg.text || ''));
          if (!res.ok) {
            sendJson(ws, { type: 'social:error', error: res.error });
            return;
          }
          broadcastToRoom(res.room.roomCode, { type: 'room:chat:new', roomCode: res.room.roomCode, message: res.message });
          return;
        }

        if (type === 'room:voice_state') {
          const code = String(msg.roomCode || socketRoomCode.get(ws) || '');
          const updated = socialHub.updateParticipantVoiceState(myPlayerId, code, {
            micMuted: typeof msg.micMuted === 'boolean' ? msg.micMuted : undefined,
            speaking: typeof msg.speaking === 'boolean' ? msg.speaking : undefined,
          });
          if (updated) {
            broadcastToRoom(updated.roomCode, { type: 'room:state', room: updated });
          }
          return;
        }

        if (type === 'room:invite_friend') {
          const friendPid = String(msg.friendPlayerId || '');
          const roomCode = normalizeRoomCode(String(msg.roomCode || socketRoomCode.get(ws) || ''));
          const sender = socialHub.lookupPlayerById(myPlayerId);
          if (sender && roomCode) {
            sendToPlayer(friendPid, {
              type: 'room:invite',
              fromPlayer: sender,
              roomCode,
            });
          }
          return;
        }

        if (type === 'rtc:signal') {
          const targetPid = String(msg.targetPlayerId || '');
          const roomCode = normalizeRoomCode(String(msg.roomCode || socketRoomCode.get(ws) || ''));
          const room = socialHub.getRoom(roomCode);
          if (!room) return;
          const bothInRoom =
            room.participants.some((p) => p.playerId === myPlayerId) &&
            room.participants.some((p) => p.playerId === targetPid);
          if (!bothInRoom) return;

          sendToPlayer(targetPid, {
            type: 'rtc:signal',
            roomCode: room.roomCode,
            fromPlayerId: myPlayerId,
            signalType: msg.signalType,
            data: msg.data,
          });
          return;
        }
      } catch {
        // ignore malformed social frames
      }
    });

    ws.on('close', () => {
      const pid = socketToPlayerId.get(ws);
      const code = socketRoomCode.get(ws);
      socketToPlayerId.delete(ws);
      socketRoomCode.delete(ws);

      if (pid) {
        const set = playerSockets.get(pid);
        if (set) {
          set.delete(ws);
          if (set.size === 0) {
            playerSockets.delete(pid);
            socialHub.setPlayerOnline(pid, false);
          }
        }
        if (code) {
          const updated = socialHub.leaveRoom(pid, code);
          if (updated) {
            broadcastToRoom(code, { type: 'room:state', room: updated });
          }
          broadcastAllSocial({ type: 'rooms:public_list', rooms: socialHub.listPublicRooms() });
        }
      }
    });
  });

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (reqUrl.pathname === '/live') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, reqUrl);
        });
      } else if (reqUrl.pathname === '/ws/social') {
        const deviceInfo = classifyServerDevice(req.headers);
        socialWss.handleUpgrade(req, socket, head, (ws) => {
          socketDeviceInfo.set(ws, deviceInfo);
          socialWss.emit('connection', ws, reqUrl);
        });
      } else {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs: WebSocket, reqUrl: URL) => {
    const voiceParam = reqUrl.searchParams.get('voice') || 'Zephyr';
    const validVoices = ['Puck', 'Charon', 'Kore', 'Fenrir', 'Zephyr'];
    const voiceName = validVoices.includes(voiceParam) ? voiceParam : 'Zephyr';
    const langParam = reqUrl.searchParams.get('lang') === 'ar' ? 'ar' : 'en';

    const systemInstruction =
      langParam === 'ar'
        ? 'أنت المساعد الصوتي الذكي في بوابة ألعاب إلياس. تحدث بود ووضوح وباللغة العربية أو الإنجليزية حسب كلام المستخدم.'
        : 'You are the friendly real-time voice companion inside Bawabat Al-Aab Ilyas game portal. Respond concisely and warmly in English or Arabic matching the user.';

    let liveSession: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;

    try {
      const ai = getAiClient();
      liveSession = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
        },
        callbacks: {
          onopen: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ status: 'connected', voice: voiceName }));
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== WebSocket.OPEN) return;
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(JSON.stringify({ inputTranscript: content.inputTranscription.text }));
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(JSON.stringify({ outputTranscript: content.outputTranscription.text }));
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onerror: (err: unknown) => {
            if (clientWs.readyState === WebSocket.OPEN) {
              const msg = err instanceof Error ? err.message : 'Live session error';
              clientWs.send(JSON.stringify({ error: msg }));
            }
          },
          onclose: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.send(JSON.stringify({ status: 'closed' }));
            }
          },
        },
      });
    } catch (err) {
      const parsedErr = parseUpstreamGeminiError(err, 'gemini-3.8-live');
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify({ error: parsedErr.message }));
        clientWs.close();
      }
      return;
    }

    clientWs.on('message', (raw) => {
      if (!liveSession) return;
      try {
        const payload = JSON.parse(raw.toString()) as { audio?: string; text?: string };
        if (payload.audio) {
          liveSession.sendRealtimeInput({
            audio: { data: payload.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (payload.text) {
          liveSession.sendRealtimeInput({
            text: payload.text,
          });
        }
      } catch {
        // ignore malformed frames
      }
    });

    clientWs.on('close', () => {
      try {
        liveSession?.close();
      } catch {
        // ignore close errors
      }
      liveSession = null;
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Bawabat Al-A'ab Ilyas server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});

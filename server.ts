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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '35mb' }));

  // Health probe
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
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
      const entries = await getTopLeaderboardSql(10);
      res.json({ entries });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Failed to fetch leaderboard.';
      res.status(500).json({ error: msg });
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

  // --- Live Voice Conversations WebSocket Bridge (gemini-3.8-live) ---
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
      if (reqUrl.pathname === '/live') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, reqUrl);
        });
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

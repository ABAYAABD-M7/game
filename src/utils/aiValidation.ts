export type ChatModelId =
  | 'gemini-4-hydrogen'
  | 'gemini-3.1-flash-lite'
  | 'gemini-4-neon'
  | 'gemini-4-carbon';

export type MusicModelId = 'lyria-3-clip-preview' | 'lyria-3-pro-preview';
export type VideoAspectRatio = '16:9' | '9:16';
export type ImageAspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
export type ImageSize = '1K' | '2K';

export const ALLOWED_CHAT_MODELS: readonly ChatModelId[] = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'gemini-4-neon',
  'gemini-4-carbon',
];

export const ALLOWED_MUSIC_MODELS: readonly MusicModelId[] = [
  'lyria-3-clip-preview',
  'lyria-3-pro-preview',
];

export const PAID_MODELS = new Set<string>([
  'gemini-4-carbon',
  'gemini-4-neon',
  'gemini-nano-banana-2.1',
  'gemini-omni-1.2-flash',
  'lyria-3-clip-preview',
  'lyria-3-pro-preview',
]);

export interface ChatTurn {
  role: 'user' | 'model';
  text: string;
}

export function validateChatPayload(body: unknown): {
  valid: boolean;
  error?: string;
  model: ChatModelId;
  message: string;
  systemInstruction: string;
  history: ChatTurn[];
} {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const rawModel = typeof b.model === 'string' ? b.model : 'gemini-4-hydrogen';
  const model: ChatModelId = ALLOWED_CHAT_MODELS.includes(rawModel as ChatModelId)
    ? (rawModel as ChatModelId)
    : 'gemini-4-hydrogen';

  const message = typeof b.message === 'string' ? b.message.trim() : '';
  if (!message || message.length > 8000) {
    return {
      valid: false,
      error: 'Message must be between 1 and 8000 characters.',
      model,
      message: '',
      systemInstruction: '',
      history: [],
    };
  }

  const systemInstruction =
    typeof b.systemInstruction === 'string' ? b.systemInstruction.trim().slice(0, 2000) : '';

  const rawHistory = Array.isArray(b.history) ? b.history : [];
  const history: ChatTurn[] = rawHistory
    .filter(
      (item): item is { role: unknown; text: unknown } =>
        Boolean(item && typeof item === 'object')
    )
    .map((item) => ({
      role: (item.role === 'model' ? 'model' : 'user') as 'user' | 'model',
      text: typeof item.text === 'string' ? item.text.trim().slice(0, 8000) : '',
    }))
    .filter((item) => item.text.length > 0)
    .slice(-24);

  return {
    valid: true,
    model,
    message,
    systemInstruction,
    history,
  };
}

function extractReadableErrorMessage(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: { message?: string }; message?: string };
      if (parsed?.error?.message) return parsed.error.message;
      if (parsed?.message) return parsed.message;
    } catch {
      // ignore non-JSON
    }
  }
  return trimmed;
}

export function parseUpstreamGeminiError(err: unknown, modelId: string): {
  status: number;
  message: string;
  requiresPaidKey: boolean;
} {
  const raw = err instanceof Error ? err.message : String(err);
  const readable = extractReadableErrorMessage(raw);
  const lower = readable.toLowerCase();
  const rawLower = raw.toLowerCase();
  const isPaidModel = PAID_MODELS.has(modelId);

  if (lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('missing gemini_api_key')) {
    return {
      status: 400,
      message: 'Gemini API key is missing or invalid. Please configure GEMINI_API_KEY in Settings > Secrets.',
      requiresPaidKey: isPaidModel,
    };
  }
  if (rawLower.includes('503') || rawLower.includes('unavailable') || lower.includes('high demand')) {
    return {
      status: 503,
      message: `${modelId} is experiencing temporary high demand. Please retry in a moment or switch to gemini-3.1-flash-lite.`,
      requiresPaidKey: isPaidModel,
    };
  }
  if (rawLower.includes('resource_exhausted') || rawLower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: isPaidModel
        ? `${modelId} requires a billing-enabled paid API key or has reached quota. Select a paid key in Settings > Secrets.`
        : 'Rate limit or quota reached for this Gemini model. Please try again shortly.',
      requiresPaidKey: isPaidModel,
    };
  }
  if (rawLower.includes('permission_denied') || rawLower.includes('403')) {
    return {
      status: 403,
      message: isPaidModel
        ? `Access denied for ${modelId}. This model requires a paid Gemini API key configured in Settings > Secrets.`
        : 'Permission denied by Gemini API. Verify your API key in Settings > Secrets.',
      requiresPaidKey: isPaidModel,
    };
  }
  if (rawLower.includes('not_found') || rawLower.includes('404')) {
    return {
      status: 404,
      message: `Model ${modelId} was not found or is unavailable for the current API key.`,
      requiresPaidKey: isPaidModel,
    };
  }

  return {
    status: 502,
    message: readable || `Failed to run ${modelId}.`,
    requiresPaidKey: isPaidModel,
  };
}

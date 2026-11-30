export interface TypingWordEntry {
  text: string;
  tier: 1 | 2 | 3;
}

export const TYPING_WORDS_EN: TypingWordEntry[] = [
  { text: 'oasis', tier: 1 },
  { text: 'neon', tier: 1 },
  { text: 'pulse', tier: 1 },
  { text: 'dune', tier: 1 },
  { text: 'pixel', tier: 1 },
  { text: 'spark', tier: 1 },
  { text: 'laser', tier: 1 },
  { text: 'orbit', tier: 1 },
  { text: 'flash', tier: 1 },
  { text: 'palm', tier: 1 },
  { text: 'cipher', tier: 2 },
  { text: 'beacon', tier: 2 },
  { text: 'matrix', tier: 2 },
  { text: 'arcade', tier: 2 },
  { text: 'mirage', tier: 2 },
  { text: 'prism', tier: 2 },
  { text: 'vector', tier: 2 },
  { text: 'horizon', tier: 2 },
  { text: 'atlas', tier: 2 },
  { text: 'kinetic', tier: 2 },
  { text: 'quantum', tier: 3 },
  { text: 'sanctuary', tier: 3 },
  { text: 'velocity', tier: 3 },
  { text: 'starlight', tier: 3 },
  { text: 'labyrinth', tier: 3 },
  { text: 'sovereign', tier: 3 },
  { text: 'telemetry', tier: 3 },
  { text: 'algorithm', tier: 3 },
];

export const TYPING_WORDS_AR: TypingWordEntry[] = [
  { text: 'واحة', tier: 1 },
  { text: 'نور', tier: 1 },
  { text: 'نجم', tier: 1 },
  { text: 'قمر', tier: 1 },
  { text: 'رمال', tier: 1 },
  { text: 'بدر', tier: 1 },
  { text: 'برق', tier: 1 },
  { text: 'صقر', tier: 1 },
  { text: 'فجر', tier: 1 },
  { text: 'أمل', tier: 1 },
  { text: 'إلياس', tier: 2 },
  { text: 'صحراء', tier: 2 },
  { text: 'نخيل', tier: 2 },
  { text: 'إبداع', tier: 2 },
  { text: 'شجاعة', tier: 2 },
  { text: 'تحدي', tier: 2 },
  { text: 'سريع', tier: 2 },
  { text: 'ذكاء', tier: 2 },
  { text: 'فضاء', tier: 2 },
  { text: 'نيون', tier: 2 },
  { text: 'إنجازات', tier: 3 },
  { text: 'استراتيجية', tier: 3 },
  { text: 'مغامرة', tier: 3 },
  { text: 'خوارزمية', tier: 3 },
  { text: 'المستقبل', tier: 3 },
  { text: 'انتصار', tier: 3 },
];

export function calculateTypingWpm(correctChars: number, elapsedSeconds: number): number {
  if (correctChars <= 0 || elapsedSeconds <= 0) return 0;
  const minutes = Math.max(elapsedSeconds / 60, 0.05);
  return Math.round(correctChars / 5 / minutes);
}

export function calculateTypingAccuracy(correctKeystrokes: number, totalKeystrokes: number): number {
  if (totalKeystrokes <= 0) return 100;
  return Math.max(0, Math.min(100, Math.round((correctKeystrokes / totalKeystrokes) * 100)));
}

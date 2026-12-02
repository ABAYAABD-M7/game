export type OnlineGameType = 'xo' | 'trivia' | 'word';
export type DeviceType = 'mobile' | 'pc';

export interface PlayerSummary {
  playerId: string;
  uid: string;
  displayName: string;
  level: number;
  isVip: boolean;
  avatarPhotoId?: string;
  online?: boolean;
  deviceType?: DeviceType;
  deviceLabel?: string;
  lastSeenAt?: string;
  isBanned?: boolean;
  isMuted?: boolean;
  timeoutUntil?: number;
  currency?: number;
  isOwner?: boolean;
}

export function classifyDeviceInfo(
  userAgent: string = '',
  hintMobile?: boolean | null
): { deviceType: DeviceType; deviceLabel: string } {
  const ua = userAgent || '';
  if (/iPhone/i.test(ua)) {
    return { deviceType: 'mobile', deviceLabel: 'iPhone' };
  }
  if (/iPad/i.test(ua)) {
    return { deviceType: 'mobile', deviceLabel: 'iPad' };
  }
  if (/Android/i.test(ua)) {
    return { deviceType: 'mobile', deviceLabel: 'Android' };
  }
  if (/webOS|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua) || hintMobile === true) {
    return { deviceType: 'mobile', deviceLabel: 'Mobile' };
  }
  if (/Macintosh|Mac OS X/i.test(ua)) {
    return { deviceType: 'pc', deviceLabel: 'Mac' };
  }
  if (/Windows/i.test(ua)) {
    return { deviceType: 'pc', deviceLabel: 'Windows PC' };
  }
  if (/Linux|X11|CrOS/i.test(ua)) {
    return { deviceType: 'pc', deviceLabel: 'Linux PC' };
  }
  return { deviceType: 'pc', deviceLabel: 'PC' };
}

export function detectClientDeviceInfo(): { deviceType: DeviceType; deviceLabel: string } {
  if (typeof navigator === 'undefined') {
    return { deviceType: 'pc', deviceLabel: 'PC' };
  }
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  const hintMobile = typeof nav.userAgentData?.mobile === 'boolean' ? nav.userAgentData.mobile : null;
  const info = classifyDeviceInfo(nav.userAgent || '', hintMobile);
  // Touch-only iPadOS sometimes reports Macintosh in UA
  if (
    info.deviceLabel === 'Mac' &&
    typeof nav.maxTouchPoints === 'number' &&
    nav.maxTouchPoints > 1
  ) {
    return { deviceType: 'mobile', deviceLabel: 'iPad' };
  }
  return info;
}

export interface SocialChatMessage {
  id: string;
  senderPlayerId: string;
  senderUid: string;
  senderName: string;
  senderLevel: number;
  isVip: boolean;
  text: string;
  createdAt: string;
  scope: 'general' | 'room' | 'dm';
  roomCode?: string;
  threadId?: string;
}

export interface FriendRequestRecord {
  id: string;
  fromPlayerId: string;
  fromUid: string;
  fromName: string;
  fromLevel: number;
  fromIsVip: boolean;
  toPlayerId: string;
  toUid: string;
  toName: string;
  toLevel: number;
  toIsVip: boolean;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
  updatedAt: string;
}

export interface RoomParticipant extends PlayerSummary {
  seat: number;
  score: number;
  micMuted: boolean;
  speaking: boolean;
}

export interface OnlineTriviaQuestion {
  id: string;
  promptEn: string;
  promptAr: string;
  optionsEn: [string, string, string, string];
  optionsAr: [string, string, string, string];
  correctIndex: number;
}

export interface OnlineWordPrompt {
  id: string;
  word: string;
  scrambled: string;
  hintEn: string;
  hintAr: string;
}

export interface OnlinePlayroomState {
  roomCode: string;
  hostPlayerId: string;
  hostUid: string;
  gameType: OnlineGameType;
  isPrivate: boolean;
  status: 'waiting' | 'playing' | 'finished';
  participants: RoomParticipant[];
  board: Array<'X' | 'O' | null>;
  currentTurnSeat: number;
  winnerSeat: number | 'draw' | null;
  winningLine: number[] | null;
  roundIndex: number;
  maxRounds: number;
  activeTrivia: OnlineTriviaQuestion | null;
  roundAnsweredPlayerIds: string[];
  activeWord: OnlineWordPrompt | null;
  messages: SocialChatMessage[];
  updatedAt: string;
}

export const VIP_MIN_LEVEL = 100;
const PLAYER_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{3,32}$/;

export function isVipPlayer(
  level: number,
  vipExpiresAt: number = 0,
  nowMs: number = Date.now()
): boolean {
  const levelVip = Number.isFinite(level) && Math.floor(level) >= VIP_MIN_LEVEL;
  const timedVip = typeof vipExpiresAt === 'number' && Number.isFinite(vipExpiresAt) && vipExpiresAt > nowMs;
  return levelVip || timedVip;
}

export function normalizePlayerId(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isSafePlayerId(id: string): boolean {
  return SAFE_ID_REGEX.test(id);
}

/**
 * Generates a deterministic, shareable Player ID (`ILY-XXXXXX`) that works cleanly
 * across devices for English, Arabic, and Firebase UID accounts.
 */
export function derivePlayerId(userKey: string): string {
  const clean = userKey.trim();
  if (!clean) return 'ILY-GUEST0';

  // FNV-1a 32-bit hash + Murmur mix
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= code + ((i + 1) * 31);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }

  let suffix = '';
  let combined = (BigInt(h1) << 32n) | BigInt(h2);
  const base = BigInt(PLAYER_ID_ALPHABET.length);
  for (let i = 0; i < 6; i++) {
    const idx = Number(combined % base);
    suffix += PLAYER_ID_ALPHABET[idx];
    combined = combined / base;
  }
  return `ILY-${suffix}`;
}

export function deriveSafeUidFromName(username: string): string {
  const clean = username.trim().toLowerCase();
  const ascii = clean.replace(/[^a-z0-9]/g, '_').replace(/^_+|_+$/g, '');
  if (ascii.length >= 2) {
    return `user_${ascii}`.slice(0, 64);
  }
  const pid = derivePlayerId(clean).toLowerCase().replace(/[^a-z0-9]/g, '_');
  return `user_${pid}`;
}

export function makeDmThreadId(playerIdA: string, playerIdB: string): string {
  const a = normalizePlayerId(playerIdA);
  const b = normalizePlayerId(playerIdB);
  const [first, second] = a < b ? [a, b] : [b, a];
  return `dm_${first}_${second}`;
}

export function normalizeRoomCode(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 12);
}

export function generateRoomCode(): string {
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += PLAYER_ID_ALPHABET[Math.floor(Math.random() * PLAYER_ID_ALPHABET.length)];
  }
  return out;
}

export function validateChatMessageText(
  text: string
): { valid: true; cleaned: string } | { valid: false; error: string } {
  const cleaned = text.trim();
  if (!cleaned) {
    return { valid: false, error: 'Message cannot be empty.' };
  }
  if (cleaned.length > 500) {
    return { valid: false, error: 'Message exceeds 500 characters.' };
  }
  return { valid: true, cleaned };
}

export const XO_WINNING_LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function checkTicTacToeWinner(
  board: Array<'X' | 'O' | null>
): { winner: 'X' | 'O' | 'draw'; line: number[] | null } | null {
  for (const line of XO_WINNING_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a] as 'X' | 'O', line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'draw', line: null };
  }
  return null;
}

export const ONLINE_TRIVIA_QUESTIONS: OnlineTriviaQuestion[] = [
  {
    id: 'tr_1',
    promptEn: 'What is the chemical symbol for Gold?',
    promptAr: 'ما هو الرمز الكيميائي لعنصر الذهب؟',
    optionsEn: ['Ag', 'Au', 'Fe', 'Gd'],
    optionsAr: ['Ag', 'Au', 'Fe', 'Gd'],
    correctIndex: 1,
  },
  {
    id: 'tr_2',
    promptEn: 'Which planet is closest in size to Earth?',
    promptAr: 'أي كوكب هو الأقرب في الحجم إلى كوكب الأرض؟',
    optionsEn: ['Mars', 'Venus', 'Mercury', 'Neptune'],
    optionsAr: ['المريخ', 'الزهرة', 'عطارد', 'نبتون'],
    correctIndex: 1,
  },
  {
    id: 'tr_3',
    promptEn: 'What is the capital city of Morocco?',
    promptAr: 'ما هي عاصمة المملكة المغربية؟',
    optionsEn: ['Casablanca', 'Marrakech', 'Rabat', 'Tangier'],
    optionsAr: ['الدار البيضاء', 'مراكش', 'الرباط', 'طنجة'],
    correctIndex: 2,
  },
  {
    id: 'tr_4',
    promptEn: 'How many degrees are in the interior angles of a triangle?',
    promptAr: 'كم مجموع قياسات الزوايا الداخلية للمثلث؟',
    optionsEn: ['90°', '180°', '270°', '360°'],
    optionsAr: ['90°', '180°', '270°', '360°'],
    correctIndex: 1,
  },
  {
    id: 'tr_5',
    promptEn: 'Which Moroccan scholar wrote the famous travelogue "Al-Rihla"?',
    promptAr: 'من هو الرحالة المغربي الشهير صاحب كتاب "الرحلة"؟',
    optionsEn: ['Al-Idrisi', 'Ibn Battuta', 'Ibn Khaldun', 'Averroes'],
    optionsAr: ['الإدريسي', 'ابن بطوطة', 'ابن خلدون', 'ابن رشد'],
    correctIndex: 1,
  },
  {
    id: 'tr_6',
    promptEn: 'Which gas makes up ~78% of Earth’s atmosphere?',
    promptAr: 'ما الغاز الذي يشكل نحو 78% من الغلاف الجوي للأرض؟',
    optionsEn: ['Oxygen', 'Carbon Dioxide', 'Nitrogen', 'Argon'],
    optionsAr: ['الأكسجين', 'ثاني أكسيد الكربون', 'النيتروجين', 'الأرغون'],
    correctIndex: 2,
  },
  {
    id: 'tr_7',
    promptEn: 'What is the longest river in Africa?',
    promptAr: 'ما هو أطول نهر في قارة إفريقيا؟',
    optionsEn: ['Congo River', 'Niger River', 'Nile River', 'Zambezi River'],
    optionsAr: ['نهر الكونغو', 'نهر النيجر', 'نهر النيل', 'نهر زمبيزي'],
    correctIndex: 2,
  },
  {
    id: 'tr_8',
    promptEn: 'At what temperature are Celsius and Fahrenheit equal?',
    promptAr: 'عند أي درجة حرارة يتساوى مقياسا مئوية وفهرنهايت؟',
    optionsEn: ['0°', '-40°', '-32°', '100°'],
    optionsAr: ['0°', '-40°', '-32°', '100°'],
    correctIndex: 1,
  },
];

export const ONLINE_WORD_PROMPTS: OnlineWordPrompt[] = [
  { id: 'w1', word: 'OASIS', scrambled: 'S I O A S', hintEn: 'Desert sanctuary with water', hintAr: 'واحة صحراوية خضراء' },
  { id: 'w2', word: 'CROWN', scrambled: 'W N O R C', hintEn: 'Royal VIP reward at Level 100', hintAr: 'تاج الفائز بالمستوى 100' },
  { id: 'w3', word: 'ATLAS', scrambled: 'S A T L A', hintEn: 'Grand North African mountain range', hintAr: 'سلسلة جبال مغاربية شهيرة' },
  { id: 'w4', word: 'GALAXY', scrambled: 'Y X A L G A', hintEn: 'Billions of stars orbiting together', hintAr: 'مجموعة هائلة من النجوم' },
  { id: 'w5', word: 'FRIEND', scrambled: 'D N E I R F', hintEn: 'Trusted gaming ally added by ID', hintAr: 'صديق تضيفه برقم المعرف' },
  { id: 'w6', word: 'CRYSTAL', scrambled: 'L A T S Y R C', hintEn: 'Clear geometric mineral gem', hintAr: 'بلورة صافية لامعة' },
];

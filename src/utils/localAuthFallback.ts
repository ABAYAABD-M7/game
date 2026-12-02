import { derivePlayerId, deriveSafeUidFromName } from './socialAndMultiplayer';
import { isWebKitPatternError } from './safeFetch';

export interface LocalFallbackAccount {
  uid: string;
  playerId: string;
  email: string;
  displayName: string;
  passwordSalt: string;
  passwordDigest: string;
  updatedAt: number;
}

export interface KeyValueStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const LOCAL_ACCOUNTS_KEY = 'ilyas_local_accounts_v1';
const LOCAL_RECOVERY_KEY = 'ilyas_local_recovery_v1';

function getDefaultStorage(): KeyValueStorageLike | null {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return null;
  return localStorage;
}

function fnvHashHex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0xdeadbeef;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

export async function hashPasswordClient(passcode: string, salt?: string): Promise<{ salt: string; digest: string }> {
  const chosenSalt =
    salt ||
    (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function'
      ? Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('')
      : `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 10)}`);

  const combined = `${chosenSalt}:${passcode}`;
  if (
    typeof crypto !== 'undefined' &&
    crypto.subtle &&
    typeof TextEncoder !== 'undefined'
  ) {
    try {
      const encoded = new TextEncoder().encode(combined);
      const buf = await crypto.subtle.digest('SHA-256', encoded);
      const hex = Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
      return { salt: chosenSalt, digest: `sha256:${hex}` };
    } catch {
      // fall back to deterministic hash
    }
  }
  return { salt: chosenSalt, digest: `fnv:${fnvHashHex(combined)}` };
}

function loadAccountsMap(storage: KeyValueStorageLike | null): Record<string, LocalFallbackAccount> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, LocalFallbackAccount>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveAccountsMap(storage: KeyValueStorageLike | null, map: Record<string, LocalFallbackAccount>) {
  if (!storage) return;
  try {
    storage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export async function loginOrRegisterLocalFallback(
  input: { email: string; username: string; passcode: string },
  storage: KeyValueStorageLike | null = getDefaultStorage()
): Promise<
  | {
      ok: true;
      user: { uid: string; playerId: string; email: string; displayName: string };
      isNewAccount: boolean;
    }
  | { ok: false; error: string }
> {
  const emailNorm = input.email.trim().toLowerCase();
  const usernameClean = input.username.trim().slice(0, 80);
  const passcodeClean = input.passcode.trim();

  if (!emailNorm || !emailNorm.includes('@')) {
    return { ok: false, error: 'Valid email address is required.' };
  }
  if (!usernameClean || usernameClean.length < 2) {
    return { ok: false, error: 'Username must be at least 2 characters.' };
  }
  if (!passcodeClean || passcodeClean.length < 4) {
    return { ok: false, error: 'Password must be at least 4 characters.' };
  }

  const map = loadAccountsMap(storage);
  const existing = map[emailNorm];

  if (existing) {
    const candidate = await hashPasswordClient(passcodeClean, existing.passwordSalt);
    if (candidate.digest !== existing.passwordDigest) {
      return { ok: false, error: 'Incorrect password for this email.' };
    }
    existing.displayName = usernameClean;
    existing.updatedAt = Date.now();
    map[emailNorm] = existing;
    saveAccountsMap(storage, map);
    return {
      ok: true,
      user: {
        uid: existing.uid,
        playerId: existing.playerId,
        email: existing.email,
        displayName: existing.displayName,
      },
      isNewAccount: false,
    };
  }

  const baseUid = deriveSafeUidFromName(usernameClean || emailNorm.split('@')[0] || 'player');
  const uid = `${baseUid.slice(0, 32)}_${fnvHashHex(emailNorm).slice(0, 8)}`;
  const playerId = derivePlayerId(uid);
  const { salt, digest } = await hashPasswordClient(passcodeClean);

  const created: LocalFallbackAccount = {
    uid,
    playerId,
    email: emailNorm,
    displayName: usernameClean,
    passwordSalt: salt,
    passwordDigest: digest,
    updatedAt: Date.now(),
  };
  map[emailNorm] = created;
  saveAccountsMap(storage, map);

  return {
    ok: true,
    user: {
      uid: created.uid,
      playerId: created.playerId,
      email: created.email,
      displayName: created.displayName,
    },
    isNewAccount: true,
  };
}

export function requestLocalRecoveryFallback(
  email: string,
  storage: KeyValueStorageLike | null = getDefaultStorage(),
  nowMs: number = Date.now()
): { ok: true; code: string } | { ok: false; error: string } {
  const emailNorm = email.trim().toLowerCase();
  if (!emailNorm || !emailNorm.includes('@')) {
    return { ok: false, error: 'Valid registered email address is required.' };
  }
  const code = String(100000 + Math.floor(Math.random() * 899999));
  if (storage) {
    try {
      const raw = storage.getItem(LOCAL_RECOVERY_KEY);
      const map = raw ? (JSON.parse(raw) as Record<string, { code: string; expiresAt: number }>) : {};
      map[emailNorm] = { code, expiresAt: nowMs + 10 * 60 * 1000 };
      storage.setItem(LOCAL_RECOVERY_KEY, JSON.stringify(map));
    } catch {
      // ignore storage errors
    }
  }
  return { ok: true, code };
}

export async function resetLocalPasswordFallback(
  input: { email: string; code: string; newPasscode: string },
  storage: KeyValueStorageLike | null = getDefaultStorage(),
  nowMs: number = Date.now()
): Promise<{ ok: true } | { ok: false; error: string }> {
  const emailNorm = input.email.trim().toLowerCase();
  const codeClean = input.code.trim();
  const newPassClean = input.newPasscode.trim();
  if (!emailNorm || !emailNorm.includes('@')) {
    return { ok: false, error: 'Valid email address is required.' };
  }
  if (!newPassClean || newPassClean.length < 4) {
    return { ok: false, error: 'New password must be at least 4 characters.' };
  }

  if (storage) {
    try {
      const raw = storage.getItem(LOCAL_RECOVERY_KEY);
      const recMap = raw ? (JSON.parse(raw) as Record<string, { code: string; expiresAt: number }>) : {};
      const entry = recMap[emailNorm];
      if (!entry || entry.expiresAt < nowMs || entry.code !== codeClean) {
        return { ok: false, error: 'Invalid or expired verification code.' };
      }
      delete recMap[emailNorm];
      storage.setItem(LOCAL_RECOVERY_KEY, JSON.stringify(recMap));
    } catch {
      return { ok: false, error: 'Invalid or expired verification code.' };
    }
  }

  const map = loadAccountsMap(storage);
  const existing = map[emailNorm];
  const { salt, digest } = await hashPasswordClient(newPassClean);
  if (existing) {
    existing.passwordSalt = salt;
    existing.passwordDigest = digest;
    existing.updatedAt = nowMs;
    map[emailNorm] = existing;
  } else {
    const displayName = emailNorm.split('@')[0] || 'Player';
    const baseUid = deriveSafeUidFromName(displayName);
    const uid = `${baseUid.slice(0, 32)}_${fnvHashHex(emailNorm).slice(0, 8)}`;
    map[emailNorm] = {
      uid,
      playerId: derivePlayerId(uid),
      email: emailNorm,
      displayName,
      passwordSalt: salt,
      passwordDigest: digest,
      updatedAt: nowMs,
    };
  }
  saveAccountsMap(storage, map);
  return { ok: true };
}

export function sanitizeAuthErrorMessage(raw: string, isArabic: boolean): string {
  const clean = (raw || '').trim();
  if (!clean || isWebKitPatternError(clean)) {
    return isArabic
      ? 'تعذر الاتصال بخادم المصادقة، يرجى التحقق من البيانات أو المحاولة مرة أخرى.'
      : 'Authentication connection issue. Please check your details and try again.';
  }
  return clean;
}

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { DeviceType, derivePlayerId, deriveSafeUidFromName } from '../utils/socialAndMultiplayer.ts';

export interface StoredAuthAccount {
  uid: string;
  playerId: string;
  email: string;
  displayName: string;
  passwordHash: string;
  deviceType?: DeviceType;
  deviceLabel?: string;
  createdAt: number;
  updatedAt: number;
}

export interface SessionTokenPayload {
  uid: string;
  playerId: string;
  email: string;
  displayName: string;
  iat: number;
  exp: number;
}

export const SESSION_COOKIE_NAME = 'ilyas_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
export const RECOVERY_CODE_TTL_MS = 10 * 60 * 1000; // 10 minutes

let cachedSecret: string | null = null;

function getSessionSecret(): string {
  const configured = process.env.SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (cachedSecret) {
    return cachedSecret;
  }
  try {
    const secretDir = path.resolve(process.cwd(), '.data');
    const secretFile = path.join(secretDir, 'session-secret');
    if (fs.existsSync(secretFile)) {
      const stored = fs.readFileSync(secretFile, 'utf8').trim();
      if (stored.length >= 32) {
        cachedSecret = stored;
        return cachedSecret;
      }
    }
    fs.mkdirSync(secretDir, { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(secretFile, generated, { mode: 0o600 });
    cachedSecret = generated;
    return cachedSecret;
  } catch {
    cachedSecret = crypto.randomBytes(32).toString('hex');
    return cachedSecret;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derivedBuf = crypto.scryptSync(password, salt, keyBuf.length);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

export function deriveAccountUid(email: string, username: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  const base = deriveSafeUidFromName(username || normalizedEmail.split('@')[0] || 'player');
  const hashSuffix = crypto
    .createHash('sha256')
    .update(normalizedEmail)
    .digest('hex')
    .slice(0, 8);
  return `${base.slice(0, 32)}_${hashSuffix}`;
}

export function signSessionToken(
  payload: Omit<SessionTokenPayload, 'iat' | 'exp'>,
  nowMs: number = Date.now(),
  ttlMs: number = SESSION_TTL_MS
): string {
  const fullPayload: SessionTokenPayload = {
    ...payload,
    iat: nowMs,
    exp: nowMs + ttlMs,
  };
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${sig}`;
}

export function verifySessionToken(
  token: string | null | undefined,
  nowMs: number = Date.now()
): SessionTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encodedPayload)
      .digest('base64url');

    const a = Buffer.from(providedSig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<SessionTokenPayload>;

    if (
      typeof parsed.uid !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.displayName !== 'string' ||
      typeof parsed.exp !== 'number' ||
      parsed.exp <= nowMs
    ) {
      return null;
    }

    return {
      uid: parsed.uid,
      playerId: typeof parsed.playerId === 'string' ? parsed.playerId : derivePlayerId(parsed.uid),
      email: parsed.email,
      displayName: parsed.displayName,
      iat: typeof parsed.iat === 'number' ? parsed.iat : nowMs,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return map;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const name = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!name) continue;
    try {
      map[name] = decodeURIComponent(rawVal);
    } catch {
      map[name] = rawVal;
    }
  }
  return map;
}

export function buildSessionCookieHeader(token: string, isSecureRequest: boolean): string {
  const maxAgeSeconds = Math.floor(SESSION_TTL_MS / 1000);
  const encoded = encodeURIComponent(token);
  if (isSecureRequest) {
    return `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${SESSION_COOKIE_NAME}=${encoded}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; SameSite=Lax`;
}

export function buildClearSessionCookieHeader(isSecureRequest: boolean): string {
  if (isSecureRequest) {
    return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;
  }
  return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`;
}

export interface ServerAuthStoreOptions {
  storageFile?: string;
}

export class ServerAuthStore {
  private accountsByEmail = new Map<string, StoredAuthAccount>();
  private recoveryCodesByEmail = new Map<string, { code: string; expiresAt: number }>();
  private storageFile?: string;

  constructor(options: ServerAuthStoreOptions = {}) {
    this.storageFile = options.storageFile;
    this.loadFromDisk();
  }

  private loadFromDisk() {
    if (!this.storageFile) return;
    try {
      if (!fs.existsSync(this.storageFile)) return;
      const raw = fs.readFileSync(this.storageFile, 'utf8');
      const parsed = JSON.parse(raw) as StoredAuthAccount[];
      if (Array.isArray(parsed)) {
        for (const acc of parsed) {
          if (acc && typeof acc.email === 'string' && typeof acc.passwordHash === 'string') {
            this.accountsByEmail.set(acc.email.toLowerCase(), acc);
          }
        }
      }
    } catch {
      // ignore corrupted disk store
    }
  }

  private saveToDisk() {
    if (!this.storageFile) return;
    try {
      fs.mkdirSync(path.dirname(this.storageFile), { recursive: true });
      const data = JSON.stringify(Array.from(this.accountsByEmail.values()));
      fs.writeFileSync(this.storageFile, data, { mode: 0o600 });
    } catch {
      // ignore write errors
    }
  }

  loginOrRegister(input: {
    email: string;
    username: string;
    passcode: string;
    existingUid?: string;
    nowMs?: number;
  }):
    | { ok: true; account: Omit<StoredAuthAccount, 'passwordHash'>; isNewAccount: boolean }
    | { ok: false; status: number; error: string } {
    const emailNorm = input.email.trim().toLowerCase();
    const usernameClean = input.username.trim().slice(0, 80);
    const passcodeClean = input.passcode.trim();
    const now = input.nowMs ?? Date.now();

    if (!emailNorm || !emailNorm.includes('@') || emailNorm.length > 254) {
      return { ok: false, status: 400, error: 'Valid email address is required.' };
    }
    if (!usernameClean || usernameClean.length < 2) {
      return { ok: false, status: 400, error: 'Username must be at least 2 characters.' };
    }
    if (!passcodeClean || passcodeClean.length < 4) {
      return { ok: false, status: 400, error: 'Password must be at least 4 characters.' };
    }

    const existing = this.accountsByEmail.get(emailNorm);
    if (existing) {
      if (!verifyPassword(passcodeClean, existing.passwordHash)) {
        return { ok: false, status: 401, error: 'Incorrect password for this email.' };
      }
      existing.displayName = usernameClean;
      existing.updatedAt = now;
      this.saveToDisk();
      const { passwordHash: _omit, ...publicAccount } = existing;
      return { ok: true, account: publicAccount, isNewAccount: false };
    }

    const uid = input.existingUid || deriveAccountUid(emailNorm, usernameClean);
    const playerId = derivePlayerId(uid);
    const created: StoredAuthAccount = {
      uid,
      playerId,
      email: emailNorm,
      displayName: usernameClean,
      passwordHash: hashPassword(passcodeClean),
      createdAt: now,
      updatedAt: now,
    };
    this.accountsByEmail.set(emailNorm, created);
    this.saveToDisk();
    const { passwordHash: _omit, ...publicAccount } = created;
    return { ok: true, account: publicAccount, isNewAccount: true };
  }

  requestPasswordReset(
    email: string,
    nowMs: number = Date.now()
  ): { ok: true; email: string; code: string; expiresInSeconds: number } | { ok: false; status: number; error: string } {
    const emailNorm = email.trim().toLowerCase();
    if (!emailNorm || !emailNorm.includes('@') || emailNorm.length > 254) {
      return { ok: false, status: 400, error: 'Valid registered email address is required.' };
    }

    const code = String(crypto.randomInt(100000, 999999));
    this.recoveryCodesByEmail.set(emailNorm, {
      code,
      expiresAt: nowMs + RECOVERY_CODE_TTL_MS,
    });

    return {
      ok: true,
      email: emailNorm,
      code,
      expiresInSeconds: Math.floor(RECOVERY_CODE_TTL_MS / 1000),
    };
  }

  resetPassword(input: {
    email: string;
    code: string;
    newPasscode: string;
    nowMs?: number;
  }): { ok: true } | { ok: false; status: number; error: string } {
    const emailNorm = input.email.trim().toLowerCase();
    const codeClean = input.code.trim();
    const newPassClean = input.newPasscode.trim();
    const now = input.nowMs ?? Date.now();

    if (!emailNorm || !emailNorm.includes('@')) {
      return { ok: false, status: 400, error: 'Valid email address is required.' };
    }
    if (!newPassClean || newPassClean.length < 4) {
      return { ok: false, status: 400, error: 'New password must be at least 4 characters.' };
    }

    const pending = this.recoveryCodesByEmail.get(emailNorm);
    if (!pending || pending.expiresAt < now || pending.code !== codeClean) {
      return { ok: false, status: 400, error: 'Invalid or expired verification code.' };
    }

    this.recoveryCodesByEmail.delete(emailNorm);

    const existing = this.accountsByEmail.get(emailNorm);
    if (existing) {
      existing.passwordHash = hashPassword(newPassClean);
      existing.updatedAt = now;
    } else {
      const displayName = emailNorm.split('@')[0] || 'Player';
      const uid = deriveAccountUid(emailNorm, displayName);
      this.accountsByEmail.set(emailNorm, {
        uid,
        playerId: derivePlayerId(uid),
        email: emailNorm,
        displayName,
        passwordHash: hashPassword(newPassClean),
        createdAt: now,
        updatedAt: now,
      });
    }
    this.saveToDisk();

    return { ok: true };
  }

  getAccountByEmail(email: string): Omit<StoredAuthAccount, 'passwordHash'> | null {
    const existing = this.accountsByEmail.get(email.trim().toLowerCase());
    if (!existing) return null;
    const { passwordHash: _omit, ...pub } = existing;
    return pub;
  }

  updateAccountDevice(email: string, deviceType: DeviceType, deviceLabel: string): void {
    const existing = this.accountsByEmail.get(email.trim().toLowerCase());
    if (!existing) return;
    if (existing.deviceType === deviceType && existing.deviceLabel === deviceLabel) return;
    existing.deviceType = deviceType;
    existing.deviceLabel = deviceLabel;
    existing.updatedAt = Date.now();
    this.saveToDisk();
  }

  getAllAccounts(): Array<Omit<StoredAuthAccount, 'passwordHash'>> {
    return Array.from(this.accountsByEmail.values()).map(({ passwordHash: _omit, ...pub }) => pub);
  }
}

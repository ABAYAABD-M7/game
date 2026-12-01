import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { LeaderboardEntry } from '../utils/leaderboard';
import { PhotoDescriptionEntry } from '../utils/personalGallery';
import { derivePlayerId, isVipPlayer, makeDmThreadId } from '../utils/socialAndMultiplayer';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

function isSafeId(id: string): boolean {
  return id.length >= 1 && id.length <= 128 && SAFE_ID_REGEX.test(id);
}

function hasFirebaseTokenMethod(user: User | null): user is User {
  return Boolean(user && typeof (user as { getIdToken?: unknown }).getIdToken === 'function');
}

export interface CloudGameProgressRecord {
  uid: string;
  gameId: string;
  xp: number;
  level: number;
  unlockedStage: number;
  highScore: number;
  playCount: number;
  updatedAt: string;
}

export async function syncFirebaseAndSqlProfile(
  user: User,
  stats: { played: number; wins: number; totalXp: number; level: number; avatarPhotoId?: string | null }
) {
  if (!isSafeId(user.uid)) return;
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Player').slice(0, 80);
  const email = (user.email || `${user.uid}@firebase.local`).slice(0, 254);
  const clampedLevel = Math.max(1, Math.min(100, Math.round(stats.level)));
  const playerId = derivePlayerId(user.uid);
  const isVip = isVipPlayer(clampedLevel);

  // 1. Sync Cloud SQL via Bearer token
  if (hasFirebaseTokenMethod(user)) {
    try {
      const token = await user.getIdToken();
      await fetch('/api/user/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ displayName }),
      });
    } catch (err) {
      console.warn('Cloud SQL user sync skipped/failed:', err);
    }
  }

  // 2. Sync Firestore private user profile (/users/{uid}) & public directory (/playerDirectory/{playerId})
  if (!user.emailVerified) return;
  const userPath = `users/${user.uid}`;
  const cleanAvatarId =
    typeof stats.avatarPhotoId === 'string' && stats.avatarPhotoId.length <= 64 && (stats.avatarPhotoId === '' || isSafeId(stats.avatarPhotoId))
      ? stats.avatarPhotoId
      : undefined;

  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    const basePayload: Record<string, unknown> = {
      displayName,
      email,
      playerId,
      totalXp: Math.max(0, Math.min(10000000, Math.round(stats.totalXp))),
      level: clampedLevel,
      isVip,
      played: Math.max(0, Math.min(1000000, Math.round(stats.played))),
      wins: Math.max(0, Math.min(stats.played, Math.round(stats.wins))),
      updatedAt: serverTimestamp(),
    };
    if (cleanAvatarId !== undefined) {
      basePayload.avatarPhotoId = cleanAvatarId;
    }

    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, basePayload);
    }

    const dirRef = doc(db, 'playerDirectory', playerId);
    const dirSnap = await getDoc(dirRef);
    const dirPayload: Record<string, unknown> = {
      displayName,
      level: clampedLevel,
      isVip,
      updatedAt: serverTimestamp(),
    };
    if (cleanAvatarId !== undefined) {
      dirPayload.avatarPhotoId = cleanAvatarId;
    }
    if (!dirSnap.exists()) {
      await setDoc(dirRef, {
        playerId,
        uid: user.uid,
        ...dirPayload,
      });
    } else {
      await updateDoc(dirRef, dirPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function recordCloudGameOutcome(
  user: User | null,
  params: {
    gameType: string;
    score: number;
    won: boolean;
    xpEarned?: number;
  }
) {
  if (!user || !isSafeId(user.uid)) return;
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Player').slice(0, 60);
  const safeScore = Math.max(0, Math.round(params.score));

  // 1. Persist to Cloud SQL
  if (hasFirebaseTokenMethod(user)) {
    try {
      const token = await user.getIdToken();
      await fetch('/api/game/result', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          gameType: params.gameType,
          score: safeScore,
          won: params.won,
          xpEarned: params.xpEarned,
        }),
      });
    } catch (err) {
      console.warn('Cloud SQL game result sync failed:', err);
    }
  }

  // 2. Persist public non-PII leaderboard score to Firestore (/leaderboard/{uid})
  if (!user.emailVerified) return;
  const lbPath = `leaderboard/${user.uid}`;
  try {
    const lbRef = doc(db, 'leaderboard', user.uid);
    const snap = await getDoc(lbRef);
    if (!snap.exists()) {
      await setDoc(lbRef, {
        uid: user.uid,
        displayName,
        totalPoints: safeScore,
        gamesPlayed: 1,
        wins: params.won ? 1 : 0,
        avatar: '🏆',
        badgeEn: 'Oasis Contender',
        badgeAr: 'بطل الواحة',
        updatedAt: serverTimestamp(),
      });
    } else {
      const data = snap.data();
      const nextGames = Number(data.gamesPlayed || 0) + 1;
      const nextWins = Number(data.wins || 0) + (params.won ? 1 : 0);
      await updateDoc(lbRef, {
        displayName,
        totalPoints: Number(data.totalPoints || 0) + safeScore,
        gamesPlayed: nextGames,
        wins: Math.min(nextGames, nextWins),
        avatar: String(data.avatar || '🏆').slice(0, 16),
        badgeEn: String(data.badgeEn || 'Oasis Contender').slice(0, 40),
        badgeAr: String(data.badgeAr || 'بطل الواحة').slice(0, 60),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, lbPath);
  }
}

export async function syncGameProgressToCloud(
  user: User | null,
  params: {
    gameId: string;
    xp: number;
    level: number;
    unlockedStage: number;
    highScore: number;
    playCount: number;
  }
): Promise<void> {
  if (!user || !user.emailVerified || !isSafeId(user.uid) || !isSafeId(params.gameId) || params.gameId.length > 64) {
    return;
  }

  const path = `users/${user.uid}/gameProgress/${params.gameId}`;
  const payload = {
    xp: Math.max(0, Math.min(10000000, Math.round(params.xp))),
    level: Math.max(1, Math.min(100, Math.round(params.level))),
    unlockedStage: Math.max(1, Math.min(100, Math.round(params.unlockedStage))),
    highScore: Math.max(0, Math.min(10000000, Math.round(params.highScore))),
    playCount: Math.max(0, Math.min(1000000, Math.round(params.playCount))),
    updatedAt: serverTimestamp(),
  };

  try {
    const ref = doc(db, 'users', user.uid, 'gameProgress', params.gameId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        gameId: params.gameId,
        ...payload,
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCloudGameProgress(
  user: User | null
): Promise<Record<string, CloudGameProgressRecord>> {
  if (!user || !user.emailVerified || !isSafeId(user.uid)) return {};
  const path = `users/${user.uid}/gameProgress`;
  try {
    const q = query(
      collection(db, 'users', user.uid, 'gameProgress'),
      where('uid', '==', user.uid)
    );
    const snap = await getDocs(q);
    const map: Record<string, CloudGameProgressRecord> = {};
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const gameId = String(d.gameId || docSnap.id);
      const updatedAtRaw = d.updatedAt;
      let iso = new Date(0).toISOString();
      if (updatedAtRaw instanceof Timestamp) {
        iso = updatedAtRaw.toDate().toISOString();
      } else if (typeof updatedAtRaw === 'string' && updatedAtRaw) {
        iso = updatedAtRaw;
      }
      map[gameId] = {
        uid: String(d.uid || user.uid),
        gameId,
        xp: Math.max(0, Number(d.xp || 0)),
        level: Math.max(1, Math.min(100, Number(d.level || 1))),
        unlockedStage: Math.max(1, Math.min(100, Number(d.unlockedStage || 1))),
        highScore: Math.max(0, Number(d.highScore || 0)),
        playCount: Math.max(0, Number(d.playCount || 0)),
        updatedAt: iso,
      };
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function lookupCloudPlayerById(playerId: string) {
  const cleanId = playerId.trim().toUpperCase();
  if (!isSafeId(cleanId)) return null;
  const path = `playerDirectory/${cleanId}`;
  try {
    const snap = await getDoc(doc(db, 'playerDirectory', cleanId));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      playerId: String(d.playerId || cleanId),
      uid: String(d.uid),
      displayName: String(d.displayName || 'Player'),
      level: Math.max(1, Math.min(100, Number(d.level || 1))),
      isVip: Boolean(d.isVip),
      avatarPhotoId: typeof d.avatarPhotoId === 'string' ? d.avatarPhotoId : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncCloudDirectMessage(
  user: User | null,
  params: {
    friendUid: string;
    friendPlayerId: string;
    senderPlayerId: string;
    senderName: string;
    text: string;
  }
): Promise<void> {
  if (!user || !user.emailVerified || !isSafeId(user.uid) || !isSafeId(params.friendUid)) return;
  const threadId = makeDmThreadId(user.uid, params.friendUid);
  if (!isSafeId(threadId)) return;
  const participants = user.uid < params.friendUid ? [user.uid, params.friendUid] : [params.friendUid, user.uid];
  const threadPath = `directThreads/${threadId}`;
  try {
    const threadRef = doc(db, 'directThreads', threadId);
    const snap = await getDoc(threadRef);
    if (!snap.exists()) {
      await setDoc(threadRef, {
        threadId,
        participantUids: participants,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(threadRef, { updatedAt: serverTimestamp() });
    }
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await setDoc(doc(db, 'directThreads', threadId, 'messages', msgId), {
      senderUid: user.uid,
      senderPlayerId: params.senderPlayerId.slice(0, 32),
      senderName: params.senderName.slice(0, 80),
      participantUids: participants,
      text: params.text.trim().slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, threadPath);
  }
}

export async function saveCloudGalleryEntry(
  user: User | null,
  entry: {
    photoId: string;
    title: string;
    description: string;
    isCustom?: boolean;
  }
): Promise<void> {
  if (!user || !user.emailVerified || !isSafeId(user.uid) || !isSafeId(entry.photoId) || entry.photoId.length > 64) {
    return;
  }

  const cleanTitle = (entry.title || entry.photoId).trim().slice(0, 80) || entry.photoId;
  const cleanDescription = (entry.description || '').trim().slice(0, 500);
  const path = `users/${user.uid}/gallery/${entry.photoId}`;

  try {
    const ref = doc(db, 'users', user.uid, 'gallery', entry.photoId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        photoId: entry.photoId,
        title: cleanTitle,
        description: cleanDescription,
        isCustom: Boolean(entry.isCustom),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title: cleanTitle,
        description: cleanDescription,
        isCustom: Boolean(entry.isCustom),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCloudGalleryEntries(
  user: User | null
): Promise<PhotoDescriptionEntry[]> {
  if (!user || !user.emailVerified || !isSafeId(user.uid)) return [];
  const path = `users/${user.uid}/gallery`;
  try {
    const q = query(
      collection(db, 'users', user.uid, 'gallery'),
      where('uid', '==', user.uid)
    );
    const snap = await getDocs(q);
    const list: PhotoDescriptionEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const updatedAtRaw = d.updatedAt;
      let iso = new Date().toISOString();
      if (updatedAtRaw instanceof Timestamp) {
        iso = updatedAtRaw.toDate().toISOString();
      } else if (typeof updatedAtRaw === 'string' && updatedAtRaw) {
        iso = updatedAtRaw;
      }
      list.push({
        photoId: String(d.photoId || docSnap.id),
        title: String(d.title || docSnap.id),
        description: String(d.description || ''),
        isCustom: Boolean(d.isCustom),
        updatedAt: iso,
      });
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCloudLeaderboard(): Promise<LeaderboardEntry[]> {
  // Prefer Cloud SQL + Firestore merged rankings when available
  const merged = new Map<string, LeaderboardEntry>();

  try {
    const res = await fetch('/api/leaderboard');
    if (res.ok) {
      const json = (await res.json()) as {
        entries?: Array<{
          id: number;
          displayName: string;
          totalPoints: number;
          gamesPlayed: number;
          wins: number;
          avatar: string;
          badgeEn: string;
          badgeAr: string;
          updatedAt: string;
        }>;
      };
      for (const row of json.entries ?? []) {
        merged.set(row.displayName.toLowerCase(), {
          id: `sql_${row.id}`,
          name: row.displayName,
          totalPoints: row.totalPoints,
          gamesPlayed: row.gamesPlayed,
          wins: row.wins,
          avatar: row.avatar || '🎯',
          badgeEn: row.badgeEn || 'Contender',
          badgeAr: row.badgeAr || 'المنافس الصاعد',
          lastPlayed: String(row.updatedAt || '').slice(0, 10) || new Date().toISOString().slice(0, 10),
        });
      }
    }
  } catch {
    // ignore SQL fallback error
  }

  try {
    const q = query(collection(db, 'leaderboard'), orderBy('totalPoints', 'desc'), limit(10));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const key = String(d.displayName || docSnap.id).toLowerCase();
      const existing = merged.get(key);
      if (!existing || Number(d.totalPoints || 0) > existing.totalPoints) {
        merged.set(key, {
          id: `fs_${docSnap.id}`,
          name: String(d.displayName || 'Player'),
          totalPoints: Number(d.totalPoints || 0),
          gamesPlayed: Number(d.gamesPlayed || 0),
          wins: Number(d.wins || 0),
          avatar: String(d.avatar || '🏆'),
          badgeEn: String(d.badgeEn || 'Contender'),
          badgeAr: String(d.badgeAr || 'المنافس'),
          lastPlayed: new Date().toISOString().slice(0, 10),
        });
      }
    });
  } catch {
    // Public leaderboard falls back smoothly to Cloud SQL + local entries
  }

  return Array.from(merged.values()).sort((a, b) => b.totalPoints - a.totalPoints).slice(0, 10);
}

export async function saveCloudAiCreation(
  user: User | null,
  params: {
    kind: 'chat' | 'image' | 'music' | 'video' | 'transcript';
    model: string;
    prompt: string;
    summary: string;
  }
) {
  if (!user || !isSafeId(user.uid)) return;
  const cleanPrompt = params.prompt.trim().slice(0, 1000);
  const cleanSummary = params.summary.trim().slice(0, 2000);
  const cleanModel = params.model.trim().slice(0, 80);
  if (!cleanPrompt) return;

  // Cloud SQL
  if (hasFirebaseTokenMethod(user)) {
    try {
      const token = await user.getIdToken();
      await fetch('/api/creations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          kind: params.kind,
          model: cleanModel,
          prompt: cleanPrompt,
          summary: cleanSummary,
        }),
      });
    } catch {
      // non-fatal
    }
  }

  // Firestore
  if (!user.emailVerified) return;
  const creationId = `cr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `users/${user.uid}/creations/${creationId}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'creations', creationId), {
      uid: user.uid,
      kind: params.kind,
      model: cleanModel,
      prompt: cleanPrompt,
      summary: cleanSummary,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncUnlockedAchievementsToCloud(
  user: User | null,
  unlocked: Array<{ id: string; xpReward: number }>
): Promise<void> {
  if (!user || !user.emailVerified || !isSafeId(user.uid) || unlocked.length === 0) return;

  for (const badge of unlocked) {
    if (!isSafeId(badge.id) || badge.id.length > 64) continue;
    const safeXp = Math.max(0, Math.min(5000, Math.round(badge.xpReward)));
    const achievementPath = `users/${user.uid}/achievements/${badge.id}`;
    try {
      const ref = doc(db, 'users', user.uid, 'achievements', badge.id);
      const existingSnap = await getDoc(ref);
      if (!existingSnap.exists()) {
        await setDoc(ref, {
          uid: user.uid,
          achievementId: badge.id,
          xpReward: safeXp,
          unlockedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, achievementPath);
    }
  }
}

export async function fetchCloudAchievements(
  user: User | null
): Promise<Record<string, string>> {
  if (!user || !isSafeId(user.uid)) return {};
  const path = `users/${user.uid}/achievements`;
  try {
    const q = query(
      collection(db, 'users', user.uid, 'achievements'),
      where('uid', '==', user.uid)
    );
    const snap = await getDocs(q);
    const map: Record<string, string> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const id = String(data.achievementId || docSnap.id);
      const unlockedAt = data.unlockedAt;
      let iso = new Date().toISOString();
      if (unlockedAt instanceof Timestamp) {
        iso = unlockedAt.toDate().toISOString();
      } else if (typeof unlockedAt === 'string' && unlockedAt) {
        iso = unlockedAt;
      }
      map[id] = iso;
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

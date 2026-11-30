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

const SAFE_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

function isSafeId(id: string): boolean {
  return id.length >= 1 && id.length <= 128 && SAFE_ID_REGEX.test(id);
}

export async function syncFirebaseAndSqlProfile(user: User, stats: { played: number; wins: number; totalXp: number; level: number }) {
  if (!isSafeId(user.uid)) return;
  const displayName = (user.displayName || user.email?.split('@')[0] || 'Player').slice(0, 80);
  const email = (user.email || `${user.uid}@firebase.local`).slice(0, 254);

  // 1. Sync Cloud SQL via Bearer token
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

  // 2. Sync Firestore private user profile (/users/{uid})
  if (!user.emailVerified) return;
  const userPath = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        email,
        displayName,
        totalXp: Math.max(0, Math.round(stats.totalXp)),
        level: Math.max(1, Math.round(stats.level)),
        played: Math.max(0, Math.round(stats.played)),
        wins: Math.max(0, Math.min(stats.played, Math.round(stats.wins))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName,
        email,
        totalXp: Math.max(0, Math.round(stats.totalXp)),
        level: Math.max(1, Math.round(stats.level)),
        played: Math.max(0, Math.round(stats.played)),
        wins: Math.max(0, Math.min(stats.played, Math.round(stats.wins))),
        updatedAt: serverTimestamp(),
      });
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

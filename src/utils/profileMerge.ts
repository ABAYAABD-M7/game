import { evaluateProfileProgress } from './missions';
import { isVipPlayer } from './socialAndMultiplayer';

export interface CloudUserProfile {
  uid: string;
  email: string;
  displayName: string;
  playerId: string;
  totalXp: number;
  level: number;
  isVip: boolean;
  played: number;
  wins: number;
  avatarPhotoId: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface LocalUserProfileStats {
  played: number;
  wins: number;
  totalXp: number;
  level?: number;
  avatarPhotoId?: string | null;
}

export interface MergedUserProfileResult {
  totalXp: number;
  level: number;
  isVip: boolean;
  played: number;
  wins: number;
  avatarPhotoId: string;
  needsCloudSync: boolean;
  restoredFromCloud: boolean;
}

/**
 * Monotonically merges a Firestore user profile with local browser state so
 * signing in on a new device (empty localStorage) or reloading a page never
 * overwrites existing cloud XP, level, VIP status, match history, or avatar.
 */
export function mergeCloudAndLocalProfile(
  cloudProfile: Partial<CloudUserProfile> | null | undefined,
  localStats: LocalUserProfileStats
): MergedUserProfileResult {
  const cloudXp = Math.max(0, Math.min(10_000_000, Math.round(Number(cloudProfile?.totalXp ?? 0) || 0)));
  const localXp = Math.max(0, Math.min(10_000_000, Math.round(Number(localStats.totalXp ?? 0) || 0)));
  const totalXp = Math.max(cloudXp, localXp);

  const xpEvalLevel = evaluateProfileProgress(totalXp).level;
  const cloudLevel = Math.max(1, Math.min(100, Math.round(Number(cloudProfile?.level ?? 1) || 1)));
  const localLevel = Math.max(1, Math.min(100, Math.round(Number(localStats.level ?? 1) || 1)));
  const level = Math.max(1, Math.min(100, Math.max(cloudLevel, localLevel, xpEvalLevel)));
  const isVip = isVipPlayer(level);

  const cloudPlayed = Math.max(0, Math.min(1_000_000, Math.round(Number(cloudProfile?.played ?? 0) || 0)));
  const localPlayed = Math.max(0, Math.min(1_000_000, Math.round(Number(localStats.played ?? 0) || 0)));
  const played = Math.max(cloudPlayed, localPlayed);

  const cloudWins = Math.max(0, Math.min(cloudPlayed, Math.round(Number(cloudProfile?.wins ?? 0) || 0)));
  const localWins = Math.max(0, Math.min(localPlayed, Math.round(Number(localStats.wins ?? 0) || 0)));
  const wins = Math.max(0, Math.min(played, Math.max(cloudWins, localWins)));

  const localAvatar = typeof localStats.avatarPhotoId === 'string' ? localStats.avatarPhotoId.trim() : '';
  const cloudAvatar = typeof cloudProfile?.avatarPhotoId === 'string' ? cloudProfile.avatarPhotoId.trim() : '';
  const avatarPhotoId = localAvatar || cloudAvatar;

  const restoredFromCloud = Boolean(
    cloudProfile &&
      (cloudXp > localXp ||
        cloudLevel > localLevel ||
        cloudPlayed > localPlayed ||
        cloudWins > localWins ||
        (Boolean(cloudAvatar) && !localAvatar))
  );

  const needsCloudSync = Boolean(
    !cloudProfile ||
      totalXp > cloudXp ||
      level > cloudLevel ||
      played > cloudPlayed ||
      wins > cloudWins ||
      (Boolean(localAvatar) && localAvatar !== cloudAvatar)
  );

  return {
    totalXp,
    level,
    isVip,
    played,
    wins,
    avatarPhotoId,
    needsCloudSync,
    restoredFromCloud,
  };
}

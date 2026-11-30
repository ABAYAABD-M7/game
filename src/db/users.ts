import { desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { aiCreations, gameSessions, leaderboardScores, users } from './schema.ts';

export async function getOrCreateUser(uid: string, email: string, displayName?: string) {
  try {
    const cleanName = (displayName || email.split('@')[0] || 'Player').slice(0, 80);
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: cleanName,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: cleanName,
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed (getOrCreateUser):', error);
    throw new Error('Failed to synchronize user profile.', { cause: error });
  }
}

export async function getTopLeaderboardSql(limitCount = 10) {
  try {
    return await db
      .select({
        id: leaderboardScores.id,
        displayName: leaderboardScores.displayName,
        totalPoints: leaderboardScores.totalPoints,
        gamesPlayed: leaderboardScores.gamesPlayed,
        wins: leaderboardScores.wins,
        avatar: leaderboardScores.avatar,
        badgeEn: leaderboardScores.badgeEn,
        badgeAr: leaderboardScores.badgeAr,
        updatedAt: leaderboardScores.updatedAt,
      })
      .from(leaderboardScores)
      .orderBy(desc(leaderboardScores.totalPoints))
      .limit(Math.min(50, Math.max(1, limitCount)));
  } catch (error) {
    console.error('Database query failed (getTopLeaderboardSql):', error);
    throw new Error('Failed to load leaderboard scores.', { cause: error });
  }
}

export async function recordGameResultSql(params: {
  uid: string;
  email: string;
  displayName?: string;
  gameType: string;
  score: number;
  won: boolean;
  xpEarned?: number;
}) {
  try {
    const user = await getOrCreateUser(params.uid, params.email, params.displayName);
    const safeScore = Math.max(0, Math.min(100000, Math.round(params.score)));
    const safeXp = Math.max(0, Math.min(10000, Math.round(params.xpEarned ?? (params.won ? 100 : 25))));

    await db.insert(gameSessions).values({
      userId: user.id,
      gameType: params.gameType.slice(0, 32),
      score: safeScore,
      won: params.won,
    });

    const newXp = user.totalXp + safeXp;
    const newLevel = Math.max(1, Math.floor(newXp / 400) + 1);

    const [updatedUser] = await db
      .update(users)
      .set({
        totalXp: newXp,
        level: newLevel,
        gamesPlayed: sql`${users.gamesPlayed} + 1`,
        wins: params.won ? sql`${users.wins} + 1` : users.wins,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    await db
      .insert(leaderboardScores)
      .values({
        userId: user.id,
        displayName: user.displayName,
        totalPoints: safeScore,
        gamesPlayed: 1,
        wins: params.won ? 1 : 0,
      })
      .onConflictDoUpdate({
        target: leaderboardScores.userId,
        set: {
          displayName: user.displayName,
          totalPoints: sql`${leaderboardScores.totalPoints} + ${safeScore}`,
          gamesPlayed: sql`${leaderboardScores.gamesPlayed} + 1`,
          wins: params.won ? sql`${leaderboardScores.wins} + 1` : leaderboardScores.wins,
          updatedAt: new Date(),
        },
      });

    return updatedUser;
  } catch (error) {
    console.error('Database query failed (recordGameResultSql):', error);
    throw new Error('Failed to record game result.', { cause: error });
  }
}

export async function saveAiCreationSql(params: {
  uid: string;
  email: string;
  displayName?: string;
  kind: string;
  model: string;
  prompt: string;
  summary: string;
}) {
  try {
    const user = await getOrCreateUser(params.uid, params.email, params.displayName);
    const [created] = await db
      .insert(aiCreations)
      .values({
        userId: user.id,
        kind: params.kind.slice(0, 32),
        model: params.model.slice(0, 80),
        prompt: params.prompt.slice(0, 1000),
        summary: params.summary.slice(0, 2000),
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Database query failed (saveAiCreationSql):', error);
    throw new Error('Failed to save AI creation record.', { cause: error });
  }
}

export async function getUserCreationsSql(uid: string) {
  try {
    return await db
      .select({
        id: aiCreations.id,
        kind: aiCreations.kind,
        model: aiCreations.model,
        prompt: aiCreations.prompt,
        summary: aiCreations.summary,
        createdAt: aiCreations.createdAt,
      })
      .from(aiCreations)
      .innerJoin(users, eq(aiCreations.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(aiCreations.createdAt))
      .limit(25);
  } catch (error) {
    console.error('Database query failed (getUserCreationsSql):', error);
    throw new Error('Failed to load AI creations.', { cause: error });
  }
}

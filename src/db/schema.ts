import { relations } from 'drizzle-orm';
import { boolean, integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Player'),
  totalXp: integer('total_xp').notNull().default(0),
  level: integer('level').notNull().default(1),
  gamesPlayed: integer('games_played').notNull().default(0),
  wins: integer('wins').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const leaderboardScores = pgTable('leaderboard_scores', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  displayName: text('display_name').notNull(),
  totalPoints: integer('total_points').notNull().default(0),
  gamesPlayed: integer('games_played').notNull().default(0),
  wins: integer('wins').notNull().default(0),
  avatar: text('avatar').notNull().default('🎯'),
  badgeEn: text('badge_en').notNull().default('Contender'),
  badgeAr: text('badge_ar').notNull().default('المنافس الصاعد'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gameSessions = pgTable('game_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  gameType: text('game_type').notNull(), // 'xo' | 'trivia' | 'puzzles' | 'arena3d'
  score: integer('score').notNull().default(0),
  won: boolean('won').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const aiCreations = pgTable('ai_creations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  kind: text('kind').notNull(), // 'chat' | 'image' | 'music' | 'video' | 'transcript'
  model: text('model').notNull(),
  prompt: text('prompt').notNull(),
  summary: text('summary').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  leaderboardScore: one(leaderboardScores, {
    fields: [users.id],
    references: [leaderboardScores.userId],
  }),
  gameSessions: many(gameSessions),
  aiCreations: many(aiCreations),
}));

export const leaderboardScoresRelations = relations(leaderboardScores, ({ one }) => ({
  user: one(users, {
    fields: [leaderboardScores.userId],
    references: [users.id],
  }),
}));

export const gameSessionsRelations = relations(gameSessions, ({ one }) => ({
  user: one(users, {
    fields: [gameSessions.userId],
    references: [users.id],
  }),
}));

export const aiCreationsRelations = relations(aiCreations, ({ one }) => ({
  user: one(users, {
    fields: [aiCreations.userId],
    references: [users.id],
  }),
}));

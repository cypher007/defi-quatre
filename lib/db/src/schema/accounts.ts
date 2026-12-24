import { boolean, index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

/** Optional accounts. No email or phone: a recovery code replaces a forgotten password. */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull(),
  /** Lower-case username, so that "Awa" and "awa" cannot both exist. */
  usernameKey: text("username_key").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  recoveryHash: text("recovery_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const userSessions = pgTable("user_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (t) => [index("user_sessions_user_idx").on(t.userId)]);
/** One row per account and finished tournament. Records and badges are computed from it. */
export const gameResults = pgTable("game_results", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  match: text("match").notNull(),
  total: integer("total").notNull(),
  games: jsonb("games").$type<{ game: string; score: number }[]>().notNull(),
  difficulty: text("difficulty").notNull(),
  relaxed: boolean("relaxed").notNull(),
  edition: text("edition").notNull(),
  rank: integer("rank").notNull(),
  players: integer("players").notNull(),
  bestRun: integer("best_run").notNull(),
  puzzleMs: integer("puzzle_ms"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("game_results_user_match_idx").on(t.userId, t.match)]);

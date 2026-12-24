import { randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import type { CookieOptions, Request, Response } from "express";
import { pool } from "@workspace/db";
import { hash, makeToken } from "./game-engine";
import { earnedBadges } from "./badges";
import { GameError, type Room } from "./game-types";
import { logger } from "./logger";

const COOKIE = "defi_session", SESSION_DAYS = 90, DAY = 86400000;
const N = 32768;
const derive = (secret: string, salt: string) => new Promise<Buffer>((resolve, reject) =>
  scrypt(secret, salt, 32, { N, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key))));
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await derive(password.normalize("NFC"), salt)).toString("hex")}`;
}
export async function checkPassword(password: string, stored: string | undefined) {
  // Same work for an unknown name, so that response time does not reveal which names exist.
  const [salt, key] = (stored ?? `${"0".repeat(32)}:${"0".repeat(64)}`).split(":");
  return timingSafeEqual(await derive(password.normalize("NFC"), salt!), Buffer.from(key!, "hex")) && Boolean(stored);
}
/** Sixteen unambiguous characters (80 bits), shown once and stored hashed. */
export const makeRecoveryCode = () => Array.from({ length: 16 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)]).join("").replace(/(.{4})(?=.)/g, "$1-");
export const recoveryHash = (code: string) => hash(`recovery:${code.toUpperCase().replace(/[^A-Z0-9]/g, "")}`);
export const usernameKey = (name: string) => name.normalize("NFC").toLowerCase();

const cookieOptions = (req: Request): CookieOptions => ({ httpOnly: true, sameSite: "lax", secure: req.secure, path: "/api" });
export async function openSession(req: Request, res: Response, userId: number) {
  const token = makeToken();
  await pool.query("DELETE FROM user_sessions WHERE user_id=$1 AND expires_at<NOW()", [userId]);
  await pool.query("INSERT INTO user_sessions(token_hash,user_id,expires_at) VALUES($1,$2,$3)", [hash(token), userId, new Date(Date.now() + SESSION_DAYS * DAY)]);
  res.cookie(COOKIE, token, { ...cookieOptions(req), maxAge: SESSION_DAYS * DAY });
}
export async function closeSession(req: Request, res: Response) {
  const token = tokenOf(req);
  if (token) await pool.query("DELETE FROM user_sessions WHERE token_hash=$1", [hash(token)]);
  res.clearCookie(COOKIE, cookieOptions(req));
}
function tokenOf(req: Request) {
  const token: unknown = req.cookies?.[COOKIE];
  return typeof token === "string" && /^[a-f0-9]{64}$/.test(token) ? token : undefined;
}
export interface User { id: number; username: string; password_hash: string }
export async function currentUser(req: Request): Promise<User | undefined> {
  const token = tokenOf(req);
  if (!token) return undefined;
  const { rows } = await pool.query("SELECT u.id, u.username, u.password_hash FROM user_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>NOW()", [hash(token)]);
  return rows[0];
}
/** Playing must never depend on accounts: any trouble here simply means "guest". */
export async function playerAccount(req: Request) {
  try { return (await currentUser(req))?.id; }
  catch (err) { logger.warn({ error: err instanceof Error ? err.message : "unknown" }, "Account lookup failed"); return undefined; }
}

export async function profile(user: Pick<User, "id" | "username">) {
  const [totals, games, history] = await Promise.all([
    pool.query(`SELECT count(*)::int AS played, (count(*) FILTER (WHERE rank=1 AND players>1))::int AS wins, coalesce(max(total),0) AS best_total,
      coalesce(max(best_run),0) AS best_run, min(puzzle_ms) AS puzzle_ms, coalesce(bool_or(difficulty='hard'),false) AS hard FROM game_results WHERE user_id=$1`, [user.id]),
    pool.query("SELECT g->>'game' AS game, max((g->>'score')::int) AS score FROM game_results, jsonb_array_elements(games) g WHERE user_id=$1 GROUP BY 1", [user.id]),
    pool.query("SELECT total, rank, players, created_at FROM game_results WHERE user_id=$1 ORDER BY id DESC LIMIT 5", [user.id]),
  ]);
  const t = totals.rows[0], bestByGame = games.rows as { game: string; score: number }[];
  const stats = { played: t.played as number, wins: t.wins as number, bestTotal: t.best_total as number, bestRun: t.best_run as number, fastestPuzzleMs: (t.puzzle_ms ?? undefined) as number | undefined, bestByGame };
  return { username: user.username, ...stats, badges: earnedBadges({ ...stats, hard: t.hard }),
    history: history.rows.map((r) => ({ total: r.total, rank: r.rank, players: r.players, date: new Date(r.created_at).toISOString() })) };
}
/** Credits the finished tournament to the players who have an account. Safe to call twice. */
export async function saveResults(room: Room) {
  const total = (p: Room["players"][number]) => p.scores.reduce((a, b) => a + b, 0);
  for (const p of room.players) {
    if (!p.userId) continue;
    const { settings } = room;
    await pool.query(`INSERT INTO game_results(user_id,match,total,games,difficulty,relaxed,edition,rank,players,best_run,puzzle_ms)
      SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11 WHERE EXISTS (SELECT 1 FROM users WHERE id=$1) ON CONFLICT DO NOTHING`,
    [p.userId, `${room.code}:${room.seed}:${room.startsAt}`, total(p), JSON.stringify(settings.games.map((game, i) => ({ game, score: p.scores[i] ?? 0 }))),
      settings.difficulty, settings.relaxed, settings.edition, 1 + room.players.filter((o) => total(o) > total(p)).length, room.players.length, p.bestRun, p.puzzleMs === undefined ? null : Math.round(p.puzzleMs)])
      .catch((err) => logger.error({ error: err instanceof Error ? err.message : "unknown" }, "Result could not be saved"));
  }
}
/** Simple in-memory limiter: at most `max` calls per key and window. */
export function limiter(max: number, windowMs: number) {
  const seen = new Map<string, { time: number; count: number }>();
  return {
    hit(key: string) {
      const now = Date.now(), old = seen.get(key), item = old && now - old.time < windowMs ? old : { time: now, count: 0 };
      item.count++; seen.set(key, item);
      if (seen.size > 10000) for (const [k, v] of seen) if (now - v.time > windowMs) seen.delete(k);
      if (item.count > max) throw new GameError("Trop de tentatives. Patientez quelques minutes.", 429, "Too many attempts. Please wait a few minutes.");
    },
    clear(key: string) { seen.delete(key); },
  };
}

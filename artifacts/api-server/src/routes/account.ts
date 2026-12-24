import { Router, type IRouter } from "express";
import { pool } from "@workspace/db";
import { DeleteAccountBody, GetAccountResponse, LogInBody, ResetPasswordBody, SignUpBody, SignUpResponse } from "@workspace/api-zod";
import { checkPassword, closeSession, currentUser, hashPassword, limiter, makeRecoveryCode, openSession, profile, recoveryHash, usernameKey } from "../lib/accounts";
import { GameError } from "../lib/game-types";

const router: IRouter = Router();
// Generous per address (a whole class may share one), strict per account.
const perAddress = limiter(60, 60000), perAccount = limiter(8, 600000);
router.use("/account", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "POST") perAddress.hit(req.ip ?? "unknown");
  next();
});
const wrong = () => new GameError("Nom ou mot de passe incorrect.", 401, "Wrong name or password.");
const invalid = () => new GameError("Choisissez un nom de 3 à 20 lettres ou chiffres et un mot de passe d’au moins 8 caractères.", 400, "Choose a name of 3 to 20 letters or digits and a password of at least 8 characters.");

router.post("/account/signup", async (req, res): Promise<void> => {
  const parsed = SignUpBody.safeParse(req.body), username = parsed.data?.username.trim().normalize("NFC") ?? "";
  if (!parsed.success || !/^[\p{L}\p{N}_-]{3,20}$/u.test(username)) throw invalid();
  const recoveryCode = makeRecoveryCode();
  const { rows } = await pool.query("INSERT INTO users(username,username_key,password_hash,recovery_hash) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id, username",
    [username, usernameKey(username), await hashPassword(parsed.data.password), recoveryHash(recoveryCode)]);
  if (!rows[0]) throw new GameError("Ce nom est déjà pris.", 409, "This name is already taken.");
  await openSession(req, res, rows[0].id);
  res.json(SignUpResponse.parse({ account: await profile(rows[0]), recoveryCode }));
});
router.post("/account/login", async (req, res): Promise<void> => {
  const parsed = LogInBody.safeParse(req.body);
  if (!parsed.success) throw wrong();
  const name = usernameKey(parsed.data.username.trim()), key = `${req.ip}:${name}`;
  perAccount.hit(key);
  const { rows } = await pool.query("SELECT id, username, password_hash FROM users WHERE username_key=$1", [name]);
  if (!(await checkPassword(parsed.data.password, rows[0]?.password_hash))) throw wrong();
  perAccount.clear(key);
  await openSession(req, res, rows[0].id);
  res.json(GetAccountResponse.parse({ account: await profile(rows[0]) }));
});
router.post("/account/logout", async (req, res): Promise<void> => {
  await closeSession(req, res);
  res.json({});
});
router.post("/account/reset", async (req, res): Promise<void> => {
  const parsed = ResetPasswordBody.safeParse(req.body);
  if (!parsed.success) throw new GameError("Vérifiez le nom, le code de secours et le nouveau mot de passe (8 caractères minimum).", 400, "Check the name, the recovery code and the new password (at least 8 characters).");
  const name = usernameKey(parsed.data.username.trim()), recoveryCode = makeRecoveryCode();
  perAccount.hit(`${req.ip}:${name}`);
  // The code works once: a new one replaces it, and every open session is closed.
  const { rows } = await pool.query("UPDATE users SET password_hash=$1, recovery_hash=$2 WHERE username_key=$3 AND recovery_hash=$4 RETURNING id, username",
    [await hashPassword(parsed.data.password), recoveryHash(recoveryCode), name, recoveryHash(parsed.data.recoveryCode)]);
  if (!rows[0]) throw new GameError("Nom ou code de secours incorrect.", 401, "Wrong name or recovery code.");
  await pool.query("DELETE FROM user_sessions WHERE user_id=$1", [rows[0].id]);
  await openSession(req, res, rows[0].id);
  res.json(SignUpResponse.parse({ account: await profile(rows[0]), recoveryCode }));
});
router.post("/account/delete", async (req, res): Promise<void> => {
  const parsed = DeleteAccountBody.safeParse(req.body), user = await currentUser(req);
  if (!user) throw new GameError("Connectez-vous d’abord.", 401, "Please sign in first.");
  perAccount.hit(`delete:${user.id}`);
  if (!parsed.success || !(await checkPassword(parsed.data.password, user.password_hash))) throw new GameError("Mot de passe incorrect.", 401, "Wrong password.");
  await closeSession(req, res);
  // Sessions and results go with the account.
  await pool.query("DELETE FROM users WHERE id=$1", [user.id]);
  res.json({});
});
router.get("/account/me", async (req, res): Promise<void> => {
  const user = await currentUser(req);
  res.json(GetAccountResponse.parse(user ? { account: await profile(user) } : {}));
});
export default router;

import {
  DEFAULT_SETTINGS, fruitNoise, puzzleDuration, slotMs, memoryPairs, puzzleSide, stageDuration, validGames,
  type GameId, type Settings,
} from "@workspace/game-rules";
import type { GameRoom } from "@workspace/api-client-react";
import type { AudioScene } from "./music";
import { getLang, tr } from "./i18n";

export type Session = { token: string; playerId: string; code: string };
const KEY = "defi4.session";

/** Per-tab first, so two players can share a browser; the copy survives a phone closing the tab. */
export function loadSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}
export function saveSession(s: Session) {
  const raw = JSON.stringify(s);
  for (const store of ["sessionStorage", "localStorage"] as const) {
    try { window[store].setItem(KEY, raw); } catch { /* Private browsing can deny storage. */ }
  }
}
export function clearSession() {
  const token = loadSession()?.token;
  try {
    sessionStorage.removeItem(KEY);
    // Another tab may own the shared copy.
    const shared = localStorage.getItem(KEY);
    if (shared && (JSON.parse(shared) as Session).token === token) localStorage.removeItem(KEY);
  } catch { /* Nothing stored. */ }
}

type Info = { name: string; short: string; color: string; scene: AudioScene; tagline: string; interlude: string };
/** Name, colour and pitch of a game, in the reader's language and for the room's level. */
export function gameInfo(id: GameId, s: Settings = DEFAULT_SETTINGS): Info {
  const slot = Math.round(slotMs(id, s) / 1000);
  switch (id) {
    case "fruits": return { name: tr("Fruits Volants", "Flying Fruit"), short: tr("Fruits", "Fruit"), color: "hsl(6 84% 54%)", scene: "fruits",
      tagline: tr("Tranchez les fruits, visez l’or (+300). Évitez les piments marqués d’une croix : −100 !", "Slice the fruit, aim for gold (+300). Avoid the chillies marked with a cross: −100!"), interlude: tr("Le jus coule encore.", "Juice is still dripping.") };
    case "quiz": return { name: tr("Quiz Culture Éclair", "Lightning Quiz"), short: tr("Quiz", "Quiz"), color: "hsl(262 52% 52%)", scene: "quiz",
      tagline: tr(`10 questions de culture générale, ${slot} secondes chacune. Plus vite = plus de points !`, `10 general knowledge questions, ${slot} seconds each. Faster = more points!`), interlude: tr("Les neurones fument.", "Brains are smoking.") };
    case "dishes": return { name: tr("Saveurs du Monde", "World Flavours"), short: tr("Plats", "Dishes"), color: "hsl(172 58% 34%)", scene: "dishes",
      tagline: tr(`D’où vient ce plat ? ${slot} secondes par photo.`, `Where does this dish come from? ${slot} seconds per photo.`), interlude: tr("L’appétit est ouvert.", "Appetites are open.") };
    case "puzzle": return { name: tr("Puzzle en Folie", "Puzzle Rush"), short: "Puzzle", color: "hsl(44 96% 46%)", scene: "puzzle",
      tagline: tr(`${puzzleSide(s) ** 2} pièces, ${seconds("puzzle", s)} secondes. Jusqu’à 2000 points !`, `${puzzleSide(s) ** 2} pieces, ${seconds("puzzle", s)} seconds. Up to 2,000 points!`), interlude: tr("La dernière pièce est posée.", "The last piece is in place.") };
    case "flags": return { name: tr("Drapeaux du Monde", "Flags of the World"), short: tr("Drapeaux", "Flags"), color: "hsl(205 80% 42%)", scene: "dishes",
      tagline: tr(`À quel pays est ce drapeau ? ${slot} secondes par drapeau.`, `Which country flies this flag? ${slot} seconds each.`), interlude: tr("Les couleurs sont hissées.", "The colours are flying.") };
    case "citizen": return { name: tr("Citoyens d’Afrique", "Citizens of Africa"), short: tr("Citoyens", "Citizens"), color: "hsl(145 60% 30%)", scene: "quiz",
      tagline: tr(`Démocratie, droits et numérique en Afrique : 10 questions de ${slot} secondes.`, `Democracy, rights and digital life in Africa: 10 questions of ${slot} seconds.`), interlude: tr("Les urnes ont parlé.", "The ballots have spoken.") };
    case "math": return { name: tr("Calcul Éclair", "Quick Maths"), short: tr("Calcul", "Maths"), color: "hsl(328 70% 45%)", scene: "fruits",
      tagline: tr(`10 calculs de plus en plus corsés, ${slot} secondes chacun.`, `10 sums that get harder, ${slot} seconds each.`), interlude: tr("Le compte est bon.", "It all adds up.") };
    case "memory": return { name: tr("Mémoire d’Éléphant", "Elephant Memory"), short: tr("Mémoire", "Memory"), color: "hsl(24 90% 45%)", scene: "puzzle",
      tagline: tr(`Retrouvez les ${memoryPairs(s)} paires de photos. +100 par paire, −15 par erreur, et un bonus de vitesse.`, `Find the ${memoryPairs(s)} pairs of photos. +100 per pair, −15 per miss, plus a speed bonus.`), interlude: tr("Aucun oubli possible.", "Nothing forgotten.") };
    case "words": return { name: tr("Lettres en Vrac", "Jumbled Letters"), short: tr("Lettres", "Letters"), color: "hsl(235 50% 45%)", scene: "quiz",
      tagline: tr(`Remettez les lettres dans l’ordre : 8 mots, ${slot} secondes chacun.`, `Put the letters back in order: 8 words, ${slot} seconds each.`), interlude: tr("Le dernier mot est dit.", "The last word has been said.") };
  }
}
export const gameOf = (room: Pick<GameRoom, "settings" | "stage">) => room.settings.games[room.stage] as GameId;
export const seconds = (id: GameId, s: Settings) => Math.round(stageDuration(id, s) / 1000);
export const levelName = (d: Settings["difficulty"]) => ({ easy: tr("Facile", "Easy"), normal: tr("Normal", "Normal"), hard: tr("Difficile", "Hard") })[d];

const SETTINGS_KEY = "defi4.settings", RECENT_KEY = "defi4.recent";
/** The host's last choice of games comes back next time. */
export function loadSettings(): Settings {
  try {
    const s = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "{}") } as Settings;
    if (validGames(s.games) && ["easy", "normal", "hard"].includes(s.difficulty) && ["world", "africa"].includes(s.edition)) return { ...s, relaxed: s.relaxed === true, lang: getLang() };
  } catch { /* Nothing usable stored. */ }
  return { ...DEFAULT_SETTINGS, lang: getLang() };
}
export function saveSettings(s: Settings) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* Private browsing. */ }
}
/** Questions, dishes and flags already seen on this device, so new rooms bring others. */
export function loadRecent(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === "string" && id.length <= 24).slice(-150) : [];
  } catch { return []; }
}
export function rememberSeen(ids: readonly string[]) {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify([...loadRecent().filter((id) => !ids.includes(id)), ...ids].slice(-150))); } catch { /* Private browsing. */ }
}

export type Challenge = { settings: Settings; score: number; from: string };
const siteUrl = () => `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/`;
export function challengeLink(s: Settings, score: number, from: string) {
  const q = new URLSearchParams({ defi: s.games.join("-"), niveau: s.difficulty, score: String(score), de: from });
  if (s.edition === "africa") q.set("edition", "africa");
  if (s.relaxed) q.set("tranquille", "1");
  return `${siteUrl()}?${q}`;
}
/** A link is typed by anyone: every value is checked before use. */
export function readChallenge(search: string): Challenge | null {
  const q = new URLSearchParams(search), games = (q.get("defi") ?? "").split("-"), difficulty = q.get("niveau") ?? "normal", score = Number(q.get("score"));
  if (!validGames(games) || !["easy", "normal", "hard"].includes(difficulty) || !Number.isInteger(score) || Math.abs(score) > 99999) return null;
  return { score, from: (q.get("de") ?? "").trim().slice(0, 20) || tr("Un ami", "A friend"),
    settings: { games: games as GameId[], difficulty: difficulty as Settings["difficulty"], edition: q.get("edition") === "africa" ? "africa" : "world", relaxed: q.get("tranquille") === "1", lang: getLang() } };
}

export const PLAYER_COLORS = ["hsl(6 84% 54%)", "hsl(172 58% 34%)", "hsl(262 52% 52%)", "hsl(44 96% 50%)", "hsl(205 80% 42%)", "hsl(328 70% 48%)", "hsl(100 55% 32%)", "hsl(24 90% 45%)", "hsl(235 50% 40%)", "hsl(0 0% 35%)"];

export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path}`;

export type Flight = { life: number; rise: number; x0: number; x1: number; phase: number; turn: number; tilt: number };
const START_Y = 1.12;
/** Throw of a fruit, the same for every player: one gravity for all, so higher throws last longer. */
export function fruitFlight(i: number, seed: number, longest: number): Flight {
  const life = longest * (0.83 + 0.17 * fruitNoise(i, seed, 2));
  // The golden ratio spreads neighbours, so fruits of one wave do not overlap.
  const x0 = 0.12 + 0.76 * ((i * 0.618034 + fruitNoise(0, seed, 3)) % 1);
  const x1 = Math.max(0.1, Math.min(0.9, x0 + (0.5 - x0) * 0.35 + (fruitNoise(i, seed, 4) - 0.5) * 0.3));
  return {
    life, x0, x1, rise: 0.94 * (life / longest) ** 2, phase: fruitNoise(i, seed, 5),
    turn: (0.7 + 0.7 * fruitNoise(i, seed, 6)) * (fruitNoise(i, seed, 7) < 0.5 ? -1 : 1), tilt: (fruitNoise(i, seed, 8) - 0.5) * 1.6,
  };
}
/** Position in screen fractions: a true parabola. */
export function flightPos(f: Flight, age: number) {
  const t = age / f.life;
  return { x: f.x0 + (f.x1 - f.x0) * t, y: START_Y - f.rise * 4 * t * (1 - t) };
}

export function errorMessage(err: unknown): string {
  const data = (err as { data?: { error?: string; errorEn?: string } } | null)?.data;
  return (data?.errorEn && tr(data.error ?? "", data.errorEn)) || data?.error || tr("Connexion au serveur impossible. Réessayez.", "The server could not be reached. Please try again.");
}
export function errorStatus(err: unknown): number | undefined {
  return (err as { status?: number })?.status;
}

export function inviteLink(code: string) {
  return `${siteUrl()}?salon=${code}`;
}

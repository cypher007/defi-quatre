import { FRUIT_LIFE, fruitNoise, PUZZLE_DURATION_MS } from "@workspace/game-rules";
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

export const STAGES = [
  { name: "Fruits Volants", short: "Fruits", duration: 35, color: "hsl(6 84% 54%)", tagline: "Choisissez vos fruits : jusqu’à 150 points. Évitez les piments : −100 points !", interlude: "Le jus coule encore. On passe au cerveau." },
  { name: "Quiz Culture Éclair", short: "Quiz culture", duration: 100, color: "hsl(262 52% 52%)", tagline: "10 questions de culture générale, 10 secondes chacune. Jusqu’à 1000 points par bonne réponse !", interlude: "Les neurones fument. Place à la gourmandise." },
  { name: "Saveurs du Monde", short: "Plats", duration: 50, color: "hsl(172 58% 34%)", tagline: "D’où vient ce plat ? 5 secondes par photo, plus vite = plus de points !", interlude: "Tour du monde terminé, l’appétit ouvert. Dernière épreuve : le puzzle." },
  { name: "Puzzle en Folie", short: "Puzzle", duration: PUZZLE_DURATION_MS / 1000, color: "hsl(44 96% 46%)", tagline: "45 secondes pour reconstituer l’image. Plus vite = plus de points, jusqu’à 2000 !", interlude: "La dernière pièce est posée. Les comptes sont faits." },
];

export const PLAYER_COLORS = ["hsl(6 84% 54%)", "hsl(172 58% 34%)", "hsl(262 52% 52%)", "hsl(44 96% 50%)", "hsl(205 80% 42%)", "hsl(328 70% 48%)", "hsl(100 55% 32%)", "hsl(24 90% 45%)", "hsl(235 50% 40%)", "hsl(0 0% 35%)"];

export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path}`;

export type Flight = { life: number; rise: number; x0: number; x1: number; phase: number; turn: number; tilt: number };
const START_Y = 1.12;
/** Throw of a fruit, the same for every player: one gravity for all, so higher throws last longer. */
export function fruitFlight(i: number, seed: number): Flight {
  const life = FRUIT_LIFE * (0.83 + 0.17 * fruitNoise(i, seed, 2));
  // The golden ratio spreads neighbours, so fruits of one wave do not overlap.
  const x0 = 0.12 + 0.76 * ((i * 0.618034 + fruitNoise(0, seed, 3)) % 1);
  const x1 = Math.max(0.1, Math.min(0.9, x0 + (0.5 - x0) * 0.35 + (fruitNoise(i, seed, 4) - 0.5) * 0.3));
  return {
    life, x0, x1, rise: 0.94 * (life / FRUIT_LIFE) ** 2, phase: fruitNoise(i, seed, 5),
    turn: (0.7 + 0.7 * fruitNoise(i, seed, 6)) * (fruitNoise(i, seed, 7) < 0.5 ? -1 : 1), tilt: (fruitNoise(i, seed, 8) - 0.5) * 1.6,
  };
}
/** Position in screen fractions: a true parabola. */
export function flightPos(f: Flight, age: number) {
  const t = age / f.life;
  return { x: f.x0 + (f.x1 - f.x0) * t, y: START_Y - f.rise * 4 * t * (1 - t) };
}

export function errorMessage(err: unknown): string {
  if (!err) return "Erreur inconnue";
  const e = err as { data?: { error?: string; message?: string }; message?: string; status?: number };
  return e.data?.error || e.data?.message || e.message || "La requête a échoué";
}
export function errorStatus(err: unknown): number | undefined {
  return (err as { status?: number })?.status;
}

export function inviteLink(code: string) {
  return `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/?salon=${code}`;
}

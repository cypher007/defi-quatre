import { PUZZLE_DURATION_MS } from "@workspace/game-rules";
export { FRUIT_INTERVAL, FRUIT_LIFE } from "@workspace/game-rules";
import { FRUIT_LIFE } from "@workspace/game-rules";
export type Session = { token: string; playerId: string; code: string };
const KEY = "defi4.session";

export function loadSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}
export function saveSession(s: Session) {
  sessionStorage.setItem(KEY, JSON.stringify(s));
}
export function clearSession() {
  sessionStorage.removeItem(KEY);
}

export const STAGES = [
  { name: "Fruits Volants", short: "Fruits", duration: 35, color: "hsl(6 84% 54%)", tagline: "Choisissez vos fruits : jusqu’à 150 points. Évitez les piments : −100 points !", interlude: "Le jus coule encore. On passe au cerveau." },
  { name: "Quiz Culture Éclair", short: "Quiz culture", duration: 100, color: "hsl(262 52% 52%)", tagline: "10 questions de culture générale, 10 secondes chacune. Jusqu’à 1000 points par bonne réponse !", interlude: "Les neurones fument. Place à la gourmandise." },
  { name: "Saveurs du Monde", short: "Plats", duration: 50, color: "hsl(172 58% 34%)", tagline: "D’où vient ce plat ? 5 secondes par photo, plus vite = plus de points !", interlude: "Tour du monde terminé, l’appétit ouvert. Dernière épreuve : le puzzle." },
  { name: "Puzzle en Folie", short: "Puzzle", duration: PUZZLE_DURATION_MS / 1000, color: "hsl(44 96% 46%)", tagline: "45 secondes pour reconstituer l’image. Plus vite = plus de points, jusqu’à 2000 !", interlude: "La dernière pièce est posée. Les comptes sont faits." },
];

export const PLAYER_COLORS = ["hsl(6 84% 54%)", "hsl(172 58% 34%)", "hsl(262 52% 52%)", "hsl(44 96% 50%)", "hsl(205 80% 42%)", "hsl(328 70% 48%)", "hsl(100 55% 32%)", "hsl(24 90% 45%)", "hsl(235 50% 40%)", "hsl(0 0% 35%)"];

export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path}`;

export function fruitPos(i: number, seed: number, age: number) {
  const x = 0.1 + ((i * 37 + seed) % 80) / 100;
  const y = 0.95 - 0.8 * Math.sin((Math.PI * age) / FRUIT_LIFE);
  return { x, y };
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

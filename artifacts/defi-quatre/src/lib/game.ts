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
  { name: "Fruits Volants", short: "Fruits", duration: 35, color: "hsl(6 84% 54%)", tagline: "Tranchez tout ce qui vole. 10 points par fruit.", interlude: "Le jus coule encore. On passe au cerveau." },
  { name: "Quiz Éclair", short: "Quiz", duration: 200, color: "hsl(262 52% 52%)", tagline: "10 questions, 20 secondes chacune. Vite et juste.", interlude: "Les neurones fument. Place à la main sûre." },
  { name: "Fléchettes Folles", short: "Fléchettes", duration: 45, color: "hsl(172 58% 34%)", tagline: "La mire danse. Lancez au bon moment.", interlude: "Les cibles sont criblées. Dernière épreuve : le labyrinthe." },
  { name: "Le Pigeon Captif", short: "Labyrinthe", duration: 70, color: "hsl(44 96% 46%)", tagline: "Prenez la clé, libérez le pigeon. Le chrono tourne.", interlude: "Le pigeon est libre. Les comptes sont faits." },
];

export const PLAYER_COLORS = ["hsl(6 84% 54%)", "hsl(172 58% 34%)", "hsl(262 52% 52%)", "hsl(44 96% 50%)"];

export const DART_SEGMENTS = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

export const FRUIT_INTERVAL = 550;
export const FRUIT_LIFE = 1800;
export function fruitPos(i: number, seed: number, age: number) {
  const x = 0.1 + ((i * 37 + seed) % 80) / 100;
  const y = 0.95 - 0.8 * Math.sin((Math.PI * age) / FRUIT_LIFE);
  return { x, y };
}

export function crosshair(elapsedSeconds: number) {
  return { x: 0.78 * Math.sin(elapsedSeconds * 2.3), y: 0.78 * Math.sin(elapsedSeconds * 3.1 + 0.7) };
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

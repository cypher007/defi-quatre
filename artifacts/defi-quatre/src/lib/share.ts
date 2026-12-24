import type { Settings } from "@workspace/game-rules";
import { gameInfo, levelName } from "./game";
import { num, tr } from "./i18n";

export type ScoreCard = { nickname: string; total: number; scores: number[]; settings: Settings; rank: number; players: number };
const FONT = "'Bricolage Grotesque', system-ui, sans-serif", INK = "#1e1838";

/** Square picture of the result, drawn on the device: nothing is sent to a server. */
export async function scoreImage(card: ScoreCard): Promise<Blob | null> {
  try { await document.fonts.load(`800 80px ${FONT}`); } catch { /* The system font will do. */ }
  const c = document.createElement("canvas"), g = c.getContext("2d");
  if (!g) return null;
  c.width = c.height = 1080;
  const sky = g.createLinearGradient(0, 0, 0, 1080);
  sky.addColorStop(0, "#2a33a8"); sky.addColorStop(1, "#12175f");
  g.fillStyle = sky; g.fillRect(0, 0, 1080, 1080);
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  const text = (value: string, x: number, y: number, size: number, fill: string, align: CanvasTextAlign = "center", max = 960) => {
    g.textAlign = align; g.fillStyle = fill;
    let s = size;
    do g.font = `800 ${s}px ${FONT}`; while (g.measureText(value).width > max && (s -= 2) > 12);
    g.fillText(value, x, y);
  };
  text("DÉFI QUATRE", 540, 120, 64, "#ffc93d");
  text(card.nickname, 540, 235, 76, "#fff");
  text(num(card.total), 540, 440, 210, "#fff");
  text("points", 540, 505, 46, "#b9c0ff");
  const place = card.players > 1 ? tr(`${card.rank}${card.rank === 1 ? "er" : "e"} sur ${card.players} joueurs`, `No. ${card.rank} of ${card.players} players`) : tr("Partie en solo", "Solo game");
  text(`${place} · ${levelName(card.settings.difficulty)}`, 540, 580, 40, "#fff");
  card.settings.games.forEach((id, i) => {
    const x = 60 + (i % 2) * 490, y = 640 + Math.floor(i / 2) * 150, info = gameInfo(id);
    box(x, y + 8, 470, 126, 30, INK); box(x, y, 470, 126, 30, "#fbfbff"); box(x + 18, y + 18, 90, 90, 24, info.color);
    text(String(i + 1), x + 63, y + 82, 54, "#fff");
    text(info.short, x + 128, y + 55, 38, INK, "left", 320);
    text(`${num(card.scores[i] ?? 0)} pts`, x + 128, y + 101, 38, "#5b5680", "left", 320);
  });
  text(tr("Tu fais mieux ? Relève le défi !", "Can you do better? Take the challenge!"), 540, 1015, 46, "#ffc93d");
  return new Promise((resolve) => c.toBlob(resolve, "image/png"));
}
export const shareText = (card: ScoreCard) => tr(`J’ai marqué ${num(card.total)} points à Défi Quatre. Tu fais mieux ?`, `I scored ${num(card.total)} points in Défi Quatre. Can you do better?`);
export const whatsappLink = (text: string, url: string) => `https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`;

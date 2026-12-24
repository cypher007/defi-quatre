import type { TargetKind } from "@workspace/game-rules";

type G = CanvasRenderingContext2D;
const INK = "#1e1838";

function shade(g: G, r: number, light: string, mid: string, dark: string) {
  const gr = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r * 1.1);
  gr.addColorStop(0, light); gr.addColorStop(0.45, mid); gr.addColorStop(1, dark);
  return gr;
}
function gloss(g: G, x: number, y: number, rx: number, ry: number, a = 0.55) {
  g.fillStyle = `rgba(255,255,255,${a})`;
  g.beginPath(); g.ellipse(x, y, rx, ry, -0.7, 0, Math.PI * 2); g.fill();
}
function ink(g: G, r: number) {
  g.strokeStyle = INK; g.lineWidth = Math.max(1.5, r * 0.07); g.lineJoin = "round"; g.lineCap = "round";
}
function leaf(g: G, x: number, y: number, rx: number, ry: number, rot: number) {
  g.fillStyle = "#2fa35e";
  g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); g.stroke();
}

function banana(g: G, r: number) {
  g.beginPath();
  g.moveTo(-r * 0.92, -r * 0.35);
  g.quadraticCurveTo(-r * 0.2, r * 1.05, r * 0.88, -r * 0.42);
  g.quadraticCurveTo(r * 0.2, r * 0.45, -r * 0.92, -r * 0.35);
  g.closePath();
  g.fillStyle = shade(g, r, "#fff6a8", "#ffd23a", "#d99a12"); g.fill(); g.stroke();
  g.strokeStyle = "rgba(160,100,10,0.5)"; g.lineWidth = r * 0.05;
  g.beginPath(); g.moveTo(-r * 0.7, -r * 0.2); g.quadraticCurveTo(0, r * 0.62, r * 0.7, -r * 0.3); g.stroke();
  ink(g, r);
  g.fillStyle = "#5a3a12";
  g.beginPath(); g.ellipse(-r * 0.9, -r * 0.36, r * 0.08, r * 0.12, 0.4, 0, 7); g.fill();
  g.beginPath(); g.ellipse(r * 0.86, -r * 0.44, r * 0.07, r * 0.1, -0.4, 0, 7); g.fill();
  gloss(g, -r * 0.25, r * 0.28, r * 0.25, r * 0.06, 0.6);
}
function apple(g: G, r: number) {
  const s = r * 0.92;
  g.beginPath();
  g.moveTo(0, -s * 0.62);
  g.bezierCurveTo(s * 0.6, -s * 1.05, s * 1.15, -s * 0.4, s * 0.9, s * 0.3);
  g.bezierCurveTo(s * 0.7, s * 0.95, s * 0.25, s * 1.0, 0, s * 0.82);
  g.bezierCurveTo(-s * 0.25, s * 1.0, -s * 0.7, s * 0.95, -s * 0.9, s * 0.3);
  g.bezierCurveTo(-s * 1.15, -s * 0.4, -s * 0.6, -s * 1.05, 0, -s * 0.62);
  g.closePath();
  g.fillStyle = shade(g, r, "#ff9a8a", "#e8263c", "#8e0f22"); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(0, -s * 0.6); g.quadraticCurveTo(s * 0.05, -s * 0.95, s * 0.18, -s * 1.08);
  g.strokeStyle = "#5a3a12"; g.lineWidth = r * 0.1; g.stroke(); ink(g, r);
  leaf(g, s * 0.4, -s * 0.92, s * 0.26, s * 0.12, -0.5);
  gloss(g, -s * 0.45, -s * 0.2, s * 0.2, s * 0.12);
}
function grapes(g: G, r: number) {
  const b = r * 0.27;
  const pts = [[-2, -2], [0, -2], [2, -2], [-1, -0.3], [1, -0.3], [-2, -0.3], [2, -0.3], [0, 1.4], [-1, 1.4], [1, 1.4], [0, 3]]
    .map(([x, y]) => [x * b * 0.95, y * b * 0.95 - b * 0.4]);
  for (const [x, y] of pts.slice().reverse()) {
    g.beginPath(); g.arc(x, y, b, 0, 7);
    g.save(); g.translate(x, y); g.fillStyle = shade(g, b, "#e3b2ff", "#8a3fc0", "#4a1670"); g.restore();
    g.fill(); g.stroke();
    gloss(g, x - b * 0.35, y - b * 0.35, b * 0.25, b * 0.14);
  }
  g.strokeStyle = "#5a3a12"; g.lineWidth = r * 0.09;
  g.beginPath(); g.moveTo(0, -b * 2.6); g.lineTo(r * 0.1, -r * 1.0); g.stroke(); ink(g, r);
  leaf(g, -r * 0.3, -r * 0.9, r * 0.28, r * 0.12, 0.4);
}
function watermelon(g: G, r: number) {
  g.beginPath(); g.ellipse(0, 0, r, r * 0.9, 0, 0, 7);
  g.fillStyle = shade(g, r, "#9fe58a", "#3aa84a", "#1b5e2a"); g.fill();
  g.save(); g.clip();
  g.strokeStyle = "#174d22"; g.lineWidth = r * 0.14;
  for (let k = -3; k <= 3; k++) {
    g.beginPath(); g.moveTo(k * r * 0.3, -r);
    for (let y = -r; y <= r; y += r * 0.2) g.lineTo(k * r * 0.3 * (1 - (y / r) ** 2 * 0.35) + Math.sin(y / r * 9) * r * 0.04, y);
    g.stroke();
  }
  g.restore(); ink(g, r);
  g.beginPath(); g.ellipse(0, 0, r, r * 0.9, 0, 0, 7); g.stroke();
  gloss(g, -r * 0.45, -r * 0.4, r * 0.25, r * 0.12, 0.45);
}
function orange(g: G, r: number) {
  const s = r * 0.97;
  g.beginPath(); g.arc(0, 0, s, 0, 7);
  g.fillStyle = shade(g, r, "#ffd48a", "#ff8c1a", "#c2520a"); g.fill(); g.stroke();
  g.fillStyle = "rgba(160,60,0,0.25)";
  for (let k = 0; k < 26; k++) {
    const a = k * 2.4, d = s * (0.2 + ((k * 37) % 70) / 100);
    g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.035, 0, 7); g.fill();
  }
  g.fillStyle = "#4f7a1e"; g.beginPath(); g.arc(0, -s * 0.82, r * 0.08, 0, 7); g.fill();
  leaf(g, s * 0.22, -s * 0.95, s * 0.24, s * 0.1, -0.3);
  gloss(g, -s * 0.4, -s * 0.38, s * 0.22, s * 0.13);
}
function strawberry(g: G, r: number) {
  g.beginPath();
  g.moveTo(0, r * 0.98);
  g.bezierCurveTo(-r * 0.95, r * 0.3, -r * 0.95, -r * 0.7, 0, -r * 0.62);
  g.bezierCurveTo(r * 0.95, -r * 0.7, r * 0.95, r * 0.3, 0, r * 0.98);
  g.closePath();
  g.fillStyle = shade(g, r, "#ff9aa6", "#f0283f", "#9a0c22"); g.fill(); g.stroke();
  g.fillStyle = "#ffe47a";
  for (let y = -0.35; y < 0.8; y += 0.28) for (let x = -0.55; x <= 0.55; x += 0.27) {
    const xx = x + (Math.round(y * 4) % 2 ? 0.13 : 0);
    if (Math.abs(xx) < 0.62 * (1 - Math.max(0, y) * 0.9)) { g.beginPath(); g.ellipse(xx * r, y * r, r * 0.04, r * 0.06, 0, 0, 7); g.fill(); }
  }
  g.fillStyle = "#2fa35e";
  g.beginPath();
  for (let k = 0; k < 5; k++) {
    const a = Math.PI + (k / 4) * Math.PI;
    g.lineTo(Math.cos(a) * r * 0.55, -r * 0.6 + Math.sin(a) * r * 0.35);
    g.lineTo(Math.cos(a + 0.35) * r * 0.15, -r * 0.6);
  }
  g.closePath(); g.fill(); g.stroke();
  gloss(g, -r * 0.35, -r * 0.2, r * 0.16, r * 0.09);
}
function chili(g: G, r: number) {
  g.beginPath();
  g.moveTo(-r * 0.62, -r * 0.55);
  g.bezierCurveTo(-r * 0.1, -r * 0.75, r * 0.7, -r * 0.2, r * 0.82, r * 0.72);
  g.bezierCurveTo(r * 0.3, r * 0.2, -r * 0.4, -r * 0.05, -r * 0.7, -r * 0.2);
  g.closePath();
  g.fillStyle = shade(g, r, "#ff8a6a", "#e01414", "#7a0505"); g.fill(); g.stroke();
  g.fillStyle = "#2f9e3a";
  g.beginPath(); g.ellipse(-r * 0.68, -r * 0.38, r * 0.14, r * 0.22, 0.3, 0, 7); g.fill(); g.stroke();
  g.strokeStyle = "#2f9e3a"; g.lineWidth = r * 0.12;
  g.beginPath(); g.moveTo(-r * 0.75, -r * 0.5); g.quadraticCurveTo(-r * 0.95, -r * 0.85, -r * 0.6, -r * 1.0); g.stroke();
  ink(g, r);
  gloss(g, -r * 0.05, -r * 0.4, r * 0.25, r * 0.06, 0.65);
  // hazard: angry brows + spark ticks
  g.lineWidth = r * 0.06;
  g.beginPath(); g.moveTo(r * 0.0, -r * 0.2); g.lineTo(r * 0.16, -r * 0.08);
  g.moveTo(r * 0.36, -r * 0.0); g.lineTo(r * 0.22, r * 0.06); g.stroke();
  g.strokeStyle = "#ffb000"; g.lineWidth = r * 0.07;
  for (const [x, y, a] of [[r * 0.75, -r * 0.2, -0.5], [r * 0.95, r * 0.15, 0.1], [r * 0.45, -r * 0.6, -1.1]]) {
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.16, y + Math.sin(a) * r * 0.16); g.stroke();
  }
}

const DRAW: Record<TargetKind, (g: G, r: number) => void> = { banana, apple, grapes, watermelon, orange, strawberry, chili, gold: apple, ice: orange };

export function drawFruit(g: G, kind: TargetKind, radius: number): void {
  g.save();
  ink(g, radius);
  DRAW[kind](g, radius);
  g.restore();
}

import { FRUIT_COUNT, FRUIT_TYPES, fruitFor, fruitLaunch, fruitLife, fruitTime, type Settings, type TargetKind } from "@workspace/game-rules";
import { assetUrl, flightPos, fruitFlight, type Flight } from "@/lib/game";
import { tr } from "@/lib/i18n";
import { sfx } from "@/lib/sound";
import { drawFruit } from "./fruit-art";

/** Atlas: 8 columns; 24 frames of the whole fruit turning, then 8 of a half opening up. */
const COLUMNS = 8, WHOLE = 24, HALF = 8, REACH = 1.24;
const JUICE: Record<TargetKind, [string, string]> = {
  banana: ["#fff3b8", "#ffe27a"], apple: ["#fff6d6", "#f3e3a0"], grapes: ["#c06ad0", "#7d2a8e"], watermelon: ["#ff5a6e", "#e0213f"],
  orange: ["#ffb43a", "#ff8a12"], strawberry: ["#ff5468", "#d8122c"], chili: ["#ff6a2a", "#d61408"],
  gold: ["#fff0a0", "#ffc21a"], ice: ["#e6f8ff", "#8fdcff"],
};
type Sheet = HTMLImageElement | HTMLCanvasElement;
const sheets = new Map<TargetKind, Sheet>();
/** Special fruits reuse a photo-real sheet, tinted once. */
function tint(image: HTMLImageElement, color: string, light: number) {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = image.naturalWidth; c.height = image.naturalHeight;
  g.drawImage(image, 0, 0);
  g.globalCompositeOperation = "color"; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = "soft-light"; g.fillStyle = `rgba(255,255,255,${light})`; g.fillRect(0, 0, c.width, c.height);
  // The fills also covered the empty parts of the sheet.
  g.globalCompositeOperation = "destination-in"; g.drawImage(image, 0, 0);
  return c;
}
/** Called from the lobby so the first fruit is ready when the round starts. */
export function preloadFruits() {
  for (const { kind } of FRUIT_TYPES) {
    if (sheets.has(kind)) continue;
    const image = new Image();
    image.src = assetUrl(`fruits/${kind}.webp`);
    sheets.set(kind, image);
    if (kind === "apple") image.addEventListener("load", () => sheets.set("gold", tint(image, "#ffb800", 0.9)), { once: true });
    if (kind === "orange") image.addEventListener("load", () => sheets.set("ice", tint(image, "#35b4ff", 0.9)), { once: true });
    // Decode off the main path, otherwise the first appearance of each fruit stutters.
    void image.decode?.().catch(() => {});
  }
  new Image().src = assetUrl("fruits/bois.webp");
}
function sprite(g: CanvasRenderingContext2D, kind: TargetKind, frame: number, radius: number) {
  const sheet = sheets.get(kind);
  const width = sheet instanceof HTMLImageElement ? sheet.complete && sheet.naturalWidth : sheet?.width;
  if (!sheet || !width) return false;
  const s = width / COLUMNS, d = radius * REACH;
  g.drawImage(sheet, (frame % COLUMNS) * s, Math.floor(frame / COLUMNS) * s, s, s, -d, -d, d * 2, d * 2);
  return true;
}
function paint(size: number, draw: (g: CanvasRenderingContext2D, half: number) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  g.translate(size / 2, size / 2);
  draw(g, size / 2);
  return c;
}
/** Juice stain on the wood: a blot with drops thrown along the cut. */
function stain(color: string) {
  return paint(256, (g, h) => {
    g.fillStyle = color;
    const blob = (x: number, y: number, r: number) => {
      g.beginPath();
      for (let a = 0; a <= 72; a++) {
        const q = (a / 72) * Math.PI * 2, k = r * (0.8 + 0.11 * Math.sin(q * 3 + 1) + 0.1 * Math.sin(q * 5 + 2) + 0.07 * Math.sin(q * 11));
        g.lineTo(x + Math.cos(q) * k, y + Math.sin(q) * k);
      }
      g.fill();
    };
    blob(0, 0, h * 0.36);
    blob(h * 0.3, h * 0.12, h * 0.14);
    blob(-h * 0.33, -h * 0.08, h * 0.12);
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1, far = 0.3 + Math.random() * 0.62;
      g.beginPath();
      g.ellipse(side * far * h, (Math.random() - 0.5) * h * 0.7 * (1.1 - far), h * (0.1 - far * 0.07) * (0.6 + Math.random()), h * (0.07 - far * 0.05), 0, 0, 7);
      g.fill();
    }
  });
}

type Cut = { at: number; x: number; y: number; vx: number; vy: number; angle: number; gravity: number; spin: number; kind: TargetKind; radius: number };
type Drop = { x: number; y: number; vx: number; vy: number; r: number; at: number; life: number; color: string };
type Pop = { x: number; y: number; at: number; text: string; color: string; size: number };
type Blade = { points: { x: number; y: number; at: number }[]; down: boolean; lastSwing: number };

export type EngineOptions = {
  canvas: HTMLCanvasElement;
  getNow: () => number;
  startsAt: number;
  seed: number;
  settings: Settings;
  /** What this player had already cut, when the page is reloaded mid-round. */
  sliced: readonly number[];
  frozen: readonly number[];
  calm: boolean;
  /** Sends the cut; resolves false when the server refused it. */
  onSlice: (index: number, points: number) => void;
  onBurn: () => void;
};

export class FruitEngine {
  private g: CanvasRenderingContext2D;
  private raf = 0;
  private w = 1;
  private h = 1;
  private scale = 1;
  private last = 0;
  private slow = 0;
  private cutIndex = new Set<number>();
  private cuts: Cut[] = [];
  private drops: Drop[] = [];
  private pops: Pop[] = [];
  private stains: { x: number; y: number; r: number; angle: number; at: number; image: HTMLCanvasElement }[] = [];
  private stainCache = new Map<TargetKind, HTMLCanvasElement>();
  private blades = new Map<number, Blade>();
  private chain: number[] = [];
  private flights: Flight[];
  private frozen: number[];
  private life: number;
  private shadow = paint(128, (g, h) => {
    const gr = g.createRadialGradient(0, 0, h * 0.2, 0, 0, h);
    gr.addColorStop(0, "rgba(12,4,0,.55)"); gr.addColorStop(1, "rgba(12,4,0,0)");
    g.fillStyle = gr; g.fillRect(-h, -h, h * 2, h * 2);
  });
  private observer: ResizeObserver;

  constructor(private o: EngineOptions) {
    this.g = o.canvas.getContext("2d")!;
    this.life = fruitLife(o.settings);
    this.frozen = [...o.frozen];
    this.cutIndex = new Set(o.sliced);
    this.flights = Array.from({ length: FRUIT_COUNT }, (_, i) => fruitFlight(i, o.seed, this.life));
    preloadFruits();
    this.scale = Math.min(2, window.devicePixelRatio || 1);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(o.canvas);
    this.resize();
    this.raf = requestAnimationFrame(this.frame);
  }
  destroy() {
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
  }
  private resize() {
    const { canvas } = this.o;
    this.w = canvas.clientWidth || 1;
    this.h = canvas.clientHeight || 1;
    canvas.width = Math.round(this.w * this.scale);
    canvas.height = Math.round(this.h * this.scale);
  }
  private get base() {
    return Math.max(24, Math.min(72, Math.sqrt(this.w * this.h) * 0.07));
  }
  private place(i: number, age: number) {
    const p = flightPos(this.flights[i]!, age);
    return { x: p.x * this.w, y: p.y * this.h };
  }

  private frame = (t: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const spent = t - this.last;
    this.last = t;
    // Weak phones: lower the resolution rather than the frame rate.
    if (spent < 200) this.slow = this.slow * 0.96 + (spent > 22 ? 0.04 : 0);
    if (this.slow > 0.45 && this.scale > 1) { this.scale = Math.max(1, this.scale - 0.5); this.slow = 0; this.resize(); }
    const { g } = this, elapsed = this.o.getNow() - this.o.startsAt, time = fruitTime(elapsed, this.frozen);
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    this.drawStains(t);
    for (let i = 0; i < FRUIT_COUNT; i++) {
      const age = time - fruitLaunch(i, this.o.settings);
      if (age < 0) break;
      if (age > this.life || this.cutIndex.has(i)) continue;
      this.drawWhole(i, age);
    }
    this.drawCuts(t);
    this.drawFrost(elapsed);
    this.drawDrops(t, Math.min(40, spent) / 1000);
    this.drawBlades(t);
    this.drawPops(t);
  };

  private drawWhole(i: number, age: number) {
    const { g } = this, f = this.flights[i]!, type = fruitFor(i, this.o.seed), r = this.base * type.radius, p = this.place(i, age);
    g.globalAlpha = 0.8;
    g.drawImage(this.shadow, p.x - r * 0.95, p.y - r * 0.7, r * 2.5, r * 2.5);
    g.globalAlpha = 1;
    if (type.kind === "gold") this.halo(p, r * 1.7, "255,205,60", 0.75 + 0.25 * Math.sin(age / 110));
    if (type.kind === "ice") this.halo(p, r * 1.6, "150,225,255", 0.8);
    const turn = f.phase + (f.turn * age) / this.life;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(f.tilt + turn * 1.3);
    if (!sprite(g, type.kind, Math.floor((((turn % 1) + 1) % 1) * WHOLE) % WHOLE, r)) drawFruit(g, type.kind, r);
    g.restore();
    // Signs on top of the fruit: the special ones never depend on colour alone.
    if (type.kind === "gold" || type.kind === "ice") this.badge(p.x + r * 0.72, p.y - r * 0.72, r, type.kind);
    if (type.points < 0) {
      this.badge(p.x + r * 0.8, p.y - r * 0.8, r / 0.78, "chili");
      // The one target to avoid must read at a glance.
      g.globalAlpha = 0.55 + 0.45 * Math.sin(age / 70);
      g.strokeStyle = "#ff4b2e"; g.lineWidth = 3;
      g.beginPath(); g.arc(p.x, p.y, r * 1.22, 0, 7); g.stroke();
      g.globalAlpha = 1;
    }
  }
  private halo(p: { x: number; y: number }, r: number, rgb: string, alpha: number) {
    const { g } = this, gr = g.createRadialGradient(p.x, p.y, r * 0.3, p.x, p.y, r);
    gr.addColorStop(0, `rgba(${rgb},${alpha})`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  }
  /** Round sign: a cross to avoid, a star for gold, a snowflake for ice. */
  private badge(x: number, y: number, r: number, kind: "chili" | "gold" | "ice") {
    const { g } = this, b = Math.max(10, r * 0.34);
    g.save();
    g.translate(x, y);
    g.fillStyle = kind === "chili" ? "#c8102e" : "#fff"; g.strokeStyle = kind === "chili" ? "#fff" : "#1e1838"; g.lineWidth = b * 0.18;
    g.beginPath(); g.arc(0, 0, b, 0, 7); g.fill(); g.stroke();
    g.lineCap = "round"; g.lineWidth = b * (kind === "chili" ? 0.3 : 0.18);
    g.beginPath();
    if (kind === "gold") {
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, d = b * (k % 2 ? 0.3 : 0.7); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
      g.closePath(); g.fillStyle = "#d98a00"; g.fill();
    } else {
      const arms = kind === "chili" ? 2 : 3, start = kind === "chili" ? Math.PI / 4 : Math.PI / 6, d = b * (kind === "chili" ? 0.42 : 0.66);
      if (kind === "ice") g.strokeStyle = "#1272c4";
      for (let k = 0; k < arms; k++) { const a = start + (k * Math.PI) / arms; g.moveTo(-Math.cos(a) * d, -Math.sin(a) * d); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
      g.stroke();
    }
    g.restore();
  }
  /** Icy edges while this player's fruits are slowed down. */
  private drawFrost(elapsed: number) {
    const since = elapsed - (this.frozen.at(-1) ?? -Infinity);
    if (since > 4000) return;
    const { g } = this, a = Math.min(1, since / 200, (4000 - since) / 500) * 0.55, d = Math.hypot(this.w, this.h) / 2;
    const gr = g.createRadialGradient(this.w / 2, this.h / 2, d * 0.55, this.w / 2, this.h / 2, d);
    gr.addColorStop(0, "rgba(140,220,255,0)"); gr.addColorStop(1, `rgba(140,220,255,${Math.max(0, a)})`);
    g.fillStyle = gr; g.fillRect(0, 0, this.w, this.h);
  }
  private drawCuts(t: number) {
    const { g } = this;
    this.cuts = this.cuts.filter((c) => t - c.at < 1300);
    for (const c of this.cuts) {
      const dt = (t - c.at) / 1000, nx = Math.cos(c.angle - Math.PI / 2), ny = Math.sin(c.angle - Math.PI / 2);
      const apart = c.radius * 0.1 + dt * c.radius * 3.4;
      for (const side of [-1, 1]) {
        const x = c.x + c.vx * dt + nx * side * apart, y = c.y + c.vy * dt + ny * side * apart + 0.5 * c.gravity * dt * dt;
        if (y > this.h + c.radius * 2) continue;
        g.save();
        g.translate(x, y);
        g.rotate(c.angle - Math.PI / 2 + side * c.spin * dt);
        g.scale(side < 0 ? 1 : -1, 1);
        if (!sprite(g, c.kind, WHOLE + Math.min(HALF - 1, Math.floor(1 + dt * 9)), c.radius)) {
          g.beginPath(); g.rect(-c.radius * 1.5, -c.radius * 1.5, c.radius * 1.5, c.radius * 3); g.clip();
          drawFruit(g, c.kind, c.radius);
        }
        g.restore();
      }
      if (dt < 0.09) {
        const k = 1 - dt / 0.09, l = c.radius * 2.6;
        g.save(); g.translate(c.x, c.y); g.rotate(c.angle);
        g.fillStyle = `rgba(255,255,255,${k})`;
        g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -c.radius * 0.16 * k, l, 0); g.quadraticCurveTo(0, c.radius * 0.16 * k, -l, 0); g.fill();
        g.restore();
      }
    }
  }
  private drawStains(t: number) {
    const { g } = this;
    this.stains = this.stains.filter((s) => t - s.at < 6000).slice(-12);
    for (const s of this.stains) {
      const k = (t - s.at) / 6000;
      g.save();
      g.globalAlpha = 0.5 * (1 - k * k);
      // Juice slides down the board a little.
      g.translate(s.x, s.y + k * 10);
      g.rotate(s.angle);
      const r = s.r * Math.min(1, 0.55 + (t - s.at) / 160);
      g.drawImage(s.image, -r, -r, r * 2, r * 2);
      g.restore();
    }
  }
  private drawDrops(t: number, dt: number) {
    const { g } = this;
    this.drops = this.drops.filter((d) => t - d.at < d.life && d.y < this.h + 20);
    for (const d of this.drops) {
      d.vy += 1900 * dt; d.vx *= 1 - 1.4 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt;
      const speed = Math.hypot(d.vx, d.vy), k = 1 - (t - d.at) / d.life;
      g.fillStyle = d.color;
      g.globalAlpha = Math.min(1, k * 2);
      g.beginPath();
      g.ellipse(d.x, d.y, d.r * (1 + Math.min(1.6, speed / 520)) * (0.5 + k / 2), d.r * (0.5 + k / 2), Math.atan2(d.vy, d.vx), 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
  }
  private drawBlades(t: number) {
    const { g } = this;
    for (const [id, blade] of this.blades) {
      blade.points = blade.points.filter((p) => t - p.at < 130);
      const pts = blade.points;
      if (pts.length < 3) { if (!blade.down && !pts.length) this.blades.delete(id); continue; }
      const ribbon = (width: number, color: string) => {
        const left: [number, number][] = [], right: [number, number][] = [];
        for (let i = 0; i < pts.length; i++) {
          const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(pts.length - 1, i + 1)]!, p = pts[i]!;
          const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, k = i / (pts.length - 1);
          const half = width * Math.sin(Math.PI * Math.min(1, k * 0.62)) * (k > 0.96 ? 0.3 : 1);
          left.push([p.x - ((b.y - a.y) / l) * half, p.y + ((b.x - a.x) / l) * half]);
          right.push([p.x + ((b.y - a.y) / l) * half, p.y - ((b.x - a.x) / l) * half]);
        }
        g.fillStyle = color;
        g.beginPath();
        for (const [x, y] of [...left, ...right.reverse()]) g.lineTo(x, y);
        g.fill();
      };
      ribbon(9, "rgba(150,215,255,.35)");
      ribbon(4.5, "rgba(255,255,255,.95)");
    }
  }
  private drawPops(t: number) {
    const { g } = this;
    this.pops = this.pops.filter((p) => t - p.at < 900);
    g.textAlign = "center"; g.lineJoin = "round";
    for (const p of this.pops) {
      const k = (t - p.at) / 900, grow = k < 0.12 ? 0.5 + (k / 0.12) * 0.65 : Math.max(1, 1.15 - (k - 0.12) * 1.5);
      g.save();
      g.globalAlpha = Math.min(1, (1 - k) * 2.2);
      g.translate(Math.max(54, Math.min(this.w - 54, p.x)), Math.max(96, p.y) - k * 46);
      g.scale(grow, grow);
      g.font = `800 ${p.size}px 'Bricolage Grotesque', system-ui, sans-serif`;
      g.lineWidth = 6; g.strokeStyle = "rgba(20,10,30,.85)"; g.strokeText(p.text, 0, 0);
      g.fillStyle = p.color; g.fillText(p.text, 0, 0);
      g.restore();
    }
  }

  /** A swipe is tested along its whole path: quick gestures no longer pass between two points. */
  private sweep(ax: number, ay: number, bx: number, by: number) {
    const time = fruitTime(this.o.getNow() - this.o.startsAt, this.frozen), t = performance.now();
    const dx = bx - ax, dy = by - ay, length = dx * dx + dy * dy;
    for (let i = 0; i < FRUIT_COUNT; i++) {
      const age = time - fruitLaunch(i, this.o.settings);
      if (age < 0) break;
      if (age > this.flights[i]!.life || this.cutIndex.has(i)) continue;
      const type = fruitFor(i, this.o.seed), radius = this.base * type.radius, p = this.place(i, age);
      const k = length ? Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.y - ay) * dy) / length)) : 0;
      // Generous on fruit, strict on the chili.
      const reach = type.points < 0 ? radius * 0.75 : radius * 1.12 + 5;
      if (Math.hypot(p.x - ax - dx * k, p.y - ay - dy * k) > reach) continue;
      this.cut(i, age, p, length > 9 ? Math.atan2(dy, dx) : -0.7 + Math.random() * 0.5, radius, t);
    }
  }
  private cut(i: number, age: number, p: { x: number; y: number }, angle: number, radius: number, t: number) {
    this.cutIndex.add(i);
    const type = fruitFor(i, this.o.seed), f = this.flights[i]!, life = f.life / 1000, up = f.rise * 4 * this.h;
    const gravity = (2 * up) / (life * life), color = JUICE[type.kind], n = this.o.calm ? 7 : 22;
    this.cuts.push({ at: t, ...p, vx: ((f.x1 - f.x0) * this.w) / life, vy: Math.max(-this.h * 0.5, -up / life + gravity * (age / 1000)), angle, gravity,
      spin: 1.4 + Math.random() * 1.6, kind: type.kind, radius });
    for (let k = 0; k < n; k++) {
      const a = angle + (k % 2 ? Math.PI : 0) + (Math.random() - 0.5) * 1.7, v = (120 + Math.random() * 520) * (this.h / 800 + 0.4);
      this.drops.push({ ...p, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: 1.6 + Math.random() * radius * 0.11, at: t, life: 420 + Math.random() * 480, color: color[k % 2]! });
    }
    if (this.drops.length > 160) this.drops.splice(0, this.drops.length - 160);
    if (!this.stainCache.has(type.kind)) this.stainCache.set(type.kind, stain(color[1]));
    this.stains.push({ ...p, r: radius * 2.1, angle, at: t, image: this.stainCache.get(type.kind)! });
    if (type.kind === "ice") this.frozen.push(this.o.getNow() - this.o.startsAt);
    const pan = (p.x / this.w) * 1.4 - 0.7;
    if (type.points < 0) {
      sfx.burn();
      this.chain = [];
      this.pops.push({ ...p, at: t, text: `−${-type.points}`, color: "#ff5a3c", size: 34 });
      this.o.onBurn();
    } else {
      sfx.slice(type.radius, pan);
      this.pops.push({ ...p, at: t, text: type.kind === "ice" ? tr("Ralenti !", "Slow-mo!") : `+${type.points}`, color: type.kind === "gold" ? "#ffd23a" : type.kind === "ice" ? "#9fe4ff" : "#fff", size: type.kind === "gold" ? 42 : type.points >= 100 || type.kind === "ice" ? 30 : 24 });
      this.chain = [...this.chain.filter((at) => t - at < 380), t];
      if (this.chain.length >= 3) {
        sfx.combo(this.chain.length);
        this.pops = this.pops.filter((pop) => pop.size !== 40);
        this.pops.push({ x: this.w / 2, y: this.h * 0.3, at: t, text: tr(`${this.chain.length} fruits d’un coup !`, `${this.chain.length} fruits in a row!`), color: "#ffd23a", size: 40 * Math.min(1, this.w / 480) });
      }
    }
    this.o.onSlice(i, type.points);
  }

  // Inputs, in canvas pixels. Several fingers can cut at once.
  down(id: number, x: number, y: number) {
    this.blades.set(id, { points: [{ x, y, at: performance.now() }], down: true, lastSwing: 0 });
    this.sweep(x, y, x, y);
  }
  move(id: number, x: number, y: number, at: number, mouse: boolean) {
    let blade = this.blades.get(id);
    if (!blade) {
      if (!mouse) return;
      blade = { points: [], down: false, lastSwing: 0 };
      this.blades.set(id, blade);
    }
    const from = blade.points.at(-1);
    blade.points.push({ x, y, at });
    if (!from) return;
    const distance = Math.hypot(x - from.x, y - from.y), speed = distance / Math.max(4, at - from.at);
    // On a laptop a brisk move cuts without holding the button, which is painful on a trackpad.
    if (!blade.down && speed < 0.55) return;
    if (speed > 1.6 && at - blade.lastSwing > 260) { blade.lastSwing = at; sfx.swing((x / this.w) * 1.4 - 0.7); }
    this.sweep(from.x, from.y, x, y);
  }
  up(id: number) {
    const blade = this.blades.get(id);
    if (blade) blade.down = false;
  }
}

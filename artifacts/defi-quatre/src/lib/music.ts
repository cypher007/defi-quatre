import { AudioSynth, midi } from "./audio-synth";

export type AudioScene = "lobby" | "countdown" | "fruits" | "quiz" | "dishes" | "puzzle" | "results" | "final";
export type MusicStyle = "arcade" | "chill" | "electro";
export const MUSIC_STYLES: { id: MusicStyle; label: string; description: string }[] = [
  { id: "arcade", label: "Arcade", description: "Rythme rétro et énergique" },
  { id: "chill", label: "Détente", description: "Ambiance douce et posée" },
  { id: "electro", label: "Électro", description: "Tempo rapide et sons synthétiques" },
];

const TEMPO: Record<AudioScene, number> = { lobby: 108, countdown: 132, fruits: 132, quiz: 112, dishes: 100, puzzle: 96, results: 120, final: 132 };
const STYLE: Record<MusicStyle, {
  tempo: number;
  roots: number[];
  melody: number[];
  chord: OscillatorType;
  bass: OscillatorType;
  lead: OscillatorType;
  percussion: number;
}> = {
  arcade: {
    tempo: 1, roots: [60, 57, 65, 67],
    melody: [12, 16, 19, 16, 14, 19, 21, 19, 12, 19, 16, 14, 12, 16, 19, 24],
    chord: "triangle", bass: "triangle", lead: "sine", percussion: 1,
  },
  chill: {
    tempo: .82, roots: [57, 60, 53, 55],
    melody: [12, 14, 16, 19, 16, 14, 12, 7, 12, 14, 19, 16, 14, 12, 9, 7],
    chord: "sine", bass: "sine", lead: "triangle", percussion: .35,
  },
  electro: {
    tempo: 1.18, roots: [48, 55, 53, 57],
    melody: [12, 19, 24, 19, 16, 19, 24, 28, 12, 19, 24, 19, 16, 19, 21, 24],
    chord: "triangle", bass: "sawtooth", lead: "square", percussion: 1.25,
  },
};

/** A single look-ahead scheduler, paced by the audio clock rather than frame rate. */
export class ArcadeMusic {
  private timer: ReturnType<typeof setInterval> | null = null;
  private next = 0;
  private step = 0;
  private scene: AudioScene = "lobby";
  private style: MusicStyle = "arcade";
  constructor(private synth: AudioSynth) {}

  setStyle(style: MusicStyle) {
    if (style === this.style) return;
    this.synth.stop(this.synth.music);
    this.style = style;
    this.step = 0;
    this.next = this.synth.context.currentTime + .15;
  }
  setScene(scene: AudioScene) {
    if (scene === this.scene) return;
    this.synth.stop(this.synth.music);
    this.scene = scene;
    this.step = 0;
    this.next = this.synth.context.currentTime + .15;
  }
  start() {
    if (this.timer !== null) return;
    this.next = this.synth.context.currentTime + .03;
    this.step = 0;
    this.schedule();
    this.timer = setInterval(() => this.schedule(), 40);
  }
  stop() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.synth.stop(this.synth.music);
  }
  private schedule() {
    const s = this.synth, now = s.context.currentTime;
    if (s.context.state !== "running") return;
    if (this.next < now - .2) this.next = now + .02;
    const style = STYLE[this.style];
    const beat = 60 / (TEMPO[this.scene] * style.tempo);
    while (this.next < now + .15) {
      const i = this.step, root = style.roots[Math.floor(i / 16) % style.roots.length], at = this.next, bus = s.music;
      if (i % 16 === 0) {
        const third = root === 57 ? 3 : 4;
        [root, root + third, root + 7].forEach(n => s.tone(midi(n), at, beat * 3, style.chord, .035, bus));
      }
      if (i % 4 === 0) {
        s.tone(midi(root - 24), at, beat * .75, style.bass, .14, bus);
        s.tone(110, at, .13, "sine", .2 * style.percussion, bus, 42);
      }
      if (i % 8 === 4) s.noise(at, .11, .12 * style.percussion, bus);
      if (this.style !== "chill" && i % 2 === 0) s.noise(at, .016, -.25 * style.percussion, bus);
      else if (this.style === "chill" && i % 4 === 0) s.noise(at, .016, -.08, bus);
      const sparse = this.scene === "quiz" || this.scene === "puzzle" || this.scene === "dishes";
      if (i % (sparse ? 4 : 2) === 0) {
        const raw = style.melody[Math.floor(i / 2) % style.melody.length];
        const offset = root === 57 && (raw % 12 === 4 || raw % 12 === 9) ? raw - 1 : raw;
        s.tone(midi(root + offset), at, beat * .42, style.lead, (sparse ? .04 : .07) * (this.style === "chill" ? .8 : 1), bus);
      }
      this.step++;
      this.next += beat / 4;
    }
  }
}

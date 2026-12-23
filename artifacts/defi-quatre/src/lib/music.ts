import { AudioSynth, midi } from "./audio-synth";

export type AudioScene = "lobby" | "countdown" | "fruits" | "quiz" | "dishes" | "puzzle" | "results" | "final";
const TEMPO: Record<AudioScene, number> = { lobby: 108, countdown: 132, fruits: 132, quiz: 112, dishes: 100, puzzle: 96, results: 120, final: 132 };
const ROOTS = [60, 57, 65, 67];
const MELODY = [12, 16, 19, 16, 14, 19, 21, 19, 12, 19, 16, 14, 12, 16, 19, 24];

/** A single look-ahead scheduler, paced by the audio clock rather than frame rate. */
export class ArcadeMusic {
  private timer: ReturnType<typeof setInterval> | null = null;
  private next = 0;
  private step = 0;
  private scene: AudioScene = "lobby";
  constructor(private synth: AudioSynth) {}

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
    const beat = 60 / TEMPO[this.scene];
    while (this.next < now + .15) {
      const i = this.step, root = ROOTS[Math.floor(i / 16) % 4], at = this.next, bus = s.music;
      if (i % 16 === 0) {
        const third = root === 57 ? 3 : 4;
        [root, root + third, root + 7].forEach(n => s.tone(midi(n), at, beat * 3, "triangle", .035, bus));
      }
      if (i % 4 === 0) {
        s.tone(midi(root - 24), at, beat * .75, "triangle", .14, bus);
        s.tone(110, at, .13, "sine", .2, bus, 42);
      }
      if (i % 8 === 4) s.noise(at, .11, .12, bus);
      if (i % 2 === 0) s.noise(at, .016, -.25, bus);
      const sparse = this.scene === "quiz" || this.scene === "puzzle" || this.scene === "dishes";
      if (i % (sparse ? 4 : 2) === 0) {
        const raw = MELODY[Math.floor(i / 2) % MELODY.length];
        const offset = root === 57 && (raw % 12 === 4 || raw % 12 === 9) ? raw - 1 : raw;
        s.tone(midi(root + offset), at, beat * .42, "sine", sparse ? .04 : .07, bus);
      }
      this.step++;
      this.next += beat / 4;
    }
  }
}

/**
 * Server clock estimate. Each reply gives an offset accurate to about half its round trip,
 * so the quickest recent reply wins and corrections are eased in: moving fruit never jumps.
 */
export class ServerClock {
  private samples: { offset: number; rtt: number }[] = [];
  private offset: number | null = null;
  private readonly local = () => performance.timeOrigin + performance.now();

  now = () => this.local() + (this.offset ?? 0);

  /** `sentAt` comes from performance.now() just before the request. */
  sample(serverTime: number, sentAt: number) {
    const received = performance.now(), rtt = received - sentAt;
    const offset = serverTime - (performance.timeOrigin + received - rtt / 2);
    // A sleeping phone can freeze the local clock: forget what was known before.
    if (this.offset !== null && Math.abs(offset - this.offset) > 1000 + rtt) { this.samples = []; this.offset = null; }
    this.samples = [...this.samples.slice(-9), { offset, rtt }];
    const best = this.samples.reduce((a, b) => (b.rtt < a.rtt ? b : a)).offset;
    if (this.offset === null || Math.abs(best - this.offset) > 250) this.offset = best;
    else this.offset += Math.max(-12, Math.min(12, best - this.offset));
  }
}

// Replay: a ring buffer of recent snapshots (+ the events of each tick) and clips cut from it.
import { newSnapshot, copySnapshot } from './interp.js';

export class ReplayBuffer {
  constructor(frames = 600) {
    this.n = frames;
    this.snaps = Array.from({ length: frames }, newSnapshot);
    this.evs = new Array(frames).fill(null);
    this.times = new Float64Array(frames);
    this.head = 0; this.count = 0;
  }
  push(snap, events) {
    copySnapshot(snap, this.snaps[this.head]);
    this.times[this.head] = snap.time;
    this.evs[this.head] = events && events.length ? events : null;
    this.head = (this.head + 1) % this.n;
    if (this.count < this.n) this.count++;
  }
  // Copy out the frames whose time is within [t0, t1].
  clip(t0, t1) {
    const frames = [];
    for (let i = 0; i < this.count; i++) {
      const k = (this.head - this.count + i + this.n * 2) % this.n;
      const t = this.times[k];
      if (t >= t0 && t <= t1) { const s = copySnapshot(this.snaps[k], newSnapshot()); s.evs = this.evs[k]; frames.push(s); }
    }
    return frames;
  }
}

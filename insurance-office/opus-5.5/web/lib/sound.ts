import { signal } from '@preact/signals';

/** off, short cues, or cues over quiet music. Off until somebody asks for it; the film plays with music. */
export const soundMode = signal<'off' | 'cues' | 'music'>('off');
let ctx: AudioContext | null = null, out: GainNode, cues: GainNode, bed: GainNode, room: ConvolverNode;

function start(): AudioContext {
  if (ctx) return ctx;
  ctx = new AudioContext({ latencyHint: 'interactive' });
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -14; limit.ratio.value = 4;
  out = ctx.createGain(); out.gain.value = 1.7;
  out.connect(limit).connect(ctx.destination);
  // a small wooden room, made from noise that dies away
  room = ctx.createConvolver();
  const n = ctx.sampleRate * 2.6, buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * (0.5 - 0.42 * Math.min(1, i / n * 2)); d[i] = lp * Math.pow(1 - i / n, 3.2); } }
  room.buffer = buf;
  const wet = ctx.createGain(); wet.gain.value = 0.32;
  room.connect(wet).connect(out);
  cues = ctx.createGain(); cues.gain.value = 0.5; cues.connect(out); cues.connect(room);
  bed = ctx.createGain(); bed.gain.value = 0; bed.connect(out); bed.connect(room);
  return ctx;
}
const freq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** a felt-hammer piano note: a few partials, each dying at its own speed */
function note(to: AudioNode, midi: number, at: number, loud: number, len: number) {
  const c = ctx!, f = freq(midi), g = c.createGain(), tone = c.createBiquadFilter();
  tone.type = 'lowpass'; tone.frequency.setValueAtTime(700 + loud * 2600, at); tone.frequency.exponentialRampToValueAtTime(420, at + len);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.012); g.gain.exponentialRampToValueAtTime(loud * 0.35, at + 0.45); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
  for (const [mul, amp] of [[1, 1], [2.001, 0.34], [3.004, 0.12], [4.01, 0.05]] as const) {
    const o = c.createOscillator(), a = c.createGain();
    o.frequency.value = f * mul; a.gain.value = amp;
    o.connect(a).connect(tone); o.start(at); o.stop(at + len + 0.05);
  }
  tone.connect(g).connect(to);
}
function tick(at: number, loud: number, f: number) {
  const c = ctx!, len = 0.03, b = c.createBuffer(1, c.sampleRate * len, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 6);
  const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 1.4; g.gain.value = loud;
  s.connect(bp).connect(g).connect(cues); s.start(at);
}
export function cue(kind: 'key' | 'click' | 'open' | 'done' | 'money' | 'no') {
  if (soundMode.value === 'off') return;
  const c = start();
  if (c.state !== 'running') return;
  const t = c.currentTime + 0.005;
  if (kind === 'key') tick(t, 0.5 + Math.random() * 0.25, 1900 + Math.random() * 900);
  else if (kind === 'click') { tick(t, 0.9, 1300); }
  else if (kind === 'open') { tick(t, 0.5, 900); note(cues, 74, t, 0.05, 0.6); }
  else if (kind === 'done') { note(cues, 74, t, 0.16, 1.4); note(cues, 81, t + 0.09, 0.15, 1.8); }
  else if (kind === 'money') { note(cues, 69, t, 0.15, 1.2); note(cues, 74, t + 0.08, 0.15, 1.4); note(cues, 78, t + 0.16, 0.16, 2.2); }
  else if (kind === 'no') { note(cues, 57, t, 0.2, 0.7); note(cues, 56, t + 0.1, 0.16, 0.9); }
}

// Quiet music: slow chords in D with a thin line above them. It is made here, note by note, and never loops the same way twice.
const CHORDS = [[38, 57, 62, 66, 69], [43, 55, 59, 62, 66], [35, 54, 59, 62, 69], [45, 57, 61, 64, 71], [38, 57, 61, 66, 69], [40, 55, 59, 64, 67], [43, 59, 62, 64, 69], [45, 57, 62, 64, 69]];
const LINE = [74, 76, 78, 81, 83, 86, 78, 74];
let timer = 0, bar = 0, next = 0, seed = 11, last = false;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const BAR = 3.2;
function schedule() {
  const c = ctx!;
  while (next < c.currentTime + 1.5) {
    if (last) { for (const [i, m] of [38, 50, 57, 62, 66, 69, 74].entries()) note(bed, m, next + i * 0.07, 0.11, 7); next = Infinity; return; }
    const ch = CHORDS[bar % CHORDS.length], t = next;
    note(bed, ch[0], t, 0.17, 5.5);
    note(bed, ch[0] + 12, t + 0.02, 0.07, 4.5);
    for (let i = 1; i < ch.length; i++) note(bed, ch[i], t + i * BAR / 8 + (rnd() - 0.5) * 0.02, 0.075 + rnd() * 0.03, 3.6);
    if (bar % 2) note(bed, ch[2], t + BAR * 0.75, 0.05, 2.6);
    if (bar > 0) {
      const a = LINE[(bar * 3 + Math.floor(rnd() * 3)) % LINE.length];
      note(bed, a, t + BAR * 0.5, 0.06, 3.5);
      if (rnd() > 0.45) note(bed, a + (rnd() > 0.5 ? 2 : -2), t + BAR * 0.69, 0.045, 3);
    }
    next += BAR; bar++;
  }
}
export function setSound(mode: 'off' | 'cues' | 'music') {
  soundMode.value = mode;
  if (mode === 'off') { void ctx?.suspend(); clearInterval(timer); timer = 0; return; }
  const c = start();
  void c.resume();
  if (mode === 'music') {
    bed.gain.cancelScheduledValues(c.currentTime); bed.gain.setTargetAtTime(0.62, c.currentTime, 0.9);
    if (!timer) { last = false; bar = 0; next = c.currentTime + 0.15; schedule(); timer = window.setInterval(schedule, 400); }
  } else { bed.gain.setTargetAtTime(0, c.currentTime, 0.5); clearInterval(timer); timer = 0; }
}
/** for a browser that wants a touch first: starts as soon as it is allowed to */
export function unlockSound() {
  if (soundMode.value === 'off' || !ctx || ctx.state === 'running') return;
  void ctx.resume();
}
export const soundRuns = () => ctx?.state === 'running';
/** ends on the home chord at the next bar, and lets it ring */
export function endMusic() { last = true; }
for (const e of ['pointerdown', 'keydown']) addEventListener(e, unlockSound, { capture: true });

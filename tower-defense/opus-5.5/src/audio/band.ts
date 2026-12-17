import type { Bank } from './bank';
import type { MusicState } from './engine';
import { sec, type Chord, type Note, type Section, type SectionName } from './score';

type Inst = 'kal' | 'comp' | 'bass' | 'reed' | 'glass' | 'perc';
type Mode = MusicState['phase'];
/** what the test harness sees */
export interface LogNote { t: number; inst: Inst; m: number; dur: number; vel: number; chord: string; pcs: number[]; role: string; sec: string; bar: number }

const grid = (a: number, b: number) => { const o: number[] = []; for (let m = a; m <= b; m += 3) o.push(m); return o; };
const RANGE = { kal: [50, 95], bass: [28, 52], reed: [44, 83], glass: [53, 83] } as const;
const PERC = { shaker: 4, wood: 3, thump: 2, cork: 2, brush: 3, spoon: 2, barrel: 2, iron: 2 };
type Perc = keyof typeof PERC;
const ids = (k: keyof typeof RANGE, a: number = RANGE[k][0], b: number = RANGE[k][1]) => grid(RANGE[k][0], RANGE[k][1]).filter(m => m >= a && m <= b).map(m => `${k}/${m}`);
const percIds = (ks: Perc[]) => ks.flatMap(k => Array.from({ length: PERC[k] }, (_, i) => `perc/${k}-${i}`));
/** enough to play the first bars */
export const BAND_CORE = [...ids('bass'), ...percIds(['thump', 'wood', 'shaker']), ...ids('kal', 56, 80)];
export const BAND_REST = [...ids('glass', 53, 71), ...percIds(['brush', 'spoon', 'cork', 'barrel']), ...ids('kal')];
/** not heard in the first seconds of any phase that matters */
export const BAND_LATE = [...percIds(['iron']), ...ids('reed'), ...ids('glass')];

/** one pass through a section */
interface Step { s: SectionName; lead?: 'kal' | 'reed' | 'none'; arc: number; oct?: number }
const SONG: Record<Mode, { steps: Step[]; loop: number }> = {
  title: { loop: 0, steps: [{ s: 'A', arc: 0 }, { s: 'A2', arc: 0.08 }, { s: 'B', arc: 0.05 }, { s: 'A2', arc: 0.12, lead: 'reed', oct: -12 }, { s: 'C', arc: 0 }] },
  build: { loop: 0, steps: [{ s: 'A', arc: 0 }, { s: 'B', arc: 0.04, lead: 'kal' }, { s: 'A2', arc: 0 }, { s: 'C', arc: 0, lead: 'none' }] },
  wave: {
    loop: 0, steps: [{ s: 'A', arc: 0 }, { s: 'A2', arc: 0.12 }, { s: 'B', arc: 0.06 }, { s: 'A2', arc: 0.22, lead: 'kal' }, { s: 'C', arc: 0.02 },
      { s: 'A', arc: 0.1, lead: 'reed', oct: -12 }, { s: 'B', arc: 0.16, lead: 'kal' }, { s: 'A', arc: 0.05, lead: 'none' }, { s: 'A2', arc: 0.25 }, { s: 'C', arc: 0.1 }],
  },
  boss: { loop: 0, steps: [{ s: 'BA', arc: 0 }, { s: 'BB', arc: 0.15 }, { s: 'BA', arc: 0.2, lead: 'kal', oct: 12 }, { s: 'A2', arc: 0.2 }, { s: 'BB', arc: 0.25 }] },
  won: { loop: 1, steps: [{ s: 'W', arc: 0 }, { s: 'W2', arc: 0 }] },
  lost: { loop: 1, steps: [{ s: 'L', arc: 0 }, { s: 'L', arc: 0, lead: 'none' }] },
};
const PHRASE = [0.84, 0.92, 0.96, 0.88, 0.93, 1, 1.06, 0.97];
const rand = (a: number, b: number) => a + (b - a) * Math.random();
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.2;

/** The little cellar band: a look-ahead arranger that plays the score and thins or thickens it with the danger. */
export class Band {
  state: MusicState | null = null;
  log?: (n: LogNote) => void;
  private out = {} as Record<Inst, { dry: AudioNode; bus: GainNode }>;
  private next = 0; private asked = 0; private playing = false;
  private mode: Mode = 'title'; private step = 0; private bar = 0; private beat = 0; private count = 0;
  private pending: Mode | null = null; private intro = false; private called = false;
  private bpm = 80; private heat = 0; private buildStart = 0;
  private ctxLabel = { chord: '', pcs: [] as number[], sec: '', bar: 0 };

  constructor(private ctx: BaseAudioContext, private bank: Bank, dry: AudioNode, wet: AudioNode) {
    const mk = (inst: Inst, level: number, pan: number, send: number) => {
      const bus = ctx.createGain(); bus.gain.value = level; const p = ctx.createStereoPanner(); p.pan.value = pan; const s = ctx.createGain(); s.gain.value = send;
      bus.connect(p); p.connect(dry); p.connect(s); s.connect(wet); this.out[inst] = { dry: p, bus };
    };
    mk('kal', 0.76, 0.12, 0.34); mk('comp', 0.44, -0.32, 0.3); mk('bass', 0.57, -0.04, 0.07); mk('reed', 0.42, 0.28, 0.36); mk('glass', 0.165, 0, 0.6); mk('perc', 0.72, 0.06, 0.16);
  }

  tick(now: number, ahead: number) {
    const st = this.state; if (!st) return;
    if (!this.playing) {
      this.asked ||= now + 1e-6;
      if (!this.bank.hasAll(BAND_CORE) && now - this.asked < 3) return;
      this.playing = this.called = true; this.next = now + 0.07; this.enter(st.phase); this.intro = st.phase === 'wave' || st.phase === 'boss';
    }
    if (this.next < now - 0.03) { // the page stalled: stay in metre, skip what was missed
      const bd = 60 / this.bpm; const k = Math.ceil((now + 0.03 - this.next) / bd);
      for (let i = 0; i < Math.min(k, 64); i++) this.advance(); this.next += k * bd;
    }
    // a wave has just been called: knock on wood right away, up to the next beat, where the run-up starts
    const drive = st.phase === 'wave' || st.phase === 'boss';
    if (drive && !this.called && this.mode !== 'wave' && this.mode !== 'boss') { const e8 = 20 / this.bpm; for (let k = Math.min(3, Math.floor((this.next - now - 0.03) / e8)), i = 0; k > 0; k--, i++) { this.hit(i ? 'wood' : 'thump', this.next - k * e8, 0.6 + i * 0.1); if (!i) this.hit('wood', this.next - k * e8, 0.45); } }
    this.called = drive;
    let guard = 0; while (this.next < now + ahead && guard++ < 12) this.playBeat(this.next);
  }

  // ---------- form ----------
  private enter(m: Mode) {
    const was = this.mode; this.mode = m; this.bar = 0; this.beat = 0; this.pending = null; this.intro = false; this.step = 0; const n = Math.round(this.state?.night ?? 1);
    if (m === 'wave') this.step = was === 'boss' ? 1 : [5, 0, 1][n % 3]; // nights open differently
    if (m === 'build') { this.step = this.buildStart % SONG.build.steps.length; this.buildStart++; }
    this.bpm = this.tempo();
    this.heat = this.state?.intensity ?? 0;
  }
  private tempo(): number {
    const s = this.state!, n = Math.min(30, s.night);
    switch (this.mode) {
      case 'title': return 73; case 'build': return 76; case 'wave': return 89 + n * 0.2 + this.heat * 7; case 'boss': return 99 + n * 0.15 + this.heat * 4;
      case 'won': return 72; case 'lost': return this.step ? 40 : Math.max(38, 70 - this.bar * 5);
    }
  }
  private advance() {
    if (this.beat === 0) { this.beat = 1; return; }
    this.beat = 0; this.bar++; this.count++;
    const song = SONG[this.mode]; if (this.bar >= sec(song.steps[this.step].s).mel.length) { this.bar = 0; this.step = this.step + 1 < song.steps.length ? this.step + 1 : song.loop; }
  }

  private playBeat(t: number) {
    const st = this.state!;
    this.heat += (st.intensity - this.heat) * (st.intensity > this.heat ? 0.45 : 0.2);
    if (st.phase !== this.mode && !this.intro) {
      const to = st.phase;
      if (to === 'won' || to === 'lost') this.enter(to);
      else if (this.beat === 0) this.enter(to);
      else if (to === 'wave' || to === 'boss') this.pending = to;
    }
    if (this.beat === 0) { const g = this.tempo(); this.bpm += (g - this.bpm) * 0.5; }
    const bd = 60 / this.bpm;
    if (this.intro) { // cold start: one bar that sounds like someone setting off
      if (this.beat === 0) this.open(t, bd); else { this.pickup(t, bd); this.intro = false; this.beat = 0; this.next = t + bd; return; }
      this.beat = 1; this.next = t + bd; return;
    }
    if (this.pending) { const p = this.pending; this.mode = p; this.pickup(t, bd * 0.97); this.next = t + bd * 0.97; this.enter(p); return; }
    this.arrange(t, bd); this.advance(); this.next = t + bd;
  }

  /** first half of the cold-start bar */
  private open(t: number, bd: number) {
    this.ctxLabel = { chord: 'Dm', pcs: [2, 5, 9, 4], sec: 'intro', bar: 0 };
    this.hit('barrel', t, 0.8); this.note('bass', 38, t, bd * 1.6, 0.85, 'root'); for (const m of [57, 62, 65]) this.note('glass', m, t, bd * 2.4, 0.6, 'pad');
    [0, 1, 2].forEach(i => this.hit('shaker', t + bd * i / 3, 0.3 + i * 0.1)); this.note('kal', 69, t + bd * 0.68, bd * 0.4, 0.45, 'mel');
  }
  /** half-bar run-up into a wave: felt at once, lands on the next downbeat */
  private pickup(t: number, bd: number) {
    this.ctxLabel = { chord: 'A7b9', pcs: [9, 1, 4, 7, 10], sec: 'pickup', bar: 0 };
    [45, 47, 49].forEach((m, i) => this.note('bass', m, t + bd * i / 3, bd * 0.3, 0.62 + i * 0.12, i === 1 ? 'approach' : 'root'));
    for (let i = 0; i < 6; i++) this.hit(i % 2 ? 'shaker' : 'wood', t + bd * i / 6, 0.35 + i * 0.09);
    this.hit('thump', t, 0.8); this.hit('brush', t + bd * 0.55, 0.7);
    [[3, 76], [4, 73], [5, 70]].forEach(([i, m]) => this.note('kal', m, t + bd * i / 6, bd * 0.3, 0.5 + (i - 3) * 0.08, 'mel'));
  }

  // ---------- arrangement ----------
  private arrange(t: number, bd: number) {
    const mode = this.mode, song = SONG[mode], step = song.steps[this.step], S: Section = sec(step.s), bar = this.bar, beat = this.beat, e8 = bd / 3;
    const n = S.chords.length, chords = S.chords[bar], chord = chords[Math.min(beat, chords.length - 1)];
    const nextChord: Chord = beat === 0 && chords.length > 1 ? chords[1] : beat === 0 ? chord : bar + 1 < n ? S.chords[bar + 1][0] : sec(song.steps[this.step + 1 < song.steps.length ? this.step + 1 : song.loop].s).chords[0][0];
    this.ctxLabel = { chord: chord.name, pcs: chord.pcs, sec: step.s, bar };
    const driving = mode === 'wave' || mode === 'boss';
    const e = driving ? Math.min(1, 0.2 + 0.62 * this.heat + step.arc + (this.state!.night - 1) * 0.004) : mode === 'title' ? 0.24 + step.arc : 0.12 + step.arc;
    const tier = mode === 'boss' ? (e > 0.5 ? 2 : 1) : e < 0.36 ? 0 : e < 0.64 ? 1 : 2;
    const dyn = PHRASE[bar % 8] * (0.8 + 0.28 * e) * (mode === 'boss' ? 0.92 : 1);
    const lilt = mode === 'boss' ? [0, 0.337, 0.67, 1] : [0, 0.348, 0.685, 1];
    /** time of position p (eighths in the bar) within this beat */
    const at = (p: number) => { const q = p - beat * 3, i = Math.min(2, Math.floor(q)); return t + bd * (lilt[i] + (lilt[i + 1] - lilt[i]) * (q - i)); };
    const here = (p: number) => p >= beat * 3 && p < beat * 3 + 3;
    const lastBar = bar === n - 1;

    // --- tune
    const lead = step.lead ?? S.lead; let mel: Note[] = mode === 'build' && S.alt ? S.alt[bar] : S.mel[bar];
    if (lead === 'none') mel = [];
    const oct = step.oct ?? 0;
    for (const [k, x] of mel.entries()) if (here(x.p)) {
      // a tine moving by step is damped by the thumb, so neighbours do not smear
      const nx = mel[k + 1], close = !!nx && Math.abs(nx.m - x.m) <= 2, rel = close ? 0.08 : undefined, ring = close ? 1 : 1.5;
      const acc = x.p === 0 ? 1 : x.p === 3 ? 0.93 : x.p % 1 ? 0.7 : 0.82, vel = Math.min(1, 0.78 * acc * dyn), d = x.d * e8;
      if (lead === 'reed') {
        this.note('reed', x.m + oct, at(x.p), d * 1.04, vel * 0.95, 'mel');
        if (tier === 2 && x.d >= 2) this.note('kal', x.m + oct + 12, at(x.p) + 0.012, d, vel * 0.42, 'mel');
      } else {
        const bend = mode === 'lost' ? -0.25 - bar * 0.22 : 0;
        this.note('kal', x.m + oct, at(x.p), d * ring, vel * (mode === 'build' ? 0.82 : 1), 'mel', bend, rel);
        if (tier === 2) this.note('kal', x.m + oct + (x.m + oct > 80 ? -12 : 12), at(x.p) + 0.014, d, vel * 0.36, 'mel', 0, rel);
        // a slinky lean from below, now and then
        if (driving && x.p === 0 && x.d >= 2 && bar % 2 && Math.random() < 0.4) this.note('kal', x.m + oct - 1, at(x.p) - 0.062, 0.06, vel * 0.4, 'grace', 0, 0.03);
      }
    }

    // --- pads: bowed glasses, re-bowed each bar (each chord)
    if (beat === 0 || chords.length > 1) {
      const len = (chords.length > 1 ? 3 : 6) * e8, pv = mode === 'lost' ? 0.8 : mode === 'build' || mode === 'title' || mode === 'won' ? 0.85 : step.s === 'C' ? 0.85 : 0.5 + 0.15 * tier;
      if (!(mode === 'lost' && this.step && bar % 2)) for (const m of chord.v) if (!mel.some(x => x.d >= 2 && Math.abs(x.m + oct - m) === 1)) this.note('glass', m, t, len, pv * dyn, 'pad', mode === 'lost' ? -0.3 : 0);
    }

    // --- inner voice: the creeping semitone line, on low reed
    if (lead !== 'reed' && (mode === 'won' || mode === 'boss' || (mode === 'title' && step.s !== 'A') || (mode === 'wave' && e > 0.42) || (mode === 'lost' && !this.step)))
      for (const x of S.counter[bar]) if (here(x.p)) this.note('reed', x.m, at(x.p), x.d * e8 * 1.02, (0.34 + 0.16 * tier) * dyn, 'counter');

    if (mode === 'lost') {
      if (beat === 0 && !(this.step && bar % 2)) this.note('bass', this.step ? 38 : chord.bass, t, bd * 1.8, 0.75 - bar * 0.04, 'root', -0.4);
      if (beat === 0 && this.step === 0 && bar < 5) this.hit('cork', t, 0.35); return;
    }

    // --- comping kalimba: pah-pah on the off eighths; rolls when the reed sings
    const v = chord.v, top = v[v.length - 1], mid = v[v.length - 2], low = v[0];
    const comp: [number, number, number][] = // p, note, vel
      mode === 'build' ? (bar % 2 ? [[2, mid, 0.4], [4, top, 0.45]] : [[4, mid, 0.4]])
        : mode === 'won' || mode === 'title' ? [[1, mid, 0.45], [2, top, 0.5], [4, mid, 0.42], [5, top, 0.46]]
          : lead === 'reed' && mode !== 'boss' ? [[0, low + 12, 0.5], [1, mid + 12, 0.5], [2, top + 12, 0.58], [3, mid + 12, 0.5], [4, top + 12, 0.55], [5, low + 12, 0.45]]
            : tier === 0 ? [[1, mid, 0.4], [2, top, 0.5], [5, top, 0.48]]
              : [[1, mid, 0.5], [1, top, 0.42], [2, top, 0.55], [4, low, 0.5], [4, mid, 0.42], [5, top, 0.55]];
    for (const [p, m, vel] of comp) if (here(p)) this.note('comp', m, at(p), e8 * 1.6, vel * dyn, 'comp');
    if (tier === 2 && mode !== 'boss') for (const p of [1.5, 4.5]) if (here(p)) this.note('comp', v[1 % v.length] + 12, at(p), e8 * 0.7, 0.3 * dyn, 'comp');
    if (mode === 'boss' && tier === 2) for (const p of [0.5, 1.5, 2.5, 3.5, 4.5, 5.5]) if (here(p)) this.note('comp', v[Math.floor(p) % v.length] + 12, at(p), e8 * 0.8, 0.34 * dyn, 'comp');
    // far-off drips of light
    if (!driving && Math.random() < 0.22) { const m = v[Math.floor(Math.random() * v.length)] + 24; this.note('kal', m > 90 ? m - 12 : m, at(beat * 3 + 1 + Math.floor(Math.random() * 2)), 0.8, 0.22, 'spark'); }

    // --- bass
    const r = chord.bass, up = r < 33 ? r + 12 : r; const pcsUp = [7, 6, 8, 5, 9, 4, 3].map(i => r + i).filter(m => chord.pcs.includes(m % 12)); const fifth = pcsUp[0] ?? r + 12;
    const nb = nextChord.bass, appr = nb === r ? fifth : nb > r ? nb - 1 : nb + 1; const third = chord.v[0] - 12 >= 40 && chord.v[0] - 12 <= 52 ? chord.v[0] - 12 : fifth;
    type B = [number, number, number, number, string]; let bl: B[];
    if (chords.length > 1 && driving) bl = [[0, r, 2, 0.85, 'root'], [2, fifth, 0.8, 0.5, 'fifth'], [3, r, 2, 0.8, 'root'], [5, appr, 0.9, 0.6, 'approach']];
    else if (mode === 'boss') bl = [[0, r, 1.4, 1, 'root'], [2, r, 0.8, 0.6, 'root'], [3, r + 12, 1.2, 0.85, 'root'], [4, fifth, 0.8, 0.5, 'fifth'], [5, appr, 0.9, 0.78, 'approach']];
    else if (mode === 'build') { const h = r + 12 <= 50 ? 12 : 0; bl = [[0, r + h, 4, 0.55, 'root']]; if (bar % 4 === 3) bl.push([5, appr + h, 0.9, 0.35, 'approach']); }
    else if (mode === 'title' || mode === 'won') bl = [[0, r, 3.4, 0.72, 'root'], [3, up + 7 <= 52 && chord.pcs.includes((up + 7) % 12) ? up + 7 : fifth, 2, 0.42, 'fifth']];
    else if (tier === 0) bl = [[0, r, 2.4, 0.82, 'root'], [3, fifth, 1.5, 0.55, 'fifth'], ...(bar % 2 ? [[5, appr, 0.8, 0.45, 'approach'] as B] : [])];
    else if (tier === 1) bl = [[0, r, 1.9, 0.9, 'root'], [2, r, 0.6, 0.38, 'root'], [3, fifth, 1.5, 0.66, 'fifth'], [5, appr, 0.9, 0.6, 'approach']];
    else bl = [[0, r, 1.5, 0.95, 'root'], [2, fifth, 0.8, 0.55, 'fifth'], [3, r + 12 <= 50 ? r + 12 : r, 0.9, 0.78, 'root'], [4, third, 0.8, 0.5, 'fifth'], [5, appr, 0.9, 0.72, 'approach']];
    for (const [p, m, d, vel, role] of bl) if (here(p)) this.note('bass', Math.min(52, m), at(p) + 0.004, d * e8, vel * (0.9 + 0.1 * dyn), role);

    // --- percussion, on a grid of sixteenths
    const s16 = (k: Perc, pat: number[], g = 1) => { for (let i = beat * 6; i < beat * 6 + 6; i++) if (pat[i]) this.hit(k, at(i / 2), pat[i] * g * (0.85 + 0.15 * dyn)); };
    if (!driving) { // an old clock
      if (mode !== 'won') this.hit('cork', t, (beat ? 0.15 : 0.22) * (mode === 'title' ? 1.2 : 1), beat ? -3 : 0);
      if (mode === 'title' || mode === 'won') { s16('brush', [0, 0, 0, 0, 0, 0, 0.28, 0, 0, 0, 0, 0]); s16('shaker', [0, 0, 0, 0, 0.16, 0, 0.2, 0, 0, 0, 0.18, 0]); }
      if (mode === 'won' && this.step === 0 && beat === 0) this.hit('thump', t, 0.5); return;
    }
    if (mode === 'boss') {
      s16('barrel', [0.9, 0, 0, 0, 0.35, 0, 0.62, 0, 0, 0, 0.72, 0]); s16('iron', [0, 0, 0, 0, 0, 0, 0.6, 0, 0, 0, 0, tier > 1 ? 0.3 : 0]);
      s16('shaker', [0.6, 0.25, 0.4, 0.3, 0.45, 0.25, 0.6, 0.25, 0.4, 0.3, 0.5, 0.35], 1.1); s16('wood', bar % 2 ? [0, 0, 0.35, 0, 0.45, 0, 0, 0, 0.4, 0, 0.5, 0.35] : [0, 0, 0, 0, 0.45, 0, 0, 0, 0.35, 0, 0.45, 0]);
    } else {
      const quiet = step.s === 'C' && tier < 2;
      s16('shaker', tier === 0 ? [0.42, 0, 0.22, 0, 0.34, 0, 0.42, 0, 0.22, 0, 0.38, 0] : tier === 1 ? [0.5, 0, 0.3, 0.14, 0.42, 0, 0.55, 0, 0.3, 0.16, 0.46, 0.2] : [0.6, 0.22, 0.38, 0.26, 0.46, 0.22, 0.62, 0.22, 0.38, 0.28, 0.52, 0.34]);
      s16('thump', quiet ? [0.7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] : tier === 0 ? [0.75, 0, 0, 0, 0, 0, 0, 0, 0, 0, bar % 2 ? 0.32 : 0, 0] : tier === 1 ? [0.88, 0, 0, 0, 0, 0, bar % 2 ? 0.4 : 0, 0, 0, 0, 0.5, 0] : [1, 0, 0, 0, 0.45, 0, 0.55, 0, 0, 0, 0.65, 0]);
      s16('brush', tier === 0 ? [0, 0, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0] : [0, 0, 0, 0, 0, 0, 0.72, 0, 0, 0, 0, tier > 1 ? 0.4 : 0]);
      if (step.s === 'C') s16('wood', [0.45, 0, 0, 0, 0.5, 0, 0, 0, 0.45, 0, 0, 0]); // hemiola
      else s16('wood', tier === 0 ? (bar % 2 ? [0, 0, 0, 0, 0, 0, 0, 0, 0.26, 0, 0.36, 0] : [0, 0, 0, 0, 0.3, 0, 0, 0, 0, 0, 0, 0]) : bar % 2 ? [0, 0, 0.3, 0, 0.45, 0, 0, 0, 0.36, 0, 0.5, 0] : [0, 0, 0, 0, 0.45, 0, 0, 0, 0, 0, 0.42, tier > 1 ? 0.3 : 0]);
      if (tier > 0) s16('spoon', bar % 2 ? [0, 0, 0, 0, 0, 0, 0.3, 0, 0, 0, 0, 0] : [0, 0, 0.22, 0, 0, 0, 0.34, 0, 0, tier > 1 ? 0.24 : 0, 0, 0]);
      if (bar % 4 === 1) s16('cork', [0, 0, 0, 0, 0, 0, 0, 0, 0.4, 0, 0.55, 0]);
    }
    if (lastBar && beat) { for (let i = 0; i < 6; i++) if (i !== 1 || tier) this.hit(i % 3 === 0 ? 'thump' : 'wood', at(3 + i / 2), 0.28 + i * 0.07 + tier * 0.05, i - 3); } // run-up
    if (bar === 0 && beat === 0) { this.hit('barrel', t, mode === 'boss' ? 0.5 : 0.5 + 0.15 * tier); this.hit('spoon', t, 0.35); }
  }

  // ---------- playing ----------
  private note(inst: Exclude<Inst, 'perc'>, m: number, t: number, dur: number, vel: number, role: string, bend = 0, damp?: number) {
    const L = this.ctxLabel; this.log?.({ t, inst, m, dur, vel, chord: L.chord, pcs: L.pcs, role, sec: L.sec, bar: L.bar });
    const smp = inst === 'comp' ? 'kal' : inst, [a, b] = RANGE[smp]; const base = Math.min(b, Math.max(a, a + 3 * Math.round((m - a) / 3)));
    const buf = this.bank.get(`${smp}/${base}`); if (!buf) return;
    const c = this.ctx, jitter = { kal: 0.007, comp: 0.008, bass: 0.005, reed: 0.01, glass: 0.015 }[inst];
    t = Math.max(c.currentTime + 0.002, t + gauss() * jitter); vel = Math.max(0.02, Math.min(1, vel * rand(0.9, 1.08)));
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; const rate = Math.pow(2, (m - base + rand(-0.03, 0.03)) / 12); s.playbackRate.setValueAtTime(rate, t);
    if (bend) { s.playbackRate.setValueAtTime(rate, t + 0.08); s.playbackRate.exponentialRampToValueAtTime(rate * Math.pow(2, bend / 12), t + Math.max(0.3, dur)); }
    const peak = Math.pow(vel, 1.25), p = g.gain; const rel = damp ?? { kal: 0.35, comp: 0.16, bass: 0.07, reed: 0.07, glass: 0.4 }[inst], hold = Math.max(0.05, dur);
    if (inst === 'glass' || inst === 'reed') { p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + (inst === 'glass' ? 0.12 : 0.03)); } else p.setValueAtTime(peak, t);
    p.setTargetAtTime(0, t + hold, rel); s.start(t); s.stop(t + hold + rel * 7);
    if (inst === 'kal' || inst === 'comp' || inst === 'bass') { // softer is darker
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.value = inst === 'bass' ? 900 + 2600 * vel * vel : 2600 + 8000 * vel * vel; s.connect(f).connect(g);
    } else s.connect(g);
    let end: AudioNode = g; if (inst === 'glass') { const pn = c.createStereoPanner(); pn.pan.value = ((m * 7) % 5 - 2) * 0.22; g.connect(pn); end = pn; }
    end.connect(this.out[inst].bus); s.onended = () => end.disconnect();
  }

  private hit(k: Perc, t: number, vel: number, semis = 0) {
    const buf = this.bank.get(`perc/${k}-${Math.floor(Math.random() * PERC[k])}`); if (!buf) return;
    this.log?.({ t, inst: 'perc', m: 0, dur: 0, vel, chord: k, pcs: [], role: k, sec: this.ctxLabel.sec, bar: this.ctxLabel.bar });
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(); t = Math.max(c.currentTime + 0.002, t + gauss() * 0.0045);
    s.buffer = buf; s.playbackRate.value = Math.pow(2, (semis + rand(-0.35, 0.35)) / 12); g.gain.value = Math.pow(Math.min(1.2, vel * rand(0.86, 1.1)), 1.2) * { shaker: 1.5, brush: 1.6, spoon: 1.35, wood: 1.1, cork: 1.3, thump: 0.85, barrel: 0.72, iron: 1.2 }[k];
    p.pan.value = { shaker: 0.38, wood: -0.35, thump: 0, cork: 0.5, brush: -0.22, spoon: 0.6, barrel: 0, iron: -0.5 }[k];
    s.connect(g).connect(p).connect(this.out.perc.bus); s.start(t); s.onended = () => p.disconnect();
  }
}

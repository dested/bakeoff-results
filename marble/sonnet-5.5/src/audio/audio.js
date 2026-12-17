// Knockwood: all sound, synthesised with Web Audio. The game imports createAudio() and nothing else.
//
// Timing contract:
//  - beat() once per integer beat, in order, slightly ahead. A place change takes effect from that beat.
//  - land() at (or just before) the bounce. `beat` (integer or x.5) picks the note of the place's tune, using the
//    same bar position as the backing, so melody and harmony cannot drift apart.
//  - restart() cuts everything belonging to the previous run and resets the song position (beats restart at 0).

import { createBank, impulseResponse, rng } from './synth.js';
import { createVoices, clamp, hz } from './voices.js';
import { PLACES } from './places.js';
import { chord, stack, above, below, between } from './theory.js';
import * as fx from './sfx.js';

const MUSIC_LEVEL = 0.7;
const MELODY_LEVEL = 1.0;
const SECTION_LEVEL = { intro: 0.92, rest: 0.85, build: 1, peak: 1.07 };

const fin = (x, d) => (Number.isFinite(x) ? x : d);
const mod = (a, n) => ((a % n) + n) % n;
const hash = (...xs) => {
  let h = 2166136261;
  for (const x of xs) h = Math.imul(h ^ (x | 0), 16777619) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
};
const PLACE_NUM = Object.fromEntries(Object.keys(PLACES).map((k, i) => [k, i + 1]));
const placeOf = (p) => (Object.hasOwn(PLACES, p) ? p : 'nursery');

export function createAudio() {
  let ctx = null, offline = false;
  let bank = null, voices = null;
  let input = null, reverbIn = null, muteGain = null;
  let run = null;
  let muted = false;
  let seed = 0;
  let take = 0; // how many runs have been played: restarts get a different nursery accompaniment

  // song position
  let segments = [], visits = {}, lastBeat = -Infinity, lastHazard = {};
  let now = { place: 'nursery', beat: 0, dur: 0.5 };

  const live = () => !!ctx && (offline || ctx.state === 'running');

  // ---------------------------------------------------------------- graph

  const gain = (v, to) => {
    const g = ctx.createGain();
    g.gain.value = v;
    if (to) g.connect(to);
    return g;
  };
  const lowpass = (f, to) => {
    const n = ctx.createBiquadFilter();
    n.type = 'lowpass';
    n.frequency.value = f;
    n.Q.value = 0.5;
    n.connect(to);
    return n;
  };

  function buildMaster() {
    input = gain(0.72);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -17;
    comp.knee.value = 9;
    comp.ratio.value = 3;
    comp.attack.value = 0.008;
    comp.release.value = 0.22;
    const trim = gain(1.04);
    // safety limiter: linear below 0.66, soft above, never past 0.88 (-1.1 dBFS)
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      const x = i / 1024 - 1, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a < 0.66 ? a : 0.66 + 0.23 * Math.tanh((a - 0.66) / 0.23));
    }
    shaper.curve = curve;
    muteGain = gain(muted ? 0 : 1, ctx.destination);
    // trim sub rumble no phone can play, and lift the presence of mallets and clicks a little
    const rumble = ctx.createBiquadFilter();
    rumble.type = 'highpass';
    rumble.frequency.value = 36;
    const air = ctx.createBiquadFilter();
    air.type = 'highshelf';
    air.frequency.value = 3000;
    air.gain.value = 3;
    input.connect(rumble);
    rumble.connect(air);
    air.connect(comp);
    comp.connect(trim);
    trim.connect(shaper);
    shaper.connect(muteGain);

    const reverb = ctx.createConvolver();
    reverb.normalize = false;
    reverb.buffer = impulseResponse(ctx);
    const wetReturn = gain(0.9, input);
    reverb.connect(wetReturn);
    reverbIn = lowpass(7000, reverb);
  }

  // Everything belonging to one run hangs off these nodes so it can be cut in one go.
  function makeRun() {
    const r = { sources: new Set(), dead: false, nodes: [] };
    const keep = (n) => (r.nodes.push(n), n);
    r.out = keep(gain(1, input));
    r.wet = keep(gain(1, reverbIn));
    r.muffleGain = keep(gain(1, r.out));
    r.muffle = keep(lowpass(18000, r.muffleGain));
    r.muffleGain.connect(keep(gain(0.2, r.wet)));
    r.music = keep(gain(MUSIC_LEVEL, r.muffle));
    r.pad = keep(lowpass(1500, r.music));
    r.melody = keep(gain(MELODY_LEVEL, r.muffle));
    r.melody.connect(keep(gain(0.13, r.wet)));
    r.sfx = keep(gain(1, r.out));
    r.sfx.connect(keep(gain(0.22, r.wet)));
    r.far = keep(lowpass(1700, r.out));
    r.far.connect(keep(gain(0.75, r.wet)));
    return r;
  }

  function cut(r) {
    const t = ctx.currentTime;
    r.dead = true;
    for (const g of [r.out.gain, r.wet.gain]) {
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0, t + 0.05);
    }
    const release = () => {
      for (const n of r.nodes) n.disconnect();
    };
    if (!r.sources.size) return release();
    for (const s of r.sources) {
      const done = s.onended;
      s.onended = () => {
        done?.();
        if (!r.sources.size) release();
      };
      try {
        s.stop(t + 0.06);
      } catch {}
    }
  }

  function init(given) {
    if (ctx) return;
    let c = given;
    if (!c) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return;
      c = new AC({ latencyHint: 'interactive' });
    }
    ctx = c;
    offline = typeof c.startRendering === 'function';
    try {
      buildMaster();
      bank = createBank(ctx);
      voices = createVoices(ctx, bank);
      run = makeRun();
      // the few hits the very first bounce needs; everything else is synthesised in the background
      for (let v = 0; v < 4; v++) bank.perc('knock', v);
      if (!offline) {
        queueSounds();
        setTimeout(pump, 30);
      }
    } catch (err) {
      ctx = null;
      throw err;
    }
  }

  // ---------------------------------------------------------------- background synthesis

  // Every note a place can ask for, found from its tune, its effects and a silent run of its groove.
  function queuePlace(id) {
    const spec = PLACES[id];
    const note = (inst, m) => bank.want(inst, m);
    const none = () => {};
    const seg = { place: id, visit: 0, start: 0 };
    const tonic = chord(spec.chords[0]);
    for (const tune of spec.tunes)
      for (const bar of tune)
        for (const n of bar) {
          if (n == null) continue;
          note(spec.lead, n);
          note('marimba', n - 12);
          if (spec.double) note(spec.double, spec.double === 'reed' ? n - 12 : n);
          note(spec.shine, n + 12);
        }
    for (let beat = 0; beat < 32; beat++) {
      const ch = chordAt(seg, beat);
      spec.groove({
        b: beat % 4, bar: barAt(seg, beat), ch, I: 1, take: beat >> 2, rest: false, intro: false, build: false, peak: true, busy: true,
        r: () => 0.5, tone: note, perc: none, pad: none, whistle: none, wind: none, hoot: none,
      });
      if (beat % 4) continue;
      for (const m of stack(ch.pcs, 67, 5)) note(spec.lead, m); // newPlace
      for (const m of stack(ch.pcs, 72, 6)) note('glock', m + 12); // newBest
      for (const m of stack(ch.pcs, 72, 3)) note('reed', m);
      for (const m of stack(ch.pcs, 79, 4)) note('glock', m); // launch
      for (const m of stack(ch.pcs, 86, 3)) note('celesta', m); // nearMiss
    }
    for (let m = above(tonic.root, 81); m < above(tonic.root, 81) + 34; m += 2) note('glock', m); // beads
  }

  function queueSounds() {
    for (const m of [72, 76, 79, 84]) bank.want('marimba', m);
    const hits = { wb: 3, shaker: 2, tick: 2, tock: 1, brush: 1, snare: 1, kick: 1, tom: 1, sleigh: 3, chug: 2, bubble: 4, chirp: 3, click: 1, tink: 1, crack: 1 };
    for (const [name, count] of Object.entries(hits)) for (let v = 0; v < count; v++) bank.want(name, v, true);
    for (const id of Object.keys(PLACES)) queuePlace(id);
  }

  function pump() {
    try {
      if (ctx.state !== 'closed' && bank.work(3)) setTimeout(pump, 25);
    } catch (err) {
      console.warn('[audio]', err);
    }
  }

  // ---------------------------------------------------------------- song position

  function resetSong() {
    segments = [];
    visits = {};
    lastBeat = -Infinity;
    lastHazard = {};
    now = { place: 'nursery', beat: 0, dur: now.dur };
  }

  function trackPlace(beat, place) {
    if (beat < lastBeat) resetSong(); // a new run without restart()
    let seg = segments[segments.length - 1];
    if (!seg || seg.place !== place) {
      const visit = (visits[place] = (visits[place] ?? -1) + 1);
      seg = { place, visit, start: Math.floor(beat / 4) * 4 };
      segments.push(seg);
      if (segments.length > 4) segments.shift();
    }
    lastBeat = beat;
    return seg;
  }

  function segmentAt(beat, place) {
    if (beat <= lastBeat + 0.75)
      for (let i = segments.length - 1; i >= 0; i--) if (segments[i].start <= beat) return segments[i];
    return { place, visit: visits[place] ?? 0, start: 0 };
  }

  // Which bar of the 8-bar material a beat falls in. Revisits of a one-tune place start from the second half.
  function barAt(seg, beat) {
    const spec = PLACES[seg.place];
    const bar = Math.floor((beat - seg.start) / 4);
    const shift = spec.tunes.length === 1 && seg.visit % 2 === 1 ? 4 : 0;
    return mod(bar + shift, 8);
  }

  function chordAt(seg, beat) {
    const sym = PLACES[seg.place].chords[barAt(seg, beat)].split('|');
    return chord(sym[sym.length > 1 && mod(beat - seg.start, 4) >= 2 ? 1 : 0]);
  }

  function noteAt(seg, beat) {
    const spec = PLACES[seg.place];
    const half = Math.round((beat - seg.start) * 2);
    const slot = mod(half, 8);
    const at = seg.start + half / 2; // the beat, snapped to the half-beat grid
    const bar = barAt(seg, at);
    // a second tune, where there is one, answers on later visits and on the second time round
    const tune = spec.tunes[mod(seg.visit + Math.floor(half / 64), spec.tunes.length)];
    let n = tune[bar][slot];
    if (n == null) {
      const a = tune[bar][slot - 1] ?? tune[bar][0];
      const b = slot < 7 ? tune[bar][slot + 1] ?? a : tune[(bar + 1) % 8][0];
      return between(spec.scale, a, b);
    }
    // the world seed re-voices a few notes onto neighbouring chord tones; the opening hook is left alone
    const opening = seg.start === 0 && seg.visit === 0 && half < 16;
    if (seed && !opening && (slot === 2 || slot === 4) && bar % 4 !== 3) {
      const h = hash(seed, PLACE_NUM[seg.place], bar, slot);
      if (h % 100 < 34) {
        const pcs = chordAt(seg, at).pcs;
        const up = stack(pcs, n + 1, 1)[0];
        n = h & 1024 && up <= 89 ? up : below(pcs, n, 1);
      }
    }
    return n;
  }

  // ---------------------------------------------------------------- backing

  function groove(seg, beat, when, dur, intensity, section) {
    const spec = PLACES[seg.place];
    const b = mod(beat - seg.start, 4);
    const level = (SECTION_LEVEL[section] ?? 1) * spec.mix;
    const rand = rng(hash(seed, PLACE_NUM[seg.place], seg.visit, beat));
    const at = (off) => when + off * dur;
    const g = {
      b,
      bar: barAt(seg, beat),
      ch: chordAt(seg, beat),
      I: intensity,
      take,
      rest: section === 'rest',
      intro: section === 'intro',
      build: section === 'build',
      peak: section === 'peak',
      busy: section === 'build' || section === 'peak',
      r: rand,
      tone(inst, midi, off, vel, pan = 0, len = 0) {
        const bass = inst === 'bass';
        voices.tone(run, inst, midi, run.music, { t: at(off), gain: vel * level, pan, len: len * dur, rel: bass ? 0.09 : 0.07, prio: bass ? 1 : 0 });
      },
      perc(name, off, vel, pan = 0, rate = 1, v = 0) {
        voices.perc(run, name, run.music, { t: at(off), gain: vel * level, pan, rate: rate * (0.98 + rand() * 0.04), v, prio: name === 'kick' || name === 'tom' ? 1 : 0 });
      },
      pad(midis, off, len, vel) {
        const L = len * dur;
        midis.forEach((m, i) =>
          voices.osc(run, run.pad, { t: at(off), type: 'warm', f: hz(m), gain: vel * level, attack: L * 0.28, hold: L * 0.66, rel: 0.16, pan: (i - 1) * 0.35, prio: 1 }));
      },
      whistle(midis, off, len, vel) {
        const t = at(off), L = len * dur;
        midis.forEach((m, i) =>
          voices.osc(run, run.music, { t, type: 'triangle', f: hz(m) * 0.95, path: [[0.07, hz(m), 'lin']], gain: vel, attack: 0.03, hold: L, rel: 0.035, pan: 0.5 + i * 0.1, vib: [6.5, hz(m) * 0.006] }));
        voices.whoosh(run, run.music, { t, len: L + 0.08, f0: hz(midis[0]) * 2, f1: hz(midis[0]) * 2.05, q: 5, gain: vel * 0.8, peak: 0.2, pan: 0.5 });
      },
      wind(off, len, vel, pan) {
        voices.whoosh(run, run.music, { t: at(off), len: len * dur, f0: 380, f1: 1050, f2: 450, q: 0.9, gain: vel * level, pan: -pan, pan1: pan, prio: 0 });
      },
      hoot(off, vel, pan) {
        voices.osc(run, run.music, { t: at(off), type: 'sine', f: 392, path: [[0.1, 415, 'lin'], [0.34, 370, 'lin']], gain: vel, attack: 0.07, hold: 0.18, rel: 0.07, pan });
      },
    };
    spec.groove(g);
    // on later visits an answering phrase joins in, so a familiar place keeps developing
    if (seg.visit > 0 && !g.rest && g.bar % 2 === 1 && b >= 2) {
      const c = stack(g.ch.pcs, 76, 4);
      const answer = b === 2 ? [[0.5, c[2]]] : [[0, c[1]], [0.5, c[seg.visit % 2 ? 3 : 0]]];
      for (const [off, m] of answer) g.tone(spec.shine, m, off, 0.035, b === 2 ? 0.55 : 0.35);
    }
    // real tension: a quick soft pulse between the beats
    if (intensity > 0.75 && !g.rest) {
      const v = (intensity - 0.75) * 0.12;
      g.perc('tick', 0.25, v, -0.45, 0.75);
      g.perc('tick', 0.75, v, 0.45, 0.75);
    }
  }

  // ---------------------------------------------------------------- landing

  const KNOCK = { wood: 0.36, key: 0.27, drum: 0.3, spring: 0.34, edge: 0.24 };

  function land({ when, beat, dur, place, combo, perfect, kind, pan }) {
    const t = Math.max(fin(when, ctx.currentTime), ctx.currentTime);
    const b = fin(beat, lastBeat > -Infinity ? lastBeat : 0);
    const d = clamp(fin(dur, now.dur), 0.2, 2);
    const seg = segmentAt(b, placeOf(place));
    const spec = PLACES[seg.place];
    const ch = chordAt(seg, b);
    const n = noteAt(seg, b);
    const p = clamp(fin(pan, 0), -1, 1) * 0.65;
    const k = KNOCK[kind] ? kind : 'wood';
    now = { place: seg.place, beat: b, dur: d };

    const half = Math.round(b * 2);
    const wobble = hash(half, seed, 17);
    const accent = (half % 2 ? 0.8 : mod(half / 2 - seg.start, 4) === 0 ? 1.1 : 1) * (k === 'edge' ? 0.65 : 1);
    const out = run.melody;
    const play = (inst, midi, vol, dt = 0, pn = p) => voices.tone(run, inst, midi, out, { t: t + dt, gain: vol, pan: pn, prio: 2 });
    const hit = (name, vol, rate = 1, dt = 0, v = 0, pn = p) => voices.perc(run, name, out, { t: t + dt, gain: vol, rate, v, pan: pn, prio: 2 });

    // the physical contact
    hit('knock', KNOCK[k], 0.95 + (wobble % 100) / 1000, 0, wobble % 4);

    // the note of the tune
    const lead = 0.4 * spec.leadGain * accent;
    play(spec.lead, n, lead);
    if (spec.double) play(spec.double, spec.double === 'reed' ? n - 12 : n, lead * 0.16);
    if (half % 2 === 0) play('marimba', n - 12, lead * (mod(half / 2 - seg.start, 4) === 0 ? 0.34 : 0.17));
    // later visits sparkle an octave up on the strong beats
    if (seg.visit > 0 && mod(half / 2 - seg.start, 2) === 0) play(spec.shine, n + 12, lead * 0.13, 0.004, p + 0.25);

    if (k === 'key') play('xylo', n, lead * 0.34, 0.002);
    else if (k === 'drum') {
      const root = above(ch.root, 50);
      hit('tom', 0.34, hz(root) / 148);
      hit('snare', 0.07, 1.1, 0.002);
    } else if (k === 'spring') {
      voices.osc(run, out, { t, type: 'sine', f: hz(n - 24), path: [[0.05, hz(n - 17)], [0.11, hz(n - 21)], [0.18, hz(n - 14)]], gain: 0.09, attack: 0.004, hold: 0.1, rel: 0.05, pan: p, prio: 2 });
    } else if (k === 'edge') {
      // teetering on the rim: an accelerating wooden rattle
      let at = 0.075;
      for (let i = 0; i < 6; i++) {
        hit(i % 2 ? 'tock' : 'wb', 0.15 * (1 - i * 0.12), 1.15 + i * 0.09, at * Math.min(1.2, d / 0.5), 0, p + (i % 2 ? 0.25 : -0.25));
        at += 0.078 * Math.pow(0.8, i);
      }
    }

    const c = clamp(Math.floor(fin(combo, 0)), 0, 99);
    if (perfect) {
      play(spec.shine, n + 12, 0.075 + Math.min(c, 6) * 0.006, 0.028, p + 0.2);
      if (c >= 1) play(spec.lead, below(ch.pcs, n, 3), lead * 0.36, 0.006, p - 0.25);
      if (c >= 3) play(spec.lead, below(ch.pcs, n, 8), lead * 0.27, 0.012, p + 0.25);
      if (c >= 6) play(spec.shine, stack(ch.pcs, n + 13, 1)[0], 0.05, d * 0.25, p - 0.4);
      if (c >= 10 && c % 4 === 2) for (let i = 0; i < 4; i++) play('glock', stack(ch.pcs, 84, 4)[i], 0.035, 0.05 + i * d * 0.12, -0.6 + i * 0.4);
    }
  }

  // ---------------------------------------------------------------- effects

  function engine() {
    const seg = segments[segments.length - 1] ?? { place: now.place, visit: 0, start: 0 };
    const place = now.place && PLACES[now.place] ? now.place : seg.place;
    const at = segmentAt(now.beat, place);
    const tonic = chord(PLACES[at.place].chords[0]);
    const minor = tonic.pcs.includes((tonic.root + 3) % 12);
    return {
      v: voices,
      run,
      t: ctx.currentTime,
      spec: PLACES[at.place],
      chord: chordAt(at, now.beat),
      key: tonic.root,
      penta: minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9],
    };
  }

  // ---------------------------------------------------------------- public API

  const safe = (f) => (...args) => {
    try {
      return f(...args);
    } catch (err) {
      console.warn('[audio]', err);
      return undefined;
    }
  };
  const sound = (f) => safe((...args) => {
    if (live()) f(...args);
  });

  const api = {
    init: safe(init),
    resume() {
      try {
        if (!ctx || offline || !ctx.resume) return Promise.resolve();
        // iOS unlocks on a source started inside the gesture
        const s = ctx.createBufferSource();
        s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        s.connect(ctx.destination);
        s.start();
        return ctx.state === 'running' ? Promise.resolve() : ctx.resume().catch(() => {});
      } catch {
        return Promise.resolve();
      }
    },
    get ctx() {
      return ctx;
    },
    get running() {
      return live();
    },
    get time() {
      return ctx ? ctx.currentTime : 0;
    },
    setMuted: safe((m) => {
      muted = !!m;
      if (muteGain) {
        const t = ctx.currentTime;
        muteGain.gain.cancelScheduledValues(t);
        muteGain.gain.setTargetAtTime(muted ? 0 : 1, t, 0.015);
        if (offline || ctx.state !== 'running') muteGain.gain.setValueAtTime(muted ? 0 : 1, t);
      }
    }),
    get muted() {
      return muted;
    },
    setWorld: safe((s) => {
      seed = fin(Number(s), 0) | 0;
    }),
    beat: safe(({ beat, when, dur, place, intensity, section } = {}) => {
      if (!ctx || !Number.isFinite(beat)) return;
      const id = placeOf(place);
      const seg = trackPlace(beat, id);
      now.dur = clamp(fin(dur, now.dur), 0.2, 2);
      if (!live()) return;
      const w = fin(when, ctx.currentTime);
      if (w < ctx.currentTime - 0.08) return; // stale beat (tab was hidden): don't pile them up
      groove(seg, beat, Math.max(w, ctx.currentTime), now.dur, clamp(fin(intensity, 0.5), 0, 1), section);
    }),
    land: sound((o = {}) => land(o)),
    launch: sound(({ pan, dur } = {}) => fx.launch(engine(), clamp(fin(pan, 0), -1, 1) * 0.6, clamp(fin(dur, now.dur), 0.2, 2))),
    bead: sound(({ streak, pan } = {}) => fx.bead(engine(), fin(streak, 1), clamp(fin(pan, 0), -1, 1) * 0.7)),
    nearMiss: sound(({ pan } = {}) => fx.nearMiss(engine(), clamp(fin(pan, 0), -1, 1) * 0.8)),
    hazard: sound(({ kind, pan } = {}) => {
      const t = ctx.currentTime;
      if (t - (lastHazard[kind] ?? -1) < 0.18) return;
      lastHazard[kind] = t;
      fx.hazard(engine(), kind, clamp(fin(pan, 0), -1, 1) * 0.8);
    }),
    fall: sound(({ reason } = {}) => fx.fall(engine(), reason)),
    thud: sound(() => fx.thud(engine())),
    restart: safe(() => {
      if (!ctx) return resetSong();
      if (lastBeat > -Infinity) take++;
      cut(run);
      run = makeRun();
      resetSong();
      if (live()) fx.restart(engine());
    }),
    newPlace: sound(({ place, when } = {}) => {
      const id = placeOf(place);
      const e = engine();
      const at = { place: id, visit: visits[id] ?? 0, start: 0 };
      fx.newPlace({ ...e, spec: PLACES[id], chord: chordAt(at, 0) }, fin(when, ctx.currentTime));
    }),
    newBest: sound(() => fx.newBest(engine())),
    setPaused: safe((p) => {
      if (!ctx || offline) return;
      const done = p ? ctx.suspend?.() : ctx.resume?.();
      done?.catch?.(() => {});
    }),
    // diagnostics for the tests
    _peek: (beat, place) => {
      const seg = segmentAt(beat, placeOf(place));
      return { place: seg.place, bar: barAt(seg, beat), chord: chordAt(seg, beat), note: noteAt(seg, beat) };
    },
    _stats: () => (voices ? { ...voices.stats, live: run?.sources.size ?? 0, buffers: bank.size() } : null),
  };
  return api;
}

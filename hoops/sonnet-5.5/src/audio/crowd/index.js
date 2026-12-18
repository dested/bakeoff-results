// Crowd: a continuous murmur->roar bed whose level follows the game's excitement, plus one-shot reactions.
import { Builder } from '../sfx/builder.js';
import { makeBedBuffer, makeApplauseBuffer } from './bed.js';
import { crowdRecipes, crowdMeta, clampI } from './oneshots.js';
import { clamp, rn, warnOnce } from '../core/util.js';

export const CROWD_KINDS = ['cheer', 'roar', 'gasp', 'groan', 'boo', 'oooh', 'clap', 'chant'];

export function createCrowd(engine) {
  const { ctx } = engine;
  const out = ctx.createGain();
  out.gain.value = 0.43;    // overall crowd trim (bed + reactions sit under sfx/voice)
  out.connect(engine.crowdBus);
  const send = ctx.createGain();
  send.gain.value = 0.18;
  out.connect(send).connect(engine.reverbIn);

  // ---- bed ----------------------------------------------------------------------------------------------------------------
  const bed = { murmur: null, roar: null };
  const nodes = {};
  let level = 0.15, smooth = 0.15, applause = null, ready = false;
  const lastAt = Object.create(null);
  let active = 0;

  function* startBed() {
    for (const kind of ['murmur', 'roar']) {
      const src = ctx.createBufferSource();
      src.buffer = bed[kind] = yield* makeBedBuffer(ctx, kind);
      src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500; lp.Q.value = 0.5;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(lp).connect(g).connect(out);
      src.start(0, Math.random() * 2);
      nodes[kind] = { g, lp, src };
    }
    ready = true;
    apply(true);
    applause = yield* makeApplauseBuffer(ctx);
  }

  // The loops are synthesised in small time slices after startup (core/idle.js); the bed fades in once the buffers exist.
  engine.idle.add(startBed());

  function apply(instant) {
    if (!ready) return;
    const l = smooth;
    const roarAmt = Math.pow(clamp((l - 0.3) / 0.7, 0, 1), 1.4);
    const murm = 0.1 + 0.55 * Math.pow(l, 0.85);
    const t = ctx.currentTime, tc = instant ? 0.001 : 0.12;
    nodes.murmur.g.gain.setTargetAtTime(murm * 0.9, t, tc);
    nodes.murmur.lp.frequency.setTargetAtTime(1500 + 4200 * l, t, tc);
    nodes.roar.g.gain.setTargetAtTime(roarAmt * 0.95, t, tc);
    nodes.roar.lp.frequency.setTargetAtTime(2200 + 4800 * l, t, tc);
  }

  let applied = -1, chatterAcc = 0;
  function update(dt) {
    // smooth the target (about 0.5 s) and push to the audio params only when it moved
    smooth += (level - smooth) * (1 - Math.exp(-dt / 0.45));
    if (Math.abs(smooth - applied) > 0.003) { applied = smooth; apply(false); }
    // sparse individual shouts / whoops so the bed feels alive
    if (ready && engine.running && smooth > 0.22) {
      chatterAcc += dt * smooth * 0.35;
      if (chatterAcc > 1) {
        chatterAcc = rn(-1.5, 0.3);
        react('shout', 0.4 + 0.6 * smooth);
      }
    }
  }

  function react(kind, intensity = 1) {
    if (!engine.running) return;
    const now = ctx.currentTime;
    const I = clampI(intensity);
    if (kind === 'clap') {
      if (!applause || active >= 6) return;
      playBuffer(applause, 0.45 * Math.min(1, 0.4 + I * 0.6), Math.random() * 0.25, rn(0.96, 1.04));
      return;
    }
    if (kind === 'shout') {
      const o = ctx.createGain(); o.gain.value = 0.25 * I;
      const pan = ctx.createStereoPanner(); pan.pan.value = rn(-0.8, 0.8);
      o.connect(pan).connect(out);
      const v = new Builder(ctx, engine.noise, o, now + 0.01, () => { pan.disconnect(); });
      // one "WOO!" (or "HEY!") from somewhere in the stands
      const f = rn(150, 420);
      const woo = Math.random() < 0.6;
      v.tone({ type: 'sawtooth', f: f * 0.8, to: f * 1.25, sweep: 0.14, a: 0.02, hold: 0.08, d: 0.22, g: 0.5, det: rn(-20, 20),
        filt: [{ type: 'bandpass', f: woo ? 340 : 650, to: woo ? 700 : 900, q: 4 }, { type: 'peaking', f: 2400, q: 1, gain: 6 }] });
      v.noiseBurst({ kind: 'white', bp: [woo ? 900 : 1400, null, 2], a: 0.02, hold: 0.06, d: 0.25, g: 0.18 });
      v.seal();
      return;
    }
    const rec = crowdRecipes[kind], meta = crowdMeta[kind];
    if (!rec) { warnOnce('unknown crowd reaction ' + kind); return; }
    if (now - (lastAt[kind] ?? -9) < meta.gap) return;
    if (active >= 5) return;
    lastAt[kind] = now;
    const o = ctx.createGain();
    o.gain.value = meta.g * Math.min(1.1, 0.35 + 0.65 * I);
    const pan = ctx.createStereoPanner(); pan.pan.value = rn(-0.25, 0.25);
    o.connect(pan).connect(out);
    active++;
    const v = new Builder(ctx, engine.noise, o, now + 0.01, () => { active--; pan.disconnect(); });
    rec(v, I);
    v.seal();
  }

  function playBuffer(buf, vol, offset, rate) {
    const s = ctx.createBufferSource();
    s.buffer = buf; s.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = vol;
    s.connect(g).connect(out);
    s.start(ctx.currentTime + 0.01, offset);
    active++;
    s.onended = () => { active--; g.disconnect(); };
  }

  return {
    setLevel(l) { level = clamp(l, 0, 1); },
    get level() { return level; },
    react, update,
    kinds: CROWD_KINDS,
    get ready() { return ready && !!applause; },
  };
}

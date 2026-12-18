// Music manager: a look-ahead 16th-note scheduler per playing track, crossfades between tracks, intensity control.
import { Builder } from '../sfx/builder.js';
import { TRACKS, TRACK_NAMES } from './tracks.js';
import { clamp, warnOnce } from '../core/util.js';

export { TRACK_NAMES };
const LOOKAHEAD = 0.42;   // seconds of music scheduled ahead of the audio clock
const FADE_DEFAULT = 1.0;

export function createMusic(engine) {
  const { ctx, noise } = engine;
  let slots = [];            // playing tracks (the newest is last); older ones are fading out
  let intensity = 0.5;
  let lastTick = ctx.currentTime;
  let currentName = null;
  // music bus compressor: tames drum transients so the track sits at a steady level under SFX/voice
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20; comp.knee.value = 8; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.14;
  comp.connect(engine.musicBus);

  function makeSlot(name, fade, startBar = 0) {
    const track = TRACKS[name];
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, ctx.currentTime);
    out.gain.linearRampToValueAtTime(track.level ?? 1, ctx.currentTime + Math.max(0.02, fade));
    out.connect(comp);
    // side-chain "pump" bus: bass/pads/stabs/arps route through it and dip on every kick
    const pump = ctx.createGain();
    pump.connect(out);
    // tempo-synced ping-pong echo for leads/arps/stabs (dotted eighth left, quarter right)
    const echoIn = ctx.createGain();
    const beat = 60 / track.bpm;
    const dL = ctx.createDelay(1.5), dR = ctx.createDelay(1.5);
    dL.delayTime.value = beat * 0.75; dR.delayTime.value = beat * 1.0;
    const fb = ctx.createGain(); fb.gain.value = 0.36;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    const pL = ctx.createStereoPanner(), pR = ctx.createStereoPanner();
    pL.pan.value = -0.7; pR.pan.value = 0.7;
    const wet = ctx.createGain(); wet.gain.value = 0.55;
    echoIn.connect(dL); dL.connect(lp); lp.connect(dR); dR.connect(fb); fb.connect(dL);
    dL.connect(pL); dR.connect(pR); pL.connect(wet); pR.connect(wet); wet.connect(out);
    // reverb send for a bit of space
    const verb = ctx.createGain(); verb.gain.value = 0.12;
    out.connect(verb).connect(engine.reverbIn);

    const slot = {
      name, track, out, pump, echoIn, nodes: [out, pump, echoIn, dL, dR, fb, lp, pL, pR, wet, verb],
      step: startBar * 16, nextT: Math.max(ctx.currentTime, 0) + 0.06, I: intensity, dead: false, fadingOut: false,
      m: null,
    };
    // context handed to instruments
    slot.m = {
      ctx, noise,
      mk(t, o = {}) {
        const g = ctx.createGain();
        g.connect(o.pump ? pump : out);
        let send = null;
        if (o.echo) { send = ctx.createGain(); send.gain.value = o.echo; g.connect(send); send.connect(echoIn); }
        return new Builder(ctx, noise, g, t, () => { if (send) send.disconnect(); });
      },
    };
    return slot;
  }

  function scheduleSlot(slot, horizon) {
    const tr = slot.track;
    const S = slot.S || (slot.S = {
      I: 0, sd: 0.15, m: slot.m,
      pump(t, depth) {
        const p = slot.pump.gain;
        p.setValueAtTime(1 - depth, t);
        p.linearRampToValueAtTime(1, t + 0.2);
      },
    });
    if (slot.nextT < ctx.currentTime - 0.02) slot.nextT = ctx.currentTime + 0.03;   // we fell behind (tab hidden / context suspended): resync
    let guard = 0;
    while (slot.nextT < horizon && guard++ < 64) {
      slot.I += (intensity - slot.I) * 0.06;
      S.I = slot.I;
      const sd = 60 / (tr.bpm * (1 + tr.tempoRange * slot.I)) / 4;
      S.sd = sd;
      const t = slot.nextT + ((slot.step & 1) ? tr.swing * sd : 0);
      tr.step(S, slot.step, t);
      slot.step++;
      slot.nextT += sd;
    }
  }

  function tick() {
    if (!slots.length || !engine.running) return;
    const horizon = ctx.currentTime + LOOKAHEAD;
    for (const s of slots) if (!s.fadingOut) scheduleSlot(s, horizon);
  }

  function retire(slot, fade) {
    slot.fadingOut = true;
    const t = ctx.currentTime;
    slot.out.gain.cancelScheduledValues(t);
    slot.out.gain.setValueAtTime(slot.out.gain.value, t);
    slot.out.gain.linearRampToValueAtTime(0.0001, t + Math.max(0.03, fade));
    setTimeout(() => {
      for (const n of slot.nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } }
      slots = slots.filter((x) => x !== slot);
    }, (fade + 1.8) * 1000);   // let already-scheduled notes ring out
  }

  return {
    tick,
    start(name, o = {}) {
      if (!TRACKS[name]) { warnOnce('unknown track ' + name); return; }
      if (name === currentName) return;
      const fade = o.fade ?? FADE_DEFAULT;
      for (const s of slots) if (!s.fadingOut) retire(s, fade);
      const slot = makeSlot(name, fade, o.startBar | 0);
      slots.push(slot);
      currentName = name;
      if (engine.running) scheduleSlot(slot, ctx.currentTime + LOOKAHEAD);
    },
    stop(fadeSecs = 1) {
      for (const s of slots) if (!s.fadingOut) retire(s, fadeSecs);
      currentName = null;
    },
    setIntensity(x) { intensity = clamp(x, 0, 1); },
    get current() { return currentName; },
    get intensity() { return intensity; },
    /** Offline rendering: schedule `seconds` of the current track at once (the realtime timer does not run offline). */
    prime(seconds) {
      for (const s of slots) if (!s.fadingOut) scheduleSlot(s, ctx.currentTime + seconds);
    },
  };
}

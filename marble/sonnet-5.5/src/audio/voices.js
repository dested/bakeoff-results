// Playback: sample voices plus the few "live" gestures (pads, whooshes, whistles) built from oscillators.
// Every source is registered on a run so restart() can cut the whole old run at once.

export const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const num = (x, d) => (Number.isFinite(x) ? x : d);
export const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

const MAX_VOICES = [44, 56, 80]; // by priority: 0 = decoration, 1 = backing/sfx, 2 = landings

export function createVoices(ctx, bank) {
  let spans = [];
  const stats = { created: 0, ended: 0, dropped: 0, peak: 0 };

  function admit(t, end, prio) {
    const now = ctx.currentTime;
    spans = spans.filter((s) => s[1] > now);
    let n = 0;
    for (const s of spans) if (s[0] <= t + 0.001 && s[1] > t) n++;
    if (n >= MAX_VOICES[prio]) {
      stats.dropped++;
      return false;
    }
    spans.push([t, end]);
    if (n + 1 > stats.peak) stats.peak = n + 1;
    return true;
  }

  function track(run, src, nodes) {
    stats.created++;
    run.sources.add(src);
    src.onended = () => {
      stats.ended++;
      run.sources.delete(src);
      try {
        src.disconnect();
        for (const n of nodes) n.disconnect();
      } catch {}
    };
  }

  function out(node, pan, dest, nodes) {
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      node.connect(p);
      p.connect(dest);
      nodes.push(p);
    } else node.connect(dest);
  }

  const at = (t) => Math.max(num(t, ctx.currentTime), ctx.currentTime);

  // Play a buffer. len (seconds) damps the note early.
  function play(run, buffer, dest, { t, gain = 0.3, rate = 1, pan = 0, len = 0, rel = 0.05, prio = 1 }) {
    t = at(t);
    const natural = buffer.duration / rate;
    const cut = len > 0 && len + rel * 4 < natural;
    const end = t + (cut ? len + rel * 5 : natural);
    if (!(gain > 0) || !admit(t, end, prio)) return;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = gain;
    if (cut) {
      g.gain.setValueAtTime(gain, t + len);
      g.gain.setTargetAtTime(0, t + len, rel);
    }
    src.connect(g);
    const nodes = [g];
    out(g, pan, dest, nodes);
    src.start(t);
    if (cut) src.stop(end);
    track(run, src, nodes);
  }

  function tone(run, inst, midi, dest, opts) {
    const s = bank.tone(inst, midi);
    play(run, s.buffer, dest, { ...opts, rate: s.rate * (opts.detune || 1) });
  }

  function perc(run, name, dest, opts) {
    play(run, bank.perc(name, opts.v || 0), dest, opts);
  }

  let warm = null;
  // An oscillator with an attack / hold / release envelope and optional frequency path [[time, hz, 'exp'|'lin']].
  function osc(run, dest, { t, type = 'sine', f, path, gain = 0.1, attack = 0.01, hold = 0.1, rel = 0.05, pan = 0, vib, prio = 1 }) {
    t = at(t);
    const end = t + attack + hold + rel * 6;
    if (!admit(t, end, prio)) return;
    const o = ctx.createOscillator();
    if (type === 'warm') {
      warm ||= ctx.createPeriodicWave(new Float32Array(6), new Float32Array([0, 1, 0.34, 0.16, 0.07, 0.03]));
      o.setPeriodicWave(warm);
    } else o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (path) for (const [dt, v, kind] of path) {
      if (kind === 'lin') o.frequency.linearRampToValueAtTime(v, t + dt);
      else o.frequency.exponentialRampToValueAtTime(Math.max(1, v), t + dt);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.setTargetAtTime(0, t + attack + hold, rel);
    o.connect(g);
    const nodes = [g];
    out(g, pan, dest, nodes);
    if (vib) {
      const l = ctx.createOscillator();
      const d = ctx.createGain();
      l.frequency.value = vib[0];
      d.gain.value = vib[1];
      l.connect(d);
      d.connect(o.frequency);
      l.start(t);
      l.stop(end);
      track(run, l, [d]);
    }
    o.start(t);
    o.stop(end);
    track(run, o, nodes);
  }

  // Band-passed noise with a swept centre frequency: whooshes, wind, steam, splashes.
  function whoosh(run, dest, { t, len = 0.3, f0 = 500, f1 = 2000, f2, q = 1.2, gain = 0.1, peak = 0.5, pan = 0, pan1, flutter, prio = 1 }) {
    t = at(t);
    len = Math.max(0.04, len);
    if (!admit(t, t + len + 0.05, prio)) return;
    const src = ctx.createBufferSource();
    src.buffer = bank.noise();
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.exponentialRampToValueAtTime(f1, t + len * (f2 ? peak : 1));
    if (f2) bp.frequency.exponentialRampToValueAtTime(f2, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + len * peak);
    g.gain.linearRampToValueAtTime(0, t + len);
    src.connect(bp);
    bp.connect(g);
    const nodes = [bp, g];
    if (flutter) {
      const l = ctx.createOscillator();
      const d = ctx.createGain();
      l.frequency.value = flutter;
      d.gain.value = f1 * 0.35;
      l.connect(d);
      d.connect(bp.frequency);
      l.start(t);
      l.stop(t + len);
      track(run, l, [d]);
    }
    if (pan1 !== undefined && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.setValueAtTime(clamp(pan, -1, 1), t);
      p.pan.linearRampToValueAtTime(clamp(pan1, -1, 1), t + len);
      g.connect(p);
      p.connect(dest);
      nodes.push(p);
    } else out(g, pan, dest, nodes);
    src.start(t, ((t * 7.31) % 1.7) || 0);
    src.stop(t + len + 0.02);
    track(run, src, nodes);
  }

  return { play, tone, perc, osc, whoosh, stats };
}

/** Mixer: music and effects buses, shared reverbs, glue compression, limiter. Works on live and offline contexts. */
import type { Bank } from './bank';

export interface Graph {
  music: GainNode; hallSend: GainNode; spring: GainNode; echo: GainNode; echoTime: AudioParam;
  mech: GainNode; reward: GainNode; roll: GainNode;
  setVolume(v: { master?: number; sfx?: number; music?: number }): void;
  duck(level: number, sec: number, at?: number): void;
}
const taper = (x: number) => Math.pow(Math.min(1, Math.max(0, x)), 1.6);

export function buildGraph(ctx: BaseAudioContext, bank: Bank): Graph {
  const G = (v = 1, to?: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const conv = (key: string, to: AudioNode, inGain: number, outGain: number) => {
    const i = G(inGain), o = G(outGain, to), c = ctx.createConvolver(); c.normalize = false; bank.when(key, e => { c.buffer = e.buf; }); i.connect(c); c.connect(o); return i;
  };
  // --- master: safety limiter, then a soft clip that only touches what the limiter lets through
  const shaper = ctx.createWaveShaper(), N = 4097, curve = new Float32Array(N), knee = 0.62, top = 0.86;
  for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 2 - 1, a = Math.abs(x) * 2; curve[i] = Math.sign(x) * (a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee))); }
  shaper.curve = curve; shaper.connect(ctx.destination);
  const pre = G(0.5, shaper); // the curve covers +-2
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -5; lim.knee.value = 4; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.12; lim.connect(G(0.72, pre));
  const master = G(1, lim);
  // --- music
  const glue = ctx.createDynamicsCompressor(); glue.threshold.value = -20; glue.knee.value = 12; glue.ratio.value = 2; glue.attack.value = 0.02; glue.release.value = 0.22;
  const duckDry = G(1, master), musicVol = G(1, duckDry); glue.connect(musicVol);
  const rumble = ctx.createBiquadFilter(); rumble.type = 'highpass'; rumble.frequency.value = 32; rumble.Q.value = 0.6; const air = ctx.createBiquadFilter(); air.type = 'highshelf'; air.frequency.value = 3600; air.gain.value = 6; const low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 140; low.gain.value = -2.5; const pres = ctx.createBiquadFilter(); pres.type = 'peaking'; pres.frequency.value = 2800; pres.Q.value = 0.7; pres.gain.value = 2.5; rumble.connect(low); low.connect(pres); pres.connect(air); air.connect(glue);
  const music = G(1, rumble);
  const hallIn = conv('r:hall', master, 1, 0.3);
  const duckWet = G(1, hallIn), hallVol = G(1, duckWet), hallSend = G(1, hallVol);
  const spring = conv('r:spring', music, 1, 0.42);
  const echo = G(1), dl = ctx.createDelay(2), fb = G(0.34), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; dl.delayTime.value = 0.33; echo.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(G(0.5, music));
  // --- effects
  const sfxVol = G(1, master), cab = conv('r:cab', sfxVol, 1, 0.26);
  const mech = G(1.7, sfxVol); mech.connect(cab);
  const reward = G(1, sfxVol); reward.connect(cab); const rw = G(0.55); reward.connect(rw); const rwVol = G(1, hallIn); rw.connect(rwVol);
  const roll = G(1, sfxVol); const rc = G(0.5, cab); roll.connect(rc);
  let first = true;
  const set = (p: AudioParam, v: number) => (first ? (p.value = v) : p.setTargetAtTime(v, ctx.currentTime, 0.03));
  return {
    music, hallSend, spring, echo, echoTime: dl.delayTime, mech, reward, roll,
    setVolume(v) {
      if (v.master !== undefined) set(master.gain, taper(v.master));
      if (v.music !== undefined) { set(musicVol.gain, taper(v.music)); set(hallVol.gain, taper(v.music)); }
      if (v.sfx !== undefined) { set(sfxVol.gain, taper(v.sfx)); set(rwVol.gain, taper(v.sfx)); }
      first = false;
    },
    duck(level, sec, at = ctx.currentTime) {
      for (const p of [duckDry.gain, duckWet.gain]) { p.cancelScheduledValues(at); p.setTargetAtTime(level, at, 0.035); p.setTargetAtTime(1, at + sec, 0.22); }
    },
  };
}

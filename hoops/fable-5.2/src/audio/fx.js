// RIM RIOT audio — small shared sub-graphs: the announcer's PA chain and the fire bed.
import { rnd } from './core.js';

// Arena PA colouring for the announcer: band-limit + presence, soft saturation, slapback echo, reverb send.
// Returns the input node.
export function buildVoiceChain(k, mix) {
  const vin = k.gain(0.5);
  const hp = k.bq('highpass', 160, 0.7), pk = k.bq('peaking', 2300, 0.9, 4.5), lo = k.bq('peaking', 240, 1, 3), lp = k.bq('lowpass', 6800, 0.6);
  const sat = k.shaper('soft');
  const post = k.gain(0.5);
  vin.connect(hp); hp.connect(lo); lo.connect(pk); pk.connect(lp); lp.connect(sat); sat.connect(post); post.connect(mix.voice);
  const dl = k.delay(0.118, 0.5), dlp = k.bq('lowpass', 2600, 0.6), dg = k.gain(0.26), fb = k.gain(0.3);
  post.connect(dl); dl.connect(dlp); dlp.connect(dg); dg.connect(mix.voice); dlp.connect(fb); fb.connect(dl);
  const send = k.gain(0.3);
  post.connect(send); send.connect(mix.voiceRev);
  return vin;
}

// Looping fire bed (roar + hiss + crackle). Returns { out, stop(t) }; fade out.gain to bring it in.
export function buildFire(k, dest, t) {
  const ctx = k.ctx;
  const out = k.gain(0);
  out.connect(dest);
  const srcs = [];
  const loop = (buffer, rate) => {
    const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.playbackRate.value = rate;
    s.start(t, rnd(buffer.duration - 0.5)); srcs.push(s); return s;
  };
  const voice = (buffer, rate, type, f, q, gain, depth, mrate) => {
    const s = loop(buffer, rate), b = k.bq(type, f, q), g = k.gain(gain);
    if (depth) { const m = loop(k.buf.slow, mrate), md = k.gain(gain * depth); m.connect(md); md.connect(g.gain); }
    s.connect(b); b.connect(g); g.connect(out);
  };
  voice(k.buf.pink, 0.8, 'bandpass', 240, 0.8, 0.42, 0.45, 2.4); // roar
  voice(k.buf.pink, 1.1, 'bandpass', 800, 1.0, 0.2, 0.5, 3.5); // flutter
  voice(k.buf.white, 1, 'bandpass', 3200, 0.8, 0.03, 0.5, 4.2); // hiss
  voice(k.buf.crackle, 1, 'highpass', 1400, 0.7, 0.5, 0, 0); // crackle
  voice(k.buf.crackle, 0.62, 'bandpass', 700, 0.9, 0.45, 0, 0); // pops
  return { out, stop(tt) { for (const s of srcs) { try { s.stop(tt); } catch (e) { /* ok */ } } } };
}

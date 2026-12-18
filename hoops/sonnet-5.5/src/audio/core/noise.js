// Pre-rendered noise buffers shared by every sound (rendered once at startup, 2.4 s each, about 10 ms).

/**
 * @param {BaseAudioContext} ctx
 * @returns {{white:AudioBuffer, pink:AudioBuffer, brown:AudioBuffer, crackle:AudioBuffer, dur:number}}
 */
export function createNoiseBank(ctx) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 2.4);
  const mk = () => ctx.createBuffer(1, len, sr);
  const white = mk(), pink = mk(), brown = mk(), crackle = mk();
  const w = white.getChannelData(0), p = pink.getChannelData(0), b = brown.getChannelData(0), c = crackle.getChannelData(0);
  // xorshift32 inlined: this runs synchronously in createAudio(), so it has to be fast
  let rs = 0x5eed1234 | 0;
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, br = 0, pm = 1e-9, bm = 1e-9;
  for (let i = 0; i < len; i++) {
    rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5;
    const x = (rs >>> 0) / 2147483648 - 1;
    w[i] = x;
    // Paul Kellet's economy pink filter
    b0 = 0.99886 * b0 + x * 0.0555179; b1 = 0.99332 * b1 + x * 0.0750759; b2 = 0.969 * b2 + x * 0.153852;
    b3 = 0.8665 * b3 + x * 0.3104856; b4 = 0.55 * b4 + x * 0.5329522; b5 = -0.7616 * b5 - x * 0.016898;
    const pv = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11;
    b6 = x * 0.115926;
    p[i] = pv; if (pv > pm) pm = pv; else if (-pv > pm) pm = -pv;
    br = (br + 0.02 * x) / 1.02;
    b[i] = br; if (br > bm) bm = br; else if (-br > bm) bm = -br;
  }
  const rand = () => { rs ^= rs << 13; rs ^= rs >>> 17; rs ^= rs << 5; return (rs >>> 0) / 4294967296; };
  // Crackle: sparse random pops (flames / sizzle). ~38 pops per second, each 1-6 ms of decaying noise.
  const pops = Math.floor(2.4 * 38);
  for (let n = 0; n < pops; n++) {
    const at = Math.floor(rand() * (len - sr * 0.02));
    const amp = Math.pow(rand(), 2.2) * 0.9 + 0.1;
    const dur = Math.floor(sr * (0.001 + rand() * 0.005));
    for (let i = 0; i < dur; i++) c[at + i] += (rand() * 2 - 1) * amp * Math.exp((-4 * i) / dur);
  }
  // normalise pink/brown, and make the loops seamless: crossfade the last 20 ms into the first
  const fade = Math.floor(sr * 0.02);
  const kp = 1 / pm, kb = 1 / bm;
  for (let i = 0; i < len; i++) { p[i] *= kp; b[i] *= kb; }
  for (const d of [w, p, b, c]) {
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      d[i] = d[i] * k + d[len - fade + i] * (1 - k);
    }
  }
  return { white, pink, brown, crackle, dur: len / sr };
}

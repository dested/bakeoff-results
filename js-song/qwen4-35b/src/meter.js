'use strict';

import { SR, Biquad } from './dsp.js';

function rlbWeighted(x) {
  const hp = new Biquad();
  hp.hp(38.3, 0.7071);
  const sh = new Biquad();
  sh.highShelf(1681, 1.3, 3.999);
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = sh.run(hp.run(x[i]));
  return out;
}

export function measureLUFS(L, R, sr) {
  const s = sr || SR;
  const wl = rlbWeighted(L);
  const wr = rlbWeighted(R);
  const block = Math.round(0.4 * s);
  const hop = Math.round(0.1 * s);
  const blocks = [];
  for (let start = 0; start + block <= wl.length; start += hop) {
    let el = 0;
    let er = 0;
    for (let i = start; i < start + block; i++) {
      el += wl[i] * wl[i];
      er += wr[i] * wr[i];
    }
    const g = (el + er) / block;
    blocks.push(g);
  }
  if (blocks.length === 0) return -Infinity;
  let sumAll = 0;
  for (const g of blocks) sumAll += g;
  const ungated = sumAll / blocks.length;
  const thrAbs = Math.pow(10, (-70 + 0.691) / 10);
  const thrRel = (ungated - 10) * Math.pow(10, 0.691 / 10);
  let kept = 0;
  let n = 0;
  for (const g of blocks) {
    if (g > thrAbs && g > thrRel) {
      kept += g;
      n++;
    }
  }
  if (n === 0) return -Infinity;
  return -0.691 + 10 * Math.log10(kept / n);
}

export function measurePeak(L, R) {
  let p = 0;
  for (let i = 0; i < L.length; i++) {
    const a = Math.abs(L[i]);
    if (a > p) p = a;
  }
  for (let i = 0; i < R.length; i++) {
    const a = Math.abs(R[i]);
    if (a > p) p = a;
  }
  return p;
}

export function measureRms(L, R) {
  let e = 0;
  for (let i = 0; i < L.length; i++) e += L[i] * L[i] + R[i] * R[i];
  return Math.sqrt(e / (2 * L.length));
}

export function bandEnergy(L, R, sr, lo, hi) {
  const n = L.length;
  const bp = [];
  for (let c = 0; c < 2; c++) {
    const b = new Biquad();
    b.hp(lo, 0.707);
    const b2 = new Biquad();
    b2.lp(hi, 0.707);
    bp.push([b, b2]);
  }
  const src = [L, R];
  let e = 0;
  for (let c = 0; c < 2; c++) {
    for (let i = 0; i < n; i++) {
      const v = bp[c][1].run(bp[c][0].run(src[c][i]));
      e += v * v;
    }
  }
  return Math.sqrt(e / (2 * n));
}

export function sectionRms(L, R, sr, points) {
  const out = [];
  for (const p of points) {
    const a = Math.round(p[0] * sr);
    const b = Math.min(L.length, Math.round(p[1] * sr));
    let e = 0;
    let cnt = 0;
    for (let i = a; i < b; i++) {
      e += L[i] * L[i] + R[i] * R[i];
      cnt += 2;
    }
    out.push([p[2], cnt > 0 ? Math.sqrt(e / cnt) : 0]);
  }
  return out;
}
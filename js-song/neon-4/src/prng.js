'use strict';

// Deterministic PRNG (Mulberry32) for 100% reproducible synthesis, noise, and humanization.
class PRNG {
  constructor(seed = 0x51A7E202) {
    this.state = seed >>> 0;
  }

  // Uniform [0, 1)
  next() {
    let t = (this.state += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Uniform [-1, 1)
  signed() {
    return this.next() * 2 - 1;
  }

  // Uniform [min, max)
  range(min, max) {
    return min + this.next() * (max - min);
  }

  // Approximate Gaussian (mean 0, std ~1) via Irwin-Hall (sum of 4 uniforms)
  gauss() {
    return (this.next() + this.next() + this.next() + this.next() - 2.0) * 0.8660254;
  }

  // TPDF dither noise in [-1, 1]
  tpdf() {
    return this.next() - this.next();
  }

  // Spawn an independent child PRNG from a string label or integer salt
  fork(salt) {
    let h = this.state ^ 0x9E3779B9;
    if (typeof salt === 'string') {
      for (let i = 0; i < salt.length; i++) {
        h = Math.imul(h ^ salt.charCodeAt(i), 0x01000193);
      }
    } else {
      h = Math.imul(h ^ (salt >>> 0), 0x85EBCA6B);
    }
    h ^= h >>> 13;
    h = Math.imul(h, 0xC2B2AE35);
    h ^= h >>> 16;
    return new PRNG(h >>> 0);
  }
}

module.exports = { PRNG };

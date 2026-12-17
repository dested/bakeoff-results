// A 128 x 32 dot-matrix display, the kind in a pinball backbox.
import type { Fx, Game } from '../engine/game.ts';

// 5x7 font, one string per glyph: rows of 5 bits, top to bottom
const F: Record<string, string> = {
  A: '0111010001100011111110001100011000',
  B: '11110100011000111110100011000111110',
  C: '01110100011000010000100001000101110',
  D: '11110100011000110001100011000111110',
  E: '11111100001000011110100001000011111',
  F: '11111100001000011110100001000010000',
  G: '01110100011000010111100011000101111',
  H: '10001100011000111111100011000110001',
  I: '01110001000010000100001000010001110',
  J: '00111000100001000010000101001001100',
  K: '10001100101010011000101001001010001',
  L: '10000100001000010000100001000011111',
  M: '10001110111010110101100011000110001',
  N: '10001100011100110101100111000110001',
  O: '01110100011000110001100011000101110',
  P: '11110100011000111110100001000010000',
  Q: '01110100011000110001101011001001101',
  R: '11110100011000111110101001001010001',
  S: '01111100001000001110000010000111110',
  T: '11111001000010000100001000010000100',
  U: '10001100011000110001100011000101110',
  V: '10001100011000110001100010101000100',
  W: '10001100011000110101101011010101010',
  X: '10001100010101000100010101000110001',
  Y: '10001100011000101010001000010000100',
  Z: '11111000010001000100010001000011111',
  '0': '01110100011001110101110011000101110',
  '1': '00100011000010000100001000010001110',
  '2': '01110100010000100010001000100011111',
  '3': '11111000100010000010000011000101110',
  '4': '00010001100101010010111110001000010',
  '5': '11111100001111000001000011000101110',
  '6': '00110010001000011110100011000101110',
  '7': '11111000010001000100010000100001000',
  '8': '01110100011000101110100011000101110',
  '9': '01110100011000101111000010001001100',
  '!': '00100001000010000100001000000000100',
  '?': '01110100010000100010001000000000100',
  '.': '00000000000000000000000000110001100',
  ',': '00000000000000000000001100010001000',
  ':': '00000011000110000000011000110000000',
  '-': '00000000000000011111000000000000000',
  '+': '00000001000010011111001000010000000',
  '/': '00000000010001000100010001000000000',
  x: '00000000001000101010001000101010001',
  "'": '00100001000100000000000000000000000',
  '*': '00000001001010101110101010010000000',
};

export const DMD_W = 128;
export const DMD_H = 32;

export class Dmd {
  canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private buf = new Float32Array(DMD_W * DMD_H);
  private queue: { text: string; sub?: string; big?: boolean }[] = [];
  private cur: { text: string; sub?: string; big?: boolean } | null = null;
  private age = 0;
  private shown = 0;
  private acc = 0;
  private dot = 6;
  color: [number, number, number] = [255, 160, 40];

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = DMD_W * this.dot;
    this.canvas.height = DMD_H * this.dot;
    this.g = this.canvas.getContext('2d')!;
  }

  handle(f: Fx) {
    if (f.t !== 'msg') return;
    if (f.big) {
      this.queue.length = 0;
      this.cur = null;
    }
    this.queue.push(f);
    if (this.queue.length > 3) this.queue.shift();
  }

  private width(s: string, k: number) {
    return s.length * 6 * k - k;
  }

  private text(s: string, x: number, y: number, k = 1, v = 1) {
    for (const ch of s) {
      const glyph = F[ch] ?? F[ch.toUpperCase()];
      if (glyph) {
        for (let r = 0; r < 7; r++)
          for (let c = 0; c < 5; c++) {
            if (glyph[r * 5 + c] !== '1') continue;
            for (let j = 0; j < k; j++)
              for (let i = 0; i < k; i++) {
                const px = x + c * k + i;
                const py = y + r * k + j;
                if (px >= 0 && px < DMD_W && py >= 0 && py < DMD_H) this.buf[py * DMD_W + px] = v;
              }
          }
      }
      x += 6 * k;
    }
  }

  private center(s: string, y: number, k = 1, v = 1) {
    this.text(s, Math.round((DMD_W - this.width(s, k)) / 2), y, k, v);
  }

  /** returns true when the canvas changed */
  update(game: Game, dt: number, time: number, idle?: string): boolean {
    this.shown += (game.score - this.shown) * Math.min(1, dt * 12);
    if (Math.abs(game.score - this.shown) < 20) this.shown = game.score;
    if (this.cur) {
      this.age += dt;
      if (this.age > (this.cur.big ? 2.4 : 1.5) || (this.queue.length && this.age > 0.9)) this.cur = null;
    }
    if (!this.cur && this.queue.length) {
      this.cur = this.queue.shift()!;
      this.age = 0;
    }
    this.acc += dt;
    if (this.acc < 1 / 30) return false;
    this.acc = 0;
    this.buf.fill(0);
    const score = Math.round(this.shown / 10) * 10;
    const s = score.toLocaleString('en-US');
    if (idle) {
      this.center(idle, 6, this.width(idle, 2) <= DMD_W ? 2 : 1);
      this.center(Math.floor(time * 1.2) % 2 ? 'SHOOT THE KRAKEN' : 'PINBALL', 23);
    } else if (this.cur) {
      const c = this.cur;
      const up = c.text.toUpperCase();
      const k = this.width(up, 2) <= DMD_W ? 2 : 1;
      const slide = Math.max(0, 1 - this.age * 7);
      const flash = c.big && this.age < 0.6 && Math.floor(this.age * 14) % 2 === 0;
      const y = c.sub ? (k === 2 ? 4 : 8) : k === 2 ? 9 : 12;
      this.text(up, Math.round((DMD_W - this.width(up, k)) / 2 + slide * DMD_W), y, k, flash ? 0.35 : 1);
      if (c.sub) {
        const sub = c.sub.toUpperCase();
        const over = this.width(sub, 1) - (DMD_W - 4);
        // long lines scroll
        if (over > 0) this.text(sub, 2 - Math.round(over * Math.min(1, Math.max(0, (this.age - 0.35) / 1.2))), 22, 1, 0.75);
        else this.center(sub, 22, 1, 0.75);
      }
    } else {
      const k = this.width(s, 3) <= DMD_W ? 3 : 2;
      this.text(s, DMD_W - this.width(s, k) - 2, k === 3 ? 2 : 5, k);
      this.text(`BALL ${game.ballNo}`, 2, 25, 1, 0.7);
      const right = game.multiball ? 'MULTIBALL' : game.multiplier > 1 ? `BONUS ${game.multiplier}X` : 'PLAY';
      this.text(right, DMD_W - this.width(right, 1) - 2, 25, 1, game.multiball && Math.floor(time * 6) % 2 ? 0.3 : 0.7);
      const mode = Object.keys(game.modes)[0];
      if (mode) this.text(`${mode.toUpperCase()} ${Math.ceil(game.modes[mode])}`, 44, 25, 1, 0.7);
    }
    this.paint();
    return true;
  }

  private off: HTMLCanvasElement | null = null;

  private paint() {
    const g = this.g;
    const d = this.dot;
    if (!this.off) {
      // the unlit dots never change: draw them once
      this.off = document.createElement('canvas');
      this.off.width = this.canvas.width;
      this.off.height = this.canvas.height;
      const o = this.off.getContext('2d')!;
      o.fillStyle = '#0a0502';
      o.fillRect(0, 0, this.off.width, this.off.height);
      o.fillStyle = 'rgba(255,150,40,0.09)';
      for (let y = 0; y < DMD_H; y++)
        for (let x = 0; x < DMD_W; x++) {
          o.beginPath();
          o.arc(x * d + d / 2, y * d + d / 2, d * 0.3, 0, Math.PI * 2);
          o.fill();
        }
    }
    g.drawImage(this.off, 0, 0);
    const [r, gg, b] = this.color;
    for (let y = 0; y < DMD_H; y++)
      for (let x = 0; x < DMD_W; x++) {
        const v = this.buf[y * DMD_W + x];
        if (v <= 0) continue;
        g.fillStyle = `rgb(${r * v},${gg * v},${b * v})`;
        g.beginPath();
        g.arc(x * d + d / 2, y * d + d / 2, d * 0.46, 0, Math.PI * 2);
        g.fill();
      }
  }
}

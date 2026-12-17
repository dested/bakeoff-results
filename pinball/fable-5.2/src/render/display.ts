// The score display in the backbox, also shown in the HUD: a 160×40 dot matrix, or mechanical score reels.
import type { Fx, Game } from '../sim/game';
import { commas } from '../sim/expr';
import type { TableSpec } from '../sim/spec';
import { canvas, fontCss, rgba, type Ctx } from './art';

const DW = 160, DH = 40, S = 8;
interface Msg { text: string; sub?: string; t: number; secs: number; big: boolean; kind: string }

export class ScoreDisplay {
  readonly canvas: HTMLCanvasElement; private g: Ctx;
  private lo: HTMLCanvasElement; private q: Ctx;
  private dots: HTMLCanvasElement; private off: HTMLCanvasElement;
  private msgs: Msg[] = []; private shown = 0; private t = 0; private bonus: { amount: number; x: number; total: number; t: number } | null = null;
  private c1: string; private c2: string; private reels: boolean; private reel: number[] = [];
  private acc = 1; dirty = true; best = 0;

  constructor(private spec: TableSpec) {
    [this.canvas, this.g] = canvas(DW * S, DH * S); this.lo = canvas(DW, DH)[0]; this.q = this.lo.getContext('2d', { willReadFrequently: true })!; this.q.imageSmoothingEnabled = false;
    this.c1 = spec.theme.display?.color ?? spec.theme.colors.accent; this.c2 = spec.theme.display?.color2 ?? this.c1; this.reels = spec.theme.display?.style === 'reels';
    const [d, g] = canvas(DW * S, DH * S); const [c, k] = canvas(S, S);
    k.fillStyle = '#000'; k.fillRect(0, 0, S, S); k.globalCompositeOperation = 'destination-out'; k.beginPath(); k.arc(S / 2, S / 2, S * 0.42, 0, 7); k.fill();
    g.fillStyle = g.createPattern(c, 'repeat')!; g.fillRect(0, 0, d.width, d.height); this.dots = d;
    const [o, og] = canvas(DW * S, DH * S); og.fillStyle = '#060403'; og.fillRect(0, 0, o.width, o.height); og.fillStyle = rgba(this.c1, 0.075); for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { og.beginPath(); og.arc(x * S + S / 2, y * S + S / 2, S * 0.38, 0, 7); og.fill(); } this.off = o;
    try { this.best = Number(localStorage.getItem('best:' + spec.id)) || 0; } catch { /* private mode */ }
  }

  onFx(f: Fx) {
    const push = (text: string, sub?: string, secs = 1.6, big = false, kind = '') => { if (this.msgs.length > 2) this.msgs.splice(1, this.msgs.length - 2); if (big && this.msgs.length) this.msgs.length = 0; this.msgs.push({ text, sub, t: 0, secs, big, kind }); };
    switch (f.k) {
      case 'say': push(f.text, f.sub, f.secs, f.big); break;
      case 'ballStart': if (f.ball > 1) push('BALL ' + f.ball, undefined, 1.2); this.bonus = null; break;
      case 'gameStart': this.msgs.length = 0; this.shown = 0; this.bonus = null; break;
      case 'saved': push('BALL SAVED', undefined, 1.3); break;
      case 'bonus': this.msgs.length = 0; if (f.amount > 0) this.bonus = { ...f, t: 0 }; break;
      case 'gameOver': this.bonus = null; this.msgs.length = 0; push(f.score > this.best && f.score > 0 ? 'NEW HIGH SCORE' : 'GAME OVER', commas(f.score), 4, true);
        if (f.score > this.best) { this.best = f.score; try { localStorage.setItem('best:' + this.spec.id, String(f.score)); } catch { /* private mode */ } } break;
      case 'tiltWarning': push('DANGER', undefined, 0.9); break;
      case 'tilt': push('TILT', undefined, 3, true); break;
    }
  }

  private text(s: string, x: number, y: number, size: number, align: CanvasTextAlign = 'center', font = 'Jersey 10') { const q = this.q; q.font = fontCss(font, size); q.textAlign = align; q.textBaseline = 'middle'; q.fillText(s, x, y); }
  private fit(s: string, max: number, size: number, font = 'Jersey 10') { this.q.font = fontCss(font, size); const w = this.q.measureText(s).width; return w > max ? Math.max(8, Math.floor((size * max) / w)) : size; }

  update(dt: number, g: Game | null, rate = 30) {
    this.t += dt; this.acc += dt; if (this.acc < 1 / rate) return; const step = this.acc; this.acc = 0; this.dirty = true;
    if (g) { const d = g.score - this.shown; this.shown = Math.abs(d) < 10 ? g.score : this.shown + Math.ceil((d * Math.min(1, step * 9)) / 10) * 10; if (d < 0) this.shown = g.score; }
    if (this.reels) { this.drawReels(step, g); return; }
    const q = this.q; q.globalAlpha = 1; q.fillStyle = '#000'; q.fillRect(0, 0, DW, DH); q.fillStyle = '#fff';
    const m = this.msgs[0];
    if (m) {
      m.t += step; const k = Math.min(1, m.t / 0.16), out = Math.min(1, (m.secs - m.t) / 0.12);
      q.save(); q.beginPath(); const h = DH * Math.max(0, Math.min(k, out)); q.rect(0, (DH - h) / 2, DW, h); q.clip();
      if (m.big) { for (let i = 0; i < 24; i++) { const a = i * 0.2618 + m.t * 1.4; q.globalAlpha = 0.2; q.beginPath(); q.moveTo(80, 20); q.lineTo(80 + Math.cos(a) * 120, 20 + Math.sin(a) * 120); q.lineTo(80 + Math.cos(a + 0.12) * 120, 20 + Math.sin(a + 0.12) * 120); q.fill(); } q.globalAlpha = 1; }
      const blink = m.big && m.t < 0.8 && (m.t * 10) % 1 < 0.35; if (!blink) {
        const sz = this.fit(m.text, DW - 8, m.sub ? (m.big ? 30 : 26) : 36); if (m.big) { q.strokeStyle = '#000'; q.lineWidth = 3; q.font = fontCss('Jersey 10', sz); q.textAlign = 'center'; q.textBaseline = 'middle'; q.strokeText(m.text, 80, m.sub ? 15 : 20); }
        this.text(m.text, 80, m.sub ? 14 : 20, sz); if (m.sub) this.text(m.sub, 80, 32, this.fit(m.sub, DW - 8, 14));
      }
      q.restore(); if (m.t >= m.secs) this.msgs.shift();
    } else if (this.bonus) {
      const b = this.bonus; b.t += step; const k = Math.min(1, b.t / 1.5); this.text('BONUS', 80, 8, 14); this.text(commas(Math.floor((b.amount * k) / 10) * 10) + (b.x > 1 && k >= 1 ? `  × ${b.x}` : ''), 80, 25, 26);
    } else if (g && g.phase !== 'over') {
      const s = commas(this.shown); this.text(s, 80, 15, this.fit(s, DW - 10, 34));
      q.globalAlpha = 0.75; this.text(`BALL ${g.ballNo}`, 4, 35, 12, 'left'); const goal = g.goal();
      if (g.multiball) this.text('MULTIBALL', 156, 35, 12, 'right'); else if (goal) { const gt = goal.text.toUpperCase(); this.text(gt, 156, 35, this.fit(gt, 112, 12), 'right'); if (goal.progress !== null) { q.globalAlpha = 0.5; q.fillRect(0, 39, DW * goal.progress, 1); } }
      if (g.saveUntil > g.world.tick && (this.t * 4) % 1 < 0.6 && g.phase === 'play') { q.globalAlpha = 1; q.fillRect(0, 0, 2, 2); q.fillRect(DW - 2, 0, 2, 2); }
    } else {
      const p = Math.floor(this.t / 3.2) % 3, u = (this.t % 3.2) / 3.2, y = u < 0.08 ? 20 + (1 - u / 0.08) * 40 : 20;
      if (p === 0) this.text(this.spec.name, 80, y, this.fit(this.spec.name, DW - 8, 36)); else if (p === 1) { this.text('HIGH SCORE', 80, y - 10, 14); this.text(commas(this.best), 80, y + 6, 24); } else if ((this.t * 2) % 1 < 0.7) this.text('PRESS START', 80, y, 28);
    }
    this.blit();
  }

  private blit() {
    const q = this.q, im = q.getImageData(0, 0, DW, DH), d = im.data; // crisp dots: four brightness levels
    const a = hex(this.c1), b = hex(this.c2);
    for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) { const i = (y * DW + x) * 4, v = Math.round((d[i] / 255) * 3) / 3, k = y / DH; d[i] = (a[0] + (b[0] - a[0]) * k) * v; d[i + 1] = (a[1] + (b[1] - a[1]) * k) * v; d[i + 2] = (a[2] + (b[2] - a[2]) * k) * v; d[i + 3] = v > 0 ? 255 : 0; }
    q.putImageData(im, 0, 0);
    const g = this.g; g.globalCompositeOperation = 'source-over'; g.drawImage(this.off, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(this.lo, 0, 0, DW * S, DH * S); g.drawImage(this.dots, 0, 0);
  }

  private drawReels(dt: number, gm: Game | null) {
    const g = this.g, W = DW * S, H = DH * S, n = 7, w = 138, h = 196, x0 = (W - n * (w + 8)) / 2, y0 = 34;
    g.fillStyle = '#1a0f08'; g.fillRect(0, 0, W, H); const s = String(Math.floor(this.shown)).padStart(n, '0').slice(-n);
    for (let i = 0; i < n; i++) {
      const d = +s[i]; let r = this.reel[i] ?? 0; let df = (d - r + 10) % 10; if (df > 0.01) r = (r + Math.min(df, dt * 18)) % 10; else r = d; this.reel[i] = r;
      const x = x0 + i * (w + 8); g.save(); g.beginPath(); g.roundRect(x, y0, w, h, 10); g.clip(); g.fillStyle = '#efe3c4'; g.fillRect(x, y0, w, h); g.fillStyle = '#16110c'; g.font = fontCss('Barlow Condensed', 178); g.textAlign = 'center'; g.textBaseline = 'middle';
      const f = r - Math.floor(r); for (const k of [0, 1]) g.fillText(String((Math.floor(r) + k) % 10), x + w / 2, y0 + h / 2 + 8 + (k - f) * h);
      const sh = g.createLinearGradient(0, y0, 0, y0 + h); sh.addColorStop(0, 'rgba(0,0,0,.75)'); sh.addColorStop(0.3, 'rgba(0,0,0,0)'); sh.addColorStop(0.7, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.75)'); g.fillStyle = sh; g.fillRect(x, y0, w, h); g.restore();
    }
    const m = this.msgs[0]; let t = gm && gm.phase !== 'over' ? `BALL ${gm.ballNo} IN PLAY` : 'GAME OVER'; if (m) { m.t += dt; t = m.text; if (m.t > m.secs) this.msgs.shift(); } else if (gm && gm.phase !== 'over') { const q = gm.goal(); if (q && Math.floor(this.t / 3) % 2) t = q.text.toUpperCase(); }
    g.fillStyle = this.c1; g.font = fontCss(this.spec.theme.font?.label, 54); g.textAlign = 'center'; g.textBaseline = 'middle'; const tw = g.measureText(t).width; if (tw > W - 60) g.font = fontCss(this.spec.theme.font?.label, (54 * (W - 60)) / tw); g.fillText(t, W / 2, H - 42);
  }
}
const hexC = new Map<string, number[]>();
function hex(c: string) { let h = hexC.get(c); if (!h) { const s = rgba(c, 1).match(/\d+/g)!.map(Number); h = [s[0], s[1], s[2]]; hexC.set(c, h); } return h; }

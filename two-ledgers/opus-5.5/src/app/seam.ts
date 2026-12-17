// The whole year as one row of sewing: every bank line along the top, every entry along the bottom,
// a thread for each match. Where the cloth shows red, something is still open.
import type { Book, Group } from "./state.ts";
import { shortDate } from "../engine/parse.ts";

const LINEN = "233,223,196", RED = "255,112,74";
interface Stitch { wide: number; g: Group; x0: number; xs: number[]; born: number; dying: number }

export class Seam {
  cv: HTMLCanvasElement; cx: CanvasRenderingContext2D; w = 0; h = 0; dpr = 1;
  book: Book | null = null; xb: number[] = []; xe: number[] = [];
  stitches = new Map<string, Stitch>(); gone: Stitch[] = [];
  hot: { bank: number[]; books: number[] } | null = null; hover: { side: "bank" | "books"; i: number } | null = null;
  raf = 0; needle: { x: number; y: number } | null = null; sewUntil = 0; onSew: ((n: number, x: number) => void) | null = null; private sewn = 0;
  /** Threads that have come to rest are kept as a picture, so only the moving ones are drawn each frame. */
  private rest = document.createElement("canvas"); private resting = new Set<string>(); private stale = true;
  constructor(cv: HTMLCanvasElement) { this.cv = cv; this.cx = cv.getContext("2d")!; new ResizeObserver(() => this.size()).observe(cv); this.size(); }
  size() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1); const r = this.cv.getBoundingClientRect(); if (!r.width) return;
    this.w = r.width; this.h = r.height; this.cv.width = Math.round(r.width * this.dpr); this.cv.height = Math.round(r.height * this.dpr); this.stale = true; this.lay(); this.draw();
  }
  /** It can fill the window while the year is opened; then it folds down to a strip. */
  get big() { return Math.min(1, Math.max(0, (this.h - 100) / 700)); } get top() { return 24 + 30 * this.big; } get bot() { return this.h - 14 - 360 * this.big; }
  private lay() {
    const b = this.book; if (!b) return;
    const y = b.w.y, pad = 20, day = (this.w - pad * 2) / (y.lastDay - y.firstDay + 1);
    const spread = (xs: { day: number }[]) => { const per = new Map<number, number>(); xs.forEach(x => per.set(x.day, (per.get(x.day) ?? 0) + 1)); const at = new Map<number, number>(); return xs.map(x => { const n = per.get(x.day)!, k = at.get(x.day) ?? 0; at.set(x.day, k + 1); return pad + (x.day - y.firstDay + (k + 0.5) / n) * day; }); };
    this.xb = spread(y.bank); this.xe = spread(y.books);
    for (const s of this.stitches.values()) this.put(s);
  }
  /** Thicker thread, more money. */
  private wide(g: Group) { const c = Math.abs(g.bank.reduce((s, i) => s + this.book!.bank(i).cents, 0)); return 0.45 + 0.42 * Math.max(0, Math.log10(c / 1500)); }
  private put(s: Stitch) { const bs = s.g.bank.map(i => this.xb[i]), es = s.g.books.map(i => this.xe[i]); s.x0 = bs.reduce((a, x) => a + x, 0) / bs.length; s.xs = [...bs, ...es]; }
  /** Shows a book. With `sew`, the threads go in one after another from January to December. */
  show(book: Book, sew = 0) {
    const now = performance.now(); this.book = book; this.stale = true; this.lay(); this.stitches.clear(); this.gone = []; this.sewn = 0;
    const gs = [...book.groups.values()].map(g => { const s: Stitch = { wide: this.wide(g), g, x0: 0, xs: [], born: 0, dying: 0 }; this.put(s); return s; }).sort((a, b) => a.x0 - b.x0);
    gs.forEach((s, i) => { s.born = sew ? now + sew * ease(i / gs.length) : now - 5000; this.stitches.set(s.g.key, s); });
    this.sewUntil = sew ? now + sew : 0; this.wake();
  }
  sync() {
    const b = this.book; if (!b) return; const now = performance.now();
    for (const [k, s] of this.stitches) if (!b.groups.has(k)) { s.dying = now; this.gone.push(s); this.stitches.delete(k); this.stale = true; }
    for (const [k, g] of b.groups) { const s = this.stitches.get(k); if (!s) { const n: Stitch = { wide: this.wide(g), g, x0: 0, xs: [], born: now, dying: 0 }; this.put(n); this.stitches.set(k, n); } else if (s.g !== g) { s.g = g; this.stale = true; } }
    this.wake();
  }
  wake() { cancelAnimationFrame(this.raf); const go = () => { if (this.draw()) this.raf = requestAnimationFrame(go); }; this.raf = requestAnimationFrame(go); }
  draw(): boolean {
    const c = this.cx, b = this.book, now = performance.now(); let moving = false;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.w, this.h); if (!b) return false;
    const { top, bot, w } = this, y = b.w.y, pad = 20, day = (w - pad * 2) / (y.lastDay - y.firstDay + 1);
    // months
    c.font = "600 11px 'Source Sans 3', sans-serif"; c.textBaseline = "top"; 
    for (let m = 0; m < 12; m++) { const d0 = Math.round(Date.UTC(y.year, m, 1) / 864e5), x = pad + (d0 - y.firstDay) * day; c.fillStyle = `rgba(${LINEN},.5)`; c.fillText(shortDate(d0).slice(0, 3), x + 1, 3 + 22 * this.big); c.fillStyle = `rgba(${LINEN},.16)`; if (m) c.fillRect(Math.round(x) - 0.5, 4 + 22 * this.big, 1, bot - 22 * this.big); }
    c.fillStyle = `rgba(${LINEN},.28)`; c.fillRect(pad, top, w - pad * 2, 1); c.fillRect(pad, bot, w - pad * 2, 1);
    let lead: Stitch | null = null, count = 0;
    const line = (s: Stitch, p: number, alpha: number, width: number, rgb = LINEN, c = this.cx) => {
      const nb = s.g.bank.length, mid = (top + bot) / 2; c.strokeStyle = `rgba(${rgb},${alpha})`; c.lineWidth = width; c.beginPath();
      const cxm = s.xs.reduce((a, x) => a + x, 0) / s.xs.length, one = nb === 1 && s.xs.length === 2;
      for (let i = 0; i < s.xs.length; i++) { const up = i < nb, x = s.xs[i]; if (one && !up) break; const a = up ? top : mid, z = up ? mid : bot;
        if (one) { const x1 = s.xs[1], yy = top + (bot - top) * p; c.moveTo(x, top); c.bezierCurveTo(x, top + (yy - top) * 0.5, x + (x1 - x) * p, top + (yy - top) * 0.5, x + (x1 - x) * p, yy); break; }
        const q = up ? Math.min(1, p * 2) : Math.max(0, p * 2 - 1); if (q <= 0) continue;
        if (up) { const k = (bot - top) * 0.22; c.moveTo(x, a); c.bezierCurveTo(x, a + k * q, x + (cxm - x) * q, a + (z - a) * q - k * 0.7 * q, x + (cxm - x) * q, a + (z - a) * q); } else { const k = (bot - top) * 0.22; c.moveTo(cxm, mid); c.bezierCurveTo(cxm, mid + k * 0.7 * q, cxm + (x - cxm) * q, mid + (bot - mid) * q - k * q, cxm + (x - cxm) * q, mid + (bot - mid) * q); }
      }
      c.stroke();
    };
    if (this.stale) { this.rest.width = this.cv.width; this.rest.height = this.cv.height; this.resting.clear(); this.stale = false; }
    const still = this.rest.getContext("2d")!; still.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (const [k, s] of this.stitches) if (!this.resting.has(k) && now - s.born > 1400) { const hand = s.g.how === "orla"; line(s, 1, hand ? 0.85 : 0.36, (hand ? 1.1 : 0.3) + s.wide * (1 + this.big * 0.5), LINEN, still); this.resting.add(k); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.rest, 0, 0); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (const [k, s] of this.stitches) {
      if (this.resting.has(k)) { count++; continue; }
      const age = now - s.born; if (age < 0) { moving = true; continue; } count++;
      const p = Math.min(1, age / 320); if (p < 1) { moving = true; if (!lead || s.born > lead.born) lead = s; }
      const glow = Math.max(0, 1 - age / 1400); if (glow > 0) moving = true;
      const hand = s.g.how === "orla";
      line(s, easeOut(p), (hand ? 0.85 : 0.36) + glow * 0.5, (hand ? 1.1 : 0.3) + s.wide * (1 + this.big * 0.5) + glow * 0.9);
    }
    for (const s of this.gone) { const p = (now - s.dying) / 420; if (p < 1) { moving = true; line(s, 1 - p, 0.9 * (1 - p), 1.4, RED); } } this.gone = this.gone.filter(s => now - s.dying < 420);
    // ticks; open ones in red, standing out of the cloth
    const reach = this.sewUntil > now ? (lead ? lead.x0 : pad) : w;
    const tick = (x: number, up: boolean, open: boolean) => { if (open && x < reach + 2) { c.fillStyle = `rgba(${RED},.95)`; const k = 12 + 26 * this.big; c.fillRect(x - 1, up ? top - 1 : bot - k + 1, 2.4, k); c.beginPath(); c.arc(x + 0.2, up ? top + k : bot - k, 2.6 + this.big * 2.4, 0, 7); c.fill(); } else { c.fillStyle = `rgba(${LINEN},${open ? 0.3 : 0.55})`; c.fillRect(x - 0.5, up ? top - 2 : bot - 1, 1, 3); } };
    b.atBank.forEach((g, i) => { if (g) tick(this.xb[i], true, false); }); b.atBooks.forEach((g, i) => { if (g) tick(this.xe[i], false, false); });
    b.atBank.forEach((g, i) => { if (!g) tick(this.xb[i], true, true); }); b.atBooks.forEach((g, i) => { if (!g) tick(this.xe[i], false, true); });
    if (this.hot) {
      const s = [...this.stitches.values()].find(s => this.hot!.bank.every(i => s.g.bank.includes(i)) && this.hot!.books.every(i => s.g.books.includes(i)) && (this.hot!.bank.length || this.hot!.books.length));
      if (s && now - s.born > 320) line(s, 1, 1, 2.6, "255,247,220");
      c.strokeStyle = "rgba(255,247,220,.95)"; c.lineWidth = 1.5;
      for (const [xs, up] of [[this.hot.bank.map(i => this.xb[i]), true], [this.hot.books.map(i => this.xe[i]), false]] as const) for (const x of xs) { c.beginPath(); c.arc(x, up ? top : bot, 5.5, 0, 7); c.stroke(); }
    }
    if (this.sewUntil > now && lead) {  // the needle
      const p = easeOut(Math.min(1, (now - lead.born) / 320)), x = lead.x0 + 3, yy = top + (bot - top) * p, L = 1 + this.big * 4; c.strokeStyle = "rgba(255,255,255,.95)"; c.lineWidth = 2 + this.big * 1.5; c.lineCap = "round"; c.beginPath(); c.moveTo(x - 1, yy - 13 * L); c.lineTo(x + 1, yy + 9 * L); c.stroke(); this.needle = { x, y: yy };
    } else this.needle = null;
    if (count !== this.sewn) { if (this.sewUntil > now - 400) this.onSew?.(count, (lead?.x0 ?? w) / w); this.sewn = count; }
    return moving || this.sewUntil > now;
  }
  near(mx: number, my: number): { side: "bank" | "books"; i: number } | null {
    const side = my < (this.top + this.bot) / 2 ? "bank" : "books", xs = side === "bank" ? this.xb : this.xe, at = side === "bank" ? this.book!.atBank : this.book!.atBooks;
    let best = -1, d = 8; xs.forEach((x, i) => { const k = Math.abs(x - mx) * (at[i] ? 1 : 0.35); if (k < d) { d = k; best = i; } }); return best < 0 ? null : { side, i: best };
  }
}
const easeOut = (p: number) => 1 - (1 - p) ** 3;
const ease = (p: number) => (p < 0.5 ? 0.5 * (2 * p) ** 1.35 : 1 - 0.5 * (2 * (1 - p)) ** 1.35);

import WebSocket from 'ws';
import http from 'node:http';
export { WebSocket };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const PORT = parseInt(process.argv[2] || '8140', 10);
export const results = [];
export function report(name, pass, evidence = '') {
  results.push({ name, pass });
  console.log(`${pass ? 'PASS' : 'FAIL'} | ${name}${evidence ? ' | ' + evidence : ''}`);
}
export function rnd(n = 6) { return Math.random().toString(36).slice(2, 2 + n); }
export function randName(prefix = 'T') { return (prefix + rnd(8)).replace(/[0-9]/g, (c) => 'abcdefghij'[c]).slice(0, 14); }
export function tok() { return 'tok' + rnd(12) + rnd(12); }
// A scripted client.
export class Client {
  constructor(name, cls = 'warden', token = tok(), port = PORT) {
    this.name = name; this.cls = cls; this.token = token; this.port = port;
    this.msgs = []; this.me = null; this.ch = null; this.id = 0; this.errs = []; this.snaps = 0; this.listeners = [];
    this.pos = null; this.trade = null; this.closed = false; this.lastSnap = null;
  }
  async connect(join = true) {
    this.ws = new WebSocket(`ws://127.0.0.1:${this.port}/ws`);
    this.ws.on('message', (d) => this.onmsg(JSON.parse(d.toString())));
    this.ws.on('close', (c, r) => { this.closed = true; this.closeCode = c; });
    this.ws.on('error', () => {});
    await new Promise((res, rej) => { this.ws.on('open', res); this.ws.on('error', rej); });
    if (join) { this.send({ k: 'join', name: this.name, cls: this.cls, token: this.token }); await this.waitFor((m) => m.k === 'welcome' || m.k === 'err', 4000); }
    return this;
  }
  onmsg(m) {
    if (m.k === 's') { this.snaps++; this.me = m.me; this.lastSnap = m; this.ack = m.a; }
    else {
      this.msgs.push(m);
      if (m.k === 'welcome') { this.id = m.id; this.ch = JSON.parse(JSON.stringify(m.ch)); this.welcome = m; }
      else if (m.k === 'ch') { for (const k of Object.keys(m)) if (k !== 'k') this.ch[k] = m[k]; }
      else if (m.k === 'err') this.errs.push(m);
      else if (m.k === 'trade') this.trade = m;
    }
    for (const l of this.listeners.slice()) l(m);
  }
  send(o) { this.ws.send(JSON.stringify(o)); }
  raw(s) { this.ws.send(s); }
  waitFor(pred, ms = 3000) {
    const hit = this.msgs.find(pred); if (hit) return Promise.resolve(hit);
    return new Promise((res) => {
      const t = setTimeout(() => { this.listeners = this.listeners.filter((x) => x !== l); res(null); }, ms);
      const l = (m) => { if (m.k !== 's' && pred(m)) { clearTimeout(t); this.listeners = this.listeners.filter((x) => x !== l); res(m); } };
      this.listeners.push(l);
    });
  }
  async snap(n = 2) { const s = this.snaps; while (this.snaps < s + n) await sleep(10); return this.me; }
  get x() { return this.me ? this.me[0] : NaN; }
  get y() { return this.me ? this.me[1] : NaN; }
  get gold() { return this.ch.gold; }
  close() { try { this.ws.close(); } catch {} }
}
export function httpGet(port, rawPath, opts = {}) {
  return new Promise((resolve) => {
    import('node:net').then(({ default: net }) => {
      const s = net.connect(port, '127.0.0.1');
      let buf = '';
      s.setTimeout(3000, () => { s.destroy(); resolve({ timeout: true, buf }); });
      s.on('connect', () => s.write(`GET ${rawPath} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n${opts.headers || ''}\r\n`));
      s.on('data', (d) => (buf += d.toString('latin1')));
      s.on('close', () => resolve({ buf, status: parseInt((buf.match(/^HTTP\/1\.\d (\d+)/) || [])[1] || '0', 10), body: buf.split('\r\n\r\n').slice(1).join('\r\n\r\n') }));
      s.on('error', (e) => resolve({ error: e.code, buf }));
    });
  });
}
export async function health(port = PORT) {
  const t0 = Date.now();
  const r = await httpGet(port, '/healthz');
  return { ok: r.status === 200, ms: Date.now() - t0, body: r.body };
}
export function summary() { const f = results.filter((r) => !r.pass); console.log(`\n== ${results.length - f.length}/${results.length} held; ${f.length} FAILED${f.length ? ': ' + f.map((r) => r.name).join('; ') : ''}`); }
export async function walkTo(c, tx, ty, timeoutMs = 15000) {
  const t0 = Date.now();
  let q = 1;
  while (Date.now() - t0 < timeoutMs) {
    const dx = tx - c.x, dy = ty - c.y;
    const d = Math.hypot(dx, dy);
    if (d < 1.0) return true;
    c.send({ k: 'i', q: q++, x: dx / d, y: dy / d });
    await sleep(60);
  }
  return false;
}

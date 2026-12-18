// Shared client state singleton + small helpers.
export const G = {
  params: new URLSearchParams(location.search),
  film: false, lowfx: false,
  ws: null, connected: false, joined: false, cred: null, reconnecting: false,
  id: 0, ch: null, S: null,
  me: { x: 0, y: 0, hp: 1, maxHp: 1, res: 0, maxRes: 1, spd: 6.4, fl: 0, barrier: 0 },
  ents: new Map(), npcs: [], wps: [], drops: new Map(),
  party: { id: 0, leader: 0, m: [] },
  serverOffset: null, latestT: 0, rtt: 80, tickMs: 50,
  cd: {}, cdTotal: {},
  target: null,
  chat: [], boss: { phase: 1, br: [1, 1, 1, 1], engaged: false },
  zone: 0, time: 0, lastHitAt: 0,
  hooks: {},
};
export const FLAG = { DEAD: 1, STUN: 2, ROOT: 4, FORCED: 8, CHANNEL: 16, INVULN: 32, SLOW: 64, BARRIER: 128 };
export const nowMs = () => performance.now();
export function on(name, fn) { (G.hooks[name] ||= []).push(fn); }
export function emit(name, ...a) { const l = G.hooks[name]; if (l) for (const f of l) { try { f(...a); } catch (e) { console.error('hook', name, e); } } }
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export function lerpAngle(a, b, t) { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; }
export function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

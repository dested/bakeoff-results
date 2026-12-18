// Autopilot (?auto=1) and the self-playing film (?film=1): a Brain drives the real client through the real network protocol.
import { G, on, nowMs, emit } from './state.js';
import { Brain } from '../shared/brain.js';
import { connect, send } from './net.js';
import { castSlot } from './input.js';
import { R, applyCamera } from './render.js';
import { Sound } from './audio.js';

let brain = null, acc = 0, mv = [0, 0], t0 = 0, phase = 'town', flags = {}, lastCamT = 0;
const log = (s) => { (window.__filmLog ||= []).push(`${((nowMs() - t0) / 1000).toFixed(1)} ${s}`); };
on('raw', (m) => { if (brain) brain.onMessage(m); });
export const Film = {
  start() {
    G.noReconnect = false;
    const go = () => connect({ film: true, name: 'film', cls: 'emberist', token: 'film-session-0000' });
    go();
    // the real login screen is skipped; audio unlock + a gentle fade-in so the first frame is not a pop
    const f = document.getElementById('filmfade'); if (f) { f.style.transition = 'none'; f.style.opacity = '1'; requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transition = 'opacity 1.2s'; f.style.opacity = '0'; })); }
    document.getElementById('login')?.classList.add('hidden');
  },
  onWelcome() {
    brain = new Brain({ huntSecs: 9999, seed: G.id * 7919, boss: !!G.film, kindler: false });
    window.__brain = brain; t0 = nowMs(); acc = 0; phase = G.film ? 'town' : 'auto'; flags = {};
    if (G.welcomeMsg) brain.onMessage({ ...G.welcomeMsg, ch: JSON.parse(JSON.stringify(G.welcomeMsg.ch)) });
    if (G.film) { R.viewH = 25; applyCamera(); log('welcome'); document.querySelector('.topbtns')?.classList.add('hidden'); }
  },
  moveDir() { return mv; },
  update(dt, now) {
    if (!brain) return;
    const t = (nowMs() - t0) / 1000;
    // camera: slowly tighten for the boss fight
    if (G.film) {
      R.camAz = Math.PI / 4 + (phase === 'town' ? Math.sin(t * 0.45) * 0.07 * Math.max(0, 1 - t / 7) : 0);
      const target = phase === 'boss' ? (flags.victory ? 24 : 18.5) : phase === 'town' ? 21 : 20;
      R.viewH += (target - R.viewH) * Math.min(1, dt * 0.6); if (now - lastCamT > 50) { applyCamera(); lastCamT = now; }
    }
    acc += dt;
    if (acc < 0.05) return; acc = 0;
    brain.now = t;
    let out = { dx: 0, dy: 0 };
    if (!G.film) out = brain.tick(t);
    else out = filmStep(t);
    mv = [out.dx || 0, out.dy || 0];
    for (const m of brain.msgs) {
      if (m.k === 'c') { const slot = G.ch.bar.indexOf(m.s); if (slot >= 0) { castSlot(slot, m.x, m.y, m.t); continue; } }
      send(m);
    }
    brain.msgs = [];
  },
};
function filmStep(t) {
  const me = G.me;
  switch (phase) {
    case 'town': {
      if (t > 1.0 && !flags.wave) { flags.wave = 1; send({ k: 'emote', e: 'wave' }); }
      if (t > 5.0 && !flags.cheer) { flags.cheer = 1; send({ k: 'emote', e: 'cheer' }); }
      if (t > 6.4) { phase = 'walk'; log('walk'); }
      return { dx: 0, dy: 0 };
    }
    case 'walk': {
      const g = brain.goto(172, 468, 2.0);
      if (g.arrived || Math.hypot(me.x - 172, me.y - 465) < 4.2) { if (!flags.wp) { flags.wp = 1; send({ k: 'wp', id: 'wp_vaults' }); phase = 'port'; flags.tPort = t; log('waypoint'); } return { dx: 0, dy: 0 }; }
      return g;
    }
    case 'port': {
      if (me.y < 120) { phase = 'boss'; brain.opts.target = [160, 44]; brain.state = 'out'; brain.huntUntil = 1e9; brain.townTasks = ['go']; brain.path = null; log('lair'); send({ k: 'chat', ch: 'say', text: 'Stay in the light, everyone!' }); return { dx: 0, dy: 0 }; }
      if (t - flags.tPort > 2.2) { send({ k: 'wp', id: 'wp_vaults' }); flags.tPort = t; }
      return { dx: 0, dy: 0 };
    }
    case 'boss': {
      if (brain.state === 'town') { brain.state = 'out'; }
      if (brain.state === 'return') { brain.state = 'out'; brain.path = null; }
      let bossHere = false; for (const e of G.ents.values()) if (e.d === 'orvane') { bossHere = true; if (!flags.bossSeen) { flags.bossSeen = 1; log('boss in view'); } }
      if (flags.bossSeen && !bossHere && !flags.victory) { flags.victory = t; log('victory'); send({ k: 'emote', e: 'cheer' }); }
      if (flags.victory && t - flags.victory > 2.5 && !flags.said) { flags.said = 1; send({ k: 'chat', ch: 'say', text: 'The First Flame burns again. For Candlewick!' }); }
      return brain.tick(t);
    }
  }
  return { dx: 0, dy: 0 };
}

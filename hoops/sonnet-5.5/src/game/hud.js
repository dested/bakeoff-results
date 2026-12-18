// Builds the per-frame HUD state object the UI module draws.
import * as THREE from 'three';
import { TEAMS } from '../shared/teams.js';
import { COURT } from '../shared/consts.js';
import { dunkRangeOf, eligibleOop } from '../sim/actions.js';

const v = new THREE.Vector3();
const v2 = new THREE.Vector3();

export function headScreen(game, i, out) {
  const m = game.models[i];
  if (!m) { out.x = -999; out.y = -999; out.visible = false; return out; }
  m.headPos(v);
  v.y += 0.18;
  v.project(game.camera);
  out.x = (v.x * 0.5 + 0.5) * game.w;
  out.y = (1 - (v.y * 0.5 + 0.5)) * game.h;
  out.visible = v.z < 1 && Math.abs(v.x) < 1.15 && Math.abs(v.y) < 1.15;
  return out;
}

export function buildHud(game, view) {
  const w = game.world;
  let h = game.hudObj;
  if (!h) {
    h = game.hudObj = { phase: '', quarter: 1, quarterLabel: 'Q1', clock: 0, shotClock: null, score: [0, 0], teams: [], colors: [0, 0], possession: -1, players: [], shotMeters: [], replay: false, film: false };
    for (let i = 0; i < 4; i++) h.players.push({ idx: i, head: { x: 0, y: 0, visible: false }, stats: null });
    h._pool = [];
    for (let i = 0; i < 2; i++) h._pool.push({ idx: 0, head: { x: 0, y: 0 }, t: 0, good0: 0, good1: 0, released: false, quality: null });
    h.teams = [TEAMS[0], TEAMS[1]];
  }
  h.phase = game.state === 'replay' ? 'replay' : w.phase;
  h.quarter = w.period; h.quarterLabel = w.periodLabel();
  h.clock = w.clock; h.shotClock = (w.shotClock != null && (w.phase === 'play') && !w.deadBall) ? w.shotClock : null;
  h.score = w.score;
  h.teams[0] = TEAMS[game.config.teams[0]]; h.teams[1] = TEAMS[game.config.teams[1]];
  h.colors[0] = game.colors[0].primary; h.colors[1] = game.colors[1].primary;
  h.colorsAlt = [game.colors[0].secondary, game.colors[1].secondary];
  h.possession = w.poss;
  h.replay = game.state === 'replay';
  h.film = game.mode === 'film' || game.mode === 'demo';
  h.deadBall = w.deadBall;
  const live = game.state !== 'replay';
  let nm = 0;
  h.shotMeters.length = 0;
  for (let i = 0; i < 4; i++) {
    const p = w.players[i], o = h.players[i];
    o.idx = i; o.team = p.team; o.slot = p.slot; o.name = p.pd.name; o.short = p.pd.short; o.number = p.pd.number;
    o.turbo = p.turbo / 100; o.fire = p.fire; o.hasBall = p.hasBall; o.human = p.human; o.stats = p.stats;
    headScreen(game, i, o.head);
    o.dunkReady = false; o.oopReady = false; o.tipper = !!(p.tipper && !p.tipJumped);
    if (p.human >= 0 && p.hasBall && p.st === 'free' && w.phase === 'play') {
      const side = w.attackSide(p.team);
      const d = Math.hypot(side * COURT.RIM_X - p.x, p.z);
      o.dunkReady = p.x * side < COURT.RIM_X + 0.2 && (p.turbo > 8 || p.fire) && d <= dunkRangeOf(p, true) * 0.98;
      o.oopReady = eligibleOop(w, p, w.players[p.team * 2 + 1 - p.slot]);
    }
    if (live && p.human >= 0 && p.st === 'jshot' && p.sh && nm < 2) {
      const m = h._pool[nm++], sh = p.sh;
      h.shotMeters.push(m);
      m.idx = i; m.head.x = o.head.x; m.head.y = o.head.y;
      m.t = Math.min(1, p.stT / sh.T);
      m.good0 = (sh.apexT - 0.07) / sh.T; m.good1 = (sh.apexT + 0.07) / sh.T;
      m.released = sh.released;
      const ls = game.lastShotInfo[i];
      m.quality = sh.released && ls ? ls.quality : null;
    }
  }
  // optional extras the UI uses to keep banners off the action
  if (!h.ball) { h.ball = { x: 0, y: 0, visible: false }; h.hoops = [{ x: 0, y: 0, visible: false }, { x: 0, y: 0, visible: false }]; }
  v.set(view.ball.x, view.ball.y, view.ball.z).project(game.camera);
  h.ball.x = (v.x * 0.5 + 0.5) * game.w; h.ball.y = (1 - (v.y * 0.5 + 0.5)) * game.h; h.ball.visible = v.z < 1;
  for (let k = 0; k < 2; k++) {
    game.arena.rimPos(k, v2); v2.project(game.camera);
    h.hoops[k].x = (v2.x * 0.5 + 0.5) * game.w; h.hoops[k].y = (1 - (v2.y * 0.5 + 0.5)) * game.h; h.hoops[k].visible = v2.z < 1;
  }
  for (let i = 0; i < 4; i++) {
    const o = h.players[i], vp = view.players[i];
    v.set(vp.x, vp.y, vp.z).project(game.camera);
    o.px = Math.max(40, Math.abs(((1 - (v.y * 0.5 + 0.5)) * game.h) - o.head.y));
  }
  return h;
}

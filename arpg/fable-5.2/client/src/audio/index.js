// Lasthearth audio: everything is synthesised with the Web Audio API (no asset files).
// initAudio(G) wires the game events to sound; sfx(name, opts) plays one named voice.
import { createMixer, tone, nz, metal, bell, growl, choir, pad, pluck, drum, mtof } from './core.js';
import { S } from './sounds.js';
import { PK } from './levels.js';
import { HF, ST, MONSTERS } from '../../../shared/defs.js';

// Level calibration: PK holds the measured raw peak of every voice (from the offline harness, dev.js);
// each voice is scaled so its peak lands on a per-category target.
const TGT = { sk_tumble: 0.18, sk_quake: 0.2, sk_whirl: 0.2, sk_bolt: 0.22, sk_loose: 0.22, m_inhale: 0.08, m_chitter: 0.08, m_whisper: 0.12, m_bell: 0.16, m_roar: 0.22,
  aoe_nova: 0.2, aoe_molten: 0.1, aoe_safe: 0.1, aoe_hearth: 0.12, aoe_snare: 0.1, aoe_barrage: 0.14, aoe_stepburst: 0.22, aoe_heartnova: 0.22, aoe_killburst: 0.22,
  hit_flesh: 0.2, hit_crit: 0.3, hit_block: 0.25, hit_dodge: 0.1, hit_heal: 0.08, hit_dot: 0.05, hit_fire: 0.08, hurt: 0.28, heart: 0.2,
  die_small: 0.14, die_med: 0.2, die_heavy: 0.28, die_boss: 0.34, die_player: 0.3, tp: 0.12, lvl: 0.22, quest: 0.14,
  drop0: 0.08, drop1: 0.12, drop2: 0.16, drop3: 0.22, drop_gold: 0.09, drop_flask: 0.08, pick: 0.1, coins: 0.1, flask: 0.1, rez: 0.16, way: 0.2, recall: 0.1,
  buff_glint: 0.07, buff_phoenix: 0.2, buff_enrage: 0.16, ui_equip: 0.12, ui_sell: 0.1, ui_buy: 0.09, ui_chat: 0.035,
  boss_meteor: 0.2, boss_summon: 0.2, boss_win: 0.2, boss_light: 0.2, boss_cleave: 0.24, boss_lance: 0.22 };
function target(n) {
  if (TGT[n]) return TGT[n];
  return n.startsWith('sk_') ? 0.26 : n.startsWith('boss_') ? 0.3 : n.startsWith('m_') ? 0.17 : n.startsWith('aoe_') ? 0.28 : n.startsWith('ui_') ? 0.065
    : n.startsWith('step_') ? 0.05 : n.startsWith('pend_') ? 0.14 : n.startsWith('buff_') ? 0.12 : 0.2;
}
export function levelOf(name) { const pk = PK[name]; return pk > 0.004 ? Math.min(7, Math.max(0.3, target(name) / pk)) : 1; }

const au = { G: null, A: null, ctx: null, started: false, voices: [], last: new Map(), projKind: new Map() };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hidden = () => typeof document !== 'undefined' && document.hidden;

// ---------------------------------------------------------------------------------------------
// one-shot voices: distance attenuation + pan relative to the local player, voice cap, rate limit
// ---------------------------------------------------------------------------------------------
export function sfx(name, o) {
  try {
    const A = au.A; if (!A || au.ctx.state !== 'running' || hidden()) return false;
    const s = S[name]; if (!s) return false;
    o = o || {};
    const G = au.G, now = au.ctx.currentTime, delay = clamp(+o.delay || 0, 0, 8);
    let g = o.g ?? 1, pan = 0;
    const cal = s.k ?? (s.k = levelOf(name));
    if (o.x != null && o.y != null && G && G.me && isFinite(o.x) && isFinite(o.y)) {
      const dx = o.x - G.me.x, dy = o.y - G.me.y, dd = Math.hypot(dx, dy);
      if (dd > 30 && !o.far) return false;
      const k = Math.max(o.far ? 0.45 : 0, 1 - dd / 30);
      g *= Math.pow(k, 1.5);
      pan = clamp(((dx - dy) * 0.7071) / 15, -0.85, 0.85); // camera yaw 45 degrees: screen right = world (+x,-y)
    }
    if (!(g > 0.012)) return false;
    const key = o.key || name, at = now + delay, last = au.last.get(key);
    if (last != null && Math.abs(at - last) < s.gap) return false;
    // voice cap
    const v = au.voices; let n = 0;
    for (let i = 0; i < v.length; i++) if (v[i] > now) v[n++] = v[i];
    v.length = n;
    if (n >= 32 && !o.pri) return false;
    if (n >= 22 && !o.pri && g < 0.2) return false;
    if (n >= 44) return false;
    au.last.set(key, at); v.push(at + s.len);
    if (au.trace) au.trace.push([name, +at.toFixed(2), +(g * cal).toFixed(2)]);
    const vg = au.ctx.createGain(); vg.gain.value = Math.min(g, 1.3) * cal;
    if (pan && au.ctx.createStereoPanner) { const p = au.ctx.createStereoPanner(); p.pan.value = pan; vg.connect(p); p.connect(A.sfxBus); } else vg.connect(A.sfxBus);
    s.fn(A, vg, at + 0.004, o);
    return true;
  } catch (e) { return false; }
}

const ent = (id) => (au.G && au.G.entities ? au.G.entities.get(id) : null);
const MON_PITCH = { husk: 1, hound: 1.4, ashwing: 1.9, bloat: 0.85, thorn: 1.25, witch: 1.5, rootling: 2, brute: 0.6, knight: 0.9, wraith: 1.7, chanter: 1.1, eye: 0.7, suneater: 0.45 };
const BOSS_ATK = { melee: 'boss_cleave', cleave: 'boss_cleave', lance: 'boss_lance', eclipse: 'boss_dark', meteor: 'boss_meteor', summon: 'boss_summon', roar: 'boss_roar', slam: 'boss_roar', charge: 'boss_roar', nova: 'm_nova' };
const MELEE = { husk: 'm_growl', hound: 'm_bite', ashwing: 'm_swoop', rootling: 'm_chitter', knight: 'm_steel', wraith: 'm_whisper', brute: 'm_roar', bloat: 'm_growl', chanter: 'm_bell', eye: 'm_eye' };
const KEYED = { leap: 'm_snarl', swoop: 'm_swoop', fuse: 'm_fuse', slam: 'm_roar', raise: 'm_chant', charge: 'm_snarl', nova: 'm_nova', appear: 'm_whisper', fade: 'm_whisper', roar: 'm_roar', summon: 'm_chant', cleave: 'm_steel', lance: 'm_eye', eclipse: 'm_nova', meteor: 'm_nova' };

let lastLocalCast = { id: '', t: -9 };
let lastCombat = -99, bossDeadT = -1e9;

function onLocalCast(skill) {
  lastLocalCast = { id: skill, t: performance.now() / 1000 };
  sfx('sk_' + skill, { pri: 1 });
}

function onEv(ev) {
  try { handleEv(ev); } catch (e) { /* never throw into the game loop */ }
}

function handleEv(ev) {
  if (!ev || !au.A) return;
  const G = au.G, k = ev[0];
  switch (k) {
    case 'cast': {
      const id = ev[1], sk = ev[2];
      if (id === G.myId) { // normally already played on localcast (prediction)
        if (lastLocalCast.id === sk && performance.now() / 1000 - lastLocalCast.t < 0.8) return;
        sfx('sk_' + sk, { pri: 1 }); return;
      }
      const e = ent(id); if (e) sfx('sk_' + sk, { x: e.x, y: e.y, g: 0.75 });
      break;
    }
    case 'matk': {
      const e = ent(ev[1]); if (!e) return;
      const key = ev[2], t = e.t, o = { x: e.x, y: e.y, dur: +ev[6] || 0.6, p: MON_PITCH[t] || 1, g: e.el >= 2 ? 1.15 : 0.9 };
      let n;
      if (t === 'suneater') { n = BOSS_ATK[key] || 'boss_cleave'; o.pri = 1; o.far = 1; }
      else if (key === 'melee') n = MELEE[t] || 'm_growl';
      else if (key === 'shoot') n = t === 'eye' ? 'm_eye' : t === 'thorn' ? 'm_inhale' : t === 'chanter' ? 'm_bell' : 'm_hex';
      else n = KEYED[key] || 'm_growl';
      sfx(n, o);
      break;
    }
    case 'hit': {
      const tgt = ent(ev[1]); if (!tgt) return;
      const amt = +ev[2] || 0, fl = ev[3] | 0, mine = ev[4] === G.myId, me = ev[1] === G.myId;
      const o = { x: tgt.x, y: tgt.y, g: mine || me ? 1 : 0.5, pri: mine || me ? 1 : 0 };
      if (fl & HF.MANA) return;
      if (fl & HF.HEAL) { if (me) sfx('hit_heal', o); return; }
      if (mine || me) lastCombat = au.ctx.currentTime;
      if (fl & HF.DODGE) sfx('hit_dodge', o);
      else if (fl & HF.BLOCK) sfx('hit_block', o);
      else if (fl & HF.DOT) { o.g *= 0.6; o.pri = 0; sfx('hit_dot', o); }
      else if (fl & HF.CRIT) { sfx('hit_crit', o); if (fl & HF.FIRE) sfx('hit_fire', o); }
      else { sfx('hit_flesh', o); if (fl & HF.FIRE) sfx('hit_fire', o); }
      if (me && !(fl & (HF.DODGE | HF.DOT)) && G.me) {
        const mhp = G.me.mhp || 100;
        if (amt > mhp * 0.1) { sfx('hurt', { pri: 1, g: clamp(0.6 + (amt / mhp) * 1.5, 0.6, 1.1) }); duck(clamp(amt / mhp, 0.1, 0.5)); }
      }
      break;
    }
    case 'die': {
      const e = ent(ev[1]); if (!e) return;
      const o = { x: e.x, y: e.y, p: MON_PITCH[e.t] || 1, g: ev[2] === G.myId ? 1 : 0.7 };
      if (e.k === 'p') { if (ev[1] === G.myId) deathSting(); else sfx('die_player', { ...o, g: 0.6 }); return; }
      const m = MONSTERS[e.t] || {};
      if (m.boss) sfx('die_boss', { pri: 1 });
      else if (m.heavy) sfx('die_heavy', o);
      else if (e.t === 'rootling' || e.t === 'ashwing') sfx('die_small', o);
      else sfx('die_med', o);
      break;
    }
    case 'proj': {
      const kind = ev[2]; au.projKind.set(ev[1], kind);
      if (au.projKind.size > 600) au.projKind.clear();
      if (kind === 'thorn') sfx('m_spit', { x: ev[3], y: ev[4] });
      else if (kind === 'hex') sfx('m_hex', { x: ev[3], y: ev[4], g: 0.7, key: 'hexfly' });
      else if (kind === 'orb') sfx('m_orb', { x: ev[3], y: ev[4] });
      break;
    }
    case 'pend': {
      const kind = au.projKind.get(ev[1]); au.projKind.delete(ev[1]);
      if (!ev[4]) return;
      sfx(kind === 'ember' ? 'pend_ember' : kind === 'arrow' ? 'pend_arrow' : 'pend_goo', { x: ev[2], y: ev[3], g: 0.8 });
      break;
    }
    case 'aoe': {
      const n = 'aoe_' + ev[1]; if (!S[n]) return;
      sfx(n, { x: ev[2], y: ev[3], delay: +ev[5] || 0, dur: +ev[6] || 0, pri: ev[7] ? 1 : 0, far: ev[1] === 'eclipse' ? 1 : 0 });
      break;
    }
    case 'cone': if (ev[1] === 'bosscleave') sfx('aoe_bosscleave', { x: ev[2], y: ev[3], delay: +ev[7] || 0, pri: 1 }); break;
    case 'line': if (ev[1] === 'bosslance') sfx('aoe_bosslance', { x: (ev[2] + ev[4]) / 2, y: (ev[3] + ev[5]) / 2, delay: +ev[7] || 0, pri: 1 }); break;
    case 'tp': { const e = ent(ev[1]); if (e && e.k === 'p') return; sfx('tp', { x: ev[4], y: ev[5] }); break; }
    case 'lvl': { // one fanfare, however many party members level on the same kill
      if (ev[1] === G.myId) { au.lvlT = performance.now(); sfx('lvl', { pri: 1 }); break; }
      const e = ent(ev[1]); if (!e) break;
      const o = { x: e.x, y: e.y, g: 0.55 };
      setTimeout(() => { if (performance.now() - (au.lvlT ?? -1e9) > 1500) { au.lvlT = performance.now(); sfx('lvl', o); } }, 150);
      break;
    }
    case 'buff': {
      const e = ent(ev[1]), key = ev[2], me = ev[1] === G.myId, o = e ? { x: e.x, y: e.y } : {};
      if (key === 'critnext') { if (me) sfx('buff_glint', {}); }
      else if (key === 'phoenix') sfx('buff_phoenix', { ...o, pri: 1 });
      else if (key === 'enrage') sfx('buff_enrage', o);
      else if (key === 'ward') sfx('buff_ward', { ...o, g: 0.7 });
      else if (key === 'recall') sfx('recall', { ...o, dur: +ev[3] || 3, g: me ? 1 : 0.6 });
      break;
    }
    case 'drop': {
      const id = ev[1], fx = ev[2], fy = ev[3];
      const go = () => {
        try {
          const e = ent(id), o = { x: e ? e.x : fx, y: e ? e.y : fy };
          if (e && e.g) sfx('drop_gold', o);
          else if (e && e.fl) sfx('drop_flask', o);
          else { const r = e && e.it ? e.it.rar | 0 : 0; sfx('drop' + clamp(r, 0, 3), r >= 3 ? { ...o, pri: 1, far: 1 } : r >= 2 ? { ...o, pri: 1 } : o); }
        } catch (err) { /* ignore */ }
      };
      if (ent(id)) go(); else setTimeout(go, 70);
      break;
    }
    case 'pick': {
      const e = ent(ev[1]), me = ev[2] === G.myId, p = ent(ev[2]);
      if (me) sfx(e && e.g ? 'coins' : e && e.fl ? 'drop_flask' : 'pick', { pri: 1 });
      else if (p) sfx('pick', { x: p.x, y: p.y, g: 0.5 });
      break;
    }
    case 'rez': { const e = ent(ev[1]); sfx('rez', e ? { x: e.x, y: e.y, pri: 1 } : { pri: 1 }); break; }
    case 'way': { const e = ent(ev[2]); sfx('way', e ? { x: e.x, y: e.y, pri: 1 } : { pri: 1 }); break; }
    case 'boss': {
      const key = ev[1];
      if (key === 'phase') { mus.phase = clamp(ev[2] | 0, 1, 3); sfx('boss_phase', { pri: 1 }); sfx('boss_roar', { pri: 1, delay: 0.5 }); }
      else if (key === 'eclipse') { mus.eclipse = true; sfx('boss_eclipse', { pri: 1 }); }
      else if (key === 'eclipse_end') { mus.eclipse = false; sfx('boss_light', { pri: 1 }); }
      else if (key === 'dead') { mus.eclipse = false; bossDead(); }
      else if (key === 'reset') { mus.phase = 1; mus.eclipse = false; }
      break;
    }
  }
}

function duck(amount) {
  try {
    const A = au.A, t = au.ctx.currentTime, f = A.duck.frequency;
    f.cancelScheduledValues(t); f.setValueAtTime(Math.min(f.value || 20000, 20000), t);
    f.exponentialRampToValueAtTime(clamp(2400 - amount * 3600, 500, 2400), t + 0.03);
    f.exponentialRampToValueAtTime(20000, t + 0.25 + amount * 1.1);
  } catch (e) { /* ignore */ }
}

let lastDeathT = -99;
function deathSting() {
  const t = performance.now() / 1000; if (t - lastDeathT < 1.5) return; lastDeathT = t;
  sfx('die_player', { pri: 1 }); duck(0.5);
}

const UI_MAP = { click: 'ui_click', open: 'ui_open', close: 'ui_close', equip: 'ui_equip', sell: 'ui_sell', buy: 'ui_buy', error: 'ui_error', coins: 'coins', drop: 'drop0', invite: 'ui_notify', whisper: 'ui_notify', notify: 'ui_notify', flask: 'flask', quest: 'quest', pick: 'pick' };

// ---------------------------------------------------------------------------------------------
// ambience: one looping bed per zone (crossfaded) + sparse one-shots
// ---------------------------------------------------------------------------------------------
const amb = { zone: -1, group: null, srcs: [], nextShot: 0 };

function ambLoop(grp, o) {
  const c = au.ctx, A = au.A, t = c.currentTime;
  const src = c.createBufferSource(); src.buffer = o.buf || A.noise[o.color || 'pink']; src.loop = true; if (o.rate) src.playbackRate.value = o.rate;
  const fl = c.createBiquadFilter(); fl.type = o.ft || 'bandpass'; fl.frequency.value = o.f; fl.Q.value = o.q ?? 0.8;
  const g = c.createGain(); const dp = o.lfoD ?? 0; g.gain.value = o.g * (1 - dp * 0.5);
  src.connect(fl); fl.connect(g); g.connect(grp);
  src.start(t, Math.random() * 2); amb.srcs.push(src);
  if (o.lfo) {
    const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.lfo; lg.gain.value = o.g * dp * 0.5; l.connect(lg); lg.connect(g.gain); l.start(t); amb.srcs.push(l);
    if (o.sweep) { const sg = c.createGain(); sg.gain.value = o.sweep; l.connect(sg); sg.connect(fl.frequency); }
  }
  if (o.am) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.am; lg.gain.value = o.g * 0.5; l.connect(lg); lg.connect(g.gain); l.start(t); amb.srcs.push(l); }
}
function ambOsc(grp, f, g, type) {
  const c = au.ctx, o = c.createOscillator(), gg = c.createGain(); o.type = type || 'sine'; o.frequency.value = f; gg.gain.value = g;
  o.connect(gg); gg.connect(grp); o.start(); amb.srcs.push(o);
}

const AMB_BEDS = [
  (g, A) => { // Lasthearth: the Hearth, low murmur
    ambLoop(g, { buf: A.crackle, ft: 'highpass', f: 700, g: 0.2 });
    ambLoop(g, { color: 'brown', ft: 'lowpass', f: 320, g: 0.12, lfo: 0.7, lfoD: 0.5 });
    ambLoop(g, { color: 'pink', f: 380, q: 1.6, g: 0.035, lfo: 0.23, lfoD: 0.7 });
  },
  (g) => { // Ashen Fields: wind and dry rustle
    ambLoop(g, { color: 'pink', f: 480, q: 0.7, g: 0.1, lfo: 0.11, lfoD: 0.8, sweep: 160 });
    ambLoop(g, { color: 'pink', f: 1100, q: 1.2, g: 0.03, lfo: 0.07, lfoD: 0.9, sweep: 300 });
    ambLoop(g, { color: 'white', ft: 'highpass', f: 4200, g: 0.01, lfo: 0.37, lfoD: 0.9 });
  },
  (g) => { // Drownwood: wet wind, insects
    ambLoop(g, { color: 'pink', ft: 'lowpass', f: 520, g: 0.07, lfo: 0.09, lfoD: 0.6 });
    ambLoop(g, { color: 'white', f: 5200, q: 14, g: 0.012, am: 21, lfo: 0.13, lfoD: 0.8 });
    ambLoop(g, { color: 'white', f: 3600, q: 18, g: 0.007, am: 33 });
  },
  (g) => { // Sunless Abbey: cold air
    ambLoop(g, { color: 'pink', f: 900, q: 2.2, g: 0.045, lfo: 0.08, lfoD: 0.8, sweep: 250 });
    ambLoop(g, { color: 'white', ft: 'highpass', f: 6500, g: 0.004, lfo: 0.21, lfoD: 0.9 });
    ambLoop(g, { color: 'brown', ft: 'lowpass', f: 140, g: 0.06 });
  },
  (g) => { // Eclipse Altar: sub drone
    ambOsc(g, 41.2, 0.1); ambOsc(g, 41.9, 0.08); ambOsc(g, 61.7, 0.03, 'triangle');
    ambLoop(g, { color: 'brown', ft: 'lowpass', f: 120, g: 0.09, lfo: 0.2, lfoD: 0.6 });
    ambLoop(g, { color: 'pink', f: 2400, q: 6, g: 0.008, lfo: 0.05, lfoD: 0.9, sweep: 600 });
  },
];

function ambShot(zone) {
  const A = au.A, c = au.ctx, t = c.currentTime + 0.05, r = Math.random;
  const g = c.createGain(); g.gain.value = 1;
  if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = r() * 1.6 - 0.8; g.connect(p); p.connect(A.ambBus); } else g.connect(A.ambBus);
  if (zone === 0) { // distant hammer on an anvil
    const n = 2 + ((r() * 3) | 0);
    for (let i = 0; i < n; i++) { metal(A, g, t + i * 0.42, { f: 760 + r() * 30, dur: 0.3, g: 0.025, bright: 1 }); nz(A, g, t + i * 0.42, { ft: 'highpass', f: 2500, dur: 0.02, g: 0.02 }); }
    return 4 + r() * 7;
  }
  if (zone === 1) { // far crows
    const n = 1 + ((r() * 3) | 0), f = 520 + r() * 160;
    for (let i = 0; i < n; i++) growl(A, g, t + i * 0.36, { f, fm: f * 1.12, f2: f * 0.8, dur: 0.24, form: 1500, form2: 1100, q: 2, rough: 55, g: 0.03, body: 0 });
    return 6 + r() * 10;
  }
  if (zone === 2) { // drips and frogs
    if (r() < 0.6) { const n = 1 + ((r() * 3) | 0); for (let i = 0; i < n; i++) { const f = 1100 + r() * 900; tone(A, g, t + i * (0.18 + r() * 0.3), { f, f2: f * 1.7, dur: 0.07, a: 0.002, g: 0.04 }); } }
    else { const f = 150 + r() * 60; for (let i = 0; i < 2 + ((r() * 2) | 0); i++) growl(A, g, t + i * 0.3, { f, f2: f * 0.9, dur: 0.14, form: 700, rough: 42, g: 0.035, body: 0.2 }); }
    return 1.5 + r() * 4;
  }
  if (zone === 3) { // far bell, whispers
    if (r() < 0.45) bell(A, g, t, { f: 146.8, dur: 5, g: 0.035 });
    else nz(A, g, t, { f: 2400 + r() * 900, q: 4, dur: 1.4, a: 0.5, r: 0.6, g: 0.022, am: 6 + r() * 4, amD: 0.8 });
    return 5 + r() * 8;
  }
  nz(A, g, t, { color: 'brown', ft: 'lowpass', f: 90, dur: 3, a: 1.2, r: 1.5, g: 0.1 });
  return 6 + r() * 6;
}

const AMB_GAIN = [1.7, 3.6, 3.0, 1.7, 0.6];
function ambTick(now) {
  const G = au.G, z = clamp((G && G.zone) | 0, 0, 4);
  if (z !== amb.zone) {
    const c = au.ctx, A = au.A;
    if (amb.group) { // fade the old bed out and stop its sources
      const og = amb.group, os = amb.srcs;
      og.gain.cancelScheduledValues(now); og.gain.setValueAtTime(og.gain.value, now); og.gain.linearRampToValueAtTime(0, now + 2.5);
      for (const s of os) { try { s.stop(now + 2.6); } catch (e) { /* ignore */ } }
      setTimeout(() => { try { og.disconnect(); } catch (e) { /* ignore */ } }, 3000);
    }
    const grp = c.createGain(); grp.gain.setValueAtTime(0, now); grp.gain.linearRampToValueAtTime(AMB_GAIN[z], now + (amb.zone < 0 ? 0.4 : 2.0)); grp.connect(A.ambBus);
    amb.group = grp; amb.srcs = []; amb.zone = z;
    AMB_BEDS[z](grp, A);
    amb.nextShot = now + 2 + Math.random() * 3;
    A.sfxRev.gain.setTargetAtTime([0.12, 0.1, 0.14, 0.32, 0.36][z] * (G.settings ? G.settings.sfx ?? 0.8 : 0.8), now, 0.5);
    au.zoneRev = [0.12, 0.1, 0.14, 0.32, 0.36][z];
  }
  if (now >= amb.nextShot) amb.nextShot = now + ambShot(z);
}

// ---------------------------------------------------------------------------------------------
// generative music: slow modal pads, a plucked motif, a combat pulse, a boss theme
// ---------------------------------------------------------------------------------------------
const SC = { dor: [0, 2, 3, 5, 7, 9, 10], aeo: [0, 2, 3, 5, 7, 8, 10], phr: [0, 1, 3, 5, 7, 8, 10], har: [0, 2, 3, 5, 7, 8, 11] };
// motif notes: [step 0..7, scale-degree offset from the chord root]
const M1 = [[0, 4], [2, 2], [3, 4], [6, 7]], M2 = [[1, 7], [3, 4], [4, 2], [6, 0]], M3 = [[0, 2], [4, 4], [5, 3], [6, 2]], M4 = [[2, 0], [6, 4]], M5 = [[0, 7], [2, 6], [4, 4], [5, 2], [6, 4]];
const MUS = [
  { key: 'town', root: 50, sc: SC.dor, prog: [0, 3, 6, 0, 0, 2, 3, 4], bar: 5.2, cut: 950, lead: 'pluck', choir: 0, motifs: [M1, M4, M2, null, M1, M4, M3, M4], padG: 0.05 },
  { key: 'fields', root: 45, sc: SC.aeo, prog: [0, 5, 3, 4, 0, 5, 6, 4], bar: 4.8, cut: 800, lead: 'pluck', choir: 0, motifs: [M3, null, M1, M4, M2, null, M5, null], padG: 0.05 },
  { key: 'wood', root: 40, sc: SC.phr, prog: [0, 1, 6, 0, 0, 3, 1, 0], bar: 5.6, cut: 650, lead: 'string', choir: 1, motifs: [M4, null, M2, null, M3, null, M4, M1], padG: 0.055 },
  { key: 'abbey', root: 47, sc: SC.har, prog: [0, 3, 5, 4, 0, 5, 3, 4], bar: 6.0, cut: 720, lead: 'bell', choir: 2, motifs: [M4, null, M1, null, M2, null, M4, null], padG: 0.05 },
  { key: 'altar', root: 38, sc: SC.phr, prog: [0, 1, 0, 6], bar: 5.0, cut: 600, lead: 'string', choir: 1, motifs: [M4, null, null, M3], padG: 0.06 },
];
const BOSS = { key: 'boss', root: 38, sc: SC.phr, prog: [0, 1, 0, 6, 0, 5, 1, 0], bar: 3.2, cut: 1100, lead: 'string', choir: 2, motifs: [M5, M2, M1, M3, M5, M2, M3, M1], padG: 0.055, boss: true };
const mus = { cfg: null, bar: 0, step: 0, nextT: 0, sec: null, phase: 1, eclipse: false, bossSeen: false, holdUntil: 0, scan: 0 };
const deg = (cfg, d) => cfg.root + cfg.sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);

function newSection(now, fade) {
  const c = au.ctx;
  if (mus.sec) { const og = mus.sec; og.gain.cancelScheduledValues(now); og.gain.setValueAtTime(og.gain.value, now); og.gain.linearRampToValueAtTime(0, now + fade); setTimeout(() => { try { og.disconnect(); } catch (e) { /* ignore */ } }, (fade + 9) * 1000); }
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(1, now + 0.2); g.connect(au.A.musicBus);
  mus.sec = g; return g;
}

function combatLevel(now) { return clamp(1 - (now - lastCombat - 4) / 2.2, 0, 1); }

function scheduleBar(t, first) {
  const A = au.A, cfg = mus.cfg, d = mus.sec, L = cfg.bar, ch = cfg.prog[mus.bar % cfg.prog.length];
  const dark = mus.eclipse ? 0.5 : 1;
  // bass + pad triad (voiced root / fifth / tenth so it stays open)
  tone(A, d, t, { type: 'triangle', f: mtof(deg(cfg, ch) - 12), dur: L * 1.05, a: 0.5, r: L * 0.4, g: 0.085 });
  const notes = [deg(cfg, ch), deg(cfg, ch + 4), deg(cfg, ch + 2) + 12];
  for (const m of notes) pad(A, d, t, { f: mtof(m), dur: L * 1.18, a: first ? 0.45 : Math.min(1.6, L * 0.3), r: L * 0.45, g: cfg.padG, cut: cfg.cut * dark, vib: cfg.boss ? 0 : 4.5 });
  if (first) { // a new place: state the new root at once instead of swelling in
    pluck(A, d, t, { f: mtof(deg(cfg, ch)), dur: 2.6, g: 0.11, bright: 5 }); pluck(A, d, t + 0.03, { f: mtof(deg(cfg, ch) - 12), dur: 3, g: 0.1, bright: 4 });
    if (cfg.boss) drum(A, d, t, { f: 70, f2: 30, dur: 0.9, g: 0.18, n: 0.6, nf: 260 });
  }
  // distant choir every few bars
  if (cfg.choir && mus.bar % (cfg.choir === 2 ? 2 : 4) === 1) choir(A, d, t + L * 0.25, { f: [mtof(deg(cfg, ch) + 12), mtof(deg(cfg, ch + 4) + 12)], dur: L * 1.2, a: L * 0.35, r: L * 0.5, g: 0.05, vowel: cfg.key === 'town' ? 'ah' : 'oo' });
  // motif (with variation on every second pass through the pattern)
  const mot = cfg.motifs[mus.bar % cfg.motifs.length];
  if (mot) {
    const pass = Math.floor(mus.bar / cfg.motifs.length) % 2, oct = cfg.lead === 'string' ? 12 : 24;
    for (let i = 0; i < mot.length; i++) {
      let [st, off] = mot[i];
      if (pass && i === mot.length - 1) off += 2;
      if (pass && i === 1 && mot.length > 3) continue;
      const f = mtof(deg(cfg, ch + off) + oct - (cfg.lead === 'pluck' ? 12 : 0)), u = t + (st * L) / 8;
      if (cfg.lead === 'pluck') pluck(A, d, u, { f, dur: 2.2, g: 0.1 });
      else if (cfg.lead === 'bell') { tone(A, d, u, { f: f / 2, dur: 3, a: 0.004, g: 0.06 }); tone(A, d, u, { f: f * 1.003, dur: 1.4, a: 0.004, g: 0.025 }); }
      else pad(A, d, u, { f, dur: Math.max(1.2, L * 0.3), a: 0.25, r: 0.7, g: 0.045, cut: 1500 * dark, dets: [-5, 4], vib: 5 });
    }
  }
}

function scheduleStep(t, now) {
  const A = au.A, cfg = mus.cfg, d = mus.sec, L = cfg.bar / 8, st = mus.step;
  const lvl = cfg.boss ? [0, 0.6, 0.8, 1][mus.phase] || 0.6 : combatLevel(now);
  if (lvl < 0.08) return;
  const root = mtof(deg(cfg, cfg.prog[mus.bar % cfg.prog.length]) - 12);
  for (let h = 0; h < 2; h++) { // two sixteenth-ish pulses per step
    const u = t + h * L * 0.5, s16 = st * 2 + h;
    if (s16 === 0 || s16 === 6 || s16 === 8 || s16 === 14) drum(A, d, u, { f: 78, f2: 36, dur: 0.45, g: 0.17 * lvl, n: 0.5, nf: 260 });
    else if (s16 === 3 || s16 === 10 || s16 === 12) drum(A, d, u, { f: 128, f2: 72, dur: 0.22, g: 0.09 * lvl, n: 0.3, nf: 500 });
    if (lvl > 0.45 && (s16 % 2 === 0 || (cfg.boss && mus.phase >= 3))) tone(A, d, u, { type: 'sawtooth', f: root, dur: Math.min(0.22, L * 0.45), a: 0.004, g: 0.055 * lvl, lp: 520, lp2: 200 });
    if (cfg.boss && mus.phase >= 2 && s16 % 4 === 2) nz(A, d, u, { ft: 'highpass', f: 6000, dur: 0.05, a: 0.001, g: 0.025 * lvl });
  }
}

function bossPresent() {
  const G = au.G; if (!G || !G.entities) return false;
  if (G.boss && G.boss.hp > 0) return true;
  for (const e of G.entities.values()) if (e && e.k === 'm' && e.el === 3 && !(e.st & ST.DEAD)) return true;
  return false;
}

function bossDead() {
  const A = au.A, now = au.ctx.currentTime; bossDeadT = now; mus.bossSeen = false; mus.phase = 1;
  const d = newSection(now, 0.4), t = now + 0.15;
  // warm D major resolve
  tone(A, d, t, { type: 'triangle', f: mtof(38), dur: 9, a: 0.3, r: 4, g: 0.09 });
  for (const m of [50, 57, 62, 66, 69]) pad(A, d, t, { f: mtof(m), dur: 9, a: 0.9, r: 4.5, g: 0.05, cut: 1500, vib: 4.5 });
  pluck(A, d, t, { f: mtof(50), dur: 3, g: 0.11, bright: 5 }); pluck(A, d, t + 0.04, { f: mtof(66), dur: 3, g: 0.08, bright: 5 });
  choir(A, d, t + 0.5, { f: [mtof(62), mtof(66), mtof(69)], dur: 7.5, a: 1.3, r: 3, g: 0.07 });
  sfx('boss_win', { pri: 1, delay: 0.8 });
  mus.holdUntil = now + 7; mus.cfg = null;
}

function musTick(now, look) {
  if (now - mus.scan > 0.25) { mus.scan = now; mus.bossSeen = now - bossDeadT > 12 && bossPresent(); }
  if (now < mus.holdUntil) { mus.nextT = 0; return; }
  const G = au.G; let zi = clamp((G && G.zone) | 0, 0, 4);
  if (zi === 4 && now - bossDeadT < 120) zi = 0; // after the kill the altar gets the warm town theme, not the dread
  const want = mus.bossSeen ? BOSS : MUS[zi];
  // a new zone / the boss: cut over at once (after a short settle so walking along a border does not flap)
  if (want !== mus.want) { mus.want = want; mus.wantT = now; }
  let cfg = mus.cfg || want;
  if (mus.cfg && want !== mus.cfg && now - mus.wantT >= (G && G.film ? 0.15 : want === BOSS ? 0.3 : 1.5)) { cfg = want; mus.step = 0; mus.nextT = now + 0.08; }
  if (mus.nextT < now + 0.02) { mus.nextT = now + 0.08; mus.step = 0; } // first run, or stalled (hidden tab)
  let guard = 0;
  while (mus.nextT < now + look && guard++ < 48) {
    if (mus.step === 0) {
      let first = false;
      if (cfg !== mus.cfg) { first = !!mus.cfg; mus.cfg = cfg; mus.bar = 0; newSection(now, 1.4); }
      scheduleBar(mus.nextT, first);
    }
    scheduleStep(mus.nextT, now);
    mus.nextT += mus.cfg.bar / 8; mus.step = (mus.step + 1) % 8; if (mus.step === 0) mus.bar++;
  }
}

// ---------------------------------------------------------------------------------------------
// tick: settings, own-player feedback, ambience + music scheduling
// ---------------------------------------------------------------------------------------------
let stepT = 0, heartNext = 0, lastTick = 0;
function openingSting() { // low bell + a rising warm pad the moment the sound comes alive
  const A = au.A, c = au.ctx, t = c.currentTime + 0.03, g = c.createGain(); g.gain.value = 1; g.connect(A.musicBus);
  bell(A, g, t, { f: 146.8, dur: 3, g: 0.13 });
  tone(A, g, t, { f: 73.4, dur: 2.8, a: 0.02, g: 0.1 });
  for (const [m, gg] of [[50, 0.06], [57, 0.055], [62, 0.05], [64, 0.035]]) pad(A, g, t + 0.05, { f: mtof(m), dur: 2.9, a: 1.9, r: 0.9, g: gg, cut: 1800, vib: 4.5 });
  choir(A, g, t + 0.3, { f: [mtof(62), mtof(69)], dur: 2.6, a: 1.4, r: 0.9, g: 0.05 });
}
function kick() { // first moment the context is running: start everything without waiting for the next timer
  if (au.kicked || !au.ctx || au.ctx.state !== 'running') return;
  au.kicked = true; au.kickT = au.ctx.currentTime;
  try { openingSting(); } catch (e) { /* ignore */ }
  tick(true);
}
function tick(first) {
  try {
    const ctx = au.ctx, A = au.A, G = au.G; if (!ctx || !A) return;
    if (ctx.state !== 'running') { tryResume(); return; }
    if (!au.kicked) { kick(); return; }
    if (hidden() && first !== true) return;
    const now = ctx.currentTime, dt = Math.min(0.3, now - lastTick); lastTick = now;
    const s = (G && G.settings) || {}, sv = clamp(s.sfx ?? 0.8, 0, 1), mv = clamp(s.music ?? 0.5, 0, 1);
    A.sfxVol.gain.setTargetAtTime(sv, now, 0.05); A.ambVol.gain.setTargetAtTime(sv * 0.9, now, 0.05); A.musicVol.gain.setTargetAtTime(mv * 1.5, now, 0.05);
    A.musicRev.gain.setTargetAtTime(0.55 * mv, now, 0.05); A.ambRev.gain.setTargetAtTime(0.35 * sv, now, 0.05);
    A.sfxRev.gain.setTargetAtTime((au.zoneRev ?? 0.12) * sv, now, 0.2);
    ambTick(now);
    if (mv > 0.001) musTick(now, first === true ? 9 : 1.2); else mus.nextT = 0;
    const me = G && G.me;
    if (me && G.joined !== false) {
      const dead = !!G.dead || !!(me.st & ST.DEAD);
      if (me.moving && !dead) {
        stepT -= dt;
        if (stepT <= 0) { stepT = 0.3; const z = G.zone | 0; sfx(z === 1 ? 'step_grass' : z === 2 ? 'step_mud' : 'step_stone', { g: 0.8 + Math.random() * 0.3 }); }
      } else stepT = 0.08;
      const mhp = me.mhp || 0, fr = mhp > 0 ? me.hp / mhp : 1;
      if (!dead && fr > 0 && fr < 0.35) {
        if (now >= heartNext) { sfx('heart', { pri: 1, g: 0.75 + (0.35 - fr) * 1.2 }); heartNext = now + 0.48 + (fr / 0.35) * 0.55; }
      }
    }
  } catch (e) { /* ignore */ }
}

function tryResume() {
  try {
    if (!au.ctx) return;
    if (au.ctx.state === 'running') { kick(); return; }
    const p = au.ctx.resume(); if (p && p.then) p.then(kick, () => {});
  } catch (e) { /* ignore */ }
}

export function initAudio(G) {
  if (au.started) return au;
  au.started = true; au.G = G;
  try {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return au;
    const ctx = new AC({ latencyHint: 'interactive' });
    au.ctx = ctx;
    const A = createMixer(ctx, { master: 1.1 });
    A.sfxBus.gain.value = 1.0; A.sfxRev = ctx.createGain(); A.sfxRev.gain.value = 0.1; A.sfxBus.connect(A.sfxRev); A.sfxRev.connect(A.rev);
    au.A = A;
    tryResume();
    for (const evn of ['pointerdown', 'mousedown', 'keydown', 'touchstart', 'click']) window.addEventListener(evn, tryResume, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { tryResume(); mus.nextT = 0; } });
    ctx.onstatechange = () => { try { kick(); } catch (e) { /* ignore */ } };
    S.lvl.gap = 1.2;
    setInterval(tick, 100);
    setInterval(tryResume, 250);
  } catch (e) { console.warn('audio init failed', e); return au; }

  const safe = (fn) => (...a) => { try { fn(...a); } catch (e) { /* never throw into the game */ } };
  G.on('ev', onEv);
  G.on('localcast', safe((skill) => onLocalCast(skill)));
  G.on('dead', safe(() => deathSting()));
  G.on('alive', safe(() => sfx('rez', { pri: 1, g: 0.7 })));
  G.on('levelup', safe(() => { au.lvlT = performance.now(); sfx('lvl', { pri: 1 }); }));
  G.on('sys', safe((text, kind) => { if (kind === 'warn') sfx('ui_error', {}); else if (kind === 'quest') sfx('quest', { pri: 1 }); else if (kind === 'party') sfx('ui_notify', {}); }));
  G.on('uisound', safe((name) => { if (name === 'heartbeat') return; sfx(UI_MAP[name] || 'ui_' + name, { pri: 1 }); }));
  G.on('pinv', safe(() => sfx('ui_notify', {})));
  G.on('treq', safe(() => sfx('ui_notify', {})));
  G.on('chat', safe((m) => { if (m && m.ch === 'w') sfx('ui_notify', {}); else sfx('ui_chat', {}); }));
  G.on('cd', safe((key) => { if (key === 'flask') sfx('flask', { pri: 1 }); }));
  if (typeof window !== 'undefined') window.__audio = au;
  return au;
}

export { S as SOUNDS };

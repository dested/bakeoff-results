// Always-on HUD: orbs, skill bar, xp, target/boss frames, banners, toasts, warnings, death screen.
import { CLASSES, SKILLS, SLOT_KEYS, ZONES, QUESTS, MONSTERS, AFFIXES, NPCS, ST, HF, MAX_FLASKS, RARITY_COLOR } from '../../../shared/defs.js';
import { ui, h, btn, setText, setShow, setCls, setW, bindTip, textTip, sound, togglePanel, fmt, classColor } from './core.js';
import { skillIcon, flaskIcon } from './icons.js';
import { skillTip } from './skillinfo.js';

let G;
const el = {};
const slots = [];
let bossPhase = 1, bossId = 0, bossScanT = 0;
let tipSeen = {};
let lastLow = false, heartT = 0;

export function initHud(g) {
  G = g;
  try { tipSeen = JSON.parse(localStorage.getItem('lh_tips') || '{}') || {}; } catch (e) { tipSeen = {}; }

  // warnings behind everything else
  el.vig = h('div', 'lh-vig'); el.flash = h('div', 'lh-flash');
  ui.root.append(el.vig, el.flash);

  // ---- bottom bar ----
  el.hud = h('div', 'lh-hud');
  el.life = orb('life', 'Life'); el.spirit = orb('spirit', 'Spirit');
  const bar = h('div', 'lh-bar');
  el.skills = h('div', 'lh-skills');
  for (let i = 0; i < 6; i++) {
    const s = h('div', 'lh-sk');
    s.append(h('div', 'key', SLOT_KEYS[i]), s._rank = h('div', 'rank'), s._cd = h('div', 'cd'), s._cdt = h('div', 'cdt'), s._lock = h('div', 'lock'), h('div', 'pip', '+'));
    s.addEventListener('click', (ev) => {
      const c = G.char; if (!c) return;
      if (s.classList.contains('canup') || !c.skills[s._id]) { togglePanel('skills'); return; }
      if (i >= 2 && G.act.castSlot) G.act.castSlot(i);
    });
    bindTip(s, () => (s._id ? skillTip(s._id) : null));
    slots.push(s); el.skills.append(s);
    if (i === 1) el.skills.append(h('div', 'lh-sep'));
  }
  el.skills.append(h('div', 'lh-sep'));
  el.flask = h('div', 'lh-sk lh-flask');
  el.flask.style.backgroundImage = `url(${flaskIcon()})`;
  el.flask.append(h('div', 'key', 'Q'), el.flaskCnt = h('div', 'cnt', '0'), el.flask._cd = h('div', 'cd'), el.flask._cdt = h('div', 'cdt'));
  el.flask.addEventListener('click', () => G.act.flask && G.act.flask());
  bindTip(el.flask, () => textTip('Hearth Flask', ['Restores 45% of your life over 2.5 seconds.', `You carry ${G.char ? G.char.flasks : 0} of ${MAX_FLASKS}. Marrow the Quartermaster sells more.`]));
  el.skills.append(el.flask);
  el.xp = h('div', 'lh-xp'); el.xpf = h('i', 'f'); el.xp.append(el.xpf);
  for (let i = 1; i < 10; i++) { const t = h('div', 'tk'); t.style.left = i * 10 + '%'; el.xp.append(t); }
  bindTip(el.xp, () => (G.char ? textTip('Level ' + G.char.level, [`${fmt(G.char.xp)} / ${fmt(G.char.xpNext)} experience`]) : null));
  const under = h('div', 'lh-under');
  el.lvl = h('b', null, ''); el.gold = h('span', 'g', '0');
  const gwrap = h('span', null, h('span', 'lh-coin'), el.gold);
  under.append(el.lvl, gwrap);
  bar.append(el.skills, el.xp, under);
  el.hud.append(el.life, bar, el.spirit);
  ui.root.append(el.hud);

  // ---- menu buttons ----
  el.menu = h('div', 'lh-menu');
  const mb = (label, title, key, fn) => { const b = h('div', 'lh-mb', label, h('div', 'dot')); b.dataset.k = label; b.addEventListener('click', () => { fn(); }); bindTip(b, () => textTip(title, key ? ['Hotkey: ' + key] : [])); el.menu.append(b); return b; };
  el.mbChar = mb('C', 'Character', 'C', () => togglePanel('char'));
  el.mbSkills = mb('K', 'Skills & Talents', 'K', () => togglePanel('skills'));
  el.mbInv = mb('I', 'Inventory', 'I', () => togglePanel('inv'));
  mb('M', 'World Map', 'M', () => togglePanel('map'));
  mb('?', 'Help', 'H', () => togglePanel('help'));
  mb('♪', 'Sound', null, () => togglePanel('set'));
  el.ping = h('div', 'lh-ping');
  ui.root.append(el.menu, el.ping);

  // ---- target + boss ----
  el.target = h('div', 'lh-target');
  el.tn = h('div', 'tn'); el.ts = h('div', 'ts');
  el.thp = h('div', 'lh-hpbar'); el.thpf = h('i'); el.thpt = h('span'); el.thp.append(el.thpf, el.thpt);
  el.taf = h('div', 'af'); el.ttip = h('div', 'tip');
  el.target.append(el.tn, el.ts, el.thp, el.taf, el.ttip);
  el.boss = h('div', 'lh-boss');
  el.bn = h('div', 'bn'); el.bb = h('div', 'bb'); el.bbf = h('i'); el.bb.append(el.bbf);
  for (const p of [70, 35]) { const u = h('u'); u.style.left = p + '%'; el.bb.append(u); }
  el.bp = h('div', 'bp');
  el.boss.append(el.bn, el.bb, el.bp);
  ui.root.append(el.target, el.boss);

  // ---- banners, toasts, feed ----
  el.zone = h('div', 'lh-zone'); el.zname = h('div', 'zn'); el.zsub = h('div', 'zs');
  el.zone.append(el.zname, h('div', 'zl'), el.zsub);
  el.toasts = h('div', 'lh-toasts'); el.feed = h('div', 'lh-feed');
  ui.root.append(el.zone, el.toasts, el.feed);

  // ---- death ----
  el.death = h('div', 'lh-death');
  el.death.append(h('h1', null, 'You have fallen'), el.deathP = h('p', null, 'The Gloam closes over you. An ally standing beside you can raise you — or let the Hearth call you home.'),
    btn('Wake at the Hearth', () => { sound('click'); G.act.respawn && G.act.respawn(); }, 'big ember'));
  ui.root.append(el.death);

  // ---- events ----
  G.on('zone', (z) => zoneBanner(z));
  G.on('sys', (text, kind) => sysMsg(text, kind));
  G.on('levelup', (lvl) => { toast('Level ' + (lvl || (G.char && G.char.level) || ''), 'level', 'The fire in you grows'); });
  G.on('dead', () => setDeath(true));
  G.on('alive', () => setDeath(false));
  G.on('ev', onEv);
  G.on('cd', (key) => { /* cooldown visuals are polled */ });
}

function orb(kind, label) {
  const o = h('div', 'lh-orb ' + kind);
  o._fill = h('div', 'fill'); o._num = h('div', 'num'); o._v = h('span'); o._l = h('small', null, label);
  o._num.append(o._v, o._l);
  o.append(o._fill, h('div', 'glass'), o._num);
  return o;
}
function setOrb(o, v, max) {
  const p = max > 0 ? Math.max(0, Math.min(1, v / max)) : 0;
  const hh = (p * 100).toFixed(1);
  if (o.__h !== hh) { o.__h = hh; o._fill.style.height = hh + '%'; }
  setText(o._v, Math.max(0, Math.ceil(v)) + ' / ' + Math.round(max));
}

function setDeath(on) { el.death.classList.toggle('on', !!on); }

export function toast(text, kind = 'quest', sub) {
  const t = h('div', 'lh-toast ' + kind, text);
  if (sub) t.append(h('small', null, sub));
  el.toasts.append(t);
  while (el.toasts.children.length > 3) el.toasts.firstChild.remove();
  setTimeout(() => t.remove(), 4300);
}
function sysMsg(text, kind) {
  kind = kind || 'info';
  if (kind === 'quest' || kind === 'boss') {
    // long lines become a title with a smaller second line
    text = String(text); let i = text.indexOf(' — '), sub = null;
    if (i > 0) { sub = text.slice(i + 3); text = text.slice(0, i); }
    else if (text.length > 52 && (i = text.indexOf('. ')) > 0) { sub = text.slice(i + 2); text = text.slice(0, i + 1); }
    toast(text, kind, sub); return;
  }
  const d = h('div', kind, text);
  el.feed.append(d);
  while (el.feed.children.length > 6) el.feed.firstChild.remove();
  setTimeout(() => d.remove(), 6100);
}
function zoneBanner(z) {
  const zn = ZONES[z]; if (!zn) return;
  el.zname.textContent = zn.name; el.zsub.textContent = zn.sub;
  el.zone.classList.remove('on'); void el.zone.offsetWidth; el.zone.classList.add('on');
}

function onEv(ev) {
  const t = ev[0];
  if (t === 'hit') {
    const me = G.me; if (!me) return;
    if (ev[1] === G.myId && !(ev[3] & (HF.HEAL | HF.DODGE | HF.MANA))) {
      const max = (G.char && G.char.stats && G.char.stats.hp) || me.mhp || 100;
      if (ev[2] >= max * 0.12) { el.flash.classList.remove('on'); void el.flash.offsetWidth; el.flash.classList.add('on'); }
    } else if (ev[4] === G.myId && !(ev[3] & HF.HEAL)) {
      const e = G.entities.get(ev[1]);
      if (e && e.k === 'm') { ui.lastTarget = ev[1]; ui.lastTargetT = G.now; }
    }
  } else if (t === 'boss') {
    if (ev[1] === 'phase') bossPhase = ev[2] || 1;
    else if (ev[1] === 'reset') bossPhase = 1;
    else if (ev[1] === 'dead') { bossPhase = 1; }
  }
}

// ---------------------------------------------------------------------------
function updateSkills() {
  const c = G.char, me = G.me; if (!c) return;
  const ids = CLASSES[c.cls].skills;
  const mp = me ? me.mp : 0;
  for (let i = 0; i < 6; i++) {
    const s = slots[i], id = ids[i], sk = SKILLS[id];
    if (s._id !== id) { s._id = id; s.style.backgroundImage = `url(${skillIcon(id)})`; }
    const rank = c.skills[id] || 0;
    const eff = c.stats && c.stats.ranks && c.stats.ranks[id] != null ? c.stats.ranks[id] : rank;
    const lvlLocked = c.level < sk.lvl;
    setCls(s, 'locked', rank <= 0);
    setText(s._lock, lvlLocked ? 'Lv ' + sk.lvl : rank <= 0 ? 'Learn' : '');
    setText(s._rank, rank > 0 ? eff : '');
    setCls(s, 'canup', c.skillPts > 0 && !lvlLocked && rank <= 0);
    setCls(s, 'nomana', rank > 0 && sk.cost > 0 && mp < sk.cost);
    cdVis(s, G.cds[id]);
  }
  cdVis(el.flask, G.cds.flask);
  setText(el.flaskCnt, c.flasks | 0);
  setCls(el.flask, 'empty', !(c.flasks > 0));
}
function cdVis(s, cd) {
  const left = cd ? cd.end - G.now : 0;
  if (left > 0.02) {
    setCls(s, 'cding', true);
    const p = (1 - Math.min(1, left / Math.max(0.01, cd.dur))).toFixed(3);
    if (s.__p !== p) { s.__p = p; s._cd.style.setProperty('--p', p); }
    setText(s._cdt, left >= 1 ? Math.ceil(left) : left.toFixed(1));
    s.__was = true;
  } else if (s.__was) {
    s.__was = false; setCls(s, 'cding', false);
    if (cd && cd.dur >= 1.5) { s.classList.remove('ready'); void s.offsetWidth; s.classList.add('ready'); }
  }
}

function entName(e) {
  if (e.k === 'p') return e.n || 'Wanderer';
  if (e.k === 'm') return e.n || (MONSTERS[e.t] ? MONSTERS[e.t].name : e.t);
  if (e.k === 'n') return NPCS[e.t] ? NPCS[e.t].name : e.t;
  return '';
}
function updateTarget() {
  let e = G.mouse && G.mouse.hover ? G.entities.get(G.mouse.hover) : null;
  if (e && (e.k === 'l' || e.k === 'o')) e = null;
  if (!e && ui.lastTarget && G.now - ui.lastTargetT < 4) { e = G.entities.get(ui.lastTarget); if (e && (e.st & ST.DEAD)) e = null; }
  if (e && e.k === 'm' && e.el === 3) e = null; // the boss has its own bar
  if (!e || e.id === G.myId) { setShow(el.target, false, 'block'); return; }
  setShow(el.target, true, 'block');
  setText(el.tn, entName(e));
  let col = '#f3ead6', sub = '';
  if (e.k === 'm') {
    const def = MONSTERS[e.t] || {};
    col = e.el === 2 ? '#ffd75a' : e.el === 1 ? '#7cc4ff' : '#f3ead6';
    sub = `Level ${e.l} ${e.n ? def.name || '' : ''}${e.el === 2 ? ' · Pack Leader' : e.el === 1 ? ' · Pack' : ''}`;
  } else if (e.k === 'p') { col = classColor(e.c); sub = `Level ${e.l} ${CLASSES[e.c] ? CLASSES[e.c].name : ''}`; }
  else if (e.k === 'n') { col = '#ffd9a0'; sub = NPCS[e.t] ? NPCS[e.t].title : ''; }
  if (el.tn.__col !== col) { el.tn.__col = col; el.tn.style.color = col; }
  setText(el.ts, sub);
  const hasHp = e.k !== 'n' && e.mhp > 0;
  setShow(el.thp, hasHp, 'block');
  if (hasHp) { setW(el.thpf, (e.hp / e.mhp) * 100); setText(el.thpt, Math.max(0, Math.ceil(e.hp)) + ' / ' + Math.round(e.mhp)); }
  // affixes
  const afKey = e.k === 'm' && e.af ? e.af.join(',') : '';
  if (el.taf.__k !== afKey) {
    el.taf.__k = afKey; el.taf.textContent = '';
    if (afKey) for (const a of e.af) { const d = AFFIXES[a]; if (!d) continue; const s = h('span', null, d.name); s.style.color = d.color; s.style.textShadow = `0 0 8px ${d.color}, 0 1px 2px #000`; el.taf.append(s); }
  }
  // tactics tip for the first few encounters with each kind
  let tip = '';
  if (e.k === 'm' && MONSTERS[e.t] && MONSTERS[e.t].tip) {
    const n = tipSeen[e.t] || 0;
    if (n < 4) {
      tip = MONSTERS[e.t].tip;
      if (el.ttip.__for !== e.id) { el.ttip.__for = e.id; tipSeen[e.t] = n + 1; try { localStorage.setItem('lh_tips', JSON.stringify(tipSeen)); } catch (er) { /* ignore */ } }
    } else if (el.ttip.__for === e.id) tip = MONSTERS[e.t].tip;
  }
  setShow(el.ttip, !!tip, 'inline-block'); setText(el.ttip, tip);
}

function updateBoss() {
  let b = null;
  if (G.boss && G.boss.id) { b = G.entities.get(G.boss.id) || G.boss; if (G.boss.phase) bossPhase = G.boss.phase; }
  if (!b) {
    if (G.now - bossScanT > 0.4) { bossScanT = G.now; bossId = 0; for (const e of G.entities.values()) if (e.k === 'm' && e.el === 3 && !(e.st & ST.DEAD)) { bossId = e.id; break; } }
    b = bossId ? G.entities.get(bossId) : null;
  }
  if (!b || b.hp <= 0 || (b.st & ST.DEAD)) { setShow(el.boss, false, 'block'); if (!b) bossPhase = 1; return; }
  setShow(el.boss, true, 'block');
  setText(el.bn, b.name || b.n || (MONSTERS[b.t] ? MONSTERS[b.t].name : 'Oruun, the Sun-Eater'));
  setW(el.bbf, (b.hp / Math.max(1, b.mhp)) * 100);
  const ph = bossPhase || 1;
  setCls(el.boss, 'p2', ph === 2); setCls(el.boss, 'p3', ph === 3);
  setText(el.bp, ph === 1 ? 'The King in Ash' : ph === 2 ? 'Eclipse' : 'The Dying Sun');
  setShow(el.target, false, 'block');
}

export function updateHud(dt) {
  const c = G.char, me = G.me;
  const on = !!(G.joined && c && me);
  setShow(el.hud, on, 'flex'); setShow(el.menu, on, 'flex');
  if (!on) { setShow(el.target, false, 'block'); setShow(el.boss, false, 'block'); el.vig.style.opacity = 0; return; }
  const mhp = (c.stats && c.stats.hp) || me.mhp || 1, mmp = (c.stats && c.stats.mp) || me.mmp || 1;
  setOrb(el.life, me.hp, mhp); setOrb(el.spirit, me.mp == null ? mmp : me.mp, mmp);
  const frac = me.hp / mhp, dead = G.dead || (me.st & ST.DEAD) !== 0;
  const low = !dead && frac < 0.35 && frac > 0;
  setCls(el.life, 'low', low); setCls(el.vig, 'low', low);
  if (!low && el.vig.__o !== 0) { el.vig.__o = 0; el.vig.style.opacity = 0; } else if (low) el.vig.__o = 1;
  if (low) { heartT -= dt; if (heartT <= 0) { heartT = 0.85; G.emit('uisound', 'heartbeat'); } } else heartT = 0;
  lastLow = low;
  if (el.death.classList.contains('on') !== !!G.dead) setDeath(G.dead);
  updateSkills();
  setW(el.xpf, c.xpNext > 0 ? (c.xp / c.xpNext) * 100 : 0);
  setText(el.lvl, `Level ${c.level} ${CLASSES[c.cls].name}`);
  setText(el.gold, fmt(c.gold || 0));
  setCls(el.mbChar, 'pts', c.attrPts > 0);
  setCls(el.mbSkills, 'pts', c.skillPts > 0 || talentPending(c));
  setText(el.ping, G.ping ? Math.round(G.ping) + ' ms' : '');
  updateTarget(); updateBoss();
}

import { TALENT_LEVELS } from '../../../shared/defs.js';
export function talentPending(c) {
  if (!c || !c.talents) return false;
  for (let i = 0; i < TALENT_LEVELS.length; i++) if (c.level >= TALENT_LEVELS[i] && (c.talents[i] == null || c.talents[i] < 0)) return true;
  return false;
}

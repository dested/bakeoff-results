// Character sheet, skills & talents, NPC panels, waystones, inspect, help, settings.
import { CLASSES, SKILLS, SLOT_KEYS, TALENTS, TALENT_LEVELS, ATTRS, ATTR_NAME, ATTR_DESC, MAX_RANK, MAX_FLASKS, FLASK_PRICE, GAMBLE_SLOTS, gamblePrice,
  SLOTS, SLOT_NAME, NPCS, ZONES, BASE_MOVE } from '../../../shared/defs.js';
import { ui, h, btn, sound, clear, makePanel, markDirty, openPanel, closePanel, isOpen, setTitle, bindTip, textTip, itemTipNode, fmt, classColor } from './core.js';
import { classEmblem, skillIcon, slotIcon, itemIcon, flaskIcon } from './icons.js';
import { skillTip, skillNumbers } from './skillinfo.js';
import { makeSlot, paintSlot } from './inventory.js';

let G;
let npcKey = null, npcLine = '', wayAt = null;

// ---------------------------------------------------------------------------
function renderChar() {
  const c = G.char, b = ui.panels.char.body; if (!c) return;
  const top = b.scrollTop; clear(b);
  const s = c.stats || {};
  const img = h('img'); img.src = classEmblem(c.cls);
  const nm = h('div', 'cn', c.name); nm.style.color = classColor(c.cls);
  b.append(h('div', 'lh-chead', img, h('div', null, nm, h('div', 'lh-dim', `Level ${c.level} ${CLASSES[c.cls].name}`), h('div', 'lh-dim lh-sm', `${fmt(c.xp)} / ${fmt(c.xpNext)} experience`))));
  b.append(h('div', 'lh-sec', 'Attributes'));
  if (c.attrPts > 0) b.append(h('div', 'lh-pts', `${c.attrPts} point${c.attrPts > 1 ? 's' : ''} to spend  ·  shift-click for 5`));
  for (const a of ATTRS) {
    const tot = s.attrs && s.attrs[a] != null ? s.attrs[a] : c.attrs[a];
    const row = h('div', 'lh-attr', h('div', 'an', ATTR_NAME[a] + (CLASSES[c.cls].primary === a ? ' ★' : '')), h('div', 'av', tot), h('div', 'ad', ATTR_DESC[a]));
    const p = h('button', 'lh-plus', '+'); p.disabled = !(c.attrPts > 0);
    p.addEventListener('click', (ev) => { G.act.attr(a, ev.shiftKey ? Math.min(5, c.attrPts) : 1); sound('click'); });
    row.append(p);
    if (tot !== c.attrs[a]) bindTip(row, () => textTip(ATTR_NAME[a], [`${c.attrs[a]} trained, +${tot - c.attrs[a]} from gear`]));
    b.append(row);
  }
  b.append(h('div', 'lh-sec', 'Offence'));
  const grid = (rows) => { const g = h('div', 'lh-stats'); for (const [k, v] of rows) g.append(h('div', null, h('span', null, k), h('span', null, v))); return g; };
  const n1 = (v) => (v == null ? '—' : (+v).toFixed(1).replace(/\.0$/, ''));
  const dmg = s.dmg || [0, 0];
  b.append(grid([['Damage', `${dmg[0]}–${dmg[1]}`], ['Attacks / sec', (+(s.aps || 1)).toFixed(2)], ['Critical chance', n1(s.crit) + '%'], ['Critical damage', n1(s.critDmg) + '%'],
    ['Skill area', '+' + n1(s.aoe || 0) + '%'], ['Cooldowns', '−' + n1(s.cdr || 0) + '%'], ['Life on hit', n1(s.loh || 0)], ['Thorns', n1(s.thorns || 0)]]));
  b.append(h('div', 'lh-sec', 'Defence'));
  b.append(grid([['Life', fmt(s.hp || 0)], ['Spirit', fmt(s.mp || 0)], ['Armor', fmt(s.armor || 0)], ['Damage reduced', n1(s.dr || 0) + '%'], ['Dodge', n1(s.dodge || 0) + '%'], ['Block', n1(s.block || 0) + '%'],
    ['Life / sec', n1(s.regen || 0)], ['Spirit / sec', n1(s.mpRegen || 0)]]));
  b.append(h('div', 'lh-sec', 'Wandering'));
  b.append(grid([['Movement', Math.round(((s.move || BASE_MOVE) / BASE_MOVE) * 100) + '%'], ['Better loot', '+' + n1(s.mf || 0) + '%'], ['Gold found', '+' + n1(s.gf || 0) + '%'], ['Flasks', `${c.flasks} / ${MAX_FLASKS}`]]));
  b.scrollTop = top;
}

// ---------------------------------------------------------------------------
function renderSkills() {
  const c = G.char, b = ui.panels.skills.body; if (!c) return;
  const top = b.scrollTop; clear(b);
  if (c.skillPts > 0) b.append(h('div', 'lh-pts', `${c.skillPts} skill point${c.skillPts > 1 ? 's' : ''} to spend`));
  for (const id of CLASSES[c.cls].skills) {
    const sk = SKILLS[id], rank = c.skills[id] || 0, eff = c.stats && c.stats.ranks && c.stats.ranks[id] != null ? c.stats.ranks[id] : rank;
    const locked = c.level < sk.lvl;
    const row = h('div', 'lh-skrow' + (locked ? ' locked' : ''));
    const img = h('img'); img.src = skillIcon(id);
    const key = SLOT_KEYS[sk.slot];
    const mid = h('div', 'sm', h('div', 'sn', sk.name, h('small', null, `${key}${sk.cost ? ' · ' + sk.cost + ' spirit' : ''}${sk.cd ? ' · ' + sk.cd + 's' : ''}`)), h('div', 'sd', sk.desc));
    const nums = skillNumbers(id, Math.max(1, eff));
    mid.append(h('div', 'sr', locked ? 'Unlocks at level ' + sk.lvl : nums.slice(0, 2).join('  ·  ')));
    const right = h('div', 'sk-r', h('div', 'rk', rank > 0 ? eff : '–', h('small', null, ' /' + MAX_RANK)));
    const p = h('button', 'lh-plus', '+'); p.disabled = !(c.skillPts > 0 && !locked && rank < MAX_RANK);
    p.addEventListener('click', () => { G.act.skillUp(id); sound('click'); });
    right.append(p);
    row.append(img, mid, right);
    bindTip(img, () => skillTip(id));
    b.append(row);
  }
  b.append(h('div', 'lh-sec', 'Talents — choose one of each pair'));
  const tal = CLASSES[c.cls].talents;
  for (let t = 0; t < tal.length; t++) {
    const chosen = c.talents ? c.talents[t] : -1, lvl = TALENT_LEVELS[t], open = c.level >= lvl;
    const row = h('div', 'lh-tal', h('div', 'tlv', open ? (chosen >= 0 ? 'Chosen' : 'Choose') : 'Level ' + lvl));
    tal[t].forEach((key, i) => {
      const d = TALENTS[key];
      const o = h('div', 'lh-talopt', h('div', 'tn', d.name), h('div', 'td', d.desc));
      if (!open) o.classList.add('lockd');
      else if (chosen === i) o.classList.add('on');
      else if (chosen >= 0) o.classList.add('off');
      else { o.classList.add('can'); o.addEventListener('click', () => { G.act.talent(t, i); sound('equip'); }); }
      row.append(o);
    });
    b.append(row);
  }
  b.scrollTop = top;
}

// ---------------------------------------------------------------------------
function renderNpc() {
  const c = G.char, b = ui.panels.npc.body, def = NPCS[npcKey]; if (!c || !def) return;
  clear(b);
  setTitle('npc', `${def.name} · ${def.title}`);
  b.append(h('div', 'lh-speech', '“' + (npcLine || def.lines[0]) + '”'));
  const gold = c.gold || 0;
  if (def.role === 'vendor') {
    const room = MAX_FLASKS - (c.flasks || 0);
    const img = h('div', 'lh-slot has r0'); img.style.backgroundImage = `url(${flaskIcon()})`;
    const b1 = btn(`Buy 1 · ${FLASK_PRICE}g`, () => { G.act.buyFlask(1); sound('buy'); }); b1.disabled = room < 1 || gold < FLASK_PRICE;
    const nfill = Math.min(room, Math.floor(gold / FLASK_PRICE));
    const b2 = btn(`Fill · ${nfill * FLASK_PRICE}g`, () => { G.act.buyFlask(nfill); sound('buy'); }); b2.disabled = nfill < 1;
    b.append(h('div', 'lh-sec', 'Hearth Flasks'), h('div', 'lh-row', img, h('div', 'gr', h('div', null, `You carry ${c.flasks} of ${MAX_FLASKS}`), h('div', 'lh-dim lh-sm', '45% life over 2.5s')), b1, b2));
    b.append(h('div', 'lh-sec', 'Sell'));
    const items = (G.inv && G.inv.items) || [];
    let commons = 0, cval = 0; items.forEach((it) => { if (it && it.rar === 0) { commons++; cval += it.val || 0; } });
    const sa = btn(`Sell all Common (${commons}) · ${fmt(cval)}g`, () => { items.forEach((it, i) => { if (it && it.rar === 0) G.act.sell(i); }); sound('sell'); }); sa.disabled = !commons;
    b.append(h('div', 'lh-dim', 'Right-click anything in your bag to sell it.'), h('div', 'lh-row', sa));
    openPanel('inv', true);
  } else if (def.role === 'gamble') {
    b.append(h('div', 'lh-sec', 'Unseen Goods'));
    const g = h('div', 'lh-gamble');
    for (const sl of GAMBLE_SLOTS) {
      const price = gamblePrice(c.level, sl);
      const img = h('img'); img.src = slotIcon(sl);
      const o = h('div', 'lh-gb' + (gold < price ? ' poor' : ''), img, h('div', null, h('div', 'gn', SLOT_NAME[sl]), h('div', 'gp', fmt(price) + ' gold')));
      o.addEventListener('click', () => { if (gold < price) { sound('error'); return; } G.act.gamble(sl); sound('buy'); });
      g.append(o);
    }
    b.append(g, h('div', 'lh-dim lh-sm', 'You pay first and look after. Most of it is rags. Some of it is not.'));
    b.lastChild.style.marginTop = '10px';
  } else if (def.role === 'smith') {
    b.append(h('div', 'lh-sec', 'Reforge'));
    const it = ui.forgeIdx >= 0 && G.inv ? G.inv.items[ui.forgeIdx] : null;
    const box = h('div', 'lh-forge');
    if (it && it.id === ui.forgeId) {
      const price = (it.val || 0) * 4 + 50;
      const s = makeSlot(); paintSlot(s, it); bindTip(s, () => itemTipNode(it));
      const nm = h('div', null, it.name); nm.style.color = ['#cfc8b8', '#5aa9ff', '#ffd75a', '#ff7a2a'][it.rar];
      const go = btn(`Reforge · ${fmt(price)}g`, () => { G.act.reforge(ui.forgeIdx); sound('equip'); }, 'ember'); go.disabled = gold < price || it.rar === 0 || !!it.u;
      box.append(s, h('div', 'gr', nm, h('div', 'lh-dim lh-sm', it.u ? 'Sunforged things cannot be re-sung.' : it.rar === 0 ? 'Common metal has no song to change.' : 'Keeps the item, rerolls its magic.')), go);
    } else { ui.forgeIdx = -1; box.append(h('div', 'lh-dim', 'Click an item in your bag to lay it on the anvil.')); }
    b.append(box);
    openPanel('inv', true);
  } else if (def.role === 'healer') {
    const price = 40 * c.level;
    const hb = btn('Warm yourself (heal)', () => { G.act.heal(); sound('buy'); }, 'ember');
    const rb = btn(`Unlearn everything · ${fmt(price)}g`, () => { G.act.respec(); sound('click'); }); rb.disabled = gold < price;
    b.append(h('div', 'lh-row', hb, h('div', 'gr lh-dim lh-sm', 'Free. Restores life and spirit.')), h('div', 'lh-row', rb, h('div', 'gr lh-dim lh-sm', 'Refunds all attribute, skill and talent choices.')));
  }
}
function openNpc(key) {
  if (!NPCS[key]) return;
  npcKey = key; ui.npcOpen = key; npcLine = NPCS[key].lines[Math.floor(Math.random() * NPCS[key].lines.length)];
  ui.forgeIdx = -1;
  openPanel('npc'); markDirty('inv');
}

function renderWay() {
  const c = G.char, b = ui.panels.way.body; if (!c) return;
  clear(b);
  const wps = c.wps || [];
  for (const w of G.world.pois.waypoints) {
    const ok = wps.includes(w.id), here = wayAt === w.id;
    const row = h('div', 'lh-way ' + (here ? 'here' : ok ? 'ok' : 'no'), h('div', 'wi'), h('div', 'wn', w.name), h('div', 'wz', here ? 'you are here' : ok ? (ZONES[w.zone] ? ZONES[w.zone].name : '') : 'not yet woken'));
    if (ok && !here) row.addEventListener('click', () => { G.act.waypoint(w.id); sound('click'); closePanel('way', true); });
    b.append(row);
  }
  b.append(h('div', 'lh-dim lh-sm', 'Touch a waystone out in the dark to wake it.'));
}

function renderInspect(d) {
  const b = ui.panels.inspect.body; clear(b);
  const nm = h('div', 'cn', d.name); nm.style.color = classColor(d.cls);
  const img = h('img'); img.src = classEmblem(d.cls);
  b.append(h('div', 'lh-chead', img, h('div', null, nm, h('div', 'lh-dim', `Level ${d.level} ${CLASSES[d.cls] ? CLASSES[d.cls].name : ''}`))));
  const doll = h('div', 'lh-doll');
  for (const sl of SLOTS) { const s = makeSlot(SLOT_NAME[sl]); const it = d.equip ? d.equip[sl] : null; paintSlot(s, it); if (it) bindTip(s, () => itemTipNode(it)); doll.append(s); }
  b.append(doll);
}

function buildHelp() {
  const b = ui.panels.help.body;
  const K = (...keys) => { const d = h('div'); keys.forEach((k) => d.append(h('span', 'lh-key', k))); return d; };
  const g = h('div', 'lh-keys');
  const rows = [[K('Left click'), 'Walk there. Click a foe to attack it, loot to take it, a townsperson to talk.'], [K('Hold left'), 'Keep walking / keep attacking.'],
    [K('Right click'), 'Your second skill, aimed at the cursor.'], [K('1', '2', '3', '4'), 'Your other skills, aimed at the cursor.'], [K('Q'), 'Drink a Hearth Flask.'],
    [K('Shift'), 'Stand still and attack where you point.'], [K('T'), 'Recall to Lasthearth (3 seconds, broken by damage).'],
    [K('I'), 'Inventory. Right-click to equip; ▲ marks likely upgrades.'], [K('C', 'K', 'M'), 'Character, Skills & Talents, World map.'],
    [K('Enter'), 'Chat. /p party, /w name whisper, /invite name, /trade name.'], [K('Click a player'), 'Invite to party, trade, inspect.']];
  for (const [k, t] of rows) g.append(k, h('div', null, t));
  b.append(g, h('div', 'lh-sec', 'Staying alive'),
    h('div', 'lh-dim', 'Red marks on the ground are about to hurt — walk out of them. Packs follow a named leader; kill it and the rest falter. When you fall, an ally can raise you by standing over you. Spend your points: the orange pips on C and K mean you have some.'));
  const ok = btn('Into the dark', () => closePanel('help'), 'ember'); ok.style.cssText = 'display:block;margin:14px auto 0';
  b.append(ok);
}

function buildSettings() {
  const b = ui.panels.set.body;
  const save = () => { try { localStorage.setItem('lh_settings', JSON.stringify(G.settings)); } catch (e) { /* ignore */ } G.emit('settings'); };
  for (const [key, label] of [['sfx', 'Sound'], ['music', 'Music']]) {
    const r = h('input'); r.type = 'range'; r.min = 0; r.max = 100; r.value = Math.round((G.settings[key] ?? 0.7) * 100);
    r.addEventListener('input', () => { G.settings[key] = r.value / 100; save(); });
    r.addEventListener('change', () => sound('click'));
    b.append(h('div', 'lh-setrow', h('span', null, label), r));
  }
  const cb = h('input'); cb.type = 'checkbox'; cb.checked = G.settings.shake !== false; cb.style.cssText = 'flex:none;pointer-events:auto';
  cb.addEventListener('change', () => { G.settings.shake = cb.checked; save(); });
  b.append(h('div', 'lh-setrow', h('span', null, 'Shake'), cb, h('div', 'lh-dim lh-sm', 'screen shake on heavy hits')));
}

export function initPanels(g) {
  G = g;
  makePanel('char', 'Character', { group: 'left', render: renderChar });
  makePanel('skills', 'Skills & Talents', { group: 'left', render: renderSkills });
  makePanel('npc', '', { group: 'left', render: renderNpc, onClose: () => { ui.npcOpen = null; npcKey = null; ui.forgeIdx = -1; markDirty('inv'); } });
  makePanel('inspect', 'Inspect', { group: 'left' });
  makePanel('way', 'Waystones', { render: renderWay, onClose: () => { wayAt = null; } });
  makePanel('help', 'How to Survive'); buildHelp();
  makePanel('set', 'Sound'); buildSettings();

  G.on('char', () => { markDirty('char'); markDirty('skills'); markDirty('npc'); markDirty('way'); });
  G.on('inv', () => { markDirty('npc'); });
  G.on('npc', (key) => openNpc(key));
  G.on('dialog', (key, text) => { if (!NPCS[key]) return; if (npcKey !== key) openNpc(key); npcLine = text || npcLine; markDirty('npc'); });
  G.on('waystone', (id) => { wayAt = id; openPanel('way'); });
  G.on('inspect', (d) => { if (!d) return; renderInspect(d); openPanel('inspect'); });
  G.on('join', () => {
    const c = G.char; let seen = false; try { seen = !!localStorage.getItem('lh_helped'); } catch (e) { /* ignore */ }
    if (!G.film && c && c.level <= 1 && !(c.xp > 0) && !seen) { openPanel('help', true); try { localStorage.setItem('lh_helped', '1'); } catch (e) { /* ignore */ } }
  });
  G.on('dead', () => { closePanel('npc', true); closePanel('way', true); });
}

let distT = 0;
export function updatePanels(dt) {
  distT -= dt; if (distT > 0) return; distT = 0.25;
  const me = G.me; if (!me) return;
  if (npcKey && isOpen('npc')) { const n = G.world.pois.npcs.find((x) => x.id === npcKey); if (n && Math.hypot(n.x - me.x, n.y - me.y) > 7.5) closePanel('npc'); }
  if (wayAt && isOpen('way')) { const w = G.world.pois.waypoints.find((x) => x.id === wayAt); if (w && Math.hypot(w.x - me.x, w.y - me.y) > 7.5) closePanel('way'); }
}

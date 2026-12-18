// Item helpers shared by server (generation, value) and client (tooltips).
import { BASES, MODS, UNIQUES, SKILLS, RARITY, SLOT_NAME, CLASSES, itemScale } from './defs.js';

// Item shape (JSON, as stored and sent over the wire):
// { id, base, slot, name, rar:0..3, ilvl, req, cls?, dmg?:[min,max], spd?, arm?, mods:[[key,value,extra?]...], u?:uniqueKey, val }
// mods with key 'skill' carry the skill id in extra: ['skill', 1, 'cleave'].

export function modText(m) {
  const def = MODS[m[0]];
  if (!def) return m[0] + ' ' + m[1];
  const v = def.dec ? (+m[1]).toFixed(def.dec) : Math.round(m[1]);
  let s = def.fmt.replace('#', v);
  if (m[0] === 'skill') s = s.replace('{skill}', SKILLS[m[2]] ? SKILLS[m[2]].name : 'a skill');
  return s;
}

// Tooltip lines: [{t:text, c:cssClass}] - classes: name, sub, base, mod, uniq, req, val, flavor
export function itemLines(it) {
  const base = BASES[it.base] || {};
  const out = [];
  out.push({ t: it.name, c: 'name r' + it.rar });
  out.push({ t: RARITY[it.rar] + ' ' + (base.name && it.rar > 0 && it.name !== base.name ? base.name : SLOT_NAME[it.slot]), c: 'sub' });
  if (it.dmg) {
    out.push({ t: `${it.dmg[0]}–${it.dmg[1]} damage`, c: 'base' });
    out.push({ t: `${(+it.spd).toFixed(2)} attacks per second`, c: 'base' });
  }
  if (it.arm) out.push({ t: `${it.arm} armor`, c: 'base' });
  for (const m of it.mods || []) out.push({ t: modText(m), c: 'mod' });
  if (it.u && UNIQUES[it.u]) out.push({ t: UNIQUES[it.u].u, c: 'uniq' });
  if (it.cls) out.push({ t: CLASSES[it.cls].name + ' only', c: 'req' });
  out.push({ t: `Requires level ${it.req}  ·  item level ${it.ilvl}`, c: 'req' });
  out.push({ t: `Sells for ${it.val} gold`, c: 'val' });
  return out;
}

export function itemDps(it) { return it.dmg ? ((it.dmg[0] + it.dmg[1]) / 2) * it.spd : 0; }

// a rough single-number score used by bots (and the "better?" arrow in the UI)
export function itemScore(it, cls) {
  if (!it) return 0;
  if (it.cls && cls && it.cls !== cls) return -1;
  let s = itemDps(it) * 6 + (it.arm || 0) * 1.5 + it.rar * 4;
  const prim = cls ? CLASSES[cls].primary : null;
  for (const m of it.mods || []) {
    const k = m[0], v = m[1];
    if (k === 'dmgPct') s += v * 1.2; else if (k === 'flatDmg') s += v * 5; else if (k === 'aspd') s += v * 1.1;
    else if (k === 'crit') s += v * 1.6; else if (k === 'critDmg') s += v * 0.4; else if (k === 'hp') s += v * 0.5;
    else if (k === 'armor') s += v * 1.2; else if (k === prim) s += v * 2.2; else if (k === 'vit') s += v * 1.6;
    else if (k === 'move') s += v * 1.2; else if (k === 'cdr') s += v * 1.2; else if (k === 'skill') s += 12; else s += v * 0.4;
  }
  if (it.u) s += 40;
  return s;
}

export function baseStats(baseKey, ilvl) {
  const b = BASES[baseKey]; const sc = itemScale(ilvl); const o = {};
  if (b.dmg) { o.dmg = [Math.max(1, Math.round(b.dmg[0] * sc)), Math.max(2, Math.round(b.dmg[1] * sc))]; o.spd = b.spd; }
  if (b.arm) o.arm = Math.max(1, Math.round(b.arm * (1 + 0.16 * (ilvl - 1))));
  return o;
}

// what the renderer needs to draw a player's gear: [weaponVis, weaponTier, weaponRar, helmVis, helmRar, chestVis, chestTier, chestRar, offVis, offRar, trail]
export function lookOf(equip) {
  const g = (s) => equip[s];
  const b = (s) => (g(s) ? BASES[g(s).base] : null);
  return [
    b('weapon') ? b('weapon').vis : '', b('weapon') ? b('weapon').tier : 0, g('weapon') ? g('weapon').rar : 0,
    b('helm') ? b('helm').vis : '', g('helm') ? g('helm').rar : 0,
    b('chest') ? b('chest').vis : '', b('chest') ? b('chest').tier : 0, g('chest') ? g('chest').rar : 0,
    b('offhand') ? b('offhand').vis : '', g('offhand') ? g('offhand').rar : 0,
    g('boots') && g('boots').u === 'gloamstriders' ? 1 : 0,
  ];
}

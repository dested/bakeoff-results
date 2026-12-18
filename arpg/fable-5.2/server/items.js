// Item generation (server only).
import { BASES, BASE_IDS, MODS, MOD_IDS, UNIQUES, UNIQUE_IDS, CLASSES, SKILLS } from '../shared/defs.js';
import { baseStats } from '../shared/items.js';

let nextItemId = 1;
const rid = () => 'i' + (nextItemId++).toString(36) + Math.floor(Math.random() * 1296).toString(36);

const RARE_A = ['Grim', 'Ashen', 'Hollow', 'Pale', 'Cinder', 'Dusk', 'Bleak', 'Ember', 'Sorrow', 'Gloam', 'Vigil', 'Soot', 'Dread', 'Wan', 'Kindled', 'Mourning', 'Brand', 'Wither'];
const RARE_B = {
  weapon: ['Bite', 'Edge', 'Song', 'Ruin', 'Oath', 'Thirst', 'Spite', 'Verdict', 'Howl'],
  offhand: ['Ward', 'Bulwark', 'Keeper', 'Wall', 'Promise', 'Watch'],
  helm: ['Crown', 'Brow', 'Visage', 'Veil', 'Gaze'],
  chest: ['Shroud', 'Hide', 'Mantle', 'Carapace', 'Embrace'],
  gloves: ['Grasp', 'Clutch', 'Touch', 'Fists'],
  boots: ['Tread', 'Stride', 'Path', 'March'],
  ring: ['Band', 'Loop', 'Coil', 'Vow', 'Knot'],
  amulet: ['Heart', 'Eye', 'Tear', 'Charm', 'Token'],
};

const pickW = (arr, wf) => { let tot = 0; for (const a of arr) tot += wf(a); let r = Math.random() * tot; for (const a of arr) { r -= wf(a); if (r <= 0) return a; } return arr[arr.length - 1]; };

function rollMod(key, ilvl, slot, cls) {
  const d = MODS[key];
  let v = d.v[0] + Math.random() * (d.v[1] - d.v[0]);
  if (d.scale === 'lin') v *= 1 + 0.12 * (ilvl - 1);
  else if (d.scale === 'slow') v *= 1 + 0.04 * (ilvl - 1);
  if (slot !== 'weapon' && key === 'dmgPct') v *= 0.55;
  v = d.dec ? Math.round(v * 10) / 10 : Math.max(1, Math.round(v));
  if (key === 'skill') {
    const c = cls || Object.keys(CLASSES)[Math.floor(Math.random() * 3)];
    const sk = CLASSES[c].skills[Math.floor(Math.random() * 6)];
    return [key, 1, sk];
  }
  return [key, v];
}

export function itemValue(it) { return Math.round((6 + it.ilvl * 3.2) * [1, 2.6, 7, 26][it.rar]); }

// opts: {slot, cls (bias / restrict class), base}
export function genItem(ilvl, rar, opts = {}) {
  ilvl = Math.max(1, Math.min(30, Math.round(ilvl)));
  if (rar === 3) {
    const pool = UNIQUE_IDS.filter((k) => UNIQUES[k].min <= ilvl + 1 && (!opts.slot || BASES[UNIQUES[k].base].slot === opts.slot) && (!opts.cls || !BASES[UNIQUES[k].base].cls || BASES[UNIQUES[k].base].cls === opts.cls || Math.random() < 0.2));
    if (!pool.length) rar = 2;
    else return makeUnique(pool[Math.floor(Math.random() * pool.length)], ilvl);
  }
  let pool = BASE_IDS.filter((k) => BASES[k].min <= ilvl && (!opts.slot || BASES[k].slot === opts.slot));
  if (opts.base) pool = [opts.base];
  if (!pool.length) pool = BASE_IDS.filter((k) => BASES[k].slot === (opts.slot || 'ring'));
  const baseKey = pickW(pool, (k) => {
    const b = BASES[k];
    let w = 1 + b.tier * 1.2 + (b.min >= ilvl - 3 ? 0.6 : 0);
    if (b.slot === 'weapon') w *= 1.6;
    if (b.cls && opts.cls) w *= b.cls === opts.cls ? 3.2 : 0.35;
    if (b.slot === 'ring' || b.slot === 'amulet') w *= 0.55;
    return w;
  });
  const b = BASES[baseKey];
  const it = { id: rid(), base: baseKey, slot: b.slot, name: b.name, rar, ilvl, req: Math.max(1, ilvl - 2), mods: [] };
  if (b.cls) it.cls = b.cls;
  Object.assign(it, baseStats(baseKey, ilvl));
  if (b.implicit) for (const m of b.implicit) it.mods.push([m[0], m[1]]);
  if (b.slot === 'ring' || b.slot === 'amulet') { if (rar < 1) it.rar = rar = 1; }
  const n = rar === 0 ? 0 : rar === 1 ? 1 + (Math.random() < 0.55 ? 1 : 0) : 3 + (Math.random() < 0.5 ? 1 : 0) + (ilvl >= 8 && Math.random() < 0.4 ? 1 : 0);
  const used = new Set(it.mods.map((m) => m[0]));
  const avail = MOD_IDS.filter((k) => MODS[k].slots.includes(b.slot));
  const prim = b.cls ? CLASSES[b.cls].primary : opts.cls ? CLASSES[opts.cls].primary : null;
  let pre = null, suf = null;
  for (let i = 0; i < n; i++) {
    const cand = avail.filter((k) => !used.has(k));
    if (!cand.length) break;
    const key = pickW(cand, (k) => {
      if (k === 'skill') return 0.35;
      if (k === 'str' || k === 'dex' || k === 'wil') return prim ? (k === prim ? 1.6 : b.cls ? 0.05 : 0.2) : 0.7;
      if (k === 'mf' || k === 'gf' || k === 'thorns') return 0.5;
      return 1;
    });
    used.add(key);
    const m = rollMod(key, ilvl, b.slot, b.cls || opts.cls);
    it.mods.push(m);
    if (MODS[key].pre && !pre) pre = MODS[key].pre; else if (MODS[key].suf && !suf) suf = MODS[key].suf;
  }
  if (rar === 1) it.name = (pre ? pre + ' ' : '') + b.name + (suf ? ' ' + suf : '');
  else if (rar === 2) it.name = RARE_A[Math.floor(Math.random() * RARE_A.length)] + ' ' + RARE_B[b.slot][Math.floor(Math.random() * RARE_B[b.slot].length)];
  it.val = itemValue(it);
  return it;
}

export function makeUnique(key, ilvl) {
  const u = UNIQUES[key]; const b = BASES[u.base];
  ilvl = Math.max(ilvl, u.min);
  const it = { id: rid(), base: u.base, slot: b.slot, name: u.name, rar: 3, ilvl, req: Math.max(1, ilvl - 2), mods: [], u: key };
  if (b.cls) it.cls = b.cls;
  Object.assign(it, baseStats(u.base, ilvl + 1));
  if (b.implicit) for (const m of b.implicit) it.mods.push([m[0], m[1]]);
  for (const m of u.mods) {
    const d = MODS[m[0]]; let v = m[1];
    if (d.scale === 'lin') v *= 1 + 0.05 * (ilvl - u.min);
    const ex = it.mods.find((x) => x[0] === m[0]);
    if (ex) ex[1] += Math.round(v); else it.mods.push([m[0], d.dec ? Math.round(v * 10) / 10 : Math.round(v)]);
  }
  it.val = itemValue(it);
  return it;
}

// reroll the affixes of an item, keeping base / rarity / level (uniques cannot be reforged)
export function reforge(it, cls) {
  if (it.rar === 3 || it.rar === 0) return null;
  const n = genItem(it.ilvl, it.rar, { base: it.base, cls });
  n.id = it.id;
  return n;
}

export function starterGear(cls) {
  const w = { warden: 'shortsword', kindler: 'ashstaff', nightjar: 'shortbow' }[cls];
  const c = { warden: 'hauberk', kindler: 'robe', nightjar: 'jerkin' }[cls];
  const eq = { weapon: genItem(1, 0, { base: w }), chest: genItem(1, 0, { base: c }) };
  if (cls === 'warden') eq.offhand = genItem(1, 0, { base: 'buckler' });
  return eq;
}

// Validate an item loaded from disk (never trust files blindly; drop anything malformed).
export function validItem(it) {
  if (!it || typeof it !== 'object') return false;
  if (!BASES[it.base] || BASES[it.base].slot !== it.slot) return false;
  if (!Array.isArray(it.mods)) return false;
  for (const m of it.mods) if (!Array.isArray(m) || !MODS[m[0]] || typeof m[1] !== 'number' || (m[0] === 'skill' && !SKILLS[m[2]])) return false;
  if (it.u && !UNIQUES[it.u]) return false;
  return typeof it.name === 'string' && typeof it.ilvl === 'number' && typeof it.rar === 'number';
}
export function reId(it) { it.id = rid(); return it; }

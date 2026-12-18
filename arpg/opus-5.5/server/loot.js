// Item generation and drop tables.
import { BASES, AFFIXES, UNIQUES, TIER_LEVEL } from '../shared/data/items.js';
import { CLASSES, SKILLS } from '../shared/data/classes.js';
import { rnd } from '../shared/rng.js';

let uidCounter = Date.now() % 1e9;
export function newUid() { return (++uidCounter).toString(36) + Math.floor(Math.random() * 1296).toString(36); }

const CLASS_BASES = {
  warden: ['sword', 'axe', 'mace', 'shield', 'helm', 'greathelm', 'mail', 'plate', 'gauntlets', 'greaves'],
  stalker: ['bow', 'crossbow', 'quiver', 'hood', 'cap', 'leather', 'gloves', 'boots'],
  lampwright: ['wand', 'staff', 'orb', 'circlet', 'hood', 'robe', 'gloves', 'boots'],
};
const ALL_BASES = Object.keys(BASES);
const JEWELRY = ['ring', 'amulet'];

const RARE_A = ['Dusk', 'Ember', 'Ash', 'Gloam', 'Wick', 'Pale', 'Hollow', 'Grave', 'Cinder', 'Moth', 'Bone', 'Storm', 'Rot', 'Dread', 'Lantern', 'Sorrow', 'Bright', 'Iron', 'Raven', 'Mire'];
const RARE_B = { weapon: ['Bite', 'Song', 'Edge', 'Fang', 'Thorn', 'Kiss', 'Reaver', 'Call', 'Spite', 'Brand'], offhand: ['Ward', 'Aegis', 'Eye', 'Heart', 'Guard', 'Bulwark'],
  helm: ['Crown', 'Visage', 'Cowl', 'Brow', 'Mask'], chest: ['Shroud', 'Mantle', 'Carapace', 'Coat', 'Hide'], gloves: ['Grasp', 'Hands', 'Fists', 'Touch'],
  boots: ['Stride', 'Tread', 'Path', 'Walk'], amulet: ['Charm', 'Heart', 'Locket', 'Talisman'], ring: ['Band', 'Coil', 'Loop', 'Circle', 'Knot'] };
const FABLED = ['Sorrowbinder', 'Nightwhisper', 'Dawnbreaker', 'Ashkeeper', 'Mothsbane', 'Gravecaller', 'Lightdrinker', 'Hollowheart', 'Wickwarden', 'Duskreaver', 'Cindersong', 'Mirelight', 'Boneflame', 'Lastbreath', 'Ironoath'];
const POWER_POOL = ['chain', 'burn', 'frostbite', 'novaOnKill', 'extraProj', 'thornburst', 'vampiric', 'berserk', 'sprint', 'shadowstep', 'echo', 'dodge', 'lightbearer'];

function slotOf(base) { const s = BASES[base].slot; return s; }

export function makeItem({ ilvl, rarity, base, cls }) {
  if (rarity === 4) {
    const pool = UNIQUES.filter(u => u.ilvl <= ilvl + 1 && !u.bossOnly);
    if (pool.length) return makeUnique(rnd.pick(pool), ilvl);
    rarity = 3;
  }
  if (!base) {
    if (rnd.chance(0.12)) base = rnd.pick(JEWELRY);
    else if (cls && rnd.chance(0.65)) base = rnd.pick(CLASS_BASES[cls]);
    else base = rnd.pick(ALL_BASES.filter(b => !JEWELRY.includes(b)));
  }
  const B = BASES[base];
  let tier = 0;
  for (let t = 2; t >= 0; t--) if (ilvl >= TIER_LEVEL[t]) { tier = t; break; }
  if (tier > 0 && rnd.chance(0.25)) tier--;
  const it = { uid: newUid(), base, tier, rarity, ilvl, affixes: {}, powers: [] };
  const slot = B.slot;
  if (B.dmg) {
    const [a, b] = B.dmg[tier];
    const q = rnd.range(0.9, 1.15) * (1 + Math.max(0, ilvl - TIER_LEVEL[tier]) * 0.04);
    it.dmg = [Math.max(1, Math.round(a * q)), Math.max(2, Math.round(b * q))];
  }
  const nAff = rarity === 0 ? 0 : rarity === 1 ? rnd.int(1, 2) : rarity === 2 ? rnd.int(3, 4) : rnd.int(4, 5);
  const pool = Object.entries(AFFIXES).filter(([k, a]) => a.slots.includes(slot) && (!a.minIlvl || ilvl >= a.minIlvl));
  const chosen = [];
  for (let i = 0; i < nAff && pool.length; i++) {
    const k = rnd.weighted(pool.filter(([kk]) => !chosen.includes(kk)).map(([kk, a]) => [kk, a.w]));
    if (!k) break;
    chosen.push(k);
    const a = AFFIXES[k];
    const m = rarity >= 2 ? 1.15 : 1;
    let v = Math.round(rnd.range(a.r[0], a.r[1]) * (1 + ilvl * a.k) * m);
    if (k === 'skill') {
      v = 1 + (ilvl > 8 && rnd.chance(0.3) ? 1 : 0);
      const c = cls && rnd.chance(0.7) ? cls : rnd.pick(Object.keys(CLASSES));
      const sk = rnd.pick(CLASSES[c].skills);
      it.skill = sk; it.skillName = SKILLS[sk].name;
    }
    it.affixes[k] = Math.max(1, v);
  }
  if (rarity >= 3) it.powers.push(rnd.pick(POWER_POOL));
  // naming
  if (rarity === 1) {
    const keys = Object.keys(it.affixes);
    const pre = keys[0] ? AFFIXES[keys[0]].pre : '';
    const suf = keys[1] ? AFFIXES[keys[1]].suf : '';
    it.name = `${pre} ${B.names[tier]}${suf ? ' ' + suf : ''}`.trim();
  } else if (rarity === 2) {
    const s = slot === 'ring' ? 'ring' : slot;
    it.name = `${rnd.pick(RARE_A)} ${rnd.pick(RARE_B[s] || RARE_B.weapon)}`;
  } else if (rarity === 3) {
    it.name = rnd.pick(FABLED);
  }
  it.req = Math.max(1, Math.floor(ilvl * 0.75));
  return it;
}

export function makeUnique(u, ilvl) {
  const B = BASES[u.base];
  const it = { uid: newUid(), base: u.base, tier: u.tier, rarity: 4, ilvl: Math.max(ilvl, u.ilvl), name: u.name, unique: u.uid, affixes: { ...u.affixes }, powers: [...u.powers], lore: u.lore };
  if (B.dmg) { const [a, b] = B.dmg[u.tier]; it.dmg = [Math.round(a * 1.25), Math.round(b * 1.3)]; }
  it.req = Math.max(1, Math.floor(u.ilvl * 0.75));
  return it;
}

export function rollRarity(mf = 0, bonus = 1) {
  const m = 1 + mf / 100;
  return rnd.weighted([[0, 40], [1, 38], [2, 14 * m * bonus], [3, 4 * m * bonus], [4, 1.2 * m * bonus]]);
}

export function starterGear(cls) {
  const C = CLASSES[cls];
  const eq = {};
  for (const [slot, base] of Object.entries(C.start)) {
    const it = makeItem({ ilvl: 1, rarity: 0, base, cls });
    it.tier = 0; it.req = 1;
    if (BASES[base].dmg) it.dmg = [...BASES[base].dmg[0]];
    eq[slot] = it;
  }
  return eq;
}

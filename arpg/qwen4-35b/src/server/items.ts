// Cinderreach server - item generation and derived stats.
import {
  AFFIX_MAP, BASES, BOON_MAP, CLASSES, EMPTY_MODS, LEGENDARY_SPECIALS, MAX_LEVEL,
  RARITY, SLOTS, XP_TABLE,
  type AffixInst, type ClassId, type ItemInst, type Mods, type Rarity, type Slot, type StatId,
} from '../shared/config';
import { mulberry32, pick, randInt, randRange } from '../shared/util';

export interface Stats {
  hpMax: number; mpMax: number; armor: number;
  dmgMin: number; dmgMax: number; atkSpeed: number; moveSpeed: number;
  crit: number; critMult: number;
  firePct: number; frostPct: number; shadowPct: number;
  lifeSteal: number; cdrPct: number; regen: number;
  dr: number; thorns: number; evasion: number;
  xpPct: number; goldPct: number;
}

export interface PlayerLike {
  cls: ClassId; level: number; boons: string[];
  eq: Record<string, ItemInst | null>;
}

export function mergeMods(a: Mods, b: Partial<Mods>): Mods {
  const out = { ...a } as Mods;
  for (const k of Object.keys(b) as (keyof Mods)[]) out[k] = (out[k] || 0) + (b[k] || 0);
  return out;
}

export function computeStats(p: PlayerLike): Stats {
  const c = CLASSES[p.cls];
  const lv = p.level - 1;
  let hp = c.hp + c.hpPerLevel * lv;
  let mp = c.mp + c.mpPerLevel * lv;
  let armor = c.armor + c.armorPerLevel * lv;
  let dmgMin = c.dmg[0] + c.dmgPerLevel * lv;
  let dmgMax = c.dmg[1] + c.dmgPerLevel * lv * 1.15;
  let atkSpeed = c.atkSpeed;
  let moveSpeed = c.moveSpeed;
  let crit = c.crit;
  let critMult = c.critMult;
  let mods: Mods = { ...EMPTY_MODS };

  for (const bid of p.boons) { const b = BOON_MAP[bid]; if (b) mods = mergeMods(mods, b.mods); }

  for (const slot of SLOTS) {
    const it = p.eq[slot];
    if (!it) continue;
    if (it.armor) armor += it.armor;
    if (it.dmg) { dmgMin += it.dmg[0]; dmgMax += it.dmg[1]; }
    if (it.atk) atkSpeed = (atkSpeed + it.atk) / 2;
    for (const af of it.affixes) applyAffix(mods, af);
    if (it.special) {
      const sp = LEGENDARY_SPECIALS.find(s => s.id === it.special);
      if (sp) mods = mergeMods(mods, sp.mods);
    }
  }

  hp *= 1 + mods.hpPct;
  mp *= 1 + mods.mpPct;
  armor += mods.armorFlat;
  dmgMin *= 1 + mods.dmgPct;
  dmgMax *= 1 + mods.dmgPct;
  atkSpeed *= 1 + mods.atkSpeedPct;
  moveSpeed *= 1 + mods.moveSpeedPct;
  crit += mods.critPct;
  critMult += mods.critDmg;

  return {
    hpMax: Math.round(hp), mpMax: Math.round(mp), armor: Math.round(armor),
    dmgMin: Math.round(dmgMin * 10) / 10, dmgMax: Math.round(dmgMax * 10) / 10,
    atkSpeed: Math.round(atkSpeed * 100) / 100, moveSpeed: Math.round(moveSpeed * 100) / 100,
    crit: Math.round(crit * 1000) / 1000, critMult: Math.round(critMult * 100) / 100,
    firePct: mods.firePct, frostPct: mods.frostPct, shadowPct: mods.shadowPct,
    lifeSteal: mods.lifeSteal, cdrPct: mods.cdrPct, regen: mods.regen,
    dr: mods.dr, thorns: mods.thorns, evasion: mods.evasion,
    xpPct: mods.xpPct, goldPct: mods.goldPct,
  };
}

function applyAffix(mods: Mods, af: AffixInst) {
  switch (af.stat) {
    case 'dmgPct': mods.dmgPct += af.val / 100; break;
    case 'atkSpeedPct': mods.atkSpeedPct += af.val / 100; break;
    case 'critPct': mods.critPct += af.val / 100; break;
    case 'critDmg': mods.critDmg += af.val / 100; break;
    case 'hpPct': mods.hpPct += af.val / 100; break;
    case 'moveSpeedPct': mods.moveSpeedPct += af.val / 100; break;
    case 'cdrPct': mods.cdrPct += af.val / 100; break;
    case 'lifeSteal': mods.lifeSteal += af.val / 100; break;
    case 'firePct': mods.firePct += af.val / 100; break;
    case 'frostPct': mods.frostPct += af.val / 100; break;
    case 'shadowPct': mods.shadowPct += af.val / 100; break;
    case 'xpPct': mods.xpPct += af.val / 100; break;
    case 'goldPct': mods.goldPct += af.val / 100; break;
    case 'dmgFlat': break;
    case 'hpFlat': break;
    case 'armorFlat': mods.armorFlat += af.val; break;
    case 'mpFlat': break;
    case 'regen': mods.regen += af.val; break;
    case 'thorns': mods.thorns += af.val; break;
  }
}

// flat bonuses folded in after the fact
export function finalizeStats(p: PlayerLike, s: Stats): Stats {
  let mods: Mods = { ...EMPTY_MODS };
  for (const bid of p.boons) { const b = BOON_MAP[bid]; if (b) mods = mergeMods(mods, b.mods); }
  let dmgFlat = 0, hpFlat = 0, mpFlat = 0;
  for (const slot of SLOTS) {
    const it = p.eq[slot]; if (!it) continue;
    for (const af of it.affixes) {
      if (af.stat === 'dmgFlat') dmgFlat += af.val;
      if (af.stat === 'hpFlat') hpFlat += af.val;
      if (af.stat === 'mpFlat') mpFlat += af.val;
    }
  }
  return {
    ...s,
    dmgMin: s.dmgMin + dmgFlat, dmgMax: s.dmgMax + dmgFlat,
    hpMax: s.hpMax + Math.round(hpFlat), mpMax: s.mpMax + Math.round(mpFlat),
  };
}

const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

export function rollRarity(rng: () => number, ilvl: number, bonus = 0): Rarity {
  const weights = RARITY_ORDER.map((r, i) => {
    let w = RARITY[r].weight;
    // better gear is more likely at higher ilvl and with luck bonus
    const bias = Math.min(3, (ilvl / 8) + bonus);
    if (i > 0) w *= 1 + bias * 0.35 * i;
    if (i < 2) w *= Math.max(0.25, 1 - bias * 0.2);
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < weights.length; i++) { roll -= weights[i]; if (roll <= 0) return RARITY_ORDER[i]; }
  return 'common';
}

let UID = 1;
export function nextUid() { return UID++; }
export function setUidSeed(v: number) { UID = Math.max(UID, v); }

const PREFIX: Record<Rarity, string[]> = {
  common: ['Plain', 'Worn', 'Rough'], uncommon: ['Good', 'Keen', 'Stout'],
  rare: ['Runebred', 'Etched', 'Gleaming'], epic: ['Dread', 'Soulbound', 'Voidkissed'],
  legendary: ['Kingsbane', 'Ashforged', 'Worldsunder', 'Hollowborn'],
};

export function rollItem(rng: () => number, ilvl: number, slot?: Slot, rarity?: Rarity): ItemInst {
  const r = rarity || rollRarity(rng, ilvl);
  const slots: Slot[] = slot ? [slot] : SLOTS;
  const s = pick(slots, rng);
  const pool = BASES.filter(b => b.slot === s && b.level <= Math.max(1, ilvl + 2));
  const base = pool.length ? pick(pool, rng) : BASES.filter(b => b.slot === s)[0];
  const def = RARITY[r];
  const nAff = Math.min(def.affixes, base.slot === 'weapon' ? 4 : 4);
  const affixes: AffixInst[] = [];
  const used = new Set<StatId>();
  for (let i = 0; i < nAff; i++) {
    let a = pick(AFFIX_MAP ? Object.values(AFFIX_MAP) : [], rng);
    let guard = 0;
    while (used.has(a.stat) && guard++ < 20) a = pick(Object.values(AFFIX_MAP), rng);
    used.add(a.stat);
    const scale = def.mult * (1 + (ilvl - 1) * 0.16);
    let val = randRange(rng, a.min, a.max) * scale;
    val = Math.max(1, Math.round(val * 10) / 10);
    affixes.push({ stat: a.stat, name: a.name, val });
  }
  const special = r === 'legendary' ? pick(LEGENDARY_SPECIALS, rng).id : undefined;
  const armorMult = base.slot === 'weapon' ? 0 : def.mult;
  const dmg = base.dmg ? ([Math.round(base.dmg[0] * (1 + (def.mult - 1) * 0.6)), Math.round(base.dmg[1] * (1 + (def.mult - 1) * 0.6))] as [number, number]) : undefined;
  const name = `${pick(PREFIX[r], rng)} ${base.name}`;
  const gold = Math.max(2, Math.round((8 + ilvl * 3) * def.mult * (1 + affixes.length * 0.15)));
  return {
    uid: nextUid(), base: base.name, slot: s, rarity: r, ilvl,
    armor: Math.round(base.armor * armorMult), dmg, atk: base.atk, weapon: base.weapon,
    affixes, special, name, gold,
  };
}

export function itemPower(it: ItemInst): number {
  let p = it.armor * 2 + (it.dmg ? it.dmg[0] + it.dmg[1] : 0) * 2;
  for (const a of it.affixes) p += a.val * (a.stat === 'critDmg' || a.stat === 'critPct' ? 1.5 : 1);
  if (it.special) p += 25;
  return Math.round(p);
}

export function xpForLevel(level: number): number { return level >= MAX_LEVEL ? Infinity : XP_TABLE(level); }

export function starterKit(cls: ClassId): { inv: ItemInst[]; eq: Record<string, ItemInst | null> } {
  const rng = mulberry32(1234 + cls.length);
  const eq: Record<string, ItemInst | null> = { weapon: null, offhand: null, helm: null, chest: null, boots: null, ring: null, amulet: null };
  const inv: ItemInst[] = [];
  const wep = rollItem(rng, 1, 'weapon', 'common'); wep.base = cls === 'warden' ? 'Rusted Sword' : cls === 'emberwright' ? 'Ashwood Staff' : 'Notched Daggers';
  wep.weapon = cls === 'warden' ? 'sword' : cls === 'emberwright' ? 'staff' : 'dagger';
  wep.name = 'Worn ' + wep.base;
  eq.weapon = wep;
  eq.chest = rollItem(rng, 1, 'chest', 'common');
  eq.boots = rollItem(rng, 1, 'boots', 'common');
  if (cls === 'warden') eq.offhand = rollItem(rng, 1, 'offhand', 'common');
  inv.push(rollItem(rng, 2, 'ring', 'common'));
  return { inv, eq };
}
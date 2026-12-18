// Derived character stats from level + equipment + talents (shared: server is authoritative, client mirrors for UI).
import { CLASSES, TALENTS, talentById, SKILLS } from './game/classes.js';
import { BASES } from './game/items.js';
import { PLAYER_SPEED } from './consts.js';

export const EQUIP_SLOTS = ['weapon', 'offhand', 'head', 'chest', 'hands', 'feet', 'amulet', 'ring1', 'ring2'];

export function emptyStats() {
  return { life: 0, lifePct: 0, resMax: 0, resPct: 0, resRegenP: 0, lifeRegen: 0, armor: 0, armorPct: 0, dmgPct: 0, fireP: 0, coldP: 0, lightP: 0, poisonP: 0,
    critC: 0, critD: 0, haste: 0, cdr: 0, area: 0, projAdd: 0, pierceAdd: 0, leech: 0, lifeKill: 0, resKill: 0, moveP: 0, dodge: 0, block: 0, thorns: 0,
    rFire: 0, rCold: 0, rLight: 0, rPoison: 0, resAll: 0, gf: 0, mf: 0, xpP: 0, potP: 0, allyDmg: 0, auraRegen: 0, skillAll: 0, skillCls: 0, flat: 0,
    furyGain: 0, unyielding: 0, thornsLvl: 0, execute: 0, auraDmg: 0, auraArmor: 0, auraCrit: 0, immortal: 0, poisonTips: 0, rollBonus: 0, chillTouch: 0,
    barrierKill: 0, siphon: 0, healP: 0, echo: 0 };
}

export function computeStats(ch) {
  const C = CLASSES[ch.cls];
  const lvl = ch.level;
  const S = emptyStats();
  S.pw = {};
  let wMin = 2, wMax = 4, wBase = null, blockBase = 0;
  let armorFlat = C.armorBase + lvl * 0.6;
  const eq = ch.eq || {};
  for (const slot of EQUIP_SLOTS) {
    const it = eq[slot];
    if (!it) continue;
    const B = BASES[it.b];
    if (!B) continue;
    if (slot === 'weapon' && it.dm) { wMin = it.dm[0]; wMax = it.dm[1]; wBase = B; }
    if (it.ar) armorFlat += it.ar;
    if (it.bk) blockBase += it.bk;
    if (B.crit) S.critC += 3 + it.l * 0.12;
    if (B.res) S.resMax += 8 + it.l * 0.9;
    if (B.dmg) S.dmgPct += 4 + it.l * 0.35;
    for (const a of it.a) {
      const id = a[0];
      if (id === 'flat') { wMin += a[1]; wMax += a[2]; continue; }
      if (id === 'skillCls') { S.skillCls += a[1]; continue; }
      if (id in S) S[id] += a[1];
    }
    if (it.pw) S.pw[it.pw] = true;
  }
  // talents
  for (const tid of ch.talents || []) {
    const t = talentById(ch.cls, tid);
    if (!t) continue;
    for (const k in t.st) { if (k in S) S[k] += t.st[k]; }
  }
  S.resAllCap = S.resAll;
  S.wMin = wMin; S.wMax = wMax; S.wAvg = (wMin + wMax) / 2; S.wBase = wBase ? wBase.type : null;
  S.twoHand = !!(wBase && wBase.hands === 2);
  S.maxHp = Math.round((C.hp + C.hpPerLvl * (lvl - 1)) * (1 + S.lifePct / 100) + S.life);
  S.maxRes = Math.round((C.res + C.resPerLvl * (lvl - 1) + S.resMax) * (1 + S.resPct / 100));
  S.resRegen = C.resRegen * (1 + S.resRegenP / 100);
  S.resDecay = C.resDecay;
  S.armor = Math.round(armorFlat * (1 + S.armorPct / 100) + S.life * 0);
  S.block = Math.min(50, blockBase + S.block);
  S.dodge = Math.min(40, S.dodge);
  S.critChance = Math.min(75, 5 + S.critC);
  S.critMult = 1.5 + S.critD / 100;
  S.moveSpeed = PLAYER_SPEED * (1 + Math.min(60, S.moveP + C.moveBase) / 100);
  S.res = {
    fire: Math.min(75, S.rFire + S.resAll), cold: Math.min(75, S.rCold + S.resAll), light: Math.min(75, S.rLight + S.resAll), poison: Math.min(75, S.rPoison + S.resAll), phys: 0,
  };
  S.haste = Math.min(100, S.haste); S.cdr = Math.min(50, S.cdr);
  S.dmgBase = S.wAvg + 3 + 1.8 * lvl;     // damage a 100% skill deals before multipliers
  S.hpRegenTotal = 1 + lvl * 0.15 + S.lifeRegen;
  return S;
}
// Skill rank including gear bonuses
export function effRank(ch, S, id) {
  const r = (ch.ranks && ch.ranks[id]) || 0;
  if (!r) return 0;
  return r + (S.skillAll || 0) + (S.skillCls || 0);
}
export const unspentPoints = (ch) => { let s = 0; for (const k in ch.ranks || {}) s += ch.ranks[k]; return ch.level - (s - 1); };
export const talentSlotsFor = (level) => [4, 8, 12, 16, 20].filter((l) => level >= l).length;
export const armorReduction = (armor, attackerLvl) => armor / (armor + 30 + 14 * attackerLvl);
export function xpMult(playerLvl, monLvl) { const d = playerLvl - monLvl; return d <= 3 ? 1 : Math.max(0.08, 1 - (d - 3) * 0.2); }
export const potionHeal = (S) => Math.round(S.maxHp * 0.42 * (1 + S.potP / 100) + 15);
export const potionRes = (S) => Math.round(S.maxRes * 0.45 * (1 + S.potP / 100) + 10);
export const potionPrice = (lvl) => Math.round(10 + lvl * 3.2);
export { SKILLS, TALENTS };

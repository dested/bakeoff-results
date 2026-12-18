// Derived character stats from class, level, equipment and talents. Server-authoritative; client uses it for display.
import { CLASSES, SKILLS } from './data/classes.js';
import { BASES, SLOTS } from './data/items.js';

export function computeStats(ch) {
  const C = CLASSES[ch.cls];
  const L = ch.level;
  const s = {
    maxHp: C.hp + C.hpLvl * (L - 1), maxMp: C.mp + C.mpLvl * (L - 1),
    hpRegen: 0.6 + L * 0.12, mpRegen: C.mpRegen * (1 + L * 0.03), mpOnHit: C.mpOnHit,
    armor: C.armor + L * 1.5, dmg: [1, 3], spell: [5 + L * 1.2, 9 + L * 1.8], wkind: 'none', twoHand: false,
    dmgPct: 0, spellPct: 0, flatDmg: 0, fireDmg: 0, crit: 5, critDmg: 50, atkSpeed: 0, moveSpeed: 0,
    res: { fire: 0, frost: 0, poison: 0, gloom: 0 }, lifeSteal: 0, lifeRegen: 0, manaRegen: 0, thorns: 0,
    magicFind: 0, goldFind: 0, cdr: 0, light: 0, block: 0, allSkills: 0, skillBonus: {}, powers: new Set(),
    lifeFlat: 0, manaFlat: 0, speed: C.speed,
  };
  s.flatDmg = Math.round(L * 0.6);
  const eq = ch.equip || {};
  for (const slot of SLOTS) {
    const it = eq[slot];
    if (!it) continue;
    const b = BASES[it.base]; const t = it.tier || 0;
    if (!b) continue;
    if (slot === 'weapon') {
      s.wkind = b.wkind; s.twoHand = !!b.twoHand;
      if (b.dmg) s.dmg = it.dmg ? [it.dmg[0], it.dmg[1]] : [b.dmg[t][0], b.dmg[t][1]];
      if (b.spell) { s.spell[0] += b.spell[t][0]; s.spell[1] += b.spell[t][1]; }
    }
    if (b.armor) s.armor += b.armor[t];
    if (b.block) s.block += b.block[t];
    if (b.spellPct) s.spellPct += b.spellPct[t];
    if (b.dmgPct) s.dmgPct += b.dmgPct[t];
    if (b.crit) s.crit += b.crit[t];
    if (b.mana) s.manaFlat += b.mana[t];
    for (const [k, v] of Object.entries(it.affixes || {})) {
      switch (k) {
        case 'life': s.lifeFlat += v; break;
        case 'mana': s.manaFlat += v; break;
        case 'armor': s.armor += v; break;
        case 'resFire': s.res.fire += v; break;
        case 'resPoison': s.res.poison += v; break;
        case 'resGloom': s.res.gloom += v; break;
        case 'resAll': for (const r in s.res) s.res[r] += v; break;
        case 'skill': if (it.skill) s.skillBonus[it.skill] = (s.skillBonus[it.skill] || 0) + v; break;
        default: if (k in s && typeof s[k] === 'number') s[k] += v;
      }
    }
    for (const p of it.powers || []) s.powers.add(p);
  }
  const T = new Set(ch.talents || []);
  s.talents = T;
  if (T.has('bulwark')) { s.armor *= 1.25; s.block += 15; }
  if (T.has('berserker')) { s.atkSpeed += 15; s.lifeSteal += 4; }
  if (T.has('deadeye')) { s.crit += 15; s.critDmg += 30; }
  if (T.has('fleetfoot')) s.moveSpeed += 15;
  if (T.has('lightkeeper')) s.light += 40;
  s.maxHp = Math.round(s.maxHp + s.lifeFlat);
  s.maxMp = Math.round(s.maxMp + s.manaFlat);
  s.hpRegen += s.lifeRegen;
  s.mpRegen += s.manaRegen;
  s.armor = Math.round(s.armor);
  for (const r in s.res) s.res[r] = Math.min(75, s.res[r]);
  s.block = Math.min(50, s.block);
  s.crit = Math.min(75, s.crit);
  s.cdr = Math.min(40, s.cdr);
  s.atkSpeed = Math.min(60, s.atkSpeed);
  s.moveSpeed = Math.min(50, s.moveSpeed);
  s.speed = C.speed * (1 + s.moveSpeed / 100);
  s.spell = [Math.round(s.spell[0]), Math.round(s.spell[1])];
  return s;
}

export function skillRank(ch, stats, id) {
  const base = (ch.skills && ch.skills[id]) || 0;
  if (base <= 0) return 0;
  return base + (stats.skillBonus[id] || 0) + stats.allSkills;
}

export function armorReduction(armor, attackerLevel) {
  return Math.min(0.75, armor / (armor + 40 + attackerLevel * 12));
}

export function classSkills(cls) { return CLASSES[cls].skills.map(id => ({ id, ...SKILLS[id] })); }

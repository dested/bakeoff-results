// Human-readable numbers for skills (tooltip + skills panel).
import { SKILLS, SLOT_KEYS, MAX_RANK } from '../../../shared/defs.js';
import { h, ui } from './core.js';

const pct = (v) => Math.round(v * 100) + '%';
export function cdrFrac() { const s = ui.G.char && ui.G.char.stats; if (!s || !s.cdr) return 0; return Math.min(0.75, s.cdr > 1 ? s.cdr / 100 : s.cdr); }

export function skillNumbers(id, rank) {
  const sk = SKILLS[id]; const k = Math.max(1, rank) - 1; const out = [];
  if (sk.mult) {
    const m = sk.mult + sk.perRank * k;
    if (sk.kind === 'zone' || sk.kind === 'channel') out.push(`${pct(m)} weapon damage every ${sk.tick}s`);
    else if (sk.kind === 'fan') out.push(`${sk.count} arrows, ${pct(m)} weapon damage each`);
    else out.push(`${pct(m)} weapon damage`);
  }
  if (sk.heal) out.push(`Heals ${(sk.heal * 100).toFixed(1)}% of life every ${sk.tick}s`);
  if (sk.burn) out.push(`Burns for ${pct(sk.burn)} weapon damage per second for ${sk.burnDur}s`);
  if (sk.dr) out.push(`${pct(sk.dr + sk.perRank * k)} less damage taken for ${sk.dur}s`);
  if (sk.amp) out.push(`Marked foes take ${pct(sk.amp + sk.perRank * k)} more damage for ${sk.dur}s`);
  if (sk.stun) out.push(`Stuns for ${sk.stun}s`);
  if (sk.root) out.push(`Roots for ${sk.root}s`);
  if (sk.radius) out.push(`Radius ${sk.radius} yards`);
  return out;
}

export function skillTip(id) {
  const G = ui.G, sk = SKILLS[id]; if (!sk) return null;
  const c = G.char;
  const base = c && c.skills ? (c.skills[id] || 0) : 0;
  const eff = c && c.stats && c.stats.ranks && c.stats.ranks[id] != null ? c.stats.ranks[id] : base;
  const d = h('div');
  d.append(h('div', 'tl name r2', sk.name));
  const key = SLOT_KEYS[sk.slot];
  d.append(h('div', 'tl sub', (base > 0 ? `Rank ${eff}` : 'Not learned') + '  ·  ' + (key === 'LMB' ? 'Left mouse' : key === 'RMB' ? 'Right mouse' : 'Key ' + key)));
  const meta = [];
  if (sk.cost) meta.push(`${sk.cost} spirit`);
  if (sk.cd) meta.push(`${(sk.cd * (1 - cdrFrac())).toFixed(1).replace(/\.0$/, '')}s cooldown`);
  if (sk.range && sk.kind !== 'arc') meta.push(`range ${sk.range}`);
  if (meta.length) d.append(h('div', 'tl num', meta.join('  ·  ')));
  d.append(h('div', 'tl desc', sk.desc));
  for (const l of skillNumbers(id, Math.max(1, eff))) d.append(h('div', 'tl base', l));
  if (base > 0 && base < MAX_RANK && sk.perRank) { const nx = skillNumbers(id, eff + 1)[0]; if (nx) d.append(h('div', 'tl next', 'Next rank: ' + nx)); }
  if (c && c.level < sk.lvl) d.append(h('div', 'tl req no', 'Requires level ' + sk.lvl));
  else if (c && base === 0) d.append(h('div', 'tl next', 'Spend a skill point to learn (K)'));
  return d;
}

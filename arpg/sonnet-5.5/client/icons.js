// Procedural SVG icons for items, skills and potions.
import { BASES, tierOf } from '../shared/game/items.js';
import { RARITY } from '../shared/consts.js';
import { SKILLS } from '../shared/game/classes.js';

const TIER = ['#9a8a72', '#c4ccd4', '#e0b050', '#4a4660', '#ffe08a'];
const SH = {
  sword: (c, a) => `<path d="M16 2 L19 5 V20 H13 V5 Z" fill="${c}"/><path d="M16 2 V20" stroke="${a}" stroke-width="1"/><rect x="8" y="20" width="16" height="3" fill="${a}"/><rect x="14.5" y="23" width="3" height="7" fill="#5a3a22"/>`,
  greatsword: (c, a) => `<path d="M16 0 L20 4 V22 H12 V4 Z" fill="${c}"/><path d="M16 0 V22" stroke="${a}"/><rect x="7" y="22" width="18" height="3" fill="${a}"/><rect x="14.5" y="25" width="3" height="6" fill="#5a3a22"/>`,
  axe: (c, a) => `<rect x="15" y="4" width="2.2" height="26" fill="#6a4a2a"/><path d="M17 5 Q28 6 27 17 Q22 14 17 14 Z" fill="${c}" stroke="${a}"/>`,
  greataxe: (c, a) => `<rect x="15" y="2" width="2.2" height="28" fill="#6a4a2a"/><path d="M17 4 Q29 5 28 16 Q22 14 17 13 Z" fill="${c}" stroke="${a}"/><path d="M15 4 Q3 5 4 16 Q10 14 15 13 Z" fill="${c}" stroke="${a}"/>`,
  mace: (c, a) => `<rect x="15" y="12" width="2.4" height="18" fill="#6a4a2a"/><circle cx="16" cy="9" r="6.5" fill="${c}" stroke="${a}"/><path d="M16 1 V4 M9 9 H6 M23 9 H26 M11 4 L9 2 M21 4 L23 2" stroke="${a}" stroke-width="2"/>`,
  bow: (c, a) => `<path d="M10 3 Q27 16 10 29" fill="none" stroke="${c}" stroke-width="3"/><path d="M10 3 L10 29" stroke="${a}" stroke-width="0.8"/><path d="M8 16 H24" stroke="#d8c8a0" stroke-width="1"/>`,
  longbow: (c, a) => `<path d="M12 1 Q28 16 12 31" fill="none" stroke="${c}" stroke-width="3"/><path d="M12 1 L12 31" stroke="${a}" stroke-width="0.8"/><path d="M8 16 H25" stroke="#d8c8a0"/>`,
  crossbow: (c, a) => `<path d="M4 11 Q16 6 28 11" fill="none" stroke="${c}" stroke-width="3"/><rect x="14.5" y="8" width="3" height="21" fill="#6a4a2a"/><path d="M4 11 L16 22 L28 11" fill="none" stroke="${a}" stroke-width="0.8"/>`,
  staff: (c, a) => `<rect x="15" y="9" width="2.4" height="22" fill="#6a4a2a"/><circle cx="16" cy="7" r="5" fill="${c}" stroke="${a}"/><circle cx="16" cy="7" r="2" fill="#fff" opacity=".8"/>`,
  wand: (c, a) => `<rect x="15" y="10" width="2" height="20" fill="#6a4a2a" transform="rotate(20 16 20)"/><path d="M20 3 l2 4 4 .5 -3 3 1 4 -4 -2 -4 2 1 -4 -3 -3 4 -.5z" fill="${c}" stroke="${a}"/>`,
  shield: (c, a) => `<path d="M16 3 L27 7 V16 Q27 25 16 29 Q5 25 5 16 V7 Z" fill="${c}" stroke="${a}" stroke-width="1.5"/><path d="M16 6 V26 M8 14 H24" stroke="${a}" stroke-width="1.5"/>`,
  buckler: (c, a) => `<circle cx="16" cy="16" r="11" fill="${c}" stroke="${a}" stroke-width="1.5"/><circle cx="16" cy="16" r="3" fill="${a}"/>`,
  quiver: (c, a) => `<path d="M11 8 L21 8 L19 29 L13 29 Z" fill="${c}" stroke="${a}"/><path d="M13 8 V2 M16 8 V1 M19 8 V3" stroke="#d8c8a0" stroke-width="1.5"/>`,
  orb: (c, a) => `<circle cx="16" cy="16" r="10" fill="${c}" stroke="${a}" stroke-width="1.5"/><circle cx="12" cy="12" r="3" fill="#fff" opacity=".6"/>`,
  tome: (c, a) => `<rect x="6" y="5" width="20" height="22" rx="2" fill="${c}" stroke="${a}" stroke-width="1.5"/><path d="M16 5 V27 M9 10 H14 M9 14 H14 M18 10 H23" stroke="${a}"/>`,
  cap: (c, a) => `<path d="M6 21 Q6 8 16 8 Q26 8 26 21 Z" fill="${c}" stroke="${a}"/><rect x="5" y="21" width="22" height="3" fill="${a}"/>`,
  hood: (c, a) => `<path d="M16 3 Q27 6 26 22 L22 28 H10 L6 22 Q5 6 16 3 Z" fill="${c}" stroke="${a}"/><path d="M16 9 Q22 11 21 21 H11 Q10 11 16 9" fill="#120a18"/>`,
  helm: (c, a) => `<path d="M6 24 V13 Q6 4 16 4 Q26 4 26 13 V24 H20 V17 H12 V24 Z" fill="${c}" stroke="${a}" stroke-width="1.2"/><path d="M16 4 V12" stroke="${a}" stroke-width="2"/>`,
  crown: (c, a) => `<path d="M5 24 L5 10 L11 17 L16 6 L21 17 L27 10 L27 24 Z" fill="${c}" stroke="${a}" stroke-width="1.2"/><circle cx="16" cy="19" r="2" fill="${a}"/>`,
  robe: (c, a) => `<path d="M10 4 L22 4 L25 12 L23 29 H9 L7 12 Z" fill="${c}" stroke="${a}"/><path d="M16 4 V29" stroke="${a}"/>`,
  leather: (c, a) => `<path d="M8 5 L12 3 H20 L24 5 L27 11 L23 13 V27 H9 V13 L5 11 Z" fill="${c}" stroke="${a}"/><path d="M12 13 H20 M12 19 H20" stroke="${a}"/>`,
  plate: (c, a) => `<path d="M3 8 L10 4 H22 L29 8 L26 15 L22 14 V27 H10 V14 L6 15 Z" fill="${c}" stroke="${a}" stroke-width="1.2"/><path d="M16 5 V27" stroke="${a}"/>`,
  gloves: (c, a) => `<path d="M9 28 V15 L7 9 L10 8 L12 13 V4 H15 V13 V3 H18 V13 V4 H21 V14 L24 9 L26 11 L22 20 V28 Z" fill="${c}" stroke="${a}"/>`,
  gauntlets: (c, a) => `<path d="M8 28 V14 L6 8 L9 7 L11 12 V3 H14 V12 V2 H17 V12 V3 H20 V13 L24 8 L26 10 L22 19 V28 Z" fill="${c}" stroke="${a}" stroke-width="1.3"/><rect x="8" y="22" width="14" height="3" fill="${a}"/>`,
  boots: (c, a) => `<path d="M10 3 H19 V18 L28 22 V28 H8 V3 Z" fill="${c}" stroke="${a}"/><rect x="8" y="25" width="20" height="3" fill="${a}"/>`,
  greaves: (c, a) => `<path d="M9 2 H20 V17 L29 21 V29 H7 V2 Z" fill="${c}" stroke="${a}" stroke-width="1.3"/><path d="M9 10 H20" stroke="${a}" stroke-width="2"/><rect x="7" y="26" width="22" height="3" fill="${a}"/>`,
  amulet: (c, a) => `<path d="M7 3 Q16 22 25 3" fill="none" stroke="${a}" stroke-width="2"/><path d="M16 17 L21 23 L16 30 L11 23 Z" fill="${c}" stroke="${a}"/>`,
  ring: (c, a) => `<circle cx="16" cy="19" r="8" fill="none" stroke="${a}" stroke-width="4"/><path d="M16 5 L20 10 L16 14 L12 10 Z" fill="${c}" stroke="${a}"/>`,
};
export function itemIcon(it, size = 0) {
  if (!it) return '';
  const B = BASES[it.b]; const t = tierOf(it.l);
  const c = TIER[t], a = RARITY[it.r].color;
  const g = SH[B.type] ? SH[B.type](c, t >= 3 ? '#e8c060' : '#2a2030') : SH.sword(c, '#222');
  const glow = it.r >= 2 ? `<circle cx="16" cy="16" r="15" fill="${a}" opacity="${it.r === 3 ? 0.28 : 0.15}"/>` : '';
  return `<svg viewBox="0 0 32 32">${glow}${g}</svg>`;
}
const SK = {
  cleave: '<path d="M4 24 Q16 0 28 24" fill="none" stroke="#ffe6b8" stroke-width="4"/><path d="M8 22 Q16 8 24 22" fill="none" stroke="#fff" stroke-width="1.5"/>',
  bash: '<path d="M16 3 L27 7 V16 Q27 25 16 29 Q5 25 5 16 V7 Z" fill="#b0a890" stroke="#ffe6b8" stroke-width="1.5"/><path d="M4 10 L11 14 M28 10 L21 14 M16 10 V20" stroke="#ff7a40" stroke-width="2.5"/>',
  leap: '<path d="M4 26 Q16 -4 28 26" fill="none" stroke="#ffd080" stroke-width="3"/><path d="M22 20 L28 26 L19 27" fill="#ffd080"/><circle cx="16" cy="26" r="3" fill="#fff" opacity=".7"/>',
  whirl: '<path d="M16 16 m-3 0 a3 3 0 1 1 3 3 a7 7 0 1 1 -7 -7 a11 11 0 1 1 11 11" fill="none" stroke="#fff0d0" stroke-width="2.6"/>',
  aegis: '<path d="M16 3 L26 8 V16 Q26 24 16 29 Q6 24 6 16 V8 Z" fill="#c89030" stroke="#ffe6a0"/><circle cx="16" cy="16" r="4" fill="#fff2a0"/><path d="M16 8 V12 M16 20 V24" stroke="#fff" stroke-width="2"/>',
  rally: '<path d="M5 20 L20 8 L26 14 L12 24 Z" fill="#d85a3a" stroke="#ffd0a0"/><path d="M22 6 L28 4 M24 12 L30 12" stroke="#ffd0a0" stroke-width="2"/>',
  shot: '<path d="M4 28 L26 6" stroke="#ffe6b8" stroke-width="2.5"/><path d="M26 6 L26 14 L18 6 Z" fill="#fff"/><path d="M4 28 L8 28 M4 28 L4 24" stroke="#a88" stroke-width="2"/>',
  volley: '<path d="M16 28 L16 4 M16 28 L6 8 M16 28 L26 8 M16 28 L1 14 M16 28 L31 14" stroke="#ffe6b8" stroke-width="2"/><path d="M16 4 l-3 5 h6z M6 8 l-1 6 5-3z M26 8 l1 6 -5-3z" fill="#fff"/>',
  roll: '<path d="M8 20 A9 9 0 1 1 24 20" fill="none" stroke="#cfe0b0" stroke-width="3"/><path d="M22 14 L26 21 L18 21" fill="#cfe0b0"/><path d="M4 26 H14" stroke="#8a9a70" stroke-width="2.5"/>',
  snare: '<circle cx="16" cy="18" r="9" fill="none" stroke="#ffe6b8" stroke-width="2.5"/><path d="M7 18 H25 M16 9 V27 M10 12 L22 24 M22 12 L10 24" stroke="#ffe6b8" stroke-width="1.3"/><path d="M8 8 L11 12 M24 8 L21 12" stroke="#fff" stroke-width="2"/>',
  rain: '<path d="M7 4 L5 14 M13 2 L11 12 M19 6 L17 16 M25 3 L23 13 M10 16 L8 26 M17 18 L15 28 M24 16 L22 26" stroke="#ffe6b8" stroke-width="2.3"/>',
  mark: '<circle cx="16" cy="16" r="9" fill="none" stroke="#ff5a4a" stroke-width="2.4"/><circle cx="16" cy="16" r="2.5" fill="#ff5a4a"/><path d="M16 2 V9 M16 23 V30 M2 16 H9 M23 16 H30" stroke="#ff5a4a" stroke-width="2.4"/>',
  firebolt: '<path d="M16 3 Q26 12 22 22 Q18 30 12 24 Q6 18 12 10 Q13 14 16 14 Q18 8 16 3 Z" fill="#ff7a2a"/><path d="M16 12 Q21 18 17 25 Q12 22 14 17 Z" fill="#ffd060"/>',
  nova: '<circle cx="16" cy="16" r="11" fill="none" stroke="#8fd6ff" stroke-width="3"/><circle cx="16" cy="16" r="5" fill="#d0f0ff"/><path d="M16 1 V6 M16 26 V31 M1 16 H6 M26 16 H31" stroke="#8fd6ff" stroke-width="2.5"/>',
  chain: '<path d="M6 4 L14 14 L8 15 L18 28 L16 18 L24 17 Z" fill="#fff27a" stroke="#fff" stroke-width=".8"/><circle cx="26" cy="8" r="2.5" fill="#fff27a"/>',
  blink: '<path d="M16 2 L19 13 L30 16 L19 19 L16 30 L13 19 L2 16 L13 13 Z" fill="#ff9a50" stroke="#fff0c0"/>',
  meteor: '<circle cx="21" cy="21" r="7" fill="#4a2a1a" stroke="#ff7a2a" stroke-width="2"/><path d="M4 4 L16 16 M2 10 L12 18 M10 2 L18 12" stroke="#ffb060" stroke-width="3"/>',
  ward: '<rect x="12" y="14" width="8" height="14" fill="#f0e8d0"/><path d="M16 3 Q22 10 18 14 Q14 14 12 10 Q15 9 16 3Z" fill="#ffd060"/><path d="M4 22 Q16 30 28 22" fill="none" stroke="#a0ffb0" stroke-width="2"/>',
};
const SKCOL = { phys: '#2a2218', fire: '#3a1608', cold: '#0c2a3a', light: '#3a3408', poison: '#18300c', shadow: '#2a1a3a' };
export function skillIcon(id) {
  const d = SKILLS[id]; if (!d) return '';
  return `<svg viewBox="0 0 32 32"><rect width="32" height="32" fill="${SKCOL[d.el] || '#2a2218'}"/><rect width="32" height="32" fill="url(#g)" opacity="0"/>${SK[d.icon] || ''}</svg>`;
}
export function potionIcon(kind) {
  const c = kind === 'mp' ? '#4a86ff' : '#e0483a';
  return `<svg viewBox="0 0 32 32"><path d="M13 3 H19 V10 L25 24 Q26 29 21 29 H11 Q6 29 7 24 L13 10 Z" fill="#1a1020" stroke="#9a8a70" stroke-width="1.3"/><path d="M9 20 L23 20 L24.5 25 Q25 28 21 28 H11 Q7 28 7.5 25 Z" fill="${c}"/><rect x="12" y="1.5" width="8" height="3" fill="#8a6a3a"/><circle cx="12" cy="23" r="1.4" fill="#fff" opacity=".6"/></svg>`;
}

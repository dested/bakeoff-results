import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const rand = (a, b) => a + Math.random() * (b - a);
export const rr = (v) => (typeof v === 'number' ? v : v ? v[0] + Math.random() * (v[1] - v[0]) : 0);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const cache = new Map();
const WHITE = new THREE.Color(1, 1, 1);
// colour (hex string / number / THREE.Color) -> cached linear THREE.Color (do not mutate the result)
export function col(c) {
  if (c === undefined || c === null) return WHITE;
  if (c.isColor) return c;
  let v = cache.get(c);
  if (!v) {
    try { v = new THREE.Color(c); } catch (e) { v = WHITE; }
    if (cache.size > 512) cache.clear();
    cache.set(c, v);
  }
  return v;
}

export const COL = {
  amber: '#ffb347', ember: '#ff6a1a', fire: '#ff8a2a', gold: '#ffd54a', whiteGold: '#fff1c8', white: '#ffffff',
  pale: '#c8d0e0', steel: '#dfe8ff', mire: '#7fae5a', toxic: '#9be04a', violet: '#9a6bff', gloam: '#7a4cff', gloom: '#5b3a8a',
  frost: '#8fd0ff', danger: '#ff4a1f', blood: '#c01818', night: '#0b0d17', dust: '#b5aa98', ash: '#8a8580', heal: '#ffd98a',
  healGreen: '#b8f07a', hex: '#b04cff', red: '#ff3030', mana: '#4a8cff', bone: '#e6dcc4', moth: '#e8e0d0',
};

export const RARITY_COL = ['#c8c8c8', '#6c8cff', '#ffd54a', '#c070ff', '#ff8a2a'];

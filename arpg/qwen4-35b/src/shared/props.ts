// Deterministic prop placement shared by client (rendering) and server (collision).
import { AREAS, type AreaId } from './config';
import { mulberry32 } from './util';

export interface PropInst { type: string; variant: number; x: number; y: number; }

const SOLID: Record<string, number> = {
  house: 2.4, well: 1.3, rock: 1.0, tree: 0.7, deadtree: 0.6, pillar: 0.8, obelisk: 1.0,
  throne: 2.6, crystal: 0.8, grave: 0.9, ruin: 1.6, lamp: 0.35, barrel: 0.55, crate: 0.6,
  brazier: 0.7, ember: 0, grass: 0, bone: 0, lava: 0, banner: 0.3,
};

export function solidRadius(type: string): number { return SOLID[type] ?? 0; }

function hash(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const cache: Record<string, PropInst[]> = {};

export function generateProps(area: AreaId): PropInst[] {
  if (cache[area]) return cache[area];
  const def = AREAS[area];
  const rng = mulberry32(hash(area));
  const out: PropInst[] = [];
  const half = def.w / 2 - 3, halfY = def.h / 2 - 3;
  const portals = def.portals.map(p => ({ x: p.x, y: p.y }));
  const ok = (x: number, y: number, min: number) => {
    for (const p of portals) if (Math.hypot(p.x - x, p.y - y) < 6) return false;
    if (area === 'town') {
      if (Math.hypot(x, y) < 7) return false;         // keep the plaza open
      if (Math.abs(x) < 3.5 && y > 4) return false;   // keep the road to the gate clear
      if (Math.abs(x) < 3.5 && y < -4) return false;  // keep the road to the vendors clear
    }
    for (const o of out) {
      const r = SOLID[o.type] || 0.4;
      if (Math.hypot(o.x - x, o.y - y) < r + min) return false;
    }
    return true;
  };
  for (const spec of def.props) {
    const family = spec.type;
    for (let i = 0; i < spec.count; i++) {
      let x = 0, y = 0, tries = 0;
      do {
        x = (rng() * 2 - 1) * half;
        y = (rng() * 2 - 1) * halfY;
        tries++;
      } while (!ok(x, y, family === 'grass' || family === 'ember' || family === 'bone' || family === 'lava' ? 0.2 : 1.4) && tries < 40);
      if (tries >= 40) continue;
      out.push({ type: family, variant: Math.floor(rng() * 4), x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
    }
  }
  cache[area] = out;
  return out;
}

export function solidsFor(area: AreaId): { x: number; y: number; r: number }[] {
  return generateProps(area).filter(p => solidRadius(p.type) > 0).map(p => ({ x: p.x, y: p.y, r: solidRadius(p.type) }));
}
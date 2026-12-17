import type { BuildSpot, Vec2 } from './types';

export const MAP_WIDTH = 1200;
export const MAP_HEIGHT = 760;
export const CANAL_WIDTH = 46;
export const PEDESTAL_RADIUS = 24;

// Control vertices for the Sunken Limestone Irrigation Canal
const RAW_WAYPOINTS: Vec2[] = [
  { x: -24, y: 112 },
  { x: 985, y: 112 },
  { x: 985, y: 288 },
  { x: 162, y: 288 },
  { x: 162, y: 468 },
  { x: 525, y: 468 },
  { x: 525, y: 662 },
  { x: 805, y: 662 },
  { x: 805, y: 452 },
  { x: 1056, y: 452 },
  { x: 1056, y: 658 },
];

// Build smooth rounded-corner polyline using quadratic corner fillets
function buildSmoothPath(points: Vec2[], cornerRadius = 46, segmentsPerCorner = 8): Vec2[] {
  const out: Vec2[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const len1 = Math.hypot(v1x, v1y);
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len2 = Math.hypot(v2x, v2y);

    const r = Math.min(cornerRadius, len1 * 0.4, len2 * 0.4);
    const p1x = curr.x + (v1x / len1) * r;
    const p1y = curr.y + (v1y / len1) * r;
    const p2x = curr.x + (v2x / len2) * r;
    const p2y = curr.y + (v2y / len2) * r;

    for (let s = 0; s <= segmentsPerCorner; s++) {
      const t = s / segmentsPerCorner;
      const omt = 1 - t;
      const x = omt * omt * p1x + 2 * omt * t * curr.x + t * t * p2x;
      const y = omt * omt * p1y + 2 * omt * t * curr.y + t * t * p2y;
      out.push({ x, y });
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

export const PATH_POINTS: Vec2[] = buildSmoothPath(RAW_WAYPOINTS, 46, 8);

// Precompute cumulative arc lengths
const CUM_LENGTHS: number[] = [0];
let totalLen = 0;
for (let i = 1; i < PATH_POINTS.length; i++) {
  const dx = PATH_POINTS[i].x - PATH_POINTS[i - 1].x;
  const dy = PATH_POINTS[i].y - PATH_POINTS[i - 1].y;
  totalLen += Math.hypot(dx, dy);
  CUM_LENGTHS.push(totalLen);
}

export const PATH_LENGTH = totalLen;
export const SLUICE_POS: Vec2 = { x: 24, y: 112 };
export const ORCHID_POS: Vec2 = { x: 1056, y: 662 };

export interface PathSample {
  x: number;
  y: number;
  angle: number;
}

export function samplePath(dist: number): PathSample {
  if (dist <= 0) {
    const a = Math.atan2(PATH_POINTS[1].y - PATH_POINTS[0].y, PATH_POINTS[1].x - PATH_POINTS[0].x);
    return { x: PATH_POINTS[0].x, y: PATH_POINTS[0].y, angle: a };
  }
  if (dist >= PATH_LENGTH) {
    const n = PATH_POINTS.length;
    const a = Math.atan2(PATH_POINTS[n - 1].y - PATH_POINTS[n - 2].y, PATH_POINTS[n - 1].x - PATH_POINTS[n - 2].x);
    return { x: PATH_POINTS[n - 1].x, y: PATH_POINTS[n - 1].y, angle: a };
  }

  // Binary search in CUM_LENGTHS
  let lo = 0;
  let hi = CUM_LENGTHS.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (CUM_LENGTHS[mid] <= dist) lo = mid;
    else hi = mid;
  }

  const segLen = CUM_LENGTHS[hi] - CUM_LENGTHS[lo];
  const t = segLen > 0 ? (dist - CUM_LENGTHS[lo]) / segLen : 0;
  const p0 = PATH_POINTS[lo];
  const p1 = PATH_POINTS[hi];
  return {
    x: p0.x + (p1.x - p0.x) * t,
    y: p0.y + (p1.y - p0.y) * t,
    angle: Math.atan2(p1.y - p0.y, p1.x - p0.x),
  };
}

export function nearestPointOnPath(x: number, y: number): { x: number; y: number; dist: number; distance: number } {
  let bestDistSq = Infinity;
  let bestX = PATH_POINTS[0].x;
  let bestY = PATH_POINTS[0].y;
  let bestArc = 0;

  for (let i = 0; i < PATH_POINTS.length - 1; i++) {
    const a = PATH_POINTS[i];
    const b = PATH_POINTS[i + 1];
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const abLenSq = abx * abx + aby * aby;
    let t = abLenSq > 0 ? ((x - a.x) * abx + (y - a.y) * aby) / abLenSq : 0;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const px = a.x + abx * t;
    const py = a.y + aby * t;
    const dx = x - px;
    const dy = y - py;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = px;
      bestY = py;
      bestArc = CUM_LENGTHS[i] + Math.sqrt(abLenSq) * t;
    }
  }

  return { x: bestX, y: bestY, dist: bestArc, distance: Math.sqrt(bestDistSq) };
}

/**
 * 24 Curated Brass Pedestals across 4 architectural zones.
 * All spots verified >= 66px from canal centerline and >= 76px from each other.
 * Three Elevated Sun-Plinths grant +15% tower range.
 */
export const BUILD_SPOTS: BuildSpot[] = [
  // --- ZONE 1: North Sluice & Upper Terrace (Long Straightaway — Needle & Early Econ) ---
  { id: 0, x: 155, y: 200, zone: 'sluice', label: 'Sluice West Bank' },
  { id: 1, x: 325, y: 200, zone: 'sluice', label: 'North Terrace I' },
  { id: 2, x: 495, y: 200, zone: 'sluice', label: 'North Terrace II' },
  { id: 3, x: 665, y: 200, zone: 'sluice', label: 'North Terrace III' },
  { id: 4, x: 835, y: 200, zone: 'hairpin', elevated: true, label: 'Hairpin Sun-Plinth' },
  { id: 5, x: 1085, y: 112, zone: 'sluice', elevated: true, label: 'Sluice Overlook Plinth' },
  { id: 6, x: 1085, y: 222, zone: 'hairpin', label: 'East Cistern Rim' },

  // --- ZONE 2: Mid-Terrace & West Cloister Bend ---
  { id: 7, x: 75, y: 378, zone: 'hairpin', label: 'West Glass Wall' },
  { id: 8, x: 268, y: 378, zone: 'hairpin', label: 'West Bend Inner' },
  { id: 9, x: 425, y: 378, zone: 'cloister', label: 'Upper Cloister Edge' },
  { id: 10, x: 585, y: 372, zone: 'cloister', label: 'Cloister Arch West' },
  { id: 11, x: 725, y: 372, zone: 'cloister', label: 'Cloister Arch East' },
  { id: 12, x: 915, y: 368, zone: 'approach', label: 'East Aqueduct Crest' },
  { id: 13, x: 1085, y: 342, zone: 'approach', label: 'East Gallery Niche' },

  // --- ZONE 3: Central Sunken Cloister (270° Kill-Box & Aura Hub) ---
  { id: 14, x: 665, y: 472, zone: 'cloister', label: 'Cloister Hearth North' },
  { id: 15, x: 665, y: 572, zone: 'cloister', elevated: true, label: 'Cloister Sun-Plinth' },
  { id: 16, x: 425, y: 562, zone: 'cloister', label: 'South Ferns West' },
  { id: 17, x: 268, y: 562, zone: 'cloister', label: 'South Basin Corner' },
  { id: 18, x: 425, y: 662, zone: 'cloister', label: 'Lower Sluice Foot' },

  // --- ZONE 4: Final Orchid Approach (Boss Finishers & Emergency Catchers) ---
  { id: 19, x: 930, y: 538, zone: 'approach', label: 'Orchid Gate North' },
  { id: 20, x: 930, y: 642, zone: 'approach', label: 'Orchid Gate South' },
  { id: 21, x: 1138, y: 525, zone: 'approach', label: 'Pavilion Balcony' },
  { id: 22, x: 250, y: 44, zone: 'sluice', label: 'North Skylight Sill' },
  { id: 23, x: 665, y: 44, zone: 'sluice', label: 'Center Skylight Sill' },
];

export function findSpotByCoords(x: number, y: number, tolerance = 16): BuildSpot | null {
  let best: BuildSpot | null = null;
  let bestD = tolerance;
  for (const s of BUILD_SPOTS) {
    if (s.x === x && s.y === y) return s;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d <= bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function getSpotById(id: number): BuildSpot | undefined {
  return BUILD_SPOTS.find((s) => s.id === id);
}

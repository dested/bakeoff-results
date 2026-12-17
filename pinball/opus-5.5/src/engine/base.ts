import type { Part, TableDef } from './types';

/**
 * The "standard" lower third that nearly every real machine shares, so a new table only has
 * to describe what makes it different. Ids here can be changed with `baseEdits`.
 */
export function standardBase(def: TableDef): Part[] {
  const [W, H] = def.size ?? [514, 1067];
  const L = 12, R = W - 12, laneX = W - 52, M = L + laneX - 3; // mirror axis: x' = M - x
  const fy = H - 182;
  const m = (x: number) => M - x;
  const arch = 235;
  const parts: Part[] = [
    { type: 'wall', id: 'outline', path: [[L, H], [L, 12, arch], [R, 12, arch], [R, H]], material: 'metal', thickness: 0, height: 30, bounce: 0.35 },
    { type: 'wall', id: 'laneWall', path: [[laneX, H], [laneX, 250]], material: 'metal', thickness: 6, height: 26 },
    { type: 'gate', id: 'laneGate', from: [laneX, 250], to: [R - 2, 196], angle: 270 },
    { type: 'plunger', id: 'plunger', at: [(laneX + 3 + R) / 2, H - 82] },

    { type: 'wall', id: 'guideL', path: [[56, fy - 150], [56, fy - 63.4, 26], [137.4, fy - 14.5]], material: 'metal', thickness: 4, height: 20, bounce: 0.2 },
    { type: 'wall', id: 'guideR', path: [[m(56), fy - 150], [m(56), fy - 63.4, 26], [m(137.4), fy - 14.5]], material: 'metal', thickness: 4, height: 20, bounce: 0.2 },
    { type: 'post', id: 'guidePostL', at: [56, fy - 152], r: 5 },
    { type: 'post', id: 'guidePostR', at: [m(56), fy - 152], r: 5 },

    // shoulders: nudge a ball that rolls down the side wall back towards the inlane
    { type: 'wall', id: 'shoulderL', path: [[L - 2, fy - 335], [31, fy - 258, 14], [31, fy - 236, 10], [L - 2, fy - 205]], material: 'wood', closed: true, height: 24, bounce: 0.4, color: def.theme?.cabinet },
    { type: 'wall', id: 'shoulderR', path: [[m(L - 2), fy - 335], [m(31), fy - 258, 14], [m(31), fy - 236, 10], [m(L - 2), fy - 205]], material: 'wood', closed: true, height: 24, bounce: 0.4, color: def.theme?.cabinet },

    { type: 'sling', id: 'slingL', path: [[105, fy - 160], [160, fy - 57], [105, fy - 86]], score: 10 },
    { type: 'sling', id: 'slingR', path: [[m(105), fy - 160], [m(160), fy - 57], [m(105), fy - 86]], score: 10 },

    { type: 'flipper', id: 'flipperL', side: 'left', at: [145, fy] },
    { type: 'flipper', id: 'flipperR', side: 'right', at: [m(145), fy] },

    { type: 'lane', id: 'outlaneL', at: [33, fy - 108], score: 500 },
    { type: 'lane', id: 'inlaneL', at: [80, fy - 108], score: 100 },
    { type: 'lane', id: 'inlaneR', at: [m(80), fy - 108], score: 100 },
    { type: 'lane', id: 'outlaneR', at: [m(33), fy - 108], score: 500 },
  ];
  return parts;
}

export function expandParts(def: TableDef): Part[] {
  const mine = def.parts ?? [];
  if (def.base === 'none') return mine;
  const ids = new Set(mine.map((p) => p.id).filter(Boolean));
  const edits = def.baseEdits ?? {};
  const base = standardBase(def)
    .filter((p) => !ids.has(p.id) && edits[p.id!] !== null)
    .map((p) => ({ ...p, ...(edits[p.id!] ?? {}) }) as Part);
  return [...base, ...mine];
}

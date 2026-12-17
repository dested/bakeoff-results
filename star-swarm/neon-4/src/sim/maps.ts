import { RNG } from './rng';
import { MapSpec, StarDef, STAR_TIERS, WORLD_H, WORLD_W } from './types';

export interface HandcraftedMapMeta {
  id: string;
  name: string;
  subtitle: string;
  minSides: number;
  maxSides: number;
}

export const HANDCRAFTED_MAPS: readonly HandcraftedMapMeta[] = [
  {
    id: 'hourglass',
    name: 'The Hourglass',
    subtitle: 'A blazing central furnace flanked by fragile rim lanes',
    minSides: 2,
    maxSides: 2,
  },
  {
    id: 'binary',
    name: 'Binary Crown',
    subtitle: 'Twin contested giants divide the sky into north and south',
    minSides: 2,
    maxSides: 2,
  },
  {
    id: 'astrolabe',
    name: 'The Astrolabe',
    subtitle: 'Concentric rings orbiting a heavily guarded radiant heart',
    minSides: 2,
    maxSides: 4,
  },
  {
    id: 'bridge',
    name: 'Shattered Bridge',
    subtitle: 'Pay dearly for the fast central highway or flood the cheap wings',
    minSides: 2,
    maxSides: 2,
  },
  {
    id: 'solstice',
    name: 'Solstice Ring',
    subtitle: 'A wreath of stars where every flank watches two horizons',
    minSides: 2,
    maxSides: 6,
  },
  {
    id: 'citadels',
    name: 'Twin Citadels',
    subtitle: 'Secure your quiet home pocket or race into the rich open sea',
    minSides: 2,
    maxSides: 2,
  },
];

const HOME_START_UNITS = 145;
const HOME_TIER = 2; // Large Beacon home star for brisk, dramatic starts

function mirror2(stars: StarDef[], cx = WORLD_W / 2, cy = WORLD_H / 2): StarDef[] {
  const out: StarDef[] = [];
  for (const s of stars) {
    out.push({ ...s });
    const dx = s.x - cx;
    const dy = s.y - cy;
    if (Math.hypot(dx, dy) > 8) {
      out.push({
        x: cx - dx,
        y: cy - dy,
        tier: s.tier,
        owner: s.owner === 0 ? 1 : s.owner === 1 ? 0 : s.owner,
        initialUnits: s.initialUnits,
      });
    }
  }
  return out;
}

export function buildHandcraftedMap(mapId: string, numSides: number): MapSpec {
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;
  const clampedSides = Math.max(2, Math.min(6, Math.round(numSides)));

  switch (mapId) {
    case 'hourglass': {
      // 2P: Single supergiant furnace in the narrow waist + two wide outer rim arcs
      const half: StarDef[] = [
        // Home star on left
        { x: 210, y: 450, tier: HOME_TIER, owner: 0, initialUnits: HOME_START_UNITS },
        // Immediate twin stepping stones near home
        { x: 355, y: 295, tier: 0, owner: -1, initialUnits: 20 },
        { x: 355, y: 605, tier: 0, owner: -1, initialUnits: 20 },
        // Inner stronghold facing the waist
        { x: 525, y: 450, tier: 2, owner: -1, initialUnits: 72 },
        // Outer comet-lane nodes (cheap, fast flanking arc top & bottom)
        { x: 560, y: 155, tier: 1, owner: -1, initialUnits: 34 },
        { x: 800, y: 120, tier: 1, owner: -1, initialUnits: 42 }, // mirrored to bottom!
        { x: 560, y: 745, tier: 0, owner: -1, initialUnits: 22 },
        // Mid flank bridge
        { x: 640, y: 300, tier: 1, owner: -1, initialUnits: 46 },
        // The blazing central furnace (unique center star)
        { x: cx, y: cy, tier: 3, owner: -1, initialUnits: 138 },
      ];
      return {
        id: 'hourglass',
        name: 'The Hourglass',
        subtitle: 'A blazing central furnace flanked by fragile rim lanes',
        handcrafted: true,
        minSides: 2,
        maxSides: 2,
        seed: 'hourglass',
        stars: mirror2(half),
      };
    }

    case 'binary': {
      // 2P: Twin contested north/south Nexus giants + surrounding dwarf constellation
      const half: StarDef[] = [
        { x: 205, y: 500, tier: HOME_TIER, owner: 0, initialUnits: HOME_START_UNITS },
        // Quick safe expansion
        { x: 335, y: 675, tier: 1, owner: -1, initialUnits: 32 },
        { x: 355, y: 315, tier: 0, owner: -1, initialUnits: 20 },
        // Forward staging star
        { x: 505, y: 485, tier: 1, owner: -1, initialUnits: 46 },
        // High flank scout
        { x: 525, y: 185, tier: 0, owner: -1, initialUnits: 24 },
        // Low flank bridge
        { x: 630, y: 725, tier: 1, owner: -1, initialUnits: 44 },
        // One of the Twin Crowns (point-mirrored to bottom-right!)
        { x: 760, y: 270, tier: 3, owner: -1, initialUnits: 122 },
        // Delicate central relay dwarf between the two crowns
        { x: 675, y: 450, tier: 0, owner: -1, initialUnits: 26 },
      ];
      return {
        id: 'binary',
        name: 'Binary Crown',
        subtitle: 'Twin contested giants divide the sky into north and south',
        handcrafted: true,
        minSides: 2,
        maxSides: 2,
        seed: 'binary',
        stars: mirror2(half),
      };
    }

    case 'astrolabe': {
      // 2 to 4 players: Three concentric rings orbiting a blazing heart
      const n = clampedSides <= 2 ? 2 : clampedSides === 3 ? 3 : 4;
      const stars: StarDef[] = [];
      // Blazing heart
      stars.push({ x: cx, y: cy, tier: 3, owner: -1, initialUnits: 165 });

      const innerR = 165;
      const midR = 280;
      const outerR = 328;
      const stretchX = n === 2 ? 1.62 : n === 4 ? 1.44 : 1.0;

      // Inner bastion ring (4 stars for 2/4P, 3 for 3P)
      const innerCount = n === 3 ? 3 : 4;
      for (let i = 0; i < innerCount; i++) {
        const a = (Math.PI * 2 * i) / innerCount + (n === 4 ? Math.PI / 4 : 0);
        stars.push({
          x: cx + Math.cos(a) * innerR * (n === 2 ? 1.25 : 1.0),
          y: cy + Math.sin(a) * innerR,
          tier: 2,
          owner: -1,
          initialUnits: 84,
        });
      }

      // Outer home stars + flanking ring
      const ringSlots = n === 2 ? 8 : n === 3 ? 9 : 12;
      for (let i = 0; i < ringSlots; i++) {
        const a = (Math.PI * 2 * i) / ringSlots + (n === 4 ? Math.PI / 4 : 0);
        const step = ringSlots / n;
        const isHome = i % step === 0;
        const sideIdx = Math.floor(i / step);
        const r = isHome ? outerR : midR + (i % 2 === 1 ? 28 : -15);
        const rx = n === 3 ? r : r * stretchX;
        const ry = r * (n === 3 ? 1.0 : 0.92);
        stars.push({
          x: cx + Math.cos(a) * rx,
          y: cy + Math.sin(a) * ry,
          tier: isHome ? HOME_TIER : i % 2 === 1 ? 0 : 1,
          owner: isHome ? sideIdx : -1,
          initialUnits: isHome ? HOME_START_UNITS : i % 2 === 1 ? 22 : 46,
        });
      }

      return {
        id: 'astrolabe',
        name: 'The Astrolabe',
        subtitle: 'Concentric rings orbiting a heavily guarded radiant heart',
        handcrafted: true,
        minSides: 2,
        maxSides: 4,
        seed: `astrolabe-${n}`,
        stars,
      };
    }

    case 'bridge': {
      // 2P: Three distinct lanes across the void — fortified short center vs cheap curving wings
      const half: StarDef[] = [
        { x: 185, y: 450, tier: HOME_TIER, owner: 0, initialUnits: HOME_START_UNITS },
        // Inner hub right off home
        { x: 375, y: 450, tier: 1, owner: -1, initialUnits: 34 },
        // Fortified central bridge spans (high value, high garrison, shortest path!)
        { x: 590, y: 450, tier: 2, owner: -1, initialUnits: 88 },
        { x: cx, y: cy, tier: 3, owner: -1, initialUnits: 145 },
        // Upper wing bridge (cheap, light, long arc)
        { x: 350, y: 210, tier: 0, owner: -1, initialUnits: 18 },
        { x: 585, y: 155, tier: 1, owner: -1, initialUnits: 36 },
        { x: 825, y: 175, tier: 1, owner: -1, initialUnits: 42 },
        // Lower wing bridge (point-mirrored counterpart creates symmetric double wings!)
        { x: 390, y: 690, tier: 0, owner: -1, initialUnits: 20 },
        { x: 645, y: 735, tier: 1, owner: -1, initialUnits: 38 },
      ];
      return {
        id: 'bridge',
        name: 'Shattered Bridge',
        subtitle: 'Pay dearly for the fast central highway or flood the cheap wings',
        handcrafted: true,
        minSides: 2,
        maxSides: 2,
        seed: 'bridge',
        stars: mirror2(half),
      };
    }

    case 'solstice': {
      // 2..6P: Grand wreath of alternating stars encircling inner sanctuaries
      const n = clampedSides;
      const stars: StarDef[] = [];
      const outerCount = n <= 3 ? 12 : n === 4 ? 12 : n === 5 ? 15 : 18;
      const outerR = 314;
      const innerR = 152;
      const xScale = n === 2 ? 1.56 : n === 4 ? 1.36 : 1.0;

      const step = outerCount / n;
      for (let i = 0; i < outerCount; i++) {
        const a = (Math.PI * 2 * i) / outerCount - Math.PI / 2;
        const isHome = i % step === 0;
        const sideIdx = Math.floor(i / step);
        const wobble = isHome ? 0 : i % 2 === 1 ? -22 : 18;
        const r = outerR + wobble;
        stars.push({
          x: cx + Math.cos(a) * r * xScale,
          y: cy + Math.sin(a) * r,
          tier: isHome ? HOME_TIER : i % 2 === 1 ? 0 : 1,
          owner: isHome ? sideIdx : -1,
          initialUnits: isHome ? HOME_START_UNITS : i % 2 === 1 ? 22 : 48,
        });
      }

      const innerCount = n === 2 ? 4 : n;
      for (let i = 0; i < innerCount; i++) {
        const a = (Math.PI * 2 * i) / innerCount - Math.PI / 2 + Math.PI / innerCount;
        stars.push({
          x: cx + Math.cos(a) * innerR * (n === 2 ? 1.35 : 1.0),
          y: cy + Math.sin(a) * innerR,
          tier: 2,
          owner: -1,
          initialUnits: 86,
        });
      }

      if (n >= 3) {
        stars.push({ x: cx, y: cy, tier: 3, owner: -1, initialUnits: 150 });
      }

      return {
        id: 'solstice',
        name: 'Solstice Ring',
        subtitle: 'A wreath of stars where every flank watches two horizons',
        handcrafted: true,
        minSides: 2,
        maxSides: 6,
        seed: `solstice-${n}`,
        stars,
      };
    }

    case 'citadels':
    default: {
      // 2P: Cozy defensive pockets behind a gateway, facing a wide open contested central sea
      const half: StarDef[] = [
        // Home star tucked inside pocket
        { x: 245, y: 450, tier: HOME_TIER, owner: 0, initialUnits: HOME_START_UNITS },
        // Three cheap backline pocket stars
        { x: 145, y: 245, tier: 1, owner: -1, initialUnits: 28 },
        { x: 145, y: 655, tier: 1, owner: -1, initialUnits: 28 },
        { x: 355, y: 215, tier: 0, owner: -1, initialUnits: 18 },
        // Narrow gateway fortress
        { x: 465, y: 450, tier: 2, owner: -1, initialUnits: 64 },
        // Open central sea of rich contested stars
        { x: 660, y: 265, tier: 2, owner: -1, initialUnits: 86 },
        { x: 680, y: 595, tier: 1, owner: -1, initialUnits: 52 },
        { x: 755, y: 415, tier: 2, owner: -1, initialUnits: 92 },
        { x: 545, y: 715, tier: 0, owner: -1, initialUnits: 24 },
      ];
      return {
        id: 'citadels',
        name: 'Twin Citadels',
        subtitle: 'Secure your quiet home pocket or race into the rich open sea',
        handcrafted: true,
        minSides: 2,
        maxSides: 2,
        seed: 'citadels',
        stars: mirror2(half),
      };
    }
  }
}

/**
 * Generates a strictly fair, rotationally or reflectionally symmetric procedural map
 * from any numeric or string seed for 2 to 6 sides.
 * Every side receives mathematically identical distances, star sizes, and neutral garrisons.
 */
export function generateProceduralMap(seed: number | string, numSides: number): MapSpec {
  const n = Math.max(2, Math.min(6, Math.round(numSides)));
  const rng = new RNG(seed);
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;

  const archetypes = ['Constellation', 'Binary Drift', 'Outer Archipelago', 'Starlight Crossroads'];
  const archIdx = rng.int(0, archetypes.length - 1);
  const archetypeName = archetypes[archIdx];

  const stars: StarDef[] = [];

  const fits = (x: number, y: number, tier: number, existing: StarDef[], marginPad = 84): boolean => {
    const r = STAR_TIERS[tier].radius;
    if (x < 105 + r || x > WORLD_W - 105 - r || y < 88 + r || y > WORLD_H - 88 - r) {
      return false;
    }
    for (const s of existing) {
      const sr = STAR_TIERS[s.tier].radius;
      const minD = r + sr + marginPad;
      const dx = x - s.x;
      const dy = y - s.y;
      if (dx * dx + dy * dy < minD * minD) return false;
    }
    return true;
  };

  if (n === 2) {
    // 180-degree point symmetry in full 16:9 space preserves EXACT Euclidean distances!
    const homeX = rng.range(165, 255);
    const homeY = rng.range(260, 640);
    stars.push(
      { x: homeX, y: homeY, tier: HOME_TIER, owner: 0, initialUnits: HOME_START_UNITS },
      { x: WORLD_W - homeX, y: WORLD_H - homeY, tier: HOME_TIER, owner: 1, initialUnits: HOME_START_UNITS }
    );

    // Optional central anchor star (55% chance, or guaranteed in Crossroads/Constellation)
    const hasCenter = archIdx === 0 || archIdx === 3 || rng.next() < 0.5;
    if (hasCenter) {
      const cTier = archIdx === 3 ? 3 : rng.next() < 0.65 ? 3 : 2;
      const cUnits = cTier === 3 ? rng.int(120, 165) : rng.int(75, 105);
      stars.push({ x: cx, y: cy, tier: cTier, owner: -1, initialUnits: cUnits });
    }

    // Helper to add a point-symmetric pair
    const tryAddPair = (x: number, y: number, tier: number, neutral: number, minPad = 86): boolean => {
      const mx = WORLD_W - x;
      const my = WORLD_H - y;
      // Ensure the pair doesn't collide with itself either
      const r = STAR_TIERS[tier].radius;
      if (Math.hypot(x - mx, y - my) < r * 2 + minPad) return false;
      if (!fits(x, y, tier, stars, minPad)) return false;
      if (!fits(mx, my, tier, stars, minPad)) return false;
      stars.push(
        { x, y, tier, owner: -1, initialUnits: neutral },
        { x: mx, y: my, tier, owner: -1, initialUnits: neutral }
      );
      return true;
    };

    // 1. Guaranteed 2 quick natural expansion stars near home
    for (let k = 0; k < 2; k++) {
      for (let attempt = 0; attempt < 40; attempt++) {
        const ang = rng.range(-Math.PI * 0.65, Math.PI * 0.65);
        const dist = rng.range(165, 245);
        const x = homeX + Math.cos(ang) * dist;
        const y = homeY + Math.sin(ang) * dist;
        const tier = k === 0 ? 0 : rng.next() < 0.55 ? 1 : 0;
        const neutral = tier === 0 ? rng.int(16, 26) : rng.int(32, 46);
        if (tryAddPair(x, y, tier, neutral, 82)) break;
      }
    }

    // 2. Contested mid-field prizes (1-2 high-tier pairs)
    const midPrizes = archIdx === 1 ? 2 : 1;
    for (let k = 0; k < midPrizes; k++) {
      for (let attempt = 0; attempt < 60; attempt++) {
        const x = rng.range(540, 770);
        const y = rng.range(145, 755);
        const tier = archIdx === 1 ? (k === 0 ? 3 : 2) : 2;
        const neutral = tier === 3 ? rng.int(115, 145) : rng.int(68, 96);
        if (tryAddPair(x, y, tier, neutral, 92)) break;
      }
    }

    // 3. Fill remaining symmetric constellation pairs (clean handful: 13-17 stars total)
    const targetPairs = rng.int(2, 4);
    for (let k = 0; k < targetPairs; k++) {
      for (let attempt = 0; attempt < 50; attempt++) {
        let x: number;
        let y: number;
        if (archIdx === 2) {
          // Outer Archipelago: bias toward top/bottom edges
          x = rng.range(240, 820);
          y = rng.next() < 0.5 ? rng.range(115, 290) : rng.range(610, 785);
        } else {
          x = rng.range(220, 840);
          y = rng.range(120, 780);
        }
        const roll = rng.next();
        const tier = roll < 0.44 ? 0 : roll < 0.84 ? 1 : 2;
        const spec = STAR_TIERS[tier];
        const neutral = Math.round(spec.defaultNeutral * rng.range(0.75, 1.15));
        if (tryAddPair(x, y, tier, neutral, 82)) break;
      }
    }
  } else if (n === 4) {
    // 4-way reflection symmetry (±dx, ±dy) preserves EXACT Euclidean distances in 16:9!
    const hdx = rng.range(480, 610);
    const hdy = rng.range(235, 320);
    const corners: [number, number][] = [
      [cx - hdx, cy - hdy],
      [cx + hdx, cy - hdy],
      [cx + hdx, cy + hdy],
      [cx - hdx, cy + hdy],
    ];
    for (let i = 0; i < 4; i++) {
      stars.push({
        x: corners[i][0],
        y: corners[i][1],
        tier: HOME_TIER,
        owner: i,
        initialUnits: HOME_START_UNITS,
      });
    }

    // Center nexus
    stars.push({ x: cx, y: cy, tier: 3, owner: -1, initialUnits: rng.int(135, 175) });

    // Axis-pair helper (left/right or top/bottom)
    const tryAddAxisPair = (dx: number, dy: number, tier: number, neutral: number): boolean => {
      const pts: [number, number][] = [
        [cx + dx, cy + dy],
        [cx - dx, cy - dy],
      ];
      const r = STAR_TIERS[tier].radius;
      if (Math.hypot(dx * 2, dy * 2) < r * 2 + 86) return false;
      for (const [x, y] of pts) {
        if (!fits(x, y, tier, stars, 80)) return false;
      }
      for (const [x, y] of pts) {
        stars.push({ x, y, tier, owner: -1, initialUnits: neutral });
      }
      return true;
    };

    // Quadrant-4 helper
    const tryAddQuad = (dx: number, dy: number, tier: number, neutral: number, pad = 76): boolean => {
      const r = STAR_TIERS[tier].radius;
      if (dx * 2 < r * 2 + pad || dy * 2 < r * 2 + pad) return false;
      const pts: [number, number][] = [
        [cx - dx, cy - dy],
        [cx + dx, cy - dy],
        [cx + dx, cy + dy],
        [cx - dx, cy + dy],
      ];
      for (const [x, y] of pts) {
        if (!fits(x, y, tier, stars, pad)) return false;
      }
      for (const [x, y] of pts) {
        stars.push({ x, y, tier, owner: -1, initialUnits: neutral });
      }
      return true;
    };

    // Guaranteed early expansion per corner
    for (let k = 0; k < 2; k++) {
      for (let attempt = 0; attempt < 50; attempt++) {
        const dx = hdx + rng.range(-210, 80);
        const dy = hdy + rng.range(-170, 50);
        if (dx < 110 || dy < 85) continue;
        const tier = k === 0 ? 0 : 1;
        const neutral = tier === 0 ? rng.int(18, 28) : rng.int(36, 52);
        if (tryAddQuad(dx, dy, tier, neutral, 76)) break;
      }
    }

    // Inner mid prizes
    for (let attempt = 0; attempt < 50; attempt++) {
      const dx = rng.range(145, 310);
      const dy = rng.range(95, 200);
      if (tryAddQuad(dx, dy, 2, rng.int(72, 98), 78)) break;
    }

    // Axis bridges (between horizontal and vertical neighbors)
    tryAddAxisPair(rng.range(260, 440), 0, 1, rng.int(44, 62));
    tryAddAxisPair(0, rng.range(180, 310), 1, rng.int(44, 62));

    // Optional extra quad
    for (let attempt = 0; attempt < 40; attempt++) {
      const dx = rng.range(120, 620);
      const dy = rng.range(95, 320);
      if (tryAddQuad(dx, dy, 0, rng.int(20, 32), 74)) break;
    }
  } else {
    // 3, 5, 6 sides: Exact isotropic N-fold rotational symmetry guarantees 100% distance fairness!
    const baseAngle = rng.range(0, Math.PI * 2);
    const homeR = n === 3 ? 318 : n === 5 ? 324 : 326;

    for (let i = 0; i < n; i++) {
      const a = baseAngle + (Math.PI * 2 * i) / n;
      stars.push({
        x: cx + Math.cos(a) * homeR,
        y: cy + Math.sin(a) * homeR,
        tier: HOME_TIER,
        owner: i,
        initialUnits: HOME_START_UNITS,
      });
    }

    // Central star
    stars.push({
      x: cx,
      y: cy,
      tier: 3,
      owner: -1,
      initialUnits: rng.int(130, 175),
    });

    const tryAddRing = (r: number, angleOffset: number, tier: number, neutral: number, pad = 70): boolean => {
      const pts: [number, number][] = [];
      for (let i = 0; i < n; i++) {
        const a = baseAngle + angleOffset + (Math.PI * 2 * i) / n;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      const rad = STAR_TIERS[tier].radius;
      // Check spacing between consecutive points on ring
      const chord = 2 * r * Math.sin(Math.PI / n);
      if (chord < rad * 2 + pad) return false;
      for (const [x, y] of pts) {
        if (!fits(x, y, tier, stars, pad)) return false;
      }
      for (const [x, y] of pts) {
        stars.push({ x, y, tier, owner: -1, initialUnits: neutral });
      }
      return true;
    };

    // Inner contested ring
    for (let attempt = 0; attempt < 40; attempt++) {
      const r = rng.range(148, 210);
      const off = rng.next() < 0.5 ? Math.PI / n : 0;
      if (tryAddRing(r, off, n <= 4 ? 2 : 1, n <= 4 ? rng.int(68, 92) : rng.int(48, 68), 66)) break;
    }

    // Natural expansion ring near homes
    for (let attempt = 0; attempt < 40; attempt++) {
      const r = rng.range(240, 320);
      const off = rng.range(0.28, 0.72) * ((Math.PI * 2) / n);
      if (tryAddRing(r, off, 0, rng.int(18, 28), 64)) break;
    }

    // Second expansion / border ring
    for (let attempt = 0; attempt < 40; attempt++) {
      const r = rng.range(265, 360);
      const off = Math.PI / n;
      if (tryAddRing(r, off, 1, rng.int(36, 54), 62)) break;
    }

    // Extra ring for 3-player maps so they have ~16-19 stars
    if (n === 3) {
      for (let attempt = 0; attempt < 40; attempt++) {
        const r = rng.range(185, 340);
        const off = rng.range(0, Math.PI * 2);
        if (tryAddRing(r, off, rng.next() < 0.6 ? 0 : 1, rng.int(22, 42), 72)) break;
      }
    }
  }

  return {
    id: `seed-${seed}`,
    name: archetypeName,
    subtitle: `Seed ${seed} · ${n} factions`,
    handcrafted: false,
    minSides: n,
    maxSides: n,
    seed,
    stars,
  };
}

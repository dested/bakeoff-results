import type { TableConfig, Vec2, RampDef } from '../schema/tableSchema';

export interface CapsuleSegment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  radius: number;
  restitution: number;
  kind: 'outer' | 'wall' | 'shooter_gate' | 'slingshot_active' | 'slingshot_passive';
  refId: string;
  // For slingshot active face: outward normal direction & kick speed
  outNx?: number;
  outNy?: number;
  kickSpeed?: number;
  pointsValue?: number;
}

export interface RampSample {
  s: number;
  x: number;
  y: number;
  z: number;
  tx: number;
  ty: number;
  tz: number;
  // 2D horizontal right-hand normal perpendicular to (tx, ty)
  nx: number;
  ny: number;
  halfWidth: number;
}

export interface CompiledRamp {
  def: RampDef;
  samples: RampSample[];
  totalLength: number;
  entryX: number;
  entryY: number;
  entryTx: number;
  entryTy: number;
  entryHalfWidth: number;
}

export interface CompiledGeometry {
  outerLoop: Vec2[];
  outerSegments: CapsuleSegment[];
  shooterGate: CapsuleSegment;
  wallSegments: CapsuleSegment[];
  slingshotSegments: CapsuleSegment[];
  ramps: CompiledRamp[];
  drainTriggerY: number;
  drainMinX: number;
  drainMaxX: number;
  boundsMinX: number;
  boundsMaxX: number;
  boundsMinY: number;
  boundsMaxY: number;
}

/**
 * Generates a mathematically watertight pinball cabinet outer shell:
 * - Smooth elliptical top arch sweeping shooter launches cleanly into upper lanes
 * - Straight left wall -> angled left drain apron -> sealed drain pocket
 * - Angled right drain apron -> shooter lane divider wall up to laneTopY
 * - Straight right wall down to shooter lane bottom floor
 */
export function buildOuterCabinet(config: TableConfig): {
  outerLoop: Vec2[];
  outerSegments: CapsuleSegment[];
  shooterGate: CapsuleSegment;
  drainTriggerY: number;
  drainMinX: number;
  drainMaxX: number;
} {
  const W = config.dimensions.width; // 560
  const H = config.dimensions.height; // 1080
  const shooterX = config.dimensions.shooterWallX; // 502
  const margin = 11;
  const leftX = margin; // 11
  const rightX = W - margin; // 549
  const archCenterX = (leftX + rightX) * 0.5; // 280
  const archRx = (rightX - leftX) * 0.5; // 269
  const archTopY = 16;
  const archBaseY = 216;
  const archRy = archBaseY - archTopY; // 200

  const mainCenterX = (leftX + shooterX) * 0.5; // 256.5
  const drainLeftX = mainCenterX - 74; // 182.5
  const drainRightX = mainCenterX + 74; // 330.5
  const apronStartY = H - 166; // 914
  const apronEndY = H - 62; // 1018
  const drainBottomY = H - 10; // 1070
  const shooterFloorY = H - 24; // 1056
  const laneTopY = config.plunger.laneTopY; // 224

  // Build watertight perimeter polyline (clockwise around cabinet exterior)
  const archPoints: Vec2[] = [];
  const archSteps = 40;
  for (let i = 0; i <= archSteps; i++) {
    const theta = Math.PI * (1 - i / archSteps); // pi (left) -> 0 (right)
    const x = archCenterX + archRx * Math.cos(theta);
    const y = archBaseY - archRy * Math.sin(theta);
    archPoints.push([x, y]);
  }

  // Outer perimeter segments:
  // 1. Top arch (left -> right)
  // 2. Right outer wall down to shooter floor
  // 3. Shooter floor right -> shooter divider
  // 4. Shooter divider up to laneTopY (interior wall, also prevents entry from right)
  // 5. Right drain apron: from (shooterX, apronStartY) -> (drainRightX, apronEndY) -> (drainRightX, drainBottomY)
  // 6. Drain pocket floor: (drainRightX, drainBottomY) -> (drainLeftX, drainBottomY)
  // 7. Left drain apron: (drainLeftX, drainBottomY) -> (drainLeftX, apronEndY) -> (leftX, apronStartY)
  // 8. Left outer wall: (leftX, apronStartY) -> (leftX, archBaseY)

  const outerLoop: Vec2[] = [
    ...archPoints,
    [rightX, shooterFloorY],
    [shooterX, shooterFloorY],
    [shooterX, apronStartY],
    [drainRightX, apronEndY],
    [drainRightX, drainBottomY],
    [drainLeftX, drainBottomY],
    [drainLeftX, apronEndY],
    [leftX, apronStartY],
    [leftX, archBaseY],
  ];

  const outerSegments: CapsuleSegment[] = [];
  const pushPolyline = (pts: Vec2[], radius: number, restitution: number, idPrefix: string) => {
    for (let i = 0; i < pts.length - 1; i++) {
      outerSegments.push({
        ax: pts[i][0],
        ay: pts[i][1],
        bx: pts[i + 1][0],
        by: pts[i + 1][1],
        radius,
        restitution,
        kind: 'outer',
        refId: `${idPrefix}_${i}`,
      });
    }
  };

  // Closed outer shell
  pushPolyline([...outerLoop, outerLoop[0]], 5.0, 0.48, 'outer');

  // Shooter lane inner divider wall (from shooter floor up to laneTopY)
  pushPolyline(
    [
      [shooterX, shooterFloorY],
      [shooterX, laneTopY],
    ],
    4.5,
    0.45,
    'shooter_divider',
  );

  // Also add extra backup seal right behind the drain corners so no high-speed corner seam exists
  const [gtX, gtY] = config.plunger.gateTop;
  const [gbX, gbY] = config.plunger.gateBottom;
  const shooterGate: CapsuleSegment = {
    ax: gbX,
    ay: gbY,
    bx: gtX,
    by: gtY,
    radius: 5.5,
    restitution: 0.52,
    kind: 'shooter_gate',
    refId: 'shooter_oneway_gate',
  };

  return {
    outerLoop,
    outerSegments,
    shooterGate,
    drainTriggerY: apronEndY + 8, // 1026 (cleanly inside sealed pocket [1018..1070])
    drainMinX: drainLeftX - 10,
    drainMaxX: drainRightX + 10,
  };
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

export function compileRamp(def: RampDef): CompiledRamp {
  const pts = def.points;
  const raw: Array<{ x: number; y: number; z: number; halfWidth: number }> = [];
  const subPerSeg = 18;

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const w1 = (p1.width ?? def.defaultWidth) * 0.5;
    const w2 = (p2.width ?? def.defaultWidth) * 0.5;

    const steps = i === pts.length - 2 ? subPerSeg : subPerSeg;
    for (let j = 0; j < steps; j++) {
      const t = j / subPerSeg;
      raw.push({
        x: catmullRom(p0.x, p1.x, p2.x, p3.x, t),
        y: catmullRom(p0.y, p1.y, p2.y, p3.y, t),
        z: Math.max(0, catmullRom(p0.z, p1.z, p2.z, p3.z, t)),
        halfWidth: w1 + (w2 - w1) * t,
      });
    }
  }
  const last = pts[pts.length - 1];
  raw.push({
    x: last.x,
    y: last.y,
    z: Math.max(0, last.z),
    halfWidth: (last.width ?? def.defaultWidth) * 0.5,
  });

  // Compute cumulative 3D arc length and derivatives
  const samples: RampSample[] = [];
  let accumS = 0;
  for (let i = 0; i < raw.length; i++) {
    if (i > 0) {
      const dx = raw[i].x - raw[i - 1].x;
      const dy = raw[i].y - raw[i - 1].y;
      const dz = raw[i].z - raw[i - 1].z;
      accumS += Math.hypot(dx, dy, dz);
    }
    const prev = raw[Math.max(0, i - 1)];
    const next = raw[Math.min(raw.length - 1, i + 1)];
    const dtx = next.x - prev.x;
    const dty = next.y - prev.y;
    const dtz = next.z - prev.z;
    const len3 = Math.hypot(dtx, dty, dtz) || 1;
    const tx = dtx / len3;
    const ty = dty / len3;
    const tz = dtz / len3;

    const len2 = Math.hypot(dtx, dty) || 1;
    const px = dtx / len2;
    const py = dty / len2;
    // Right-hand 2D normal
    const nx = -py;
    const ny = px;

    samples.push({
      s: accumS,
      x: raw[i].x,
      y: raw[i].y,
      z: raw[i].z,
      tx,
      ty,
      tz,
      nx,
      ny,
      halfWidth: raw[i].halfWidth,
    });
  }

  const first = samples[0];
  const entryLen2 = Math.hypot(first.tx, first.ty) || 1;

  return {
    def,
    samples,
    totalLength: accumS,
    entryX: first.x,
    entryY: first.y,
    entryTx: first.tx / entryLen2,
    entryTy: first.ty / entryLen2,
    entryHalfWidth: first.halfWidth,
  };
}

export function sampleRampAtS(ramp: CompiledRamp, s: number): RampSample {
  const samples = ramp.samples;
  if (s <= 0) return samples[0];
  if (s >= ramp.totalLength) return samples[samples.length - 1];

  // Binary search on s
  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].s <= s) lo = mid;
    else hi = mid;
  }

  const a = samples[lo];
  const b = samples[hi];
  const span = b.s - a.s || 1;
  const t = (s - a.s) / span;

  const tx = a.tx + (b.tx - a.tx) * t;
  const ty = a.ty + (b.ty - a.ty) * t;
  const tz = a.tz + (b.tz - a.tz) * t;
  const tLen = Math.hypot(tx, ty, tz) || 1;

  const nx = a.nx + (b.nx - a.nx) * t;
  const ny = a.ny + (b.ny - a.ny) * t;
  const nLen = Math.hypot(nx, ny) || 1;

  return {
    s,
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    tx: tx / tLen,
    ty: ty / tLen,
    tz: tz / tLen,
    nx: nx / nLen,
    ny: ny / nLen,
    halfWidth: a.halfWidth + (b.halfWidth - a.halfWidth) * t,
  };
}

export function compileTableGeometry(config: TableConfig): CompiledGeometry {
  const { outerLoop, outerSegments, shooterGate, drainTriggerY, drainMinX, drainMaxX } =
    buildOuterCabinet(config);

  const wallSegments: CapsuleSegment[] = [];
  for (const wall of config.walls) {
    const pts = wall.closed ? [...wall.points, wall.points[0]] : wall.points;
    for (let i = 0; i < pts.length - 1; i++) {
      wallSegments.push({
        ax: pts[i][0],
        ay: pts[i][1],
        bx: pts[i + 1][0],
        by: pts[i + 1][1],
        radius: wall.radius,
        restitution: wall.restitution,
        kind: 'wall',
        refId: wall.id,
      });
    }
  }

  const slingshotSegments: CapsuleSegment[] = [];
  for (const sling of config.slingshots) {
    const [p0, p1, p2] = sling.points;
    // Centroid to determine outward normal for active edge p0->p1
    const cx = (p0[0] + p1[0] + p2[0]) / 3;
    const cy = (p0[1] + p1[1] + p2[1]) / 3;

    const ex = p1[0] - p0[0];
    const ey = p1[1] - p0[1];
    const len = Math.hypot(ex, ey) || 1;
    let outNx = -ey / len;
    let outNy = ex / len;
    const midX = (p0[0] + p1[0]) * 0.5;
    const midY = (p0[1] + p1[1]) * 0.5;
    // Ensure normal points AWAY from triangle centroid
    if ((midX - cx) * outNx + (midY - cy) * outNy < 0) {
      outNx = -outNx;
      outNy = -outNy;
    }

    // Active edge 0->1
    slingshotSegments.push({
      ax: p0[0],
      ay: p0[1],
      bx: p1[0],
      by: p1[1],
      radius: 5.5,
      restitution: 0.82,
      kind: 'slingshot_active',
      refId: sling.id,
      outNx,
      outNy,
      kickSpeed: sling.kickSpeed,
      pointsValue: sling.pointsValue,
    });
    // Passive edges 1->2 and 2->0
    slingshotSegments.push({
      ax: p1[0],
      ay: p1[1],
      bx: p2[0],
      by: p2[1],
      radius: 5.5,
      restitution: 0.65,
      kind: 'slingshot_passive',
      refId: sling.id,
    });
    slingshotSegments.push({
      ax: p2[0],
      ay: p2[1],
      bx: p0[0],
      by: p0[1],
      radius: 5.5,
      restitution: 0.65,
      kind: 'slingshot_passive',
      refId: sling.id,
    });
  }

  const ramps = config.ramps.map(compileRamp);

  return {
    outerLoop,
    outerSegments,
    shooterGate,
    wallSegments,
    slingshotSegments,
    ramps,
    drainTriggerY,
    drainMinX,
    drainMaxX,
    boundsMinX: 0,
    boundsMaxX: config.dimensions.width,
    boundsMinY: 0,
    boundsMaxY: config.dimensions.height,
  };
}

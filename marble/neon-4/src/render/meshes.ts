/**
 * Procedural sculptural 3D mesh builders.
 * Vertex layout: [posX, posY, posZ, normX, normY, normZ, u, v] (8 floats / vertex, interleaved).
 */

export interface MeshData {
  vertices: Float32Array;
  indices: Uint16Array;
}

class MeshBuilder {
  private verts: number[] = [];
  private idx: number[] = [];

  pushVert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): number {
    const id = this.verts.length / 8;
    const len = Math.hypot(nx, ny, nz) || 1;
    this.verts.push(x, y, z, nx / len, ny / len, nz / len, u, v);
    return id;
  }

  pushTri(a: number, b: number, c: number): void {
    this.idx.push(a, b, c);
  }

  pushQuad(
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    uv0: [number, number] = [0, 0],
    uv1: [number, number] = [1, 0],
    uv2: [number, number] = [1, 1],
    uv3: [number, number] = [0, 1],
  ): void {
    // Face normal from (p1 - p0) x (p2 - p0)
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;

    const a = this.pushVert(p0[0], p0[1], p0[2], nx, ny, nz, uv0[0], uv0[1]);
    const b = this.pushVert(p1[0], p1[1], p1[2], nx, ny, nz, uv1[0], uv1[1]);
    const c = this.pushVert(p2[0], p2[1], p2[2], nx, ny, nz, uv2[0], uv2[1]);
    const d = this.pushVert(p3[0], p3[1], p3[2], nx, ny, nz, uv3[0], uv3[1]);
    this.pushTri(a, b, c);
    this.pushTri(a, c, d);
  }

  build(): MeshData {
    return {
      vertices: new Float32Array(this.verts),
      indices: new Uint16Array(this.idx),
    };
  }
}

/**
 * Handcrafted beveled architectural slab spanning [-1, +1] in X and Z, and [-1, 0] in Y
 * (top walking surface sits strictly at local Y = 0!).
 * Features:
 *   - Crisp top chamfer bevel (y = 0 -> -0.10) catching sunlit specular rim highlights
 *   - Vertical carved masonry waist (y = -0.10 -> -0.68)
 *   - Tapered architectural corbel underside (y = -0.68 -> -1.0)
 */
export function buildBeveledSlabMesh(): MeshData {
  const mb = new MeshBuilder();

  const b = 0.90; // inner top bevel extent
  const o = 1.00; // outer wall extent
  const c = 0.78; // lower corbel taper extent

  const yTop = 0.0;
  const yBev = -0.11;
  const yMid = -0.66;
  const yBot = -1.0;

  // Helper ring corners: CCW when viewed from +Y -> (-x,+z), (+x,+z), (+x,-z), (-x,-z)
  const ring = (e: number, y: number): [number, number, number][] => [
    [-e, y, e],
    [e, y, e],
    [e, y, -e],
    [-e, y, -e],
  ];

  const rTop = ring(b, yTop);
  const rBev = ring(o, yBev);
  const rMid = ring(o, yMid);
  const rBot = ring(c, yBot);

  // Top flat deck (+Y)
  mb.pushQuad(rTop[0], rTop[1], rTop[2], rTop[3], [0, 0], [1, 0], [1, 1], [0, 1]);

  // Connect adjacent rings (upper chamfer, vertical masonry sides, lower corbel taper)
  const connectRings = (upper: [number, number, number][], lower: [number, number, number][], vTop: number, vBot: number) => {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      // Outward-facing quad: lower[i], lower[j], upper[j], upper[i]
      mb.pushQuad(lower[i], lower[j], upper[j], upper[i], [0, vBot], [1, vBot], [1, vTop], [0, vTop]);
    }
  };

  connectRings(rTop, rBev, 1.0, 0.88);
  connectRings(rBev, rMid, 0.88, 0.30);
  connectRings(rMid, rBot, 0.30, 0.0);

  // Bottom cap (-Y)
  mb.pushQuad(rBot[3], rBot[2], rBot[1], rBot[0], [0, 0], [1, 0], [1, 1], [0, 1]);

  return mb.build();
}

/**
 * Simple crisp unit box centered at origin [-0.5, 0.5]^3 (used for rails, bars, arches, pistons, barriers).
 */
export function buildUnitBoxMesh(): MeshData {
  const mb = new MeshBuilder();
  const h = 0.5;
  const p = [
    [-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h],
    [-h, -h, -h], [h, -h, -h], [h, h, -h], [-h, h, -h],
  ] as [number, number, number][];

  mb.pushQuad(p[0], p[1], p[2], p[3]); // +Z
  mb.pushQuad(p[5], p[4], p[7], p[6]); // -Z
  mb.pushQuad(p[4], p[0], p[3], p[7]); // -X
  mb.pushQuad(p[1], p[5], p[6], p[2]); // +X
  mb.pushQuad(p[3], p[2], p[6], p[7]); // +Y
  mb.pushQuad(p[4], p[5], p[1], p[0]); // -Y

  return mb.build();
}

/**
 * High-subdivision UV sphere of radius 1.0 centered at origin (marble & ornamental orbs).
 */
export function buildSphereMesh(segsLon: number = 36, segsLat: number = 22): MeshData {
  const mb = new MeshBuilder();
  for (let lat = 0; lat <= segsLat; lat++) {
    const v = lat / segsLat;
    const theta = v * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let lon = 0; lon <= segsLon; lon++) {
      const u = lon / segsLon;
      const phi = u * Math.PI * 2;
      const x = Math.cos(phi) * sinT;
      const y = cosT;
      const z = Math.sin(phi) * sinT;
      mb.pushVert(x, y, z, x, y, z, u, v);
    }
  }

  const stride = segsLon + 1;
  for (let lat = 0; lat < segsLat; lat++) {
    for (let lon = 0; lon < segsLon; lon++) {
      const a = lat * stride + lon;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      mb.pushTri(a, b, c);
      mb.pushTri(b, d, c);
    }
  }
  return mb.build();
}

/**
 * Classical fluted stone column: base sits at y = 0, top capital at y = 1.0, radius ~ 1.0.
 * Features plinth base, sculpted fluted shaft, and stepped flared abacus capital!
 */
export function buildFlutedColumnMesh(): MeshData {
  const mb = new MeshBuilder();
  const segs = 24;

  // Helper lathe profile rings: [y, radius, fluteDepth]
  const profile: Array<[number, number, number]> = [
    [0.00, 1.18, 0.0],
    [0.08, 1.18, 0.0],
    [0.12, 1.02, 0.0],
    [0.16, 0.96, 0.06],
    [0.82, 0.88, 0.06],
    [0.87, 0.98, 0.0],
    [0.92, 1.14, 0.0],
    [1.00, 1.18, 0.0],
  ];

  const rings: [number, number, number][][] = [];
  for (const [y, rad, flute] of profile) {
    const pts: [number, number, number][] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      // 12 crisp classical flutes around circumference
      const r = rad - flute * (0.5 + 0.5 * Math.cos(a * 12));
      pts.push([Math.cos(a) * r, y, Math.sin(a) * r]);
    }
    rings.push(pts);
  }

  for (let r = 0; r < rings.length - 1; r++) {
    const r0 = rings[r];
    const r1 = rings[r + 1];
    const v0 = profile[r][0];
    const v1 = profile[r + 1][0];
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      // Outward-facing CCW quad when viewed from outside (+X -> -Z -> -X -> +Z)
      mb.pushQuad(r0[j], r0[i], r1[i], r1[j], [(i + 1) / segs, v0], [i / segs, v0], [i / segs, v1], [(i + 1) / segs, v1]);
    }
  }

  // Top cap (+Y outward)
  const topRing = rings[rings.length - 1];
  const topCenter = mb.pushVert(0, 1.0, 0, 0, 1, 0, 0.5, 0.5);
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    const a = mb.pushVert(topRing[i][0], topRing[i][1], topRing[i][2], 0, 1, 0, 0, 0);
    const b = mb.pushVert(topRing[j][0], topRing[j][1], topRing[j][2], 0, 1, 0, 1, 0);
    mb.pushTri(topCenter, b, a);
  }

  return mb.build();
}

/**
 * Sculpted circular Gold Resonance Medallion / Resonator Brass Gong Disc.
 * Radius 1.0 in XZ, height [0 .. 1] in Y, beveled chamfer top & solid underside!
 */
export function buildMedallionDiscMesh(segs: number = 24): MeshData {
  const mb = new MeshBuilder();
  const rOuter = 1.0;
  const rInner = 0.80;

  const ringPts = (rad: number, y: number): [number, number, number][] => {
    const arr: [number, number, number][] = [];
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      arr.push([Math.cos(a) * rad, y, Math.sin(a) * rad]);
    }
    return arr;
  };

  const bot = ringPts(rInner, 0.0);
  const midBot = ringPts(rOuter, 0.25);
  const midTop = ringPts(rOuter, 0.72);
  const top = ringPts(rInner, 1.0);

  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    // Outward-facing CCW side bevels
    mb.pushQuad(bot[j], bot[i], midBot[i], midBot[j]);
    mb.pushQuad(midBot[j], midBot[i], midTop[i], midTop[j]);
    mb.pushQuad(midTop[j], midTop[i], top[i], top[j]);
  }

  // Top face (+Y)
  const center = mb.pushVert(0, 1.0, 0, 0, 1, 0, 0.5, 0.5);
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    const a = mb.pushVert(top[i][0], top[i][1], top[i][2], 0, 1, 0, 0.5 + 0.5 * top[i][0], 0.5 + 0.5 * top[i][2]);
    const b = mb.pushVert(top[j][0], top[j][1], top[j][2], 0, 1, 0, 0.5 + 0.5 * top[j][0], 0.5 + 0.5 * top[j][2]);
    mb.pushTri(center, b, a);
  }

  // Bottom face (-Y)
  const botCenter = mb.pushVert(0, 0.0, 0, 0, -1, 0, 0.5, 0.5);
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % segs;
    const a = mb.pushVert(bot[i][0], bot[i][1], bot[i][2], 0, -1, 0, 0.5, 0.5);
    const b = mb.pushVert(bot[j][0], bot[j][1], bot[j][2], 0, -1, 0, 0.5, 0.5);
    mb.pushTri(botCenter, a, b);
  }
  return mb.build();
}

/**
 * Sculpted Curved Stone Arch Crown (semicircular voussoir arch spanning x in [-1, 1], y in [0, 1], z in [-0.5, 0.5]).
 * Inner arch curve rises gracefully to y = 0.72, outer flat lintel top sits at y = 1.0!
 */
export function buildCurvedArchCrownMesh(segs: number = 14): MeshData {
  const mb = new MeshBuilder();
  const hz = 0.5;
  const innerR = 0.78;

  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const a0 = Math.PI * (1 - t0); // PI -> 0
    const a1 = Math.PI * (1 - t1);

    const ix0 = Math.cos(a0) * innerR;
    const iy0 = Math.sin(a0) * 0.68;
    const ix1 = Math.cos(a1) * innerR;
    const iy1 = Math.sin(a1) * 0.68;

    const ox0 = -1 + 2 * t0;
    const ox1 = -1 + 2 * t1;
    const oy = 1.0;

    // Front (+Z) with true vertical UV v = y so cornice trim bands stay razor-straight!
    mb.pushQuad([ix0, iy0, hz], [ix1, iy1, hz], [ox1, oy, hz], [ox0, oy, hz], [t0, iy0], [t1, iy1], [t1, oy], [t0, oy]);
    // Back (-Z)
    mb.pushQuad([ix1, iy1, -hz], [ix0, iy0, -hz], [ox0, oy, -hz], [ox1, oy, -hz], [t1, iy1], [t0, iy0], [t0, oy], [t1, oy]);
    // Inner soffit (underside curve)
    mb.pushQuad([ix0, iy0, -hz], [ix1, iy1, -hz], [ix1, iy1, hz], [ix0, iy0, hz], [t0, 0.0], [t1, 0.0], [t1, 0.05], [t0, 0.05]);
    // Top flat cornice
    mb.pushQuad([ox0, oy, hz], [ox1, oy, hz], [ox1, oy, -hz], [ox0, oy, -hz], [t0, 0.99], [t1, 0.99], [t1, 0.99], [t0, 0.99]);
  }

  // Left and right vertical end caps (true vertical V)
  mb.pushQuad([-1, 0, -hz], [-1, 0, hz], [-1, 1, hz], [-1, 1, -hz], [0, 0], [1, 0], [1, 1], [0, 1]);
  mb.pushQuad([1, 0, hz], [1, 0, -hz], [1, 1, -hz], [1, 1, hz], [0, 0], [1, 0], [1, 1], [0, 1]);
  // Left & right springer undersides connecting outer edge to inner arch start
  mb.pushQuad([-1, 0, -hz], [-innerR, 0, -hz], [-innerR, 0, hz], [-1, 0, hz], [0, 0], [1, 0], [1, 0], [0, 0]);
  mb.pushQuad([innerR, 0, -hz], [1, 0, -hz], [1, 0, hz], [innerR, 0, hz], [0, 0], [1, 0], [1, 0], [0, 0]);
  // Front/back spandrel fill for corners [-1, -innerR] and [innerR, 1]
  mb.pushQuad([-1, 0, hz], [-innerR, 0, hz], [-1, 1, hz], [-1, 1, hz], [0, 0], [0.1, 0], [0, 1], [0, 1]);
  mb.pushQuad([innerR, 0, hz], [1, 0, hz], [1, 1, hz], [1, 1, hz], [0.9, 0], [1, 0], [1, 1], [1, 1]);
  mb.pushQuad([-innerR, 0, -hz], [-1, 0, -hz], [-1, 1, -hz], [-1, 1, -hz], [0.1, 0], [0, 0], [0, 1], [0, 1]);
  mb.pushQuad([1, 0, -hz], [innerR, 0, -hz], [1, 1, -hz], [1, 1, -hz], [1, 0], [0.9, 0], [1, 1], [1, 1]);

  return mb.build();
}

/**
 * Faceted 3D octahedron / diamond for crisp particles (gold sparks, clay shards, petals, dust).
 */
export function buildOctahedronMesh(): MeshData {
  const mb = new MeshBuilder();
  const top: [number, number, number] = [0, 1, 0];
  const bot: [number, number, number] = [0, -1, 0];
  const ring: [number, number, number][] = [
    [1, 0, 0],
    [0, 0, 1],
    [-1, 0, 0],
    [0, 0, -1],
  ];

  const tri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const ia = mb.pushVert(a[0], a[1], a[2], nx, ny, nz, 0, 0);
    const ib = mb.pushVert(b[0], b[1], b[2], nx, ny, nz, 1, 0);
    const ic = mb.pushVert(c[0], c[1], c[2], nx, ny, nz, 0.5, 1);
    mb.pushTri(ia, ib, ic);
  };

  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    tri(ring[i], ring[j], top);
    tri(ring[j], ring[i], bot);
  }
  return mb.build();
}

/**
 * Soft faceted cumulus cloud puff (3 merged flattened icosphere/octa lobes) for atmospheric sky depth.
 */
export function buildCloudMesh(): MeshData {
  const mb = new MeshBuilder();
  const lobes: Array<[number, number, number, number, number, number]> = [
    [0.0, 0.15, 0.0, 1.25, 0.58, 0.85],
    [-1.05, -0.05, 0.12, 0.88, 0.44, 0.70],
    [1.08, -0.02, -0.08, 0.92, 0.46, 0.72],
    [0.35, 0.34, -0.15, 0.78, 0.45, 0.65],
  ];

  const lonN = 12;
  const latN = 7;

  for (const [cx, cy, cz, rx, ry, rz] of lobes) {
    const baseIdx = mb['verts'].length / 8;
    for (let lat = 0; lat <= latN; lat++) {
      const th = (lat / latN) * Math.PI;
      const sinT = Math.sin(th);
      const cosT = Math.cos(th);
      for (let lon = 0; lon <= lonN; lon++) {
        const ph = (lon / lonN) * Math.PI * 2;
        const nx = Math.cos(ph) * sinT;
        const ny = cosT;
        const nz = Math.sin(ph) * sinT;
        mb.pushVert(cx + nx * rx, cy + ny * ry, cz + nz * rz, nx / rx, ny / ry, nz / rz, lon / lonN, lat / latN);
      }
    }
    const stride = lonN + 1;
    for (let lat = 0; lat < latN; lat++) {
      for (let lon = 0; lon < lonN; lon++) {
        const a = baseIdx + lat * stride + lon;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        mb.pushTri(a, b, c);
        mb.pushTri(b, d, c);
      }
    }
  }

  return mb.build();
}

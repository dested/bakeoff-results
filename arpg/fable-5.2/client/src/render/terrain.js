// Terrain: blended heightfield ground, faceted cliffs, extruded walls, fences, bridge and water.
import * as THREE from 'three';
import { T } from '../../../shared/world.js';
import { fbm, hash2 } from '../../../shared/util.js';
import { GeoBuilder, makeDetailTexture, makeBrickTexture, makeWaterNormal } from './util3.js';

const CH = 32;
const CLIFF_H = [0, 2.3, 4.3, 5.9, 7.2, 8.2, 9.0, 9.5];
const MAXD = 7;

const C = (h) => new THREE.Color(h);
const PAL = {
  grassA: C(0x6f6a4c), grassB: C(0x8a7c52), grassC: C(0x55553f),
  moss: C(0x3f5a40), mossB: C(0x2f4a44), deadgrass: C(0x5c6068),
  road: C(0x85735a), mudroad: C(0x5a5746), cobble: C(0x7c746a), cobbleB: C(0x675f58),
  mud: C(0x38443a), mudB: C(0x2c3a38), bed: C(0x0e1c1e),
  stone: C(0x858a96), stoneB: C(0x6c7180), arena: C(0x34343c), arenaB: C(0x26262d), arenaR: C(0x5a1418),
  dirt: C(0x5b4e3d), colddirt: C(0x54555e),
  rock1: C(0x4b463f), rock2: C(0x30423c), rock3: C(0x474b5a), rock4: C(0x26252b),
  wallTown: C(0x7d7264), wallField: C(0x676055), wallAbbey: C(0x7f8592), wallArena: C(0x3c3a44), hearth: C(0x8a6a55),
  wood: C(0x4d3c2b), woodB: C(0x3a2d21),
};

export function buildTerrain(scene, world) {
  const W = world.W, H = world.H, tiles = world.tiles;
  const inb = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const tileAt = (x, y) => (inb(x, y) ? tiles[y * W + x] : T.CLIFF);
  const zoneT = (x, y) => world.zoneAt(x + 0.5, y + 0.5);
  const group = new THREE.Group(); group.name = 'terrain';
  scene.add(group);

  // ---- distance of every cliff tile to the playable area (8-neighbour BFS) ----
  const cd = new Uint8Array(W * H).fill(255);
  const front = new Uint8Array(W * H);
  {
    let q = [];
    const src = new Int32Array(W * H);
    for (let i = 0; i < W * H; i++) if (tiles[i] !== T.CLIFF) { cd[i] = 0; src[i] = i; q.push(i); }
    for (let d = 1; d <= MAXD && q.length; d++) {
      const nq = [];
      for (const c of q) {
        const x = c % W, y = (c / W) | 0;
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
          const nx = x + ox, ny = y + oy; if (!inb(nx, ny)) continue; const ni = ny * W + nx;
          if (cd[ni] !== 255) continue;
          cd[ni] = d; src[ni] = src[c]; nq.push(ni);
          const sx = src[c] % W, sy = (src[c] / W) | 0;
          front[ni] = (sx - nx) + (sy - ny) < 0 ? 1 : 0; // playable area lies up-screen of this cliff: keep it low
        }
      }
      q = nq;
    }
  }

  // ---- vertex heights / jitter ----
  const VW = W + 1, VH = H + 1;
  const vh = new Float32Array(VW * VH), vjx = new Float32Array(VW * VH), vjz = new Float32Array(VW * VH), vd = new Uint8Array(VW * VH);
  const flatT = (t) => t === T.ROAD || t === T.COBBLE || t === T.STONE || t === T.ARENA || t === T.WALL || t === T.HEARTH || t === T.PILLAR || t === T.GRAVE;
  for (let vy = 0; vy < VH; vy++) for (let vx = 0; vx < VW; vx++) {
    let minD = MAXD + 1, fr = 0, water = 0, flat = false;
    for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
      const tx = vx + dx, ty = vy + dy; const t = tileAt(tx, ty);
      const d = inb(tx, ty) ? Math.min(cd[ty * W + tx], MAXD + 1) : MAXD + 1;
      if (d < minD) { minD = d; fr = inb(tx, ty) ? front[ty * W + tx] : 0; }
      if (t === T.WATER || t === T.BRIDGE) water++;
      if (flatT(t)) flat = true;
    }
    const vi = vy * VW + vx; let h;
    if (minD === 0) {
      if (water === 4) h = -0.95; else if (water > 0) h = -0.12; else if (flat) h = 0;
      else h = (fbm(vx * 0.31, vy * 0.31, 5) - 0.5) * 0.2;
    } else {
      const d = Math.min(minD, MAXD);
      const nz = fbm(vx * 0.23, vy * 0.23, 11, 3), hz = hash2(vx, vy, 77);
      h = CLIFF_H[d] * (0.7 + nz * 0.7) * (fr ? 0.4 : 1) + (hz - 0.5) * 0.9 * Math.min(d, 2);
      vjx[vi] = (hash2(vx, vy, 3) - 0.5) * 0.7; vjz[vi] = (hash2(vx, vy, 4) - 0.5) * 0.7;
    }
    vh[vi] = h; vd[vi] = minD;
  }

  // ---- tile colours ----
  const tmp = new THREE.Color();
  function tileCol(t, x, y, out) {
    const z = zoneT(x, y);
    const n = fbm(x * 0.09, y * 0.09, 41);
    switch (t) {
      case T.GRASS: if (z === 2) out.copy(PAL.moss).lerp(PAL.mossB, n); else if (z >= 3) out.copy(PAL.deadgrass); else { out.copy(PAL.grassA).lerp(n > 0.5 ? PAL.grassB : PAL.grassC, Math.abs(n - 0.5) * 1.9); } break;
      case T.ROAD: out.copy(z === 2 ? PAL.mudroad : PAL.road); break;
      case T.COBBLE: out.copy(PAL.cobble).lerp(PAL.cobbleB, hash2(x, y, 8)); break;
      case T.MUD: out.copy(PAL.mud).lerp(PAL.mudB, n); break;
      case T.WATER: case T.BRIDGE: out.copy(PAL.bed); break;
      case T.STONE: out.copy(PAL.stone).lerp(PAL.stoneB, hash2(x >> 1, y >> 1, 9) * 0.8); break;
      case T.ARENA: { const ar = world.pois.arena, dd = Math.hypot(x + 0.5 - ar.x, y + 0.5 - ar.y); if (Math.abs(dd - 9.5) < 0.55 || Math.abs(dd - 13.6) < 0.5 || dd < 1.3) out.copy(PAL.arenaR); else out.copy(PAL.arena).lerp(PAL.arenaB, hash2(x >> 1, y >> 1, 9)); break; }
      case T.DIRT: out.copy(z >= 3 ? PAL.colddirt : PAL.dirt); break;
      default:
        if (z === 0) out.copy(PAL.cobbleB); else if (z === 1) out.copy(PAL.grassC); else if (z === 2) out.copy(PAL.mudB); else if (z === 3) out.copy(PAL.stoneB); else out.copy(PAL.arenaB);
    }
    return out;
  }
  const rockCol = (x, y) => { const z = zoneT(x, y); return z <= 1 ? PAL.rock1 : z === 2 ? PAL.rock2 : z === 3 ? PAL.rock3 : PAL.rock4; };

  const detail = makeDetailTexture(256);
  const groundMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: detail });
  const cliffMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: detail, flatShading: true });
  const brick = makeBrickTexture(256);
  const wallMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: brick });

  const wallH = (x, y) => {
    const t = tileAt(x, y);
    if (t === T.HEARTH) return 0.55;
    if (t !== T.WALL) return 0;
    const z = zoneT(x, y), h = hash2(x, y, 23);
    if (y >= 380) return 2.7 + h * 0.2;
    if (z === 1) return 0.8 + h * 1.9;
    if (z === 4 || y < 48) return 2.3 + h * 0.9;
    if (y === 150 || y === 151) return 3.3 + h * 0.2;
    if ((x === 103 || x === 121) && y < 98) return 3.4 + h * 0.3;
    return 1.1 + h * 2.3;
  };
  const wallCol = (x, y) => { const t = tileAt(x, y); if (t === T.HEARTH) return PAL.hearth; const z = zoneT(x, y); return y >= 380 ? PAL.wallTown : z === 1 ? PAL.wallField : z === 4 || y < 48 ? PAL.wallArena : PAL.wallAbbey; };

  const c00 = new THREE.Color(), cacc = new THREE.Color();
  const vColor = (vx, vy, out) => {
    let n = 0; out.setRGB(0, 0, 0);
    for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
      const tx = vx + dx, ty = vy + dy; const t = tileAt(tx, ty);
      if (t === T.CLIFF) continue;
      tileCol(t, tx, ty, c00); out.r += c00.r; out.g += c00.g; out.b += c00.b; n++;
    }
    if (n === 0) { out.copy(rockCol(vx, vy)); n = 1; }
    const v = (0.8 + 0.4 * fbm(vx * 0.19, vy * 0.19, 31)) / n;
    out.r *= v; out.g *= v; out.b *= v;
    return out;
  };

  // ---- chunks ----
  for (let cy = 0; cy < H; cy += CH) for (let cx = 0; cx < W; cx += CH) {
    let anyGround = false, anyCliff = false, anyWall = false;
    for (let y = cy; y < Math.min(H, cy + CH); y++) for (let x = cx; x < Math.min(W, cx + CH); x++) {
      const t = tiles[y * W + x];
      if (t !== T.CLIFF) anyGround = true; else if (cd[y * W + x] <= MAXD) anyCliff = true;
      if (t === T.WALL || t === T.HEARTH) anyWall = true;
    }
    const x1 = Math.min(W, cx + CH), y1 = Math.min(H, cy + CH);
    if (anyGround) {
      const nx = x1 - cx + 1, ny = y1 - cy + 1;
      const pos = new Float32Array(nx * ny * 3), colr = new Float32Array(nx * ny * 3), nor = new Float32Array(nx * ny * 3), uv = new Float32Array(nx * ny * 2);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const vx = cx + i, vy = cy + j, vi = vy * VW + vx, k = j * nx + i;
        pos[k * 3] = vx; pos[k * 3 + 1] = vh[vi]; pos[k * 3 + 2] = vy;
        vColor(vx, vy, cacc); colr[k * 3] = cacc.r; colr[k * 3 + 1] = cacc.g; colr[k * 3 + 2] = cacc.b;
        const hl = vh[vy * VW + Math.max(0, vx - 1)], hr = vh[vy * VW + Math.min(W, vx + 1)], hu = vh[Math.max(0, vy - 1) * VW + vx], hd = vh[Math.min(H, vy + 1) * VW + vx];
        let ax = hl - hr, az = hu - hd; if (vd[vi] > 0) { ax = 0; az = 0; }
        const l = Math.hypot(ax, 2, az); nor[k * 3] = ax / l; nor[k * 3 + 1] = 2 / l; nor[k * 3 + 2] = az / l;
        uv[k * 2] = vx / 6; uv[k * 2 + 1] = vy / 6;
      }
      const idx = [];
      for (let y = cy; y < y1; y++) for (let x = cx; x < x1; x++) {
        if (tiles[y * W + x] === T.CLIFF) continue;
        const a = (y - cy) * nx + (x - cx), b = a + 1, c = a + nx, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(colr, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, groundMat); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m);
    }
    if (anyCliff) {
      const pos = [], colr = [], uv = [];
      const P = (vx, vy) => { const vi = vy * VW + vx; pos.push(vx + vjx[vi], vh[vi], vy + vjz[vi]); uv.push((vx + vh[vi] * 0.5) / 5, (vy + vh[vi] * 0.5) / 5); };
      for (let y = cy; y < y1; y++) for (let x = cx; x < x1; x++) {
        const i = y * W + x; if (tiles[i] !== T.CLIFF || cd[i] > MAXD) continue;
        const rc = rockCol(x, y); const d = cd[i];
        const fade = Math.max(0, 1 - (d - 1.5) / 5.2);
        const flip = hash2(x, y, 6) < 0.5;
        for (let tri = 0; tri < 2; tri++) {
          const sh = (0.62 + hash2(x * 2 + tri, y, 15) * 0.55) * fade;
          if (flip) { if (tri === 0) { P(x, y); P(x, y + 1); P(x + 1, y); } else { P(x + 1, y); P(x, y + 1); P(x + 1, y + 1); } }
          else { if (tri === 0) { P(x, y); P(x, y + 1); P(x + 1, y + 1); } else { P(x, y); P(x + 1, y + 1); P(x + 1, y); } }
          for (let k = 0; k < 3; k++) colr.push(rc.r * sh, rc.g * sh, rc.b * sh);
        }
      }
      if (pos.length) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.computeVertexNormals(); g.computeBoundingSphere();
        const m = new THREE.Mesh(g, cliffMat); m.receiveShadow = true; m.castShadow = true; m.matrixAutoUpdate = false; group.add(m);
      }
    }
    if (anyWall) {
      const pos = [], colr = [], nor = [], uv = [], idx = []; let n = 0;
      const quad = (ax, ay, az, bx, by, bz, cx2, cy2, cz2, dx, dy, dz, nx, ny, nz, col, s0, s1, u0, v0, u1, v1) => {
        pos.push(ax, ay, az, bx, by, bz, cx2, cy2, cz2, dx, dy, dz);
        for (let k = 0; k < 4; k++) nor.push(nx, ny, nz);
        colr.push(col.r * s0, col.g * s0, col.b * s0, col.r * s0, col.g * s0, col.b * s0, col.r * s1, col.g * s1, col.b * s1, col.r * s1, col.g * s1, col.b * s1);
        uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
        idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
      };
      for (let y = cy; y < y1; y++) for (let x = cx; x < x1; x++) {
        const h = wallH(x, y); if (!h) continue;
        const wc = wallCol(x, y); const sh = 0.78 + hash2(x, y, 29) * 0.3;
        // top
        quad(x, h, y + 1, x + 1, h, y + 1, x + 1, h, y, x, h, y, 0, 1, 0, wc, sh * 0.9, sh * 0.9, x / 2, y / 2, (x + 1) / 2, (y + 1) / 2);
        // sides: [dx,dy] neighbour
        const sides = [[0, 1], [1, 0], [0, -1], [-1, 0]];
        for (const [dx, dy] of sides) {
          const nh = wallH(x + dx, y + dy); if (nh >= h - 0.01) continue;
          const b = nh, s0 = sh * (nh > 0 ? 0.8 : 0.5), s1 = sh;
          if (dy === 1) quad(x, b, y + 1, x + 1, b, y + 1, x + 1, h, y + 1, x, h, y + 1, 0, 0, 1, wc, s0, s1, x / 2, b / 2, (x + 1) / 2, h / 2);
          else if (dx === 1) quad(x + 1, b, y + 1, x + 1, b, y, x + 1, h, y, x + 1, h, y + 1, 1, 0, 0, wc, s0, s1, y / 2 + 0.5, b / 2, (y + 1) / 2 + 0.5, h / 2);
          else if (dy === -1) quad(x + 1, b, y, x, b, y, x, h, y, x + 1, h, y, 0, 0, -1, wc, s0, s1, x / 2, b / 2, (x + 1) / 2, h / 2);
          else quad(x, b, y, x, b, y + 1, x, h, y + 1, x, h, y, -1, 0, 0, wc, s0, s1, y / 2 + 0.5, b / 2, (y + 1) / 2 + 0.5, h / 2);
        }
      }
      if (n) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
        g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(idx); g.computeBoundingSphere();
        const m = new THREE.Mesh(g, wallMat); m.receiveShadow = true; m.castShadow = true; m.matrixAutoUpdate = false; group.add(m);
      }
    }
  }

  // ---- fences (tiles without their own prop) ----
  {
    const skip = new Set();
    for (const p of world.props) if (p.t === 'lantern' || p.t === 'anvil' || p.t === 'wagon' || p.t === 'well') skip.add(Math.floor(p.y) * W + Math.floor(p.x));
    const b = new GeoBuilder();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (tiles[y * W + x] !== T.FENCE || skip.has(y * W + x)) continue;
      const h1 = hash2(x, y, 51), h2 = hash2(x, y, 52);
      const px = x + 0.5 + (h1 - 0.5) * 0.2, pz = y + 0.5 + (h2 - 0.5) * 0.2;
      b.p('box', h1 < 0.5 ? PAL.wood : PAL.woodB, px, 0.5, pz, 0.16, 1.0 + h2 * 0.2, 0.16, (h1 - 0.5) * 0.25, h2 * 3, (h2 - 0.5) * 0.25);
      let linked = false;
      if (tileAt(x + 1, y) === T.FENCE) { linked = true; b.p('box', PAL.wood, x + 1, 0.42, y + 0.5, 1.0, 0.1, 0.07, 0, 0, (h1 - 0.5) * 0.12); b.p('box', PAL.woodB, x + 1, 0.8, y + 0.5, 1.0, 0.1, 0.07, 0, 0, (h2 - 0.5) * 0.12); }
      if (tileAt(x, y + 1) === T.FENCE) { linked = true; b.p('box', PAL.wood, x + 0.5, 0.42, y + 1, 0.07, 0.1, 1.0, (h1 - 0.5) * 0.12, 0, 0); b.p('box', PAL.woodB, x + 0.5, 0.8, y + 1, 0.07, 0.1, 1.0, (h2 - 0.5) * 0.12, 0, 0); }
      if (!linked && tileAt(x - 1, y) !== T.FENCE && tileAt(x, y - 1) !== T.FENCE) b.p('box', PAL.woodB, px + 0.3, 0.25, pz + 0.1, 0.7, 0.09, 0.09, 0, h1 * 6, 0.5);
    }
    if (!b.empty) { const m = new THREE.Mesh(b.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); }
  }

  // ---- bridge planks + water plane ----
  let wx0 = 1e9, wx1 = -1e9, wy0 = 1e9, wy1 = -1e9;
  {
    const b = new GeoBuilder();
    let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = tiles[y * W + x];
      if (t === T.WATER || t === T.BRIDGE) { wx0 = Math.min(wx0, x); wx1 = Math.max(wx1, x + 1); wy0 = Math.min(wy0, y); wy1 = Math.max(wy1, y + 1); }
      if (t === T.BRIDGE) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x + 1); by0 = Math.min(by0, y); by1 = Math.max(by1, y + 1); }
    }
    if (bx1 > bx0) {
      const w = bx1 - bx0, mx = (bx0 + bx1) / 2;
      for (let y = by0 - 1; y < by1 + 1; y += 0.5) {
        const h = hash2(0, Math.round(y * 2), 61);
        b.p('box', h < 0.5 ? PAL.wood : PAL.woodB, mx + (h - 0.5) * 0.15, 0.03, y + 0.25, w + 0.3, 0.12, 0.46, 0, (h - 0.5) * 0.04, 0);
      }
      for (const ex of [bx0 - 0.1, bx1 + 0.1]) {
        b.p('box', PAL.woodB, ex, 0.9, (by0 + by1) / 2, 0.12, 0.12, by1 - by0 + 2);
        b.p('box', PAL.wood, ex, 0.5, (by0 + by1) / 2, 0.08, 0.1, by1 - by0 + 2);
        for (let y = by0 - 1; y <= by1 + 1; y += 2) b.p('box', PAL.wood, ex, 0.3, y, 0.2, 1.4, 0.2);
        for (let y = by0; y <= by1; y += 4) b.p('box', PAL.woodB, ex, -0.6, y, 0.3, 1.4, 0.3);
      }
      const m = new THREE.Mesh(b.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m);
    }
  }
  let water = null, waterN = null;
  if (wx1 > wx0) {
    waterN = makeWaterNormal(128);
    waterN.repeat.set((wx1 - wx0) / 9, (wy1 - wy0) / 9);
    const g = new THREE.PlaneGeometry(wx1 - wx0 + 4, wy1 - wy0 + 4); g.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshPhongMaterial({ color: 0x0b2226, specular: 0x2c4450, shininess: 160, normalMap: waterN, normalScale: new THREE.Vector2(0.4, 0.4), transparent: true, opacity: 0.86 });
    water = new THREE.Mesh(g, mat); water.position.set((wx0 + wx1) / 2, -0.3, (wy0 + wy1) / 2); water.receiveShadow = true;
    group.add(water);
  }

  return {
    group, heightAt: () => 0,
    update(time) { if (waterN) { waterN.offset.set(time * 0.012, time * 0.02); } },
  };
}

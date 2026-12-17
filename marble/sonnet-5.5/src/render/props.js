// Toys, built from primitives and baked into one mesh each (so a whole forest is one draw call).
// Every toy stands on y=0 and is roughly 2-3 units tall before scaling.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { roundedBox } from './wood.js';
import { makeRng, hash } from '../core/rng.js';

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpP = new THREE.Vector3();
const tmpS = new THREE.Vector3();

export class Builder {
  constructor() {
    this.parts = [];
  }

  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.clearGroups();
    tmpM.compose(tmpP.set(x, y, z), tmpQ.setFromEuler(tmpE.set(rx, ry, rz)), tmpS.set(sx, sy, sz));
    g.applyMatrix4(tmpM);
    const c = new THREE.Color(color);
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    this.parts.push(g);
    return this;
  }

  box(w, h, d, color, x, y, z, rx, ry, rz, r = 0.07) {
    return this.add(roundedBox(w, h, d, r, 2), color, x, y, z, rx, ry, rz);
  }

  cyl(rt, rb, h, color, x, y, z, rx = 0, ry = 0, rz = 0, seg = 16) {
    return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, x, y, z, rx, ry, rz);
  }

  ball(r, color, x, y, z, sx = 1, sy = sx, sz = sx) {
    return this.add(new THREE.SphereGeometry(r, 16, 12), color, x, y, z, 0, 0, 0, sx, sy, sz);
  }

  cone(r, h, color, x, y, z, seg = 16, rx = 0, ry = 0, rz = 0) {
    return this.add(new THREE.ConeGeometry(r, h, seg), color, x, y, z, rx, ry, rz);
  }

  torus(r, t, color, x, y, z, rx = Math.PI / 2, ry = 0, rz = 0) {
    return this.add(new THREE.TorusGeometry(r, t, 10, 24), color, x, y, z, rx, ry, rz);
  }

  build() {
    const g = mergeGeometries(this.parts, false);
    g.computeBoundingSphere();
    this.parts = [];
    return g;
  }
}

function shape(points, depth, bevel = 0.04) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 12 });
}

export function starShape(r, depth) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const q = i % 2 ? r * 0.46 : r;
    pts.push([Math.cos(a) * q, Math.sin(a) * q]);
  }
  return shape(pts, depth);
}

function gearGeo(r, teeth, depth) {
  const pts = [];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    for (const [f, q] of [[0, 0.86], [0.18, 1], [0.48, 1], [0.66, 0.86]]) {
      pts.push([Math.cos(a + step * f) * r * q, Math.sin(a + step * f) * r * q]);
    }
  }
  return shape(pts, depth);
}

const WOOD = '#d8ab72';
const DARK = '#8a5f3c';
const CREAM = '#f4e8cc';

const MAKERS = {
  blocks(b, p, rng) {
    let y = 0;
    const n = rng.int(2, 4);
    for (let i = 0; i < n; i++) {
      const s = 1.5 - i * 0.14;
      const col = rng.pick(p);
      const turn = rng.range(-0.35, 0.35);
      b.box(s, s, s, col, rng.range(-0.1, 0.1), y + s / 2, 0, 0, turn, 0, 0.14);
      // a painted medallion on the faces we can see
      const mark = rng.pick(p.filter((c) => c !== col));
      const kind = rng.int(0, 2);
      for (const a of [0, Math.PI / 2, -Math.PI / 2]) {
        const nx = Math.sin(turn + a);
        const nz = Math.cos(turn + a);
        const at = [nx * (s / 2 + 0.01), y + s / 2, nz * (s / 2 + 0.01)];
        b.cyl(s * 0.31, s * 0.31, 0.04, CREAM, at[0], at[1], at[2], Math.PI / 2, 0, -(turn + a), 24);
        if (kind === 0) b.cyl(s * 0.17, s * 0.17, 0.08, mark, at[0], at[1], at[2], Math.PI / 2, 0, -(turn + a), 20);
        else if (kind === 1) b.cyl(s * 0.21, s * 0.21, 0.08, mark, at[0], at[1], at[2], Math.PI / 2, 0, -(turn + a), 3);
        else b.cyl(s * 0.2, s * 0.2, 0.08, mark, at[0], at[1], at[2], Math.PI / 2, 0, -(turn + a), 4);
      }
      y += s;
    }
  },
  rings(b, p) {
    b.cyl(1.15, 1.25, 0.3, WOOD, 0, 0.15, 0);
    b.cyl(0.13, 0.13, 3.2, WOOD, 0, 1.7, 0);
    for (let i = 0; i < 5; i++) b.torus(0.92 - i * 0.12, 0.25, p[i % p.length], 0, 0.55 + i * 0.46, 0);
    b.ball(0.33, p[1], 0, 3.35, 0);
  },
  ball(b, p) {
    b.ball(1.1, p[0], 0, 1.1, 0);
    b.torus(1.08, 0.09, CREAM, 0, 1.1, 0);
    b.torus(1.08, 0.09, p[1], 0, 1.1, 0, 0, 0, 0);
  },
  house(b, p, rng) {
    b.box(1.8, 1.5, 1.5, CREAM, 0, 0.75, 0);
    b.add(new THREE.CylinderGeometry(1.2, 1.2, 1.75, 3), p[0], 0, 1.98, 0, 0, 0, Math.PI / 2, 0.82, 1, 1);
    b.box(0.45, 0.75, 0.1, p[2], 0, 0.38, 0.76);
    for (const x of [-0.55, 0.55]) b.box(0.36, 0.36, 0.1, p[3], x, 0.95, 0.76);
    b.box(0.28, 0.6, 0.28, p[rng.int(1, 3)], 0.5, 2.2, 0);
  },
  coneTree(b, p, rng) {
    b.cyl(0.2, 0.25, 0.9, DARK, 0, 0.45, 0);
    const col = rng.pick(['#4f8a52', '#6fa15a', '#37705a', p[4] || '#4f8a52']);
    b.cone(1.05, 2.5, col, 0, 2.1, 0, 24);
    b.cyl(0.55, 0.55, 0.06, WOOD, 0, 0.03, 0);
  },
  ballTree(b, p, rng) {
    b.cyl(0.17, 0.22, 1.5, DARK, 0, 0.75, 0);
    b.ball(0.95, rng.pick(['#5d9750', '#83ab4e', '#e0964a', '#4a8a63']), 0, 2.2, 0);
    for (let i = 0; i < 5; i++) b.ball(0.13, p[1], Math.cos(i * 2.4) * 0.86, 2.0 + (i % 3) * 0.28, Math.sin(i * 2.4) * 0.86);
  },
  mushroom(b, p) {
    b.cyl(0.36, 0.5, 1.4, CREAM, 0, 0.7, 0);
    b.add(new THREE.SphereGeometry(1.15, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), p[1], 0, 1.3, 0, 0, 0, 0, 1, 0.85, 1);
    b.cyl(1.14, 1.14, 0.08, CREAM, 0, 1.3, 0);
    for (let i = 0; i < 6; i++) b.ball(0.17, CREAM, Math.cos(i * 1.05) * 0.78, 1.93, Math.sin(i * 1.05) * 0.78, 1, 0.5, 1);
  },
  flower(b, p, rng) {
    b.cyl(0.09, 0.09, 2.2, '#4f8a4a', 0, 1.1, 0);
    const col = rng.pick([p[1], p[2], p[3], CREAM]);
    for (let i = 0; i < 6; i++) b.ball(0.42, col, Math.cos(i * 1.047) * 0.52, 2.25, Math.sin(i * 1.047) * 0.52, 1, 0.32, 1);
    b.ball(0.3, p[2], 0, 2.34, 0, 1, 0.6, 1);
    b.ball(0.45, '#4f8a4a', 0.45, 0.7, 0, 1, 0.2, 0.55);
  },
  drum(b, p, rng) {
    const col = rng.pick([p[0], p[3], p[4]]);
    b.cyl(1.2, 1.2, 1.3, col, 0, 0.75, 0, 0, 0, 0, 32);
    b.cyl(1.18, 1.18, 0.08, CREAM, 0, 1.45, 0, 0, 0, 0, 32);
    b.torus(1.2, 0.11, p[1], 0, 1.4, 0);
    b.torus(1.2, 0.11, p[1], 0, 0.11, 0);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      b.cyl(0.035, 0.035, 1.45, CREAM, Math.cos(a) * 1.23, 0.75, Math.sin(a) * 1.23, Math.sin(a) * (i % 2 ? 0.34 : -0.34), 0, -Math.cos(a) * (i % 2 ? 0.34 : -0.34), 6);
    }
    b.cyl(0.07, 0.07, 1.8, WOOD, 0.3, 1.62, 0.2, 0, 0, 1.45);
    b.ball(0.2, p[0], 1.2, 1.7, 0.2);
  },
  xylo(b, p) {
    for (const z of [-0.45, 0.45]) b.box(4, 0.3, 0.2, WOOD, 0, 0.6, z * 1.2, 0, z * -0.14, 0);
    for (let i = 0; i < 7; i++) {
      const col = ['#d9574a', '#e78a3c', '#eec143', '#7cab57', '#3f9c95', '#4a78b5', '#7a5a9c'][i];
      b.box(0.42, 0.18, 2.1 - i * 0.16, col, -1.65 + i * 0.55, 0.85, 0);
    }
    for (const x of [-1.8, 1.8]) for (const z of [-0.5, 0.5]) b.ball(0.22, p[0], x, 0.3, z);
  },
  horn(b, p) {
    b.cyl(0.9, 0.18, 2.2, '#d6a445', 0, 1.7, 0, 0, 0, -0.7, 24);
    b.torus(0.9, 0.08, '#e9bd5c', 0.7, 2.55, 0, Math.PI / 2, 0.7, 0);
    b.cyl(0.14, 0.14, 1.0, '#d6a445', -0.75, 0.8, 0);
    b.cyl(0.6, 0.7, 0.3, p[0], -0.75, 0.15, 0);
  },
  loco(b, p, rng) {
    const col = rng.pick([p[0], p[1], p[3]]);
    b.box(2.6, 0.45, 1.3, p[4], 0, 0.55, 0);
    b.cyl(0.58, 0.58, 1.7, col, 0.45, 1.3, 0, 0, 0, Math.PI / 2);
    b.box(1.0, 1.5, 1.25, col, -0.85, 1.5, 0);
    b.box(1.2, 0.18, 1.45, p[2], -0.85, 2.33, 0);
    b.cyl(0.3, 0.18, 0.75, p[4], 0.95, 2.1, 0);
    b.cyl(0.6, 0.6, 0.16, p[2], 1.33, 1.3, 0, 0, 0, Math.PI / 2);
    for (const x of [-0.85, 0.15, 0.95]) for (const z of [-0.72, 0.72]) {
      b.cyl(0.42, 0.42, 0.2, DARK, x, 0.42, z, Math.PI / 2, 0, 0, 20);
      b.cyl(0.14, 0.14, 0.26, CREAM, x, 0.42, z, Math.PI / 2, 0, 0, 10);
    }
  },
  signal(b, p) {
    b.cyl(0.13, 0.16, 3.4, CREAM, 0, 1.7, 0);
    b.box(0.6, 1.3, 0.4, p[4], 0, 3.5, 0);
    b.ball(0.2, '#e0544a', 0, 3.8, 0.22);
    b.ball(0.2, '#6fbf6a', 0, 3.25, 0.22);
    b.cyl(0.6, 0.7, 0.3, p[1], 0, 0.15, 0);
  },
  tunnelHill(b, p) {
    b.add(new THREE.SphereGeometry(1.9, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), '#7f9f5c', 0, 0, 0, 0, 0, 0, 1.3, 1, 1);
    b.cyl(0.85, 0.85, 0.3, DARK, 0, 0.3, 1.7, Math.PI / 2, 0, 0, 24);
    b.torus(0.92, 0.16, p[0], 0, 0.3, 1.85, 0, 0, 0);
  },
  gear(b, p, rng) {
    const col = rng.pick([p[0], '#b5843a', p[1], p[2]]);
    const r = rng.range(1.3, 1.9);
    b.add(gearGeo(r, 14, 0.3), col, 0, r + 0.2, -0.15);
    b.cyl(r * 0.45, r * 0.45, 0.42, p[3], 0, r + 0.2, 0, Math.PI / 2, 0, 0, 24);
    b.cyl(0.18, 0.18, 0.7, DARK, 0, r + 0.2, 0, Math.PI / 2);
    for (let i = 0; i < 4; i++) b.box(0.18, r * 1.3, 0.12, DARK, 0, r + 0.2, 0.2, 0, 0, (i * Math.PI) / 4);
    b.box(0.3, r * 1.1, 0.3, WOOD, 0, r * 0.45, -0.4);
  },
  clock(b, p) {
    b.box(1.4, 2.6, 0.8, p[1], 0, 1.3, -0.2, 0, 0, 0, 0.15);
    b.cyl(1.15, 1.15, 0.45, p[0], 0, 3.3, 0, Math.PI / 2, 0, 0, 36);
    b.cyl(0.95, 0.95, 0.5, CREAM, 0, 3.3, 0.02, Math.PI / 2, 0, 0, 36);
    for (let i = 0; i < 12; i++) b.box(0.07, 0.17, 0.05, DARK, Math.sin(i * 0.5236) * 0.78, 3.3 + Math.cos(i * 0.5236) * 0.78, 0.29, 0, 0, -i * 0.5236, 0.02);
    b.box(0.09, 0.6, 0.06, DARK, 0.14, 3.5, 0.32, 0, 0, -0.6, 0.02);
    b.box(0.07, 0.8, 0.06, p[1], -0.24, 3.46, 0.34, 0, 0, 0.9, 0.02);
    b.cone(0.3, 0.6, p[0], 0, 4.7, 0, 12);
  },
  duck(b, p, rng) {
    const col = rng.chance(0.75) ? '#f7c53f' : p[1];
    b.ball(1.0, col, 0, 0.8, 0, 1.25, 0.82, 0.95);
    b.ball(0.62, col, 0.75, 1.82, 0);
    b.cone(0.25, 0.55, '#ee8340', 1.45, 1.75, 0, 14, 0, 0, -Math.PI / 2);
    b.cone(0.5, 0.9, col, -1.25, 1.15, 0, 12, 0, 0, 0.95);
    for (const z of [-0.5, 0.5]) b.ball(0.09, '#2a2a33', 1.17, 1.98, z * 0.78);
    for (const z of [-0.86, 0.86]) b.ball(0.5, col, -0.15, 0.92, z, 1.2, 0.6, 0.3);
  },
  boat(b, p, rng) {
    const col = rng.pick([p[3], p[4], p[0]]);
    b.box(2.8, 0.55, 1.2, col, 0, 0.4, 0, 0, 0, 0, 0.26);
    b.box(2.4, 0.16, 0.95, CREAM, 0, 0.75, 0);
    b.cyl(0.07, 0.07, 2.4, WOOD, 0, 2.0, 0);
    b.add(shape([[0, 0], [1.35, 0], [0, 1.9]], 0.06, 0.02), CREAM, 0.1, 1.1, 0);
    b.add(shape([[0, 0], [-0.9, 0], [0, 1.4]], 0.06, 0.02), p[3], -0.1, 1.2, 0);
    b.box(0.5, 0.3, 0.06, p[2], 0.28, 3.1, 0);
  },
  cloud(b) {
    for (const [x, y, r] of [[-1.1, 0, 0.7], [-0.3, 0.35, 0.95], [0.65, 0.2, 0.82], [1.35, -0.08, 0.55], [0.1, -0.15, 0.8]]) {
      b.cyl(r, r, 0.35, '#fbfaf4', x, 1.5 + y, 0, Math.PI / 2, 0, 0, 28);
    }
    b.cyl(0.025, 0.025, 14, '#d9c6a0', -0.4, 9, 0, 0, 0, 0, 5);
  },
  kite(b, p, rng) {
    const col = rng.pick([p[1], p[2], p[3], p[4]]);
    b.add(shape([[0, 1.3], [0.9, 0.2], [0, -1.5], [-0.9, 0.2]], 0.08), col, 0, 3, 0, 0, 0, 0.25);
    b.box(0.07, 2.8, 0.05, DARK, 0.02, 2.9, 0.12, 0, 0, 0.25, 0.01);
    b.box(1.8, 0.07, 0.05, DARK, -0.05, 3.2, 0.12, 0, 0, 0.25, 0.01);
    for (let i = 0; i < 4; i++) b.cone(0.17, 0.3, p[(i + 1) % 5], 0.4 + Math.sin(i * 1.8) * 0.2, 1.2 - i * 0.45, 0, 4, 0, 0, i % 2 ? 1.57 : -1.57);
  },
  windmill(b, p) {
    b.cyl(0.5, 0.95, 3.4, CREAM, 0, 1.7, 0, 0, 0, 0, 8);
    b.cone(0.75, 0.8, p[1], 0, 3.8, 0, 8);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.6;
      b.box(0.38, 1.7, 0.08, i % 2 ? p[2] : p[3], Math.sin(a) * 1.0, 3.2 + Math.cos(a) * 1.0, 0.75, 0, 0, -a, 0.03);
    }
    b.ball(0.2, DARK, 0, 3.2, 0.8);
    b.box(0.5, 0.8, 0.2, DARK, 0, 0.4, 0.8);
  },
  pine(b, p, rng) {
    b.cyl(0.2, 0.24, 0.7, DARK, 0, 0.35, 0);
    const col = rng.pick(['#2f5f50', '#3d7263', '#8fb3c4']);
    [[1.15, 1.3, 1.25], [0.9, 1.2, 2.05], [0.62, 1.05, 2.8]].forEach(([r, h, y]) => {
      b.cone(r, h, col, 0, y, 0, 20);
      b.cone(r * 0.48, h * 0.48, '#f7f9fc', 0, y + h * 0.28, 0, 20);
    });
  },
  snowman(b, p) {
    b.ball(1.0, '#f7f9fc', 0, 0.9, 0);
    b.ball(0.7, '#f7f9fc', 0, 2.2, 0);
    b.ball(0.48, '#f7f9fc', 0, 3.1, 0);
    b.cone(0.11, 0.55, '#e8823c', 0, 3.1, 0.65, 10, Math.PI / 2);
    for (const x of [-0.17, 0.17]) b.ball(0.07, '#2a2a33', x, 3.25, 0.44);
    b.torus(0.5, 0.14, p[2], 0, 2.72, 0);
    b.cyl(0.55, 0.55, 0.1, '#33333d', 0, 3.5, 0);
    b.cyl(0.36, 0.36, 0.55, '#33333d', 0, 3.8, 0);
  },
  tower(b, p, rng) {
    const h = rng.range(2.6, 3.8);
    const col = rng.pick([p[0], p[3], '#c9b99a']);
    b.cyl(0.9, 1.0, h, col, 0, h / 2, 0, 0, 0, 0, 20);
    b.cyl(1.05, 1.05, 0.35, col, 0, h + 0.1, 0, 0, 0, 0, 20);
    for (let i = 0; i < 8; i++) b.box(0.34, 0.34, 0.3, col, Math.cos(i * 0.785) * 0.88, h + 0.45, Math.sin(i * 0.785) * 0.88, 0, -i * 0.785, 0);
    b.cone(0.82, 1.3, rng.pick([p[1], p[4]]), 0, h + 0.95, 0, 20);
    b.cyl(0.04, 0.04, 0.9, DARK, 0, h + 1.9, 0, 0, 0, 0, 6);
    b.box(0.6, 0.34, 0.05, p[2], 0.3, h + 2.15, 0, 0, 0, 0, 0.02);
    for (const y of [h * 0.35, h * 0.7]) b.box(0.26, 0.45, 0.14, DARK, 0, y, 0.93);
  },
  lantern(b, p) {
    b.cyl(0.08, 0.11, 2.6, DARK, 0, 1.3, 0);
    b.box(1.0, 0.16, 1.0, p[0], 0, 2.65, 0);
    for (const x of [-0.42, 0.42]) for (const z of [-0.42, 0.42]) b.box(0.09, 0.95, 0.09, p[0], x, 3.2, z, 0, 0, 0, 0.02);
    b.cone(0.82, 0.55, p[2], 0, 3.98, 0, 4, 0, Math.PI / 4);
  },
  moon(b) {
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const a = -Math.PI / 2 + (i / 20) * Math.PI;
      pts.push([-Math.cos(a) * 1.5, Math.sin(a) * 1.5]);
    }
    for (let i = 20; i >= 0; i--) {
      const a = -Math.PI / 2 + (i / 20) * Math.PI;
      pts.push([-Math.cos(a) * 0.65, Math.sin(a) * 1.5]);
    }
    b.add(shape(pts, 0.35, 0.08), '#f4e3a6', 0.3, 3, 0, 0, 0, -0.3);
    b.cyl(0.025, 0.025, 14, '#c9b27a', 0, 11.4, 0, 0, 0, 0, 5);
  },
  star(b) {
    b.add(starShape(1.0, 0.3), '#f4e3a6', 0, 3, 0);
    b.cyl(0.025, 0.025, 14, '#c9b27a', 0, 10.9, 0.15, 0, 0, 0, 5);
  },
};

// Three variants of each toy per place.
const cache = new Map();
export function propGeometry(name, place, paints, variant) {
  const key = `${name}|${place}|${variant}`;
  let g = cache.get(key);
  if (!g) {
    const b = new Builder();
    MAKERS[name](b, paints, makeRng(hash(name.length, name.charCodeAt(0), variant, place.length)));
    g = b.build();
    cache.set(key, g);
  }
  return g;
}

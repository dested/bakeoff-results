// Meshes for everything bolted to the playfield. Each returns a group plus a little update
// function that reads the simulation state.
import * as THREE from 'three';
import type { Compiled } from '../engine/table.ts';
import type { LampDef } from '../engine/types.ts';
import type { Game } from '../engine/game.ts';
import { lampOutline } from './art.ts';
import { chrome, cyl, glowDecal, mesh, neon, plastic, ribbon, rubber, wire } from './kit.ts';

export interface Part {
  update(g: Game, dt: number, time: number): void;
}

export interface Ctx {
  t: Compiled;
  scene: THREE.Object3D;
  p: (x: number, y: number, h?: number) => THREE.Vector3;
  /** per element "just got hit" energy, decays in the renderer: key "kind:index" */
  flash: Map<string, number>;
}

const heat = (ctx: Ctx, key: string) => ctx.flash.get(key) ?? 0;
const rot = (deg: number) => (-deg * Math.PI) / 180;

export function buildWalls(ctx: Ctx): void {
  const { t, scene, p } = ctx;
  const th = t.def.theme;
  const chromeMat = chrome(0.14);
  const railBody = new THREE.MeshStandardMaterial({ color: 0x8b93a8, metalness: 1, roughness: 0.28 });
  for (const w of t.walls) {
    const pts = w.pts.map((q) => p(q[0], q[1], 0));
    const lifted = (h: number) => pts.map((v) => new THREE.Vector3(v.x, h, v.z));
    switch (w.style) {
      case 'hidden':
        break;
      case 'cabinet':
        break; // the cabinet builds its own inner walls
      case 'rubber': {
        const m = rubber(w.color ?? 0x1c2030);
        scene.add(mesh(wire(lifted(13), w.thickness + 0.8, w.closed), m));
        for (const v of pts) scene.add(mesh(cyl(2.4, 2.4, 22, 12), chromeMat).translateX(v.x).translateZ(v.z));
        const hl = mesh(wire(lifted(18), 0.9, w.closed), neon(th.secondary, 0.8), false, false);
        scene.add(hl);
        break;
      }
      case 'guide': {
        scene.add(mesh(wire(lifted(14), w.thickness + 0.4, w.closed), chromeMat));
        for (const v of [pts[0], pts[pts.length - 1]]) scene.add(mesh(cyl(3.4, 3.4, 20, 12), chromeMat).translateX(v.x).translateZ(v.z));
        break;
      }
      case 'plastic':
      case 'rampside': {
        const color = w.color ?? th.primary;
        const h = w.style === 'rampside' ? 20 : 26;
        scene.add(mesh(ribbon(pts, Math.max(1.2, w.thickness * 0.8), h, w.closed), plastic(color, 0.38, 0.25), false, false));
        scene.add(mesh(wire(lifted(h), 1.1, w.closed), neon(color, 1.6), false, false));
        break;
      }
      default: {
        scene.add(mesh(ribbon(pts, w.thickness * 0.55, 19, w.closed), railBody));
        scene.add(mesh(wire(lifted(20), Math.max(1.5, w.thickness * 0.65), w.closed), chromeMat));
      }
    }
  }

  // posts: screw, rubber ring, lit cap
  for (const post of t.posts) {
    const g = new THREE.Group();
    g.position.copy(p(post.at[0], post.at[1]));
    g.add(mesh(cyl(post.r * 0.55, post.r * 0.7, 24, 20), chromeMat));
    const ring = mesh(new THREE.TorusGeometry(Math.max(2, post.r - 2.6), 2.8, 10, 28), rubber(post.color ?? 0x23262f));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 13;
    g.add(ring);
    const cap = mesh(cyl(post.r * 0.75, post.r * 0.85, 4, 20), plastic(post.color ?? th.primary, 0.85, 0.6), false);
    cap.position.y = 24;
    g.add(cap);
    g.add(mesh(new THREE.SphereGeometry(post.r * 0.3, 12, 8), chromeMat, false).translateY(29));
    scene.add(g);
  }
}

export function buildBumpers(ctx: Ctx, capped: Set<string>): Part[] {
  const { t, scene, p } = ctx;
  return t.bumpers.map((b, i) => {
    const r = b.r ?? 28;
    const color = new THREE.Color(b.color ?? t.def.theme.secondary);
    const g = new THREE.Group();
    g.position.copy(p(b.at[0], b.at[1]));
    g.add(mesh(cyl(r + 5, r + 6, 3), chrome(0.3)));
    const skirt = mesh(cyl(r * 0.62, r * 1.02, 7), plastic(0xffffff, 0.9, 0.05));
    skirt.position.y = 3;
    g.add(skirt);
    const bodyMat = plastic(color, 0.72, 0.5);
    const body = mesh(cyl(r * 0.6, r * 0.66, 24), bodyMat, false);
    body.position.y = 8;
    g.add(body);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      g.add(mesh(cyl(2, 2, 32, 8), chrome(0.2)).translateX(Math.cos(a) * r * 0.72).translateZ(Math.sin(a) * r * 0.72));
    }
    const ring = mesh(new THREE.TorusGeometry(r * 0.86, 2.6, 12, 48), chrome(0.1));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 24;
    g.add(ring);
    const rim = mesh(new THREE.TorusGeometry(r * 0.98, 1.4, 8, 64), neon(color, 1.5), false, false);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 4;
    g.add(rim);
    let capMat: THREE.MeshPhysicalMaterial | null = null;
    if (!capped.has(b.id)) {
      capMat = plastic(color, 0.85, 0.35);
      const cap = mesh(new THREE.SphereGeometry(r * 1.02, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
      cap.scale.y = 0.42;
      cap.position.y = 33;
      g.add(cap);
      g.add(mesh(new THREE.SphereGeometry(r * 0.2, 16, 10), neon(0xffffff, 1.4), false).translateY(33 + r * 0.42));
    }
    const pool = glowDecal(color, r * 6.2);
    g.add(pool);
    scene.add(g);
    return {
      update(_g: Game, _dt: number, time: number) {
        const h = heat(ctx, `bumper:${i}`);
        ring.position.y = 24 - Math.min(1, h) * 14;
        bodyMat.emissiveIntensity = 0.45 + h * 3.5;
        if (capMat) capMat.emissiveIntensity = 0.3 + h * 2.2;
        (pool.material as THREE.MeshBasicMaterial).opacity = 0.16 + h * 0.75 + Math.sin(time * 2 + i * 2) * 0.03;
        rim.scale.setScalar(1 + h * 0.12);
      },
    };
  });
}

export function buildFlippers(ctx: Ctx): Part[] {
  const { t, scene, p } = ctx;
  return t.flippers.map((f, i) => {
    const g = new THREE.Group();
    g.position.copy(p(f.px, f.py));
    const L = f.len;
    const outline = (r1: number, r2: number) => {
      const s = new THREE.Shape();
      const a = Math.acos((r1 - r2) / L);
      s.absarc(0, 0, r1, a, Math.PI * 2 - a, false);
      s.absarc(L, 0, r2, -a, a, false);
      s.closePath();
      return s;
    };
    const color = new THREE.Color(f.color ?? t.def.theme.secondary);
    const bodyGeo = new THREE.ExtrudeGeometry(outline(f.r1 - 2.6, f.r2 - 2.6), {
      depth: 17,
      bevelEnabled: true,
      bevelThickness: 2,
      bevelSize: 1.6,
      bevelSegments: 3,
      curveSegments: 24,
    });
    bodyGeo.rotateX(Math.PI / 2).translate(0, 23, 0);
    g.add(mesh(bodyGeo, new THREE.MeshPhysicalMaterial({ color: 0xf2f6ff, roughness: 0.25, clearcoat: 1 })));
    const pts = outline(f.r1 - 1.8, f.r2 - 1.8)
      .getPoints(24)
      .map((q) => new THREE.Vector3(q.x, 13, q.y));
    const bandMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.45, roughness: 0.5 });
    g.add(mesh(wire(pts, 3.1, true), bandMat));
    g.add(mesh(cyl(5.5, 5.5, 29, 24), chrome(0.12)));
    g.add(mesh(cyl(2.4, 2.4, 31, 6), rubber()));
    const stripe = mesh(new THREE.BoxGeometry(L * 0.62, 0.8, 2.4), neon(color, 1.4), false);
    stripe.position.set(L * 0.5, 25.4, 0);
    g.add(stripe);
    scene.add(g);
    return {
      update(game: Game) {
        g.rotation.y = -game.world.flippers[i].a;
      },
    };
  });
}

export function buildSlings(ctx: Ctx): Part[] {
  const { t, scene, p } = ctx;
  return t.slings.map((s, i) => {
    const color = new THREE.Color(s.color ?? t.def.theme.primary);
    const [a, b, c] = s.points;
    const shape = new THREE.Shape([a, b, c].map((q) => new THREE.Vector2(q[0] - t.w / 2, q[1] - t.h / 2)));
    const top = new THREE.ExtrudeGeometry(shape, { depth: 3, bevelEnabled: true, bevelSize: 2.5, bevelThickness: 1, bevelSegments: 2 });
    top.rotateX(Math.PI / 2).translate(0, 29, 0);
    const topMat = plastic(color, 0.6, 0.3);
    scene.add(mesh(top, topMat, true, false));
    const edge = [a, b, c].map((q) => p(q[0], q[1], 30));
    scene.add(mesh(wire(edge, 1.1, true), neon(color, 1.4), false, false));
    for (const q of [a, b, c]) {
      scene.add(mesh(cyl(3, 3, 32, 12), chrome(0.15)).translateX(q[0] - t.w / 2).translateZ(q[1] - t.h / 2));
      scene.add(mesh(new THREE.SphereGeometry(3.6, 12, 8), chrome(0.1)).translateX(q[0] - t.w / 2).translateZ(q[1] - t.h / 2).translateY(33));
    }
    // rubber: the two passive sides, then the kicking face which can bulge
    const rm = rubber(0x2a2e3c);
    scene.add(mesh(wire([p(b[0], b[1], 13), p(c[0], c[1], 13), p(a[0], a[1], 13)], 3.4), rm));
    // outward normal of the face
    let nx = b[1] - a[1];
    let ny = -(b[0] - a[0]);
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    if (nx * (c[0] - a[0]) + ny * (c[1] - a[1]) > 0) {
      nx = -nx;
      ny = -ny;
    }
    const half = (from: [number, number]) => {
      const m = mesh(new THREE.CylinderGeometry(3.6, 3.6, 1, 10), rm);
      scene.add(m);
      return (mid: THREE.Vector3) => {
        const s0 = p(from[0], from[1], 13);
        const d = mid.clone().sub(s0);
        m.scale.y = d.length();
        m.position.copy(s0).addScaledVector(d, 0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      };
    };
    const h1 = half(a);
    const h2 = half(b);
    const pool = glowDecal(color, 120);
    pool.position.copy(p((a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, 0.6));
    scene.add(pool);
    return {
      update() {
        const h = heat(ctx, `sling:${i}`);
        const k = h > 0.4 ? (h - 0.4) * 14 : 0;
        const mid = p((a[0] + b[0]) / 2 + nx * k, (a[1] + b[1]) / 2 + ny * k, 13);
        h1(mid);
        h2(mid);
        topMat.emissiveIntensity = 0.28 + h * 2.6;
        (pool.material as THREE.MeshBasicMaterial).opacity = 0.1 + h * 0.8;
      },
    };
  });
}

export function buildTargets(ctx: Ctx): Part[] {
  const { t, scene, p } = ctx;
  const parts: Part[] = [];
  const make = (at: [number, number], angle: number, width: number, color: string) => {
    const g = new THREE.Group();
    g.position.copy(p(at[0], at[1]));
    g.rotation.y = rot(angle);
    const face = plastic(color, 1, 0.3);
    g.add(mesh(new THREE.BoxGeometry(width - 2, 24, 7).translate(0, 13, 0), face));
    g.add(mesh(new THREE.BoxGeometry(width - 9, 6, 8.4).translate(0, 17, 0), neon(0xffffff, 0.9), false));
    const pool = glowDecal(color, 62);
    g.add(pool);
    scene.add(g);
    return { g, face, pool };
  };
  t.targets.forEach((e, i) => {
    const m = make(e.at, e.angle, e.width ?? 28, e.color ?? t.def.theme.accent);
    parts.push({
      update(game: Game) {
        const h = heat(ctx, `target:${i}`);
        const on = game.lit[e.id];
        m.face.emissiveIntensity = (on ? 1.5 : 0.25) + h * 3;
        (m.pool.material as THREE.MeshBasicMaterial).opacity = (on ? 0.45 : 0.05) + h * 0.7;
      },
    });
  });
  t.drops.forEach((e, i) => {
    const m = make(e.at, e.angle, e.width ?? 28, e.color ?? t.def.theme.accent);
    let y = 0;
    parts.push({
      update(game: Game, dt: number) {
        const down = game.world.dropDown[i];
        y += ((down ? -24.5 : 0) - y) * Math.min(1, dt * (down ? 28 : 12));
        m.g.position.y = y;
        m.face.emissiveIntensity = 0.45 + heat(ctx, `drop:${i}`) * 3;
        (m.pool.material as THREE.MeshBasicMaterial).opacity = down ? 0.35 : 0.08;
      },
    });
  });
  return parts;
}

export function buildSwitches(ctx: Ctx): Part[] {
  const { t, scene, p } = ctx;
  const parts: Part[] = [];
  t.rollovers.forEach((r, i) => {
    const color = r.color ?? t.def.theme.primary;
    const g = new THREE.Group();
    g.position.copy(p(r.at[0], r.at[1]));
    const arc = mesh(new THREE.TorusGeometry(11, 1.1, 8, 24, Math.PI), chrome(0.2));
    arc.rotation.y = Math.PI / 2;
    arc.scale.y = 0.55;
    g.add(arc);
    const lamp = mesh(new THREE.CircleGeometry(8, 24).rotateX(-Math.PI / 2), neon(color, 2.2), false, false);
    lamp.position.set(0, 0.7, 23);
    g.add(lamp);
    const pool = glowDecal(color, 64);
    pool.position.set(0, 0.8, 23);
    g.add(pool);
    scene.add(g);
    parts.push({
      update(game: Game, _dt: number, time: number) {
        const on = game.lit[r.id] || (game.skill === i && Math.sin(time * 16) > 0);
        lamp.visible = !!on;
        (pool.material as THREE.MeshBasicMaterial).opacity = (on ? 0.65 : 0) + heat(ctx, `rollover:${i}`) * 0.8;
      },
    });
  });

  t.spinners.forEach((s, i) => {
    const color = s.color ?? t.def.theme.primary;
    const w = s.width ?? 40;
    const g = new THREE.Group();
    g.position.copy(p(s.at[0], s.at[1]));
    g.rotation.y = rot(s.angle);
    for (const side of [-1, 1]) g.add(mesh(cyl(2, 2.4, 36, 10), chrome()).translateX((side * w) / 2));
    g.add(mesh(new THREE.CylinderGeometry(1.2, 1.2, w, 8).rotateZ(Math.PI / 2).translate(0, 33, 0), chrome()));
    const vane = new THREE.Group();
    vane.position.y = 33;
    const plate = mesh(new THREE.BoxGeometry(w - 9, 22, 1.6).translate(0, -10, 0), plastic(color, 1, 0.5));
    const band = mesh(new THREE.BoxGeometry(w - 12, 4, 2.2).translate(0, -10, 0), neon(0xffffff, 1.2), false);
    vane.add(plate, band);
    g.add(vane);
    scene.add(g);
    parts.push({
      update(game: Game) {
        vane.rotation.x = game.world.spinPhi[i];
      },
    });
  });

  t.saucers.forEach((s, i) => {
    const color = s.color ?? t.def.theme.secondary;
    const r = s.r ?? 17;
    const g = new THREE.Group();
    g.position.copy(p(s.at[0], s.at[1]));
    const cup = mesh(new THREE.TorusGeometry(r + 2, 3, 12, 48), chrome(0.12));
    cup.rotation.x = Math.PI / 2;
    cup.position.y = 1.5;
    g.add(cup);
    const ringMat = neon(color, 1.4);
    const ring = mesh(new THREE.TorusGeometry(r + 8, 1.3, 8, 64), ringMat, false, false);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.5;
    g.add(ring);
    const pool = glowDecal(color, r * 7);
    g.add(pool);
    scene.add(g);
    const base = new THREE.Color(color);
    parts.push({
      update(game: Game, _dt: number, time: number) {
        const held = game.world.balls.some((b) => b.mode === 2 && b.holder === i);
        const h = heat(ctx, `saucer:${i}`);
        const pulse = 0.5 + 0.5 * Math.sin(time * (held ? 22 : 3));
        ringMat.color.copy(base).multiplyScalar(0.8 + pulse * (held ? 3 : 0.9) + h * 3);
        (pool.material as THREE.MeshBasicMaterial).opacity = 0.14 + pulse * (held ? 0.6 : 0.1) + h * 0.6;
      },
    });
  });

  t.gates.forEach((e) => {
    scene.add(mesh(wire([p(e.a[0], e.a[1], 4), p(e.a[0], e.a[1], 20), p(e.b[0], e.b[1], 20), p(e.b[0], e.b[1], 4)], 1.2), chrome(0.2)));
  });

  t.kickbacks.forEach((k) => {
    const g = new THREE.Group();
    g.position.copy(p(k.at[0], k.at[1] + 20));
    g.add(mesh(new THREE.BoxGeometry(22, 14, 10).translate(0, 8, 0), chrome(0.3)));
    g.add(mesh(cyl(6, 6, 16, 12).rotateX(-Math.PI / 2), chrome(0.1)).translateY(12).translateZ(-4));
    scene.add(g);
  });
  return parts;
}

export function buildRamps(ctx: Ctx): Part[] {
  const { t, scene, p } = ctx;
  return t.rails.map((r, ri) => {
    const def = r.def;
    const color = new THREE.Color(def.color ?? t.def.theme.primary);
    const w = (def.width ?? 46) - 4;
    const split = Math.floor((r.n - 1) * (def.wireFrom ?? 0.5));
    const at = (i: number, side: number, lift: number) => {
      const l = Math.hypot(r.tx[i], r.ty[i]) || 1;
      return p(r.x[i] - (r.ty[i] / l) * side, r.y[i] + (r.tx[i] / l) * side, Math.max(0.6, r.z[i] + lift));
    };
    const range = (a: number, b: number, step = 2) => {
      const out: number[] = [];
      for (let i = a; i < b; i += step) out.push(i);
      out.push(b);
      return out;
    };
    // plastic floor
    const pos: number[] = [];
    const idx: number[] = [];
    range(0, split).forEach((i, k) => {
      const a = at(i, w / 2, 0);
      const b = at(i, -w / 2, 0);
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
      if (k > 0) {
        const n = (k - 1) * 2;
        idx.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
      }
    });
    const floor = new THREE.BufferGeometry();
    floor.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    floor.setIndex(idx);
    floor.computeVertexNormals();
    const floorMat = plastic(color, 0.2, 0.18);
    scene.add(mesh(floor, floorMat, false, false));
    const sideMat = plastic(color, 0.26, 0.2);
    const edgeMat = neon(color, 1.3);
    for (const s of [-1, 1]) {
      const base = range(0, split).map((i) => at(i, (s * w) / 2, 0));
      scene.add(mesh(ribbon(base, 0.7, 13), sideMat, false, false));
      scene.add(
        mesh(
          wire(
            base.map((v) => v.clone().setY(v.y + 13.5)),
            1.15,
          ),
          edgeMat,
          false,
          false,
        ),
      );
    }
    // the steel ramp flap at the mouth
    scene.add(mesh(wire([at(0, w / 2 + 2, 2), at(0, -w / 2 - 2, 2)], 1.8), chrome(0.1)));
    // wireform: two runners under the ball, one guard rail each side
    const steel = chrome(0.08, 0xeaf0ff);
    for (const s of [-1, 1]) {
      scene.add(mesh(wire(range(split, r.n - 1, 3).map((i) => at(i, s * 10, 3.6)), 2.1), steel));
      scene.add(mesh(wire(range(split, r.n - 1, 3).map((i) => at(i, s * 17.5, 22)), 1.7), steel));
    }
    for (let i = split; i < r.n; i += Math.round(70 / r.ds)) {
      const hoop: THREE.Vector3[] = [];
      for (let k = 0; k <= 10; k++) {
        const a = Math.PI + (k / 10) * Math.PI;
        const v = at(i, Math.cos(a) * 17.5, 22 + Math.sin(a) * 21);
        hoop.push(v);
      }
      scene.add(mesh(wire(hoop, 1.3), steel));
    }
    // supports
    for (let i = Math.round(60 / r.ds); i < r.n - 4; i += Math.round(150 / r.ds)) {
      if (r.z[i] < 26) continue;
      for (const s of [-1, 1]) {
        const v = at(i, s * (w / 2 + 1), 0);
        scene.add(mesh(cyl(1.5, 1.5, Math.max(1, v.y), 8), chrome(0.3)).translateX(v.x).translateZ(v.z));
      }
    }
    // chasing lights along the plastic section (one instanced draw)
    const spots: THREE.Vector3[] = [];
    for (let i = 6; i < split; i += Math.round(26 / r.ds)) for (const s of [-1, 1]) spots.push(at(i, s * (w / 2 + 2.5), 15));
    const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(2.1, 8, 6), new THREE.MeshBasicMaterial(), spots.length);
    const m4 = new THREE.Matrix4();
    spots.forEach((v, k) => {
      beads.setMatrixAt(k, m4.makeTranslation(v.x, v.y, v.z));
      beads.setColorAt(k, color);
    });
    beads.userData.keep = true;
    scene.add(beads);
    const tmp = new THREE.Color();
    return {
      update(_g: Game, _dt: number, time: number) {
        const h = heat(ctx, `ramp:${ri}`);
        floorMat.emissiveIntensity = 0.16 + h * 1.6;
        for (let k = 0; k < spots.length; k++) {
          const wave = Math.max(0, Math.sin(time * (h > 0.05 ? 18 : 3.5) - (k >> 1) * 0.9));
          beads.setColorAt(k, tmp.copy(color).multiplyScalar(0.25 + wave * wave * (1.2 + h * 5)));
        }
        beads.instanceColor!.needsUpdate = true;
      },
    };
  });
}

export function buildLamps(ctx: Ctx, show: (l: LampDef, time: number) => number): Part[] {
  const { t, scene, p } = ctx;
  return (t.def.lamps ?? []).map((l, li) => {
    const color = new THREE.Color(l.color ?? t.def.theme.primary);
    const r = (l.size ?? 14) - 1.6;
    const shape = new THREE.Shape(lampOutline(l.shape, r).map((q) => new THREE.Vector2(q[0], q[1])));
    const geo = new THREE.ShapeGeometry(shape).rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(p(l.at[0], l.at[1], 0.45));
    m.rotation.y = rot(l.angle ?? 0);
    scene.add(m);
    const pool = glowDecal(color, r * 6, 0.65);
    pool.position.copy(p(l.at[0], l.at[1], 0.65));
    scene.add(pool);
    let cur = 0;
    return {
      update(game: Game, dt: number, time: number) {
        let on = 0;
        const st = game.lamps[l.id] ?? 0;
        if (st === 1) on = 1;
        else if (st === 2) on = Math.sin(time * 9 + li) > -0.1 ? 1 : 0.06;
        // lamps the rules do not mention light themselves from game state
        const mm = /^x([2-6])$/.exec(l.id);
        if (mm) on = game.multiplier >= Number(mm[1]) ? 1 : 0;
        if (l.id === 'shootAgain') on = game.extraBalls > 0 ? 1 : game.ballSaveT > 0 ? (Math.sin(time * (game.ballSaveT < 3 ? 22 : 9)) > 0 ? 1 : 0.1) : 0;
        if (l.id === 'kickLamp' && game.world.kickbackOn.some(Boolean)) on = 1;
        on = Math.max(on, show(l, time));
        cur += (on - cur) * Math.min(1, dt * 25);
        mat.opacity = Math.min(1, cur) * 0.88;
        mat.color.copy(color).multiplyScalar(0.9 + cur * 0.75);
        (pool.material as THREE.MeshBasicMaterial).opacity = cur * 0.42;
      },
    };
  });
}

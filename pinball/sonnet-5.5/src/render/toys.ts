// Sculptural set dressing, placed by the table's "toys" list.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ToyDef } from '../engine/types.ts';
import type { Ctx, Part } from './parts.ts';
import { chrome, cyl, glowDecal, mesh, neon, plastic, wire } from './kit.ts';

/** merge a group's meshes that share a material: one draw call instead of dozens */
function flatten(group: THREE.Group) {
  const by = new Map<THREE.Material, THREE.Mesh[]>();
  for (const c of [...group.children]) {
    const m = c as THREE.Mesh;
    if (!m.isMesh) continue;
    const mat = m.material as THREE.Material & { color?: THREE.Color };
    const key = mat.type === 'MeshBasicMaterial' ? [...by.keys()].find((k) => k.type === mat.type && (k as THREE.MeshBasicMaterial).color.equals(mat.color!)) ?? mat : mat;
    by.set(key, [...(by.get(key) ?? []), m]);
  }
  for (const [mat, list] of by) {
    if (list.length < 2) continue;
    const geos = list.map((m) => {
      m.updateMatrix();
      const geo = m.geometry.clone().applyMatrix4(m.matrix);
      return geo.index ? geo.toNonIndexed() : geo;
    });
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    for (const m of list) group.remove(m);
    group.add(mesh(merged, mat, list[0].castShadow));
  }
}

/** translucent membrane that glows at grazing angles */
function membrane(color: THREE.Color, boost: { value: number }) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { color: { value: color }, boost, time: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float time; varying vec3 n; varying vec3 v; varying vec3 lp;
      void main(){
        vec3 q = position;
        float rim = 1.0 - clamp(normal.y, 0.0, 1.0);
        q.xz *= 1.0 + 0.07 * sin(time * 2.6) * rim;
        lp = q;
        vec4 mv = modelViewMatrix * vec4(q, 1.0);
        n = normalize(normalMatrix * normal); v = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color; uniform float boost; varying vec3 n; varying vec3 v; varying vec3 lp;
      void main(){
        float f = pow(1.0 - abs(dot(normalize(n), normalize(v))), 1.7);
        float ribs = 0.5 + 0.5 * sin(atan(lp.z, lp.x) * 14.0);
        float a = f * 0.95 + 0.1 + ribs * 0.09 + boost * 0.35;
        gl_FragColor = vec4(color * (0.75 + boost * 2.2 + f * 0.6), a);
      }`,
  });
}

function hitKey(ctx: Ctx, id: string | undefined): string | null {
  if (!id) return null;
  const t = ctx.t;
  const lists: [string, { id: string }[]][] = [
    ['bumper', t.bumpers],
    ['sling', t.slings],
    ['target', t.targets],
    ['drop', t.drops],
    ['saucer', t.saucers],
    ['spinner', t.spinners],
    ['rollover', t.rollovers],
  ];
  for (const [kind, list] of lists) {
    const i = list.findIndex((e) => e.id === id);
    if (i >= 0) return `${kind}:${i}`;
  }
  const r = t.rails.findIndex((e) => e.def.id === id);
  return r >= 0 ? `ramp:${r}` : null;
}

export function buildToys(ctx: Ctx): Part[] {
  return (ctx.t.def.toys ?? []).filter((d) => (d.scale ?? 1) > 0).map((d, i) => buildToy(ctx, d, i));
}

function buildToy(ctx: Ctx, d: ToyDef, index: number): Part {
  const { scene, p } = ctx;
  const g = new THREE.Group();
  const base = p(d.at[0], d.at[1], d.z ?? 0);
  g.position.copy(base);
  const s = d.scale ?? 1;
  g.scale.setScalar(s);
  scene.add(g);
  const color = new THREE.Color(d.color ?? ctx.t.def.theme.primary);
  const color2 = new THREE.Color(d.color2 ?? ctx.t.def.theme.secondary);
  const key = hitKey(ctx, d.linkedTo);
  const boost = { value: 0 };
  let anim: (time: number, h: number) => void = () => {};

  switch (d.kind) {
    case 'jellyfish': {
      const bellMat = membrane(color, boost);
      const bell = new THREE.Mesh(new THREE.SphereGeometry(30, 48, 20, 0, Math.PI * 2, 0, Math.PI * 0.55), bellMat);
      bell.scale.y = 0.72;
      bell.renderOrder = 5;
      g.add(bell);
      const inner = new THREE.Mesh(new THREE.SphereGeometry(17, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), membrane(color2, boost));
      inner.scale.y = 0.7;
      inner.position.y = 1;
      g.add(inner);
      const core = mesh(new THREE.SphereGeometry(6, 20, 14), neon(color, 2.4), false, false);
      core.position.y = 8;
      g.add(core);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const organ = mesh(new THREE.TorusGeometry(4.6, 1.2, 8, 20), neon(color2, 1.8), false, false);
        organ.rotation.x = Math.PI / 2;
        organ.position.set(Math.cos(a) * 8, 14, Math.sin(a) * 8);
        g.add(organ);
      }
      const tMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
      const tentacles: THREE.Mesh[] = [];
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        const pts = [0, 1, 2, 3].map(
          (j) => new THREE.Vector3(Math.cos(a) * (28 - j * 1.2), -j * 7.5, Math.sin(a) * (28 - j * 1.2)),
        );
        const m = new THREE.Mesh(wire(pts, 0.75), tMat);
        tentacles.push(m);
        g.add(m);
      }
      anim = (time, h) => {
        bellMat.uniforms.time.value = time + index;
        (inner.material as THREE.ShaderMaterial).uniforms.time.value = time + index + 1;
        tentacles.forEach((m, k) => {
          m.rotation.y = Math.sin(time * 1.6 + k + index) * 0.09;
          m.scale.y = 1 + Math.sin(time * 2.6 + k * 0.7) * 0.12;
        });
        const squash = 1 + h * 0.28;
        g.scale.set(s * squash, s * (1 - h * 0.12), s * squash);
        (core.material as THREE.MeshBasicMaterial).color.copy(color).multiplyScalar(1.6 + h * 6);
      };
      break;
    }
    case 'kraken': {
      const skin = new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 1, emissive: color, emissiveIntensity: 0.22 });
      const head = mesh(new THREE.SphereGeometry(62, 48, 32), skin);
      head.scale.set(1, 1.25, 0.8);
      head.position.y = 40;
      g.add(head);
      const eyes: THREE.Mesh[] = [];
      for (const side of [-1, 1]) {
        const eye = mesh(new THREE.SphereGeometry(15, 24, 16), neon('#ffcf4a', 1.8), false, false);
        eye.scale.set(1, 0.62, 0.5);
        eye.position.set(side * 28, 46, 44);
        eye.rotation.z = side * 0.3;
        const pupil = mesh(new THREE.SphereGeometry(5, 12, 10), new THREE.MeshBasicMaterial({ color: 0x05010a }), false, false);
        pupil.scale.set(0.5, 1.5, 1);
        pupil.position.z = 14;
        eye.add(pupil);
        eyes.push(eye);
        g.add(eye);
        const brow = mesh(wire([new THREE.Vector3(side * 8, 58, 48), new THREE.Vector3(side * 30, 68, 46), new THREE.Vector3(side * 48, 64, 34)], 5), skin);
        g.add(brow);
      }
      const arms: THREE.Group[] = [];
      for (let k = 0; k < 8; k++) {
        const side = k < 4 ? -1 : 1;
        const j = k % 4;
        const arm = new THREE.Group();
        const pts: THREE.Vector3[] = [];
        for (let q = 0; q <= 14; q++) {
          const u = q / 14;
          // perched high (on top of the backbox) the arms hang down over its face
          const perched = (d.z ?? 0) > 200;
          pts.push(
            perched
              ? new THREE.Vector3(
                  side * (34 + u * (j < 2 ? 70 + j * 55 : 225 + (j - 2) * 30)) + Math.sin(u * 8 + j) * 9,
                  26 + Math.sin(u * Math.PI) * (18 + j * 9) - u * u * (j < 2 ? 18 + j * 20 : u * (170 + (j - 2) * 80)),
                  -6 + Math.sin(Math.min(1, u * 2) * Math.PI * 0.5) * 34 - j * 3,
                )
              : new THREE.Vector3(
                  side * (30 + u * (70 + j * 42)),
                  10 + Math.sin(u * Math.PI * (1.1 + j * 0.3)) * (44 + j * 12),
                  -10 - j * 14 + u * 36 + Math.sin(u * 7 + j) * 9,
                ),
          );
        }
        for (let q = 0; q + 1 < pts.length; q++) {
          const rad = 15 * (1 - q / 15) + 1.5;
          const a = pts[q];
          const b = pts[q + 1];
          const dir = b.clone().sub(a);
          const seg = mesh(new THREE.CylinderGeometry(rad * 0.9, rad, dir.length() * 1.08, 14), skin);
          seg.position.copy(a).addScaledVector(dir, 0.5);
          seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
          arm.add(seg);
          if (q % 2 === 0) {
            const sucker = mesh(new THREE.SphereGeometry(rad * 0.3, 8, 6), neon(color2, 1.3), false, false);
            sucker.position.copy(a).add(new THREE.Vector3(0, rad * 0.35, rad * 0.85));
            arm.add(sucker);
          }
        }
        flatten(arm);
        arms.push(arm);
        g.add(arm);
      }
      // warts on the mantle so it reads as skin rather than a balloon
      for (let k = 0; k < 46; k++) {
        const a = k * 2.39996;
        const h = 0.95 - (k / 46) * 0.9;
        const rr = Math.sqrt(1 - h * h);
        const wart = mesh(new THREE.SphereGeometry(2.2 + ((k * 7) % 5) * 0.9, 8, 6), k % 4 ? skin : neon(color2, 0.9), false, false);
        wart.position.set(Math.cos(a) * rr * 62, 40 + h * 62 * 1.25, Math.sin(a) * rr * 62 * 0.8);
        g.add(wart);
      }
      anim = (time, h) => {
        arms.forEach((a, k) => {
          a.rotation.z = Math.sin(time * 0.9 + k * 1.3) * 0.045 * (1 + h * 3);
          a.position.y = Math.sin(time * 1.1 + k) * 4 + h * 14;
        });
        eyes.forEach((e) => (e.material as THREE.MeshBasicMaterial).color.set('#ffcf4a').multiplyScalar(1.3 + Math.sin(time * 2) * 0.2 + h * 4));
        skin.emissiveIntensity = 0.22 + h * 1.4;
      };
      break;
    }
    case 'coral': {
      const mat = plastic(color, 1, 0.55);
      const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number) => {
        const to = from.clone().addScaledVector(dir, len);
        g.add(mesh(wire([from, to], r), mat));
        if (depth <= 0) {
          g.add(mesh(new THREE.SphereGeometry(r * 1.7, 10, 8), neon(color, 1.5), false, false).translateX(to.x).translateY(to.y).translateZ(to.z));
          return;
        }
        for (const k of [-1, 1]) {
          const d2 = dir
            .clone()
            .add(new THREE.Vector3(Math.cos(depth * 2.1 + k) * 0.6 * k, 0.25, Math.sin(depth * 3.7 + k) * 0.6))
            .normalize();
          grow(to, d2, len * 0.75, r * 0.72, depth - 1);
        }
      };
      grow(new THREE.Vector3(), new THREE.Vector3(0, 1, 0), 17, 4, 3);
      flatten(g);
      break;
    }
    case 'crystal': {
      const mat = plastic(color, 0.6, 0.7);
      for (let k = 0; k < 5; k++) {
        const h = 46 - k * 7;
        const c = mesh(new THREE.CylinderGeometry(0, 8 - k * 0.8, h, 6).translate(0, h / 2, 0), mat);
        const a = k * 2.4 + index;
        c.position.set(Math.cos(a) * k * 3.4, 0, Math.sin(a) * k * 3.4);
        c.rotation.set(Math.sin(a) * 0.35, a, Math.cos(a) * 0.35);
        g.add(c);
      }
      const pool = glowDecal(color, 90, 1);
      g.add(pool);
      anim = (time) => {
        mat.emissiveIntensity = 0.55 + 0.35 * Math.sin(time * 1.7 + index);
        (pool.material as THREE.MeshBasicMaterial).opacity = 0.2 + 0.1 * Math.sin(time * 1.7 + index);
      };
      break;
    }
    case 'orb': {
      const core = mesh(new THREE.SphereGeometry(11, 24, 16), neon(color, 2), false, false);
      const ring = mesh(new THREE.TorusGeometry(17, 1.2, 8, 40), chrome(0.1));
      const ring2 = mesh(new THREE.TorusGeometry(21, 0.9, 8, 48), chrome(0.1));
      g.add(core, ring, ring2);
      anim = (time, h) => {
        ring.rotation.set(time * 1.3, time * 0.7, 0);
        ring2.rotation.set(-time * 0.6, 0, time * 1.1);
        (core.material as THREE.MeshBasicMaterial).color.copy(color).multiplyScalar(1.6 + h * 5);
      };
      break;
    }
    case 'ring': {
      const r1 = mesh(new THREE.TorusGeometry(30, 3, 12, 64), neon(color, 1.6), false, false);
      const r2 = mesh(new THREE.TorusGeometry(40, 2, 12, 64), chrome(0.1));
      g.add(r1, r2);
      anim = (time) => {
        r1.rotation.set(Math.PI / 2 + Math.sin(time) * 0.4, time * (d.spin ?? 0.8), 0);
        r2.rotation.set(Math.PI / 2 - Math.sin(time * 0.8) * 0.4, -time * (d.spin ?? 0.8), 0);
      };
      break;
    }
    case 'planet': {
      const ball = mesh(new THREE.SphereGeometry(30, 40, 28), new THREE.MeshPhysicalMaterial({ color, emissive: color2, emissiveIntensity: 0.25, roughness: 0.4, clearcoat: 1 }));
      const ring = mesh(new THREE.RingGeometry(40, 58, 64), new THREE.MeshBasicMaterial({ color: color2, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), false, false);
      ring.rotation.x = Math.PI / 2 - 0.35;
      g.add(ball, ring);
      anim = (time) => {
        ball.rotation.y = time * (d.spin ?? 0.5);
      };
      break;
    }
    case 'rocket': {
      const hull = chrome(0.2);
      g.add(mesh(cyl(12, 14, 50, 24), hull));
      g.add(mesh(new THREE.ConeGeometry(12, 26, 24).translate(0, 63, 0), plastic(color, 1, 0.4)));
      g.add(mesh(new THREE.SphereGeometry(5, 16, 12).translate(0, 34, 11), neon(color2, 2), false, false));
      for (let k = 0; k < 3; k++) {
        const fin = mesh(new THREE.BoxGeometry(3, 22, 16).translate(0, 8, 18), plastic(color, 1, 0.4));
        fin.rotation.y = (k / 3) * Math.PI * 2;
        g.add(fin);
      }
      break;
    }
    case 'tower': {
      const body = new THREE.MeshStandardMaterial({ color: 0x110a24, roughness: 0.3, metalness: 0.6 });
      const h = 80 + (index % 3) * 26;
      g.add(mesh(new THREE.BoxGeometry(26, h, 26).translate(0, h / 2, 0), body));
      for (let y = 10; y < h; y += 14) g.add(mesh(new THREE.BoxGeometry(27, 2.4, 27).translate(0, y, 0), neon(y % 28 === 10 ? color : color2, 1.2), false, false));
      break;
    }
  }

  return {
    update(_game, _dt, time) {
      const h = key ? (ctx.flash.get(key) ?? 0) : 0;
      boost.value = h;
      if (d.bob) g.position.y = base.y + Math.sin(time * 1.8 + index * 2) * d.bob;
      if (d.spin && d.kind !== 'ring' && d.kind !== 'planet') g.rotation.y = time * d.spin;
      anim(time, h);
    },
  };
}

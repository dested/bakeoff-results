// Light rig: moon (shadowed directional), hemisphere fill, and fixed pools of point lights that are
// re-assigned to the nearest static sources, player lanterns and short-lived effect flashes.
// The pool sizes never change, so shaders are compiled once.
import * as THREE from 'three';

const N_STATIC = 14, N_LANTERN = 4, N_FX = 6;
const K = 11;          // world light "i" -> candela
const DECAY = 1.5;

export function initLights(scene, world) {
  const hemi = new THREE.HemisphereLight(0x8aa0d8, 0x2a2420, 0.55);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0x9db8ff, 1.3);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  const sc = moon.shadow.camera; sc.left = -46; sc.right = 46; sc.top = 46; sc.bottom = -46; sc.near = 1; sc.far = 160;
  moon.shadow.bias = -0.0006; moon.shadow.normalBias = 0.04;
  scene.add(moon); scene.add(moon.target);
  const sun = new THREE.DirectionalLight(0xffd29a, 0); // only used for the sunrise when the boss dies
  scene.add(sun); scene.add(sun.target);
  const rim = new THREE.DirectionalLight(0x8fb0ff, 0.5); // back light from the far side of the camera so silhouettes read
  scene.add(rim); scene.add(rim.target);

  const mk = () => { const l = new THREE.PointLight(0xffffff, 0, 10, DECAY); l.castShadow = false; scene.add(l); return l; };
  const statics = []; for (let i = 0; i < N_STATIC; i++) statics.push({ light: mk(), src: null, fade: 0 });
  const lanterns = []; for (let i = 0; i < N_LANTERN; i++) lanterns.push(mk());
  const fx = []; for (let i = 0; i < N_FX; i++) fx.push({ light: mk(), t: 0, dur: 0, i0: 0 });

  const sources = world.lights.map((l, i) => ({ ...l, idx: i, on: true }));
  const dyn = new Map(); // id -> source (boss braziers etc.)
  let pickT = 0; const wanted = [];

  function flicker(k, t, ph) {
    if (k === 'hearth') return 0.9 + 0.1 * Math.sin(t * 7 + ph) * Math.sin(t * 3.1) + 0.05 * Math.sin(t * 17 + ph);
    if (k === 'torch' || k === 'fire' || k === 'lantern' || k === 'brazier') return 0.86 + 0.12 * Math.sin(t * 11 + ph * 5) * Math.sin(t * 4.3 + ph) + 0.06 * Math.sin(t * 23 + ph);
    if (k === 'cold') return 0.9 + 0.08 * Math.sin(t * 6 + ph * 3);
    if (k === 'shroom') return 0.75 + 0.25 * Math.sin(t * 1.3 + ph * 2);
    if (k === 'way') return 0.85 + 0.15 * Math.sin(t * 2 + ph);
    return 1;
  }

  return {
    hemi, moon, sun, rim,
    setDynamic(id, src) { if (src) { src.idx = 1000 + (dyn.size % 50); dyn.set(id, src); } else dyn.delete(id); },
    flash(x, y, z, color, intensity, radius, dur) {
      let best = fx[0];
      for (const f of fx) { if (f.t >= f.dur) { best = f; break; } if (f.dur - f.t < best.dur - best.t) best = f; }
      best.light.position.set(x, y, z); best.light.color.set(color); best.light.distance = radius; best.i0 = intensity * K; best.t = 0; best.dur = dur;
    },
    update(dt, time, tx, tz, lanternList, dim) {
      // moon follows the view, snapped to the shadow texel grid
      const sx = Math.round(tx), sz = Math.round(tz);
      moon.target.position.set(sx, 0, sz); moon.position.set(sx + 34, 62, sz - 22); moon.target.updateMatrixWorld();
      sun.target.position.set(tx, 0, tz); sun.position.set(tx - 30, 16, tz - 30); sun.target.updateMatrixWorld();
      rim.target.position.set(tx, 0, tz); rim.position.set(tx - 30, 20, tz - 30); rim.target.updateMatrixWorld();
      // choose nearest static sources (a few times a second)
      pickT -= dt;
      if (pickT <= 0) {
        pickT = 0.25; wanted.length = 0;
        const cand = [];
        for (const s of sources) { const d = Math.hypot(s.x - tx, s.y - tz); if (d < 46 + s.r) cand.push([d - s.r * 0.6 - (s.k === 'hearth' ? 30 : 0), s]); }
        for (const s of dyn.values()) { const d = Math.hypot(s.x - tx, s.y - tz); if (d < 50) cand.push([d - 20, s]); }
        cand.sort((a, b) => a[0] - b[0]);
        for (let i = 0; i < Math.min(N_STATIC, cand.length); i++) wanted.push(cand[i][1]);
        for (const sl of statics) if (sl.src && !wanted.includes(sl.src)) sl.want = false; else if (sl.src) sl.want = true;
        for (const s of wanted) {
          if (statics.some((sl) => sl.src === s)) continue;
          const free = statics.find((sl) => !sl.src);
          if (!free) break;
          free.src = s; free.fade = 0; free.want = true;
          free.light.position.set(s.x, s.h || 1.5, s.y); free.light.color.set(s.c); free.light.distance = s.r * 1.25;
        }
      }
      for (const sl of statics) {
        if (!sl.src) { sl.light.intensity = 0; continue; }
        sl.fade += (sl.want ? dt : -dt) * 2.2; if (sl.fade > 1) sl.fade = 1;
        if (sl.fade <= 0) { sl.src = null; sl.light.intensity = 0; continue; }
        const s = sl.src;
        sl.light.position.set(s.x, s.h || 1.5, s.y);
        sl.light.intensity = s.i * K * sl.fade * flicker(s.k, time, s.idx) * (s.k === 'hearth' || s.k === 'brazier' ? 1 : dim);
      }
      // player lanterns
      for (let i = 0; i < N_LANTERN; i++) {
        const l = lanterns[i], p = lanternList[i];
        if (!p) { l.intensity = 0; continue; }
        l.position.set(p.x, 2.3, p.z); l.color.set(p.c || 0xffc890); l.distance = p.r || 13;
        l.intensity = (p.i || 1) * K * (0.94 + 0.06 * Math.sin(time * 9 + i * 2));
      }
      for (const f of fx) {
        if (f.t >= f.dur) { f.light.intensity = 0; continue; }
        f.t += dt; const k = Math.max(0, 1 - f.t / f.dur);
        f.light.intensity = f.i0 * k * k;
      }
    },
  };
}

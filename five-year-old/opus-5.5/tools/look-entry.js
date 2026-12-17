import * as THREE from 'three';
import { unpack, model, MODELS } from '../src/gfx/models.js';
import { ENV } from '../src/gfx/toy.js';
window.look = async (names, views, W, H, bg) => {
  unpack(await (await fetch('/models.bin')).arrayBuffer());
  if (!names.length) names = Object.keys(MODELS);
  const n = names.length * views.length, cols = Math.ceil(Math.sqrt(n * (W / H))), rows = Math.ceil(n / cols), s = Math.floor(Math.min(W / cols, H / rows));
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); document.body.style.margin = 0; document.body.append(r.domElement);
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.autoClear = false; r.setScissorTest(true);
  r.setClearColor(bg || '#a9d8e6'); r.setScissor(0, 0, W, H); r.clear(); ENV.uFogNear.value = 500; ENV.uFogFar.value = 900;
  let i = 0;
  for (const nm of names) for (const v of views) {
    const scene = new THREE.Scene(), m = model(nm); scene.add(m);
    const bs = m.geometry.boundingSphere, R = bs.radius;
    const sun = new THREE.DirectionalLight('#fff0d8', 2.2); sun.position.set(bs.center.x - R * 2, bs.center.y + R * 4, bs.center.z + R * 3); sun.target.position.copy(bs.center); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); const sc = sun.shadow.camera; sc.left = sc.bottom = -R * 1.2; sc.right = sc.top = R * 1.2; sc.near = 0.1; sc.far = R * 12; sun.shadow.radius = 3; sun.shadow.normalBias = R * 0.02; scene.add(sun, sun.target);
    const cam = new THREE.PerspectiveCamera(28, 1, R * 0.1, R * 50), a = v * Math.PI / 180, d = R * 4.4;
    cam.position.set(bs.center.x + Math.sin(a) * d, bs.center.y + d * 0.22, bs.center.z + Math.cos(a) * d); cam.lookAt(bs.center);
    const x = (i % cols) * s, y = H - (Math.floor(i / cols) + 1) * s; r.setViewport(x, y, s, s); r.setScissor(x, y, s, s); r.render(scene, cam); i++;
  }
  r.getContext().finish();
  return { names, cols, rows, size: s, info: names.map((n) => n + ':' + MODELS[n].index.count / 3).join(' ') };
};

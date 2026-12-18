// Preview for client/render/props.js, client/render/ground.js, client/ui/icons.js
// URL params: theme=town|fields|mire|vaults|cathedral  v=variant (theme view)  kind=<kind> (4 variants of one kind)
//   close=1 (close-up camera)  d=<distance>  az=<azimuth deg>  el=<elevation deg>  icons=1  labels=0  bloom=0
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PROP_KINDS, buildProp, getPropMaterials, buildBrazierFlame } from '../client/render/props.js';
import { makeGroundTexture, makeGroundNormalOrRough, GROUND_TINT, makeWaterMaterial, makeLavaMaterial, makeGroundBump } from '../client/render/ground.js';
import { itemIcon, skillIcon } from '../client/ui/icons.js';

const Q = new URLSearchParams(location.search);
const THEME_KINDS = {
  town: ['house', 'town_wall', 'gate', 'wick_tower', 'lamp_post', 'stall', 'well', 'barrel', 'crate', 'waypoint', 'stash', 'anvil', 'banner', 'bench', 'cart'],
  fields: ['dead_tree', 'ash_tree', 'rock', 'boulder', 'fence', 'grave', 'haystack', 'scarepost', 'wheat', 'bones', 'stump'],
  mire: ['willow', 'reed', 'mushroom', 'log', 'lily', 'mire_rock'],
  vaults: ['stalagmite', 'cave_rock', 'crystal', 'kiln', 'chains', 'lava_crack'],
  cathedral: ['pillar', 'broken_pillar', 'brazier', 'altar', 'pew', 'arch', 'cocoon_cluster'],
};
function themeOf(kind) { for (const t in THEME_KINDS) if (THEME_KINDS[t].includes(kind)) return t; return 'town'; }

const ITEM_BASES = ['sword', 'axe', 'mace', 'bow', 'crossbow', 'staff', 'wand', 'shield', 'orb', 'quiver', 'cap', 'helm', 'greathelm', 'hood', 'circlet', 'robe', 'leather', 'mail', 'plate', 'gloves', 'gauntlets', 'boots', 'greaves', 'ring', 'amulet', 'potion_hp', 'potion_mp', 'gold'];
const SKILLS = ['strike', 'bash', 'leap', 'warcry', 'whirl', 'quake', 'shot', 'multi', 'roll', 'trap', 'pierce', 'rain', 'ember', 'flare', 'mend', 'blink', 'pillar', 'sentinel'];

if (Q.get('icons')) {
  const el = document.getElementById('icons');
  el.style.display = 'block';
  const sz = +(Q.get('size') || 64);
  const t0 = performance.now();
  const rset = Q.get('r') !== null ? [+Q.get('r')] : [0, 1, 2, 3, 4];
  if (Q.get('only') !== 'skills') for (const r of rset) {
    const row = document.createElement('div'); row.className = 'row';
    for (const b of ITEM_BASES) {
      const f = document.createElement('figure');
      f.innerHTML = `<img src="${itemIcon(b, r, sz)}" width="${sz}" height="${sz}"><figcaption>${r === 0 ? b : ''}</figcaption>`;
      row.appendChild(f);
    }
    el.appendChild(row);
  }
  const row = document.createElement('div'); row.className = 'row';
  if (Q.get('only') !== 'items') for (const s of SKILLS) {
    const f = document.createElement('figure');
    f.innerHTML = `<img src="${skillIcon(s, sz)}" width="${sz}" height="${sz}"><figcaption>${s}</figcaption>`;
    row.appendChild(f);
  }
  el.appendChild(row);
  const row2 = document.createElement('div'); row2.className = 'row';
  for (const b of ITEM_BASES.slice(0, 14)) { const f = document.createElement('figure'); f.innerHTML = `<img src="${itemIcon(b, 2, 48)}" width="48" height="48">`; row2.appendChild(f); }
  for (const s of SKILLS.slice(0, 10)) { const f = document.createElement('figure'); f.innerHTML = `<img src="${skillIcon(s, 48)}" width="48" height="48">`; row2.appendChild(f); }
  if (!Q.get('only')) el.appendChild(row2);
  console.log('icons generated in', (performance.now() - t0) | 0, 'ms');
} else {
  run();
}

function run() {
  const single = Q.get('kind');
  const theme = Q.get('theme') || (single ? themeOf(single) : 'town');
  const variant = +(Q.get('v') || 0);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(1);
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = +(Q.get('exp') || 1.0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0d17);
  scene.fog = new THREE.Fog(0x0b0d17, 22, 60);
  scene.add(new THREE.AmbientLight(0x8890b8, +(Q.get('amb') || 0.9)));
  const moon = new THREE.DirectionalLight(0xa8bce8, +(Q.get('moon') || 1.3));
  moon.position.set(-10, 20, 6);
  scene.add(moon);

  // ground
  const gsize = 80;
  const tex = makeGroundTexture(theme).clone(); tex.needsUpdate = true;
  tex.repeat.set(gsize / 8, gsize / 8);
  const rough = makeGroundNormalOrRough(theme)?.clone(); if (rough) { rough.repeat.set(gsize / 8, gsize / 8); rough.needsUpdate = true; }
  const bump = makeGroundBump(theme).clone(); bump.repeat.set(gsize / 8, gsize / 8); bump.needsUpdate = true;
  const gmat = new THREE.MeshStandardMaterial({ map: tex, color: GROUND_TINT[theme], roughness: 1, roughnessMap: rough || null, bumpMap: bump, bumpScale: 1.5 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(gsize, gsize), gmat);
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const mats = getPropMaterials();
  const items = [];
  if (single) {
    for (let v = 0; v < 4; v++) items.push({ kind: single, v });
  } else {
    for (const k of THEME_KINDS[theme]) items.push({ kind: k, v: variant });
  }
  // grid layout
  const built = items.map(it => ({ ...it, p: buildProp(it.kind, it.v) }));
  const cols = single ? 4 : Math.ceil(Math.sqrt(built.length * 1.6));
  let x = 0, z = 0, rowH = 0, col = 0;
  const placed = [];
  const rows = [];
  let row = [];
  for (const b of built) {
    const w = Math.max(1.2, b.p.radius * 2, single ? Math.min(b.p.height * 0.6, 6) : 0) + 1.0;
    row.push({ b, w });
    if (row.length >= cols) { rows.push(row); row = []; }
  }
  if (row.length) rows.push(row);
  let zc = 0;
  const rowsOut = [];
  for (const r of rows) {
    const total = r.reduce((s, e) => s + e.w, 0);
    const depth = Math.max(...r.map(e => Math.max(1.2, e.b.p.radius * 2) + 1.0));
    let xc = -total / 2;
    for (const e of r) { placed.push({ ...e.b, x: xc + e.w / 2, z: zc + depth / 2 }); xc += e.w; }
    zc += depth;
  }
  for (const pl of placed) pl.z -= zc / 2;
  let lights = 0;
  const lbls = [];
  const t0 = performance.now();
  const dummy = new THREE.Object3D();
  for (const pl of placed) {
    const p = pl.p;
    dummy.position.set(pl.x, 0, pl.z); dummy.rotation.y = +(Q.get('rot') || 0); dummy.updateMatrix();
    const m = new THREE.InstancedMesh(p.geometry, mats.body, 1); m.setMatrixAt(0, dummy.matrix); scene.add(m);
    if (p.glow) { const g = new THREE.InstancedMesh(p.glow, mats.glow, 1); g.setMatrixAt(0, dummy.matrix); scene.add(g); }
    if (p.light && lights < 14) {
      const L = new THREE.PointLight(p.light.color, p.light.intensity, p.light.distance, 2);
      L.position.set(pl.x + p.light.x, p.light.y, pl.z + p.light.z); scene.add(L); lights++;
    }
    if (pl.kind === 'brazier') { const f = buildBrazierFlame(); f.position.set(pl.x, 0, pl.z); scene.add(f); pl.flame = f; }
    lbls.push(pl);
  }
  console.log('built props in', (performance.now() - t0) | 0, 'ms; tris:', placed.map(pl => pl.kind + ':' + pl.v + '=' + ((pl.p.geometry.attributes.position.count / 3) | 0) + (pl.p.glow ? '+' + ((pl.p.glow.attributes.position.count / 3) | 0) : '')).join(' '));
  // water & lava demo patches
  let water = null, lava = null;
  if (theme === 'mire') {
    water = makeWaterMaterial();
    const wp = new THREE.Mesh(new THREE.CircleGeometry(4, 24), water); wp.rotation.x = -Math.PI / 2; wp.position.set(0, 0.05, zc / 2 + 3); scene.add(wp);
  }
  if (theme === 'vaults') {
    lava = makeLavaMaterial();
    const lp = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), lava); lp.rotation.x = -Math.PI / 2; lp.position.set(0, 0.03, zc / 2 + 2.5); scene.add(lp);
    const L = new THREE.PointLight(0xff6a1a, 20, 12, 2); L.position.set(0, 1.5, zc / 2 + 2.5); scene.add(L);
  }

  const close = !!Q.get('close');
  let autoD = 25, autoY = 0;
  if (single) {
    const W = placed.reduce((s, pl) => Math.max(s, Math.abs(pl.x) + Math.max(1, pl.p.radius)), 0) * 2;
    const Hm = Math.max(...placed.map(pl => pl.p.height));
    autoD = Math.max(5, W * 1.05, Hm * 1.8); autoY = Hm * 0.3;
  }
  const dist = +(Q.get('d') || (close ? (single ? autoD : 11) : 25));
  const az = (+(Q.get('az') || (single ? 25 : 45)) * Math.PI) / 180, el = (+(Q.get('el') || 55) * Math.PI) / 180;
  const camera = new THREE.PerspectiveCamera(+(Q.get('fov') || 35), innerWidth / innerHeight, 0.1, 200);
  const target = new THREE.Vector3(+(Q.get('tx') || 0), +(Q.get('ty') || (close ? (single ? autoY : 1.2) : 0)), +(Q.get('tz') || 0));
  camera.position.set(target.x + Math.sin(az) * Math.cos(el) * dist, target.y + Math.sin(el) * dist, target.z + Math.cos(az) * Math.cos(el) * dist);
  camera.lookAt(target);
  scene.fog.near = dist * 0.85; scene.fog.far = dist * 2.6;
  // a player-ish torch light near camera target
  const torch = new THREE.PointLight(0xffb070, 10, 16, 2); torch.position.set(target.x, 2.5, target.z + 2); scene.add(torch);
  if (!Q.get('nowarm')) for (const [lx, lz] of [[-9, -6], [9, -6], [-9, 6], [9, 6]]) { const L = new THREE.PointLight(0xffa050, 14, 18, 2); L.position.set(target.x + lx, 3, target.z + lz); scene.add(L); }

  let composer = null;
  if (Q.get('bloom') !== '0') {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.7, 0.5, 0.85));
    composer.addPass(new OutputPass());
  }
  document.getElementById('label').textContent = single ? `${single} (variants 0-3)` : `${theme} v${variant}`;
  function labels() {
    if (Q.get('labels') === '0') return;
    for (const pl of lbls) {
      const v = new THREE.Vector3(pl.x, 0, pl.z + Math.max(0.6, pl.p.radius)).project(camera);
      if (v.z > 1) continue;
      const d = document.createElement('div'); d.className = 'lbl';
      d.style.left = ((v.x * 0.5 + 0.5) * innerWidth) + 'px'; d.style.top = ((-v.y * 0.5 + 0.5) * innerHeight + 4) + 'px';
      d.textContent = pl.kind + (single ? ':' + pl.v : '');
      document.body.appendChild(d);
    }
  }
  camera.updateMatrixWorld();
  labels();
  const clock = new THREE.Clock();
  function frame() {
    const t = clock.getElapsedTime() + 3;
    if (water) water.uniforms.time.value = t;
    if (lava) lava.uniforms.time.value = t;
    for (const pl of placed) if (pl.flame && pl.flame.userData.update) pl.flame.userData.update(t);
    if (composer) composer.render(); else renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  frame();
}

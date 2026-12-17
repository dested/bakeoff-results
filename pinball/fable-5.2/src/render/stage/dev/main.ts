// Dev page for the stage. URL params:
//   cam=player|wide|low|backbox|side|front|rail|ball   focus=0|1|2   q=0|1|2   dof=0..1   fd=<focus distance>
//   glass=0   fade=, exposure=, bloom=  override post settings   bench=1 prints frame times   orbit=1 slow move
import * as THREE from 'three';
import '@fontsource/limelight/400.css';
import '@fontsource/bangers/400.css';
import '@fontsource/lobster/400.css';
import { Cabinet, type CabinetOptions } from '../cabinet.ts';
import { Room } from '../room.ts';
import { PostPipeline } from '../post.ts';

const P = new URLSearchParams(location.search);
const num = (k: string, d: number) => (P.has(k) ? Number(P.get(k)) : d);
const W = 520, H = 1080;

const LOOKS: Omit<CabinetOptions, 'envMap' | 'display' | 'backglass' | 'sideArt'>[] = [
  { W, H, slope: 6.5, name: 'Abyssal', titleFont: '"Limelight"', colors: { base: '#04222c', primary: '#13a39a', secondary: '#0e5568', accent: '#ffad3b', cabinet: '#06303a', metal: 'brass', gi: '#ffc98a' } },
  { W, H, slope: 6.5, name: 'Knockout Kid', titleFont: '"Bangers"', colors: { base: '#250604', primary: '#e0241b', secondary: '#131013', accent: '#ffd21f', cabinet: '#120d0e', metal: 'chrome', gi: '#ffe2b8' } },
  { W, H, slope: 6.5, name: 'Sunny Dunes', titleFont: '"Lobster"', colors: { base: '#f0dfb6', primary: '#2fb3ab', secondary: '#d8452f', accent: '#f3b23c', cabinet: '#efe0bd', metal: 'chrome', gi: '#ffdcae' } },
];

const canvas = document.getElementById('c') as HTMLCanvasElement;
const hud = document.getElementById('hud')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setPixelRatio(1);

const t0 = performance.now();
await Promise.all(LOOKS.map((l) => document.fonts.load(`64px ${l.titleFont}`, l.name)));
const tf = performance.now();
const scene = new THREE.Scene();
const room = new Room(renderer, { machines: 3, spacing: 10.5 });
scene.add(room.group);
const tr = performance.now();

function displayTexture(name: string, color: string) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d')!, s = document.createElement('canvas'); s.width = 128; s.height = 32;
  const q = s.getContext('2d', { willReadFrequently: true })!;
  q.fillStyle = '#fff'; q.font = '700 17px "Barlow Condensed"'; q.textAlign = 'center'; q.textBaseline = 'middle';
  q.fillText('12,450,300', 64, 11); q.font = '600 9px "Barlow Condensed"'; q.fillText('BALL 2   ' + name.toUpperCase(), 64, 26);
  const d = q.getImageData(0, 0, 128, 32).data;
  g.fillStyle = '#050302'; g.fillRect(0, 0, 512, 128);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 128; x++) {
    const a = d[(y * 128 + x) * 4 + 3] / 255; g.globalAlpha = 0.07 + 0.93 * a; g.fillStyle = color; g.beginPath(); g.arc(x * 4 + 2, y * 4 + 2, 1.55, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Stand-in playfield: art, inserts, a few posts, bulbs and a ball. */
function playfield(cab: Cabinet, c: CabinetOptions['colors'], env: THREE.Texture) {
  const cv = document.createElement('canvas'); cv.width = 1040; cv.height = 2160; const g = cv.getContext('2d')!; g.scale(2, 2);
  g.fillStyle = c.base; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 24; i++) { g.fillStyle = [c.primary, c.secondary, c.base, c.accent][i % 4]; g.globalAlpha = 0.75; g.beginPath(); g.arc(W / 2, 420, 420 - i * 17, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  const em = document.createElement('canvas'); em.width = 520; em.height = 1080; const e = em.getContext('2d')!; e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2, x = W / 2 + Math.cos(a) * 120, y = 560 + Math.sin(a) * 150, col = [c.accent, c.primary, '#fff2d0'][i % 3];
    g.fillStyle = '#111'; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x, y, 12.5, 0, 7); g.fill();
    if (i % 2) { e.fillStyle = col; e.beginPath(); e.arc(x, y, 12, 0, 7); e.fill(); }
  }
  const map = new THREE.CanvasTexture(cv), emap = new THREE.CanvasTexture(em); for (const t of [map, emap]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; }
  const top = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2).translate(W / 2, 0, H / 2), new THREE.MeshStandardMaterial({ map, emissiveMap: emap, emissive: 0xffffff, emissiveIntensity: 2.2, roughness: 0.22, envMap: env }));
  top.receiveShadow = true; cab.pf.add(top);
  const std = (color: THREE.ColorRepresentation, r: number, m = 0) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, envMap: env });
  const metal = std(0xdddddd, 0.15, 1), rubber = std(0x151515, 0.7), plastic = std(c.primary, 0.25), apron = std(new THREE.Color(c.cabinet).multiplyScalar(0.5), 0.3);
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; cab.pf.add(q); return q; };
  add(new THREE.BoxGeometry(W - 46, 10, 86), apron, (W - 46) / 2, 12, H - 44);
  add(new THREE.BoxGeometry(4, 26, 860), metal, W - 46, 13, 570);
  for (const [x, z] of [[170, 230], [330, 230], [250, 350]]) {
    add(new THREE.CylinderGeometry(30, 34, 34, 40), std(0xf4efe2, 0.3), x, 17, z); add(new THREE.CylinderGeometry(38, 38, 8, 48), plastic, x, 40, z);
    add(new THREE.TorusGeometry(37, 3, 12, 48).rotateX(Math.PI / 2), metal, x, 14, z);
  }
  for (const s of [-1, 1]) {
    const f = add(new THREE.CapsuleGeometry(8, 62, 8, 16).rotateZ(Math.PI / 2), plastic, 237 + s * 72, 16, 922); f.rotation.y = s * 0.48;
    for (const z of [760, 840]) { add(new THREE.CylinderGeometry(4, 4, 30, 16), metal, 237 + s * 150, 15, z); add(new THREE.TorusGeometry(7, 3, 10, 24).rotateX(Math.PI / 2), rubber, 237 + s * 150, 18, z); }
  }
  for (let i = 0; i < 9; i++) add(new THREE.CylinderGeometry(3, 3, 28, 12), metal, 40 + i * 52, 14, 90 + (i % 2) * 30);
  add(new THREE.SphereGeometry(13.5, 64, 48), new THREE.MeshStandardMaterial({ color: 0xf2f4f7, metalness: 1, roughness: 0.03, envMap: env, envMapIntensity: 1.15 }), 300, 13.5, 800);
}

const cabs = LOOKS.map((l, i) => {
  const a = performance.now();
  const cab = new Cabinet({ ...l, envMap: room.envMap, display: displayTexture(l.name, ['#ffb45a', '#ff5a2a', '#ffcf7a'][i]), backglass: null, sideArt: null });
  cab.group.position.x = (i - 1) * 10.5;
  scene.add(cab.group);
  playfield(cab, l.colors, room.envMap);
  room.setMachineGlow(i, l.colors.primary, 1);
  console.log(`# cabinet ${l.name}: ${(performance.now() - a).toFixed(0)} ms`);
  return cab;
});
const focus = num('focus', 1);
const fx = (focus - 1) * 10.5;
room.setFocus(fx);
// the focused machine carries the playfield lamps
const lampC = new THREE.Color(LOOKS[focus].colors.gi);
for (let i = 0; i < 12; i++) {
  const l = new THREE.PointLight(i % 4 === 3 ? LOOKS[focus].colors.primary : lampC, 1.1, 5, 2);
  l.position.set(i % 2 ? W - 28 : 28, 40, 60 + Math.floor(i / 2) * 165); cabs[focus].pf.add(l);
}

const post = new PostPipeline(renderer);
const s = post.settings;
s.dofAmount = num('dof', s.dofAmount); s.dofFocus = num('fd', s.dofFocus); s.exposure = num('exposure', s.exposure); s.bloom = num('bloom', s.bloom);
s.fade = num('fade', 0); s.grain = num('grain', s.grain); s.bloomThreshold = num('th', s.bloomThreshold);
const q = num('q', 2) as 0 | 1 | 2;
post.setQuality(q); room.setQuality(q);
if (P.get('glass') === '0') cabs.forEach((c) => c.setGlassVisible(false));

const cam = new THREE.PerspectiveCamera(40, 16 / 9, 0.3, 150);
const views: Record<string, [number[], number[], number]> = {
  player: [[0, 17.6, 12.2], [0, 10.4, -1.2], 42],
  wide: [[0, 8.6, 41], [0, 8.4, 0], 33],
  high: [[5.5, 14.5, 36], [0.4, 9.6, 0], 33],
  row: [[-19, 12.5, 25], [-1, 9.4, -1], 36],
  low: [[-1.5, 9.75, 6.5], [0.5, 9.35, 1.2], 38],
  ball: [[1.0, 9.6, 4.9], [0.4, 8.95, 2.6], 30],
  backbox: [[1.6, 14.6, 7.5], [0, 14.2, -5], 38],
  side: [[-13, 12.5, 12], [0, 9.2, 0], 34],
  front: [[2.2, 10.2, 17], [0.2, 7.6, 5.6], 34],
  rail: [[4.6, 11.4, 9.0], [2.4, 9.2, 4.6], 34],
  top: [[0, 24, 3], [0, 9, -0.6], 34],
  macro: [[-0.6, 9.15, 5.4], [0.45, 8.88, 2.5], 32],
};
let v = views[P.get('cam') ?? 'player'] ?? views.player;
const place = (t: number) => {
  const a = P.has('orbit') ? Math.sin(t * 0.4) * 1.2 : 0;
  cam.position.set(v[0][0] + (v === views.wide || v === views.row || v === views.high ? 0 : fx) + a, v[0][1], v[0][2]);
  cam.fov = v[2]; cam.lookAt(v[1][0] + (v === views.wide || v === views.row || v === views.high ? 0 : fx), v[1][1], v[1][2]); cam.updateProjectionMatrix();
};
place(0);
function resize() {
  const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.updateProjectionMatrix(); renderer.setSize(w, h, false); post.setSize(w, h, renderer.getPixelRatio());
}
addEventListener('resize', resize); resize();
scene.updateMatrixWorld();
const tc = performance.now();
room.update(0, 0, cam);
await post.compile(scene, cam);
console.log(`# fonts ${(tf - t0).toFixed(0)} ms, room ${(tr - tf).toFixed(0)} ms, all cabinets ${(tc - tr).toFixed(0)} ms, compile ${(performance.now() - tc).toFixed(0)} ms, programs ${renderer.info.programs?.length}`);

let last = performance.now(), n = 0, stopAt = 6;
const gl = renderer.getContext() as WebGL2RenderingContext, px = new Uint8Array(4);
const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
const times: number[] = [], cpu: number[] = [], gpu: number[] = [];
const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
const queries: WebGLQuery[] = [];
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const t = now / 1000;
  place(t);
  for (const c of cabs) c.update(dt, t);
  room.update(dt, t, cam);
  renderer.info.autoReset = false; renderer.info.reset();
  const bench = P.has('bench');
  if (bench) sync();
  const tq = bench && ext && n > 5 ? gl.createQuery() : null;
  if (tq && ext) gl.beginQuery(ext.TIME_ELAPSED_EXT, tq);
  const a = performance.now();
  post.render(scene, cam, dt);
  const b = performance.now();
  if (tq && ext) { gl.endQuery(ext.TIME_ELAPSED_EXT); queries.push(tq); }
  if (n === 0) { sync(); console.log(`# first frame ${(performance.now() - a).toFixed(0)} ms, programs ${renderer.info.programs?.length}`); }
  if (bench && n > 5) {
    sync(); times.push(performance.now() - a); cpu.push(b - a);
    while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) gpu.push(Number(gl.getQueryParameter(queries.shift()!, gl.QUERY_RESULT)) / 1e6);
    if (times.length === num('bench', 1) * 50) {
      const f = (x: number[]) => { x.sort((p, q) => p - q); return x.length ? `min ${x[0].toFixed(2)} p25 ${x[x.length >> 2].toFixed(2)} median ${x[x.length >> 1].toFixed(2)}` : 'n/a'; };
      console.log(`# bench: GPU timer ${f(gpu)} | wall ${f(times)} | submit ${f(cpu)} ms | calls ${renderer.info.render.calls}, tris ${renderer.info.render.triangles}`);
    }
  }
  n++;
  (window as unknown as { drawn: number }).drawn = n;
  if (P.has('still') && n >= stopAt) return;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
/** Screenshots of several views from one page load (with ?still): switches the camera and draws a few frames. */
const view = (name: string, dof = 0, fd = 14) => { v = views[name]; s.dofAmount = dof; s.dofFocus = fd; stopAt = n + 4; requestAnimationFrame(frame); };
/** GPU milliseconds (timer query) for the current view: [min, median] of n frames. */
const measure = async (count = 24) => {
  if (!ext) return null;
  const qs: WebGLQuery[] = [];
  for (let i = 0; i < count; i++) { const x = gl.createQuery()!; gl.beginQuery(ext.TIME_ELAPSED_EXT, x); post.render(scene, cam, 0.016); gl.endQuery(ext.TIME_ELAPSED_EXT); qs.push(x); }
  sync();
  await new Promise((r) => setTimeout(r, 300));
  const r = qs.map((x) => Number(gl.getQueryParameter(x, gl.QUERY_RESULT)) / 1e6).sort((a, b) => a - b);
  return [r[0], r[count >> 1]].map((x) => +x.toFixed(2));
};
Object.assign(window, { view, measure, cabs, room, post, cam, scene, renderer, THREE });
hud.hidden = !P.has('hud');

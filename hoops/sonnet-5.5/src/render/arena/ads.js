// LED ribbon boards: courtside barrier boards (|z| = 8, |x| = 14) and the fascia ribbons around the upper bowl.
// A 1280x32 strip is drawn once (invented sponsors + team names) and scrolled across a dot-matrix shader.
import * as THREE from 'three';
import { COURT } from '../../shared/consts.js';
import { makeCanvas, hexCss, shade, lum } from './textures.js';
import { drawText, textWidth, GLYPH_H } from './font.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TIERS, rowInfo } from './layout.js';

const STRIP_W = 1280, STRIP_H = 32, STRIP_METRES = 28; // 2.2 cm LED pitch
const SPONSORS = [
  { name: 'VOLTCOLA', bg: 0xd0121b, fg: 0xffffff, acc: 0xffd23a, icon: 'bolt' },
  { name: 'TURBO TIRES', bg: 0x101010, fg: 0xffd23a, acc: 0xffffff, icon: 'tire' },
  { name: 'ZAP BURGER', bg: 0xff9a00, fg: 0x2a0e00, acc: 0xd0121b, icon: 'burger' },
  { name: 'MEGAPHONE', bg: 0x5b2bd9, fg: 0xffffff, acc: 0x19e6ff, icon: 'mega' },
  { name: 'NEON NOODLES', bg: 0x00a99d, fg: 0x021a1c, acc: 0xff3da6, icon: 'swirl' },
  { name: 'ORBIT KICKS', bg: 0x17171f, fg: 0x19c6ff, acc: 0xff8a1f, icon: 'orbit' },
  { name: 'PIXELPHONE', bg: 0xeeeeee, fg: 0x1d1d2b, acc: 0xff2d55, icon: 'phone' },
];

function drawIcon(g, kind, x, y, s, fg, acc) {
  g.save();
  g.translate(x, y);
  g.fillStyle = hexCss(fg); g.strokeStyle = hexCss(fg); g.lineWidth = Math.max(2, s * 0.14);
  const c = s / 2;
  switch (kind) {
    case 'bolt':
      g.fillStyle = hexCss(acc);
      g.beginPath(); g.moveTo(c + 3, 0); g.lineTo(c - 7, c + 2); g.lineTo(c - 1, c + 2); g.lineTo(c - 4, s); g.lineTo(c + 8, c - 2); g.lineTo(c + 1, c - 2); g.closePath(); g.fill();
      break;
    case 'tire': g.beginPath(); g.arc(c, c, c - 2, 0, 6.3); g.stroke(); g.fillStyle = hexCss(acc); g.beginPath(); g.arc(c, c, 3, 0, 6.3); g.fill(); break;
    case 'burger':
      g.fillStyle = hexCss(fg); g.fillRect(2, 4, s - 4, 5); g.fillStyle = hexCss(acc); g.fillRect(1, c - 1, s - 2, 4); g.fillStyle = hexCss(fg); g.fillRect(2, c + 4, s - 4, 4); g.fillRect(3, s - 5, s - 6, 4);
      break;
    case 'mega':
      g.fillStyle = hexCss(acc); g.beginPath(); g.moveTo(2, c - 3); g.lineTo(c + 4, 2); g.lineTo(c + 4, s - 2); g.lineTo(2, c + 3); g.closePath(); g.fill();
      g.strokeStyle = hexCss(fg); g.beginPath(); g.arc(c + 5, c, 5, -1, 1); g.stroke();
      break;
    case 'swirl': g.strokeStyle = hexCss(acc); g.beginPath(); g.arc(c, c, c - 3, 0, 5.2); g.stroke(); g.beginPath(); g.arc(c, c, c - 8, 1, 6); g.stroke(); break;
    case 'orbit': g.strokeStyle = hexCss(acc); g.beginPath(); g.ellipse(c, c, c - 1, 5, -0.5, 0, 6.3); g.stroke(); g.fillStyle = hexCss(fg); g.beginPath(); g.arc(c, c, 4, 0, 6.3); g.fill(); break;
    case 'phone': g.fillStyle = hexCss(fg); g.fillRect(c - 5, 1, 10, s - 2); g.fillStyle = hexCss(acc); g.fillRect(c - 3, 4, 6, s - 9); break;
    case 'ball':
      g.fillStyle = '#ff8a1f'; g.beginPath(); g.arc(c, c, c - 2, 0, 6.3); g.fill(); g.strokeStyle = '#150a05'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(c, 2); g.lineTo(c, s - 2); g.moveTo(2, c); g.lineTo(s - 2, c); g.stroke();
      break;
    default: break;
  }
  g.restore();
}

/** Draws the strip. Segments are packed left to right then the slack is distributed so the strip wraps seamlessly. */
export function drawAdStrip(canvas, teams) {
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  const segs = SPONSORS.map((s) => ({ ...s }));
  // interleave league + team segments
  const league = { name: 'RIM RIOT', bg: 0x0a0f2e, fg: 0xff8a1f, acc: 0xffd23a, icon: 'ball' };
  const mk = (tm, c) => ({ name: tm.name, bg: shade(c.primary, lum(c.primary) > 0.8 ? 0.55 : 0.85), fg: lum(c.primary) > 0.8 ? c.secondary : c.trim, acc: c.secondary, icon: 'ball' });
  const list = [league, segs[0], mk(teams[0].team, teams[0].colors), segs[1], segs[2], league, mk(teams[1].team, teams[1].colors), segs[3], segs[4], segs[5], segs[6]];
  const scaleOf = (n) => (n.length <= 9 ? 3 : 2);
  const widths = list.map((s) => textWidth(s.name, scaleOf(s.name)) + 22 + 2 * 14);
  // scale to fit exactly: drop trailing segments that don't fit, spread slack as padding
  let used = 0, n = 0;
  while (n < list.length && used + widths[n] <= canvas.width) { used += widths[n]; n++; }
  const slack = (canvas.width - used) / n;
  let x = 0;
  for (let i = 0; i < n; i++) {
    const s = list[i], w = widths[i] + slack, sc = scaleOf(s.name);
    g.fillStyle = hexCss(s.bg);
    g.fillRect(Math.round(x), 0, Math.round(w), canvas.height);
    // little accent bars top/bottom
    g.fillStyle = hexCss(s.acc);
    g.fillRect(Math.round(x), 0, Math.round(w), 2); g.fillRect(Math.round(x), canvas.height - 2, Math.round(w), 2);
    drawIcon(g, s.icon, Math.round(x + 14 + slack / 2), 5, 22, s.fg, s.acc);
    drawText(g, s.name, Math.round(x + 14 + slack / 2 + 22 + 6), Math.round((canvas.height - GLYPH_H * sc) / 2), sc, hexCss(s.fg));
    g.fillStyle = 'rgba(0,0,0,0.9)';
    g.fillRect(Math.round(x + w) - 2, 0, 2, canvas.height);
    x += w;
  }
}

const LED_VS = /* glsl */`
attribute float aRep; attribute float aDir; attribute float aGain;
uniform float uScroll;
varying vec2 vUv; varying float vGain;
#include <fog_pars_vertex>
void main() {
  vUv = vec2(uv.x * aRep + uScroll * aDir, uv.y); vGain = aGain;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const LED_FS = /* glsl */`
uniform sampler2D uTex; uniform vec2 uRes; uniform float uFlash, uTime; uniform vec3 uFlashColor;
varying vec2 vUv; varying float vGain;
#include <fog_pars_fragment>
void main() {
  vec2 cell = vUv * uRes;
  vec2 f = fract(cell) - 0.5;
  vec2 cc = (floor(cell) + 0.5) / uRes;
  vec3 c = textureLod(uTex, cc, 0.0).rgb;
  float w = max(fwidth(cell.x), fwidth(cell.y));
  float far = smoothstep(0.35, 0.9, w);
  float dotm = 1.0 - smoothstep(0.3, 0.52, length(f));
  float m = mix(dotm, 0.7, far);
  vec3 avg = texture2D(uTex, vUv).rgb;
  vec3 col = mix(c, avg, far) * m * vGain;
  float strobe = uFlash * (0.5 + 0.5 * sin(vUv.x * 120.0 - uTime * 18.0));
  col += uFlashColor * strobe * m * 1.5;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const withColor = (geo, r, g, b) => {
  const n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = r; a[i * 3 + 1] = g; a[i * 3 + 2] = b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
};

export function createAds({ group }) {
  const canvas = makeCanvas(STRIP_W, STRIP_H);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;

  // all eight ribbons (4 courtside barrier boards + 4 fascia ribbons) share one merged mesh / one draw call
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), {
      uTex: { value: tex }, uRes: { value: new THREE.Vector2(STRIP_W, STRIP_H) }, uScroll: { value: 0 },
      uFlash: { value: 0 }, uTime: { value: 0 }, uFlashColor: { value: new THREE.Color(1, 0.8, 0.3) },
    }),
    vertexShader: LED_VS, fragmentShader: LED_FS, fog: true,
  });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x14161e, roughness: 0.5, metalness: 0.6 });
  const capMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const ledGeos = [], bodyGeos = [], capGeos = [];
  // board: length L, height H, centre, facing (rotation about y: 0 faces +z, PI faces -z, -PI/2 faces -x, PI/2 faces +x)
  const addBoard = (L, H, cx, cy, cz, rotY, gain, scrollDir, bodyDepth = 0) => {
    const g = new THREE.PlaneGeometry(L, H);
    const n = g.attributes.position.count;
    g.setAttribute('aRep', new THREE.BufferAttribute(new Float32Array(n).fill(L / STRIP_METRES), 1));
    g.setAttribute('aDir', new THREE.BufferAttribute(new Float32Array(n).fill(scrollDir), 1));
    g.setAttribute('aGain', new THREE.BufferAttribute(new Float32Array(n).fill(gain), 1));
    g.rotateY(rotY); g.translate(cx, cy, cz);
    ledGeos.push(g);
    if (bodyDepth) {
      const b = new THREE.BoxGeometry(L + 0.1, H + 0.1, bodyDepth);
      b.translate(0, 0, -bodyDepth / 2 - 0.004); b.rotateY(rotY); b.translate(cx, cy, cz);
      bodyGeos.push(b);
    }
  };

  // courtside barrier boards (face the court)
  const BH = 0.95;
  const HX = COURT.WALL_X, HZ = COURT.WALL_Z;
  addBoard(2 * HX, BH, 0, BH / 2, -HZ + 0.07, 0, 1.6, 1, 0.14);            // far side, faces +z
  addBoard(2 * HX, BH, 0, BH / 2, HZ - 0.07, Math.PI, 1.6, 1, 0.14);       // near side, faces -z
  addBoard(2 * HZ, BH, HX - 0.07, BH / 2, 0, -Math.PI / 2, 1.6, 1, 0.14);  // +x end, faces -x
  addBoard(2 * HZ, BH, -HX + 0.07, BH / 2, 0, Math.PI / 2, 1.6, 1, 0.14);  // -x end, faces +x
  // glowing top caps
  const cyan = [0.08, 1.0, 1.3], mag = [1.3, 0.14, 0.8];
  for (const [w, d, x, z, c] of [[2 * HX + 0.2, 0.22, 0, -HZ + 0.02, cyan], [2 * HX + 0.2, 0.22, 0, HZ - 0.02, mag], [0.22, 2 * HZ + 0.2, HX - 0.02, 0, mag], [0.22, 2 * HZ + 0.2, -HX + 0.02, 0, cyan]]) {
    const g = new THREE.BoxGeometry(w, 0.05, d); g.translate(x, BH + 0.03, z);
    capGeos.push(withColor(g, c[0], c[1], c[2]));
  }

  // fascia ribbons around the upper bowl
  const L = TIERS[0], U = TIERS[1];
  const lb = rowInfo(L, L.rows - 1), ub = rowInfo(U, 0);
  const yF = lb.h + 1.35, hF = 0.95;
  addBoard(2 * ub.XE, hF, 0, yF, -ub.zf + 0.04, 0, 1.3, -1);
  addBoard(2 * ub.XE, hF, 0, yF, ub.zf - 0.04, Math.PI, 1.3, -1);
  addBoard(2 * ub.ZE, hF, ub.xf - 0.04, yF, 0, -Math.PI / 2, 1.3, -1);
  addBoard(2 * ub.ZE, hF, -ub.xf + 0.04, yF, 0, Math.PI / 2, 1.3, -1);

  const ledGeo = mergeGeometries(ledGeos, false), bodyGeo = mergeGeometries(bodyGeos, false), capGeo = mergeGeometries(capGeos, false);
  ledGeos.forEach((g) => g.dispose());
  const ledMesh = new THREE.Mesh(ledGeo, mat);
  ledMesh.frustumCulled = false;
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  const capMesh = new THREE.Mesh(capGeo, capMat);
  group.add(ledMesh, bodyMesh, capMesh);

  let scroll = 0, flashV = 0, curSides = null, tickerT = 0, tickerOn = false, tickerText = '', tickerBg = 0, tickerFg = 0;
  const drawTicker = (blink) => {
    const g = canvas.getContext('2d');
    g.fillStyle = hexCss(blink ? tickerFg : tickerBg);
    g.fillRect(0, 0, STRIP_W, STRIP_H);
    const sc = 3, w = textWidth(tickerText, sc) + 56;
    for (let x = 8; x < STRIP_W; x += w) {
      drawText(g, tickerText, x, Math.round((STRIP_H - GLYPH_H * sc) / 2), sc, hexCss(blink ? tickerBg : tickerFg));
      g.fillStyle = hexCss(blink ? tickerBg : tickerFg);
      g.fillRect(x + w - 34, 12, 8, 8);
    }
    tex.needsUpdate = true;
  };
  return {
    setTeams(sides) { curSides = sides; if (!tickerOn) { drawAdStrip(canvas, sides); tex.needsUpdate = true; } },
    /** Takes over the ribbons with a blinking message for `secs` seconds (e.g. 'SLAM DUNK!'). */
    ticker(text, fg = 0xffe14a, bg = 0xc8102e, secs = 2.2) { tickerText = text; tickerFg = fg; tickerBg = bg; tickerT = secs; tickerOn = true; drawTicker(false); },
    flash(v = 1, color) { flashV = Math.max(flashV, v); if (color != null) mat.uniforms.uFlashColor.value.setHex(color); },
    update(dt, env) {
      const exc = Math.min(1, Math.max(0, env.excitement ?? 0.3));
      scroll = (scroll + dt * (0.035 + 0.05 * exc)) % 1;
      flashV = Math.max(0, flashV - dt * 0.9);
      if (tickerOn) {
        const before = Math.floor((tickerT + dt) * 5) & 1;
        tickerT -= dt;
        if (tickerT <= 0) { tickerOn = false; if (curSides) { drawAdStrip(canvas, curSides); tex.needsUpdate = true; } }
        else if ((Math.floor(tickerT * 5) & 1) !== before) drawTicker(!!(Math.floor(tickerT * 5) & 1));
      }
      mat.uniforms.uScroll.value = scroll;
      mat.uniforms.uFlash.value = flashV;
      mat.uniforms.uTime.value += dt;
    },
    dispose() { tex.dispose(); mat.dispose(); bodyMat.dispose(); capMat.dispose(); ledGeo.dispose(); bodyGeo.dispose(); capGeo.dispose(); group.remove(ledMesh, bodyMesh, capMesh); },
  };
}

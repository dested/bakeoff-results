// RIM RIOT hoops: stanchion, glass backboard, rim, a spring-chain net that whips on swish() and
// rattles on shake(), red buzzer LED frame, burning-net flames, shot clock box.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COURT } from '../sim/constants.js';
import { makeCanvas, canvasTexture, teamPalette, segText, blockText, fmtClock } from './arena-util.js';

const C = COURT;
const NET_RINGS = 10, NET_SEG = 24, NET_LEN = 0.44;

function box(sx, sy, sz, x, y, z, rz = 0) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

function netTexture() {
  const W = 512, H = 256, c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = '#ffffff'; ctx.lineCap = 'round';
  const cols = 12, rows = 5, cw = W / cols, rh = H / rows;
  ctx.lineWidth = 5.5;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * cw / 2;
    for (let k = -1; k <= cols + 1; k++) {
      const x0 = k * cw + off, y0 = r * rh;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + cw / 2, y0 + rh); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 - cw / 2, y0 + rh); ctx.stroke();
    }
  }
  // top loops
  ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(W, 3); ctx.stroke();
  const t = canvasTexture(c, { repeatX: true, aniso: 8 });
  return t;
}

function boardTexture() {
  const W = 1024, H = 600, c = makeCanvas(W, H), ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  // faint glass tint
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, 'rgba(190,225,255,0.20)'); g.addColorStop(0.45, 'rgba(150,200,255,0.07)'); g.addColorStop(0.55, 'rgba(220,240,255,0.16)'); g.addColorStop(1, 'rgba(150,200,255,0.08)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // diagonal glints
  ctx.save(); ctx.globalAlpha = 0.10; ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(W * 0.12, 0); ctx.lineTo(W * 0.27, 0); ctx.lineTo(W * 0.02, H); ctx.lineTo(-W * 0.13, H); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W * 0.72, 0); ctx.lineTo(W * 0.78, 0); ctx.lineTo(W * 0.53, H); ctx.lineTo(W * 0.47, H); ctx.fill();
  ctx.restore();
  const px = W / C.boardW, py = H / C.boardH;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.055 * px;
  ctx.strokeRect(0.03 * px, 0.03 * py, W - 0.06 * px, H - 0.06 * py);
  // shooter's square: 0.59 wide, 0.45 tall, bottom edge level with the rim (0.15 above the board bottom)
  const sw = 0.59 * px, sh = 0.45 * py, sb = H - (C.rimY - C.boardBottom) * py;
  ctx.strokeRect(W / 2 - sw / 2, sb - sh, sw, sh);
  return canvasTexture(c, { aniso: 8 });
}

const FLAME_VERT = /* glsl */`
varying vec2 vUv; varying float vY;
uniform float uTime;
void main() {
  vUv = uv; vec3 p = position;
  float w = sin( uTime * 9.0 + position.y * 7.0 ) * 0.03 * uv.y;
  p.x += w; p.z += cos( uTime * 7.0 + position.y * 9.0 ) * 0.03 * uv.y;
  vY = uv.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 );
}`;
const FLAME_FRAG = /* glsl */`
varying vec2 vUv; varying float vY;
uniform float uTime; uniform float uAmt;
float h21( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
float vn( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( h21( i ), h21( i + vec2( 1.0, 0.0 ) ), f.x ), mix( h21( i + vec2( 0.0, 1.0 ) ), h21( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
void main() {
  vec2 q = vec2( vUv.x * 10.0, vUv.y * 3.0 - uTime * 3.2 );
  float n = vn( q ) * 0.6 + vn( q * 2.3 + 4.0 ) * 0.4;
  float shape = smoothstep( 0.0, 0.18, vY ) * ( 1.0 - vY );
  float a = smoothstep( 0.45, 0.95, n * 0.85 + shape * 0.8 ) * shape * uAmt;
  vec3 col = mix( vec3( 1.5, 0.16, 0.01 ), vec3( 2.2, 0.95, 0.12 ), smoothstep( 0.04, 0.26, a ) );
  gl_FragColor = vec4( col * min( a * 1.6, 0.42 ), 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// One shared shot-clock texture for both hoops.
export function createShotClockDisplay() {
  const W = 256, H = 192, canvas = makeCanvas(W, H), ctx = canvas.getContext('2d');
  const tex = canvasTexture(canvas, { aniso: 4 });
  let lastKey = '';
  function draw(shot, clock) {
    const sc = Math.max(0, Math.ceil((shot === undefined || shot === null ? 24 : shot) - 1e-4));
    const ck = fmtClock(clock === undefined ? 0 : clock);
    const key = sc + '|' + ck;
    if (key === lastKey) return;
    lastKey = key;
    ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, W, H);
    const hot = sc <= 5;
    segText(ctx, String(sc).padStart(2, ' '), W / 2, 78, 108, { on: hot ? '#ff2a12' : '#ffb300', off: 'rgba(255,120,30,0.07)' });
    segText(ctx, ck, W / 2, 162, 36, { on: '#ffe9c0', off: 'rgba(255,255,255,0.05)' });
    tex.needsUpdate = true;
  }
  draw(24, 120);
  return { tex, draw, dispose: () => tex.dispose() };
}

export function createHoop({ side, team, shotClockTex, shared }) {
  const group = new THREE.Group();
  group.name = 'arena.hoop' + (side < 0 ? 0 : 1);
  if (side < 0) group.rotation.y = Math.PI;
  const pal = teamPalette(team);

  // ---------------- static structure (local frame: court is toward -X)
  const padMat = new THREE.MeshStandardMaterial({ color: pal.loud, roughness: 0.62, metalness: 0.0 });
  const bx = C.boardX, by = C.boardBottom, bh = C.boardH, bw = C.boardW;
  const boardCy = by + bh / 2;
  const pads = [
    box(0.34, 1.75, 1.1, 13.24, 0.9, 0),                 // tall cushion in front of the base
    box(0.5, 0.2, 1.1, 13.5, 1.86, 0, 0.5),              // cushion top wedge
    box(1.9, 0.34, 0.4, 12.95, 2.2, 0, -0.80),           // padded sleeve under the boom
    box(0.09, 0.075, bw + 0.04, bx + 0.0, by - 0.02, 0), // pad under the board edge
    box(0.075, 0.42, 0.075, bx, by + 0.17, bw / 2),
    box(0.075, 0.42, 0.075, bx, by + 0.17, -bw / 2),
  ];
  const padMesh = new THREE.Mesh(mergeGeometries(pads), padMat);
  padMesh.castShadow = true; padMesh.receiveShadow = true;
  group.add(padMesh);

  const metalGeo = [
    box(1.55, 0.5, 1.3, 14.1, 0.25, 0),                  // ballast base
    box(1.0, 0.75, 0.9, 14.25, 0.85, 0),                 // base upper block
    box(0.3, 0.12, 1.5, 13.5, 0.06, 0), box(0.3, 0.12, 1.5, 14.7, 0.06, 0), // feet
    box(3.3, 0.24, 0.28, 12.83, 2.42, 0, -0.80),         // main diagonal boom (from base top up to the board)
    box(2.1, 0.1, 0.1, 13.2, 1.62, 0.3, -1.02), box(2.1, 0.1, 0.1, 13.2, 1.62, -0.3, -1.02), // rear struts
    box(0.95, 0.16, 0.2, 11.98, 3.52, 0),                // horizontal arm into the back of the board
    box(0.7, 0.08, 0.08, 11.82, 3.08, 0.5, 0.3), box(0.7, 0.08, 0.08, 11.82, 3.08, -0.5, 0.3),
    box(0.1, 0.9, 0.9, bx + 0.11, boardCy - 0.05, 0),    // mounting plate behind the glass
    box(0.06, 0.05, bw + 0.1, bx + 0.03, by + bh + 0.025, 0), box(0.06, 0.05, bw + 0.1, bx + 0.03, by - 0.005, 0),
    box(0.06, bh + 0.1, 0.05, bx + 0.03, boardCy, bw / 2 + 0.025), box(0.06, bh + 0.1, 0.05, bx + 0.03, boardCy, -bw / 2 - 0.025),
    box(0.1, 0.5, 0.1, bx + 0.2, by + bh + 0.25, 0),     // shot clock post
    box(0.34, 0.62, 0.86, bx + 0.22, by + bh + 0.72, 0), // shot clock housing
  ];
  const metalMesh = new THREE.Mesh(mergeGeometries(metalGeo), shared.metal);
  metalMesh.castShadow = true; metalMesh.receiveShadow = true;
  group.add(metalMesh);

  // league roundel on the cushion
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), shared.badge);
  badge.rotation.y = -Math.PI / 2;
  badge.position.set(13.24 - 0.172, 1.05, 0);
  group.add(badge);

  // glass
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), shared.glass);
  glass.rotation.y = -Math.PI / 2;
  glass.position.set(bx, boardCy, 0);
  glass.renderOrder = 2;
  const boardGroup = new THREE.Group();
  boardGroup.add(glass);
  group.add(boardGroup);

  // buzzer LED frame
  const ledMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.0, 0.0) });
  const t = 0.035;
  const led = new THREE.Mesh(mergeGeometries([
    box(0.02, t, bw - 0.02, bx - 0.012, by + bh - t * 0.5 - 0.004, 0), box(0.02, t, bw - 0.02, bx - 0.012, by + t * 0.5 + 0.004, 0),
    box(0.02, bh - 0.02, t, bx - 0.012, boardCy, bw / 2 - t * 0.5 - 0.004), box(0.02, bh - 0.02, t, bx - 0.012, boardCy, -bw / 2 + t * 0.5 + 0.004),
  ]), ledMat);
  boardGroup.add(led);

  // shot clock face
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.56), shared.clockMat);
  face.rotation.y = -Math.PI / 2;
  face.position.set(bx + 0.045, by + bh + 0.72, 0);
  group.add(face);

  // ---------------- rim (pivot at the board) + net
  const rimPivot = new THREE.Group();
  rimPivot.position.set(bx, C.rimY, 0);
  group.add(rimPivot);
  const rimDX = C.rimX - bx; // negative: rim centre relative to pivot
  const torus = new THREE.TorusGeometry(C.rimR, C.rimTube * 1.15, 10, 40);
  torus.rotateX(Math.PI / 2); torus.translate(rimDX, 0, 0);
  const rimGeo = mergeGeometries([
    torus,
    box(0.2, 0.025, 0.13, -0.1, -0.005, 0),
    box(0.03, 0.15, 0.2, -0.015, -0.05, 0),
    box(0.16, 0.02, 0.02, -0.1, -0.06, 0.07, 0.5), box(0.16, 0.02, 0.02, -0.1, -0.06, -0.07, 0.5),
  ]);
  const rim = new THREE.Mesh(rimGeo, shared.rim);
  rim.castShadow = true;
  rimPivot.add(rim);

  // net geometry
  const netGeo = new THREE.BufferGeometry();
  const nv = NET_RINGS * (NET_SEG + 1);
  const pos = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
  const idx = [];
  for (let i = 0; i < NET_RINGS; i++) {
    for (let j = 0; j <= NET_SEG; j++) {
      const k = i * (NET_SEG + 1) + j;
      uv[k * 2] = j / NET_SEG; uv[k * 2 + 1] = 1 - i / (NET_RINGS - 1);
      if (i < NET_RINGS - 1 && j < NET_SEG) { const a = k, b = k + 1, c = k + NET_SEG + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    }
  }
  netGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  netGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  netGeo.setIndex(idx);
  const netMat = new THREE.MeshBasicMaterial({ map: shared.netTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, color: new THREE.Color(1.15, 1.15, 1.15) });
  const net = new THREE.Mesh(netGeo, netMat);
  net.frustumCulled = false;
  net.renderOrder = 3;
  net.position.set(rimDX, 0, 0);
  rimPivot.add(net);

  // flames (hidden until setFire)
  const flameGeo = new THREE.CylinderGeometry(0.36, 0.2, 1.0, 20, 6, true);
  flameGeo.translate(0, 0.12, 0);
  const flameMat = new THREE.ShaderMaterial({
    vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, uniforms: { uTime: { value: 0 }, uAmt: { value: 0 } },
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.position.set(rimDX, 0, 0);
  flame.visible = false; flame.renderOrder = 4;
  rimPivot.add(flame);

  // ---------------- net / rim simulation
  const N = NET_RINGS;
  const ox = new Float32Array(N), oy = new Float32Array(N), oz = new Float32Array(N), rs = new Float32Array(N).fill(1);
  const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N), vr = new Float32Array(N);
  const restY = new Float32Array(N), restR = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const u = i / (N - 1);
    restY[i] = -NET_LEN * u;
    restR[i] = C.rimR * (1 - 0.46 * Math.pow(u, 0.85)) * (i === 0 ? 1.0 : 0.985);
  }
  let rimAng = 0, rimVel = 0, brdOff = 0, brdVel = 0, fire = 0, fireOn = false, lightOn = false, lightAmt = 0, tLocal = Math.random() * 10;
  const events = [];

  function writeNet() {
    for (let i = 0; i < N; i++) {
      const r = restR[i] * rs[i];
      const y = restY[i] + oy[i];
      for (let j = 0; j <= NET_SEG; j++) {
        const a = (j / NET_SEG) * Math.PI * 2;
        const k = (i * (NET_SEG + 1) + j) * 3;
        // slight scallop between the 12 hooks
        const sc = i === 0 ? 0 : Math.abs(Math.sin(a * 6)) * 0.006 * (1 - i / N);
        pos[k] = ox[i] + Math.cos(a) * r;
        pos[k + 1] = y - sc;
        pos[k + 2] = oz[i] + Math.sin(a) * r;
      }
    }
    netGeo.attributes.position.needsUpdate = true;
  }
  writeNet();

  function step(h) {
    // rim hinge + board shudder
    rimVel += (-rimAng * 3200 - rimVel * 9.5) * h; rimAng += rimVel * h;
    brdVel += (-brdOff * 14000 - brdVel * 16) * h; brdOff += brdVel * h;
    // travelling "ball" events through the net
    for (let e = events.length - 1; e >= 0; e--) {
      const ev = events[e];
      ev.y += ev.speed * h;
      for (let i = 1; i < N; i++) {
        const d = (-restY[i]) - ev.y;
        const w = Math.exp(-(d * d) / (0.07 * 0.07));
        vr[i] += w * ev.s * 95 * h;            // bulge around the ball
        vy[i] -= w * ev.s * ev.speed * 42 * h * (0.4 + i / N);  // drag the cords down with it
        vx[i] += w * ev.dx * 30 * h; vz[i] += w * ev.dz * 30 * h;
      }
      if (ev.y > NET_LEN + 0.2) events.splice(e, 1);
    }
    for (let i = 1; i < N; i++) {
      const u = i / (N - 1);
      // vertical: springy cords, lower rings looser so the tail flicks up through the hoop
      const ky = 900 - 520 * u, cy = 7.5 - 3.0 * u;
      vy[i] += ((oy[i - 1] * 0.92 - oy[i]) * ky - vy[i] * cy) * h;
      const kx = 420 - 200 * u, cx = 5.5;
      vx[i] += ((ox[i - 1] - ox[i]) * kx - ox[i] * 60 - vx[i] * cx) * h;
      vz[i] += ((oz[i - 1] - oz[i]) * kx - oz[i] * 60 - vz[i] * cx) * h;
      vr[i] += ((1 - rs[i]) * 520 + (rs[i - 1] - rs[i]) * 260 - vr[i] * 13) * h;
      ox[i] += vx[i] * h; oy[i] += vy[i] * h; oz[i] += vz[i] * h; rs[i] += vr[i] * h;
      if (rs[i] < 0.35) { rs[i] = 0.35; vr[i] = 0; } else if (rs[i] > 2.2) { rs[i] = 2.2; vr[i] = 0; }
      // cords cannot rise above the rim, except the tail which may flick up through the hoop
      const lim = -restY[i] * 0.94 + (u > 0.55 ? 0.16 * (u - 0.55) / 0.45 : 0);
      if (oy[i] > lim) { oy[i] = lim; vy[i] *= -0.2; } else if (oy[i] < -0.2 * u - 0.02) { oy[i] = -0.2 * u - 0.02; vy[i] *= -0.2; }
      // keep the rings in order (a cord cannot pass through the one above it) unless the tail is flicking up
      const above = restY[i - 1] + oy[i - 1] - 0.006;
      if (restY[i] + oy[i] > above) { oy[i] = above - restY[i]; if (vy[i] > vy[i - 1]) vy[i] = vy[i - 1]; }
      const lat = 0.3 * u + 0.02;
      if (ox[i] > lat) ox[i] = lat; else if (ox[i] < -lat) ox[i] = -lat;
      if (oz[i] > lat) oz[i] = lat; else if (oz[i] < -lat) oz[i] = -lat;
    }
  }

  let active = 0; // seconds of simulation still worth running
  function update(dt, time) {
    tLocal += dt;
    if (dt > 0 && active > 0) {
      let rem = Math.min(dt, 0.05);
      active -= rem;
      const n = Math.max(1, Math.ceil(rem / (1 / 300)));
      const h = rem / n;
      for (let i = 0; i < n; i++) step(h);
      writeNet();
      rimPivot.rotation.z = rimAng;
      boardGroup.position.x = brdOff;
    }
    // fire
    const ft = fireOn ? 1 : 0;
    if (fire !== ft) {
      fire += Math.sign(ft - fire) * Math.min(Math.abs(ft - fire), dt * 4);
      flame.visible = fire > 0.01;
    }
    if (flame.visible) {
      flameMat.uniforms.uTime.value = tLocal; flameMat.uniforms.uAmt.value = fire;
      const fl = 0.8 + 0.2 * Math.sin(tLocal * 31) * Math.sin(tLocal * 17.3);
      netMat.color.setRGB(1.15 + fire * 2.6 * fl, 1.15 + fire * 0.25 * fl, 1.15 - fire * 1.0);
    } else if (netMat.color.r !== 1.15) netMat.color.setRGB(1.15, 1.15, 1.15);
    // buzzer light
    const lt = lightOn ? 1 : 0;
    if (lightAmt !== lt) {
      lightAmt += Math.sign(lt - lightAmt) * Math.min(Math.abs(lt - lightAmt), dt * 14);
      ledMat.color.setRGB(0.05 + lightAmt * 6.0, lightAmt * 0.22, lightAmt * 0.12);
    }
  }

  const rimCenter = new THREE.Vector3(side * C.rimX, C.rimY, 0);
  const api = {
    group, rimCenter, update,
    swish(strength = 1, vyDown = 5) {
      const s = Math.max(0.15, Math.min(1.5, strength));
      const sp = Math.max(2.5, Math.min(12, Math.abs(vyDown) || 5));
      events.push({ y: -0.05, speed: sp, s, dx: (Math.random() - 0.5) * s, dz: (Math.random() - 0.5) * s });
      for (let i = 1; i < N; i++) vy[i] -= s * 0.35 * (i / N);
      active = 2.5;
    },
    shake(strength = 1) {
      const s = Math.max(0, Math.min(1.5, strength));
      rimVel += s * 4.2; brdVel += (Math.random() < 0.5 ? -1 : 1) * s * 1.1;
      for (let i = 1; i < N; i++) {
        const u = i / N;
        vx[i] += (Math.random() - 0.5) * 3.0 * s * u; vz[i] += (Math.random() - 0.5) * 3.0 * s * u; vy[i] += (Math.random() - 0.2) * 2.2 * s * u;
        vr[i] += (Math.random() - 0.5) * 6 * s;
      }
      active = 2.5;
    },
    setFire(on) { fireOn = !!on; },
    setLight(on) { lightOn = !!on; },
    setTeam(tm) { padMat.color.set(teamPalette(tm).loud); },
    dispose() {
      padMesh.geometry.dispose(); padMat.dispose(); metalMesh.geometry.dispose(); glass.geometry.dispose(); led.geometry.dispose(); ledMat.dispose();
      face.geometry.dispose(); badge.geometry.dispose(); rimGeo.dispose(); netGeo.dispose(); netMat.dispose(); flameGeo.dispose(); flameMat.dispose();
    },
  };
  return api;
}

export function createHoopShared(shotClockTex) {
  const netTex = netTexture();
  const brdTex = boardTexture();
  // league roundel
  const bc = makeCanvas(256, 256), bctx = bc.getContext('2d');
  bctx.clearRect(0, 0, 256, 256);
  bctx.fillStyle = '#16092b'; bctx.beginPath(); bctx.arc(128, 128, 122, 0, 7); bctx.fill();
  bctx.strokeStyle = '#ffffff'; bctx.lineWidth = 9; bctx.beginPath(); bctx.arc(128, 128, 108, 0, 7); bctx.stroke();
  bctx.strokeStyle = '#ff5a14'; bctx.lineWidth = 7; bctx.beginPath(); bctx.arc(128, 128, 94, 0, 7); bctx.stroke();
  blockText(bctx, 'RC', 128, 118, 82, { fill: '#ffffff', outline: '#e1261b', outlineW: 0.07, weight: 0.25, track: 0.12, skew: -0.18 });
  blockText(bctx, 'RIM RIOT', 128, 186, 17, { fill: '#ffe45c', weight: 0.2, track: 0.2 });
  const badgeTex = canvasTexture(bc, { aniso: 4 });
  const shared = {
    netTex, brdTex,
    metal: new THREE.MeshStandardMaterial({ color: 0x20232c, roughness: 0.45, metalness: 0.6 }),
    rim: new THREE.MeshStandardMaterial({ color: 0xff4a10, roughness: 0.38, metalness: 0.25, emissive: new THREE.Color(0xff3a08), emissiveIntensity: 0.55 }),
    glass: new THREE.MeshBasicMaterial({ map: brdTex, transparent: true, side: THREE.DoubleSide, depthWrite: false, color: new THREE.Color(0.86, 0.86, 0.86) }),
    clockMat: new THREE.MeshBasicMaterial({ map: shotClockTex, color: new THREE.Color(2.6, 2.6, 2.6) }),
    badge: new THREE.MeshStandardMaterial({ map: badgeTex, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    dispose() { netTex.dispose(); brdTex.dispose(); badgeTex.dispose(); shared.badge.dispose(); shared.metal.dispose(); shared.rim.dispose(); shared.glass.dispose(); shared.clockMat.dispose(); },
  };
  return shared;
}

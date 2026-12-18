// RIM RIOT arena dressing: LED courtside boards + ribbons with invented sponsors, scorer's table,
// centre-hung jumbotron, light rig, roof, banners.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COURT } from '../sim/constants.js';
import { TEAMS, LEAGUE } from '../sim/teams.js';
import { makeCanvas, canvasTexture, teamPalette, blockText, blockTextWidth, segText, fmtClock, mixHex, luminance } from './arena-util.js';
import { BOWL, bowlSteps, ringStrip } from './arena-crowd.js';

const C = COURT;

// Entirely made-up sponsors.
const SPONSORS = [
  { name: 'HYPERFIZZ', tag: 'SODA', bg: '#071a3a', fg: '#35e0ff', ac: '#ff3d8b' },
  { name: 'KRONK KICKS', tag: '', bg: '#1a0707', fg: '#ffffff', ac: '#ff5a14' },
  { name: 'TURBOTACO', tag: 'DRIVE-THRU', bg: '#2a1500', fg: '#ffd21a', ac: '#e3261b' },
  { name: 'MEGAVOLT', tag: 'CELLS', bg: '#0a0a0a', fg: '#c8ff2e', ac: '#ffffff' },
  { name: 'SLAMWICH', tag: 'DELI', bg: '#0c2412', fg: '#fff6d6', ac: '#f2c230' },
  { name: 'ORBITRON', tag: 'TV + HI-FI', bg: '#1b0b3a', fg: '#ff9af0', ac: '#45d0ff' },
  { name: 'GRITGUM', tag: '', bg: '#3a0a22', fg: '#ffffff', ac: '#ffe45c' },
  { name: 'NOVALINE AIR', tag: '', bg: '#04222a', fg: '#7dffd8', ac: '#ffffff' },
];

function ledGrid(ctx, W, H, step = 4, a = 0.32) {
  ctx.fillStyle = `rgba(0,0,0,${a})`;
  for (let x = 0; x < W; x += step) ctx.fillRect(x, 0, 1, H);
  for (let y = 0; y < H; y += step) ctx.fillRect(0, y, W, 1);
}

function sponsorTexture(aniso) {
  const W = 4096, H = 128, c = makeCanvas(W, H), ctx = c.getContext('2d');
  const slot = W / SPONSORS.length;
  SPONSORS.forEach((sp, i) => {
    const x0 = i * slot;
    ctx.fillStyle = sp.bg; ctx.fillRect(x0, 0, slot, H);
    // chevrons at the slot edges
    ctx.fillStyle = sp.ac;
    for (let k = 0; k < 3; k++) {
      const x = x0 + 14 + k * 16;
      ctx.beginPath(); ctx.moveTo(x, 18); ctx.lineTo(x + 9, 18); ctx.lineTo(x + 25, H / 2); ctx.lineTo(x + 9, H - 18); ctx.lineTo(x, H - 18); ctx.lineTo(x + 16, H / 2); ctx.closePath(); ctx.fill();
    }
    const hasTag = !!sp.tag;
    blockText(ctx, sp.name, x0 + slot / 2 + 26, hasTag ? 52 : 64, hasTag ? 56 : 66, { fill: sp.fg, weight: 0.2, track: 0.13, skew: -0.14, maxW: slot - 120 });
    if (hasTag) blockText(ctx, sp.tag, x0 + slot / 2 + 26, 104, 17, { fill: sp.ac, weight: 0.2, track: 0.3, maxW: slot - 140 });
  });
  ledGrid(ctx, W, H, 4, 0.3);
  return canvasTexture(c, { repeatX: true, aniso });
}

function hypeTexture(aniso, teams) {
  const W = 2048, H = 128, c = makeCanvas(W, H), ctx = c.getContext('2d');
  const tex = canvasTexture(c, { repeatX: true, aniso });
  function draw(tms) {
    const p0 = teamPalette(tms[0]), p1 = teamPalette(tms[1]);
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, '#2a0508'); g.addColorStop(0.25, '#3a1200'); g.addColorStop(0.5, '#2a0508'); g.addColorStop(0.75, '#3a1200'); g.addColorStop(1, '#2a0508');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const items = [['RIM RIOT', '#ffffff'], ['*', '#ff5a14'], [LEAGUE.name, '#ffe45c'], ['*', '#ff5a14'],
      [tms[0].abbr + ' VS ' + tms[1].abbr, '#ffffff'], ['*', '#ff5a14'], ['RIM RIOT', '#ffffff'], ['*', '#ff5a14'], ['LIVE', '#ff3d5a'], ['*', '#ff5a14']];
    const hs = 62;
    let total = 0; for (const [t] of items) total += blockTextWidth(t, hs) + 40;
    const k = W / total; let x = 0;
    for (const [t, col] of items) {
      const w = (blockTextWidth(t, hs) + 40) * k;
      blockText(ctx, t, x + w / 2, H / 2, hs, { fill: col, weight: 0.21, track: 0.13, skew: -0.16, maxW: w - 30 });
      x += w;
    }
    ledGrid(ctx, W, H, 4, 0.3);
    tex.needsUpdate = true;
  }
  draw(teams);
  return { tex, draw };
}

// front face quad (facing direction given by a yaw), uv u0..u1
function quadXZ(x0, z0, x1, z1, y0, y1, u0, u1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y1, z0], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([u0, 0, u1, 0, u1, 1, u0, 1], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}
function boxAt(sx, sy, sz, x, y, z, ry = 0) { const g = new THREE.BoxGeometry(sx, sy, sz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; }

export function createProps({ renderer, teams }) {
  const group = new THREE.Group();
  group.name = 'arena.props';
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  const sponsorTex = track(sponsorTexture(aniso));
  const hype = hypeTexture(aniso, teams);
  track(hype.tex);
  // a second view of the sponsor texture scrolling the other way for the ribbons
  const ribbonTex = sponsorTex.clone(); ribbonTex.needsUpdate = true; track(ribbonTex);

  const ledMat = track(new THREE.MeshBasicMaterial({ map: sponsorTex, color: new THREE.Color(1.9, 1.9, 1.9) }));
  const hypeMat = track(new THREE.MeshBasicMaterial({ map: hype.tex, color: new THREE.Color(2.0, 2.0, 2.0) }));
  const ribbonMat = track(new THREE.MeshBasicMaterial({ map: ribbonTex, color: new THREE.Color(1.25, 1.25, 1.25), side: THREE.DoubleSide }));
  const caseMat = track(new THREE.MeshStandardMaterial({ color: 0x0b0d14, roughness: 0.7, metalness: 0.2 }));

  // ---------------- courtside LED boards
  const M = 0.9 * 32; // metres of board per texture repeat (0.9 m tall, 32:1 texture)
  const fronts = [], cases = [];
  const zF = -(C.halfW + C.apron + 0.28), xE = C.halfL + C.apron + 0.32, zN = C.halfW + C.apron + 1.5;
  const H = 0.92, th = 0.14;
  // far side, split around the scorer's table
  fronts.push(quadXZ(-13.6, zF, -4.5, zF, 0.04, H, -13.6 / M, -4.5 / M));
  fronts.push(quadXZ(4.5, zF, 13.6, zF, 0.04, H, 4.5 / M, 13.6 / M));
  cases.push(boxAt(9.2, H + 0.04, th, -9.05, (H + 0.04) / 2, zF - th / 2 - 0.004), boxAt(9.2, H + 0.04, th, 9.05, (H + 0.04) / 2, zF - th / 2 - 0.004));
  // ends (facing the court)
  fronts.push(quadXZ(-xE, 9.0, -xE, -9.0, 0.04, H, 1.0, 1.0 + 18 / M));
  fronts.push(quadXZ(xE, -9.0, xE, 9.0, 0.04, H, 2.0, 2.0 + 18 / M));
  cases.push(boxAt(th, H + 0.04, 18.1, -xE - th / 2 - 0.004, (H + 0.04) / 2, 0), boxAt(th, H + 0.04, 18.1, xE + th / 2 + 0.004, (H + 0.04) / 2, 0));
  // near side: low boards, LED faces the court (broadcast sees their dark backs)
  const HN = 0.46;
  fronts.push(quadXZ(13.6, zN, -13.6, zN, 0.04, HN, 3.0, 3.0 + 27.2 / (M * HN / H)));
  cases.push(boxAt(27.3, HN + 0.04, th, 0, (HN + 0.04) / 2, zN + th / 2 + 0.004));
  const boards = new THREE.Mesh(mergeGeometries(fronts), ledMat);
  boards.name = 'arena.ledBoards';
  group.add(boards);

  // ---------------- scorer's table (far side, centre)
  const tz = zF - 0.35;
  cases.push(boxAt(8.6, 0.8, 0.95, 0, 0.4, tz - 0.02));
  cases.push(boxAt(8.9, 0.05, 1.1, 0, 0.82, tz));
  for (let i = -3; i <= 3; i++) cases.push(boxAt(0.5, 0.34, 0.06, i * 1.15, 1.02, tz - 0.1, 0));
  const casing = new THREE.Mesh(mergeGeometries(cases), caseMat);
  casing.name = 'arena.casing';
  casing.castShadow = false; casing.receiveShadow = true;
  group.add(casing);
  const tableFront = new THREE.Mesh(quadXZ(-4.3, tz + 0.465, 4.3, tz + 0.465, 0.06, 0.76, 0, 8.6 / (0.7 * 16)), hypeMat);
  tableFront.name = 'arena.tableLED';
  group.add(tableFront);

  // ---------------- LED ribbons on the fascias
  const sA = bowlSteps[BOWL.split - 1], sB = bowlSteps[BOWL.split];
  const mid = ringStrip(BOWL.split * BOWL.rowD - 0.05, (nf) => sA.y(nf) + (sB.y(nf) - sA.y(nf)) * 0.56, (nf) => sA.y(nf) + (sB.y(nf) - sA.y(nf)) * 0.93, 0.95 * 32);
  const dU = BOWL.NL * BOWL.rowD + BOWL.walk - 0.05;
  const upper = ringStrip(dU, () => BOWL.upperBase - 1.3, () => BOWL.upperBase - 0.3, 1.0 * 32);
  const ribbons = new THREE.Mesh(mergeGeometries([mid, upper]), ribbonMat);
  ribbons.name = 'arena.ribbons';
  group.add(ribbons);
  // thin accent light lines: top of the front wall and under the upper deck
  const s0 = bowlSteps[0];
  const accentGeo = mergeGeometries([
    ringStrip(-0.03, (nf) => s0.y(nf) - 0.09, (nf) => s0.y(nf) - 0.02, 1),
    ringStrip(dU - 0.02, () => BOWL.upperBase - 0.22, () => BOWL.upperBase - 0.1, 1),
  ]);
  const accentMat = track(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.5, 0.12), side: THREE.DoubleSide }));
  const accents = new THREE.Mesh(accentGeo, accentMat);
  accents.name = 'arena.accents';
  group.add(accents);

  // ---------------- jumbotron
  const JW = 1024, JH = 576, jc = makeCanvas(JW, JH), jctx = jc.getContext('2d');
  const jTex = track(canvasTexture(jc, { aniso }));
  const jumbo = new THREE.Group();
  jumbo.name = 'arena.jumbotron';
  const JY = 15.6, JS = 6.6, JHt = 3.7;
  jumbo.position.set(0, JY, 0);
  const core = [boxAt(JS, JHt + 0.5, JS, 0, 0, 0), boxAt(JS * 0.8, 0.5, JS * 0.8, 0, -JHt / 2 - 0.45, 0), boxAt(JS * 0.9, 0.4, JS * 0.9, 0, JHt / 2 + 0.4, 0)];
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) core.push(boxAt(0.06, BOWL.ceil - JY - JHt / 2, 0.06, sx * 2.6, (BOWL.ceil - JY - JHt / 2) / 2 + JHt / 2, sz * 2.6));
  const jCore = new THREE.Mesh(mergeGeometries(core), caseMat);
  jumbo.add(jCore);
  const screens = [];
  for (let i = 0; i < 4; i++) {
    const g = new THREE.PlaneGeometry(JS - 0.4, JHt);
    g.rotateX(0.09);
    g.translate(0, 0, JS / 2 + 0.03 + 0.16);
    g.rotateY(i * Math.PI / 2);
    screens.push(g);
  }
  const jScreenMat = track(new THREE.MeshBasicMaterial({ map: jTex, color: new THREE.Color(1.7, 1.7, 1.7) }));
  const jScreens = new THREE.Mesh(mergeGeometries(screens), jScreenMat);
  jumbo.add(jScreens);
  const ringA = new THREE.CylinderGeometry(4.5, 4.05, 0.62, 56, 1, true); ringA.translate(0, -JHt / 2 - 0.5, 0);
  const ringB = new THREE.CylinderGeometry(4.95, 4.6, 0.5, 56, 1, true); ringB.translate(0, JHt / 2 + 0.45, 0);
  for (const r of [ringA, ringB]) { const uv = r.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 3); }
  const jRing = new THREE.Mesh(mergeGeometries([ringA, ringB]), hypeMat);
  jumbo.add(jRing);
  group.add(jumbo);

  let jKey = '';
  let jTeams = teams;
  function drawJumbo(s) {
    const sc = (s && s.score) || [0, 0];
    const ck = fmtClock(s ? s.clock : 0);
    const q = s && s.quarter ? s.quarter : 1;
    const shot = Math.max(0, Math.ceil(((s && s.shotClock !== undefined && s.shotClock !== null) ? s.shotClock : 24) - 1e-4));
    const key = [sc[0], sc[1], ck, q, shot, jTeams[0].id, jTeams[1].id].join('|');
    if (key === jKey) return;
    jKey = key;
    const ctx = jctx, W = JW, Hh = JH;
    ctx.fillStyle = '#05060c'; ctx.fillRect(0, 0, W, Hh);
    const side = (tm, x0, sign, score) => {
      const pal = teamPalette(tm);
      const g = ctx.createLinearGradient(x0, 0, x0 + 372, Hh);
      g.addColorStop(0, pal.loud); g.addColorStop(1, mixHex(pal.loud, pal.dark, 0.75));
      ctx.fillStyle = g; ctx.fillRect(x0, 92, 372, Hh - 92 - 20);
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(x0, 92, 372, 120);
      const txt = luminance(pal.loud) > 0.55 ? pal.dark : '#ffffff';
      blockText(ctx, tm.abbr, x0 + 186, 152, 78, { fill: '#ffffff', outline: '#000000', outlineW: 0.06, weight: 0.24, track: 0.16, skew: -0.14, maxW: 330 });
      blockText(ctx, String(score), x0 + 186, 372, 230, { fill: txt, outline: luminance(pal.loud) > 0.55 ? '#ffffff' : '#000000', outlineW: 0.035, weight: 0.21, track: 0.12, maxW: 340 });
    };
    side(jTeams[0], 18, -1, sc[0]);
    side(jTeams[1], W - 18 - 372, 1, sc[1]);
    // header
    ctx.fillStyle = '#10121c'; ctx.fillRect(0, 0, W, 78);
    blockText(ctx, 'RIM RIOT', W / 2, 40, 44, { fill: '#ffffff', outline: '#e1261b', outlineW: 0.08, weight: 0.24, track: 0.12, skew: -0.2 });
    blockText(ctx, jTeams[0].name, 204, 40, 30, { fill: '#cfd6e6', weight: 0.2, track: 0.14, maxW: 300 });
    blockText(ctx, jTeams[1].name, W - 204, 40, 30, { fill: '#cfd6e6', weight: 0.2, track: 0.14, maxW: 300 });
    // centre column
    ctx.fillStyle = '#0a0b12'; ctx.fillRect(404, 92, 216, Hh - 112);
    blockText(ctx, q > 4 ? 'OT' + (q > 5 ? q - 4 : '') : 'Q' + q, W / 2, 138, 52, { fill: '#ffe45c', weight: 0.22, track: 0.14 });
    blockText(ctx, ck, W / 2, 262, 84, { fill: '#ffc21a', weight: 0.2, track: 0.14, maxW: 200 });
    blockText(ctx, 'SHOT', W / 2, 372, 22, { fill: '#8f97ab', weight: 0.2, track: 0.3 });
    blockText(ctx, String(shot), W / 2, 458, 100, { fill: shot <= 5 ? '#ff2a12' : '#ff7a1a', weight: 0.2, track: 0.14 });
    ledGrid(ctx, W, Hh, 4, 0.22);
    jTex.needsUpdate = true;
  }
  drawJumbo({ score: [0, 0], clock: 120, quarter: 1, shotClock: 24 });

  // ---------------- light rig over the court
  const RY = 21.0;
  const truss = [], lamps = [];
  for (const z of [-8.2, -2.8, 2.8, 8.2]) truss.push(boxAt(33, 0.35, 0.35, 0, RY + 0.4, z));
  for (const x of [-16, -8, 0, 8, 16]) truss.push(boxAt(0.3, 0.3, 17, x, RY + 0.4, 0));
  for (const z of [-8.2, -2.8, 2.8, 8.2]) {
    for (let i = 0; i < 12; i++) {
      const x = -15.4 + i * 2.8;
      truss.push(boxAt(0.8, 0.42, 0.8, x, RY + 0.05, z));
      const d = new THREE.CircleGeometry(0.3, 12); d.rotateX(Math.PI / 2); d.translate(x, RY - 0.17, z);
      lamps.push(d);
    }
  }
  const trussMesh = new THREE.Mesh(mergeGeometries(truss), track(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.013, 0.02) })));
  trussMesh.name = 'arena.truss';
  group.add(trussMesh);
  const lampMat = track(new THREE.MeshBasicMaterial({ color: new THREE.Color(7.5, 7.0, 6.2) }));
  const lampMesh = new THREE.Mesh(mergeGeometries(lamps), lampMat);
  lampMesh.name = 'arena.lamps';
  group.add(lampMesh);

  // ---------------- roof: dark steelwork with a few catwalk lamps
  const rc = makeCanvas(1024, 1024), rctx = rc.getContext('2d');
  rctx.fillStyle = '#04050a'; rctx.fillRect(0, 0, 1024, 1024);
  rctx.strokeStyle = '#0d111d'; rctx.lineWidth = 7;
  for (let i = 0; i <= 16; i++) { rctx.beginPath(); rctx.moveTo(i * 64, 0); rctx.lineTo(i * 64, 1024); rctx.stroke(); rctx.beginPath(); rctx.moveTo(0, i * 64); rctx.lineTo(1024, i * 64); rctx.stroke(); }
  rctx.strokeStyle = '#090c15'; rctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { rctx.beginPath(); rctx.moveTo(i * 64, j * 64); rctx.lineTo(i * 64 + 64, j * 64 + 64); rctx.moveTo(i * 64 + 64, j * 64); rctx.lineTo(i * 64, j * 64 + 64); rctx.stroke(); }
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { if ((i * 7 + j * 3) % 5 !== 0) continue; rctx.fillStyle = (i + j) % 3 ? '#8fa2c8' : '#c8b48f'; rctx.beginPath(); rctx.arc(i * 64 + 32, j * 64 + 32, 3.2, 0, 7); rctx.fill(); }
  const roofTex = track(canvasTexture(rc, { aniso }));
  const roofGeo = new THREE.PlaneGeometry(112, 104); roofGeo.rotateX(Math.PI / 2); roofGeo.translate(0, BOWL.ceil, BOWL.ZC);
  const roof = new THREE.Mesh(roofGeo, track(new THREE.MeshBasicMaterial({ map: roofTex, color: new THREE.Color(1.6, 1.6, 1.6) })));
  roof.name = 'arena.roof';
  group.add(roof);

  // ---------------- near-side wall: two decks of suites + press gantry (only seen by reverse-angle replays)
  const wc = makeCanvas(2048, 512), wctx = wc.getContext('2d');
  wctx.fillStyle = '#070912'; wctx.fillRect(0, 0, 2048, 512);
  for (let row = 0; row < 2; row++) {
    const y0 = 70 + row * 210, hh = 120;
    for (let i = 0; i < 16; i++) {
      const x0 = i * 128 + 10, ww = 108;
      const g = wctx.createLinearGradient(0, y0, 0, y0 + hh);
      const warm = (i + row) % 3 === 0;
      g.addColorStop(0, warm ? '#ffd9a0' : '#bfe0ff'); g.addColorStop(1, warm ? '#7a4a20' : '#27456e');
      wctx.fillStyle = g; wctx.fillRect(x0, y0, ww, hh);
      wctx.fillStyle = '#0a0c14';
      for (let k = 0; k < 5; k++) { const px = x0 + 10 + ((i * 37 + k * 23 + row * 11) % 90), ph = 26 + ((i * 13 + k * 7) % 22); wctx.beginPath(); wctx.arc(px, y0 + hh - ph, 7, 0, 7); wctx.fill(); wctx.fillRect(px - 9, y0 + hh - ph + 5, 18, ph); }
      wctx.fillStyle = '#05060b'; wctx.fillRect(x0 + ww / 2 - 2, y0, 4, hh);
    }
    wctx.fillStyle = row ? '#ff5a14' : '#35e0ff'; wctx.fillRect(0, y0 + hh + 18, 2048, 6);
  }
  const wallTex = track(canvasTexture(wc, { repeatX: true, aniso }));
  const sW = bowlSteps[BOWL.NL];
  const wallGeo = ringStrip(BOWL.NL * BOWL.rowD + BOWL.walk - 0.09, (nf) => sW.y(nf) + 0.5, () => BOWL.upperBase - 1.45, 36, { segFilter: (si) => si >= 3 && si <= 5 });
  const suiteMat = track(new THREE.MeshBasicMaterial({ map: wallTex, color: new THREE.Color(0.9, 0.9, 0.9), side: THREE.DoubleSide }));
  const suites = new THREE.Mesh(wallGeo, suiteMat);
  suites.name = 'arena.suites';
  group.add(suites);

  // ---------------- haze: soft additive light cones from the rig
  const coneGeo = [];
  const conePts = [[-12.6, -8.2, -8, -3], [-4.2, -8.2, -2, -2], [4.2, -8.2, 3, -3], [12.6, -8.2, 9, -2], [-12.6, 8.2, -9, 3], [-4.2, 8.2, -3, 2.5], [4.2, 8.2, 2, 3], [12.6, 8.2, 8, 2.5]];
  for (const [x, z, tx, tz] of conePts) {
    const hgt = RY - 0.3;
    const g = new THREE.CylinderGeometry(0.35, 4.6, hgt, 20, 1, true);
    g.translate(0, -hgt / 2, 0);
    // lean the cone toward its target on the floor
    const dx = tx - x, dz = tz - z;
    const pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) { const k = -pa.getY(i) / hgt; pa.setX(i, pa.getX(i) + dx * k); pa.setZ(i, pa.getZ(i) + dz * k); }
    g.translate(x, RY - 0.2, z);
    g.computeVertexNormals();
    coneGeo.push(g);
  }
  const coneMat = track(new THREE.ShaderMaterial({
    uniforms: { uAmt: { value: 0.036 }, uTop: { value: RY } },
    vertexShader: /* glsl */`
      varying vec3 vN; varying vec3 vV; varying float vH;
      uniform float uTop;
      void main() {
        vec4 wp = modelMatrix * vec4( position, 1.0 );
        vN = normalize( mat3( modelMatrix ) * normal );
        vV = normalize( cameraPosition - wp.xyz );
        vH = wp.y / uTop;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vN; varying vec3 vV; varying float vH;
      uniform float uAmt;
      void main() {
        float f = abs( dot( normalize( vN ), normalize( vV ) ) );
        float a = pow( f, 2.5 ) * smoothstep( 0.02, 0.5, vH ) * ( 0.35 + 0.65 * vH ) * uAmt;
        gl_FragColor = vec4( vec3( 0.75, 0.85, 1.0 ) * a, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }));
  const cones = new THREE.Mesh(mergeGeometries(coneGeo), coneMat);
  cones.name = 'arena.haze';
  cones.renderOrder = 5;
  group.add(cones);

  // ---------------- championship banners in the rafters (all six clubs of the circuit)
  const BW = 256, BH = 448, bc = makeCanvas(BW * TEAMS.length, BH), bctx = bc.getContext('2d');
  TEAMS.forEach((tm, i) => {
    const pal = teamPalette(tm), x0 = i * BW;
    bctx.fillStyle = pal.dark; bctx.fillRect(x0, 0, BW, BH);
    bctx.fillStyle = pal.loud; bctx.fillRect(x0 + 14, 14, BW - 28, BH - 28);
    bctx.fillStyle = mixHex(pal.dark, '#000000', 0.2); bctx.fillRect(x0 + 26, 26, BW - 52, BH - 52);
    blockText(bctx, tm.abbr, x0 + BW / 2, 120, 84, { fill: pal.loud === pal.dark ? pal.light : pal.loud, outline: '#ffffff', outlineW: 0.05, weight: 0.24, track: 0.14, skew: -0.12, maxW: BW - 70 });
    blockText(bctx, tm.name, x0 + BW / 2, 214, 30, { fill: '#ffffff', weight: 0.2, track: 0.16, maxW: BW - 70 });
    blockText(bctx, 'CIRCUIT', x0 + BW / 2, 286, 24, { fill: pal.trim, weight: 0.2, track: 0.2, maxW: BW - 80 });
    blockText(bctx, 'CHAMPS', x0 + BW / 2, 326, 24, { fill: pal.trim, weight: 0.2, track: 0.2, maxW: BW - 80 });
    blockText(bctx, "'" + String(88 + ((i * 7) % 9)), x0 + BW / 2, 386, 40, { fill: '#ffffff', weight: 0.22, track: 0.14 });
  });
  const bannerTex = track(canvasTexture(bc, { aniso }));
  const bg = [];
  TEAMS.forEach((tm, i) => {
    for (const sgn of [-1, 1]) {
      const g = new THREE.PlaneGeometry(2.3, 4.0);
      const uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setX(k, (i + uv.getX(k)) / TEAMS.length);
      if (sgn > 0) g.rotateY(Math.PI);
      g.translate((i - (TEAMS.length - 1) / 2) * 4.6 * (sgn < 0 ? 1 : -1), 19.6, sgn < 0 ? -11.5 : 14.0);
      bg.push(g);
    }
  });
  const banners = new THREE.Mesh(mergeGeometries(bg), track(new THREE.MeshBasicMaterial({ map: bannerTex, color: new THREE.Color(0.5, 0.5, 0.5), side: THREE.DoubleSide })));
  banners.name = 'arena.banners';
  group.add(banners);

  let scroll = 0, cheerAmt = 0;
  const tmpC = new THREE.Color(), teamCol = [new THREE.Color(), new THREE.Color()];
  function update(dt, s) {
    scroll += dt;
    sponsorTex.offset.x = (scroll * 0.035) % 1;
    ribbonTex.offset.x = (-scroll * 0.02) % 1;
    hype.tex.offset.x = (scroll * 0.06) % 1;
    drawJumbo(s);
    const ex = s && typeof s.excitement === 'number' ? s.excitement : 0.2;
    // big moments: ribbons surge in the cheering team's colour, haze thickens a touch
    const ct = s && typeof s.cheerTeam === 'number' ? s.cheerTeam : -1;
    const want = ct >= 0 && ex > 0.6 ? Math.min(1, (ex - 0.6) * 3.5) : 0;
    cheerAmt += (want - cheerAmt) * Math.min(1, dt * 6);
    const pulse = 1 + 0.3 * Math.max(0, ex - 0.6) * (0.5 + 0.5 * Math.sin(scroll * 12));
    ribbonMat.color.setScalar(1.25 * pulse);
    if (cheerAmt > 0.003) {
      const strobe = 0.75 + 0.25 * Math.sin(scroll * 18);
      tmpC.copy(ct === 1 ? teamCol[1] : teamCol[0]).multiplyScalar(3.4 * strobe).addScalar(0.25);
      ribbonMat.color.lerp(tmpC, cheerAmt * 0.92);
    }
    coneMat.uniforms.uAmt.value = 0.036 * (1 + 0.5 * Math.max(0, ex - 0.5));
  }
  function setTeams(tms) {
    jTeams = tms; jKey = ''; hype.draw(tms);
    teamCol[0].set(teamPalette(tms[0]).loud); teamCol[1].set(teamPalette(tms[1]).loud);
    accentMat.color.copy(teamCol[0]).multiplyScalar(1.6);
  }
  setTeams(teams);
  function dispose() {
    group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    for (const d of disposables) d.dispose();
  }
  return { group, update, setTeams, dispose, roof, lampMesh, trussMesh, banners, jumbo, ribbons, boards, casing, cones, suites, coneMat, ribbonMat };
}

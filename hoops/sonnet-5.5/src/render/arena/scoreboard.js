// Hanging four-sided jumbotron over centre court. One 512x288 canvas shared by all four screens, redrawn only when its
// content changes (scores, clock seconds, shot clock, quarter, hype animation tick).
import * as THREE from 'three';
import { makeCanvas, hexCss, shade, lum, drawBallLogo } from './textures.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { drawText, drawTextC, textWidth } from './font.js';

const W = 512, H = 288;

function fmtClock(c) {
  c = Math.max(0, c ?? 0);
  if (c < 10) return c.toFixed(1);
  const m = Math.floor(c / 60), s = Math.floor(c % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function createScoreboard({ group }) {
  const canvas = makeCanvas(W, H);
  const g = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const cy = 9.3;
  const root = new THREE.Group();
  root.position.set(0, cy, 0);
  group.add(root);
  const metal = new THREE.MeshStandardMaterial({ color: 0x1a1c26, metalness: 0.8, roughness: 0.4 });
  const T = (g, x, y, z) => { g.translate(x, y, z); return g; };
  const keel = new THREE.ConeGeometry(2.4, 0.9, 4, 1, true); keel.rotateY(Math.PI / 4); keel.rotateX(Math.PI); keel.translate(0, -2.25, 0);
  const bodyGeo = mergeGeometries([new THREE.BoxGeometry(4.5, 2.9, 4.5), T(new THREE.BoxGeometry(4.9, 0.3, 4.9), 0, 1.6, 0), T(new THREE.BoxGeometry(4.9, 0.35, 4.9), 0, -1.62, 0), keel], false);
  root.add(new THREE.Mesh(bodyGeo, metal));
  const screenMat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.5, 1.5, 1.5) });
  const neonA = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 1.5, 2.0) }), neonB = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 0.2, 1.2) });
  const screens = [], bezA = [], bezB = [];
  for (let i = 0; i < 4; i++) {
    const ry = (i * Math.PI) / 2;
    const place = (g) => { g.rotateY(ry); return g; };
    screens.push(place(T(new THREE.PlaneGeometry(4.2, 2.36), 0, 0.05, 2.262)));
    for (const [w, h, x, y, list] of [[4.3, 0.06, 0, 1.26, bezA], [4.3, 0.06, 0, -1.16, bezB], [0.06, 2.4, -2.14, 0.05, bezA], [0.06, 2.4, 2.14, 0.05, bezB]]) {
      list.push(place(T(new THREE.BoxGeometry(w, h, 0.05), x, y, 2.26)));
    }
  }
  const screenGeo = mergeGeometries(screens, false), bezAGeo = mergeGeometries(bezA, false), bezBGeo = mergeGeometries(bezB, false);
  root.add(new THREE.Mesh(screenGeo, screenMat), new THREE.Mesh(bezAGeo, neonA), new THREE.Mesh(bezBGeo, neonB));
  // underside ring of lights
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.05, 6, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.2, 0.4) }));
  ring.rotation.x = Math.PI / 2; ring.position.y = -1.8;
  root.add(ring);

  const k = {};
  const msg = { t: 0, text: '', fg: 0xffffff, bg: 0xc8102e };
  let animT = 0;
  function draw(env, sides, hype) {
    const [a, b] = sides;
    const abbrA = env.teamNames?.[0] ?? a.team.abbr, abbrB = env.teamNames?.[1] ?? b.team.abbr;
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0d1236'); grad.addColorStop(1, '#04060f');
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(80,120,255,0.07)'; g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x < W; x += 32) { g.moveTo(x, 0); g.lineTo(x, H); }
    for (let y = 0; y < H; y += 32) { g.moveTo(0, y); g.lineTo(W, y); }
    g.stroke();
    drawTextC(g, 'RIM RIOT STREET LEAGUE', W / 2, 8, 2, '#ffb84a');
    // clock
    const clk = fmtClock(env.clock);
    const urgent = (env.clock ?? 99) < 10;
    drawTextC(g, clk, W / 2, 28, 10, urgent ? '#ff3a2a' : '#ffd23a');
    // team panels
    const panel = (x, tm, score, abbr) => {
      const c = tm.colors;
      const gr = g.createLinearGradient(x, 106, x, 240);
      gr.addColorStop(0, hexCss(shade(c.primary, 0.95))); gr.addColorStop(1, hexCss(shade(c.primary, 0.45)));
      g.fillStyle = gr;
      g.fillRect(x, 106, 240, 124);
      g.fillStyle = hexCss(c.secondary);
      g.fillRect(x, 106, 240, 6); g.fillRect(x, 224, 240, 6);
      const light = lum(c.primary) > 0.7;
      const tc = light ? '#10142a' : '#ffffff';
      drawText(g, abbr, x + 12, 120, 5, tc);
      const s = String(score ?? 0);
      drawTextC(g, s, x + 120 + 20, 146, 12, tc);
    };
    panel(10, a, env.scores?.[0], abbrA);
    panel(262, b, env.scores?.[1], abbrB);
    g.fillStyle = hexCss(a.colors.primary); g.fillRect(10, 40, 8, 52);
    g.fillStyle = hexCss(b.colors.primary); g.fillRect(W - 18, 40, 8, 52);
    drawText(g, abbrA, 28, 52, 5, '#e8ecff');
    drawText(g, abbrB, W - 28 - textWidth(abbrB, 5), 52, 5, '#e8ecff');
    // bottom bar
    g.fillStyle = '#0a0d24'; g.fillRect(0, 238, W, 50);
    const q = env.quarter ?? 1;
    drawText(g, q > 4 ? (q === 5 ? 'OT' : (q - 4) + 'OT') : 'Q' + q, 18, 250, 4, '#19e6ff');
    const sc = env.shotClock;
    if (sc != null) {
      const low = sc < 5;
      drawTextC(g, 'SHOT ' + (low ? sc.toFixed(1) : Math.ceil(sc)), W / 2 + 10, 250, 4, low && Math.floor(animT * 4) % 2 ? '#ffffff' : '#ff4a3a');
    }
    if (msg.t > 0) {
      g.fillStyle = hexCss(msg.bg); g.fillRect(0, 238, W, 50);
      drawTextC(g, msg.text, W / 2, 248, msg.text.length > 12 ? 4 : 5, hexCss(msg.fg));
    } else if (hype) {
      const hs = Math.floor(animT * 3) % 2 ? 'ON FIRE!' : 'HEAT UP!';
      drawText(g, hs, W - 18 - textWidth(hs, 4), 250, 4, '#ff8a1f');
      drawBallLogo(g, W - 118, 262, 12);
    } else {
      drawText(g, 'RIOT!', W - 18 - textWidth('RIOT!', 4), 250, 4, '#9aa7ff');
    }
    // scanlines
    g.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
    tex.needsUpdate = true;
  }

  let sides = null;
  return {
    setTeams(s) { sides = s; k.a0 = -1; },
    /** Big message in the bottom bar for `secs` seconds. */
    message(text, fg = 0xffe14a, bg = 0xc8102e, secs = 2.2) { msg.text = text; msg.fg = fg; msg.bg = bg; msg.t = secs; k.a0 = -1; },
    update(dt, env) {
      animT += dt;
      if (msg.t > 0) { msg.t -= dt; if (msg.t <= 0) k.a0 = -1; }
      if (!sides) return;
      const hype = (env.excitement ?? 0) > 0.82;
      const sc = env.shotClock;
      const shotKey = sc == null ? -1 : sc < 5 ? Math.round(sc * 10) : Math.ceil(sc);
      const clkKey = Math.floor((env.clock ?? 0) < 10 ? (env.clock ?? 0) * 10 : (env.clock ?? 0));
      const blink = (sc != null && sc < 5) ? Math.floor(animT * 4) : 0;
      const hypeTick = hype ? Math.floor(animT * 3) : -1;
      const urgentClk = (env.clock ?? 99) < 10 ? 1 : 0;
      const a0 = env.scores?.[0], a1 = env.scores?.[1];
      if (a0 === k.a0 && a1 === k.a1 && clkKey === k.clk && env.quarter === k.q && shotKey === k.shot && blink === k.blink && hypeTick === k.hype && urgentClk === k.urg) return;
      k.a0 = a0; k.a1 = a1; k.clk = clkKey; k.q = env.quarter; k.shot = shotKey; k.blink = blink; k.hype = hypeTick; k.urg = urgentClk;
      draw(env, sides, hype);
    },
    root,
    dispose() { tex.dispose(); screenMat.dispose(); metal.dispose(); group.remove(root); },
  };
}

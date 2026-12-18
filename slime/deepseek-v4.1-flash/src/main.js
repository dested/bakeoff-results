import {
  FS_VERT, INIT_FRAG, AGENT_FRAG, DEPOSIT_VERT, DEPOSIT_FRAG, FIELD_FRAG,
  SCENE_FRAG, SPARK_VERT, SPARK_FRAG, BRIGHT_FRAG, DOWN_FRAG, BLUR_FRAG, COMPOSITE_FRAG,
} from './shaders.js';
import { Sonic } from './audio.js';
import { Film, filmIntensity } from './film.js';

const AGENT_W = 1024;
const AGENT_H = 1024;
const MAX_AGENTS = AGENT_W * AGENT_H;
const STEP = 1 / 60;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

const params = new URLSearchParams(location.search);
const FILM = params.get('film') === '1' || params.get('film') === 'true';
const DBG_AGENTS = params.has('agents') ? parseInt(params.get('agents'), 10) : 0;
const DBG_WARM = params.has('warm') ? parseInt(params.get('warm'), 10) : null;
const DBG_SPEED = params.has('speed') ? parseFloat(params.get('speed')) : 1;
const CAPTURE = params.get('capture') === '1';

const body = document.body;
if (FILM) body.classList.add('film');
if (params.get('ui') === '0') body.classList.add('ui-hidden');

const canvas = document.getElementById('gl');
const brushEl = document.getElementById('brush');
const dockEl = document.getElementById('dock');
const hintEl = document.getElementById('hint');
const soundBtn = document.getElementById('sound');
const fatalEl = document.getElementById('fatal');
const fatalMsg = document.getElementById('fatal-msg');

const slime = {
  agents: 0,
  species: 3,
  fps: 0,
  frameMs: 0,
  mode: 'feed',
  seedSpecies: 0,
  paused: false,
  film: FILM,
  ready: false,
  audio: 'off',
  rms: 0,
  activeRows: 0,
  warmSteps: 0,
  field: [0, 0],
  render: [0, 0],
  adaptiveDrops: 0,
  filmT: 0,
  error: null,
};
window.__slime = slime;

function fatal(msg) {
  slime.error = msg;
  if (fatalEl) {
    fatalEl.hidden = false;
    if (fatalMsg) fatalMsg.textContent = msg;
  }
  console.error('[LUMEN]', msg);
}

// ---------------------------------------------------------------------------
// WebGL boot
// ---------------------------------------------------------------------------
let gl = null;
try {
  gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: CAPTURE,
    powerPreference: 'high-performance',
    desynchronized: true,
  });
} catch (e) {
  gl = null;
}
if (!gl) {
  fatal('This browser or device could not create a WebGL2 context. LUMEN simulates over a million agents on the GPU and needs WebGL2 with float render targets.');
  throw new Error('no webgl2');
}
const extCBF = gl.getExtension('EXT_color_buffer_float');
if (!extCBF) {
  fatal('WebGL2 float render targets (EXT_color_buffer_float) are not available on this device.');
  throw new Error('no float render targets');
}

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  slime.ready = false;
  slime.error = 'context lost';
  running = false;
});
canvas.addEventListener('webglcontextrestored', () => {
  slime.error = null;
  try {
    boot();
  } catch (err) {
    fatal(String(err && err.message ? err.message : err));
  }
});

// ---------------------------------------------------------------------------
// Shader helpers
// ---------------------------------------------------------------------------
function compileShader(type, src, name) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(sh) || 'unknown compile error';
    gl.deleteShader(sh);
    throw new Error(`Shader ${name} failed: ${info}`);
  }
  return sh;
}

function makeProgram(vsSrc, fsSrc, name) {
  const vs = compileShader(gl.VERTEX_SHADER, vsSrc, name + '.vert');
  const fs = compileShader(gl.FRAGMENT_SHADER, fsSrc, name + '.frag');
  const p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(p) || 'unknown link error';
    gl.deleteProgram(p);
    throw new Error(`Program ${name} failed: ${info}`);
  }
  const locs = new Map();
  return {
    p,
    u(n) {
      if (!locs.has(n)) locs.set(n, gl.getUniformLocation(p, n));
      return locs.get(n);
    },
  };
}

function makeTex(w, h, internalFormat, format, type, filter, wrap) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null);
  return t;
}

function makeFBO(tex) {
  const f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (st !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error(`Framebuffer incomplete (0x${st.toString(16)})`);
  }
  return f;
}

let P = null; // programs
let vaoEmpty = null;

function initGL() {
  vaoEmpty = gl.createVertexArray();
  gl.bindVertexArray(vaoEmpty);
  P = {
    init: makeProgram(FS_VERT, INIT_FRAG, 'init'),
    agent: makeProgram(FS_VERT, AGENT_FRAG, 'agent'),
    deposit: makeProgram(DEPOSIT_VERT, DEPOSIT_FRAG, 'deposit'),
    field: makeProgram(FS_VERT, FIELD_FRAG, 'field'),
    scene: makeProgram(FS_VERT, SCENE_FRAG, 'scene'),
    spark: makeProgram(SPARK_VERT, SPARK_FRAG, 'spark'),
    bright: makeProgram(FS_VERT, BRIGHT_FRAG, 'bright'),
    down: makeProgram(FS_VERT, DOWN_FRAG, 'down'),
    blur: makeProgram(FS_VERT, BLUR_FRAG, 'blur'),
    composite: makeProgram(FS_VERT, COMPOSITE_FRAG, 'composite'),
  };
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.disable(gl.BLEND);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
}

function bindTex(unit, tex, loc) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  if (loc) gl.uniform1i(loc, unit);
}

function drawTri() {
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

// ---------------------------------------------------------------------------
// Sizing & resources
// ---------------------------------------------------------------------------
function computeSizes() {
  const cssW = Math.max(1, window.innerWidth);
  const cssH = Math.max(1, window.innerHeight);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const aspect = cssW / cssH;

  let fh = Math.round(cssH * Math.min(dpr, 1.5));
  fh = clamp(fh, 360, 1080);
  let fw = Math.round(fh * aspect);
  if (fw > 1920) {
    fw = 1920;
    fh = Math.round(fw / aspect);
  }
  fw = Math.max(320, fw);
  if (fw * fh > 1920 * 1080) {
    const s = Math.sqrt((1920 * 1080) / (fw * fh));
    fw = Math.round(fw * s);
    fh = Math.round(fh * s);
  }
  fw -= fw % 2;
  fh -= fh % 2;
  fw = Math.max(64, fw);
  fh = Math.max(64, fh);

  let rw = Math.round(cssW * dpr);
  let rh = Math.round(cssH * dpr);
  const maxPix = 2560 * 1440;
  if (rw * rh > maxPix) {
    const s = Math.sqrt(maxPix / (rw * rh));
    rw = Math.round(rw * s);
    rh = Math.round(rh * s);
  }
  rw = Math.max(2, rw);
  rh = Math.max(2, rh);
  return { cssW, cssH, aspect, fieldW: fw, fieldH: fh, renderW: rw, renderH: rh };
}

let S = computeSizes(); // current sizes
let uScale = 1;
let simRes = null;
let renderRes = null;

const renderResList = [];

function destroyRenderResources() {
  if (!renderRes) return;
  const r = renderRes;
  for (const t of [r.sceneTex, ...r.levels.flatMap((l) => [l.texA, l.texB])]) gl.deleteTexture(t);
  for (const f of [r.sceneFBO, ...r.levels.flatMap((l) => [l.fboA, l.fboB])]) gl.deleteFramebuffer(f);
  renderRes = null;
}

function makeLevel(w, h) {
  const texA = makeTex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE);
  const texB = makeTex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE);
  return { w, h, texA, texB, fboA: makeFBO(texA), fboB: makeFBO(texB) };
}

function buildRenderResources() {
  destroyRenderResources();
  const rw = S.renderW, rh = S.renderH;
  const sceneTex = makeTex(rw, rh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.CLAMP_TO_EDGE);
  const sceneFBO = makeFBO(sceneTex);
  const halfW = Math.max(1, Math.floor(rw / 2));
  const halfH = Math.max(1, Math.floor(rh / 2));
  const quartW = Math.max(1, Math.floor(halfW / 2));
  const quartH = Math.max(1, Math.floor(halfH / 2));
  const eighthW = Math.max(1, Math.floor(quartW / 2));
  const eighthH = Math.max(1, Math.floor(quartH / 2));
  const levels = [makeLevel(halfW, halfH), makeLevel(quartW, quartH), makeLevel(eighthW, eighthH)];
  renderRes = { sceneTex, sceneFBO, levels };
  canvas.width = rw;
  canvas.height = rh;
}

function destroySimResources() {
  if (!simRes) return;
  for (const t of [...simRes.chemTex, ...simRes.agentTex]) gl.deleteTexture(t);
  for (const f of [...simRes.chemFBO, ...simRes.agentFBO]) gl.deleteFramebuffer(f);
  simRes = null;
}

let worldSeed = (Math.random() * 1e7) | 0;
let simTime = 0;
let uFrame = 0;

function simCounts() {
  let rows;
  if (DBG_AGENTS > 0) rows = Math.floor(DBG_AGENTS / AGENT_W);
  else rows = AGENT_H;
  rows = clamp(rows, 1, AGENT_H);
  return rows;
}

function buildSimResources() {
  destroySimResources();
  const fw = S.fieldW, fh = S.fieldH;
  const chemTex = [];
  const chemFBO = [];
  const agentTex = [];
  const agentFBO = [];
  for (let i = 0; i < 2; i++) {
    const ct = makeTex(fw, fh, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR, gl.REPEAT);
    chemTex.push(ct);
    chemFBO.push(makeFBO(ct));
    const at = makeTex(AGENT_W, AGENT_H, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST, gl.CLAMP_TO_EDGE);
    agentTex.push(at);
    agentFBO.push(makeFBO(at));
  }
  simRes = { chemTex, chemFBO, agentTex, agentFBO };
  uScale = fh / 1080;

  gl.bindVertexArray(vaoEmpty);
  gl.disable(gl.BLEND);
  gl.useProgram(P.init.p);
  gl.uniform2f(P.init.u('uFieldRes'), fw, fh);
  gl.uniform1f(P.init.u('uWarmSeed'), (worldSeed % 997) + 1.0);
  for (let i = 0; i < 2; i++) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, agentFBO[i]);
    gl.viewport(0, 0, AGENT_W, AGENT_H);
    drawTri();
  }
  gl.clearColor(0, 0, 0, 0);
  for (let i = 0; i < 2; i++) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, chemFBO[i]);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

let chemCur = 0;
let agentCur = 0;
let activeRows = AGENT_H;
let activeCount = MAX_AGENTS;

const ZERO_BRUSH = {
  mode: 0,
  species: 0,
  strength: 0,
  ax: 0,
  ay: 0,
  bx: 0,
  by: 0,
  r: 1,
};

function simStep(bs) {
  const fw = S.fieldW, fh = S.fieldH;
  const nAgent = 1 - agentCur;
  const nChem = 1 - chemCur;
  uFrame += 1;
  simTime += STEP;

  // 1) agents sense, steer, move, react to the brush
  gl.bindFramebuffer(gl.FRAMEBUFFER, simRes.agentFBO[nAgent]);
  gl.viewport(0, 0, AGENT_W, activeRows);
  gl.disable(gl.BLEND);
  gl.useProgram(P.agent.p);
  bindTex(0, simRes.agentTex[agentCur], P.agent.u('uAgents'));
  bindTex(1, simRes.chemTex[chemCur], P.agent.u('uChem'));
  gl.uniform2f(P.agent.u('uFieldRes'), fw, fh);
  gl.uniform1f(P.agent.u('uScale'), uScale);
  gl.uniform1f(P.agent.u('uFrame'), uFrame);
  gl.uniform2f(P.agent.u('uBrushA'), bs.ax, bs.ay);
  gl.uniform2f(P.agent.u('uBrushB'), bs.bx, bs.by);
  gl.uniform1f(P.agent.u('uBrushR'), bs.r);
  gl.uniform1f(P.agent.u('uBrushStrength'), bs.strength);
  gl.uniform1f(P.agent.u('uBrushSpecies'), bs.species);
  gl.uniform1i(P.agent.u('uBrushMode'), bs.mode);
  drawTri();

  // 2) trail field diffuses, decays and feels the brush
  gl.bindFramebuffer(gl.FRAMEBUFFER, simRes.chemFBO[nChem]);
  gl.viewport(0, 0, fw, fh);
  gl.useProgram(P.field.p);
  bindTex(0, simRes.chemTex[chemCur], P.field.u('uChem'));
  gl.uniform2i(P.field.u('uFieldI'), fw, fh);
  gl.uniform1f(P.field.u('uScale'), uScale);
  gl.uniform1f(P.field.u('uTime'), simTime);
  gl.uniform2f(P.field.u('uBrushA'), bs.ax, bs.ay);
  gl.uniform2f(P.field.u('uBrushB'), bs.bx, bs.by);
  gl.uniform1f(P.field.u('uBrushR'), bs.r);
  gl.uniform1f(P.field.u('uBrushStrength'), bs.strength);
  gl.uniform1f(P.field.u('uBrushSpecies'), bs.species);
  gl.uniform1i(P.field.u('uBrushMode'), bs.mode);
  drawTri();

  // 3) every agent stamps its species' colour into the fresh field
  gl.enable(gl.BLEND);
  gl.blendEquation(gl.FUNC_ADD);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.useProgram(P.deposit.p);
  bindTex(0, simRes.agentTex[nAgent], P.deposit.u('uAgents'));
  gl.uniform2f(P.deposit.u('uFieldRes'), fw, fh);
  gl.uniform1f(P.deposit.u('uPointSize'), 2.0);
  gl.drawArrays(gl.POINTS, 0, activeCount);
  gl.disable(gl.BLEND);

  agentCur = nAgent;
  chemCur = nChem;
}

function prewarm(steps) {
  const prevTime = simTime;
  for (let i = 0; i < steps; i++) simStep(ZERO_BRUSH);
  simTime = prevTime + steps * STEP;
}

function setupWorld() {
  S = computeSizes();
  buildRenderResources();
  buildSimResources();
  activeRows = simCounts();
  activeCount = activeRows * AGENT_W;
  slime.activeRows = activeRows;
  slime.agents = activeCount;
  slime.field = [S.fieldW, S.fieldH];
  slime.render = [S.renderW, S.renderH];
  const warm = DBG_WARM !== null && Number.isFinite(DBG_WARM) ? clamp(DBG_WARM, 0, 2000) : 420;
  slime.warmSteps = warm;
  simTime = 0;
  uFrame = 0;
  chemCur = 0;
  agentCur = 0;
  prewarm(warm);
  resetRenderPassState();
  updateBrushAccent();
  if (P) {
    // nothing
  }
}

function resetRenderPassState() {
  // no persistent state between passes; kept for readability
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
function renderPass(targetFbo, w, h, prog) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, targetFbo);
  gl.viewport(0, 0, w, h);
  gl.useProgram(prog.p);
}

function blurLevel(lv, srcTex) {
  // horizontal: src -> B
  renderPass(lv.fboB, lv.w, lv.h, P.blur);
  bindTex(0, srcTex, P.blur.u('uTex'));
  gl.uniform2f(P.blur.u('uDir'), 1 / lv.w, 0);
  drawTri();
  // vertical: B -> A
  renderPass(lv.fboA, lv.w, lv.h, P.blur);
  bindTex(0, lv.texB, P.blur.u('uTex'));
  gl.uniform2f(P.blur.u('uDir'), 0, 1 / lv.h);
  drawTri();
  // second iteration for a softer halo
  renderPass(lv.fboB, lv.w, lv.h, P.blur);
  bindTex(0, lv.texA, P.blur.u('uTex'));
  gl.uniform2f(P.blur.u('uDir'), 1.7 / lv.w, 0);
  drawTri();
  renderPass(lv.fboA, lv.w, lv.h, P.blur);
  bindTex(0, lv.texB, P.blur.u('uTex'));
  gl.uniform2f(P.blur.u('uDir'), 0, 1.7 / lv.h);
  drawTri();
}

function render(nowSec) {
  const rw = S.renderW, rh = S.renderH;
  const rr = renderRes;
  const fw = S.fieldW, fh = S.fieldH;
  gl.bindVertexArray(vaoEmpty);
  gl.disable(gl.BLEND);

  // Scene: continuous trail field + background.
  renderPass(rr.sceneFBO, rw, rh, P.scene);
  bindTex(0, simRes.chemTex[chemCur], P.scene.u('uChem'));
  gl.uniform2f(P.scene.u('uRes'), rw, rh);
  gl.uniform1f(P.scene.u('uTime'), nowSec);
  drawTri();

  // Living sparks: every agent is a tiny glint of its species' colour.
  gl.enable(gl.BLEND);
  gl.blendEquation(gl.FUNC_ADD);
  gl.blendFunc(gl.ONE, gl.ONE);
  gl.useProgram(P.spark.p);
  bindTex(0, simRes.agentTex[agentCur], P.spark.u('uAgents'));
  gl.uniform2f(P.spark.u('uFieldRes'), fw, fh);
  const sparkScale = clamp(rh / 1080, 0.55, 1.7);
  gl.uniform1f(P.spark.u('uPointSize'), 1.65 * sparkScale);
  gl.drawArrays(gl.POINTS, 0, activeCount);
  gl.disable(gl.BLEND);

  // Bloom chain.
  const l0 = rr.levels[0];
  const l1 = rr.levels[1];
  const l2 = rr.levels[2];

  renderPass(l0.fboA, l0.w, l0.h, P.bright);
  bindTex(0, rr.sceneTex, P.bright.u('uTex'));
  gl.uniform2f(P.bright.u('uSrcTexel'), 1 / rw, 1 / rh);
  drawTri();
  blurLevel(l0, l0.texA);

  renderPass(l1.fboA, l1.w, l1.h, P.down);
  bindTex(0, l0.texA, P.down.u('uTex'));
  gl.uniform2f(P.down.u('uSrcTexel'), 1 / l0.w, 1 / l0.h);
  drawTri();
  blurLevel(l1, l1.texA);

  renderPass(l2.fboA, l2.w, l2.h, P.down);
  bindTex(0, l1.texA, P.down.u('uTex'));
  gl.uniform2f(P.down.u('uSrcTexel'), 1 / l1.w, 1 / l1.h);
  drawTri();
  blurLevel(l2, l2.texA);

  // Composite to screen.
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, rw, rh);
  gl.useProgram(P.composite.p);
  bindTex(0, rr.sceneTex, P.composite.u('uScene'));
  bindTex(1, l0.texA, P.composite.u('uBloom1'));
  bindTex(2, l1.texA, P.composite.u('uBloom2'));
  bindTex(3, l2.texA, P.composite.u('uBloom3'));
  gl.uniform2f(P.composite.u('uRes'), rw, rh);
  gl.uniform1f(P.composite.u('uTime'), nowSec);
  gl.uniform1f(P.composite.u('uExposure'), 1.08);
  drawTri();
}

// ---------------------------------------------------------------------------
// Brush, pointer, touch, modes
// ---------------------------------------------------------------------------
const MODE_NUM = { feed: 1, cut: 2, seed: 3 };
const BRUSH_CSS = { feed: 64, cut: 52, seed: 58 };
const ACCENT = {
  feed: '255, 214, 150',
  cut: '158, 224, 255',
  seed: ['60, 230, 255', '255, 82, 142', '255, 186, 72'],
};

const brush = {
  mode: 'feed',
  species: 0,
  pointerDown: false,
  activeId: null,
  holdUntil: 0,
  hovering: false,
  cssX: window.innerWidth * 0.5,
  cssY: window.innerHeight * 0.5,
  // field-space current target and last-applied position
  fx: 0,
  fy: 0,
  fax: 0,
  fay: 0,
};

function cssToField(x, y) {
  return {
    x: (x / S.cssW) * S.fieldW,
    y: (1 - y / S.cssH) * S.fieldH,
  };
}

function viewRadiusScale() {
  return clamp(Math.min(S.cssH / 1080, S.cssW / 1600), 0.68, 1.0);
}

function currentBrushCssRadius(mode) {
  return BRUSH_CSS[mode] * viewRadiusScale();
}

function currentBrushFieldRadius(mode) {
  return currentBrushCssRadius(mode) * (S.fieldH / S.cssH);
}

function setMode(mode, species) {
  if (FILM) return;
  if (mode === 'seed' && species !== undefined) {
    brush.species = ((species % 3) + 3) % 3;
    brush.mode = 'seed';
  } else if (mode === 'feed' || mode === 'cut') {
    brush.mode = mode;
  } else if (mode === 'seed') {
    brush.mode = 'seed';
  }
  updateBrushAccent();
  body.classList.add('touched');
  const sound = ensureAudio();
  if (sound === false) return;
  if (brush.mode === 'seed') audio.seed(audio.now(), brush.species, 0.0);
  else if (brush.mode === 'feed') audio.feed(audio.now(), 0.0);
  else audio.cut(audio.now(), 0.0);
}

function updateBrushAccent() {
  body.classList.remove('mode-feed', 'mode-cut', 'mode-seed');
  body.classList.add('mode-' + brush.mode);
  let accent = ACCENT.feed;
  if (brush.mode === 'cut') accent = ACCENT.cut;
  else if (brush.mode === 'seed') accent = ACCENT.seed[brush.species];
  document.documentElement.style.setProperty('--accent', accent);
  slime.mode = brush.mode;
  slime.seedSpecies = brush.species;
  if (dockEl) {
    dockEl.querySelectorAll('button.mode').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === brush.mode);
    });
    dockEl.querySelectorAll('button.seed').forEach((b) => {
      b.classList.toggle('active', brush.mode === 'seed' && parseInt(b.dataset.species, 10) === brush.species);
    });
  }
}

function pulseRing() {
  if (!brushEl) return;
  brushEl.classList.remove('pulse');
  // force reflow so the animation restarts
  void brushEl.offsetWidth;
  brushEl.classList.add('pulse');
}

let audio = new Sonic({ film: FILM });
let musicStarted = false;
let muted = false;

function ensureAudio() {
  if (muted) return false;
  audio.film = FILM;
  audio.ensure().then((ok) => {
    slime.audio = audio.ctx ? audio.ctx.state : 'off';
    if (ok) musicStarted = true;
  }).catch(() => {});
  return slime.audio === 'muted' ? false : true;
}

function toggleMute() {
  muted = !muted;
  audio.setMuted(muted);
  body.classList.toggle('muted', muted);
  slime.audio = muted ? 'muted' : (audio.ctx ? audio.ctx.state : 'off');
  if (!muted) ensureAudio();
}

function resetWorld() {
  worldSeed = (Math.random() * 1e7) | 0;
  setupWorld();
  render(performance.now() / 1000);
}

function togglePause() {
  if (FILM) return;
  slime.paused = !slime.paused;
  body.classList.toggle('is-paused', slime.paused);
}

// ---------------------------------------------------------------------------
// Input events
// ---------------------------------------------------------------------------
let nextBrushSound = 0;

function triggerBrushSound(force = false) {
  if (FILM || !audio.ready() || audio.muted) return;
  const t = performance.now();
  if (!force && t < nextBrushSound) return;
  const pan = clamp(((brush.cssX / S.cssW) - 0.5) * 1.1, -0.8, 0.8);
  if (brush.mode === 'feed') audio.feed(audio.now(), pan);
  else if (brush.mode === 'cut') audio.cut(audio.now(), pan);
  else audio.seed(audio.now(), brush.species, pan);
  nextBrushSound = t + (brush.mode === 'feed' ? 620 : brush.mode === 'cut' ? 1150 : 600);
}

function markTouched() {
  body.classList.add('touched');
  if (dockEl) dockEl.classList.add('active');
}

canvas.addEventListener('pointerdown', (e) => {
  if (FILM || slime.error) return;
  ensureAudio();
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (brush.activeId !== null) return;
  brush.activeId = e.pointerId;
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
  markTouched();
  brush.hovering = true;
  brush.cssX = e.clientX;
  brush.cssY = e.clientY;
  const p = cssToField(e.clientX, e.clientY);
  brush.fx = p.x;
  brush.fy = p.y;
  brush.fax = p.x;
  brush.fay = p.y;
  brush.pointerDown = true;
  brush.holdUntil = performance.now() + 170;
  pulseRing();
  triggerBrushSound(true);
  e.preventDefault();
});

canvas.addEventListener('pointermove', (e) => {
  if (FILM || slime.error) return;
  if (e.pointerType === 'mouse') {
    body.classList.add('cursor-active');
    brush.hovering = true;
  }
  if (brush.activeId !== null && e.pointerId === brush.activeId) {
    brush.cssX = e.clientX;
    brush.cssY = e.clientY;
    const p = cssToField(e.clientX, e.clientY);
    brush.fx = p.x;
    brush.fy = p.y;
    if (e.cancelable) e.preventDefault();
  } else if (brush.activeId === null) {
    brush.cssX = e.clientX;
    brush.cssY = e.clientY;
  }
});

function endPointer(e) {
  if (FILM) return;
  if (brush.activeId !== null && e.pointerId === brush.activeId) {
    brush.pointerDown = false;
    brush.activeId = null;
    brush.holdUntil = Math.max(brush.holdUntil, performance.now() + 110);
    brush.fax = brush.fx;
    brush.fay = brush.fy;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    if (e.pointerType !== 'mouse') {
      brush.hovering = false;
      body.classList.remove('cursor-active');
    }
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('lostpointercapture', (e) => {
  if (brush.activeId === e.pointerId) {
    brush.pointerDown = false;
    brush.activeId = null;
    brush.holdUntil = Math.max(brush.holdUntil, performance.now() + 90);
  }
});
canvas.addEventListener('pointerleave', () => {
  if (brush.activeId === null) {
    brush.hovering = false;
    body.classList.remove('cursor-active');
  }
});
canvas.addEventListener('pointerenter', (e) => {
  if (FILM) return;
  if (e.pointerType === 'mouse') {
    brush.hovering = true;
    body.classList.add('cursor-active');
  }
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// Dock buttons
if (dockEl) {
  dockEl.querySelectorAll('button.mode').forEach((b) => {
    b.addEventListener('click', () => {
      setMode(b.dataset.mode);
      markTouched();
    });
  });
  dockEl.querySelectorAll('button.seed').forEach((b) => {
    b.addEventListener('click', () => {
      setMode('seed', parseInt(b.dataset.species, 10));
      markTouched();
    });
  });
  dockEl.addEventListener('pointerenter', () => markTouched());
}

if (soundBtn) {
  soundBtn.addEventListener('click', () => {
    toggleMute();
    markTouched();
  });
}

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  ensureAudio();
  if (FILM) return;
  const k = e.key;
  if (k === '1') { setMode('feed'); markTouched(); }
  else if (k === '2') { setMode('cut'); markTouched(); }
  else if (k === '3') { setMode('seed', 0); markTouched(); }
  else if (k === '4') { setMode('seed', 1); markTouched(); }
  else if (k === '5') { setMode('seed', 2); markTouched(); }
  else if (k === 'q' || k === 'Q') { setMode('seed', (brush.species + 1) % 3); markTouched(); }
  else if (k === ' ') { e.preventDefault(); togglePause(); }
  else if (k === 'r' || k === 'R') { markTouched(); resetWorld(); }
  else if (k === 'm' || k === 'M') { toggleMute(); markTouched(); }
  else if (k === 'h' || k === 'H') { body.classList.toggle('ui-hidden'); }
  else if (k === 'f' || k === 'F') {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
  }
});

// Autoplay: in film mode we start sound immediately and keep nudging the context.
if (FILM) {
  const nudge = () => {
    slime.audio = audio.ctx ? audio.ctx.state : 'off';
    if (!muted && audio.ctx && audio.ctx.state === 'suspended') {
      audio.ensure();
    } else if (!audio.ctx) {
      audio.ensure();
    }
  };
  audio.ensure().then(() => {
    slime.audio = audio.ctx ? audio.ctx.state : 'off';
  }).catch(() => {});
  window.addEventListener('pointerdown', nudge, true);
  window.addEventListener('keydown', nudge, true);
  window.addEventListener('touchstart', nudge, true);
  setInterval(nudge, 450);
} else {
  const firstGesture = () => {
    ensureAudio();
  };
  window.addEventListener('pointerdown', firstGesture, true);
  window.addEventListener('keydown', firstGesture, true);
  window.addEventListener('touchstart', firstGesture, true);
}

// Resize: keep the field if the simulation grid did not meaningfully change.
let resizeTimer = 0;
function handleResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    const oldS = S;
    const newS = computeSizes();
    const sameField = Math.abs(newS.fieldW - oldS.fieldW) < 2 && Math.abs(newS.fieldH - oldS.fieldH) < 2;
    S = newS;
    if (sameField) {
      buildRenderResources();
      slime.render = [S.renderW, S.renderH];
    } else {
      setupWorld();
    }
    render(performance.now() / 1000);
  }, 160);
}
window.addEventListener('resize', handleResize);
window.addEventListener('orientationchange', handleResize);

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && FILM) {
    slime.audio = audio.ctx ? audio.ctx.state : 'off';
    audio.ensure().catch(() => {});
  }
});

// ---------------------------------------------------------------------------
// Film virtual player
// ---------------------------------------------------------------------------
let film = null;
const filmCtx = {
  audio,
  onStroke: (s, pos) => {
    pulseRing();
    updateBrushAccent();
  },
};
if (FILM) {
  film = new Film(filmCtx);
  film.timeScale = Number.isFinite(DBG_SPEED) && DBG_SPEED > 0 ? DBG_SPEED : 1;
}

// ---------------------------------------------------------------------------
// Main loop
// ---------------------------------------------------------------------------
let running = true;
let lastFrame = 0;
let acc = 0;
let fpsEma = 60;
let emaDt = 1 / 60;
let fpsFrames = 0;
let fpsTime = 0;
let adaptStart = 0;
let slowTime = 0;
let highlightTimer = 0;
let currentSeed = 0;
let pausedFrames = 0;
let lastTick = 0;

function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  if (slime.error) return;
  // Keep the world at a steady 60-ish fps even on 120/144/240 Hz displays or
  // when the browser ignores vsync, leaving headroom for input and compositing.
  if (now - lastTick < 13.0) return;
  lastTick = now;
  if (!lastFrame) lastFrame = now;
  let dt = (now - lastFrame) / 1000;
  lastFrame = now;
  if (!(dt > 0)) dt = STEP;
  dt = Math.min(dt, 0.1);

  // performance bookkeeping
  emaDt = emaDt * 0.93 + dt * 0.07;
  fpsFrames++;
  fpsTime += dt;
  if (fpsTime >= 0.5) {
    slime.fps = Math.round(fpsFrames / fpsTime);
    slime.frameMs = Math.round(emaDt * 1000 * 100) / 100;
    fpsFrames = 0;
    fpsTime = 0;
  }

  // ---- film autopilot or human brush ----
  let bs = { mode: 0, species: 0, strength: 0, ax: 0, ay: 0, bx: 0, by: 0, r: 1 };
  let ringActive = false;
  let ringHover = false;
  let ringX = brush.cssX;
  let ringY = brush.cssY;
  let ringR = currentBrushCssRadius(brush.mode);
  let filmOut = null;
  let filmT = 0;

  if (FILM && film && !slime.paused) {
    filmOut = film.update(dt);
    filmT = filmOut.t;
    slime.filmT = Math.round(filmT * 100) / 100;
    if (filmOut.active) {
      const [px, py] = filmOut.pos;
      const [pvx, pvy] = filmOut.prev;
      const fw = S.fieldW, fh = S.fieldH;
      bs.mode = filmOut.mode;
      bs.species = filmOut.species;
      bs.strength = 1;
      bs.ax = (pvx / 1920) * fw;
      bs.ay = (1 - pvy / 1080) * fh;
      bs.bx = (px / 1920) * fw;
      bs.by = (1 - py / 1080) * fh;
      bs.r = filmOut.radius * (fh / 1080);
      ringActive = true;
      ringX = (px / 1920) * S.cssW;
      ringY = (py / 1080) * S.cssH;
      ringR = filmOut.radius * (S.cssH / 1080);
      // reflect the virtual player's tool in shared state
      brush.mode = filmOut.mode === 1 ? 'feed' : filmOut.mode === 2 ? 'cut' : 'seed';
      if (filmOut.mode === 3) brush.species = filmOut.species;
      slime.mode = brush.mode;
      currentSeed = filmOut.species;
      if (filmOut.strokeId !== undefined) updateFilmAccent(brush.mode, filmOut.species);
    }
  } else {
    const active = brush.pointerDown || now < brush.holdUntil;
    if (active) {
      bs.mode = MODE_NUM[brush.mode];
      bs.species = brush.species;
      bs.strength = 1;
      bs.ax = brush.fax;
      bs.ay = brush.fay;
      bs.bx = brush.fx;
      bs.by = brush.fy;
      bs.r = currentBrushFieldRadius(brush.mode);
      ringActive = true;
    }
    ringHover = brush.hovering && !active && !FILM;
    if (FILM) ringActive = false;
  }

  // ---- fixed-step simulation ----
  if (!slime.paused) {
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 2) {
      simStep(bs);
      acc -= STEP;
      steps++;
    }
    if (steps > 0) {
      if (!FILM && (brush.pointerDown || now < brush.holdUntil)) {
        // the segment we just simulated becomes the next segment's start
        brush.fax = brush.fx;
        brush.fay = brush.fy;
      }
      // After a frame where we fell behind, do not build up a backlog.
      if (acc > STEP * 2.5) acc = 0;
    }
    // While someone is playing, schedule tactile chimes along the stroke.
    if (!FILM && (brush.pointerDown || now < brush.holdUntil)) {
      triggerBrushSound(false);
    }
  }

  // ---- draw ----
  if (!slime.paused || pausedFrames < 2) render(now / 1000);
  pausedFrames = slime.paused ? pausedFrames + 1 : 0;

  // ---- ring DOM ----
  if (brushEl) {
    const idle = !(ringActive || ringHover);
    brushEl.classList.toggle('idle', idle);
    brushEl.classList.toggle('hover', ringHover);
    const d = Math.round(ringR * 2 * 10) / 10;
    if (highlightTimer !== d) {
      highlightTimer = d;
      brushEl.style.width = d + 'px';
      brushEl.style.height = d + 'px';
      brushEl.style.marginLeft = -ringR + 'px';
      brushEl.style.marginTop = -ringR + 'px';
    }
    brushEl.style.transform = `translate3d(${ringX.toFixed(1)}px, ${ringY.toFixed(1)}px, 0)`;
  }

  // ---- sound ----
  if (FILM) {
    const target = filmOut ? filmOut.intensity : 0.3;
    audio.update(dt, true, filmT, target);
  } else {
    audio.update(dt, false, now / 1000, 0.26);
  }
  if (musicStarted || FILM) {
    slime.rms = Math.round(audio.measure() * 10000) / 10000;
    slime.audio = audio.ctx ? audio.ctx.state : 'off';
  }

  // ---- adaptive agent count (only on hardware that cannot hold 60) ----
  if (!DBG_AGENTS && slime.ready && !FILM) {
    if (now > adaptStart + 2600) {
      if (emaDt > 1 / 47) slowTime += dt;
      else slowTime = Math.max(0, slowTime - dt * 1.5);
      if (slowTime > 2.2 && activeRows > 160) {
        const nextRows = Math.max(160, Math.floor(activeRows * 0.75));
        if (nextRows < activeRows) {
          activeRows = nextRows;
          activeCount = activeRows * AGENT_W;
          slime.agents = activeCount;
          slime.activeRows = activeRows;
          slime.adaptiveDrops++;
          slowTime = 0;
          adaptStart = now;
        }
      }
    }
  }
}

function updateFilmAccent(mode, species) {
  let accent = ACCENT.feed;
  if (mode === 'cut') accent = ACCENT.cut;
  else if (mode === 'seed') accent = ACCENT.seed[species];
  document.documentElement.style.setProperty('--accent', accent);
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
function boot() {
  running = true;
  try {
    S = computeSizes();
    initGL();
    worldSeed = (Math.random() * 1e7) | 0;
    setupWorld();
    slime.ready = true;
    slime.error = null;
    lastFrame = 0;
    acc = 0;
    adaptStart = performance.now();
    slowTime = 0;
    slime.agents = activeCount;
    slime.species = 3;
    updateBrushAccent();
    render(performance.now() / 1000);
  } catch (err) {
    running = false;
    fatal(String(err && err.message ? err.message : err));
    return;
  }
  if (FILM) {
    // Make sure the first rendered frame is already there before sound ramps up.
    audio.ensure().then(() => {
      slime.audio = audio.ctx ? audio.ctx.state : 'off';
    }).catch(() => {});
  }
  requestAnimationFrame(frame);
}

boot();

// The hint gets out of the way on its own if nobody interacts.
setTimeout(() => {
  if (!body.classList.contains('touched')) body.classList.add('hint-hidden');
}, 16000);

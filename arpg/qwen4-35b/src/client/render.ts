// Cinderreach client - WebGL2 isometric renderer + overlay.
import { AREAS, MONSTER_MAP, type AreaId } from '../shared/config';
import { generateProps } from '../shared/props';
import { buildGround, buildProps, buildMonster, buildNpc, buildItemIcon, buildParticle, ANIM, type MonsterArt } from './art';
import { buildChar, facingFromDir, ANIMC, type EquipSig } from './chars';
import type { SnapEnt } from '../shared/protocol';

const TW = 34, TH = 17; // half tile sizes (iso)

export interface Cam { x: number; y: number; zoom: number; shake: number; sx: number; sy: number; }

interface Tex { gl: WebGLTexture; }
const texCache = new Map<string, WebGLTexture>();

function makeTex(r: WebGLRenderer, key: string, canvas: HTMLCanvasElement): WebGLTexture {
  const gl = r.gl;
  let t = texCache.get(key);
  if (t) return t;
  t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  texCache.set(key, t);
  return t;
}

interface Item { tex: WebGLTexture; depth: number; x: number; y: number; w: number; h: number; u0: number; v0: number; u1: number; v1: number; r: number; g: number; b: number; a: number; add: boolean; }

interface Particle { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; r: number; g: number; b: number; add: boolean; grav: number; }

interface FxRing { x: number; y: number; r: number; maxR: number; life: number; max: number; col: [number, number, number]; width: number; }
interface FxBeam { x: number; y: number; tx: number; ty: number; life: number; max: number; col: [number, number, number]; }

export class WebGLRenderer {
  gl: WebGL2RenderingContext;
  canvas: HTMLCanvasElement;
  overlay: HTMLCanvasElement;
  octx: CanvasRenderingContext2D;
  prog: WebGLProgram;
  cam: Cam = { x: 0, y: 0, zoom: 1.35, shake: 0, sx: 0, sy: 0 };
  area: AreaId = 'town';
  particles: Particle[] = [];
  rings: FxRing[] = [];
  beams: FxBeam[] = [];
  particleTex: WebGLTexture;
  floats: { x: number; y: number; life: number; text: string; col: string; big: boolean }[] = [];
  locs: any = null;
  tintCache: Record<string, [number, number, number]> = {};

  tint(): [number, number, number] {
    let t = this.tintCache[this.area];
    if (!t) {
      const hex = AREAS[this.area].light;
      const n = parseInt(hex.slice(1), 16);
      const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
      // blend toward white so sprites stay readable but take on area mood
      t = [0.72 + r * 0.28, 0.72 + g * 0.28, 0.72 + b * 0.28];
      this.tintCache[this.area] = t;
    }
    return t;
  }
  groundTex: WebGLTexture | null = null;
  propTex: WebGLTexture | null = null;
  propW = 1; propH = 1;
  propCells: Record<string, { x: number; y: number; w: number; h: number }> = {};
  time = 0;
  rt = 0;
  dpr = Math.min(2, window.devicePixelRatio || 1);

  constructor(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement) {
    this.canvas = canvas; this.overlay = overlay;
    this.octx = overlay.getContext('2d')!;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, premultipliedAlpha: false });
    if (!gl) throw new Error('no webgl2');
    this.gl = gl;
    this.prog = this.buildProgram();
    this.particleTex = makeTex(this, 'particle', buildParticle());
    this.resize();
  }

  resize() {
    const w = Math.floor(this.canvas.clientWidth * this.dpr), h = Math.floor(this.canvas.clientHeight * this.dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w; this.canvas.height = h;
      this.overlay.width = w; this.overlay.height = h;
      this.gl.viewport(0, 0, w, h);
    }
  }

  buildProgram(): WebGLProgram {
    const gl = this.gl;
    const vs = gl.createShader(gl.VERTEX_SHADER)!;
    gl.shaderSource(vs, `#version 300 es
      in vec2 a_pos; in vec2 a_uv; in vec4 a_col;
      uniform vec2 u_res; uniform vec2 u_cam; uniform float u_zoom;
      out vec2 v_uv; out vec4 v_col;
      void main(){
        vec2 p = (a_pos - u_cam) * u_zoom + u_res * 0.5;
        p.y = u_res.y - p.y;
        gl_Position = vec4(p.x / u_res.x * 2.0 - 1.0, p.y / u_res.y * 2.0 - 1.0, 0.0, 1.0);
        v_uv = a_uv; v_col = a_col;
      }`);
    const fs = gl.createShader(gl.FRAGMENT_SHADER)!;
    gl.shaderSource(fs, `#version 300 es
      precision mediump float;
      in vec2 v_uv; in vec4 v_col; uniform sampler2D u_tex; out vec4 o;
      void main(){ vec4 t = texture(u_tex, v_uv); o = t * v_col; }`);
    const p = gl.createProgram()!;
    gl.attachShader(p, vs); gl.attachShader(p, fs);
    gl.compileShader(vs);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) throw new Error('vs: ' + gl.getShaderInfoLog(vs));
    gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) throw new Error('fs: ' + gl.getShaderInfoLog(fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
    return p;
  }

  worldToScreen(x: number, y: number): [number, number] {
    return [(x - y) * TW, (x + y) * TH];
  }

  setArea(area: AreaId) {
    if (area === this.area && this.groundTex) return;
    this.area = area;
    const gl = this.gl;
    this.groundTex = makeTex(this, 'ground_' + area, buildGround(area));
    const props = buildProps(area);
    this.propCells = props.cells;
    this.propTex = makeTex(this, 'props_' + area, props.canvas);
    this.propW = props.canvas.width; this.propH = props.canvas.height;
  }

  shake(v: number) { this.cam.shake = Math.min(2, this.cam.shake + v); }

  drawGround(areaDef: { w: number; h: number }) {
    const gl = this.gl;
    if (!this.groundTex || !this.locs) return;
    const gw = areaDef.w, gh = areaDef.h;
    const chunk = 8;
    const verts: number[] = [];
    const W = this.canvas.width, H = this.canvas.height;
    const z = this.cam.zoom * this.dpr;
    for (let gx = -gw / 2; gx < gw / 2; gx += chunk) {
      for (let gy = -gh / 2; gy < gh / 2; gy += chunk) {
        const p0 = this.worldToScreen(gx, gy);
        const p1 = this.worldToScreen(gx + chunk, gy);
        const p2 = this.worldToScreen(gx + chunk, gy + chunk);
        const p3 = this.worldToScreen(gx, gy + chunk);
        // cull by center
        const cx = (p0[0] + p2[0]) / 2, cy = (p0[1] + p2[1]) / 2;
        if (Math.abs(cx - this.cam.x) > W / z + chunk * TW || Math.abs(cy - this.cam.y) > H / z + chunk * TH) continue;
        const u0 = (gx + gw / 2) / gw, v0 = (gy + gh / 2) / gh;
        const u1 = (gx + chunk + gw / 2) / gw, v1 = (gy + chunk + gh / 2) / gh;
        const push = (px: number, py: number, u: number, v: number) => {
          verts.push(px, py, u, v, this.tint()[0] * 1.35, this.tint()[1] * 1.35, this.tint()[2] * 1.35, 1);
        };
        push(p0[0], p0[1], u0, v0); push(p1[0], p1[1], u1, v0); push(p2[0], p2[1], u1, v1);
        push(p0[0], p0[1], u0, v0); push(p2[0], p2[1], u1, v1); push(p3[0], p3[1], u0, v1);
      }
    }
    if (!verts.length) return;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.locs.aPos);
    gl.enableVertexAttribArray(this.locs.aUv);
    gl.enableVertexAttribArray(this.locs.aCol);
    gl.vertexAttribPointer(this.locs.aPos, 2, gl.FLOAT, false, 32, 0);
    gl.vertexAttribPointer(this.locs.aUv, 2, gl.FLOAT, false, 32, 8);
    gl.vertexAttribPointer(this.locs.aCol, 4, gl.FLOAT, false, 32, 16);
    gl.bindTexture(gl.TEXTURE_2D, this.groundTex);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.TRIANGLES, 0, verts.length / 8);
    gl.deleteBuffer(buf);
  }

  addFloat(x: number, y: number, text: string, col: string, big = false) {
    this.floats.push({ x, y, life: 0, text, col, big });
    if (this.floats.length > 80) this.floats.shift();
  }

  drawFloats() { /* floats are drawn in renderOverlay */ }

  // ---------------------------------------------------------------- effects
  burst(id: string, x: number, y: number, opts?: { r?: number; col?: [number, number, number]; n?: number }) {
    const col = opts?.col || fxColor(id);
    const n = opts?.n ?? 18;
    const r = opts?.r ?? 1.5;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.5 + Math.random() * 2.5) * (r / 1.5);
      this.particles.push({
        x, y, z: 0.4 + Math.random() * 1.2,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 1 + Math.random() * 3,
        life: 0, max: 0.35 + Math.random() * 0.5,
        size: 0.06 + Math.random() * 0.14,
        r: col[0], g: col[1], b: col[2], add: true, grav: 6,
      });
    }
    if (id === 'nova' || id === 'slam' || id === 'meteor' || id === 'verdict') {
      this.rings.push({ x, y, r: 0.5, maxR: r * 2.2, life: 0, max: 0.5, col, width: 0.5 });
    }
    if (id === 'meteor') {
      this.rings.push({ x, y, r: r * 2.2, maxR: 0.5, life: 0, max: 0.45, col: [255, 200, 90], width: 1.2 });
    }
    if (id === 'chain' || id === 'firebolt' || id === 'arrow') {
      // beam handled by caller with tx/ty
    }
  }

  beam(id: string, x: number, y: number, tx: number, ty: number, col?: [number, number, number]) {
    this.beams.push({ x, y, tx, ty, life: 0, max: 0.25, col: col || fxColor(id) });
  }

  spawnFxEvent(id: string, x: number, y: number, tx?: number, ty?: number, r?: number) {
    if (tx != null && ty != null) this.beam(id, x, y, tx, ty);
    this.burst(id, x, y, { r });
    if (id === 'meteor' || id === 'slam') this.shake(0.5);
    if (id === 'levelup') {
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * Math.PI * 2;
        this.particles.push({ x, y, z: Math.random() * 2, vx: Math.cos(a) * 1.5, vy: Math.sin(a) * 1.5, vz: 3 + Math.random() * 3, life: 0, max: 1.2, size: 0.25, r: 255, g: 220, b: 120, add: true, grav: -1 });
      }
      this.rings.push({ x, y, r: 0.4, maxR: 3, life: 0, max: 0.8, col: [255, 220, 120], width: 0.4 });
    }
  }

  updateFx(dt: number) {
    this.time += dt;
    for (const p of this.particles) {
      p.life += dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.grav * dt;
      if (p.z < 0) { p.z = 0; p.vz = 0; p.vx *= 0.8; p.vy *= 0.8; }
    }
    this.particles = this.particles.filter(p => p.life < p.max);
    for (const r of this.rings) { r.life += dt; r.r += (r.maxR - r.r) * Math.min(1, dt * 8); }
    this.rings = this.rings.filter(r => r.life < r.max);
    for (const b of this.beams) b.life += dt;
    this.beams = this.beams.filter(b => b.life < b.max);
    for (const f of this.floats) { f.life += dt; f.y -= dt * 0.8; }
    this.floats = this.floats.filter(f => f.life < 1.1);
    // ambient embers
    if (this.area !== 'town' && Math.random() < 0.3) {
      const cx = this.cam.x, cy = this.cam.y;
      this.particles.push({ x: cx + (Math.random() - 0.5) * 30, y: cy + (Math.random() - 0.5) * 30, z: 3, vx: 0.3, vy: 0.2, vz: -0.4, life: 0, max: 3, size: 0.07, r: 255, g: 130, b: 50, add: true, grav: 0 });
    }
    if (this.cam.shake > 0) {
      this.cam.shake = Math.max(0, this.cam.shake - dt * 3);
      this.cam.sx = (Math.random() - 0.5) * this.cam.shake * 14;
      this.cam.sy = (Math.random() - 0.5) * this.cam.shake * 14;
    } else { this.cam.sx = 0; this.cam.sy = 0; }
  }

  // ---------------------------------------------------------------- render
  render(ents: SnapEnt[], meId: number, myPos: { x: number; y: number }) {
    const gl = this.gl;
    this.resize();
    const W = this.canvas.width, H = this.canvas.height;
    // camera follows player (frame-rate independent)
    const nowMs = performance.now();
    const cdt = Math.min(0.1, (nowMs - (this.rt || nowMs)) / 1000) || 0.016;
    this.rt = nowMs;
    const ck = Math.min(1, cdt * 12);
    const [csx, csy] = this.worldToScreen(myPos.x, myPos.y);
    this.cam.x += (csx - this.cam.x) * ck;
    this.cam.y += (csy - this.cam.y) * ck;

    gl.clearColor(0.04, 0.03, 0.02, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.prog);
    const uRes = gl.getUniformLocation(this.prog, 'u_res');
    const uCam = gl.getUniformLocation(this.prog, 'u_cam');
    const uZoom = gl.getUniformLocation(this.prog, 'u_zoom');
    const uTex = gl.getUniformLocation(this.prog, 'u_tex');
    gl.uniform2f(uRes, W, H);
    gl.uniform2f(uCam, this.cam.x + this.cam.sx, this.cam.y + this.cam.sy);
    gl.uniform1f(uZoom, this.cam.zoom * this.dpr);
    gl.uniform1i(uTex, 0);

    const items: Item[] = [];
    const areaDef = AREAS[this.area];

    // ground (diamond quads, drawn first)
    if (this.groundTex) this.drawGround(areaDef);

    // props
    if (this.propTex) {
      for (const pr of generateProps(this.area)) {
        const cell = this.propCells[pr.type + (pr.variant ? '_' + pr.variant : '')] || this.propCells[pr.type];
        if (!cell) continue;
        const [sx, sy] = this.worldToScreen(pr.x, pr.y);
        if (Math.abs(sx - this.cam.x) > W / this.cam.zoom || Math.abs(sy - this.cam.y) > H / this.cam.zoom) continue;
        const w = cell.w, h = cell.h;
        items.push({ tex: this.propTex, depth: pr.x + pr.y, x: sx - w / 2, y: sy - h, w, h, u0: cell.x / this.propW, v0: cell.y / this.propH, u1: (cell.x + cell.w) / this.propW, v1: (cell.y + cell.h) / this.propH, r: 1, g: 1, b: 1, a: 1, add: false });
      }
    }

    // entities (including self)
    for (const e of ents) {
      const [sx, sy] = this.worldToScreen(e.x, e.y);
      if (Math.abs(sx - this.cam.x) > W / this.cam.zoom || Math.abs(sy - this.cam.y) > H / this.cam.zoom) continue;
      this.pushEnt(items, e, sx, sy);
    }

    // particles + rings + beams as items
    this.pushEffects(items);

    const t = this.tint();
    for (const it of items) { if (!it.add) { it.r *= t[0]; it.g *= t[1]; it.b *= t[2]; } }

    // sort by depth
    items.sort((a, b) => a.depth - b.depth);

    // draw in contiguous same-texture runs (depth order preserved)
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    const aPos = gl.getAttribLocation(this.prog, 'a_pos');
    const aUv = gl.getAttribLocation(this.prog, 'a_uv');
    const aCol = gl.getAttribLocation(this.prog, 'a_col');
    this.locs = { res: uRes, cam: uCam, zoom: uZoom, tex: uTex, aPos, aUv, aCol };
    gl.enableVertexAttribArray(aPos); gl.enableVertexAttribArray(aUv); gl.enableVertexAttribArray(aCol);
    const setAttribs = () => {
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 32, 0);
      gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 32, 8);
      gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, 32, 16);
    };
    setAttribs();

    let run: Item[] = [];
    const buf = new Float32Array(6 * 8 * 4096);
    const drawRun = () => {
      if (!run.length) return;
      let vi = 0;
      for (const it of run) {
        const { x, y, w, h } = it;
        const x1 = x + w, y1 = y + h;
        const push = (px: number, py: number, u: number, v: number) => {
          buf[vi++] = px; buf[vi++] = py; buf[vi++] = u; buf[vi++] = v;
          buf[vi++] = it.r; buf[vi++] = it.g; buf[vi++] = it.b; buf[vi++] = it.a;
        };
        push(x, y, it.u0, it.v0); push(x1, y, it.u1, it.v0); push(x, y1, it.u0, it.v1);
        push(x, y1, it.u0, it.v1); push(x1, y, it.u1, it.v0); push(x1, y1, it.u1, it.v1);
      }
      gl.bindTexture(gl.TEXTURE_2D, run[0].tex);
      gl.blendFunc(gl.SRC_ALPHA, run[0].add ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
      gl.bufferData(gl.ARRAY_BUFFER, buf.subarray(0, vi), gl.DYNAMIC_DRAW);
      setAttribs();
      gl.drawArrays(gl.TRIANGLES, 0, vi / 8);
      run = [];
    };
    for (const it of items) {
      if (run.length && (run[0].tex !== it.tex || run[0].add !== it.add)) drawRun();
      run.push(it);
      if (run.length * 48 >= buf.length) drawRun();
    }
    drawRun();
    gl.deleteBuffer(vbo);

    this.renderOverlay(ents, meId);
  }

  pushEnt(items: Item[], e: SnapEnt, sx: number, sy: number) {
    const gl = this.gl;
    let tex: WebGLTexture;
    let w = 64, h = 64;
    let frame = 0;
    const dead = e.a === 5;
    if (e.t === 'p') {
      const sig = sigFromCode(e.e || 0);
      const art = buildChar((e.c as any) || 'warden', sig);
      tex = makeTex(this, 'char_' + (e.c) + '_' + JSON.stringify(sig), art.canvas);
      const fac = facingFromDir(e.d);
      const frames = ANIMC[animName(e.a)] || [0];
      frame = frames[Math.floor(this.time * (e.a === 1 ? 6 : 4)) % frames.length];
      w = 64; h = 64;
      const cw = art.canvas.width, ch = art.canvas.height;
      items.push({ tex, depth: e.x + e.y + 0.01, x: sx - w / 2, y: sy - h + 8, w, h, u0: (fac * 96) / cw, v0: (frame * 96) / ch, u1: (fac * 96 + 96) / cw, v1: (frame * 96 + 96) / ch, r: 1, g: 1, b: 1, a: dead ? 0.7 : 1, add: false });
      return;
    }
    if (e.t === 'm') {
      const art: MonsterArt = buildMonster(e.c || 'husk');
      tex = makeTex(this, 'mon_' + e.c, art.canvas);
      const frames = ANIM[animName(e.a)] || [0];
      frame = frames[Math.floor(this.time * (e.a === 1 ? 6 : 4)) % frames.length];
      const def = MONSTER_MAP[e.c || 'husk'];
      const scale = (def?.scale || 1) * 46;
      w = art.cellW * (scale / art.cellW) * (art.cellW / art.cellW); // keep aspect
      const targetH = scale * (art.cellH / art.cellW);
      w = targetH * (art.cellW / art.cellH);
      h = targetH;
      items.push({ tex, depth: e.x + e.y, x: sx - w / 2, y: sy - h + 6, w, h, u0: (frame % art.cols) * art.cellW / art.canvas.width, v0: Math.floor(frame / art.cols) * art.cellH / art.canvas.height, u1: (frame % art.cols + 1) * art.cellW / art.canvas.width, v1: (Math.floor(frame / art.cols) + 1) * art.cellH / art.canvas.height, r: 1, g: 1, b: 1, a: dead ? Math.max(0, 1 - (e.h <= 0 ? 1 : 0)) : 1, add: false });
      return;
    }
    // npc / drops / projectiles
    if (e.c && e.c.startsWith('drop_')) {
      const key = 'drop_' + e.c;
      if (!texCache.has(key)) {
        const c = document.createElement('canvas'); c.width = 48; c.height = 48;
        const g = c.getContext('2d')!;
        if (e.c === 'drop_gold') { g.fillStyle = '#ffd166'; g.beginPath(); g.arc(24, 26, 12, 0, Math.PI * 2); g.fill(); g.fillStyle = '#8a6a1a'; g.font = 'bold 16px monospace'; g.fillText('$', 19, 32); }
        else if (e.c === 'drop_potion') { g.fillStyle = '#ff5a5a'; g.beginPath(); g.ellipse(24, 28, 10, 12, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#caa'; g.fillRect(20, 10, 8, 8); }
        else { const ic = buildItemIcon('weapon', 'rare'); g.drawImage(ic, 0, 0, 48, 48); }
        makeTex(this, key, c);
      }
      tex = texCache.get(key)!;
      w = 30; h = 30;
      const bob = Math.sin(this.time * 3 + e.i) * 3;
      items.push({ tex, depth: e.x + e.y - 0.01, x: sx - w / 2, y: sy - h + 4 + bob, w, h, u0: 0, v0: 0, u1: 1, v1: 1, r: 1, g: 1, b: 1, a: 1, add: false });
      return;
    }
    if (e.c && e.c.startsWith('proj_')) {
      const el = e.c.slice(5);
      const col = el === 'fire' ? [255, 140, 50] : el === 'shadow' ? [157, 107, 255] : el === 'frost' ? [120, 200, 255] : [220, 220, 220];
      items.push({ tex: this.particleTex, depth: e.x + e.y + 0.5, x: sx - 10, y: sy - 20, w: 20, h: 20, u0: 0, v0: 0, u1: 1, v1: 1, r: col[0] / 255, g: col[1] / 255, b: col[2] / 255, a: 1, add: true });
      return;
    }
    // generic npc
    const kind = (e.c || 'villager') as any;
    const art = buildNpc(kind === 'smith' ? 'smith' : kind === 'apothecary' ? 'apothecary' : kind === 'broker' ? 'broker' : kind === 'guard' ? 'guard' : 'villager');
    tex = makeTex(this, 'npc_' + kind, art.canvas);
    const frames = ANIM[animName(e.a)] || [0];
    frame = frames[Math.floor(this.time * (e.a === 1 ? 5 : 3)) % frames.length];
    w = art.cellW * 0.62; h = art.cellH * 0.62;
    items.push({ tex, depth: e.x + e.y, x: sx - w / 2, y: sy - h + 6, w, h, u0: (frame % art.cols) * art.cellW / art.canvas.width, v0: Math.floor(frame / art.cols) * art.cellH / art.canvas.height, u1: (frame % art.cols + 1) * art.cellW / art.canvas.width, v1: (Math.floor(frame / art.cols) + 1) * art.cellH / art.canvas.height, r: 1, g: 1, b: 1, a: 1, add: false });
  }

  pushEffects(items: Item[]) {
    for (const p of this.particles) {
      const [sx, sy] = this.worldToScreen(p.x, p.y);
      const fade = 1 - p.life / p.max;
      const s = p.size * 60 * (0.5 + fade);
      items.push({ tex: this.particleTex, depth: p.x + p.y + 0.6, x: sx - s / 2, y: sy - p.z * 20 - s / 2, w: s, h: s, u0: 0, v0: 0, u1: 1, v1: 1, r: p.r / 255, g: p.g / 255, b: p.b / 255, a: fade, add: p.add });
    }
    for (const r of this.rings) {
      const fade = 1 - r.life / r.max;
      const steps = 26;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const wx = r.x + Math.cos(a) * r.r, wy = r.y + Math.sin(a) * r.r;
        const [sx, sy] = this.worldToScreen(wx, wy);
        const s = r.width * 26;
        items.push({ tex: this.particleTex, depth: wx + wy + 0.4, x: sx - s / 2, y: sy - s / 2, w: s, h: s, u0: 0, v0: 0, u1: 1, v1: 1, r: r.col[0] / 255, g: r.col[1] / 255, b: r.col[2] / 255, a: fade * 0.55, add: true });
      }
    }
    for (const b of this.beams) {
      const [x1, y1] = this.worldToScreen(b.x, b.y);
      const [x2, y2] = this.worldToScreen(b.tx, b.ty);
      const fade = 1 - b.life / b.max;
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        const t = i / steps;
        const px = x1 + (x2 - x1) * t, py = y1 + (y2 - y1) * t;
        const s = 16;
        items.push({ tex: this.particleTex, depth: b.x + b.y + 0.5, x: px - s / 2, y: py - s / 2, w: s, h: s, u0: 0, v0: 0, u1: 1, v1: 1, r: b.col[0] / 255, g: b.col[1] / 255, b: b.col[2] / 255, a: fade, add: true });
      }
    }
  }

  renderOverlay(ents: SnapEnt[], meId: number) {
    const g = this.octx;
    const W = this.overlay.width, H = this.overlay.height;
    g.clearRect(0, 0, W, H);
    g.save();
    g.scale(this.dpr, this.dpr);
    const z = this.cam.zoom;
    // nameplates + hp bars
    for (const e of ents) {
      if (e.t === 'n' && e.c && e.c.startsWith('drop_')) continue;
      const [sx, sy] = this.worldToScreen(e.x, e.y);
      const px = (sx - this.cam.x) * z + W / (2 * this.dpr) + this.cam.sx;
      const py = (sy - this.cam.y) * z + H / (2 * this.dpr) + this.cam.sy;
      if (px < -100 || px > W / this.dpr + 100 || py < -100 || py > H / this.dpr + 100) continue;
      const isMe = e.i === meId;
      const hgt = e.t === 'm' ? 40 * (MONSTER_MAP[e.c || 'husk']?.scale || 1) : 46;
      if (e.t === 'm' && e.h < 1) {
        const bw = 40;
        g.fillStyle = 'rgba(0,0,0,0.6)';
        g.fillRect(px - bw / 2, py - hgt - 12, bw, 5);
        g.fillStyle = e.h > 0.5 ? '#7ad46a' : e.h > 0.25 ? '#e8c14a' : '#e05545';
        g.fillRect(px - bw / 2, py - hgt - 12, bw * Math.max(0, e.h), 5);
      }
      if (e.t === 'p' && !isMe) {
        g.font = '11px monospace';
        g.textAlign = 'center';
        g.fillStyle = 'rgba(0,0,0,0.7)';
        const label = `${e.n || ''} ${e.l || ''}`;
        g.fillText(label, px + 1, py - hgt - 3);
        g.fillStyle = e.c === 'warden' ? '#c8a24a' : e.c === 'emberwright' ? '#ff7a33' : '#9d6bff';
        g.fillText(label, px, py - hgt - 4);
      }
      if (e.t === 'm' && (e.h < 1 || e.c === 'hollow_king')) {
        g.font = '10px monospace'; g.textAlign = 'center';
        g.fillStyle = 'rgba(255,220,180,0.8)';
        g.fillText(e.n || '', px, py - hgt - (e.h < 1 ? 18 : 6));
      }
    }
    g.restore();
    // damage floats
    g.save();
    g.scale(this.dpr, this.dpr);
    g.textAlign = 'center';
    for (const f of this.floats) {
      const [sx, sy] = this.worldToScreen(f.x, f.y);
      const px = (sx - this.cam.x) * z + W / (2 * this.dpr) + this.cam.sx;
      const py = (sy - this.cam.y) * z + H / (2 * this.dpr) + this.cam.sy - 40 - f.life * 30;
      const alpha = Math.max(0, 1 - f.life / 1.1);
      g.globalAlpha = alpha;
      g.font = f.big ? 'bold 18px monospace' : 'bold 13px monospace';
      g.fillStyle = '#000';
      g.fillText(f.text, px + 1, py + 1);
      g.fillStyle = f.col;
      g.fillText(f.text, px, py);
    }
    g.globalAlpha = 1;
    g.restore();
    // vignette
    const vg = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, "rgba(0,0,0,0.34)");
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
  }
}

function animName(a: number): string {
  return ['idle', 'walk', 'attack', 'cast', 'hurt', 'dead'][a] || 'idle';
}

export function sigFromCode(code: number): EquipSig {
  const w = code & 3;
  const armorTier = (code >> 2) & 3;
  const glow = (code >> 4) & 3;
  return { weapon: w === 1 ? 'sword' : w === 2 ? 'staff' : w === 3 ? 'dagger' : undefined, armorTier, glow, helm: armorTier > 0, shield: w === 1 };
}

export function fxColor(id: string): [number, number, number] {
  if (id.startsWith('e_') || id === 'firebolt' || id === 'flame' || id === 'meteor' || id === 'nova') return id === 'nova' ? [140, 200, 255] : [255, 140, 50];
  if (id.startsWith('n_') || id === 'poison' || id === 'strike' || id === 'mark' || id === 'execute' || id === 'fan' || id === 'knives' || id === 'veil') return [157, 107, 255];
  if (id === 'heal' || id === 'rally' || id === 'levelup') return [140, 255, 160];
  if (id === 'slam' || id === 'verdict' || id === 'smash' || id === 'bash') return [255, 200, 120];
  if (id === 'portal') return [120, 200, 255];
  return [255, 220, 160];
}
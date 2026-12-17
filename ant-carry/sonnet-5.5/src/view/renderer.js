// WebGL2 drawing. Reads the world, never changes it.

import { FLOOR_VS, FLOOR_FS, LOAD_VS, LOAD_FS, ANT_VS, ANT_FS, MARK_VS, MARK_FS } from './shaders.js';

export const ROLE_COLORS = {
  pull: [0.93, 0.23, 0.17],
  lift: [0.16, 0.45, 0.93],
  search: [0.47, 0.50, 0.44],
};

const MAX_ANTS = 512;
const MAX_MARKS = 4096;
const TRAIL_W = 1280;
const TRAIL_H = 640;

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This needs WebGL2.');

  const floor = program(gl, FLOOR_VS, FLOOR_FS);
  const load = program(gl, LOAD_VS, LOAD_FS);
  const ant = program(gl, ANT_VS, ANT_FS);
  const mark = program(gl, MARK_VS, MARK_FS);

  const empty = gl.createVertexArray();

  const antData = new Float32Array(MAX_ANTS * 11);
  const antVao = gl.createVertexArray();
  const antBuf = gl.createBuffer();
  gl.bindVertexArray(antVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, antBuf);
  gl.bufferData(gl.ARRAY_BUFFER, antData.byteLength, gl.DYNAMIC_DRAW);
  attribute(gl, 0, 4, 44, 0);
  attribute(gl, 1, 4, 44, 16);
  attribute(gl, 2, 3, 44, 32);

  const markData = new Float32Array(MAX_MARKS * 10);
  const markVao = gl.createVertexArray();
  const markBuf = gl.createBuffer();
  gl.bindVertexArray(markVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, markBuf);
  gl.bufferData(gl.ARRAY_BUFFER, markData.byteLength, gl.DYNAMIC_DRAW);
  attribute(gl, 0, 4, 40, 0);
  attribute(gl, 1, 2, 40, 16);
  attribute(gl, 2, 4, 40, 24);
  gl.bindVertexArray(null);

  // The drag marks live in their own texture that covers the room.
  const trailTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, trailTex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, TRAIL_W, TRAIL_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const trailFbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, trailFbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, trailTex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  let marks = 0;
  const putMark = (ax, ay, bx, by, w, kind, c, alpha) => {
    if (marks >= MAX_MARKS) return;
    const o = marks++ * 10;
    markData[o] = ax; markData[o + 1] = ay; markData[o + 2] = bx; markData[o + 3] = by;
    markData[o + 4] = w; markData[o + 5] = kind;
    markData[o + 6] = c[0]; markData[o + 7] = c[1]; markData[o + 8] = c[2]; markData[o + 9] = alpha;
  };
  const marksApi = {
    line: (ax, ay, bx, by, w, c, a = 1) => putMark(ax, ay, bx, by, w, 0, c, a),
    arrow: (x, y, angle, len, w, c, a = 1) => putMark(x, y, x + Math.cos(angle) * len, y + Math.sin(angle) * len, w, 1, c, a),
    ring: (x, y, r, w, c, a = 1) => putMark(x, y, x + r, y, w, 2, c, a),
    puff: (x, y, r, c, a = 1) => putMark(x, y, x + r, y, 0.01, 3, c, a),
  };

  function drawMarks(cam) {
    if (!marks) return;
    gl.useProgram(mark.id);
    camera(gl, mark, cam, canvas);
    gl.bindVertexArray(markVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, markBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, markData, 0, marks * 10);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, marks);
    marks = 0;
  }

  function setLoadUniforms(world, pose, cam) {
    const s = world.shape;
    gl.useProgram(load.id);
    camera(gl, load, cam, canvas);
    gl.uniform3f(load.u.uPose, pose.x, pose.y, pose.a);
    gl.uniform1f(load.u.uReach, s.reach);
    const [a, b] = s.parts;
    gl.uniform4f(load.u.uPartA, a.x0, a.y0, a.x1, a.y1);
    gl.uniform4f(load.u.uPartB, b.x0, b.y0, b.x1, b.y1);
    gl.bindVertexArray(empty);
  }

  return {
    gl,
    marks: marksApi,

    clearTrail() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, trailFbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },

    // Press the load's outline into the floor.
    stampTrail(world) {
      const { W, H } = world.arena;
      gl.bindFramebuffer(gl.FRAMEBUFFER, trailFbo);
      gl.viewport(0, 0, TRAIL_W, TRAIL_H);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      setLoadUniforms(world, world.body, { x: W / 2, y: H / 2, zoom: TRAIL_W / W });
      // Flip so that texture row 0 is the top of the room.
      gl.uniform2f(load.u.uView, TRAIL_W, -TRAIL_H);
      gl.uniform3f(load.u.uCam, W / 2, H / 2, TRAIL_W / W);
      gl.uniform2f(load.u.uShift, 0, 0);
      gl.uniform1i(load.u.uMode, 2);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },

    // scene: { world, cam, pose, alpha, inside, time, lift, flash, drawMarksUnder, drawMarksOver }
    render(scene) {
      const { world, cam, pose, alpha, inside, time } = scene;
      const { arena } = world;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.BLEND);

      gl.useProgram(floor.id);
      gl.uniform3f(floor.u.uCam, cam.x, cam.y, cam.zoom);
      gl.uniform2f(floor.u.uView, canvas.width, canvas.height);
      const floorRects = floorOf(arena);
      const rects = new Float32Array(48);
      floorRects.forEach((r, i) => rects.set(r, i * 4));
      gl.uniform4fv(floor.u['uRects[0]'], rects);
      gl.uniform1i(floor.u.uRectCount, floorRects.length);
      gl.uniform2f(floor.u.uArena, arena.W, arena.H);
      gl.uniform2f(floor.u.uNest, world.cfg.nest.x, world.cfg.nest.y);
      gl.uniform1f(floor.u.uTime, time);
      gl.uniform1f(floor.u.uScent, inside ? 1 : 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, trailTex);
      gl.uniform1i(floor.u.uTrail, 0);
      gl.bindVertexArray(empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      // The load rides a little higher the more ants are lifting it.
      const height = 0.18 + 0.55 * scene.lift;
      setLoadUniforms(world, pose, cam);
      gl.uniform2f(load.u.uShift, height * 0.8, height);
      gl.uniform1f(load.u.uSoft, 0.25 + height * 0.7);
      gl.uniform1i(load.u.uMode, 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.uniform2f(load.u.uShift, 0, 0);
      gl.uniform1i(load.u.uMode, 0);
      gl.uniform1f(load.u.uFlash, scene.flash);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      scene.under?.(marksApi);
      drawMarks(cam);

      // ants
      let n = 0;
      for (const a of world.ants) {
        if (n >= MAX_ANTS) break;
        const holding = a.site >= 0;
        const px = a.px ?? a.x, py = a.py ?? a.y, ph = a.ph ?? a.heading;
        let x = a.x, y = a.y, h = a.heading;
        if (Math.abs(a.x - px) < 1.5 && Math.abs(a.y - py) < 1.5) {
          x = px + (a.x - px) * alpha;
          y = py + (a.y - py) * alpha;
          let dh = a.heading - ph;
          if (dh > Math.PI) dh -= 2 * Math.PI;
          if (dh < -Math.PI) dh += 2 * Math.PI;
          h = ph + dh * alpha;
        }
        // A holder faces the load and walks backwards, so it is drawn turned round.
        let c = Math.cos(h), s = Math.sin(h);
        if (holding) {
          x -= c * 0.2;
          y -= s * 0.2;
          c = -c;
          s = -s;
        }
        const role = holding ? (a.pulling ? 'pull' : 'lift') : 'search';
        const o = n++ * 11;
        antData[o] = x; antData[o + 1] = y; antData[o + 2] = c; antData[o + 3] = s;
        const size = 0.93 + 0.17 * ((a.id * 0.61803) % 1);
        antData[o + 4] = a.walked * 6.5;
        antData[o + 5] = holding ? (world.stats.speed > 0.15 ? 0.8 : 0.1) : 1;
        antData[o + 6] = inside ? (holding ? 1 : 0.65) : 0;
        antData[o + 7] = size;
        antData.set(ROLE_COLORS[role], o + 8);
      }
      gl.useProgram(ant.id);
      camera(gl, ant, cam, canvas);
      gl.bindVertexArray(antVao);
      gl.bindBuffer(gl.ARRAY_BUFFER, antBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, antData, 0, n * 11);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);

      scene.over?.(marksApi);
      drawMarks(cam);
      gl.bindVertexArray(null);
    },
  };
}

// The open floor as rectangles: one per room, one through each slit.
function floorOf(arena) {
  const rects = [];
  let left = 0;
  for (const w of arena.walls) {
    rects.push([left, 0, w.x0, arena.H]);
    rects.push([w.x0 - 2.5, w.slitY - w.gap / 2, w.x1 + 2.5, w.slitY + w.gap / 2]);
    left = w.x1;
  }
  rects.push([left, 0, arena.W, arena.H]);
  return rects;
}

function camera(gl, p, cam, canvas) {
  gl.uniform2f(p.u.uView, canvas.width, canvas.height);
  gl.uniform3f(p.u.uCam, cam.x, cam.y, cam.zoom);
}

function attribute(gl, index, size, stride, offset) {
  gl.enableVertexAttribArray(index);
  gl.vertexAttribPointer(index, size, gl.FLOAT, false, stride, offset);
  gl.vertexAttribDivisor(index, 1);
}

function program(gl, vsSource, fsSource) {
  const compile = (type, source) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  };
  const id = gl.createProgram();
  gl.attachShader(id, compile(gl.VERTEX_SHADER, vsSource));
  gl.attachShader(id, compile(gl.FRAGMENT_SHADER, fsSource));
  gl.linkProgram(id);
  if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(id));
  const u = {};
  const count = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(id, i);
    u[info.name] = gl.getUniformLocation(id, info.name);
  }
  return { id, u };
}

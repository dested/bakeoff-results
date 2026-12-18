// The page's whole job: compile scene.glsl, draw it on one full-screen triangle
// pair, and hand it time, resolution, the pointer and its own previous frame.
// Nothing here draws anything.
import { createAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const film = params.get('film') === '1';
const seek = parseFloat(params.get('t') || '0') || 0;   // ?t=20 jumps into the story

const canvas = document.getElementById('c');
const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });

function fail(msg) {
  const el = document.getElementById('err');
  el.textContent = msg;
  el.style.display = 'block';
  throw new Error(msg);
}
if (!gl) fail('This needs WebGL2.');
if (!gl.getExtension('EXT_color_buffer_float')) fail('This needs EXT_color_buffer_float.');

const VERT = `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }`;

function compile(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) fail(gl.getShaderInfoLog(s));
  return s;
}

const source = await (await fetch('scene.glsl')).text();
const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, source));
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) fail(gl.getProgramInfoLog(prog));
gl.useProgram(prog);

const U = Object.fromEntries(['uRes', 'uTime', 'uPointer', 'uFrame', 'uPrev']
  .map(n => [n, gl.getUniformLocation(prog, n)]));
gl.uniform1i(U.uPrev, 0);
gl.bindVertexArray(gl.createVertexArray());

// Two float buffers, swapped every frame: draw into one while reading the other.
let buffers = [], frame = 0;
function makeBuffer(w, h) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { tex, fbo };
}
function resize() {
  // Render at native resolution, capped so very large screens still run at 60 fps.
  let w = Math.max(16, Math.round(innerWidth * devicePixelRatio));
  let h = Math.max(16, Math.round(innerHeight * devicePixelRatio));
  const cap = Math.min(1, Math.sqrt((2560 * 1440) / (w * h)));
  w = Math.round(w * cap);
  h = Math.round(h * cap);
  if (canvas.width === w && canvas.height === h && buffers.length) return;
  canvas.width = w;
  canvas.height = h;
  for (const b of buffers) { gl.deleteTexture(b.tex); gl.deleteFramebuffer(b.fbo); }
  buffers = [makeBuffer(w, h), makeBuffer(w, h)];
  frame = 0;
}
addEventListener('resize', resize);
resize();

// ---- pointer (ignored while filming, so the story plays itself) -------------
const pointer = { x: 0, y: 0, down: false, here: false };
function track(e) {
  const r = canvas.getBoundingClientRect();
  pointer.x = (e.clientX - r.left) / r.width * canvas.width;
  pointer.y = (1 - (e.clientY - r.top) / r.height) * canvas.height;
  pointer.here = true;
}
if (!film) {
  addEventListener('pointermove', track);
  addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    track(e);
    pointer.down = true;
    canvas.setPointerCapture?.(e.pointerId);
  });
  addEventListener('pointerup', e => { pointer.down = false; if (e.pointerType === 'touch') pointer.here = false; });
  addEventListener('pointercancel', () => { pointer.down = false; });
  addEventListener('blur', () => { pointer.down = false; });
  document.documentElement.addEventListener('pointerleave', () => { pointer.here = false; pointer.down = false; });
}

// ---- clock and sound ----------------------------------------------------------
let t0 = performance.now();
const now = () => (performance.now() - t0) / 1000 + seek;
const audio = createAudio(now, pointer);
const wake = () => audio.resume();
addEventListener('pointerdown', wake);
addEventListener('keydown', e => {
  wake();
  if (e.key === 'm') audio.toggleMute();
  if (e.key === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  if (e.key === 'r') { t0 = performance.now(); frame = 0; audio.restart(); }
});

function render() {
  const [src, dst] = frame % 2 ? [buffers[1], buffers[0]] : [buffers[0], buffers[1]];
  const w = canvas.width, h = canvas.height;
  gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
  gl.viewport(0, 0, w, h);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, src.tex);
  gl.uniform2f(U.uRes, w, h);
  gl.uniform1f(U.uTime, now());
  gl.uniform4f(U.uPointer, pointer.x, pointer.y, pointer.down ? 1 : 0, pointer.here ? 1 : 0);
  gl.uniform1i(U.uFrame, frame);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // copy the colour (not another shader pass) to the screen
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, dst.fbo);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  frame++;
}
function loop() {
  render();
  requestAnimationFrame(loop);
}
// Draw one frame first (some drivers compile lazily), then start the clock.
render();
gl.finish();
t0 = performance.now();
frame = 0;
audio.restart();
window.__ready = true;
requestAnimationFrame(loop);

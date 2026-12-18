// The page's whole job: compile scene.glsl, draw one rectangle with it, and feed
// it time, resolution and the pointer.  Everything you see is in the shader.
// (The sound is made here with WebAudio - it is synthesised, there are no files.)
'use strict';

const params = new URLSearchParams(location.search);
const FILM   = params.has('film');
const FREEZE = params.has('freeze');                 // debug: hold one moment (?t=12.5&freeze)
const T_OFF  = parseFloat(params.get('t') || '0');   // debug: start this many seconds in
const FIXED_SCALE = parseFloat(params.get('scale') || '0');
if (FILM) document.body.classList.add('film');

// Must match the constants at the top of scene.glsl (used only to time the sound).
const WH_T = 24.0, WH_APEX = 12.5;

const canvas = document.getElementById('c');
const errBox = document.getElementById('err');
function fail(msg) { errBox.hidden = false; errBox.textContent = msg; document.title = 'ERROR'; console.error(msg); }

const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false,
                                         powerPreference: 'high-performance', preserveDrawingBuffer: FREEZE });
if (!gl) fail('This needs WebGL2.');

// ---------------------------------------------------------------- shader setup
const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;

function compile(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

let uTime, uRes, uPointer, ready = false;
fetch('scene.glsl').then(r => r.text()).then(src => {
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, src));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  // One rectangle: two triangles covering the screen.
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  uTime = gl.getUniformLocation(prog, 'uTime');
  uRes = gl.getUniformLocation(prog, 'uRes');
  uPointer = gl.getUniformLocation(prog, 'uPointer');
  ready = true;
  t0 = performance.now();
  requestAnimationFrame(frame);
}).catch(e => fail('Shader failed:\n' + e.message));

// --------------------------------------------------------------------- pointer
// The shader gets a gently smoothed pointer plus an "in use" value that fades
// out a few seconds after the last movement, handing the beam back to the scene.
const ptr = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, use: 0, last: -1e9, down: 0, press: 0 };
function onMove(e) {
  if (FILM) return;
  ptr.tx = e.clientX / innerWidth;
  ptr.ty = 1 - e.clientY / innerHeight;
  if (ptr.last < -1e8) { ptr.x = ptr.tx; ptr.y = ptr.ty; }
  ptr.last = performance.now();
}
addEventListener('pointermove', onMove);
addEventListener('pointerdown', e => { ptr.down = 1; onMove(e); startAudio(); });
addEventListener('pointerup', () => { ptr.down = 0; });
addEventListener('pointercancel', () => { ptr.down = 0; });
addEventListener('keydown', startAudio);

// ---------------------------------------------------------------------- frames
let t0 = performance.now(), prev = 0, scale = FIXED_SCALE || 1;

// Safety net: if this machine cannot hold 60 fps at full resolution, draw fewer
// pixels.  Preferably decided from the GPU's own timer (so a slow display or a
// screen recorder is never mistaken for a slow GPU); without that extension we
// try a lower resolution once and keep it only if frames actually got faster.
// On a fast GPU none of this ever triggers.  Disabled by ?scale= and ?freeze.
let adapt = !FIXED_SCALE && !FREEZE;
const tq = gl && gl.getExtension('EXT_disjoint_timer_query_webgl2');
let query = null, gpuMs = [], acc = 0, cnt = 0, mode = 'watch', baseDt = 0;
function adaptAfterFrame(dt, now, timed) {
  if (!adapt) return;
  if (tq) {
    if (timed) gl.endQuery(tq.TIME_ELAPSED_EXT);
    else if (query && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
      const bad = gl.getParameter(tq.GPU_DISJOINT_EXT);
      const ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(query); query = null;
      if (!bad) gpuMs.push(ms);
      if (gpuMs.length >= 24) {
        gpuMs.sort((a, b) => a - b);
        const med = gpuMs[12]; gpuMs = [];
        if (med > 13 && scale > 0.45) scale = Math.max(0.45, scale * Math.sqrt(10 / med));
      }
    }
  } else if (now - t0 > 2000 && dt < 0.1) {
    acc += dt; cnt++;
    if (cnt >= 120) {
      const avg = acc / cnt; acc = cnt = 0;
      if (mode === 'watch') { if (avg > 0.022 && scale > 0.5) { baseDt = avg; scale *= 0.7; mode = 'trial'; } }
      else if (avg < baseDt * 0.85) mode = 'watch';        // it helped: keep it (and keep watching)
      else { scale /= 0.7; adapt = false; }                // it did not: the GPU was never the limit
    }
  }
}
function sceneTime() { return FREEZE ? T_OFF : (performance.now() - t0) / 1000 + T_OFF; }

function resize() {
  // Never draw more than a 1080p frame's worth of pixels x 1.3; hi-dpi screens get upscaled.
  const dpr = Math.min(devicePixelRatio || 1, Math.sqrt(2.7e6 / (innerWidth * innerHeight)));
  const w = Math.max(2, Math.round(innerWidth * dpr * scale));
  const h = Math.max(2, Math.round(innerHeight * dpr * scale));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
}

function frame(now) {
  const dt = Math.min((now - prev) / 1000, 0.1); prev = now;

  resize();
  let timed = false;
  if (adapt && tq && !query && now - t0 > 1000) { query = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, query); timed = true; }

  const k = 1 - Math.exp(-dt * 7);
  ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k;
  const want = (!FILM && now - ptr.last < 4000) ? 1 : 0;
  ptr.use += (want - ptr.use) * (1 - Math.exp(-dt * (want ? 5 : 1.2)));

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform1f(uTime, sceneTime());
  gl.uniform2f(uRes, canvas.width, canvas.height);
  ptr.press += ((FILM ? 0 : ptr.down) - ptr.press) * (1 - Math.exp(-dt * 6));
  gl.uniform4f(uPointer, ptr.x * canvas.width, ptr.y * canvas.height, ptr.use, ptr.press);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  adaptAfterFrame(dt, now, timed);
  if (FREEZE) { gl.finish(); document.title = 'READY'; return; }
  requestAnimationFrame(frame);
}

// ----------------------------------------------------------------------- sound
// Wind, a slow chord, a foghorn from the lighthouse and the whale's answers,
// all timed off the same clock as the picture.
let ac = null, master, verb, echo, noiseBuf, lastEvent = -1e9;

function startAudio() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  ac.resume().catch(() => {});

  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(ac.destination);
  master = ac.createGain(); master.gain.value = 0; master.connect(comp);
  master.gain.setValueAtTime(0, ac.currentTime);
  master.gain.linearRampToValueAtTime(0.9, ac.currentTime + 3);

  // Reverb: an impulse response made of decaying noise.
  const len = ac.sampleRate * 4.5, ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  verb = ac.createConvolver(); verb.buffer = ir;
  const wet = ac.createGain(); wet.gain.value = 0.55; verb.connect(wet); wet.connect(master);

  // One shared echo for the whale's voice.
  echo = ac.createDelay(1); echo.delayTime.value = 0.43;
  const fb = ac.createGain(); fb.gain.value = 0.4; echo.connect(fb); fb.connect(echo); echo.connect(verb);

  noiseBuf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
  { const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

  // Wind: band-passed noise whose pitch and loudness wander.
  const wind = (freq, q, gain, lfoHz) => {
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); g.gain.value = gain;
    const lfo = ac.createOscillator(); lfo.frequency.value = lfoHz;
    const lg = ac.createGain(); lg.gain.value = freq * 0.45; lfo.connect(lg); lg.connect(f.frequency);
    const ag = ac.createGain(); ag.gain.value = gain * 0.5; lfo.connect(ag); ag.connect(g.gain);
    src.connect(f); f.connect(g); g.connect(master); g.connect(verb); src.start(); lfo.start();
  };
  wind(420, 0.7, 0.045, 0.071); wind(900, 1.2, 0.016, 0.113); wind(140, 0.5, 0.07, 0.043);

  // Chord: D, A, D, F, E - a few slow sine pairs beating against each other.
  [[73.42, 0.085], [110.0, 0.06], [146.83, 0.04], [174.61, 0.03], [329.63, 0.012], [440.0, 0.007]].forEach(([f, g], i) => {
    for (const det of [-0.35, 0.4]) {
      const o = ac.createOscillator(); o.type = i < 2 ? 'triangle' : 'sine'; o.frequency.value = f + det;
      const gn = ac.createGain(); gn.gain.value = g * 0.6;
      const lfo = ac.createOscillator(); lfo.frequency.value = 0.05 + i * 0.017 + (det > 0 ? 0.011 : 0);
      const lg = ac.createGain(); lg.gain.value = g * 0.35; lfo.connect(lg); lg.connect(gn.gain);
      o.connect(gn); gn.connect(master); gn.connect(verb); o.start(); lfo.start();
    }
  });
  setInterval(schedule, 120); schedule();
}

// A whale call: a sine that glides through three pitches, with a breathy octave and vibrato.
function call(at, f0, f1, f2, dur, gain) {
  const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain();
  const vib = ac.createOscillator(), vg = ac.createGain();
  o.type = 'sine'; o2.type = 'triangle';
  for (const [osc, m] of [[o, 1], [o2, 2.01]]) {
    osc.frequency.setValueAtTime(f0 * m, at);
    osc.frequency.exponentialRampToValueAtTime(f1 * m, at + dur * 0.55);
    osc.frequency.exponentialRampToValueAtTime(f2 * m, at + dur);
  }
  vib.frequency.value = 4.6; vg.gain.value = f1 * 0.018; vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
  g2.gain.value = 0.22; o2.connect(g2); g2.connect(g); o.connect(g);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + dur * 0.3);
  g.gain.linearRampToValueAtTime(gain * 0.7, at + dur * 0.7);
  g.gain.linearRampToValueAtTime(0, at + dur);
  g.connect(echo); g.connect(master); g.connect(verb);
  for (const n of [o, o2, vib]) { n.start(at); n.stop(at + dur + 0.1); }
}
// A rush of air / cloud: noise through a sweeping filter.
function whoosh(at, dur, gain, f0, f1) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
  f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + dur * 0.45);
  f.frequency.exponentialRampToValueAtTime(f0 * 0.7, at + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + dur * 0.35); g.gain.linearRampToValueAtTime(0, at + dur);
  s.connect(f); f.connect(g); g.connect(master); g.connect(verb); s.start(at); s.stop(at + dur + 0.1);
}
// The lighthouse foghorn: a low reedy two-note blast.
function horn(at) {
  [[87.31, 0, 2.6], [65.41, 2.2, 3.2]].forEach(([f, off, dur]) => {
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 330;
    const g = ac.createGain(), a = at + off;
    g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(0.16, a + 0.25);
    g.gain.setValueAtTime(0.16, a + dur - 0.5); g.gain.linearRampToValueAtTime(0, a + dur);
    o.connect(lp); lp.connect(g); g.connect(master); g.connect(verb); o.start(a); o.stop(a + dur + 0.1);
  });
}

// Events in each lap, in seconds relative to the apex of the leap.
const EVENTS = [
  [-11.0, at => horn(at)],                                                                         // the keeper calls
  [-8.2,  at => { whoosh(at, 6.0, 0.30, 160, 900); call(at + 0.8, 98, 196, 147, 4.4, 0.20); }],    // it surfaces and answers
  [-2.8,  at => { call(at, 294, 587, 440, 3.4, 0.11); call(at + 2.7, 392, 660, 330, 3.8, 0.09); }],// song at the top of the leap
  [3.0,   at => { whoosh(at, 7.0, 0.34, 240, 700); call(at + 1.2, 165, 110, 62, 5.0, 0.22); }],    // the dive
  [8.4,   at => { call(at, 82, 123, 73, 3.6, 0.10); }],                                            // from below
];
function schedule() {
  if (!ac || ac.state !== 'running' || !ready || FREEZE) return;
  const ts = sceneTime(), horizon = ts + 0.4;
  const lap0 = Math.floor((ts - WH_APEX) / WH_T) - 1;
  for (let lap = lap0; lap <= lap0 + 2; lap++) for (const [off, fn] of EVENTS) {
    const te = WH_APEX + lap * WH_T + off;
    if (te > lastEvent && te <= horizon && te > ts - 0.3) { fn(ac.currentTime + Math.max(te - ts, 0.02)); lastEvent = te; }
  }
}
// Try to start at once (works wherever autoplay is allowed, e.g. the film
// recording); otherwise the first click or key press starts it.
startAudio();

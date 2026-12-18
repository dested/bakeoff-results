// Page glue for scene.glsl: sets up WebGL2, draws one full-screen rectangle,
// feeds time, resolution and the pointer. Also plays a procedural soundtrack
// (Web Audio) that follows the same eclipse timeline as the shader.
(() => {
  const params = new URLSearchParams(location.search);
  const FILM = params.get('film') === '1';
  const T0 = parseFloat(params.get('t') || '0');        // start offset in seconds (try ?t=18)
  const FREEZE = params.get('freeze') === '1';          // hold time still (for stills)
  if (FILM) document.body.classList.add('film');

  const canvas = document.getElementById('c');
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) { document.body.style.background = '#200'; return; }

  const VS = `#version 300 es
  in vec2 aPos;
  void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
      window.__shaderError = gl.getShaderInfoLog(s);
    }
    return s;
  }

  // ------------------------------------------------------------------ pointer
  const drag = { x: 0, y: 0, down: 0, t: -100 };
  const hover = { x: 0, y: 0, inside: 0 };
  let now = 0;
  function toPx(e) {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * canvas.width, (1 - (e.clientY - r.top) / r.height) * canvas.height];
  }
  canvas.addEventListener('pointerdown', e => {
    [drag.x, drag.y] = toPx(e); drag.down = 1; drag.t = now;
    canvas.setPointerCapture(e.pointerId);
    unlockAudio();
  });
  canvas.addEventListener('pointermove', e => {
    [hover.x, hover.y] = toPx(e); hover.inside = 1;
    if (drag.down) [drag.x, drag.y] = toPx(e);
  });
  const up = () => { if (drag.down) { drag.down = 0; drag.t = now; } };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { hover.inside = 0; });
  window.addEventListener('keydown', unlockAudio);

  // ------------------------------------------------------------------ GL setup
  let prog, U = {};
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    const maxPx = 2560 * 1440;                 // keep 60 fps on very dense screens
    if (w * h > maxPx) { const k = Math.sqrt(maxPx / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  fetch('scene.glsl').then(r => r.text()).then(src => {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, src));
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); window.__shaderError = gl.getProgramInfoLog(prog); }
    gl.useProgram(prog);
    for (const n of ['uRes', 'uTime', 'uDrag', 'uHover']) U[n] = gl.getUniformLocation(prog, n);
    // one full-screen rectangle (two triangles)
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    start = performance.now();
    requestAnimationFrame(frame);
  });

  let start = 0;
  function frame(ms) {
    resize();
    now = FREEZE ? T0 : T0 + (ms - start) / 1000;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform1f(U.uTime, now);
    gl.uniform4f(U.uDrag, drag.x, drag.y, drag.down, drag.t);
    gl.uniform3f(U.uHover, hover.x, hover.y, hover.inside);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    window.__frames = (window.__frames || 0) + 1;
    updateAudio();
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------------ eclipse state, mirrored from scene.glsl
  const RS = 0.056, RM = 1.05, SUN = [0.30, 0.165];
  const PERIOD = 90, T_MID = 29, A = 0.05, TS = 8;
  const DIR = [0.3303, 0.9439], PERP = [0.9439, -0.3303];
  function sunVisible(dx, dy) {
    const D = Math.hypot(dx, dy), r = RM;
    if (D >= 1 + r) return 1;
    if (D <= r - 1) return 0;
    const cl = v => Math.max(-1, Math.min(1, v));
    const a1 = Math.acos(cl((D * D + 1 - r * r) / (2 * D)));
    const a2 = Math.acos(cl((D * D + r * r - 1) / (2 * D * r)));
    const k = Math.sqrt(Math.max(0, (-D + 1 + r) * (D + 1 - r) * (D - 1 + r) * (D + 1 + r)));
    return Math.max(0, Math.min(1, 1 - (a1 + r * r * a2 - 0.5 * k) / Math.PI));
  }
  const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  function moonOffset(t) {
    const s = ((t - T_MID + PERIOD / 2) % PERIOD + PERIOD) % PERIOD - PERIOD / 2;
    const x = A * Math.sinh(s / TS);
    let m = [DIR[0] * x + PERP[0] * 0.012, DIR[1] * x + PERP[1] * 0.012];
    if (drag.t > -50) {
      const W = canvas.width, H = canvas.height;
      const p = [((drag.x - 0.5 * W) / H - SUN[0]) / RS, ((drag.y - 0.5 * H) / H - SUN[1]) / RS];
      const since = t - drag.t;
      const w = drag.down ? smooth(0, 0.45, since) : 1 - smooth(0, 3, since);
      m = [m[0] + (p[0] - m[0]) * w, m[1] + (p[1] - m[1]) * w];
    }
    return m;
  }

  // ------------------------------------------------------------------ sound
  // Wind on the summit; birds that fall silent as the light goes; a low drone
  // that thickens with the shadow; a bell at the diamond ring; a choir-like
  // chord and crickets through totality.
  let ac = null, audio = null;
  function unlockAudio() {
    if (!ac) buildAudio();
    if (ac && ac.state !== 'running') ac.resume().catch(() => {});
  }
  function noiseBuffer(ctx, seconds, brown) {
    const n = Math.floor(ctx.sampleRate * seconds);
    const b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let last = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
      }
    }
    return b;
  }
  function buildAudio() {
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const ctx = ac;
    const master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3;
    master.connect(comp).connect(ctx.destination);
    master.gain.setTargetAtTime(2.2, ctx.currentTime + 0.05, 0.8);

    // simple reverb: decaying noise impulse
    const conv = ctx.createConvolver();
    const ir = ctx.createBuffer(2, ctx.sampleRate * 4, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2); }
    conv.buffer = ir;
    const wet = ctx.createGain(); wet.gain.value = 0.45; conv.connect(wet).connect(master);

    // wind
    const wind = ctx.createBufferSource(); wind.buffer = noiseBuffer(ctx, 6, true); wind.loop = true;
    const wf = ctx.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 500; wf.Q.value = 0.7;
    const wg = ctx.createGain(); wg.gain.value = 0.0;
    wind.connect(wf).connect(wg).connect(master); wind.start();
    const hiss = ctx.createBufferSource(); hiss.buffer = noiseBuffer(ctx, 5, false); hiss.loop = true;
    const hf = ctx.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 2200; hf.Q.value = 0.5;
    const hg = ctx.createGain(); hg.gain.value = 0.0;
    hiss.connect(hf).connect(hg).connect(master); hiss.start();

    // drone: A1 E2 A2 on detuned saws through a slowly opening lowpass
    const droneF = ctx.createBiquadFilter(); droneF.type = 'lowpass'; droneF.frequency.value = 120; droneF.Q.value = 2;
    const droneG = ctx.createGain(); droneG.gain.value = 0;
    droneF.connect(droneG); droneG.connect(master); droneG.connect(conv);
    for (const [f, det] of [[55, -6], [55, 5], [82.41, 3], [110, -4], [110, 7]]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
      const g = ctx.createGain(); g.gain.value = 0.16; o.connect(g).connect(droneF); o.start();
    }

    // choir: A major add 9 voiced high, vowel-ish bandpass formants, slow vibrato
    const choirG = ctx.createGain(); choirG.gain.value = 0;
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 700; f1.Q.value = 3;
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1150; f2.Q.value = 4;
    const choirIn = ctx.createGain(); choirIn.connect(f1); choirIn.connect(f2);
    f1.connect(choirG); f2.connect(choirG); choirG.connect(conv); choirG.connect(master);
    const vib = ctx.createOscillator(); vib.frequency.value = 4.8; const vibG = ctx.createGain(); vibG.gain.value = 5; vib.connect(vibG); vib.start();
    for (const f of [220, 277.18, 329.63, 440, 493.88, 554.37, 659.25]) {
      for (const det of [-8, 9]) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
        vibG.connect(o.detune);
        const g = ctx.createGain(); g.gain.value = 0.05; o.connect(g).connect(choirIn); o.start();
      }
    }

    // crickets: a high tone gated in quick trills
    const cr = ctx.createOscillator(); cr.type = 'sine'; cr.frequency.value = 4400;
    const crAm = ctx.createGain(); crAm.gain.value = 0;
    const trill = ctx.createOscillator(); trill.type = 'square'; trill.frequency.value = 28;
    const trillG = ctx.createGain(); trillG.gain.value = 0.5; trill.connect(trillG).connect(crAm.gain);
    const crG = ctx.createGain(); crG.gain.value = 0;
    cr.connect(crAm).connect(crG); crG.connect(master); crG.connect(conv);
    cr.start(); trill.start();
    const pulse = ctx.createOscillator(); pulse.frequency.value = 0.9; pulse.type = 'square';
    const pulseG = ctx.createGain(); pulseG.gain.value = 0.5; pulse.connect(pulseG).connect(crG.gain); pulse.start();

    audio = { ctx, wg, wf, hg, droneG, droneF, choirG, crG, pulseG, conv, master, lastF: 1, nextBird: 0 };
    window.__audio = { ctx, out: comp };   // exposed for testing levels
  }
  function bell(t0, gainScale) {
    const { ctx, master, conv } = audio;
    const g = ctx.createGain(); g.connect(master); g.connect(conv);
    for (const [ratio, amp, dec] of [[1, 0.35, 6], [2.76, 0.18, 3.5], [5.4, 0.1, 2], [8.93, 0.05, 1.2], [1.002, 0.2, 7]]) {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = 880 * ratio;
      const e = ctx.createGain(); e.gain.setValueAtTime(0, t0); e.gain.linearRampToValueAtTime(amp * gainScale, t0 + 0.01); e.gain.exponentialRampToValueAtTime(0.0001, t0 + dec);
      o.connect(e).connect(g); o.start(t0); o.stop(t0 + dec + 0.1);
    }
  }
  function bird(t0, loud) {
    const { ctx, master, conv } = audio;
    const o = ctx.createOscillator(); o.type = 'sine';
    const g = ctx.createGain(); g.gain.value = 0;
    const pan = ctx.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - 0.8;
    o.connect(g).connect(pan); pan.connect(master); pan.connect(conv);
    const base = 2600 + Math.random() * 1800;
    const n = 2 + Math.floor(Math.random() * 4);
    let t = t0;
    for (let i = 0; i < n; i++) {
      const d = 0.06 + Math.random() * 0.07;
      o.frequency.setValueAtTime(base * (1.25 + Math.random() * 0.2), t);
      o.frequency.exponentialRampToValueAtTime(base * (0.8 + Math.random() * 0.1), t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05 * loud, t + 0.01); g.gain.linearRampToValueAtTime(0, t + d);
      t += d + 0.04 + Math.random() * 0.06;
    }
    o.start(t0); o.stop(t + 0.1);
  }
  function updateAudio() {
    if (!audio) return;
    const { ctx } = audio;
    if (ctx.state !== 'running') return;
    const m = moonOffset(now);
    const f = sunVisible(m[0], m[1]);
    const dark = 1 - f;
    const total = smooth(0.004, 0, f);
    const ct = ctx.currentTime;
    const gust = 0.6 + 0.4 * Math.sin(now * 0.31) * Math.sin(now * 0.13 + 1);
    audio.wg.gain.setTargetAtTime(0.22 * gust * (1 - 0.5 * total), ct, 0.3);
    audio.wf.frequency.setTargetAtTime(280 + 520 * gust, ct, 0.3);
    audio.hg.gain.setTargetAtTime(0.025 * gust * (1 - 0.6 * total), ct, 0.3);
    const approach = smooth(0.5, 1.0, dark);
    audio.droneG.gain.setTargetAtTime(0.02 + 0.15 * approach, ct, 0.8);
    audio.droneF.frequency.setTargetAtTime(110 + 900 * approach * approach + 300 * total, ct, 0.8);
    audio.choirG.gain.setTargetAtTime(0.6 * total, ct, total > 0.5 ? 1.2 : 0.5);
    audio.pulseG.gain.setTargetAtTime(0.012 * total, ct, 1.0);
    // bells: the instant the last bead goes out, and the instant the first returns
    if ((audio.lastF > 0.0005 && f <= 0.0005) || (audio.lastF <= 0.0005 && f > 0.0005)) bell(ct + 0.02, 1);
    audio.lastF = f;
    // birds sing in daylight, go quiet as it darkens
    const birdy = smooth(0.85, 0.3, dark);
    if (ct > audio.nextBird) {
      if (birdy > 0.05) bird(ct + 0.05, birdy);
      audio.nextBird = ct + 0.6 + Math.random() * 2.2 / Math.max(birdy, 0.2);
    }
  }
  // Try to start sound straight away (works when autoplay is allowed, e.g. in the film);
  // otherwise the first click or key starts it.
  unlockAudio();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) unlockAudio(); });
})();

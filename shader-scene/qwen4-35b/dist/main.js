/* ---------------------------------------------------------------------------
   THE LAST LIGHT - page harness
   All of the picture comes from scene.glsl.  This file only:
     - uploads the shader and draws one full screen rectangle,
     - feeds it time, resolution and the pointer,
     - synthesises the sound (wind, rain, swell, thunder, a fog horn) with
       WebAudio, so there are no audio files either.
   --------------------------------------------------------------------------- */

const canvas = document.getElementById('c');
const errBox = document.getElementById('err');

const params = new URLSearchParams(location.search);
const FILM = params.get('film') === '1';
/* optional: start the 60 second cycle part way through, e.g. ?t=30
   (handy for looking at one moment of the story without waiting for it) */
const T_OFFSET = parseFloat(params.get('t') || '0') || 0;

/* ------------------------------------------------------------------ shader */

const VERT = `#version 300 es
precision highp float;
in vec2 a_pos;
void main(){ gl_Position = vec4(a_pos, 0.0, 1.0); }`;

function fail(msg){
  errBox.style.display = 'grid';
  errBox.textContent = msg;
  throw new Error(msg);
}

const gl = canvas.getContext('webgl2', {
  antialias: false, alpha: false, depth: false, stencil: false,
  powerPreference: 'high-performance', preserveDrawingBuffer: false
});
if (!gl) fail('WebGL2 is not available in this browser.');

function compile(type, src){
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)){
    const log = gl.getShaderInfoLog(s) || '';
    /* print the offending line numbers to make debugging easy */
    fail('Shader compile failed:\n' + log + '\n' +
         src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n'));
  }
  return s;
}

fetch('scene.glsl').then(r => {
  if (!r.ok) throw new Error('scene.glsl not found (' + r.status + ')');
  return r.text();
}).then(src => {
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, src));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
    fail('Link failed:\n' + gl.getProgramInfoLog(prog));
  gl.useProgram(prog);

  /* one rectangle, two triangles */
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER,
    new Float32Array([-1,-1,  1,-1,  -1,1,  -1,1,  1,-1,  1,1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a_pos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = {
    res:     gl.getUniformLocation(prog, 'u_res'),
    time:    gl.getUniformLocation(prog, 'u_time'),
    pointer: gl.getUniformLocation(prog, 'u_pointer'),
    film:    gl.getUniformLocation(prog, 'u_film'),
  };

  /* ------------------------------------------------------------- pointer */
  const pointer = [0.5, 0.42];
  function setPointer(cx, cy){
    pointer[0] = cx / window.innerWidth;
    pointer[1] = 1.0 - cy / window.innerHeight;
  }
  window.addEventListener('mousemove', e => setPointer(e.clientX, e.clientY));
  window.addEventListener('touchmove', e => {
    if (e.touches[0]) setPointer(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });

  /* --------------------------------------------------------------- resize */
  function resize(){
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(window.innerWidth  * dpr);
    const h = Math.round(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h){
      canvas.width = w; canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  /* ---------------------------------------------------------------- audio */
  let audio = { update(){} };
  try { audio = makeAudio(); } catch (e) { console.warn('audio unavailable:', e); }

  /* ---------------------------------------------------------------- frame */
  const t0 = performance.now();
  let lastFlash = 0;

  function frame(now){
    const t = (now - t0) / 1000 + T_OFFSET;
    resize();
    gl.uniform2f(U.res, canvas.width, canvas.height);
    gl.uniform1f(U.time, t);
    gl.uniform2f(U.pointer, pointer[0], pointer[1]);
    gl.uniform1f(U.film, FILM ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    /* keep the sound in step with the storm the shader is drawing */
    audio.update(t);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}).catch(e => fail(String(e && e.message || e)));

/* ===========================================================================
   Sound.  Nothing is loaded: every voice is a noise buffer or an oscillator
   shaped by a filter, exactly like the picture is shaped by maths.
   =========================================================================== */

function makeAudio(){
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return { update(){} };
  const ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = 0.0;
  master.connect(ctx.destination);

  /* --- noise buffers ---------------------------------------------------- */
  const sr = ctx.sampleRate;
  const white = ctx.createBuffer(1, sr * 4, sr);
  const pink  = ctx.createBuffer(1, sr * 4, sr);
  {
    const w = white.getChannelData(0), p = pink.getChannelData(0);
    let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0, last=0;
    for (let i = 0; i < w.length; i++){
      const u = Math.random() * 2 - 1;
      w[i] = u * 0.6;
      last = (last + 0.02 * u) / 1.02;                 // brown-ish
      p[i] = last * 3.0 + u * 0.08;
      b0 = 0.99886*b0 + u*0.0555179; b1 = 0.99332*b1 + u*0.0750759;
      b2 = 0.96900*b2 + u*0.1538520; b3 = 0.86650*b3 + u*0.3104856;
      b4 = 0.55000*b4 + u*0.5329522; b5 = -0.7616*b5 - u*0.0168980;
      p[i] += (b0+b1+b2+b3+b4+b5+b6+u*0.5362)*0.11;    // pink
      b6 = u * 0.115926;
    }
  }

  function loop(buf){
    const s = ctx.createBufferSource();
    s.buffer = buf; s.loop = true; s.start();
    return s;
  }
  function gain(v){ const g = ctx.createGain(); g.gain.value = v; return g; }
  function filt(type, f, q){
    const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f;
    if (q !== undefined) b.Q.value = q;
    return b;
  }

  /* --- wind: pink noise through a moving low pass, plus a resonant howl -- */
  const windGain = gain(0.0);
  const windLP   = filt('lowpass', 500, 0.7);
  loop(pink).connect(windLP).connect(windGain).connect(master);
  const howl = gain(0.0);
  const howlBP = filt('bandpass', 320, 5.0);
  loop(pink).connect(howlBP).connect(howl).connect(master);
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoAmt = gain(180);
  lfo.connect(lfoAmt).connect(windLP.frequency); lfo.start();
  const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.043;
  const lfo2Amt = gain(140);
  lfo2.connect(lfo2Amt).connect(howlBP.frequency); lfo2.start();

  /* --- rain: white noise, band shaped ------------------------------------ */
  const rainGain = gain(0.0);
  const rainHP = filt('highpass', 1400, 0.6);
  const rainLP = filt('lowpass', 9000, 0.6);
  loop(white).connect(rainHP).connect(rainLP).connect(rainGain).connect(master);

  /* --- swell: brown noise, slow surges ----------------------------------- */
  const seaGain = gain(0.0);
  const seaLP = filt('lowpass', 260, 0.8);
  loop(pink).connect(seaLP).connect(seaGain).connect(master);
  const swellLfo = ctx.createOscillator(); swellLfo.frequency.value = 0.11;
  const swellAmt = gain(0.5);
  swellLfo.connect(swellAmt).connect(seaGain.gain); swellLfo.start();

  /* --- a low unease drone ------------------------------------------------ */
  const drone = gain(0.0);
  const o1 = ctx.createOscillator(); o1.type = 'sine';     o1.frequency.value = 41.2;
  const o2 = ctx.createOscillator(); o2.type = 'sine';     o2.frequency.value = 61.7;
  o1.connect(drone); o2.connect(drone); drone.connect(master);
  o1.start(); o2.start();

  /* --- thunder ----------------------------------------------------------- */
  function thunder(delay, strength){
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = pink; src.loop = true;
    const lp = filt('lowpass', 900, 0.9);
    lp.frequency.setValueAtTime(700, t);
    lp.frequency.exponentialRampToValueAtTime(90, t + 2.6);
    const g = gain(0.0001);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.55 * strength, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8 + Math.random() * 1.4);
    src.connect(lp).connect(g).connect(master);
    src.start(t); src.stop(t + 4.5);

    const sub = ctx.createOscillator(); sub.type = 'sine';
    sub.frequency.setValueAtTime(58, t);
    sub.frequency.exponentialRampToValueAtTime(28, t + 2.0);
    const sg = gain(0.0001);
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.exponentialRampToValueAtTime(0.30 * strength, t + 0.10);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    sub.connect(sg).connect(master);
    sub.start(t); sub.stop(t + 2.6);
  }

  /* --- fog horn: a low, soft, two note call every so often --------------- */
  function horn(delay){
    const t = ctx.currentTime + delay;
    const g = gain(0.0001);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.075, t + 0.55);
    g.gain.setValueAtTime(0.075, t + 1.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
    const lp = filt('lowpass', 420, 0.8);
    [82.4, 123.5].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i ? 'triangle' : 'sawtooth';
      o.frequency.value = f;
      const og = gain(i ? 0.35 : 0.5);
      o.connect(og).connect(lp);
      o.start(t); o.stop(t + 2.8);
    });
    lp.connect(g).connect(master);
  }

  /* --- mirror of the shader's storm clock -------------------------------- */
  const CYCLE = 60.0;
  const TAU = Math.PI * 2;
  const sat = x => Math.min(1, Math.max(0, x));
  const smoothstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  function hash11(p){
    p = p - Math.floor(p);
    p *= 0.1031; p = p - Math.floor(p);
    p = p * (p + 33.33); p = p - Math.floor(p);
    p = p * (p + p);     return p - Math.floor(p);
  }
  function fury(st){
    const spent  = 1 - smoothstep(20, 34, st);
    const rising = smoothstep(43, 57, st);
    return 0.10 + 0.90 * Math.max(spent, rising);
  }
  /* same gate as the shader, but softened so tiny float differences between
     JavaScript and GLSL can never make the thunder disagree with the flash */
  function flashAt(t, fy){
    const slot = 6.0;
    const k = Math.floor(t / slot);
    const h = hash11(k * 3.71 + 11.0);
    const local = t - k * slot;
    const fires = smoothstep(0.40, 0.46, h);
    if (fires <= 0.001) return 0;
    const e1 = Math.exp(-local * 5.0) * (0.72 + 0.28 * Math.sin(local * 47.0));
    const l2 = local - 0.26, e2 = l2 > 0 ? Math.exp(-l2 * 6.5) * 0.85 : 0;
    const l3 = local - 0.55, e3 = l3 > 0 ? Math.exp(-l3 * 9.0) * 0.55 : 0;
    return fires * Math.max(Math.max(e1, e2), e3) * (0.45 + 0.55 * hash11(k * 1.37)) * fy;
  }

  let lastSlot = -1, nextHorn = 12, started = false;

  function start(){
    if (started) return;
    started = true;
    ctx.resume().then(() => {
      master.gain.setTargetAtTime(0.85, ctx.currentTime, 1.2);
    });
    ctx.resume();
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
    window.addEventListener(ev, start, { once: false, passive: true }));
  start();

  function update(t){
    if (!started || ctx.state !== 'running') return;
    const st = t % CYCLE;
    const fy = fury(st);
    const now = ctx.currentTime;
    windGain.gain.setTargetAtTime(0.05 + 0.30 * fy, now, 0.4);
    howl.gain.setTargetAtTime(0.010 + 0.055 * fy * fy, now, 0.6);
    rainGain.gain.setTargetAtTime(0.010 + 0.075 * fy, now, 0.5);
    seaGain.gain.setTargetAtTime(0.10 + 0.30 * fy, now, 0.7);
    drone.gain.setTargetAtTime(0.020 + 0.045 * (1 - fy), now, 1.5);

    const k = Math.floor(t / 6.0);
    if (k !== lastSlot){
      lastSlot = k;
      const f = flashAt(k * 6.0 + 0.02, fy);
      if (f > 0.12) thunder(0.35 + Math.random() * 0.9, sat(f * 1.4));
    }
    if (t > nextHorn){ nextHorn = t + 23 + Math.random() * 9; horn(0.1); }
  }

  return { update };
}
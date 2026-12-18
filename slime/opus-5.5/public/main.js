import { AGENT_WGSL, DIFFUSE_WGSL, RENDER_WGSL, SPECIES } from './shaders.js';
import { SlimeAudio } from './audio.js';
import { buildFilm, NatureDirector } from './director.js';

const Q = new URLSearchParams(location.search);
const FILM = Q.has('film');
const canvas = document.getElementById('c');
const ui = document.getElementById('ui');
const hint = document.getElementById('hint');

const TOOL = { none: 0, feed: 1, cut: 2, swirl: 3, seed: 4 };
const TOOL_RADIUS = { 1: 46, 2: 18, 3: 120, 4: 36 };



const state = {
  tool: TOOL.feed, seedSpecies: 0, brushScale: 1,
  pointer: { x: 0, y: 0, px: 0, py: 0, down: false, inside: false, lastMove: 0, type: 'mouse' },
  counts: [0, 0, 0, 0], fps: 60, N: 0, maxN: 0,
};
window.__slime = {
  get agents() { return state.N; },
  get species() { return state.counts.filter((c) => c > Math.max(2000, state.N * 0.004)).length; },
  get counts() { return state.counts.slice(); },
  get fps() { return Math.round(state.fps); },
  get tool() { return Object.keys(TOOL).find((k) => TOOL[k] === state.tool); },
};

function fail(msg) {
  const e = document.getElementById('err');
  e.style.display = 'grid';
  e.textContent = msg;
  ui.classList.add('hidden');
}

const audio = new SlimeAudio();

async function main() {
  if (!navigator.gpu) return fail('This needs WebGPU (desktop Chrome / Edge 113+).');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) return fail('No WebGPU adapter available.');
  const lim = adapter.limits;
  const device = await adapter.requestDevice({
    requiredLimits: {
      maxStorageBufferBindingSize: lim.maxStorageBufferBindingSize,
      maxBufferSize: lim.maxBufferSize,
    },
  });
  device.lost.then((info) => console.warn('device lost', info));
  const ctx = canvas.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();

  const fallback = adapter.isFallbackAdapter || adapter.info?.isFallbackAdapter;
  const capN = Math.floor(Math.min(lim.maxStorageBufferBindingSize, lim.maxBufferSize) / 16);
  const wantN = +Q.get('agents') || (fallback ? 400_000 : 8_388_608);
  const MAXN = Math.max(65536, Math.min(capN, wantN));
  state.maxN = MAXN;
  state.N = MAXN;

  const agentMod = device.createShaderModule({ code: AGENT_WGSL });
  const diffMod = device.createShaderModule({ code: DIFFUSE_WGSL });
  const rendMod = device.createShaderModule({ code: RENDER_WGSL });
  for (const m of [agentMod, diffMod, rendMod]) {
    const info = await m.getCompilationInfo();
    for (const msg of info.messages) if (msg.type === 'error') { console.error(msg.message, msg.lineNum); return fail('Shader error: ' + msg.message); }
  }
  const agentPipe = device.createComputePipeline({ layout: 'auto', compute: { module: agentMod, entryPoint: 'main' } });
  const diffPipe = device.createComputePipeline({ layout: 'auto', compute: { module: diffMod, entryPoint: 'main' } });
  const rendPipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: rendMod, entryPoint: 'vs' },
    fragment: { module: rendMod, entryPoint: 'fs', targets: [{ format }] },
    primitive: { topology: 'triangle-list' },
  });

  const UBYTES = 96 + 4 * 48;
  const ubuf = device.createBuffer({ size: UBYTES, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const uarr = new ArrayBuffer(UBYTES);
  const uf = new Float32Array(uarr);
  const uu = new Uint32Array(uarr);
  const agentBuf = device.createBuffer({ size: MAXN * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
  const countBuf = device.createBuffer({ size: 32, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
  const countRead = device.createBuffer({ size: 32, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
  let readPending = false;

  let W = 0, H = 0, rs = 1;
  let trail = [], foodBuf, depBuf, agentBG = [], diffBG = [], rendBG = [];
  let ping = 0;
  let frameNo = 0;

  function allocField() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1);
    let w = Math.max(64, Math.round(innerWidth * dpr));
    let h = Math.max(64, Math.round(innerHeight * dpr));
    const maxPx = 1920 * 1200;
    if (w * h > maxPx) { const k = Math.sqrt(maxPx / (w * h)); w = Math.round(w * k); h = Math.round(h * k); }
    W = w; H = h;
    rs = Math.min(H / 1080, W / 1920) * 0.5 + 0.5 * (H / 1080);
    rs = Math.max(0.55, rs);
    canvas.width = W; canvas.height = H;
    ctx.configure({ device, format, alphaMode: 'opaque' });
    for (const b of [...trail, foodBuf, depBuf]) b && b.destroy();
    const px = W * H;
    trail = [0, 1].map(() => device.createBuffer({ size: px * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }));
    foodBuf = device.createBuffer({ size: px * 4, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    depBuf = device.createBuffer({ size: px * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    const e = (b, buffer) => ({ binding: b, resource: { buffer } });
    agentBG = [0, 1].map((k) => device.createBindGroup({ layout: agentPipe.getBindGroupLayout(0), entries: [e(0, ubuf), e(1, agentBuf), e(2, trail[k]), e(3, foodBuf), e(4, depBuf), e(5, countBuf)] }));
    diffBG = [0, 1].map((k) => device.createBindGroup({ layout: diffPipe.getBindGroupLayout(0), entries: [e(0, ubuf), e(1, trail[k]), e(2, trail[1 - k]), e(3, foodBuf), e(4, depBuf), e(5, countBuf)] }));
    rendBG = [0, 1].map((k) => device.createBindGroup({ layout: rendPipe.getBindGroupLayout(0), entries: [e(0, ubuf), e(1, trail[k]), e(2, foodBuf)] }));
    ping = 0;
  }

  // ---- initial world: spore-sown territories plus dense colonies bursting outward
  function seedWorld() {
    const N = MAXN;
    const a = new Float32Array(N * 4);
    const rnd = Math.random;
    const colonies = [];
    const minD = Math.min(W, H) * 0.2;
    const pickPos = () => {
      for (let tries = 0; tries < 60; tries++) {
        const x = W * (0.1 + 0.8 * rnd()), y = H * (0.12 + 0.76 * rnd());
        if (colonies.every((c) => Math.hypot(c.x - x, c.y - y) > minD)) return [x, y];
      }
      return [W * rnd(), H * rnd()];
    };
    const plan = [[0, 3], [1, 3], [2, 3], [3, 2]];
    const SCATTER = 0.45; // share of agents scattered as spores over each colony's territory
    for (const [s, n] of plan) for (let k = 0; k < n; k++) {
      const [x, y] = pickPos();
      const nAg = N * (1 - SCATTER) * SPECIES[s].frac / n;
      const r = Math.min(Math.min(W, H) * 0.22, Math.max(40 * rs, Math.sqrt(nAg / (Math.PI * 10))));
      colonies.push({ s, x, y, r, w: SPECIES[s].frac / n });
    }
    let cum = 0;
    const cdf = colonies.map((c) => (cum += c.w));
    const nearest = (x, y) => {
      let best = 0, bd = 1e18;
      for (let k = 0; k < colonies.length; k++) {
        let dx = Math.abs(x - colonies[k].x), dy = Math.abs(y - colonies[k].y);
        dx = Math.min(dx, W - dx); dy = Math.min(dy, H - dy);
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = k; }
      }
      return colonies[best];
    };
    for (let i = 0; i < N; i++) {
      let x, y, ang, s;
      if (rnd() < SCATTER) {
        x = rnd() * W; y = rnd() * H; ang = rnd() * Math.PI * 2;
        s = nearest(x, y).s;
      } else {
        const u = rnd() * cum;
        let ci = 0; while (cdf[ci] < u) ci++;
        const c = colonies[ci];
        const th = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * c.r;
        x = c.x + Math.cos(th) * r; y = c.y + Math.sin(th) * r;
        ang = th + (rnd() - 0.5) * 0.5; s = c.s;
      }
      a[i * 4] = ((x % W) + W) % W; a[i * 4 + 1] = ((y % H) + H) % H;
      a[i * 4 + 2] = ((ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      a[i * 4 + 3] = s;
    }
    device.queue.writeBuffer(agentBuf, 0, a);
    const z = new Uint32Array(8);
    for (let s = 0; s < 4; s++) z[s] = z[s + 4] = Math.round(N * SPECIES[s].frac);
    device.queue.writeBuffer(countBuf, 0, z);
    frameNo = 0;
  }

  allocField();
  seedWorld();

  // ---- input
  const toSim = (e) => [(e.clientX / innerWidth) * W, (e.clientY / innerHeight) * H];
  const P = state.pointer;
  let activePointer = null;
  canvas.addEventListener('pointerdown', (e) => {
    audio.unlock();
    if (activePointer !== null) return;
    activePointer = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    [P.x, P.y] = toSim(e); P.px = P.x; P.py = P.y;
    P.down = true; P.inside = true; P.type = e.pointerType; P.lastMove = performance.now();
    if (e.button === 2) { P.altTool = state.tool; state.tool = TOOL.cut; }
    audio.strokeStart(state.tool, state.seedSpecies, P.x / W);
    director.userTouched();
    showUI();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (activePointer !== null && e.pointerId !== activePointer) return;
    [P.x, P.y] = toSim(e); P.inside = true; P.type = e.pointerType; P.lastMove = performance.now();
    if (e.pointerType === 'mouse') showUI(true);
  });
  const up = (e) => {
    if (e.pointerId !== activePointer) return;
    activePointer = null; P.down = false;
    if (P.altTool !== undefined) { state.tool = P.altTool; P.altTool = undefined; updateButtons(); }
    if (e.pointerType !== 'mouse') P.inside = false;
    audio.strokeEnd();
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !P.down) P.inside = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    state.brushScale = Math.min(3, Math.max(0.35, state.brushScale * Math.exp(-e.deltaY * 0.0012)));
  }, { passive: false });

  function setTool(t, sp) {
    state.tool = t;
    if (sp !== undefined) state.seedSpecies = sp;
    updateButtons();
  }
  function updateButtons() {
    for (const b of ui.querySelectorAll('button')) {
      const on = (b.dataset.tool && TOOL[b.dataset.tool] === state.tool) ||
        (b.dataset.seed !== undefined && state.tool === TOOL.seed && +b.dataset.seed === state.seedSpecies) ||
        (b.dataset.act === 'sound' && audio.enabled);
      b.classList.toggle('on', !!on);
    }
  }
  ui.addEventListener('pointerdown', (e) => { e.stopPropagation(); audio.unlock(); });
  ui.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tool) setTool(TOOL[b.dataset.tool]);
    else if (b.dataset.seed !== undefined) setTool(TOOL.seed, +b.dataset.seed);
    else if (b.dataset.act === 'sound') { audio.toggle(); updateButtons(); }
    else if (b.dataset.act === 'reset') resetWorld();
  });
  addEventListener('keydown', (e) => {
    audio.unlock();
    const k = e.key.toLowerCase();
    if (k === '1') setTool(TOOL.feed);
    else if (k === '2') setTool(TOOL.cut);
    else if (k === '3') setTool(TOOL.swirl);
    else if (k >= '4' && k <= '7') setTool(TOOL.seed, +k - 4);
    else if (k === 'm') { audio.toggle(); updateButtons(); }
    else if (k === 'r') resetWorld();
    else if (k === 'h') ui.classList.toggle('hidden');
    else if (k === '[') state.brushScale = Math.max(0.35, state.brushScale / 1.2);
    else if (k === ']') state.brushScale = Math.min(3, state.brushScale * 1.2);
  });
  let uiTimer = 0;
  function showUI() {
    if (FILM) return;
    ui.classList.remove('idle');
    clearTimeout(uiTimer);
    uiTimer = setTimeout(() => { if (!ui.matches(':hover')) ui.classList.add('idle'); }, 3500);
  }
  ui.addEventListener('pointerleave', () => showUI());
  if (FILM) { ui.classList.add('hidden'); }
  else {
    showUI();
    setTimeout(() => hint.classList.add('show'), 1500);
    setTimeout(() => hint.classList.remove('show'), 8000);
  }
  updateButtons();

  let resizeT = 0;
  addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => { allocField(); seedWorld(); warm = 45; }, 250);
  });
  function resetWorld() {
    device.queue.writeBuffer(trail[0], 0, new Float32Array(W * H * 4));
    device.queue.writeBuffer(trail[1], 0, new Float32Array(W * H * 4));
    device.queue.writeBuffer(foodBuf, 0, new Float32Array(W * H));
    seedWorld(); warm = 45;
    audio.event('reset');
  }

  // ---- director (film autopilot / idle nature events)
  const director = FILM ? buildFilm() : new NatureDirector();

  // ---- frame loop
  let t0 = performance.now(), last = t0;
  let warm = 45;   // pre-simulate a little so the very first frame already has structure
  const ft = [];
  let lastAdjust = t0 + 2500;
  let simTime = 0;
  let cursorA = 0;
  let prevBrush = null;
  let stepAcc = 1;

  function writeUniforms(brush) {
    uf[0] = W; uf[1] = H; uf[2] = simTime; uf[3] = 1;
    uu[4] = frameNo; uu[5] = state.N; uu[6] = brush.tool; uu[7] = brush.species;
    uf[8] = brush.x; uf[9] = brush.y; uf[10] = brush.px; uf[11] = brush.py;
    uf[12] = brush.r; uf[13] = brush.strength; uf[14] = brush.seedPerFrame / state.N; uf[15] = 0.905;
    const density = state.N / (W * H);
    uf[16] = 0.72; uf[17] = 0.0035; uf[18] = rs; uf[19] = 0.26 * (4 / density);
    uf[20] = brush.cursor; uf[21] = brush.cursorTool;
    const nk = Math.floor(simTime / 1.7);
    uf[22] = W * (0.15 + 0.7 * frac(Math.sin(nk * 12.9898) * 43758.5453));
    uf[23] = H * (0.15 + 0.7 * frac(Math.sin(nk * 78.233) * 12543.123));
    for (let s = 0; s < 4; s++) {
      const S = SPECIES[s], o = 24 + s * 12;
      uf[o] = S.sa; uf[o + 1] = S.sd; uf[o + 2] = S.turn; uf[o + 3] = S.speed;
      uf[o + 4] = S.w[0]; uf[o + 5] = S.w[1]; uf[o + 6] = S.w[2]; uf[o + 7] = S.w[3];
      uf[o + 8] = S.food; uf[o + 9] = S.dep; uf[o + 10] = S.wander; uf[o + 11] = S.frac;
    }
    device.queue.writeBuffer(ubuf, 0, uarr);
  }

  function step(enc, readback) {
    const cp = enc.beginComputePass();
    cp.setPipeline(agentPipe);
    cp.setBindGroup(0, agentBG[ping]);
    cp.dispatchWorkgroups(Math.ceil(state.N / 256));
    cp.end();
    if (readback) enc.copyBufferToBuffer(countBuf, 0, countRead, 0, 32);
    const dp = enc.beginComputePass();
    dp.setPipeline(diffPipe);
    dp.setBindGroup(0, diffBG[ping]);
    dp.dispatchWorkgroups(Math.ceil(W / 16), Math.ceil(H / 16));
    dp.end();
    ping = 1 - ping;
  }

  const idleBrush = { tool: 0, species: 0, x: -1e4, y: -1e4, px: -1e4, py: -1e4, r: 10, strength: 0, seedPerFrame: 0, cursor: 0, cursorTool: 1 };

  function currentBrush(now, dt) {
    // user input has priority
    if (P.down || (!FILM && P.inside && P.type === 'mouse')) {
      const tool = state.tool;
      const r = TOOL_RADIUS[tool] * rs * state.brushScale;
      const b = {
        tool: P.down ? tool : 0, species: state.seedSpecies, x: P.x, y: P.y,
        px: P.px, py: P.py, r, strength: P.down ? 1 : 0, seedPerFrame: 10000, cursor: 0,
        cursorTool: tool,
      };
      cursorA += ((P.inside ? 1 : 0) - cursorA) * 0.25;
      b.cursor = cursorA;
      const speed = Math.hypot(P.x - P.px, P.y - P.py) / Math.max(dt, 1e-3) / H;
      if (P.down) audio.drag(tool, speed, P.x / W, P.y / H, state.seedSpecies);
      P.px = P.x; P.py = P.y;
      return b;
    }
    const g = director.brush(simTime, dt, W, H, state.counts, state.N);
    if (g) {
      const r = TOOL_RADIUS[g.tool || 1] * rs * (g.scale || 1);
      const b = {
        tool: g.active ? g.tool : 0, species: g.species || 0, x: g.x, y: g.y,
        px: prevBrush ? prevBrush.x : g.x, py: prevBrush ? prevBrush.y : g.y, r,
        strength: g.active ? (g.strength ?? 1) : 0, seedPerFrame: g.seedPerFrame || 10000,
        cursor: g.cursor || 0, cursorTool: g.tool || 1,
      };
      if (g.active && prevBrush && prevBrush.tool === 0) { b.px = g.x; b.py = g.y; }
      if (g.active) {
        const speed = Math.hypot(b.x - b.px, b.y - b.py) / Math.max(dt, 1e-3) / H;
        if (!prevBrush || prevBrush.tool !== b.tool) audio.strokeStart(b.tool, b.species, b.x / W);
        audio.drag(b.tool, speed, b.x / W, b.y / H, b.species);
      } else if (prevBrush && prevBrush.tool) audio.strokeEnd();
      prevBrush = { x: g.x, y: g.y, tool: b.tool };
      return b;
    }
    if (prevBrush && prevBrush.tool) audio.strokeEnd();
    prevBrush = null;
    cursorA *= 0.8;
    return { ...idleBrush, cursor: 0 };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dtms = Math.min(100, now - last);
    last = now;
    const dt = dtms / 1000;
    ft.push(dtms); if (ft.length > 90) ft.shift();
    state.fps = 1000 / (ft.reduce((a, b) => a + b, 0) / ft.length);

    // adaptive agent count: keep 60 fps by simulating fewer agents on slower GPUs
    if (now > lastAdjust && ft.length >= 90 && warm === 0) {
      const avg = ft.reduce((a, b) => a + b, 0) / ft.length;
      if (avg > 19.5 && state.N > 262144) {
        state.N = Math.max(262144, Math.floor(state.N * 0.75 / 256) * 256);
        lastAdjust = now + 1500; ft.length = 0;
        console.log('[slime] reducing agents to', state.N);
      }
    }

    const brush = currentBrush(now, dt);
    const enc = device.createCommandEncoder();
    // fixed 60 Hz simulation rate regardless of display refresh rate
    stepAcc = Math.min(2.5, stepAcc + dt * 60);
    let steps = stepAcc < 0.5 ? 0 : stepAcc > 1.8 ? 2 : 1;
    stepAcc -= steps;
    if (steps === 0 && brush.strength > 0) { steps = 1; stepAcc -= 1; }
    let doRead = false;
    if (warm > 0) {
      // first frames: run several steps per frame so the opening is already formed
      for (let k = 0; k < warm; k++) {
        simTime += 1 / 60;
        writeUniforms(idleBrush);
        const e2 = device.createCommandEncoder();
        step(e2, false);
        device.queue.submit([e2.finish()]);
        frameNo++;
      }
      warm = 0;
    }
    for (let k = 0; k < steps; k++) {
      simTime += 1 / 60;
      writeUniforms(brush);
      doRead = !readPending && frameNo % 20 === 0;
      step(enc, doRead);
      frameNo++;
    }
    const rp = enc.beginRenderPass({
      colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }],
    });
    rp.setPipeline(rendPipe);
    rp.setBindGroup(0, rendBG[ping]);
    rp.draw(3);
    rp.end();
    device.queue.submit([enc.finish()]);
    if (doRead) {
      readPending = true;
      const par = (frameNo - 1) & 1;
      countRead.mapAsync(GPUMapMode.READ).then(() => {
        const v = new Uint32Array(countRead.getMappedRange()).slice();
        countRead.unmap();
        state.counts = [0, 1, 2, 3].map((s) => v[par * 4 + s]);
        readPending = false;
        audio.setPopulation(state.counts, state.N);
      }).catch(() => { readPending = false; });
    }
    audio.update(simTime);
  }
  requestAnimationFrame(frame);
  if (FILM) audio.autostart();
}

function frac(x) { return x - Math.floor(x); }

main().catch((e) => { console.error(e); fail('Could not start: ' + e.message); });

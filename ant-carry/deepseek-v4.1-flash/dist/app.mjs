import { Sim, PHYS, ANT, WORLD } from "./sim.mjs";
import { Renderer } from "./render.mjs";
import { AudioEngine } from "./audio.mjs";

// Curated seeds (updated after scanning for good jam/recovery arcs)
const FILM_SEED = 24;
const DEFAULT_SEED = 24;
const PREWARM = 1.6;

const params = new URLSearchParams(location.search);
const film = params.get("film") === "1";
const canvas = document.getElementById("stage");
const renderer = new Renderer(canvas);
const audio = new AudioEngine();

function normSpeed(v) {
  if (v == null) return 1;
  if (v === "max") return "max";
  const n = Number(v);
  if (Number.isFinite(n) && n > 0) return Math.max(0.25, Math.min(200, n));
  return 1;
}

const state = {
  film,
  seed: params.has("seed") ? ((parseInt(params.get("seed"), 10) || 0) >>> 0) : (film ? FILM_SEED : DEFAULT_SEED),
  speed: normSpeed(params.get("speed")),
  paused: false,
  targetAnts: 28,
  analyze: false,
  scent: true,
  sound: true,
  intro: 0,
  log: [],
  flashAge: { 1: null, 2: null },
  lastThrough: 0,
  lastJammed: false,
  wasDone: false,
  sim: null,
  acc: 0,
  lastFrame: performance.now(),
  antAdjustT: 0,
  uiT: 0,
  startedAt: performance.now(),
};

if (film) document.body.classList.add("film");

// ---------------------------------------------------------------------------
// font loading (local files, no network)
// ---------------------------------------------------------------------------
try {
  await Promise.all([
    document.fonts.load('300 40px "Ubuntu"'),
    document.fonts.load('400 14px "Ubuntu"'),
    document.fonts.load('500 14px "Ubuntu"'),
    document.fonts.load('700 14px "Ubuntu"'),
    document.fonts.load('400 12px "UbuntuMono"'),
    document.fonts.load('700 12px "UbuntuMono"'),
  ]);
} catch (e) { /* fall back to system fonts */ }

// ---------------------------------------------------------------------------
// DOM refs
// ---------------------------------------------------------------------------
const $ = (id) => document.getElementById(id);
const dom = {
  cntPull: $("cntPull"), cntSearch: $("cntSearch"), cntBack: $("cntBack"),
  barPull: $("barPull"), barSearch: $("barSearch"), barBack: $("barBack"),
  telTime: $("telTime"), telSpeed: $("telSpeed"), telForce: $("telForce"), telContacts: $("telContacts"),
  pip1: $("pip1"), pip2: $("pip2"), stateChip: $("stateChip"),
  logList: $("logList"), seedInput: $("seedInput"), antSlider: $("antSlider"), antOut: $("antOut"),
  pauseBtn: $("pauseBtn"), speedSeg: $("speedSeg"), analyzeChk: $("analyzeChk"),
  scentChk: $("scentChk"), soundChk: $("soundChk"), soundHint: $("soundHint"),
};

// ---------------------------------------------------------------------------
// layout
// ---------------------------------------------------------------------------
function resize() {
  const W = window.innerWidth, H = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.resize(W, H, dpr, film);
}
window.addEventListener("resize", resize);

// ---------------------------------------------------------------------------
// simulation lifecycle
// ---------------------------------------------------------------------------
function updateURL() {
  if (film) return;
  const u = new URL(location.href);
  u.searchParams.set("seed", String(state.seed));
  if (state.speed !== 1) u.searchParams.set("speed", String(state.speed));
  else u.searchParams.delete("speed");
  history.replaceState(null, "", u.toString());
}

function startSim(seed, opts = {}) {
  state.seed = seed >>> 0;
  const prewarm = opts.prewarm ?? (state.speed === "max" ? 0 : PREWARM);
  state.sim = new Sim({ seed: state.seed, ants: state.targetAnts, prewarm });
  state.log = [{ t: state.sim.time, text: "colony hauling the load", kind: "neutral" }];
  state.flashAge[1] = null; state.flashAge[2] = null;
  state.lastThrough = state.sim.through;
  state.lastJammed = state.sim.jammed;
  state.wasDone = state.sim.done;
  state.acc = 0;
  state.uiT = 0;
  renderer.lastThrough = state.sim.through;
  renderer.trails.clear();
  if (opts.user) audio.playReset();
  if (!opts.silent) updateURL();
  syncControls();
  refreshTelemetry();
}

function syncControls() {
  dom.seedInput.value = String(state.seed);
  dom.antSlider.value = String(Math.min(72, Math.max(4, state.targetAnts)));
  dom.antOut.textContent = String(state.sim ? state.sim.ants.length : state.targetAnts);
  dom.analyzeChk.checked = state.analyze;
  dom.scentChk.checked = state.scent;
  dom.soundChk.checked = state.sound;
  dom.pauseBtn.classList.toggle("paused", state.paused);
  dom.pauseBtn.textContent = state.paused ? "Resume" : "Pause";
  let matched = false;
  for (const b of dom.speedSeg.querySelectorAll("button")) {
    const on = String(state.speed) === b.dataset.speed;
    b.classList.toggle("on", on);
    if (on) matched = true;
  }
  if (!matched) for (const b of dom.speedSeg.querySelectorAll("button")) b.classList.remove("on");
}

function restartSame(user = true) {
  startSim(state.seed, { user });
}

function newSeed() {
  let s = state.seed;
  for (let k = 0; k < 20 && s === state.seed; k++) s = 1 + Math.floor(Math.random() * 9999);
  state.seed = s;
  state.targetAnts = Math.min(72, Math.max(4, state.targetAnts));
  startSim(s, { user: true });
}

function setSpeed(v) {
  state.speed = normSpeed(v);
  state.paused = false;
  state.acc = Math.min(state.acc, 0.05);
  syncControls();
  updateURL();
}

function setPaused(p) {
  state.paused = p;
  syncControls();
}

// ---------------------------------------------------------------------------
// UI events
// ---------------------------------------------------------------------------
dom.speedSeg.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  audio.resume();
  setSpeed(b.dataset.speed);
});
dom.pauseBtn.addEventListener("click", () => { audio.resume(); setPaused(!state.paused); });
dom.antSlider.addEventListener("input", () => {
  state.targetAnts = Math.max(4, Math.min(72, parseInt(dom.antSlider.value, 10) || 28));
  state.antAdjustT = 0;
});
dom.restartBtn = $("restartBtn");
dom.restartBtn.addEventListener("click", () => { audio.resume(); restartSame(true); });
dom.newSeedBtn = $("newSeedBtn");
dom.newSeedBtn.addEventListener("click", () => { audio.resume(); newSeed(); });
dom.seedInput.addEventListener("change", () => {
  const v = parseInt(dom.seedInput.value, 10);
  if (Number.isFinite(v) && v >= 0) { audio.resume(); startSim(v >>> 0, { user: true }); }
  else dom.seedInput.value = String(state.seed);
});
dom.seedInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { dom.seedInput.blur(); dom.seedInput.dispatchEvent(new Event("change")); }
  e.stopPropagation();
});
dom.analyzeChk.addEventListener("change", () => { state.analyze = dom.analyzeChk.checked; });
dom.scentChk.addEventListener("change", () => { state.scent = dom.scentChk.checked; });
dom.soundChk.addEventListener("change", () => {
  state.sound = dom.soundChk.checked;
  audio.resume();
  audio.setEnabled(state.sound);
});

let dragging = false;
let dragSide = "add";
let lastDrop = { x: -99, y: -99 };
function canvasWorld(e) {
  const r = canvas.getBoundingClientRect();
  return renderer.toWorld(e.clientX - r.left, e.clientY - r.top);
}
function pointerAct(e) {
  if (film || !state.sim) return;
  const w = canvasWorld(e);
  if (w.x < 0.1 || w.x > WORLD.arena.xmax - 0.1 || w.y < WORLD.arena.ymin + 0.1 || w.y > WORLD.arena.ymax - 0.1) return;
  if (dragSide === "remove") {
    const removed = state.sim.removeAntNear(w.x, w.y, 1.15);
    if (removed) { state.targetAnts = Math.max(0, state.sim.ants.length); syncAntControls(); }
  } else {
    if (Math.hypot(w.x - lastDrop.x, w.y - lastDrop.y) < 0.34) return;
    lastDrop = { x: w.x, y: w.y };
    if (state.sim.ants.length >= 90) return;
    state.sim.addAntNear(w.x, w.y);
    state.targetAnts = Math.min(90, state.sim.ants.length);
    syncAntControls();
  }
}
function syncAntControls() {
  dom.antSlider.value = String(Math.min(72, Math.max(4, state.targetAnts)));
  dom.antOut.textContent = String(state.sim ? state.sim.ants.length : state.targetAnts);
}
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
canvas.addEventListener("mousedown", (e) => {
  if (film) return;
  audio.resume();
  dragging = true;
  dragSide = (e.button === 2 || e.shiftKey) ? "remove" : "add";
  lastDrop = { x: -99, y: -99 };
  pointerAct(e);
});
window.addEventListener("mousemove", (e) => {
  if (!dragging) return;
  // only keep painting if button still held
  if (dragSide === "add" && (e.buttons & 1) === 0) { dragging = false; return; }
  if (dragSide === "remove" && (e.buttons & 2) === 0 && (e.buttons & 1) === 0) { dragging = false; return; }
  pointerAct(e);
});
window.addEventListener("mouseup", () => { dragging = false; });
document.addEventListener("mouseleave", () => { dragging = false; });

window.addEventListener("keydown", (e) => {
  if (film) return;
  const tag = (e.target && e.target.tagName) || "";
  const type = (e.target && e.target.type) || "";
  if (tag === "TEXTAREA" || (tag === "INPUT" && type !== "checkbox")) return;
  audio.resume();
  const k = e.key.toLowerCase();
  if (k === " ") { e.preventDefault(); setPaused(!state.paused); }
  else if (k === "r") restartSame(true);
  else if (k === "n") newSeed();
  else if (k === "x") { state.analyze = !state.analyze; syncControls(); }
  else if (k === "s" && !e.metaKey && !e.ctrlKey) { state.scent = !state.scent; syncControls(); }
  else if (k === "m") { state.sound = !state.sound; audio.setEnabled(state.sound); syncControls(); }
  else if (k === "1") setSpeed("1");
  else if (k === "2") setSpeed("4");
  else if (k === "3") setSpeed("20");
  else if (k === "4") setSpeed("max");
});

// audio unlock on first gesture (normal mode) and eager attempt in film mode
function unlockAudio() { audio.resume(); }
for (const ev of ["pointerdown", "keydown", "touchstart"]) window.addEventListener(ev, unlockAudio, { passive: true });
audio.init();
audio.setEnabled(state.sound);
audio.resume();
for (const ms of [60, 250, 700, 1400]) setTimeout(() => audio.resume(), ms);

// ---------------------------------------------------------------------------
// telemetry DOM
// ---------------------------------------------------------------------------
function refreshTelemetry() {
  const sim = state.sim;
  if (!sim) return;
  let pull = 0, search = 0, back = 0;
  let fx = 0, fy = 0;
  for (const a of sim.ants) {
    if (a.mode === "grip") {
      if (a.backoffT > 0) back++; else pull++;
      fx += a.fx; fy += a.fy;
    } else search++;
  }
  const n = Math.max(1, sim.ants.length);
  dom.cntPull.textContent = pull; dom.cntSearch.textContent = search; dom.cntBack.textContent = back;
  dom.barPull.style.width = (100 * pull / n).toFixed(1) + "%";
  dom.barSearch.style.width = (100 * search / n).toFixed(1) + "%";
  dom.barBack.style.width = (100 * back / n).toFixed(1) + "%";
  dom.telTime.textContent = sim.time.toFixed(1) + " s";
  dom.telSpeed.textContent = Math.hypot(sim.load.vx, sim.load.vy).toFixed(2) + " m/s";
  dom.telForce.textContent = Math.hypot(fx, fy).toFixed(1) + " N";
  dom.telContacts.textContent = String(renderer.lastContactCount ?? 0);
  dom.pip1.classList.toggle("done", sim.through >= 1);
  dom.pip2.classList.toggle("done", sim.through >= 2);
  const chip = dom.stateChip;
  if (sim.done) { chip.textContent = "THROUGH"; chip.className = "state-chip done"; }
  else if (sim.jammed) { chip.textContent = "JAMMED"; chip.className = "state-chip jammed"; }
  else if (state.paused) { chip.textContent = "PAUSED"; chip.className = "state-chip"; }
  else { chip.textContent = "MOVING"; chip.className = "state-chip"; }
  // log (last 8)
  const items = state.log.slice(-8);
  const html = items.map((it) => `<li class="${it.kind || ""}"><span class="lt">${it.t.toFixed(1)}s</span><span>${it.text}</span></li>`).join("");
  if (html !== dom.logList._last) { dom.logList.innerHTML = html; dom.logList._last = html; }
  dom.antOut.textContent = String(sim.ants.length);
  if (document.activeElement !== dom.seedInput) dom.seedInput.value = String(state.seed);
  // sound hint if autoplay blocked
  if (audio.ctx && audio.ctx.state !== "running" && !film && !state._gestured) {
    dom.soundHint.classList.add("show");
  } else {
    dom.soundHint.classList.remove("show");
  }
}
window.addEventListener("pointerdown", () => { state._gestured = true; }, { once: true });
window.addEventListener("keydown", () => { state._gestured = true; }, { once: true });

// ---------------------------------------------------------------------------
// main loop
// ---------------------------------------------------------------------------
const DT = PHYS.dt;

function stepFixed(dtReal) {
  const sim = state.sim;
  if (state.paused) return;
  if (state.speed === "max") {
    const t0 = performance.now();
    let n = 0;
    while (!sim.done && performance.now() - t0 < 9) {
      for (let i = 0; i < 8; i++) sim.step(DT);
      n += 8;
    }
    if (n === 0 && !sim.done) { sim.step(DT); }
    return;
  }
  const mult = typeof state.speed === "number" ? state.speed : 1;
  state.acc += dtReal * mult;
  const maxSteps = Math.max(8, Math.ceil(dtReal * mult / DT) + 8);
  let steps = 0;
  while (state.acc >= DT && steps < maxSteps) {
    sim.step(DT);
    state.acc -= DT;
    steps++;
  }
  if (state.acc > DT * 12) state.acc = 0;
}

function frame(now) {
  requestAnimationFrame(frame);
  const dtReal = Math.min(1.5, Math.max(0.0001, (now - state.lastFrame) / 1000));
  state.lastFrame = now;
  let sim = state.sim;
  if (!sim) return;

  stepFixed(dtReal);

  // ant-count slider reconciliation (a few ants per frame, paced in sim-agnostic wall time)
  if (state.speed !== "max" && sim.ants.length !== state.targetAnts) {
    state.antAdjustT = Math.min(0.3, state.antAdjustT + dtReal);
    while (state.antAdjustT >= 0.03 && sim.ants.length !== state.targetAnts) {
      if (sim.ants.length < state.targetAnts) sim.addAntAnywhere();
      else sim.removeAntRandom();
      state.antAdjustT -= 0.03;
    }
  } else {
    state.antAdjustT = 0;
  }

  // intro fade
  if (state.intro < 1) state.intro = Math.min(1, state.intro + dtReal / 1.1);
  if (state.paused && state.speed !== "max") state.intro = Math.min(1, state.intro + dtReal / 0.5);

  // events / log
  for (const k of [1, 2]) {
    if (state.flashAge[k] != null) {
      state.flashAge[k] += dtReal;
      if (state.flashAge[k] > 2.6) state.flashAge[k] = null;
    }
  }
  if (sim.through > state.lastThrough) {
    state.flashAge[sim.through] = 0;
    state.log.push({
      t: sim.time,
      text: sim.through === 1 ? "slit 1 cleared" : "slit 2 cleared — the load is through!",
      kind: "good",
    });
  }
  if (sim.through < state.lastThrough) {
    state.lastThrough = sim.through;
    state.flashAge[1] = null; state.flashAge[2] = null;
    renderer.lastThrough = sim.through;
  } else {
    state.lastThrough = sim.through;
  }
  if (sim.jammed && !state.lastJammed && !sim.done) {
    state.log.push({ t: sim.time, text: "load stalls — crowd re-groups", kind: "bad" });
  }
  if (!sim.jammed && state.lastJammed && !sim.done) {
    state.log.push({ t: sim.time, text: "jam breaks — moving again", kind: "neutral" });
  }
  state.lastJammed = sim.jammed;
  state.wasDone = sim.done;

  // renderer view
  renderer.update(dtReal, sim);
  const view = {
    film,
    analyze: state.analyze,
    scent: state.scent,
    intro: state.intro,
    flashAge: state.flashAge,
    log: state.log,
  };
  renderer.draw(sim, view);

  // audio
  audio.update(sim, dtReal);

  // window.__ants contract
  window.__ants = {
    seed: sim.seed,
    time: sim.time,
    through: sim.through,
    done: sim.done,
    ants: sim.ants.length,
  };

  // DOM at ~12 Hz
  state.uiT -= dtReal;
  if (state.uiT <= 0 && !film) {
    state.uiT = 0.08;
    refreshTelemetry();
  }
}

// ---------------------------------------------------------------------------
// boot
// ---------------------------------------------------------------------------
resize();
targetAntsInit();
function targetAntsInit() { state.targetAnts = 28; }
startSim(state.seed, { prewarm: state.speed === "max" ? 0 : PREWARM, silent: true });
if (!film) updateURL();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) state.acc = 0;
  else state.lastFrame = performance.now();
});
requestAnimationFrame((t) => { state.lastFrame = t; requestAnimationFrame(frame); });

// expose a tiny debug handle (not required, handy for inspection)
window.__antsApp = { state, renderer, audio, startSim, newSeed, setSpeed };

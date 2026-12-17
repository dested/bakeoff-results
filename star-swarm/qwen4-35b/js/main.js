import { Game, COLORS } from "./game.js";
import { generateMap, HANDMADE } from "./maps.js";
import { createMatch, step, DT } from "./sim.js";
import { createAI, think } from "./ai.js";
import { makeRng } from "./rng.js";
import { Sound } from "./audio.js";

const $ = (id) => document.getElementById(id);

const FILM_PLAYLIST = [
  { seed: 4150, sides: ["hard", "hard", "medium", "medium", "hard", "hard"], map: HANDMADE[2] },
  { seed: 2091, sides: ["hard", "hard", "medium", "hard"], map: null },
  { seed: 4353, sides: ["hard", "medium", "hard", "medium"], map: HANDMADE[0] },
  { seed: 5281, sides: ["hard", "medium", "hard", "medium", "hard"], map: HANDMADE[4] },
  { seed: 409, sides: ["hard", "hard"], map: HANDMADE[5] },
  { seed: 3048, sides: ["hard", "medium", "hard"], map: HANDMADE[3] },
  { seed: 3338, sides: ["hard", "hard", "hard"], map: null },
  { seed: 3019, sides: ["hard", "hard", "medium", "medium", "hard", "hard"], map: HANDMADE[2] },
];

const params = new URLSearchParams(location.search);
const filmMode = params.has("film");

const sound = new Sound();
const game = new Game({
  glCanvas: $("gl"),
  fxCanvas: $("fx"),
  sound,
  mode: filmMode ? "film" : "play",
});
game.start();
window.__game = game;

const ui = {
  menu: $("menu"),
  hud: $("hud"),
  hint: $("hint"),
  topright: $("topright"),
  over: $("overOverlay"),
  overColor: $("over-color"),
  overSub: $("over-sub"),
  pause: $("pauseOverlay"),
};

const opts = { sides: 4, diff: "hard", mapMode: "random", seed: String(Math.floor(Math.random() * 100000)) };

function buildMenu() {
  const segSides = $("seg-sides");
  segSides.innerHTML = "";
  for (let n = 2; n <= 6; n++) {
    const b = document.createElement("button");
    b.textContent = String(n);
    b.dataset.v = String(n);
    if (n === opts.sides) b.classList.add("on");
    b.addEventListener("click", () => {
      opts.sides = n;
      sound.ensure();
      sound.click();
      for (const el of segSides.children) el.classList.toggle("on", el.dataset.v === String(n));
    });
    segSides.appendChild(b);
  }

  const segDiff = $("seg-diff");
  for (const b of segDiff.children) {
    b.addEventListener("click", () => {
      opts.diff = b.dataset.v;
      sound.ensure();
      sound.click();
      for (const el of segDiff.children) el.classList.toggle("on", el === b);
    });
  }

  const sel = $("map-select");
  sel.innerHTML = "";
  const o1 = document.createElement("option");
  o1.value = "random";
  o1.textContent = "generated (seeded)";
  sel.appendChild(o1);
  HANDMADE.forEach((m, i) => {
    const o = document.createElement("option");
    o.value = String(i);
    o.textContent = m.name;
    o.title = m.idea;
    sel.appendChild(o);
  });
  sel.addEventListener("change", () => {
    opts.mapMode = sel.value;
    $("seed-input").style.display = sel.value === "random" ? "" : "none";
    $("btn-dice").style.display = sel.value === "random" ? "" : "none";
  });

  $("seed-input").value = opts.seed;
  $("seed-input").addEventListener("input", () => {
    opts.seed = $("seed-input").value || "1";
  });
  $("btn-dice").addEventListener("click", () => {
    opts.seed = String(Math.floor(Math.random() * 100000));
    $("seed-input").value = opts.seed;
    sound.ensure();
    sound.click();
  });

  $("btn-begin").addEventListener("click", () => {
    sound.ensure();
    sound.click();
    startGame();
  });
  $("btn-watch").addEventListener("click", () => {
    sound.ensure();
    sound.click();
    startSpectate();
  });
}

function hideOverlays() {
  ui.over.classList.add("hidden");
  ui.pause.classList.add("hidden");
  ui.menu.classList.add("hidden");
  ui.hud.classList.remove("hidden");
}

function startGame() {
  const n = opts.sides;
  const map = opts.mapMode === "random" ? generateMap(opts.seed, n) : HANDMADE[parseInt(opts.mapMode, 10)];
  const sides = [null, ...Array(n - 1).fill(opts.diff)];
  game.mode = "play";
  game.newMatch({ map, sides, humanSide: 0, seed: Math.floor(Math.random() * 1e9) });
  hideOverlays();
  ui.hint.classList.remove("gone");
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => ui.hint.classList.add("gone"), 16000);
}
let hintTimer = 0;

function startSpectate() {
  const n = 4;
  const map = generateMap("spectate-" + Math.floor(Math.random() * 1e6), n);
  game.mode = "spectate";
  game.newMatch({ map, sides: ["hard", "hard", "medium", "hard"], humanSide: -1, seed: Math.floor(Math.random() * 1e9) });
  hideOverlays();
  ui.hint.classList.add("gone");
}

game.onOver = (w) => {
  if (game.mode === "film") {
    setTimeout(nextFilmMatch, 3400);
    return;
  }
  const c = COLORS[w % COLORS.length];
  ui.overColor.textContent = c.name.toUpperCase();
  ui.overColor.style.color = c.hex;
  ui.overColor.style.textShadow = `0 0 26px ${c.hex}66`;
  const st = game.state;
  ui.overSub.textContent = `${Math.round(st.time)}s · ${st.ordersTotal} orders · ${st.capturesTotal} captures`;
  ui.over.classList.remove("hidden");
};

$("btn-rematch").addEventListener("click", () => {
  sound.click();
  if (game.mode === "spectate") startSpectate();
  else startGame();
});
$("btn-newgame").addEventListener("click", () => {
  sound.click();
  ui.over.classList.add("hidden");
  ui.hud.classList.add("hidden");
  ui.menu.classList.remove("hidden");
});
$("btn-resume").addEventListener("click", () => {
  sound.click();
  setPaused(false);
});
$("btn-restart").addEventListener("click", () => {
  sound.click();
  setPaused(false);
  if (game.mode === "spectate") startSpectate();
  else startGame();
});
$("btn-quit").addEventListener("click", () => {
  sound.click();
  setPaused(false);
  ui.pause.classList.add("hidden");
  ui.hud.classList.add("hidden");
  ui.menu.classList.remove("hidden");
});

function setPaused(p) {
  if (game.mode === "film") return;
  game.paused = p;
  ui.pause.classList.toggle("hidden", !p);
}

$("btn-pause").addEventListener("click", () => {
  sound.ensure();
  setPaused(!game.paused);
});
$("btn-sound").addEventListener("click", () => {
  sound.ensure();
  sound.setMuted(!sound.muted);
  $("btn-sound").classList.toggle("off", sound.muted);
  $("btn-sound").textContent = sound.muted ? "♪̶" : "♪";
});

window.addEventListener("keydown", (ev) => {
  if (ev.key === "Escape" && !filmMode) setPaused(!game.paused);
});

let filmIdx = 0;
function nextFilmMatch() {
  const entry = FILM_PLAYLIST[filmIdx % FILM_PLAYLIST.length];
  filmIdx++;
  const map = entry.map || generateMap(entry.seed, entry.sides.length);
  game.newMatch({ map, sides: entry.sides, humanSide: -1, seed: entry.seed });
}

function bootFilm() {
  ui.menu.classList.add("hidden");
  ui.hud.classList.remove("hidden");
  ui.topright.classList.add("hidden");
  ui.hint.classList.add("gone");
  nextFilmMatch();
}

function unlockAudio() {
  sound.ensure();
}
window.addEventListener("pointerdown", unlockAudio, { once: false });
window.addEventListener("keydown", unlockAudio, { once: false });
let unlockTries = 0;
const unlockInterval = setInterval(() => {
  sound.ensure();
  unlockTries++;
  if (unlockTries > 20 || (sound.ctx && sound.ctx.state === "running")) clearInterval(unlockInterval);
}, 1500);

buildMenu();

if (filmMode) {
  bootFilm();
} else if (params.has("auto")) {
  const n = parseInt(params.get("sides") || "4", 10);
  const diff = params.get("diff") || "hard";
  const mapName = params.get("map");
  const map = mapName && HANDMADE.find((m) => m.name === mapName) ? HANDMADE.find((m) => m.name === mapName) : generateMap(params.get("seed") || "7", n);
  const sides = params.get("pvp") ? Array(n).fill(diff) : [null, ...Array(n - 1).fill(diff)];
  game.mode = params.get("pvp") ? "spectate" : "play";
  game.newMatch({ map, sides, humanSide: params.get("pvp") ? -1 : 0, seed: parseInt(params.get("seed") || "7", 10) });
  hideOverlays();
  if (params.get("pvp")) ui.hint.classList.add("gone");
}

window.__swarm = {
  version: 1,
  play(seed, sides) {
    if (typeof sides === "string") sides = sides.split(",");
    if (!Array.isArray(sides) || sides.length < 2) throw new Error("sides must be a list of 2+ levels");
    const valid = { easy: 1, medium: 1, hard: 1, random: 1 };
    sides = sides.map((s) => (valid[s] ? s : "medium"));
    const n = sides.length;
    const rng = makeRng("play:" + seed);
    const map = generateMap(seed, n);
    const ais = sides.map((s, i) => createAI(s, i, rng));
    const st = createMatch({ map, ais, seed });
    let guard = 0;
    const maxSteps = Math.ceil(320 / DT);
    while (!st.over && guard < maxSteps) {
      for (const p of st.players) if (p.ai) think(st, p.ai, DT);
      step(st);
      guard++;
    }
    return { winner: st.winner, seconds: st.time, orders: st.ordersTotal };
  },
};
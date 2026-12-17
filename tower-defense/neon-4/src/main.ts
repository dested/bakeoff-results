import { ConservatoryAudio } from './game/audio';
import { FIXED_DT, GameEngine, runHeadlessGame } from './game/engine';
import { FilmDirector } from './game/film';
import { BUILD_SPOTS, MAP_HEIGHT, MAP_WIDTH, PEDESTAL_RADIUS } from './game/map';
import { ConservatoryRenderer } from './game/renderer';
import { getNextUpgrades, TOWER_LIST } from './game/towers';
import type { BranchKey, Order, PlayResult, TargetMode, TowerId } from './game/types';
import { ConservatoryUI } from './game/ui';

// ==================== HEADLESS SCRIPTING API (`window.__td`) ====================

declare global {
  interface Window {
    __td: {
      play: (seed: number, orders: Order[]) => PlayResult;
      towers: {
        id: TowerId;
        name: string;
        cost: number;
        upgrades: { id: string; branch: BranchKey; tier: 2 | 3; name: string; cost: number }[];
      }[];
      spots: { id: number; x: number; y: number; zone: string; elevated: boolean }[];
    };
  }
}

window.__td = {
  play: (seed: number, orders: Order[]) => runHeadlessGame(seed, orders),
  towers: TOWER_LIST.map((t) => ({
    id: t.id,
    name: t.name,
    cost: t.cost,
    upgrades: [
      ...t.branches.a.map((u) => ({ id: u.id, branch: u.branch, tier: u.tier, name: u.name, cost: u.cost })),
      ...t.branches.b.map((u) => ({ id: u.id, branch: u.branch, tier: u.tier, name: u.name, cost: u.cost })),
    ],
  })),
  spots: BUILD_SPOTS.map((s) => ({
    id: s.id,
    x: s.x,
    y: s.y,
    zone: s.zone,
    elevated: !!s.elevated,
  })),
};

// ==================== APPLICATION BOOT ====================

const params = new URLSearchParams(window.location.search);
const filmMode = params.get('film') === '1';
const initialSeed = Number(params.get('seed') ?? '1') || 1;

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const stage = document.getElementById('canvas-stage') as HTMLElement;
const ctx = canvas.getContext('2d')!;

const engine = new GameEngine(initialSeed, false);
const renderer = new ConservatoryRenderer();
const audio = new ConservatoryAudio();
const filmDirector = filmMode ? new FilmDirector() : null;

let paused = false;
let speed = 1;
let buildTool: TowerId | null = null;
let selectedTowerUid: number | null = null;
let hoveredSpotId: number | null = null;
let previewUpgradeRange: number | null = null;

// Responsive HiDPI Canvas fitting 1200x760 cleanly into stage
let canvasScale = 1;
function resizeCanvas(): void {
  const rect = stage.getBoundingClientRect();
  const availW = Math.max(320, rect.width - 12);
  const availH = Math.max(240, rect.height - 12);
  const scale = Math.min(availW / MAP_WIDTH, availH / MAP_HEIGHT);
  canvasScale = scale;
  const cssW = Math.round(MAP_WIDTH * scale);
  const cssH = Math.round(MAP_HEIGHT * scale);
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform((canvas.width / MAP_WIDTH), 0, 0, (canvas.height / MAP_HEIGHT), 0, 0);
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Helpers for UI & Input Actions
function setPaused(next: boolean): void {
  if (paused === next) return;
  paused = next;
  if (!paused) {
    // Strictly enforce: undo works only within the same pause!
    engine.clearUndo();
  }
  syncUI(true);
}

function selectBuildTool(id: TowerId | null): void {
  audio.unlock();
  if (buildTool === id) {
    buildTool = null;
  } else {
    buildTool = id;
    if (id !== null) {
      selectedTowerUid = null;
      previewUpgradeRange = null;
    }
  }
  syncUI(true);
}

function selectTower(uid: number | null): void {
  selectedTowerUid = uid;
  previewUpgradeRange = null;
  if (uid !== null) buildTool = null;
  syncUI(true);
}

function tryBuildAtSpot(spotId: number, keepTool = false): void {
  if (!buildTool) return;
  const tool = buildTool;
  const res = engine.buildTower(spotId, tool, paused);
  if (res.ok && res.tower) {
    if (keepTool) {
      selectedTowerUid = null;
    } else {
      selectTower(res.tower.uid);
    }
  }
  syncUI(true);
}

function tryUpgrade(uid: number, branch: BranchKey): void {
  audio.unlock();
  const res = engine.upgradeTower(uid, branch, undefined, paused);
  if (res.ok) {
    previewUpgradeRange = null;
    syncUI(true);
  }
}

function trySell(uid: number): void {
  audio.unlock();
  const res = engine.sellTower(uid, paused);
  if (res.ok) {
    selectedTowerUid = null;
    previewUpgradeRange = null;
    syncUI(true);
  }
}

function trySetTargetMode(uid: number, mode: TargetMode): void {
  engine.setTargetMode(uid, mode, paused);
  syncUI(true);
}

function sendWave(): void {
  audio.unlock();
  if (paused) setPaused(false);
  engine.startNextWave(true);
  syncUI(true);
}

function performUndo(): void {
  if (!paused || !engine.canUndo) return;
  audio.unlock();
  if (engine.undo()) {
    if (selectedTowerUid !== null && !engine.getTowerByUid(selectedTowerUid)) {
      selectedTowerUid = null;
    }
    previewUpgradeRange = null;
    syncUI(true);
  }
}

function restartGame(): void {
  audio.unlock();
  engine.reset(initialSeed);
  paused = false;
  speed = 1;
  buildTool = null;
  selectedTowerUid = null;
  previewUpgradeRange = null;
  ui.resetModals();
  syncUI(true);
}

const ui = new ConservatoryUI({
  onSelectBuildTool: selectBuildTool,
  onUpgradeTower: tryUpgrade,
  onSellTower: trySell,
  onSetTargetMode: trySetTargetMode,
  onPreviewRange: (r) => {
    previewUpgradeRange = r;
  },
  onSendWave: sendWave,
  onTogglePause: () => {
    audio.unlock();
    setPaused(!paused);
  },
  onUndo: performUndo,
  onSetSpeed: (s) => {
    audio.unlock();
    speed = s;
    syncUI(false);
  },
  onToggleMute: () => {
    audio.unlock();
    audio.toggleMute();
    syncUI(false);
  },
  onRestart: restartGame,
});

function syncUI(forceInspector = false): void {
  ui.sync(
    engine,
    {
      paused,
      speed: Math.min(3, Math.max(1, Math.round(speed))),
      muted: audio.isMuted,
      buildTool,
      selectedTowerUid,
      filmMode,
    },
    forceInspector
  );
}

// ==================== POINTER & KEYBOARD INPUT ====================

function clientToWorld(clientX: number, clientY: number): { x: number; y: number } {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * MAP_WIDTH,
    y: ((clientY - rect.top) / rect.height) * MAP_HEIGHT,
  };
}

function findHoveredSpot(wx: number, wy: number): number | null {
  let bestId: number | null = null;
  let bestD = PEDESTAL_RADIUS + 10;
  for (const s of BUILD_SPOTS) {
    const d = Math.hypot(s.x - wx, s.y - wy);
    if (d <= bestD) {
      bestD = d;
      bestId = s.id;
    }
  }
  return bestId;
}

canvas.addEventListener('mousemove', (e) => {
  if (filmMode) return;
  const pt = clientToWorld(e.clientX, e.clientY);
  hoveredSpotId = findHoveredSpot(pt.x, pt.y);
});

canvas.addEventListener('mouseleave', () => {
  hoveredSpotId = null;
});

canvas.addEventListener('click', (e) => {
  audio.unlock();
  if (filmMode) return;
  const pt = clientToWorld(e.clientX, e.clientY);
  const spotId = findHoveredSpot(pt.x, pt.y);
  if (spotId === null) {
    if (buildTool) buildTool = null;
    else selectedTowerUid = null;
    previewUpgradeRange = null;
    syncUI(true);
    return;
  }

  const existing = engine.getTowerAtSpot(spotId);
  if (existing) {
    selectTower(existing.uid);
  } else if (buildTool) {
    tryBuildAtSpot(spotId, e.shiftKey);
  } else {
    selectedTowerUid = null;
    syncUI(true);
  }
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  buildTool = null;
  selectedTowerUid = null;
  previewUpgradeRange = null;
  syncUI(true);
});

window.addEventListener('keydown', (e) => {
  if (filmMode) return;
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  audio.unlock();

  const key = e.key.toLowerCase();

  // Number hotkeys 1-6 select towers
  if (key >= '1' && key <= '6') {
    const idx = Number(key) - 1;
    if (TOWER_LIST[idx]) {
      selectBuildTool(TOWER_LIST[idx].id);
    }
    return;
  }

  if (e.code === 'Space') {
    e.preventDefault();
    setPaused(!paused);
    return;
  }

  if ((key === 'z' && (e.ctrlKey || e.metaKey || !e.altKey)) && !e.shiftKey) {
    e.preventDefault();
    performUndo();
    return;
  }

  if (key === 'w' || key === 'enter') {
    if (engine.canStartNextWave()) {
      e.preventDefault();
      sendWave();
    }
    return;
  }

  if (key === 'f') {
    speed = speed === 1 ? 2 : speed === 2 ? 3 : 1;
    syncUI(false);
    return;
  }

  if (key === 'm') {
    audio.toggleMute();
    syncUI(false);
    return;
  }

  if (key === '?' || (e.shiftKey && key === '/')) {
    ui.toggleGuide();
    return;
  }

  if (key === 'escape') {
    ui.toggleGuide(false);
    buildTool = null;
    selectedTowerUid = null;
    previewUpgradeRange = null;
    syncUI(true);
    return;
  }

  // Selected tower hotkeys: Q / E upgrade, X sell, T cycle targeting
  if (selectedTowerUid !== null) {
    const t = engine.getTowerByUid(selectedTowerUid);
    if (!t) return;
    if (key === 'q') {
      const ups = getNextUpgrades(t);
      if (ups[0]) tryUpgrade(t.uid, ups[0].branch);
    } else if (key === 'e') {
      const ups = getNextUpgrades(t);
      if (ups[1]) tryUpgrade(t.uid, ups[1].branch);
      else if (ups[0]) tryUpgrade(t.uid, ups[0].branch);
    } else if (key === 'x' || key === 'backspace' || key === 'delete') {
      e.preventDefault();
      trySell(t.uid);
    } else if (key === 't') {
      const order: TargetMode[] = ['first', 'strong', 'last', 'marked'];
      const next = order[(order.indexOf(t.targetMode) + 1) % order.length];
      trySetTargetMode(t.uid, next);
    }
  }
});

// ==================== MAIN GAME LOOP ====================

if (filmMode) {
  audio.unlock();
}

let lastFrame = performance.now();
let accumulator = 0;
let uiSyncTimer = 0;

syncUI(true);

function frame(now: number): void {
  const realDt = Math.min(0.08, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;

  if (filmMode && filmDirector) {
    audio.unlock();
    filmDirector.update(realDt, engine, {
      setSpeed: (s) => {
        speed = s;
      },
      selectTower: (uid) => {
        selectedTowerUid = uid;
      },
    });
  }

  if (!paused && !engine.lost && !engine.won) {
    accumulator += realDt * speed;
    // Cap catch-up steps per frame to keep rendering buttery
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 20) {
      engine.step(FIXED_DT, !filmMode && engine.wave > 0);
      accumulator -= FIXED_DT;
      steps++;
    }
    if (steps >= 20) accumulator = 0;
  }

  // Play queued procedural audio events & soft ambient glass chimes
  const sounds = engine.drainSounds();
  if (sounds.length > 0) {
    audio.playEvents(sounds);
  }
  const hasBoss = engine.enemies.some((e) => e.boss);
  audio.tickAmbient(realDt, engine.waveActive && !paused, hasBoss);

  // Render Conservatory Canvas
  renderer.render(
    ctx,
    engine,
    {
      hoveredSpotId,
      selectedTowerUid,
      buildTool,
      previewUpgradeRange,
      filmHighlightPos: filmDirector ? filmDirector.getHighlight() : null,
    },
    realDt
  );

  // Sync HUD at crisp 10 Hz (and immediately on user actions)
  uiSyncTimer += realDt;
  if (uiSyncTimer >= 0.1) {
    uiSyncTimer = 0;
    syncUI(false);
  }

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

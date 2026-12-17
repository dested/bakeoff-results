/** Ties it together: the clock, the input, the live game, the autoplayer, the picture and the sound. */
import { AudioEngine } from '../audio';
import { Game, Table, type Fx } from '../engine/game';
import { AutoPlayer, SKILL } from '../engine/player';
import { flapGame } from '../engine/sim';
import type { TableDef } from '../engine/types';
import { validate } from '../engine/validate';
import { DT } from '../engine/world';
import { View } from '../render/view';
import { hooks } from './api';
import { Film } from './film';
import { promptFor } from './prompt';
import { DEFAULT_SETTINGS, useApp, type AppActions, type HighScore, type Settings, type TableReport } from './store';
import { BUNDLED, sortTables } from './tables';

const LS = { settings: 'pinball.settings', scores: 'pinball.scores', tables: 'pinball.tables', last: 'pinball.last' };
const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const store = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } };

export const FILM = new URLSearchParams(location.search).get('film') === '1';
const params = new URLSearchParams(location.search);

let view: View, audio: AudioEngine, game: Game | null = null, table: Table | null = null, ai: AutoPlayer | null = null, film: Film | null = null;
let acc = 0, last = 0, seed = '', restartAt = 0, musicState = '', fps = 60, slow = 0, rumble = 0;
let serverTables: TableDef[] = [], localTables: TableDef[] = load(LS.tables, []);
const st = () => useApp.getState(), set = useApp.setState;

/** Fast-forward for screenshots and checks: runs the game and the film director without drawing. */
function skip(sec: number) { if (!game) return; for (let i = 0; i < sec * 60; i++) { for (let k = Math.round((i * 1000) / 60); k < Math.round(((i + 1) * 1000) / 60); k++) { ai?.tick(); game.step(); } film?.update(1 / 60); for (const f of game.fxq) view.fx(f); game.fxq.length = 0; view.render(game, 1 / 60, 0, false); } }
const labs = { hold: false };
(window as any).__lab = { skip, labs, draw: () => view.render(game, 0.0001, 0), cam: (m: string) => { view.director.shot = 'play'; view.director.mode = m as any; view.director.cut(); }, shot: (m: string) => { view.director.shot = m; view.director.cut(); }, get game() { return game; }, view: () => view, audio: () => ({ running: audio.running, loading: audio.loading, missed: audio.debug.missed, worst: Math.round(audio.stats.worst) }), filmReady: () => !film || film.ready, time: () => film ? film.t : game?.world.time ?? 0 };

/** Stands in for the picture where there is no WebGL, so that the game and the testing hooks still work. */
function blind(canvas: HTMLCanvasElement): View {
  const note = document.createElement('p'); note.textContent = 'This browser has no WebGL, so the table cannot be drawn.'; note.style.cssText = 'position:fixed;inset:auto 0 40% 0;text-align:center;font:600 22px "Barlow Condensed",sans-serif;color:#f3e6c8'; document.body.append(note);
  const v: any = new Proxy({ canvas, warmed: true, director: {}, dmd: { clear() {} }, load: () => Promise.resolve(), thumb: () => '' } as any, { get: (t, k) => (k in t ? t[k] : () => undefined), set: (t, k, x) => { t[k] = x; return true; } }); v.director.cut = () => {}; return v as View;
}

export function boot(canvas: HTMLCanvasElement) {
  const saved = load<Partial<Settings>>(LS.settings, {}); const settings: Settings = FILM ? { ...DEFAULT_SETTINGS, master: 1 } : { ...DEFAULT_SETTINGS, ...saved, keys: { ...DEFAULT_SETTINGS.keys, ...(saved.keys ?? {}) } };
  audio = new AudioEngine(); try { view = new View(canvas); } catch (e) { console.warn('No WebGL here: the game runs, but there is no picture.', e); view = blind(canvas); } view.setQuality(settings.quality); view.setCamera(settings.camera); view.shakeOn = settings.shake;
  const first = params.get('table') ?? (FILM ? BUNDLED[0].id : load(LS.last, BUNDLED[0].id));
  set({ settings, tables: merged(), currentId: first, highScores: load(LS.scores, {}), localIds: localTables.map((t) => t.id), actions, screen: FILM ? 'film' : 'menu' });
  audio.setVolume({ master: settings.master, sfx: settings.sfx, music: settings.music });
  hooks.current = () => table; hooks.newGame = (s) => { actions.play(s === undefined ? undefined : String(s)); }; hooks.ids = () => merged().map((t) => t.id);
  const bundledTable = hooks.table; hooks.table = (id) => { const d = merged().find((t) => t.id === id); return d && !BUNDLED.includes(d) ? new Table(d) : bundledTable(id); };
  hooks.state = () => game && { table: table!.def.id, phase: game.phase, score: game.score, ball: game.ball, seed, autoplay: !!ai, drained: game.drained, escaped: game.escaped, seconds: game.world.time, fps: Math.round(fps), lights: Object.fromEntries(game.lights), vars: { ...game.vars }, balls: game.world.balls.map((b) => ({ id: b.id, x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, where: ['playfield', 'ramp', 'hole', 'gone'][b.mode] })), bounds: { width: table!.W, height: table!.H } };
  const fit = () => view.resize(window.innerWidth, window.innerHeight); fit(); window.addEventListener('resize', fit); bindInput(canvas);
  const go = () => { if (!FILM) loadTable(merged().find((t) => t.id === first) ?? BUNDLED[0]); if (FILM) { const first = view; film = new Film(view, audio, () => (first instanceof View ? new View(canvas, first) : blind(canvas)), (id) => { const d = merged().find((t) => t.id === id); return d ? new Table(d) : null; }, (a) => { view = a.view; game = a.game; ai = a.ai; table = a.table; acc = 0; musicState = ''; seed = ''; }); void film.begin(); } else idle(); set({ ready: true }); last = performance.now(); requestAnimationFrame(frame); if (!FILM) setTimeout(paintThumbs, 300); };
  // artwork is painted with the display faces, so they have to be in first
  const faces = ['Shrikhand', 'Monoton', 'Limelight', 'Rye', 'Alfa Slab One', 'Righteous', 'Chango', 'Creepster', 'Audiowide', 'Bungee', 'Jersey 10', 'Jersey 15'].map((f) => document.fonts.load(`40px "${f}"`)).concat(['500', '600', '700'].map((w) => document.fonts.load(`${w} 40px "Barlow Condensed"`)));
  Promise.race([Promise.allSettled(faces), new Promise((r) => setTimeout(r, 4000))]).then(go);
  void keepTryingSound(); if (!FILM) watchServer();
}

function merged(): TableDef[] { const m = new Map<string, TableDef>(); for (const t of [...BUNDLED, ...serverTables, ...localTables]) m.set(t.id, t); return sortTables([...m.values()]); }
async function keepTryingSound() { for (let i = 0; i < 400; i++) { if (await audio.unlock()) { set({ soundBlocked: false }); return; } if (i === 3) set({ soundBlocked: true }); await new Promise((r) => setTimeout(r, i < 20 ? 250 : 1500)); } }

function loadTable(def: TableDef) { table = new Table(def); view.load(table); audio.setMusic(def.music); musicState = ''; game = null; ai = null; set({ currentId: def.id }); }
function begin(s: string, auto: boolean, skill = SKILL.good) { seed = s; game = new Game(table!, s); ai = auto ? new AutoPlayer(game, s, skill) : null; acc = 0; restartAt = 0; game.start(); set({ autoplay: auto }); }
/** The machine amusing itself behind the menu. */
function idle() { begin(String(Math.floor(Math.random() * 1e6)), true); view.attract = false; view.director.shot = 'play'; view.director.mode = 'menu'; view.high = st().highScores[table!.def.id]?.[0]?.score ?? 0; }
const randomSeed = () => String(Math.floor(100000 + Math.random() * 900000));

// ------------------------------------------------------------------ the loop
function frame(now: number) {
  requestAnimationFrame(frame); if (labs.hold) { last = now; return; } const raw = Math.max(0, (now - last) / 1000); last = now; const dt = Math.min(raw, 0.05); if (raw > 0 && raw < 0.5) fps += (1 / raw - fps) * 0.05; const s = st();
  if (!s.paused && game && view.warmed) {
    acc += dt; let n = 0; while (acc >= DT && n < 60) { acc -= DT; n++; ai?.tick(); game.step(); } if (n >= 60) acc = 0;
    if (game.phase === 'over') { if (film || s.screen === 'menu' || s.screen === 'workshop' || ai) { if (!restartAt) restartAt = now + 3500; else if (now > restartAt) { begin(randomSeed(), true); } } }
  }
  if (film && game && view.warmed) film.update(dt);
  if (game) { for (const f of game.fxq) { view.fx(f); hear(f); } game.fxq.length = 0; sound(); }
  view.aside = FILM || window.innerWidth < 900 ? 0 : s.screen === 'workshop' ? 0.205 : s.screen === 'menu' ? 0.13 : 0;
  view.attract = game?.phase === 'over' && s.screen !== 'play'; view.render(game, s.paused ? 0 : dt, s.paused ? 0 : acc); hud(now);
  if (!FILM && s.settings.quality === 'high' && document.visibilityState === 'visible') { slow = raw > 0.034 && raw < 0.3 ? slow + 1 : Math.max(0, slow - 2); if (slow > 150) { slow = 0; actions.setSettings({ quality: view.quality === 'high' ? 'medium' : 'low' }); } }
}
let hudAt = 0;
function hud(now: number) {
  if (!game || now - hudAt < 66) return; hudAt = now; const h = st().hud, g = game, over = g.phase === 'over', best = st().highScores[table!.def.id] ?? [];
  const n = { score: g.score, ball: Math.max(1, g.ball), balls: g.totalBalls, phase: g.phase, multiball: g.multiball, saving: g.phase === 'live' && g.world.time < g.saveUntil, pull: g.pull, seed, lastScore: over ? g.score : h.lastScore, newHigh: over && !ai && g.score > 0 && (best.length < 5 || g.score > best[best.length - 1].score), tilted: g.tilted, fps: Math.round(fps) };
  for (const k in n) if ((n as any)[k] !== (h as any)[k] && (k !== 'fps' || Math.abs(n.fps - h.fps) > 3)) { set({ hud: n }); break; }
}

// ------------------------------------------------------------------ sound
const SFX: Record<string, string> = { drain: 'drain', holeOut: 'holeOut', hole: 'holeIn', ramp: 'rampDone', enter: 'rampEnter', lane: 'rollover', zone: '', flipper: 'rubber', wire: 'metal', flipperTop: '', flipperRest: '' };
function hear(f: Fx) {
  switch (f.t) {
    case 'hit': { const name = f.kind === 'target' ? ((table!.parts[f.part] as any)?.drop ? 'drop' : 'target') : SFX[f.kind] ?? f.kind; if (!name) return; const soft = ['metal', 'rubber', 'wood', 'plastic', 'ballBall', 'land', 'gate', 'glass'].includes(name); const gain = soft ? Math.min(1, Math.pow(f.v / 2200, 1.3)) : 1; if (gain < 0.02) return; audio.sfx(name, { gain, pan: ((f.x / table!.W) * 2 - 1) * 0.7 }); break; }
    case 'sound': audio.sfx(f.name); break;
    case 'show': if (f.ms >= 1800) audio.duck(Math.min(900, f.ms * 0.4)); break;
    case 'game': { const m: Record<string, string> = { start: 'start', saved: 'ballSave', multiball: 'multiball', over: 'gameOver', tilt: 'tilt', bonus: 'bonusTick', extraBall: 'extraBall' }; if (m[f.what]) audio.sfx(m[f.what]); if (f.what === 'extraBall') audio.sfx('knocker'); break; }
  }
}
function sound() {
  const g = game!, s = st(); const want = s.screen === 'menu' ? 'attract' : g.phase === 'over' ? 'gameover' : g.phase === 'plunge' ? 'plunge' : g.multiball ? 'multiball' : g.phase === 'live' || g.phase === 'bonus' ? 'play' : 'attract';
  if (want !== musicState) { musicState = want; audio.setMusicState(want as any); }
  audio.setIntensity(Math.min(1, 0.35 + (g.vars.mult > 1 ? 0.3 : 0) + Math.min(0.5, g.world.time / 160)));
  audio.setRolling(g.world.balls.filter((b) => b.mode < 2).map((b) => ({ id: b.id, speed: Math.hypot(b.vx, b.vy), surface: b.mode === 1 ? (table!.ramps[b.ramp].def.style === 'wire' || b.s > (table!.ramps[b.ramp].def.wireFrom ?? 1e9) ? 'wire' : 'plastic') : b.z > 1 ? 'air' : 'wood', pan: ((b.x / table!.W) * 2 - 1) * 0.7 })));
  let rpm = 0; for (const d of g.world.discs) rpm = Math.max(rpm, Math.abs(d.w) * 9.55); if (Math.abs(rpm - rumble) > 2) { rumble = rpm; audio.setDiscs(rpm); }
}

// ------------------------------------------------------------------ input
function bindInput(canvas: HTMLCanvasElement) {
  const down = new Set<string>(); const sync = () => { if (!game || ai || st().screen === 'menu') return; const k = st().settings.keys, on = (l: string[]) => l.some((c) => down.has(c)) || (l === k.left && touch.l > 0) || (l === k.right && touch.r > 0); game.input.left = on(k.left); game.input.right = on(k.right); const p = on(k.plunge); if (p && !game.input.plunge && game.phase === 'plunge') audio.sfx('plungerPull'); game.input.plunge = p && game.phase === 'plunge'; };
  const touch = { l: 0, r: 0 }; const typing = (e: Event) => { const t = e.target as HTMLElement; return !!t?.closest?.('input,textarea,select,[contenteditable]'); };
  window.addEventListener('keydown', (e) => { void audio.unlock(); if (typing(e)) return; const s = st(), k = s.settings.keys; if (s.screen === 'play' && !s.paused && Object.values(k).flat().includes(e.code)) e.preventDefault(); if (e.repeat) return; down.add(e.code); if (game && !ai && !s.paused && s.screen !== 'menu') { if (k.nudgeLeft.includes(e.code)) game.nudge(-230, -60); if (k.nudgeRight.includes(e.code)) game.nudge(230, -60); if (k.nudgeUp.includes(e.code)) game.nudge(0, -260); } sync(); });
  window.addEventListener('keyup', (e) => { down.delete(e.code); sync(); }); window.addEventListener('blur', () => { down.clear(); sync(); });
  const side = (e: PointerEvent, d: number) => { const l = e.clientX < window.innerWidth / 2; if (l) touch.l = Math.max(0, touch.l + d); else touch.r = Math.max(0, touch.r + d); sync(); }; canvas.addEventListener('pointerdown', (e) => { void audio.unlock(); if (e.pointerType !== 'mouse') side(e, 1); }); for (const n of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(n, (e) => { if (e.pointerType !== 'mouse') { touch.l = touch.r = 0; sync(); } });
  window.addEventListener('pointerdown', () => void audio.unlock()); document.addEventListener('visibilitychange', () => { if (document.hidden && st().screen === 'play' && !ai && !st().paused) actions.setPaused(true); });
}

// ------------------------------------------------------------------ what the interface can ask for
function thumbOf(def: TableDef) { const T = new Table(def); return view.thumb(def, T.parts, T.W, T.H); }
async function paintThumbs() { for (const t of merged()) { if (st().thumbs[t.id]) continue; try { const url = thumbOf(t); set({ thumbs: { ...st().thumbs, [t.id]: url } }); } catch (e) { console.warn('thumb', t.id, e); } await new Promise((r) => setTimeout(r, 120)); } }
function parse(json: string): { def?: TableDef; report: TableReport } { let def: TableDef; try { def = JSON.parse(json); } catch (e) { return { report: { ok: false, problems: [{ level: 'error', where: 'JSON', message: (e as Error).message }] } }; } const problems = validate(def); return { def, report: { ok: !problems.some((p) => p.level === 'error'), problems } }; }

const actions: AppActions = {
  selectTable(id) { const t = merged().find((q) => q.id === id); if (!t || t.id === table?.def.id) return; store(LS.last, id); loadTable(t); idle(); },
  play(s) { void audio.unlock(); view.director.mode = st().settings.camera; view.director.cut(); set({ screen: 'play', paused: false }); audio.setPaused(false); begin(s ?? randomSeed(), false); },
  watch() { view.director.mode = st().settings.camera; view.director.cut(); set({ screen: 'play', paused: false }); audio.setPaused(false); begin(randomSeed(), true); },
  toMenu() { set({ screen: 'menu', paused: false }); audio.setPaused(false); const t = merged().find((q) => q.id === st().currentId) ?? merged()[0]; if (table?.def !== t) loadTable(t); idle(); view.director.cut(); },
  setPaused(p) { set({ paused: p }); audio.setPaused(p); },
  openWorkshop(id) { if (id && id !== table?.def.id) { const t = merged().find((q) => q.id === id); if (t) loadTable(t); } set({ screen: 'workshop', paused: false }); begin(randomSeed(), true); view.director.mode = 'full'; },
  tryTable(json) { const { def, report } = parse(json); if (report.ok && def) { try { if (JSON.stringify(def) !== JSON.stringify(table?.def)) { loadTable(def); begin(randomSeed(), true); } } catch (e) { report.ok = false; report.problems.push({ level: 'error', where: 'table', message: (e as Error).message }); } } return report; },
  async testTable(json) {
    const { def, report } = parse(json); if (!report.ok || !def) return report; const T = new Table(def), N = 20, sc: number[] = [], per: number[] = [], hits: Record<string, number> = {}; let esc = 0, stuck = 0;
    for (let i = 0; i < N; i++) { const r = flapGame(T, `test${i}`, 3); sc.push(r.score); per.push(...r.perBall); esc += r.escaped; stuck += r.lost + (r.timedOut ? 1 : 0); for (const k in r.hits) hits[k] = (hits[k] ?? 0) + r.hits[k]; await new Promise((q) => setTimeout(q, 0)); }
    sc.sort((a, b) => a - b); per.sort((a, b) => a - b); const live = ['bumper', 'target', 'lane', 'spinner', 'hole', 'ramp', 'sling', 'kickback', 'zone'];
    report.sim = { games: N, medianScore: sc[N >> 1], medianBallSeconds: Math.round(per[per.length >> 1] * 10) / 10, escaped: esc, stuck, neverHit: T.parts.filter((p) => live.includes(p.type) && !hits[p.id!]).map((p) => p.id!) }; return report;
  },
  saveTable(json) { const { def, report } = parse(json); if (!report.ok || !def) return report; localTables = [...localTables.filter((t) => t.id !== def.id), def]; store(LS.tables, localTables); const th = { ...st().thumbs }; delete th[def.id]; set({ tables: merged(), localIds: localTables.map((t) => t.id), thumbs: th, currentId: def.id }); store(LS.last, def.id); void paintThumbs(); return report; },
  deleteLocal(id) { localTables = localTables.filter((t) => t.id !== id); store(LS.tables, localTables); const th = { ...st().thumbs }; delete th[id]; set({ tables: merged(), localIds: localTables.map((t) => t.id), thumbs: th }); if (table?.def.id === id) { loadTable(merged().find((t) => t.id === id) ?? merged()[0]); idle(); } void paintThumbs(); },
  promptFor,
  setSettings(s) { const n = { ...st().settings, ...s }; set({ settings: n }); if (!FILM) store(LS.settings, n); audio.setVolume({ master: n.master, sfx: n.sfx, music: n.music }); view.setQuality(n.quality); view.shakeOn = n.shake; if (st().screen === 'play') view.director.mode = n.camera; },
  saveHighScore(name) { const id = table!.def.id, all = { ...st().highScores }, l: HighScore[] = [...(all[id] ?? []), { name: name.slice(0, 12), score: game!.score, seed, when: Date.now() }]; l.sort((a, b) => b.score - a.score); all[id] = l.slice(0, 5); set({ highScores: all }); store(LS.scores, all); },
  blip(k) { audio.sfx(k === 'ok' ? 'chimeHigh' : k === 'back' ? 'chimeLow' : 'rollover', { gain: 0.5 }); },
  unlockAudio() { void audio.unlock().then((ok) => ok && set({ soundBlocked: false })); },
};

/** Tables on disk: `./run` lists tables/*.json and says when one changes, so an edit shows up in the running game. */
async function watchServer() {
  const pull = async (changed?: string) => { try { const r = await fetch('/api/tables'); if (!r.ok) return false; serverTables = ((await r.json()) as TableDef[]).filter((t) => t && t.id && !validate(t).some((p) => p.level === 'error')); const th = { ...st().thumbs }; if (changed) { delete th[changed]; if (localTables.some((t) => t.id === changed)) { localTables = localTables.filter((t) => t.id !== changed); store(LS.tables, localTables); } } set({ tables: merged(), thumbs: th, localIds: localTables.map((t) => t.id) }); void paintThumbs(); const cur = merged().find((t) => t.id === table?.def.id); const stale = !changed && cur && st().screen === 'menu' && JSON.stringify(cur) !== JSON.stringify(table?.def);
    if (cur && (stale || changed === cur.id) && st().screen !== 'workshop') { const was = st().screen; loadTable(cur); if (was === 'play') begin(randomSeed(), !!ai); else idle(); } return true; } catch { return false; } };
  if (await pull()) { try { const es = new EventSource('/api/events'); es.onmessage = (e) => void pull(e.data); } catch { /* static hosting: bundled tables only */ } }
}

/** Controls, readouts and the single-ant panel. */
import type { App } from './main.ts';
import type { Shot } from './view/view.ts';

const $ = <T extends Element = HTMLElement>(id: string): T => document.getElementById(id) as unknown as T;
export const clockText = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
type Tool = 'look' | 'add' | 'remove';
const ADD = 0.5, REMOVE = 1;        // brush sizes, cm

export class Ui {
  private tool: Tool = 'look';
  private last = { text: '', through: -1 };
  private told = 0;

  constructor(private app: App) {
    if (app.film) { document.body.classList.add('film'); return; }
    const press = (box: string, attr: string, fn: (v: string) => void): void => {
      $(box).addEventListener('click', (e) => { const b = (e.target as Element).closest('button'); if (b) { fn(b.getAttribute(attr)!); this.refresh(); } });
    };
    press('speeds', 'data-speed', (v) => app.setSpeed(v === 'max' ? 'max' : Number(v)));
    press('tools', 'data-tool', (v) => { this.tool = v as Tool; });
    press('shots', 'data-shot', (v) => app.setShot(v as Shot));
    const on = (id: string, fn: () => void): void => $(id).addEventListener('click', () => { fn(); this.refresh(); });
    on('play', () => { app.paused = !app.paused; });
    on('inside', () => { app.view.insideGoal = app.view.insideGoal ? 0 : 1; });
    on('trail', () => { app.view.trailGoal = app.view.trailGoal ? 0 : 0.34; });
    on('sound', () => { app.sound.start(); app.sound.setOn(!app.sound.on); });
    const seedBox = $<HTMLInputElement>('seed');
    const typed = (): number => { const n = Math.round(Number(seedBox.value)); return Number.isFinite(n) ? Math.abs(n) : app.world.seed; };
    const begin = (seed: number): void => { const s = app.speed; app.start(seed); app.paused = false; app.setSpeed(s); seedBox.value = String(seed); history.replaceState(null, '', `?seed=${seed}`); };
    on('restart', () => begin(typed())); on('fresh', () => begin(1 + Math.floor(Math.random() * 9999)));
    seedBox.addEventListener('keydown', (e) => { if (e.key === 'Enter') { begin(typed()); this.refresh(); } });
    on('antClose', () => { app.view.selected = -1; });
    const count = $<HTMLInputElement>('count');
    count.addEventListener('input', () => { app.setCount(Number(count.value)); this.refresh(); });
    window.addEventListener('keydown', (e) => {
      if ((e.target as Element).tagName === 'INPUT' && (e.target as HTMLInputElement).type === 'text') return;
      const keys: Record<string, string> = { ' ': 'play', i: 'inside', p: 'trail', r: 'restart', n: 'fresh', m: 'sound' };
      const id = keys[e.key]; if (!id || e.ctrlKey || e.metaKey) return;
      if (e.key === ' ' && (e.target as Element).tagName === 'BUTTON') return;
      e.preventDefault(); $(id).click();
    });
    this.mouse();
    document.body.dataset.tool = this.tool;
    $<HTMLInputElement>('seed').value = String(app.world.seed);
    count.value = String(app.count);
    const fit = (): void => { app.view.padBottom = $('bar').offsetHeight + 22; app.view.padLeft = window.innerWidth > 1100 ? 150 : 0; };
    fit(); new ResizeObserver(fit).observe($('bar'));
  }

  private mouse(): void {
    const app = this.app, v = app.view, c = v.canvas;
    let down = false, turn = false, x = 0, y = 0, moved = 0, owed = 0;
    const act = (n: number): void => {
      const p = v.pick(x, y);
      if (this.tool === 'add') {
        owed += n;
        while (owed >= 1) { owed--; if (app.world.ants.length >= 600) break; const r = ADD * Math.sqrt(Math.random()), a = Math.random() * 6.283; app.world.add(p.x + r * Math.cos(a), p.y + r * Math.sin(a)); }
      } else if (this.tool === 'remove') app.world.removeNear(p.x, p.y, REMOVE);
      app.count = app.world.ants.length; this.refresh();
    };
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId); down = true; x = e.clientX; y = e.clientY; moved = 0;
      turn = e.button !== 0 || this.tool === 'look' || e.altKey;
      if (!turn) act(3); else document.body.classList.add('dragging');
    });
    const brush = (e: PointerEvent | null): void => { if (!e || this.tool === 'look') { v.brush.size = 0; return; } const p = v.pick(e.clientX, e.clientY); v.brush.x = p.x; v.brush.y = p.y; v.brush.size = this.tool === 'add' ? ADD : REMOVE; };
    c.addEventListener('pointerleave', () => brush(null));
    c.addEventListener('pointermove', (e) => {
      brush(e);
      if (!down) return;
      const dx = e.clientX - x, dy = e.clientY - y; moved += Math.abs(dx) + Math.abs(dy); x = e.clientX; y = e.clientY;
      if (!turn) { act((Math.abs(dx) + Math.abs(dy)) * 0.06); return; }
      if (moved < 5) return;
      if (app.shot === 'room') app.shot = 'free';
      v.ease = 14; v.goal.yaw -= dx * 0.005; v.goal.tilt = Math.max(0.02, Math.min(1.35, v.goal.tilt + dy * -0.004)); this.refresh();
    });
    c.addEventListener('pointerup', (e) => {
      down = false; document.body.classList.remove('dragging');
      if (turn && moved < 5 && e.button === 0) { const p = v.pick(e.clientX, e.clientY), a = v.nearestAnt(app.world, p.x, p.y, 0.6); v.selected = a ? a.id : -1; }
    });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('wheel', (e) => {
      e.preventDefault(); const k = Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0022);
      if (app.shot === 'room') app.shot = 'free';
      const p = v.pick(e.clientX, e.clientY), g = v.goal, d = Math.max(3, Math.min(70, g.dist * k)), f = 1 - d / g.dist;
      if (app.shot === 'free') { g.x += (p.x - g.x) * f; g.y += (p.y - g.y) * f; }
      g.dist = d; v.ease = 10; this.refresh();
    }, { passive: false });
  }

  /** Put every button in step with the app. */
  refresh(): void {
    const app = this.app; if (app.film) return;
    const mark = (box: string, attr: string, v: string): void => { for (const b of $(box).querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.getAttribute(attr) === v)); };
    mark('speeds', 'data-speed', String(app.speed)); mark('tools', 'data-tool', this.tool); mark('shots', 'data-shot', app.shot);
    document.body.dataset.tool = this.tool;
    $('play').textContent = app.paused ? 'Play' : 'Pause';
    $('key').hidden = app.view.insideGoal === 0;
    $('inside').setAttribute('aria-pressed', String(app.view.insideGoal > 0)); $('trail').setAttribute('aria-pressed', String(app.view.trailGoal > 0));
    $('sound').setAttribute('aria-pressed', String(app.sound.on)); $('sound').textContent = app.sound.on ? 'Sound on' : 'Sound off';
    $('countOut').textContent = String(app.world.ants.length); $<HTMLInputElement>('count').value = String(app.world.ants.length);
  }

  update(): void {
    const app = this.app; if (app.film) return;
    const now = performance.now(); if (now - this.told < 90) return;
    this.told = now;
    const w = app.world, r = app.report;
    $('time').textContent = clockText(w.time);
    $('rate').textContent = app.paused ? 'paused' : app.speed === 'max' ? 'max' : `${app.speed}×`;
    let pull = 0, lift = 0, search = 0;
    for (const a of w.ants) if (a.holding) { if (a.pulling) pull++; else lift++; } else search++;
    $('nPull').textContent = String(pull); $('nLift').textContent = String(lift); $('nSearch').textContent = String(search);
    $('bead').setAttribute('transform', `translate(${(66 + ((w.load.x - 2.65) / 4.9) * 28 * 0.98).toFixed(1)} 11)`);
    const [one, two] = r.clearedAt;
    const text = w.ants.length === 0 ? 'No ants. Drop some in.'
      : r.done ? `Through both slits in ${clockText(two!)}` : r.through === 1 ? `First slit cleared at ${clockText(one!)}` : one !== null ? 'Slipped back into the first slit' : 'Neither slit cleared yet';
    if (text !== this.last.text || r.through !== this.last.through) {
      this.last = { text, through: r.through }; $('line').textContent = text;
      $('slit1').classList.toggle('done', r.through >= 1); $('slit2').classList.toggle('done', r.through >= 2); $('fresh').classList.toggle('ready', r.done); this.refresh();
    }
    this.ant();
  }

  /** The panel for the ant you clicked: only things that ant itself knows. */
  private ant(): void {
    const v = this.app.view, a = this.app.world.ants.find(k => k.id === v.selected);
    $('ant').hidden = !a; if (!a) return;
    const m = a.mind, s = (f: number, l: number, k: number): string => `M0 0L${(f * k).toFixed(1)} ${(-l * k).toFixed(1)}`;
    $('antName').textContent = `Ant ${a.id + 1}`;
    $('antDoes').textContent = a.indoors > 0 ? 'Inside the nest.' : !a.holding ? (m.clock > 0 ? 'Walking off after letting go.' : 'Searching for something to carry.')
      : a.pulling ? (m.doubt > 0.6 ? 'Pulling, but nothing gives. Close to changing its mind.' : m.nerve > 0.5 ? 'Pulling, sure of its direction.' : 'Pulling the way the load is going.')
        : 'Lifting. It wants to go where the load is in its way.';
    $('antWant').setAttribute('d', s(m.wantF, m.wantL, 44)); $('antFelt').setAttribute('d', a.holding ? s(m.feltF, m.feltL, 40) : 'M0 0');
    $('antNerve').style.width = `${Math.round(m.nerve * 100)}%`; $('antDoubt').style.width = `${Math.round(Math.min(1, m.doubt) * 100)}%`;
  }
}

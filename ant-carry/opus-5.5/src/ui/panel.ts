/** The panel on the left. It shows the state of the crew and passes the person's choices on. */
import { BODY, Mode, REACH, RULES } from '../sim/ant.ts';
import type { Ant } from '../sim/ant.ts';
import { scentAt } from '../sim/senses.ts';
import type { App, Speed, Tool } from '../main.ts';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const NAMES = ['Searching', 'Pulling', 'Lifting', 'On top of the load'];

export class Panel {
  private readonly rose = $<HTMLCanvasElement>('rose').getContext('2d')!;
  private readonly bins = new Float32Array(36);
  private lastText = 0;
  private lean = { x: 0, y: 0 };
  private readonly app: App;

  constructor(app: App) {
    this.app = app;
    const seg = (id: string, pick: (v: string) => void) =>
      $(id).addEventListener('click', (e) => {
        const v = (e.target as HTMLElement).closest('button')?.dataset.v;
        if (v) {
          pick(v);
          this.refresh();
        }
      });
    $('play').addEventListener('click', () => {
      app.playing = !app.playing;
      this.refresh();
    });
    seg('speeds', (v) => {
      app.speed = v === 'max' ? 'max' : (Number(v) as Speed);
      app.playing = true;
    });
    seg('tools', (v) => (app.tool = v as Tool));
    seg('shows', (v) => this.toggle(v));
    $<HTMLInputElement>('ants').addEventListener('input', (e) => {
      app.setCount(Number((e.target as HTMLInputElement).value));
      this.refresh();
    });
    $('seedForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const n = parseInt($<HTMLInputElement>('seed').value, 10);
      app.restart(Number.isFinite(n) && n >= 0 ? n % 1e9 : app.world.seed);
      $<HTMLInputElement>('seed').blur();
    });
    $('fresh').addEventListener('click', () => app.restart(1 + Math.floor(Math.random() * 9999)));
    $('sound').addEventListener('click', () => {
      app.sound.toggle();
      this.refresh();
    });
    $('whole').addEventListener('click', () => app.wholeTray());
    $('oneClose').addEventListener('click', () => {
      app.selected = -1;
      this.refresh();
    });
    addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement).closest('input:not([type=range])') || e.ctrlKey || e.metaKey || e.altKey) return;
      const speeds: Record<string, Speed> = { '1': 1, '2': 4, '3': 20, '4': 'max' };
      const shows: Record<string, string> = { w: 'wants', j: 'marks', s: 'scent', t: 'trace' };
      const tools: Record<string, Tool> = { l: 'look', a: 'add', r: 'take' };
      const k = e.key.toLowerCase();
      if (k === ' ') {
        if ((e.target as HTMLElement).closest('button')) return;
        app.playing = !app.playing;
      } else if (k in speeds) app.speed = speeds[k];
      else if (k in shows) this.toggle(shows[k]);
      else if (k in tools) app.tool = tools[k];
      else if (k === 'n') app.restart(1 + Math.floor(Math.random() * 9999));
      else if (k === '0') app.wholeTray();
      else if (k === 'escape') app.selected = -1;
      else return;
      e.preventDefault();
      this.refresh();
    });
    this.refresh();
  }

  private toggle(v: string) {
    const { overlay, view } = this.app;
    if (v === 'marks') view.marks = !view.marks;
    if (!overlay) return;
    if (v === 'wants') overlay.showWants = !overlay.showWants;
    if (v === 'scent') overlay.showScent = !overlay.showScent;
    if (v === 'trace') overlay.showTrace = !overlay.showTrace;
  }

  /** Bring every switch in line with the state of the app. */
  refresh() {
    const { app } = this;
    const press = (id: string, on: (v: string) => boolean) => {
      for (const b of $(id).querySelectorAll('button')) b.setAttribute('aria-pressed', String(on(b.dataset.v!)));
    };
    $('play').textContent = app.playing ? 'Pause' : 'Play';
    press('speeds', (v) => String(app.speed) === v);
    press('tools', (v) => app.tool === v);
    press('shows', (v) =>
      v === 'marks' ? app.view.marks : v === 'wants' ? !!app.overlay?.showWants : v === 'scent' ? !!app.overlay?.showScent : !!app.overlay?.showTrace,
    );
    const stage = $('stage');
    stage.classList.toggle('look', app.tool === 'look');
    stage.classList.toggle('add', app.tool === 'add');
    stage.classList.toggle('take', app.tool === 'take');
    $<HTMLInputElement>('ants').value = String(app.wanted);
    if (document.activeElement !== $('seed')) $<HTMLInputElement>('seed').value = String(app.world.seed);
    $('sound').textContent = app.sound.on ? 'Sound on' : 'Sound off';
    $('sound').setAttribute('aria-pressed', String(app.sound.on));
    this.lastText = 0;
  }

  update(now: number) {
    const { app } = this;
    const { world } = app;
    const n = [0, 0, 0, 0];
    let mx = 0;
    let my = 0;
    let fed = 0;
    let away = 0;
    this.bins.fill(0);
    for (const a of world.ants) {
      n[a.mode]++;
      if (a.mode !== Mode.Pull && a.mode !== Mode.Lift) continue;
      mx += a.wantX;
      my += a.wantY;
      fed += a.fed;
      if (a.stubborn > 0) away++;
      const k = Math.floor(((Math.atan2(a.wantY, a.wantX) / (2 * Math.PI) + 1) % 1) * 36);
      this.bins[k]++;
    }
    const held = n[1] + n[2] || 1;
    this.lean.x += (mx / held - this.lean.x) * 0.2;
    this.lean.y += (my / held - this.lean.y) * 0.2;
    if (app.selected < 0) this.drawRose(held);
    if (now - this.lastText < 150) return;
    this.lastText = now;

    $('clock').textContent = clock(world.time);
    const rate = app.achieved;
    $('rate').textContent = !app.playing
      ? 'Paused'
      : app.speed === 'max' && world.done
        ? 'Through both slits'
        : app.speed === 1
          ? 'Real speed'
          : `Running at ${rate < 10 ? rate.toFixed(1) : Math.round(rate)} times real speed`;
    for (const k of [1, 2]) {
      const yes = world.through >= k;
      $(`slit${k}`).classList.toggle('yes', yes);
      $(`slit${k}`).querySelector('.at')!.textContent = yes ? clock(world.clearedAt[k - 1]) : 'not yet';
    }
    const total = world.ants.length || 1;
    const bars = document.querySelectorAll<HTMLElement>('.crew .bar i');
    [n[1], n[2], n[0], n[3]].forEach((v, i) => (bars[i].style.flexGrow = String(v / total)));
    $('nPull').textContent = String(n[1]);
    $('nLift').textContent = String(n[2]);
    $('nSearch').textContent = String(n[0]);
    $('nClimb').textContent = String(n[3]);
    $('count').textContent = String(world.ants.length);

    const agree = Math.hypot(mx, my) / held;
    const { load } = world;
    const moving = Math.hypot(load.vx, load.vy) > 0.08 || Math.abs(load.va) > 0.04;
    const share = Math.round((away / held) * 100);
    $('mood').textContent = world.done
      ? 'Through. Only the scent is left to follow.'
      : moving
        ? `Moving. ${share}% are trying another way.`
        : agree > 0.45
          ? `Stuck, all straining together. Patience ${Math.round((1 - fed / held) * 100)}% left.`
          : `Stuck and split. ${share}% are trying another way.`;

    const one = app.selected >= 0 ? world.find(app.selected) : undefined;
    $('one').hidden = !one;
    $('crewWants').hidden = !!one;
    if (one) this.inspect(one);
  }

  private inspect(a: Ant) {
    const holding = a.mode === Mode.Pull || a.mode === Mode.Lift;
    $('oneName').textContent = `Ant ${a.id}`;
    $('oneDoes').textContent = !holding
      ? a.mode === Mode.Climb
        ? 'Walking over the load, looking for a way down.'
        : a.rest > 0
          ? 'Let go of the load and taking a breather.'
          : a.outbound > 0
            ? 'Fresh from the nest, walking away from its scent.'
            : a.trust > 0.3
              ? 'Turning back to where it last touched the load.'
              : 'Wandering, feeling for the load.'
      : a.stubborn > 0
        ? `Had enough of the old way. ${NAMES[a.mode]}, trying another for ${a.stubborn.toFixed(0)} s more.`
        : a.mode === Mode.Pull
          ? 'Hauling: the way it wants to go is out through its own body.'
          : 'Lifting: the way it wants to go is through the load.';
    const deg = (Math.round((Math.atan2(a.wantY, a.wantX) * 180) / Math.PI) + 360) % 360;
    const rows: [string, string | number][] = [
      ['Job', NAMES[a.mode]],
      ['Wants to go', `${deg}°`],
      ['Scent here', `${Math.round(scentAt(a.x, a.y) * 100)}%`],
    ];
    if (holding) rows.push(['Patience left', 1 - a.fed], ['Sure of the scent', a.stubborn > 0 ? 0 : (RULES.scentBase + RULES.scentFresh * a.fresh) / (RULES.scentBase + RULES.scentFresh)]);
    rows.push(['Can sense', `${REACH.toFixed(2)} cm around (${(REACH / BODY).toFixed(1)} bodies)`]);
    $('oneState').innerHTML = rows
      .map(([k, v]) => `<div><dt>${k}</dt><dd${typeof v === 'number' ? ` class="meter"><i style="width:${Math.round(v * 100)}%"></i>` : `>${v}`}</dd></div>`)
      .join('');
  }

  /** How many carriers want to go each way, as petals; the arrow is what they add up to. */
  private drawRose(held: number) {
    const g = this.rose;
    const w = g.canvas.width;
    const h = g.canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const R = h / 2 - 12;
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#35545a';
    g.lineWidth = 2;
    for (const k of [1, 0.5]) {
      g.beginPath();
      g.arc(cx, cy, R * k, 0, 7);
      g.stroke();
    }
    g.fillStyle = '#f3ecdf';
    const step = (Math.PI * 2) / 36;
    for (let i = 0; i < 36; i++) {
      const v = Math.min(1, Math.sqrt(this.bins[i] / held / 0.28));
      if (v <= 0) continue;
      g.globalAlpha = 0.75;
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, Math.max(6, R * v), -(i + 1) * step + 0.02, -i * step - 0.02);
      g.closePath();
      g.fill();
    }
    g.globalAlpha = 1;
    const l = Math.hypot(this.lean.x, this.lean.y);
    if (l > 0.03) {
      const ux = this.lean.x / l;
      const uy = -this.lean.y / l;
      const len = R * Math.min(1, l) * 0.98;
      g.strokeStyle = g.fillStyle = '#f0a22e';
      g.lineWidth = 7;
      g.lineCap = 'butt';
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + ux * (len - 14), cy + uy * (len - 14));
      g.stroke();
      g.beginPath();
      g.moveTo(cx + ux * (len + 8), cy + uy * (len + 8));
      g.lineTo(cx + ux * (len - 18) - uy * 13, cy + uy * (len - 18) + ux * 13);
      g.lineTo(cx + ux * (len - 18) + uy * 13, cy + uy * (len - 18) - ux * 13);
      g.fill();
    }
  }
}

import { getZone } from '../../shared/zones.js';

export class Film {
  constructor(app) {
    this.app = app;
    this.active = false;
    this.t = 0;
    this.shotT = 0;
    this.zoneId = 'town';
    this.cam = { x: 700, y: 560, zoom: 1.15 };
    this.camInit = false;
    this.timers = [];
    this.look = { x: 0, y: 0 };
    this.zoomBias = 1;
    this.zoomBiasT = 1;
    this.zoomBiasAt = 0;
    this.drift = 0;
    this.ended = false;
    this.hints = [];
  }

  start(welcome) {
    this.active = true;
    this.ended = false;
    this.t = 0;
  }

  clearTimers() {
    for (const t of this.timers) clearTimeout(t);
    this.timers = [];
  }

  after(ms, fn) {
    const t = setTimeout(() => { if (this.active) fn(); }, ms);
    this.timers.push(t);
    return t;
  }

  onZone(id) {
    this.zoneId = id;
    this.camInit = false;
    this.shotT = 0;
  }

  onState() {}
  onSnapshot() {}
  onFx(e) {
    if (!this.active || !e) return;
    if (e.ty === 'bossPhase' || e.ty === 'bossDie' || e.ty === 'bossSlamCast' || e.ty === 'bossEnrage') {
      const r = this.app.renderer;
      if (r) r.shake = Math.max(r.shake || 0, e.ty === 'bossDie' ? 16 : 7);
    }
  }

  onMsg(m) {
    if (!this.active) return;
    const ui = this.app.ui;
    switch (m.ev) {
      case 'title':
        ui.filmTitle(m.main || '', m.sub || '');
        if (this.app.audio && this.app.audio.sfx) this.app.audio.sfx('invite', { gain: 0.7 });
        if (m.dur) this.after(Math.max(200, m.dur * 1000 - 500), () => ui.filmTitle(''));
        break;
      case 'caption':
        ui.filmCaption(m.text || '');
        if (m.dur !== 0) this.after((m.dur || 4.2) * 1000, () => { if (ui._film) ui.filmCaption(''); });
        break;
      case 'hint':
        ui.filmHint(m.text || '');
        break;
      case 'zoom': {
        const r = this.app.renderer;
        this.zoomBias = Math.max(0.7, Math.min(1.5, Number(m.z) || 1));
        this.zoomBiasAt = performance.now();
        if (m.shake && r) r.shake = Math.max(r.shake || 0, Number(m.shake) || 0);
        break;
      }
      case 'end':
        this.after(Number(m.hold || 0) * 1000, () => this.finish());
        break;
      default: break;
    }
  }

  finish() {
    if (this.ended) return;
    this.ended = true;
    const ui = this.app.ui;
    ui.filmTitle('Brimholt', 'The Last Lantern Burns On');
    this.after(3500, () => { ui.filmTitle(''); ui.filmCaption(''); });
    this.after(4300, () => {
      // hand the viewer the controls: the film lead stays in the world
      this.active = false;
      this.ended = false;
      ui.filmHint('');
      ui.setFilm(false);
      if (this.app.audio && this.app.audio.setFilm) this.app.audio.setFilm(false);
    });
  }

  skip(force) {
    if (force) {
      this.clearTimers();
      this.finish();
    }
  }

  frame(dt, view) {
    if (!this.active) return;
    this.t += dt;
    this.shotT += dt;
    const me = view.me;
    const r = this.app.renderer;
    const base = r ? r.baseZoom() : 1.1;
    view.film = true;
    view.hover = null;
    view.mouse.hidden = true;
    view.mouse.hot = false;
    if (!me) return;
    const now = performance.now();
    // zoom bias eases back to 1 shortly after it was set
    const sinceBias = (now - this.zoomBiasAt) / 1000;
    const bias = sinceBias < 2.4 ? this.zoomBias : 1;
    const targetZoom = base * bias * 1.04;
    const c = this.cam;
    if (!this.camInit) {
      c.x = me.x; c.y = me.y - 8; c.zoom = targetZoom; this.camInit = true;
    } else {
      const k = 1 - Math.exp(-dt * 3.4);
      const sway = Math.sin(this.t * 0.55) * 14;
      const swayY = Math.cos(this.t * 0.41) * 9;
      c.x += (me.x + sway - c.x) * k;
      c.y += (me.y - 10 + swayY - c.y) * k;
      c.zoom += (targetZoom - c.zoom) * (1 - Math.exp(-dt * 2.2));
    }
    view.cam = c;
  }
}

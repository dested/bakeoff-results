// LAST REEF — film director: plays the real game by itself ("a good player"), using win.json.
// The game state is real: orders are applied exactly like __td.play() applies them (right before each wave spawns),
// the director only chooses the viewing speed and which tower the inspector panel is showing.
import { CFG } from './data.js';

const DT = CFG.dt;

export class Director {
  constructor(orders, opts = {}) {
    this.orders = (orders || []).map((o, i) => ({ o, i, w: Math.max(1, Math.floor(+o.wave || 1)) })).sort((a, b) => a.w - b.w || a.i - b.i);
    this.startWave = opts.startWave || 1;
    this.oi = 0;
    this.focusUntil = 0; this.clock = 0; this.endT = 0;
    this.ui = null;
  }
  due(game, w) {
    const picked = [];
    while (this.oi < this.orders.length && this.orders[this.oi].w <= w) {
      const o = this.orders[this.oi++].o;
      const before = game.towers.length;
      const ok = game.applyOrder(o);
      if (ok && (o.action === 'build' || o.action === 'upgrade')) {
        const sp = game.nearestSpot(o.x, o.y);
        const t = game.spotTower[sp];
        if (t) picked.push(t);
      }
    }
    return picked;
  }
  // Silently simulate up to just before wave `startWave` spawns (same loop as __td.play).
  reset(game) {
    this.oi = 0; this.clock = 0; this.endT = 0; this.focusUntil = 0;
    const ev = game.ev; game.ev = null;
    this.due(game, 1);
    while (game.phase === 'play' && !(game.wave >= this.startWave - 1 && game.nextWaveT - DT <= 0)) {
      if (game.wave < CFG.totalWaves && game.nextWaveT - DT <= 0) this.due(game, game.wave + 1);
      game.step();
    }
    game.ev = ev ? [] : [];
    game.undoStack.length = 0;
  }
  beforeStep(game) {
    if (game.wave < CFG.totalWaves && game.nextWaveT - DT <= 0) {
      const picked = this.due(game, game.wave + 1);
      if (picked.length && this.ui) {
        // show the most expensive thing that was just bought
        picked.sort((a, b) => b.invested - a.invested);
        this.ui.state.selected = picked[0];
        this.focusUntil = this.clock + 4.5;
      }
    }
  }
  update(game, ui, dtReal) {
    this.ui = ui; this.clock += dtReal;
    const st = ui.state;
    st.paused = false;
    if (game.phase !== 'play') {
      this.endT += dtReal;
      st.speed = 1;
      if (this.endT > 6 && this.restart) this.restart();
      return;
    }
    // viewing speed: slow for bosses and busy moments, fast while the field is empty
    let boss = null, near = 0;
    for (const e of game.enemies) {
      if (e.def.boss) boss = e;
      if (e.d / e.route.len > 0.12) near++;
    }
    let target;
    if (boss) target = 2.6;
    else if (game.enemies.length === 0) target = 7;
    else if (game.enemies.length < 4) target = 4.5;
    else target = 3;
    st.speed += (target - st.speed) * Math.min(1, dtReal * 2.5);
    st.focusEnemy = boss;
    // inspector: rotate through the busiest towers when nothing was just bought
    if (this.clock > this.focusUntil) {
      if (!st.selected || this.clock > this.focusUntil + 5) {
        let best = null;
        for (const t of game.towers) if (t.type !== 'clam' && t.type !== 'lantern' && (!best || t.dps > best.dps)) best = t;
        if (best) st.selected = best;
        this.focusUntil = this.clock + 5.5;
      }
    }
    if (st.selected && st.selected.dead) st.selected = null;
  }
}

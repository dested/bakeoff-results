// LAST REEF — DOM HUD + all input. See tools/SPEC.md ("ui.js").
// Files: ui.js (this: state, input, top bar, palette, toasts, overlays), ui_panels.js (sidebar), ui_info.js (pure helpers),
// ui_icons.js (procedural canvas icons), ui_util.js (cached DOM setters), style.css.
import { CFG, MAP, TOWERS, TOWER_ORDER, ENEMIES, WAVES, enemyTags, waveSummary, bountyScale } from './data.js';
import { computeLayout, toWorld } from './layout.js';
import { towerIcon, enemyIcon, SVG } from './ui_icons.js';
import * as I from './ui_info.js';
import { el, refsOf, T, H, C, S, A } from './ui_util.js';
import { updContext, updWave, updLeaks, onInspectorClick } from './ui_panels.js';

const { esc, num, r0 } = I;
const SPEEDS = [1, 2, 3, 5];
const KEYS = [
  ['1 – 8', 'Arm a tower, then click a pad (press again to cancel)'],
  ['Click', 'Place / select a tower · Shift+click keeps placing'],
  ['Right-click · Esc', 'Cancel placing / deselect'],
  ['Space', 'Pause / resume. While paused you can still build'],
  ['Z · Ctrl+Z', 'Undo, while paused (everything since you paused)'],
  ['U', 'Upgrade the selected tower (tier 1 and 3)'],
  ['A · B', 'Choose the upgrade path at the fork (tier 2)'],
  ['S · Del', 'Sell selected (press twice to confirm)'],
  ['T', 'Cycle targeting mode (Shift+T goes back)'],
  ['Tab · Shift+Tab', 'Select next / previous tower'],
  ['F · .   ,', 'Speed up / slow down (1× 2× 3× 5×); [ ] too'],
  ['N', 'Call the next wave early (no bonus, just saves time)'],
  ['R', 'Show every tower’s range'],
  ['M', 'Mute / unmute'],
  ['H · ?', 'This help'],
  ['Shift+R', 'Restart the run'],
];
const TIPS = [
  'Hover a tower card to see what it does, what it hits and what its upgrades are.',
  'Wave preview (right) tells you what is coming. “Invisible” means you need a Lanternfish, “surface” means urchins are useless.',
  'The leak log says WHY something got through: armor, no reveal, uncovered road, healed…',
  'Giant Clams pay at the start of every wave: build them early, they take a while to pay off.',
  'Paused, you can build, upgrade and sell, then Z undoes it all. Nothing happens until you resume.',
];

export class UI {
  constructor({ game, renderer, sfx, root, film, newGame }) {
    this.game = game; this.renderer = renderer; this.sfx = sfx; this.root = root;
    this.film = !!film; this.newGame = newGame || (() => {});
    this.state = { paused: !film, speed: 1, placing: null, selected: null, hoverSpot: -1, hoverTower: null, showRanges: false, film: !!film, focusEnemy: null };
    this.titleOpen = !film; this.helpOpen = false; this.confirmOpen = false; this.endOpen = false;
    this.hoverCard = null; this.mouseIn = false; this.mx = 0; this.my = 0;
    this.toasts = []; this.refs = {};
    this._kb = new Float32Array(32); this._kbT = new Int32Array(32).fill(-1);
    this._errs = {};
    this._helpPaused = false;
    document.body.classList.toggle('film', this.film);
    this._build();
    this._bind();
    this.setGame(game);
    if (this.titleOpen) { T(this.refs.seedl, 'Seed ' + game.seed); requestAnimationFrame(() => this.refs.title.classList.add('show')); }
    if (!film) { try { if (localStorage.getItem('lastreef.muted') === '1') this._setMuted(true); } catch (e) { /* ignore */ } }
    if (typeof window !== 'undefined') window.__tdui = this;   // debugging / test hook
    this._ups = [this._updState, this._updHover, this._updTop, this._updPalette, this._updPanels, this._updToasts, this._updDanger, this._updBoss, this._updTip, this._updBanner, this._updWatch];
  }

  // ------------------------------------------------------------------ game lifecycle
  setGame(game) {
    this.game = game;
    const st = this.state;
    st.selected = null; st.placing = null; st.hoverSpot = -1; st.hoverTower = null; st.focusEnemy = null;
    if (!this.film) { st.paused = true; st.speed = 1; this.helpOpen = false; this.confirmOpen = false; this._helpPaused = false; this._confPaused = false; if (this.refs.help) { this.refs.help.classList.remove('show'); this.refs.confirm.classList.remove('show'); } }
    this.hoverCard = null; this._ctxMode = null;
    this._lives = game.lives; this._gLast = game.gold; this.dGold = game.gold; this._gAcc = 0; this._gSpend = 0; this._gPopT = 0; this._gSpT = 0;
    this._kbT.fill(-1); this._kb.fill(0);
    this._lastRec = null; this._lkLen = -1; this._sumKey = null; this._lkRenderedT = game.leakLog.length ? game.leakLog[game.leakLog.length - 1].t : 0;
    this.waveSum = null; this.waveBounty = 0; this._cleared = {}; this._warned = {};
    this._cardKey = this._inspKey = this._wkey = null; this._sellArm = null;
    this._endAt = null; this.endOpen = false; this._leakT = null; this._netT = -99; this._undoNagT = -99;
    if (this.refs.end) { this.refs.end.classList.remove('show'); this.refs.endCard.className = 'ov-card'; }
    if (this.refs.toasts) for (const t of this.toasts.slice()) this._rmToast(t, true);
    this._hpT = 0;
    if (this.refs.goldPops) { this.refs.goldPops.innerHTML = ''; this.refs.livesPops.innerHTML = ''; }
  }

  // ------------------------------------------------------------------ DOM
  _build() {
    const root = this.root; root.innerHTML = '';
    const bossWaves = [];
    for (let n = 1; n <= CFG.totalWaves; n++) if (WAVES[n] && WAVES[n].some((g) => ENEMIES[g.type] && ENEMIES[g.type].boss)) bossWaves.push(n);
    const ticks = bossWaves.map((n) => `<i class="tk" style="left:${(n / CFG.totalWaves) * 100}%" title="Boss wave ${n}"></i>`).join('');
    const logo = '<svg viewBox="0 0 32 32" class="logo-ic"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff8f7a"/><stop offset="1" stop-color="#ff4f87"/></linearGradient></defs><path d="M16 29S3 21 3 11.5C3 7 6.2 4.5 9.6 4.5c2.6 0 4.7 1.4 6.4 4 1.7-2.6 3.8-4 6.4-4C25.800 4.500 29 7 29 11.500 29 21 16 29 16 29z" fill="url(#lg)"/><path d="M11 12c1.5-2 3-2.500 5-1M20 9v6M17 14l3 3M23 14l-3 3" stroke="#fff" stroke-opacity=".8" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>';
    const speeds = `<button class="sp pause" data-speed="0" title="Pause / resume (Space)">${SVG.pause}</button>` + SPEEDS.map((s) => `<button class="sp" data-speed="${s}" title="${s}× speed">${s}×</button>`).join('');
    const cards = TOWER_ORDER.map((id) => {
      const D = TOWERS[id];
      return `<button class="card" data-id="${id}" style="--tc:${D.color}" data-r="card_${id}">
        <span class="c-key">${D.key}</span><span class="c-icon" data-r="cicon_${id}"></span>
        <span class="c-txt"><b class="c-name"><span class="full">${esc(D.name)}</span><span class="short">${esc(D.short)}</span></b>
        <span class="c-cost"><span class="coin">${SVG.coin}</span><b>${D.cost}</b></span>
        <span class="c-need" data-r="need_${id}"></span><span class="c-role">${esc(D.role)}</span></span></button>`;
    }).join('');
    const keyRows = KEYS.map(([k, d]) => `<div class="kr"><kbd>${esc(k)}</kbd><span>${esc(d)}</span></div>`).join('');
    const keyShort = [['1–8', 'build'], ['Space', 'pause'], ['Z', 'undo'], ['U A B', 'upgrade'], ['S', 'sell'], ['T', 'target'], ['N', 'call wave'], ['F', 'speed'], ['R', 'ranges'], ['H', 'help']]
      .map(([k, d]) => `<span class="ks"><kbd>${k}</kbd>${d}</span>`).join('');

    root.innerHTML = `
    <header class="topbar glass" data-r="topbar">
      <div class="brand">${logo}<span class="brand-t">LAST REEF</span></div>
      <div class="stat lives" data-r="livesBox" title="Lives: the Coral Heart. Every leak costs lives.">
        <span class="si">${SVG.heart}</span><span class="sv"><b data-r="livesN">25</b><i data-r="livesMax">/25</i></span><span class="pops" data-r="livesPops"></span></div>
      <div class="stat gold" data-r="goldBox" title="Gold. Kills and waves pay it.">
        <span class="si">${SVG.coin}</span><span class="sv"><b data-r="goldN">250</b></span><span class="pops" data-r="goldPops"></span></div>
      <div class="wavebox" data-r="waveBox">
        <div class="wb-row"><span class="wb-l">WAVE</span><b data-r="waveN">0</b><i>/${CFG.totalWaves}</i><span class="wb-cd" data-r="cdText"></span></div>
        <div class="wb-bar"><span class="wb-prog" data-r="wprog"></span>${ticks}</div>
        <div class="wb-cdbar"><span data-r="cdfill"></span></div>
      </div>
      <button class="callbtn" data-r="callBtn" title="Start the next wave now (N)"><span>Call early</span><kbd>N</kbd></button>
      <div class="grow"></div>
      <div class="speeds" data-r="speeds">${speeds}</div>
      <button class="tbtn undo" data-r="undoBtn" title="Undo (Z). Works while paused."><span class="ico">${SVG.undo}</span><span class="lbl">Undo</span><b class="cnt" data-r="undoN"></b><kbd>Z</kbd></button>
      <button class="tbtn icon" data-r="muteBtn" title="Mute (M)">${SVG.sound}</button>
      <button class="tbtn icon" data-r="helpBtn" title="Help (H or ?)">${SVG.help}</button>
      <button class="tbtn icon" data-r="restartBtn" title="Restart (Shift+R)">${SVG.restart}</button>
    </header>

    <aside class="side" data-r="side">
      <section class="panel ctx" data-r="ctx">
        <div class="ctx-hint" data-r="ctxHint">
          <div class="pt">Build</div>
          <p class="hint-main">Pick a tower below, click a pad.</p>
          <p class="hint-sub">Click a tower to inspect and upgrade it. <kbd>Shift</kbd>+click keeps placing; right-click cancels.</p>
          <div class="ks-row">${keyShort}</div>
        </div>
        <div class="ctx-card hide" data-r="ctxCard"></div>
        <div class="ctx-insp hide" data-r="inspector"></div>
      </section>
      <section class="panel wave" data-r="wavePanel">
        <header class="ph"><span class="pt">Next wave</span><b class="wn" data-r="wn">1</b><span class="bosschip" data-r="wboss">${SVG.skull}BOSS</span><span class="wcd" data-r="wcd"></span></header>
        <div class="wbody" data-r="wbody"></div>
        <div class="wfield" data-r="wfield"></div>
      </section>
      <section class="panel leaks" data-r="leaksPanel">
        <header class="ph"><span class="pt">Why it leaked</span><span class="lsum" data-r="lsum"></span></header>
        <div class="lwave" data-r="lwave"></div>
        <div class="lbody" data-r="lbody"></div>
      </section>
    </aside>

    <footer class="palette glass" data-r="palette">${cards}</footer>

    <div class="danger" data-r="danger"></div>
    <div class="toasts" data-r="toasts"></div>
    <div class="banner" data-r="banner"><div class="bn-big" data-r="bnBig">PAUSED</div><div class="bn-sub" data-r="bnSub"></div></div>
    <div class="tip" data-r="tip"></div>
    <div class="paused-frame" data-r="pframe"></div>

    <div class="overlay title" data-r="title"><div class="ov-card">
      <div class="logo-big">LAST REEF</div>
      <div class="tagline">Defend the Coral Heart. Thirty waves of the Spill are coming.</div>
      <ul class="pitch">
        <li><b>The Spill.</b> Oil, microbeads, drifting plastic, ghost nets and a rogue trawler ride the current toward the reef’s heart. One map. 30 waves. 25 lives.</li>
        <li><b>Reef animals.</b> Eight towers with a fork of upgrades each. The wave preview says what is coming: counter it, or watch the leak log explain why you didn’t.</li>
        <li><b>Pause and build.</b> Hit <kbd>Space</kbd> any time to freeze the reef. Build, upgrade and sell freely, undo with <kbd>Z</kbd> (until you resume), then <kbd>Space</kbd> again. Speeds: <kbd>F</kbd> 1× 2× 3× 5×.</li>
      </ul>
      <div class="ov-btns"><button class="btn primary" data-act="start">Start <kbd>Space</kbd></button><button class="btn" data-act="plan">Plan first (stay paused)</button></div>
      <div class="keys-grid">${keyRows}</div>
      <div class="seed" data-r="seedl"></div>
    </div></div>

    <div class="overlay help" data-r="help"><div class="ov-card">
      <div class="ov-h">Controls &amp; tips <button class="x" data-act="closehelp">✕</button></div>
      <div class="keys-grid">${keyRows}</div>
      <ul class="tips">${TIPS.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      <div class="ov-btns"><button class="btn primary" data-act="closehelp">Back to the reef <kbd>Esc</kbd></button></div>
    </div></div>

    <div class="overlay confirm" data-r="confirm"><div class="ov-card sm">
      <div class="ov-h">Restart the run?</div><p>Your current reef will be lost.</p>
      <div class="ov-btns"><button class="btn danger" data-act="confirm-yes">Restart <kbd>Enter</kbd></button><button class="btn" data-act="confirm-no">Keep playing <kbd>Esc</kbd></button></div>
    </div></div>

    <div class="overlay end" data-r="end"><div class="ov-card" data-r="endCard"></div></div>`;
    this.refs = refsOf(root);
    // tower icons on the palette cards
    for (const id of TOWER_ORDER) this.refs['cicon_' + id].appendChild(towerIcon(id, 46));
    // wave progress ticks need layout once
    T(this.refs.seedl, '');
  }

  _bind() {
    const R = this.refs, canvas = this.renderer.canvas || document.getElementById('game');
    // keep keyboard focus off buttons (so Space never double-fires)
    this.root.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    this.root.addEventListener('click', (e) => this._onClick(e));
    // palette hover -> sidebar detail
    R.palette.addEventListener('pointerover', (e) => { const c = e.target.closest('.card'); this.hoverCard = c ? c.dataset.id : null; });
    R.palette.addEventListener('pointerleave', () => { this.hoverCard = null; });
    R.inspector.addEventListener('click', (e) => onInspectorClick(this, e));
    if (this.film) return;
    canvas.addEventListener('pointermove', (e) => { this.mx = e.clientX; this.my = e.clientY; this.mouseIn = true; });
    canvas.addEventListener('pointerleave', () => { this.mouseIn = false; });
    canvas.addEventListener('pointerdown', (e) => { this.mx = e.clientX; this.my = e.clientY; this.mouseIn = true; });
    canvas.addEventListener('click', (e) => this._canvasClick(e));
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); this.cancel(); });
    addEventListener('keydown', (e) => this._onKey(e));
    addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Tab') e.preventDefault(); });
    addEventListener('blur', () => { this.mouseIn = false; });
  }

  // ------------------------------------------------------------------ helpers
  _snd(n) { try { if (this.sfx && this.sfx.ui) this.sfx.ui(n); } catch (e) { /* ignore */ } }
  _fail(name, e) { if (!this._errs[name]) { this._errs[name] = 1; console.error('[ui] ' + name, e); } }
  get layout() { return this.renderer.layout || computeLayout(innerWidth, innerHeight); }
  get live() { return this.game.phase === 'play'; }

  _noteKill(g, bounty) {
    const s = Math.floor(g.t), i = s & 31;
    if (this._kbT[i] !== s) { this._kbT[i] = s; this._kb[i] = 0; }
    this._kb[i] += bounty;
  }
  _killRate(g) {
    const t = Math.floor(g.t); let sum = 0;
    for (let i = 0; i < 32; i++) { const s = this._kbT[i]; if (s > t - 16 && s <= t) sum += this._kb[i]; }
    return sum / Math.min(16, Math.max(6, g.t));
  }
  // Gold ETA: a deterministic projection ("if you keep killing everything"): bounty still on the field / in the spawn queue,
  // then for every future wave its start bonus (+ clam pay) and its kill bounty. Piecewise-linear cumulative curve, cached per tick.
  _etaModel(g) {
    const segs = [];   // [t0, t1, amount]
    const armed = g.towers.some((t) => I.dealsDamage(t));
    const kf = armed ? 0.9 : 0;
    let live = 0;
    for (const e of g.enemies) if (!e.dead) live += e.bounty || 0;
    if (live > 0 && kf) segs.push([0, 10, live * kf]);
    const q = g.spawnQ || [];
    if (g.spawnHead < q.length && kf) {
      let sum = 0;
      for (let i = g.spawnHead; i < q.length; i++) { const d = ENEMIES[q[i].type]; sum += Math.max(1, Math.round(d.bounty * bountyScale(q[i].wave))); }
      segs.push([Math.max(0, q[g.spawnHead].at - g.t) + 6, Math.max(0, q[q.length - 1].at - g.t) + 16, sum * kf]);
    }
    if (g.phase === 'play' && g.wave < CFG.totalWaves) {
      let T = Math.max(0, g.nextWaveT);
      for (let n = g.wave + 1; n <= CFG.totalWaves && T < 700; n++) {
        const bonus = n === 1 ? 0 : I.waveBonusEstimate(g, n);
        if (bonus > 0) segs.push([T, T + 0.001, bonus]);
        if (kf) segs.push([T + 8, T + 8 + 22, I.waveBounty(n) * kf]);
        T += g.waveGap ? g.waveGap(n) : CFG.waveInterval;
      }
    }
    const ts = [0];
    for (const sg of segs) { ts.push(sg[0], sg[1]); }
    ts.sort((a, b) => a - b);
    const F = (t) => { let v = 0; for (const [a, b, m] of segs) v += t >= b ? m : t <= a ? 0 : m * (t - a) / (b - a); return v; };
    const cum = ts.map(F);
    return (need) => {
      for (let i = 1; i < ts.length; i++) {
        if (cum[i] >= need) {
          const c0 = cum[i - 1], c1 = cum[i];
          return c1 > c0 ? ts[i - 1] + (ts[i] - ts[i - 1]) * (need - c0) / (c1 - c0) : ts[i];
        }
      }
      return Infinity;
    };
  }
  _eta(g, need) {
    if (need <= 0) return 0;
    const f = this._etaF;
    if (!f || f.tick !== g.tick || f.g !== g || f.tw !== g.towers.length) this._etaF = { g, tick: g.tick, tw: g.towers.length, fn: this._etaModel(g) };
    return this._etaF.fn(need);
  }
  etaStr(g, need) {
    const e = this._eta(g, need);
    if (!isFinite(e) || e > 420) return '';
    if (e > 99) return '~' + Math.round(e / 60) + 'm';
    return '~' + Math.max(1, Math.ceil(e)) + 's';
  }

  toast(kind, title, sub = '', ttl = 3600, key = null) {
    const now = performance.now();
    if (key) {
      const ex = this.toasts.find((t) => t.key === key && !t.dying);
      if (ex) {
        ex.exp = now + ttl; if (key[0] !== '!') ex.n++;
        ex.node.querySelector('.tt-t').innerHTML = title + (ex.n > 1 ? ` <i class="x2">×${ex.n}</i>` : '');
        ex.node.querySelector('.tt-s').innerHTML = sub;
        ex.node.className = 'toast k-' + kind; void ex.node.offsetWidth; ex.node.classList.add('bump'); ex.kind = kind;
        return ex;
      }
    }
    const node = el('div', 'toast k-' + kind, `<div class="tt-bar"></div><div class="tt-b"><div class="tt-t">${title}</div><div class="tt-s">${sub}</div></div>`);
    this.refs.toasts.appendChild(node);
    const rec = { node, exp: now + ttl, key, n: 1, kind };
    this.toasts.push(rec);
    while (this.toasts.filter((t) => !t.dying).length > 4) this._rmToast(this.toasts.find((t) => !t.dying));
    return rec;
  }
  _rmToast(rec, instant) {
    if (!rec || rec.dying) return;
    rec.dying = true;
    const done = () => { rec.node.remove(); const i = this.toasts.indexOf(rec); if (i >= 0) this.toasts.splice(i, 1); };
    if (instant) done(); else { rec.node.classList.add('out'); setTimeout(done, 380); }
  }
  _noGold(need, name, key = '!nogold') {
    this.toast('error', 'Not enough gold', `Need <b>${Math.ceil(need)} more</b> for ${esc(name)}${this.etaStr(this.game, need) ? ' · affordable in ' + this.etaStr(this.game, need) : ''}`, 2600, key);
    this._snd('error');
    this._flash(this.refs.goldBox, 'shake');
  }
  _flash(node, cls, ms = 600) { if (!node) return; node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); clearTimeout(node['_f' + cls]); node['_f' + cls] = setTimeout(() => node.classList.remove(cls), ms); }

  // ------------------------------------------------------------------ actions
  setPaused(p, quiet) {
    if (this.state.paused === p) return;
    this.state.paused = p;
    if (!quiet) this._snd(p ? 'pause' : 'resume');
  }
  togglePause() {
    if (this.endOpen) return;
    if (this.titleOpen) return this.startGame(true);
    if (!this.live) return;
    this.setPaused(!this.state.paused);
  }
  startGame(run) {
    this.titleOpen = false; this.refs.title.classList.remove('show');
    this.state.paused = !run; this._snd(run ? 'resume' : 'click');
  }
  setSpeed(s, resume = true) {
    this.state.speed = s;
    if (resume && this.state.paused && !this.titleOpen && !this.helpOpen && this.live) this.setPaused(false);
    this._snd('click');
  }
  stepSpeed(dir, wrap) {
    let i = SPEEDS.indexOf(this.state.speed); if (i < 0) i = 0;
    i += dir;
    if (wrap) i = (i + SPEEDS.length) % SPEEDS.length; else i = Math.max(0, Math.min(SPEEDS.length - 1, i));
    this.state.speed = SPEEDS[i]; this._snd('click');
  }
  arm(id) {
    if (!TOWERS[id] || !this.live) return;
    const st = this.state;
    if (st.placing === id) { st.placing = null; this._snd('click'); return; }
    st.placing = id; st.selected = null; this._snd('select');
    const need = TOWERS[id].cost - this.game.gold;
    if (need > 0) this.toast('warn', `${esc(TOWERS[id].name)} costs ${TOWERS[id].cost}`, `You need <b>${Math.ceil(need)} more</b> gold${this.etaStr(this.game, need) ? ' · affordable in ' + this.etaStr(this.game, need) : ''}`, 2200, '!nogold');
  }
  cancel() {
    const st = this.state;
    if (st.placing) { st.placing = null; this._snd('click'); }
    else if (st.selected) { st.selected = null; this._snd('click'); }
  }
  deselect() { this.state.selected = null; this._snd('click'); }
  select(t) { this.state.selected = t; this.state.placing = null; this._snd('select'); }
  cycleTower(dir) {
    const g = this.game, ts = g.towers.slice().sort((a, b) => a.uid - b.uid);
    if (!ts.length) { this.toast('info', 'No towers yet', 'Build one first: press 1–8, then click a pad.', 2200, 'notw'); return; }
    let i = ts.indexOf(this.state.selected);
    i = i < 0 ? (dir > 0 ? 0 : ts.length - 1) : (i + dir + ts.length) % ts.length;
    this.select(ts[i]);
  }
  cycleMode(dir) {
    const t = this.state.selected; if (!t) return;
    if (t.type === 'lantern' || t.type === 'clam' || t.type === 'jelly' || (t.type === 'urchin' && !t.s.volley)) { this.toast('info', 'No targeting choice', `${esc(TOWERS[t.type].name)} doesn't pick targets.`, 1800, 'nomode'); return; }
    this.game.cycleMode(t, dir); this._snd('click');
  }
  tryBuild(spot, keep) {
    const g = this.game, st = this.state, id = st.placing;
    if (!id || !this.live) return false;
    if (!g.spotFree(spot)) { const t = g.spotTower[spot]; if (t) this.select(t); return false; }
    const D = TOWERS[id];
    if (g.gold + 1e-9 < D.cost) { this._noGold(D.cost - g.gold, D.name); return false; }
    const t = g.build(id, spot);
    if (!t) { this._snd('error'); return false; }
    if (!keep) { st.placing = null; st.selected = t; }
    return true;
  }
  upgradeSelected(code) {
    const g = this.game, t = this.state.selected;
    if (!t || !this.live) return;
    const ch = g.upgradeInfo(t);
    if (!ch.length) { this.toast('info', 'Fully evolved', `${esc(TOWERS[t.type].name)} has no upgrades left.`, 2000, 'maxed'); return; }
    let pick = null;
    if (code) pick = ch.find((c) => c.code === code);
    else if (ch.length === 1) pick = ch[0];
    else { this.toast('info', 'Choose a path', 'Press <kbd>A</kbd> or <kbd>B</kbd> (or click one). The choice is permanent.', 2600, 'fork'); this._snd('error'); return; }
    if (!pick) return;
    if (g.gold + 1e-9 < pick.cost) { this._noGold(pick.cost - g.gold, pick.name, '!nogold'); return; }
    g.upgrade(t, pick.code.length === 2 ? pick.code[1] : 'a');
    this._inspKey = null;
  }
  sellSelected() {
    const g = this.game, t = this.state.selected, now = performance.now();
    if (!t || !this.live) return;
    const v = g.sellValue(t);
    if (this._sellArm && this._sellArm.uid === t.uid && now < this._sellArm.until) {
      g.sell(t); this._sellArm = null; this.state.selected = null;
      this.toast('info', `Sold ${esc(TOWERS[t.type].name)}`, `+${v} gold${this.state.paused ? ' · <kbd>Z</kbd> undoes it' : ''}`, 2400, '!sell');
    } else {
      this._sellArm = { uid: t.uid, until: now + 2500 }; this._snd('click');
      this.toast('warn', `Sell ${esc(TOWERS[t.type].name)} for ${v}?`, 'Press <kbd>S</kbd> again (or click the button) within 2s to confirm.', 2300, '!sellc');
    }
  }
  undo() {
    const g = this.game, st = this.state;
    if (!this.live) return;
    if (!st.paused) {
      this.toast('info', 'Undo works while paused', 'Press <kbd>Space</kbd> to pause, build or change things, then <kbd>Z</kbd> undoes them one by one.', 3200, 'undo-info');
      this._snd('error'); return;
    }
    if (!g.canUndo()) {
      this.toast('info', 'Nothing to undo', 'Undo covers builds, upgrades and sells made since you paused.', 2400, 'undo-none');
      this._snd('error'); return;
    }
    const a = g.undoStack[g.undoStack.length - 1];
    let label = '';
    const tw = a.k === 'sell' ? a.t : g.towers.find((x) => x.uid === a.uid);
    const tn = tw ? TOWERS[tw.type].name : 'tower';
    if (a.k === 'build') label = `built ${tn}`;
    else if (a.k === 'upgrade') { const c = tw && tw.ups[tw.ups.length - 1]; label = `upgraded ${tn}${c ? ' (' + TOWERS[tw.type].upgrades[c].name + ')' : ''}`; }
    else label = `sold ${tn}`;
    if (g.undo()) {
      if (st.selected && st.selected.dead) st.selected = null;
      this._inspKey = null;
      this.toast('info', 'Undid: ' + esc(label), g.canUndo() ? `${g.undoStack.length} more to undo` : 'Back to where you paused.', 2400, '!undo');
    }
  }
  callEarly() {
    const g = this.game;
    if (!this.live || g.wave >= CFG.totalWaves) return;
    g.callNextWave();
    if (this.state.paused && !this.titleOpen) this.setPaused(false, true);
    this._snd('click');
  }
  toggleRanges() { this.state.showRanges = !this.state.showRanges; this._snd('click'); }
  _setMuted(m) {
    try { if (this.sfx && this.sfx.setMuted) this.sfx.setMuted(m); } catch (e) { /* ignore */ }
    this._muted = m;
    try { if (!this.film) localStorage.setItem('lastreef.muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
  }
  toggleMute() { const m = !(this.sfx && this.sfx.muted); this._setMuted(m); if (!m) this._snd('click'); }
  openHelp(open) {
    if (this.helpOpen === open) return;
    this.helpOpen = open; this.refs.help.classList.toggle('show', open);
    const st = this.state;
    if (open && !st.paused && !this.titleOpen && this.live) { st.paused = true; this._helpPaused = true; }
    else if (!open && this._helpPaused) { this._helpPaused = false; if (!this.titleOpen) st.paused = false; }
    this._snd('click');
  }
  askRestart() {
    const g = this.game;
    if (this.endOpen || g.phase !== 'play' || (g.t < 2 && !g.towers.length)) return this.restart(false);
    this.confirmOpen = true; this.refs.confirm.classList.add('show');
    if (!this.state.paused) { this.state.paused = true; this._confPaused = true; }
  }
  closeConfirm(yes) {
    this.confirmOpen = false; this.refs.confirm.classList.remove('show');
    if (yes) { this._confPaused = false; return this.restart(false); }
    if (this._confPaused) { this._confPaused = false; this.state.paused = false; }
  }
  restart(same) { this._snd('click'); this.newGame(same ? this.game.seed : undefined); }

  // ------------------------------------------------------------------ input
  _onClick(e) {
    const b = e.target.closest('button'); if (!b || this.film) return;
    const R = this.refs;
    if (b.classList.contains('card')) { this.hoverCard = b.dataset.id; this.arm(b.dataset.id); return; }
    if (b.dataset.speed != null) {
      const s = +b.dataset.speed;
      if (s === 0) this.togglePause(); else this.setSpeed(s);
      return;
    }
    if (b === R.undoBtn) return this.undo();
    if (b === R.muteBtn) return this.toggleMute();
    if (b === R.helpBtn) return this.openHelp(!this.helpOpen);
    if (b === R.restartBtn) return this.askRestart();
    if (b === R.callBtn) return this.callEarly();
    switch (b.dataset.act) {
      case 'start': return this.startGame(true);
      case 'plan': return this.startGame(false);
      case 'closehelp': return this.openHelp(false);
      case 'confirm-yes': return this.closeConfirm(true);
      case 'confirm-no': return this.closeConfirm(false);
      case 'again': return this.restart(false);
      case 'same': return this.restart(true);
    }
  }

  _canvasClick(e) {
    if (this.film || this.titleOpen || this.helpOpen || this.confirmOpen || this.endOpen) return;
    const g = this.game, st = this.state;
    this.mx = e.clientX; this.my = e.clientY;
    const spot = this._spotAt(e.clientX, e.clientY);
    if (st.placing) {
      if (spot < 0) return;
      this.tryBuild(spot, e.shiftKey);
      return;
    }
    if (spot >= 0 && g.spotTower[spot]) { this.select(g.spotTower[spot]); return; }
    if (st.selected) { st.selected = null; this._snd('click'); }
  }
  _spotAt(cx, cy) {
    const [wx, wy] = toWorld(this.layout, cx, cy);
    let best = -1, bd = 34 * 34;
    for (const sp of MAP.spots) { const d = (sp.x - wx) ** 2 + (sp.y - wy) ** 2; if (d <= bd) { bd = d; best = sp.id; } }
    return best;
  }

  _onKey(e) {
    if (this.film || e.defaultPrevented) return;
    const k = e.key; if (!k) return;
    const kl = k.length === 1 ? k.toLowerCase() : k;
    if (e.ctrlKey || e.metaKey) { if (kl === 'z') { e.preventDefault(); if (!e.repeat) this.undo(); } return; }
    if (e.altKey) return;
    const code = e.code || '';
    const eat = () => e.preventDefault();
    if (this.confirmOpen) { eat(); if (k === 'Enter') this.closeConfirm(true); else if (k === 'Escape' || kl === 'n') this.closeConfirm(false); return; }
    if (this.titleOpen) {
      if (k === ' ' || k === 'Enter') { eat(); if (!e.repeat) this.startGame(true); }
      else if (kl === 'h' || k === '?') { eat(); this.openHelp(true); }
      else if (kl === 'm') { eat(); this.toggleMute(); }
      return;
    }
    if (this.helpOpen) { if (k === 'Escape' || kl === 'h' || k === '?' || k === 'Enter' || k === ' ') { eat(); this.openHelp(false); } return; }
    if (this.endOpen) {
      if (kl === 'r' || k === 'Enter') { eat(); this.restart(e.shiftKey && kl === 'r'); }
      else if (kl === 'h' || k === '?') { eat(); this.openHelp(true); }
      else if (kl === 'm') this.toggleMute();
      return;
    }
    if (e.repeat) { eat(); return; }
    // digits arm towers
    const dm = /^(?:Digit|Numpad)([1-8])$/.exec(code) || (/^[1-8]$/.test(k) ? [0, k] : null);
    if (dm) { eat(); this.arm(TOWER_ORDER[+dm[1] - 1]); return; }
    switch (true) {
      case k === ' ': eat(); this.togglePause(); return;
      case k === 'Escape': eat(); this.cancel(); return;
      case kl === 'p': eat(); this.togglePause(); return;
      case kl === 'z': eat(); this.undo(); return;
      case kl === 'u': eat(); this.upgradeSelected(null); return;
      case kl === 'a': eat(); this._upgradeKey(0); return;
      case kl === 'b': eat(); this._upgradeKey(1); return;
      case kl === 's' || k === 'Delete' || k === 'Backspace': eat(); this.sellSelected(); return;
      case kl === 't': eat(); this.cycleMode(e.shiftKey ? -1 : 1); return;
      case k === 'Tab': eat(); this.cycleTower(e.shiftKey ? -1 : 1); return;
      case kl === 'f' || k === '.': eat(); this.stepSpeed(1, true); return;
      case k === ',': eat(); this.stepSpeed(-1, false); return;
      case k === ']': eat(); this.stepSpeed(1, false); return;
      case k === '[': eat(); this.stepSpeed(-1, false); return;
      case kl === 'n': eat(); this.callEarly(); return;
      case kl === 'r': eat(); if (e.shiftKey) this.askRestart(); else this.toggleRanges(); return;
      case kl === 'm': eat(); this.toggleMute(); return;
      case kl === 'h' || k === '?': eat(); this.openHelp(true); return;
    }
  }
  _upgradeKey(i) {
    const t = this.state.selected;
    if (!t) { this.toast('info', 'Select a tower first', 'Click a tower (or press Tab) and then A / B / U to upgrade it.', 2200, 'nosel'); return; }
    const ch = this.game.upgradeInfo(t);
    if (ch.length === 2) this.upgradeSelected(ch[i].code);
    else if (i === 0) this.upgradeSelected(null);
  }

  // ------------------------------------------------------------------ sim events
  onEvents(evs, game) {
    if (!evs || !evs.length) return;
    let leaks = null;
    for (let i = 0; i < evs.length; i++) {
      const ev = evs[i];
      switch (ev.k) {
        case 'kill': this._noteKill(game, ev.bounty || 0); this.waveBounty += ev.bounty || 0; if (ev.boss) this.toast('good', 'Boss down!', esc((ENEMIES[ev.type] || {}).name || 'Boss') + ` pays ${ev.bounty} gold`, 4200, 'bossdown'); break;
        case 'leak': (leaks || (leaks = [])).push(ev); break;
        case 'wave': this._onWave(game, ev); break;
        case 'net': this._onNet(game, ev); break;
        case 'win': case 'lose': this._endAt = this._endAt || performance.now() + (ev.k === 'lose' ? 1500 : 900); break;
      }
    }
    if (leaks) this._onLeaks(leaks);
  }
  _onWave(game, ev) {
    const n = ev.n, sm = waveSummary(n);
    const list = sm.map((s) => `${esc(ENEMIES[s.type].name)} ×${s.count}`).join(' · ');
    const boss = sm.some((s) => ENEMIES[s.type].boss);
    if (n > 1 && !this._cleared[n - 1]) {   // previous wave still on the field when this one starts: summarize its leaks now
      let lost = 0; for (const r of game.leakLog) if (r.wave === n - 1) lost += r.cost;
      if (lost) this.waveSum = { wave: n - 1, lost, open: true };
    }
    this.waveBounty = 0; this._cleared[n] = false;
    this.toast(boss ? 'boss' : 'wave', `Wave ${n}${n >= CFG.totalWaves ? ' · FINAL' : ''}`, list + (ev.income > 0 ? ` · <span class="inc">+${Math.round(ev.income)} gold</span>` : ''), boss ? 5200 : 4200, '!wave');
    if (boss) {
      const b = sm.find((s) => ENEMIES[s.type].boss);
      this.toast('boss', `${esc(ENEMIES[b.type].name).toUpperCase()} approaching`, esc(ENEMIES[b.type].blurb.replace(/^(FINAL )?BOSS\.\s*/, '')), 5600, 'boss');
    }
  }
  _onLeaks(leaks) {
    const now = performance.now();
    let a = this._leakT;
    if (!a || now - a.t0 > 2200 || a.rec.dying) a = this._leakT = { t0: now, cost: 0, names: new Map(), reason: '', rcost: 0, rec: null };
    for (const l of leaks) {
      a.cost += l.cost; a.names.set(l.type, (a.names.get(l.type) || 0) + 1);
      if (l.cost >= a.rcost && l.reasons && l.reasons[0]) { a.rcost = l.cost; a.reason = l.reasons[0]; }
    }
    const names = [...a.names.entries()].map(([t, n]) => `${esc(ENEMIES[t] ? ENEMIES[t].name : t)}${n > 1 ? ' ×' + n : ''}`).join(', ');
    const title = `Leak! −${a.cost} ${a.cost === 1 ? 'life' : 'lives'}`;
    const sub = `${names}<br><span class="why">${esc(a.reason)}</span>`;
    if (a.rec && !a.rec.dying) { a.rec.exp = now + 5200; a.rec.node.querySelector('.tt-t').innerHTML = title; a.rec.node.querySelector('.tt-s').innerHTML = sub; a.rec.node.classList.remove('bump'); void a.rec.node.offsetWidth; a.rec.node.classList.add('bump'); }
    else a.rec = this.toast('leak', title, sub, 5200);
  }
  _onNet(game, ev) {
    const now = performance.now();
    if (now - this._netT < 5000) return;
    this._netT = now;
    const t = game.towers.find((x) => x.uid === ev.uid);
    if (t) this.toast('warn', `Entangled: ${esc(TOWERS[t.type].name)}`, 'A net holds it offline for ~4.5s. Kill the net to free it sooner.', 3600, 'net');
  }

  // ------------------------------------------------------------------ per frame
  update(game, dtReal) {
    if (game !== this.game) this.game = game;
    const now = performance.now();
    this._layoutVars();
    for (let i = 0; i < this._ups.length; i++) {
      const fn = this._ups[i];
      try { fn.call(this, game, dtReal, now); } catch (e) { this._fail(fn.name, e); }
    }
  }

  _layoutVars() {
    const L = this.layout;
    if (L.W === this._lw && L.H === this._lh && L.side === this._ls) return;
    this._lw = L.W; this._lh = L.H; this._ls = L.side;
    const s = this.root.style;
    s.setProperty('--top', L.top + 'px'); s.setProperty('--bottom', L.bottom + 'px'); s.setProperty('--side', L.side + 'px');
    this._rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    document.body.classList.toggle('compact', L.W < 1500 || L.H < 860);
    document.body.classList.toggle('tiny', L.W < 1100 || L.H < 660);
  }

  _updState(g) {
    const st = this.state;
    if (st.selected && (st.selected.dead || !g.towers.includes(st.selected))) st.selected = null;
    if (st.placing && !TOWERS[st.placing]) st.placing = null;
    if (g.phase !== 'play' && st.placing) st.placing = null;
    if (this.film) { C(document.body, 'film', true); return; }
    const cur = st.placing ? 'crosshair' : st.hoverTower ? 'pointer' : '';
    if (cur !== this._cur) { this._cur = cur; (this.renderer.canvas || document.getElementById('game')).style.cursor = cur; }
  }

  _updHover(g) {
    const st = this.state;
    if (this.film) return;
    if (!this.mouseIn || this.titleOpen || this.helpOpen || this.confirmOpen || this.endOpen) { st.hoverSpot = -1; st.hoverTower = null; st.focusEnemy = null; return; }
    const [wx, wy] = toWorld(this.layout, this.mx, this.my);
    let best = -1, bd = 34 * 34;
    for (const sp of MAP.spots) { const d = (sp.x - wx) ** 2 + (sp.y - wy) ** 2; if (d <= bd) { bd = d; best = sp.id; } }
    st.hoverSpot = best; st.hoverTower = best >= 0 ? g.spotTower[best] : null;
    let fe = null;
    if (!st.hoverTower && !st.placing) {
      let b2 = 1e12;
      const E = g.enemies;
      for (let i = 0; i < E.length; i++) {
        const e = E[i]; if (e.dead || (e.def.camo && e.revealT <= 0)) continue;
        const rr = e.r + 10, d2 = (e.x - wx) ** 2 + (e.y - wy) ** 2;
        if (d2 <= rr * rr && d2 < b2) { b2 = d2; fe = e; }
      }
    }
    st.focusEnemy = fe;
  }

  _updTop(g, dt, now) {
    const R = this.refs, st = this.state;
    // lives
    const L = Math.max(0, g.lives);
    if (L !== this._lives) {
      if (L < this._lives) { this._flash(R.livesBox, 'hurt', 900); this._pop(R.livesPops, '−' + (this._lives - L), 'down', 1400); }
      else if (L > this._lives) this._pop(R.livesPops, '+' + (L - this._lives), 'up');
      this._lives = L; T(R.livesN, L);
    }
    T(R.livesMax, '/' + g.maxLives);
    C(R.livesBox, 'low', L / g.maxLives <= 0.3);
    // gold (tweened display + pops)
    const gold = g.gold;
    const d = gold - this._gLast; this._gLast = gold;
    if (d > 0) this._gAcc += d; else if (d < 0) this._gSpend -= d;
    if (this._gAcc >= 1 && (now - this._gPopT > 700 || this._gAcc >= 20)) { this._pop(R.goldPops, '+' + Math.floor(this._gAcc), 'up'); this._gAcc = 0; this._gPopT = now; this._flash(R.goldBox, 'gain', 500); }
    if (this._gSpend >= 1 && now - this._gSpT > 160) { this._pop(R.goldPops, '−' + Math.floor(this._gSpend), 'down'); this._gSpend = 0; this._gSpT = now; }
    this.dGold += (gold - this.dGold) * Math.min(1, dt * 12);
    if (Math.abs(gold - this.dGold) < 0.6) this.dGold = gold;
    T(R.goldN, num(this.dGold));
    // wave
    T(R.waveN, g.wave);
    S(R.wprog, 'width', (g.wave / CFG.totalWaves) * 100 + '%');
    let cd, frac = 0;
    if (g.phase === 'won') cd = 'Victory';
    else if (g.phase === 'lost') cd = 'Defeated';
    else if (g.wave >= CFG.totalWaves) cd = 'Final wave on the field';
    else {
      const s = Math.ceil(Math.max(0, g.nextWaveT));
      cd = g.wave === 0 ? `First wave in ${s}s` : `Next wave in ${s}s`;
      const gap = g.wave === 0 ? CFG.firstWaveDelay : (g.waveGap ? g.waveGap(g.wave) : CFG.waveInterval);
      frac = Math.max(0, Math.min(1, 1 - g.nextWaveT / gap));
    }
    T(R.cdText, cd);
    S(R.cdfill, 'width', (frac * 100).toFixed(1) + '%');
    const canCall = g.phase === 'play' && g.wave < CFG.totalWaves;
    C(R.callBtn, 'hide', !canCall);
    C(R.waveBox, 'paused', st.paused);
    C(R.waveBox, 'soon', canCall && g.nextWaveT < 5 && g.nextWaveT > 0);
    // speeds
    let near = SPEEDS[0]; for (const sp of SPEEDS) if (Math.abs(sp - st.speed) < Math.abs(near - st.speed)) near = sp;
    const act = (st.paused ? 'p' : 'r') + near;
    if (act !== this._sact) {
      this._sact = act;
      R.speeds.querySelectorAll('.sp').forEach((b) => { const s = +b.dataset.speed; b.classList.toggle('on', s === 0 ? st.paused : (!st.paused && s === near)); b.classList.toggle('sel', s === near && s !== 0); });
      const pb = R.speeds.querySelector('.pause'); pb.innerHTML = st.paused ? SVG.play : SVG.pause;
    }
    // undo
    const n = g.undoStack ? g.undoStack.length : 0, can = g.canUndo() && st.paused && this.live;
    T(R.undoN, can ? n : '');
    C(R.undoBtn, 'off', !can);
    C(R.undoBtn, 'ready', can);
    A(R.undoBtn, 'title', can ? `Undo: ${n} action${n === 1 ? '' : 's'} since you paused (Z)` : st.paused ? 'Nothing to undo yet (Z)' : 'Pause (Space) to build and undo freely (Z)');
    // mute
    const m = !!(this.sfx && this.sfx.muted);
    if (m !== this._mshown) { this._mshown = m; R.muteBtn.innerHTML = m ? SVG.muted : SVG.sound; C(R.muteBtn, 'off', m); }
  }

  _pop(host, text, cls, life = 1200) {
    if (!host) return;
    const n = el('span', 'pop ' + cls, text); host.appendChild(n);
    setTimeout(() => n.remove(), life + 100);
    if (host.children.length > 5) host.firstChild.remove();
  }

  _updPalette(g) {
    const R = this.refs, st = this.state;
    for (let i = 0; i < TOWER_ORDER.length; i++) {
      const id = TOWER_ORDER[i], D = TOWERS[id], card = R['card_' + id];
      const need = D.cost - g.gold, poor = need > 0;
      C(card, 'poor', poor); C(card, 'rich', !poor);
      C(card, 'armed', st.placing === id);
      if (poor) { const e = this.etaStr(g, need); T(R['need_' + id], `need ${Math.ceil(need)} more${e ? ' ' + e : ''}`); }
      else T(R['need_' + id], '');
    }
  }

  _updPanels(g, dt, now) {
    updContext(this, g, now);
    updWave(this, g, now);
    updLeaks(this, g, now);
    // adaptive density: if the sidebar is over-full, drop optional bits step by step (pairs-well-with, long blurbs, then upgrade
    // descriptions) so the upgrade buttons, the wave advice and the leak log all stay visible; bring them back when space frees up.
    if (now - (this._tightT || 0) > 300) {
      this._tightT = now;
      const side = this.refs.side, lp = this.refs.leaksPanel, ctx = this.refs.ctx, wp = this.refs.wavePanel;
      const lvl = this._tl || 0;
      const setLvl = (n) => { this._tl = n; side.classList.toggle('t1', n >= 1); side.classList.toggle('t2', n >= 2); side.classList.toggle('t3', n >= 3); side.classList.toggle('t4', n >= 4); };
      const over = () => side.scrollHeight - side.clientHeight > 3 || ctx.scrollHeight - ctx.clientHeight > 3 || wp.scrollHeight - wp.clientHeight > 3;
      if (over() && lvl < 4) {
        let l = lvl;
        while (over() && l < 4) { l++; setLvl(l); }
      } else if (lvl > 0 && now - (this._tryT || 0) > 1500) {
        // try to give detail back: only when the leak log has room to spare, and revert in the same task if it does not fit (no paint in between)
        const free = lp.offsetHeight - (parseFloat(getComputedStyle(lp).minHeight) || 0);
        if (free > 24) {
          this._tryT = now;
          let l = lvl;
          while (l > 0) { setLvl(l - 1); if (over()) { setLvl(l); break; } l--; }
        }
      }
    }
  }

  _updToasts(g, dt, now) {
    for (const t of this.toasts) if (!t.dying && now > t.exp) this._rmToast(t);
  }

  _updDanger(g) {
    const R = this.refs;
    let cost = 0; const names = new Map();
    const E = g.enemies;
    for (let i = 0; i < E.length; i++) {
      const e = E[i];
      if (e.dead) continue;
      if (e.d / e.route.len >= 0.78) { cost += e.def.leak; names.set(e.type, (names.get(e.type) || 0) + 1); }
    }
    if (!cost || g.phase !== 'play') { C(R.danger, 'on', false); return; }
    const list = [...names.entries()].map(([t, n]) => `${esc(ENEMIES[t].name)}${n > 1 ? ' ×' + n : ''}`).join(' · ');
    H(R.danger, `<span class="d-ic">${SVG.warn}</span><b>Near the Heart: −${cost} ${cost === 1 ? 'life' : 'lives'} at risk</b><span class="d-l">${list}</span>`);
    C(R.danger, 'on', true);
    C(R.danger, 'lethal', cost >= g.lives);
  }

  // The renderer draws boss health bars across the top of the map (world y 12..117): keep toasts and the PAUSED banner below them.
  _updBoss(g) {
    let n = 0;
    const E = g.enemies;
    for (let i = 0; i < E.length && n < 3; i++) if (!E[i].dead && E[i].def.boss) n++;
    const L = this.layout;
    const extra = n ? Math.round(Math.max(0, L.oy + [45, 79, 117][n - 1] * L.scale + 12 - (L.top + 14))) : 0;
    if (extra !== this._bossOff) { this._bossOff = extra; this.root.style.setProperty('--boss', extra + 'px'); }
  }

  _updTip(g, dt, now) {
    const R = this.refs, st = this.state;
    if (this.film || !this.mouseIn || this.titleOpen || this.helpOpen || this.endOpen || this.confirmOpen) { C(R.tip, 'on', false); return; }
    let html = null;
    if (st.placing && st.hoverSpot >= 0 && !st.hoverTower) {
      const D = TOWERS[st.placing], need = D.cost - g.gold;
      html = need > 0
        ? `<b>${esc(D.name)}</b> <span class="bad">need ${Math.ceil(need)} more</span> <span class="eta">${this.etaStr(g, need)}</span>`
        : `<b>${esc(D.name)}</b> · ${D.cost} gold <small>click to place · Shift keeps placing</small>`;
    } else if (st.hoverTower && st.hoverTower !== st.selected && !st.placing) {
      const t = st.hoverTower, a = I.activity(g, t);
      html = `<b>${esc(TOWERS[t.type].name)}</b> <small>${t.level === 0 ? 'base' : 'tier ' + t.level + (t.branch ? t.branch.toUpperCase() : '')}</small><div class="tp-a k-${a.k}">${esc(a.head)}</div><div class="tp-s">${esc(a.sub)}</div>${I.dealsDamage(t) ? `<div class="tp-s">DPS ${num(t.dps)} · kills ${t.kills}</div>` : ''}<small>click to inspect</small>`;
    } else if (st.focusEnemy && !st.placing) {
      const e = st.focusEnemy, def = e.def, tags = enemyTags(def), stt = I.enemyStatus(e);
      const pc = Math.max(0, e.hp / e.maxHp);
      html = `<b style="color:${def.color === '#3a3552' ? '#b9a8e6' : def.color}">${esc(def.name)}</b> <small>${r0(Math.max(0, e.hp))}/${r0(e.maxHp)} HP</small>
        <div class="hpb"><i style="width:${(pc * 100).toFixed(0)}%;background:${pc > 0.6 ? '#6dffb0' : pc > 0.3 ? '#ffb04a' : '#ff5a6e'}"></i></div>
        <div class="tp-tags">${tags.map((x) => `<span class="tag ${I.tagClass(x)}">${esc(x)}</span>`).join('')}</div>
        ${stt.length ? `<div class="tp-s">${esc(stt.join(' · '))}</div>` : ''}<div class="tp-s">Route ${r0((e.d / e.route.len) * 100)}% · leaks for ${def.leak}</div>`;
    }
    if (!html) { C(R.tip, 'on', false); return; }
    H(R.tip, html); C(R.tip, 'on', true);
    const w = R.tip.offsetWidth || 180, h = R.tip.offsetHeight || 60;
    let x = this.mx + 18, y = this.my + 20;
    if (x + w > innerWidth - 8) x = this.mx - w - 14;
    if (y + h > innerHeight - 8) y = this.my - h - 12;
    S(R.tip, 'transform', `translate(${Math.round(x)}px,${Math.round(y)}px)`);
  }

  _updBanner(g) {
    const R = this.refs, st = this.state;
    const show = !this.film && st.paused && !this.titleOpen && !this.helpOpen && !this.confirmOpen && !this.endOpen && g.phase === 'play';
    C(R.banner, 'on', show); C(R.pframe, 'on', show); C(document.body, 'is-paused', show);
    if (!show) return;
    const L = this.layout;
    C(R.banner, 'dim', this.mouseIn && this.my < L.top + (this._bossOff || 0) + 6.4 * (this._rem || 16) && this.mx < L.W - L.side);
    const fresh = g.wave === 0 && g.t === 0;
    T(R.bnBig, fresh ? 'READY' : 'PAUSED');
    const n = g.undoStack ? g.undoStack.length : 0;
    T(R.bnSub, fresh
      ? `Build your opening reef, then press Space. Wave 1 arrives ${CFG.firstWaveDelay}s after you start.`
      : `Build freely · Z to undo${n ? ` (${n})` : ''} · Space to resume`);
  }

  _updWatch(g, dt, now) {
    // wave cleared + boss countdown warning
    if (g.phase === 'play' && g.wave > 0 && !this._cleared[g.wave] && g.enemies.length === 0 && g.spawnQ && g.spawnHead >= g.spawnQ.length && g.t - g.waveStartT > 1.5) {
      this._cleared[g.wave] = true;
      const w = g.wave, lost = g.waveLeaks || 0;
      this.waveSum = { wave: w, lost };
      const nextInc = w < CFG.totalWaves ? I.waveBonusEstimate(g, w + 1) : 0;
      this.toast(lost ? 'warn' : 'good', `Wave ${w} cleared`,
        `${lost ? `<span class="bad">−${lost} ${lost === 1 ? 'life' : 'lives'} leaked</span>` : 'No leaks'} · +${this.waveBounty} gold from kills${nextInc ? ` · next wave pays <span class="inc">+${nextInc}</span>` : ''}`, 4200, '!clear');
    }
    if (g.phase === 'play' && g.wave < CFG.totalWaves && g.nextWaveT > 0 && g.nextWaveT <= 10 && !this._warned[g.wave + 1] && !this.state.paused) {
      const n = g.wave + 1, w = WAVES[n];
      this._warned[n] = true;
      const b = w && w.find((x) => ENEMIES[x.type].boss);
      if (b) this.toast('boss', `Boss wave in ${Math.ceil(g.nextWaveT)}s`, `${esc(ENEMIES[b.type].name)} is coming. Check the wave preview and your coverage.`, 4800, 'bosswarn');
    }
    // end of game
    if (g.phase !== 'play') {
      if (this._endAt == null) this._endAt = now + (g.phase === 'lost' ? 1500 : 900);
      if (!this.endOpen && now >= this._endAt) this._showEnd(g);
    }
  }

  _showEnd(g) {
    this.endOpen = true;
    const won = g.phase === 'won', R = this.refs;
    const reasons = I.worstReasons(g.leakLog, 3), leakers = I.worstLeakers(g.leakLog, 3);
    const lives = Math.max(0, g.lives);
    R.endCard.className = 'ov-card ' + (won ? 'win' : 'lose');
    R.endCard.innerHTML = `
      <div class="end-h">${won ? 'VICTORY' : 'DEFEAT'}</div>
      <div class="end-s">${won ? 'The Coral Heart survives. The reef will bloom again.' : `The Coral Heart has fallen on wave ${g.wave}.`}</div>
      ${this.film ? '' : `<div class="end-stats">
        <div><b>${g.wave}<i>/${CFG.totalWaves}</i></b><span>wave reached</span></div>
        <div><b>${lives}<i>/${g.maxLives}</i></b><span>lives left</span></div>
        <div><b>${num(g.stats.kills)}</b><span>enemies stopped</span></div>
        <div><b>${num(g.stats.earned)}</b><span>gold earned</span></div>
        <div><b>${g.stats.leaks}</b><span>leaks</span></div>
        <div><b>${I.mmss(g.t)}</b><span>game time</span></div>
      </div>
      ${reasons.length ? `<div class="end-why"><div class="pt">${won ? 'Where it got close' : 'What killed the reef'}</div>
        ${reasons.map((r) => `<div class="ew"><span class="ew-n">−${r.lives}</span><span>${esc(r.text)}${r.count > 1 ? ` <i>(${r.count} leaks)</i>` : ''}</span></div>`).join('')}
        ${leakers.length ? `<div class="ew-l">Biggest leakers: ${leakers.map((l) => `${esc(ENEMIES[l.type] ? ENEMIES[l.type].name : l.type)} −${l.lives}`).join(' · ')}</div>` : ''}</div>` : '<div class="end-why"><div class="pt">Flawless</div><div class="ew">Nothing got past your defenses.</div></div>'}
      <div class="ov-btns"><button class="btn primary" data-act="again">Play again <kbd>R</kbd></button><button class="btn" data-act="same">Same seed again <kbd>Shift+R</kbd></button></div>
      <div class="seed">Seed ${g.seed}</div>`}`;
    R.end.classList.add('show');
    R.end.classList.toggle('film', this.film);
  }
}

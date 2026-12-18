import {
  TEAMS, PLAYERS, DIFFICULTIES, STAT_LABELS, RULES, LEAGUE_NAME, GAME_TITLE,
  teamPlayers, teamOverall, playerOverall,
} from './data.js';
import { clamp, formatClockShort } from './utils.js';

const FLAME_SVG = `<svg class="flame-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.6 1.4c.4 3.3 4.5 5.2 4.5 10.2 0 4.2-2.3 8.9-5.4 8.9-2.8 0-5-2.7-5-6 0-1.6.7-3 1.8-4.2.2 1.3.9 2.2 1.8 2.6-.6-3.7.7-7 2.3-11.5zm-.5 10.7c-1 1.4-1.6 2.7-1.6 4 0 1.5.8 2.6 1.9 2.6 1.2 0 2.1-1.4 2.1-3 0-1.2-.8-2.3-2.4-3.6z" fill="currentColor"/></svg>`;

const STAT_TIPS = { speed: 'SPD', sht: 'SHT', tp: '3PT', hnd: 'HND', pwr: 'PWR', def: 'DEF' };

const HOW_TO_HTML = `
<div class="howto-card">
  <div class="howto-head">
    <div>
      <div class="kicker">HYPERCOURT LEAGUE FIELD MANUAL</div>
      <h2>HOW TO PLAY</h2>
    </div>
    <button class="btn btn-ghost" data-action="close-howto">BACK</button>
  </div>
  <div class="howto-grid">
    <div class="howto-col">
      <h3>CONTROLS</h3>
      <table class="ctrl-table">
        <thead><tr><th></th><th>PLAYER 1</th><th>PLAYER 2</th><th>GAMEPAD</th></tr></thead>
        <tbody>
          <tr><td>MOVE</td><td><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></td><td><kbd>&uarr;</kbd><kbd>&larr;</kbd><kbd>&darr;</kbd><kbd>&rarr;</kbd></td><td>LEFT STICK</td></tr>
          <tr><td>SHOOT / BLOCK / REBOUND</td><td><kbd>J</kbd> or <kbd>SPACE</kbd></td><td><kbd>.</kbd></td><td><kbd>A</kbd></td></tr>
          <tr><td>PASS / ALLEY-OOP</td><td><kbd>K</kbd></td><td><kbd>/</kbd></td><td><kbd>B</kbd></td></tr>
          <tr><td>TURBO</td><td><kbd>L</kbd> or <kbd>L-SHIFT</kbd></td><td><kbd>R-SHIFT</kbd></td><td><kbd>RT</kbd> / <kbd>RB</kbd></td></tr>
          <tr><td>STEAL / SHOVE</td><td><kbd>I</kbd></td><td><kbd>,</kbd></td><td><kbd>X</kbd></td></tr>
          <tr><td>PAUSE</td><td colspan="2"><kbd>ESC</kbd> or <kbd>P</kbd> &nbsp;·&nbsp; MUTE <kbd>M</kbd></td><td>START</td></tr>
        </tbody>
      </table>
      <h3>THE RULES</h3>
      <ul class="rules-list">
        <li><b>4 quarters &times; 2:00</b> with a <b>14-second shot clock</b> and a 10-second reset on offensive boards.</li>
        <li><b>No fouls. No free throws. No mercy.</b> Shove all you like.</li>
        <li>Tied after four quarters? <b>60-second overtimes</b> until somebody breaks.</li>
        <li><b>Goaltending counts.</b> Swat a shot on its way down near the rim and the bucket is awarded.</li>
      </ul>
    </div>
    <div class="howto-col">
      <h3>THE MOVES</h3>
      <ul class="moves-list">
        <li><span class="mv">JUMP SHOT</span> Hold <kbd>SHOOT</kbd>. Release when the meter hits the <b class="green-t">GREEN</b>. The live % shows your real make chance, including release, distance, contest and fire.</li>
        <li><span class="mv">LAY-UP</span> Hold <kbd>SHOOT</kbd> in the paint without turbo (outside close-dunk range). Same green release, softer touch.</li>
        <li><span class="mv">DUNKS &times; 8</span> Press <kbd>SHOOT</kbd> close to the rim. <b>Turbo + Shoot</b> extends your takeoff range. Push toward/away from the rim or hold turbo to steer the finish: Tomahawk, Windmill, 360 Cyclone, Reverse Thunder, Two-Hand Hammer, Posterizer, Cradle Rocker, Alley-Oop Sky Slam.</li>
        <li><span class="mv">ALLEY-OOP</span> As the ballhandler, hit <kbd>PASS</kbd> while your teammate is in the lob zone. Watch for the <b>ALLEY-OOP!</b> hint.</li>
        <li><span class="mv">PASS</span> <kbd>PASS</kbd> switches your control to the receiver. Lazy passes get picked off.</li>
        <li><span class="mv">STEAL</span> On defense, press <kbd>STEAL/SHOVE</kbd> next to the ballhandler. Timing and HND vs DEF decide it; a near miss can knock the ball loose.</li>
        <li><span class="mv">SHOVE</span> On offense it clears a defender off you. On defense, hold <b>Turbo + Hustle</b> to body-check. Strong players knock people over.</li>
        <li><span class="mv">BLOCK &amp; BOARD</span> On defense press <kbd>SHOOT</kbd> to jump. Jump before the release to contest/block; grab misses at the top of your reach. Don't touch it on the way down near the rim!</li>
        <li><span class="mv">ON FIRE</span> Make three in a row with the same player. Unlimited turbo, a hotter stroke and a flaming ball. A miss puts the fire out.</li>
      </ul>
      <div class="tip-strip"><b>TRY FIRST:</b> Pick the Bay City Vipers. Turbo + Shoot from the wing with Mako Kane, then throw a lob to him with Jaxx Volt.</div>
    </div>
  </div>
</div>`;

export class UI {
  constructor(root) {
    this.root = root;
    this.handlers = {};
    this.setup = { mode: '1p', home: 0, away: 1, difficulty: 'allstar' };
    this.t = 0;
    this.queue = [];
    this.curCallout = null;
    this.curCalloutEnd = 0;
    this.howtoOpen = false;
    this.muted = false;
    this.matchInfo = null;
    this._hudCache = {};
    this._feedbackTimer = 0;
    this._hintText = '';
    this._lastHover = null;
    this._build();
    this._bind();
  }

  _build() {
    this.root.innerHTML = `
    <div id="hud" class="hidden">
      <div id="fire-vignette"></div>
      <div id="scoreboard">
        <div class="sb-team home">
          <span class="sb-abbr" id="sb-home-abbr">BAY</span>
          <span class="sb-tname" id="sb-home-name">VIPERS</span>
          <span class="sb-fire" id="sb-home-fire">${FLAME_SVG}<b>ON FIRE</b></span>
        </div>
        <div class="sb-score home" id="sb-home-score">0</div>
        <div class="sb-mid">
          <div class="sb-q" id="sb-quarter">1ST QUARTER</div>
          <div class="sb-clock" id="sb-clock">2:00</div>
          <div class="sb-shot" id="sb-shot"><span>SHOT</span><b id="sb-shot-val">14</b></div>
        </div>
        <div class="sb-score away" id="sb-away-score">0</div>
        <div class="sb-team away">
          <span class="sb-abbr" id="sb-away-abbr">RED</span>
          <span class="sb-tname" id="sb-away-name">COMETS</span>
          <span class="sb-fire" id="sb-away-fire">${FLAME_SVG}<b>ON FIRE</b></span>
        </div>
      </div>

      <div id="callout">
        <div class="callout-main"></div>
        <div class="callout-sub"></div>
      </div>

      <div class="player-cards home" id="cards-home"></div>
      <div class="player-cards away" id="cards-away"></div>

      <div id="shotmeter">
        <div class="sm-head"><span class="sm-label"></span><span class="sm-pct"></span></div>
        <div class="sm-bar"><div class="sm-good"></div><div class="sm-green"></div><div class="sm-fill"></div><div class="sm-tick"></div></div>
        <div class="sm-tip">RELEASE IN THE GREEN</div>
      </div>

      <div id="feedback"><div class="fb-main"></div><div class="fb-sub"></div></div>
      <div id="hint"></div>
      <div id="mute-tag">MUTED</div>
    </div>

    <div id="replay-overlay">
      <div class="lb top"></div><div class="lb bottom"></div>
      <div class="replay-tag"><span class="rec-dot"></span> INSTANT REPLAY <em id="replay-angle"></em></div>
      <div class="replay-scan"></div>
    </div>

    <div id="break-overlay"><div class="break-card" id="break-card"></div></div>
    <div id="pause-overlay"></div>
    <div id="final-overlay"></div>

    <div id="menu-layer">
      <div id="pane-title" class="menu-pane">
        <div class="title-stars" aria-hidden="true"></div>
        <div class="title-top">
          <div class="league-tag">★ ${LEAGUE_NAME} ★ &nbsp;EST. 1996</div>
          <div class="logo-wrap">
            <div class="logo-shadow">RIMFIRE</div>
            <div class="logo-main"><span class="lg-rim">RIM</span><span class="lg-fire">FIRE</span></div>
            <div class="logo-bolt b1"></div><div class="logo-bolt b2"></div>
          </div>
          <div class="tagline">2-ON-2 ARCADE HOOPS</div>
          <div class="tag-chips"><span>4 TEAMS</span><span>8 BALLERS</span><span>NO FOULS</span><span>8 DUNKS</span></div>
        </div>
        <div class="title-menu">
          <button class="btn btn-primary btn-big" data-action="start-menu"><span class="btn-k">START GAME</span><small>1P vs CPU or 2P Versus</small></button>
          <div class="title-row">
            <button class="btn btn-ghost" data-action="howto"><span class="btn-k">HOW TO PLAY</span></button>
            <button class="btn btn-ghost" data-action="watch-demo"><span class="btn-k">WATCH CPU VS CPU</span></button>
          </div>
          <div class="press-enter">PRESS <kbd>ENTER</kbd> TO START &nbsp;·&nbsp; <kbd>M</kbd> MUTE &nbsp;·&nbsp; CLICK OR GAMEPAD WORKS TOO</div>
        </div>
        <div class="title-foot">
          <div class="foot-ctl"><b>P1</b> WASD MOVE · <kbd>J</kbd> SHOOT · <kbd>K</kbd> PASS · <kbd>L</kbd> TURBO · <kbd>I</kbd> STEAL/SHOVE</div>
          <div class="foot-ctl"><b>P2</b> ARROWS MOVE · <kbd>.</kbd> SHOOT · <kbd>/</kbd> PASS · <kbd>R-SHIFT</kbd> TURBO · <kbd>,</kbd> STEAL/SHOVE</div>
        </div>
      </div>

      <div id="pane-setup" class="menu-pane hidden"></div>

      <div id="pane-howto" class="modal-pane hidden">${HOW_TO_HTML}</div>
    </div>
    <div id="film-shade"></div>
    `;
    const $ = (s) => this.root.querySelector(s);
    this.$hud = $('#hud');
    this.$menu = $('#menu-layer');
    this.$title = $('#pane-title');
    this.$setup = $('#pane-setup');
    this.$howto = $('#pane-howto');
    this.$break = $('#break-overlay');
    this.$pause = $('#pause-overlay');
    this.$final = $('#final-overlay');
    this.$callout = $('#callout');
    this.$feedback = $('#feedback');
    this.$shotmeter = $('#shotmeter');
    this.$hint = $('#hint');
    this.$replay = $('#replay-overlay');
    this.$fireVignette = $('#fire-vignette');
    this.$muteTag = $('#mute-tag');
    this.$scoreboard = $('#scoreboard');
  }

  _bind() {
    this.root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (btn) {
        e.preventDefault();
        btn.blur();
        this._action(btn.dataset.action, btn);
        return;
      }
      const card = e.target.closest('[data-side]');
      if (card) {
        e.preventDefault();
        this._pickTeam(card.dataset.side, parseInt(card.dataset.team, 10));
      }
    });
    this.root.addEventListener('pointerover', (e) => {
      const btn = e.target.closest('button');
      if (btn && btn !== this._lastHover && !btn.disabled) {
        this._lastHover = btn;
        if (this.handlers.onHover) this.handlers.onHover();
      }
    });
  }

  on(name, fn) { this.handlers[name] = fn; }

  _action(action, btn) {
    if (this.handlers.onClick) this.handlers.onClick(action);
    switch (action) {
      case 'start-menu': this.openSetup(); break;
      case 'howto': this.openHowTo(); break;
      case 'close-howto': this.closeHowTo(); break;
      case 'watch-demo': if (this.handlers.onDemo) this.handlers.onDemo(); break;
      case 'go-title': this.openTitle(); break;
      case 'set-mode': {
        const mode = btn.dataset.mode;
        if (mode) { this.setup.mode = mode; this.renderSetup(); if (this.handlers.onSetupChange) this.handlers.onSetupChange(this.setup); }
        break;
      }
      case 'set-diff': {
        const d = btn.dataset.diff;
        if (d) { this.setup.difficulty = d; this.renderSetup(); if (this.handlers.onSetupChange) this.handlers.onSetupChange(this.setup); }
        break;
      }
      case 'tipoff': if (this.handlers.onTipOff) this.handlers.onTipOff({ ...this.setup }); break;
      case 'rematch': if (this.handlers.onRematch) this.handlers.onRematch(); break;
      case 'new-matchup': if (this.handlers.onNewMatchup) this.handlers.onNewMatchup(); break;
      case 'main-menu': if (this.handlers.onMainMenu) this.handlers.onMainMenu(); break;
      case 'resume': if (this.handlers.onResume) this.handlers.onResume(); break;
      case 'pause-howto': this.openHowTo(true); break;
      case 'quit-menu': if (this.handlers.onQuit) this.handlers.onQuit(); break;
      case 'toggle-mute': if (this.handlers.onMute) this.handlers.onMute(); break;
      default: break;
    }
  }

  _pickTeam(side, team) {
    if (Number.isNaN(team)) return;
    const s = this.setup;
    if (side === 'home') {
      if (s.away === team) s.away = s.home;
      s.home = team;
    } else {
      if (s.home === team) s.home = s.away;
      s.away = team;
    }
    this.renderSetup();
    if (this.handlers.onSetupChange) this.handlers.onSetupChange(this.setup);
  }

  /* ------------------------- menu screens ------------------------- */
  openTitle() {
    this.showMenuLayer(true);
    this.$title.classList.remove('hidden');
    this.$setup.classList.add('hidden');
    this.$howto.classList.add('hidden');
    this.howtoOpen = false;
    this.hideFinal(); this.hidePause();
  }

  openSetup() {
    this.showMenuLayer(true);
    this.$title.classList.add('hidden');
    this.$howto.classList.add('hidden');
    this.howtoOpen = false;
    this.$setup.classList.remove('hidden');
    this.renderSetup();
    if (this.handlers.onSetupChange) this.handlers.onSetupChange(this.setup);
  }

  showMenuLayer(v) {
    this.$menu.classList.toggle('hidden', !v);
  }

  hideMenus() {
    this.$menu.classList.add('hidden');
    this.$title.classList.add('hidden');
    this.$setup.classList.add('hidden');
    this.$howto.classList.add('hidden');
    this.howtoOpen = false;
  }

  openHowTo(fromPause = false) {
    this.howtoOpen = true;
    this._howtoFromPause = !!fromPause;
    this.$howto.classList.remove('hidden');
  }
  closeHowTo() {
    this.howtoOpen = false;
    this.$howto.classList.add('hidden');
    if (this.handlers.onHowToClosed) this.handlers.onHowToClosed(this._howtoFromPause);
  }

  renderSetup() {
    const s = this.setup;
    const diff = DIFFICULTIES[s.difficulty];
    const card = (teamIdx, side, selected) => {
      const t = TEAMS[teamIdx];
      const ps = teamPlayers(teamIdx);
      return `<button class="team-card ${selected ? 'selected' : ''}" data-side="${side}" data-team="${teamIdx}" style="--tc:${t.primary};--tc2:${t.secondary};--ta:${t.accent};--ti:${t.ink}">
        <div class="tc-top">
          <div class="tc-logo"><span>${t.abbr}</span></div>
          <div class="tc-title"><div class="tc-city">${t.city}</div><div class="tc-name">${t.name}</div></div>
          <div class="tc-ovr"><small>OVR</small>${Math.round(teamOverall(teamIdx))}</div>
        </div>
        <div class="tc-style">${t.style} &nbsp;·&nbsp; ${t.slogan}</div>
        <div class="tc-players">
          ${ps.map((p) => `<div class="tc-player">
            <div class="tcp-head"><span class="tcp-num">#${p.number}</span><span class="tcp-name">${p.name}</span><span class="tcp-pos">${p.pos}</span></div>
            <div class="tcp-tag">${p.tag}</div>
            <div class="tcp-stats">${STAT_LABELS.map((st) => `<div class="tcp-stat" title="${st.label} ${p.stats[st.key]}"><i style="height:${8 + p.stats[st.key] * 9.2}%"></i><b>${p.stats[st.key]}</b><em>${st.label}</em></div>`).join('')}</div>
          </div>`).join('')}
        </div>
      </button>`;
    };
    const home = TEAMS[s.home], away = TEAMS[s.away];
    this.$setup.innerHTML = `
      <div class="setup-head">
        <div>
          <div class="kicker">HYPERCOURT LEAGUE · MATCH SETUP</div>
          <h2>PICK YOUR SQUAD</h2>
        </div>
        <div class="setup-head-right">
          <div class="mode-tabs">
            <button class="mode-tab ${s.mode === '1p' ? 'active' : ''}" data-action="set-mode" data-mode="1p">1 PLAYER <small>vs CPU</small></button>
            <button class="mode-tab ${s.mode === '2p' ? 'active' : ''}" data-action="set-mode" data-mode="2p">2 PLAYERS <small>versus</small></button>
          </div>
          <button class="btn btn-ghost btn-sm" data-action="go-title">BACK</button>
        </div>
      </div>
      <div class="diff-row">
        <span class="diff-label">CPU DIFFICULTY</span>
        ${['rookie', 'allstar', 'legend'].map((k) => `<button class="diff-pill ${s.mode === '1p' && s.difficulty === k ? 'active' : ''}" data-action="set-diff" data-diff="${k}" ${s.mode === '2p' ? 'disabled' : ''}>${DIFFICULTIES[k].name}<small>${DIFFICULTIES[k].tagline}</small></button>`).join('')}
        <span class="diff-note">${s.mode === '1p' ? 'Your CPU teammate plays ALL-STAR. Opponents play at the level above.' : 'Each human gets an ALL-STAR CPU teammate. CPU takes no nights off.'}</span>
      </div>
      <div class="setup-cols">
        <div class="setup-col home">
          <div class="col-head" style="--c:${home.primary}">
            <div class="col-who">HOME · ${s.mode === '2p' ? 'PLAYER 1' : 'PLAYER 1'}</div>
            <div class="col-pick"><b>${home.city} ${home.name}</b><span>${home.style}</span></div>
          </div>
          <div class="team-grid">${TEAMS.map((t, i) => card(i, 'home', i === s.home)).join('')}</div>
        </div>
        <div class="vs-divider"><div class="vs-bubble">VS</div></div>
        <div class="setup-col away">
          <div class="col-head" style="--c:${away.primary}">
            <div class="col-who">AWAY · ${s.mode === '2p' ? 'PLAYER 2' : 'CPU'}</div>
            <div class="col-pick"><b>${away.city} ${away.name}</b><span>${away.style}</span></div>
          </div>
          <div class="team-grid">${TEAMS.map((t, i) => card(i, 'away', i === s.away)).join('')}</div>
        </div>
      </div>
      <div class="setup-foot">
        <div class="setup-help">
          <div><b>P1</b> WASD move · <kbd>J</kbd> shoot/block · <kbd>K</kbd> pass/oop · <kbd>L</kbd> turbo · <kbd>I</kbd> steal/shove</div>
          <div class="${s.mode === '2p' ? '' : 'dim'}"><b>P2</b> ARROWS · <kbd>.</kbd> shoot/block · <kbd>/</kbd> pass/oop · <kbd>R-SHIFT</kbd> turbo · <kbd>,</kbd> steal/shove</div>
          <div class="dim">STAT BARS: SPD · SHT · 3PT · HND · PWR · DEF &nbsp;|&nbsp; TEAMS HAVE TWO BALLERS — BOTH PLAY BOTH ENDS.</div>
        </div>
        <button class="btn btn-primary btn-tip" data-action="tipoff"><span class="btn-k">TIP OFF!</span><small>${s.mode === '1p' ? `You vs ${diff.name} CPU` : '2P Versus · CPU teammates'}</small></button>
      </div>
    `;
  }

  /* ------------------------- HUD ------------------------- */
  showHUD(v) {
    this.$hud.classList.toggle('hidden', !v);
  }

  configureMatch({ home, away, mode, difficulty, controllers, players }) {
    const th = TEAMS[home], ta = TEAMS[away];
    this.matchInfo = { home, away, mode, difficulty, controllers, players };
    const st = this.root.style;
    st.setProperty('--home', th.primary); st.setProperty('--home2', th.secondary); st.setProperty('--home-ink', th.ink); st.setProperty('--home-acc', th.accent);
    st.setProperty('--away', ta.primary); st.setProperty('--away2', ta.secondary); st.setProperty('--away-ink', ta.ink); st.setProperty('--away-acc', ta.accent);
    this.root.querySelector('#sb-home-abbr').textContent = th.abbr;
    this.root.querySelector('#sb-home-name').textContent = th.name;
    this.root.querySelector('#sb-away-abbr').textContent = ta.abbr;
    this.root.querySelector('#sb-away-name').textContent = ta.name;
    const cardHTML = (p, i) => `<div class="pcard" id="pcard-${i}" style="--c:${(i < 2 ? th : ta).primary};--c2:${(i < 2 ? th : ta).secondary};--ci:${(i < 2 ? th : ta).ink}">
        <div class="pc-num">${p.number}</div>
        <div class="pc-main">
          <div class="pc-top"><span class="pc-name">${p.name}</span><span class="pc-tag">${i < 2 ? 'HOME' : 'AWAY'}</span></div>
          <div class="pc-bottom"><span class="pc-ctrl" id="pctrl-${i}">CPU</span><div class="pc-turbo"><i id="pturbo-${i}"></i></div><span class="pc-pts" id="ppts-${i}">0</span></div>
        </div>
        <div class="pc-fire" id="pfire-${i}">${FLAME_SVG}</div>
      </div>`;
    this.root.querySelector('#cards-home').innerHTML = players.slice(0, 2).map((p, i) => cardHTML(p, i)).join('');
    this.root.querySelector('#cards-away').innerHTML = players.slice(2, 4).map((p, i) => cardHTML(p, i + 2)).join('');
    this._hudCache = {};
    for (let i = 0; i < 4; i++) {
      const ctrl = controllers[i < 2 ? 0 : 1];
      const label = ctrl === 0 ? 'P1' : ctrl === 1 ? 'P2' : 'CPU';
      const el = this.root.querySelector(`#pctrl-${i}`);
      el.textContent = label + (label !== 'CPU' ? ' · ' + (i < 2 ? 'WASD' : 'ARROWS') : '');
    }
    this._feedbackTimer = 0; this.$feedback.classList.remove('show');
    this.setShotMeter(null);
    this.setHint('');
    this.queue = []; this.curCallout = null; this.$callout.className = '';
    this.$final.classList.remove('show');
    this.$break.classList.remove('show');
    this.$pause.classList.remove('show');
  }

  _setText(id, val) {
    if (this._hudCache[id] === val) return;
    this._hudCache[id] = val;
    const el = this.root.querySelector('#' + id);
    if (el) el.textContent = val;
  }

  updateHUD(d) {
    this._setText('sb-home-score', String(d.score[0]));
    this._setText('sb-away-score', String(d.score[1]));
    this._setText('sb-quarter', d.quarterLabel);
    this._setText('sb-clock', d.clockText);
    this._setText('sb-shot-val', d.shotClockText);
    const shot = this.root.querySelector('#sb-shot');
    if (this._hudCache._shotLow !== d.shotLow) {
      this._hudCache._shotLow = d.shotLow;
      shot.classList.toggle('low', !!d.shotLow);
    }
    if (this._hudCache._hFire !== d.homeFire) {
      this._hudCache._hFire = d.homeFire;
      this.root.querySelector('#sb-home-fire').classList.toggle('on', !!d.homeFire);
      this.$scoreboard.classList.toggle('home-hot', !!d.homeFire);
    }
    if (this._hudCache._aFire !== d.awayFire) {
      this._hudCache._aFire = d.awayFire;
      this.root.querySelector('#sb-away-fire').classList.toggle('on', !!d.awayFire);
      this.$scoreboard.classList.toggle('away-hot', !!d.awayFire);
    }
    for (let i = 0; i < 4; i++) {
      const p = d.players[i];
      if (!p) continue;
      this._setText('ppts-' + i, String(p.pts));
      const bar = this.root.querySelector('#pturbo-' + i);
      if (bar) {
        const w = Math.round(clamp(p.turbo, 0, 100));
        if (this._hudCache['tb' + i] !== w) { this._hudCache['tb' + i] = w; bar.style.width = w + '%'; }
        bar.classList.toggle('full', w >= 99);
      }
      const card = this.root.querySelector('#pcard-' + i);
      if (card) {
        const hot = !!p.onFire;
        if (this._hudCache['fire' + i] !== hot) { this._hudCache['fire' + i] = hot; card.classList.toggle('onfire', hot); }
        const ctrl = !!p.controlled;
        if (this._hudCache['ctrl' + i] !== ctrl) { this._hudCache['ctrl' + i] = ctrl; card.classList.toggle('controlled', ctrl); }
      }
    }
    if (this._hudCache._vignette !== d.anyFire) {
      this._hudCache._vignette = d.anyFire;
      this.$fireVignette.classList.toggle('on', !!d.anyFire);
    }
  }

  setShotMeter(data) {
    if (!data) {
      if (this._hudCache._meter) { this._hudCache._meter = false; this.$shotmeter.classList.remove('show'); }
      return;
    }
    if (!this._hudCache._meter) { this._hudCache._meter = true; this.$shotmeter.classList.add('show'); }
    const { label, pct, progress, goodStart, greenStart, greenEnd, goodEnd, good, green, late } = data;
    const el = this.$shotmeter;
    el.querySelector('.sm-label').textContent = label;
    el.querySelector('.sm-pct').textContent = `${pct}%`;
    el.querySelector('.sm-pct').className = 'sm-pct ' + (green ? 'green' : good ? 'good' : late ? 'late' : '');
    el.querySelector('.sm-fill').style.width = `${clamp(progress, 0, 1) * 100}%`;
    const bar = el.querySelector('.sm-bar');
    bar.style.setProperty('--gs', `${goodStart * 100}%`);
    bar.style.setProperty('--ge', `${goodEnd * 100}%`);
    bar.style.setProperty('--gs2', `${greenStart * 100}%`);
    bar.style.setProperty('--ge2', `${greenEnd * 100}%`);
    el.classList.toggle('in-green', !!green);
    el.classList.toggle('in-good', !!good);
  }

  showShotFeedback(main, sub, kind = 'neutral') {
    this.$feedback.className = 'show k-' + kind;
    this.$feedback.querySelector('.fb-main').textContent = main;
    this.$feedback.querySelector('.fb-sub').textContent = sub || '';
    this._feedbackTimer = 2.6;
  }

  setHint(text) {
    if (this._hintText === text) return;
    this._hintText = text;
    this.$hint.innerHTML = text || '';
    this.$hint.classList.toggle('show', !!text);
  }

  /* ------------------------- callouts ------------------------- */
  callout(main, sub = '', opts = {}) {
    const item = {
      main, sub,
      kind: opts.kind || 'generic',
      priority: opts.priority ?? 3,
      duration: opts.duration ?? 1.5,
      voice: opts.voice || null,
      voiceText: opts.voiceText || null,
      sound: opts.sound || opts.kind || 'generic',
    };
    if (this.curCallout && this.t < this.curCalloutEnd) {
      if (item.priority > this.curCallout.priority + 1) {
        // big moment interrupts, put current back at front if it still has time
        const remain = this.curCalloutEnd - this.t;
        if (remain > 0.25 && this.queue.length < 5) this.queue.unshift({ ...this.curCallout, duration: Math.min(remain, 0.9) });
        this._showCallout(item);
      } else {
        if (this.queue.length < 5) this.queue.push(item);
        this.queue.sort((a, b) => b.priority - a.priority);
      }
    } else {
      this._showCallout(item);
    }
  }

  _showCallout(item) {
    this.curCallout = item;
    this.curCalloutEnd = this.t + item.duration;
    const el = this.$callout;
    el.className = '';
    el.querySelector('.callout-main').textContent = item.main;
    el.querySelector('.callout-sub').textContent = item.sub || '';
    // force reflow for animation restart
    void el.offsetWidth;
    el.className = `show k-${item.kind}`;
    el.style.setProperty('--dur', `${item.duration}s`);
    if (this.handlers.onCallout) this.handlers.onCallout(item);
  }

  clearCallout() {
    this.queue = []; this.curCallout = null; this.curCalloutEnd = 0;
    this.$callout.className = '';
  }

  /* ------------------------- overlays ------------------------- */
  setReplay(active, angle = '') {
    this.$replay.classList.toggle('active', !!active);
    this.root.classList.toggle('replay-on', !!active);
    if (active) {
      const el = this.root.querySelector('#replay-angle');
      if (el) el.textContent = angle ? `· ${angle}` : '';
      this.setShotMeter(null);
    }
  }

  showBreak(html) {
    this.root.querySelector('#break-card').innerHTML = html;
    this.$break.classList.add('show');
  }
  hideBreak() { this.$break.classList.remove('show'); }

  showPause() {
    this.$pause.innerHTML = `
      <div class="pause-card">
        <div class="kicker">TAKE A BREATHER</div>
        <h2>PAUSED</h2>
        <div class="pause-score">${TEAMS[this.matchInfo.home].abbr} ${this._hudCache['sb-home-score'] || 0} — ${this._hudCache['sb-away-score'] || 0} ${TEAMS[this.matchInfo.away].abbr}</div>
        <div class="pause-btns">
          <button class="btn btn-primary" data-action="resume"><span class="btn-k">RESUME</span><small>ESC / START</small></button>
          <button class="btn btn-ghost" data-action="pause-howto"><span class="btn-k">HOW TO PLAY</span></button>
          <button class="btn btn-ghost" data-action="quit-menu"><span class="btn-k">QUIT TO MENU</span></button>
        </div>
        <div class="pause-ctl">P1: WASD · J shoot · K pass · L turbo · I steal/shove &nbsp;&nbsp;|&nbsp;&nbsp; P2: ARROWS · . shoot · / pass · R-SHIFT turbo · , steal/shove</div>
      </div>`;
    this.$pause.classList.add('show');
  }
  hidePause() { this.$pause.classList.remove('show'); }

  hideFinal() { this.$final.classList.remove('show'); }

  showFinal(info) {
    const { home, away, score, quarters, players, winner, modeLabel } = info;
    const th = TEAMS[home], ta = TEAMS[away];
    const win = TEAMS[winner];
    const qHead = quarters.map((_, i) => `<th>${i < 4 ? 'Q' + (i + 1) : (i === 4 ? 'OT' : (i - 3) + 'OT')}</th>`).join('');
    const qRow = (team) => quarters.map((q) => `<td>${q[team]}</td>`).join('');
    const stat = (key) => {
      const h = players.filter((p) => p.team === home).reduce((a, p) => a + (p[key] || 0), 0);
      const a2 = players.filter((p) => p.team === away).reduce((a, p) => a + (p[key] || 0), 0);
      return `<tr><td class="${h > a2 ? 'win' : ''}">${h}</td><th>${key.toUpperCase()}</th><td class="${a2 > h ? 'win' : ''}">${a2}</td></tr>`;
    };
    const sortedPlayers = [...players].sort((a, b) => b.pts - a.pts);
    this.$final.innerHTML = `
      <div class="final-wrap" style="--wc:${win.primary};--wc2:${win.secondary};--wi:${win.ink}">
        <div class="final-top">
          <div class="final-kicker">FINAL · ${modeLabel || 'EXHIBITION'} · ${LEAGUE_NAME}</div>
          <div class="final-winner"><span class="final-star">★</span> ${win.city} ${win.name} WIN <span class="final-star">★</span></div>
          <div class="final-score">
            <div class="fs-team home ${winner === home ? 'champ' : ''}">
              <div class="fs-abbr" style="color:${th.primary}">${th.abbr}</div>
              <div class="fs-name">${th.city} ${th.name}</div>
            </div>
            <div class="fs-nums"><span class="${winner === home ? 'win' : ''}">${score[0]}</span><i>—</i><span class="${winner === away ? 'win' : ''}">${score[1]}</span></div>
            <div class="fs-team away ${winner === away ? 'champ' : ''}">
              <div class="fs-abbr" style="color:${ta.primary}">${ta.abbr}</div>
              <div class="fs-name">${ta.city} ${ta.name}</div>
            </div>
          </div>
        </div>
        <div class="final-mid">
          <div class="final-panel quarters">
            <h3>SCORING BY PERIOD</h3>
            <table class="qtable">
              <thead><tr><th></th>${qHead}<th>T</th></tr></thead>
              <tbody>
                <tr class="row-home"><td><b style="color:${th.primary}">${th.abbr}</b></td>${qRow(0)}<td class="tot">${score[0]}</td></tr>
                <tr class="row-away"><td><b style="color:${ta.primary}">${ta.abbr}</b></td>${qRow(1)}<td class="tot">${score[1]}</td></tr>
              </tbody>
            </table>
            <div class="final-compare">
              <table class="ctable">
                ${stat('dunks')}${stat('tpm')}${stat('reb')}${stat('ast')}${stat('stl')}${stat('blk')}
              </table>
            </div>
            <div class="final-note">NO FOULS WERE CALLED. NONE WERE NEEDED.</div>
          </div>
          <div class="final-panel boxscore">
            <h3>BOX SCORE</h3>
            <table class="btable">
              <thead><tr><th>BALLER</th><th>PTS</th><th>REB</th><th>AST</th><th>STL</th><th>BLK</th><th>DUNK</th><th>3PM</th></tr></thead>
              <tbody>
                ${sortedPlayers.map((p) => {
                  const t = TEAMS[p.team];
                  return `<tr><td><span class="bs-dot" style="background:${t.primary}"></span><b>${p.name}</b> <small>${t.abbr}</small></td><td class="hi">${p.pts}</td><td>${p.reb}</td><td>${p.ast}</td><td>${p.stl}</td><td>${p.blk}</td><td>${p.dunks}</td><td>${p.tpm}</td></tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>
        <div class="final-btns">
          <button class="btn btn-primary" data-action="rematch"><span class="btn-k">REMATCH</span><small>RUN IT BACK</small></button>
          <button class="btn btn-ghost" data-action="new-matchup"><span class="btn-k">CHANGE MATCH-UP</span></button>
          <button class="btn btn-ghost" data-action="main-menu"><span class="btn-k">MAIN MENU</span></button>
        </div>
      </div>`;
    this.$final.classList.add('show');
    this.setShotMeter(null);
    this.setHint('');
  }

  /* ------------------------- keyboard globals ------------------------- */
  handleGlobal(global, gameState) {
    if (global.mute && this.handlers.onMute) this.handlers.onMute();
    if (this.howtoOpen) {
      if (global.back || global.confirm) this.closeHowTo();
      return;
    }
    if (gameState === 'title') {
      if (global.confirm) this._action('start-menu');
    } else if (gameState === 'setup') {
      if (global.back) this.openTitle();
      else if (global.confirm) this._action('tipoff');
    } else if (gameState === 'paused') {
      if (global.pause || global.back || global.confirm) this.handlers.onResume && this.handlers.onResume();
    } else if (gameState === 'final') {
      if (global.confirm) this.handlers.onRematch && this.handlers.onRematch();
      else if (global.back) this.handlers.onMainMenu && this.handlers.onMainMenu();
    }
  }

  setMuted(muted) {
    this.muted = muted;
    this.$muteTag.classList.toggle('show', !!muted);
  }

  update(dt) {
    this.t += dt;
    if (this._feedbackTimer > 0) {
      this._feedbackTimer -= dt;
      if (this._feedbackTimer <= 0) this.$feedback.classList.remove('show');
    }
    if (this.curCallout && this.t >= this.curCalloutEnd) {
      this.curCallout = null;
      this.$callout.className = '';
      if (this.queue.length) {
        const next = this.queue.shift();
        this._showCallout(next);
      }
    }
  }
}

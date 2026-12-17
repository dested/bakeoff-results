/* REEFKEEP — DOM HUD: shop, selection panel, log, wave preview, banners. */
(function (root) {
  'use strict';
  const D = root.TD_DATA;
  const $ = id => document.getElementById(id);

  const EMOJI = { bubbler: '◍', anemone: '✽', clam: '◗', kelp: '♣', eel: '⚡', spire: '▲', puffer: '◉' };

  class UI {
    constructor() {
      this.shopEl = $('shop');
      this.logEl = $('log');
      this.onPickTower = null;
      this.onAction = null; // (action, arg)
      this.buildShop();
      $('b-pause').onclick = () => this.onAction && this.onAction('pause');
      $('b-speed').onclick = () => this.onAction && this.onAction('speed');
      $('b-next').onclick = () => this.onAction && this.onAction('next');
      $('b-mute').onclick = () => this.onAction && this.onAction('mute');
      $('b-undo').onclick = () => this.onAction && this.onAction('undo');
      $('b-target').onclick = () => this.onAction && this.onAction('target');
      $('b-upgrade').onclick = () => this.onAction && this.onAction('upgrade');
      $('b-sell').onclick = () => this.onAction && this.onAction('sell');
      $('b-start').onclick = () => this.onAction && this.onAction('start');
      $('b-how').onclick = () => { $('how').classList.toggle('hidden'); };
      $('b-again').onclick = () => this.onAction && this.onAction('restart');
    }

    buildShop() {
      this.shopEl.innerHTML = '';
      this.shopBtns = {};
      for (const id of D.TOWER_ORDER) {
        const def = D.TOWERS[id];
        const b = document.createElement('button');
        b.className = 'shopbtn';
        b.innerHTML = `<span class="key">${def.hotkey}</span><span class="em">${EMOJI[id]}</span><span class="nm">${def.name}</span><span class="cost">${def.cost}g</span>`;
        b.title = def.desc;
        b.onclick = () => this.onPickTower && this.onPickTower(id);
        this.shopEl.appendChild(b);
        this.shopBtns[id] = b;
      }
    }

    setShopSel(id) {
      for (const k in this.shopBtns) this.shopBtns[k].classList.toggle('sel', k === id);
    }

    update(game, sel, paused) {
      $('v-gold').textContent = Math.floor(game.gold);
      $('v-lives').textContent = game.lives;
      $('v-wave').textContent = game.over ? `${Math.min(game.wave, 30)}/30` : `${Math.min(game.wave, 30)}/30`;
      $('v-lives').style.color = game.lives <= 5 ? '#ff8b8b' : '';
      for (const id of D.TOWER_ORDER) {
        this.shopBtns[id].disabled = game.gold < D.TOWERS[id].cost;
      }
      $('b-pause').textContent = paused ? '▶' : '⏸';
      $('b-pause').classList.toggle('on', paused);
      this.updateSel(game, sel);
      this.wavePreview(game);
    }

    updateSel(game, sel) {
      const p = $('selpanel');
      if (!sel) { p.classList.add('hidden'); return; }
      p.classList.remove('hidden');
      const def = D.TOWERS[sel.type], tier = def.tiers[sel.tier];
      $('sel-name').textContent = def.name;
      $('sel-name').style.color = def.color;
      $('sel-tier').textContent = '●'.repeat(sel.tier + 1) + '○'.repeat(2 - sel.tier);
      const dps = tier.rate ? (tier.dmg * tier.rate * (tier.triple ? 3 : 1) * (tier.volley || 1)).toFixed(1) : '—';
      const rows = [
        ['DPS', dps], ['Range', tier.range || '—'],
        ['Damage dealt', Math.round(sel.dmgDealt || 0)],
        ['Status', sel.stun > 0 ? `STUNNED ${sel.stun.toFixed(1)}s` : 'ready'],
      ];
      if (tier.slow) rows.push(['Slow', Math.round(tier.slow * 100) + '%']);
      if (tier.dot) rows.push(['Burn', tier.dot + '/s']);
      if (tier.splash) rows.push(['Splash', tier.splash]);
      if (tier.stun) rows.push(['Stun', tier.stun + 's']);
      if (tier.chains) rows.push(['Chains', tier.chains]);
      if (tier.root) rows.push(['Root', tier.root + 's ×' + tier.targets]);
      if (tier.pull) rows.push(['Pull', tier.pull + 'px']);
      if (tier.pierce) rows.push(['Pierce', tier.pierce]);
      if (tier.beam) rows.push(['Beam', 'piercing']);
      if (tier.crit) rows.push(['Crit', Math.round(tier.crit * 100) + '% ×3']);
      $('sel-stats').innerHTML = rows.map(r => `<span>${r[0]}</span><b>${r[1]}</b>`).join('');
      const up = $('b-upgrade');
      if (sel.tier < 2) {
        const c = def.tiers[sel.tier + 1].cost;
        up.disabled = game.gold < c;
        up.textContent = `⬆ ${c}g`;
        up.title = def.tiers[sel.tier + 1].note || 'Upgrade';
        $('sel-note').textContent = def.tiers[sel.tier + 1].note || '';
      } else { up.disabled = true; up.textContent = '⬆ MAX'; $('sel-note').textContent = 'Fully grown.'; }
      const sell = Math.floor(sel.invested * D.CONFIG.sellRate);
      $('b-sell').textContent = `✖ ${sell}g`;
      $('b-target').textContent = '◎ ' + sel.targetMode;
    }

    wavePreview(game) {
      const w = D.WAVES[Math.min(game.wave, 30) - 1];
      $('wave-count').textContent = game.over ? '' : `(wave ${Math.min(game.wave, 30)})`;
      const el = $('wave-list');
      if (!w) { el.innerHTML = ''; return; }
      const agg = {};
      for (const gr of w.groups) agg[gr.id] = (agg[gr.id] || 0) + gr.n;
      el.innerHTML = Object.entries(agg).map(([id, n]) =>
        `<span class="wenemy" title="${D.ENEMIES[id].name}"><span class="dot" style="background:${D.ENEMIES[id].color}"></span>${n}</span>`).join('');
    }

    log(msg, cls) {
      const last = this.logEl.lastChild;
      if (last && last.textContent.replace(/ ×\d+$/, '') === msg) {
        const n = (parseInt((last.textContent.match(/ ×(\d+)$/) || [0, 1])[1], 10)) + 1;
        last.textContent = msg + ' ×' + n;
        return;
      }
      const d = document.createElement('div');
      if (cls) d.className = cls;
      d.textContent = msg;
      this.logEl.appendChild(d);
      while (this.logEl.children.length > 40) this.logEl.removeChild(this.logEl.firstChild);
      this.logEl.scrollTop = this.logEl.scrollHeight;
    }

    banner(text, sub) {
      const b = $('banner');
      b.innerHTML = text + (sub ? `<span class="sub">${sub}</span>` : '');
      b.classList.remove('hidden');
      b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
      clearTimeout(this._bt);
      this._bt = setTimeout(() => b.classList.add('hidden'), 2600);
    }

    setBuildTimer(txt) { $('build-timer').textContent = txt; }
    setUndoEnabled(on) { $('b-undo').disabled = !on; }
    setSpeedLabel(s) { $('b-speed').textContent = s + '×'; }
    setMute(m) { $('b-mute').textContent = m ? '✕' : '♪'; $('b-mute').classList.toggle('on', m); }
    showGameOver(won, wave, lives) {
      const go = $('gameover');
      go.classList.remove('hidden');
      const h = $('go-title');
      h.textContent = won ? 'THE REEF SURVIVES' : 'THE REEF FALLS';
      h.className = won ? 'win' : 'lose';
      $('go-sub').textContent = won
        ? `All 30 waves held. ${lives} ${lives === 1 ? 'life' : 'lives'} left — the garden endures.`
        : `Lost on wave ${wave}. ${lives} lives left. The log above says what leaked and why — change that, and dive again.`;
    }
    hideGameOver() { $('gameover').classList.add('hidden'); }
    hideMenu() { $('menu').classList.add('hidden'); }
    showFilmTag() { $('film-tag').classList.remove('hidden'); }
  }

  root.TD_UI = { UI, EMOJI };
})(typeof self !== 'undefined' ? self : this);

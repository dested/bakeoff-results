// DOM HUD: palette, tower panel, wave preview, leak log, toasts, hint bar,
// overlays. Reads game state, calls back into main via handlers. Never mutates
// the sim directly.

import { TOWERS, TOWER_IDS, ENEMIES, FIRST_SEEN, FINAL_WAVE, SELL_RATIO } from './data.js';
import { waveComp, sellValue } from './sim.js';
import { drawTowerIcon, drawEnemyIcon } from './render.js';
import { sfx } from './audio.js';

const $ = id => document.getElementById(id);

const TIPS = [
  'Acid pools melt armor over time — pair with heavy shells that ignore armor.',
  'Webs and frost fields stack: slowed enemies stay slowed.',
  'Lantern Caps reveal burrowers and buff nearby towers. Place them up-path.',
  'Sporelings stun towers on death. Spread your garden out.',
  'Kill Blood Leeches first — their aura heals everything around them.',
  'Moths fly over webs and ground splash. Keep anti-air in your back line.',
  'Selling refunds 70%. Rearrange your garden between waves.',
  'Start waves early for bonus gold — the countdown is free money.',
  'Arc lightning jumps between grounded enemies. Moths are immune to chains.',
];

export function createUI(handlers) {
  const el = {
    gold: $('gold'), lives: $('lives'), wave: $('wave'), phaseText: $('phase-text'),
    statGold: $('stat-gold'), statLives: $('stat-lives'),
    btnPause: $('btn-pause'), btnMute: $('btn-mute'), btnHelp: $('btn-help'),
    wpTitle: $('wp-title'), wpChips: $('wp-chips'), btnEarly: $('btn-early'), earlyBonus: $('early-bonus'),
    leakLog: $('leak-log'), toasts: $('toasts'), palette: $('palette'), hintBar: $('hint-bar'),
    panel: $('tower-panel'), tpName: $('tp-name'), tpStats: $('tp-stats'), tpUpgrades: $('tp-upgrades'),
    tpSell: $('tp-sell'), tpClose: $('tp-close'),
    titleOverlay: $('title-overlay'), btnStart: $('btn-start'),
    helpOverlay: $('help-overlay'), helpBody: $('help-body'), btnHelpClose: $('btn-help-close'),
    endOverlay: $('end-overlay'), endTitle: $('end-title'), endSub: $('end-sub'), btnAgain: $('btn-again'),
  };

  let armed = null;
  let selected = null;
  let previewKey = '';
  let tipIdx = 0, tipT = 0;
  const leaks = []; // {node, born}
  const palBtns = new Map();

  // ---------------------------------------------------------------- palette
  TOWER_IDS.forEach((id, i) => {
    const def = TOWERS[id];
    const b = document.createElement('button');
    b.className = 'pal-btn';
    b.title = `${def.name} — ${def.desc}`;
    const cv = document.createElement('canvas');
    drawTowerIcon(cv, id);
    const name = document.createElement('span');
    name.className = 'pname';
    name.textContent = def.name;
    const cost = document.createElement('span');
    cost.className = 'cost';
    cost.textContent = def.cost;
    const key = document.createElement('span');
    key.className = 'key';
    key.textContent = i + 1;
    b.append(cv, name, cost, key);
    b.addEventListener('click', () => handlers.onArm(armed === id ? null : id));
    el.palette.appendChild(b);
    palBtns.set(id, b);
  });

  // undo button (added to the right group)
  const btnUndo = document.createElement('button');
  btnUndo.className = 'hbtn';
  btnUndo.id = 'btn-undo';
  btnUndo.title = 'Undo last build / upgrade / sell (U) — prep or pause only';
  btnUndo.textContent = '↩';
  btnUndo.addEventListener('click', () => handlers.onUndo());
  $('tb-right').insertBefore(btnUndo, $('btn-mute'));

  // ---------------------------------------------------------------- tower panel
  let lastG = null;
  let lastGoldBucket = -1;
  function refreshPanel() {
    if (!selected || !lastG) return;
    const g = lastG;
    const t = g.towers.find(x => x.id === selected.id);
    if (!t) { closePanel(); return; }
    const d = t.def;
    el.tpName.textContent = d.name;
    const effDmg = d.dmg ? Math.round(d.dmg * (1 + t.buffDmg) + (t.dmgAdd || 0)) : 0;
    let stats = '';
    if (d.dmg) {
      stats += `Damage <b>${effDmg}</b> · Rate <b>${(d.rate * (1 + t.buffRate)).toFixed(2)}/s</b><br>`;
      stats += `Range <b>${Math.round((d.range || 0) * (t.rangeMul || 1))}</b> · Kind <b>${d.kind}</b><br>`;
    } else {
      stats += `Aura / field tower<br>`;
      if (d.zone) stats += `Web radius <b>${d.zone}</b> · Chip <b>${d.dps}/s</b> · Slow <b>${Math.round((1 - d.slowMul) * 100)}%</b><br>`;
      if (d.reveal) stats += `Reveal radius <b>${d.reveal}</b> · Buff radius <b>${d.buffR}</b> (+${Math.round(d.buffDmg * 100)}% dmg)<br>`;
    }
    stats += `Kills <b>${t.kills}</b> · Damage done <b>${Math.round(t.dmgDone)}</b> · Invested <b>${t.invested}</b>`;
    el.tpStats.innerHTML = stats;

    el.tpUpgrades.innerHTML = '';
    for (const u of d.upgrades) {
      const owned = t.owned.includes(u.id);
      const b = document.createElement('button');
      b.className = 'upg-btn' + (owned ? ' owned' : g.gold < u.cost ? ' cant' : '');
      b.disabled = owned;
      b.innerHTML = `<span class="uname">${u.name}</span><span class="ucost">${owned ? '' : u.cost}</span><span class="udesc">${u.desc}</span>`;
      if (!owned) b.addEventListener('click', () => handlers.onUpgrade(t.id, u.id));
      el.tpUpgrades.appendChild(b);
    }
    el.tpSell.textContent = `Sell (+${sellValue(t)})`;
    el.tpSell.onclick = () => handlers.onSell(t.id);
  }

  function closePanel() {
    selected = null;
    el.panel.classList.add('hidden');
  }
  el.tpClose.addEventListener('click', closePanel);

  let panelDirty = false;
  function selectTower(t) {
    selected = t;
    if (!t) { closePanel(); return; }
    el.panel.classList.remove('hidden');
    panelDirty = true;
  }

  // ---------------------------------------------------------------- wave preview
  function refreshPreview(g) {
    const n = g.phase === 'prep' ? Math.min(g.wave + 1, FINAL_WAVE) : g.wave;
    const key = g.phase + ':' + n;
    if (key === previewKey) return;
    previewKey = key;
    el.wpChips.innerHTML = '';
    el.wpTitle.textContent = g.phase === 'prep' ? `WAVE ${n} INCOMING` : `WAVE ${n}`;
    for (const { type, count } of waveComp(n)) {
      const chip = document.createElement('span');
      chip.className = 'chip' + (FIRST_SEEN[type] === n ? ' new' : '');
      const cv = document.createElement('canvas');
      drawEnemyIcon(cv, type);
      const label = document.createElement('span');
      label.textContent = `×${count}`;
      chip.title = ENEMIES[type].name;
      chip.append(cv, label);
      el.wpChips.appendChild(chip);
    }
  }

  // ---------------------------------------------------------------- toasts + leaks
  function toast(html, hint, ms = 6000) {
    const d = document.createElement('div');
    d.className = 'toast';
    d.innerHTML = html + (hint ? `<span class="hint">${hint}</span>` : '');
    el.toasts.appendChild(d);
    while (el.toasts.children.length > 3) el.toasts.removeChild(el.toasts.firstChild);
    setTimeout(() => { d.remove(); }, ms);
    sfx.toast();
  }

  function feed(events, g) {
    for (const e of events) {
      if (e.kind === 'leak') {
        const d = document.createElement('div');
        d.className = 'leak-entry';
        d.innerHTML = `<b>${e.name}</b> reached the Heartwood −${e.leak}<div class="why">wave ${g.wave}</div>`;
        el.leakLog.prepend(d);
        leaks.push({ node: d, born: performance.now() });
        while (el.leakLog.children.length > 5) el.leakLog.removeChild(el.leakLog.lastChild);
      } else if (e.kind === 'wavestart') {
        if (e.boss) {
          toast('<b>The Blightlord approaches.</b>', ENEMIES.blightlord.hint, 8000);
        } else {
          for (const [type, w] of Object.entries(FIRST_SEEN)) {
            if (w === e.n) toast(`<b>${ENEMIES[type].name}</b> emerges.`, ENEMIES[type].hint, 8000);
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------- hint bar
  function refreshHint(g, state) {
    let text = '';
    if (state.armed) {
      text = `Placing ${TOWERS[state.armed].name} — click a glowing spot · right-click or Esc to cancel`;
    } else if (g.phase === 'prep' && g.wave < FINAL_WAVE) {
      const n = g.wave + 1;
      let first = null;
      for (const [type, w] of Object.entries(FIRST_SEEN)) if (w === n) first = type;
      if (n === 10 || n === 20 || n === 30) text = ENEMIES.blightlord.hint;
      else if (first) text = ENEMIES[first].hint;
    }
    if (!text) {
      tipT -= 1;
      if (tipT <= 0) { tipT = 600; tipIdx = (tipIdx + 1) % TIPS.length; }
      text = TIPS[tipIdx];
    }
    if (el.hintBar.textContent !== text) el.hintBar.textContent = text;
  }

  // ---------------------------------------------------------------- end + help
  function showEnd(g, won) {
    el.endOverlay.classList.remove('hidden');
    el.endTitle.textContent = won ? 'THE GARDEN HOLDS' : 'THE LIGHT WENT OUT';
    el.endTitle.className = won ? 'won' : 'lost';
    el.endSub.innerHTML = won
      ? `All ${FINAL_WAVE} waves repelled with <b>${Math.max(0, Math.floor(g.lives))}</b> light remaining.<br>Kills ${g.stats.kills} · gold earned ${Math.round(g.stats.goldEarned)} · leaks ${g.stats.leaks}`
      : `The blight broke through at wave <b>${g.wave}</b> of ${FINAL_WAVE}.<br>Kills ${g.stats.kills} · towers built ${g.stats.built} · leaks ${g.stats.leaks}`;
  }

  function buildHelp() {
    let h = '<h3>The garden</h3><p>Defend the Heartwood through 30 waves. Build on glowing spots, upgrade to change how towers fight, and start waves early for bonus gold. Every leak costs light; at zero light, the garden falls.</p>';
    h += '<h3>Towers</h3>';
    for (const id of TOWER_IDS) {
      const d = TOWERS[id];
      h += `<div class="row"><b>${d.name} (${d.cost})</b><span>${d.desc}</span></div>`;
    }
    h += '<h3>The blight</h3>';
    for (const e of Object.values(ENEMIES)) {
      if (e.hint) h += `<div class="row"><b>${e.name}</b><span>${e.hint}</span></div>`;
    }
    h += '<h3>Mechanics</h3>'
      + '<div class="row"><b>Armor</b><span>Flat damage reduction per hit. Acid shreds it; mortar siege shells and web chip ignore it.</span></div>'
      + '<div class="row"><b>Flying</b><span>Moths pass over webs, pools and ground-only towers (acid without Skyfire, mortar, snare).</span></div>'
      + '<div class="row"><b>Burrow</b><span>Dune Burrowers are untouchable underground unless a Lantern Cap reveals them.</span></div>'
      + '<div class="row"><b>Phase</b><span>Ash Wraiths fade out of reality on a cycle — burst damage while they are here.</span></div>'
      + '<div class="row"><b>Enrage</b><span>Blightlords below 35% health gain speed and armor. Bring kill pressure, not chip damage.</span></div>'
      + '<div class="row"><b>Split / Burst</b><span>Slimes split into Spites on death. Sporelings stun nearby towers when they die.</span></div>'
      + '<div class="row"><b>Leech aura</b><span>Blood Leeches heal every enemy nearby. Focus them down.</span></div>'
      + '<div class="row"><b>Undo</b><span>U reverts your last build / upgrade / sell during prep or pause.</span></div>';
    h += '<h3>Controls</h3>'
      + '<div class="row"><b>Click / 1–8</b><span>Select a tower, then click a spot to build.</span></div>'
      + '<div class="row"><b>Space</b><span>Pause. U undo · Enter start wave early · F game speed.</span></div>'
      + '<div class="row"><b>H / M / Esc</b><span>Help · mute · cancel selection.</span></div>';
    el.helpBody.innerHTML = h;
  }
  buildHelp();

  el.btnHelp.addEventListener('click', () => handlers.onHelp());
  el.btnHelpClose.addEventListener('click', () => handlers.onHelp());
  el.btnStart.addEventListener('click', () => handlers.onStart());
  el.btnAgain.addEventListener('click', () => handlers.onRestart());
  el.btnPause.addEventListener('click', () => handlers.onPause());
  el.btnMute.addEventListener('click', () => handlers.onMute());
  el.btnEarly.addEventListener('click', () => handlers.onEarly());
  document.querySelectorAll('.speed').forEach(b => {
    b.addEventListener('click', () => handlers.onSpeed(Number(b.dataset.speed)));
  });

  // ---------------------------------------------------------------- public api
  return {
    toast,
    feed,
    showEnd,
    selectTower,
    setArmed(id) { armed = id; },
    getArmed() { return armed; },
    getSelected() { return selected; },
    setPaused(p) { el.btnPause.textContent = p ? '▶' : '⏸'; el.btnPause.classList.toggle('active', p); },
    setSpeed(n) {
      document.querySelectorAll('.speed').forEach(b => b.classList.toggle('active', Number(b.dataset.speed) === n));
    },
    setMuted(m) { el.btnMute.textContent = m ? '♪✕' : '♪'; el.btnMute.classList.toggle('active', m); },
    setHelpVisible(v) { el.helpOverlay.classList.toggle('hidden', !v); },
    hideTitle() { el.titleOverlay.classList.add('hidden'); },
    tick(g, state) {
      lastG = g;
      el.gold.textContent = Math.floor(g.gold);
      el.lives.textContent = Math.max(0, Math.floor(g.lives));
      el.wave.textContent = `${g.wave}/${FINAL_WAVE}`;
      el.statGold.classList.toggle('low', g.gold < 50);
      el.statLives.classList.toggle('hurt', g.lives <= 5 && g.phase !== 'lost');
      let pt;
      if (g.phase === 'won') pt = 'VICTORY';
      else if (g.phase === 'lost') pt = 'DEFEAT';
      else if (state.paused) pt = 'PAUSED';
      else if (g.phase === 'prep') pt = `PREP ${Math.ceil(g.prepT)}s`;
      else pt = `WAVE ${g.wave} — ${g.enemies.length + g.queue.length} left`;
      if (el.phaseText.textContent !== pt) el.phaseText.textContent = pt;

      for (const [id, b] of palBtns) {
        b.classList.toggle('selected', state.armed === id);
        b.classList.toggle('cant', g.gold < TOWERS[id].cost);
      }
      const showEarly = g.phase === 'prep' && !state.film;
      el.btnEarly.classList.toggle('hidden', !showEarly);
      if (showEarly) el.earlyBonus.textContent = `+${Math.floor(g.prepT * 2)}`;
      btnUndo.style.opacity = (g.phase === 'prep' || state.paused) ? '1' : '0.4';

      refreshPreview(g);
      refreshHint(g, state);
      if (selected) {
        const bucket = Math.floor(g.gold / 10);
        if (panelDirty || bucket !== lastGoldBucket) {
          lastGoldBucket = bucket;
          panelDirty = false;
          refreshPanel();
        }
      }
      const now = performance.now();
      while (leaks.length && now - leaks[0].born > 12000) {
        leaks.shift().node.remove();
      }
    },
  };
}
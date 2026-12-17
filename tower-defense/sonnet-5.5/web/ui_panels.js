// LAST REEF — sidebar panels: context (inspector / card detail / hint), next-wave preview, leak log.
// Functions take the UI instance so they can share refs/state; the per-frame updaters only touch DOM on change.
import { TOWERS, ENEMIES, CFG, WAVES } from './data.js';
import { towerIcon, enemyIcon, SVG } from './ui_icons.js';
import * as I from './ui_info.js';
import { T, H, C, S, A, refsOf } from './ui_util.js';

const { esc, num, r0, f1 } = I;

const cellHtml = (c, p, i) =>
  `<div class="cell${c.big ? ' big' : ''}"><span class="ck">${esc(c.k)}</span><b class="cv" data-r="${p}v${i}">${esc(c.v)}</b><span class="cs" data-r="${p}s${i}">${esc(c.sub || '')}</span></div>`;

function combosHtml(id) {
  const D = TOWERS[id], list = (D && D.combos) || [];
  if (!list.length) return '';
  return `<div class="combos"><div class="cb-h">Pairs well with</div>${list.map(([o, txt]) => {
    const O = TOWERS[o]; if (!O) return '';
    return `<div class="cb" style="--oc:${O.color}"><span class="cb-ic" data-type="${o}"></span><span class="cb-t"><b>${esc(O.short || O.name)}</b> ${esc(txt)}</span></div>`;
  }).join('')}</div>`;
}
function comboIcons(box) {
  box.querySelectorAll('.cb-ic').forEach((n) => { if (!n.firstChild) n.appendChild(towerIcon(n.dataset.type, 26)); });
}

function eta(ui, g, need) {
  const e = ui.etaStr(g, need);
  return e ? ` <span class="eta">${e}</span>` : '';
}

// ------------------------------------------------------------------ context panel
export function updContext(ui, g, now) {
  const st = ui.state, R = ui.refs;
  let mode = 'hint', cardId = null;
  if (ui.hoverCard && TOWERS[ui.hoverCard]) { mode = 'card'; cardId = ui.hoverCard; }
  else if (st.placing && TOWERS[st.placing]) { mode = 'card'; cardId = st.placing; }
  else if (st.selected) mode = 'tower';
  C(R.ctxHint, 'hide', mode !== 'hint');
  C(R.ctxCard, 'hide', mode !== 'card');
  C(R.inspector, 'hide', mode !== 'tower');
  C(R.ctx, 'is-tower', mode === 'tower');
  C(R.ctx, 'hide', st.film && mode === 'hint');
  if (mode === 'card') updCard(ui, g, cardId);
  else if (mode === 'tower') updInspector(ui, g, now);
  else ui._cardKey = ui._inspKey = null;
}

function updCard(ui, g, id) {
  const armed = ui.state.placing === id;
  const key = id + (armed ? '!' : '');
  const box = ui.refs.ctxCard;
  if (ui._cardKey !== key) {
    ui._cardKey = key;
    const D = TOWERS[id], s = I.computeStats(id, []);
    const cells = I.statCells(id, s, null);
    const U = D.upgrades;
    const tier = (code, lbl, cls) => `<div class="tr ${cls || ''}"><span class="tb ${lbl === 'A' ? 'a' : lbl === 'B' ? 'b' : ''}">${lbl}</span><b>${esc(U[code].name)}</b><i>${U[code].cost}</i><span class="td">${esc(U[code].desc)}</span></div>`;
    box.style.setProperty('--tc', D.color);
    box.innerHTML = `
      <div class="ih"><span class="ih-icon" data-r="icon"></span>
        <div class="ih-txt"><div class="ih-name">${esc(D.name)}</div><div class="ih-sub">${esc(D.role)}</div></div>
        <div class="cd-cost"><span class="coin">${SVG.coin}</span>${D.cost}</div></div>
      <p class="blurb">${esc(D.blurb)}</p>
      <div class="chips"><span class="chip hits">${esc(I.hitsLabel(id, s))}</span><span class="chip">Hotkey <kbd>${D.key}</kbd></span></div>
      <div class="cells">${cells.map((c, i) => cellHtml(c, 'c', i)).join('')}</div>
      <div class="tree">
        ${tier('1', '1')}${tier('2a', 'A', 'fork')}${tier('2b', 'B', 'fork')}
        <div class="tr cap"><span class="tb">3</span><span class="td">Capstone: <b>${esc(U['3a'].name)}</b> (A) or <b>${esc(U['3b'].name)}</b> (B), ${U['3a'].cost}</span></div>
      </div>
      ${combosHtml(id)}
      <div class="cd-aff" data-r="aff"></div>
      <div class="cd-foot">${armed ? 'Click a glowing pad to place · <kbd>Shift</kbd>+click keeps placing · right-click cancels' : `Click the card or press <kbd>${D.key}</kbd>, then click a pad.`}</div>`;
    const r = ui._cardRefs = refsOf(box);
    r.icon.appendChild(towerIcon(id, 48));
    comboIcons(box);
    ui._cardCost = D.cost;
  }
  const need = ui._cardCost - g.gold, r = ui._cardRefs;
  if (need > 0) { C(r.aff, 'poor', true); H(r.aff, `Not enough gold: need <b>${Math.ceil(need)} more</b>${eta(ui, g, need)}`); }
  else { C(r.aff, 'poor', false); H(r.aff, 'You can afford this'); }
}

function buildInspector(ui, g, t) {
  const D = TOWERS[t.type], box = ui.refs.inspector;
  const choices = g.upgradeInfo(t);
  const c1 = I.statCells(t.type, t.s, t), c2 = I.liveRow2(g, t);
  const hasMode = t.type !== 'lantern' && t.type !== 'clam' && t.type !== 'jelly' && !(t.type === 'urchin' && !t.s.volley);
  const last = t.ups.length ? D.upgrades[t.ups[t.ups.length - 1]] : null;
  const pips = [0, 1, 2].map((i) => `<i class="pip${i < t.level ? ' on' : ''}${i === 1 && t.branch ? ' br-' + t.branch : ''}"></i>`).join('');
  const path = t.ups.map((c) => `<span class="pth">${esc(D.upgrades[c].name)}</span>`).join('<span class="sep">›</span>');
  const ups = choices.map((c, i) => {
    const keyL = choices.length === 2 ? (c.code.endsWith('a') ? 'A' : 'B') : 'U';
    const tier = c.code === '1' ? 'Tier 1' : 'Tier ' + c.code[0] + c.code[1].toUpperCase();
    const dl = I.upgradeDeltas(t, c.code).map((d) => `<span class="dl ${d.up ? 'up' : 'dn'}">${d.label} ${d.from}<i>→</i>${d.to}</span>`).join('');
    return `<button class="up ${keyL === 'B' ? 'kb' : ''}" data-code="${c.code}" data-key="${keyL}">
      <span class="up-key">${keyL}</span>
      <span class="up-name">${esc(c.name)}<small>${tier}</small></span>
      <span class="up-cost" data-r="ucost${i}"><span class="coin">${SVG.coin}</span>${c.cost}</span>
      <span class="up-desc">${esc(c.desc)}</span>
      ${dl ? `<span class="up-dl">${dl}</span>` : ''}
      <span class="up-need" data-r="uneed${i}"></span>
    </button>`;
  }).join('');
  const forkHint = choices.length === 2 ? '<div class="fork-hint">Choose a path (permanent): <kbd>A</kbd> or <kbd>B</kbd></div>' : '';
  box.style.setProperty('--tc', D.color);
  box.innerHTML = `
    <div class="ih"><span class="ih-icon" data-r="icon"></span>
      <div class="ih-txt"><div class="ih-name">${esc(D.name)}</div>
        <div class="ih-sub"><span class="pips">${pips}</span><span data-r="tierl">${t.level === 0 ? 'Base' : 'Tier ' + t.level + (t.branch ? t.branch.toUpperCase() : '')}${last ? ' · ' + esc(last.name) : ''}</span></div></div>
      <button class="x" data-act="deselect" title="Deselect (Esc)">✕</button></div>
    <div class="act" data-r="act"><b data-r="acth"></b><span data-r="acts"></span></div>
    <div class="buffs" data-r="buffs"></div>
    <div class="cells">${c1.map((c, i) => cellHtml(c, 'a', i)).join('')}</div>
    <div class="cells row2">${c2.map((c, i) => cellHtml(c, 'b', i)).join('')}</div>
    <p class="blurb sm">${esc(last ? last.desc : D.blurb)}</p>
    ${hasMode ? `<div class="moderow"><span class="ml">Targeting</span><button class="mb" data-act="mode-" title="Previous mode">◀</button><b data-r="mode"></b><button class="mb" data-act="mode+" title="Next mode (T)">▶</button><kbd>T</kbd></div>` : ''}
    ${forkHint}
    <div class="ups">${ups || '<div class="maxed">Fully evolved. Nothing left to upgrade.</div>'}</div>
    <button class="sell" data-act="sell" data-r="sell"><span data-r="sellt">Sell</span><kbd>S</kbd></button>
    <div class="undoh" data-r="undoh"></div>
    ${combosHtml(t.type)}`;
  const r = ui._inspRefs = refsOf(box);
  r.icon.appendChild(towerIcon(t.type, 50));
  comboIcons(box);
  ui._inspChoices = choices;
  ui._inspN1 = c1.length; ui._inspN2 = c2.length;
}

function updInspector(ui, g, now) {
  const t = ui.state.selected, st = ui.state;
  const key = t.uid + ':' + t.ups.join(',');
  if (ui._inspKey !== key) { ui._inspKey = key; buildInspector(ui, g, t); ui._sellArm = null; }
  const r = ui._inspRefs;
  const a = I.activity(g, t);
  A(r.act, 'data-k', a.k);
  T(r.acth, a.head); T(r.acts, a.sub);
  const bl = I.buffLines(t);
  T(r.buffs, bl.join(' · ')); C(r.buffs, 'on', bl.length > 0);
  const c1 = I.statCells(t.type, t.s, t), c2 = I.liveRow2(g, t);
  for (let i = 0; i < ui._inspN1; i++) { const c = c1[i]; if (!c) continue; T(r['av' + i], c.v); T(r['as' + i], c.sub || ''); C(r['av' + i], 'buff', c.buff); }
  for (let i = 0; i < ui._inspN2; i++) { const c = c2[i]; if (!c) continue; T(r['bv' + i], c.v); T(r['bs' + i], c.sub || ''); }
  if (r.mode) { T(r.mode, I.MODE_LABEL[t.mode] || t.mode); A(r.mode.parentNode, 'title', 'Aims at the enemy ' + (I.MODE_HINT[t.mode] || '') + '. T cycles.'); }
  // upgrades: explicit affordability
  const ch = ui._inspChoices;
  for (let i = 0; i < ch.length; i++) {
    const need = ch[i].cost - g.gold, btn = r['uneed' + i].parentNode;
    C(btn, 'poor', need > 0);
    if (need > 0) H(r['uneed' + i], `Need <b>${Math.ceil(need)} more</b>${eta(ui, g, need)}`); else H(r['uneed' + i], '');
    C(r['ucost' + i], 'bad', need > 0);
  }
  // sell (inline confirm)
  const armed = ui._sellArm && ui._sellArm.uid === t.uid && now < ui._sellArm.until;
  if (!armed) ui._sellArm = null;
  const v = g.sellValue(t);
  T(r.sellt, armed ? `Click again to sell · +${v}` : `Sell · +${v} gold`);
  C(r.sell, 'confirm', armed);
  const nU = g.undoStack ? g.undoStack.length : 0;
  T(r.undoh, st.paused ? (nU ? `Paused: Z undoes your last action (${nU} available)` : 'Paused: changes can be undone with Z until you resume') : 'Pause (Space) to build and undo freely');
}

export function onInspectorClick(ui, e) {
  const b = e.target.closest('button'); if (!b) return false;
  if (b.classList.contains('up')) { ui.upgradeSelected(b.dataset.code); return true; }
  const act = b.dataset.act;
  if (act === 'sell') { ui.sellSelected(); return true; }
  if (act === 'deselect') { ui.deselect(); return true; }
  if (act === 'mode+') { ui.cycleMode(1); return true; }
  if (act === 'mode-') { ui.cycleMode(-1); return true; }
  return false;
}

// ------------------------------------------------------------------ next wave preview
export function updWave(ui, g, now) {
  const R = ui.refs;
  const n = g.wave >= CFG.totalWaves ? 0 : g.wave + 1;
  if (now - (ui._covT || 0) > 250) { ui._cov = I.coverage(g); ui._covT = now; }
  const cov = ui._cov || I.coverage(g);
  const key = n + ':' + I.coverageKey(cov);
  if (ui._wkey !== key) {
    ui._wkey = key;
    const pv = n ? I.wavePreview(n) : null;
    ui._wpv = pv;
    T(R.wn, n || '—');
    C(R.wboss, 'on', !!(pv && pv.boss));
    C(R.wavePanel, 'boss', !!(pv && pv.boss));
    if (!pv) {
      R.wbody.innerHTML = `<div class="wend">${g.phase === 'won' ? 'All 30 waves cleared.' : 'The final wave is on the field. Hold the line!'}</div>`;
    } else {
      const adv = I.waveAdvice(pv, cov);
      R.wbody.innerHTML = `
        <div class="wgs">${pv.groups.map((gr) => `
          <div class="wg${gr.boss ? ' boss' : ''}">
            <span class="wg-ic" data-type="${gr.type}"></span>
            <div class="wg-main">
              <div class="wg-top"><b style="color:${gr.def.color === '#3a3552' ? '#b9a8e6' : gr.def.color === '#5b4a2a' ? '#d8b878' : gr.def.color === '#4a3a4e' ? '#d0a8d8' : gr.def.color}">${esc(gr.def.name)}</b><span class="wg-n">×${gr.count}</span></div>
              <div class="wg-tags">${gr.tags.map((tg) => `<span class="tag ${I.tagClass(tg)}">${esc(tg)}</span>`).join('')}<span class="hp">${num(gr.hpEach)} hp</span></div>
            </div></div>`).join('')}</div>
        <div class="wtot"><span><b>${pv.total}</b> enemies</span><span>≈ <b>${num(pv.hp)}</b> total HP</span></div>
        <ul class="advice">${adv.map((a) => `<li class="ad ${a.lvl}"><i>${a.lvl === 'warn' ? '!' : a.lvl === 'ok' ? '✓' : a.lvl === 'boss' ? '☠' : '•'}</i><span>${esc(a.text)}</span></li>`).join('')}</ul>`;
      R.wbody.querySelectorAll('.wg-ic').forEach((n2) => n2.appendChild(enemyIcon(n2.dataset.type, 26)));
    }
  }
  // live bits
  if (g.phase !== 'play') T(R.wcd, '');
  else if (!n) T(R.wcd, '');
  else T(R.wcd, g.wave === 0 ? `starts in ${Math.max(0, Math.ceil(g.nextWaveT))}s` : `in ${Math.max(0, Math.ceil(g.nextWaveT))}s`);
  const left = g.spawnQ ? Math.max(0, g.spawnQ.length - g.spawnHead) : 0;
  const nowN = g.enemies.length;
  T(R.wfield, g.wave === 0 ? 'Build time: nothing on the field yet.' : `On the field: ${nowN}${left ? ` · ${left} still to spawn` : ''} · wave ${g.wave}`);
}

// ------------------------------------------------------------------ leak log
export function updLeaks(ui, g, now) {
  const R = ui.refs, log = g.leakLog;
  const lastRec = log.length ? log[log.length - 1] : null;
  // live per-wave line: "so far" while the wave is on the field, final verdict once it has been cleared
  const liveW = g.phase === 'play' && g.wave > 0 && !ui._cleared[g.wave] && g.waveLeaks > 0;
  const sumKey = liveW ? 'live:' + g.wave + ':' + g.waveLeaks : ui.waveSum ? ui.waveSum.wave + ':' + ui.waveSum.lost + (ui.waveSum.open ? 'o' : '') : '';
  if (ui._lastRec !== lastRec || ui._lkLen !== log.length || ui._sumKey !== sumKey) {
    const prevT = ui._lkRenderedT || 0;
    ui._lastRec = lastRec; ui._lkLen = log.length; ui._sumKey = sumKey;
    ui._lkRenderedT = lastRec ? lastRec.t : -1;
    const groups = I.leakGroups(log, 5);
    const lost = g.stats.leaks ? log.reduce((s, r) => s + r.cost, 0) : 0;
    T(R.lsum, log.length ? `−${lost} lives · ${g.stats.leaks} leaks` : '');
    const ws = ui.waveSum;
    H(R.lwave, liveW ? `<span class="bad">Wave ${g.wave} so far: −${g.waveLeaks} ${g.waveLeaks === 1 ? 'life' : 'lives'}</span>` : ws ? (ws.lost ? `<span class="bad">Wave ${ws.wave}: −${ws.lost} ${ws.lost === 1 ? 'life' : 'lives'}${ws.open ? ' <i class="dim">(still fighting when the next wave began)</i>' : ''}</span>` : `<span class="good">Wave ${ws.wave}: clean, no leaks</span>`) : '');
    if (!groups.length) {
      R.lbody.innerHTML = '<div class="lk-empty">No leaks yet. When something gets through, the reason shows up here.</div>';
    } else {
      R.lbody.innerHTML = groups.map((gr, i) => {
        const def = ENEMIES[gr.type];
        const isNew = gr.t > prevT;
        return `<div class="lk${isNew ? ' new' : ''}${i === 0 ? ' first' : ''}">
          <div class="lk-top"><span class="lk-ic" data-type="${gr.type}"></span><b>${esc(def ? def.name : gr.type)}</b>${gr.count > 1 ? `<i class="lk-n">×${gr.count}</i>` : ''}<span class="lk-w">wave ${gr.wave}</span><span class="lk-cost">−${gr.cost}</span></div>
          ${gr.reasons.map((x) => `<div class="lk-why">${esc(x)}</div>`).join('')}
        </div>`;
      }).join('');
      R.lbody.querySelectorAll('.lk-ic').forEach((n2) => n2.appendChild(enemyIcon(n2.dataset.type, 20)));
    }
  }
}

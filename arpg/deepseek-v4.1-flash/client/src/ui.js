import { CLASSES, CLASS_ORDER, getClass, LEVEL_CAP, xpToNext } from '../../shared/classes.js';
import { RARITIES, RARITY_INDEX, SLOT_INFO, EQUIP_SLOTS, STAT_INFO, statLine, itemScore, LEGENDARIES } from '../../shared/items.js';
import { getZone, ZONE_ORDER } from '../../shared/zones.js';
import { emblemURL, skillIconURL, itemIconURL, potionIconURL } from './icons.js';

const RAR_COL = RARITIES.map(r => r.color);

const BUFF_META = {
  iron_skin: ['Iron Skin', '◆', '#ffd27a'], warhorn: ['Hearth Horn', '▲', '#ffc46b'], empower: ['Empowered', '✦', '#ffcf6b'],
  evade: ['Smoke Veil', '◇', '#b9a6ff'], dance: ['Nightfall', '✧', '#86f7da'], brace: ['Bracing', '▣', '#ffd27a'],
  burn: ['Burning', '▲', '#ff9a4a', 1], poison: ['Poisoned', '●', '#7be06a', 1], bleed: ['Bleeding', '▼', '#ff5a5a', 1],
  slow: ['Slowed', '▼', '#9fb8d8', 1], stun: ['Stunned', '✖', '#ffd27a', 1], weaken: ['Weakened', '▽', '#c8a6ff', 1],
  res_up: ['Aether Surge', '◈', '#6fb8ff'], hallowed: ['Hallowed', '✦', '#ffe08a'], haste: ['Hasted', '»', '#8ff5d0'],
  shield: ['Shielded', '⬢', '#8fc8ff'], retribution: ['Retribution', '◈', '#ffb86a']
};

const ZONE_BLURB = {
  town: 'The Last Hearth', mirefen: 'Where the Lanterns Sink', wolds: 'Fields of the Burned Harvest',
  reach: 'The Sun\'s Open Grave', sanctum: 'The Root Beneath the World'
};

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function fmtNum(n) { return Math.round(n).toLocaleString('en-US'); }
function pct(v) { return `${Math.round((v || 0) * 100)}%`; }
function fmtCd(sec) { return sec >= 10 ? String(Math.ceil(sec)) : (Math.ceil(sec * 10) / 10).toFixed(1); }

export class UI {
  constructor(app) {
    this.app = app;
    this.$ = (id) => document.getElementById(id);
    this.char = null; this.stats = null;
    this.hp = 0; this.res = 0;
    this.panel = null;
    this.trade = null; this.who = null; this.party = null; this.pending = [];
    this.near = { vendor: false, healer: false, lore: false, lootId: null, lootName: '', lootKind: '' };
    this._cache = {};
    this._tipItem = null;
    this._hoverTip = null;
    this._film = false;
    this._inviteSeq = 0;
    this._bind();
  }

  // ------------------------------------------------------------------ binding
  _bind() {
    const $ = this.$;
    const click = (id, fn) => { const el = $(id); if (el) el.addEventListener('click', (e) => { e.preventDefault(); fn(e); }); };
    click('btn-new', () => { this.app.audio && this.app.audio.sfx('uiClick'); this.showCreate(); });
    click('btn-continue', () => { this.app.audio && this.app.audio.sfx('uiClick'); this.app.actions.continue(); });
    click('btn-howto', () => { this.app.audio && this.app.audio.sfx('uiClick'); this.panel = 'lore'; this._renderPanel(); });
    click('btn-sound', () => { const m = this.app.actions.toggleSound(); this.setSoundLabel(m); });
    click('btn-create-back', () => { this.showTitle(this.app.saveInfo || null); });
    click('btn-create-go', () => this._submitCreate());
    $('char-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this._submitCreate(); } });
    click('btn-respawn', () => this.app.actions.respawn());
    click('btn-reload', () => { location.href = location.pathname; });
    $('pending-talent').addEventListener('click', () => { this.app.audio && this.app.audio.sfx('uiClick'); this.openPanel('talent'); });

    // class cards
    const cards = $('class-cards');
    cards.addEventListener('click', (e) => {
      const c = e.target.closest('.class-card');
      if (!c) return;
      this.selectedClass = c.dataset.cls;
      for (const el of cards.querySelectorAll('.class-card')) el.classList.toggle('sel', el === c);
      this.app.audio && this.app.audio.sfx('uiClick');
    });
    cards.addEventListener('dblclick', (e) => { if (e.target.closest('.class-card')) { const el = $('char-name'); el.focus(); } });

    // panel delegation
    const host = $('panel-host');
    host.addEventListener('click', (e) => this._onPanelClick(e));
    host.addEventListener('mouseover', (e) => this._onTipOver(e));
    host.addEventListener('mousemove', (e) => this._moveTip(e));
    host.addEventListener('mouseout', (e) => this._onTipOut(e));
    $('panel-scrim').addEventListener('click', () => this.closePanel());

    const bar = $('action-bar');
    bar.addEventListener('click', (e) => {
      const sk = e.target.closest('.skill');
      if (!sk) return;
      if (sk.classList.contains('potion')) this.app.actions.usePotion();
      else this.app.actions.cast(Number(sk.dataset.skill));
    });
    bar.addEventListener('mouseover', (e) => this._onTipOver(e));
    bar.addEventListener('mousemove', (e) => this._moveTip(e));
    bar.addEventListener('mouseout', (e) => this._onTipOut(e));

    const toasts = $('toasts');
    toasts.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tact]');
      if (!b) return;
      const act = b.dataset.tact;
      e.target.closest('.toast').remove();
      if (act === 'invite-accept') this.app.actions.acceptInvite();
      else if (act === 'invite-decline') this.app.actions.declineInvite();
      else if (act === 'trade-accept') this.app.actions.acceptTrade();
      else if (act === 'trade-decline') this.app.actions.declineTrade();
      else if (act === 'open-talents') this.openPanel('talent');
    });

    const chat = $('chat-input');
    chat.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        const text = chat.value.trim();
        chat.value = '';
        this.closeChat();
        if (text) this.app.actions.chat(text);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        chat.value = '';
        this.closeChat();
      }
    });
    chat.addEventListener('blur', () => { if (!chat.value) this.closeChat(); });
  }

  _submitCreate() {
    const name = this.$('char-name').value.trim();
    const cls = this.selectedClass || 'warden';
    const err = this.$('create-error');
    if (!/^[A-Za-z][A-Za-z0-9 '\-]{1,13}$/.test(name)) {
      err.textContent = 'Names must be 2–14 characters, begin with a letter, and use only letters, digits, spaces, apostrophes or dashes.';
      this.$('char-name').focus();
      return;
    }
    err.textContent = '';
    this.app.audio && this.app.audio.sfx('uiClick');
    this.app.actions.create(name, cls);
  }

  setSoundLabel(muted) {
    const b = this.$('btn-sound');
    if (b) b.textContent = muted ? 'Sound: Off' : 'Sound: On';
  }

  bootDone() {
    const b = this.$('boot');
    if (!b) return;
    b.classList.add('gone');
    setTimeout(() => b.remove(), 650);
  }

  // ------------------------------------------------------------------ title / create
  showTitle(save, onlineText) {
    this.$('title').classList.remove('hidden');
    this.$('create').classList.add('hidden');
    this.$('hud').classList.add('hidden');
    this.closePanel(true);
    const sc = this.$('btn-continue'), si = this.$('title-save');
    if (save && save.token) {
      sc.classList.remove('hidden');
      si.classList.remove('hidden');
      const cls = getClass(save.cls);
      si.innerHTML = `Welcome back, <b>${esc(save.name || 'Wayfarer')}</b> — ${esc(cls.name)} · Level ${save.level || 1} · ${esc(getZone(save.zone || 'town').name)}`;
    } else {
      sc.classList.add('hidden');
      si.classList.add('hidden');
    }
    if (onlineText !== undefined) this.setTitleOnline(onlineText);
  }

  setTitleOnline(text) { const el = this.$('title-online'); if (el) el.textContent = text; }

  showCreate() {
    this.$('title').classList.add('hidden');
    this.$('create').classList.remove('hidden');
    this.$('create-error').textContent = '';
    const cards = this.$('class-cards');
    if (!cards.dataset.built) {
      cards.dataset.built = '1';
      cards.innerHTML = CLASS_ORDER.map((id) => {
        const c = CLASSES[id];
        const pills = [
          `${c.hp} Health`, `${c.res} ${c.resName}`, `${c.armor} Armor`, `${c.power} Power`, `${Math.round(c.speed)} Speed`
        ].map(p => `<span class="cc-pill">${esc(p)}</span>`).join('');
        const skills = c.skills.map((s) => `<div class="cc-skill ${s.unlock > 1 ? 'lock' : ''}"><img src="${skillIconURL(s.id, id)}" alt=""><b>${esc(s.name)}</b>${s.unlock > 1 ? `<span class="lv">Lv ${s.unlock}</span>` : '<span class="lv">Start</span>'}</div>`).join('');
        return `<div class="class-card ${id === 'warden' ? 'sel' : ''}" data-cls="${id}" style="--cc:${c.color}">
          <img class="cc-emblem" src="${emblemURL(id)}" alt="">
          <div class="cc-name">${esc(c.name)}</div>
          <div class="cc-role">${esc(c.role)}</div>
          <div class="cc-epithet">${esc(c.epithet)}</div>
          <div class="cc-desc">${esc(c.desc)}</div>
          <div class="cc-stats">${pills}</div>
          <div class="cc-skills">${skills}</div>
        </div>`;
      }).join('');
    }
    if (!this.selectedClass) this.selectedClass = 'warden';
    for (const el of cards.querySelectorAll('.class-card')) el.classList.toggle('sel', el.dataset.cls === this.selectedClass);
    const inp = this.$('char-name');
    inp.value = '';
    setTimeout(() => inp.focus(), 60);
  }

  showHud() {
    this.$('title').classList.add('hidden');
    this.$('create').classList.add('hidden');
    this.$('hud').classList.remove('hidden');
    this.$('disc-text').textContent = 'Reconnecting to the vale…';
    this.$('btn-reload').classList.add('hidden');
    this.$('disconnect-overlay').classList.add('hidden');
    this._cache = {};
  }

  setIdentity(w) {
    this.cls = w.cls; this.cid = w.cid; this.name = w.name;
    const c = getClass(w.cls);
    this.$('unit-emblem').src = emblemURL(w.cls);
    this.$('unit-name').textContent = w.name;
    this.$('unit-cls').textContent = c.name;
    const frame = document.querySelector('.unit-frame');
    frame.style.setProperty('--cls', c.color);
    frame.style.setProperty('--res', c.resourceColor);
    this._buildSkillBar(c);
  }

  _buildSkillBar(c) {
    const bar = this.$('action-bar');
    const html = c.skills.map((s, i) => `<button class="skill" data-skill="${i}" style="--sc:${s.col || c.color}" aria-label="${esc(s.name)}">
        <img class="sk-ic" src="${skillIconURL(s.id, c.id)}" alt="" draggable="false">
        <span class="key">${i + 1}</span>
        <span class="cost">${s.cost ? s.cost : '+' + (s.gain || 0)}</span>
        <span class="cd hidden"></span>
      </button>`).join('') + `<button class="skill potion sep" data-potion="1" aria-label="Hearth Elixir" style="--sc:#ff8a6a">
        <img class="sk-ic" src="${potionIconURL()}" alt="" draggable="false">
        <span class="key">Q</span>
        <span class="cost">Elixir</span>
        <span class="count">0</span>
        <span class="cd hidden"></span>
      </button>`;
    bar.innerHTML = html;
    this._slots = Array.from(bar.querySelectorAll('.skill'));
    this._slotCache = {};
  }

  // ------------------------------------------------------------------ state from server
  onState(msg) {
    const ch = msg.char;
    this.char = ch;
    this.stats = msg.stats;
    this.hp = msg.hp; this.res = msg.res;
    this.pending = ch.pendingChoices || [];
    this.inv = ch.inventory || [];
    this.eq = ch.equipment || {};
    const pt = this.$('pending-talent');
    if (this.pending.length) {
      pt.classList.remove('hidden');
      pt.textContent = `✦ Talent choice awaits — press T (${this.pending.length})`;
    } else pt.classList.add('hidden');
    if (this.panel) this._renderPanel();
    if (this._film) return;
  }

  onStateSoft(you) {
    // cheap per-snapshot updates that don't come with a full 'st'
    if (this.char) {
      this.char.xp = you.xp; this.char.xpNext = you.xn;
      if (this.char.level !== you.lv) { this.char.level = you.lv; if (this.panel === 'char' || this.panel === 'talent') this._renderPanel(); }
    }
  }

  // ------------------------------------------------------------------ per-frame HUD update
  updateFrame(f) {
    const c = this._cache;
    const you = f.you;
    if (!you || !this.char) return;
    // bars
    const hp = Math.max(0, you.hp), mhp = Math.max(1, you.mhp), res = Math.max(0, you.res), mr = Math.max(1, you.mr);
    const hpKey = `${hp}|${mhp}`;
    if (c.hpKey !== hpKey) {
      c.hpKey = hpKey;
      this.$('bar-hp').style.width = `${Math.max(0, Math.min(100, (hp / mhp) * 100))}%`;
      this.$('txt-hp').textContent = `${fmtNum(hp)} / ${fmtNum(mhp)}`;
    }
    const resKey = `${Math.round(res)}|${mr}`;
    if (c.resKey !== resKey) {
      c.resKey = resKey;
      this.$('bar-res').style.width = `${Math.max(0, Math.min(100, (res / mr) * 100))}%`;
      this.$('txt-res').textContent = `${Math.round(res)} / ${mr}`;
    }
    const xpKey = `${you.xp}|${you.xn}|${you.lv}`;
    if (c.xpKey !== xpKey) {
      c.xpKey = xpKey;
      const frac = you.xn > 0 ? Math.max(0, Math.min(1, you.xp / you.xn)) : 1;
      this.$('bar-xp').style.width = `${frac * 100}%`;
      this.$('txt-xp').textContent = you.lv >= LEVEL_CAP ? 'Level 12 · Maximum' : `${fmtNum(you.xp)} / ${fmtNum(you.xn)} XP`;
      this.$('unit-lv').textContent = `Lv ${you.lv}`;
    }
    // skills
    const cls = getClass(this.cls);
    const skills = cls.skills;
    for (let i = 0; i < skills.length; i++) {
      const s = skills[i], el = this._slots && this._slots[i];
      if (!el) continue;
      const sc = this._slotCache[i] || (this._slotCache[i] = { cls: '', cd: null, num: null, poor: null });
      const locked = you.lv < (s.unlock || 1);
      const cd = Math.max(0, (you.cds && you.cds[i]) || 0);
      const poor = !locked && cd <= 0 && res + 0.5 < (s.cost || 0);
      const cdC = el.querySelector('.cd');
      const stateCls = locked ? 'locked' : '';
      if (sc.cls !== stateCls) { sc.cls = stateCls; el.classList.toggle('locked', locked); }
      if (sc.poor !== poor) { sc.poor = poor; el.classList.toggle('poor', poor); }
      if (locked) {
        const key = 'L' + (s.unlock || 1);
        if (sc.num !== key) { sc.num = key; sc.cd = null; cdC.classList.remove('hidden'); cdC.innerHTML = `<span class="lk">Lv ${s.unlock || 1}</span>`; cdC.style.background = ''; }
      } else if (cd > 0.04) {
        const frac = Math.min(1, cd / Math.max(0.05, s.cd || 1));
        cdC.classList.remove('hidden');
        cdC.style.background = `conic-gradient(rgba(4,6,10,0.8) ${frac * 360}deg, rgba(4,6,10,0.3) 0)`;
        const txt = fmtCd(cd);
        if (sc.num !== txt) { sc.num = txt; cdC.textContent = txt; }
      } else if (sc.num !== null) {
        sc.num = null; cdC.classList.add('hidden'); cdC.textContent = ''; cdC.style.background = '';
      }
    }
    // potion slot
    const pel = this._slots && this._slots[skills.length];
    if (pel) {
      const pc = this._slotCache.potion || (this._slotCache.potion = {});
      const potions = this.char.potions || 0;
      if (pc.n !== potions) { pc.n = potions; pel.querySelector('.count').textContent = potions; pel.classList.toggle('empty', potions <= 0); }
      const pt = you.pt || 0;
      const pcd = pel.querySelector('.cd');
      if (pt > 0.04) {
        pcd.classList.remove('hidden'); pcd.style.background = `conic-gradient(rgba(4,6,10,0.8) ${Math.min(1, pt / 3.5) * 360}deg, rgba(4,6,10,0.3) 0)`;
        const txt = fmtCd(pt);
        if (pc.cd !== txt) { pc.cd = txt; pcd.textContent = txt; }
      } else if (pc.cd !== null) { pc.cd = null; pcd.classList.add('hidden'); pcd.textContent = ''; pcd.style.background = ''; }
    }
    // buffs
    const buffs = f.buffs || [];
    const bkey = buffs.map(b => `${b[0]}:${Math.ceil(b[1])}`).join(',');
    if (c.bkey !== bkey) {
      c.bkey = bkey;
      this.$('buffs').innerHTML = buffs.map(([id, t]) => {
        const m = BUFF_META[id] || [id, '◆', '#ffd98a'];
        return `<span class="buff-chip ${m[3] ? 'debuff' : ''}" style="--bc:${m[2]}"><i>${m[1]}</i>${esc(m[0])} <span class="bt">${Math.ceil(t)}s</span></span>`;
      }).join('');
    }
    // party cards
    const party = f.party || [];
    const pkey = party.map(m => `${m.cid}:${m.hp}:${m.mhp}:${m.online}:${m.dead}:${m.zone}`).join('|');
    if (c.pkey !== pkey) {
      c.pkey = pkey;
      this.$('party-hud').innerHTML = party.length < 1 ? '' : party.map((m) => {
        if (m.cid === this.cid) return '';
        const cls = getClass(m.cls);
        const frac = m.online && !m.dead ? Math.max(0, Math.min(100, (m.hp / Math.max(1, m.mhp)) * 100)) : 0;
        return `<div class="party-card ${m.online ? '' : 'off'} ${m.dead ? 'dead' : ''}">
          <img class="pc-emblem" src="${emblemURL(m.cls)}" alt="">
          <div class="pc-main">
            <div class="pc-row"><span class="pc-name">${esc(m.name)}</span><span class="pc-lv">${esc(cls.name)} · Lv ${m.level}${m.online ? '' : ' · offline'}${m.dead ? ' · fallen' : ''}</span></div>
            <div class="pc-bar"><div class="pc-fill" style="width:${frac}%"></div></div>
          </div>
        </div>`;
      }).join('');
    }
    // boss bar
    this._updateBoss(f.boss, f.bn || 0);
    // minimap labels + online
    const onlineKey = `${f.oc}|${f.hum}|${f.ping}`;
    if (c.onlineKey !== onlineKey) {
      c.onlineKey = onlineKey;
      this.$('online-widget').innerHTML = `<span class="dot"></span><span>${f.oc} in the vale</span>${f.hum !== undefined ? `<span class="ping">· ${f.hum} wayfarer${f.hum === 1 ? '' : 's'}</span>` : ''}${f.ping ? `<span class="ping">· ${f.ping} ms</span>` : ''}`;
    }
    if (c.miniKey !== f.zoneId) {
      c.miniKey = f.zoneId;
      this.$('mini-zone').textContent = getZone(f.zoneId).name;
      this.$('mini-online').textContent = getZone(f.zoneId).safe ? 'Safe haven' : (f.zoneId === 'sanctum' ? 'Boss' : 'Hunt');
    }
    // death overlay
    const dead = you.alive === 0;
    if (c.dead !== dead) {
      c.dead = dead;
      this.$('death-overlay').classList.toggle('hidden', !dead);
    }
    if (dead) {
      const rsp = you.rsp || 0;
      const key = rsp > 0 ? `t${Math.ceil(rsp * 10)}` : 'ready';
      if (c.rspKey !== key) {
        c.rspKey = key;
        this.$('death-timer').textContent = rsp > 0 ? `Your body reforms in ${rsp.toFixed(1)}s` : 'The lantern-light is ready to take you back.';
        const btn = this.$('btn-respawn');
        btn.disabled = rsp > 0;
        btn.textContent = rsp > 0 ? 'Rise Again' : 'Rise Again';
      }
    }
    // zone banner is driven by banner(); film-mode hides the whole HUD
  }

  _updateBoss(boss, bn) {
    const c = this._cache;
    const bar = this.$('boss-bar');
    if (boss) {
      if (c.bossShown !== true) { c.bossShown = true; bar.classList.remove('hidden'); }
      const ph = boss.ph || 1;
      const key = `${boss.hp}|${boss.mhp}|${ph}|${boss.w}|${boss.tr}|${boss.n}`;
      if (c.bossKey !== key) {
        c.bossKey = key;
        bar.classList.toggle('ph2', ph === 2); bar.classList.toggle('ph3', ph >= 3);
        this.$('boss-name').textContent = boss.n || 'The Gloamroot';
        this.$('boss-phase').textContent = ph === 3 ? 'Phase III · Withering Crown' : ph === 2 ? 'Phase II · Blight Bloom' : 'Phase I · Rootbound';
        const frac = Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.mhp)) * 100));
        this.$('boss-fill').style.width = `${frac}%`;
        this.$('boss-text').textContent = `${fmtNum(boss.hp)} / ${fmtNum(boss.mhp)}`;
        let note = '';
        if (boss.tr > 0.05) note = 'The Gloamroot is stirring…';
        else if (ph === 2 && boss.w) note = 'Warded by the Blight Blooms — cut them down to break the ward!';
        else if (ph === 2) note = 'The blooms are spent — strike now!';
        else if (ph >= 3) note = 'Withering Crown: the root lashes out in fury.';
        this.$('boss-note').textContent = note;
      }
    } else {
      if (c.bossShown !== false) {
        c.bossShown = false; c.bossKey = '';
        if (bn > 0.5 && bn < 900) {
          bar.classList.remove('hidden'); bar.classList.remove('ph2', 'ph3');
          this.$('boss-name').textContent = 'The Gloamroot';
          this.$('boss-phase').textContent = 'Slain';
          this.$('boss-fill').style.width = '0%';
          this.$('boss-text').textContent = 'Felled';
          this.$('boss-note').textContent = `The root will regrow in ${Math.floor(bn / 60)}:${String(Math.floor(bn % 60)).padStart(2, '0')}`;
        } else {
          bar.classList.add('hidden');
        }
      } else if (bn > 0.5 && c.bossCount !== Math.floor(bn)) {
        c.bossCount = Math.floor(bn);
        this.$('boss-note').textContent = `The root will regrow in ${Math.floor(bn / 60)}:${String(Math.floor(bn % 60)).padStart(2, '0')}`;
      }
    }
  }

  // ------------------------------------------------------------------ chat / toasts / banner
  chat(msg) {
    const log = this.$('chat-log');
    const line = document.createElement('div');
    const ch = msg.ch || 'world';
    line.className = `chat-line ${ch}${msg.roll ? ' roll' : ''}`;
    let who = '';
    if (ch === 'world') who = `<span class="ch">[World]</span><span class="from">${esc(msg.from || '')}:</span> `;
    else if (ch === 'party') who = msg.sys ? `<span class="ch">[Party]</span>` : `<span class="ch">[Party]</span><span class="from">${esc(msg.from || '')}:</span> `;
    else if (ch === 'whisper') {
      if (msg.self) who = `<span class="ch">To ${esc(msg.to || '')}:</span> `;
      else who = `<span class="from">${esc(msg.from || '')}</span> <span class="ch">whispers:</span> `;
    } else if (ch === 'zone') who = `<span class="from">${esc(msg.from || '')}</span> <span class="ch">[${esc(msg.zone || '')}]:</span> `;
    else who = '';
    line.innerHTML = who + esc(msg.text || '');
    log.appendChild(line);
    while (log.children.length > 28) log.removeChild(log.firstChild);
  }

  toast(kind, text, o = {}) {
    const box = this.$('toasts');
    const el = document.createElement('div');
    el.className = `toast ${kind || 'info'}`;
    el.innerHTML = `${o.icon ? `<span class="ti">${o.icon} </span>` : ''}${esc(text)}`;
    box.appendChild(el);
    while (box.children.length > 5) box.removeChild(box.firstChild);
    const life = o.life || (kind === 'level' ? 5200 : 3400);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 420); }, life);
  }

  invite(msg) {
    const box = this.$('toasts');
    const el = document.createElement('div');
    el.className = 'toast level';
    el.style.pointerEvents = 'auto';
    const isParty = msg.kind === 'party';
    el.innerHTML = `<div style="margin-bottom:6px">${isParty ? `<b>${esc(msg.from)}</b> (${esc(getClass(msg.cls).name)}, Lv ${msg.lvl || 1}) invites you to join their party.` : `<b>${esc(msg.from)}</b> (${esc(getClass(msg.cls).name)}, Lv ${msg.lvl || 1}) wishes to trade.`}</div>
      <div style="display:flex;gap:6px"><button class="btn-sm gold" data-tact="${isParty ? 'invite-accept' : 'trade-accept'}">Accept</button><button class="btn-sm danger" data-tact="${isParty ? 'invite-decline' : 'trade-decline'}">Decline</button></div>`;
    box.appendChild(el);
    setTimeout(() => { if (el.isConnected) { el.classList.add('out'); setTimeout(() => el.remove(), 420); } }, 14000);
    this.app.audio && this.app.audio.sfx('invite', { vol: 0.7 });
  }

  banner(zoneId) {
    const z = getZone(zoneId);
    const el = this.$('zone-banner');
    this.$('zone-name').textContent = z.name;
    this.$('zone-sub').textContent = z.subtitle || ZONE_BLURB[zoneId] || '';
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    if (this._film) return;
  }

  flashCast(name, col) {
    const el = this.$('cast-label');
    el.textContent = name;
    el.style.color = col || '';
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }

  skillDeny(i) {
    const el = this._slots && this._slots[i];
    if (!el) return;
    el.classList.remove('deny');
    void el.offsetWidth;
    el.classList.add('deny');
  }

  skillFlash(i) {
    const el = this._slots && this._slots[i];
    if (!el || el.classList.contains('potion')) return;
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }

  // ------------------------------------------------------------------ interact / death / conn / film
  showNear(near) {
    this.near = near;
    const el = this.$('interact-prompt');
    let key = null, html = '';
    if (near.lore) { key = 'E'; html = `Speak with <b>Keeper Mira</b> · Lorekeeper`; }
    else if (near.healer) { key = 'E'; html = `Seek healing from <b>Sister Elowen</b>`; }
    else if (near.vendor) { key = 'E'; html = `Trade with <b>Brann</b> · Quartermaster`; }
    if (near.lootId && (near.lootKind === 'i' || near.lootKind === 'p')) {
      const lk = 'F';
      const lh = near.lootKind === 'i' ? `Pick up <b>${esc(near.lootName || 'item')}</b>` : `Pick up <b>Hearth Elixir</b>`;
      if (!key) { key = lk; html = lh; }
    }
    const sig = key ? key + html : '';
    if (this._cache.nearSig !== sig) {
      this._cache.nearSig = sig;
      if (!key) el.classList.add('hidden');
      else { el.innerHTML = `<span class="key">${key}</span><span>${html}</span>`; el.classList.remove('hidden'); }
    }
  }

  setDisconnected(show, text) {
    const el = this.$('disconnect-overlay');
    if (!show) { el.classList.add('hidden'); return; }
    if (text) this.$('disc-text').textContent = text;
    const retry = this.app.state && this.app.state.everJoined;
    this.$('btn-reload').classList.toggle('hidden', !retry);
    el.classList.remove('hidden');
  }

  openChat() {
    const inp = this.$('chat-input');
    inp.classList.remove('hidden');
    this.$('chat-hint').classList.add('hidden');
    inp.focus();
  }
  closeChat() {
    const inp = this.$('chat-input');
    inp.classList.add('hidden');
    inp.blur();
  }
  chatIsOpen() { return !this.$('chat-input').classList.contains('hidden'); }
  isTyping() {
    const a = document.activeElement;
    return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
  }

  setFilm(on) {
    this._film = !!on;
    this.$('film-overlay').classList.toggle('hidden', !on);
    this.$('hud').classList.toggle('filming', !!on);
    if (on) this.closePanel(true);
  }
  filmTitle(main, sub) {
    const el = this.$('film-title');
    if (!main) { el.classList.remove('show'); return; }
    el.innerHTML = `<div class="ft-main">${esc(main)}</div>${sub ? `<div class="ft-sub">${esc(sub)}</div>` : ''}`;
    el.classList.add('show');
  }
  filmCaption(text) {
    const el = this.$('film-caption');
    if (!text) { el.classList.remove('show'); return; }
    el.textContent = text;
    el.classList.add('show');
  }
  filmHint(text) { const el = this.$('film-hint'); if (el) el.textContent = text; }

  // ------------------------------------------------------------------ panels
  openPanel(name) {
    if (this.panel === name) { this.closePanel(); return; }
    this._openPanel(name);
  }
  _openPanel(name) {
    this.panel = name;
    if (name === 'social') this.app.actions.who();
    this._renderPanel();
  }
  closePanel(silent) {
    if (!this.panel) return;
    const wasTrade = this.panel === 'trade';
    this.panel = null;
    this._renderPanel();
    this._hideTip();
    if (wasTrade && !silent) this.app.actions.tradeCancel(true);
    if (!silent) this.app.audio && this.app.audio.sfx('uiClose', { vol: 0.5 });
  }
  togglePanel(name) { if (this.panel === name) this.closePanel(); else this._openPanel(name); }

  setTrade(trade) {
    this.trade = trade;
    if (trade) { if (this.panel !== 'trade') this._openPanel('trade'); else this._renderPanel(); }
    else if (this.panel === 'trade') this.closePanel(true);
  }
  tradeEnd(text) {
    this.trade = null;
    if (this.panel === 'trade') this.closePanel(true);
  }
  setWho(players, online, humans) {
    this.who = { players: players || [], online: online || 0, humans: humans || 0 };
    if (this.panel === 'social') this._renderPanel();
  }
  setParty(party) {
    this.party = party;
  }

  _shell(name, title, sub, body, foot, o = {}) {
    const tabs = ['char', 'bag', 'talent', 'social'];
    const tabHtml = o.noTabs ? '' : `<div class="tabs">${tabs.map(t => `<button class="tab ${this.panel === t ? 'on' : ''}" data-tab="${t}">${({ char: 'Character', bag: 'Satchel', talent: 'Talents', social: 'Social' })[t]}</button>`).join('')}</div>`;
    const cls = ['panel-window', o.center ? 'center' : '', o.tall ? 'tall' : ''].filter(Boolean).join(' ');
    return `<div class="${cls}" data-panel="${name}">
      <div class="panel-head"><h3 class="panel-title">${title}${sub ? `<small>${sub}</small>` : ''}</h3><button class="panel-x" data-close="1" aria-label="Close">×</button></div>
      ${tabHtml}
      <div class="panel-body">${body}</div>
      ${foot ? `<div class="panel-foot">${foot}</div>` : ''}
    </div>`;
  }

  _renderPanel() {
    const host = this.$('panel-host');
    const scrim = this.$('panel-scrim');
    const body = document.body;
    if (!this.panel) {
      host.innerHTML = '';
      scrim.classList.add('hidden');
      body.classList.remove('ui-open');
      return;
    }
    scrim.classList.remove('hidden');
    body.classList.add('ui-open');
    let html = '';
    if (this.panel === 'char') html = this._charPanel();
    else if (this.panel === 'bag') html = this._bagPanel();
    else if (this.panel === 'talent') html = this._talentPanel();
    else if (this.panel === 'social') html = this._socialPanel();
    else if (this.panel === 'shop') html = this._shopPanel();
    else if (this.panel === 'trade') html = this._tradePanel();
    else if (this.panel === 'lore') html = this._lorePanel();
    host.innerHTML = html;
    this._hideTip();
  }

  _itemIcon(item, size) { return itemIconURL(item, size || 64); }
  _rarCol(item) { return RAR_COL[RARITY_INDEX[item.rarity] ?? 0] || RAR_COL[0]; }

  _charPanel() {
    const ch = this.char, st = this.stats; if (!ch || !st) return '';
    const cls = getClass(ch.cls);
    const slotsHtml = EQUIP_SLOTS.map((slot) => {
      const it = this.eq[slot];
      if (!it) return `<div class="eq-slot empty"><div class="eq-ph">·</div><div class="eq-info"><span class="eq-slotname">${SLOT_INFO[slot].name}</span><span class="eq-name">— empty —</span></div></div>`;
      const col = this._rarCol(it);
      return `<button class="eq-slot" data-unequip="${slot}" data-tt-item="${esc(it.id)}" data-tt-ctx="equip" style="--rc:${col}">
        <img src="${this._itemIcon(it)}" alt="">
        <span class="eq-info"><span class="eq-slotname">${SLOT_INFO[slot].name}</span><span class="eq-name">${esc(it.name)}</span></span>
      </button>`;
    }).join('');
    const resName = cls.resName;
    const rows = [
      ['Power', Math.round(st.power), 1], ['Armor', Math.round(st.armor), 1],
      ['Health', fmtNum(st.maxHp), 1], [resName, fmtNum(st.maxRes), 1],
      ['Critical Chance', pct(st.crit), 0], ['Critical Damage', `+${pct(st.critDmg)}`, 0],
      ['Cooldown Recovery', pct(st.cdr), 0], ['Movement Speed', `+${pct(st.movePct)}`, 0],
      ['Skill Power', `+${pct(st.powerPct)}`, 0], ['Damage', `+${pct(st.damagePct)}`, 0],
      ['Life Steal', pct(st.lifeSteal), 0], ['Evasion', pct(st.evade), 0],
      ['Area of Effect', `+${pct(st.areaPct)}`, 0], ['Damage to Elites', `+${pct(st.eliteDmg)}`, 0],
      ['Health Regen', `${(Math.round((st.hpRegen || 0) * 10) / 10)}/s`, 0], [`${resName} Regen`, `${Math.round((st.resRegen || 0) * 10) / 10}/s`, 0],
      ['Magic Find', `+${pct(st.magicFind)}`, 0], ['Gold Find', `+${pct(st.goldPct)}`, 0],
      ['Thorns', Math.round(st.thorns || 0), 0], ['Pickup Radius', Math.round(st.pickup || 0), 0]
    ].filter(r => !(String(r[1]) === '0' || r[1] === '+0%' || r[1] === '0/s')).map(([k, v, hi]) => `<div class="stat-row ${hi ? 'hi' : ''}"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('');
    const learned = Object.entries(ch.talents || {});
    const tmap = Object.fromEntries(cls.talents.map(t => [t.id, t]));
    const talHtml = learned.length ? `<div class="talent-mini">${learned.map(([id, n]) => `<span class="tm">${esc((tmap[id] && tmap[id].name) || id)}${n > 1 ? ` <b>×${n}</b>` : ''}</span>`).join('')}</div>` : `<div class="talent-none">No talents chosen yet. You earn a choice at every new level.</div>`;
    const body = `<div class="equip-layout">
      <div><div class="section-h">Equipment</div><div class="equip-slots">${slotsHtml}</div></div>
      <div>
        <div class="hero-line"><span class="hl-name">${esc(ch.name)}</span><span class="hl-sub">${esc(cls.name)} · ${esc(cls.epithet)}</span></div>
        <div class="section-h">Attributes</div>
        <div class="stat-grid">${rows}</div>
        <div class="section-h">Talents</div>
        ${talHtml}
      </div>
    </div>
    <div class="section-h">Record</div>
    <div class="pill-row">
      <span class="pill">Level <b>${ch.level}</b> / ${LEVEL_CAP}</span>
      <span class="pill">Gold <b>${fmtNum(ch.gold)}</b></span>
      <span class="pill">Elixirs <b>${ch.potions}</b></span>
      <span class="pill">Kills <b>${fmtNum((ch.flags && ch.flags.kills) || 0)}</b></span>
      <span class="pill">Deaths <b>${fmtNum((ch.flags && ch.flags.deaths) || 0)}</b></span>
      <span class="pill">Gloamroot felled <b>${fmtNum((ch.flags && ch.flags.bossKills) || 0)}</b></span>
    </div>`;
    const foot = `<span>Click an equipped item to <b>unequip</b> it.</span><span>Level ${ch.level} ${esc(cls.name)}</span>`;
    return this._shell('char', 'Wayfarer', 'Character', body, foot, { tall: true });
  }

  _bagPanel() {
    const ch = this.char; if (!ch) return '';
    const inv = this.inv || [];
    const cells = [];
    for (let i = 0; i < 24; i++) {
      const it = inv[i];
      if (!it) { cells.push('<div class="bag-cell empty"></div>'); continue; }
      const col = this._rarCol(it);
      cells.push(`<button class="bag-cell" data-equip="${esc(it.id)}" data-tt-item="${esc(it.id)}" data-tt-ctx="bag" style="--rc:${col}">
        <img src="${this._itemIcon(it)}" alt="" draggable="false"><span class="ilvl">${it.ilvl}</span>
      </button>`);
    }
    const nearVendor = this.near.vendor;
    const body = `<div class="bag-meta">
        <span class="bm-info">Gold <b>${fmtNum(ch.gold)}</b> · Elixirs <b>${ch.potions}</b> / 5 · Satchel <b>${inv.length}</b> / 24</span>
        <span style="display:flex;gap:6px">
          <button class="btn-sm" data-use="1">Drink Elixir (Q)</button>
          ${nearVendor ? '<button class="btn-sm" data-selljunk="1">Sell Junk</button>' : ''}
        </span>
      </div>
      <div class="bag-grid">${cells.join('')}</div>
      <div class="bag-hint">Click an item to equip it. Hover to inspect.${nearVendor ? ' Brann is close — sell items from the shop or use <b>Sell Junk</b>.' : ' Brann the Quartermaster in Lanternrest buys spare gear.'}</div>`;
    return this._shell('bag', 'Satchel', 'Inventory', body, `<span>${inv.length} of 24 slots used</span><span>Gold <b>${fmtNum(ch.gold)}</b></span>`, { tall: true });
  }

  _talentPanel() {
    const ch = this.char; if (!ch) return '';
    const cls = getClass(ch.cls);
    let body = `<div class="talent-intro">At every new level you choose one of two callings. Choices are permanent — but you will earn ${LEVEL_CAP - 1} in all.</div>`;
    if (this.pending.length) {
      body += `<div class="talent-pending">${this.pending.map((pair, pi) => `<div class="tp-banner"><b>${pi === 0 ? 'Choose your reward' : 'Next choice'}</b> · pick one</div>
        <div class="talent-pair">${pair.map((t, ti) => `<button class="talent-card" data-talent="${ti}" ${pi > 0 ? 'disabled style="opacity:.6"' : ''}>
          <span class="tc-key">${ti === 0 ? 'Path A' : 'Path B'}${pair.length < 2 ? ' · only choice' : ''}</span>
          <span class="tc-name">${esc(t.name)}</span>
          <span class="tc-desc">${esc(t.desc)}</span>
          ${pi === 0 ? '<span class="tc-take">Choose this path</span>' : ''}
        </button>`).join('')}</div>`).join('')}</div>`;
    }
    const learned = Object.entries(ch.talents || {});
    const tmap = Object.fromEntries(cls.talents.map(t => [t.id, t]));
    body += `<div class="section-h">Your Talents</div>`;
    body += learned.length ? `<div class="talent-list">${learned.map(([id, n]) => { const t = tmap[id] || { name: id, desc: '' }; return `<div class="talent-row"><span class="tr-rank">${n > 1 ? `×${n}` : '✦'}</span><span class="tr-name">${esc(t.name)}</span><span class="tr-desc">${esc(t.desc)}</span></div>`; }).join('')}</div>` : `<div class="talent-none">No talents earned yet — level up by felling monsters and completing hunts.</div>`;
    const foot = `<span>Next choice: ${this.pending.length ? '<b>available now</b>' : `level ${ch.level + 1}`}</span><span>Level ${ch.level} ${esc(cls.name)}</span>`;
    return this._shell('talent', 'Talents', 'Callings', body, foot, { center: true });
  }

  _socialPanel() {
    const ch = this.char; if (!ch) return '';
    const party = this.party;
    const pid = party && party.id;
    let partyHtml = '';
    if (party && party.members && party.members.length) {
      partyHtml = `<div class="party-list">${party.members.map(m => {
        const c = getClass(m.cls);
        const isLead = m.cid === party.leaderCid;
        return `<div class="party-row"><b>${esc(m.name)}</b> <span class="who-tag">${esc(c.name)} · Lv ${m.level} · ${esc(getZone(m.zone).name)}</span>${isLead ? '<span class="pr-lead">Leader</span>' : ''}<span class="sp"></span>${m.cid === ch.cid && party.leaderCid !== ch.cid ? `<button class="btn-sm danger" data-party-leave="1">Leave</button>` : ''}</div>`;
      }).join('')}</div>
      <div class="inline-row" style="margin-bottom:8px">
        ${party.leaderCid === ch.cid ? `<input class="input" id="invite-name" maxlength="14" placeholder="Invite a wayfarer by name…" autocomplete="off"><button class="btn-sm gold" data-party-invite="1">Invite</button>` : ''}
        <button class="btn-sm danger" data-party-leave="1">Leave Party</button>
      </div>
      <div class="chat-cmds">Party members share <b>+10% experience</b> and each earns boss spoils. Talk with <code>/p message</code>.</div>`;
    } else {
      partyHtml = `<div class="inline-row"><input class="input" id="invite-name" maxlength="14" placeholder="Wayfarer's name…" autocomplete="off"><button class="btn-sm gold" data-party-invite="1">Invite to Party</button></div>
        <div class="chat-cmds" style="margin-top:6px">Parties hold up to 5 wayfarers. You can also type <code>/invite Name</code> in chat and accept with <code>/accept</code>.</div>`;
    }
    const who = this.who;
    let whoHtml = '';
    if (who) {
      whoHtml = `<div class="section-h">Wayfarers Online · ${who.online}${who.humans !== undefined ? ` (${who.humans} playing)` : ''}</div>
        <div class="who-list">${who.players.map(p => `<div class="who-row ${p.cid === ch.cid ? 'self' : ''}">
          <span class="who-name">${esc(p.name)}</span><span class="who-tag">${esc(getClass(p.cls).name)}</span><span class="who-tag lv">Lv ${p.level}</span><span class="who-tag">· ${esc(getZone(p.zone).name)}</span>${p.party ? '<span class="who-tag">· party</span>' : ''}${p.bot ? '<span class="who-tag">· bot</span>' : ''}
          <span class="sp"></span>
          ${p.cid !== ch.cid ? `<button class="btn-sm" data-who-invite="${esc(p.name)}">Invite</button><button class="btn-sm" data-who-trade="${esc(p.name)}">Trade</button>` : ''}
        </div>`).join('')}</div>`;
    } else whoHtml = `<div class="empty-note">Asking around the vale…</div>`;
    const body = `<div class="soc-section"><div class="section-h">Your Party</div>${partyHtml}</div>
      <div class="soc-section"><div class="section-h">Trade</div>
        <div class="inline-row"><input class="input" id="trade-name" maxlength="14" placeholder="Trade with a nearby wayfarer…" autocomplete="off"><button class="btn-sm gold" data-trade-request="1">Request Trade</button></div>
        <div class="chat-cmds" style="margin-top:6px">Trades work when you stand near each other. Both sides offer items and gold, then lock in. Command: <code>/trade Name</code>.</div>
      </div>
      <div class="soc-section" style="display:flex;align-items:center;justify-content:space-between"><div class="section-h" style="margin:0">Wayfarers</div><button class="btn-sm" data-who-refresh="1">Refresh</button></div>
      ${whoHtml}`;
    const foot = `<span>Chat commands: <code>/help</code></span><span><code>/p</code> party · <code>/w Name</code> whisper · <code>/who</code></span>`;
    return this._shell('social', 'Social', 'Party & Trade', body, foot, { tall: true });
  }

  _shopPanel() {
    const ch = this.char; if (!ch) return '';
    const inv = this.inv || [];
    const sellRows = inv.map(it => {
      const col = this._rarCol(it);
      return `<div class="shop-row" data-tt-item="${esc(it.id)}" data-tt-ctx="shop" style="--rc:${col}">
        <img src="${this._itemIcon(it)}" alt="">
        <div class="sr-info"><span class="sr-name">${esc(it.name)}</span><span class="sr-sub">${RARITIES[RARITY_INDEX[it.rarity] || 0].name} ${SLOT_INFO[it.slot].name} · ilvl ${it.ilvl}${it.slot === 'weapon' && it.cls && it.cls !== ch.cls ? ' · other calling' : ''}</span></div>
        <span class="sr-price">${it.value} g</span>
        <button class="btn-sm" data-sell="${esc(it.id)}">Sell</button>
      </div>`;
    }).join('');
    const body = `<div class="merchant-head"><div class="mh-avatar">B</div><div class="mh-txt"><b>Brann the Quartermaster</b>“Steel for the road, elixirs for the dark. What'll it be, wayfarer?”</div></div>
      <div class="section-h">Buy</div>
      <div class="shop-row" style="--rc:#ff8a6a">
        <img src="${potionIconURL()}" alt="">
        <div class="sr-info"><span class="sr-name">Hearth Elixir</span><span class="sr-sub">Restores 48% of maximum health · Pouch ${ch.potions} / 5</span></div>
        <span class="sr-price">18 g</span>
        <button class="btn-sm gold" data-buy="potion" ${ch.potions >= 5 || ch.gold < 18 ? 'disabled' : ''}>Buy</button>
      </div>
      <div class="section-h" style="margin-top:14px">Sell from Satchel <button class="btn-sm" data-selljunk="1" style="margin-left:auto">Sell Junk</button></div>
      ${inv.length ? sellRows : '<div class="empty-note">Your satchel is empty — Brann looks disappointed.</div>'}
      <div class="bag-hint">Items are sold for their full value. Grey and green gear that is worse than what you wear can be cleared with <b>Sell Junk</b>.</div>`;
    const foot = `<span>Your gold: <b>${fmtNum(ch.gold)} g</b></span><span>Purchases and sales happen instantly.</span>`;
    return this._shell('shop', 'Brann\'s Stall', 'Quartermaster', body, foot, { center: true, noTabs: true });
  }

  _tradePanel() {
    const tr = this.trade; if (!tr) return '';
    const ch = this.char;
    const mine = tr.mine || { items: [], gold: 0, locked: false };
    const theirs = tr.theirs || { items: [], gold: 0, locked: false };
    const other = tr.other || { name: 'Wayfarer', cls: 'warden', level: 1 };
    const itemHtml = (items, side) => items.length ? items.map(it => {
      const col = this._rarCol(it);
      return `<button class="trade-item ${side === 'mine' ? 'mine' : ''}" ${side === 'mine' ? `data-trade-remove="${esc(it.id)}"` : ''} data-tt-item="${esc(it.id)}" data-tt-ctx="trade" style="--rc:${col}" title="${side === 'mine' ? 'Click to remove' : esc(it.name)}"><img src="${this._itemIcon(it)}" alt="" draggable="false"></button>`;
    }).join('') : `<div class="empty-note">${side === 'mine' ? 'Offer items below.' : 'Nothing offered yet.'}</div>`;
    const inv = this.inv || [];
    const offerable = inv.filter(it => !mine.items.some(x => x.id === it.id));
    const offerHtml = mine.locked ? '' : `<div class="section-h">Add from satchel</div>
      <div class="trade-pick"><div class="tp-grid">${offerable.length ? offerable.map(it => `<button class="trade-item mine" data-trade-offer="${esc(it.id)}" data-tt-item="${esc(it.id)}" data-tt-ctx="bag" style="--rc:${this._rarCol(it)}"><img src="${this._itemIcon(it)}" alt="" draggable="false"></button>`).join('') : '<div class="empty-note" style="width:100%">Nothing left to offer.</div>'}</div></div>`;
    const bothLocked = mine.locked && theirs.locked;
    const body = `<div class="trade-cols">
        <div class="trade-col"><h4>Your Offer ${mine.locked ? '<span class="lk">Locked</span>' : ''}</h4><div class="trade-items">${itemHtml(mine.items, 'mine')}</div>
          <div class="trade-gold"><span>Gold</span>${mine.locked ? `<b>${mine.gold} g</b>` : `<input class="input" id="trade-gold-input" type="number" min="0" max="${ch ? ch.gold : 0}" value="${mine.gold}"><button class="btn-sm" data-trade-gold="1">Set</button>`}<span style="margin-left:auto;color:#8f98a6">You hold ${ch ? fmtNum(ch.gold) : 0} g</span></div>
        </div>
        <div class="trade-col"><h4>${esc(other.name)}'s Offer ${theirs.locked ? '<span class="lk">Locked</span>' : ''} <small>${esc(getClass(other.cls).name)} · Lv ${other.level}</small></h4><div class="trade-items">${itemHtml(theirs.items, 'theirs')}</div>
          <div class="trade-gold"><span>Gold</span><b>${theirs.gold} g</b></div>
        </div>
      </div>
      ${offerHtml}
      <div class="trade-actions">
        <span class="trade-status">${bothLocked ? '<b>Sealing the trade…</b>' : mine.locked ? `Waiting for <b>${esc(other.name)}</b> to lock in…` : theirs.locked ? `<b>${esc(other.name)}</b> has locked in — review and lock your offer.` : 'Changes reset both locks. Lock in when you are ready.'}</span>
        ${mine.locked ? '' : '<button class="btn-sm gold" data-trade-lock="1">Lock In</button>'}
        <button class="btn-sm danger" data-trade-cancel="1">Cancel</button>
      </div>`;
    return this._shell('trade', 'Trade', `with ${esc(other.name)}`, body, `<span>Click your own offered items to take them back.</span><span>Max 8 items each</span>`, { center: true, noTabs: true });
  }

  _lorePanel() {
    const body = `<div class="lore-body">
      <p class="lore-lead">“Once, a thousand lanterns hung from the eaves of Brimholt, and the dark kept to the corners of the world. Now only ours still burns — and the Gloamroot beneath the vale has begun to dream.”</p>
      <p><b>The vale.</b> Lanternrest is the last safe hearth. Beyond its gate lie four lands: the drowned fens of <b>Mirefen</b> (levels 1–4), the burnt fields of the <b>Ashen Wolds</b> (4–7), the shattered wastes of <b>Cinder Reach</b> (7–10), and the <b>Gloam Sanctum</b>, where The Gloamroot waits. Every gate is a ring of teal light at the edge of a land.</p>
      <div class="section-h">Controls</div>
      <div class="lore-keys">
        <div class="lk-row"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>Move</span></div>
        <div class="lk-row"><kbd>1</kbd>–<kbd>6</kbd><span>Cast skills at your cursor</span></div>
        <div class="lk-row"><kbd>Click</kbd><span>Primary attack / pick up loot</span></div>
        <div class="lk-row"><kbd>Q</kbd><span>Drink a Hearth Elixir</span></div>
        <div class="lk-row"><kbd>F</kbd><span>Pick up nearby loot</span></div>
        <div class="lk-row"><kbd>E</kbd><span>Speak with townsfolk</span></div>
        <div class="lk-row"><kbd>C</kbd><kbd>B</kbd><kbd>T</kbd><kbd>P</kbd><span>Character · Satchel · Talents · Social</span></div>
        <div class="lk-row"><kbd>Enter</kbd><span>Chat</span></div>
        <div class="lk-row"><kbd>Esc</kbd><span>Close panels or chat</span></div>
      </div>
      <p><b>Growing stronger.</b> Foes grant experience; every level brings a choice of two talents and new skills at levels 2, 4, 6 and 8. Loot drops with five rarities and item levels — click an item in your satchel to equip it. Brann buys spare gear, and Sister Elowen restores health for free in Lanternrest.</p>
      <p><b>Fighting as a party.</b> Press <kbd>P</kbd> to invite wayfarers, or type <code>/invite Name</code> and <code>/accept</code>. Party members share +10% experience and stand near each other to trade with <code>/trade Name</code>. Bosses scale with the size of your band.</p>
      <div class="lore-tip"><b>Warden's counsel:</b> red sigils on the ground are attacks about to land — step out. The Gloamroot's second phase is warded while its Blight Blooms live; the third leaves nowhere safe for long.</div>
    </div>`;
    return this._shell('lore', 'Keeper Mira', 'How to Play', body, `<span>Lanternrest · The Last Hearth</span><span>Press <b>Esc</b> to close</span>`, { center: true, noTabs: true });
  }

  // ------------------------------------------------------------------ panel events
  _onPanelClick(e) {
    const t = e.target;
    const hit = (attr) => { const el = t.closest(`[${attr}]`); return el ? el.getAttribute(attr) : null; };
    if (t.closest('[data-close]')) { this.closePanel(); return; }
    const tab = t.closest('[data-tab]');
    if (tab) { this._openPanel(tab.dataset.tab); this.app.audio && this.app.audio.sfx('uiClick', { vol: 0.5 }); return; }
    const act = (attr, fn) => { const v = hit(attr); if (v !== null && v !== undefined) { fn(v); return true; } return false; };
    if (t.closest('[data-talent]')) { this.app.actions.chooseTalent(Number(t.closest('[data-talent]').dataset.talent)); return; }
    if (t.closest('[data-use]')) { this.app.actions.usePotion(); return; }
    if (t.closest('[data-selljunk]')) { this.app.actions.sellJunk(); return; }
    if (act('data-equip', (id) => this.app.actions.equip(id))) return;
    if (act('data-unequip', (slot) => this.app.actions.unequip(slot))) return;
    if (act('data-sell', (id) => this.app.actions.sell(id))) return;
    if (act('data-buy', () => this.app.actions.buyPotion())) return;
    if (t.closest('[data-party-invite]')) { const inp = this.$('invite-name'); const name = inp ? inp.value.trim() : ''; if (name) this.app.actions.partyInvite(name); return; }
    if (t.closest('[data-party-leave]')) { this.app.actions.partyLeave(); return; }
    if (t.closest('[data-who-refresh]')) { this.app.actions.who(); return; }
    if (act('data-who-invite', (name) => this.app.actions.partyInvite(name))) return;
    if (act('data-who-trade', (name) => this.app.actions.tradeRequest(name))) return;
    if (t.closest('[data-trade-request]')) { const inp = this.$('trade-name'); const name = inp ? inp.value.trim() : ''; if (name) this.app.actions.tradeRequest(name); return; }
    if (act('data-trade-offer', (id) => this.app.actions.tradeOffer(id))) return;
    if (act('data-trade-remove', (id) => this.app.actions.tradeRemove(id))) return;
    if (t.closest('[data-trade-gold]')) { const inp = this.$('trade-gold-input'); const g = Math.max(0, Math.floor(Number(inp ? inp.value : 0) || 0)); this.app.actions.tradeGold(g); return; }
    if (t.closest('[data-trade-lock]')) { this.app.actions.tradeLock(); return; }
    if (t.closest('[data-trade-cancel]')) { this.app.actions.tradeCancel(); return; }
  }

  // ------------------------------------------------------------------ tooltips
  _itemById(id) {
    if (!id) return null;
    for (const slot of EQUIP_SLOTS) if (this.eq && this.eq[slot] && this.eq[slot].id === id) return { item: this.eq[slot], where: 'equip' };
    for (const it of this.inv || []) if (it.id === id) return { item: it, where: 'bag' };
    if (this.trade) {
      for (const it of (this.trade.mine && this.trade.mine.items) || []) if (it.id === id) return { item: it, where: 'trade' };
      for (const it of (this.trade.theirs && this.trade.theirs.items) || []) if (it.id === id) return { item: it, where: 'trade' };
    }
    return null;
  }

  _itemTipHTML(item, where) {
    const ch = this.char || {};
    const ri = RARITY_INDEX[item.rarity] ?? 0, col = RAR_COL[ri];
    const rar = RARITIES[ri];
    const lines = [];
    for (const k of Object.keys(item.stats || {}).sort((a, b) => ((STAT_INFO[a] && STAT_INFO[a].order) || 99) - ((STAT_INFO[b] && STAT_INFO[b].order) || 99))) lines.push(statLine(k, item.stats[k]));
    let compare = '';
    const equipped = this.eq && this.eq[item.slot];
    if (equipped && equipped.id !== item.id && where === 'bag') {
      const d = Math.round(itemScore(item, ch.cls) - itemScore(equipped, ch.cls));
      compare = `<div class="tt-row"><span>Compared to ${esc(equipped.name)}</span><b style="color:${d >= 0 ? '#8ff0a8' : '#ff9d8f'}">${d >= 0 ? '+' : ''}${d} score</b></div>`;
    }
    const unique = item.unique && LEGENDARIES[item.unique] ? `<div class="tt-flavor">${esc(LEGENDARIES[item.unique].desc)}</div>` : '';
    let hint = '';
    if (where === 'bag') {
      const wrongCls = item.slot === 'weapon' && item.cls && item.cls !== ch.cls;
      hint = wrongCls ? `<b>${esc(getClass(item.cls).name)} only</b> — you lack the training to wield this.` : 'Click to <b>equip</b>.';
      if (this.panel === 'trade') hint = 'Trade is open — click the item inside the trade window to offer it.';
    } else if (where === 'equip') hint = 'Click to <b>unequip</b> into your satchel.';
    else if (where === 'trade') hint = 'Offered in the current trade.';
    else if (where === 'shop') hint = `Sell to Brann for <b>${item.value} g</b>.`;
    return `<div style="--rc:${col}">
      <div class="tt-name">${esc(item.name)}</div>
      <div class="tt-sub">${rar.name} ${SLOT_INFO[item.slot] ? SLOT_INFO[item.slot].name : item.slot} · Item Level ${item.ilvl}${item.cls ? ` · ${esc(getClass(item.cls).name)} only` : ''}</div>
      <div class="tt-stats">${lines.map(l => `<div class="tt-stat">${esc(l)}</div>`).join('') || '<div class="tt-stat">No bonuses</div>'}</div>
      ${unique}
      ${compare}
      <div class="tt-row"><span>Value</span><b>${item.value} g</b></div>
      ${hint ? `<div class="tt-hint">${hint}</div>` : ''}
    </div>`;
  }

  _skillTipHTML(idx) {
    const cls = getClass(this.cls);
    const s = cls.skills[idx]; if (!s) return '';
    const lv = (this.char && this.char.level) || 1;
    const locked = lv < (s.unlock || 1);
    return `<div style="--rc:${s.col || cls.color}">
      <div class="tt-name">${esc(s.name)}</div>
      <div class="tt-sub">${esc(cls.name)} skill · ${locked ? `Unlocks at level ${s.unlock}` : 'Unlocked'}</div>
      <div class="tt-stats"><div class="tt-stat">${esc(s.desc)}</div></div>
      <div class="tt-row"><span>Key</span><b>${idx + 1}</b></div>
      <div class="tt-row"><span>Cost</span><b>${s.cost ? `${s.cost} ${cls.resName}` : `Generates ${s.gain || 0} ${cls.resName}`}</b></div>
      <div class="tt-row"><span>Cooldown</span><b>${s.cd}s</b></div>
      ${s.range || s.dist ? `<div class="tt-row"><span>Range</span><b>${s.range || s.dist}</b></div>` : ''}
      ${locked ? '' : '<div class="tt-hint">Press the key or click the slot to cast toward your cursor.</div>'}
    </div>`;
  }

  _onTipOver(e) {
    const it = e.target.closest('[data-tt-item]');
    if (it) {
      const found = this._itemById(it.dataset.ttItem);
      if (found) { const ctx = it.dataset.ttCtx || found.where; this._showTip(this._itemTipHTML(found.item, ctx), e.clientX, e.clientY); }
      return;
    }
    const sk = e.target.closest('.skill');
    if (sk) {
      if (sk.classList.contains('potion')) this._showTip(`<div style="--rc:#ff8a6a"><div class="tt-name">Hearth Elixir</div><div class="tt-sub">Consumable · Key Q</div><div class="tt-stats"><div class="tt-stat">Restores 48% of maximum health.</div></div><div class="tt-row"><span>In pouch</span><b>${this.char ? this.char.potions : 0} / 5</b></div><div class="tt-hint">4 second cooldown. Brann sells more for 18 g.</div></div>`, e.clientX, e.clientY);
      else this._showTip(this._skillTipHTML(Number(sk.dataset.skill)), e.clientX, e.clientY);
    }
  }
  _moveTip(e) {
    const tip = this.$('tooltip');
    if (tip.classList.contains('hidden')) return;
    this._placeTip(e.clientX, e.clientY);
  }
  _onTipOut(e) {
    if (e.relatedTarget && e.relatedTarget.closest && (e.relatedTarget.closest('[data-tt-item]') || e.relatedTarget.closest('.skill'))) return;
    this._hideTip();
  }
  _showTip(html, x, y) {
    const tip = this.$('tooltip');
    if (!html) { this._hideTip(); return; }
    tip.innerHTML = html;
    tip.classList.remove('hidden');
    this._placeTip(x, y);
  }
  _placeTip(x, y) {
    const tip = this.$('tooltip');
    const w = tip.offsetWidth || 300, h = tip.offsetHeight || 160;
    let px = x + 18, py = y + 16;
    if (px + w > window.innerWidth - 8) px = x - w - 14;
    if (py + h > window.innerHeight - 8) py = Math.max(8, window.innerHeight - h - 8);
    if (py < 8) py = 8;
    tip.style.left = `${px}px`; tip.style.top = `${py}px`;
  }
  _hideTip() { const tip = this.$('tooltip'); if (tip) tip.classList.add('hidden'); }

  // ------------------------------------------------------------------ misc helpers for main
  resetSession() {
    this.char = null; this.stats = null; this.trade = null; this.who = null; this.party = null; this.pending = [];
    this.panel = null; this._renderPanel(); this._cache = {};
    this.$('chat-log').innerHTML = '';
    this.$('toasts').innerHTML = '';
    this.selectedClass = null;
  }
}

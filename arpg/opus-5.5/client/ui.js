// HTML UI: HUD, panels, tooltips, chat, prompts.
import { CLASSES, SKILLS, TALENTS, TALENT_LEVELS, SKILL_SLOTS, xpToNext, skillDamageMult } from '../shared/data/classes.js';
import { BASES, RARITY, SLOTS, SLOT_NAMES, itemLines, itemDisplayName, itemValue, POTION_PRICE, POWERS } from '../shared/data/items.js';
import { LEADER_MODS, MONSTERS } from '../shared/data/monsters.js';
import { itemIcon, skillIcon } from './ui/icons.js';
import { computeStats } from '../shared/stats.js';
import { audio } from './audio.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const NPC_LINES = {
  elder: ['The Wick has burned for ninety-one years. Every night it burns a little lower.', 'Beyond the gate lie the Ashen Furrows, then the Weeping Mire, then the Cinder Vaults. At the end of them all, the old Cathedral — where she nests.', 'The Pale Matriarch drinks light the way we drink water. When she darkens the braziers, rekindle them together, or the Gloam will eat you whole.', 'Go with others if you can. The dark is patient, but it is not clever.'],
  guard: ['Gate stays open for those who come back. Mind the strawmen — they are not as still as they look.', 'Saw a lantern-light out past the Furrows last night. Then it went out.'],
  merchant: ['Draughts, oils, odd bits of steel. Sell me what you can\'t use — the Wick needs coin as much as courage.'],
  curio: ['Things come up out of the dark wrapped in cloth. Pay me, and I will tell you what is inside.'],
  smith: ['Bring me anything with a charm on it and I\'ll beat a new one into it. No promises it comes out better.'],
  villager: ['Every lamp lit is a little less dark. Mind your step out there.', 'My da walked out that gate with a lantern and a song. Came back with only the song.', 'They say the Matriarch was a moth once, like any other. Then she found the Wick.', 'If you find oil out in the Furrows, bring it home. We trim the wicks shorter every week.', 'Go in a group. The dark picks off the ones who walk alone.'],
};

export class UI {
  constructor() {
    this.game = null;
    this.panels = $('#panels');
    this.open = {};
    this.tooltip = $('#tooltip');
    this.dmgPool = [];
    this.floaters = [];
    this.barSlots = [];
    this.lastChar = null;
    this.hoverItem = null;
    this.tradeState = null;
    this.npcState = null;
    this.lowHp = 0;
    this.buildBar();
    this.buildMenu();
    this.setupChat();
    document.addEventListener('mousemove', (e) => { this.mx = e.clientX; this.my = e.clientY; if (!this.tooltip.classList.contains('hidden')) this.placeTooltip(); });
  }

  // ---------------- login ----------------
  tokens() { try { return JSON.parse(localStorage.getItem('wick_tokens') || '{}'); } catch { return {}; } }
  saveToken(name, token) { try { const t = this.tokens(); t[name.toLowerCase()] = { name, token, t: Date.now(), cls: this.loginCls }; localStorage.setItem('wick_tokens', JSON.stringify(t)); } catch {} }

  // ---------------- HUD ----------------
  buildBar() {
    const bar = $('#bar');
    bar.innerHTML = '';
    this.barSlots = [];
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('div');
      s.className = 'slot empty';
      s.innerHTML = `<div class="cd"></div><div class="cdt"></div><div class="key">${SKILL_SLOTS[i]}</div>`;
      s.addEventListener('mouseenter', () => { const id = this.barSkill(i); if (id) this.showSkillTip(id); });
      s.addEventListener('mouseleave', () => this.hideTip());
      s.addEventListener('click', () => this.togglePanel('skills'));
      bar.appendChild(s);
      this.barSlots.push(s);
    }
    const sep = document.createElement('div'); sep.className = 'sep'; bar.appendChild(sep);
    this.potSlots = ['hp', 'mp'].map((k, i) => {
      const s = document.createElement('div');
      s.className = 'slot pot';
      s.style.backgroundImage = `url(${itemIcon(k === 'hp' ? 'potion_hp' : 'potion_mp', 0, 56)})`;
      s.innerHTML = `<div class="key">${i + 1}</div><div class="cnt">0</div>`;
      s.addEventListener('click', () => this.game.send({ t: 'pot', k }));
      s.addEventListener('mouseenter', () => this.showTipHtml(k === 'hp' ? '<div class="tn">Healing Draught</div><div class="tb">Restores 35% life at once and 25% more over 2s. Key 1.</div>' : '<div class="tn">Wick Oil</div><div class="tb">Restores 40% of your resource and more over 2s. Key 2.</div>'));
      s.addEventListener('mouseleave', () => this.hideTip());
      bar.appendChild(s);
      return s;
    });
  }
  barSkill(i) { const c = this.game && this.game.char; if (!c) return null; const sk = CLASSES[c.cls].skills; const id = (c.bar && c.bar[i]) || sk[i]; return id; }

  buildMenu() {
    const m = $('#menubtns');
    const btns = [['Lamplighters', 'roll', 'L'], ['Skills', 'skills', 'K'], ['Character', 'char', 'C'], ['Inventory', 'inv', 'I'], ['Settings', 'settings', 'O'], ['Help', 'help', 'H']];
    m.innerHTML = '';
    for (const [label, id, key] of btns) {
      const b = document.createElement('button');
      b.innerHTML = `${label} <span style="color:#7a6a58">(${key})</span>`;
      b.onclick = () => this.togglePanel(id);
      b.dataset.p = id;
      m.appendChild(b);
    }
  }

  setupChat() {
    const input = $('#chatin');
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        const text = input.value.trim();
        if (text) {
          const msg = { t: 'chat', text };
          if (this.linkItem !== undefined) { msg.link = this.linkItem; this.linkItem = undefined; }
          this.game.send(msg);
        }
        input.value = ''; input.blur();
      } else if (e.key === 'Escape') { input.value = ''; this.linkItem = undefined; input.blur(); }
    });
  }
  focusChat() { $('#chatin').focus(); }

  onChar(c) {
    const prev = this.lastChar;
    this.lastChar = c;
    const st = c.stats;
    $('#orb-mp').className = 'orb ' + (c.cls === 'warden' ? 'warden-res' : c.cls === 'stalker' ? 'stalker-res' : '');
    this.barSlots.forEach((s, i) => {
      const id = this.barSkill(i);
      const learned = id && c.skills[id] > 0;
      s.style.backgroundImage = id ? `url(${skillIcon(id, 56)})` : '';
      s.classList.toggle('empty', !learned);
    });
    const pts = c.skillPoints > 0 || (TALENT_LEVELS[c.talents.length] !== undefined && c.level >= TALENT_LEVELS[c.talents.length]);
    const sb = document.querySelector('#menubtns button[data-p="skills"]');
    if (sb) { const d = sb.querySelector('.dot'); if (pts && !d) { const x = document.createElement('span'); x.className = 'dot'; sb.appendChild(x); } else if (!pts && d) d.remove(); }
    for (const id of Object.keys(this.open)) this.renderPanel(id);
  }

  frame(dt) {
    const g = this.game;
    if (!g || !g.char) return;
    const me = g.me, c = g.char;
    const hpF = Math.max(0, me.hp / me.maxHp), mpF = Math.max(0, me.mp / me.maxMp);
    $('#orb-hp .orbfill').style.height = (hpF * 100).toFixed(1) + '%';
    $('#orb-hp .orbtext').textContent = `${Math.max(0, Math.round(me.hp))} / ${me.maxHp}`;
    $('#orb-hp .orbshield').style.display = me.shield > 0 ? 'block' : 'none';
    $('#orb-mp .orbfill').style.height = (mpF * 100).toFixed(1) + '%';
    $('#orb-mp .orbtext').textContent = `${Math.round(me.mp)} / ${me.maxMp}`;
    const need = xpToNext(c.level);
    $('#xpbar .xfill').style.width = Math.min(100, (me.xp || 0) / need * 100) + '%';
    $('#xpbar .xtext').textContent = `Level ${c.level} — ${me.xp || 0} / ${need} XP`;
    this.barSlots.forEach((s, i) => {
      const id = this.barSkill(i);
      if (!id) return;
      const sk = SKILLS[id];
      const left = (g.cds[id] || 0) - g.clock;
      const dur = (g.cdDur && g.cdDur[id]) || sk.cd || 1;
      const cd = s.firstChild, cdt = s.children[1];
      if (left > 0 && sk.cd > 0) { cd.style.setProperty('--p', (left / dur * 100).toFixed(0) + '%'); cdt.textContent = left > 1 ? Math.ceil(left) : left.toFixed(1); }
      else { cd.style.setProperty('--p', '0%'); cdt.textContent = ''; }
      s.classList.toggle('nomana', me.mp < sk.cost);
    });
    if (me.pots) { this.potSlots[0].lastChild.textContent = me.pots[0]; this.potSlots[1].lastChild.textContent = me.pots[1]; }
    // danger feedback
    const danger = me.dead ? 0 : Math.max(0, (0.4 - hpF) / 0.4);
    this.lowHp += (danger - this.lowHp) * Math.min(1, dt * 4);
    const flash = Math.max(0, 1 - (g.clock - g.lastHurtT) / 0.35) * 0.18;
    g.s.hurt = Math.min(0.85, this.lowHp * 0.9 + flash);
    audio.setLowHealth(this.lowHp);
    if (audio.setListener) audio.setListener(me.x, me.y);
    // boss bar
    const bossV = g.bossId && g.views.views.get(g.bossId);
    const bb = $('#bosshp');
    if (bossV && !bossV.dead && Math.hypot(bossV.x - me.x, bossV.y - me.y) < 30 && !(bossV.f & 8192)) {
      bb.classList.remove('hidden');
      $('.bname', bb).textContent = bossV.info.name;
      $('.bfill', bb).style.width = bossV.hp + '%';
      const ph = bossV.hp > 66 ? 1 : bossV.hp > 33 ? 2 : 3;
      $('.bphase', bb).textContent = ['', 'Phase I — the Matriarch hunts', 'Phase II — she drinks the light: keep the braziers lit', 'Phase III — frenzy: dust storms'][ph] + (me.gloom ? `  ·  Gloom ×${me.gloom}` : '');
      $('#target').classList.add('hidden');
    } else bb.classList.add('hidden');
    // darkness in boss phase 2+ when braziers are out
    let dark = 0;
    if (bossV && !bossV.dead) {
      let unlit = 0;
      for (const v of g.views.views.values()) if (v.k === 'o' && v.info.kind === 'brazier' && !v.info.lit) unlit++;
      dark = unlit / 4 * 0.9;
    }
    g.s.darknessTarget = dark;
    const wantMusic = bossV && !bossV.dead && !(bossV.f & 8192) && Math.hypot(bossV.x - me.x, bossV.y - me.y) < 32 ? 'boss' : g.zone.music;
    if (wantMusic !== this.curMusic) { this.curMusic = wantMusic; audio.music(wantMusic); }
    if ((this._ot = (this._ot || 0) + dt) > 0.5) { this._ot = 0; this.updateObjective(); }
    // damage numbers
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) { f.el.style.display = 'none'; this.dmgPool.push(f.el); this.floaters.splice(i, 1); continue; }
      const p = g.s.project(f.x, f.y, f.h + k * 1.4, {});
      f.el.style.transform = `translate(${(p.x + f.ox) | 0}px, ${(p.y + (f.oy || 0) - k * 30) | 0}px) translate(-50%, -50%) scale(${f.crit ? 1.25 - Math.min(0.25, k) : 1})`;
      f.el.style.opacity = k < 0.7 ? 1 : (1 - k) / 0.3;
    }
    this.drawMinimap();
    if ((this._nt = (this._nt || 0) + dt) > 1) { this._nt = 0; $('#netinfo').textContent = `${g.ping} ms · ${Math.round(1 / Math.max(dt, 0.001))} fps · ${(g.jsMs || 0).toFixed(1)} ms cpu${g.corrections ? ' · ' + g.corrections + ' corr' : ''}`; g.send({ t: 'ping', c: performance.now() }); }
  }

  updateObjective() {
    const c = this.game.char, z = this.game.zone;
    if (!c || !z) return;
    const w = c.waypoints || [];
    let o;
    if (c.level < 2 && z.safe) o = 'Leave Wickhollow through the south gate.';
    else if (c.skillPoints > 0) o = `You have ${c.skillPoints} skill point${c.skillPoints > 1 ? 's' : ''} — press K.`;
    else if (TALENT_LEVELS[c.talents.length] !== undefined && c.level >= TALENT_LEVELS[c.talents.length]) o = 'You may swear an Oath — press K and choose one.';
    else if (!w.includes('mire')) o = c.level < 3 ? 'Hunt in the Ashen Furrows. Grow stronger.' : 'Find the path to the Weeping Mire (far end of the Furrows).';
    else if (!w.includes('vaults')) o = c.level < 6 ? 'Hunt in the Weeping Mire.' : 'Find the way down into the Cinder Vaults (far end of the Mire).';
    else if (!w.includes('cathedral')) o = c.level < 9 ? 'Hunt in the Cinder Vaults.' : 'Find the Moth Cathedral (far end of the Vaults).';
    else if (!c.bossKills) o = 'Slay the Pale Matriarch in the Moth Cathedral. Bring friends.';
    else o = `The Matriarch returns each night (${c.bossKills} slain). Hunt for Wickforged relics.`;
    const el = document.getElementById('objective');
    if (el && el.textContent !== o) el.textContent = o;
  }

  damage(v, amount, cls) {
    if (this.floaters.length > 120) return;
    const el = this.dmgPool.pop() || (() => { const d = document.createElement('div'); $('#labels').appendChild(d); return d; })();
    el.className = 'dmg ' + cls;
    el.textContent = cls.includes('miss') ? 'dodge' : amount;
    el.style.display = '';
    const h = ((v.model && v.model.height) || 1.6) * (v.scale || 1) + 0.2;
    // numbers on the same target fan out instead of piling up
    const now = performance.now();
    if (!v.dmgFan || now - v.dmgFan.t > 450) v.dmgFan = { n: 0, t: now };
    const k = v.dmgFan.n++; v.dmgFan.t = now;
    const ox = ((k % 5) - 2) * 26 + (Math.random() - 0.5) * 8, oy = -Math.floor(k / 5) * 18 - (k % 2) * 9;
    this.floaters.push({ el, x: v.x, y: v.y, h, t: 0, life: cls.includes('crit') ? 1.1 : 0.85, ox, oy, crit: cls.includes('crit') });
  }
  floatText(text, cls) {
    const me = this.game.me;
    this.damage({ x: me.x, y: me.y, model: { height: 2 } }, text, 'heal ' + (cls || ''));
  }

  toast(text, kind = '') {
    const now = performance.now();
    if (this._lastToast === text && now - this._lastToastT < 2000) return;
    this._lastToast = text; this._lastToastT = now;
    this.chat({ text, ch: kind || 'sys' });
  }
  chat(m) {
    const log = $('#chatlog');
    const d = document.createElement('div');
    d.className = m.ch === 'all' ? '' : m.ch;
    let html = '';
    if (m.from) html += `<span class="who" data-id="${m.fromId}">${esc(m.from)}:</span> `;
    html += esc(m.text);
    if (m.item && (!m.item.base || !BASES[m.item.base] || !RARITY[m.item.rarity])) m.item = null;
    if (m.item) html += ` <span class="ilink" style="color:${RARITY[m.item.rarity].color}">[${esc(itemDisplayName(m.item))}]</span>`;
    d.innerHTML = html;
    if (m.item) { const l = d.querySelector('.ilink'); l.addEventListener('mouseenter', () => this.showItemTip(m.item)); l.addEventListener('mouseleave', () => this.hideTip()); }
    const who = d.querySelector('.who');
    if (who) who.addEventListener('click', () => { const id = +who.dataset.id; if (id && id !== this.game.me.id) this.playerMenu(id, m.from); });
    log.appendChild(d);
    while (log.children.length > 80) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
  }
  announce(text) {
    const a = $('#announce');
    a.textContent = text; a.style.opacity = 1;
    clearTimeout(this._annT);
    this._annT = setTimeout(() => { a.style.opacity = 0; }, 5000);
    this.chat({ text, ch: 'boss' });
  }
  banner(t1, t2, ms = 3200) {
    const b = $('#banner');
    b.innerHTML = `<div class="b1">${esc(t1)}</div><div class="b2">${esc(t2 || '')}</div>`;
    b.classList.add('show');
    clearTimeout(this._banT);
    this._banT = setTimeout(() => b.classList.remove('show'), ms);
  }
  zoneBanner(z) { this.banner(z.name, z.safe ? 'the last lantern' : `Monster level ${z.level}${z.id === 'cathedral' ? '' : '+'}`); $('#zonename').textContent = z.name; }
  levelUp(lv) { this.banner(`Level ${lv}`, 'New strength. Spend your skill point (K).', 2600); }
  enterZone(z) { this.minimapZone = null; this.eventPos = null; $('#eventbar').classList.add('hidden'); for (const id of ['wp', 'npc', 'stash', 'trade']) if (this.open[id]) this.closePanel(id); }
  bossInfo(a) {}

  showDeath(m) { const d = $('#deathscreen'); d.classList.remove('hidden'); $('.dhint', d).textContent = 'A party member can stand over you to pull you back. In town, the waypoint\'s Return takes you to where you fell.'; const btn = $('#respawnbtn'); btn.disabled = true; setTimeout(() => { btn.disabled = false; }, 1700); $('.dsub', d).textContent = `Slain by ${m.by}.${m.lost ? ` You dropped ${m.lost} gold in the dark.` : ''}`; this.deathAt = performance.now(); }
  hideDeath() { $('#deathscreen').classList.add('hidden'); }
  disconnected(reason) { this.toast(`Connection lost${reason ? ': ' + reason : ''}. Your character is saved — reconnecting…`, 'err'); }
  recall(m) {
    const cb = $('#castbar');
    if (m.state === 'start') {
      cb.classList.remove('hidden'); $('.ctext', cb).textContent = 'Returning to Wickhollow…';
      const t0 = performance.now(), dur = m.dur * 1000;
      clearInterval(this._rc);
      this._rc = setInterval(() => { const k = (performance.now() - t0) / dur; $('.cfill', cb).style.width = Math.min(100, k * 100) + '%'; if (k >= 1) { clearInterval(this._rc); cb.classList.add('hidden'); } }, 30);
      audio.play('waypoint', { vol: 0.5 });
    } else { clearInterval(this._rc); cb.classList.add('hidden'); if (m.state === 'cancel') this.toast('Return interrupted — stand still while the Wick calls you home.', 'err'); }
  }
  event(m) {
    const el = $('#eventbar');
    if (m.done) { $('.ename', el).textContent = m.won ? 'The shrine holds!' : 'The shrine has guttered out'; setTimeout(() => el.classList.add('hidden'), 4000); this.eventPos = null; return; }
    el.classList.remove('hidden');
    $('.ename', el).textContent = `${m.name} — ${Math.ceil(m.left)}s`;
    $('.efill', el).style.width = m.hp + '%';
    this.eventPos = { x: m.x, y: m.y };
  }
  reviving(m) {
    const cb = $('#castbar');
    if (m.prog >= 1 || m.prog <= 0) { cb.classList.add('hidden'); return; }
    cb.classList.remove('hidden'); $('.ctext', cb).textContent = `Pulling ${m.name} back from the dark…`;
    $('.cfill', cb).style.width = Math.round(m.prog * 100) + '%';
    clearTimeout(this._rvT); this._rvT = setTimeout(() => cb.classList.add('hidden'), 700);
  }
  gotItem(it, m) {
    if (it.rarity >= 3) this.banner(it.name || itemDisplayName(it), RARITY[it.rarity].name, 2200);
    this.toast(`${m.gamble ? 'Unwrapped' : m.reforge ? 'Reforged' : 'Picked up'}: ${itemDisplayName(it)}`, it.rarity >= 2 ? 'loot' : 'sys');
  }

  // ---------------- minimap ----------------
  drawMinimap() {
    const g = this.game;
    const z = g.zone;
    if (!z) return;
    const cv = $('#minimap');
    const ctx = cv.getContext('2d');
    if (this.minimapZone !== z.id) {
      this.minimapZone = z.id;
      const off = document.createElement('canvas');
      off.width = z.w; off.height = z.h;
      const o = off.getContext('2d');
      const img = o.createImageData(z.w, z.h);
      const t = z.grid.t;
      for (let i = 0; i < t.length; i++) {
        const v = t[i];
        const c = v === 0 ? [120, 105, 85, 200] : v === 2 ? [30, 50, 60, 160] : v === 3 ? [160, 60, 20, 200] : [0, 0, 0, 0];
        img.data.set(c, i * 4);
      }
      o.putImageData(img, 0, 0);
      this.mmBase = off;
    }
    const W = cv.width, S = 2.4; // pixels per tile
    ctx.clearRect(0, 0, W, W);
    ctx.save();
    ctx.beginPath(); ctx.arc(W / 2, W / 2, W / 2 - 1, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(5,5,8,.6)'; ctx.fillRect(0, 0, W, W);
    ctx.translate(W / 2, W / 2);
    ctx.rotate(Math.PI / 4); // screen-up = world (-1,-1), matching the camera
    ctx.scale(S, S);
    ctx.translate(-g.me.x, -g.me.y);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(this.mmBase, 0, 0);
    ctx.globalAlpha = 1;
    for (const e of z.exits) { ctx.fillStyle = '#80a0ff'; ctx.beginPath(); ctx.arc(e.x, e.y, 2, 0, 6.3); ctx.fill(); }
    if (z.waypoint) { ctx.fillStyle = '#c0e0ff'; ctx.fillRect(z.waypoint.x - 1.5, z.waypoint.y - 1.5, 3, 3); }
    for (const v of g.views.views.values()) {
      let col = null, r = 0.9;
      if (v.k === 'm' && !v.dead && !(v.f & 4)) { col = v.info.boss ? '#d080ff' : v.info.leader ? '#ff9030' : '#d03020'; r = v.info.boss ? 2.5 : v.info.leader ? 1.4 : 0.8; }
      else if (v.k === 'p' && v.id !== g.me.id) { col = g.views.partyIds.has(v.id) ? '#60ff60' : '#e0e0ff'; r = 1.2; }
      else if (v.k === 'n') { col = '#ffd060'; r = 1.2; }
      else if (v.k === 'i' && v.info.item && v.info.item.rarity >= 2) { col = RARITY[v.info.item.rarity].color; r = 0.8; }
      if (!col) continue;
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(v.x, v.y, r, 0, 6.3); ctx.fill();
    }
    // arrow toward where the objective points (next zone's exit, or the gate from town)
    const c = g.char;
    let goal = null;
    if (z.safe) goal = z.exits[0];
    else if (z.exits.length > 1 && c && !(c.waypoints || []).includes({ fields: 'mire', mire: 'vaults', vaults: 'cathedral' }[z.id])) goal = z.exits[1];
    if (this.eventPos) goal = this.eventPos;
    if (goal) {
      const dx = goal.x - g.me.x, dy = goal.y - g.me.y, d = Math.hypot(dx, dy);
      if (d > 40) {
        const ux = dx / d, uy = dy / d, ax = g.me.x + ux * 40, ay = g.me.y + uy * 40;
        ctx.fillStyle = this.eventPos ? '#ffb050' : '#9ab8ff';
        ctx.beginPath(); ctx.moveTo(ax + ux * 3, ay + uy * 3); ctx.lineTo(ax - uy * 2, ay + ux * 2); ctx.lineTo(ax + uy * 2, ay - ux * 2); ctx.closePath(); ctx.fill();
      }
    }
    if (this.eventPos) { ctx.strokeStyle = '#ffb050'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(this.eventPos.x, this.eventPos.y, 3 + Math.sin(performance.now() / 200), 0, 6.3); ctx.stroke(); }
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(g.me.x, g.me.y, 1.4, 0, 6.3); ctx.fill();
    ctx.restore();
  }

  // ---------------- party / prompts ----------------
  party(members) {
    const el = $('#party');
    this.partyMembers = members;
    if (!members.length) { el.innerHTML = ''; return; }
    el.innerHTML = members.map(m => `<div class="pm ${m.dead ? 'dead' : ''}"><div class="nm"><span>${esc(m.name)} <span style="color:#8a7f70;font-size:11px">${m.lvl} ${CLASSES[m.cls].name}</span></span><span class="zn">${m.zone ? esc(m.zone) : ''}</span></div><div class="hb"><div style="width:${m.hp}%"></div></div><div class="mb"><div style="width:${m.mp}%"></div></div></div>`).join('') + '<span class="leave">leave party</span>';
    el.querySelector('.leave').onclick = () => this.game.send({ t: 'party', op: 'leave' });
  }
  prompt(html, buttons, timeout = 30000) {
    const p = document.createElement('div');
    p.className = 'prompt';
    p.innerHTML = html + '<div class="rowbtns"></div>';
    const rb = p.querySelector('.rowbtns');
    for (const [label, fn] of buttons) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = label; b.onclick = () => { fn(); p.remove(); }; rb.appendChild(b); }
    $('#prompts').appendChild(p);
    setTimeout(() => p.remove(), timeout);
  }
  partyInvite(m) {
    this.prompt(`<b>${esc(m.name)}</b> (${m.lvl} ${CLASSES[m.cls].name}) invites you to a party.`, [['Join', () => this.game.send({ t: 'party', op: 'join', id: m.from })], ['Decline', () => this.game.send({ t: 'party', op: 'decline', id: m.from })]]);
  }
  tradeRequest(m) {
    audio.play('ui_open');
    this.prompt(`<b>${esc(m.name)}</b> wants to trade.`, [['Trade', () => this.game.send({ t: 'trade', op: 'accept', id: m.from })], ['Decline', () => this.game.send({ t: 'trade', op: 'cancel', id: m.from })]]);
  }
  playerMenu(id, name) {
    const btns = [];
    if (!this.game.views.partyIds.has(id)) btns.push(['Invite to party', () => this.game.send({ t: 'party', op: 'invite', id })]);
    btns.push(['Trade', () => this.game.send({ t: 'trade', op: 'req', id })], ['Inspect', () => this.game.send({ t: 'inspect', id })], ['Close', () => {}]);
    this.prompt(`<b>${esc(name)}</b>`, btns, 12000);
  }

  // ---------------- tooltips ----------------
  showTipHtml(html) { this.tooltip.innerHTML = html; this.tooltip.classList.remove('hidden'); this.placeTooltip(); }
  hideTip() { this.tooltip.classList.add('hidden'); }
  placeTooltip() {
    const t = this.tooltip; const w = t.offsetWidth, h = t.offsetHeight;
    let x = this.mx + 18, y = this.my + 12;
    if (x + w > window.innerWidth - 8) x = this.mx - w - 14;
    if (y + h > window.innerHeight - 8) y = window.innerHeight - h - 8;
    t.style.left = x + 'px'; t.style.top = Math.max(4, y) + 'px';
  }
  itemHtml(it, opts = {}) {
    const R = RARITY[it.rarity || 0];
    const b = BASES[it.base];
    let h = `<div class="tn" style="color:${R.color}">${esc(itemDisplayName(it))}</div>`;
    h += `<div class="tb">${R.name} ${it.name ? esc(b.names[it.tier || 0]) : ''} · ${SLOT_NAMES[b.slot === 'ring' ? 'ring1' : b.slot]} · item level ${it.ilvl || 1}</div><div class="sep"></div>`;
    for (const l of itemLines(it)) h += `<div class="${l.c}">${esc(l.t)}</div>`;
    if (it.lore) h += `<div class="lore">"${esc(it.lore)}"</div>`;
    const c = this.game && this.game.char;
    if ((it.req || 1) > 1) h += `<div class="${c && c.level < it.req ? 'req' : 'tb'}">Requires level ${it.req}</div>`;
    if (opts.price) h += `<div class="val">Price: <span class="gold">${opts.price}</span> gold</div>`;
    else if (!opts.noValue) h += `<div class="val">Sells for ${itemValue(it)} gold</div>`;
    if (opts.compare && c) h += this.deltaHtml(it);
    if (opts.compare && c) {
      const slot = b.slot === 'ring' ? 'ring1' : b.slot;
      const cur = c.equip[slot];
      if (cur && cur !== it) h += `<div class="cmp"><div class="tb">Currently equipped:</div><div style="color:${RARITY[cur.rarity].color}">${esc(itemDisplayName(cur))}</div>${itemLines(cur).map(l => `<div class="${l.c}" style="opacity:.75">${esc(l.t)}</div>`).join('')}</div>`;
    }
    if (opts.hint) h += `<div class="tb" style="margin-top:4px">${opts.hint}</div>`;
    return h;
  }
  showItemTip(it, opts) { this.showTipHtml(this.itemHtml(it, opts)); }
  // what equipping this would change, in plain numbers
  deltaHtml(it) {
    try {
      const c = this.game.char;
      const b = BASES[it.base];
      let slot = b.slot;
      if (slot === 'ring') slot = !c.equip.ring1 ? 'ring1' : !c.equip.ring2 ? 'ring2' : 'ring1';
      if (c.equip[slot] === it) return '';
      const eq = { ...c.equip, [slot]: it };
      if (slot === 'weapon' && b.twoHand) eq.offhand = null;
      const s0 = computeStats(c), s1 = computeStats({ ...c, equip: eq });
      const primary = CLASSES[c.cls].skills[0];
      const spell = SKILLS[primary].kind === 'spell';
      const dps = (s) => {
        const ok = spell || (SKILLS[primary].kind === 'melee' ? s.wkind === 'melee' : s.wkind === 'ranged');
        const base = spell ? (s.spell[0] + s.spell[1]) / 2 * (1 + s.spellPct / 100) : ((s.dmg[0] + s.dmg[1]) / 2 + s.flatDmg) * (ok ? 1 : 0.5) * (1 + s.dmgPct / 100) + s.fireDmg;
        return base * (1 + s.crit / 100 * s.critDmg / 100) * (1 + s.atkSpeed / 100);
      };
      const rows = [['Damage', dps(s0), dps(s1), 1], ['Life', s0.maxHp, s1.maxHp, 0], ['Armour', s0.armor, s1.armor, 0], [CLASSES[c.cls].resource, s0.maxMp, s1.maxMp, 0], ['Crit', s0.crit, s1.crit, 0], ['Move', s0.moveSpeed, s1.moveSpeed, 0]];
      const out = rows.filter(r => Math.abs(r[2] - r[1]) >= (r[3] ? 0.5 : 1)).map(([n, a, b2, isD]) => {
        const d = b2 - a; const pct = isD && a > 0 ? ` (${d > 0 ? '+' : ''}${Math.round(d / a * 100)}%)` : '';
        return `<div class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${n} ${d > 0 ? '+' : ''}${isD ? d.toFixed(1) : Math.round(d)}${pct}</div>`;
      });
      for (const pw of s1.powers) if (!s0.powers.has(pw)) out.push(`<div class="up">▲ Gain: ${esc(POWERS[pw] || pw)}</div>`);
      for (const pw of s0.powers) if (!s1.powers.has(pw)) out.push(`<div class="down">▼ Lose: ${esc(POWERS[pw] || pw)}</div>`);
      const sk0 = Object.entries(s0.skillBonus), sk1 = Object.entries(s1.skillBonus);
      for (const [id, n] of sk1) if ((s0.skillBonus[id] || 0) < n && SKILLS[id] && SKILLS[id].cls === c.cls) out.push(`<div class="up">▲ ${SKILLS[id].name} +${n - (s0.skillBonus[id] || 0)}</div>`);
      for (const [id, n] of sk0) if ((s1.skillBonus[id] || 0) < n && SKILLS[id] && SKILLS[id].cls === c.cls) out.push(`<div class="down">▼ ${SKILLS[id].name} -${n - (s1.skillBonus[id] || 0)}</div>`);
      return out.length ? `<div class="cmp"><div class="tb">If equipped:</div>${out.join('')}</div>` : '';
    } catch (e) { return ''; }
  }
  showSkillTip(id) {
    const sk = SKILLS[id]; const c = this.game.char;
    const rank = c.skills[id] || 0;
    const bonus = (c.stats.skillBonus[id] || 0) + (c.stats.allSkills || 0);
    let h = `<div class="tn" style="color:#f0d890">${sk.name}</div><div class="tb">${rank ? `Rank ${rank}${bonus && rank ? ` (+${bonus})` : ''}` : `Unlocks at level ${sk.unlock}`} · ${sk.cost ? sk.cost + ' ' + CLASSES[sk.cls].resource : 'free'}${sk.cd ? ' · ' + sk.cd + 's cooldown' : ''}</div><div class="sep"></div><div class="base">${esc(sk.desc)}</div>`;
    if (sk.base) h += `<div class="affix">${Math.round(skillDamageMult(sk, Math.max(1, rank + bonus)) * 100)}% ${sk.kind === 'spell' ? 'spell power' : 'weapon damage'}${rank < 10 ? ` (next rank: ${Math.round(skillDamageMult(sk, Math.max(1, rank + bonus) + 1) * 100)}%)` : ''}</div>`;
    if (sk.heal) h += `<div class="affix">Heals ${Math.round((sk.heal + sk.perRank * (Math.max(1, rank + bonus) - 1)) * 100)}% of max life</div>`;
    this.showTipHtml(h);
  }

  // ---------------- panels ----------------
  togglePanel(id, force) {
    const on = force !== undefined ? force : !this.open[id];
    if (on) { this.open[id] = true; if (id === 'roll') this.game.send({ t: 'roll' }); this.renderPanel(id); audio.play('ui_open', { vol: 0.5 }); }
    else this.closePanel(id);
  }
  closePanel(id) {
    if (!this.open[id]) return;
    delete this.open[id];
    const el = document.getElementById('p-' + id);
    if (el) el.remove();
    this.hideTip();
    if (id === 'trade' && this.tradeState) this.game.send({ t: 'trade', op: 'cancel' });
    if (id === 'npc') this.npcState = null;
    if ((id === 'npc' || id === 'stash' || id === 'trade') && this.open.inv) this.renderPanel('inv');
    audio.play('ui_close', { vol: 0.4 });
  }
  closeAll() { let any = false; for (const id of Object.keys(this.open)) { this.closePanel(id); any = true; } return any; }
  panelEl(id, title) {
    let el = document.getElementById('p-' + id);
    if (!el) {
      el = document.createElement('div'); el.id = 'p-' + id; el.className = 'panel';
      this.panels.appendChild(el);
      el.addEventListener('mousedown', e => e.stopPropagation());
    }
    el.innerHTML = `<h2>${title}<span class="x">✕</span></h2>`;
    el.querySelector('.x').onclick = () => this.closePanel(id);
    return el;
  }
  renderPanel(id) {
    const c = this.game && this.game.char;
    if (!c || !this.open[id]) return;
    const fn = { settings: this.renderSettings, roll: this.renderRoll, inv: this.renderInv, skills: this.renderSkills, char: this.renderCharPanel, npc: this.renderNpc, trade: this.renderTrade, wp: this.renderWp, stash: this.renderStash, inspect: this.renderInspect, help: this.renderHelp }[id];
    if (fn) fn.call(this, c);
  }

  slotEl(it, cls, opts = {}) {
    const d = document.createElement('div');
    d.className = cls + (it ? ' r' + it.rarity : '') + (it && opts.checkReq && (it.req || 1) > this.game.char.level ? ' cant' : '');
    if (it) d.style.backgroundImage = `url(${itemIcon(it.base, it.rarity, 64)})`;
    if (it) {
      d.addEventListener('mouseenter', () => this.showItemTip(it, opts.tip || {}));
      d.addEventListener('mouseleave', () => this.hideTip());
    }
    return d;
  }

  renderInv(c) {
    const el = this.panelEl('inv', 'Inventory');
    const eg = document.createElement('div'); eg.className = 'equipgrid';
    const layout = { helm: [2, 1], amulet: [3, 1], weapon: [1, 2], chest: [2, 2], offhand: [3, 2], gloves: [1, 3], ring1: [2, 3], ring2: [3, 3], boots: [2, 4] };
    for (const slot of SLOTS) {
      const it = c.equip[slot];
      const d = this.slotEl(it, 'eslot' + (it ? ' filled' : ''), { tip: { noValue: true, hint: 'Click to unequip' } });
      d.style.gridColumn = layout[slot][0]; d.style.gridRow = layout[slot][1];
      d.innerHTML = `<div class="lab">${SLOT_NAMES[slot]}</div>`;
      d.onclick = (e) => { if (!it) return; if (e.shiftKey) return this.linkToChat(slot); this.game.send({ t: 'unequip', slot }); this.hideTip(); };
      eg.appendChild(d);
    }
    el.appendChild(eg);
    const ig = document.createElement('div'); ig.className = 'invgrid';
    const trading = this.tradeState;
    const offered = new Set(trading ? trading.mine.items.map(i => i.uid) : []);
    const shopping = this.open.npc && this.npcState;
    const stashing = this.open.stash;
    c.inv.forEach((it, i) => {
      const hint = trading ? 'Click to offer in trade' : stashing ? 'Click to move to stash' : shopping ? (this.npcState.role === 'smith' ? `Click to sell${it && it.rarity >= 1 && it.rarity <= 3 ? ` · Alt-click to reforge (${Math.round(itemValue(it) * 1.5 + 20)} gold)` : ''}` : 'Click to sell') : 'Click to equip · Ctrl-click to drop · Shift-click to link in chat';
      const d = this.slotEl(it, 'islot' + (it && offered.has(it.uid) ? ' locked' : ''), { checkReq: true, tip: { compare: true, hint } });
      d.onclick = (e) => {
        if (!it) return;
        this.hideTip();
        if (e.shiftKey) return this.linkToChat(i);
        if (trading) { const s = new Set(offered); if (s.has(it.uid)) s.delete(it.uid); else s.add(it.uid); this.game.send({ t: 'trade', op: 'offer', items: [...s], gold: trading.mine.gold }); return; }
        if (stashing) return this.game.send({ t: 'stash', from: 'inv', idx: i });
        if (shopping) {
          if (e.altKey && this.npcState.role === 'smith') return this.game.send({ t: 'reforge', idx: i });
          if (it.rarity >= 3) return this.prompt(`Sell <b style="color:${RARITY[it.rarity].color}">${esc(itemDisplayName(it))}</b> for ${itemValue(it)} gold?`, [['Sell', () => this.game.send({ t: 'sell', idx: i })], ['Keep', () => {}]], 10000);
          return this.game.send({ t: 'sell', idx: i });
        }
        if (e.ctrlKey) return this.game.send({ t: 'drop', idx: i });
        this.game.send({ t: 'equip', idx: i });
      };
      d.oncontextmenu = (e) => { e.preventDefault(); if (it && shopping) this.game.send({ t: 'sell', idx: i }); };
      ig.appendChild(d);
    });
    el.appendChild(ig);
    const f = document.createElement('div'); f.className = 'invfoot';
    f.innerHTML = `<span class="gold">${c.gold} gold</span><span style="color:#8a7f70">${c.inv.filter(Boolean).length}/${c.inv.length}</span>`;
    el.appendChild(f);
  }
  linkToChat(ref) {
    this.linkItem = ref;
    const c = this.game.char;
    const it = typeof ref === 'string' ? c.equip[ref] : c.inv[ref];
    const inp = $('#chatin'); inp.focus();
    inp.value = `Look at this — ${it ? itemDisplayName(it) : ''}! `;
  }

  renderSkills(c) {
    const el = this.panelEl('skills', `Skills — ${CLASSES[c.cls].name}${c.skillPoints ? ` <span style="color:#ffb347;font-size:14px">&nbsp;${c.skillPoints} point${c.skillPoints > 1 ? 's' : ''} to spend</span>` : ''}`);
    CLASSES[c.cls].skills.forEach((id, i) => {
      const sk = SKILLS[id];
      const r = c.skills[id] || 0;
      const locked = c.level < sk.unlock;
      const row = document.createElement('div'); row.className = 'skrow';
      const bonus = r ? (c.stats.skillBonus[id] || 0) + (c.stats.allSkills || 0) : 0;
      row.innerHTML = `<div class="ic ${locked || !r ? 'locked' : ''}" style="background-image:url(${skillIcon(id, 48)})"></div><div class="info"><div class="nm">${sk.name} <span style="color:#8a7f70;font-size:12px">[${SKILL_SLOTS[i]}]</span></div><div class="ds">${esc(sk.desc)}</div></div><div class="rank">${locked ? `Level ${sk.unlock}` : `${r}${bonus ? `<span style="color:#8aa0ff"> +${bonus}</span>` : ''} / 10`}</div>`;
      const b = document.createElement('button'); b.className = 'btn plus' + (c.skillPoints && !locked && r < 10 ? ' glow' : ''); b.textContent = '+';
      b.disabled = !c.skillPoints || locked || r >= 10;
      b.onclick = () => { this.game.send({ t: 'learn', id }); audio.play('ui_click'); };
      row.appendChild(b);
      row.querySelector('.ic').addEventListener('mouseenter', () => this.showSkillTip(id));
      row.querySelector('.ic').addEventListener('mouseleave', () => this.hideTip());
      el.appendChild(row);
    });
    const h = document.createElement('h3'); h.textContent = 'Oaths — choose one at each level'; el.appendChild(h);
    const tg = document.createElement('div'); tg.className = 'talents';
    TALENTS[c.cls].forEach((pair, tier) => {
      const lv = document.createElement('div'); lv.className = 'lv'; lv.textContent = `Level ${TALENT_LEVELS[tier]}`; tg.appendChild(lv);
      pair.forEach((t, k) => {
        const d = document.createElement('div');
        const picked = c.talents[tier] === t.id, other = c.talents[tier] && !picked;
        const avail = c.talents.length === tier && c.level >= TALENT_LEVELS[tier];
        d.className = 'tal' + (picked ? ' picked' : '') + (other ? ' other' : '') + (avail ? ' avail' : '');
        d.innerHTML = `<div class="tn">${t.name}</div><div>${esc(t.desc)}</div>`;
        if (avail) d.onclick = () => this.prompt(`Swear the Oath of <b>${esc(t.name)}</b>? It cannot be undone.<br><span style="color:#a89880;font-size:12px">${esc(t.desc)}</span>`, [['Swear it', () => { this.game.send({ t: 'talent', tier, pick: k }); audio.play('levelup', { vol: 0.5 }); }], ['Not yet', () => {}]], 20000);
        tg.appendChild(d);
      });
    });
    el.appendChild(tg);
  }

  renderCharPanel(c) {
    const el = this.panelEl('char', `${esc(c.name)}`);
    const s = c.stats;
    const rows = [['Class', `${CLASSES[c.cls].name}, level ${c.level}`], ['Life', s.maxHp], [CLASSES[c.cls].resource, s.maxMp], ['Armour', s.armor], ['Weapon damage', `${s.dmg[0]}-${s.dmg[1]}`], ['Spell power', `${s.spell[0]}-${s.spell[1]}`],
      ['Attack damage', `+${s.dmgPct}%`], ['Spell damage', `+${s.spellPct}%`], ['Critical chance', `${s.crit}%`], ['Critical damage', `+${s.critDmg}%`], ['Attack & cast speed', `+${s.atkSpeed}%`], ['Movement', `+${s.moveSpeed}%`],
      ['Block', `${s.block}%`], ['Life steal', `${s.lifeSteal}%`], ['Life / Resource regen', `${s.hpRegen} / ${s.mpRegen}`], ['Resist fire / venom / gloom', `${s.res.fire}% / ${s.res.poison}% / ${s.res.gloom}%`], ['Better loot', `+${s.magicFind}%`], ['Cooldowns', `-${s.cdr}%`],
      ['Monsters slain', c.kills], ['Matriarchs slain', c.bossKills], ['Deaths', c.deaths]];
    const g = document.createElement('div'); g.className = 'statgrid';
    g.innerHTML = rows.map(([k, v]) => `<span style="color:#a89880">${k}</span><span>${v}</span>`).join('');
    el.appendChild(g);
    if (s.powers.length) { const p = document.createElement('div'); p.style.cssText = 'margin-top:8px;color:#ffb060;font-size:13px'; p.innerHTML = s.powers.map(x => '• ' + esc(x)).join('<br>'); el.appendChild(p); }
  }

  npc(m) { this.npcState = m; this.open.npc = true; this.renderPanel('npc'); if (!this.open.inv && ['merchant', 'smith', 'curio'].includes(m.role)) this.togglePanel('inv', true); audio.play('ui_open'); }
  shop(items) { if (this.npcState) { this.npcState.shop = items; this.renderPanel('npc'); } }
  renderNpc(c) {
    const m = this.npcState; if (!m) return;
    const el = this.panelEl('npc', esc(m.name));
    const lines = NPC_LINES[m.role] || [''];
    const line = document.createElement('div'); line.className = 'npcline';
    line.textContent = m.role === 'elder' ? lines.join(' ') : '"' + (m.role === 'villager' ? lines[(m.id * 7 + Math.floor(Date.now() / 20000)) % lines.length] : lines[0]) + '"';
    el.appendChild(line);
    if (m.role === 'merchant' || m.role === 'smith') {
      const rb = document.createElement('div'); rb.className = 'rowbtns';
      for (const [k, n, label] of [['hp', 1, 'Healing Draught'], ['hp', 5, '5 Draughts'], ['mp', 1, 'Wick Oil'], ['mp', 5, '5 Oils']]) {
        const b = document.createElement('button'); b.className = 'btn'; b.innerHTML = `${label} <span class="gold">${POTION_PRICE[k] * n}g</span>`;
        b.onclick = () => this.game.send({ t: 'buy', what: k, n }); rb.appendChild(b);
      }
      el.appendChild(rb);
      const h = document.createElement('h3'); h.textContent = 'Wares'; el.appendChild(h);
      const sg = document.createElement('div'); sg.className = 'shopgrid';
      (m.shop || []).forEach((it, i) => {
        const d = this.slotEl(it, 'islot', { checkReq: true, tip: { price: it.price, compare: true, hint: 'Click to buy' } });
        d.onclick = () => { this.hideTip(); this.game.send({ t: 'buy', idx: i }); };
        sg.appendChild(d);
      });
      el.appendChild(sg);
      const hint = document.createElement('div'); hint.className = 'hint';
      hint.textContent = m.role === 'smith' ? 'Click items in your pack to sell them. Alt-click a Charmed, Rare or Fabled item to reforge its enchantments (costs gold).' : 'Click items in your pack to sell them.';
      el.appendChild(hint);
    } else if (m.role === 'curio') {
      const h = document.createElement('h3'); h.innerHTML = `Buy a wrapped curio — <span class="gold">${m.gambleCost} gold</span> each. Could be anything. Could be Wickforged.`; el.appendChild(h);
      const sg = document.createElement('div'); sg.className = 'shopgrid';
      for (const base of ['sword', 'axe', 'mace', 'bow', 'crossbow', 'staff', 'wand', 'shield', 'orb', 'quiver', 'helm', 'hood', 'circlet', 'plate', 'leather', 'robe', 'gauntlets', 'gloves', 'boots', 'greaves', 'ring', 'amulet']) {
        const d = this.slotEl({ base, rarity: 0, tier: 1 }, 'islot');
        d.onmouseenter = () => this.showTipHtml(`<div class="tn">Wrapped ${esc(base)}</div><div class="tb">Something shaped like a ${esc(base)}, wrapped in black cloth.</div><div class="val">${m.gambleCost} gold</div>`);
        d.onclick = () => { this.hideTip(); this.game.send({ t: 'gamble', base }); };
        sg.appendChild(d);
      }
      el.appendChild(sg);
      const hint = document.createElement('div'); hint.className = 'hint'; hint.textContent = 'You can also sell items here.'; el.appendChild(hint);
    }
  }

  stash() { this.open.stash = true; this.renderPanel('stash'); if (!this.open.inv) this.togglePanel('inv', true); }
  renderStash(c) {
    const el = this.panelEl('stash', 'Your Stash');
    const ig = document.createElement('div'); ig.className = 'invgrid';
    c.stash.forEach((it, i) => {
      const d = this.slotEl(it, 'islot', { tip: { hint: 'Click to take' } });
      d.onclick = () => { if (it) { this.hideTip(); this.game.send({ t: 'stash', from: 'stash', idx: i }); } };
      ig.appendChild(d);
    });
    el.appendChild(ig);
    const h = document.createElement('div'); h.className = 'hint'; h.textContent = 'Items here are safe and kept forever. Click items in your pack to store them.'; el.appendChild(h);
  }

  waypoint() { this.open.wp = true; this.renderPanel('wp'); audio.play('waypoint', { vol: 0.4 }); }
  renderWp(c) {
    const el = this.panelEl('wp', 'Waypoint');
    const names = { town: 'Wickhollow', fields: 'The Ashen Furrows (1-4)', mire: 'The Weeping Mire (4-8)', vaults: 'The Cinder Vaults (8-12)', cathedral: 'The Moth Cathedral (boss)' };
    if (c.ret && this.game.zone.safe) {
      const b = document.createElement('button'); b.className = 'btn wpl'; b.style.borderColor = '#ffb347';
      b.textContent = `↩ Return to where you were (${names[c.ret] || c.ret})`;
      b.onclick = () => { this.game.send({ t: 'wp', to: 'return' }); this.closePanel('wp'); };
      el.appendChild(b);
    }
    for (const z of ['town', 'fields', 'mire', 'vaults', 'cathedral']) {
      const b = document.createElement('button'); b.className = 'btn wpl';
      const has = c.waypoints.includes(z);
      b.textContent = (has ? '' : '🔒 ') + names[z];
      b.disabled = !has || this.game.zone.id === z;
      b.onclick = () => { this.game.send({ t: 'wp', to: z }); this.closePanel('wp'); };
      el.appendChild(b);
    }
  }

  trade(state) {
    this.tradeState = state;
    if (!state) { delete this.open.trade; const el = document.getElementById('p-trade'); if (el) el.remove(); if (this.open.inv) this.renderPanel('inv'); return; }
    this.open.trade = true;
    if (!this.open.inv) this.togglePanel('inv', true); else this.renderPanel('inv');
    this.renderPanel('trade');
  }
  renderTrade(c) {
    const s = this.tradeState; if (!s) return;
    const el = this.panelEl('trade', `Trading with ${esc(s.with)}`);
    const cols = document.createElement('div'); cols.className = 'tradecols';
    const box = (title, side, mine) => {
      const b = document.createElement('div'); b.className = 'tradebox' + (side.ok ? ' ok' : '');
      b.innerHTML = `<div style="margin-bottom:4px">${title}${side.ok ? ' <span style="color:#7fd070">✔ accepted</span>' : ''}</div>`;
      const g = document.createElement('div'); g.className = 'tgrid';
      for (const it of side.items) { const d = this.slotEl(it, 'islot', { tip: { compare: !mine } }); if (mine) d.onclick = () => { const items = s.mine.items.map(x => x.uid).filter(u => u !== it.uid); this.game.send({ t: 'trade', op: 'offer', items, gold: s.mine.gold }); }; g.appendChild(d); }
      b.appendChild(g);
      const gl = document.createElement('div'); gl.style.marginTop = '6px';
      if (mine) { gl.innerHTML = `Gold: <input type="number" min="0" max="${c.gold}" value="${side.gold}" style="width:90px;background:#000;color:#f0d050;border:1px solid #5a4630">`; const inp = gl.querySelector('input'); inp.onkeydown = e => e.stopPropagation(); inp.onchange = () => this.game.send({ t: 'trade', op: 'offer', items: s.mine.items.map(x => x.uid), gold: +inp.value | 0 }); }
      else gl.innerHTML = `Gold: <span class="gold">${side.gold}</span>`;
      b.appendChild(gl);
      return b;
    };
    cols.appendChild(box('Your offer', s.mine, true));
    cols.appendChild(box(`${esc(s.with)} offers`, s.theirs, false));
    el.appendChild(cols);
    const rb = document.createElement('div'); rb.className = 'rowbtns';
    const ok = document.createElement('button'); ok.className = 'btn'; ok.textContent = s.mine.ok ? 'Waiting…' : 'Accept trade'; ok.disabled = s.mine.ok; ok.onclick = () => this.game.send({ t: 'trade', op: 'ok', ver: s.ver });
    const cancel = document.createElement('button'); cancel.className = 'btn'; cancel.textContent = 'Cancel'; cancel.onclick = () => this.game.send({ t: 'trade', op: 'cancel' });
    rb.append(ok, cancel); el.appendChild(rb);
    const h = document.createElement('div'); h.className = 'hint'; h.textContent = 'Click items in your pack to offer them. Any change un-accepts both sides.'; el.appendChild(h);
  }

  inspect(m) { this.inspectState = m; this.open.inspect = true; this.renderPanel('inspect'); }
  renderInspect() {
    const m = this.inspectState; if (!m) return;
    const el = this.panelEl('inspect', `${esc(m.name)} — level ${m.level} ${CLASSES[m.cls].name}`);
    const eg = document.createElement('div'); eg.className = 'equipgrid';
    const layout = { helm: [2, 1], amulet: [3, 1], weapon: [1, 2], chest: [2, 2], offhand: [3, 2], gloves: [1, 3], ring1: [2, 3], ring2: [3, 3], boots: [2, 4] };
    for (const slot of SLOTS) { const it = m.equip[slot]; const d = this.slotEl(it, 'eslot' + (it ? ' filled' : ''), { tip: { noValue: true, compare: true } }); d.style.gridColumn = layout[slot][0]; d.style.gridRow = layout[slot][1]; eg.appendChild(d); }
    el.appendChild(eg);
    const s = document.createElement('div'); s.style.fontSize = '13px'; s.style.color = '#a89880';
    s.textContent = `Life ${m.stats.maxHp} · Armour ${m.stats.armor} · Crit ${m.stats.crit}% · ${m.kills} kills · ${m.bossKills} Matriarchs`;
    el.appendChild(s);
  }

  roll(m) { this.rollState = m; if (this.open.roll) this.renderPanel('roll'); }
  renderRoll() {
    const el = this.panelEl('roll', 'The Roll of Lamplighters');
    const m = this.rollState;
    if (!m) { el.insertAdjacentHTML('beforeend', '<div class="hint">Reading the roll…</div>'); return; }
    const row = (o, i, online) => `<tr class="${online && o.id !== this.game.me.id ? 'rr' : ''}" data-id="${o.id || ''}" data-name="${esc(o.name)}"><td style="color:#8a7f70">${i + 1}</td><td>${esc(o.name)}</td><td style="color:#a89880">${CLASSES[o.cls] ? CLASSES[o.cls].name : ''}</td><td>${o.level}</td><td style="color:#c8b0f0">${o.bossKills ? '☾ ' + o.bossKills : ''}</td>${online ? `<td style="color:#8a7f70;font-size:12px">${esc(o.zone)}${o.party ? ' · party of ' + o.party : ''}</td>` : `<td style="color:#8a7f70">${o.kills} slain</td>`}</tr>`;
    el.insertAdjacentHTML('beforeend', `<h3>Burning tonight (${m.online.length})</h3><table class="roll">${m.online.map((o, i) => row(o, i, true)).join('')}</table><h3>The brightest who ever walked out the gate</h3><table class="roll">${m.hall.map((o, i) => row(o, i, false)).join('')}</table><div class="hint">Click someone burning tonight to invite, trade or inspect. ☾ = Matriarchs slain.</div>`);
    el.querySelectorAll('tr.rr').forEach(tr => tr.onclick = () => { const id = +tr.dataset.id; if (id) this.playerMenu(id, tr.dataset.name); });
  }

  settings() { try { return JSON.parse(localStorage.getItem('wick_settings') || '{}'); } catch { return {}; } }
  applySettings() {
    const st = { master: 1, music: 1, sfx: 1, muted: false, ...this.settings() };
    try { audio.setMaster(st.master); audio.setMusicVolume(st.music); audio.setSfxVolume(st.sfx); audio.setMuted(st.muted); } catch {}
    if (st.quality && this.game && this.game.s) this.game.s.setQuality(st.quality === 'low' ? 2 : st.quality === 'medium' ? 1 : 0);
    return st;
  }
  renderSettings() {
    const el = this.panelEl('settings', 'Settings');
    const st = this.applySettings();
    const save = (k, v) => { try { const cur = this.settings(); cur[k] = v; localStorage.setItem('wick_settings', JSON.stringify(cur)); } catch {} this.applySettings(); };
    const row = (label, k, v) => { const d = document.createElement('div'); d.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin:8px 0;gap:12px'; d.innerHTML = `<span>${label}</span><input type="range" min="0" max="1" step="0.05" value="${v}" style="width:180px">`; d.querySelector('input').oninput = (e) => save(k, +e.target.value); el.appendChild(d); };
    row('Master volume', 'master', st.master);
    row('Music', 'music', st.music);
    row('Effects', 'sfx', st.sfx);
    const m = document.createElement('div'); m.className = 'rowbtns';
    const mute = document.createElement('button'); mute.className = 'btn'; mute.textContent = st.muted ? 'Unmute' : 'Mute all'; mute.onclick = () => { save('muted', !st.muted); this.renderPanel('settings'); };
    m.appendChild(mute);
    for (const q of ['high', 'medium', 'low']) { const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Graphics: ' + q; if ((st.quality || 'high') === q) b.style.borderColor = '#ffb347'; b.onclick = () => { save('quality', q); if (q === 'high') location.reload(); else this.renderPanel('settings'); }; m.appendChild(b); }
    el.appendChild(m);
    const h = document.createElement('div'); h.className = 'hint'; h.textContent = 'Graphics drop automatically if the frame rate is low. Choosing "high" reloads the page.'; el.appendChild(h);
  }

  renderHelp() {
    const el = this.panelEl('help', 'How to survive Wickhollow');
    const d = document.createElement('div');
    d.innerHTML = `<p><kbd>Left click</kbd> move, attack, talk, pick up. Hold to keep moving. <kbd>Shift</kbd>+click attacks in place.</p>
<p><kbd>Right click</kbd>, <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> <kbd>R</kbd> — your skills, aimed at the cursor. <kbd>1</kbd> healing draught, <kbd>2</kbd> wick oil.</p>
<p><kbd>T</kbd> return to town (then use the waypoint's <i>Return</i> to go back). <kbd>I</kbd> inventory · <kbd>K</kbd> skills & oaths · <kbd>C</kbd> character · <kbd>Enter</kbd> chat (<kbd>/p</kbd> party) · <kbd>L</kbd> who's online · <kbd>O</kbd> settings · <kbd>G</kbd> cheer · <kbd>Alt</kbd> hide item labels · mouse wheel zoom.</p>
<p><b>Gloam Surges:</b> when the Gloam surges at a lantern shrine nearby (marked on the minimap), run over and hold it with whoever is there — it pays out in loot.</p>
<p><b>Red shapes on the ground</b> show where a big attack will land — they fill up until it hits. Step out.</p>
<p><b>Others:</b> click a player's name in chat, or click them, to invite, trade or inspect. Party members share XP and can stand over a fallen friend to pull them back from the dark.</p>
<p><b>Loot:</b> <span style="color:var(--r1)">Charmed</span>, <span style="color:var(--r2)">Rare</span>, <span style="color:var(--r3)">Fabled</span> and <span style="color:var(--r4)">Wickforged</span> items carry stronger enchantments and powers that change how you fight. Sell what you don't need, gamble at Ysolde's, reforge at Harrow's, store treasures in your stash, shift-click an item to show it off in chat.</p>
<p><b>The Moth Cathedral:</b> the Pale Matriarch snuffs the braziers. Stand by a brazier to rekindle it — the dark burns anyone far from light.</p>`;
    el.appendChild(d);
  }
}

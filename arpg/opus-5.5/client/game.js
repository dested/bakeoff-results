// Client game state: networking, local prediction, interpolation clock, event handling.
import { Grid, decodeTiles } from '../shared/grid.js';
import { SKILLS, CLASSES } from '../shared/data/classes.js';
import { MONSTERS } from '../shared/data/monsters.js';
import { audio } from './audio.js';
import { FX_NAMES, HIT_KINDS } from './render/fx.js';
const MATERIAL = { husk: 'ash', crow: 'feather', strawman: 'straw', harvester: 'ash', bloater: 'slime', wisp: 'ember', hag: 'ichor', lurker: 'ichor', imp: 'ember', golem: 'stone', knight: 'metal', cocoon: 'dust', moth: 'dust', matriarch: 'dust' };
const hasFx = (n) => FX_NAMES.includes(n);

export class Game {
  constructor(scene3d, views, ui) {
    this.s = scene3d; this.views = views; this.ui = ui;
    this.ws = null;
    this.zones = {};
    this.zone = null; this.grid = null;
    this.me = { id: 0, x: 0, y: 0, facing: Math.PI / 2, speed: 5, moving: false, hp: 1, mp: 1, maxHp: 1, maxMp: 1, flags: 0, busyUntil: 0 };
    this.char = null;
    this.path = null; this.seq = 0; this.mvT = 0; this.sentX = 0; this.sentY = 0;
    this.clock = 0; // local seconds
    this.offset = null; // localTime - serverTime
    this.cds = {};
    this.lockUntil = 0;
    this.moveAnim = null;
    this.handlers = {};
    this.pending = null; // intent: {type:'attack'|'pick'|'npc'|'exit'|'wp', id, skill, x, y}
    this.connected = false;
    this.ping = 0;
    this.bossId = 0;
    this.lastHurtT = 0;
    this.autopilot = null;
    this.stuck = 0;
  }

  connect(hello) {
    return new Promise((resolve, reject) => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      const ws = new WebSocket(`${proto}://${location.host}/ws`);
      this.ws = ws;
      let done = false;
      ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', ...hello }));
      this.lag = +(new URLSearchParams(location.search).get('lag') || 0);
      ws.onmessage = (ev) => {
        if (this.lag && !ev.delayed) { setTimeout(() => ws.onmessage({ data: ev.data, delayed: true }), this.lag / 2); return; }
        let m; try { m = JSON.parse(ev.data); } catch { return; }
        if (m.t === 'loginErr') { if (!done) { done = true; reject(new Error(m.text)); } return; }
        if (m.t === 'welcome' && !done) { done = true; resolve(m); }
        try { this.onMessage(m); } catch (e) { console.error('msg', m.t, e); }
        if (this.autopilot) try { this.autopilot.onMessage(m); } catch (e) { console.error(e); }
      };
      ws.onclose = (e) => {
        this.connected = false;
        if (!done) { done = true; reject(new Error('Could not reach the server.')); return; }
        if (this.ws !== ws) return;
        this.ui.disconnected(e.reason);
        // keep trying to come back (server restart, network blip) unless we were replaced by another login
        if (e.code !== 4000 && !this.autopilot) this.reconnect(hello);
      };
      ws.onerror = () => {};
    });
  }

  reconnect(hello) {
    clearTimeout(this._rcT);
    this._rcT = setTimeout(async () => {
      try {
        const tok = this.ui.tokens()[String(hello.name || '').toLowerCase()];
        this.zones = {}; this.zone = null;
        await this.connect({ ...hello, token: tok ? tok.token : hello.token });
        this.ui.toast('Reconnected. Welcome back.', 'good');
        this.ui.hideDeath();
      } catch (e) { this.reconnect(hello); }
    }, 2000);
  }

  send(m) {
    if (!this.ws || this.ws.readyState !== 1) return;
    const data = JSON.stringify(m);
    if (this.lag) setTimeout(() => { if (this.ws.readyState === 1) this.ws.send(data); }, this.lag / 2); else this.ws.send(data);
  }

  serverTimeNow() { return this.offset === null ? 0 : this.clock - this.offset; }

  onMessage(m) {
    switch (m.t) {
      case 'welcome': this.me.id = m.id; this.views.myId = m.id; this.connected = true; if (m.token) this.ui.saveToken(m.name, m.token); this.myName = m.name; break;
      case 'char': this.char = m; this.ui.onChar(m); break;
      case 'zone': this.zones[m.id] = { ...m, grid: new Grid(m.w, m.h, decodeTiles(m.tiles, m.w * m.h)) }; break;
      case 'enter': this.enterZone(m); break;
      case 'pos': {
        // soft = confirmation (after leaps/blinks, or a rejected move while stunned): only act on big disagreements
        const d = Math.hypot(m.x - this.me.x, m.y - this.me.y);
        if (m.soft) { if (d > 2.5 && !this.moveAnim) { this.me.x = m.x; this.me.y = m.y; } break; }
        this.me.x = m.x; this.me.y = m.y; this.path = null; this.moveAnim = null; this.corrections = (this.corrections || 0) + 1;
        break;
      }
      case 's': this.onSnap(m); break;
      case 'nope': if (m.why && !['busy', 'unknown', 'dead', 'bad target'].includes(m.why)) { this.ui.toast(m.why, 'err'); audio.play('error'); } if (m.id) { this.cds[m.id] = m.why === 'busy' ? this.clock + 0.06 : 0; this.lockUntil = this.clock + (m.why === 'busy' ? 0.06 : 0); } break;
      case 'got':
        if (m.gold) { audio.play('pickup_gold'); this.ui.floatText(`+${m.gold} gold`, 'gold'); }
        else if (m.potion) audio.play('pickup_item');
        else if (m.item) { audio.play('pickup_item'); this.ui.gotItem(m.item, m); }
        break;
      case 'dead': this.ui.showDeath(m); this.path = null; audio.play('death'); break;
      case 'revived': this.ui.hideDeath(); this.ui.toast(`${m.by} pulled you back from the dark!`, 'good'); break;
      case 'chat': this.ui.chat(m); if (m.ch !== 'sys') audio.play('chat', { vol: 0.4 }); break;
      case 'msg': this.ui.toast(m.text, m.kind); break;
      case 'announce': this.ui.announce(m.text); break;
      case 'party': this.ui.party(m.members); this.views.partyIds = new Set(m.members.map(x => x.id)); for (const v of this.views.views.values()) if (v.k === 'p') this.views.setPlayerLabel(v); break;
      case 'partyInv': this.ui.partyInvite(m); audio.play('party_join', { vol: 0.6 }); break;
      case 'tradeReq': this.ui.tradeRequest(m); break;
      case 'trade': this.ui.trade(m.state); break;
      case 'inspect': this.ui.inspect(m); break;
      case 'roll': this.ui.roll(m); break;
      case 'event': this.ui.event(m); break;
      case 'flare': this.s.wickFlareUntil = this.s.time + m.secs; if (this.zone && this.zone.safe) { audio.play('levelup', { vol: 0.6 }); this.ui.toast('The Great Wick flares — the Matriarch has fallen!', 'boss'); } break;
      case 'reviving': this.ui.reviving(m); break;
      case 'npc': this.ui.npc(m); break;
      case 'shop': this.ui.shop(m.items); break;
      case 'recall': this.ui.recall(m); break;
      case 'snd': audio.play(m.name); break;
      case 'pong': this.ping = Math.round(performance.now() - m.c); break;
    }
  }

  enterZone(m) {
    const z = this.zones[m.zone];
    const changed = !this.zone || this.zone.id !== z.id;
    this.zone = z; this.grid = z.grid;
    this.me.x = m.x; this.me.y = m.y; this.path = null; this.pending = null; this.moveAnim = null;
    this.views.clear();
    this.views.setZoneLabels(z);
    this.bossId = 0;
    if (changed) {
      this.s.setZone(z, z.grid);
      if (window.__warmUp) setTimeout(() => window.__warmUp(), 50);
      audio.music(z.music);
      audio.ambience(z.theme);
      this.ui.zoneBanner(z);
    }
    this.s.render(0, m.x, m.y, { snap: true });
    this.ui.enterZone(z, m);
    this.ui.hideDeath();
    this.firstSnap = true;
  }

  onSnap(m) {
    const st = m.n * 0.05;
    const off = this.clock - st;
    if (this.offset === null || off < this.offset) this.offset = off; // track minimum latency
    else this.offset += (off - this.offset) * 0.02;
    if (m.a) for (const a of m.a) {
      const v = this.views.add(a, st);
      if (a.k === 'm' && a.boss) { this.bossId = a.id; this.ui.bossInfo(a); }
      if (a.k === 'i' && a.item && !this.firstSnap && v.dropT === 0 && !v.soundDone) {
        v.soundDone = true; audio.play('drop_' + a.item.rarity, { x: a.x, y: a.y });
        if (hasFx('loot_pop')) setTimeout(() => this.s.fx.play('loot_pop', { x: a.x, y: a.y, rarity: a.item.rarity }), 450);
      }
    }
    if (m.r) for (const id of m.r) this.views.remove(id);
    if (m.e) for (const s of m.e) this.views.state(s, st);
    if (m.me) {
      const M = m.me, me = this.me;
      const prevHp = me.hp;
      me.hp = M[0]; me.mp = M[1]; me.maxHp = M[2]; me.maxMp = M[3]; me.speed = M[4]; me.flags = M[5]; me.xp = M[6]; me.pots = [M[8], M[9]]; me.shield = M[10]; me.gloom = M[11];
      me.dead = !!(M[5] & 1);
      if (me.hp < prevHp - 0.5) this.lastHurtT = this.clock;
    }
    if (m.ev) for (const ev of m.ev) { try { this.onEvent(ev); } catch (e) { console.error('ev', ev, e); } }
    this.firstSnap = false;
  }

  onEvent(ev) {
    const V = this.views, fx = this.s.fx;
    switch (ev[0]) {
      case 'hit': {
        const [, id, dmg, flags, type] = ev;
        const v = V.views.get(id);
        if (!v) return;
        const isMe = id === this.me.id;
        if (flags & 4) { this.ui.damage(v, 'dodge', 'miss'); return; }
        this.ui.damage(v, dmg, (isMe ? 'me ' : '') + ((flags & 1) ? 'crit ' : '') + ((flags & 8) ? 'dot ' : '') + ((flags & 2) ? 'blocked ' : '') + (type !== 'phys' ? type : ''));
        if (flags & 8) return;
        if (!isMe) { V.recoil(id, this.me.x, this.me.y, (flags & 1) ? 0.32 : 0.18); v.freezeUntil = performance.now() + ((flags & 1) ? 70 : 35); }
        if (v.model) { try { v.model.flash((flags & 1) ? 0xffe080 : 0xffffff); } catch {} if (v.k === 'm' && !v.info.boss && !(v.f & 2) && Math.random() < 0.5) try { v.model.play('hit', 0.25); } catch {} }
        const h = ((v.model && v.model.height) || 1.6) * (v.scale || 1) * 0.55;
        let sparkKind = (flags & 1) ? 'crit' : (flags & 2) ? 'block' : type;
        if (sparkKind === 'phys' && v.k === 'm' && MATERIAL[v.info.kind] && HIT_KINDS.includes(MATERIAL[v.info.kind])) sparkKind = MATERIAL[v.info.kind];
        fx.hitSpark(v.x, v.y, h, sparkKind);
        if (isMe) {
          audio.play('player_hurt', { vol: Math.min(1, 0.4 + dmg / this.me.maxHp * 3) });
          this.s.shake += Math.min(0.6, dmg / this.me.maxHp * 4);
        } else {
          const mk = v.info.kind;
          const snd = (flags & 1) ? 'crit' : (flags & 2) ? 'block' : type === 'fire' ? 'hit_fire' : type === 'poison' ? 'hit_poison' : type === 'gloom' ? 'hit_gloom' : type === 'frost' ? 'hit_frost' : (mk === 'knight' || mk === 'golem') ? 'hit_metal' : 'hit_flesh';
          audio.play(snd, { x: v.x, y: v.y, vol: 0.7 });
        }
        return;
      }
      case 'heal': { const v = V.views.get(ev[1]); if (v) this.ui.damage(v, '+' + ev[2], 'heal'); return; }
      case 'cast': {
        const [, pid, skill, x, y, a, ct, echo] = ev;
        if (pid === this.me.id && !echo) return; // predicted locally
        const v = V.views.get(pid);
        if (!v) return;
        this.playSkillVisual(v, skill, x, y, a, ct, false);
        return;
      }
      case 'mcast': {
        const [, id, anim, dur, tx, ty] = ev;
        const v = V.views.get(id);
        if (!v || !v.model) return;
        try { v.model.play(anim, dur); } catch {}
        if (anim === 'leap' && tx !== undefined && v.k === 'm') v.leapTo = { x: tx, y: ty };
        if (anim === 'emote') audio.play('ui_click', { x: v.x, y: v.y, vol: 0.3 });
        return;
      }
      case 'tele': {
        const [, shape, x, y, r, a, b, dur] = ev;
        const t = { shape, x, y, r, a, dur };
        if (shape === 'cone') t.arc = b;
        if (shape === 'line') { t.len = r; t.w = b; }
        if (shape === 'ring') { t.inner = b; }
        fx.telegraph(t);
        audio.play('telegraph', { x, y, vol: 0.5 });
        return;
      }
      case 'fx': {
        const [, name, x, y, r, a, tx, ty] = ev;
        const p = { x, y, r, a, tx, ty };
        if (name === 'pillar_warn') p.dur = tx || 0.6;
        if (name === 'poison_pool') p.dur = a;
        if (name === 'rain') { p.dur = a; audio.play('rain', { x, y }); }
        if (name === 'quake') { p.len = tx; }
        if (name === 'block') { fx.hitSpark(x, y, 1.1, 'block'); audio.play('block', { x, y }); return; }
        if (name === 'hitburst') { fx.hitSpark(x, y, 0.8, 'fire'); return; }
        fx.play(name, p);
        const S = { leap_land: 'leap_land', flare: 'flare', mend: 'mend', pillar: 'pillar', m_explode: 'bloater_pop', m_emerge: 'lurker_emerge', m_spawn: 'cocoon_pulse', levelup: 'levelup', waypoint: 'waypoint', potion_hp: 'potion', potion_mp: 'potion', revive: 'revive', brazier_light: 'brazier_light', b_phase: 'boss_phase', b_eclipse: 'boss_eclipse', m_smash: 'golem_smash', sentinel_summon: 'sentinel', blink_in: 'blink', warcry: 'warcry', trap: 'trap_trigger', m_heal: 'mend', m_sweep: 'harvester_sweep', b_dust: 'boss_screech', b_buffet: 'swing', m_charge: 'golem_charge' };
        if (S[name]) audio.play(S[name], { x, y });
        if (name === 'leap_land' || name === 'm_smash' || name === 'b_dust') this.s.shake += 0.35;
        if (name === 'b_eclipse') this.s.shake += 0.5;
        return;
      }
      case 'proj': {
        const [, id, kind, x, y, a, speed, max, homing] = ev;
        let opts = {};
        if (homing) { const hv = V.views.get(homing); if (hv) opts.homingTarget = () => (homing === this.me.id ? { x: this.me.x, y: this.me.y } : { x: hv.x, y: hv.y }); }
        fx.addProjectile(id, kind, x, y, a, speed, max, opts);
        if (kind === 'dust' && Math.random() < 0.1) audio.play('moth_flutter', { x, y, vol: 0.3 });
        return;
      }
      case 'px': fx.removeProjectile(ev[1], !!ev[2]); return;
      case 'die': {
        const [, id, killer] = ev;
        const v = V.views.get(id);
        if (!v) return;
        v.dead = true;
        if (v.model) { try { v.model.play('die', 0.9); } catch {} v.deadShown = true; }
        fx.play(v.k === 'm' && hasFx('death_' + v.info.kind) ? 'death_' + v.info.kind : 'death', { x: v.x, y: v.y, a: v.facing, r: (v.model && v.model.radius) || 0.6 });
        if (v.k === 'm') {
          const k = v.info.kind;
          audio.play(k === 'husk' ? 'husk_die' : k === 'bloater' ? 'bloater_pop' : k === 'crow' ? 'crow_caw' : k === 'golem' ? 'golem_smash' : 'monster_die', { x: v.x, y: v.y });
          if (v.info.boss) { this.s.shake += 1; }
        }
        return;
      }
      case 'lvl': {
        const v = V.views.get(ev[1]);
        if (v) { fx.play('levelup', { x: v.x, y: v.y }); audio.play('levelup', { x: v.x, y: v.y }); v.info.lvl = ev[2]; if (v.k === 'p') V.setPlayerLabel(v); }
        if (ev[1] === this.me.id) this.ui.levelUp(ev[2]);
        return;
      }
      case 'say': V.bubble(ev[1], ev[2]); return;
      case 'snd': audio.play(ev[1], { x: ev[2], y: ev[3] }); return;
      case 'tp': V.snap(ev[1]); return;
    }
  }

  // visuals for a skill cast by a player view (local or remote)
  playSkillVisual(v, skill, x, y, a, ct, local) {
    const fx = this.s.fx;
    const sk = SKILLS[skill];
    const anim = { strike: 'attack', bash: 'attack2', leap: 'leap', warcry: 'cast', whirl: 'spin', quake: 'slam', shot: 'shoot', multi: 'shoot', roll: 'roll', trap: 'shoot', pierce: 'shoot', rain: 'shoot', ember: 'cast', flare: 'cast', mend: 'cast', blink: 'cast', pillar: 'cast', sentinel: 'cast' }[skill] || 'attack';
    if (v.model) try { v.model.play(anim, ct + 0.05); } catch {}
    const px = local ? this.me.x : v.x, py = local ? this.me.y : v.y;
    const sfx = { strike: 'swing' }[skill] || sk.sfx || skill;
    audio.play(sfx, local ? {} : { x: px, y: py });
    if (skill === 'strike') setTimeout(() => fx.play('strike', { x: local ? this.me.x : v.x, y: local ? this.me.y : v.y, a, r: 2.7 }), ct * 450);
    else if (skill === 'whirl') fx.play('whirl', { x: px, y: py, r: 3, dur: ct, src: v.obj });
    else if (skill === 'shot' || skill === 'multi') setTimeout(() => fx.play(skill, { x: px, y: py, a }), ct * 500);
    else if (skill === 'pierce') fx.play('pierce_charge', { x: px, y: py, a, dur: ct });
    else if (skill === 'roll') fx.play('roll', { x: px, y: py, tx: x, ty: y });
    else if (skill === 'trap') fx.play('trap_throw', { x: px, y: py, tx: x, ty: y });
    else if (skill === 'ember') fx.play('ember_cast', { x: px, y: py, a });
    else if (skill === 'pillar') { /* server sends pillar_warn */ }
    else if (skill === 'leap') { v.leapAnim = { fx: px, fy: py, tx: x, ty: y, t: 0, dur: ct * 0.9 }; audio.play('leap', local ? {} : { x: px, y: py }); }
    else if (skill === 'bash') { /* server fx on hit */ }
    else if (skill === 'warcry') { /* server fx */ }
  }

  // ---------------- local player control ----------------
  canAct() {
    const me = this.me;
    if (!this.zone || me.dead) return false;
    if (me.flags & (2 | 512)) return false; // stunned
    return this.clock >= this.lockUntil;
  }

  moveTo(x, y) {
    if (!this.grid) return;
    const p = this.grid.findPath(this.me.x, this.me.y, x, y, 6000, 0.4);
    this.path = p && p.length ? p : null;
  }

  skillReady(id) {
    const sk = SKILLS[id];
    if (!sk || !this.char) return false;
    if (!(this.char.skills[id] > 0)) return false;
    if (this.clock < (this.cds[id] || 0)) return false;
    if (this.me.mp < sk.cost) return false;
    return true;
  }

  castSkill(id, tx, ty, targetId = 0) {
    const sk = SKILLS[id];
    if (!sk || !this.canAct() || !this.char) return false;
    if (this.zone.safe) { this.ui.toast('The Wick protects this place. No fighting in town.', 'err'); return false; }
    if (!(this.char.skills[id] > 0)) return false;
    if (this.clock < (this.cds[id] || 0)) { return false; }
    if (this.me.mp < sk.cost) { this.ui.toast(`Not enough ${CLASSES[this.char.cls].resource}`, 'err'); audio.play('error', { vol: 0.5 }); return false; }
    const me = this.me;
    let dx = tx - me.x, dy = ty - me.y; const d = Math.hypot(dx, dy) || 1;
    if (sk.target === 'point' && d > sk.range) { tx = me.x + dx / d * sk.range; ty = me.y + dy / d * sk.range; }
    const a = Math.atan2(ty - me.y, tx - me.x);
    me.facing = a;
    const st = this.char.stats;
    const ct = sk.cast / (1 + (st.atkSpeed || 0) / 100);
    let cd = sk.cd * (1 - (st.cdr || 0) / 100);
    if ((id === 'roll' || id === 'blink' || id === 'leap') && st.powers.includes('shadowstep')) cd *= 0.5;
    if (id === 'roll' && this.char.talents.includes('fleetfoot')) cd *= 0.5;
    this.cds[id] = this.clock + cd;
    this.cdDur = this.cdDur || {}; this.cdDur[id] = cd;
    this.lockUntil = this.clock + ct;
    this.send({ t: 'sk', id, x: +tx.toFixed(2), y: +ty.toFixed(2), tid: targetId });
    const v = this.views.views.get(me.id);
    // movement skills: predict
    if (id === 'leap' || id === 'roll' || id === 'blink') {
      const [lx, ly] = this.grid.castFree(me.x, me.y, tx, ty, 0.42);
      this.moveAnim = { fx: me.x, fy: me.y, tx: lx, ty: ly, t: 0, dur: id === 'blink' ? 0.1 : ct * 0.9, kind: id };
      this.path = null;
    }
    if (v) this.playSkillVisual(v, id, tx, ty, a, ct, true);
    if (id === 'blink') { this.s.fx.play('blink_out', { x: me.x, y: me.y }); }
    return true;
  }

  update(dt) {
    this.clock += dt;
    const me = this.me;
    if (!this.zone) return;
    if (this.autopilot) {
      // film / autopilot: the bot brain drives our position
      const b = this.autopilot;
      me.x = b.x; me.y = b.y; me.facing = b.facing; me.moving = b.moving;
      return;
    }
    me.moving = false;
    if (this.moveAnim) {
      const m = this.moveAnim;
      m.t += dt / m.dur;
      const k = Math.min(1, m.t);
      me.x = m.fx + (m.tx - m.fx) * k; me.y = m.fy + (m.ty - m.fy) * k;
      me.moving = m.kind === 'roll';
      if (k >= 1) this.moveAnim = null;
    } else if (this.path && this.canAct() && !(me.flags & 64)) {
      let [tx, ty] = this.path[0];
      let dx = tx - me.x, dy = ty - me.y, d = Math.hypot(dx, dy);
      if (d < 0.15) { this.path.shift(); if (!this.path.length) this.path = null; }
      else {
        const step = Math.min(d, me.speed * dt);
        const [nx, ny] = this.grid.moveCircle(me.x, me.y, dx / d * step, dy / d * step, 0.4);
        const moved = Math.hypot(nx - me.x, ny - me.y);
        if (moved > 1e-4) { me.facing = Math.atan2(ny - me.y, nx - me.x); me.moving = true; this.stuck = 0; }
        else if ((this.stuck += dt) > 0.4) { this.path = null; this.stuck = 0; }
        me.x = nx; me.y = ny;
      }
    }
    if (me.moving && (this.stepT = (this.stepT || 0) + dt) > 0.36) { this.stepT = 0; audio.play('footstep', { vol: 0.35 }); }
    if ((this.autoT = (this.autoT || 0) + dt) > 0.15 && !me.dead) {
      this.autoT = 0;
      for (const v of this.views.views.values()) {
        if (v.k !== 'i' || !(v.info.gold || v.info.potion) || v.autoTried > this.clock) continue;
        if (Math.hypot(v.x - me.x, v.y - me.y) < 1.3) { this.send({ t: 'pick', id: v.id }); v.autoTried = this.clock + 1.5; }
      }
    }
    if (this.clock - this.mvT > 0.05 && Math.hypot(me.x - this.sentX, me.y - this.sentY) > 0.01 && !this.moveAnim) {
      this.mvT = this.clock; this.sentX = me.x; this.sentY = me.y;
      this.send({ t: 'mv', x: +me.x.toFixed(3), y: +me.y.toFixed(3), s: ++this.seq });
    }
    if (this.moveAnim === null && this.pendingSync) { this.pendingSync = false; }
  }
}

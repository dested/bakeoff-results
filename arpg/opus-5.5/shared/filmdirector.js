// The film's timeline: a party of four bots goes from the town square to the Cinder Vaults, then to the Moth Cathedral.
// Shared so it can be rehearsed headless (tools/film-rehearse.mjs) with exactly the same logic as ?film=1.
export const FILM_LINES = [
  [1.4, 1, 'The Wick burns low tonight.'],
  [3.0, 2, 'Then we bring back the light.'],
  [4.5, 0, 'To the Vaults. Stay close.'],
  [27.2, 3, 'Enough embers. The Cathedral!'],
  [35.5, 1, 'She is awake... light the braziers!'],
];
export const FILM_T = { vaults: 5.2, cathedral: 27.0 };

export class FilmDirector {
  constructor(brains, invite) {
    this.brains = brains; this.invite = invite;
    this.stage = 'intro'; this.invited = false; this.said = 0; this.t = 0;
    for (const b of brains) b.targetZone = 'town';
  }
  update(t) {
    this.t = t;
    const brains = this.brains;
    const comps = brains.slice(1);
    if (!this.invited && t > 0.6 && comps.length && comps.every(b => b.id)) { this.invited = true; for (const b of comps) this.invite(b.id); }
    while (this.said < FILM_LINES.length && t >= FILM_LINES[this.said][0]) {
      const [, who, text] = FILM_LINES[this.said++];
      if (brains[who]) brains[who].send({ t: 'chat', text });
    }
    if (this.stage === 'intro') {
      for (const b of brains) if (b.state === 'town') { b.state = 'film_hold'; b.path = null; }
      brains.forEach((b, i) => {
        if (!b.grid || !b.zone || !b.zone.safe) return;
        const tx = 37 + [0, 1.6, -1.6, 0.4][i], ty = 41 + [0, 0.6, 0.6, 1.8][i];
        if (Math.hypot(b.x - tx, b.y - ty) > 0.6 && !b.path) b.goTo(tx, ty);
      });
      if (t > FILM_T.vaults) {
        this.stage = 'vaults';
        for (const b of brains) { b.targetZone = 'vaults'; b.state = 'town'; b.path = null; if (b.char) b.char.waypoints = ['town', 'fields', 'mire', 'vaults', 'cathedral']; }
      }
    } else if (this.stage === 'vaults') {
      // stay together: anyone too far from the leader regroups
      const lead = brains[0];
      for (const b of comps) {
        if (b.zone && lead.zone && b.zone.id === lead.zone.id && !b.zone.safe && Math.hypot(b.x - lead.x, b.y - lead.y) > 9) b.override = { x: lead.x, y: lead.y, loose: true };
        else if (b.override && b.override.loose) b.override = null;
      }
      if (t > FILM_T.cathedral) {
        this.stage = 'cathedral';
        for (const b of brains) { b.override = null; b.targetZone = 'cathedral'; if (b.zone && !b.zone.safe) { b.send({ t: 'recall' }); b.recalling = true; b.path = null; } }
      }
    } else if (this.stage === 'cathedral') {
      for (const b of brains) {
        if (b.zone && b.zone.id === 'cathedral') {
          b.bossMode = true;
          const boss = [...b.ents.values()].find(e => e.k === 'm' && e.boss);
          if (boss && boss.engaged === undefined && !(boss.f & 8192)) boss.engaged = true;
          if (b === brains[0] && boss && (boss.f & 1) && !this.cheered) {
            this.cheered = true;
            brains[0].send({ t: 'chat', text: 'The light holds! For the Wick!' });
            for (const o of brains) o.send({ t: 'emote' });
          }
        }
        else if (b.zone && !b.zone.safe && !b.recalling && t - (b.recallT || 0) > 1) { b.send({ t: 'recall' }); b.recalling = true; b.recallT = t; b.path = null; }
      }
      // brazier duty for the two back-liners
      brains.forEach((b, i) => {
        if (!b.bossMode || !b.zone || b.zone.id !== 'cathedral') return;
        const braz = [...b.ents.values()].filter(e => e.k === 'o' && e.kind === 'brazier' && !e.lit);
        if (i >= 2 && braz.length) {
          braz.sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y));
          const tgt = braz[(i - 2) % braz.length];
          b.override = { x: tgt.x + 1.2, y: tgt.y + 1.2 };
        } else if (b.override && !b.override.loose) b.override = null;
      });
    }
  }
}

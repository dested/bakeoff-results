const choose = (rng, items) => items[Math.floor(rng() * items.length)];
const between = (x, l, h) => Math.min(h, Math.max(l, x));

// Forecast visible waves, including waves that will run into each other.
// Use their midpoints as arrival times. This approximation matters in a close race.
function forecasts(game) {
  const incoming = game.stars.map(() => []);
  const sizes = new Map();
  for (const f of game.fleets) sizes.set(f, f.end - f.head);
  for (const [a, b] of game.encounters) {
    const k = Math.min(sizes.get(a), sizes.get(b));
    sizes.set(a, sizes.get(a) - k);
    sizes.set(b, sizes.get(b) - k);
  }
  for (const [f, n] of sizes) {
    if (n)
      incoming[f.to.i].push({
        t: Math.max(0, f.arrival + (f.end - n * 0.5) * f.gap - game.time),
        n,
        side: f.side,
      });
  }
  for (const list of incoming) list.sort((a, b) => a.t - b.t);
  return incoming;
}
function forecast(s, waves, horizon) {
  let side = s.owner,
    n = s.n,
    then = 0;
  for (const w of waves) {
    if (w.t > horizon) break;
    if (side >= 0) n += s.rate * (w.t - then);
    if (side === w.side) n += w.n;
    else if (w.n > n) {
      side = w.side;
      n = w.n - n;
    } else n -= w.n;
    then = w.t;
  }
  if (side >= 0) n += s.rate * (horizon - then);
  return { side, n };
}
export class Pilot {
  constructor(id, level, rng) {
    this.id = id;
    this.level = level;
    this.rng = rng;
    this.next = level === 'easy' ? 3 + rng() * 2 : 0.85 + rng() * 0.75;
    this.plan = null;
    this.pending = null;
    this.reaction = 0.24 + 0.15 * rng();
    this.expansion = 0.7 + rng() * 0.64;
    this.nerve = 0.82 + rng() * 0.35;
    this.probe = 10 + rng() * 12;
  }
  order(game, from, to, count) {
    // Aim with the same integer percentage control as the player. Commit
    // to it before a short reaction delay, even when the situation changes.
    const pct = between(Math.round((100 * count) / from.n), 1, 100);
    this.pending = { from, to, pct };
    this.ready = this.next;
    this.next = game.time + this.reaction;
  }
  think(game) {
    if (this.pending) {
      const { from, to, pct } = this.pending;
      this.pending = null;
      this.next = this.ready;
      game.send(this.id, from, to, Math.ceil((from.n * pct) / 100));
      return;
    }
    const { rng, level, id } = this;
    const hard = level === 'hard',
      easy = level === 'easy';
    this.next =
      game.time + (easy ? 2.8 + rng() * 1.65 : level === 'medium' ? 1.9 + 1.1 * rng() : 1.25 + rng() * 0.85);
    const { stars, distance } = game;
    const mine = stars.filter((s) => s.owner === id && s.n > 0);
    if (!mine.length) return;
    if (level === 'random') {
      const a = choose(rng, mine);
      this.order(
        game,
        a,
        choose(
          rng,
          stars.filter((s) => s !== a)
        ),
        rng() * a.n
      );
      return;
    }
    const targets = stars.filter((s) => s.owner !== id);
    if (!targets.length) return;
    if (easy) {
      // Pick a large garrison and expand locally. No awareness of incoming orders.
      const a = choose(rng, mine.sort((a, b) => b.n - a.n).slice(0, 2));
      let best = Infinity,
        goal;
      for (const b of targets) {
        const cost = (b.n + distance[a.i][b.i] * 24 + 35) * (rng() + 0.6);
        if (cost < best) {
          goal = b;
          best = cost;
        }
      }
      if (a.n > 35) this.order(game, a, goal, Math.ceil(a.n * (0.46 + 0.36 * rng())));
      return;
    }
    const incoming = forecasts(game);
    const enemies = targets.filter((s) => s.owner !== -1);
    const closing =
      targets.length === enemies.length && game.income[id] >= 0.6 * game.income.reduce((a, b) => a + b);
    const reserve = stars.map((a) => {
      const waves = incoming[a.i];
      if (a.owner !== id) return 0;
      let danger = 0;
      if (hard) {
        for (const e of enemies) {
          const t = distance[a.i][e.i];
          danger = Math.max(danger, Math.min(100, e.n * 0.5 - a.rate * (t + 1)) / (1 + t * 0.28));
        }
      }
      let pressure = 0,
        peak = 0;
      for (const w of waves) {
        pressure += w.side === id ? -w.n : w.n;
        peak = Math.max(peak, pressure - w.t * a.rate);
      }
      // Evacuate a hopeless defence.
      if (hard && peak > a.n + 80) return 0;
      return Math.min(
        a.n,
        Math.max(peak > 0 ? peak + 12 : 0, (danger + 12) * this.nerve * (closing ? 0.42 : 1))
      );
    });
    let best = -Infinity,
      move = null;
    function offer(score, from, to, n, plan = null) {
      n = Math.round(between(n, 1, from.n));
      if (score > best) {
        best = score;
        move = { from, to, n, plan };
      }
    }
    const plan = this.plan;
    this.plan = null;
    const power = game.totals;
    const leader = Math.max(1, ...power);
    for (const b of stars) {
      const waves = incoming[b.i];
      const end = forecast(b, waves, 20).side;
      if (b.owner === id && end === id) continue;
      const defense = b.owner === id;
      if (defense && !hard) continue;
      const sources = mine.filter((a) => a !== b && a.n - reserve[a.i] > 15);
      for (const a of sources) {
        const t = distance[a.i][b.i] + 0.84;
        const avail = a.n - reserve[a.i];
        const state = forecast(b, waves, Math.max(t, waves.at(-1)?.t || 0));
        if (state.side === id) continue;
        const enemy = state.side >= 0;
        let cost = state.n + 1;
        if (enemy) cost += Math.min(2.1, cost / 255) * b.rate;
        const margin = avail - cost;
        const urgency = defense ? (waves[0]?.t + 1 > t ? 98 : 43) : 0;
        const leaderBonus = enemy && hard ? (16 * power[state.side]) / leader : 0;
        const exposed = enemy && b.n < 50 ? 33 : 0;
        const value = enemy ? b.rate * (hard ? 6 : 4.8) + leaderBonus + exposed : b.rate * 4.8 + 50;
        const race =
          !enemy && hard
            ? between(48 - (1.2 * cost) / b.k - 2 * t, -8, 38) +
              26 * (b.k - 1) * this.expansion +
              0.84 * Math.min(32, game.time)
            : 0;
        const noise = (hard ? 19 : 58) * rng();
        let score = value + urgency + race - cost * 0.36 - t * (hard ? 16 : 19) + noise;
        if (hard && enemy && waves.length && b.owner !== id) {
          // Arriving just after a rival has paid the neutral defenders is a bargain.
          const after = t - waves.at(-1).t;
          score += after < -0.6 ? -45 : after < 1.7 ? 32 : 0;
        }
        if (hard && closing && enemy) score += 65;
        if (plan && plan.goal === b && a !== plan.start) score += plan.bonus;
        if (margin > 0) {
          const cushion = enemy ? 42 + Math.min(85, avail * 0.18) : Math.min(65, 14 + 2.8 * t);
          const n = hard
            ? Math.min(avail, cost + cushion)
            : Math.min(avail, Math.max(avail * 0.67, cost + 17));
          offer(score + Math.min(12, margin * 0.1), a, b, n);
        } else if (hard) {
          // Commit a second source if the first wave alone falls short.
          let backup = 0;
          for (const c of sources)
            if (c !== a) {
              const delay = distance[c.i][b.i] + 2.5 - t;
              backup = Math.max(backup, c.n - reserve[c.i] - Math.max(0, delay) * b.rate);
            }
          if (margin + backup > 15 && avail > cost * 0.33) {
            offer(score - 32 + (plan?.goal === b ? 45 : 0), a, b, avail, { goal: b, start: a, bonus: 155 });
          }
        }
        if (enemy && avail > 60 && avail >= cost * (closing ? 0.33 : 0.67)) {
          offer(score - 140 + margin * 0.48, a, b, avail);
        }
      }
    }
    if (hard && enemies.length) {
      // A small threat on a flank invites a reinforcement. Follow up at the
      // other end while the reinforcing star has fewer units to spare.
      if (game.time >= this.probe && mine.length >= 2 && enemies.length >= 2) {
        this.probe = game.time + 15 + rng() * 17;
        const weak = enemies.slice().sort((a, b) => a.n - b.n)[0];
        const donor = enemies
          .filter((e) => e !== weak)
          .sort((a, b) => distance[a.i][weak.i] - distance[b.i][weak.i])[0];
        const sender = mine.find((a) => a.n - reserve[a.i] > 110 && distance[a.i][weak.i] < 5);
        if (sender && weak.n < 90 && donor.owner === weak.owner && donor.n > 72) {
          offer(101, sender, weak, weak.n + weak.rate * distance[sender.i][weak.i] + 12, {
            goal: donor,
            start: sender,
            bonus: 110,
          });
        }
      }
      // Shorten supply lines when no immediate captures are attractive.
      const front = (a) => Math.min(...enemies.map((e) => distance[a.i][e.i]));
      for (const a of mine) {
        const spare = a.n - reserve[a.i];
        if (spare < 68) continue;
        for (const b of mine) {
          if (a === b || front(b) >= front(a) - 0.8) continue;
          const detour = distance[a.i][b.i] + front(b) - front(a);
          offer(-57 + Math.min(34, spare * 0.14) + front(a) * 3 - detour * 7, a, b, spare * 0.89);
        }
      }
    }
    if (!move) {
      const a = mine.sort((a, b) => b.n - a.n)[0];
      if (a.n > 165 || (game.time > 90 && a.n > 92)) {
        const burden = (b) => b.n + distance[a.i][b.i] * b.rate * 1.2;
        const b = targets.sort((a, b) => burden(a) - burden(b))[0];
        if (burden(b) < a.n * 1.6 || a.n > 380) offer(0, a, b, a.n * 0.88);
      }
    }
    if (move) {
      this.plan = move.plan;
      this.order(game, move.from, move.to, move.n);
    }
  }
}

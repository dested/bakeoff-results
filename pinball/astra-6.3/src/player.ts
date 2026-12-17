import { Ball, Game, HZ, idle } from './physics'
import { MID } from './table'

// The exhibition player only sends cabinet inputs. It projects the incoming ball
// in a private copy and times a flip for the most useful attainable shot.
export class Driver {
  press = [0, 0]
  release = [0, 0]

  planned = new WeakMap<Ball, number>()
  choice = 0
  control(g: Game) {
    const input = idle()
    const now = g.tick
    if (g.phase !== 'play') {
      input.launch = g.phase === 'ready' && g.charge < [0.55, 0.8, 0.42, 0.92][g.drained % 4]
      return input
    }
    if (now % 6 === 0) {
      for (const b of g.balls) {
        if (b.inLane || b.ramp >= 0 || b.scoop >= 0) continue
        // Save a heading for an outside lane before it crosses the post.
        if (b.y > 622 && b.y < 691 && b.vy > 60 && g.tiltHeat < 0.5) {
          const future = b.x + (b.vx * (714 - b.y)) / b.vy
          if ((future < 88 && b.x < 142) || (future > 583 && b.x > 529)) g.nudge(b.x < MID ? 1 : -1)
        }
        if (
          b.y < 821 ||
          b.y > 989 ||
          b.vy < -50 ||
          b.x < 132 ||
          b.x > 539 ||
          (this.planned.get(b) ?? 0) > now
        )
          continue
        this.plan(g, b)
      }
    }
    input.left = now >= this.press[0] && now < this.release[0]
    input.right = now >= this.press[1] && now < this.release[1]
    return input
  }
  plan(g: Game, b: Ball) {
    const now = g.tick
    const trial = new Game(g.field)
    const ball = trial.balls[0]
    let best = -1,
      at = 0,
      side = -1
    const aim = this.choice % 4
    for (let delay = 0; delay <= 130; delay += 4) {
      Object.assign(ball, b)
      ball.contacts = new Set()
      trial.tick = now
      trial.seed = g.seed
      trial.hits = { ...g.hits }
      trial.phase = 'play'
      for (let i = 0; i < 2; i++) Object.assign(trial.flippers[i], g.flippers[i])
      let hit = false,
        s = 0,
        quality = 0
      for (let t = 0; t < delay + 124; t++) {
        if (t === delay) {
          s = ball.x < MID ? 0 : 1
          if (this.release[s] > now + delay || ball.y > 998) break
        }
        for (let i = 0; i < 2; i++) {
          const active = t >= delay ? i === s : this.press[i] <= now + t && this.release[i] > now + t
          trial.flippers[i].update(active, g.spec.physics.flipperTime)
        }
        trial.tick++
        trial.move(ball)
        if (t >= delay && trial.hits.bat >= now + delay) hit = true
        if (ball.y > 1006) break
        if (hit) {
          quality = Math.max(quality, (b.y - ball.y) * 0.1 - ball.vy * 0.028)
          if (ball.ramp >= 0) {
            quality += aim === 0 ? 170 : -85
            break
          }
          if (ball.scoop >= 0) {
            quality += aim === 1 ? 180 : 36
            break
          }
          if (ball.y < 446) {
            quality += aim >= 2 ? 85 : 30
            break
          }
        }
      }
      if (hit && quality > best) {
        best = quality
        at = delay
        side = s
      }
    }
    if (side < 0 || best < 15) {
      if (b.y > 864 && Math.abs(b.x - MID) < 66 && g.tiltHeat < 1.1) {
        g.nudge(b.x < MID ? -1 : 1)
      }
      this.planned.set(b, now + 12)
      return
    }
    this.choice++
    this.press[side] = now + at
    this.release[side] = now + at + Math.round(HZ * (0.12 + 0.018 * (this.choice % 4)))
    this.planned.set(b, this.release[side] + 18)
  }
}

import type { Sim, Inputs } from './sim'

// Used by window.__pinball.play(): flippers just flap on a fixed schedule,
// plus they slam whenever the ball gets low. Fully deterministic per seed.
export function flappingInputs(sim: Sim): Inputs {
  const b = sim.ball
  const flapOn = Math.floor(sim.t / 0.24) % 2 === 0
  const low = b.launched && b.y > sim.table.h * 0.78
  const press = flapOn || low
  let plunger = false
  if (sim.state === 'ready') {
    const hold = 0.42 + sim.rng.next() * 0.25
    plunger = sim.t - sim.readySince < hold
  }
  return { left: press, right: press, plunger }
}

// Smarter policy for the film / attract mode: looks like a decent player.
export function skillInputs(sim: Sim): Inputs {
  const T = sim.table
  const b = sim.ball
  let left = false
  let right = false
  if (sim.state === 'play' && b.launched) {
    const fl = T.flippers[0]
    const fr = T.flippers[1]
    const midX = (fl.px + fr.px) / 2
    const fy = Math.min(fl.py, fr.py)
    const swingTime = Math.abs(fl.active - fl.rest) / fl.speed + 0.03
    if (b.vy > 60) {
      // time until ball reaches the flipper line
      const tHit = (fy - 52 - b.y) / b.vy
      if (tHit > -0.02 && tHit < swingTime) {
        if (b.x < midX + 14) left = true
        if (b.x >= midX - 14) right = true
      }
    }
    // ball already on / just above a flipper: hold it there
    if (b.y > fy - 60 && b.y < fy + 26 && b.vy > -250) {
      if (b.x < midX + 10) left = true
      if (b.x >= midX - 10) right = true
    }
    // slow ball near a flipper tip: tap to keep it alive
    if (b.y > fy - 90 && Math.abs(b.vy) < 260) {
      if (b.x > fl.px - 100 && b.x < fl.px + 66 && b.x < midX + 20) left = true
      if (b.x > fr.px - 66 && b.x < fr.px + 100 && b.x >= midX - 20) right = true
    }
  }
  let plunger = false
  if (sim.state === 'ready') {
    const hold = 0.85 + sim.rng.next() * 0.2
    plunger = sim.t - sim.readySince < hold
  }
  return { left, right, plunger }
}

// Film / attract mode policy: predictive flips + slam both when the ball is low.
export function filmInputs(sim: Sim): Inputs {
  const T = sim.table
  const b = sim.ball
  let left = false
  let right = false
  if (sim.state === 'play' && b.launched) {
    const fl = T.flippers[0]
    const fr = T.flippers[1]
    const midX = (fl.px + fr.px) / 2
    const fy = Math.min(fl.py, fr.py)
    const swing = Math.abs(fl.active - fl.rest) / fl.speed + 0.04
    if (b.vy > 60) {
      const tHit = (fy - 52 - b.y) / b.vy
      if (tHit > -0.02 && tHit < swing) {
        if (b.x < midX + 14) left = true
        if (b.x >= midX - 14) right = true
      }
    }
    if (b.y > fy - 58 && b.y < fy + 30) {
      if (b.x < midX + 10) left = true
      if (b.x >= midX - 10) right = true
    }
    if (b.y > fy - 8) {
      left = true
      right = true
    }
  }
  let plunger = false
  if (sim.state === 'ready') {
    plunger = sim.t - sim.readySince < 0.9 + (sim.rng.next() % 1) * 0.15
  }
  return { left, right, plunger }
}

// Headless full-game runner: returns {score, drained, escaped, seconds}
export function playGame(
  sim: Sim,
  inputFn: (s: Sim) => Inputs,
  maxSeconds = 900,
): { score: number; drained: number; escaped: number; seconds: number } {
  const dt = 1 / 360
  while (sim.state !== 'over' && sim.t < maxSeconds) {
    sim.setInputs(inputFn(sim))
    sim.step(dt)
  }
  return {
    score: sim.score,
    drained: sim.drained,
    escaped: sim.escaped,
    seconds: Math.round(sim.t * 1000) / 1000,
  }
}

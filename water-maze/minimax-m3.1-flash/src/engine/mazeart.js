// Paints the maze, tank and outfall into an offscreen 2D canvas that is
// uploaded as the background texture of the water composite.

import {
  WORLD_W, WORLD_H, MAZE_X0, MAZE_X1, MAZE_COLS, MAZE_ROWS,
  PASSAGE, PITCH, PASS_X0, PASS_Y0, TANK_BOTTOM, TANK_FLOOR_Y1,
  CHANNEL_Y0, INLET_X0, INLET_X1,
} from './maze.js'

const N = 1, E = 2, S = 4, W = 8

export function drawMazeArt(ctx, maze) {
  ctx.clearRect(0, 0, WORLD_W, WORLD_H)

  // --- background ---------------------------------------------------------
  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H)
  bg.addColorStop(0, '#0a1222')
  bg.addColorStop(0.45, '#070b15')
  bg.addColorStop(1, '#04070d')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, WORLD_W, WORLD_H)

  ctx.strokeStyle = 'rgba(90,140,190,0.05)'
  ctx.lineWidth = 1
  for (let x = 0; x <= WORLD_W; x += 48) {
    ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, WORLD_H); ctx.stroke()
  }
  for (let y = 0; y <= WORLD_H; y += 48) {
    ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(WORLD_W, y + 0.5); ctx.stroke()
  }

  // --- wall slab ----------------------------------------------------------
  const wallGrad = ctx.createLinearGradient(0, TANK_FLOOR_Y1, 0, CHANNEL_Y0)
  wallGrad.addColorStop(0, '#2c3d5c')
  wallGrad.addColorStop(0.5, '#243350')
  wallGrad.addColorStop(1, '#16203a')

  // the open space = every passage + every carved opening between passages
  const openings = []
  const walls = maze.walls
  const isOpen = (c, r, bit) => (walls[r * MAZE_COLS + c] & bit) === 0
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      const x = PASS_X0 + c * PITCH
      const y = PASS_Y0 + r * PITCH
      openings.push([x, y, PASSAGE, PASSAGE])
      if (c + 1 < MAZE_COLS && isOpen(c, r, E)) {
        openings.push([x + PASSAGE, y, PITCH - PASSAGE, PASSAGE])
      }
      if (r + 1 < MAZE_ROWS && isOpen(c, r, S)) {
        openings.push([x, y + PASSAGE, PASSAGE, PITCH - PASSAGE])
      }
    }
  }

  ctx.save()
  ctx.beginPath()
  ctx.rect(MAZE_X0, TANK_FLOOR_Y1, MAZE_X1 - MAZE_X0, CHANNEL_Y0 - TANK_FLOOR_Y1)
  for (const [x, y, w, h] of openings) ctx.rect(x, y, w, h)
  ctx.fillStyle = wallGrad
  ctx.fill('evenodd')

  // edge glow along the carved passages
  ctx.beginPath()
  for (const [x, y, w, h] of openings) ctx.rect(x, y, w, h)
  ctx.strokeStyle = 'rgba(120,180,230,0.13)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.restore()

  // depth: the wall above casts a shadow into the passage
  for (let r = 0; r < MAZE_ROWS; r++) {
    for (let c = 0; c < MAZE_COLS; c++) {
      const x = PASS_X0 + c * PITCH
      const y = PASS_Y0 + r * PITCH
      const g = ctx.createLinearGradient(0, y, 0, y + 14)
      g.addColorStop(0, 'rgba(0,0,0,0.55)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g
      ctx.fillRect(x, y, PASSAGE, 14)
      const g2 = ctx.createLinearGradient(0, y, 0, y + 10)
      g2.addColorStop(0, 'rgba(0,0,0,0.4)')
      g2.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = g2
      ctx.fillRect(x, y + PASSAGE, PASSAGE, 10)
    }
  }

  // outer frame
  ctx.strokeStyle = 'rgba(120,180,230,0.22)'
  ctx.lineWidth = 2
  ctx.strokeRect(MAZE_X0 + 1, TANK_FLOOR_Y1 + 1, MAZE_X1 - MAZE_X0 - 2, CHANNEL_Y0 - TANK_FLOOR_Y1 - 2)

  // --- header tank --------------------------------------------------------
  const tankGrad = ctx.createLinearGradient(0, 0, 0, TANK_BOTTOM)
  tankGrad.addColorStop(0, 'rgba(120,200,255,0.05)')
  tankGrad.addColorStop(1, 'rgba(40,120,190,0.09)')
  ctx.fillStyle = tankGrad
  ctx.fillRect(MAZE_X0, 0, MAZE_X1 - MAZE_X0, TANK_BOTTOM)

  ctx.strokeStyle = 'rgba(130,200,255,0.30)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(MAZE_X0, TANK_BOTTOM + 1)
  ctx.lineTo(MAZE_X1, TANK_BOTTOM + 1)
  ctx.stroke()

  // tank floor slab with the orifice
  const ox0 = PASS_X0 + maze.entryCol * PITCH
  const ox1 = ox0 + PASSAGE
  ctx.fillStyle = '#1b2739'
  ctx.fillRect(MAZE_X0, TANK_BOTTOM, MAZE_X1 - MAZE_X0, TANK_FLOOR_Y1 - TANK_BOTTOM)
  ctx.fillStyle = '#05080e'
  ctx.fillRect(ox0, TANK_BOTTOM, ox1 - ox0, TANK_FLOOR_Y1 - TANK_BOTTOM)
  ctx.strokeStyle = 'rgba(120,220,255,0.55)'
  ctx.lineWidth = 2
  ctx.strokeRect(ox0 - 1, TANK_BOTTOM, ox1 - ox0 + 2, TANK_FLOOR_Y1 - TANK_BOTTOM)
  ctx.fillStyle = '#26364d'
  ctx.fillRect(ox0 - 6, TANK_BOTTOM - 14, ox1 - ox0 + 12, 14)
  ctx.strokeStyle = 'rgba(150,210,255,0.35)'
  ctx.strokeRect(ox0 - 6.5, TANK_BOTTOM - 14.5, ox1 - ox0 + 13, 15)

  // return inlet (pumped water from the outfall)
  ctx.strokeStyle = 'rgba(120,200,255,0.35)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(INLET_X0 + 6, 0)
  ctx.lineTo(INLET_X0 + 6, 12)
  ctx.stroke()
  ctx.fillStyle = '#26364d'
  ctx.fillRect(INLET_X0 - 6, 10, 24, 10)
  ctx.strokeStyle = 'rgba(150,210,255,0.4)'
  ctx.strokeRect(INLET_X0 - 6.5, 9.5, 25, 11)

  // --- outfall channel + exit grate ---------------------------------------
  const chGrad = ctx.createLinearGradient(0, CHANNEL_Y0, 0, WORLD_H)
  chGrad.addColorStop(0, 'rgba(10,22,36,0.9)')
  chGrad.addColorStop(1, 'rgba(4,10,18,1)')
  ctx.fillStyle = chGrad
  ctx.fillRect(0, CHANNEL_Y0, WORLD_W, WORLD_H - CHANNEL_Y0)

  const ex0 = PASS_X0 + maze.exitCol * PITCH
  const ex1 = ex0 + PASSAGE
  ctx.fillStyle = '#05080e'
  ctx.fillRect(ex0, CHANNEL_Y0 - 32, ex1 - ex0, 32)
  ctx.strokeStyle = 'rgba(90,220,255,0.55)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(ex0, CHANNEL_Y0 + 2)
  ctx.lineTo(ex1, CHANNEL_Y0 + 2)
  ctx.stroke()
  ctx.lineWidth = 1.5
  ctx.strokeStyle = 'rgba(90,220,255,0.30)'
  for (let x = ex0 + 4; x < ex1; x += 7) {
    ctx.beginPath()
    ctx.moveTo(x, CHANNEL_Y0 + 2)
    ctx.lineTo(x, CHANNEL_Y0 + 16)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(90,220,255,0.22)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(ex0, CHANNEL_Y0 + 16)
  ctx.lineTo(ex1, CHANNEL_Y0 + 16)
  ctx.stroke()

  const glow = ctx.createRadialGradient((ex0 + ex1) / 2, CHANNEL_Y0, 2, (ex0 + ex1) / 2, CHANNEL_Y0, 150)
  glow.addColorStop(0, 'rgba(80,220,255,0.30)')
  glow.addColorStop(1, 'rgba(80,220,255,0)')
  ctx.fillStyle = glow
  ctx.fillRect(ex0 - 150, CHANNEL_Y0 - 130, (ex1 - ex0) + 300, 220)

  // corner ticks
  ctx.strokeStyle = 'rgba(140,200,255,0.30)'
  ctx.lineWidth = 2
  const tick = 26
  for (const [x, y, sx, sy] of [
    [MAZE_X0, TANK_FLOOR_Y1, 1, 1],
    [MAZE_X1, TANK_FLOOR_Y1, -1, 1],
    [MAZE_X0, CHANNEL_Y0, 1, -1],
    [MAZE_X1, CHANNEL_Y0, -1, -1],
  ]) {
    ctx.beginPath()
    ctx.moveTo(x + sx * 0.5, y + sy * tick)
    ctx.lineTo(x + sx * 0.5, y + sy * 0.5)
    ctx.lineTo(x + sx * tick, y + sy * 0.5)
    ctx.stroke()
  }
}

import { word, poly, disc, grad, bolt, logo } from './type.js'
import { clockText, period, clamp, range, three, takeoff, dir } from './game.js'
const navy = '#100c29',
  aqua = '#27fff0',
  gold = '#ffdf17',
  red = '#ff3756',
  white = '#fff9ee'
const pi = Math.PI,
  cos = Math.cos,
  sin = Math.sin
export function interfaceLayer(project) {
  const cv = document.querySelector('#ui'),
    g = cv.getContext('2d')
  let w,
    c,
    buttons = [],
    ptr = [0, 0]
  function resize() {
    cv.width = innerWidth
    cv.height = innerHeight
    w = (720 * innerWidth) / innerHeight
    c = w / 2
    g.scale(innerHeight / 720, innerHeight / 720)
  }
  resize()
  addEventListener('resize', resize)
  function rect(x, y, w, h, col) {
    g.fillStyle = col
    g.fillRect(x, y, w, h)
  }
  function plate(x, y, W, H, col, k = 0.17) {
    let l = x - W / 2,
      r = x + W / 2,
      d = (H * k) / 2
    poly(g, col, l + d, y - H / 2, r + d, y - H / 2, r - d, y + H / 2, l - d, y + H / 2)
  }
  function label(txt, x, y, h = 16, col = white, max = Infinity, space = 0, align = 'center') {
    g.save()
    g.fillStyle = col
    g.textAlign = align
    g.textBaseline = 'middle'
    g.font = '900 ' + h + 'px Arial, sans-serif'
    g.letterSpacing = space + 'px'
    g.fillText(txt, x, y, max === Infinity ? 10000 : max)
    g.restore()
  }
  function area(x, y, W, H, code) {
    buttons.push({ x, y, W, H, code })
  }
  function pointer(X, Y, click) {
    ptr = [(X * 720) / innerHeight, (Y * 720) / innerHeight]
    let b = buttons.find(({ x, y, W, H }) => Math.abs(x - ptr[0]) < W / 2 && Math.abs(y - ptr[1]) < H / 2)
    cv.style.cursor = b ? 'pointer' : 'default'
    if (click) return b?.code
  }
  function control(x, y, txt, code, index, selected, width = 345, h = 53) {
    const hover = Math.abs(x - ptr[0]) < width / 2 && Math.abs(y - ptr[1]) < h / 2
    const on = index === selected
    area(x, y, width, h, code)
    plate(x, y + 5, width, h, navy)
    plate(x, y, width, h, on ? gold : hover ? '#6742b1' : '#342369')
    plate(x - width / 2 + 4, y, 8, h, on ? white : '#9365ff')
    word(g, txt, x - 6, y, h * 0.51, on ? navy : white, 0.17, 0, navy, width - 84, 1.1)
    if (on) poly(g, navy, x + width / 2 - 35, y - 10, x + width / 2 - 19, y, x + width / 2 - 38, y + 10)
  }
  function trim(y) {
    for (let s of [-1, 1]) {
      for (let i = 0; i < 5; i++)
        plate(c + s * (202 + i * 16), y, 10, 24, i === 0 ? white : i === 1 ? gold : '#7146ba', 0.36)
    }
  }
  function title(o, t) {
    // Screen print on the left edge, leaving the dunk in full 3D.
    const x = w * 0.255,
      b = w * 0.54
    poly(g, navy, 0, 0, b + 31, 0, b - 104, 720, 0, 720)
    poly(g, grad(g, 0, 720, '#5124a2', '#24104e', '#100b26'), 0, 0, b, 0, b - 135, 720, 0, 720)
    for (let i = 0; i < 37; i++)
      for (let j = 0; j < 28; j++) {
        let xx = b - i * 16 - j * 3 - 10
        disc(g, xx, 10 + j * 16, Math.max(0.1, 4.8 - 0.17 * j), '#bc62ff33')
      }
    for (let j = 0; j < 3; j++)
      poly(g, [aqua, red, gold][j], b + 4 + j * 9, 0, b + 10 + j * 9, 0, b - 125 + j * 9, 720, b - 131 + j * 9, 720)
    for (let i = 0; i < 4; i++) {
      const v = 90 * i
      poly(g, '#190d474d', 0, 90 + v, b - 47, 32 + v, 0, 142 + v)
    }
    const size = Math.min(760, w * 0.62)
    g.save()
    g.translate(x, 0)
    g.scale(Math.min(1, w / 1140), 1)
    label('S U N S E T   C I R C U I T', 0, 62, 18, gold, 390, 2)
    for (let s of [-1, 1]) bolt(g, s * 187, 60, 24, gold)
    logo(g, -10, 227 + 3 * sin(t * 2), size * 0.87)
    g.restore()
    const W = Math.min(377, w * 0.35)
    for (let i = 0; i < 3; i++)
      control(
        x - 11 - i * 10,
        430 + i * 66,
        ['1 PLAYER', '2 PLAYERS', 'HOW TO PLAY'][i],
        'menu' + i,
        i,
        o.choice,
        W,
        54,
      )
    label('↑ ↓   SELECT      /      ENTER   PLAY', x - 36, 645, 15, '#c9bfec', W, 1.4)
    soundButton(o)
  }
  function soundButton(o) {
    plate(w - 47, 39, 55, 40, navy)
    const x = w - 48
    poly(g, white, x - 13, 36, x - 8, 36, x, 29, x, 49, x - 8, 42, x - 13, 42)
    if (o.mute) {
      word(g, 'X', x + 9, 39, 13, red, 0)
    } else {
      g.strokeStyle = gold
      g.lineWidth = 2.4
      for (let r of [7, 12]) {
        g.beginPath()
        g.arc(x + 1, 39, r, -1, 1)
        g.stroke()
      }
    }
    area(x, 39, 55, 40, 'KeyM')
  }
  function shade(alpha = 0.78) {
    rect(0, 0, w, 720, 'rgba(13,8,38,' + alpha + ')')
  }
  function help(o) {
    shade(0.91)
    word(g, 'HOW TO PLAY', c, 70, 48, gold)
    trim(70)
    const W = Math.min(980, w - 40),
      x = c - W / 2
    let cols = [x + W * 0.184, x + W * 0.466, x + W * 0.661, x + W * 0.846]
    ;['MOVE', 'P1', 'P2', 'GAMEPAD'].forEach((s, i) =>
      word(g, s, cols[i], 142, 23, i === 1 ? aqua : i === 2 ? red : white),
    )
    const rows = [
      ['Run', 'W A S D', 'Arrows', 'Stick / D-pad'],
      ['Shoot / Block / Rebound', 'F', 'K', 'A'],
      ['Pass / Switch', 'G', 'L', 'X'],
      ['Steal', 'H', 'Semicolon', 'B'],
      ['Turbo', 'Space', 'Right Shift', 'RT / RB'],
      ['Dunk / Shove', 'Space + F / H', 'Shift + K / ;', 'RT + A / B'],
      ['Lob to a cutting teammate', 'Space + G', 'Shift + L', 'RT + X'],
    ]
    rows.forEach((row, j) => {
      plate(c, 183 + j * 40, W, 38, j % 2 ? '#322063' : '#26194d')
      row.forEach((s, i) =>
        label(
          s,
          cols[i],
          184 + j * 40,
          19,
          i === 1 ? aqua : i === 2 ? '#ff8665' : white,
          W * (i === 0 ? 0.34 : 0.18),
        ),
      )
    })
    ;[
      'Hold shoot and release on green. Tap near the rim for a layup.',
      'Hold turbo and shoot in dunk range. On defense, block on the way up.',
      'Score three straight team baskets with one player to catch fire.',
      'Four 2-minute quarters   /   14-second shot clock   /   1-minute overtime',
    ].forEach((s, i) => label(s, c, 478 + i * 30, 18, i === 3 ? gold : white, W))
    control(c, 646, 'GOT IT', 'Escape', 0, 0, 292)
  }
  function draft(o, m) {
    rect(0, 0, w, 211, grad(g, 0, 211, '#120c32', '#120c32dc', '#120c3200'))
    rect(0, 455, w, 265, grad(g, 455, 265, '#120c3200', '#100b29fb', '#100b29'))
    plate(c, 49, 478, 70, navy)
    word(g, 'PICK YOUR TEAM', c, 48, 38, gold)
    for (let [t, team] of m.teams.entries()) {
      const x = w * (0.25 + 0.5 * t),
        base = t ? 'away' : 'home'
      let W = Math.min(418, w * 0.392)
      plate(x, 133, W, 87, navy)
      plate(x, 172, W, 9, team.c)
      word(g, team.name, x, 137, 48, team.c, 0.16, 0, navy, W * 0.6)
      label(
        (t === 1 && o.humans === 1 ? 'CPU' : 'P' + (t + 1)) + '   /   ' + team.city.toUpperCase(),
        x,
        101,
        14,
        white,
        W,
        1.6,
      )
      for (let i of [-1, 1]) {
        let k = x + i * (W / 2 - 31)
        poly(g, white, k - i * 8, 119, k + i * 10, 134, k - i * 8, 149)
        area(k, 133, 68, 85, base + i)
      }
      for (let p of team.pair) {
        let j = team.pair.indexOf(p)
        const X = x + (j ? 1 : -1) * (t ? 1 : -1) * Math.min(123, w * 0.102)
        let width = Math.min(226, w * 0.195)
        plate(X, 520, width, 146, navy, 0.08)
        word(g, p.name, X, 467, 25, team.c)
        for (let i = 0; i < 4; i++) {
          label(['SPD', 'SHOT', 'JAM', 'DEF'][i], X - width * 0.34, 497 + i * 21, 13, white, width * 0.24)
          for (let n = 0; n < 10; n++)
            plate(
              X + width * (-0.17 + n * 0.061),
              497 + i * 21,
              width * 0.052,
              12,
              n < [p.speed, p.shot, p.power, p.def][i] ? team.c : '#403660',
            )
        }
      }
      label(
        t ? (o.humans === 1 ? '←  →  /  PAD Y    CPU' : '←  →    TEAM 2') : 'A   D    TEAM 1',
        x,
        622,
        16,
        white,
        218,
        1.5,
      )
    }
    plate(c, 337, 82, 68, navy)
    word(g, 'VS', c, 337, 37, gold)
    if (o.humans === 1) {
      const txt = ['EASY', 'ARCADE', 'PRO'][o.level]
      plate(c, 604, 219, 39, '#42307d')
      label('↑ ↓    CPU   ' + txt, c, 604, 16, white, 187, 1)
      area(c, 604, 219, 39, 'ArrowDown')
    }
    control(c, 666, 'TIP OFF', 'Enter', 0, 0, 311, 54)
    label('ESC   BACK', 96, 676, 14, '#c1b7e3', 150, 1.5)
    area(96, 676, 160, 52, 'Escape')
  }
  function badge(team, x, y, h) {
    g.save()
    g.translate(x, y)
    g.scale(h / 54, h / 54)
    let v = team.c
    if (team.index === 0) {
      bolt(g, 0, 0, 48, v)
      for (let i of [-1, 1]) plate(i * 16, -i * 4, 7, 18, white, 0.5)
    } else if (team.index === 1) {
      poly(g, v, -3, 24, -19, 10, -17, -12, -9, -7, 2, -27, 7, -5, 17, -17, 19, 9, 10, 21)
      poly(g, gold, -3, 20, -10, 9, 0, -6, 1, 7, 10, 2, 8, 15)
    } else if (team.index === 2) {
      poly(g, v, -22, -15, 22, -15, 15, 23, 8, -6, -8, -6, -15, 23)
    } else {
      disc(g, 0, -4, 18, v)
      poly(g, v, -18, -4, 18, -4, 18, 22, 8, 15, 0, 22, -9, 15, -18, 22)
      for (let i of [-1, 1]) plate(i * 7, -4, 6, 11, navy)
    }
    g.restore()
  }
  function hud(m, o, t) {
    g.save()
    g.translate(c, 0)
    const scale = Math.min(1, w / 951)
    g.scale(scale, scale)
    for (let s of [-1, 1]) {
      const j = s === 1 ? 1 : 0,
        team = m.teams[j],
        p = m.players[m.control[j]]
      const active = m.pos === j
      plate(s * 201, 51, 266, 64, '#0b0926ea', -0.19 * s)
      plate(s * 201, 21, 265, 5, team.c, -0.19 * s)
      plate(s * 325, 51, 10, 62, team.c, -0.19 * s)
      badge(team, s * 288, 51, 50)
      word(g, team.name, s * 210, 51, 30, team.c, 0.13, 0, navy, 108)
      plate(s * 108, 51, 76, 55, active ? '#413163' : '#261948', -0.19 * s)
      word(g, m.score[j], s * 108, 51, 35, white, 0.05, 0, navy, 61)
      if (active) poly(g, gold, s * 115, 83, s * 101, 83, s * 108, 91)
      plate(s * 238, 88, 173, 12, navy, -0.19 * s)
      for (let n = 0; n < 20; n++)
        plate(
          s * (160 + 8.2 * n),
          87,
          6.8,
          6,
          n < 20 * p.energy ? (p.tired ? red : p.fire > 0 ? gold : team.c) : '#3b2d5c',
          -0.21 * s,
        )
      if (p.fire > 0) word(g, 'ON FIRE ' + Math.ceil(p.fire), s * 238, 109, 17, gold, 0.15, 1.65, navy)
      else
        for (let k = 0; k < p.hot; k++) {
          disc(g, s * (167 + k * 20), 105, 10, navy)
          bolt(g, s * (167 + k * 20), 105, 15, gold)
        }
    }
    plate(0, 46, 145, 76, navy, 0)
    word(g, clockText(m.clock), 0, 48, 36, m.clock < 10 ? '#ff5740' : white, 0.03, 0, navy, 121)
    plate(-32, 90, 69, 31, '#37255c', 0.14)
    word(g, period(m.quarter), -32, 90, 19, gold, 0.07)
    plate(32, 90, 58, 31, m.shotClock <= 4 ? '#ff2f41' : navy, 0.14)
    word(
      g,
      String(Math.max(0, Math.ceil(m.shotClock))).padStart(2, '0'),
      32,
      90,
      21,
      m.shotClock <= 4 ? white : '#ff6542',
      0.03,
    )
    g.restore()
    if (!o.auto) {
      soundButton(o)
      plate(w - 110, 39, 55, 40, navy)
      for (let i of [-1, 1]) plate(w - 110 + i * 6, 39, 7, 20, white)
      area(w - 110, 39, 53, 40, 'Escape')
    }
  }
  function tags(o, m) {
    let labels = []
    for (let p of m.players) {
      const team = m.teams[p.t],
        sel = m.control[p.t] === p.id,
        own = m.ball.owner === p.id
      if (!sel && !own) {
        if (
          m.owner?.t === p.t &&
          p.t < o.humans &&
          p.y === 0 &&
          p.action !== 'hurt' &&
          range(p) < takeoff(p) + 1.25 &&
          range(m.owner) < 11.5 &&
          !m.owner.tired
        ) {
          const [x, y] = project(p.x, 2.72 * p.h, p.z)
          plate(x, y - 16, 58, 24, gold)
          word(g, 'LOB', x, y - 16, 15, navy)
          poly(g, gold, x - 5, y - 5, x, y + 3, x + 5, y - 5)
        }
        continue
      }
      let [x, y] = project(p.x, 0, p.z)
      y = clamp(y + 44, 130, 670)
      x = clamp(x, 64, w - 64)
      for (let a of labels) if (Math.abs(a.x - x) < 109 && Math.abs(a.y - y) < 29) y = a.y + 32
      labels.push({ x, y })
      const human = p.t < o.humans
      const color = p.fire > 0 ? gold : team.c
      plate(x, y, 106, 25, navy)
      plate(x - 38, y, 31, 25, color)
      word(g, human ? 'P' + (p.t + 1) : p.num, x - 38, y, 14, navy, 0.1, 0, navy, 26)
      word(g, p.name, x + 15, y, 15, white, 0.09, 0, navy, 61)
      if (own) {
        const s = dir(p.t)
        poly(g, navy, x + 50 * s, y - 12, x + 77 * s, y, x + 50 * s, y + 12)
        poly(g, gold, x + 55 * s, y - 8, x + 70 * s, y, x + 55 * s, y + 8)
      }
      if (p.action === 'shoot' && !p.release) {
        let [k, l] = project(p.x, p.y + 2.63 * p.h, p.z)
        l = Math.max(126, l - 15)
        plate(k, l, 142, 21, navy)
        plate(k, l, 132, 11, '#c8454c')
        plate(k + 3, l, 60, 11, gold)
        plate(k + 3, l, 26, 13, '#07fc83')
        plate(k - 65 + p.a * 181, l, 5, 25, white)
      } else if (human && own && !p.action) {
        let ready = range(p) <= takeoff(p) && !p.tired
        const str = ready ? 'TURBO DUNK' : three(p) ? '3 PT' : '2 PT'
        plate(x, y + 22, ready ? 111 : 66, 19, ready ? gold : navy)
        word(g, str, x, y + 22, 12, ready ? navy : gold)
      }
    }
  }
  function call(o, m, t) {
    const e = o.call
    if (!e) return
    const age = t - e.start
    if (age > e.dur) return
    const size = clamp(1 - age / e.dur, 0, 1)
    g.save()
    g.globalAlpha = clamp(size * 7, 0, 1)
    g.translate(c, 614 + Math.max(0, age - e.dur + 0.2) * 105)
    const big = e.type === 'score' || e.type === 'block',
      scale = Math.min(1, w / 777) * (1 + 0.19 * Math.sin(age * 24) * Math.exp(-age * 8))
    g.scale(scale, scale)
    g.rotate(-0.046)
    const color = e.hot ? gold : m.teams[e.t]?.c || gold
    if (big) {
      for (let i = 0; i < 3; i++) plate(-22 + i * 26, -8 + i * 14, [491, 528, 395][i], 11, color, 0.86)
    }
    plate(0, 0, big ? 438 : 344, big ? 65 : 48, navy, 0.27)
    word(
      g,
      e.hot ? 'ON FIRE!' : e.msg,
      0,
      0,
      big ? 50 : 32,
      grad(g, -24, 49, white, white, color),
      0.19,
      1.46,
      navy,
      big ? 405 : 326,
    )
    const p = m.players[e.id]
    if (p && big) {
      plate(0, 43, 233, 26, color)
      word(g, p.name + (e.points ? '   +' + e.points : '   BLOCK'), 0, 43, 17, navy)
    }
    g.restore()
  }
  function pause(o, m) {
    shade(0.8)
    word(g, 'TIME OUT', c, 137, 62, gold)
    for (let i = 0; i < 5; i++)
      control(
        c,
        230 + 71 * i,
        ['RESUME', 'CONTROLS', 'REPLAYS ' + (o.replays ? 'ON' : 'OFF'), 'RESTART', 'MAIN MENU'][i],
        'menu' + i,
        i,
        o.choice,
      )
    label('ESC    RESUME       /       M    SOUND', c, 620, 16, '#e0d7ff', 600, 2)
  }
  function results(o, m) {
    shade(0.88)
    const end = m.done,
      win = m.teams[+(m.score[1] > m.score[0])]
    word(
      g,
      end ? win.name + ' WIN!' : m.quarter >= 4 ? 'OVERTIME!' : period(m.quarter) + ' COMPLETE',
      c,
      87,
      58,
      end ? win.c : gold,
    )
    for (let j of [0, 1]) {
      const x = c + (j ? 1 : -1) * Math.min(w * 0.245, 284),
        team = m.teams[j]
      plate(x, 207, Math.min(w * 0.45, 491), 97, team.c)
      word(g, team.name, x - 61, 206, 48, navy, 0.1, 0, navy, w * 0.21)
      word(g, m.score[j], x + Math.min(136, w * 0.143), 206, 57, white, 0.1, 1, navy, 116)
      const cols = ['PLAYER', 'PTS', 'AST', 'REB', 'BLK', 'DUNK']
      cols.forEach((str, i) => {
        const X = x + (i - 2.5) * Math.min(w * 0.068, 77)
        label(str, X, 304, 14, team.c, 63)
        for (let p of m.players.filter((p) => p.t === j))
          word(g, [p.name, p.pts, p.ast, p.reb, p.blk, p.slams][i], X, 355 + p.j * 54, 22, white, 0.1, 0, navy, 67)
      })
    }
    if (end) {
      label('FINAL   /   ' + m.quarter + ' PERIODS   /   ' + m.dunks + ' DUNKS', c, 491, 18, gold, w - 70, 2)
      for (let i = 0; i < 2; i++)
        control(c, 559 + i * 63, ['REMATCH', 'MAIN MENU'][i], 'menu' + i, i, o.choice, 337, 46)
    } else {
      word(g, 'NEXT   ' + period(m.quarter + 1), c, 543, 33, gold)
      plate(c, 609, 280, 10, '#573e92')
      plate(c, 609, Math.max(0, 280 * (1 - m.time / 3.5)), 10, gold)
    }
  }
  // Short bursts of hand-drawn radial lines around the edge of a big play.
  function speedLines(power, t) {
    if (power <= 0) return
    g.save()
    g.translate(c, 360)
    g.scale(c, 360)
    for (let i = 0; i < 57; i++) {
      const angle = i * 13.17,
        dx = cos(angle),
        dy = sin(angle)
      const r = 1 / Math.max(Math.abs(dx), Math.abs(dy))
      const length = power * (0.03 + 0.16 * (0.5 + 0.5 * sin(i * 9.1 + t * 14)))
      const thick = i % 3 === 0 ? 0.008 : 0.003
      poly(
        g,
        i % 4 ? '#fffbd790' : '#ffdf1479',
        dx * r * 1.015 - dy * thick,
        dy * r * 1.015 + dx * thick,
        dx * r * (1 - length),
        dy * r * (1 - length),
        dx * r * 1.015 + dy * thick,
        dy * r * 1.015 - dx * thick,
      )
    }
    g.restore()
  }
  function render(o, m, t) {
    buttons = []
    g.clearRect(0, 0, w, 720)
    if (o.screen === 'title') {
      title(o, t)
      return
    }
    if (o.screen === 'draft') {
      draft(o, m)
      return
    }
    if (o.screen === 'help') {
      help(o)
      return
    }
    if (o.replay) {
      const k = o.replay.progress
      speedLines(clamp(1 - Math.abs(k - 0.63) * 7, 0, 1), t)
      rect(0, 0, w, 35, navy)
      rect(0, 685, w, 35, navy)
      plate(152, 66, 223, 42, navy)
      if (Math.floor(t * 5) % 2 === 0) disc(g, 68, 66, 9, red)
      word(g, 'REPLAY', 163, 66, 27, gold)
      plate(w - 147, 650, 210, 39, navy)
      word(g, m.players[o.replay.id].name, w - 146, 650, 24, m.teams[m.players[o.replay.id].t].c)
      rect(0, 682, w * k, 4, gold)
      if (!o.auto) label('ENTER   SKIP', w - 117, 701, 14, white, 165, 1)
      return
    }
    if (o.screen === 'pause') {
      pause(o, m)
      return
    }
    if (m.phase === 'final' || m.phase === 'break') {
      results(o, m)
      return
    }
    const dunker = m.players.find((p) => p.action === 'dunk')
    if (dunker) speedLines(clamp(1 - Math.abs(dunker.a - 0.74) * 3, 0, 1), t)
    if (o.flash > 0) rect(0, 0, w, 720, 'rgba(255,231,157,' + o.flash + ')')
    hud(m, o, t)
    if (m.phase === 'live' || (m.phase === 'tip' && o.auto)) tags(o, m)
    if (m.phase === 'tip' && !o.auto) {
      if (m.time < 0) {
        plate(c, 595, 716, 143, navy)
        word(g, 'GET READY', c, 552, 34, gold)
        const keys = [
          ['', 'SHOOT / BLOCK', 'PASS / SWITCH', 'STEAL', 'TURBO'],
          ['P1', 'F', 'G', 'H', 'SPACE'],
          o.humans > 1 ? ['P2', 'K', 'L', ';', 'R SHIFT'] : ['PAD', 'A', 'X', 'B', 'RT'],
        ]
        keys.forEach((row, i) =>
          row.forEach((str, j) =>
            label(str, c + [-286, -163, 14, 158, 267][j], 599 + i * 25, 17, [white, aqua, '#ff8869'][i], 155, 0.8),
          ),
        )
        return
      }
      plate(c, 601, 484, 66, navy)
      word(g, 'JUMP AT THE PEAK', c, 588, 23, gold)
      label('P1   F     /     P2   K     /     PAD   A', c, 617, 16, white, 411, 1.5)
    }
    call(o, m, t)
    if (o.release && t - o.release.start < 1.53) {
      const e = o.release
      const text = e.msg + '  /  ' + Math.round(e.chance * 100) + '%'
      plate(c, 694, 324, 28, navy)
      label(text, c, 695, 15, e.perfect ? '#70ff87' : white, 298, 0.86)
    }
  }
  return { render, pointer }
}

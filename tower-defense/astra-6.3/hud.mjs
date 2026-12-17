import {
  c,
  PI,
  tau,
  start,
  stop,
  alpha,
  shape,
  poly,
  oval,
  dot,
  arc,
  box,
  grad,
  vert,
  glow,
  print,
  star,
  surface,
} from './draw.mjs'
import { byId, towers, next, types, waves, refund, end, health, aimLabel } from './sim.mjs'
import { tower, creature } from './actors.mjs'
const navy = '#09273d',
  deep = '#061a31',
  gold = '#ffdd53',
  muted = '#9bd3e8',
  white = '#fffefa',
  lime = '#9df158'
const label = (s, x, y, n = 18, col = white, align = 'center', max) =>
  print(s, x, y, n, col, null, 0, align, 'Lilita', max)
const body = (s, x, y, n = 16, col = white, align = 'center', max) =>
  print(s, x, y, n, col, null, 0, align, 'Nunito', max)
function wrap(str, x, y, width, size = 16, col = white, align = 'left', h = 20) {
  c.font = size + 'px Nunito'
  let line = ''
  for (let word of str.split(' ')) {
    if (line && c.measureText(line + ' ' + word).width > width) {
      body(line, x, y, size, col, align)
      y += h
      line = ''
    }
    line += (line ? ' ' : '') + word
  }
  if (line) body(line, x, y, size, col, align)
  return y
}
export function coin(x, y, s = 1) {
  start(x, y, s)
  dot(0, 1, 12, '#bd610a', '#582d1b', 2)
  dot(0, -1, 12, vert(-13, 24, '#fff566', '#ffae11'), '#6e3c19', 1)
  dot(0, -1, 8, '#ffaf14', '#ed870a', 1.6)
  poly([0, -7, 4, -1, 0, 5, -4, -1], '#ffea50')
  arc(0, -1, 11, -2.8, -1.35, '#fffec1', 2.5)
  stop()
}
function heart(x, y, s) {
  start(x, y, s)
  shape(
    'M0 15 C-8 10 -21 1 -14 -10 Q-8 -18 0 -11 Q9 -18 15 -9 Q20 1 0 15Z',
    vert(-11, 23, '#ff8775', '#ff3c47', '#c61939'),
    '#521931',
    2.3,
  )
  oval(-8, -7, 4, 2.3, '#ffe8cf', null, 0, -0.56)
  stop()
}
function flag(x, y, s = 1) {
  start(x, y, s)
  shape('M-9 -14 C-3 -20 5 -9 17 -14 L13 -6 16 2 Q9 6 -8 -1Z', '#ff6447', deep, 2.2)
  shape('M-10 -15 L-7 16', null, '#ffeca2', 3.5)
  dot(-10, -16, 3, '#ffcf43', deep, 1.2)
  stop()
}
function icon(name, x, y, color = white, s = 1) {
  start(x, y, s)
  if (name === 'sound' || name === 'mute') {
    poly([-14, -5, -8, -5, 0, -12, 0, 12, -8, 5, -14, 5], color)
    if (name === 'sound') {
      arc(-1, 0, 8, -0.72, 0.72, color, 2.8)
      arc(-1, 0, 14, -0.8, 0.8, color, 3)
    } else {
      poly([5, -5, 14, 5], null, color, 3)
      poly([14, -5, 5, 5], null, color, 3)
    }
  } else if (name === 'book') {
    shape('M-14 -10 Q-8 -13 0 -8 Q7 -13 14 -10 L14 10 Q6 7 0 12 Q-7 7 -14 10Z', color)
    poly([0, -9, 0, 10], null, navy, 2)
    for (let j of [-5, -1, 3]) poly([4, j, 10, j - 1], null, '#84b8cd', 1.5)
  } else if (name === 'menu') {
    for (let j of [-8, 0, 8]) box(-12, j - 2, 24, 4, 2, color)
  } else if (name === 'pause') {
    for (let j of [-6, 6]) box(j - 4, -12, 8, 24, 2, color)
  } else if (name === 'go') {
    poly([-8, -12, 11, 0, -8, 12], color)
  } else if (name === 'undo') {
    shape('M-4 -2 Q12 -4 8 12 Q22 -6 2 -9 L-4 -9 -4 -16 -17 -5 -4 6Z', color)
  } else if (name === 'close') {
    poly([-8, -8, 8, 8], null, color, 5)
    poly([-8, 8, 8, -8], null, color, 5)
  } else if (name === 'arrow') {
    poly([-5, -10, 5, 0, -5, 10], null, color, 4)
  } else if (name === 'auto') {
    for (let i = 0; i < 2; i++) {
      arc(0, 0, 11, -2.9, -0.5, color, 3)
      poly([4, -4, 13, -2, 12, -11], color)
      c.rotate(PI)
    }
  }
  stop()
}
function bevel(x, y, w, h, r = 14, hot = false, color = 'blue') {
  let colors = {
    blue: ['#24618a', '#12395c', '#467ea0', '#0c2b4b'],
    green: ['#92ec41', '#49b91b', '#d6ff70', '#247315'],
    red: ['#fa7351', '#d94239', '#ffaf62', '#8d212e'],
    yellow: ['#ffdd53', '#f79912', '#fff589', '#bc5a12'],
    dim: ['#244159', '#1a334b', '#34546c', '#112b3b'],
  }[color]
  box(x, y + 5, w, h, r, colors[3], deep, 3)
  box(x, y, w, h, r, vert(y, h, colors[0], colors[1]), hot ? gold : deep, hot ? 4 : 2.5)
  box(x + 2, y + 2, w - 4, h - 5, r - 2, null, colors[2], 1.8)
  if (hot) box(x + 2, y + 2, w - 4, h - 4, r - 2, '#ffffff16')
}
function plate(x, y, w, h, r = 16) {
  box(x, y + 4, w, h, r, '#04172866')
  box(x, y, w, h, r, vert(y, h, '#16466a', '#0d2e49'), deep, 3)
  box(x + 2, y + 2, w - 4, h - 4, r - 2, null, '#5085a0', 1.5)
}
function inset(x, y, w, h, r = 14) {
  box(x, y + 2, w, h, r, '#316181')
  box(x, y, w, h, r, '#0a253f', deep, 2)
}
function divider(x, y, w, str) {
  for (let s of [-1, 1]) {
    start(x, y, s, 0, 1)
    poly([61, 0, w / 2, 0], null, '#6499b6', 1.6)
    poly([55, 0, 60, -3, 65, 0, 60, 3], '#98c6d9')
    stop()
  }
  label(str, x, y, 19, '#c1e9f8')
}
function logo() {
  start(1440, 61)
  // ribbon of surf behind the lettering
  dot(7, -9, 42, vert(-55, 80, '#ffeb5c', '#ff9a2e'))
  for (let i = -3; i <= 3; i++) {
    start(5, -6, 1, i * 0.28)
    poly([-3, -43, 0, -56, 3, -43], '#ffd752')
    stop()
  }
  for (let i of [-1, 1]) {
    start(0, 0, i, 0, 1)
    shape(
      'M-8 -19 Q35 -36 58 -25 Q95 -9 117 -39 Q139 -30 132 -11 L147 -18 Q152 5 126 22 L149 15 Q145 34 100 40 Q59 46 -12 36Z',
      '#0d94d0',
      '#061c30',
      4,
    )
    shape('M54 -21 Q94 -4 117 -38 Q136 -28 131 -7 Q119 17 97 24 Q129 -2 117 -21 Q92 4 54 -21Z', '#5fffff')
    shape('M83 35 Q119 25 141 -10 Q147 12 101 33Z', '#bcffff')
    dot(139, -29, 4, '#76faff')
    dot(128, -43, 2.5, 'white')
    stop()
  }
  start(0, 1, 1, -0.055)
  c.transform(1, 0, -0.095, 1, 0, 0)
  for (let j of [2, 1, 0]) {
    for (let i = 0; i < 2; i++) {
      const y = j === 2 ? 8 : j === 1 ? 4 : 0
      const col =
        j === 2
          ? deep
          : j === 1
            ? i
              ? '#b04516'
              : '#1985ad'
            : i
              ? vert(-18, 40, '#fff272', '#ffcd2a', '#ff9024')
              : vert(-12, 35, 'white', '#b7ffff')
      print(
        i ? 'RUSH' : 'REEF',
        i ? 59 : -62,
        y,
        58,
        col,
        j ? deep : null,
        j === 2 ? 12 : 6,
        'center',
        'Lilita',
        120,
      )
    }
  }
  stop()
  star(-107, -25, 8, '#fffcc5', null, 0, 4, 0.27)
  star(96, 21, 6, white, null, 0, 4, 0.28)
  stop()
}
let backdrop
function panel() {
  if (!backdrop)
    backdrop = surface(340, 900, 1.6, () => {
      start(-1260, 0)
      box(1278, -10, 340, 930, 0, vert(0, 900, '#0d4265', '#163955', '#10314b'), deep, 5)
      for (let i = 0; i < 900; i += 20)
        for (let j = 0; j < 320; j += 20) dot(1280 + j + (i % 40) / 2, i, 1.3, '#ffffff0a')
      box(
        1274,
        -10,
        12,
        930,
        2,
        grad(1274, 0, 1286, 0, '#964828', '#ffbc56', '#e48c36', '#8a4226'),
        deep,
        2.5,
      )
      for (let i = 0; i < 900; i += 150) {
        box(1271, i + 20, 18, 34, 4, vert(i + 20, 34, '#f4f2da', '#71869a', '#afcbd7'), deep, 2)
        dot(1280, i + 37, 4, '#556578', deep, 1.8)
        dot(1279, i + 36, 1.5, '#b3d8d9')
      }
      logo()
      stop()
    })
  c.drawImage(backdrop, 1260, 0, 340, 900)
}
let ui, g, time
function hit(x, y, w, h, id, tip) {
  let hot = !ui.block && ui.mx >= x && ui.my >= y && ui.mx <= x + w && ui.my <= y + h
  if (hot) {
    ui.hover = id
    ui.tip = tip || null
  }
  return hot
}
function price(x, y, n, afford, size = 21) {
  coin(x - 20, y, 0.74)
  label(n, x + 10, y + 1, size, afford ? gold : '#ff9084')
}
function tray() {
  divider(1442, 128, 278, 'TOWERS')
  for (let i = 0; i < 6; i++) {
    let d = towers[i],
      x = 1301 + (i % 2) * 144,
      y = 150 + Math.floor(i / 2) * 143
    let ok = d.cost <= g.gold,
      selected = ui.pick === d.id
    let hot = hit(x, y, 136, 134, 'pick:' + d.id, { tower: d })
    start(x, y)
    if (hot) c.translate(0, -2)
    box(0, 4, 136, 133, 14, deep, deep, 2)
    box(
      0,
      0,
      136,
      133,
      14,
      vert(0, 133, selected ? '#327997' : '#235678', selected ? '#226d87' : '#123956'),
      selected || hot ? gold : deep,
      selected ? 4 : 2.5,
    )
    box(2, 2, 132, 129, 12, null, selected || hot ? '#fff3a7' : '#397298', 1.8)
    glow(68, 54, 61, d.color + (ok ? '6b' : '30'))
    for (let j = 0; j < 12; j++) {
      start(68, 52, 1, (j * tau) / 12)
      poly([0, 0, -8, -50, 8, -50], vert(-50, 50, '#ffffff00', '#ffffff25'))
      stop()
    }
    box(7, 7, 21, 21, 6, '#061b34a8')
    label(i + 1, 17, 18, 15, '#abd4e0')
    start()
    if (!ok) alpha(0.72)
    tower(d, 68, 62, hot ? 1.03 : 0.94, -0.53, time)
    stop()
    label(d.name, 68, 92, 23, ok ? white : '#bfd2df')
    price(69, 116, d.cost, ok, 19)
    stop()
  }
}
function selected(t) {
  const d = byId[t.id],
    x = 1302
  let hot = hit(1539, 120, 43, 43, 'cancel', 'Close  [Esc]')
  bevel(1542, 120, 38, 35, 9, hot)
  icon('close', 1561, 138, white, 0.78)
  label(d.name, x + 10, 139, 29, d.color, 'left')
  label('LV ' + t.level, x + 141, 139, 19, gold)
  inset(x, 169, 278, 112)
  tower(t, x + 54, 236, 0.92, -0.58, time)
  if (t.boost) label('+' + Math.round(t.boost * 100) + '% speed', x + 54, 266, 14, lime)
  label(d.role, x + 110, 190, 20, d.color, 'left')
  body(
    Math.round(t.damage).toLocaleString('en-US') + ' dmg  •  ' + t.kills + ' kills',
    x + 110,
    218,
    15,
    white,
    'left',
    155,
  )
  if (t.id !== 'sonar') {
    hot = hit(x + 109, 233, 154, 39, 'aim', 'Change target priority  [T]')
    bevel(x + 109, 233, 154, 34, 8, hot)
    label((t.focus ? 'Aim  ' : 'Auto  •  ') + aimLabel(t), x + 174, 251, 17, white, 'center', 110)
    icon('arrow', x + 244, 250, gold, 0.63)
  } else label('All targets', x + 110, 251, 17, muted, 'left')
  if (t.level < 3) {
    divider(1442, 306, 278, t.level === 1 ? 'PICK ONE' : 'UPGRADE')
    let branches = t.level === 1 ? [0, 1] : [t.path]
    branches.forEach((b, i) => {
      let u = next(t, b),
        y = 326 + i * 100,
        ok = u[1] <= g.gold
      const hot = hit(
        x,
        y,
        278,
        91,
        'upgrade:' + b,
        (ok ? 'Upgrade' : 'Need ' + (u[1] - g.gold) + ' more gold') + '  [' + (b ? 'E' : 'Q') + ']',
      )
      bevel(x, y, 278, 88, 12, hot, ok ? 'blue' : 'dim')
      box(x + 11, y + 9, 23, 23, 6, deep)
      label(b ? 'E' : 'Q', x + 22, y + 21, 16, muted)
      label(u[0], x + 41, y + 21, 20, ok ? gold : white, 'left', 145)
      price(x + 233, y + 21, u[1], ok, 19)
      wrap(u[2], x + 13, y + 45, 250, 14.8, '#def3ff', 'left', 17)
    })
    if (t.level === 2) {
      label('Active  •  ' + d.paths[t.path][0][0], 1441, 448, 20, d.color)
      wrap(d.paths[t.path][0][2], 1441, 474, 255, 15, white, 'center', 18)
    }
  } else {
    divider(1442, 306, 278, 'MAX LEVEL')
    d.paths[t.path].forEach(([name, cost, desc], i) => {
      label(name, 1441, 340 + i * 91, 22, d.color)
      wrap(desc, 1441, 365 + i * 91, 262, 15.5, white, 'center', 19)
    })
  }
  hot = hit(x, 530, 278, 41, 'sell', 'Sell for 72%  [S]')
  bevel(x, 530, 278, 38, 11, hot)
  label('Sell', 1407, 550, 21)
  price(1479, 549, refund(t), true, 20)
}
function forecast() {
  const w = g.wave,
    spawns = waves[w - 1],
    counts = spawns.total
  inset(1300, 587, 282, 189)
  const left = {}
  if (g.running) {
    for (let i = g.i; i < g.queue.length; i++) {
      const id = g.queue[i].id
      left[id] = (left[id] || 0) + 1
    }
    for (const { id } of g.enemies) left[id] = (left[id] || 0) + 1
  }
  const ids = Object.keys(counts)
  if (left.f) ids.push('f')
  const n = ids.length
  let hot = hit(1300, 587, 282, 189, 'guide', 'Scout future waves  [G]')
  label(
    g.over ? 'FINAL WAVE' : g.running ? 'WAVE ' + w : 'INCOMING',
    1315,
    611,
    19,
    hot ? gold : muted,
    'left',
  )
  const remain = g.running ? g.queue.length - g.i + g.enemies.length : spawns.spawns.length
  label(g.running ? remain + ' LEFT' : 'WAVE ' + w, 1567, 611, 19, gold, 'right')
  const spacing = Math.min(68, 262 / n)
  ids.forEach((id, i) => {
    const x = 1441 + (i - (n - 1) / 2) * spacing
    const h = hit(x - spacing / 2, 627, spacing, 75, 'guide', { enemy: id })
    if (h) glow(x, 655, 36, '#ffffff4a')
    const count = g.running ? left[id] || 0 : counts[id]
    start()
    if (!count && !h) alpha(0.29)
    creature(
      id,
      x,
      656,
      id === 'k' ? Math.min(0.52, spacing / 99) : Math.min(0.93, spacing / 62),
      false,
      time,
    )
    label('×' + count, x, 690, n > 7 ? 15 : 17, white)
    stop()
  })
  poly([1318, 705, 1564, 705], null, '#214561', 2)
  const problem = g.leaks.at(-1)
  if (problem && problem.wave >= w - (g.running ? 0 : 1)) {
    const type = types[problem.id]
    label(type.name + ' • ' + problem.reason, 1441, 726, 18, '#ff8975', 'center', 260)
    wrap(type.tip, 1441, 747, 259, 14.5, white, 'center', 17)
  } else {
    let featured =
      ids.find((id) => !waves.slice(0, w - 1).some((q) => q.total[id])) ||
      (ids.includes('k') && 'k') ||
      ids[w % ids.length]
    label(types[featured].name + '  •  ' + types[featured].trait, 1441, 726, 17.5, '#94eced', 'center', 258)
    wrap(types[featured].tip, 1441, 747, 258, 14, white, 'center', 17)
  }
  let play = !g.running || ui.paused
  let ready = hit(1300, 791, 282, 84, 'start', (play ? 'Launch or resume' : 'Pause and build') + '  [Space]')
  bevel(1300, 791, 282, 80, 17, ready, play ? 'green' : 'blue')
  icon(play ? 'go' : 'pause', 1333, 831, white, 0.94)
  const text = g.over ? 'Results' : ui.paused ? 'Resume' : g.running ? 'Pause' : 'Send Wave'
  print(text, 1431, 834, 31, play ? '#296320' : navy)
  label(text, 1431, 831, 31)
  box(1522, 818, 49, 26, 6, '#09223944')
  label('SPACE', 1547, 832, 14)
}
function captains() {
  const fleet = g.enemies.filter((e) => e.id === 'k').sort((a, b) => b.d - a.d)
  if (!fleet.length || !g.running) return
  const hp = fleet.reduce((a, e) => a + Math.ceil(e.hp), 0)
  plate(597, 18, 403, 57, 18)
  creature('k', 640, 53, 0.58, false, time)
  label('Captain Chomp' + (fleet.length > 1 ? '  × ' + fleet.length : ''), 687, 37, 21, '#fff4d4', 'left')
  label(hp.toLocaleString('en-US') + ' HP', 977, 38, 17, '#ffb093', 'right')
  for (let i = 0; i < fleet.length; i++) {
    const e = fleet[i],
      w = 296 / fleet.length - 5,
      x = 685 + i * (w + 5)
    box(x, 53, w, 12, 4, deep)
    box(x + 1, 54, ((w - 2) * e.hp) / e.max, 10, 3, vert(54, 10, '#ffbf52', '#fd4636'))
  }
}
function status() {
  captains()
  plate(19, 18, 272, 57, 20)
  heart(55, 47, 1.14)
  print(g.lives, 99, 48, 33, white, deep, 3)
  poly([135, 29, 135, 64], null, '#426987', 2)
  coin(166, 47, 1.36)
  print(g.gold, 225, 48, 32, gold, deep, 3, 'center', 'Lilita', 77)
  plate(303, 18, 224, 57, 19)
  flag(331, 47, 0.98)
  label('WAVE', 391, 43, 22, '#aae7fc')
  print(g.wave + ' / 30', 468, 43, 24, white, deep, 3)
  box(358, 59, 151, 6, 3, deep)
  box(358, 59, (151 * (g.wave - 1 + (g.running ? g.i / g.queue.length : 0))) / 30, 6, 3, lime)
  for (const [i, id, title] of [
    [0, 'guide', 'Field guide  [G]'],
    [1, 'audio', ui.muted ? 'Sound on  [M]' : 'Mute  [M]'],
    [2, 'menu', 'Game menu  [Esc]'],
  ]) {
    const x = 1077 + i * 62
    const hot = hit(x, 18, 52, 55, id, title)
    bevel(x, 18, 52, 50, 14, hot)
    icon(i === 0 ? 'book' : i === 1 ? (ui.muted ? 'mute' : 'sound') : 'menu', x + 26, 43)
  }
  plate(19, 824, 321, 57, 17)
  let hot = hit(22, 825, 53, 54, 'start', g.running ? 'Pause or resume  [Space]' : 'Launch wave  [Space]')
  icon(g.running && !ui.paused ? 'pause' : 'go', 48, 852, hot ? gold : white, 0.86)
  for (let i = 0; i < 3; i++) {
    let x = 75 + i * 51
    let active = ui.speed === [1, 2, 4][i]
    hot = hit(x, 828, 50, 49, 'speed:' + i, 'Speed  [D]')
    if (active || hot) box(x + 1, 831, 48, 43, 10, active ? '#ffd13e' : '#2a6386')
    label([1, 2, 4][i] + '×', x + 25, 854, 23, active ? navy : white)
  }
  poly([237, 835, 237, 870], null, '#527f9a', 2)
  hot = hit(242, 827, 97, 53, 'auto', 'Auto-launch  [A]')
  icon('auto', 261, 853, ui.auto ? lime : muted, 0.81)
  label('Auto', 303, 854, 20, ui.auto ? lime : hot ? gold : white)
  hot = hit(
    1119,
    824,
    130,
    58,
    'undo',
    ui.history.length ? 'Undo last edit  [Z]' : 'Undo during a pause  [Z]',
  )
  bevel(1119, 824, 130, 51, 15, hot, ui.history.length ? 'blue' : 'dim')
  icon('undo', 1147, 851, ui.history.length ? white : muted, 0.83)
  label('Undo', 1202, 851, 22, ui.history.length ? white : muted)
  const danger = g.enemies.filter((e) => e.d > end - 550)
  let message = ui.notice?.until > time ? ui.notice.text : null
  let color = white
  if (danger.length) {
    const lost = danger.reduce((x, e) => x + types[e.id].loss, 0)
    message = danger.length + ' near the light  •  ' + lost + (lost === 1 ? ' life' : ' lives') + ' at risk'
    color = '#ff9882'
  }
  if (ui.pick) {
    message = byId[ui.pick].name + '  •  Choose a + platform'
    color = gold
  }
  if (ui.selected && !g.towers.some((t) => t.x === ui.selected.x && t.y === ui.selected.y))
    message = 'Select a tower to build here'
  if (g.over) message = g.won ? 'Reef saved!' : 'Light out!'
  if (!message && !g.running && g.wave === 1 && !g.towers.length)
    message = 'Choose a tower, then a + platform'
  if (ui.auto && !g.running && !ui.paused && !g.over)
    message = 'Next wave in ' + Math.max(0, Math.ceil(ui.autoAt - time))
  if (ui.paused && !ui.pick && !message) {
    message = 'Paused  •  Build freely, Z to undo'
    color = gold
  }
  if (message) {
    plate(466, 829, 376, 48, 18)
    label(message, 654, 854, 21, color, 'center', 356)
  }
}
function tooltip() {
  let info = ui.tip
  if (!info || ui.modal || ui.film) return
  if (typeof info === 'string') {
    c.font = '16px Nunito'
    const w = c.measureText(info).width + 28,
      x = Math.min(1589 - w, Math.max(8, ui.mx - w / 2)),
      y = ui.my < 78 ? ui.my + 38 : ui.my - 56
    box(x, y, w, 36, 10, deep, '#69a2bb', 1.7)
    body(info, x + w / 2, y + 18, 16)
    return
  }
  let t = info.tower,
    d = t || types[info.enemy],
    x = Math.max(9, Math.min(972, ui.mx < 1270 ? ui.mx + 22 : 965)),
    y = Math.max(9, Math.min(ui.my - 56, 736))
  plate(x, y, 290, t ? 153 : 143)
  label(d.name, x + 16, y + 24, 24, d.color || gold, 'left', t ? 175 : 143)
  if (t) {
    label('Range ' + d.range, x + 272, y + 24, 16, muted, 'right')
    body(
      d.role + '  •  ' + d.power + ' dmg every ' + (d.delay / 30).toFixed(2) + 's',
      x + 16,
      y + 52,
      16,
      muted,
      'left',
    )
    wrap(d.info, x + 16, y + 79, 254, 15.5)
    if (g.gold < d.cost) label('Need ' + (d.cost - g.gold) + ' more gold', x + 145, y + 138, 17, '#ff9e85')
  } else {
    const e = info.e,
      hp = health(info.enemy, g.wave)
    label((e ? Math.ceil(e.hp) + ' / ' : '') + hp + ' HP', x + 274, y + 24, 17, white, 'right', 110)
    body(d.trait, x + 16, y + 53, 16, muted, 'left')
    wrap(d.tip, x + 16, y + 79, 254, 15.5)
    const effects = e
      ? [
          e.hide && 'Hidden',
          e.freeze ? 'Frozen' : e.slow && 'Chilled',
          e.poison && 'Poison ×' + e.doses,
          e.bleed && 'Bleed',
          e.mark && 'Marked',
          e.armor && 'Armor ' + e.armor,
        ].filter(Boolean)
      : []
    label('−' + d.loss + ' ♥   ' + effects.join(' • '), x + 16, y + 122, 17, '#ffac94', 'left', 257)
  }
}
export function hud(state, controls, now) {
  ui = controls
  g = state
  time = now
  ui.hover = null
  ui.tip = null
  ui.block = !!ui.modal || (g.over && !ui.review)
  panel()
  const t = ui.selected && g.towers.find((t) => t.x === ui.selected.x && t.y === ui.selected.y)
  if (t) selected(t)
  else tray()
  forecast()
  status()
  if (!ui.hover && ui.enemy && !ui.block) ui.tip = { enemy: ui.enemy.id, e: ui.enemy }
  tooltip()
  if (ui.modal || (g.over && !ui.review)) modal()
}
function button(x, y, w, h, text, id, color = 'blue', size = 23) {
  let hot = hit(x, y, w, h + 5, id)
  bevel(x, y, w, h, 12, hot, color)
  print(text, x + w / 2, y + h / 2 + 1, size, white, color === 'green' ? '#317415' : navy, 2)
}
function modal() {
  ui.block = false
  ui.hover = null
  box(0, 0, 1600, 900, 0, '#03112a9e')
  if (ui.modal === 'guide') {
    plate(345, 80, 910, 732, 24)
    label('Field Guide', 800, 126, 39, gold)
    let hot = hit(1180, 104, 48, 48, 'close')
    bevel(1180, 104, 48, 44, 12, hot)
    icon('close', 1204, 126)
    ;['Waves', 'Enemies', 'Defense', 'Controls'].forEach((name, i) =>
      button(381 + 213 * i, 171, 198, 44, name, 'page:' + i, i === ui.page ? 'green' : 'blue'),
    )
    inset(380, 241, 840, 538, 17)
    if (ui.page === 0) {
      let w = ui.scout || g.wave,
        counts = waves[w - 1].total
      label('Wave ' + w + ' / 30', 800, 283, 28, gold)
      button(405, 258, 108, 39, '‹   Prev', 'prev')
      button(1085, 258, 108, 39, 'Next   ›', 'next')
      const groups = Object.entries(counts),
        cols = groups.length > 4 ? 2 : 1
      groups.forEach(([id, count], i) => {
        let d = types[id],
          x = 412 + (i % cols) * 400,
          y = 354 + Math.floor(i / cols) * 76
        creature(id, x + 35, y, id === 'k' ? 0.63 : 0.96, false, time)
        label(count + ' × ' + d.name, x + 85, y - 10, 21, white, 'left', 188)
        if (cols === 1) {
          body(health(id, w) + ' HP     −' + d.loss + ' ♥', x + 85, y + 14, 16, muted, 'left')
          label(d.trait, x + 310, y - 10, 19, '#ffd873', 'left')
          body(d.tip, x + 310, y + 14, 16, white, 'left', 449)
        } else {
          body(health(id, w) + ' HP', x + 334, y - 10, 16, muted)
          label(d.trait, x + 85, y + 14, 17, '#ffd873', 'left')
          label('−' + d.loss + ' ♥', x + 334, y + 14, 16, '#ff9780')
        }
      })
      if (groups.length < 4) {
        const hint = [
          '',
          'Set up crossfire where two parts of the route come close together.',
          'Try slowing a group right before it reaches a splash tower.',
          'Changing aim costs nothing. Use Strong to wear down an armored leader.',
        ][groups.length]
        wrap(hint, 800, 591, 705, 17, muted, 'center', 22)
      }
      label('Jump to wave', 800, 651, 19, muted)
      for (let i = 1; i <= 30; i++) {
        const x = 416 + ((i - 1) % 15) * 51,
          y = 676 + Math.floor((i - 1) / 15) * 44
        button(x, y, 44, 33, i, 'scout:' + i, i === w ? 'green' : i === g.wave ? 'yellow' : 'blue', 18)
      }
    } else if (ui.page === 1) {
      Object.entries(types).forEach(([id, d], i) => {
        let x = 401 + (i % 2) * 411,
          y = 295 + Math.floor(i / 2) * 105
        creature(id, x + 32, y, id === 'k' ? 0.7 : 1.08, false, time)
        label(d.name, x + 83, y - 30, 22, white, 'left')
        label('−' + d.loss + ' ♥', x + 368, y - 30, 18, '#ff9776', 'right')
        body(d.trait, x + 83, y - 5, 16, muted, 'left')
        wrap(d.tip, x + 83, y + 18, 294, 15, gold)
      })
    } else if (ui.page === 2) {
      if (ui.details) {
        const d = byId[ui.details]
        button(400, 265, 120, 38, '‹  Towers', 'page:2', 'blue', 19)
        tower(d, 643, 324, 1.03, -0.6, time)
        label(d.name, 813, 287, 33, d.color)
        price(950, 286, d.cost, true, 22)
        body(
          d.role +
            '  •  Range ' +
            d.range +
            '  •  ' +
            d.power +
            ' dmg every ' +
            (d.delay / 30).toFixed(2) +
            's',
          814,
          355,
          18,
          muted,
        )
        wrap(d.info, 800, 390, 735, 17, white, 'center')
        d.paths.forEach((path, p) => {
          let x = 411 + p * 406
          box(x, 432, 373, 315, 16, '#123952', '#245172', 2)
          tower({ ...d, path: p, level: 3 }, x + 49, 497, 0.79, -0.51, time)
          label('Path ' + (p ? 'B   [E]' : 'A   [Q]'), x + 115, 477, 23, d.color, 'left')
          path.forEach(([name, cost, desc], i) => {
            const y = 539 + i * 99
            label(name, x + 23, y, 22, white, 'left')
            price(x + 312, y, cost, true, 19)
            wrap(desc, x + 23, y + 27, 324, 16, muted, 'left')
          })
        })
      } else {
        towers.forEach((d, i) => {
          let x = 399 + (i % 2) * 415,
            y = 318 + Math.floor(i / 2) * 170
          let hot = hit(x - 4, y - 61, 394, 149, 'detail:' + d.id)
          if (hot) box(x - 4, y - 61, 394, 149, 12, '#235072')
          icon('arrow', x + 375, y - 10, hot ? white : muted, 0.57)
          tower(d, x + 42, y, 0.97, -0.65, time)
          label(d.name, x + 93, y - 46, 24, d.color, 'left')
          price(x + 331, y - 46, d.cost, true)
          wrap(d.info, x + 93, y - 18, 262, 15)
          body('A    ' + d.paths[0].map((u) => u[0]).join('  ›  '), x + 10, y + 50, 15, muted, 'left')
          body('B    ' + d.paths[1].map((u) => u[0]).join('  ›  '), x + 10, y + 72, 15, muted, 'left')
        })
        label('Select a tower to inspect both upgrade paths', 800, 758, 17, gold)
      }
    } else {
      label('Keep the light burning for 30 waves.', 800, 291, 30, gold)
      wrap(
        'Pick a tower and a + platform in either order. Select a built tower to upgrade or change its aim. Air and Nurse prefer those enemies, then target the first in line. Build in combat or pause to plan. Undo lasts until you resume.',
        800,
        343,
        728,
        19,
        white,
        'center',
        25,
      )
      const controls = [
        ['Space', 'Send wave / Pause / Resume'],
        ['1 – 6', 'Pick a tower'],
        ['D / T', 'Speed / Target priority'],
        ['Q / E', 'Upgrade path A / B'],
        ['A', 'Toggle auto-launch'],
        ['S', 'Sell selected tower'],
        ['G', 'Toggle field guide'],
        ['Z', 'Undo during pause'],
        ['M', 'Toggle sound'],
        ['Esc', 'Cancel / Menu'],
      ]
      controls.forEach(([key, text], i) => {
        let x = 418 + (i % 2) * 396,
          y = 469 + Math.floor(i / 2) * 47
        box(x, y - 17, 78, 33, 8, '#144468', '#467893', 2)
        label(key, x + 39, y, 20, gold)
        body(text, x + 92, y, 17, white, 'left')
      })
      body(
        'Hover enemies to inspect them. The menu keeps a log of your most recent leaks.',
        800,
        733,
        18,
        muted,
      )
    }
  } else {
    const ended = g.over
    if (ended && g.won) {
      for (let i = 0; i < 160; i++) {
        const t = time - ui.endedAt
        const x = (i * 1231.9 + Math.sin(i + t * 3) * 45) % 1600
        const y = ((i * 327.3 + t * (118 + (i % 11) * 14)) % 1000) - 50
        start(x, y, 1, t * 4 + i)
        if (i % 5 === 0) star(0, 0, 9, gold, null, 0, 4, 0.36)
        else box(-4, -6, 8, 13, 1, ['#ff6642', '#9cff50', '#ffec71', '#47e6ff', '#ff6ce0'][i % 5])
        stop()
      }
    }
    plate(508, 139, 584, 618, 26)
    if (ended) {
      for (let i of [-1, 1]) star(800 + i * 201, 209, 33, g.won ? gold : '#ff906b', navy, 3)
      print(g.won ? 'Reef saved!' : 'Light out!', 800, 214, 58, g.won ? lime : '#ff8869', deep, 6)
    } else label(ui.modal === 'reset' ? 'Restart this run?' : 'Game paused', 800, 208, 44, gold)
    label(
      'Wave ' +
        g.wave +
        ' / 30     •     ' +
        g.kills +
        ' kills     •     ' +
        g.lives +
        (g.lives === 1 ? ' life' : ' lives'),
      800,
      273,
      23,
    )
    inset(544, 310, 512, 226)
    if (!(ended && g.won)) divider(800, 340, 446, 'LAST LEAKS')
    if (ended && g.won) {
      const best = g.towers.slice().sort((a, b) => b.damage - a.damage)[0]
      if (best) {
        divider(800, 340, 446, 'TOP TOWER')
        tower(best, 658, 464, 1.38, -0.56, time)
        label(byId[best.id].name, 755, 396, 35, byId[best.id].color, 'left')
        label(Math.round(best.damage).toLocaleString('en-US') + ' damage', 755, 440, 24, white, 'left')
        label(best.kills + ' kills', 755, 477, 23, muted, 'left')
      }
    } else if (g.leaks.length) {
      for (let [i, l] of g.leaks.slice(-3).reverse().entries()) {
        let y = 381 + 36 * i
        creature(l.id, 585, y, l.id === 'k' ? 0.34 : 0.58, false, time)
        body('W' + l.wave + '  ' + types[l.id].name, 612, y, 15, white, 'left', 133)
        body(l.reason, 821, y, 15, muted, 'center', 135)
        body(l.hp + '%', 928, y, 16, white)
        label('−' + l.loss + ' ♥', 1001, y, 18, '#ff8974')
      }
      wrap(types[g.leaks.at(-1).id].tip, 800, 493, 454, 17, gold, 'center', 21)
    } else {
      label('No leaks yet', 800, 400, 24, lime)
      wrap(
        'Use the field guide to scout enemy abilities and plan for any of the 30 waves.',
        800,
        452,
        420,
        18,
        white,
        'center',
        23,
      )
    }
    if (!ended) button(684, 705, 232, 32, 'Music  ' + (ui.musicOff ? 'off' : 'on'), 'music', 'blue', 18)
    if (ui.modal === 'reset') {
      button(564, 568, 472, 56, 'Start over', 'reset', 'red', 25)
      button(564, 644, 472, 56, 'Cancel', 'menu')
    } else {
      button(564, 568, 472, 58, ended ? 'Play again' : 'Back to game', ended ? 'reset' : 'close', 'green', 27)
      button(564, 646, 223, 52, 'Field guide', 'guide')
      button(813, 646, 223, 52, ended ? 'Review map' : 'Restart', ended ? 'review' : 'confirm')
    }
  }
}

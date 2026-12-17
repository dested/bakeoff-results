// Static layers and miniature materials. All the artwork is drawn locally.
import { width as W, height as H, walls, outline } from './physics.mjs'
const tau = Math.PI * 2
let r
function resetRandom() {
  let s = 0x968e81fd
  r = () => {
    s ^= s << 13
    s ^= s >>> 17
    s ^= s << 5
    return (s >>> 0) / 4294967296
  }
}
function layer(w, h, scale) {
  const surface = document.createElement('canvas')
  surface.width = Math.round(w * scale)
  surface.height = Math.round(h * scale)
  const c = surface.getContext('2d')
  c.scale(surface.width / w, surface.height / h)
  return c
}
function stops(g, cols) {
  cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col))
  return g
}
function linear(c, x, y, x1, y1, ...cols) {
  return stops(c.createLinearGradient(x, y, x1, y1), cols)
}
function radial(c, x, y, radius, ...cols) {
  return stops(c.createRadialGradient(x, y, 0, x, y, radius), cols)
}
function ellipse(c, x, y, rx, ry, color, angle = 0) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, angle, 0, tau)
  c.fillStyle = color
  c.fill()
}
function dot(c, x, y, rx, color) {
  ellipse(c, x, y, rx, rx, color)
}
function line(c, x, y, dx, dy, w, color) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(x + dx, y + dy)
  c.lineWidth = w
  c.strokeStyle = color
  c.stroke()
}
function box(c, x, y, w, h, r, color) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = color
  c.fill()
}
function blur(c, x, y, width, color) {
  const scale = c.canvas.width / W
  c.shadowColor = color
  c.shadowBlur = width * scale
  c.shadowOffsetX = x * scale
  c.shadowOffsetY = y * scale
}
function grain(c, amount) {
  const w = c.canvas.width,
    h = c.canvas.height
  const img = c.getImageData(0, 0, w, h),
    p = img.data
  for (let j = 0; j < p.length; j += 4) {
    let v = (r() + r() + r() - 1.5) * amount
    p[j] += v
    p[j + 1] += v
    p[j + 2] += v
  }
  c.putImageData(img, 0, 0)
}
function patina(c, w, h) {
  for (let f of [128, 64, 32, 16, 8, 4, 2]) {
    const a = layer(Math.ceil(w / f), Math.ceil(h / f), 1)
    const buf = a.createImageData(a.canvas.width, a.canvas.height)
    for (let j = 0; j < buf.data.length; j += 4) {
      const v = r() * 255
      buf.data[j] = v
      buf.data[j + 1] = v * 0.98
      buf.data[j + 2] = v * 0.92
      buf.data[j + 3] = 255
    }
    a.putImageData(buf, 0, 0)
    c.globalAlpha = 0.033
    c.globalCompositeOperation = 'overlay'
    c.drawImage(a.canvas, 0, 0, w, h)
  }
  c.globalCompositeOperation = 'source-over'
  c.globalAlpha = 1
}
function grit(c, x, y, size, dark) {
  let a = r() * tau,
    w = size * (0.4 + r() * 0.6)
  ellipse(c, x + 0.55 * size, y + 0.65 * size, size * 1.3, w * 1.25, '#522d123b', a)
  ellipse(c, x, y, size, w, dark ? '#5d422a' : '#ad8a5f', a)
  ellipse(
    c,
    x - 0.19 * size,
    y - 0.32 * size,
    size * 0.86,
    w * 0.72,
    dark ? '#987659' : '#e6cda9',
    a,
  )
}
function nest(c) {
  c.save()
  c.translate(W - 49, H / 2)
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = ['#9e785280', '#9e785250', '#9e785232'][i]
    c.lineWidth = 0.9
    c.setLineDash([2, 4])
    c.beginPath()
    c.arc(0, 0, 65 + i * 25, 0, tau)
    c.stroke()
  }
  c.setLineDash([])
  dot(c, 0, 0, 65, radial(c, 0, 0, 65, '#704521cb', '#b07435af', '#c89d6380', '#cc985900'))
  for (let i = 0; i < 750; i++) {
    const a = tau * r(),
      d = 19 + r() ** 3 * 55 + r() * 10
    grit(
      c,
      d * Math.cos(a),
      d * Math.sin(a),
      (0.3 + r() ** 3 * 2.1) * Math.min(1, 29 / d),
      r() < 0.25,
    )
  }
  c.beginPath()
  for (let i = 0; i <= 64; i++) {
    const a = (tau * i) / 64,
      d = 21 + 1.6 * Math.sin(a * 3) + r() * 3
    c.lineTo(d * Math.cos(a), d * Math.sin(a))
  }
  c.closePath()
  c.strokeStyle = '#53331e'
  c.lineWidth = 2
  c.stroke()
  c.fillStyle = radial(c, -5, -6, 34, '#17120e', '#22170e', '#372415', '#916444')
  c.fill()
  for (let i = 0; i < 40; i++) {
    const a = tau * r(),
      d = 23 + r() * 4
    grit(c, d * Math.cos(a), d * Math.sin(a), 0.45 + r() ** 2 * 1.75, r() < 0.7)
  }
  c.restore()
}
function label(c) {
  c.save()
  c.textAlign = 'right'
  c.fillStyle = '#836b49'
  c.font = 'bold 11px Mono'
  c.letterSpacing = '1.5px'
  c.fillText('NEST', W - 142, H / 2 + 4)
  for (let j = 0; j < 2; j++) {
    const x = W - 138 + j * 6
    line(c, x, H / 2 - 4, 4, 4.3, 1.35, '#886e49')
    line(c, x, H / 2 + 4, -0.05 + 4, -4.3, 1.35, '#886e49')
  }
  c.restore()
}
function floor(c) {
  c.fillStyle = linear(c, 0, 0, 100, H, '#efe9dc', '#f5f0e4', '#ece4d4')
  c.fillRect(0, 0, W, H)
  patina(c, W, H)
  for (let i = 0; i < 4900; i++) {
    const x = r() * W,
      y = r() * H,
      d = 0.15 + r() ** 5 * 0.55
    ellipse(c, x, y, d, d * (0.3 + r()), r() > 0.5 ? '#4e382328' : '#fffaf2a0', tau * r())
  }
  for (let i = 0; i < 460; i++) {
    const x = r() * W,
      y = r() * H
    line(c, x, y, 7 * (0.5 - r()), 7 * (0.5 - r()), 0.3, r() > 0.5 ? '#5b48271c' : '#ffffff88')
  }
  for (let i = 0; i < 200; i++) {
    const x = r() * W,
      y = r() * H
    c.globalAlpha = 0.28 + r() * 0.6
    for (let j = 0; j < r() * 6; j++)
      grit(c, x + r() * 10, y + r() * 10, 0.15 + r() ** 2 * 1.0, r() < 0.2)
  }
  c.globalAlpha = 1
  // A light survey grid on the tray
  for (let i = -23; i <= 23; i++)
    for (let j = -9; j <= 9; j++) {
      const x = W / 2 + i * 25,
        y = H / 2 + j * 25
      if (i % 4 === 0 && j % 4 === 0) {
        line(c, x - 3, y, 6, 0, 0.65, '#92764f6e')
        line(c, x, y - 3, 0, 6, 0.65, '#92764f6e')
      } else dot(c, x, y, 0.68, '#705b3940')
    }
  for (let i = 0; i < 117; i++) {
    const x = 20 + i * 10,
      d = i % 10 ? (i % 5 ? 3 : 5) : 8
    line(c, x, 5, 0, d, 0.65, '#7d684988')
    line(c, x, H - 5, 0, -d, 0.65, '#7d684968')
  }
  nest(c)
  label(c)
  c.fillStyle = radial(c, W * 0.48, H * 0.28, W * 0.68, '#ffffff0f', '#ffffff00', '#9c754211')
  c.fillRect(0, 0, W, H)
  grain(c, 9)
}
function bolt(c, x, y, r, a) {
  c.save()
  c.translate(x, y)
  c.scale(r, r)
  dot(c, 0, 0, 1.22, linear(c, 0, -1, 0.2, 1, '#221909bf', '#8459405c', '#fffceabf'))
  dot(c, 0, 0, 1.02, '#554e42')
  dot(
    c,
    0,
    -0.04,
    0.94,
    linear(c, -0.45, -1, 0.54, 1, '#f8f6e6', '#b5b1a4', '#7e796f', '#ccc7b9', '#797065'),
  )
  dot(c, -0.03, -0.1, 0.8, linear(c, 0.3, -0.77, -0.35, 0.85, '#c4bfb5', '#e4e3d8', '#9c978b'))
  c.rotate(a)
  c.lineCap = 'round'
  line(c, -0.76, 0, 0.76 * 2, 0, 0.26, '#403c37')
  line(c, -0.68, 0.155, 1.36, 0, 0.053, '#f5f1e8')
  c.restore()
}
function wallArt(c) {
  for (let i = 0; i < 4; i++) {
    const [x, y, x1, y1] = walls[i],
      w = x1 - x,
      h = y1 - y
    const bottom = i % 2
    // Separately cast long and contact shadows.
    c.save()
    blur(c, 7, 10, 11, '#4c331a49')
    box(c, x, y, w, h, 2, '#867c68')
    blur(c, 2, 3, 3, '#482b1969')
    box(c, x, y, w, h, 2, '#867c68')
    c.restore()
    box(c, x, y, w, h, 1.7, linear(c, x, y, x1, y, '#b2a896', '#827761', '#6d624e'))
    const l = x - 0.8,
      t = y - 3
    box(
      c,
      l,
      t,
      w,
      h,
      1.7,
      linear(c, l, t, x1, t, '#f3ecdb', '#d2c8b6', '#cfc4b0', '#c4b8a2', '#a69a83'),
    )
    box(
      c,
      l + 1.2,
      t + 0.8,
      w - 2.8,
      h - 2.3,
      1,
      linear(c, l, t, x1, t, '#ded7c8', '#ded6c6', '#dbd2be'),
    )
    line(c, l + 0.9, t + 1, 0, h - 2, 0.8, '#fffef4cd')
    line(c, l + 1, t + 1, w - 2, 0, 0.8, '#fffef6')
    for (let j = 0; j < 1250; j++) {
      const d = 0.06 + r() ** 6 * 0.55
      dot(
        c,
        l + 1.1 + r() * (w - 3),
        t + 1 + r() * (h - 2),
        d,
        r() > 0.5 ? '#745c412b' : '#ffffef77',
      )
    }
    const mid = l + w / 2
    bolt(c, mid, bottom ? t + h - 23 : t + 25, 4.5, r() * tau)
    bolt(c, mid, bottom ? t + 42 : t + h - 42, 4.5, r() * tau)
    const marker = bottom ? t + 7 : t + h - 7
    for (let j = 0; j < 4; j++) line(c, l + 4.5 + j * 4.8, marker + 2.5, 3.65, -5, 2.15, '#776e60')
    if (!bottom) {
      c.textAlign = 'center'
      c.font = 'bold 12px Mono'
      c.fillStyle = '#575248'
      c.fillText(i === 0 ? '01' : '02', mid, t + h - 16)
    }
  }
  // Top-down occlusion under the lip of the tray.
  for (const [x, y, dx, dy] of [
    [0, 0, 0, 24],
    [0, 0, 16, 0],
    [W, 0, -12, 0],
    [0, H, 0, -12],
  ]) {
    c.fillStyle = linear(
      c,
      x,
      y,
      x + dx,
      y + dy,
      '#462e1650',
      '#46331b1c',
      '#46331b09',
      '#46331b00',
    )
    c.fillRect(0, 0, W, H)
  }
  grain(c, 9)
}
const silhouette = new Path2D('M' + outline.map((p) => p.join(',')).join('L') + 'Z')
function cargo(c) {
  c.translate(160, 160)
  c.lineJoin = 'round'
  c.save()
  c.clip(silhouette)
  c.fillStyle = linear(c, -125, -104, 26, 120, '#ffc43c', '#ffb215', '#f9a106')
  c.fillRect(-160, -160, 320, 320)
  c.strokeStyle = '#813608be'
  c.lineWidth = 3
  c.stroke(silhouette)
  c.strokeStyle = '#ffc840'
  c.lineWidth = 1
  c.stroke(silhouette)
  for (let j = 0; j < 3900; j++) {
    const d = r() ** 3
    const x = -145 + r() * 210,
      y = -125 + r() * 250
    ellipse(
      c,
      x,
      y,
      0.15 + d * 0.35,
      0.11 + d * 0.24,
      r() > 0.6 ? '#a6631644' : '#fff8cd4f',
      r() * tau,
    )
  }
  for (let i = 0; i < 240; i++) {
    const x = -145 + r() * 210,
      y = -125 + r() * 250
    line(c, x, y, r() * 8 - 4, r() * 9 - 4, 0.26, r() > 0.5 ? '#fff7b944' : '#a457141d')
  }
  // Tiny nicks in the paint
  for (let i = 0; i < 8; i++) {
    const [x, y] = outline[i],
      [xx, yy] = outline[(i + 1) % 8]
    for (let j = 0; j < 30; j++) {
      const t = r()
      dot(c, x + (xx - x) * t, y + (yy - y) * t, r() * 1.8, r() > 0.7 ? '#8f4d1899' : '#ffefbacc')
    }
  }
  c.restore()
  grain(c, 9)
}
export function materials(scale) {
  resetRandom()
  const base = layer(W, H, scale),
    wall = layer(W, H, scale)
  floor(base)
  wallArt(wall)
  const load = layer(320, 320, Math.max(2, scale)),
    shade = layer(320, 320, scale)
  cargo(load)
  shade.translate(160, 160)
  shade.shadowBlur = 7 * scale
  shade.shadowColor = '#562b00aa'
  shade.fill(silhouette)
  return { base: base.canvas, wall: wall.canvas, load: load.canvas, shade: shade.canvas }
}
function atLoad(c, B, dx = 0, dy = 0) {
  c.save()
  c.translate(B.x + dx, B.y + dy)
  c.rotate(B.a)
}
export function drawLoad(c, B, art) {
  atLoad(c, B, 3, 5)
  c.globalAlpha = 0.36
  c.drawImage(art.shade, -160, -160, 320, 320)
  c.restore()
  for (let j = 0; j < 5; j++) {
    atLoad(c, B, -j * 0.19, -j * 0.62)
    c.fillStyle = ['#743704', '#914206', '#af5402', '#bb6001', '#c87703'][j]
    c.fill(silhouette)
    c.restore()
  }
  atLoad(c, B, -0.95, -3.1)
  c.drawImage(art.load, -160, -160, 320, 320)
  // Light direction stays fixed in world space.
  c.save()
  c.clip(silhouette)
  for (let j = 0; j < 8; j++) {
    const [x, y] = outline[j],
      [x1, y1] = outline[(j + 1) % 8]
    const dx = x1 - x,
      dy = y1 - y
    const lum = (B.c * dx - B.s * dy - 0.76 * (B.c * dy + B.s * dx)) / Math.hypot(dx, dy)
    c.globalAlpha = Math.abs(lum) * 0.68
    line(c, x, y, dx, dy, 3.6, lum > 0 ? '#ffffcd' : '#a35900')
  }
  c.restore()
  const x = outline[2][0] + 23
  for (const [u, v, a] of [
    [outline[0][0] + 16, 0, -0.7],
    [x, -106, 1.2],
    [x, 106, -0.45],
  ]) {
    c.save()
    c.translate(u, v)
    c.rotate(-B.a)
    bolt(c, 0, 0, 3.15, a + B.a)
    c.restore()
  }
  c.restore()
}

function insect(c, phase) {
  c.translate(14, 14)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  // Six articulated legs in alternating tripods.
  for (let s of [-1, 1])
    for (let i = -1; i <= 1; i++) {
      const q = phase + ((s === 1) !== (i === 0) ? Math.PI : 0)
      const swing = Math.cos(q)
      const reach = 1 - 0.18 * Math.max(0, Math.sin(q))
      const x = i * 1.25 + 0.45
      const u = 2.8 * i + 0.28 + swing * 0.93,
        v = s * (2.4 + 0.6 * (1 - Math.abs(i)))
      const a = 5 * i + 0.4 + swing * 1.68,
        b = s * reach * (6.6 - i * 0.7 - Math.abs(i) * 1.2)
      line(c, x, 0, u - x, v, 1.02, '#211309')
      line(c, u, v, a - u, b - v, 0.69, '#29180e')
      line(c, a, b, i * 1.25 + swing * 0.65, s * 0.7, 0.51, '#2f1f12')
    }
  // Antennae and jaws
  for (let s of [-1, 1]) {
    const d = s * (2.58 + 0.52 * Math.cos(phase + s * 0.8))
    line(c, 5.6, s * 0.85, 2, d, 0.58, '#331700')
    line(c, 7.6, d + s * 0.85, 3.35, -s * (0.36 + Math.sin(phase * 0.5 + s) * 1.2), 0.47, '#3b1a09')
    line(c, 6.64, s, 1.76, -s * 0.64, 0.9, '#211305')
  }
  line(c, -5, 0, 10, 0, 1.55, '#1d0b02')
  dot(c, -2.1, 0, 1.14, '#221408')
  ellipse(
    c,
    -5.44,
    0,
    3.52,
    2.48,
    radial(c, -6.5, -1.1, 3.8, '#503624', '#23160e', '#170e0a', '#130b07'),
    0.02 * Math.sin(phase),
  )
  ellipse(c, -6.72, -1.27, 1.04, 0.45, '#b495796b', -0.38)
  for (let i = 0; i < 2; i++) {
    c.beginPath()
    c.moveTo(-6 + i * 1.3, -2.1)
    c.quadraticCurveTo(-4.9 + i * 1.3, 0, -6 + i * 1.3, 2.1)
    c.lineWidth = 0.31
    c.strokeStyle = '#bd8f624d'
    c.stroke()
  }
  ellipse(c, 0.68, 0, 2.45, 1.63, radial(c, -0.05, -0.78, 2.38, '#794329', '#371b0e', '#1c0f0a'))
  ellipse(c, 5.13, 0, 2.38, 2.22, radial(c, 4.6, -1, 2.7, '#5b3928', '#29160b', '#190d04'))
  for (let i of [-1, 1]) dot(c, 5.6, i * 1.84, 0.63, '#150d09')
}
export function antSprites() {
  return Array.from({ length: 24 }, (_, i) => {
    const c = layer(28, 28, 4)
    insect(c, (i * tau) / 24)
    return c.canvas
  })
}
export function insects(c, colony, sprites) {
  const time = colony.time
  for (const a of colony.ants) {
    const g = a.g
    let x = a.x,
      y = a.y
    const wiggle = time * (4 + 3 * a.mind.strength) + a.phase
    let theta
    if (g) {
      // The head is clamped. The abdomen swings as the feet reposition.
      const turn =
        0.27 * (g.ox * a.mind.dy - g.oy * a.mind.dx) +
        0.13 * Math.sin(wiggle) +
        0.056 * Math.sin(wiggle * 2.3)
      theta = Math.atan2(-g.oy, -g.ox) + turn
      const d = 7.18 + 0.46 * Math.sin(wiggle)
      x = g.x - Math.cos(theta) * d
      y = g.y - Math.sin(theta) * d
    } else theta = a.mind.walk
    const scale = 0.83 + a.mind.strength * 0.15
    const f = time * (g ? 3.1 * a.mind.strength : 7.5) + a.phase
    const index = Math.floor((f % 1) * 24)
    c.save()
    c.translate(x + 1, y + 1.45)
    c.rotate(theta)
    ellipse(c, -0.6, 0, 7.6, 2.32, '#4f2d132b')
    ellipse(c, -5.4, 0, 3.63, 2.56, '#4f2d1316')
    c.restore()
    c.save()
    c.translate(x, y)
    c.rotate(theta)
    c.scale(scale, scale)
    c.drawImage(sprites[index], -14, -14, 28, 28)
    c.restore()
  }
}
export function vectors(c, colony, hover) {
  let subject,
    nearest = 12 * 12
  if (hover) {
    for (const a of colony.ants) {
      const d = (hover.x - a.x) ** 2 + (hover.y - a.y) ** 2
      if (d < nearest) {
        nearest = d
        subject = a
      }
    }
  }
  c.lineJoin = 'round'
  c.lineCap = 'round'
  const order = subject ? [...colony.ants.filter((a) => a !== subject), subject] : colony.ants
  for (const a of order) {
    const g = a.g
    const angle = g ? Math.atan2(a.mind.fy, a.mind.fx) : a.mind.walk
    const length = g ? 10 + Math.hypot(a.mind.fx, a.mind.fy) * 0.23 : 16
    c.save()
    c.translate(a.x, a.y)
    if (subject && subject !== a) c.globalAlpha = 0.13
    if (subject === a) {
      c.strokeStyle = '#fffef6'
      c.lineWidth = 1.7
      c.beginPath()
      c.arc(0, 0, 10, 0, tau)
      c.stroke()
      c.scale(1.32, 1.32)
    }
    c.rotate(angle)
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(length, 0)
    c.moveTo(length - 4, -3)
    c.lineTo(length, 0)
    c.lineTo(length - 4, 3)
    const color = g ? '#007f79' : '#d33f24'
    c.strokeStyle = '#fffdf2df'
    c.lineWidth = 3
    c.stroke()
    c.strokeStyle = color
    c.lineWidth = 1.65
    c.stroke()
    dot(c, 0, 0, 2.75, '#fffdf1')
    dot(c, 0, 0, 2.05, color)
    c.restore()
  }
}

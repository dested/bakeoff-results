import { T, group, plane, box, mesh, cyl, rod, egg, ring, bake, flat, painted, texture, glowMap } from './geo.js'
import { word, poly, disc, grad, bolt, logo } from './type.js'
import { rng, goal } from './game.js'
const pi = Math.PI,
  N = '#161132',
  cyan = '#23f6ee',
  pink = '#ff395e',
  white = '#fff9df'
function floor(g, w, h) {
  const rand = rng('maple')
  g.scale(w / 28, h / 16)
  g.translate(14, 8)
  g.fillStyle = grad(g, -8, 16, '#452354', '#231335', '#211944')
  g.fillRect(-14, -8, 28, 16)
  for (let i = -60; i < 60; i++) {
    const x = i * 0.38
    poly(g, '#8f5db529', x - 2, -8, x - 1.8, -8, x + 2, 8, x + 1.8, 8)
  }
  g.save()
  g.beginPath()
  g.rect(-12, -6.5, 24, 13)
  g.clip()
  g.fillStyle = grad(g, -6.5, 13, '#e99759', '#ffbf75', '#f3a264')
  g.fillRect(-12, -6.5, 24, 13)
  for (let z = -6.5; z < 6.5; z += 0.215) {
    for (let x = -15 - rand() * 3; x < 12; ) {
      const dx = 1.8 + rand() * 2.5
      g.fillStyle =
        rand() > 0.45 ? 'rgba(255,246,174,' + rand() * 0.22 + ')' : 'rgba(147,43,27,' + rand() * 0.18 + ')'
      g.fillRect(x, z, dx, 0.215)
      g.strokeStyle = '#813a2938'
      g.lineWidth = 0.007
      g.strokeRect(x, z, dx, 0.215)
      for (let i = 0; i < 14; i++) {
        let y = z + rand() * 0.21
        g.fillStyle = rand() > 0.45 ? '#fff2c126' : '#9846231a'
        g.fillRect(x + rand() * dx * 0.6, y, rand() * dx * 0.4, rand() * 0.009)
      }
      x += dx
    }
  }
  for (let t of [-1, 1]) {
    g.save()
    g.scale(-t, 1)
    const c = t < 0 ? '#00bfc6' : '#fc3650',
      light = t < 0 ? cyan : '#ffad33'
    // A big screen-print under the lacquer
    for (let j = 0; j < 2; j++) {
      g.save()
      g.scale(1, j ? 1 : -1)
      poly(
        g,
        '#e34a3733',
        -12,
        2.45,
        -6,
        2.45,
        -10,
        2.88,
        -5.48,
        3.28,
        -10.32,
        3.62,
        -6.41,
        4.28,
        -10,
        4.29,
        -4.4,
        6.5,
        -12,
        6.5,
      )
      for (let i = 0; i < 12; i++)
        poly(g, '#fff2926e', -11.5 + i * 0.54, 6.5, -11.21 + i * 0.54, 6.5, -12, 5.4 + i * 0.012)
      g.restore()
    }
    g.fillStyle = c + 'f5'
    g.fillRect(-12, -2.32, 5.8, 4.64)
    g.fillStyle = N + 'da'
    g.fillRect(-12, -1.86, 5.8, 3.72)
    for (let i = 0; i < 8; i++) {
      const x = -12 + i * 0.57
      poly(g, c + '48', x, -1.8, x + 0.28, -1.8, x + 1.38, 1.8, x + 1.1, 1.8)
    }
    for (let i = -1; i <= 1; i += 2)
      for (let j = 0; j < 4; j++) {
        g.fillStyle = N
        g.fillRect(-10.76 + j * 0.94, 2.32 * i, 0.115, 0.22 * i)
      }
    disc(g, -6.2, 0, 1.86, c)
    disc(g, -6.2, 0, 1.72, N + 'd7')
    bolt(g, -6.2, 0, 2.1, light)
    g.strokeStyle = white
    g.lineWidth = 0.055
    g.strokeRect(-12, -2.32, 5.8, 4.64)
    function arc(x, r, a, b) {
      g.beginPath()
      g.arc(x, 0, r, a, b)
      g.stroke()
    }
    arc(-6.2, 1.86, -pi / 2, pi / 2)
    g.setLineDash([0.26, 0.18])
    arc(-6.2, 1.86, pi / 2, pi * 1.5)
    g.setLineDash([])
    arc(-10, 1.24, -pi / 2, pi / 2)
    const a = Math.asin(5.85 / 6.35)
    function line() {
      g.beginPath()
      g.moveTo(-12, -5.85)
      g.arc(-10, 0, 6.35, -a, a)
      g.lineTo(-12, 5.85)
      g.stroke()
    }
    g.strokeStyle = '#62213a96'
    g.lineWidth = 0.134
    line()
    g.strokeStyle = white
    g.lineWidth = 0.078
    line()
    g.restore()
  }
  g.fillStyle = '#fff9dd'
  g.fillRect(-0.032, -6.5, 0.064, 13)
  g.restore()
  g.lineWidth = 0.088
  g.strokeStyle = white
  g.strokeRect(-12, -6.5, 24, 13)
  for (let i of [-1, 1]) {
    g.save()
    g.translate(12.65 * i, 0)
    g.rotate((-pi / 2) * i)
    word(g, 'PIER 09', 0, 0, 0.64, white, 0.18, 0, N, 10, 2.5)
    for (let s of [-1, 1])
      for (let j = 0; j < 5; j++) {
        let x = (3.4 + j * 0.59) * s
        poly(g, i < 0 ? cyan : pink, x, -0.39, x + 0.32, -0.39, x + 0.14, 0.39, x - 0.18, 0.39)
      }
    g.restore()
    for (let z of [-7, 7]) {
      for (let j = 0; j < 14; j++) {
        let x = i * (11.7 - j * 0.47)
        poly(
          g,
          j % 5 ? (i < 0 ? cyan : pink) : white,
          x,
          z - 0.2,
          x + 0.24,
          z - 0.2,
          x + 0.02,
          z + 0.2,
          x - 0.22,
          z + 0.2,
        )
      }
    }
  }
  word(g, 'SUNSET CIRCUIT', 0, 7.08, 0.53, white, 0.13, 0, N, 10, 2.6)
  word(g, 'SUNSET CIRCUIT', 0, -7, 0.43, white, 0.13, 0, N, 10, 2.6)
  // Centre seal
  disc(g, 0, 0, 2.64, N)
  disc(g, 0, 0, 2.53, white)
  disc(g, 0, 0, 2.46, N)
  disc(g, 0, 0, 2.28, grad(g, -2.3, 4.6, '#ffea45', '#ff522e', '#ff0d80', '#683adc'))
  for (let i = 0; i < 7; i++) {
    let y = i * 0.263 + 0.31
    g.fillStyle = N
    g.fillRect(-Math.sqrt(5.3 - y * y), y, 2 * Math.sqrt(5.3 - y * y), 0.04 + i * 0.026)
  }
  g.save()
  g.scale(1, 1.22)
  g.rotate(-0.081)
  logo(g, 0.22, -0.03, 8.6)
  g.restore()
  // Long streaks of the floodlights in the varnish
  g.globalCompositeOperation = 'screen'
  for (let x of [-10, -4, 4, 10]) {
    for (let j = 0; j < 26; j++) {
      const u = x + (rand() - 0.5) * 2
      g.fillStyle = grad(g, -6.5, rand() * 7 + 1, '#fff7972c', '#ffefd100')
      g.fillRect(u, -6.5, 0.02 + rand() * 0.29, 10)
    }
  }
}
function skyline(g, w, h) {
  const rand = rng(433)
  g.scale(w / 4096, h / 1024)
  g.fillStyle = grad(g, 0, 1024, '#351579', '#8c42c4', '#ff5886', '#ff9d55', '#ffd470')
  g.fillRect(0, 0, 4096, 1024)
  const glow = g.createRadialGradient(1760, 655, 60, 1760, 655, 740)
  glow.addColorStop(0, '#fff38c')
  glow.addColorStop(0.45, '#ff6f4966')
  glow.addColorStop(1, '#ff793700')
  g.fillStyle = glow
  g.fillRect(0, 0, 4096, 1024)
  for (let i = 0; i < 126; i++) {
    let x = rand() * 4096,
      y = rand() * 700,
      l = rand() * 290
    poly(
      g,
      rand() > 0.5 ? '#ffbf7870' : '#e733723e',
      x,
      y,
      x + l,
      y - 9,
      x + l * 0.74,
      y + rand() * 17,
      x - 50,
      y + 1,
    )
  }
  g.save()
  g.beginPath()
  g.arc(1760, 645, 164, 0, 7)
  g.clip()
  g.fillStyle = grad(g, 480, 330, '#ffffdb', '#ffed60', '#ff762d')
  g.fillRect(1500, 440, 550, 410)
  for (let i = 0; i < 8; i++) {
    g.fillStyle = '#ff7b56'
    g.fillRect(1500, 610 + i * 23, 500, 1 + i * 2)
  }
  g.restore()
  for (let layer = 0; layer < 3; layer++) {
    for (let x = -90; x < 4096; ) {
      const width = 30 + rand() * 100,
        y =
          642 +
          layer * 90 +
          rand() * 190 -
          (rand() < 0.23 ? rand() * 310 : 0) +
          (Math.abs(x - 1760) < 305 ? 108 : 0)
      const c = ['#bc4281', '#702882', '#291649'][layer]
      g.fillStyle = c
      g.fillRect(x, y, width, 460)
      g.fillRect(x + width * 0.14, y - 16, width * 0.58, 25)
      if (rand() > 0.57) {
        g.fillRect(x + width * 0.4, y - 74, 3, 78)
        disc(g, x + width * 0.4, y - 75, 4, '#ff4746')
      }
      g.fillStyle = layer === 2 ? '#1a1736' : '#963068'
      g.fillRect(x, y, width * 0.23, 480)
      g.fillStyle = layer === 2 ? cyan : '#ff915d'
      g.fillRect(x + width - 3, y, 3, 200)
      for (let v = y + 9; v < 1024; v += 15)
        for (let u = x + width * 0.25 + 5; u < x + width - 6; u += 12) {
          g.fillStyle = rand() > 0.17 ? '#ffb563' : '#62f9ff'
          if (rand() > 0.71) g.fillRect(u, v, 6, 6)
        }
      x += width + rand() * 9
    }
  }
}
function palm(g, x, y, s) {
  g.save()
  g.translate(x, y)
  g.scale(s, s)
  const c = '#191139'
  poly(g, c, -9, 0, 10, 0, -8, -152, -2, -258, -11, -258, -23, -154)
  g.translate(-6, -252)
  for (let i = 0; i < 10; i++) {
    g.save()
    g.scale(i % 2 ? -1 : 1, 1)
    g.rotate(-1.28 + Math.floor(i / 2) * 0.52 + 0.065 * (i % 2))
    for (let j = 0; j < 21; j++) {
      const x = j * 6,
        y = 0.006 * (x - 42) ** 2 - 11,
        h = 8 + Math.sin((j / 21) * Math.PI) * 19
      poly(g, c, x, y, x + 8, y + 0.3, x + 22, y + h, x + 3, y + h * 0.42)
    }
    g.restore()
  }
  g.restore()
}
function hoop(scene, side) {
  const root = group(scene, 10 * side, 0, 0)
  root.rotation.y = (-side * pi) / 2
  const frame = group(root)
  const dark = '#171534',
    lit = flat(side < 0 ? cyan : pink)
  box(frame, dark, 0, 0.27, -3.39, 1.9, 0.54, 2.4)
  box(frame, dark, 0, 2, -3.36, 0.58, 4, 0.62)
  box(frame, '#403082', 0, 1.21, -3.03, 1.03, 2.42, 0.62)
  box(frame, lit, 0, 2.48, -3.02, 1.05, 0.09, 0.59)
  for (let i = 0; i < 3; i++) box(frame, lit, 0, 0.4 + i * 0.3, -2.7, 0.8, 0.066, 0.05)
  for (const k of [-1, 1]) {
    rod(frame, dark, 0.19 * k, 2.14, -3.35, 0.51 * k, 3.68, -0.61, 0.105)
    rod(frame, dark, 0.19 * k, 3.95, -3.35, 0.87 * k, 4.23, -0.61, 0.077)
    rod(frame, lit, 0.2 * k, 3.95, -3.33, 0.91 * k, 4.27, -0.61, 0.03)
  }
  box(frame, dark, 0, 4.3, -0.64, 0.91, 1.5, 0.12)
  const board = group(frame, 0, 3.88, -0.58)
  box(
    board,
    new T.MeshPhongMaterial({ color: '#85dffb', transparent: true, opacity: 0.31, depthWrite: false }),
    0,
    0,
    0,
    2.55,
    1.68,
    0.07,
  )
  for (let k of [-1, 1]) {
    box(board, dark, k * 1.29, 0, 0, 0.098, 1.8, 0.15)
    box(board, dark, 0, k * 0.86, 0, 2.65, 0.104, 0.15)
    box(board, lit, k * 1.285, 0, 0.078, 0.044, 1.76, 0.017)
    box(board, lit, 0, k * 0.859, 0.078, 2.62, 0.044, 0.017)
    box(board, flat(white), k * 0.46, -0.215, 0.091, 0.052, 0.71, 0.014)
    box(board, flat(white), 0, -0.215 + k * 0.35, 0.091, 0.97, 0.053, 0.014)
  }
  box(board, dark, 0, -0.82, 0, 2.71, 0.2, 0.23)
  box(board, lit, 0, -0.82, 0.12, 2.6, 0.038, 0.035)
  box(frame, dark, 0, 5.13, -0.58, 1.3, 0.78, 0.18)
  const screen = painted(192, 96, () => {})
  plane(root, screen, 0, 5.13, -0.481, 1.22, 0.65)
  bake(frame)
  let back = group(root, 0, goal, 0)
  box(back, '#dd1922', 0, -0.035, -0.445, 0.4, 0.124, 0.19)
  ring(back, flat('#f52c16'), 0, 0, 0, 0.427, 0.046)
  ring(back, flat('#ff9a21'), 0, 0.031, 0, 0.427, 0.018)
  const net = group(back)
  for (let k = 0; k < 12; k++) {
    for (let s of [-1, 1]) {
      const path = [0.414, 0.328, 0.254, 0.231, 0.245]
      for (let i = 0; i < 4; i++) {
        let a = ((k + s * i * 0.5) * pi) / 6,
          b = a + (s * pi) / 12
        rod(
          net,
          flat('#fffbee'),
          path[i] * Math.sin(a),
          -0.185 * i,
          path[i] * Math.cos(a),
          path[i + 1] * Math.sin(b),
          -0.185 * (i + 1),
          path[i + 1] * Math.cos(b),
          0.012,
          0.012,
          4,
        )
      }
    }
  }
  ring(net, flat('#fff'), 0, -0.74, 0, 0.245, 0.014)
  bake(net)
  bake(back)
  let last = ''
  return (shot, heat) => {
    back.rotation.x = heat * 0.18
    net.scale.y = 1 + heat * 0.42
    net.scale.x = net.scale.z = 1 + heat * 0.28
    let txt = String(Math.max(0, Math.ceil(shot))).padStart(2, '0')
    if (last === txt) return
    last = txt
    const g = screen.map.image.getContext('2d')
    g.fillStyle = '#090820'
    g.fillRect(0, 0, 192, 96)
    word(g, txt, 96, 48, 76, '#ff4f29', 0)
    screen.map.needsUpdate = true
  }
}
function crowd(scene, spots) {
  const rand = rng(882),
    colors = ['#613ba5', '#bd456e', '#ff744f', '#ffbe49', '#1ac7cd', '#2057a0', '#fff1ec', '#605bd3', '#432452']
  const fans = new T.InstancedMesh(new T.SphereGeometry(1, 7, 5), new T.MeshLambertMaterial(), spots.length * 6)
  scene.add(fans)
  let i = 0
  const tmp = new T.Object3D(),
    color = new T.Color()
  for (let [x, y, z, ry] of spots) {
    const shirt = colors[Math.floor(rand() * colors.length)],
      skin = ['#945053', '#763c33', '#cf785b', '#ffb182'][Math.floor(rand() * 4)]
    const a = Math.cos(ry),
      b = Math.sin(ry),
      tall = 0.88 + rand() * 0.29
    function blob(c, dx, h, d, w, l, r, angle = 0) {
      tmp.position.set(x + a * dx + b * d, y + h * tall, z - b * dx + a * d)
      tmp.scale.set(w, l * tall, r)
      tmp.rotation.set(0, ry, angle, 'YXZ')
      tmp.updateMatrix()
      fans.setMatrixAt(i, tmp.matrix)
      fans.setColorAt(i++, color.set(c).multiplyScalar(0.412))
    }
    blob(shirt, 0, 0.52, 0, 0.265, 0.39, 0.185)
    blob(skin, 0, 1, 0.04, 0.176, 0.204, 0.178)
    blob(rand() < 0.2 ? shirt : '#25152d', 0, 1.12, 0.026, 0.182, 0.13, 0.182)
    blob('#1a1432', 0, 0.24, 0.095, 0.233, 0.192, 0.24)
    const up = rand() > 0.72
    for (let k of [-1, 1])
      blob(
        skin,
        k * (up ? 0.36 : 0.251),
        up ? 1.01 : 0.575,
        up ? 0.083 : 0.135,
        0.075,
        up ? 0.361 : 0.254,
        0.085,
        k * (up ? -0.355 : 0.14),
      )
  }
  fans.material.onBeforeCompile = (s) => {
    s.uniforms.t = { value: 0 }
    s.uniforms.cheer = { value: 0 }
    fans.userData.shader = s
    s.vertexShader =
      'uniform float t, cheer;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
    vec4 mvPosition=instanceMatrix*vec4(transformed,1.);
    float id=floor(float(gl_InstanceID)/6.);
    float bob=sin(t*(5.+mod(id,4.))+id*38.93);
    mvPosition.y+=.055*bob+cheer*(.25+.25*bob);
    mvPosition.x+=.057*sin(t*2.4+id);
    mvPosition=modelViewMatrix*mvPosition;
    gl_Position=projectionMatrix*mvPosition;`,
      )
  }
  return (t, cheer) => {
    const u = fans.userData.shader?.uniforms
    if (u) {
      u.t.value = t
      u.cheer.value = cheer
    }
  }
}
export function arena(scene) {
  const rand = rng(13)
  scene.background = new T.Color('#381771')
  scene.fog = new T.FogExp2('#8e407f', 0.009)
  const ground = plane(scene, painted(4096, 2304, floor, false, { fog: false }), 0, 0, 0, 28, 16)
  ground.rotation.x = -pi / 2
  // Receive only the shadow alpha so the painted colors stay bright.
  const shade = plane(
    scene,
    new T.ShadowMaterial({ opacity: 0.28, color: 0x23072f, depthWrite: false }),
    0,
    0.006,
    0,
    28,
    16,
  )
  shade.rotation.x = -pi / 2
  shade.receiveShadow = true
  const amb = new T.HemisphereLight('#fff6eb', '#e6b2ff', 1.68)
  scene.add(amb)
  const key = new T.DirectionalLight('#fff4e0', 2.05)
  key.position.set(-4, 13, 6)
  scene.add(key)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 13, bottom: -13, near: 0.1, far: 34 })
  key.shadow.normalBias = 0.012
  key.shadow.bias = -0.0003
  key.shadow.radius = 2
  const rim = new T.DirectionalLight('#ffa3bd', 2.18)
  rim.position.set(3, 4, -9)
  scene.add(rim)
  const sky = painted(4096, 1024, skyline, false, { fog: false })
  const leaves = painted(
    4096,
    1024,
    (g, w, h) => {
      for (let i = 0; i < 11; i++) palm(g, i * 394 + rand() * 127, h, 0.92 + rand() * 1.35)
    },
    false,
    { alphaTest: 0.55 },
  )
  const spots = [],
    frame = group(scene),
    glow = glowMap()
  const boards = [cyan, pink, '#ffdd33'].map((c, i) =>
    painted(1024, 128, (g, w, h) => {
      g.fillStyle = N
      g.fillRect(0, 0, w, h)
      for (let k of [-1, 1]) {
        g.save()
        g.translate(w * 0.5, 64)
        g.scale(k, 1)
        for (let j = 0; j < 4; j++) {
          let x = j * 41 + 337
          poly(g, c, x, -48, x + 25, -48, x + 1, 0, x + 25, 48, x, 48, x - 24, 0)
        }
        g.restore()
      }
      word(g, ['RIM RIOT', 'SUNSET CIRCUIT', 'PIER 09'][i], 512, 64, 77, c, 0.21, 0, N, 563, 1.45)
      g.fillStyle = '#0003'
      for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2)
    }),
  )
  for (let k = 0; k < 4; k++) {
    let side = group(frame)
    side.rotation.y = (k * pi) / 2
    plane(side, sky, 0, 8.52, -52, 111, 27.75)
    plane(side, leaves, 0, 6.9, -26, 66, 16.5)
    const base = k % 2 ? 15.6 : 8.25
    const len = k % 2 ? 16 : 31
    for (let j = 0; j < 5; j++) {
      const y = j * 0.49,
        z = -base - 1.29 - j * 0.86
      box(side, '#211638', 0, y - 0.18, z, len + j * 1.1, 0.45, 0.95)
      for (let i = 0; i < len + j * 1.1 - 0.6; i += 0.69) {
        if (rand() < 0.09) continue
        let v = new T.Vector3(i - (len + j * 1.1) / 2 + 0.52 + rand() * 0.12, y, z + rand() * 0.18)
        v.applyAxisAngle(new T.Vector3(0, 1, 0), (k * pi) / 2)
        spots.push([v.x, v.y, v.z, (k * pi) / 2])
      }
    }
    box(side, '#171331', 0, 0.46, -base - 0.28, len, 0.96, 0.46)
    box(side, flat('#872c90'), 0, 0.07, -base, len, 0.104, 0.064)
    box(side, flat('#ff886e'), 0, 0.96, -base, len, 0.038, 0.061)
    let count = k % 2 ? 3 : 5
    for (let i = 0; i < count; i++)
      plane(
        side,
        boards[[0, 2, 1, 2, 0][i]],
        ((i - (count - 1) * 0.5) * len) / count,
        0.515,
        -base,
        len / count - 0.14,
        0.77,
      )
    for (let s of [-1, 1]) {
      let x = s * (k % 2 ? 7 : 11.4)
      const lamp = group(side, x, 0, -base - 5.4)
      lamp.rotation.y = -s * 0.23
      for (let l of [-1, 1]) {
        box(lamp, N, l * 0.292, 3.34, 0, 0.09, 6.68, 0.09)
        for (let j = 2; j < 8; j++) rod(lamp, N, l * 0.28, 0.78 * j, 0, -l * 0.28, 0.78 * (j + 1), 0, 0.045)
      }
      box(lamp, N, 0, 6.85, 0, 3.2, 1.42, 0.24)
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 3; j++)
          box(lamp, flat('#fffacd'), (i - 2.5) * 0.51, 6.85 + (j - 1) * 0.43, 0.13, 0.396, 0.337, 0.12)
      let flare = new T.Sprite(
        new T.SpriteMaterial({ map: glow, color: '#ffbf80', blending: T.AdditiveBlending, depthWrite: false }),
      )
      flare.scale.set(8, 6, 1)
      flare.position.set(0, 6.86, 0.24)
      lamp.add(flare)
    }
  }
  box(frame, N, 0, -0.28, 0, 64, 0.55, 64)
  // Near stand is hidden in the broadcast angle.
  const near = frame.children[2]
  scene.add(near)
  near.rotation.y = pi
  bake(frame)
  bake(near)
  const cheer = crowd(
    scene,
    spots.filter((s) => s[2] < 8),
  )
  const nearFans = group(scene),
    cheerNear = crowd(
      nearFans,
      spots.filter((s) => s[2] >= 8),
    )
  const hoops = [hoop(scene, -1), hoop(scene, 1)]
  return (t, cam, level, shot, pulse) => {
    near.visible = cam.position.z < 8 && cam.position.y < 7
    nearFans.visible = near.visible
    if (near.visible) cheerNear(t, level)
    cheer(t, level)
    hoops[0](shot, pulse[0])
    hoops[1](shot, pulse[1])
  }
}

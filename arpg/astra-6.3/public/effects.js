import { T, vec, pi, tau, C, Batch, glow, stain, dispose } from './mesh.js'
import { scene, project } from './view.js'
import { vigils, road, clamp, dist, tints, beasts, colors } from './shared.js'
import { sound } from './sound.js'
const red = '#ff4939',
  gold = '#ffd479'
const sparks = [],
  transient = [],
  texts = []
let clock = 0,
  hurt = 0,
  shake = 0
const mat = new T.MeshBasicMaterial({
  transparent: true,
  depthWrite: false,
  side: T.FrontSide,
  vertexColors: true,
  blending: T.AdditiveBlending,
})
const pointGeo = new T.BufferGeometry(),
  cap = 2000
const coords = new Float32Array(cap * 3),
  hues = new Float32Array(cap * 3)
pointGeo.setAttribute('position', new T.BufferAttribute(coords, 3))
pointGeo.setAttribute('color', new T.BufferAttribute(hues, 3))
const points = new T.Points(
  pointGeo,
  new T.PointsMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    size: 4,
  })
)
points.frustumCulled = false
scene.add(points)
function flare(x, y, h, c, r, d = 0.31) {
  const a = glow(scene, c, x, h, y, r, 0.97)
  animate(a, d, (t) => {
    a.scale.setScalar(r * (0.45 + t))
    a.material.opacity = 1 - t
  })
}
function animate(o, d, fn) {
  transient.push({ o, d, fn, t: 0 })
}
function burst(x, y, c, h = 1, n = 18, v = 5) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * tau,
      r = Math.random() * v
    sparks.push({
      x,
      y,
      h,
      c: C(i % 4 === 0 ? '#fff3d0' : c),
      u: Math.sin(a) * r,
      w: Math.cos(a) * r,
      v: Math.random() * v + 0.2,
      d: 0.24 + Math.random() * 0.49,
      t: 0,
    })
  }
}
function circle(x, y, c, r, d = 0.51, magic = false) {
  const b = new Batch()
  b.ring(c, 0, 0, 0, r, 0.048, 48)
  if (magic) {
    b.ring(c, 0, 0.01, 0, r * 0.841, 0.023, 48)
    for (let i = 0; i < 16; i++) {
      let a = (i * pi) / 8
      b.spike(c, Math.sin(a) * r * 0.79, 0, Math.cos(a) * r * 0.79, 0.105, 0.02, i % 2 ? 0.17 : 0.5, [
        0,
        a,
        0,
      ])
    }
  }
  const m = b.mesh(scene, mat.clone(), false)
  m.position.set(x, 0.125, y)
  animate(m, d, (t) => {
    m.scale.setScalar(1 - (1 - t) ** 3)
    m.rotation.y = t * 0.82
    m.material.opacity = 1 - t * t
  })
  const s = stain(scene, c, x, 0.107, y, 2 * r, 2 * r, 1)
  animate(s, d, (t) => (s.material.opacity = 0.91 * (1 - t)))
}
function slash(x, y, c, r, a, length = tau) {
  let b = new Batch()
  const p = (i, j) => [Math.sin(i) * j * r, 0.196 * Math.sin(i * 3) + 0.77, Math.cos(i) * j * r]
  for (let i = 0; i < 42; i++) {
    const u = (i * length) / 42,
      v = ((i + 1) * length) / 42
    b.quad(i % 3 ? c : 0xffeba7, p(u, 1), p(v, 1), p(v, 1 - i * 0.0044), p(u, 1 - i * 0.0044))
    b.quad(c, p(u, 0.77), p(v, 0.77), p(v, 0.747), p(u, 0.747))
  }
  let m = b.mesh(scene, mat.clone(), false)
  m.position.set(x, 0, y)
  animate(m, 0.34, (t) => {
    m.rotation.y = a - length * 0.85 + t * 1.896
    m.scale.setScalar(0.6 + Math.sin(t * pi * 0.51) * 0.46)
    m.material.opacity = 1 - t * t
  })
}
function beam(x, y, h, tx, ty, th, c, lightning = false, w = 0.071, d = 0.245) {
  let a = vec(x, h, y),
    end = vec(tx, th, ty),
    b = new Batch(),
    n = lightning ? 12 : 1
  for (let i = 1; i <= n; i++) {
    const v = vec(x, h, y).lerp(end, i / n)
    if (i < n) v.add(vec(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.89))
    b.beam(c, a.toArray(), v.toArray(), w, i === n ? w * 0.22 : w, 4)
    a = v
  }
  const m = b.mesh(scene, mat.clone(), false)
  animate(m, d, (t) => (m.material.opacity = 0.89 * (1 - t)))
  flare(tx, ty, th, c, 1.86)
}
function pillar(x, y, c, h = 6) {
  const b = new Batch()
  for (let j = 0; j < 9; j++) {
    const a = (j * tau) / 9
    b.spike(
      c,
      Math.sin(a) * 0.79,
      h * 0.28,
      Math.cos(a) * 0.79,
      0.056,
      h * (0.33 + Math.random() * 0.51),
      0.052
    )
  }
  b.cyl(c, 0, h * 0.5, 0, 0.16, 0.488, h)
  const m = b.mesh(scene, mat.clone(), false)
  m.position.set(x, 0.11, y)
  animate(m, 0.76, (t) => {
    m.scale.y = Math.min(1, t * 5)
    m.material.opacity = 0.7 * (1 - t)
  })
}
export function floating(x, y, h, text, c = '#fff', big = false, d = 0.84) {
  texts.push({ x, y, h, text, c, big, t: 0, d, off: Math.random() * 24 - 12 })
}
export function effect(e, g, actors) {
  const { fx, x, y, tx, ty, id, c, i, a } = e,
    o = actors.get(id),
    me = id === g.id
  let col = tints[c] || gold
  if (dist(g.p, e) > 17 && !me) return
  sound(fx, c, i, me ? 1 : 0.46)
  switch (fx) {
    case 'cast':
      if (o) {
        o.attack = 1
        o.angle = a
      }
      if (i === 3) {
        circle(x, y, col, 5.7, 0.65, true)
        break
      }
      if (!c) {
        if (i === 2) beam(x, y, 1, tx, ty, 1, col, false, 0.29)
        slash(i === 2 ? tx : x, i === 2 ? ty : y, col, [2.72, 4.32, 2.72, 0, 5.8][i], a, i ? tau : 2.75)
        if (i) circle(i === 2 ? tx : x, i === 2 ? ty : y, col, i === 4 ? 6 : 3, 0.46, i === 4)
        if (i === 4) {
          shake = 0.17
          for (let j = 0; j < 8; j++)
            pillar(x + Math.cos((j * pi) / 4) * 3, y + Math.sin((j * pi) / 4) * 3, col, 3)
        }
      } else if (!i) {
        beam(x, y, 1.37, tx, ty, 1, col, c === 2)
        if (e.nx) beam(tx, ty, 1, e.nx, e.ny, 1, col, true)
      } else if (c === 1 && i === 1) {
        for (let j = -4; j <= 4; j++)
          beam(
            x,
            y,
            1.15,
            x + Math.sin(a + j * 0.217) * 9,
            y + Math.cos(a + j * 0.217) * 9,
            0.7,
            col,
            false,
            0.068,
            0.36
          )
      } else if (i !== 4) {
        let u = c === 2 && i === 2 ? x : tx,
          v = c === 2 && i === 2 ? y : ty
        if (c === 2 && i === 2) col = '#81eaff'
        circle(u, v, col, i === 1 ? 3.6 : c === 2 ? 5 : 3.2, 0.58, true)
        burst(u, v, col, 0.45, 65, 7)
        flare(u, v, 0.69, col, 5)
        if (i === 1) beam(tx, ty, 7, tx, ty, 0.23, col, true, 0.245)
        if (i === 2)
          for (let j = 0; j < 9; j++) {
            const a = (j * tau) / 9
            beam(
              u + Math.sin(a) * 2.1,
              v + Math.cos(a) * 2.1,
              0,
              u + Math.sin(a) * 3,
              v + Math.cos(a) * 3,
              1.726,
              col,
              false,
              0.177,
              0.62
            )
          }
      }
      break
    case 'pulse':
      circle(x, y, col, 4.7, 0.69, true)
      for (let j = 0; j < (c === 2 ? 4 : 14); j++) {
        let u = x + (Math.random() - 0.5) * 5,
          v = y + (Math.random() - 0.5) * 5
        beam(u + (c === 2 ? 0.46 : 2), v, 7, u, v, 0.26, col, c === 2, c === 2 ? 0.105 : 0.045, 0.348)
        burst(u, v, col, 0.248, 8)
      }
      break
    case 'bless':
      circle(x, y, col, 1.6, 0.53, true)
      burst(x, y, col, 0.08, 28, 4)
      break
    case 'hit':
    case 'hurt':
      if (o) o.hit = o.data.k === 15 ? 0.085 : 0.95
      col = fx === 'hurt' ? red : e.crit ? gold : '#fff6d9'
      if (fx === 'hurt' && me) {
        hurt = 0.47
        shake = 0.11
      }
      burst(x, y, col, 1, e.crit ? 29 : 11)
      flare(x, y, 1, col, e.crit ? 2.6 : 1.47)
      if (me || e.by === g.id) floating(x, y, 1.92, (me ? '−' : '') + e.d, col, e.crit)
      break
    case 'fall':
      if (o) o.fallen = clock
      burst(x, y, red, 0.652, 42, 4)
      circle(x, y, red, 1.37)
      if (e.k === 15) {
        pillar(x, y, gold, 11)
        circle(x, y, gold, 10, 2, true)
        burst(x, y, gold, 1, 360, 13)
        sound('level')
      }
      break
    case 'dash':
    case 'flask':
      col = fx === 'dash' ? col : '#ff575a'
      burst(x, y, col, 0.65, 30, 3)
      flare(x, y, 0.66, col, 3.44)
      if (fx === 'flask') circle(x, y, col, 1.35)
      break
    case 'recall':
    case 'arrival':
    case 'level':
      circle(x, y, gold, 2.8, 1, true)
      pillar(x, y, gold)
      burst(x, y, gold, 0.253, 92, 5)
      if (fx === 'level' && me) floating(x, y, 2.59, 'Level ' + e.l, gold, true, 1.45)
      break
    case 'roar':
      shake = 0.22
      circle(x, y, red, 9, 0.74, true)
      break
    case 'strike':
      let r = e.r
      if (['shot', 'volley', 'mend', 'pool'].includes(e.kind)) beam(e.ox, e.oy, 1.56, x, y, 0.23, red)
      circle(x, y, red, r, 0.42, e.kind === 'boss')
      burst(x, y, red, 0.2, 18, 4)
      if (r >= 3) {
        pillar(x, y, red, 3.1)
        shake = 0.106
      }
      if (e.kind === 'mend') circle(e.ox, e.oy, '#7affa7', 6)
      break
  }
}
export function stepFx(dt, p, camera) {
  clock += dt
  shake = Math.max(0, shake - dt * 0.91)
  hurt = Math.max(0, hurt - dt)
  if (shake) {
    camera.position.x += shake * (Math.random() - 0.5)
    camera.position.y += shake * (Math.random() - 0.5)
    camera.updateMatrixWorld()
  }
  document.getElementById('danger').style.opacity =
    hurt + Math.max(0, 0.34 - p.hp / p.max) * (2 + 0.85 * Math.sin(clock * 9))
  for (let i = transient.length - 1; i >= 0; i--) {
    let s = transient[i]
    s.t += dt
    if (s.t > s.d) {
      dispose(s.o)
      transient.splice(i, 1)
    } else s.fn(s.t / s.d)
  }
  if (sparks.length > cap) sparks.splice(0, sparks.length - cap)
  let n = 0
  for (let i = sparks.length - 1; i >= 0; i--) {
    let s = sparks[i],
      t = (s.t += dt)
    if (t > s.d) {
      sparks.splice(i, 1)
      continue
    }
    coords[n] = s.x + t * s.u
    coords[n + 1] = Math.max(0.12, s.h + s.v * t - 10 * t * t)
    coords[n + 2] = s.y + s.w * t
    const b = 1 - t / s.d
    hues[n] = b * s.c.r
    hues[n + 1] = b * s.c.g
    hues[n + 2] = b * s.c.b
    n += 3
  }
  pointGeo.setDrawRange(0, n / 3)
  pointGeo.attributes.position.needsUpdate = pointGeo.attributes.color.needsUpdate = true
}
const ctx = document.getElementById('above').getContext('2d')
function write(text, x, y, c = '#fff', size = 14, font = 'Arial') {
  ctx.fillStyle = c
  ctx.font = 'bold ' + size + 'px ' + font
  ctx.strokeStyle = '#060610bb'
  ctx.lineWidth = 3
  ctx.strokeText(text, x, y)
  ctx.fillText(text, x, y)
}
const pool = []
function rune(i) {
  if (pool[i]) return pool[i]
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { radius: { value: 1 }, inner: { value: 0 }, timeLeft: { value: 1 } },
    vertexShader: `varying vec2 point;
    void main(){point=uv*2.0-1.0;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `
    varying vec2 point;
    uniform float radius, inner, timeLeft;
    void main(){
      float d=length(point)*radius;
      if(d>radius||d<inner)discard;
      float edge=inner>0.0?min(d-inner,radius-d):radius-d;
      float rim=1.0-smoothstep(.031,.066,edge);
      float tick=1.0-smoothstep(.014,.044,abs((radius-inner)*clamp(1.0-timeLeft,0.,1.)+inner-d));
      float heat=1.0-smoothstep(.07,.48,timeLeft);
      float fill=.21+heat*.22+.25*exp(-2.0*edge);
      vec3 color=mix(vec3(.99,.09,.055),vec3(1.,.62,.15),rim*(.35+.65*heat)+tick*.52);
      gl_FragColor=vec4(color,clamp(fill+rim*.8+tick*.4,0.,1.));
    }`,
  })
  const o = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  o.rotation.x = -pi / 2
  o.renderOrder = -1
  scene.add(o)
  pool.push(o)
  return o
}
export function telegraphs(g) {
  const elapsed = performance.now() / 1000 - g.time
  let n = 0
  for (let a of [...g.s.fields, ...g.s.monsters.map((m) => m.tell)]) {
    if (!a || !a.r || a.c != null || a.left + 0.06 < elapsed) continue
    let o = rune(n++),
      u = o.material.uniforms
    o.visible = true
    o.position.set(a.x, 0.092, a.y)
    o.scale.set(a.r, a.r, 1)
    u.inner.value = a.inner || 0
    u.radius.value = a.r
    u.timeLeft.value = a.left - elapsed
  }
  for (let i = n; i < pool.length; i++) pool[i].visible = false
}
export function above(g, actors, dt, aim) {
  const { s, p } = g,
    w = innerWidth,
    h = innerHeight,
    unit = clamp(h / 915, 0.86, 1.47)
  if (ctx.canvas.width !== w || ctx.canvas.height !== h) {
    ctx.canvas.width = w
    ctx.canvas.height = h
  }
  ctx.clearRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.lineJoin = 'round'
  for (let o of actors.values()) {
    const a = o.data
    if (!a.hp || o.fallen) continue
    let v = project(o.x, o.y, o.height + (a.k == null ? (a.look[5] ? 0.68 : 0.33) : 0.19)),
      x = Math.round(v.x),
      y = Math.round(v.y) - 7
    if (a.k != null) {
      if (a.k === 15) continue
      if (a.b || aim === a.id)
        write((a.b ? '◆  ' : '') + beasts[a.k][0], x, y - 7, a.b ? '#ffdf8a' : 'white', 13 * unit)
      if (a.stun) write('✧', x, y - 21, '#b6ebff', 19 * unit)
    } else {
      write(
        a.name,
        x,
        y - 7,
        a.id === p.id ? '#fff2cb' : a.party && a.party === p.party ? '#87ffbc' : '#b9f1ff',
        14 * unit
      )
    }
    const len = Math.round(unit * (a.k == null ? 63 : a.b ? 77 : 42))
    ctx.fillStyle = '#130c15'
    ctx.fillRect(x - len / 2 - 1, y - 2, len + 2, 6)
    ctx.fillStyle = a.k == null ? '#69e2b1' : a.b ? '#ffc453' : '#ea5754'
    ctx.fillRect(x - len / 2, y - 1, (len * a.hp) / a.max, 4)
  }
  for (const [i, [x, y, name]] of vigils.entries()) {
    const d = dist(p, { x, y })
    if (d > 12) continue
    const [sec, wave] = s.trials[i]
    const pt = project(x, y, 2.64)
    let txt = wave
      ? name + '  ·  Wave ' + Math.min(wave, 3) + '  ·  ' + sec + 's'
      : name + (sec ? '  ·  ' + sec + 's' : d < 3.2 ? '  [F]' : '')
    if (!wave) write(txt, pt.x, pt.y, gold, 15 * unit, 'Georgia')
    if (d < 3.2 && !sec) write('Light the lantern to defend it', pt.x, pt.y + 17 * unit, '#fff6d9', 12 * unit)
    if (wave && d > 6.65) write('Return to the lantern', w / 2, h * 0.66, gold, 18 * unit)
  }
  for (let a of s.drops) {
    let { x, y } = project(a.x, a.y, 0.71)
    write(a.item.name, x, y, colors[a.item.r], 14 * unit)
  }
  if (!p.hp) {
    ctx.fillStyle = '#05061499'
    ctx.fillRect(0, 0, w, h)
    write('Returning to Lantern Rest  ·  ' + Math.ceil(s.dead), w / 2, h / 2, '#ffe0a4', 31 * unit, 'Georgia')
  }
  if (s.home) write('Calling the bell…', w / 2, h * 0.634, gold, 18 * unit, 'Georgia')
  if (!g.d.kills && p.x < 6 && p.x > -0.75) {
    let a = project(9.96, road(10), 1.27)
    write('Honeywood  ›', Math.min(a.x, w * 0.78), a.y, gold, 17 * unit, 'Georgia')
  }
  for (let i = texts.length - 1; i >= 0; i--) {
    const a = texts[i],
      t = (a.t += dt) / a.d
    if (t > 1) {
      texts.splice(i, 1)
      continue
    }
    const { x, y } = project(a.x, a.y, a.h)
    ctx.globalAlpha = Math.min(1, (1 - t) * 4)
    write(
      a.text,
      x + a.off,
      y - 76 * unit * t,
      a.c,
      (a.big ? 29 : 20) * unit * (1 + 0.37 * Math.sin(Math.min(1, t * 4) * pi)),
      'Georgia'
    )
  }
  ctx.globalAlpha = 1
}
export function corpse(o) {
  if (!o.fallen) return 1
  return clamp(1 - (clock - o.fallen) * 2.6, 0, 1)
}

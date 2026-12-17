import { T, group, mesh, glowMap } from './geo.js'
import { effects } from './effects.js'
import { arena } from './court.js'
import { athlete, basketball } from './player.js'
import { teams, dir, rim, clamp } from './game.js'
const V = T.Vector3,
  pi = Math.PI,
  sin = Math.sin,
  cos = Math.cos
const mix = (a, b, k) => a + (b - a) * k
export function view() {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(40, innerWidth / innerHeight, 0.08, 140)
  const renderer = new T.WebGLRenderer({
    antialias: true,
    canvas: document.querySelector('#court'),
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false)
    cam.aspect = innerWidth / innerHeight
  }
  resize()
  addEventListener('resize', resize)
  const board = arena(scene),
    ball = basketball(scene),
    trails = effects(scene)
  let sprites = teams.map((team) =>
    team.pair.map((p, i) => athlete(scene, { ...p, id: i, j: i, t: team.index % 2 }, team)),
  )
  let objects = sprites.flat()
  let sparks = [],
    cheer = 0,
    shock = 0,
    atX = 0,
    atZ = 0,
    zoom = 0,
    aim = 0,
    pulse = [0, 0],
    lastScreen = '',
    lastTime = 0
  const offset = new V(),
    oldBall = new V()
  let prevKind = '',
    wasReplay = false
  const flakes = new T.InstancedMesh(new T.OctahedronGeometry(1), new T.MeshBasicMaterial(), 350)
  flakes.frustumCulled = false
  const tmp = new T.Object3D()
  scene.add(flakes)
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap(),
      transparent: true,
      color: 0xff6500,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  scene.add(glow)
  function burst(x, y, z, count, power, colors, fall = 14) {
    const rand = Math.random
    for (let i = 0; i < count; i++) {
      const a = rand() * 6.28,
        s = (0.27 + rand()) * power
      sparks.push({
        x,
        y,
        z,
        vx: sin(a) * s,
        vy: power * (rand() - 0.19),
        vz: cos(a) * s,
        fall,
        rot: a,
        time: 0.22 + rand() * 0.56,
        color: new T.Color(colors[i % colors.length]),
        size: 0.056 + rand() * 0.064,
      })
    }
  }
  function impact(type, t, c) {
    if (type === 'dunk' || type === 'shot' || type === 'goal') {
      const heavy = type === 'dunk'
      pulse[1 - t] = 1
      shock = heavy ? 0.206 : 0.048
      cheer = 1
      burst(rim(t), 3.37, 0, heavy ? 95 : 26, heavy ? 6 : 3, [c, '#ffff93', '#ff7d0c', '#fff', '#ffe504'])
    } else if (type === 'block' || type === 'shove') {
      shock = 0.115
      cheer = 0.76
      burst(ball.position.x, ball.position.y, ball.position.z, 23, 4, ['#ff4750', '#fff3bc', '#ffe300'])
    } else if (type === 'miss') pulse[1 - t] = 0.31
  }
  function camera(screen, m, t, elapsed, replay) {
    const b = m.ball,
      wide = cam.aspect,
      dt = Math.min(0.1, elapsed)
    let look = new V(),
      pos = new V(),
      fov = 39.5,
      tilt = 0
    const fit = Math.max(1, 1.69 / wide)
    if (screen === 'title' || screen === 'help') {
      pos.set(7.3 + sin(t * 0.41) * 0.18, 2.1 + sin(t * 0.51) * 0.15, 5.15)
      look.set(7.81, 2.8, 0)
      fov = 42
      tilt = -0.115
    } else if (screen === 'draft') {
      pos.set(0, 1.75, 7.5)
      look.set(0, 1.47, 0)
      fov = 37
    } else if (replay) {
      const focus = m.players[replay.id],
        s = dir(focus.t),
        k = replay.progress
      const ang = s * (-0.41 + 0.538 * k)
      pos.set(9.65 * s + sin(ang) * 5.15, 1.31 + k * 1.79, replay.side * cos(ang) * 5.15)
      look.set(mix(focus.x, 9.96 * s, 0.23), mix(focus.y + 1.47, 3.11, 0.37), focus.z * 0.79)
      fov = 48 - k * 6
      tilt = s * (-0.115 + 0.128 * k)
      if (replay.lob) {
        let u = clamp(1 - k / 0.58, 0, 1)
        u = u * u * (3 - 2 * u)
        pos.lerp(new V(2.31 * s, 5.6, replay.side * 7.26), u)
        look.lerp(new V((focus.x + b.x) * 0.5, 2.07 + b.y * 0.23, (focus.z + b.z) * 0.4), u)
        fov += u * 5
      }
    } else {
      const a = m.players.find((p) => p.action === 'dunk')
      const tip = m.phase === 'tip'
      const driver = a || m.players[b.owner]
      const x = driver?.x ?? b.x,
        z = driver?.z ?? b.z
      let targetX = clamp(x * 0.82, -6.4, 6.4)
      let targetZ = clamp(z * 0.56, -2.6, 3.9)
      let close = tip ? 1 : a ? clamp(a.a * 2.3, 0, 1) : 0
      let r = 1 - Math.exp(-dt * 6.74)
      if (a) targetX = dir(a.t) * 7.9
      if (!a && !tip && m.humans > 0) {
        let minX = x,
          maxX = x,
          maxZ = z
        for (let i = 0; i < m.humans; i++) {
          const p = m.players[m.control[i]]
          minX = Math.min(p.x, minX)
          maxX = Math.max(p.x, maxX)
          maxZ = Math.max(p.z, maxZ)
        }
        const need = Math.max(maxX - minX - 9, 0)
        targetX = mix(targetX, (minX + maxX) * 0.5, clamp(need * 0.14, 0, 1))
        targetZ = Math.max(targetZ, maxZ - 3.75)
        close = -Math.min(2.55, need * 0.191)
      }
      if (screen !== lastScreen || Math.abs(m.elapsed - lastTime) > 0.4) {
        r = 1
        zoom = close
      }
      atX = mix(atX, targetX, r)
      atZ = mix(atZ, targetZ, r)
      zoom = mix(zoom, close, 1 - Math.exp(-dt * 4.65))
      aim = mix(aim, b.mode === 'shot' ? Math.max(0, b.y - 3) * 0.352 : 0, r)
      const wob = shock * Math.sin(87 * t)
      pos.set(atX * 0.72 + wob, 7.56 - 3.37 * zoom + shock * cos(t * 65), 14.18 + atZ * 0.61 - 3.55 * zoom)
      look.set(atX, 1.36 + Math.max(0, zoom) * 0.85 + aim + shock * 0.3, atZ)
      tilt = Math.max(0, zoom) * -0.032 * Math.sign(atX)
      if (tip) {
        pos.set(-1.58 * (1 - clamp(m.time / 1.17, 0, 1)), 4.78, 11.43)
        look.set(0, 1.87, 0)
      }
    }
    cam.fov = (2 * Math.atan(Math.tan((fov * pi) / 360) * fit) * 180) / pi
    cam.position.copy(pos)
    cam.lookAt(look)
    cam.rotateZ(tilt)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    lastScreen = screen
    lastTime = m.elapsed
  }
  function draw(screen, m, t, dt, replay) {
    camera(screen, m, t, dt, replay)
    let show = screen === 'title' || screen === 'help',
      draft = screen === 'draft'
    objects.forEach((o) => {
      o.root.visible = o.highlight.visible = o.shade.visible = false
    })
    const b = m.ball
    ball.visible = !draft
    ball.position.set(b.x, b.y, b.z)
    let hot = false
    for (let p of m.players) {
      const team = m.teams[p.t]
      const a = sprites[team.index][p.j]
      const own = p.id === b.owner
      if (show) {
        if (p.j) continue
        if (!p.t) {
          p = {
            ...p,
            poster: true,
            x: 9.46,
            y: 1.34 + 0.1 * sin(t * 1.7),
            z: 0.56,
            angle: 0.25,
            action: 'dunk',
            kind: 0,
            a: 0.43 + 0.04 * sin(t),
            len: 1.24,
          }
        } else
          p = {
            ...p,
            x: 8.39,
            y: 0.31 + 0.08 * sin(t * 1.7),
            z: -0.05,
            angle: 0.97,
            action: 'block',
            a: 0.32,
            len: 0.65,
          }
      }
      if (draft)
        p = {
          ...p,
          x: (p.t ? 1 : -1) * (p.j ? 3.35 : 1.78),
          z: p.j ? -0.26 : 0.12,
          angle: dir(p.t) * 0.32,
          y: 0,
          action: '',
          run: 0,
          fire: 0,
        }
      if (replay?.hidden?.has(p.id)) continue
      a.root.visible = a.shade.visible = true
      const selected = !show && !draft && !replay && m.control[p.t] === p.id
      const held = a.animate(
        p,
        t,
        show ? !p.t : own && !draft,
        selected,
        !show && !draft && m.pos !== p.t && m.phase === 'live',
        m.phase === 'basket' && m.time < 0.47 && b.from === p.id,
      )
      if (held) ball.position.copy(held)
      if (p.fire > 0 && !show && !draft) {
        hot = hot || own || b.from === p.id
        if (dt > 0) burst(p.x, p.y + 0.32, p.z, 2, 0.95, ['#ff2700', '#ffd000', '#ff6200'], -7)
      }
    }
    const kind = show || draft ? screen : b.mode + b.owner
    if (!!replay !== wasReplay || kind === 'title' || kind === 'draft' || b.mode === 'net' || b.mode === 'tip')
      offset.set(0, 0, 0)
    else if (kind !== prevKind) {
      offset.copy(oldBall).sub(ball.position)
      if (offset.length() > 3.8) offset.set(0, 0, 0)
    }
    offset.multiplyScalar(Math.exp(-dt * 26))
    ball.position.add(offset)
    oldBall.copy(ball.position)
    prevKind = kind
    wasReplay = !!replay
    ball.rotation.set(t * (b.mode === 'shot' ? 12 : 3), t * 2, 0)
    glow.visible = hot || show
    if (glow.visible) {
      glow.position.copy(ball.position)
      glow.scale.setScalar(show ? 1.16 : 1.9)
    }
    if ((hot || show) && dt > 0)
      burst(ball.position.x, ball.position.y, ball.position.z, 2, 0.68, ['#ff8c00', '#ff4200', '#ffdf29'], -3)
    trails(t, dt, m, cam, ball.position, hot, !show && !draft)
    flakes.count = 0
    sparks = sparks.filter((a) => a.time > 0).slice(-350)
    for (let p of sparks) {
      p.x += dt * p.vx
      p.z += dt * p.vz
      p.y += dt * p.vy
      p.vy -= dt * p.fall
      p.time -= dt
      const size = p.size * clamp(p.time * 2.4, 0, 1)
      tmp.position.set(p.x, p.y, p.z)
      tmp.scale.set(size * 0.6, size * 1.67, size * 0.6)
      tmp.rotation.set(p.rot + p.time * 5, 0, p.rot * 2)
      tmp.updateMatrix()
      flakes.setMatrixAt(flakes.count, tmp.matrix)
      flakes.setColorAt(flakes.count++, p.color)
    }
    flakes.instanceMatrix.needsUpdate = true
    if (flakes.instanceColor) flakes.instanceColor.needsUpdate = true
    shock *= Math.exp(-dt * 6.2)
    cheer = Math.max(0, cheer - dt * 0.7)
    pulse = pulse.map((v) => v * Math.exp(-dt * 6))
    board(t, cam, show ? 0.45 : cheer, m.shotClock, pulse)
    renderer.render(scene, cam)
  }
  function project(x, y, z) {
    const v = new V(x, y, z).project(cam)
    return [(v.x * 0.5 + 0.5) * 720 * cam.aspect, (0.5 - v.y * 0.5) * 720]
  }
  return {
    impact,
    draw,
    project,
    ball,
    reset() {
      sparks = []
      shock = 0
      cheer = 0
    },
  }
}

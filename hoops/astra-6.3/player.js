import { T, box, mesh, plane, ring, egg, rod, cyl, group, bake, painted, flat, glowMap } from './geo.js'
import { word, bolt, disc } from './type.js'
import { clamp, dir } from './game.js'
const V = T.Vector3,
  up = new V(0, 1, 0),
  ink = '#110c24',
  milk = '#fff9e9'
const sin = Math.sin,
  cos = Math.cos,
  pi = Math.PI
const edge = new T.ShaderMaterial({
  side: T.BackSide,
  vertexShader: `void main(){
 vec4 p=modelViewMatrix*vec4(position,1.);
 p.xyz+=normalize(normalMatrix*normal)*clamp(-p.z*.0013,.008,.023);
 gl_Position=projectionMatrix*p;
 }`,
  fragmentShader: `void main(){gl_FragColor=vec4(.061,.033,.12,1.);}`,
})
function finish(g) {
  for (let body of bake(g, true)) if (body) body.add(new T.Mesh(body.geometry, edge))
}
function face(root, p, team) {
  const { skin, hair } = p,
    { c, trim, d } = team
  const brown = new T.Color(skin).multiplyScalar(0.65).getHexString()
  const light = '#' + brown,
    black = '#191326',
    hairColor = hair === 'spike' ? '#f6cd58' : hair === 'mop' ? '#eeeaff' : hair === 'hawk' ? '#400f14' : black
  // Jaw, cheeks, temples
  cyl(root, skin, 0, -0.11, 0.012, 0.328, 0.226, 0.374, 12).scale.z = 0.94
  egg(root, skin, 0, 0.058, 0, 0.34, 0.34, 0.32, 16)
  for (let k of [-1, 1]) {
    egg(root, skin, 0.32 * k, -0.048, 0, 0.076, 0.107, 0.067)
    egg(root, light, 0.357 * k, -0.045, 0.041, 0.032, 0.056, 0.036)
    if (p.j || k > 0) egg(root, '#ffff93', k * 0.346, -0.126, 0.039, 0.028, 0.03, 0.025)
    const eye = group(root, k * 0.128, -0.023, 0.279)
    eye.rotation.y = k * 0.4
    eye.rotation.z = k * 0.16
    if (hair === 'buzz' || hair === 'spike') {
      box(eye, ink, 0, 0, 0.019, 0.256, 0.127, 0.05)
      box(eye, '#362052', 0, 0.009, 0.043, 0.217, 0.077, 0.014)
      box(eye, c, -0.03, 0, 0.051, 0.047, 0.081, 0.01).rotation.z = -0.35
      box(eye, c, 0.036, 0, 0.051, 0.014, 0.081, 0.01).rotation.z = -0.35
      rod(root, ink, k * 0.22, -0.02, 0.24, k * 0.344, 0.023, 0, 0.028)
      box(root, ink, 0, 0.007, 0.31, 0.16, 0.041, 0.05)
    } else {
      egg(eye, milk, 0, -0.005, 0.007, 0.092, 0.072, 0.036)
      egg(eye, ink, -k * 0.016, -0.004, 0.035, 0.046, 0.064, 0.018)
      egg(eye, 'white', -k * 0.024, 0.023, 0.052, 0.013, 0.014, 0.007, 7)
      box(eye, black, -k * 0.003, 0.055, 0.037, 0.216, 0.049, 0.044).rotation.z = 0.18 * k
      if (hair === 'fade' || hair === 'braid') box(eye, ink, 0, -0.109, -0.002, 0.127, 0.027, 0.02)
    }
  }
  egg(root, skin, 0, -0.104, 0.29, 0.05, 0.044, 0.059)
  if (p.j) {
    cyl(root, hair === 'mop' ? '#45283e' : black, 0, -0.233, -0.002, 0.272, 0.224, 0.19).scale.z = 1
    egg(root, skin, 0, -0.165, 0.253, 0.155, 0.081, 0.028)
  }
  const mouth = group(root, 0, -0.185, 0.278)
  mouth.rotation.z = p.j ? 0.06 : 0.15
  egg(mouth, ink, 0, 0, 0, 0.101, 0.035, 0.016)
  box(mouth, milk, 0, 0.005, 0.014, 0.145, 0.026, 0.014)
  if (hair === 'fade') {
    cyl(root, black, 0, 0.255, -0.014, 0.345, 0.348, 0.238, 16)
    egg(root, black, 0, 0.355, -0.012, 0.346, 0.095, 0.345)
    for (let i = 0; i < 2; i++)
      for (let s of [-1, 1])
        rod(root, skin, s * 0.346, 0.17 + i * 0.043, 0.07, s * 0.347, 0.2 + i * 0.043, -0.04, 0.009)
  } else if (hair === 'hawk') {
    egg(root, black, 0, 0.18, -0.06, 0.338, 0.196, 0.292)
    for (let i = 0; i < 9; i++)
      egg(
        root,
        hairColor,
        0,
        0.214 + 0.195 * cos(i * 0.33 - 0.66),
        -0.34 * sin(i * 0.33 - 0.66),
        0.127,
        0.135,
        0.106,
      )
    for (let k of [-1, 1]) rod(root, black, k * 0.32, 0.12, 0.093, k * 0.317, 0.018, 0.104, 0.036)
  } else if (hair === 'buzz') {
    egg(root, '#ffe596', 0, 0.2, -0.04, 0.32, 0.153, 0.308)
  } else if (hair === 'spike') {
    egg(root, hairColor, 0, 0.238, -0.053, 0.345, 0.224, 0.343)
    for (let j = -2; j <= 2; j++)
      for (let i = -2; i <= 2; i++) {
        const h = 0.53 - Math.abs(i * j) * 0.044
        rod(
          root,
          j === 2 ? '#ff9d25' : hairColor,
          0.117 * i,
          0.23,
          -0.108 * j,
          0.155 * i + 0.049,
          h,
          -0.164 * j - 0.096,
          0.111,
          0.012,
        )
      }
  } else if (hair === 'bun') {
    egg(root, black, 0, 0.19, -0.073, 0.377, 0.294, 0.357)
    egg(root, black, 0, 0.46, -0.226, 0.228, 0.232, 0.23)
    cyl(root, trim, 0, 0.365, -0.2, 0.17, 0.17, 0.086)
  } else if (hair === 'braid') {
    egg(root, black, 0, 0.207, -0.098, 0.384, 0.267, 0.345)
    for (let j = -4; j <= 4; j++) {
      let x = 0.34 * sin(j * 0.355),
        z = -0.34 * cos(j * 0.355)
      rod(root, black, x, 0.25, z, x, -0.294, z - 0.15, 0.083, 0.051)
      egg(root, c, x, -0.29, z - 0.15, 0.059, 0.074, 0.065)
    }
  } else {
    egg(root, hairColor, 0, 0.25, -0.07, 0.416, 0.356, 0.406)
    for (let i = 0; i < 28; i++) {
      let v = i < 16 ? 0.198 : 0.37,
        angle = i * 2.4
      egg(
        root,
        hairColor,
        sin(angle) * (i < 16 ? 0.315 : 0.26),
        v + sin(i * 5) * 0.053,
        cos(angle) * (i < 16 ? 0.322 : 0.258) - 0.066,
        0.148,
        0.148,
        0.144,
        9,
      )
    }
  }
  if (!p.j || hair === 'mop') {
    const band = cyl(root, p.j ? trim : c, 0, 0.139, 0.003, 0.364, 0.352, 0.099, 24)
    band.scale.z = 1.03
    cyl(root, trim, 0, 0.116, 0.003, 0.358, 0.355, 0.014, 24).scale.z = 1.034
    box(root, d, 0, 0.145, 0.37, 0.082, 0.057, 0.012).rotation.z = 0.2
  }
  finish(root)
}
function shirt(root, p, team) {
  const { skin } = p,
    { c, d, trim } = team
  cyl(root, skin, 0, 0.699, 0, 0.163, 0.213, 0.25)
  cyl(root, c, 0, 0.311, 0, 0.394, 0.302, 0.624, 16).scale.z = 0.686
  cyl(root, c, 0, 0.59, 0, 0.278, 0.395, 0.091, 16).scale.z = 0.69
  cyl(root, trim, 0, 0.636, 0, 0.213, 0.234, 0.041, 16).scale.z = 0.85
  for (let side of [-1, 1]) {
    const strap = group(root, 0.31 * side, 0.341, 0)
    strap.rotation.z = -side * 0.135
    box(strap, d, 0, 0, 0, 0.057, 0.58, 0.266)
    box(strap, trim, 0.026 * side, 0, 0, 0.027, 0.58, 0.074)
    egg(root, c, 0.286 * side, 0.565, 0, 0.144, 0.145, 0.193)
    egg(root, trim, 0.351 * side, 0.56, 0, 0.098, 0.144, 0.19)
    const decal = painted(
      256,
      256,
      (g, w, h) => {
        word(g, side > 0 ? team.name : p.name, 128, 49, 57, trim, 0.085, 0.68, ink, 235)
        word(g, p.num, 128, 155, 137, milk, 0.08, 0.97, ink, 205)
        bolt(g, 224, 172, 54, trim)
      },
      false,
      { transparent: true, depthWrite: false },
    )
    const label = plane(root, decal, 0, 0.357, 0.258 * side, 0.49, 0.457, side > 0 ? 0 : pi)
    label.rotation.x = side * 0.104
  }
  cyl(root, d, 0, 0.03, 0, 0.315, 0.322, 0.112).scale.z = 0.72
  cyl(root, trim, 0, 0.042, 0, 0.32, 0.322, 0.027).scale.z = 0.72
  box(root, ink, 0, 0.054, 0.234, 0.125, 0.089, 0.02)
  box(root, c, 0, 0.054, 0.25, 0.074, 0.043, 0.01).rotation.z = 0.28
  egg(root, d, 0, -0.074, 0, 0.348, 0.165, 0.233)
  finish(root)
}
function arms(root, p, team, s) {
  const { skin } = p,
    { c, d, trim } = team
  const sleeve = s === (p.j ? -1 : 1)
  const upper = group(root),
    fore = group(root),
    hand = group(root)
  egg(upper, skin, 0, 0, 0, 0.172, 0.167, 0.167)
  cyl(upper, skin, 0, 0.199, 0, 0.114, 0.149, 0.39)
  egg(upper, skin, 0, 0.183, 0.022, 0.143, 0.178, 0.143)
  if (!sleeve) {
    cyl(upper, ink, 0, 0.216, 0, 0.149, 0.154, 0.074)
    cyl(upper, trim, 0, 0.21, 0, 0.155, 0.154, 0.019)
  }
  const col = sleeve ? d : skin
  egg(fore, col, 0, 0, 0, 0.126, 0.129, 0.123)
  cyl(fore, col, 0, 0.19, 0, 0.092, 0.132, 0.39)
  cyl(fore, sleeve ? c : ink, 0, 0.312, 0, 0.107, 0.117, 0.129)
  cyl(fore, milk, 0, 0.28, 0, 0.118, 0.118, 0.032)
  egg(hand, skin, 0, 0, 0, 0.132, 0.146, 0.123)
  for (let j = -1; j <= 1; j++) egg(hand, skin, 0.041 * j, 0.064, 0.072, 0.044, 0.085, 0.052, 8)
  egg(hand, skin, -s * 0.092, 0.011, 0.061, 0.069, 0.097, 0.069, 9)
  finish(upper)
  finish(fore)
  finish(hand)
  return [upper, fore, hand]
}
function legs(root, p, team, s) {
  const { skin } = p,
    { c, d, trim } = team
  const upper = group(root),
    lower = group(root),
    foot = group(root)
  cyl(upper, c, 0, 0.165, 0, 0.213, 0.184, 0.387)
  cyl(upper, trim, 0, 0.322, 0, 0.221, 0.218, 0.053)
  cyl(upper, d, 0, 0.281, 0, 0.215, 0.21, 0.03)
  box(upper, d, s * 0.183, 0.138, 0, 0.043, 0.284, 0.184)
  box(upper, trim, s * 0.207, 0.148, 0, 0.016, 0.274, 0.041)
  cyl(upper, skin, 0, 0.385, 0, 0.129, 0.146, 0.15)
  egg(lower, skin, 0, 0, 0, 0.138, 0.141, 0.14)
  cyl(lower, skin, 0, 0.196, 0, 0.084, 0.136, 0.407)
  if (p.j || s < 0) cyl(lower, ink, 0, 0.058, 0, 0.136, 0.144, 0.205)
  cyl(lower, milk, 0, 0.34, 0, 0.105, 0.123, 0.24)
  cyl(lower, d, 0, 0.254, 0, 0.126, 0.126, 0.034)
  cyl(lower, c, 0, 0.302, 0, 0.122, 0.122, 0.03)
  // High-tops
  box(foot, ink, 0, -0.116, 0.078, 0.294, 0.066, 0.499)
  box(foot, milk, 0, -0.075, 0.078, 0.303, 0.068, 0.514)
  box(foot, c, 0, 0.004, 0, 0.281, 0.187, 0.333)
  egg(foot, d, 0, -0.008, 0.185, 0.146, 0.102, 0.171)
  box(foot, ink, 0, 0.093, -0.018, 0.277, 0.062, 0.236)
  for (let j = 0; j < 3; j++) box(foot, milk, 0, 0.111 - j * 0.022, 0.12 + j * 0.048, 0.187, 0.029, 0.028)
  for (let j of [-1, 1]) box(foot, trim, j * 0.144, 0.003, 0.048, 0.019, 0.055, 0.194).rotation.x = -0.48
  finish(upper)
  finish(lower)
  finish(foot)
  return [upper, lower, foot]
}
// Two-bone inverse kinematics, with a pole vector for the elbow or knee.
function pose([upper, lower, end], start, target, pole, len) {
  const v = target.clone().sub(start),
    d = v.length()
  v.normalize()
  const elbow = start.clone().lerp(target, 0.5)
  pole.addScaledVector(v, -pole.dot(v)).normalize()
  elbow.addScaledVector(pole, Math.sqrt(Math.max(0.002, len * len - d * d * 0.25)))
  for (let [limb, a, b] of [
    [upper, start, elbow],
    [lower, elbow, target],
  ]) {
    const vec = b.clone().sub(a)
    limb.position.copy(a)
    limb.scale.y = vec.length() / len
    limb.quaternion.setFromUnitVectors(up, vec.normalize())
  }
  end.position.copy(target)
}
export function athlete(scene, p, team) {
  const root = group(scene),
    body = group(root),
    head = group(root)
  root.scale.set(p.w, p.h, p.w)
  face(head, p, team)
  shirt(body, p, team)
  const limbs = [1, -1].map((s) => ({ s, arm: arms(root, p, team, s), leg: legs(root, p, team, s) }))
  const shade = plane(
    scene,
    new T.MeshBasicMaterial({
      map: glowMap(),
      transparent: true,
      color: 0x250e21,
      opacity: 0.79,
      depthWrite: false,
    }),
    0,
    0.018,
    0,
    2.3,
    1.6,
  )
  shade.rotation.x = -pi / 2
  const highlight = group(scene)
  ring(highlight, flat(ink), 0, 0, 0, 0.676, 0.061)
  ring(highlight, flat(team.c), 0, 0.033, 0, 0.675, 0.037)
  const arrow = cyl(highlight, flat(team.c), dir(p.t) * 0.86, 0, 0, 0.164, 0.164, 0.02, 3)
  arrow.rotation.y = (dir(p.t) * pi) / 2
  ring(highlight, flat('#ffda11'), 0, 0.038, 0, 0.796, 0.024)
  bake(highlight) // highlight mesh
  const hold = new V()
  let has = false,
    previousTime = -5
  function animate(p, t, owner = false, selected = false, onDefense = false, celebrate = false) {
    const { x, z, y, action: a } = p,
      u = clamp(p.a / (p.len || 1), 0, 1)
    const blend = clamp((t - previousTime) * 19, 0.15, 1)
    previousTime = t
    const run = clamp(p.run / 5, 0, 1),
      step = p.stride
    const idle = sin(t * 4.8 + p.id)
    let lean = run * (p.turbo ? 0.32 : 0.22) - 0.03,
      turn = 0,
      yaw = 0,
      roll = 0
    let hip =
      0.985 + (0.017 * idle - 0.086 * (onDefense ? 1 : 0)) * (1 - run) + run * (0.057 * cos(step * 2) - 0.006)
    const dunk = a === 'dunk',
      air = dunk || a === 'lay',
      f = Math.min(1, p.a / 0.79),
      v = sin(f * pi)
    if (dunk) {
      lean = -0.28 * v + 0.12 * sin(f * 2 * pi)
      if (p.kind === 3) turn = 2 * pi * Math.min(1, f * 1.13)
      if (p.kind === 6) turn = pi * Math.min(1, f * 1.61)
      if (p.kind === 5) lean = 0.37 * v
      if (p.kind === 1) roll = 0.31 * v
      if (p.a > 0.79) lean = -0.25 * sin(((p.a - 0.79) * pi) / 0.45)
    } else if (a === 'block' || a === 'shoot' || a === 'lay') {
      lean = -0.12 * sin(pi * u)
      hip = 1
    } else if (a === 'hurt') {
      lean = -1.37 * sin(pi * u) ** 0.54
      hip -= 0.72 * sin(pi * u) ** 0.58
    } else if (a === 'steal' || a === 'shove') {
      lean = 0.54 * sin(pi * u)
      hip -= 0.16 * sin(pi * u)
    } else if (a === 'stumble') lean = 0.83 * sin(pi * u)
    else if (celebrate) {
      hip += 0.11 * Math.abs(idle)
      lean = -0.16
    } else if (owner && !a) {
      yaw = 0.26
      lean += 0.08
    }
    root.position.set(x, y, z)
    root.rotation.y = p.angle + turn
    highlight.rotation.y = p.t === team.index % 2 ? 0 : pi
    highlight.position.set(x, 0.034, z)
    highlight.visible = selected || p.fire > 0
    shade.position.set(x, 0.021, z)
    shade.material.opacity = 0.82 - y * 0.187
    body.position.set(0, hip, 0)
    body.rotation.set(lean, yaw, roll)
    head.position.set(0, 0.928, 0.035).applyQuaternion(body.quaternion).add(body.position)
    head.rotation.set(air ? -0.2 : lean * 0.34 - 0.036, yaw * 0.52, roll * 0.69)
    has = owner
    hold.set(0, 0, 0)
    const side = dir(p.t),
      handSide = side < 0 ? -1 : 1
    const bounce = Math.abs(sin((p.hold || 0) * 8.85))
    const bp = new V(handSide * 0.48, 0.23 + 0.86 * bounce, 0.52)
    if (a === 'shoot') bp.set(0.09, 1.46 + 0.89 * Math.min(1, u * 3), 0.46)
    if (a === 'lay') bp.set(0.21, 1.77 + 1.16 * u, 0.51)
    if (dunk) {
      const flip = p.kind === 6 ? -1 : 1
      bp.set(0.19, 2.46 + 0.22 * v, 0.5 * flip)
      if (p.kind === 0) bp.z -= 1.13 * v
      if (p.kind === 1) bp.set(0.42, 1.79 - 0.78 * cos(f * pi * 1.84), -0.93 * sin(2 * pi * f))
      if (p.kind === 2) bp.set(0.01, 2.43 - 1.42 * v, 0.58)
      if (p.kind === 4) bp.set(0, 2.42, 0.55 - v * 0.86)
      if (p.kind === 5) bp.set(-0.66 * cos(pi * f), 2.42 - 1.77 * v ** 2, 0.56 - 0.64 * v)
      if (p.kind === 6) bp.set(0.14, 2.48 - 0.78 * v, -0.52)
      bp.lerp(new V(0, (3.49 - y) / p.h, (flip * 0.56) / p.w), clamp((f - 0.72) / 0.28, 0, 1))
    }
    if (a === 'land' && owner) bp.lerp(new V(0.15, 2.2, 0.51), 1 - u)
    if (p.poster) bp.set(-0.71, 2.42, 0.14)
    if (owner) hold.copy(bp).multiply(root.scale).applyQuaternion(root.quaternion).add(root.position)
    for (let { s, arm, leg } of limbs) {
      const active = s === handSide
      const swing = s * sin(step) * run
      const ankle = new V(
        s * (0.216 + (onDefense ? 0.112 : 0) * (1 - run)),
        0.16 + Math.max(0, s * cos(step)) * 0.34 * run,
        0.52 * swing,
      )
      if (air) {
        ankle.z = (s > 0 ? 0.33 : -0.66) * sin(u * pi)
        ankle.y += sin(u * pi) * (s > 0 ? 0.32 : 0.51)
        if (dunk && p.kind === 5 && s === 1) {
          ankle.y += v * 0.44
          ankle.z += v * 0.25
        }
      } else if (a === 'block' || a === 'shoot') ankle.z = -0.18 * sin(pi * u)
      else if (a === 'hurt') ankle.z = 0.63 * sin(pi * u)
      const hipPos = new V(0.165 * s, hip - 0.018, 0)
      pose(leg, hipPos, ankle, new V(s * 0.19, 0, 1), 0.439)
      leg[2].rotation.set(0.54 * run * Math.max(0, s * cos(step)) + (air ? 0.57 * sin(u * pi) : 0), s * 0.16, 0)
      const start = new V(s * 0.395, 0.543, 0).applyQuaternion(body.quaternion).add(body.position)
      const wrist = new V(s * 0.505, 1.015 + run * 0.334 - 0.18 * swing, 0.179 - swing * 0.57)
      if (onDefense && !run) wrist.set(s * 0.88, 1.42 + 0.11 * idle, 0.25)
      if (dunk) {
        const both = p.kind === 2 || p.kind === 4 || (p.a > 0.74 && p.a < 0.9)
        const hand = p.poster ? -1 : p.kind === 5 ? (f < 0.5 ? -1 : 1) : 1
        if (both || s === hand) wrist.copy(bp).add(new V(s * 0.158, -0.127, -0.06))
        else wrist.set(s * 0.78, 1.4 + 0.28 * v, -0.53)
        if (p.poster && s === 1) wrist.set(0.84, 1.34, 0.11)
        if (p.a > 0.9) wrist.y -= 1.18 * clamp((p.a - 0.9) / 0.31, 0, 1)
      } else if (a === 'shoot' || a === 'lay') {
        wrist.copy(bp)
        wrist.x += s * 0.149
        wrist.y -= 0.132
        if (a === 'lay' && s < 0) wrist.set(-0.63, 1.28, -0.26)
        if (p.release) {
          wrist.z += 0.22
          wrist.y -= 0.36 * u
        }
      } else if (a === 'block' || celebrate) wrist.set(s * 0.371, 2.37 - 0.16 * (s < 0 ? 1 : 0), 0.302)
      else if (a === 'pass' || a === 'shove' || (a === 'steal' && s === 1))
        wrist.set(s * 0.245, 1.39, 1.01 - 0.42 * u)
      else if (a === 'hurt') wrist.set(s * 0.63, hip + 0.13, -0.67)
      else if (owner && active) {
        wrist.copy(bp)
        wrist.y = a === 'land' ? bp.y : 0.89 + 0.46 * bounce
        wrist.z = 0.496
      }
      if (!owner && !dunk) wrist.lerp(arm[2].position, 1 - blend)
      pose(arm, start, wrist, new V(s * 0.27, -0.66, -1), 0.402)
      arm[2].quaternion.copy(arm[1].quaternion)
    }
    return has ? hold : null
  }
  return { root, animate, highlight, shade }
}
export function basketball(scene) {
  const ball = group(scene)
  const mat = new T.MeshPhongMaterial({ color: '#ff6509', shininess: 19, specular: '#ffb845', emissive: '#821b00' })
  const r = 0.239
  egg(ball, mat, 0, 0, 0, r, r, r, 32)
  for (let a of [0, pi / 2]) {
    const seam = ring(ball, flat(ink), 0, 0, 0, r, 0.009)
    seam.rotation.x = a
  }
  for (let s of [-1, 1]) {
    const pts = []
    for (let i = 0; i < 64; i++) {
      const u = (2 * pi * i) / 64,
        v = s * (0.72 + 0.366 * sin(2 * u))
      pts.push(new V(sin(v), cos(v) * sin(u), cos(v) * cos(u)).multiplyScalar(r))
    }
    mesh(ball, new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 72, 0.009, 5, true), flat(ink))
  }
  const m = ball.children[0]
  m.castShadow = true
  m.add(new T.Mesh(m.geometry, edge))
  return ball
}

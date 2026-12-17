import * as T from 'three'
import { shader, decal, separate, rgb, TAU, WATER, env } from './art.js'
import { clamp, random, lerp, smooth } from './course.js'

// One buffer for petals, fireflies, coin sparks, droplets and lantern light.
function flecks(scene) {
  const geo = new T.BufferGeometry(),
    capacity = 1350
  const data = (name, n) => {
    const a = new T.Float32BufferAttribute(new Float32Array(capacity * n), n)
    a.setUsage(T.DynamicDrawUsage)
    geo.setAttribute(name, a)
    return a
  }
  const xyz = data('position', 3),
    pigment = data('pigment', 4),
    form = data('form', 4)
  const mat = shader(
    `
    varying vec4 color,pt;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      vec2 q=abs(mat2(pt.z,pt.w,-pt.w,pt.z)*p);
      float d=length(p);
      vec3 c=color.rgb;
      float a=color.a;
      if(pt.x<.5){
        float f=length(vec2(q.x*pt.y,q.y));
        a*=1.-smoothstep(.69,1.,f);
      }else if(pt.x<1.5){
        float star=pow(q.x,.57)+pow(q.y*1.31,.57);
        a*=max(1.-smoothstep(.84,1.,star),.34*sq(1.-sat(d)));
        c=mix(vec3(1.),c,smoothstep(.1,.33,d));
      }else if(pt.x<2.5){
        a*=pow(1.-sat(d),2.);
      }else{
        float r=length(vec2(q.x*1.42,q.y));
        a*=1.-smoothstep(.76,.95,r);
        c=mix(c,vec3(1.),.7*(1.-r));
      }
      gl_FragColor=vec4(c,a*(1.-haze()));
    }
  `,
    { transparent: true, depthWrite: false },
    { size: { value: 500 } },
    `
    attribute vec4 form,pigment;
    varying vec3 world;
    uniform float size;
    varying vec4 color,pt;
    void main(){
      color=pigment;pt=vec4(form.yz,sin(form.w),cos(form.w));
      world=position;
      vec4 eye=viewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp(form.x*size*projectionMatrix[1][1]/(-eye.z),1.,560.);
    }
  `
  )
  const points = new T.Points(geo, mat)
  points.frustumCulled = false
  points.renderOrder = 6
  scene.add(points)
  let count = 0
  function dot(x, y, z, r, c, opacity, shape = 0, width = 1, angle = 0) {
    if (opacity <= 0.003 || r < 0.001 || count >= capacity) return
    xyz.setXYZ(count, x, y, z)
    pigment.setXYZW(count, c.x, c.y, c.z, opacity)
    form.setXYZW(count, r, shape, width, angle)
    count++
  }
  function draw(screen) {
    mat.uniforms.size.value = screen
    geo.setDrawRange(0, count)
    for (const a of [xyz, pigment, form]) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, count * a.itemSize)
      a.needsUpdate = true
    }
    count = 0
  }
  return { dot, draw }
}
function silk(scene) {
  const geo = new T.BufferGeometry(),
    n = 36
  const pos = new T.Float32BufferAttribute(new Float32Array(n * 6), 3).setUsage(T.DynamicDrawUsage)
  const uv = [],
    idx = []
  for (let i = 0; i < n; i++) {
    uv.push(0, i / (n - 1), 1, i / (n - 1))
    const k = i * 2
    if (i > 0) idx.push(k - 2, k - 1, k, k - 1, k, k + 1)
  }
  geo.setIndex(idx)
  geo.setAttribute('position', pos)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const mat = shader(
    `
    uniform float charge;
    void main(){
      float u=abs(tex.x-.5)*2.;
      vec3 c=mix(vec3(1.,.34,.09),vec3(1.,.89,.17),charge);
      c=mix(c,vec3(1.,.995,.91),1.-smoothstep(.10,.42,u));
      float a=(1.-tex.y)*(.46+.54*charge)*(1.-smoothstep(.42,1.,u));
      gl_FragColor=vec4(c,a);
    }
  `,
    { transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true },
    { charge: { value: 0 } }
  )
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  scene.add(mesh)
  let tail = []
  return (t, p, strength, use) => {
    mesh.visible = use
    if (!use) {
      tail.length = 0
      return
    }
    tail.unshift({ p: p.clone(), t })
    let duration = 0.119 + 0.152 * strength
    while (tail.length > 2 && tail.at(-2).t < t - duration) tail.pop()
    let j = 0
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1),
        r = 0.243 * (1 - u * 0.82),
        v = t - u * duration
      while (j < tail.length - 1 && tail[j + 1].t > v) j++
      const a = tail[j],
        b = tail[j + 1] || a
      const f = a.t === b.t ? 0 : clamp((v - a.t) / (b.t - a.t), 0, 1)
      const x = lerp(a.p.x, b.p.x, f),
        y = lerp(a.p.y, b.p.y, f),
        z = lerp(a.p.z, b.p.z, f)
      pos.setXYZ(2 * i, x - r, y, z)
      pos.setXYZ(2 * i + 1, x + r, y, z)
    }
    mat.uniforms.charge.value = strength
    pos.needsUpdate = true
  }
}

const gold = rgb(0xffba0d),
  flare = rgb(0xfff291),
  red = rgb(0xff4123),
  white = rgb(0xfaffff),
  foam = rgb(0xa6fff6),
  sun = rgb(0xff9e21)
export function effects(scene, seed) {
  const stars = flecks(scene),
    ribbon = silk(scene)
  const rng = random(seed + 312)
  const motes = Array.from({ length: 490 }, (_, i) => ({
    x: (rng() - 0.5) * 24,
    y: rng() * 9,
    z: rng() * 33,
    r: 0.04 + 0.06 * rng(),
    phase: rng() * TAU,
    speed: rng() * 0.8 + 0.4,
    section: i % 4
  }))
  const bursts = []
  let impulse = 0,
    spray = 0,
    impactX = 0,
    impactZ = 0
  const rings = ['ring', 'wave', 'wave'].map((type, i) => {
    let m = decal(type, 0, 0, 0, 1, 1, 0xffffff, 0.8),
      u = separate(m)
    scene.add(m)
    m.renderOrder = 4
    return { m, u }
  })
  function burst(x, y, z, kind, count) {
    const splash = kind === 'splash',
      coin = kind === 'coin' || kind === 'bonus',
      ouch = kind === 'thorn'
    for (let i = 0; i < count; i++) {
      const angle = i * 2.4,
        speed = 1.75 + rng() * 3.72
      let c = coin ? (i % 2 ? gold : flare) : ouch ? (i % 2 ? red : sun) : i % 3 ? white : foam
      const size = (splash ? 0.056 : 0.105) + rng() * 0.096
      bursts.push({
        x,
        y,
        z,
        c,
        vx: speed * Math.cos(angle),
        vz: speed * Math.sin(angle),
        vy: splash ? 1.4 + 6 * rng() : rng() * 4 + 1.34,
        age: 0,
        life: (kind === 'bonus' ? 0.64 : 0.32) + rng() * 0.18,
        r: i % 3 || splash ? size : size * 0.53,
        type: splash ? 3 : i % 3 ? 1 : 0,
        angle
      })
    }
  }
  function hit(x, z, kind) {
    const splash = kind === 'splash'
    let y = splash ? WATER : kind === 'thorn' ? 0.47 : 0.26
    burst(x, y, z, kind, splash ? 48 : kind === 'bonus' ? 39 : kind === 'thorn' ? 33 : 14)
    if (kind === 'thorn') return
    impulse = 1
    spray = +splash
    impactX = x
    impactZ = z
    rings[0].u.base.value.copy(kind === 'edge' ? foam : splash ? white : flare)
  }
  function update(t, dt, rows, z, ball, chain, active, screen) {
    const dot = stars.dot,
      night = env.glow.value,
      snow = env.snow.value
    ribbon(t, ball.position, Math.min(chain / 7, 1), active)
    impulse = Math.max(0, impulse - dt * (spray ? 1.21 : 1.96))
    rings.forEach(({ m, u }, i) => {
      m.visible = impulse > 0
      if (!m.visible) return
      const radius = (i * 0.73 + 0.42 + (1 - impulse ** 2) * (i ? 1.48 : 1.07)) * (spray ? 1.18 : 1)
      m.scale.set(radius, radius, 1)
      m.position.set(impactX, i || spray ? WATER + 0.045 : 0.031, impactZ)
      u.alpha.value = impulse ** 1.25
    })
    for (let i = bursts.length - 1; i >= 0; i--) {
      let p = bursts[i]
      p.age += dt
      let f = p.age / p.life
      if (f >= 1) {
        bursts.splice(i, 1)
        continue
      }
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.z += p.vz * dt
      p.vy -= dt * 15
      let k = 1 - f * f
      dot(p.x, p.y, p.z, p.r * k, p.c, k, p.type, 1.28, p.angle + p.age * 4)
      dot(p.x, p.y, p.z, p.r * k * 1.9, p.c, 0.31 * k, 2)
    }
    let color = env.leaf.value.clone().lerp(white, 0.29 + snow * 0.65)
    for (let p of motes) {
      const a = p.phase + t * p.speed
      const b = (p.z + ((z % 33) + 33)) % 33
      const Z = z + 6 - b
      const X = p.x + Math.sin(a) * 0.81
      const y = ((p.y + 9 - ((0.78 * t * p.speed) % 9)) % 9) - 0.41
      if (p.section === 1) {
        let h = 0.45 + 0.45 * Math.sin(a * 2.66)
        dot(X, y, Z, p.r * 4, flare, 0.46 * h * night, 2)
        dot(X, y, Z, p.r * 0.59, flare, h * night)
      } else if (p.section === 2) {
        dot(X, WATER + 0.054, Z, p.r * 1.19, color, 0.87, 0, 2.01, p.phase + 0.29 * t)
      } else {
        const F = 1 - smooth(-1, 4, Z - z) * (1 - smooth(1.8, 3.5, Math.abs(X)))
        dot(X, y, Z, p.r, color, F * 0.87, 0, 1.4 + (1 - snow) * 0.53 * Math.sin(a * 2.8), 3 * a)
      }
    }
    for (let r of rows) {
      let m = r.obj.coin
      if (m?.visible && r.obj.position.z < z) {
        const x = m.position.x + r.obj.position.x,
          y = m.position.y + 0.16,
          w = r.obj.position.z + 0.23
        const shine = Math.max(0, Math.sin(t * 5.7 + r.n * 2.38)) ** 7
        dot(x + 0.19, y, w, 0.197, white, shine, 1, 1, t)
        dot(x, m.position.y, w, 0.78, gold, 0.29, 2)
      }
      for (const [x, y, w] of r.garden.lamps) {
        dot(x, y, w + r.garden.position.z, 1.94, sun, 0.8 * night, 2)
        dot(x, y, w + r.garden.position.z, 0.81, flare, 0.83 * night, 2)
      }
    }
    stars.draw(screen)
  }
  return {
    hit,
    update,
    reset() {
      bursts.length = 0
      impulse = 0
      ribbon(0, null, 0, false)
    }
  }
}

import { T, max, cos, sin, smooth } from './art.js'
import { scene, overlay, render, bubble, sprite } from './render.js'
import { makePony, pose, rest, flutter } from './pony.js'
import { toy } from './toys.js'
import { makeStage } from './stage.js'
import { bed } from './worlds.js'
const disk = `
varying vec2 v;
uniform float level;
uniform float timer;
void main(){
 float a=atan(v.y,v.x);
 float r=length(v);
 float spark=sin(a*8.+timer*4.)*.5+.5;
 float k=smoothstep(.4,.96,r)*(1.-smoothstep(.8,1.,r));
 float pulse=abs(r-.729-.12*sin(timer*6.));
 float white=.81*(1.-smoothstep(.005,.042,pulse));
 gl_FragColor=vec4(mix(vec3(1.,.876,.34),vec3(1.),white),level*(white+spark*k*.63));
}`
const rainbow = `
varying vec2 v;
uniform float t;
uniform vec2 aspect;
void main(){
 vec2 a=(v-vec2(.83,.78))*aspect;
 float r=length(a)/(length(aspect)*2.);
 float pass=t*2.-.556;
 float q=r-pass;
 vec3 c=.792+.241*cos(q*23.+vec3(.42,2.114,4.37));
 float alpha=1.-smoothstep(.383,.607,abs(q));
 gl_FragColor=vec4(mix(c,vec3(1.),.263),alpha);
}`

export function makeView() {
  const ponies = [0, 1, 2].map(makePony)
  const stage = makeStage()
  let pool = [],
    air = [],
    models = [],
    nb,
    na,
    nm
  function sphere(x, y, r, s, alpha = 1, isAir = false) {
    let i = isAir ? na++ : nb++,
      arr = isAir ? air : pool
    let o = arr[i]
    if (!o) {
      o = arr[i] = bubble(isAir ? scene : overlay)
      o.material.depthTest = isAir
      o.renderOrder = 2
    }
    o.visible = true
    o.u.amount.value = alpha
    o.u.t.value = s.time + i * 0.956
    o.scale.setScalar(r)
    o.position.set(x, y, isAir ? -2.194 : 7.815)
    return o
  }
  function thing(id, x, y, r, z, angle, t, spin = 0) {
    let i = nm++,
      o = models[i]
    if (!o || o.name !== id) {
      let value = toy(id)
      if (o) o.geometry = value.geometry
      else {
        scene.add(value)
        models[i] = o = value
      }
      o.name = id
    }
    o.visible = true
    o.position.set(x, y, z)
    o.rotation.set(0.091 + 0.117 * sin(t * 1.242 + i), spin + 0.192 * cos(t * 1.821 + i), angle)
    o.scale.setScalar(max(0.001, r))
    return o
  }
  const hint = sprite(overlay, disk, { level: { value: 0 }, timer: { value: 0 } })
  const pass = sprite(overlay, rainbow, { t: { value: 0 }, aspect: { value: new T.Vector2() } })
  pass.renderOrder = 8
  const shade = sprite(
    overlay,
    `
 varying vec2 v;
 uniform float night;
 void main(){
   gl_FragColor=vec4(.127,.066,.353,night*(.24+.196*dot(v,v)));
 }`,
    { night: { value: 0 } }
  )
  shade.renderOrder = 6
  function dress(m, p, t) {
    if (m.wearing !== p.hat) {
      m.hat.clear()
      if (p.hat) m.hat.add(toy(p.hat))
      m.wearing = p.hat
    }
    if (!p.hat) return
    const a = t - p.hatTime
    let headphones = p.hat === 'headphones',
      bow = p.hat === 'bow',
      halo = p.hat === 'halo'
    m.hat.position.set(
      headphones ? 0 : halo ? 0 : bow ? 0.748 : 0.386,
      headphones ? 0.427 : halo ? 1.736 : bow ? 1.03 : 1.697,
      headphones ? 0.274 : bow ? 0.972 : 0.213
    )
    m.hat.rotation.z = headphones ? 0 : bow ? -0.216 : -0.187 + 0.035 * sin(t * 3.62)
    m.hat.rotation.y = bow ? 0.394 : 0
    m.hat.scale.setScalar(
      (headphones ? 1.564 : bow ? 0.69 : halo ? 1.247 : 0.901) *
        (1 + 0.233 * sin(a * 11.03) * Math.exp(-4 * a))
    )
  }
  return function display(s) {
    let t = s.time
    nb = na = nm = 0
    stage(s)
    for (let i = 0; i < 3; i++) {
      let p = s.party[i],
        m = ponies[i]
      pose(m, i, t, p)
      rest(m, i, p, t)
      flutter(m, i, t, p)
      m.root.visible = !p.frog
      if (p.frog) {
        thing('frog', p.x, p.y + 1.27 * p.scale, 2.077 * p.scale, 3.18, sin(t * 8) * 0.144, t)
        thing('witch', p.x, p.y + 2.683 * p.scale, 0.984 * p.scale, 3.638, sin(t * 8) * 0.211, t)
      }
      if (p.pet) {
        let b = p.pet
        let o = thing(
          b.id,
          b.x,
          b.y,
          b.key != null ? 0.924 : 0.689 * p.scale,
          b.key != null ? 9.72 : 4.105,
          0.232 * sin(t * 4.138 + i),
          t
        )
        o.scale.y *= 1 - 0.151 * cos(t * 6.711)
      }
      if (p.held !== null) m.root.position.z = 3.832
      dress(m, p, t)
      if (p.flying > 0.015) {
        for (let a of [-1, 1])
          thing(
            'balloon',
            p.x + a * p.scale * 1.472,
            p.y + 3.47 * p.scale + 0.173 * sin(t * 3.68 + a),
            0.916 * p.flying,
            0.844,
            0.174 * a,
            t
          )
      }
      if (p.floating > 0.01)
        sphere(
          p.x,
          p.y + 2.045 * p.scale,
          2.747 * p.scale * smooth(p.floating * 2.22),
          s,
          0.91 * p.floating
        )
    }
    for (let o of s.orbs) {
      let r = o.size || 0
      if (r <= 0.005) continue
      let pet = o.style === 'pet',
        rain = o.style === 'rain',
        air = o.style === 'air'
      if (!rain) sphere(o.x, o.y, r, s, air ? 0.76 : 1, air)
      if (o.id)
        thing(
          o.id,
          o.x,
          o.y,
          r * (rain ? 1.04 : pet ? 0.868 : 0.731),
          5.92,
          0.282 * sin(t * 3.122 + o.seed),
          t
        )
    }
    if (s.visit) {
      const v = s.visit
      let o = thing(v.id, v.x, v.y, v.size, 6.23, 0.153 * cos(t * 4.4), t)
      if (v.id === 'butterfly') o.scale.x *= 0.7 + 0.291 * sin(11 * t)
    }
    const fade = s.world === bed ? 0 : smooth((1018 - s.played) / 13)
    for (let slot of s.slots) {
      let { x, y, size: r, id, i } = slot
      if (r < 0.01 || !fade) continue
      r *= fade
      sphere(x, y, r, s)
      let spin = slot.id === 'donut' ? 0.21 : 0
      thing(
        id,
        x,
        y,
        r * 0.769,
        6.271,
        [-0.237, -0.116, 0.031, -0.293][i] + 0.161 * sin(t * 1.707 + i),
        t,
        spin
      )
    }
    for (let f of s.flights) thing(f.id, f.x, f.y, f.size, 8.154, 0.266 * sin(t * 9), t)
    for (let a of s.hands.values()) {
      if (a.type === 'visitor' || a.type === 'worn') {
        thing(a.id, a.x, a.y, 1.02, 8.637, 0.318 * sin(t * 6), t)
      }
      if (a.type !== 'gift') continue
      let x = a.drag ? a.x : a.slotX,
        y = a.drag ? a.y : a.slotY
      thing(a.id, x, y, 0.946, 9.216, sin(t * 6) * 0.157, t)
      if (a.chain && a.drag)
        for (let [i, p] of a.chain.entries())
          thing(
            a.id,
            p.x,
            p.y + 0.12 * sin(t * 9 + i),
            0.573 - i * 0.057,
            9 - i * 0.297,
            0.375 * cos(t * 8 + i),
            t
          )
    }

    let h = s.hint
    if (h.demo > 0.02) {
      let star = thing('star', h.dx, h.dy, 0.37 * h.demo, 8.216, t * 0.6, t)
      star.rotation.y = 0.218
    }
    hint.visible = h.level > 0.001
    if (hint.visible) {
      hint.position.set(h.x, h.y, 9)
      hint.scale.setScalar(1.542)
      hint.u.level.value = h.level
      hint.u.timer.value = t
    }
    shade.visible = s.world === bed || fade < 1
    if (shade.visible) {
      shade.position.y = s.h / 2
      shade.scale.set(s.w / 2, s.h / 2, 1)
      shade.u.night.value = 1 - fade
    }
    pass.visible = s.change < 0.815
    if (pass.visible) {
      pass.position.y = s.h / 2
      pass.scale.set(s.w / 2, s.h / 2, 1)
      pass.u.t.value = s.change / 0.751
      pass.u.aspect.value.set(s.w, s.h)
    }
    for (let [p, n] of [
      [pool, nb],
      [air, na],
      [models, nm],
    ])
      for (let j = n; j < p.length; j++) p[j].visible = false
    render()
  }
}

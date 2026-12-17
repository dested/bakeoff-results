import * as T from 'three'
import {
  compact,
  TAU,
  WATER,
  rgb,
  shader,
  canvasTexture,
  unitBall,
  item,
  Clay,
  decal,
  separate
} from './art.js'
import { SPACE, R, offset, spineX, random, smooth } from './course.js'

function china(ctx, s) {
  ctx.setTransform(s / 2, 0, 0, s / 2, s / 2, s / 2)
  const circle = (x, y, r, col, w = 0) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    if (w) {
      ctx.strokeStyle = col
      ctx.lineWidth = w
      ctx.stroke()
    } else {
      ctx.fillStyle = col
      ctx.fill()
    }
  }
  const ink = '#174e94',
    sky = '#499ac8',
    ivory = '#fff9eb',
    gold = '#f1bf56'
  ctx.fillStyle = ivory
  ctx.fillRect(-1, -1, 2, 2)
  function flower(x, y, r, c, c2) {
    ctx.save()
    ctx.translate(x, y)
    for (let i = 0; i < 5; i++) {
      ctx.rotate(TAU / 5)
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.ellipse(0, r * 0.56, r * 0.34, r * 0.48, 0, 0, TAU)
      ctx.fill()
      if (r > 0.08) {
        ctx.strokeStyle = ivory
        ctx.lineWidth = 0.008
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(0, 0.7 * r)
        ctx.stroke()
      }
    }
    circle(0, 0, r * 0.23, c2)
    ctx.restore()
  }
  circle(0, 0, 0.979, ink, 0.022)
  circle(0, 0, 0.94, sky, 0.009)
  circle(0, 0, 0.814, ink, 0.012)
  circle(0, 0, 0.787, ink, 0.006)
  for (let i = 0; i < 32; i++) {
    ctx.rotate(TAU / 32)
    if (i % 4 === 0) {
      flower(0, 0.877, 0.061, ink, gold)
    } else {
      for (let j = 0; j < 3; j++) {
        const r = 0.082 - j * 0.025
        ctx.strokeStyle = j === 1 ? sky : ink
        ctx.lineWidth = 0.014
        ctx.beginPath()
        ctx.arc(0, 0.832, r, 0, Math.PI)
        ctx.stroke()
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    ctx.rotate(TAU / 4)
    circle(0, 0.787, 0.026, ink)
    circle(0, 0.787, 0.013, gold)
  }
  flower(0, 0, 0.25, '#d5e7eb', sky)
  const rng = random(24)
  for (let i = 0; i < 13000; i++) circle(rng() * 2 - 1, rng() * 2 - 1, rng() * 0.004, '#623f2312')
}
const glaze = shader(
  `
  uniform sampler2D pattern;
  void main(){
    if(world.y<-.53)discard;
    vec3 N=normalize(norm);
    vec3 V=normalize(cameraPosition-world);
    vec3 L=normalize(vec3(-.6,1.,.42));
    float shine=pow(sat(dot(N,normalize(L+V))),50.);
    vec3 col=vcol;
    if(vcol.r>1.4){
      col=texture2D(pattern,tex).rgb;
      col=mix(col,col*light,.4);
      col+=vec3(.05,.04,.025)*smoothstep(.48,.7,tex.y);
    }else{
      float diffuse=dot(N,L)*.38+.66;
      col*=vec3(.77,.81,.87)+diffuse*vec3(.35,.28,.24);
      col*=.86+.16*N.y;col+=.35*shine;
      col*=mix(light,vec3(1.),.64);
      col=mix(col,deep,.3*(1.-smoothstep(-.5,-.29,local.y)));
    }
    col+=.18*pow(1.-sat(dot(V,N)),4.);
    col*=1.-vec3(.16,.13,.065)*shadow(N);
    gl_FragColor=vec4(mist(col),1.);
  }`,
  { side: T.DoubleSide },
  { pattern: { value: canvasTexture(768, china) } }
)

function plateGeometry(shape) {
  const main = new Clay(),
    segments = compact ? 64 : 128
  const outline = (angle) => {
    const a = Math.cos(angle),
      b = Math.sin(angle)
    const square = (p) => Math.pow(Math.pow(Math.abs(a), p) + Math.pow(Math.abs(b), p), -1 / p)
    switch (shape) {
      case 1:
        return square(4.8)
      case 2:
        return 0.955 + 0.045 * Math.cos(8 * angle)
      case 3:
        return 0.93 + 0.07 * Math.cos(6 * angle)
      case 4:
        return square(1.38)
      case 5:
        return Math.cos(Math.PI / 8) / Math.cos(((angle + Math.PI / 8) % (Math.PI / 4)) - Math.PI / 8)
      case 6:
        return 0.947 + 0.053 * Math.cos(12 * angle)
      case 7:
        return 0.9 + 0.1 * Math.cos(4 * angle)
      case 8:
        return 0.924 + 0.046 * Math.cos(6 * angle) + 0.03 * Math.cos(12 * angle)
      case 9:
        return 0.921 + 0.079 * Math.cos(10 * angle)
      case 10:
        return 0.91 + 0.09 * Math.cos(8 * angle)
      default:
        return 1
    }
  }
  function band(r0, y0, r1, y1, c) {
    const start = main.pos.length / 3,
      col = c ? rgb(c) : new T.Vector3(2, 2, 2)
    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments) * TAU,
        a = Math.cos(angle),
        b = Math.sin(angle),
        r = outline(angle)
      const normal = new T.Vector3((y0 - y1) * a, r1 - r0, (y0 - y1) * b).normalize()
      for (const f of [0, 1]) {
        const rad = f ? r1 : r0
        main.pos.push(rad * r * a, f ? y1 : y0, rad * r * b)
        main.n.push(normal.x, normal.y, normal.z)
        main.c.push(col.x, col.y, col.z)
        main.uv.push(0.5 + 0.5 * rad * a, 0.5 + 0.5 * rad * b)
      }
      let j = start + i * 2
      if (i < segments) main.idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3)
    }
  }
  band(0, 0, 0.952, 0, null)
  band(0.952, 0, 0.975, -0.014, 0xfff8df)
  band(0.975, -0.014, 0.995, -0.05, 0xffce6a)
  band(0.995, -0.05, 1, -0.096, 0xe09539)
  band(1, -0.096, 1, -0.17, 0xfffbee)
  band(1, -0.17, 1, -0.32, 0x215ba1)
  band(1, -0.32, 0.99, -0.348, 0x173e80)
  band(0.99, -0.348, 0.97, -0.39, 0xffdb83)
  band(0.97, -0.39, 0.92, -0.52, 0xe0eced)
  band(0.92, -0.52, 0.76, -0.67, 0x6392ac)
  return main.geo()
}
const plates = Array.from({ length: 11 }, (_, i) => plateGeometry(i))

const gilt = shader(
  `
void main(){
  vec3 V=normalize(cameraPosition-world),N=normalize(norm);
  vec3 refl=reflect(-V,N);
  float rim=1.-sat(dot(N,V));
  float sparkle=pow(sat(dot(N,normalize(V+normalize(vec3(-.7,1.,.4))))),24.);
  vec3 col=vcol*(vec3(.82,.37,.19)+vec3(.28,.61,.53)*sat(.57+N.y*.54+refl.x*.3));
  col+=.15*smoothstep(.3,.55,refl.y)+.62*sparkle+.11*rim;
  col+=.16*pow(max(0.,sin(refl.x*9.+refl.y*3.)),12.);
  gl_FragColor=vec4(mist(col),1.);
}`,
  { side: T.DoubleSide }
)
function coinGeometry() {
  let coin = new Clay()
  const circle = new T.Shape()
  circle.absarc(0, 0, 0.324, 0, TAU, false)
  const hole = new T.Path()
  hole.moveTo(-0.094, 0.094)
  hole.lineTo(0.094, 0.094)
  hole.lineTo(0.094, -0.094)
  hole.lineTo(-0.094, -0.094)
  hole.closePath()
  circle.holes.push(hole)
  coin.add(
    new T.ExtrudeGeometry(circle, {
      depth: 0.052,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.016,
      bevelSegments: compact ? 1 : 2,
      curveSegments: compact ? 12 : 24
    }),
    0xffb611,
    0,
    0,
    -0.026
  )
  for (let dir of [-1, 1]) {
    coin.add(
      new T.TorusGeometry(0.316, 0.025, compact ? 4 : 8, compact ? 24 : 48),
      0xffe16a,
      0,
      0,
      0.037 * dir
    )
    coin.add(
      new T.TorusGeometry(0.265, 0.008, compact ? 3 : 6, compact ? 24 : 48),
      0xe8810b,
      0,
      0,
      0.046 * dir
    )
    for (let k of [-1, 1]) {
      coin.box(0xffea78, 0, 0.112 * k, 0.047 * dir, 0.247, 0.022, 0.013)
      coin.box(0xffea78, 0.112 * k, 0, 0.047 * dir, 0.022, 0.21, 0.013)
    }
  }
  return coin.geo()
}
const coinGeo = coinGeometry()
const spineGeo = (() => {
  const c = new Clay()
  c.oval(0x311c42, 0, 0, 0, 0.409, 0.405, 0.409, null, 20)
  for (let j = 0; j < 14; j++) {
    let u = (j + 0.5) / 14,
      v = j * 2.39996
    let angle = Math.acos(1 - u * 1.56)
    let dir = [Math.cos(v) * Math.sin(angle), Math.cos(angle), Math.sin(v) * Math.sin(angle)]
    let at = (r) => dir.map((d) => d * r)
    c.tube(0xb11238, at(0.34), at(0.43), 0.135, 0.116, 8)
    c.tube(0xff4b35, at(0.42), at(0.625), 0.12, 0, 8)
  }
  return c.geo()
})()

const wheelGeo = (() => {
  const c = new Clay()
  c.tube(0x361e3e, [0, 0, -0.17], [0, 0, 0.17], 0.521, 0.521, 24)
  c.add(new T.TorusGeometry(0.441, 0.044, 6, 32), 0xe72722, 0, 0, 0.177)
  c.add(new T.TorusGeometry(0.191, 0.056, 6, 24), 0xff9626, 0, 0, 0.19)
  c.oval(0xbb173a, 0, 0, 0.19, 0.14, 0.14, 0.08)
  for (let k = 0; k < 10; k++) {
    const a = (TAU * k) / 10,
      dir = (r) => [r * Math.cos(a), r * Math.sin(a), 0]
    c.tube(0xf13438, dir(0.46), dir(0.706), 0.148, 0, 6)
    c.box(0xff5440, 0.317 * Math.cos(a), 0.317 * Math.sin(a), 0.181, 0.147, 0.037, 0.019, [0, 0, a - 0.34])
  }
  return c.geo()
})()

// The two starter marks are painted into the first tile.
const guides = (() => {
  const pen = new Clay()
  for (let i of [-1, 1])
    for (let j of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const x = i * (1.05 + k * 0.225)
        pen.tube(
          k ? 0x3996bf : 0x235195,
          [x - i * 0.081, 0.021, j * 0.205],
          [x + i * 0.059, 0.021, 0],
          0.044,
          0.044,
          8
        )
      }
    }
  return pen.geo()
})()
export function makeRow(row) {
  const g = new T.Group()
  g.position.z = -row.n * SPACE
  for (const pad of row.pads) {
    let { rx, rz, x, shape } = pad
    let m = item(plates[shape], glaze, x)
    m.scale.set(rx, 1, rz)
    g.add(
      m,
      decal('shade', x + 0.18, WATER + 0.008, -0.08, rx * 1.48, rz * 1.48, 0x004766, 0.65),
      decal('wave', x, WATER + 0.018, 0, rx * 1.21, rz * 1.21, 0xe6fffa, 0.88)
    )
  }
  if (row.n === 0) {
    g.guide = item(guides)
    g.add(g.guide)
  }
  let thorns = []
  for (const x of row.spines) {
    let s = item(row.wheel ? wheelGeo : spineGeo, undefined, x, row.wheel ? 0.632 : 0.43)
    let shade = decal('shade', x, 0.007, 0, 0.61, 0.61, 0x34143a, 0.71)
    g.add(s, shade)
    thorns.push({ s, shade, x })
  }
  if (row.n) {
    g.coin = item(coinGeo, gilt, row.x, 0.56)
    if (compact) g.coin.layers.set(0)
    g.coinShade = decal('shade', row.x, 0.006, 0, 0.43, 0.205, 0x945123, 0.29)
    g.add(g.coin, g.coinShade)
  }
  g.update = (beat, t) => {
    const past = beat - row.n
    g.position.x = offset(row, beat)
    const fall = smooth(0.17, 0.74, past)
    const dip = past < 0 ? 0 : 0.114 * Math.sin(past * 17) * Math.exp(-past * 6)
    g.position.y = -fall * 1.36 - dip
    g.rotation.x = fall * 0.28
    if (g.guide) g.guide.scale.x = 1 + 0.091 * Math.sin(t * 9)
    if (g.coin && past > 0.48) g.coin.visible = false
    if (g.coin) {
      g.coin.rotation.y = 0.54 * Math.sin(t * 3.9 + row.n * 1.9) + t * 1.62 + row.n * 0.42
      g.coin.rotation.x = -0.24
      g.coin.position.y = 0.575 + 0.073 * Math.sin(t * 5 + row.n)
    }
    for (const { s, shade, x } of thorns) {
      if (row.wheel) {
        s.position.x = shade.position.x = spineX(row, x, beat)
        s.rotation.set(-0.34, 0, Math.sign(x - row.x) * (beat * 2.33) - s.position.x * 1.9)
      } else s.rotation.y = t * 0.7
    }
  }
  return g
}

const lac = shader(`
void main(){
  vec3 V=normalize(cameraPosition-world), N=normalize(norm),P=normalize(local);
  vec3 ref=reflect(-V,N);
  float facing=sat(dot(N,V));
  float rim=1.-facing;
  vec3 L=normalize(vec3(-.58,1.,.4));
  vec3 H=normalize(V+L);
  float diffuse=sat(.45+.54*dot(N,L));
  vec3 c=mix(vec3(.35,.006,.054),vec3(.98,.085,.015),diffuse);
  c+=vec3(.14,.10,.03)*sq(diffuse);
  float line=P.x+.32*sin(P.z*3.6+P.y*2.4)+P.y*.15;
  float u=abs(line);
  float stripe=1.-smoothstep(.106,.139,u);
  float gold=1.-smoothstep(.008,.041,abs(u-.18));
  c=mix(c,vec3(1.,.96,.84)*(.73+.33*diffuse),stripe);
  c=mix(c,vec3(1.,.73,.18)*(.76+.32*diffuse),gold);
  c=mix(c,vec3(1.,.44,.07),glow*.2);
  c+=vec3(.10,.04,.02)*sq(max(0.,-ref.y));
  c*=.71+.31*smoothstep(.0,.5,facing);
  c=mix(c,vec3(.63,.97,.94),.76*pow(rim,4.));
  c+=vec3(.11,.18,.20)*smoothstep(.24,.48,ref.y);
  float soft=pow(sat(dot(N,H)),31.);
  float hot=smoothstep(.973,.989,dot(N,H));
  c+=.28*soft+.96*hot;
  c+=.53*smoothstep(.86,.99,dot(normalize(vec3(.77,.55,-.2)),ref));
  c+=.37*(1.-smoothstep(.0,.055,abs(ref.y-.15)))*smoothstep(.1,.9,ref.x);
  gl_FragColor=vec4(c,1.);
}`)
export function marble() {
  const ball = item(unitBall(compact ? 36 : 64), lac)
  const shadow = decal('shade', 0, 0.014, 0, 0.56, 0.56, 0x2b143a, 0.7)
  const um = separate(shadow)
  const aim = decal('ring', 0, 0.017, 0, 0.37, 0.37, 0xff6137, 0.78)
  const u = separate(aim)
  return {
    ball,
    shadow,
    aim,
    place(x, y, z, ground, beat, t, squash) {
      ball.position.set(x, y + R * (1 - squash), z)
      ball.rotation.set(-beat * 3.6 + t * 0.2, Math.sin(beat * 2.1) * 0.14, 0.47 - x * 0.5, 'ZXY')
      ball.scale.set(R * (1 + squash * 0.45), R * (1 - squash), R * (1 + squash * 0.45))
      shadow.position.set(x, ground + 0.014, z)
      aim.position.set(x, ground + 0.023, z)
      um.alpha.value = 0.75 - 0.37 * smooth(0.05, 1.14, y)
      u.alpha.value = 0.82 * smooth(0.25, 0.96, y)
    }
  }
}

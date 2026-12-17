import * as T from 'three'
import { random } from './course.js'
export const compact = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 540
export const TAU = Math.PI * 2,
  WATER = -0.52
export const rgb = (c) => new T.Vector3(((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255)
export const env = {
  sunDepth: { value: null },
  sunMatrix: { value: new T.Matrix4() },
  clock: { value: 0 },
  fogTint: { value: rgb(0xbcecd7) },
  light: { value: rgb(0xffffff) },
  deep: { value: rgb(0x036288) },
  shallow: { value: rgb(0x5ce4c7) },
  gleam: { value: rgb(0xfaffec) },
  snow: { value: 0 },
  glow: { value: 0 },
  leaf: { value: rgb(0xff96a6) }
}
const header = `
uniform float clock, snow, glow;
uniform vec3 fogTint, deep, shallow, light, gleam, leaf;
varying vec3 world, norm, vcol, local;
varying vec2 tex;
float sat(float a){return clamp(a,0.,1.);}
float sq(float a){return a*a;}
float haze(){
  float d=cameraPosition.z-world.z;
  return smoothstep(12.,46.,d+.18*abs(world.x));
}
vec3 mist(vec3 c){return mix(c,fogTint,haze());}
#ifdef FRAG
uniform highp sampler2DShadow sunDepth;
uniform mat4 sunMatrix;
float shadow(vec3 N){
  vec3 q=(sunMatrix*vec4(world+N*.039,1.)).xyz*.5+.5;
  float edge=max(abs(q.x-.5),abs(q.y-.5));
  if(edge>.5||cameraPosition.y<0.)return 0.;
  q.z-=.00064;
  float f=0.;
  vec2 w=vec2(.00112,.00038);
  f+=texture(sunDepth,q+vec3(w,0.));
  f+=texture(sunDepth,q-vec3(w,0.));
  f+=texture(sunDepth,q+vec3(-w.y,w.x,0.));
  f+=texture(sunDepth,q+vec3(w.y,-w.x,0.));
  f+=texture(sunDepth,q);
  return (1.-.2*f)*(1.-smoothstep(.38,.5,edge));
}
#endif
`
const vert =
  header +
  `
attribute vec3 tint;
void main(){
  vcol=tint;
  tex=uv;
  local=position;
  vec4 w=modelMatrix*vec4(position,1.);
  world=w.xyz;
  norm=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*w;
}
`
export function shader(frag, options = {}, uniforms = {}, vertex = vert) {
  return new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: '#define FRAG\n' + header + frag,
    uniforms: { ...env, ...uniforms },
    ...options
  })
}
export const paint = shader(
  `
  void main(){
    if(world.y<-.53)discard;
    vec3 N=normalize(norm);
    vec3 L=normalize(vec3(-.6,1.,.42));
    vec3 V=normalize(cameraPosition-world);
    vec3 H=normalize(L+V);
    float diffuse=sat(dot(N,L)*.58+.48);
    float shine=pow(sat(dot(H,N)),24.);
    vec3 c=vcol;
    if(c.r<0.){c=leaf*(-c.r);}
    float lit=smoothstep(.86,1.,c.r)*smoothstep(.6,.9,c.g)*(1.-smoothstep(.34,.6,c.b));
    float height=smoothstep(-.60,-.44,world.y);
    vec3 ambient=mix(vec3(.48,.55,.68),vec3(.76,.84,.89),.5+.5*N.y);
    c*=mix(ambient,vec3(1.11,1.055,.99),diffuse)*light;
    c+=shine*.068*light;
    c*=1.-vec3(.37,.26,.15)*shadow(N);
    c=mix(c,vec3(.88,.97,.99)*(.78+.25*diffuse),snow*smoothstep(.38,.65,N.y)*sat(world.y*.8));
    c+=glow*lit*.38;
    c*=mix(vec3(.49,.64,.72),vec3(1.),height);
    gl_FragColor=vec4(mist(c),1.);
  }`,
  { side: T.DoubleSide }
)

export function item(geo, mat = paint, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  if (!mat.transparent) {
    m.layers.enable(1)
    m.layers.enable(2)
  }
  return m
}
const up = new T.Vector3(0, 1, 0)
// Bake clusters of small solids together. Store artist colors in display space.
export class Clay {
  constructor() {
    this.pos = []
    this.n = []
    this.c = []
    this.uv = []
    this.idx = []
  }
  add(g, col, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rot = null) {
    const b = this.pos.length / 3,
      attr = g.attributes
    const p = attr.position,
      n = attr.normal
    const q = rot?.isQuaternion ? rot : rot ? new T.Quaternion().setFromEuler(new T.Euler(...rot)) : null
    const a = new T.Vector3(),
      v = new T.Vector3()
    const base = typeof col === 'number' ? rgb(col) : col
    for (let i = 0; i < p.count; i++) {
      a.fromBufferAttribute(p, i)
      v.fromBufferAttribute(n, i)
        .set(v.x / sx, v.y / sy, v.z / sz)
        .normalize()
      const color = typeof col === 'function' ? col(a, v, i) : base
      a.set(a.x * sx, a.y * sy, a.z * sz)
      if (q) {
        a.applyQuaternion(q)
        v.applyQuaternion(q)
      }
      this.pos.push(a.x + x, a.y + y, a.z + z)
      this.n.push(v.x, v.y, v.z)
      this.c.push(color.x, color.y, color.z)
      if (attr.uv) this.uv.push(attr.uv.getX(i), attr.uv.getY(i))
      else this.uv.push(0, 0)
    }
    if (g.index) for (const i of g.index.array) this.idx.push(i + b)
    else for (let i = 0; i < p.count; i++) this.idx.push(b + i)
    return this
  }
  oval(col, x, y, z, rx, ry, rz, rot = null, detail = 12) {
    return this.add(
      unitBall(compact ? Math.max(5, Math.round(detail * 0.6)) : detail),
      col,
      x,
      y,
      z,
      rx,
      ry,
      rz,
      rot
    )
  }
  tube(col, a, b, r0, r1 = r0, sides = 10) {
    const d = new T.Vector3(...b).sub(new T.Vector3(...a))
    return this.add(
      new T.CylinderGeometry(r1, r0, d.length(), compact ? Math.max(3, Math.ceil(sides * 0.74)) : sides),
      col,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      1,
      1,
      1,
      new T.Quaternion().setFromUnitVectors(up, d.normalize())
    )
  }
  box(col, x, y, z, sx, sy, sz, rot = null) {
    return this.add(cube, col, x, y, z, sx, sy, sz, rot)
  }
  geo() {
    const geo = new T.BufferGeometry()
    for (const [name, data, size] of [
      ['position', this.pos, 3],
      ['normal', this.n, 3],
      ['tint', this.c, 3],
      ['uv', this.uv, 2]
    ])
      geo.setAttribute(name, new T.Float32BufferAttribute(data, size))
    geo.setIndex(this.idx)
    return geo
  }
  mesh(mat = paint) {
    return item(this.geo(), mat)
  }
}
const balls = new Map(),
  cube = new T.BoxGeometry()
export function unitBall(detail) {
  if (!balls.has(detail))
    balls.set(detail, new T.SphereGeometry(1, detail, Math.max(3, Math.floor(detail * 0.68))))
  return balls.get(detail)
}
export function canvasTexture(size, draw) {
  let c = document.createElement('canvas')
  c.width = c.height = size
  let ctx = c.getContext('2d')
  draw(ctx, size)
  let t = new T.CanvasTexture(c)
  t.anisotropy = 4
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}

const plane = new T.PlaneGeometry(2, 2)
const soft = new Map()
export function decal(kind, x, y, z, sx, sz, c = 0xffffff, a = 1) {
  let mat = soft.get(kind + ' ' + c + ' ' + a)
  if (!mat) {
    const formula = {
      shade: '(1.-smoothstep(.18,1.,d))*.8+(1.-smoothstep(.36,.74,d))*.2',
      soft: 'pow(max(0.,1.-d*d),3.)',
      ring: '(1.-smoothstep(.95,.98,d))*smoothstep(.85,.93,d)',
      wave: '((1.-smoothstep(.96,.98,d))*smoothstep(.91,.95,d)+.48*(1.-smoothstep(.86,.88,d))*smoothstep(.82,.86,d))*(.58+.4*sin(d*20.+tex.x*10.+sin(tex.y*14.)))'
    }
    mat = shader(
      `uniform vec3 base;uniform float alpha;
      void main(){
        float d=length(tex*2.-1.);
        float a=${formula[kind]};
        gl_FragColor=vec4(base,a*alpha*(1.-haze()));
      }`,
      { transparent: true, depthWrite: false },
      { base: { value: rgb(c) }, alpha: { value: a } }
    )
    soft.set(kind + ' ' + c + ' ' + a, mat)
  }
  let m = item(plane, mat, x, y, z)
  m.rotation.x = -Math.PI / 2
  m.scale.set(sx, sz, 1)
  m.renderOrder = kind === 'wave' ? 3 : 1
  return m
}
export function separate(m) {
  m.material = m.material.clone()
  Object.assign(m.material.uniforms, env)
  return m.material.uniforms
}

// Seamless multiscale noise. The blue channel holds ridges of a cellular
// field for sunlight focused by the wavelets.
function waterNoise() {
  let rng = random(614),
    size = 512,
    data = new Uint8Array(size * size * 4)
  const fields = Array.from({ length: 7 }, (_, i) => Float32Array.from({ length: 4 << (i * 2) }, rng))
  const val = (k, x, y) => {
    let a = fields[k],
      n = 2 << k,
      X = Math.floor(x * n),
      Y = Math.floor(y * n),
      u = x * n - X,
      v = y * n - Y
    u = u * u * (3 - 2 * u)
    v = v * v * (3 - 2 * v)
    const sample = (x, y) => a[(x & (n - 1)) + n * (y & (n - 1))]
    return (
      ((1 - u) * sample(X, Y) + u * sample(X + 1, Y)) * (1 - v) +
      ((1 - u) * sample(X, Y + 1) + u * sample(X + 1, Y + 1)) * v
    )
  }
  let dots = Float32Array.from({ length: 512 }, rng)
  for (let j = 0, p = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      let x = i / size,
        y = j / size
      let n =
        0.42 * val(1, x, y) +
        0.28 * val(2, x, y) +
        0.17 * val(3, x, y) +
        0.09 * val(4, x, y) +
        0.04 * val(6, x, y)
      let f = 0.55 * val(3, x, y) + 0.28 * val(4, x, y) + 0.17 * val(5, x, y)
      let a = 100,
        b = 100,
        u = x * 16 + n * 2,
        v = y * 16 + f
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          let X = Math.floor(u) + dx,
            Y = Math.floor(v) + dy
          let h = ((X & 15) + 16 * (Y & 15)) * 2
          let d = (X + 0.15 + dots[h] * 0.7 - u) ** 2 + (Y + 0.15 + dots[h + 1] * 0.7 - v) ** 2
          if (d < a) {
            b = a
            a = d
          } else if (d < b) b = d
        }
      data[p++] = n * 255
      data[p++] = f * 255
      data[p++] = 255 * Math.pow(Math.max(0, 1 - Math.sqrt(b) + Math.sqrt(a)), 8)
      data[p++] = rng() * 255
    }
  let t = new T.DataTexture(data, size, size)
  t.needsUpdate = true
  t.generateMipmaps = true
  t.minFilter = T.LinearMipMapLinearFilter
  t.magFilter = T.LinearFilter
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
export function pond() {
  const material = shader(
    `
    uniform sampler2D noiseTex, mirror;uniform vec2 screen;
    void main(){
      vec2 p=world.xz;
      vec2 t=clock*vec2(.018,.012);
      vec4 a=texture2D(noiseTex,p*vec2(.038,.075)+t*.5);
      vec4 b=texture2D(noiseTex,p*vec2(.063,.145)-t);
      vec4 w=texture2D(noiseTex,p*vec2(.059,.063)+.086*a.rg+.048*b.gr+t*.3);
      vec4 f=texture2D(noiseTex,p*vec2(.119,.085)+.054*b.gr-t*.28);
      float d=smoothstep(.11,.88,.56*a.r+.48*w.r);
      vec3 col=mix(deep,shallow,d);
      col=mix(col,deep,smoothstep(5.,13.,abs(p.x))*.69);
      col+=.095*(w.b*f.r+f.b*a.r)*gleam;
      col+=.13*(b.g-.45)+.04*(a.a-.5);
      col+=smoothstep(.58,.8,a.g*.47+.53*b.g)*.19*gleam;
      vec4 wave=texture2D(noiseTex,p*vec2(.28,.82)+.09*a.gr+2.*t);
      float flake=smoothstep(.677,.754,wave.g*.48+.28*b.r+.24*a.g);
      col=mix(col,gleam,flake*.94);
      col=mix(col,gleam,smoothstep(.7,.77,b.g*.65+.35*wave.r)*.63);
      vec2 uv=gl_FragCoord.xy/screen;
      uv.y=1.-uv.y;
      vec2 distort=(a.gr+b.gr*.5+wave.rg*.44-vec2(.97))*vec2(.026,.043);
      vec4 reflection=texture2D(mirror,uv+distort);
      col=mix(col,reflection.rgb*vec3(.78,.98,1.02),reflection.a*mix(.31,.68,smoothstep(8.,30.,cameraPosition.z-world.z)));
      col*=1.-vec3(.39,.32,.21)*shadow(vec3(0.,1.,0.));
      gl_FragColor=vec4(mist(col),1.);
    }
  `,
    {},
    { noiseTex: { value: waterNoise() }, mirror: { value: null }, screen: { value: new T.Vector2() } }
  )
  let m = item(new T.PlaneGeometry(145, 135), material, 0, WATER, 0)
  m.rotation.x = -Math.PI / 2
  m.layers.disable(1)
  const target = new T.WebGLRenderTarget(1, 1)
  const mirror = new T.PerspectiveCamera()
  mirror.layers.set(1)
  material.uniforms.mirror.value = target.texture
  m.reflect = (renderer, scene, camera) => {
    const screen = renderer.getDrawingBufferSize(material.uniforms.screen.value)
    target.setSize(Math.floor(screen.x * 0.42), Math.floor(screen.y * 0.42))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.position.copy(camera.position)
    mirror.position.y = 2 * WATER - camera.position.y
    mirror.rotation.copy(camera.rotation)
    mirror.rotation.x *= -1
    mirror.rotation.z *= -1
    const bg = scene.background
    scene.background = null
    renderer.setClearColor(0, 0)
    renderer.setRenderTarget(target)
    renderer.render(scene, mirror)
    renderer.setRenderTarget(null)
    scene.background = bg
  }
  return m
}

// A small sun camera follows the player so the important part of the pond
// always gets the full resolution of the shadow texture.
export function sunlight(low) {
  const size = low ? 640 : 1536
  const depth = new T.DepthTexture(size, size, T.UnsignedIntType)
  depth.minFilter = depth.magFilter = T.LinearFilter
  depth.compareFunction = T.LessEqualCompare
  const target = new T.WebGLRenderTarget(size, size, { depthTexture: depth })
  const camera = new T.OrthographicCamera(-15, 15, 15, -15, 2, 60)
  camera.layers.set(2)
  const mat = new T.MeshDepthMaterial({ side: T.DoubleSide, colorWrite: false })
  env.sunDepth.value = depth
  return (renderer, scene, z) => {
    const center = z - 6.8
    camera.position.set(-15, 27, center + 8.5)
    camera.lookAt(0, 0, center)
    camera.updateMatrixWorld()
    env.sunMatrix.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    scene.overrideMaterial = mat
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    scene.overrideMaterial = null
  }
}

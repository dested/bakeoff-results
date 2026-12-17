import { CanvasLayer } from './canvas.mjs';
import { progress } from './sim.mjs';
import { dice } from './maps.mjs';
const TAU = 2 * Math.PI;
const C = Math.cos,
  S = Math.sin,
  sqrt = Math.sqrt;
export const inks = ['#4cf6ff', '#ff7259', '#ffce57', '#be92ff', '#75ffac', '#ff83c5', '#a4b8d1'];
// Linear additive inks for plasma and units
const colors = [
  [0.04, 0.84, 1],
  [1, 0.182, 0.084],
  [1, 0.61, 0.068],
  [0.53, 0.225, 1],
  [0.14, 1, 0.41],
  [1, 0.155, 0.505],
  [0.43, 0.59, 0.82],
];
const ink = (i) => inks[i < 0 ? 6 : i],
  rgb = (i) => colors[i < 0 ? 6 : i];
const clamp = (x) => Math.max(0, Math.min(1, x));
function smooth(x) {
  x = clamp(x);
  return x * x * (3 - 2 * x);
}
const vert = `#version 300 es
precision highp float;
layout(location=0) in vec2 center;
layout(location=1) in vec3 size;
layout(location=2) in vec4 tint;
layout(location=3) in vec2 meta;
uniform vec2 viewport;
uniform vec2 origin;
out vec2 q;
out vec4 color;
out vec2 info;
void main(){
  vec2 pos=vec2(float((gl_VertexID&1)*2-1),float((gl_VertexID>>1)*2-1));
  float s=sin(size.z),c=cos(size.z);
  vec2 p=center+mat2(c,s,-s,c)*(size.xy*pos);
  gl_Position=vec4(((p+origin)/viewport*2.-1.)*vec2(1,-1),0.,1.);
  q=pos;
  color=tint;
  info=meta;
}`;
const common = `#version 300 es
precision highp float;
in vec2 q;
in vec4 color;
in vec2 info;
out vec4 frag;
uniform float clock;
`;
const particles =
  common +
  `
void main(){
  float d=dot(q,q);
  float mask=max(0.,1.-d);
  vec3 c=color.rgb;
  if(info.x<.5){
    // Little incandescent filaments with a soft halo.
    vec2 p=q*vec2(1.,info.y);
    float core=exp(-8.*dot(p,p));
    float haze=exp(-4.*d);
    frag=vec4((c*(core*1.3+haze*.39)+vec3(core*.56))*color.a*mask,0.);
  }else if(info.x<1.5){
    frag=vec4(c*color.a*mask*mask*exp(-4.*d),0.);
  }else{
    float dist=length(q);
    float ring=exp(-abs(dist-.82)*info.y);
    frag=vec4(c*ring*color.a,0.);
  }
}`;
// Moving plasma, turbulent chromosphere and diffraction
const solar =
  common +
  `
uniform sampler2D grain;
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 return texture(grain,(i+.5+f*f*(3.-2.*f))/256.).x;
}
float gas(vec2 p){
 mat2 m=mat2(1.74,1.2,-1.2,1.74);
 float f=.49*noise(p);
 p=m*p; f+=.28*noise(p);
 p=m*p; f+=.15*noise(p);
 p=m*p; f+=.08*noise(p);
 return f;
}
void main(){
  vec2 p=q*4.4;
  float r=length(p),u=max(0.,r-1.);
  float t=clock*.19+info.x;
  float power=color.a;
  vec3 c=color.rgb;
  float falloff=exp(-1.82*u)*.30+exp(-u*.95)*.09;
  float streak=exp(-abs(p.y)*30.-abs(p.x)*.75)*.34+exp(-abs(p.x)*23.-abs(p.y)*1.2)*.1;
  vec3 result=c*(falloff+streak)*power;
  float alpha=0.;
  if(r<2.25){
    vec2 v=p/max(.001,r);
    float billow=gas(v*9.+r*3.+t);
    float h=gas(v*25.+vec2(t,-t)+billow*3.);
    float flicker=(.29+.71*h);
    result+=c*(exp(-u*(14.-billow*7.))*1.15+exp(-u*(15.-10.*h))*h*h*3.)*flicker*power;
    result+=vec3(.85,.91,1.)*exp(-abs(r-1.)*24.)*flicker*min(1.,power);
    if(r<1.05){
      vec2 xy=p/(1.+sqrt(max(0.,1.-r*r)))*4.;
      float n=gas(xy+vec2(.17*t,3.1));
      float b=gas(xy*3.+n*3.+t*.55);
      float threads=gas(xy*5.+vec2(n,b)*3.+t);
      float lava=clamp(n*.64+threads*.52+b*.61-.4,0.,1.);
      vec3 surface;
      if(info.y>.5){
        float heat=pow(lava,3.)*2.5;
        surface=c*(.76+.46*lava)+vec3(.81,.94,.99)*heat+vec3(.12*max(0.,1.-r));
      }else{
        surface=c*(.28+lava*.88)+vec3(.36,.42,.56)*pow(lava,3.);
        surface+=vec3(.16,.2,.3)*pow(r,2.);
      }
      surface+=vec3(.85,.97,1.)*(pow(r,14.)*.83+.16*threads);
      alpha=1.-smoothstep(.968,1.026,r);
      result=mix(result,surface,alpha);
    }
  }
  frag=vec4(result,alpha);
}`;

class Layer {
  constructor(gl, source) {
    const program = (this.program = gl.createProgram());
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vert],
      [gl.FRAGMENT_SHADER, source],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(program, s);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    this.origin = gl.getUniformLocation(program, 'origin');
    this.screen = gl.getUniformLocation(program, 'viewport');
    this.clock = gl.getUniformLocation(program, 'clock');
    this.data = new Float32Array(11 * 4096);
    this.buffer = gl.createBuffer();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    let offset = 0;
    [2, 3, 4, 2].forEach((n, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 44, offset);
      gl.vertexAttribDivisor(i, 1);
      offset += 4 * n;
    });
    this.index = 0;
  }
  add(x, y, rx, ry, angle, c, a, kind = 0, b = 1.45) {
    let d = this.data,
      i = this.index;
    if (i === d.length) {
      this.data = new Float32Array(i * 2);
      this.data.set(d);
      d = this.data;
    }
    d[i++] = x;
    d[i++] = y;
    d[i++] = rx;
    d[i++] = ry;
    d[i++] = angle;
    d[i++] = c[0];
    d[i++] = c[1];
    d[i++] = c[2];
    d[i++] = a;
    d[i++] = kind;
    d[i++] = b;
    this.index = i;
  }
  glow(x, y, r, c, a) {
    this.add(x, y, r, r, 0, c, a, 1);
  }
  draw(gl, w, h, t, opaque = false) {
    if (!this.index) return;
    gl.bindVertexArray(this.vao);
    gl.useProgram(this.program);
    gl.uniform2f(this.screen, w, h);
    gl.uniform2f(this.origin, gl.ox, gl.oy);
    gl.uniform1f(this.clock, t);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.subarray(0, this.index), gl.STREAM_DRAW);
    gl.blendFuncSeparate(gl.ONE, opaque ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.index / 11);
    this.index = 0;
  }
}
const ids = new Float32Array(65536 * 4);
const rand = dice('dust');
for (let i = 0; i < ids.length; i++) ids[i] = rand();

function orbit(out, s, id, t, hot) {
  const idx = (id & 65535) * 4;
  const u = ids[idx],
    v = ids[idx + 1],
    w = ids[idx + 2],
    z = ids[idx + 3];
  const strand = id % 3;
  const r = s.r + 8 + sqrt(s.r / 25) * (8 + u * 36 + z * 12);
  const sp = (hot ? 1.1 : 0.46) * Math.pow(56 / r, 1.5) * (0.81 + w * 0.37);
  const phase = t * sp + v * TAU;
  const phi = s.i * 3.7 + strand * 2.094 + t * 0.08;
  const size = r * (0.97 + 0.065 * S(phase * 3 + phi) + 0.055 * S(t + z * 10));
  const rx = C(phase) * size,
    ry = S(phase) * size * (0.57 + 0.35 * w);
  const c = C(phi),
    d = S(phi);
  out.x = s.x + rx * c - ry * d;
  out.y = s.y + (rx * d + ry * c) * 0.86;
  out.angle = phi + phase + 1.571;
  return out;
}

export function arc(a, b) {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  return (a.i > b.i ? 1 : -1) * ((a.i + b.i) % 3 ? 1 : -1) * Math.min(112, d * 0.145);
}
export function path(out, a, b, p) {
  const vx = b.x - a.x,
    vy = b.y - a.y;
  const d = Math.hypot(vx, vy) || 1;
  const h = 4 * arc(a, b) * p * (1 - p);
  out.x = a.x + vx * p - (vy * h) / d;
  out.y = a.y + vy * p + (vx * h) / d;
  return out;
}
const aux = {};
function flight(out, f, j, p, t) {
  const a = f.from,
    b = f.to,
    id = f.units[j],
    i = (id & 65535) * 4;
  if (p < 0) return orbit(out, a, id, t, true);
  const u = ids[i],
    v = ids[i + 1],
    z = ids[i + 2],
    w = ids[i + 3];
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const dist = d * p,
    rem = d - dist;
  const offset = 4 * arc(a, b);
  const x = dx / d,
    y = dy / d;
  const wave = dist * 0.022 + t * 1.65 + f.id * 2;
  const strand = (id % 3) * 2.094;
  const env = smooth(dist / 112) * smooth(rem / 120);
  const r = (13 + 13 * u) * S(wave * 0.89 + strand + 0.46 * z) + 8 * C(wave * 0.47) + 10 * (w - 0.5);
  const h = offset * p * (1 - p) + r * env + (v + u - 1) * 22 * (0.45 + 0.55 * env);
  const length = dist + (u - 0.5) * 17 - b.r * (1 - smooth(rem / 108));
  out.x = a.x + length * x - h * y;
  out.y = a.y + length * y + h * x;
  out.angle = Math.atan2(y, x) + Math.atan(((1 - 2 * p) * offset) / d + 0.3 * env * C(wave * 0.89 + strand));
  if (p * f.travel < 0.59) {
    orbit(aux, a, id, t, true);
    const k = smooth((p * f.travel) / 0.59);
    out.x += (aux.x - out.x) * (1 - k);
    out.y += (aux.y - out.y) * (1 - k);
  }
  return out;
}
const space =
  common +
  `
uniform sampler2D sky;
void main(){
  vec2 uv=q;
  if(info.x>.5)uv.x=-uv.x;
  if(info.y>.5)uv.y=-uv.y;
  frag=texture(sky,uv*.5+.5);
}`;
export class Scene {
  constructor(canvas, overlay) {
    const gl = (this.gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    }));
    this.ctx = overlay.getContext('2d');
    if (!gl) {
      const ctx = (this.gl = canvas.getContext('2d', { alpha: false }));
      ctx.sky = new Image();
      ctx.sky.src = 'sky.webp';
      const layer = (type) =>
        Object.assign(new CanvasLayer(type), { add: Layer.prototype.add, glow: Layer.prototype.glow });
      this.back = layer('sky');
      this.halos = layer('particles');
      this.motes = layer('particles');
      this.suns = layer('sun');
      this.reset();
      this.resize();
      return;
    }
    this.back = new Layer(gl, space);
    this.halos = new Layer(gl, particles);
    this.motes = new Layer(gl, particles);
    this.suns = new Layer(gl, solar);
    gl.enable(gl.BLEND);
    const texture = () => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return tex;
    };
    this.grain = texture();
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.R8,
      256,
      256,
      0,
      gl.RED,
      gl.UNSIGNED_BYTE,
      Uint8Array.from(ids.subarray(0, 65536), (x) => x * 255)
    );
    this.bg = texture();
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([3, 7, 17, 255])
    );
    const image = new Image();
    image.src = 'sky.webp';
    image.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, this.bg);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    };
    this.reset();
    this.resize();
  }
  reset() {
    this.time = 0;
    this.finish = null;
    this.lastCapture = null;
    this.fx = [];
    this.rings = [];
    this.entrance = new Map();
    this.flare = [];
    this.shades = [];
    this.twinkle = [];
    for (let i = 0; i < 145; i++) this.twinkle.push([rand(), rand(), rand(), rand()]);
  }
  resize() {
    const w = innerWidth,
      h = innerHeight;
    this.portrait = w / h < 0.94;
    const scale = Math.min(devicePixelRatio, 2, 2680 / Math.max(w, h));
    for (const c of [this.gl.canvas, this.ctx.canvas]) {
      c.width = Math.round(w * scale);
      c.height = Math.round(h * scale);
    }
    const fieldW = this.portrait ? 800 : 1600,
      fieldH = this.portrait ? 1600 : 800;
    const headroom = this.portrait ? (w > 600 ? 152 : 196) : Math.min(191, Math.max(136, h * 0.19), h * 0.29);
    const zoom = (this.zoom = Math.min(w / fieldW, (h - headroom) / fieldH));
    this.W = w / zoom;
    this.H = h / zoom;
    const shift = this.portrait ? (w > 600 ? -14 : 0) : Math.max(-14, -h * 0.014);
    this.gl.ox = (this.W - fieldW) / 2;
    this.gl.oy = (this.H - fieldH) / 2 + shift / zoom;
    this.gl.viewport?.(0, 0, this.gl.canvas.width, this.gl.canvas.height);
    this.ctx.setTransform(
      zoom * scale,
      0,
      0,
      zoom * scale,
      this.gl.ox * zoom * scale,
      this.gl.oy * zoom * scale
    );
    this.fx = [];
    this.rings = [];
    this.entrance.clear();
  }
  layout(game) {
    const variant =
      game.map.seed === undefined
        ? ['First Light', 'Crossfire'].includes(game.map.name)
          ? 0
          : 1 + (game.map.sides % 3)
        : Math.floor(dice(game.map.seed)() * 4);
    this.flip = [variant & 1, variant >> 1];
    for (const s of game.stars) {
      const [x, y] = game.map.nodes[s.i];
      s.x = this.portrait ? 800 - y : x;
      s.y = this.portrait ? x : y;
    }
    // Give each local count a stable spot outside its orbit. Use a diagonal
    // when a lower neighbour or control would obscure the preferred spot.
    const pixel = Math.max(1, 1 / this.zoom);
    const scale = Math.max(1, Math.min(2.8, pixel * 0.89));
    const unit = Math.max(18, pixel * 13.5);
    const placed = [];
    const obstacles = [...document.querySelectorAll('header > *, footer > *, #hint')].map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width / 2, h: r.height / 2 };
    });
    const labels = (this.positions = []);
    for (const star of game.stars) {
      let min = Infinity;
      const ring = star.r + 28 + star.k * 7;
      for (const a of [0, -0.86, 0.86, -1.57, 1.57, -2.3, 2.3, Math.PI]) {
        const x = star.x + S(a) * (ring + 32 * scale);
        const y = star.y + C(a) * (ring + 26 * scale);
        const px = (x + this.gl.ox) * this.zoom,
          py = (y + this.gl.oy) * this.zoom;
        const w = unit * this.zoom * 1.22,
          h = unit * this.zoom;
        let cost = Math.abs(a);
        if (px < w || px > innerWidth - w || py < h || py > innerHeight - h) cost += 10000;
        for (const o of obstacles)
          if (Math.abs(o.x - px) < w + o.w + 6 && Math.abs(o.y - py) < h + o.h + 5) cost += 2500;
        for (const point of game.stars)
          if (point !== star) {
            const r = point.r + 28 + point.k * 7;
            const dist = Math.hypot(x - point.x, y - point.y) - r;
            cost += Math.max(0, unit * 1.15 - dist);
          }
        for (const l of placed)
          if (Math.abs(x - l.x) < unit * 2.6 && Math.abs(y - l.y) < unit * 2) cost += 500;
        if (cost < min) {
          min = cost;
          labels[star.i] = { x, y: y - unit * 0.28 };
        }
      }
      placed.push(labels[star.i]);
    }
  }
  world(x, y) {
    return { x: x / this.zoom - this.gl.ox, y: y / this.zoom - this.gl.oy };
  }
  burst(x, y, c, n, speed, life) {
    for (let i = 0; i < n; i++) {
      const a = TAU * rand(),
        v = speed * (0.32 + rand());
      this.fx.push({ x, y, c, t: this.time, a, v, life: life * (0.35 + rand()) });
    }
  }
  event(type, f, id, old) {
    const s = f.to,
      c = rgb(f.side),
      t = this.time;
    if (type === 'birth') {
      this.entrance.set(id, { x: f.x, y: f.y, t, life: 0.65 });
    } else if (type === 'send') {
      this.rings.push({ x: f.from.x, y: f.from.y, t, r: f.from.r, c, life: 0.66, d: 58 });
    } else if (type === 'cross') {
      const p = progress(f, f.head, this.sim);
      const v = path({}, f.from, s, clamp(p));
      this.burst(v.x, v.y, c, 3, 76, 0.43);
      this.burst(v.x, v.y, rgb(id.side), 3, 86, 0.43);
    } else {
      const v = flight({}, f, f.head - 1, 1, t);
      if (type === 'hit') {
        this.burst(v.x, v.y, c, 2, 96, 0.41);
        this.burst(v.x, v.y, rgb(s.owner), 2, 102, 0.44);
        this.flare[s.i] = t;
      } else {
        if (type === 'join') this.entrance.set(id, { x: v.x, y: v.y, t, life: 0.79 });
        if (type === 'capture') {
          this.lastCapture = s;
          this.burst(s.x, s.y, c, 115, 175, 0.89);
          this.rings.push({ x: s.x, y: s.y, t, r: s.r, c, life: 1.45, d: 153, capture: true });
        }
      }
    }
  }
  render(game, dt, sub, focus) {
    this.time += dt;
    const t = this.time,
      gl = this.gl,
      { W, H, halos, suns, motes } = this;
    const pixel = Math.max(1, 1 / this.zoom);
    this.sim = game.time + sub;
    const bg = Math.max(W, (16 * H) / 9);
    gl.bindTexture?.(gl.TEXTURE_2D, this.bg);
    this.back.add(W * 0.5 - gl.ox, H * 0.5 - gl.oy, bg * 0.5, bg * 0.28125, 0, colors[0], 1, ...this.flip);
    this.back.draw(gl, W, H, t, true);
    gl.bindTexture?.(gl.TEXTURE_2D, this.grain);
    for (const [u, v, w, b] of this.twinkle) {
      const x = u * W - gl.ox,
        y = v * H - gl.oy;
      const a = Math.pow(0.5 + 0.5 * C(t * (b + 0.53) + w * 20), 3) * 0.6;
      halos.add(x, y, 2.6 * pixel, 2.6 * pixel, 0, colors[6], a);
      if (b > 0.85) halos.glow(x, y, 17 * pixel, colors[6], a * 0.27);
    }
    const v = {};
    const size = Math.min(2.1, Math.pow(pixel, 0.65));
    for (const s of game.stars) {
      const target = rgb(s.owner),
        hot = s.owner >= 0,
        r = s.r;
      const c = (this.shades[s.i] ??= target.slice());
      const k = gl.sky ? 1 : 1 - Math.exp(-dt * 10);
      for (let i = 0; i < 3; i++) c[i] += (target[i] - c[i]) * k;
      halos.glow(s.x, s.y, r * 7.7, c, hot ? 0.265 : 0.105);
      halos.add(s.x, s.y, r * 8, r * 0.29, 0, c, hot ? 0.22 : 0.08, 1);
      halos.add(s.x, s.y, r * 4, 0.88 * pixel, 0, c, hot ? 0.76 : 0.4, 1);
      const flash = clamp(1 - (t - this.flare[s.i]) / 0.25) || 0;
      suns.add(
        s.x,
        s.y,
        r * 4.4,
        r * 4.4,
        0,
        c,
        (hot ? 1.04 : 0.49) + flash * 0.56,
        s.i * 13.255,
        hot ? 1 : 0
      );
      let interceptor = null,
        threat = 0;
      for (const f of game.fleets) {
        if (f.to !== s || f.side === s.owner) continue;
        const count = Math.min(f.end - f.head, (this.sim + 0.49 - f.arrival) / f.gap - f.head);
        if (count > threat) {
          interceptor = f;
          threat = count;
        }
      }
      const contacts = interceptor ? Math.ceil(threat) : 0;
      const impact = {};
      let rank = s.n;
      for (const id of s.units) {
        rank--;
        orbit(v, s, id, t, hot);
        const join = this.entrance.get(id);
        if (join) {
          const j = smooth((t - join.t) / join.life);
          v.x = join.x + j * (v.x - join.x);
          v.y = join.y + j * (v.y - join.y);
        }
        if (rank < contacts) {
          const f = interceptor;
          flight(impact, f, f.head + rank, 1, t);
          const reach = 1 - smooth((f.arrival + (f.head + rank) * f.gap - this.sim) / 0.49);
          const dx = impact.x - v.x,
            dy = impact.y - v.y;
          v.x += dx * reach;
          v.y += dy * reach;
          v.angle = Math.atan2(dy, dx);
        }
        const a = ids[(id & 65535) * 4 + 3];
        const bright = (hot ? 0.83 : 0.48) * (0.5 + 0.72 * a + 0.22 * S(t * 3 + id));
        const k = (hot ? 3.36 : 2.74) * size;
        motes.add(v.x, v.y, k * (1.08 + a * 0.88), k, v.angle, c, bright, 0, 1.31);
      }
    }
    for (const [id, o] of this.entrance) if (t - o.t > o.life) this.entrance.delete(id);
    for (const f of game.fleets) {
      const c = rgb(f.side);
      for (let j = f.head; j < f.end; j++) {
        const p = progress(f, j, this.sim);
        flight(v, f, j, p, t);
        const k = size * (0.92 + ids[(f.units[j] & 65535) * 4 + 1] * 0.4);
        const flying = smooth((p * f.travel) / 0.6);
        const lum = ((0.7 + flying * 0.24) * k) / size;
        motes.add(v.x, v.y, k * (4.6 + 4.7 * flying), 3.18 * k, v.angle, c, lum, 0, 1.39);
        if (flying > 0.1) {
          const r = 11 * k * flying;
          motes.add(
            v.x - r * C(v.angle),
            v.y - r * S(v.angle),
            r * 1.77,
            k * 1.96,
            v.angle,
            c,
            0.23 * lum * flying,
            0,
            1.23
          );
          if (j % 5 === 0) halos.glow(v.x, v.y, 39, c, 0.165 * flying);
        }
      }
    }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const e = this.fx[i],
        p = (t - e.t) / e.life;
      if (p >= 1) {
        this.fx[i] = this.fx[this.fx.length - 1];
        this.fx.pop();
        continue;
      }
      const r = e.v * e.life * (2 * p - p * p);
      motes.add(
        e.x + C(e.a) * r,
        e.y + S(e.a) * r,
        size * (10 - 7 * p),
        2.21 * size,
        e.a,
        e.c,
        (1 - p) * 1.22
      );
    }
    if (game.winner !== null && !this.finish) {
      this.finish = t;
      const p = this.lastCapture ?? game.stars[0];
      for (const s of game.stars) {
        if (s.owner !== game.winner || s === p) continue;
        const delay = Math.hypot(s.x - p.x, s.y - p.y) / 1780;
        this.rings.push({
          x: s.x,
          y: s.y,
          t: t + delay,
          r: s.r,
          c: rgb(s.owner),
          life: 1.05,
          d: 102,
          echo: true,
        });
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const e = this.rings[i],
        p = (t - e.t) / e.life;
      if (p < 0) continue;
      if (p >= 1) {
        this.rings.splice(i, 1);
        continue;
      }
      if (e.echo) motes.glow(e.x, e.y, 200, e.c, 0.49 * (1 - p) ** 2);
      const r = (e.r + e.d * (1 - Math.pow(1 - p, 2))) * 1.22;
      motes.add(e.x, e.y, r, r, 0, e.c, (1 - p) * (e.capture ? 0.88 : 0.53), 2, r * 0.55);
      if (e.capture) {
        motes.glow(e.x, e.y, 258, e.c, (1 - p) ** 3 * 0.95);
        motes.add(e.x, e.y, 460, 10, 0, e.c, (1 - p) ** 5 * 1.6, 1);
      }
    }
    halos.draw(gl, W, H, t);
    suns.draw(gl, W, H, t, true);
    motes.draw(gl, W, H, t);
    this.labels(game, focus, pixel);
  }
  labels(game, ui, pixel) {
    const ctx = this.ctx,
      t = this.time;
    const scale = Math.max(1, Math.min(2.8, pixel * 0.89)),
      sz = Math.max(18, pixel * 13.5);
    ctx.clearRect(-this.gl.ox - 1, -this.gl.oy - 1, this.W + 2, this.H + 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineCap = 'round';
    const circle = (x, y, r, c, alpha, l = 1, a = 0, b = TAU) => {
      ctx.beginPath();
      ctx.arc(x, y, r, a, b);
      ctx.lineWidth = l * pixel;
      ctx.strokeStyle = c;
      ctx.globalAlpha = alpha;
      ctx.stroke();
    };
    for (const s of game.stars) {
      const c = ink(s.owner),
        hot = s.owner >= 0;
      const active = s === ui.from || s === ui.over;
      const x = s.x,
        y = s.y,
        r = s.r + 28 + s.k * 7;
      circle(x, y, r, c, active ? 0.64 : hot ? 0.28 : 0.23, active ? 1.15 : 0.83);
      const phase = s.i * 2.51 + t * 0.14;
      for (let i = 0; i < 3; i++) {
        const a = phase + (i * TAU) / 3;
        circle(x, y, r + 4, c, hot ? 0.42 : 0.22, 0.94, a, a + 0.29);
      }
      if (active) {
        const color = s === ui.from ? inks[0] : '#fff';
        for (let i = 0; i < 4; i++) {
          const a = (TAU * i) / 4 - t * 0.4;
          circle(x, y, r + 9, color, 0.92, 2, a, a + 0.69);
        }
        circle(x, y, r + 9, color, 0.26);
      }
      const { x: labelX, y: bottom } = this.positions[s.i];
      ctx.globalAlpha = 1;
      ctx.font = '550 ' + sz + 'px Outfit';
      ctx.fillStyle = hot ? '#fff' : '#d2dbed';
      ctx.shadowColor = '#020614';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 1;
      ctx.fillText(s.n, labelX, bottom);
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = c;
      for (let i = 0; i < s.k; i++) {
        const u = labelX + (i - (s.k - 1) * 0.5) * 8 * scale,
          v = bottom + sz * 0.9,
          r = 2.48 * scale;
        ctx.beginPath();
        ctx.moveTo(u - r, v);
        ctx.lineTo(u, v - r);
        ctx.lineTo(u + r, v);
        ctx.lineTo(u, v + r);
        ctx.fill();
      }
    }
    if (!ui.watch || ui.details) {
      // Read the opposing orders from the same information that the pilots use.
      // Put the count beside the stream and slide it away from star counts.
      const occupied = this.positions.slice();
      const h = Math.max(12, pixel * 10);
      ctx.font = '550 ' + Math.max(13, pixel * 11) + 'px Outfit';
      for (const f of game.fleets) {
        const active = f.to === ui.over || f.from === ui.over || ui.details;
        const mid = progress(f, (f.head + f.end - 1) * 0.5, this.sim);
        const a = f.from,
          b = f.to;
        if (active) {
          const midPoint = path({}, a, b, 0.5);
          ctx.globalAlpha = 0.68;
          ctx.lineWidth = pixel;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.quadraticCurveTo(
            2 * midPoint.x - (a.x + b.x) * 0.5,
            2 * midPoint.y - (a.y + b.y) * 0.5,
            b.x,
            b.y
          );
          ctx.setLineDash([2 * pixel, 6 * pixel]);
          ctx.lineDashOffset = -t * 25 * pixel;
          ctx.strokeStyle = ink(f.side);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        const v = path({}, a, b, Math.max(0.17, Math.min(mid, 0.82)));
        const angle = Math.atan2(b.y - a.y, b.x - a.x);
        const eta = Math.max(0, f.arrival + f.head * f.gap - this.sim);
        const text = String(f.end - f.head) + (active && eta > 0 ? ' · ' + eta.toFixed(1) + 's' : '');
        const w = ctx.measureText(text).width + h * 2.55;
        let x, y;
        for (const side of [-1, 1, -1.7, 1.7]) {
          x = v.x - side * S(angle) * h * 3.2;
          y = v.y + side * C(angle) * h * 3.2;
          if (!occupied.some((o) => Math.abs(o.x - x) < w && Math.abs(o.y - y) < h * 2.1)) break;
        }
        occupied.push({ x, y });
        const c = ink(f.side);
        ctx.globalAlpha = active ? 1 : 0.87;
        ctx.fillStyle = '#030c19d4';
        ctx.beginPath();
        ctx.roundRect(x - w / 2, y - h * 0.88, w, h * 1.76, h);
        ctx.fill();
        ctx.fillStyle = c;
        ctx.fillText(text, x + h * 0.42, y);
        ctx.save();
        ctx.translate(x - w / 2 + h * 0.86, y);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0.43 * h, 0);
        ctx.lineTo(-0.28 * h, -0.37 * h);
        ctx.lineTo(-0.17 * h, 0);
        ctx.lineTo(-0.28 * h, 0.37 * h);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    if (ui.over && !ui.from && ui.over.owner >= 0) {
      const a = ui.over;
      const rise = a.r + 28 + a.k * 7 + 20 * scale;
      const y =
        a.y - rise + this.gl.oy < 74 * pixel || this.positions[a.i].y < a.y - rise * 0.68
          ? a.y + rise + 36 * scale
          : a.y - rise;
      ctx.font = '500 ' + Math.max(14, 12 * pixel) + 'px Outfit';
      ctx.fillStyle = '#040f22cb';
      ctx.beginPath();
      ctx.roundRect(a.x - 36 * scale, y - 12 * scale, 72 * scale, 24 * scale, 10 * scale);
      ctx.fill();
      ctx.fillStyle = ink(a.owner);
      ctx.fillText(a.n >= a.capacity ? 'Full' : '+' + a.rate + ' / s', a.x, y);
    }
    if (ui.from && ui.cursor) {
      const a = ui.from,
        b = ui.over && ui.over !== a ? ui.over : { ...ui.cursor, i: 0 };
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 55) return;
      const p = path({}, a, b, 0.5);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(2 * p.x - (a.x + b.x) * 0.5, 2 * p.y - (a.y + b.y) * 0.5, b.x, b.y);
      ctx.strokeStyle = inks[0];
      ctx.lineWidth = 1.7 * pixel;
      ctx.setLineDash([4 * pixel, 7 * pixel]);
      ctx.lineDashOffset = -t * 31 * pixel;
      ctx.stroke();
      ctx.setLineDash([]);
      const count = ui.amount(a);
      const txt =
        count +
        '  ·  ' +
        (ui.over && ui.over !== a
          ? (game.distance[a.i][ui.over.i] + 0.12).toFixed(1) + 's'
          : ui.percent + '%');
      ctx.font = '550 ' + Math.max(14, pixel * 13) + 'px Outfit';
      const width = ctx.measureText(txt).width + 26 * scale;
      ctx.beginPath();
      ctx.roundRect(p.x - width / 2, p.y - 16 * scale, width, 32 * scale, 16 * scale);
      ctx.fillStyle = '#051626';
      ctx.fill();
      ctx.lineWidth = pixel;
      ctx.stroke();
      ctx.fillStyle = inks[0];
      ctx.fillText(txt, p.x, p.y);
    }
  }
}

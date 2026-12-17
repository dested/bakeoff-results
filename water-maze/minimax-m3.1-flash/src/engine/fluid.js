// GPU fluid engine: staggered (MAC) grid incompressible solver + millions of
// Lagrangian water particles, rendered as a refractive, specular surface.
//
//  grid fields (GPGPU, float textures)
//    u, v   : face centred velocity components (.x = current, .y = previous)
//    p      : pressure (Jacobi)      div  : divergence
//    curl   : vorticity              dens : particle density (splat target)
//    mask   : solid walls            sdf  : signed distance to walls + normal
//
//  particles: RGBA32F texture (x, y, vx, vy), 2048x2048 = 4.19M droplets.
//
//  World textures all use v = 1 - worldY/H  (v = 1 is the top of the world).

import {
  getContext, createProgram, createTexture, createFBO, bindTextures,
} from './glutil.js'
import {
  WORLD_W, WORLD_H, CELL, GRID_W, GRID_H,
  buildSolidMask, buildSDF, downsampleMask, TANK_BOTTOM, INLET_X0, INLET_X1,
  CHANNEL_Y0,
} from './maze.js'

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
#define GW ${GRID_W}
#define GH ${GRID_H}
uniform sampler2D uMask;
bool solidAt(ivec2 c){
  if(c.x<0||c.y<0||c.x>=GW||c.y>=GH) return true;
  return texelFetch(uMask,c,0).x > 0.5;
}
float hash11(float p){
  uint x = uint(int(p*8192.0) & 0x7fffffff);
  x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16;
  return float(x)/4294967296.0;
}
`

const QUAD_VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }`

// ---------------------------------------------------------------------------
// shaders
// ---------------------------------------------------------------------------

const FS_ADVECT_U = HEAD + `
in vec2 vUv;
uniform sampler2D uU, uV;
uniform float uDt, uH;
out vec4 o;
vec2 uvU(vec2 p){ return vec2((p.x/uH+0.5)/float(GW+1), p.y/uH/float(GH)); }
vec2 uvV(vec2 p){ return vec2(p.x/uH/float(GW), (p.y/uH+0.5)/float(GH+1)); }
void main(){
  int i = int(gl_FragCoord.x), j = int(gl_FragCoord.y);
  vec4 c = texelFetch(uU, ivec2(i,j), 0);
  vec2 pos = vec2(float(i)*uH, (float(j)+0.5)*uH);
  vec2 vel = vec2(texture(uU, uvU(pos)).x, texture(uV, uvV(pos)).x);
  vec2 prev = pos - uDt*vel;
  float u = texture(uU, clamp(uvU(prev), vec2(0.0), vec2(1.0))).x;
  if(solidAt(ivec2(i-1,j)) || solidAt(ivec2(i,j))) u = 0.0;
  o = vec4(u, c.x, 0.0, 0.0);
}`

const FS_ADVECT_V = HEAD + `
in vec2 vUv;
uniform sampler2D uU, uV;
uniform float uDt, uH, uGravity;
out vec4 o;
vec2 uvU(vec2 p){ return vec2((p.x/uH+0.5)/float(GW+1), p.y/uH/float(GH)); }
vec2 uvV(vec2 p){ return vec2(p.x/uH/float(GW), (p.y/uH+0.5)/float(GH+1)); }
void main(){
  int i = int(gl_FragCoord.x), j = int(gl_FragCoord.y);
  vec4 c = texelFetch(uV, ivec2(i,j), 0);
  vec2 pos = vec2((float(i)+0.5)*uH, float(j)*uH);
  vec2 vel = vec2(texture(uU, uvU(pos)).x, texture(uV, uvV(pos)).x);
  vec2 prev = pos - uDt*vel;
  float v = texture(uV, clamp(uvV(prev), vec2(0.0), vec2(1.0))).x + uGravity*uDt;
  if(solidAt(ivec2(i,j-1)) || solidAt(ivec2(i,j))) v = 0.0;
  o = vec4(v, c.x, 0.0, 0.0);
}`

const FS_CURL = HEAD + `
uniform sampler2D uU, uV;
uniform float uH;
out vec4 o;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  float dvdx = (texelFetch(uV, ivec2(c.x+1,c.y),0).x - texelFetch(uV, ivec2(c.x,c.y),0).x)/uH;
  float dudy = (texelFetch(uU, ivec2(c.x,c.y+1),0).x - texelFetch(uU, ivec2(c.x,c.y),0).x)/uH;
  o = vec4(dvdx-dudy, 0.0,0.0,0.0);
}`

const FS_VORT = HEAD + `
in vec2 vUv;
uniform sampler2D uCurl;
uniform float uH, uEps;
uniform int uAxis;
out vec4 o;
float curlAt(vec2 cell){ return texture(uCurl, cell/vec2(float(GW),float(GH))).x; }
void main(){
  int i = int(gl_FragCoord.x), j = int(gl_FragCoord.y);
  vec2 cell = (uAxis==0) ? vec2(float(i), float(j)+0.5) : vec2(float(i)+0.5, float(j));
  float w = curlAt(cell);
  float wx = curlAt(cell+vec2(1.0,0.0))-curlAt(cell-vec2(1.0,0.0));
  float wy = curlAt(cell+vec2(0.0,1.0))-curlAt(cell-vec2(0.0,1.0));
  vec2 g = vec2(wx,wy)*0.5;
  float gl = length(g);
  vec2 n = gl>1e-6 ? g/gl : vec2(0.0);
  vec2 f = uEps*uH*vec2(n.y*w, -n.x*w);
  o = vec4(uAxis==0 ? f.x : f.y, 0.0,0.0,0.0);
}`

const FS_DIV = HEAD + `
uniform sampler2D uU, uV;
uniform float uH;
out vec4 o;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  float uR = texelFetch(uU, ivec2(c.x+1,c.y),0).x;
  float uL = texelFetch(uU, ivec2(c.x,c.y),0).x;
  float vT = texelFetch(uV, ivec2(c.x,c.y+1),0).x;
  float vB = texelFetch(uV, ivec2(c.x,c.y),0).x;
  o = vec4((uR-uL+vT-vB)/uH, 0.0,0.0,0.0);
}`

const FS_JACOBI = HEAD + `
uniform sampler2D uP, uDiv;
uniform float uH;
out vec4 o;
void main(){
  ivec2 c = ivec2(gl_FragCoord.xy);
  float sum = 0.0, n = 0.0;
  if(!solidAt(c+ivec2(-1,0))){ sum += texelFetch(uP,c+ivec2(-1,0),0).x; n+=1.0; }
  if(!solidAt(c+ivec2( 1,0))){ sum += texelFetch(uP,c+ivec2( 1,0),0).x; n+=1.0; }
  if(!solidAt(c+ivec2(0,-1))){ sum += texelFetch(uP,c+ivec2(0,-1),0).x; n+=1.0; }
  if(!solidAt(c+ivec2(0, 1))){ sum += texelFetch(uP,c+ivec2(0, 1),0).x; n+=1.0; }
  float d = texelFetch(uDiv,c,0).x;
  float p = (sum - uH*uH*d)/max(n,1.0);
  o = vec4(p,0.0,0.0,0.0);
}`

const FS_PROJECT_U = HEAD + `
uniform sampler2D uU, uP;
uniform float uH;
out vec4 o;
void main(){
  int i = int(gl_FragCoord.x), j = int(gl_FragCoord.y);
  vec4 c = texelFetch(uU, ivec2(i,j),0);
  ivec2 cl = ivec2(i-1,j), cr = ivec2(i,j);
  float u = 0.0;
  if(!solidAt(cl) && !solidAt(cr)){
    float pR = texelFetch(uP,cr,0).x;
    float pL = texelFetch(uP,cl,0).x;
    u = c.x - (pR-pL)/uH;
  }
  o = vec4(u, c.y, 0.0, 0.0);
}`

const FS_PROJECT_V = HEAD + `
uniform sampler2D uV, uP;
uniform float uH;
out vec4 o;
void main(){
  int i = int(gl_FragCoord.x), j = int(gl_FragCoord.y);
  vec4 c = texelFetch(uV, ivec2(i,j),0);
  ivec2 cb = ivec2(i,j-1), ct = ivec2(i,j);
  float v = 0.0;
  if(!solidAt(cb) && !solidAt(ct)){
    float pT = texelFetch(uP,ct,0).x;
    float pB = texelFetch(uP,cb,0).x;
    v = c.x - (pT-pB)/uH;
  }
  o = vec4(v, c.y, 0.0, 0.0);
}`

// particle splat (also used for the visible water accumulation)
const VS_SPLAT = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
#define PW __PW__
#define GW __GW__
#define GH __GH__
uniform sampler2D uPart;
uniform float uH;
out float vSpeed;
out float vSeed;
uint hashU(uint x){ x ^= x>>16; x *= 0x7feb352du; x ^= x>>15; x *= 0x846ca68bu; x ^= x>>16; return x; }
void main(){
  int id = gl_VertexID;
  ivec2 tc = ivec2(id % PW, id / PW);
  vec4 P = texelFetch(uPart, tc, 0);
  vec2 cell = P.xy/uH;
  gl_Position = vec4(cell.x/float(GW)*2.0-1.0, cell.y/float(GH)*2.0-1.0, 0.0, 1.0);
  gl_PointSize = 2.0;
  vSpeed = length(P.zw);
  vSeed = float(hashU(uint(id)+17u))/4294967296.0;
}`

const FS_SPLAT = HEAD + `
in float vSpeed;
in float vSeed;
uniform float uWeight, uSparkle;
out vec4 o;
void main(){
  vec2 pc = gl_PointCoord - 0.5;
  float w = max(0.0, 1.0-2.0*abs(pc.x)) * max(0.0, 1.0-2.0*abs(pc.y));
  w *= uWeight * (1.0 + uSparkle*(vSeed-0.5));
  o = vec4(w, w*vSpeed, 0.0, 0.0);
}`

const FS_PARTICLES = HEAD + `
uniform sampler2D uPart, uU, uV, uDens, uSdf;
uniform float uDt, uH, uFlip, uPush, uD0, uRadius, uFriction, uRestitution, uMaxSpeed, uMaxPush;
uniform vec2 uWorld;
uniform vec4 uClick;
out vec4 o;
vec2 uvU(vec2 p){ return vec2((p.x/uH+0.5)/float(GW+1), p.y/uH/float(GH)); }
vec2 uvV(vec2 p){ return vec2(p.x/uH/float(GW), (p.y/uH+0.5)/float(GH+1)); }
void main(){
  ivec2 tc = ivec2(gl_FragCoord.xy);
  vec4 P = texelFetch(uPart, tc, 0);
  vec2 pos = P.xy;
  vec2 vel = P.zw;

  vec2 gNew = vec2(texture(uU, uvU(pos)).x, texture(uV, uvV(pos)).x);
  vec2 gOld = vec2(texture(uU, uvU(pos)).y, texture(uV, uvV(pos)).y);

  vec2 fl = gNew + (vel-gOld);
  vel = mix(gNew, fl, uFlip);
  float sp = length(vel);
  if(sp > uMaxSpeed) vel *= uMaxSpeed/sp;

  vec2 npos = pos + vel*uDt;

  // ---- wall collision (signed distance field) ----
  vec2 suv = vec2(npos.x/uWorld.x, npos.y/uWorld.y);
  vec4 s = texture(uSdf, suv);
  if(s.z < uRadius){
    vec2 nrm = s.xy;
    float nl = length(nrm);
    nrm = nl > 1e-5 ? nrm/nl : vec2(0.0,1.0);
    npos += nrm*(uRadius - s.z);
    float vn = dot(vel, nrm);
    vel -= nrm*vn*(1.0+uRestitution);
    vel *= uFriction;
  }

  // ---- anti-overlap push from the density field ----
  vec2 duv = vec2(npos.x/uWorld.x, npos.y/uWorld.y);
  vec2 dstep = vec2(uH/uWorld.x, uH/uWorld.y);
  float dc = texture(uDens, duv).x;
  float dl = texture(uDens, duv-vec2(dstep.x,0.0)).x;
  float dr = texture(uDens, duv+vec2(dstep.x,0.0)).x;
  float db = texture(uDens, duv-vec2(0.0,dstep.y)).x;
  float dtp= texture(uDens, duv+vec2(0.0,dstep.y)).x;
  float over = max(dc/uD0 - 1.0, 0.0);
  vec2 grad = vec2(dr-dl, dtp-db)*0.5;
  vec2 disp = -uPush*over*grad;
  float dlen = length(disp);
  if(dlen > uMaxPush) disp *= uMaxPush/dlen;
  npos += disp;

  // ---- outfall channel: a steady current carries the water away to the right
  if(npos.y > ${CHANNEL_Y0}.0){
    vel.x = max(vel.x, 900.0);
  }

  // ---- drained water is pumped back into the header tank ----
  if(npos.y > uWorld.y || npos.x < -4.0 || npos.x > uWorld.x+4.0){
    float r1 = hash11(float(tc.x)*0.7311 + float(tc.y)*1.9137);
    float r2 = hash11(float(tc.x)*1.1177 + float(tc.y)*0.3179 + 5.31);
    npos = vec2(mix(${INLET_X0}.0, ${INLET_X1}.0, r1), mix(2.0, ${TANK_BOTTOM - 10}.0, r2));
    vel = vec2(0.0, 40.0);
  }

  // ---- click burst: tank water is teleported to the clicked point ----
  if(uClick.z > 0.0 && pos.y < ${TANK_BOTTOM}.0){
    float sel = hash11(float(tc.x)*0.5171 + float(tc.y)*2.3171 + uClick.w*17.13);
    if(sel < uClick.z){
      float r1 = hash11(sel*91.7 + uClick.w);
      float r2 = hash11(sel*37.3 + uClick.w*3.1);
      float ang = r1*6.2831853;
      float rad = 24.0 + r2*150.0;
      npos = uClick.xy + vec2(cos(ang), sin(ang))*rad*0.4;
      vel = vec2(cos(ang), sin(ang))*rad*3.2 - vec2(0.0,300.0);
    }
  }

  o = vec4(npos, vel);
}`

const VS_INIT = `#version 300 es
precision highp float;
precision highp int;
in vec2 aPos;
out vec2 vUv;
void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }`

const FS_INIT = HEAD + `
#define PW __PW__
uniform float uSeed, uX0, uX1, uY0, uY1;
out vec4 o;
uint hashU(uint x){ x ^= x>>16; x *= 0x7feb352du; x ^= x>>15; x *= 0x846ca68bu; x ^= x>>16; return x; }
float rnd(uint x){ return float(hashU(x))/4294967296.0; }
void main(){
  ivec2 tc = ivec2(gl_FragCoord.xy);
  uint id = uint(tc.y*PW + tc.x);
  uint s = uint(uSeed)*2654435761u + 12345u;
  float r1 = rnd(id^s);
  float r2 = rnd(id+s+7919u);
  o = vec4(mix(uX0,uX1,r1), mix(uY0,uY1,r2), 0.0, 0.0);
}`

const FS_COMPOSITE = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec2 vUv;
uniform sampler2D uAccum, uMaze;
uniform vec2 uWorld;
uniform vec2 uTexel;
uniform float uTRef, uSpeedRef, uHeight, uTime, uReveal, uFlash;
uniform vec4 uPath[64];
uniform int uPathCount;
out vec4 o;

float hash12(vec2 p){
  vec3 p3 = fract(vec3(p.xyx)*0.1031);
  p3 += dot(p3, p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}

void main(){
  vec2 uv = vec2(vUv.x, 1.0-vUv.y);
  vec3 bg = texture(uMaze, uv).rgb;

  vec4 A = texture(uAccum, uv);
  float T = A.r;
  float S = A.g;

  float tl = texture(uAccum, uv-vec2(uTexel.x,0.0)).r;
  float tr = texture(uAccum, uv+vec2(uTexel.x,0.0)).r;
  float tb = texture(uAccum, uv-vec2(0.0,uTexel.y)).r;
  float tt = texture(uAccum, uv+vec2(0.0,uTexel.y)).r;
  vec2 g = vec2(tr-tl, tt-tb)*0.5;

  float depth = clamp(T/uTRef, 0.0, 1.0);
  float alpha = smoothstep(0.010, 0.075, depth);

  vec3 N = normalize(vec3(-g*uHeight, 1.0));
  vec3 L = normalize(vec3(-0.35, 0.62, 0.70));
  vec3 V = vec3(0.0,0.0,1.0);
  vec3 Hv = normalize(L+V);
  float diff = max(dot(N,L), 0.0);
  float spec = pow(max(dot(N,Hv),0.0), 90.0);
  float fres = pow(1.0-max(N.z,0.0), 4.0);

  vec2 off = N.xy*depth*0.06;
  vec3 refr = texture(uMaze, clamp(uv+off, vec2(0.002), vec2(0.998))).rgb;

  float spd = S/max(T, 1e-4);
  float foam = smoothstep(0.30, 1.05, spd/uSpeedRef) * smoothstep(0.30, 0.03, depth);

  vec3 shallow = vec3(0.40,0.78,0.92);
  vec3 deep = vec3(0.02,0.10,0.27);
  vec3 col = mix(shallow, deep, smoothstep(0.0,0.8,depth));
  col = mix(col, refr, 0.45*(1.0-depth*0.6));
  col += diff*vec3(0.26,0.38,0.44);
  col += spec*vec3(1.5,1.55,1.6);
  col += fres*vec3(0.18,0.32,0.44);
  col = mix(col, vec3(0.88,0.95,1.0), clamp(foam,0.0,1.0)*0.7);

  float spark = hash12(floor(uv*uWorld/2.0));
  col *= 0.93 + 0.14*spark;

  vec3 outc = mix(bg, col, alpha);

  if(uPathCount > 1){
    vec2 p = uv*uWorld;
    float d = 1e9;
    for(int i=0;i<63;i++){
      if(i>=uPathCount-1) break;
      vec2 a = uPath[i].xy, b = uPath[i+1].xy;
      vec2 pa = p-a, ba = b-a;
      float h = clamp(dot(pa,ba)/max(dot(ba,ba),1e-4), 0.0, 1.0);
      d = min(d, length(pa-ba*h));
    }
    float line = 1.0-smoothstep(2.5, 8.0, d);
    float pulse = 0.55+0.45*sin(uTime*4.0 - d*0.02);
    outc += vec3(0.30,0.92,1.0)*line*0.6*uReveal*pulse;
  }

  outc += vec3(0.6,0.9,1.0)*uFlash*0.25;
  o = vec4(outc, 1.0);
}`

// ---------------------------------------------------------------------------

export class FluidEngine {
  constructor(canvas, options = {}) {
    this.canvas = canvas
    this.gl = getContext(canvas)
    const gl = this.gl

    this.particles = options.particles || 4194304
    this.pw = Math.ceil(Math.sqrt(this.particles))
    this.ph = this.pw
    this.count = Math.min(this.particles, this.pw * this.ph)

    this.iterations = options.iterations ?? 26
    this.gravity = options.gravity ?? 1900
    this.flip = options.flip ?? 0.94
    this.push = options.push ?? 0.08
    this.friction = options.friction ?? 0.88
    this.restitution = options.restitution ?? 0.03
    this.radius = options.radius ?? 1.2
    this.maxSpeed = options.maxSpeed ?? 2800
    this.vorticity = options.vorticity ?? 2.4
    this.d0Scale = options.d0Scale ?? 0.30
    this.tRefScale = options.tRefScale ?? 0.18

    this.time = 0
    this.flipState = 0
    this.maze = null
    this.clickAmt = 0
    this.clickToken = 1
    this.pathPoints = []
    this.pathReveal = 0
    this.flash = 0

    this._initGL()
    this._initQuad()
  }

  _initGL() {
    const gl = this.gl
    const F = gl.RGBA32F
    const mk = (w, h, filter = gl.NEAREST) => createTexture(gl, w, h, {
      internalFormat: F, format: gl.RGBA, type: gl.FLOAT, filter,
    })

    this.u = [mk(GRID_W + 1, GRID_H, gl.LINEAR), mk(GRID_W + 1, GRID_H, gl.LINEAR)]
    this.v = [mk(GRID_W, GRID_H + 1, gl.LINEAR), mk(GRID_W, GRID_H + 1, gl.LINEAR)]
    this.uFbo = this.u.map((t) => createFBO(gl, t))
    this.vFbo = this.v.map((t) => createFBO(gl, t))
    this.p = [mk(GRID_W, GRID_H), mk(GRID_W, GRID_H)]
    this.pFbo = this.p.map((t) => createFBO(gl, t))
    this.div = mk(GRID_W, GRID_H)
    this.divFbo = createFBO(gl, this.div)
    this.curl = mk(GRID_W, GRID_H)
    this.curlFbo = createFBO(gl, this.curl)
    this.dens = mk(GRID_W, GRID_H)
    this.densFbo = createFBO(gl, this.dens)
    this.mask = mk(GRID_W, GRID_H)
    this.maskFbo = createFBO(gl, this.mask)
    this.sdf = createTexture(gl, WORLD_W / 2, WORLD_H / 2, {
      internalFormat: F, format: gl.RGBA, type: gl.FLOAT, filter: gl.LINEAR,
    })
    this.sdfFbo = createFBO(gl, this.sdf)
    this.part = [mk(this.pw, this.ph), mk(this.pw, this.ph)]
    this.partFbo = this.part.map((t) => createFBO(gl, t))
    this.accum = createTexture(gl, WORLD_W, WORLD_H, {
      internalFormat: gl.RGBA16F, format: gl.RGBA, type: gl.HALF_FLOAT, filter: gl.LINEAR,
    })
    this.accumFbo = createFBO(gl, this.accum)
    this.mazeTex = createTexture(gl, WORLD_W, WORLD_H, {
      internalFormat: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, filter: gl.LINEAR,
    })

    const mkProg = (fs, vs = QUAD_VS) => createProgram(gl, vs, fs)
    const splatVS = VS_SPLAT.replace('__PW__', String(this.pw))
      .replace('__GW__', String(GRID_W)).replace('__GH__', String(GRID_H))
    const initFS = FS_INIT.replace('__PW__', String(this.pw))

    this.progAdvectU = mkProg(FS_ADVECT_U)
    this.progAdvectV = mkProg(FS_ADVECT_V)
    this.progCurl = mkProg(FS_CURL)
    this.progVort = mkProg(FS_VORT)
    this.progDiv = mkProg(FS_DIV)
    this.progJacobi = mkProg(FS_JACOBI)
    this.progProjectU = mkProg(FS_PROJECT_U)
    this.progProjectV = mkProg(FS_PROJECT_V)
    this.progParticles = mkProg(FS_PARTICLES)
    this.progSplat = createProgram(gl, splatVS, FS_SPLAT)
    this.progInit = createProgram(gl, VS_INIT, initFS)
    this.progComposite = createProgram(gl, QUAD_VS, FS_COMPOSITE)

    this.d0 = this.count / (GRID_W * GRID_H * this.d0Scale)
    this.tRef = this.count * 2 / (WORLD_W * WORLD_H * this.tRefScale)
  }

  _initQuad() {
    const gl = this.gl
    this.vao = gl.createVertexArray()
    const buf = gl.createBuffer()
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindVertexArray(null)
  }

  // -------------------------------------------------------------------------
  // world setup
  // -------------------------------------------------------------------------

  setMaze(maze) {
    const gl = this.gl
    this.maze = maze
    const fw = WORLD_W / 2, fh = WORLD_H / 2
    const fine = buildSolidMask(maze, fw, fh)
    const { rgba } = buildSDF(fine.solid, fw, fh, 2)
    gl.bindTexture(gl.TEXTURE_2D, this.sdf)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, fw, fh, gl.RGBA, gl.FLOAT, rgba)

    const coarse = downsampleMask(fine.solid, fw, fh, 2)
    const maskData = new Float32Array(GRID_W * GRID_H * 4)
    for (let i = 0; i < GRID_W * GRID_H; i++) maskData[i * 4] = coarse[i]
    gl.bindTexture(gl.TEXTURE_2D, this.mask)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, GRID_W, GRID_H, gl.RGBA, gl.FLOAT, maskData)

    this.orifice = [fine.orificeX0, fine.orificeX1]
    this.exit = [fine.exitX0, fine.exitX1]
  }

  setMazeTexture(canvas) {
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, this.mazeTex)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, canvas)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  }

  reset(seed = 1) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.partFbo[0])
    gl.viewport(0, 0, this.pw, this.ph)
    gl.disable(gl.BLEND)
    gl.useProgram(this.progInit.program)
    gl.uniform1f(this.progInit.u.uSeed, (seed % 100000) + 1)
    gl.uniform1f(this.progInit.u.uX0, 12)
    gl.uniform1f(this.progInit.u.uX1, 1908)
    gl.uniform1f(this.progInit.u.uY0, 2)
    gl.uniform1f(this.progInit.u.uY1, TANK_BOTTOM - 3)
    gl.bindVertexArray(this.vao)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindVertexArray(null)

    for (let i = 0; i < 2; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.uFbo[i])
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.vFbo[i])
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.pFbo[i])
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }

  // -------------------------------------------------------------------------
  // simulation
  // -------------------------------------------------------------------------

  _pass(prog, target, w, h, setup) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, target)
    gl.viewport(0, 0, w, h)
    gl.useProgram(prog.program)
    if (setup) setup(prog)
    gl.disable(gl.BLEND)
    gl.bindVertexArray(this.vao)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindVertexArray(null)
  }

  step(dt) {
    const gl = this.gl
    this.time += dt
    const cur = this.flipState
    const nxt = 1 - cur
    const H = CELL
    const maskBind = (prog) => bindTextures(gl, prog, [['uMask', this.mask]])

    // advect u
    this._pass(this.progAdvectU, this.uFbo[nxt], GRID_W + 1, GRID_H, (p) => {
      maskBind(p)
      bindTextures(gl, p, [['uU', this.u[cur]], ['uV', this.v[cur]]])
      gl.uniform1f(p.u.uDt, dt)
      gl.uniform1f(p.u.uH, H)
    })
    // advect v (+gravity)
    this._pass(this.progAdvectV, this.vFbo[nxt], GRID_W, GRID_H + 1, (p) => {
      maskBind(p)
      bindTextures(gl, p, [['uU', this.u[nxt]], ['uV', this.v[cur]]])
      gl.uniform1f(p.u.uDt, dt)
      gl.uniform1f(p.u.uH, H)
      gl.uniform1f(p.u.uGravity, this.gravity)
    })

    // vorticity confinement
    if (this.vorticity > 0) {
      this._pass(this.progCurl, this.curlFbo, GRID_W, GRID_H, (p) => {
        maskBind(p)
        bindTextures(gl, p, [['uU', this.u[nxt]], ['uV', this.v[nxt]]])
        gl.uniform1f(p.u.uH, H)
      })
      const vort = (prog, axis, fbo, w, h) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
        gl.viewport(0, 0, w, h)
        gl.useProgram(prog.program)
        maskBind(prog)
        bindTextures(gl, prog, [['uCurl', this.curl]])
        gl.uniform1f(prog.u.uH, H)
        gl.uniform1f(prog.u.uEps, this.vorticity)
        gl.uniform1i(prog.u.uAxis, axis)
        gl.enable(gl.BLEND)
        gl.blendFunc(gl.ONE, gl.ONE)
        gl.colorMask(true, false, false, false)
        gl.bindVertexArray(this.vao)
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.bindVertexArray(null)
        gl.colorMask(true, true, true, true)
        gl.disable(gl.BLEND)
      }
      vort(this.progVort, 0, this.uFbo[nxt], GRID_W + 1, GRID_H)
      vort(this.progVort, 1, this.vFbo[nxt], GRID_W, GRID_H + 1)
    }

    // divergence
    this._pass(this.progDiv, this.divFbo, GRID_W, GRID_H, (p) => {
      maskBind(p)
      bindTextures(gl, p, [['uU', this.u[nxt]], ['uV', this.v[nxt]]])
      gl.uniform1f(p.u.uH, H)
    })

    // pressure solve
    for (let i = 0; i < 2; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.pFbo[i])
      gl.viewport(0, 0, GRID_W, GRID_H)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    for (let i = 0; i < this.iterations; i++) {
      const src = i % 2
      const dst = 1 - src
      this._pass(this.progJacobi, this.pFbo[dst], GRID_W, GRID_H, (p) => {
        maskBind(p)
        bindTextures(gl, p, [['uP', this.p[src]], ['uDiv', this.div]])
        gl.uniform1f(p.u.uH, H)
      })
    }
    const pFinal = 1 - ((this.iterations - 1) % 2)

    // project (writes the final velocity back into the "current" slot)
    this._pass(this.progProjectU, this.uFbo[cur], GRID_W + 1, GRID_H, (p) => {
      maskBind(p)
      bindTextures(gl, p, [['uU', this.u[nxt]], ['uP', this.p[pFinal]]])
      gl.uniform1f(p.u.uH, H)
    })
    this._pass(this.progProjectV, this.vFbo[cur], GRID_W, GRID_H + 1, (p) => {
      maskBind(p)
      bindTextures(gl, p, [['uV', this.v[nxt]], ['uP', this.p[pFinal]]])
      gl.uniform1f(p.u.uH, H)
    })

    // particle density splat
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.densFbo)
    gl.viewport(0, 0, GRID_W, GRID_H)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(this.progSplat.program)
    bindTextures(gl, this.progSplat, [['uPart', this.part[cur]]])
    gl.uniform1f(this.progSplat.u.uH, H)
    gl.uniform1f(this.progSplat.u.uWeight, 0.5)
    gl.uniform1f(this.progSplat.u.uSparkle, 0)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.bindVertexArray(null)
    gl.drawArrays(gl.POINTS, 0, this.count)
    gl.disable(gl.BLEND)

    // particle update
    const partNext = 1 - cur
    this._pass(this.progParticles, this.partFbo[partNext], this.pw, this.ph, (p) => {
      bindTextures(gl, p, [
        ['uPart', this.part[cur]],
        ['uU', this.u[cur]],
        ['uV', this.v[cur]],
        ['uDens', this.dens],
        ['uSdf', this.sdf],
      ])
      gl.uniform1f(p.u.uDt, dt)
      gl.uniform1f(p.u.uH, H)
      gl.uniform1f(p.u.uFlip, this.flip)
      gl.uniform1f(p.u.uPush, this.push)
      gl.uniform1f(p.u.uD0, this.d0)
      gl.uniform1f(p.u.uRadius, this.radius)
      gl.uniform1f(p.u.uFriction, this.friction)
      gl.uniform1f(p.u.uRestitution, this.restitution)
      gl.uniform1f(p.u.uMaxSpeed, this.maxSpeed)
      gl.uniform1f(p.u.uMaxPush, 0.15)
      gl.uniform2f(p.u.uWorld, WORLD_W, WORLD_H)
      gl.uniform4f(p.u.uClick, this.clickX || 0, this.clickY || 0, this.clickAmt || 0, this.clickToken || 0)
    })
    this.flipState = partNext
    this.clickAmt = 0
  }

  /** Water burst at a world point. */
  burst(x, y, amount = 0.05) {
    this.clickX = x
    this.clickY = y
    this.clickAmt = amount
    this.clickToken = (this.clickToken || 0) + 1 + Math.random() * 100
  }

  // -------------------------------------------------------------------------
  // rendering
  // -------------------------------------------------------------------------

  render() {
    const gl = this.gl
    const cur = this.flipState

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.accumFbo)
    gl.viewport(0, 0, WORLD_W, WORLD_H)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    gl.useProgram(this.progSplat.program)
    bindTextures(gl, this.progSplat, [['uPart', this.part[cur]]])
    gl.uniform1f(this.progSplat.u.uH, CELL)
    gl.uniform1f(this.progSplat.u.uWeight, 1.0)
    gl.uniform1f(this.progSplat.u.uSparkle, 0.35)
    gl.bindVertexArray(null)
    gl.drawArrays(gl.POINTS, 0, this.count)
    gl.disable(gl.BLEND)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    gl.useProgram(this.progComposite.program)
    bindTextures(gl, this.progComposite, [['uAccum', this.accum], ['uMaze', this.mazeTex]])
    gl.uniform2f(this.progComposite.u.uWorld, WORLD_W, WORLD_H)
    gl.uniform2f(this.progComposite.u.uTexel, 1 / WORLD_W, 1 / WORLD_H)
    gl.uniform1f(this.progComposite.u.uTRef, this.tRef)
    gl.uniform1f(this.progComposite.u.uSpeedRef, 620)
    gl.uniform1f(this.progComposite.u.uHeight, 24)
    gl.uniform1f(this.progComposite.u.uTime, this.time)
    gl.uniform1f(this.progComposite.u.uReveal, this.pathReveal)
    gl.uniform1f(this.progComposite.u.uFlash, this.flash)
    const path = this.pathPoints || []
    const n = Math.min(path.length, 64)
    if (n > 1) {
      const arr = new Float32Array(64 * 4)
      for (let i = 0; i < n; i++) {
        arr[i * 4] = path[i][0]
        arr[i * 4 + 1] = path[i][1]
      }
      gl.uniform4fv(this.progComposite.u.uPath, arr)
    }
    gl.uniform1i(this.progComposite.u.uPathCount, n)
    gl.bindVertexArray(this.vao)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.bindVertexArray(null)
  }
}

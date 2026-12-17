// Stars — WebGL2 renderer. Everything procedural, no assets, no dependencies.
//
// API: PALETTE, new Renderer(canvas, {film, quality 0..2, preserveDrawingBuffer, debug, forceLDR}),
//   resize(cssW, cssH, dpr), fit(worldW, worldH, {top,bottom,left,right}), setCamera(zoom, cx, cy),
//   worldToScreen / screenToWorld (CSS px), fx(events), render(sim, alpha, timeSec, ui), dispose(), setQuality(q).
//   `renderer.view` = {scale, ox, oy} always reflects what is on screen. render() resets sim.kn.
//
// Pipeline (all in one HDR scene target, then bloom chain, then a filmic composite):
//   background (nebula + starfield)  ->  star orbs (glow, body, rings)  ->  units (instanced capsules)
//   -> particles (GPU-analytic sparks, ring buffer)  ->  pulses (capture / level-up / launch rings)
//   -> bloom (Jimenez 13-tap down, tent up)  ->  composite (tonemap, vignette, CA, dithered grain)
//
// Units are not touched by the CPU: the sim's typed arrays are uploaded straight into vertex buffers and the
// vertex shader interpolates between the previous and current tick (alpha), builds the streak and the twinkle.
import { LV } from './sim.js';

// 0..5 sides, 6 neutral
export const PALETTE = [
  [0.25, 0.85, 1.0],   // cyan
  [1.0, 0.36, 0.26],   // coral
  [0.68, 1.0, 0.30],   // chartreuse
  [1.0, 0.35, 0.78],   // magenta-pink
  [1.0, 0.76, 0.20],   // amber
  [0.60, 0.45, 1.0],   // violet
  [0.55, 0.62, 0.74],  // neutral
];

const NEUTRAL_TINT = [0.72, 0.79, 0.90];
const PCAP = 20480;       // particle ring buffer
const PSTRIDE = 12;
const NPULSE = 48;
const PUSTRIDE = 12;
const SSTRIDE = 24;       // floats per star instance

// ---------------------------------------------------------------------------------------------------------
// GLSL
// ---------------------------------------------------------------------------------------------------------
const VS_HEAD = `#version 300 es
precision highp float;
uniform vec2 u_res; uniform float u_scale; uniform vec2 u_off;
vec4 toClip(vec2 dev){ return vec4(dev.x/u_res.x*2.0-1.0, 1.0-dev.y/u_res.y*2.0, 0.0, 1.0); }
`;
const FS_HEAD = `#version 300 es
precision highp float;
out vec4 o;
`;

const VS_FULL = `#version 300 es
precision highp float;
out vec2 v_uv;
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  v_uv = p; gl_Position = vec4(p*2.0-1.0, 0.0, 1.0);
}`;

const HASH_GLSL = `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec3 hash32(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yxz+33.33); return fract((p3.xxy+p3.yzz)*p3.zyx); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(hash12(i),hash12(i+vec2(1.0,0.0)),u.x), mix(hash12(i+vec2(0.0,1.0)),hash12(i+vec2(1.0,1.0)),u.x), u.y); }
`;

// ---- background ----
const FS_BG = FS_HEAD + HASH_GLSL + `
uniform vec2 u_res; uniform float u_scale; uniform vec2 u_off;
uniform float u_time, u_hdr, u_pxk;
float fbm(vec2 p){ float a=0.5, s=0.0; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<4;i++){ s+=a*vnoise(p); p=m*p; a*=0.5; } return s; }
vec3 starLayer(vec2 px, float cell, float dens, float size, float seed){
  vec2 g = px/cell; vec2 id = floor(g); vec2 f = fract(g);
  vec3 h = hash32(id + seed*17.0);
  if (h.x > dens) return vec3(0.0);
  vec3 h2 = hash32(id*1.37 + seed*5.0 + 9.0);
  vec2 sp = 0.22 + 0.56*h2.xy;
  float d = length((f - sp)*cell);
  float b = 0.12 + 0.88*pow(h2.z, 3.0);
  float tw = 0.72 + 0.28*sin(u_time*(0.5 + h.y*2.2) + h.z*40.0);
  float sg = size*(0.45 + 0.35*b);
  float v = exp(-d*d/(2.0*sg*sg))*b*tw;
  vec3 tint = mix(vec3(0.62,0.78,1.0), vec3(1.0,0.82,0.62), h2.x);
  return tint*v;
}
void main(){
  vec2 dev = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y);
  vec2 wp = (dev - u_off)/u_scale;           // world coords
  vec2 pn = wp*0.0021 + vec2(3.1, 1.7);
  float t = u_time*0.010;
  vec2 q = vec2(fbm(pn + vec2(0.0, t)), fbm(pn + vec2(5.2, 1.3) - vec2(t, 0.0)));
  float n = fbm(pn + 1.7*q + vec2(t*0.6, 0.0));
  float neb = smoothstep(0.30, 0.78, n);
  float hue = fbm(pn*0.55 + vec2(11.0, 4.0) + q*0.5);
  vec3 cool = vec3(0.002, 0.008, 0.016);
  vec3 warm = vec3(0.011, 0.004, 0.009);
  vec3 teal = vec3(0.001, 0.009, 0.010);
  vec3 nc = mix(cool, warm, smoothstep(0.50, 0.70, hue));
  nc = mix(nc, teal, smoothstep(0.55, 0.30, hue)*0.6);
  vec3 col = vec3(0.0030, 0.0050, 0.0115);
  col += nc*neb*(0.55 + 0.9*neb);
  // fine dust: very faint high-frequency mottling
  col += vec3(0.002, 0.004, 0.008)*vnoise(wp*0.035 + 20.0 + q*3.0)*neb;
  // starfield in screen space (fixed behind the camera), sizes relative to device pixels
  float k = u_pxk;
  col += starLayer(dev, 61.0*k, 0.55, 0.85*k, 1.0)*0.55;
  col += starLayer(dev + 17.0, 27.0*k, 0.30, 0.65*k, 2.0)*0.28;
  col += starLayer(dev + 91.0, 113.0*k, 0.35, 1.05*k, 3.0)*1.1;
  o = vec4(col*u_hdr, 1.0);
}`;

// ---- stars ----
const VS_STAR = VS_HEAD + `
layout(location=0) in vec2 a_c;
layout(location=1) in vec4 a_a;   // x y r level
layout(location=2) in vec4 a_b;   // rgb glow
layout(location=3) in vec4 a_e;   // hp core flick hover
layout(location=4) in vec4 a_d;   // sel tgt neutral seed
layout(location=5) in vec4 a_f;   // intruder rgb, strength
layout(location=6) in vec4 a_g;   // drain pulse, fight kick, body flash, -
out vec2 v_p; out vec4 v_a; out vec4 v_b; out vec4 v_e; out vec4 v_d; out vec4 v_f; out vec4 v_g;
void main(){
  float r = a_a.z;
  float Rg = r*2.0 + 26.0 + a_a.w*4.0;
  float ext = Rg*2.35;
  vec2 p = a_c*ext;
  v_p = p; v_a = a_a; v_b = a_b; v_e = a_e; v_d = a_d; v_f = a_f; v_g = a_g;
  gl_Position = toClip((a_a.xy + p)*u_scale + u_off);
}`;
const FS_STAR = FS_HEAD + HASH_GLSL + `
in vec2 v_p; in vec4 v_a; in vec4 v_b; in vec4 v_e; in vec4 v_d; in vec4 v_f; in vec4 v_g;
uniform float u_time, u_aa, u_hdr;
const float PI = 3.14159265;
float ring(float d, float R, float hw, float aa){ return 1.0 - smoothstep(hw - aa, hw + aa, abs(d - R)); }
void main(){
  vec2 p = v_p; float d = length(p);
  float r = v_a.z, lvl = v_a.w;
  vec3 col = v_b.rgb; float glowI = v_b.a;
  float hp = v_e.x, core = v_e.y, flick = v_e.z, hov = v_e.w;
  float sel = v_d.x, tgt = v_d.y, neut = v_d.z, seed = v_d.w;
  vec3 icol = v_f.rgb; float istr = v_f.a;
  float drainP = v_g.x, fk = v_g.y, bflash = v_g.z;
  float aa = u_aa; float t = u_time;
  float af = fract(atan(p.x, -p.y)/(2.0*PI) + 1.0);       // 0 at 12 o'clock, clockwise
  float fl = 1.0 + flick*0.30*sin(t*(11.0+seed*3.0))*sin(t*(6.3+seed)+seed*5.0);
  float Rg = r*2.0 + 26.0 + lvl*4.0;
  float dd = max(d - r, 0.0);
  // soft pool of light + tight halo hugging the rim
  float g = 0.42*exp(-dd/(0.10*Rg)) + 0.15*exp(-dd/(0.30*Rg)) + 0.11*exp(-(dd*dd)/(0.46*Rg*0.46*Rg));
  g *= 1.0 - smoothstep(1.1*Rg, 2.3*Rg, d);
  vec3 glow = col*g*glowI*fl*(1.0 + 0.55*hov);

  // garrison swarm band: a very faint disc where the units live
  float band = exp(-pow((d - (r + 17.0))/11.0, 2.0));
  glow += col*band*0.012*glowI*(1.0 - neut*0.5);
  glow += col*g*glowI*bflash*0.6;                       // brief colour flash when a star changes hands / levels up
  // a fight at the star: the strongest intruding colour pools around it, flickering with the kills
  float fz = 0.0;
  if (istr > 0.01) {
    fz = clamp(0.62 + 0.30*sin(t*17.0 + seed*4.0)*sin(t*9.7 + seed) + fk*0.9, 0.15, 1.7);
    // the owner's own pool gives way a little so the two colours separate radially instead of washing to white
    glow *= 1.0 - 0.30*istr;
    float rc = r + 14.0 + 0.14*Rg;
    float ig = exp(-pow((d - rc)/(0.20*Rg), 2.0)) + 0.35*exp(-dd/(0.10*Rg));
    glow += icol*ig*istr*(0.07 + 0.09*fz)*(1.0 - smoothstep(1.0*Rg, 1.7*Rg, d));
    glow += icol*exp(-pow((d - (r + 14.0))/5.5, 2.0))*0.20*istr*fz;
  }
  if (d > r + 48.0) { o = vec4(glow*u_hdr, 0.0); return; }   // far field: just the pool of light

  // body: dark orb with a swirling dim interior and a bright limb
  float m = 1.0 - smoothstep(r - aa, r + aa, d);
  vec3 rgb = glow; float alpha = 0.0;
  vec3 add = vec3(0.0);
  if (d < r + 2.0) {
    float lim = clamp(d/r, 0.0, 1.0);
    float ca = cos(t*0.11 + seed), sa = sin(t*0.11 + seed);
    vec2 pr = mat2(ca, -sa, sa, ca)*p;
    float sw = vnoise(pr*0.16 + vec2(seed*7.0, t*0.05))*0.65 + vnoise(pr*0.38 - vec2(t*0.08, seed*3.0))*0.35;
    vec3 body = vec3(0.006, 0.008, 0.016) + col*(0.010 + 0.050*sw*(1.0 - 0.5*lim))*(1.0 - 0.45*neut);
    body += col*pow(lim, 6.0)*0.40*(1.0 - 0.3*neut)*fl;
    body += mix(col, vec3(1.0), 0.2)*bflash*(0.10 + 0.26*lim);
    rgb = mix(glow, body, m);
    alpha = m*0.97;
  }
  float nd = 1.0 - 0.62*neut;    // neutrals are quieter
  // rim
  float hw = max(0.62, aa*0.8);
  float hwRim = max(0.62*(1.0 - 0.5*neut), aa*(0.8 - 0.35*neut));
  add += col*ring(d, r, hwRim, aa)*(1.0 + 0.8*hov + 0.9*bflash)*nd*fl;
  // integrity ring (clockwise arc)
  float R1 = r + 5.5;
  float rg = ring(d, R1, hw, aa);
  float circ = 6.2831853*R1;
  float arc = clamp((hp - af)*circ/(aa*1.6) + 0.5, 0.0, 1.0);
  arc = mix(arc, 1.0, step(0.999, hp));
  float ndh = nd/(1.0 - 0.10*neut);          // neutral colour is dimmed 20% on the CPU; the integrity ring only gives back half of that
  vec3 hcol = mix(col, icol, drainP*0.55);
  add += hcol*rg*(0.10 + 0.75*arc)*ndh;
  if (istr > 0.01) {
    // storming ring pulses: a soft ring in the intruder colour breathes out from the star, in step with the sparks
    float ph = fract(t*1.1 + seed*0.37);
    float ph2 = fract(ph + 0.5);
    float rp1 = ring(d, r + 7.0 + ph*34.0, 1.0 + ph*0.7, aa)*pow(1.0 - ph, 1.7);
    float rp2 = ring(d, r + 7.0 + ph2*34.0, 1.0 + ph2*0.7, aa)*pow(1.0 - ph2, 1.7);
    add += icol*(rp1 + rp2)*istr*(0.35 + 0.8*fz);
  }
  if (drainP > 0.01) {
    // the integrity ring drains: a flash rushes inward and the arc end burns
    float Rd = R1 + 11.0*drainP;
    add += mix(icol, vec3(1.0), 0.3)*(ring(d, Rd, hw*1.3, aa)*1.3 + exp(-pow((d - Rd)/4.5, 2.0))*0.25)*drainP*(0.4 + 0.6*istr);
    float de = af - hp; de -= floor(de + 0.5);
    add += mix(icol, vec3(1.0), 0.3)*exp(-de*de*circ*circ/18.0)*rg*2.4*drainP*(1.0 - step(0.999, hp));
  }
  // level pips: beads on the ring at the diagonals
  for (int k = 0; k < 4; k++) {
    float a = (float(k)*0.25 + 0.125)*6.2831853;
    vec2 c = vec2(sin(a), -cos(a))*R1;
    float lit = step(float(k) + 0.5, lvl);
    float rr = mix(0.9, 2.0, lit);
    float b = 1.0 - smoothstep(rr - aa, rr + aa, length(p - c));
    add += col*b*mix(0.28, 2.1, lit)*ndh;
    add += col*lit*exp(-dot(p-c,p-c)/9.0)*0.35*ndh;
  }
  // core progress: thin inner arc
  if (neut < 0.5) {
    float R2 = r - 3.3;
    float r2 = ring(d, R2, max(0.5, aa*0.7), aa);
    float arc2 = clamp((core - af)*6.2831853*R2/(aa*1.6) + 0.5, 0.0, 1.0);
    add += col*r2*(0.07 + 1.1*arc2*step(0.001, core))*0.9;
  }
  // hover / selection / target
  if (hov > 0.01) {
    add += col*ring(d, r + 12.5, hw, aa)*0.45*hov + col*exp(-pow((d - r - 12.5)/5.0, 2.0))*0.10*hov;
  }
  if (sel > 0.01) {
    float Rs = r + 15.5 + 0.7*sin(t*2.6);
    float dash = 0.55 + 0.45*smoothstep(-0.3, 0.6, sin(af*18.8496 + t*1.6));
    add += mix(col, vec3(1.0), 0.25)*(ring(d, Rs, hw*1.15, aa)*dash*1.5 + exp(-pow((d - Rs)/5.5, 2.0))*0.20)*sel;
  }
  if (tgt > 0.01) {
    float pu = 0.5 + 0.5*sin(t*4.4);
    float Rt = r + 16.0 + 2.6*pu;
    add += mix(col, vec3(1.0), 0.55)*(ring(d, Rt, hw*1.2, aa)*(0.55 + 0.75*pu) + exp(-pow((d - Rt)/6.0, 2.0))*0.18*pu)*tgt;
  }
  rgb += add;
  o = vec4(rgb*u_hdr, alpha);
}`;

// ---- shared capsule (unit / spark) fragment ----
const FS_CAPS = FS_HEAD + `
in vec2 v_q; in float v_L; in float v_r; in float v_Rh; in vec3 v_col; in float v_mode;
uniform float u_hdr;
void main(){
  float L = v_L;
  float cx = clamp(v_q.x, -L, 0.0);
  float tt = L > 0.001 ? -cx/L : 0.0;
  vec2 dq = v_q - vec2(cx, 0.0);
  float dl = length(dq);
  float I;
  if (v_mode < 0.5) {
    float d = dl*(1.0 + 0.3*tt);
    float sc = v_r*0.46, sh = v_r*1.7;
    float core = exp(-d*d/(2.0*sc*sc));
    float halo = exp(-d*d/(2.0*sh*sh));
    I = (core + halo*0.09)*(exp(-2.4*tt)*0.96 + 0.04*(1.0 - tt));
    I *= 1.0 - smoothstep(0.62*v_Rh, v_Rh, dl);
  } else {
    float s = v_r;
    I = exp(-dl*dl/(2.0*s*s));
    I *= 1.0 - smoothstep(0.6*v_Rh, v_Rh, dl);
  }
  o = vec4(v_col*I*u_hdr, 1.0);
}`;

// ---- units ----
const VS_UNIT = VS_HEAD + `
layout(location=0) in vec2 a_c;
layout(location=1) in float a_x; layout(location=2) in float a_y;
layout(location=3) in float a_px; layout(location=4) in float a_py;
layout(location=5) in float a_vx; layout(location=6) in float a_vy;
layout(location=7) in float a_o; layout(location=8) in float a_ph; layout(location=9) in float a_st;
uniform float u_alpha, u_time, u_us, u_bright, u_player;
uniform vec3 u_pal[8];
out vec2 v_q; out float v_L; out float v_r; out float v_Rh; out vec3 v_col; out float v_mode;
void main(){
  vec2 pos = mix(vec2(a_px, a_py), vec2(a_x, a_y), u_alpha);
  vec2 vel = vec2(a_vx, a_vy);
  float sp = length(vel);
  vec2 dir = sp > 0.5 ? vel/sp : vec2(1.0, 0.0);
  float fly = (a_st > 0.5 && a_st < 1.5) ? 1.0 : 0.0;
  float j = fract(a_ph*7.31); float j2 = fract(a_ph*13.77 + 0.37);
  float r = u_us*(1.15 + 0.80*j);
  float L = min(sp*mix(0.045, 0.15, fly)*u_scale, 30.0*u_us);
  float Rh = r*4.4;
  float e = mix(-(L + Rh), Rh, a_c.x*0.5 + 0.5);
  vec2 head = pos*u_scale + u_off;
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 dev = head + dir*e + perp*(a_c.y*Rh);
  gl_Position = toClip(dev);
  v_q = vec2(e, a_c.y*Rh); v_L = L; v_r = r; v_Rh = Rh; v_mode = 0.0;
  bool neutral = a_o < -0.5;
  int idx = neutral ? 6 : int(a_o + 0.5);
  float tw = 1.0 + mix(0.30, 0.14, fly)*sin(u_time*(1.6 + 3.4*j2) + a_ph*9.0);
  float I = (0.70 + 0.60*j)*tw*u_bright*(1.0 + 0.2*fly);
  if (neutral) I *= 0.62;
  if (u_player > -0.5 && idx == int(u_player + 0.5)) I *= 1.10;
  v_col = u_pal[idx]*I;
}`;

// ---- particles (GPU analytic ring buffer) ----
const VS_PART = VS_HEAD + `
layout(location=0) in vec2 a_c;
layout(location=1) in vec4 a_pa;  // x y vx vy
layout(location=2) in vec4 a_pb;  // t0 life size inten
layout(location=3) in vec4 a_pc;  // kind ci seed -
uniform float u_time, u_us;
uniform vec3 u_pal[8];
out vec2 v_q; out float v_L; out float v_r; out float v_Rh; out vec3 v_col; out float v_mode;
void main(){
  float age = u_time - a_pb.x; float life = a_pb.y; float u = age/life;
  if (!(age >= 0.0 && u < 1.0)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); v_q = vec2(0.0); v_L = 0.0; v_r = 1.0; v_Rh = 1.0; v_col = vec3(0.0); v_mode = 0.0; return; }
  float kind = a_pc.x;
  vec3 c = u_pal[int(a_pc.y + 0.5)];
  vec2 v0 = a_pa.zw;
  float drag = kind < 0.5 ? 2.4 : (kind < 1.5 ? 1.0 : (kind < 2.5 ? 3.6 : (kind < 3.5 ? 0.9 : 1.1)));
  float dr = exp(-drag*age);
  vec2 pos = a_pa.xy + v0*(1.0 - dr)/drag;
  vec2 vnow = v0*dr;
  vec2 head = pos*u_scale + u_off;
  float fade = 1.0 - u;
  float I = a_pb.w;
  if (kind > 0.5 && kind < 1.5) {
    // flash: round soft glow
    float R = a_pb.z*u_scale*(0.45 + 0.9*sqrt(u));
    float Rh = R*1.5;
    vec2 dev = head + a_c*Rh;
    gl_Position = toClip(dev);
    v_q = a_c*Rh; v_L = 0.0; v_r = R*0.42; v_Rh = Rh; v_mode = 1.0;
    v_col = mix(c, vec3(1.0), 0.35)*I*fade*fade;
    return;
  }
  float sp = length(vnow);
  vec2 dir = sp > 0.5 ? vnow/sp : vec2(1.0, 0.0);
  float r = u_us*a_pb.z;
  float L = 0.0;
  float tw = 1.0;
  if (kind < 0.5 || (kind > 1.5 && kind < 2.5) || kind > 3.5) {
    L = min(sp*0.055*u_scale, 20.0*u_us);          // spark streak
    I *= pow(fade, 1.4);
  } else {
    // drifting mote: twinkle and fade in/out
    tw = 0.65 + 0.35*sin(age*9.0 + a_pc.z*40.0);
    I *= tw*smoothstep(0.0, 0.12, u)*fade;
  }
  float Rh = r*4.4;
  float e = mix(-(L + Rh), Rh, a_c.x*0.5 + 0.5);
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 dev = head + dir*e + perp*(a_c.y*Rh);
  gl_Position = toClip(dev);
  v_q = vec2(e, a_c.y*Rh); v_L = L; v_r = r; v_Rh = Rh; v_mode = 0.0;
  v_col = c*I;
}`;

// ---- pulses (rings and blooms) ----
const VS_PULSE = VS_HEAD + `
layout(location=0) in vec2 a_c;
layout(location=1) in vec4 a_pa;  // x y t0 dur
layout(location=2) in vec4 a_pb;  // r0 r1 kind ci
layout(location=3) in vec4 a_pc;  // inten seed - -
uniform float u_time;
uniform vec3 u_pal[8];
out vec2 v_p; out float v_u; out vec4 v_b; out vec3 v_col;
void main(){
  float age = u_time - a_pa.z; float u = age/a_pa.w;
  if (!(age >= 0.0 && u < 1.0)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); v_p = vec2(0.0); v_u = 1.0; v_b = vec4(0.0); v_col = vec3(0.0); return; }
  float ext = a_pb.y*1.45 + 40.0;
  vec2 p = a_c*ext;
  v_p = p; v_u = u; v_b = a_pb; v_col = u_pal[int(a_pb.w + 0.5)]*a_pc.x;
  gl_Position = toClip((a_pa.xy + p)*u_scale + u_off);
}`;
const FS_PULSE = FS_HEAD + `
in vec2 v_p; in float v_u; in vec4 v_b; in vec3 v_col;
uniform float u_hdr;
void main(){
  float u = v_u; float d = length(v_p);
  float r0 = v_b.x, r1 = v_b.y, kind = v_b.z;
  vec3 col = v_col; vec3 rgb = vec3(0.0);
  if (kind < 0.5) {
    // capture / ring shockwave
    float e = 1.0 - pow(1.0 - u, 3.0);
    float R = mix(r0, r1, e);
    float w = mix(1.9, 0.7, u);
    float x = (d - R)/w;
    float band = exp(-pow((d - R)/(w*8.0), 2.0));
    float fade = pow(1.0 - u, 1.5);
    rgb = col*(exp(-x*x)*1.35 + band*0.22)*fade;
  } else if (kind < 1.5) {
    // rising bloom (level up)
    vec2 q = v_p + vec2(0.0, u*18.0);
    float Rg = mix(r0*1.25, r1, 1.0 - pow(1.0 - u, 2.0));
    float env = sin(3.14159265*pow(u, 0.65));
    float R = mix(r0, r1*0.8, u);
    float x = (length(v_p) - R)/1.4;
    rgb = col*(exp(-dot(q, q)/(Rg*Rg*0.55))*0.9 + exp(-x*x)*0.9)*env;
  } else if (kind < 2.5) {
    // launch pulse: a quiet ring
    float e = 1.0 - pow(1.0 - u, 2.0);
    float R = mix(r0, r1, e);
    float w = mix(1.8, 1.0, u);
    float x = (d - R)/w;
    rgb = col*(exp(-x*x)*1.15 + exp(-pow((d - R)/(w*6.0), 2.0))*0.18)*pow(1.0 - u, 1.8);
  } else if (kind < 3.5) {
    // flash
    float s = r0*(0.9 + 1.4*u);
    rgb = mix(col, vec3(1.0), 0.5)*exp(-d*d/(2.0*s*s))*pow(1.0 - u, 2.0)*2.2;
  } else {
    // level-up: a flattened halo ring that lifts off the star and fades
    float up = 1.0 - pow(1.0 - u, 2.0);
    vec2 q = v_p - vec2(0.0, -up*46.0 - 4.0);
    float e = length(vec2(q.x, q.y*2.4));
    float R = r0*1.1 + up*r1*0.22;
    float x = (e - R)/1.5;
    float env = sin(3.14159265*pow(u, 0.6));
    rgb = mix(col, vec3(1.0), 0.15)*(exp(-x*x)*1.5 + exp(-pow((e - R)/10.0, 2.0))*0.18)*env;
  }
  o = vec4(rgb*u_hdr, 1.0);
}`;

// ---- bloom ----
const FS_DOWN13 = (karis) => FS_HEAD + `
in vec2 v_uv; uniform sampler2D u_tex; uniform vec2 u_texel;
vec3 kw(vec3 c){ ${karis ? 'return c/(1.0 + max(max(c.r,c.g),c.b)*0.5);' : 'return c;'} }
vec3 T(vec2 o_){ return kw(texture(u_tex, v_uv + o_*u_texel).rgb); }
void main(){
  vec3 a = T(vec2(-2.,-2.)), b = T(vec2(0.,-2.)), c = T(vec2(2.,-2.));
  vec3 d = T(vec2(-2., 0.)), e = T(vec2(0., 0.)), f = T(vec2(2., 0.));
  vec3 g = T(vec2(-2., 2.)), h = T(vec2(0., 2.)), i = T(vec2(2., 2.));
  vec3 j = T(vec2(-1.,-1.)), k = T(vec2(1.,-1.)), l = T(vec2(-1., 1.)), m = T(vec2(1., 1.));
  vec3 r = e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125;
  ${karis ? 'r *= 1.0;' : ''}
  o = vec4(r, 1.0);
}`;
const FS_DOWN5 = (karis) => FS_HEAD + `
in vec2 v_uv; uniform sampler2D u_tex; uniform vec2 u_texel;
vec3 kw(vec3 c){ ${karis ? 'return c/(1.0 + max(max(c.r,c.g),c.b)*0.5);' : 'return c;'} }
vec3 T(vec2 o_){ return kw(texture(u_tex, v_uv + o_*u_texel).rgb); }
void main(){
  vec3 r = T(vec2(0.)) * 0.5 + (T(vec2(-1.,-1.)) + T(vec2(1.,-1.)) + T(vec2(-1.,1.)) + T(vec2(1.,1.))) * 0.125;
  o = vec4(r, 1.0);
}`;
const FS_UP = FS_HEAD + `
in vec2 v_uv; uniform sampler2D u_tex; uniform vec2 u_texel; uniform float u_w;
void main(){
  vec4 d = u_texel.xyxy*vec4(1.0, 1.0, -1.0, 0.0);
  vec3 s = texture(u_tex, v_uv - d.xy).rgb + texture(u_tex, v_uv - d.wy).rgb*2.0 + texture(u_tex, v_uv - d.zy).rgb
         + texture(u_tex, v_uv + d.zw).rgb*2.0 + texture(u_tex, v_uv).rgb*4.0 + texture(u_tex, v_uv + d.xw).rgb*2.0
         + texture(u_tex, v_uv + d.zy).rgb + texture(u_tex, v_uv + d.wy).rgb*2.0 + texture(u_tex, v_uv + d.xy).rgb;
  o = vec4(s*(u_w/16.0), 1.0);
}`;

// ---- composite ----
const FS_COMP = FS_HEAD + `
in vec2 v_uv;
uniform sampler2D u_scene; uniform sampler2D u_bloom;
uniform float u_bloomI, u_ca, u_grain, u_dim, u_time, u_invHdr, u_exposure, u_vig, u_sat, u_elT;
uniform vec3 u_elCol;
uniform vec2 u_res;
float aces(float x){ x *= 0.9; return clamp((x*(2.51*x + 0.03))/(x*(2.43*x + 0.59) + 0.14), 0.0, 1.0); }
vec3 tonemap(vec3 c){
  float l = max(max(c.r, c.g), c.b) + 1e-5;
  float lm = aces(l);
  vec3 hp = c*(lm/l);
  float w = smoothstep(0.9, 5.0, l)*0.8;
  return mix(hp, vec3(lm), w);
}
float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }
void main(){
  vec2 uv = v_uv;
  vec2 cc = uv - 0.5;
  vec3 c;
  if (u_ca > 0.0) {
    vec2 off = cc*dot(cc, cc)*u_ca;
    c = vec3(texture(u_scene, uv + off).r, texture(u_scene, uv).g, texture(u_scene, uv - off).b);
  } else {
    c = texture(u_scene, uv).rgb;
  }
  c *= u_invHdr;
  if (u_bloomI > 0.0) c += texture(u_bloom, uv).rgb*(u_invHdr*u_bloomI);
  c *= u_exposure;
  // vignette (in linear light, before the curve)
  float vr = length(cc*vec2(1.0, 1.08))*1.55;
  c *= 1.0 - u_vig*smoothstep(0.35, 1.25, vr);
  c = tonemap(c);
  // dim / desaturate for menus
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(c, vec3(lum), u_dim*0.55)*(1.0 - 0.62*u_dim);
  c = pow(c, vec3(1.0/2.2));
  if (u_elT >= 0.0) {
    // a side was eliminated: one brief desaturating breath and a faint ring from the centre of the screen
    float T = u_elT/2.6;
    float lq = dot(c, vec3(0.299, 0.587, 0.114));
    float dp = sin(3.14159265*clamp(u_elT/1.2, 0.0, 1.0));
    c = mix(c, vec3(lq), 0.38*dp)*(1.0 - 0.10*dp);
    vec2 q = (uv - 0.5)*vec2(u_res.x/u_res.y, 1.0);
    float rr = length(q);
    float R = 0.03 + 1.05*(1.0 - pow(1.0 - clamp(T, 0.0, 1.0), 2.2));
    float w = 0.007 + 0.018*T;
    float a = (exp(-pow((rr - R)/w, 2.0)) + 0.22*exp(-pow((rr - R)/(w*7.0), 2.0)))*pow(max(1.0 - T, 0.0), 1.3)*0.22;
    c = mix(c, pow(u_elCol, vec3(0.55))*1.1, min(a, 0.25));
  }
  { float l2 = dot(c, vec3(0.299, 0.587, 0.114)); c = max(mix(vec3(l2), c, u_sat), 0.0); }
  // dithered grain: triangular noise, a touch stronger when film is on
  vec2 fc = gl_FragCoord.xy;
  float ph = floor(u_time*30.0);
  float n = ign(fc + ph*5.588) + ign(fc.yx*1.31 + ph*3.17 + 17.0) - 1.0;
  c += n*u_grain;
  o = vec4(c, 1.0);
}`;

// ---------------------------------------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------------------------------------
function compile(gl, type, src, label) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error('Shader compile failed (' + label + '): ' + log);
  }
  return s;
}
function makeProgram(gl, vsSrc, fsSrc, label) {
  const vs = compile(gl, gl.VERTEX_SHADER, vsSrc, label + '.vs');
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc, label + '.fs');
  const p = gl.createProgram();
  gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Program link failed (' + label + '): ' + gl.getProgramInfoLog(p));
  gl.deleteShader(vs); gl.deleteShader(fs);
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i);
    const name = info.name.replace(/\[0\]$/, '');
    u[name] = gl.getUniformLocation(p, info.name);
  }
  return { p, u, label };
}

const DEFAULT_UI = { hover: -1, sources: null, target: -1, player: -1, dim: 0 };

// ---------------------------------------------------------------------------------------------------------
export class Renderer {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.opts = opts;
    this.quality = opts.quality === undefined ? 2 : Math.max(0, Math.min(2, opts.quality | 0));
    this.film = !!opts.film;
    this.debug = !!opts.debug;
    this.profile = !!opts.profile; this.passMs = {};
    const gl = canvas.getContext('webgl2', {
      alpha: false, antialias: false, depth: false, stencil: false, premultipliedAlpha: false,
      powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.preserveDrawingBuffer,
    });
    if (!gl) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    this.lost = false;
    this.glErrors = [];

    this.cssW = canvas.clientWidth || 800; this.cssH = canvas.clientHeight || 450;
    this.pxW = canvas.width; this.pxH = canvas.height; this.pxk = 1; this.dpr = 1;
    this.view = { scale: 1, ox: 0, oy: 0 };
    this.cam = { zoom: 1, cx: 800, cy: 450 };
    this._fit = { ww: 1600, wh: 900, top: 0, bottom: 0, left: 0, right: 0, s: 1, ox: 0, oy: 0 };
    this._camSet = false;

    // CPU-side effect state (survives context loss)
    this.pdata = new Float32Array(PCAP * PSTRIDE);
    this.pHead = 0; this.pCount = 0; this.pSince = 0;
    this.udata = new Float32Array(NPULSE * PUSTRIDE);
    this.uHead = 0; this.uLive = 0; this.uLast = -1e9;
    this._fxq = [];
    this._elT0 = -1e9; this._elCi = 0;
    this._rs = 0x9e3779b9 | 0;
    this._sim = null; this._ns = 0;
    this._lastT = null; this._ever = false;
    this._pal = new Float32Array(8 * 3);
    for (let i = 0; i < 7; i++) { this._pal[i * 3] = PALETTE[i][0]; this._pal[i * 3 + 1] = PALETTE[i][1]; this._pal[i * 3 + 2] = PALETTE[i][2]; }
    this._pal[21] = this._pal[22] = this._pal[23] = 0;

    this._onLost = (e) => { e.preventDefault(); this.lost = true; };
    this._onRestored = () => { try { this._initGL(); this.lost = false; this._allocTargets(); } catch (err) { this.lost = true; console.error(err); } };
    canvas.addEventListener('webglcontextlost', this._onLost, false);
    canvas.addEventListener('webglcontextrestored', this._onRestored, false);

    this._initGL();
    this.resize(this.cssW, this.cssH, opts.dpr || 1);
  }

  // ---- GL resource creation -------------------------------------------------------------------------------
  _initGL() {
    const gl = this.gl;
    const extF = gl.getExtension('EXT_color_buffer_float');
    const extH = gl.getExtension('EXT_color_buffer_half_float');
    this._hdrOk = !!(extF || extH);
    this._floatFmt = this._hdrOk && !this.opts.forceLDR;
    this._ldr10 = true;                            // no float targets: use RGB10_A2 (core WebGL2), else RGBA8
    this.hdr = this._floatFmt ? 1 : 0.55;          // scene value scale when stuck with a fixed-point target
    gl.getExtension('OES_texture_float_linear');

    const P = (this.P = {});
    P.bg = makeProgram(gl, VS_FULL, FS_BG, 'bg');
    P.star = makeProgram(gl, VS_STAR, FS_STAR, 'star');
    P.unit = makeProgram(gl, VS_UNIT, FS_CAPS, 'unit');
    P.part = makeProgram(gl, VS_PART, FS_CAPS, 'part');
    P.pulse = makeProgram(gl, VS_PULSE, FS_PULSE, 'pulse');
    P.down13k = makeProgram(gl, VS_FULL, FS_DOWN13(true), 'down13k');
    P.down13 = makeProgram(gl, VS_FULL, FS_DOWN13(false), 'down13');
    P.down5k = makeProgram(gl, VS_FULL, FS_DOWN5(true), 'down5k');
    P.down5 = makeProgram(gl, VS_FULL, FS_DOWN5(false), 'down5');
    P.up = makeProgram(gl, VS_FULL, FS_UP, 'up');
    P.comp = makeProgram(gl, VS_FULL, FS_COMP, 'comp');

    // shared unit quad
    this.quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    // empty VAO for the fullscreen triangle
    this.vaoEmpty = gl.createVertexArray();

    // units: one buffer per sim array
    this.vaoUnit = gl.createVertexArray();
    gl.bindVertexArray(this.vaoUnit);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this._ucap = 0;
    this._ubufs = [];
    const specs = [['x', gl.FLOAT, 1], ['y', gl.FLOAT, 2], ['px', gl.FLOAT, 3], ['py', gl.FLOAT, 4], ['vx', gl.FLOAT, 5], ['vy', gl.FLOAT, 6],
      ['owner', gl.BYTE, 7], ['phase', gl.FLOAT, 8], ['state', gl.UNSIGNED_BYTE, 9]];
    for (const [key, type, loc] of specs) {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 1, type, false, 0, 0); gl.vertexAttribDivisor(loc, 1);
      this._ubufs.push({ key, buf: b });
    }

    // stars
    this.starBuf = gl.createBuffer();
    this.vaoStar = gl.createVertexArray();
    gl.bindVertexArray(this.vaoStar);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starBuf);
    for (let k = 0; k < 6; k++) { gl.enableVertexAttribArray(1 + k); gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, SSTRIDE * 4, k * 16); gl.vertexAttribDivisor(1 + k, 1); }
    this._scap = 0;

    // particles
    this.partBuf = gl.createBuffer();
    this.vaoPart = gl.createVertexArray();
    gl.bindVertexArray(this.vaoPart);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.pdata, gl.DYNAMIC_DRAW);
    for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(1 + k); gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, PSTRIDE * 4, k * 16); gl.vertexAttribDivisor(1 + k, 1); }
    this.pSince = PCAP; // force a full upload of the (possibly non-empty) CPU copy

    // pulses
    this.pulseBuf = gl.createBuffer();
    this.vaoPulse = gl.createVertexArray();
    gl.bindVertexArray(this.vaoPulse);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pulseBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.udata, gl.DYNAMIC_DRAW);
    for (let k = 0; k < 3; k++) { gl.enableVertexAttribArray(1 + k); gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, PUSTRIDE * 4, k * 16); gl.vertexAttribDivisor(1 + k, 1); }
    gl.bindVertexArray(null);

    this.scene = null; this.bl = [];
    this._sim = null; this._scap = 0;   // force per-match buffers to be rebuilt
  }

  _mkTex(w, h, hdr) {
    const gl = this.gl;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    if (hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    else if (this._ldr10) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB10_A2, w, h, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    return { tex: t, fbo: f, w, h, ok };
  }
  _freeTargets() {
    const gl = this.gl;
    if (this.scene) { gl.deleteTexture(this.scene.tex); gl.deleteFramebuffer(this.scene.fbo); this.scene = null; }
    for (const b of this.bl) { gl.deleteTexture(b.tex); gl.deleteFramebuffer(b.fbo); }
    this.bl = [];
  }
  _allocTargets() {
    const gl = this.gl;
    this._freeTargets();
    const W = this.pxW, H = this.pxH;
    if (W < 2 || H < 2) return;
    let s = this._mkTex(W, H, this._floatFmt);
    if (!s.ok && this._floatFmt) {            // half-float not renderable after all: fixed-point fallback
      gl.deleteTexture(s.tex); gl.deleteFramebuffer(s.fbo);
      this._floatFmt = false; this.hdr = 0.55;
      s = this._mkTex(W, H, false);
    }
    if (!s.ok && this._ldr10) {
      gl.deleteTexture(s.tex); gl.deleteFramebuffer(s.fbo);
      this._ldr10 = false;
      s = this._mkTex(W, H, false);
    }
    this.scene = s;
    const levels = this.quality === 0 ? 0 : this.quality === 1 ? 3 : 5;
    let w = W, h = H;
    for (let i = 0; i < levels; i++) {
      w = Math.max(1, (w + 1) >> 1); h = Math.max(1, (h + 1) >> 1);
      if (w < 3 || h < 3) break;
      const b = this._mkTex(w, h, this._floatFmt);
      this.bl.push(b);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  // ---- public: sizing / camera ------------------------------------------------------------------------
  resize(cssW, cssH, dpr = 1) {
    cssW = Math.max(1, cssW || 1); cssH = Math.max(1, cssH || 1);
    dpr = Math.min(2, Math.max(0.5, dpr || 1));
    const maxPx = this.quality === 0 ? 2.3e6 : this.quality === 1 ? 4.3e6 : 8.5e6;
    let w = Math.max(2, Math.round(cssW * dpr)), h = Math.max(2, Math.round(cssH * dpr));
    if (w * h > maxPx) { const k = Math.sqrt(maxPx / (w * h)); w = Math.max(2, Math.round(w * k)); h = Math.max(2, Math.round(h * k)); }
    this.canvas.width = w; this.canvas.height = h;
    this.cssW = cssW; this.cssH = cssH; this.dpr = dpr;
    this.pxW = w; this.pxH = h; this.pxk = 0.5 * (w / cssW + h / cssH);
    if (!this.lost) this._allocTargets();
    const f = this._fit;
    this.fit(f.ww, f.wh, f);
  }

  setQuality(q) {
    q = Math.max(0, Math.min(2, q | 0));
    if (q === this.quality) return;
    this.quality = q;
    this.resize(this.cssW, this.cssH, this.dpr);
  }

  fit(worldW, worldH, margin) {
    const m = margin || {};
    const f = this._fit;
    f.ww = worldW; f.wh = worldH;
    f.top = m.top || 0; f.bottom = m.bottom || 0; f.left = m.left || 0; f.right = m.right || 0;
    const aw = Math.max(1, this.cssW - f.left - f.right), ah = Math.max(1, this.cssH - f.top - f.bottom);
    f.s = Math.min(aw / worldW, ah / worldH);
    f.ox = f.left + (aw - worldW * f.s) / 2;
    f.oy = f.top + (ah - worldH * f.s) / 2;
    if (!this._camSet) { this.cam.cx = worldW / 2; this.cam.cy = worldH / 2; }
    this._updateView();
  }

  // zoom multiplier about the world point (cx, cy): that point keeps its fitted screen position.
  setCamera(zoom, cx, cy) {
    const f = this._fit;
    this.cam.zoom = Math.max(0.2, Math.min(8, zoom === undefined ? 1 : zoom));
    this.cam.cx = cx === undefined ? f.ww / 2 : cx;
    this.cam.cy = cy === undefined ? f.wh / 2 : cy;
    this._camSet = cx !== undefined || cy !== undefined;
    this._updateView();
  }

  _updateView() {
    const f = this._fit, c = this.cam, v = this.view;
    const s = f.s * c.zoom;
    v.scale = s;
    v.ox = f.ox + c.cx * f.s - c.cx * s;
    v.oy = f.oy + c.cy * f.s - c.cy * s;
  }

  worldToScreen(x, y) { const v = this.view; return [v.ox + x * v.scale, v.oy + y * v.scale]; }
  screenToWorld(sx, sy) { const v = this.view; return [(sx - v.ox) / v.scale, (sy - v.oy) / v.scale]; }

  // ---- events -> effects ---------------------------------------------------------------------------------
  fx(events) {
    if (!events || !events.length) return;
    const q = this._fxq;
    for (let i = 0; i < events.length && q.length < 256; i++) q.push(events[i]);
  }

  _rnd() {
    let s = this._rs;
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    this._rs = s;
    return (s >>> 0) / 4294967296;
  }

  _spawn(x, y, vx, vy, t0, life, size, inten, kind, ci, seed) {
    const d = this.pdata; const o = this.pHead * PSTRIDE;
    d[o] = x; d[o + 1] = y; d[o + 2] = vx; d[o + 3] = vy;
    d[o + 4] = t0; d[o + 5] = life; d[o + 6] = size; d[o + 7] = inten;
    d[o + 8] = kind; d[o + 9] = ci; d[o + 10] = seed;
    this.pHead = (this.pHead + 1) % PCAP;
    if (this.pCount < PCAP) this.pCount++;
    this.pSince++;
  }

  _pulse(x, y, t0, dur, r0, r1, kind, ci, inten) {
    const d = this.udata; const o = this.uHead * PUSTRIDE;
    d[o] = x; d[o + 1] = y; d[o + 2] = t0; d[o + 3] = dur;
    d[o + 4] = r0; d[o + 5] = r1; d[o + 6] = kind; d[o + 7] = ci;
    d[o + 8] = inten; d[o + 9] = this._rnd();
    this.uHead = (this.uHead + 1) % NPULSE;
    if (this.uLive < NPULSE) this.uLive++;
    if (t0 + dur > this.uLast) this.uLast = t0 + dur;
  }

  _starEvents(sim, now) {
    const q = this._fxq;
    for (let i = 0; i < q.length; i++) {
      const e = q[i];
      if (e.t === 'eliminated') {
        this._elT0 = now; this._elCi = e.owner >= 0 && e.owner < 6 ? e.owner : 6;
        continue;
      }
      const s = e.star;
      if (!(e.t === 'capture' || e.t === 'levelup' || e.t === 'launch')) continue;
      if (s === undefined || s < 0 || s >= sim.ns) continue;
      const x = sim.sx[s], y = sim.sy[s], r = sim.sr[s];
      const ci = e.owner >= 0 && e.owner < 6 ? e.owner : 6;
      if (e.t === 'capture') {
        this._pulse(x, y, now, 2.0, r, r + 140, 0, ci, 1.0);
        this._pulse(x, y, now + 0.2, 1.6, r, r + 92, 0, ci, 0.7);
        this._pulse(x, y, now, 0.55, r * 0.85, r, 3, ci, 0.6);
        const n = 52;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * 6.2832 + this._rnd() * 0.3, sp = 30 + this._rnd() * 105;
          this._spawn(x + Math.cos(a) * r, y + Math.sin(a) * r, Math.cos(a) * sp, Math.sin(a) * sp, now, 0.8 + this._rnd() * 1.0, 0.9 + this._rnd() * 0.7, 1.15, 4, ci, this._rnd());
        }
        this._spawn(x, y, 0, 0, now, 0.5, r * 2.5, 0.55, 1, ci, 0);
        this._flash[s] = 1;
      } else if (e.t === 'levelup') {
        this._pulse(x, y, now, 1.5, r, r + 70, 1, ci, 0.55);
        this._pulse(x, y, now, 1.6, r, r + 62, 4, ci, 1.25);
        this._pulse(x, y, now + 0.3, 1.4, r, r + 54, 4, ci, 0.8);
        const n = 26;
        for (let k = 0; k < n; k++) {
          const a = this._rnd() * 6.2832, rr = r * (0.9 + this._rnd() * 0.6);
          this._spawn(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.5, (this._rnd() - 0.5) * 7, -(12 + this._rnd() * 22), now + this._rnd() * 0.35, 1.0 + this._rnd() * 1.0, 0.9 + this._rnd() * 0.6, 0.9, 3, ci, this._rnd());
        }
        this._swell[s] = 1;
        if (this._flash[s] < 0.35) this._flash[s] = 0.35;
      } else { // launch
        const k = Math.min(1, (e.n || 20) / 70);
        this._pulse(x, y, now, 0.75, r + 3, r + 26 + 8 * k, 2, ci, 0.45 + 0.5 * k);
      }
    }
    q.length = 0;
  }

  _consumeKills(sim, now) {
    const kn = sim.kn;
    if (kn > 0) {
      const budget = 200;
      const p = kn > budget ? budget / kn : 1;
      const boost = p < 1 ? Math.min(1.7, 1 / Math.sqrt(p)) : 1;
      const ns = sim.ns, sx = sim.sx, sy = sim.sy, kx = sim.kx, ky = sim.ky, ko = sim.ko;
      const kick = this._kick, fk = this._fk, con = sim.con, sr = sim.sr;
      for (let i = 0; i < kn; i++) {
        if (p < 1 && this._rnd() > p) continue;
        const x = kx[i], y = ky[i], o = ko[i];
        if (o >= 0) {
          const ci = o < 6 ? o : 6;
          // a kill beside a contested star burns a little brighter and larger, and stirs that star's fight glow
          let hot = 1;
          for (let s = 0; s < ns; s++) {
            if (!con[s]) continue;
            const dx = sx[s] - x, dy = sy[s] - y, rr = sr[s] + 48;
            if (dx * dx + dy * dy < rr * rr) { hot = 1.35; const f = fk[s] + 0.035 / p; fk[s] = f > 1.3 ? 1.3 : f; break; }
          }
          this._spawn(x, y, 0, 0, now, 0.26 + this._rnd() * 0.12, (5.4 + this._rnd() * 3.6) * (hot > 1 ? 1.25 : 1), 0.8 * boost * hot, 1, ci, 0);
          const nf = 2 + (this._rnd() < (hot > 1 ? 0.9 : 0.5) ? 1 : 0);
          for (let k = 0; k < nf; k++) {
            const a = this._rnd() * 6.2832, sp = 16 + this._rnd() * 56;
            this._spawn(x, y, Math.cos(a) * sp, Math.sin(a) * sp, now, 0.4 + this._rnd() * 0.6, (0.85 + this._rnd() * 0.5) * (hot > 1 ? 1.25 : 1), 1.2 * hot, 0, ci, 0);
          }
        } else {
          const ci = -2 - o;
          // nearest star
          let best = -1, bd = 1e9;
          for (let s = 0; s < ns; s++) { const dx = sx[s] - x, dy = sy[s] - y; const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = s; } }
          if (best >= 0) {
            const d = Math.sqrt(bd) || 1;
            const ix = (sx[best] - x) / d, iy = (sy[best] - y) / d;
            const sp = 55 + this._rnd() * 40;
            this._spawn(x - ix * 5, y - iy * 5, ix * sp, iy * sp, now, 0.22 + this._rnd() * 0.12, 0.8, 0.9, 2, ci < 6 ? ci : 6, 0);
            this._spawn(x, y, 0, 0, now, 0.2, 3.6, 0.3 * boost, 1, ci < 6 ? ci : 6, 0);
            if (kick && best < kick.length) { const kk = kick[best] + 0.012 / p; kick[best] = kk > 0.7 ? 0.7 : kk; }
          }
        }
      }
    }
    sim.kn = 0;
  }

  // ---- per-star display state ----------------------------------------------------------------------------
  _allocStars(sim) {
    const ns = sim.ns;
    this._ns = ns; this._sim = sim;
    this._sd = new Float32Array(ns * SSTRIDE);
    this._dR = new Float32Array(ns); this._dHp = new Float32Array(ns); this._dCore = new Float32Array(ns);
    this._dGlow = new Float32Array(ns); this._dFlick = new Float32Array(ns); this._dHov = new Float32Array(ns);
    this._dSel = new Float32Array(ns); this._dTgt = new Float32Array(ns); this._dCol = new Float32Array(ns * 3);
    this._kick = new Float32Array(ns);
    this._fk = new Float32Array(ns); this._flash = new Float32Array(ns); this._swell = new Float32Array(ns);
    this._dICol = new Float32Array(ns * 3); this._dIStr = new Float32Array(ns);
    this._prevHp = new Float32Array(ns); this._drT = new Float32Array(ns).fill(10);
    this._tSel = new Float32Array(ns);
    this._snap = true;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this._sd.byteLength, gl.DYNAMIC_DRAW);
    this._scap = ns;
    // a new match starts a new set of effects
    this.pCount = 0; this.pHead = 0; this.pSince = 0; this.uLive = 0; this.uHead = 0; this.uLast = -1e9;
    this._fxq.length = 0;
    this.udata.fill(0); this.pdata.fill(0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pdata);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.pulseBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.udata);
  }

  _updateStars(sim, dt, ui, t) {
    const ns = sim.ns;
    const sd = this._sd;
    const snap = this._snap; this._snap = false;
    const kR = snap ? 1 : 1 - Math.exp(-dt * 7), kH = snap ? 1 : 1 - Math.exp(-dt * 9), kC = snap ? 1 : 1 - Math.exp(-dt * 6);
    const kG = snap ? 1 : 1 - Math.exp(-dt * 3.2), kU = snap ? 1 : 1 - Math.exp(-dt * 12), kF = snap ? 1 : 1 - Math.exp(-dt * 5);
    const kk = Math.exp(-dt * 2.6);
    const kI = snap ? 1 : 1 - Math.exp(-dt * 6), kRU = snap ? 1 : 1 - Math.exp(-dt * 4.2);
    const dkF = Math.exp(-dt * 3.2), dkB = Math.exp(-dt * 2.7);
    const tSel = this._tSel; tSel.fill(0);
    const src = ui.sources;
    if (src) for (let i = 0; i < src.length; i++) { const s = src[i]; if (s >= 0 && s < ns) tSel[s] = 1; }
    const hover = ui.hover === undefined ? -1 : ui.hover, target = ui.target === undefined ? -1 : ui.target;
    const player = ui.player === undefined ? -1 : ui.player;
    const pal = this._pal;
    const { sOwner, sLevel, sHp, sCore, gar, con, dive, sr, sx, sy } = sim;
    const dR = this._dR, dHp = this._dHp, dCore = this._dCore, dGlow = this._dGlow, dFlick = this._dFlick;
    const dHov = this._dHov, dSel = this._dSel, dTgt = this._dTgt, dCol = this._dCol, kick = this._kick;
    const fkA = this._fk, flashA = this._flash, swellA = this._swell, dICol = this._dICol, dIStr = this._dIStr;
    const prevHp = this._prevHp, drT = this._drT;
    for (let s = 0; s < ns; s++) {
      const o = sOwner[s], lv = sLevel[s];
      const neutral = o < 0;
      const pi = neutral ? 6 : o;
      // radius / integrity / core
      dR[s] += (sr[s] - dR[s]) * (sr[s] > dR[s] ? kRU : kR);   // growth is slower: the star swells
      const maxHp = LV.maxHp[lv];
      dHp[s] += (Math.max(0, Math.min(1, sHp[s] / maxHp)) - dHp[s]) * kH;
      const cm = LV.core[lv];
      dCore[s] += ((cm > 0 ? Math.min(1, sCore[s] / cm) : 0) - dCore[s]) * kH;
      // colour crossfade
      // neutrals sit back: ~20% dimmer than the coloured stars, and a touch cooler so they do not read as white
      for (let c = 0; c < 3; c++) { const i3 = s * 3 + c; dCol[i3] += (pal[pi * 3 + c] * (neutral ? NEUTRAL_TINT[c] : 1) - dCol[i3]) * kC; }
      // strongest intruding colour (largest foreign garrison; index 0 = neutral guards)
      let bi = -1, bg = 0;
      const gb = s * 8, own = o + 1;
      for (let k = 0; k < 7; k++) { if (k === own) continue; const gk = gar[gb + k]; if (gk > bg) { bg = gk; bi = k; } }
      let tIS = 0;
      if (bi >= 0 && (con[s] || dive[s])) {
        const ci = bi === 0 ? 6 : bi - 1;
        for (let c = 0; c < 3; c++) { const i3 = s * 3 + c; dICol[i3] += (pal[ci * 3 + c] - dICol[i3]) * (dIStr[s] < 0.05 ? 1 : kI); }
        const share = bg / (bg + gar[gb + own] + 1);
        tIS = (dive[s] ? 1 : 0.8) * (0.55 + 0.45 * share);
      }
      dIStr[s] += (tIS - dIStr[s]) * kI;
      // integrity drain pulse: each hp drop (at most ~4.5 per second) sends a flash inward
      const hpNow = sHp[s];
      drT[s] += dt;
      if (hpNow < prevHp[s] - 1e-4 && drT[s] > 0.22 && !snap) drT[s] = 0;
      prevHp[s] = hpNow;
      const dpp = 1 - drT[s] / 0.5;
      const drainP = dpp > 0 ? dpp : 0;
      fkA[s] *= dkF; flashA[s] *= dkB;
      const swv = swellA[s];
      if (swv > 0) swellA[s] = swv - dt / 1.4 > 0 ? swv - dt / 1.4 : 0;
      // glow from level and garrison (saturating)
      const g = gar[s * 8 + o + 1];
      const sat = Math.min(1, g / (LV.cap[lv] * 0.6));
      let gi = (0.50 + 0.15 * lv) * (0.55 + 0.75 * Math.sqrt(sat));
      if (neutral) gi *= 0.5;
      else if (o === player) gi *= 1.1;
      dGlow[s] += (gi - dGlow[s]) * kG;
      dFlick[s] += ((con[s] ? (dive[s] ? 1 : 0.7) : 0) - dFlick[s]) * kF;
      dHov[s] += ((s === hover ? 1 : 0) - dHov[s]) * kU;
      dSel[s] += (tSel[s] - dSel[s]) * kU;
      dTgt[s] += ((s === target ? 1 : 0) - dTgt[s]) * kU;
      kick[s] *= kk;
      const b = s * SSTRIDE;
      sd[b] = sx[s]; sd[b + 1] = sy[s]; sd[b + 2] = dR[s] * (1 + 0.09 * Math.sin(Math.PI * (1 - swellA[s])) * (swellA[s] > 0 ? 1 : 0)); sd[b + 3] = lv;
      sd[b + 4] = dCol[s * 3]; sd[b + 5] = dCol[s * 3 + 1]; sd[b + 6] = dCol[s * 3 + 2];
      sd[b + 7] = dGlow[s] * (1 + kick[s]);
      sd[b + 8] = dHp[s]; sd[b + 9] = dCore[s]; sd[b + 10] = dFlick[s]; sd[b + 11] = dHov[s];
      sd[b + 12] = dSel[s]; sd[b + 13] = dTgt[s]; sd[b + 14] = neutral ? 1 : 0; sd[b + 15] = (s * 0.6180339887) % 1 * 6.2831853;
      sd[b + 16] = dICol[s * 3]; sd[b + 17] = dICol[s * 3 + 1]; sd[b + 18] = dICol[s * 3 + 2]; sd[b + 19] = dIStr[s];
      sd[b + 20] = drainP; sd[b + 21] = fkA[s]; sd[b + 22] = flashA[s]; sd[b + 23] = 0;
    }
  }

  // ---- uniforms ------------------------------------------------------------------------------------------
  _common(pr, t) {
    const gl = this.gl, u = pr.u;
    if (u.u_res) gl.uniform2f(u.u_res, this.pxW, this.pxH);
    const v = this.view, k = this.pxW / this.cssW, ky = this.pxH / this.cssH;
    const sc = v.scale * 0.5 * (k + ky);
    if (u.u_scale) gl.uniform1f(u.u_scale, sc);
    if (u.u_off) gl.uniform2f(u.u_off, v.ox * k, v.oy * ky);
    if (u.u_time) gl.uniform1f(u.u_time, t);
    if (u.u_hdr) gl.uniform1f(u.u_hdr, this.hdr);
    if (u.u_aa) gl.uniform1f(u.u_aa, 1 / sc);
    if (u.u_pal) gl.uniform3fv(u.u_pal, this._pal);
    if (u.u_pxk) gl.uniform1f(u.u_pxk, this.pxk);
  }

  // ---- the frame -----------------------------------------------------------------------------------------
  render(sim, alpha, timeSec, ui) {
    if (this.lost || !this.scene) { if (sim) sim.kn = 0; return; }
    ui = ui || DEFAULT_UI;
    const gl = this.gl;
    const t = timeSec || 0;
    let dt = this._lastT === null ? 0.016 : t - this._lastT;
    if (dt < 0) { // time went backwards: new session; drop every effect
      this.pCount = 0; this.pHead = 0; this.pSince = PCAP; this.uLive = 0; this.uLast = -1e9; this.pdata.fill(0); this.udata.fill(0); dt = 0.016; this._elT0 = -1e9;
    }
    if (dt > 0.1) dt = 0.1;
    this._lastT = t;
    if (this._sim !== sim || this._ns !== sim.ns) this._allocStars(sim);
    alpha = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha;

    if (this._fxq.length) this._starEvents(sim, t);
    this._updateStars(sim, dt, ui, t);
    this._consumeKills(sim, t);

    if (this.profile) { this.gl.finish(); this._pm = performance.now(); }
    // upload dynamic data
    gl.bindBuffer(gl.ARRAY_BUFFER, this.starBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this._sd);
    if (this.pSince > 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf);
      if (this.pSince >= PCAP) gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pdata);
      else {
        const start = (this.pHead - this.pSince + PCAP) % PCAP;
        const n1 = Math.min(this.pSince, PCAP - start);
        gl.bufferSubData(gl.ARRAY_BUFFER, start * PSTRIDE * 4, this.pdata, start * PSTRIDE, n1 * PSTRIDE);
        if (n1 < this.pSince) gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.pdata, 0, (this.pSince - n1) * PSTRIDE);
      }
      this.pSince = 0;
    }
    const pulsesLive = this.uLive > 0 && t < this.uLast;
    if (pulsesLive) { gl.bindBuffer(gl.ARRAY_BUFFER, this.pulseBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.udata); }
    const n = sim.n;
    if (n > 0) this._uploadUnits(sim, n);

    // ---------- scene ----------
    const W = this.pxW, H = this.pxH;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.fbo);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vaoEmpty);
    let P = this.P.bg;
    gl.useProgram(P.p); this._common(P, t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (this.profile) this._mark('bg');

    gl.enable(gl.BLEND);
    // stars: premultiplied over (glow additive, body occludes)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    P = this.P.star;
    gl.useProgram(P.p); this._common(P, t);
    gl.bindVertexArray(this.vaoStar);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sim.ns);
    if (this.profile) this._mark('stars');

    // everything else is additive
    gl.blendFunc(gl.ONE, gl.ONE);
    const us = Math.max(0.55, Math.min(1.6, this.view.scale / 1.15)) * (this.pxW / this.cssW);
    const bright = this.film ? 1.05 : 1.0;
    if (n > 0) {
      P = this.P.unit;
      gl.useProgram(P.p); this._common(P, t);
      gl.uniform1f(P.u.u_alpha, alpha);
      gl.uniform1f(P.u.u_us, us);
      gl.uniform1f(P.u.u_bright, bright);
      gl.uniform1f(P.u.u_player, ui.player === undefined ? -1 : ui.player);
      gl.bindVertexArray(this.vaoUnit);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
    if (this.profile) this._mark('units');
    if (this.pCount > 0) {
      P = this.P.part;
      gl.useProgram(P.p); this._common(P, t);
      gl.uniform1f(P.u.u_us, us);
      gl.bindVertexArray(this.vaoPart);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.pCount);
    }
    if (pulsesLive) {
      P = this.P.pulse;
      gl.useProgram(P.p); this._common(P, t);
      gl.bindVertexArray(this.vaoPulse);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.uLive);
    }
    gl.disable(gl.BLEND);
    if (this.profile) this._mark('fx');

    // ---------- bloom ----------
    const nb = this.bl.length;
    if (nb > 0) this._bloom();
    if (this.profile) this._mark('bloom');

    // ---------- composite ----------
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.bindVertexArray(this.vaoEmpty);
    P = this.P.comp;
    gl.useProgram(P.p);
    const q = this.quality;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.scene.tex);
    gl.uniform1i(P.u.u_scene, 0);
    if (nb > 0) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.bl[0].tex); gl.uniform1i(P.u.u_bloom, 1); }
    const film = this.film;
    gl.uniform1f(P.u.u_bloomI, nb > 0 ? (q === 2 ? 0.5 : 0.45) * (film ? 1.25 : 1) : 0);
    gl.uniform1f(P.u.u_ca, q > 0 ? (film ? 0.014 : 0.007) : 0);
    gl.uniform1f(P.u.u_grain, (film ? 1.7 : 1.0) / 255);
    gl.uniform1f(P.u.u_dim, ui.dim || 0);
    gl.uniform1f(P.u.u_time, t);
    gl.uniform1f(P.u.u_invHdr, 1 / this.hdr);
    gl.uniform1f(P.u.u_exposure, 1.0);
    gl.uniform1f(P.u.u_vig, film ? 0.62 : 0.5);
    gl.uniform1f(P.u.u_sat, 1.32);
    const eage = t - this._elT0;
    gl.uniform1f(P.u.u_elT, eage >= 0 && eage < 2.6 ? eage : -1);
    gl.uniform3f(P.u.u_elCol, this._pal[this._elCi * 3], this._pal[this._elCi * 3 + 1], this._pal[this._elCi * 3 + 2]);
    gl.uniform2f(P.u.u_res, W, H);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (nb > 0) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, null); gl.activeTexture(gl.TEXTURE0); }
    gl.bindVertexArray(null);

    if (this.profile) this._mark('comp');
    if (this.debug) { let e; while ((e = gl.getError()) !== gl.NO_ERROR) this.glErrors.push(e); }
  }

  _mark(name) {
    this.gl.finish();
    const now = performance.now();
    this.passMs[name] = (this.passMs[name] || 0) + (now - this._pm);
    this._pm = now;
  }

  _uploadUnits(sim, n) {
    const gl = this.gl;
    const cap = sim.x.length;
    if (cap > this._ucap) {
      for (const b of this._ubufs) {
        gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
        gl.bufferData(gl.ARRAY_BUFFER, cap * 4, gl.DYNAMIC_DRAW);
      }
      this._ucap = cap;
    }
    const ub = this._ubufs;
    for (let i = 0; i < ub.length; i++) {
      const b = ub[i];
      gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, sim[b.key], 0, n);
    }
  }

  _bloom() {
    const gl = this.gl, bl = this.bl, P = this.P;
    const q = this.quality;
    gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vaoEmpty);
    gl.activeTexture(gl.TEXTURE0);
    let srcTex = this.scene.tex, sw = this.pxW, sh = this.pxH;
    for (let i = 0; i < bl.length; i++) {
      const b = bl[i];
      const pr = q === 2 ? (i === 0 ? P.down13k : P.down13) : (i === 0 ? P.down5k : P.down5);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.fbo);
      gl.viewport(0, 0, b.w, b.h);
      gl.useProgram(pr.p);
      gl.bindTexture(gl.TEXTURE_2D, srcTex);
      gl.uniform1i(pr.u.u_tex, 0);
      gl.uniform2f(pr.u.u_texel, 1 / sw, 1 / sh);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      srcTex = b.tex; sw = b.w; sh = b.h;
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    const up = P.up;
    gl.useProgram(up.p);
    gl.uniform1i(up.u.u_tex, 0);
    for (let i = bl.length - 2; i >= 0; i--) {
      const b = bl[i], s = bl[i + 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, b.fbo);
      gl.viewport(0, 0, b.w, b.h);
      gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.uniform2f(up.u.u_texel, 1 / s.w, 1 / s.h);
      gl.uniform1f(up.u.u_w, 0.62);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  dispose() {
    const gl = this.gl;
    this.canvas.removeEventListener('webglcontextlost', this._onLost, false);
    this.canvas.removeEventListener('webglcontextrestored', this._onRestored, false);
    if (!this.lost && gl && !gl.isContextLost()) {
      this._freeTargets();
      for (const k in this.P) gl.deleteProgram(this.P[k].p);
      for (const b of this._ubufs) gl.deleteBuffer(b.buf);
      gl.deleteBuffer(this.quad); gl.deleteBuffer(this.starBuf); gl.deleteBuffer(this.partBuf); gl.deleteBuffer(this.pulseBuf);
      gl.deleteVertexArray(this.vaoEmpty); gl.deleteVertexArray(this.vaoUnit); gl.deleteVertexArray(this.vaoStar);
      gl.deleteVertexArray(this.vaoPart); gl.deleteVertexArray(this.vaoPulse);
    }
    this.lost = true; this.scene = null; this._sim = null;
  }
}

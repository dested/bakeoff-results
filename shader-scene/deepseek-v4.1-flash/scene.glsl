#version 300 es
/*
    THE LAMPLIGHTER
    ---------------
    A colossal hermit crab carries the last lighthouse across a moonlit tidal flat.
    Everything on screen is drawn procedurally by this single fragment shader.
    One pass, no textures, no meshes. The host page only supplies time, resolution
    and a smoothed pointer position.

    Scene loop: 60 seconds, built so that t = 60 flows back into t = 0 invisibly.
      Act I  ( 0 - 30 s)  a wandering star-moth wakes the crab; it walks, raises its
                          claw and the lighthouse answers with a pulse of light.
      Act II (30 - 60 s)  the crab wanders back while the beam catches the tide:
                          a second, larger bloom sends sparks rising from the sea.

    Coordinate conventions:
      * World space is aspect-corrected with the origin at screen centre, y up.
      * One unit is roughly one screen height, so 1080p spans y in [-0.5, 0.5].
      * The sea horizon sits at HORIZON, the crab's feet rest at GROUND.
*/

precision highp float;

uniform vec2  u_res;      // render target size in pixels
uniform float u_time;     // seconds, unbounded
uniform vec2  u_pointer;  // pointer / star-moth, normalised [0,1], y up
uniform float u_press;    // click / tap pulse [0,1]

out vec4 fragColor;

#define PI   3.14159265359
#define TAU  6.28318530718
#define LOOP 60.0
#define W0   0.10471975512   // TAU / LOOP; endless oscillations use integer multiples

const float HORIZON   = -0.055;
const float GROUND    = -0.345;
const vec2  MOON_POS  = vec2(-0.500, 0.215);
const float MOON_RAD  = 0.178;
const vec2  LH_BASE   = vec2(0.020, 0.312);   // lighthouse foot, in crab-local space

// Globals set once per pixel in main(). gAA is the anti-aliasing width in world units.
float gAA = 0.0014;
vec2  gPtr = vec2(0.0);       // pointer in world space

// -----------------------------------------------------------------------------
//  Small maths helpers
// -----------------------------------------------------------------------------
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// Smooth Hermite step that also works when a > b (edge0 > edge1).
float sstep(float a, float b, float x){
    float t = clamp((x - a) / (b - a), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}

float hash11(float p){ p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }

float hash12(vec2 p){
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p){
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

// Value noise + a few fbm flavours (kept small: procedural clouds & water).
float vnoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm3(vec2 p){
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 3; i++){
        s += a * vnoise(p);
        p = rot(0.63) * p * 2.03 + vec2(1.7, 9.2);
        a *= 0.5;
    }
    return s / 0.875;
}

float fbm4(vec2 p){
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++){
        s += a * vnoise(p);
        p = rot(0.57) * p * 2.02 + vec2(4.1, 2.3);
        a *= 0.5;
    }
    return s / 0.9375;
}

// Envelope helpers. env() rises a->b, holds, falls c->d. impact() is a short
// attack followed by an exponential afterglow, used for the two light blooms.
float env(float t, float a, float b, float c, float d){
    return sstep(a, b, t) * (1.0 - sstep(c, d, t));
}

float impact(float t, float t0, float decay){
    if (t < t0 - 0.75) return 0.0;
    float pre  = sstep(t0 - 0.75, t0, t);
    float post = exp(-max(t - t0, 0.0) * decay);
    return pre * post * (1.0 - sstep(t0 + 9.5, t0 + 13.4, t));
}

// Gaussian blink pulse, width in seconds.
float blinkAt(float t, float c, float w){ float x = (t - c) / w; return exp(-x * x); }

// -----------------------------------------------------------------------------
//  Tiny 2D SDF toolbox
// -----------------------------------------------------------------------------
float sdEllipse(vec2 p, vec2 r){ return (length(p / r) - 1.0) * min(r.x, r.y); }

float sdRoundBox(vec2 p, vec2 b, float r){
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdTaper(vec2 p, vec2 a, vec2 b, float ra, float rb, out vec2 n){
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-8), 0.0, 1.0);
    vec2 d = pa - ba * h;
    float l = length(d);
    n = d / max(l, 1e-5);
    return l - mix(ra, rb, h);
}

float smin(float a, float b, float k){
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

float cov(float d){ return sstep(gAA, -gAA, d); }

// Premultiplied "over" compositing, back to front.
void paint(inout vec4 o, vec3 c, float a){
    a = clamp(a, 0.0, 1.0);
    o.rgb = c * a + o.rgb * (1.0 - a);
    o.a   = a + o.a * (1.0 - a);
}

// -----------------------------------------------------------------------------
//  Camera & pose: everything that moves through the 60 s loop is described here
// -----------------------------------------------------------------------------
struct Cam { vec2 c; float z; };

Cam getCam(float t){
    float e  = env(t, 2.0, 20.0, 50.0, 58.5);
    float f1 = impact(t, 22.4, 0.62);
    float f2 = impact(t, 46.5, 0.55);
    float z  = 1.035 + 0.050 * e + 0.014 * f1 + 0.020 * f2
             + 0.004 * sin(2.0 * W0 * t + 0.4);
    vec2 c = vec2(-0.014 * e, 0.014 * e)
           + vec2(0.006, 0.004) * sin(vec2(W0 * t, 2.0 * W0 * t + 1.3));
    return Cam(c, z);
}

struct Pose {
    float t;
    vec2  anchor;     // crab's feet / ground anchor in world space
    float tilt;       // whole-body lean
    float lhLean;     // lighthouse sway around its own base
    float walk;       // 0..1 walking amount
    float dir;        // -1 walking left, +1 walking right
    float gait;       // gait phase in radians
    float raise;      // claw lift, 0..1.1
    float clawOpen;   // pincer opening
    float eyeWide;    // pupil scale during wonder
    float f1, f2;     // the two bloom pulses
};

Pose getPose(float t){
    Pose p;
    p.t = t;
    // The crab walks left in Act I and wanders back right in Act II.
    float s1 = sstep(6.5, 22.0, t);
    float s2 = sstep(34.0, 54.0, t);
    float cx = 0.300 - 0.085 * s1 + 0.085 * s2;
    float wA = sstep(6.5, 8.8, t) * (1.0 - sstep(19.0, 22.0, t));
    float wB = sstep(34.0, 36.2, t) * (1.0 - sstep(51.0, 54.0, t));
    p.walk = clamp(wA + wB, 0.0, 1.0);
    p.dir  = (t < 30.0) ? -1.0 : 1.0;
    p.gait = t * TAU / 1.06;
    p.f1 = impact(t, 22.4, 0.62);
    p.f2 = impact(t, 46.5, 0.55);
    float bob = 0.004 * sin(7.0 * W0 * t) + p.walk * 0.009 * sin(2.0 * p.gait);
    p.anchor = vec2(cx, GROUND + bob);
    p.tilt = 0.007 * sin(5.0 * W0 * t + 0.4)
           - 0.024 * p.dir * p.walk
           + 0.011 * p.walk * sin(p.gait);
    p.lhLean = 0.010 * sin(8.0 * W0 * t + 0.5) + 0.8 * p.tilt
             + 0.013 * p.walk * sin(2.0 * p.gait + 0.4);
    p.raise = clamp(env(t, 16.0, 20.2, 27.2, 31.2)
                  + 1.10 * env(t, 39.5, 43.8, 52.0, 56.2), 0.0, 1.12);
    float openHold = env(t, 19.5, 22.2, 22.9, 26.0)
                   + 1.10 * env(t, 43.0, 46.3, 47.0, 50.5);
    p.clawOpen = clamp(0.10 + 0.22 * p.raise + 0.72 * openHold
                     + 0.06 * sin(4.0 * W0 * t), 0.0, 1.15);
    p.eyeWide = 1.0 + 0.09 * (p.f1 + p.f2) + 0.04 * p.raise;
    return p;
}

vec2 lanternWorld(Pose ps){
    return ps.anchor + rot(ps.tilt) * (LH_BASE + rot(ps.lhLean) * vec2(0.0, 0.296));
}

// -----------------------------------------------------------------------------
//  Sky: gradient, stars, milky way, shooting stars, moon, clouds, sea stacks
// -----------------------------------------------------------------------------
float starLayer(vec2 p, float scale, float density, float seed, float t, float glint){
    vec2 g  = p * scale + seed * 13.7;
    vec2 id = floor(g);
    vec2 f  = fract(g) - 0.5;
    float rnd = hash12(id + seed);
    float exists = step(rnd, density);
    vec2 off = (hash22(id + seed * 3.1) - 0.5) * 0.62;
    vec2 d2 = f - off;
    float d = length(d2);
    float sz = mix(0.050, 0.092, hash12(id + seed * 7.7));
    float core = sstep(sz, 0.0, d);
    float halo = exp(-d * d / (sz * sz * 6.0)) * 0.30;
    // Integer cycles per loop keep every star's twinkle seamless at t = 60 -> 0.
    float twk = 7.0 + floor(hash12(id + seed + 5.0) * 9.0);
    float tw = 0.68 + 0.32 * sin(twk * W0 * t + rnd * TAU);
    float s = (core + halo * tw) * tw * exists;
    if (glint > 0.0){
        float cross = exp(-abs(d2.x) / 0.014) * exp(-abs(d2.y) / 0.09)
                    + exp(-abs(d2.y) / 0.014) * exp(-abs(d2.x) / 0.09);
        s += cross * glint * exists * tw * tw;
    }
    return s;
}

// One streaking meteor from a to b, visible for t0..t0+dur.
float shootingStar(vec2 p, vec2 a, vec2 b, float t, float t0, float dur){
    float u = (t - t0) / dur;
    if (u < 0.0 || u > 1.0) return 0.0;
    vec2 pos = mix(a, b, u);
    vec2 dir = normalize(b - a);
    vec2 q = p - pos;
    float along  = dot(q, dir);
    float across = abs(dot(q, vec2(-dir.y, dir.x)));
    float head = exp(-along * along / 0.000010 - across * across / 0.000012);
    float tail = exp(along * 16.0) * step(along, 0.03) * exp(-across * across / 0.00006);
    float life = sin(PI * u);
    return (head * 1.8 + tail * 0.8) * life;
}

vec3 skyColor(vec2 p, float t){
    float h = clamp((p.y - HORIZON) / 0.55, 0.0, 1.0);

    // Deep night gradient, slightly lifted and violet near the horizon.
    vec3 top = vec3(0.008, 0.014, 0.046);
    vec3 mid = vec3(0.022, 0.050, 0.120);
    vec3 hor = vec3(0.085, 0.165, 0.265);
    vec3 col = mix(hor, mid, sstep(0.0, 0.36, h));
    col = mix(col, top, sstep(0.24, 1.0, h));
    float moonSide = exp(-pow((p.x - MOON_POS.x) / 0.55, 2.0));
    col += vec3(0.13, 0.085, 0.095) * exp(-h * 7.0) * (0.35 + 0.65 * moonSide);
    col += vec3(0.02, 0.055, 0.09) * exp(-h * 3.5);

    // --- Milky way: a luminous diagonal river behind everything.
    vec2 mw = rot(-0.58) * (p - vec2(0.06, 0.08));
    float band = exp(-pow((mw.y + 0.06 - 0.10 * sin(mw.x * 1.6 + 0.5)) / 0.155, 2.0));
    float mwN = fbm4(vec2(mw.x * 2.1 + 3.0, mw.y * 5.2 + 0.7));
    float mwDust = fbm3(vec2(mw.x * 4.2 - 2.0, mw.y * 9.0 + 4.0));
    float mwGlow = band * (0.30 + 0.70 * mwN) * (0.60 + 0.40 * mwDust);
    col += vec3(0.16, 0.22, 0.48) * mwGlow * 0.85;
    col += vec3(0.34, 0.24, 0.46) * band * mwDust * 0.20;

    // --- Stars (three depths + a dense layer in the milky way).
    float moonD = length(p - MOON_POS);
    float fadeH = sstep(HORIZON + 0.00, HORIZON + 0.14, p.y);
    float fadeM = sstep(MOON_RAD * 0.85, MOON_RAD * 1.35, moonD);
    float stars = 0.0;
    stars += starLayer(p, 39.0, 0.44, 1.0, t, 0.0) * 0.85;
    stars += starLayer(p, 67.0, 0.32, 2.0, t, 0.0) * 1.05;
    stars += starLayer(p, 103.0, 0.18, 3.0, t, 0.45) * 1.35;
    stars += starLayer(p + vec2(0.37, 0.11), 88.0, 0.30, 4.0, t, 0.0) * band * 1.3;
    vec3 starCol = mix(vec3(0.72, 0.82, 1.0), vec3(1.0, 0.90, 0.76),
                       0.5 + 0.5 * sin(mw.x * 5.0 + p.y * 3.0));
    col += starCol * stars * fadeH * mix(0.20, 1.0, fadeM);

    // --- Meteors
    float mete = 0.0;
    mete += shootingStar(p, vec2(0.34, 0.47), vec2(0.12, 0.40), t,  2.7, 0.75) * 0.9;
    mete += shootingStar(p, vec2(-0.12, 0.46), vec2(-0.34, 0.37), t, 13.6, 0.65) * 0.7;
    mete += shootingStar(p, vec2(0.42, 0.48), vec2(0.06, 0.34), t, 21.9, 0.70) * 1.2;
    mete += shootingStar(p, vec2(0.55, 0.45), vec2(0.20, 0.32), t, 39.9, 0.80) * 1.0;
    mete += shootingStar(p, vec2(0.01, 0.49), vec2(-0.25, 0.39), t, 45.1, 0.60) * 1.3;
    mete += shootingStar(p, vec2(0.15, 0.49), vec2(-0.14, 0.36), t, 48.1, 0.70) * 1.2;
    mete += shootingStar(p, vec2(-0.03, 0.48), vec2(-0.26, 0.40), t, 49.2, 0.65) * 1.0;
    mete += shootingStar(p, vec2(0.56, 0.46), vec2(0.35, 0.38), t, 54.3, 0.65) * 0.7;
    col += vec3(0.85, 0.92, 1.0) * mete * 1.4;

    // --- Moon: a full, tactile disc with soft maria and a large cold halo.
    vec2 mp = (p - MOON_POS) / MOON_RAD;
    float mr = length(mp);
    float disc = sstep(MOON_RAD + gAA, MOON_RAD - gAA, moonD);
    vec2 sphereUV = mp * (1.0 + 0.15 * mr * mr);
    float maria = fbm4(sphereUV * 2.25 + vec2(4.2, 1.7));
    maria = sstep(0.44, 0.68, maria) * sstep(1.0, 0.72, mr);
    float fine = fbm3(sphereUV * 7.5 + 2.0);
    float crater = fbm3(sphereUV * 5.3 + vec2(1.3, 8.1));
    vec3 moonCol = mix(vec3(0.95, 0.88, 0.72), vec3(0.56, 0.61, 0.79), maria * 0.80);
    moonCol *= 0.84 + 0.16 * sqrt(max(0.0, 1.0 - mr * mr));
    moonCol *= 0.94 + 0.08 * sstep(0.42, 0.68, crater);
    moonCol += vec3(0.05, 0.035, 0.0) * (fine - 0.5);
    moonCol += vec3(0.12, 0.09, 0.04) * sstep(0.84, 0.98, mr) * (1.0 - sstep(1.0, 1.03, mr));
    col = mix(col, moonCol, disc);
    col += vec3(0.34, 0.50, 0.94) * 0.34 * exp(-max(moonD - MOON_RAD, 0.0) * 7.5);
    col += vec3(0.55, 0.68, 1.00) * 0.17 * exp(-max(moonD - MOON_RAD, 0.0) * 20.0);
    col += vec3(1.00, 0.82, 0.58) * 0.10 * exp(-max(moonD - MOON_RAD, 0.0) * 3.2);

    // --- Clouds: low bank near the horizon + thin upper veils crossing the moon.
    float drift = 0.050 * sin(2.0 * W0 * t) + 0.024 * sin(5.0 * W0 * t + 1.4);
    vec2 cp = vec2(p.x * 2.25 + drift * 1.7, p.y * 6.6 + 0.22 * sin(3.0 * W0 * t + 0.4));
    float warp = fbm3(cp * 0.72 + vec2(1.7, 0.3));
    float cn = fbm4(cp + vec2(warp * 1.15, warp * 0.58) + vec2(0.0, 2.3));
    float bank = exp(-pow((p.y - (HORIZON + 0.045)) / 0.080, 2.0));
    float dens = sstep(0.49, 0.79, cn * 0.78 + 0.44 * bank);
    dens *= sstep(HORIZON - 0.01, HORIZON + 0.03, p.y);

    vec2 cp2 = vec2(p.x * 1.30 - drift * 1.25 + 5.3, p.y * 3.6 + 1.8
                  + 0.16 * sin(4.0 * W0 * t + 2.0));
    float cn2 = fbm4(cp2 + vec2(0.6 * fbm3(cp2 * 1.2 + 3.0), 0.2));
    float veil = sstep(0.60, 0.85, cn2) * 0.62 * sstep(0.04, 0.22, p.y);
    veil *= 1.0 - sstep(0.38, 0.52, p.y);

    float nearMoon = exp(-max(moonD - MOON_RAD * 0.6, 0.0) * 4.2);
    float under = 0.25 + 0.75 * nearMoon;
    vec3 cloudDark = vec3(0.016, 0.030, 0.072);
    vec3 cloudLit  = vec3(0.26, 0.31, 0.54) * under + vec3(0.24, 0.15, 0.18) * exp(-h * 9.0);
    vec3 cloudCol  = mix(cloudLit, cloudDark, sstep(0.35, 1.0, dens));
    vec3 cloudCol2 = mix(vec3(0.16, 0.21, 0.40) * (0.4 + 0.6 * nearMoon),
                         vec3(0.018, 0.032, 0.075), sstep(0.5, 0.95, veil));
    col = mix(col, cloudCol, dens * 0.95);
    col = mix(col, cloudCol2, veil * 0.62);
    // Thin silver edges where a cloud is back-lit by the moon.
    float edge = sstep(0.49, 0.55, cn * 0.78 + 0.44 * bank)
               * (1.0 - sstep(0.58, 0.76, cn * 0.78 + 0.44 * bank));
    col += vec3(0.62, 0.68, 0.92) * edge * nearMoon * 0.55 * sstep(HORIZON, HORIZON + 0.05, p.y);
    col += vec3(0.42, 0.52, 0.86) * 0.16 * exp(-max(moonD - MOON_RAD, 0.0) * 5.0) * (dens + veil);

    // --- Distant sea stacks, hazy, mostly at the edges of the frame.
    float dStack = 1e3;
    vec2 lp = p - vec2(-0.845, 0.0);
    dStack = min(dStack, sdEllipse(lp - vec2(0.0, 0.005), vec2(0.060, 0.125)));
    dStack = min(dStack, sdEllipse(lp - vec2(0.045, -0.025), vec2(0.045, 0.070)));
    vec2 rp = p - vec2(0.865, 0.0);
    float dR = sdEllipse(rp, vec2(0.075, 0.115));
    dR = smin(dR, sdEllipse(rp - vec2(-0.055, -0.030), vec2(0.050, 0.060)), 0.025);
    float arch = length((rp - vec2(-0.035, -0.030)) / vec2(0.026, 0.060)) - 1.0;
    dR = max(dR, -arch * 0.05);
    dStack = min(dStack, dR);
    dStack += (vnoise(p * 95.0) - 0.5) * 0.010 + (vnoise(p * 230.0) - 0.5) * 0.004;
    float stackMask = cov(dStack) * sstep(HORIZON - 0.012, HORIZON + 0.008, p.y);
    vec3 stackCol = mix(vec3(0.030, 0.060, 0.115), vec3(0.060, 0.115, 0.190),
                        sstep(HORIZON, 0.10, p.y));
    stackCol += vec3(0.26, 0.38, 0.62) * 0.32 * sstep(0.06, 0.13, p.y);
    col = mix(col, stackCol, stackMask * 0.94);

    // Horizon haze in front of the stacks' feet.
    col = mix(col, vec3(0.16, 0.24, 0.36), 0.55 * exp(-max(p.y - HORIZON, 0.0) * 46.0));
    col += vec3(0.10, 0.17, 0.28) * 0.25 * exp(-max(p.y - HORIZON, 0.0) * 16.0);
    return col;
}

// -----------------------------------------------------------------------------
//  Tide, wet sand, foam, reflections and the lighthouse beam
// -----------------------------------------------------------------------------
// The waterline is a gentle periodic wave. It wanders around GROUND, leaving the
// crab standing on glossy black sand.
float shoreline(float x, float t){
    return -0.305
         + 0.032 * sin(x * 3.1 + 0.6)
         + 0.012 * sin(x * 8.5 - 0.8)
         + 0.010 * sin(x * 15.0 + 6.0 * W0 * t)
         + 0.008 * sin(x * 23.0 - 9.0 * W0 * t);
}

// Ambient sea: night water, moon road, lantern road, sparkles, shore glow.
vec3 seaColor(vec2 p, float t, Pose ps, vec2 lanternW, float lant, float shore){
    float d = HORIZON - p.y;
    float w1 = fbm3(vec2(p.x * 5.5 + 0.25 * sin(2.0 * W0 * t),
                         1.0 / (d + 0.03) * 0.62 + 0.25 * sin(3.0 * W0 * t + p.x * 1.5)));
    float w2 = fbm3(vec2(p.x * 13.0 - 0.20 * sin(4.0 * W0 * t),
                         1.0 / (d + 0.025) * 1.60 + 0.35 * sin(6.0 * W0 * t)));
    vec3 deep    = vec3(0.010, 0.032, 0.066);
    vec3 shallow = vec3(0.028, 0.105, 0.150);
    vec3 col = mix(shallow, deep, sstep(0.0, 0.28, d));
    col = mix(col, vec3(0.10, 0.175, 0.30), exp(-d * 15.0) * 0.72);
    col *= 0.78 + 0.42 * w1;
    col += vec3(0.045, 0.13, 0.17) * sstep(0.50, 0.82, w2) * (0.35 + 0.65 * exp(-d * 5.0));
    col += vec3(0.05, 0.075, 0.11) * sstep(0.55, 0.85, w1) * sstep(0.12, 0.0, d) * 0.5;

    // Moon road: a broken column of cream light widening toward the viewer.
    float wob = 0.030 * sin(d * 88.0 + 34.0 * W0 * t) * (0.35 + 2.0 * d)
              + 0.015 * sin(d * 210.0 - 71.0 * W0 * t + p.x * 3.0);
    float width = 0.018 + 0.17 * d;
    float colm = exp(-pow((p.x - MOON_POS.x - wob) / width, 2.0));
    float broken = sstep(0.34, 0.68, fbm3(vec2(p.x * 26.0,
                    1.0 / (d + 0.03) * 2.25 + 0.4 * sin(7.0 * W0 * t))));
    col += vec3(1.0, 0.87, 0.68) * colm * (0.22 + 0.78 * broken)
         * (0.50 + 0.55 * sstep(0.0, 0.10, d)) * 0.85;
    col += vec3(0.30, 0.46, 0.85) * exp(-abs(p.x - MOON_POS.x - wob) / (width * 3.0))
         * 0.09 * (0.4 + 0.6 * broken);

    // Lantern road: amber, slimmer, leading from the lighthouse toward the shore.
    float wobL = 0.022 * sin(d * 120.0 - 40.0 * W0 * t) * (0.3 + 1.6 * d)
               + 0.012 * sin(d * 260.0 + p.x * 4.0 + 52.0 * W0 * t);
    float colL = exp(-pow((p.x - lanternW.x - wobL) / (0.030 + 0.18 * d), 2.0));
    float streakL = sstep(0.30, 0.72, fbm3(vec2(p.x * 22.0,
                       1.0 / (d + 0.03) * 3.0 - 0.3 * sin(5.0 * W0 * t))));
    col += vec3(1.0, 0.63, 0.30) * colL * (0.25 + 0.75 * streakL)
         * (0.35 + 0.45 * min(lant, 4.5)) * 0.62;

    // Fine wave sparkles: sparse bright dashes strung along horizontal ripples.
    // Periodic sway (not a linear scroll) keeps the sparkle field seamless at 60s.
    float dashSeed = vnoise(vec2(p.x * 95.0 + 3.0,
                                 1.0 / (d + 0.04) * 16.0 + 1.3 * sin(20.0 * W0 * t + p.x * 9.0)));
    float sparkle = sstep(0.80, 0.93, dashSeed)
                  * sstep(0.50, 0.90, vnoise(vec2(p.x * 38.0, 1.0 / (d + 0.04) * 7.0)));
    float nearLamp = exp(-pow((p.x - lanternW.x) / 0.42, 2.0));
    float nearMoon = exp(-pow((p.x - MOON_POS.x) / 0.34, 2.0));
    col += vec3(0.50, 0.74, 0.86) * sparkle * (0.15 + 0.55 * nearLamp + 0.45 * nearMoon);

    // Life at the shoreline, lit by the blooms.
    float surge = clamp(ps.f1 + ps.f2 * 1.5, 0.0, 2.2);
    float towardShore = sstep(0.14, 0.0, shore - p.y);
    col += vec3(0.10, 0.55, 0.55) * towardShore
         * (0.10 + 0.05 * sin(12.0 * W0 * t + p.x * 22.0) + 0.38 * surge);
    return col;
}

// Forward declarations: wet sand reflects the hero and the beam, both defined below.
vec4 subject(vec2 p, Pose ps);
vec3 beamColor(vec2 p, vec2 origin, vec2 target, float t, float intensity, float flare);

// Black wet sand + reflected lighthouse/crab + tide foam.
vec3 sandColor(vec2 p, float t, Pose ps, float shore, vec2 lanternW, float lant){
    float depth = shore - p.y;
    // Base dark sand, a little warmer right at the waterline.
    vec3 col = mix(vec3(0.040, 0.044, 0.080), vec3(0.013, 0.017, 0.036), sstep(0.0, 0.20, depth));
    float rip = sin(p.y * 190.0 + 2.6 * sin(p.x * 15.0 + 3.0 * W0 * t) + p.x * 5.0);
    col *= 0.94 + 0.06 * rip;
    // Sky sheen on the wet surface.
    float sheen = fbm3(vec2(p.x * 16.0, p.y * 52.0 + 0.5 * sin(3.0 * W0 * t)));
    col += vec3(0.045, 0.070, 0.125) * (0.35 + 0.65 * sheen) * (0.55 + 0.45 * sstep(0.25, 0.0, depth));

    // Warm spill from the lantern before the mirror image begins.
    float dx = p.x - lanternW.x;
    col += vec3(0.55, 0.28, 0.10) * exp(-dx * dx / 0.016) * 0.32 * min(lant, 3.5)
         * exp(-max(p.y - GROUND, 0.0) * 6.0);

    // Mirror image of the hero. A real mirror would push the tall lighthouse far
    // below the frame, so the reflection is compressed vertically (x2.7) to keep
    // the glowing tower and the crab readable in the wet sand. Ripples widen with
    // distance and horizontal bands break the image into wet, shimmering slices.
    float below = sstep(GROUND + 0.010, GROUND - 0.028, p.y);
    if (below > 0.001){
        float dep = GROUND - p.y;
        vec2 wob = vec2(0.008 * sin(p.y * 125.0 + 22.0 * W0 * t) * (0.45 + 1.7 * dep)
                      + 0.005 * sin(p.y * 260.0 - 37.0 * W0 * t + p.x * 22.0),
                        0.004 * sin(p.x * 46.0 + p.y * 100.0 + 15.0 * W0 * t));
        vec2 rp = vec2(p.x + wob.x, GROUND + dep * 4.00 + wob.y);
        vec4 refl = subject(rp, ps);
        vec3 rr = refl.rgb / (1.0 + 0.38 * refl.rgb);       // tame additive glows in the mirror
        float bands = 0.70 + 0.30 * vnoise(vec2(p.x * 13.0, p.y * 150.0 + 0.4 * sin(8.0 * W0 * t)));
        float amt = 0.86 * below * bands;
        col = col * (1.0 - refl.a * amt * 0.78) + rr * amt * vec3(0.80, 0.91, 1.0);
        // The beam mirrors too, fanning out under the waterline.
        vec3 bl = beamColor(rp, lanternW, gPtr, t, 0.45 * (0.8 + 0.4 * lant), 0.0);
        col += bl * below * 0.50;
    }

    // Jagged bioluminescent foam line at the water's edge.
    float foamY = shore - 0.004 + 0.006 * sin(p.x * 58.0 + 8.0 * W0 * t)
                + 0.003 * sin(p.x * 131.0 - 14.0 * W0 * t);
    float foam = exp(-pow((p.y - foamY) / 0.0065, 2.0));
    // (A periodic warp rather than a linear scroll: fbm's rotated, 2.03x octaves
    // are not tileable, so only sine-driven offsets loop seamlessly.)
    float flecks = sstep(0.35, 0.75, fbm3(vec2(p.x * 46.0, p.y * 90.0 + 1.1 * sin(6.0 * W0 * t + p.x * 4.0))));
    float surge = clamp(ps.f1 + ps.f2 * 1.5, 0.0, 2.2);
    col += mix(vec3(0.42, 0.80, 0.82), vec3(0.75, 1.0, 0.94), 0.35 + 0.45 * surge)
         * foam * (0.35 + 0.65 * flecks) * (0.60 + 0.50 * surge);
    col += vec3(0.08, 0.42, 0.42) * exp(-abs(p.y - foamY) * 42.0)
         * (0.22 + 0.45 * surge) * (0.6 + 0.4 * flecks);
    return col;
}

// A single volumetric light cone. q = p - origin, dir = unit beam direction.
vec3 beamOne(vec2 q, vec2 dir, float t, float intensity){
    float along = dot(q, dir);
    if (along <= 0.0) return vec3(0.0);
    float perp = abs(dot(q, vec2(-dir.y, dir.x)));
    float w = 0.012 + 0.080 * along;
    float core = exp(-pow(perp / w, 2.0));
    float soft = exp(-pow(perp / (w * 2.7), 2.0));
    float reach = 1.0 - sstep(1.40, 2.05, along);
    float fall = sstep(0.0, 0.04, along) * reach / (1.0 + 0.55 * along * along);
    float dust = 0.78 + 0.22 * fbm3(vec2(along * 8.0 + 1.0 + 0.8 * sin(3.0 * W0 * t + perp * 9.0),
                                        perp * 22.0 + along * 4.0));
    vec3 c = vec3(1.0, 0.74, 0.40) * soft * 0.16
           + vec3(1.0, 0.88, 0.64) * core * 0.56
           + vec3(1.0, 0.95, 0.82) * exp(-pow(perp / (w * 0.34), 2.0)) * 0.32;
    return c * dust * fall * intensity;
}

// Main beam toward the pointer, a faint counter-beam, and a hot bloom at the lens.
vec3 beamColor(vec2 p, vec2 origin, vec2 target, float t, float intensity, float flare){
    vec2 d = target - origin;
    vec2 dir = (length(d) > 0.012) ? d / length(d) : normalize(vec2(-1.0, 0.18));
    vec2 q = p - origin;
    vec3 c = beamOne(q, dir, t, intensity);
    c += beamOne(q, -dir, t, intensity * 0.26);
    float r = length(q);
    c += vec3(1.0, 0.72, 0.38) * (0.07 + 0.16 * flare) * exp(-r * 19.0);
    c += vec3(1.0, 0.62, 0.30) * (0.10 + 0.05 * sin(11.0 * W0 * t)) * exp(-r * 42.0) * (1.0 + 2.0 * flare);
    return c;
}

// -----------------------------------------------------------------------------
//  Hero shading helpers
// -----------------------------------------------------------------------------
// Soft cylinder shading for a tapered limb segment, using its outward normal.
// The key light is the warm lighthouse above; the fill is cold sea-glow below
// and moonlight from the left.
vec3 limbShade(vec2 n, float heat){
    float up    = clamp(dot(n, normalize(vec2(-0.10, 0.995))), 0.0, 1.0);
    float down  = clamp(-n.y, 0.0, 1.0);
    float left  = clamp(-n.x, 0.0, 1.0);
    vec3 col = vec3(0.022, 0.046, 0.098) * (0.70 + 0.42 * up + 0.24 * left);
    col += vec3(0.06, 0.30, 0.40) * 0.40 * pow(down, 1.6);
    col += vec3(1.00, 0.48, 0.20) * (0.13 + 0.27 * heat) * pow(up, 2.4);
    col += vec3(0.24, 0.44, 0.84) * 0.20 * pow(left, 2.4);
    return col;
}

// The lighthouse, drawn in local coordinates q = (lighthouse foot at origin, y up).
// It is composed like a little screen-print: tower, windows, lantern glass, gallery,
// railing, conical roof and finial, painted back to front into o.
void lighthouseLayer(inout vec4 o, vec2 q, float t, float lant, float heat){
    float aa = gAA;
    // --- Tapered tower
    float y   = q.y;
    float yy  = clamp(y / 0.25, 0.0, 1.0);
    float w   = mix(0.060, 0.043, yy);
    float nx  = clamp(q.x / w, -1.0, 1.0);
    float side = 0.5 - 0.5 * nx;                 // 1 on the moonlit left edge
    float cyl  = sqrt(max(0.0, 1.0 - nx * nx));
    float lit  = clamp(0.18 + 0.38 * cyl + 0.46 * side * side, 0.0, 1.0);
    vec3 cream = mix(vec3(0.075, 0.095, 0.195), vec3(0.94, 0.86, 0.72), sstep(0.10, 0.90, lit));
    vec3 red   = mix(vec3(0.15, 0.040, 0.070), vec3(0.86, 0.235, 0.165), sstep(0.10, 0.90, lit));
    float stripe = sstep(0.030, 0.034, y) * (1.0 - sstep(0.080, 0.084, y))
                 + sstep(0.130, 0.134, y) * (1.0 - sstep(0.176, 0.180, y));
    vec3 tc = mix(cream, red, clamp(stripe, 0.0, 1.0));
    tc *= 0.95 + 0.05 * vnoise(vec2(q.x * 90.0, y * 160.0));
    tc *= 0.97 + 0.03 * sin(y * 560.0);          // faint masonry courses
    // warm light spilling down from the lantern room
    tc += vec3(1.0, 0.60, 0.24) * (0.20 + 0.12 * min(lant, 3.0))
        * exp(-(0.25 - y) * 11.0) * (0.45 + 0.55 * cyl);
    // cool moon rim on the left flank
    tc += vec3(0.30, 0.50, 0.92) * 0.16 * pow(clamp(-nx, 0.0, 1.0), 3.0);

    float dTower = max(abs(q.x) - w, max(-y, y - 0.25));
    paint(o, tc, cov(dTower));

    // --- Two small arched windows
    vec3 ironDark = vec3(0.035, 0.050, 0.095);
    for (int i = 0; i < 2; i++){
        float wy = (i == 0) ? 0.106 : 0.212;
        float hy = (i == 0) ? 0.015 : 0.011;
        vec2 wp = q - vec2(0.0, wy);
        float wd = sdRoundBox(wp, vec2(0.0105, hy), 0.010);
        paint(o, ironDark, cov(wd - 0.0035));
        float wa = cov(wd);
        float wcore = exp(-pow(length(wp * vec2(1.0, 0.75)) / 0.011, 2.0));
        vec3 wc = mix(vec3(0.95, 0.50, 0.20), vec3(1.0, 0.92, 0.70), wcore);
        wc *= 0.72 + 0.32 * min(lant, 3.0);
        paint(o, wc, wa);
        paint(o, ironDark, cov(abs(q.x) - 0.0013) * wa);
        paint(o, ironDark, cov(abs(q.x) - 0.0012) * cov(abs(wd) - 0.0028) * 0.0 + cov(abs(wp.y + 0.002) - 0.0010) * wa);
    }

    // --- Arched door at the foot
    vec2 dp = q - vec2(0.0, 0.050);
    float dd = sdRoundBox(dp, vec2(0.0125, 0.025), 0.012);
    paint(o, ironDark, cov(dd - 0.0035));
    paint(o, mix(vec3(0.075, 0.06, 0.085), vec3(0.16, 0.10, 0.10), cyl), cov(dd));
    float dWindow = cov(sdRoundBox(q - vec2(0.0, 0.063), vec2(0.0055, 0.0075), 0.0055));
    paint(o, vec3(1.0, 0.72, 0.34) * (0.72 + 0.25 * min(lant, 3.0)), dWindow * 0.95);

    // --- Plinth (covers the joint where the tower grows out of the shell)
    float dPlinth = sdRoundBox(q - vec2(0.0, 0.014), vec2(0.070, 0.016), 0.007);
    vec3 plinthC = mix(vec3(0.030, 0.045, 0.090), vec3(0.34, 0.29, 0.32),
                       sstep(0.0, 0.030, q.y) * 0.65 + 0.25 * side);
    paint(o, plinthC, cov(dPlinth));
    paint(o, vec3(0.95, 0.58, 0.28) * 0.55, cov(abs(q.y - 0.0285) - 0.0015) * cov(dPlinth) * 0.85);

    // --- Lantern room: a glowing glass core with hot centre and iron cage.
    vec2 gq = q - vec2(0.0, 0.296);
    float dG = sdRoundBox(gq, vec2(0.040, 0.034), 0.004);
    float core = exp(-pow(length(gq * vec2(1.0, 0.74)) / 0.021, 2.0));
    float cx = exp(-abs(gq.x) / 0.024);
    vec3 gc = mix(vec3(1.0, 0.55, 0.16), vec3(1.0, 0.95, 0.80), clamp(core * 1.12 + 0.22 * cx, 0.0, 1.0));
    gc *= 0.86 + 0.50 * min(lant, 3.4);
    float ga = cov(dG);
    paint(o, gc, ga);
    // cage bars and frame (silhouetted against the glow)
    vec3 barC = mix(vec3(0.035, 0.045, 0.085), vec3(0.42, 0.25, 0.15), 0.35 * cx);
    paint(o, barC, cov(abs(gq.x) - 0.0017) * ga);
    paint(o, barC, cov(abs(abs(gq.x) - 0.020) - 0.0017) * ga);
    paint(o, barC, cov(abs(abs(gq.x) - 0.0395) - 0.0022) * ga);
    paint(o, barC, cov(abs(abs(gq.y) - 0.0335) - 0.0022) * ga);
    paint(o, barC, cov(abs(gq.y + 0.015) - 0.0012) * ga * 0.8);

    // --- Gallery deck
    float dDeck = sdRoundBox(q - vec2(0.0, 0.2525), vec2(0.067, 0.0085), 0.004);
    vec3 deckC = mix(vec3(0.030, 0.045, 0.090), vec3(0.26, 0.22, 0.28),
                     sstep(0.243, 0.259, q.y) * 0.75 + 0.20 * side);
    paint(o, deckC, cov(dDeck));

    // --- Gallery railing: delicate verticals + top rail, lit warm from behind.
    float dRail = 1e3;
    for (int i = 0; i < 5; i++){
        float xb = mix(-0.054, 0.054, float(i) / 4.0);
        dRail = min(dRail, sdRoundBox(q - vec2(xb, 0.2685), vec2(0.0026, 0.012), 0.002));
    }
    dRail = min(dRail, sdRoundBox(q - vec2(0.0, 0.2820), vec2(0.061, 0.0032), 0.003));
    float railA = cov(dRail);
    vec3 railC = mix(vec3(0.030, 0.042, 0.085), vec3(0.44, 0.27, 0.17),
                     sstep(0.256, 0.288, q.y) * 0.72 + 0.20 * side);
    paint(o, railC, railA);

    // --- Conical roof, eave lip, finial ball, rod and glinting tip.
    vec2 rq = q - vec2(0.0, 0.333);
    float ryn = clamp(rq.y / 0.066, 0.0, 1.0);
    float rw = 0.056 * (1.0 - ryn);
    float dRoof = max(abs(q.x) - rw, max(-rq.y, rq.y - 0.066));
    float roofLit = clamp(0.22 + 0.58 * sstep(0.060, -0.055, q.x) + 0.20 * (1.0 - ryn), 0.0, 1.0);
    vec3 roofC = mix(vec3(0.022, 0.036, 0.078), vec3(0.22, 0.33, 0.50), roofLit * 0.85);
    roofC += vec3(1.0, 0.55, 0.22) * 0.55 * exp(-rq.y * 90.0);
    paint(o, roofC, cov(dRoof));
    float dEave = sdRoundBox(q - vec2(0.0, 0.3345), vec2(0.059, 0.0045), 0.0035);
    paint(o, mix(ironDark, vec3(0.50, 0.30, 0.18), 0.55 * side + 0.25 * exp(-abs(q.x) * 40.0)), cov(dEave));
    float dBall = length(q - vec2(0.0, 0.402)) - 0.0085;
    vec3 ballC = mix(vec3(0.20, 0.16, 0.22), vec3(1.0, 0.78, 0.45), sstep(0.004, -0.008, q.y - 0.402));
    paint(o, ballC, cov(dBall));
    float dRod = sdRoundBox(q - vec2(0.0, 0.420), vec2(0.0022, 0.020), 0.002);
    paint(o, ironDark, cov(dRod));
    float dTip = length(q - vec2(0.0, 0.4415)) - 0.0050;
    vec3 tipC = vec3(1.0, 0.62, 0.36) * (1.0 + 0.7 * heat);
    paint(o, tipC, cov(dTip));
    // tiny additive sparkle on the finial + tip
    float sp = length(q - vec2(0.0, 0.4415));
    o.rgb += vec3(1.0, 0.58, 0.28) * 0.40 * (1.0 + 0.8 * heat) * exp(-sp * 95.0);
}

// Draw one walking leg (two tapered tubes + a knee knob + foot cap).
void drawLeg(inout vec4 o, vec2 lv, vec2 hip, vec2 knee, vec2 foot,
             float r1, float rm, float r2, float heat, float far, float stepLight){
    vec2 n1, n2;
    float d1 = sdTaper(lv, hip, knee, r1, rm, n1);
    float d2 = sdTaper(lv, knee, foot, rm, r2, n2);
    vec3 c1 = limbShade(n1, heat);
    vec3 c2 = limbShade(n2, heat);
    if (far > 0.5){
        c1 = c1 * vec3(0.52, 0.60, 0.72);
        c2 = c2 * vec3(0.52, 0.60, 0.72);
    }
    // brighten the lower leg on the swing phase: the bioluminescent wet sand
    // catches the lifted foot.
    c2 += vec3(0.16, 0.62, 0.62) * 0.45 * stepLight * (1.0 - far * 0.5);
    paint(o, c1, cov(d1));
    paint(o, c2, cov(d2));
    // knee knob
    vec2 kn = normalize(lv - knee + vec2(1e-5, 0.0));
    vec3 kc = limbShade(kn, heat) * 1.05;
    if (far > 0.5) kc *= vec3(0.55, 0.63, 0.75);
    kc += vec3(0.90, 0.45, 0.20) * 0.20 * heat * stepLight;
    paint(o, kc, cov(length(lv - knee) - rm - 0.0035));
    // dark chitin ring across the knee
    float ring = abs(length(lv - knee) - (rm + 0.0015)) - 0.0022;
    paint(o, vec3(0.025, 0.035, 0.07), cov(ring) * 0.75);
    // foot tip cap
    paint(o, limbShade(normalize(lv - foot + vec2(1e-5, 0.0)), heat) * 0.95,
          cov(length(lv - foot) - r2 - 0.002));
    // little glowing bead at the point where the leg meets the wet sand
    vec3 bead = vec3(0.35, 0.95, 0.85) * (0.35 + 0.65 * stepLight) * (1.0 - 0.5 * far);
    paint(o, bead, cov(length(lv - foot) - 0.0055) * 0.9);
}

// One leg's foot target after the gait cycle. u in [0,1): stance for the first
// half (foot slides backwards under the body), swing for the second half.
vec2 gaitFoot(vec2 base, float u, float walk, float dir, out float swing){
    float stride = 0.062, lift = 0.046;
    float dx, lf;
    if (u < 0.5){
        dx = dir * stride * (0.5 - 2.0 * u);
        lf = 0.0;
    } else {
        float v = (u - 0.5) * 2.0;
        dx = dir * stride * (-0.5 + v);
        lf = sin(PI * v);
    }
    swing = lf;
    return base + vec2(dx * walk, lift * lf * walk);
}

// The spiral conch that serves as the crab's mobile lighthouse foundation.
void shellLayer(inout vec4 o, vec2 q, float t, float heat, float lant){
    vec2 sc = q - vec2(0.045, 0.198);
    float dB  = sdEllipse(sc, vec2(0.238, 0.135));
    float dS1 = length(q - vec2(0.205, 0.262)) - 0.094;
    float dS2 = length(q - vec2(0.292, 0.305)) - 0.056;
    float dS3 = length(q - vec2(0.338, 0.335)) - 0.032;
    float dShell = smin(smin(dB, dS1, 0.035), smin(dS2, dS3, 0.020), 0.020);

    // approximate outward normal: ellipse at the body, radial at the spire
    vec2 an = normalize(sc / vec2(0.238 * 0.238, 0.135 * 0.135) + vec2(1e-7));
    vec2 an2 = normalize(q - vec2(0.275, 0.295) + vec2(1e-5));
    an = normalize(mix(an, an2, sstep(0.15, 0.26, q.x)));
    float topL  = 0.5 + 0.5 * an.y;
    float leftL = 0.5 - 0.5 * an.x;

    vec3 deep = vec3(0.012, 0.024, 0.062);
    vec3 mid  = vec3(0.034, 0.082, 0.150);
    vec3 hi   = vec3(0.080, 0.190, 0.260);
    vec3 col  = mix(deep, mid, sstep(0.10, 0.92, 0.10 + 0.46 * topL + 0.26 * leftL));
    col = mix(col, hi, 0.55 * sstep(0.72, 1.0, 0.55 * topL + 0.45 * leftL));

    // Spiral whorls winding outward from the spire (upper right) around the big
    // body whorl, so the boulder reads unmistakably as a conch shell.
    // (The angular terms are even multiples of PI, so the sin() is continuous
    // across the atan branch cut.)
    vec2  sp  = q - vec2(0.235, 0.275);
    float sr  = length(sp);
    float sa  = atan(sp.y, sp.x);
    float phase  = sa * 2.0 - sr * 34.0 + 0.45 * sin(sa * 2.0 + sr * 11.0);
    float band   = 0.5 + 0.5 * sin(phase);
    float ridge  = sstep(0.10, 0.88, band);             // broad raised whorl
    col *= 0.58 + 0.66 * ridge;
    col += vec3(0.11, 0.34, 0.42) * 0.52 * sstep(0.72, 0.98, band) * (0.30 + 0.70 * topL);
    col *= 0.80 + 0.20 * sstep(0.02, 0.28, band);       // deepen the seams
    // fine growth striations crossing the whorls
    col *= 0.94 + 0.06 * sin(sa * 18.0 - sr * 95.0);
    col *= 0.70 + 0.30 * sstep(-0.8, 0.35, an.y);

    // warm lantern rim: only a narrow gilded edge along the very top of the shell
    float warmRim = pow(sstep(0.62, 1.0, topL + 0.10 * leftL), 2.4) * sstep(0.20, 0.35, q.y);
    col += vec3(1.0, 0.45, 0.17) * (0.15 + 0.24 * min(lant, 3.0)) * warmRim;
    col += vec3(0.24, 0.50, 0.88) * 0.40 * pow(sstep(0.42, 1.0, leftL), 2.0) * sstep(0.0, 0.35, topL + 0.15);
    // cool bounce in the lower shadow
    col += vec3(0.02, 0.10, 0.14) * 0.28 * sstep(0.55, 1.0, 1.0 - topL);

    float a = cov(dShell);
    paint(o, col, a);

    // --- Glowing spores living in the whorls (hash cells clipped to the shell).
    vec2 sgc = q * 30.0;
    vec2 sid = floor(sgc);
    vec2 sf  = fract(sgc) - 0.5;
    vec2 so  = (hash22(sid + 2.3) - 0.5) * 0.55;
    float sel = hash12(sid + 8.1);
    float sd  = length(sf - so);
    float selMask = sstep(0.58, 0.80, sel);
    float spore = sstep(0.095, 0.030, sd) * selMask;
    float sporeHalo = sstep(0.24, 0.02, sd) * selMask;
    float glow = 0.22 + 0.10 * sin(9.0 * W0 * t + sel * TAU) + 0.65 * heat;
    vec3 sporeC = mix(vec3(0.35, 1.0, 0.82), vec3(0.98, 0.92, 0.52), sstep(0.90, 0.99, sel));
    o.rgb += sporeC * (spore * 1.00 + sporeHalo * 0.14) * glow * a;

    // --- Small barnacle rings clustered near the lower rim.
    vec2 bg = (q + vec2(0.02, -0.03)) * 43.0;
    vec2 bid = floor(bg);
    vec2 bf  = fract(bg) - 0.5;
    vec2 bo  = (hash22(bid + 5.1) - 0.5) * 0.6;
    float br  = hash12(bid + 13.7);
    float ring = abs(length(bf - bo) - 0.13);
    float ba = sstep(0.035, 0.005, ring) * sstep(0.80, 0.86, br) * a * sstep(0.16, 0.06, q.y);
    paint(o, vec3(0.16, 0.24, 0.30) * (0.6 + 0.4 * topL), ba * 0.75);
}

// The dark carapace under the shell.
void bodyLayer(inout vec4 o, vec2 q, float heat){
    vec2 bc = q - vec2(-0.020, 0.112);
    float dBody = sdEllipse(bc, vec2(0.235, 0.090));
    float nx = clamp(bc.x / 0.235, -1.0, 1.0);
    float ny = clamp(bc.y / 0.090, -1.0, 1.0);
    float topL  = 0.5 + 0.5 * ny;
    float leftL = 0.5 - 0.5 * nx;
    vec3 col = mix(vec3(0.012, 0.026, 0.058), vec3(0.045, 0.092, 0.150),
                   sstep(0.15, 0.95, 0.15 + 0.42 * topL + 0.28 * leftL));
    // segmented plates along the back
    float seam = sin(bc.x * 28.0 + 1.4 * sin(bc.y * 26.0));
    col *= 0.86 + 0.14 * sstep(-0.7, 0.4, seam);
    col += vec3(1.0, 0.50, 0.20) * (0.13 + 0.18 * heat) * sstep(0.45, 1.0, topL);
    col += vec3(0.06, 0.34, 0.42) * 0.27 * sstep(0.55, 1.0, 1.0 - topL);
    col += vec3(0.25, 0.46, 0.85) * 0.16 * sstep(0.60, 1.0, leftL);
    paint(o, col, cov(dBody));
}

// Two slender feelers near the mouth, each tipped with a glowing bead.
void feelersLayer(inout vec4 o, vec2 q, float t, float heat){
    for (int i = 0; i < 2; i++){
        float fi = float(i);
        vec2 b = vec2(-0.185 - 0.035 * fi, 0.086 - 0.022 * fi);
        float ph = 6.0 * W0 * t + fi * 1.7;
        vec2 m = b + vec2(-0.070 - 0.020 * fi, -0.022 + 0.050 * fi)
               + vec2(0.012 * sin(ph), 0.012 * cos(5.0 * W0 * t + fi));
        vec2 tip = m + vec2(-0.058, -0.010 + 0.046 * fi)
                 + vec2(0.018 * sin(ph + 0.8), 0.018 * cos(7.0 * W0 * t + fi * 2.0));
        vec2 n1, n2;
        float d1 = sdTaper(q, b, m, 0.0080, 0.0055, n1);
        float d2 = sdTaper(q, m, tip, 0.0055, 0.0025, n2);
        paint(o, limbShade(n1, heat) * 0.9, cov(d1));
        paint(o, limbShade(n2, heat) * 0.9, cov(d2));
        paint(o, vec3(0.55, 1.0, 0.85) * (0.8 + 0.6 * heat), cov(length(q - tip) - 0.0055));
    }
}

// Eyestalks + two big lantern-like eyes that follow the pointer. They blink.
void eyesLayer(inout vec4 o, vec2 q, Pose ps, float heat){
    vec2 pl = rot(-ps.tilt) * (gPtr - ps.anchor);
    float blinkSum = blinkAt(ps.t, 4.1, 0.07) + blinkAt(ps.t, 13.8, 0.07)
                   + blinkAt(ps.t, 33.3, 0.07) + blinkAt(ps.t, 38.9, 0.07)
                   + blinkAt(ps.t, 54.9, 0.07) + blinkAt(ps.t, 58.4, 0.07);
    blinkSum = clamp(blinkSum, 0.0, 1.0);
    for (int i = 0; i < 2; i++){
        float fi = float(i);
        vec2 b = (i == 0) ? vec2(-0.158, 0.148) : vec2(-0.198, 0.130);
        vec2 rest = (i == 0) ? vec2(-0.246, 0.272) : vec2(-0.298, 0.244);
        vec2 toP = pl - b;
        float tl = length(toP) + 0.25;
        vec2 lk = vec2(clamp(toP.x / tl, -1.0, 1.0), clamp(toP.y / tl, -1.0, 1.0));
        vec2 tip = rest + vec2(0.044 * lk.x, 0.034 * lk.y)
                 + vec2(0.009 * sin(8.0 * W0 * ps.t + fi * 0.9),
                        0.007 * cos(7.0 * W0 * ps.t + fi * 1.3) - 0.014 * blinkSum)
                 + vec2(0.0, 0.005 * sin(2.0 * ps.gait) * ps.walk);
        vec2 mid = mix(b, tip, 0.55) + vec2(0.008, 0.004);
        vec2 n1, n2;
        float d1 = sdTaper(q, b, mid, 0.0145, 0.0115, n1);
        float d2 = sdTaper(q, mid, tip, 0.0115, 0.0100, n2);
        paint(o, limbShade(n1, heat) * 1.05, cov(d1));
        paint(o, limbShade(n2, heat) * 1.05, cov(d2));

        float r = ((i == 0) ? 0.036 : 0.030) * ps.eyeWide;
        vec2 ep = q - tip;
        float rxb = r * 1.06;
        float ryb = r * max(0.10, 1.0 - 0.90 * blinkSum);
        vec2 eu = ep / vec2(rxb, ryb);
        float er = length(eu);
        // dark socket + glowing eyeball
        paint(o, vec3(0.020, 0.032, 0.070), cov(length(ep) - r * 1.20));
        vec3 eyeC = mix(vec3(0.96, 0.56, 0.19), vec3(1.0, 0.94, 0.70), sstep(1.0, 0.20, er));
        eyeC += vec3(1.0, 0.75, 0.35) * 0.25 * sstep(0.16, 0.0, abs(er - 0.80)); // iris ring
        float eyeA = sstep(1.02, 0.96, er);
        paint(o, eyeC, eyeA);
        // pupil looks at the star-moth
        vec2 pe = pl - tip;
        vec2 pdir = pe / max(length(pe), 1e-4);
        vec2 pu = eu - pdir * 0.34;
        float pr = length(pu);
        paint(o, vec3(0.020, 0.028, 0.070), sstep(0.50, 0.42, pr));
        paint(o, vec3(0.55, 0.22, 0.12), sstep(0.43, 0.38, pr) * sstep(0.32, 0.38, pr) * 0.35);
        // specular sparkle
        vec2 hpos = tip + vec2(-0.34 * rxb, 0.34 * ryb);
        paint(o, vec3(1.0, 1.0, 0.95), sstep(0.016, 0.004, length(q - hpos)) * 0.95 * (1.0 - blinkSum * 0.7));
        // warm halo around the eye (additive, even outside the socket)
        o.rgb += vec3(1.0, 0.68, 0.34) * (0.13 + 0.17 * heat)
               * exp(-pow(length(ep / vec2(r * 1.6, max(ryb * 1.6, r * 0.4))) / 2.2, 2.0));
    }
}

// Shade the coral-coloured tips of the pincer.
vec3 clawTipShade(vec2 n, float heat){
    float up = clamp(dot(n, normalize(vec2(-0.10, 0.995))), 0.0, 1.0);
    float left = clamp(-n.x, 0.0, 1.0);
    vec3 c = mix(vec3(0.16, 0.035, 0.055), vec3(0.80, 0.24, 0.15), 0.25 + 0.65 * up + 0.20 * left);
    c += vec3(1.0, 0.58, 0.26) * (0.16 + 0.25 * heat) * pow(up, 2.0);
    return c;
}

// The big pincer. It rests in front of the crab, lifts during each bloom, opens
// wide just before the impact and snaps shut.
void clawLayer(inout vec4 o, vec2 q, Pose ps, float heat){
    float r  = clamp(ps.raise, 0.0, 1.15);
    float rr = sstep(0.0, 1.05, r);
    float op = ps.clawOpen;

    vec2 sh = vec2(-0.152, 0.112);
    vec2 e0 = vec2(-0.330, 0.012), e1 = vec2(-0.346, 0.108);
    vec2 w0 = vec2(-0.392, 0.100), w1 = vec2(-0.414, 0.280);
    vec2 el = mix(e0, e1, rr) + vec2(0.0, 0.007 * sin(ps.gait) * ps.walk);
    vec2 wr = mix(w0, w1, rr)
            + vec2(0.006 * sin(5.0 * W0 * ps.t), 0.005 * cos(6.0 * W0 * ps.t)) * (0.35 + 0.65 * rr);
    float ang = mix(-0.12, 0.52, rr) + 0.045 * sin(3.0 * W0 * ps.t);

    // --- upper arm
    vec2 n1, n2;
    float d1 = sdTaper(q, sh, el, 0.030, 0.024, n1);
    float d2 = sdTaper(q, el, wr, 0.024, 0.029, n2);
    paint(o, limbShade(n1, heat), cov(d1));
    paint(o, limbShade(n2, heat), cov(d2));
    // elbow joint
    vec2 ne = normalize(q - el + vec2(1e-5, 0.0));
    paint(o, limbShade(ne, heat) * 1.04, cov(length(q - el) - 0.0285));
    paint(o, vec3(0.025, 0.038, 0.075), cov(abs(length(q - el) - 0.023) - 0.0024) * 0.75);

    // --- pincer frame: forward is -x, up is +y
    vec2 u = rot(-ang) * (q - wr);

    // movable upper finger, pivoting clockwise (negative angle) as it opens
    vec2 ub = vec2(-0.068, 0.050);
    mat2 mu = rot(-op * 0.34);
    vec2 P1 = ub + mu * vec2(-0.044, 0.022);
    vec2 P2 = ub + mu * vec2(-0.090, 0.020);
    vec2 P3 = ub + mu * vec2(-0.126, -0.004);
    vec2 nu1, nu2, nu3;
    float uf1 = sdTaper(u, ub, P1, 0.021, 0.018, nu1);
    float uf2 = sdTaper(u, P1, P2, 0.018, 0.014, nu2);
    float uf3 = sdTaper(u, P2, P3, 0.014, 0.008, nu3);

    // fixed lower finger, pivoting slightly downward as it opens
    vec2 lb = vec2(-0.086, -0.006);
    mat2 ml = rot(op * 0.11);
    vec2 Q1 = lb + ml * vec2(-0.044, -0.014);
    vec2 Q2 = lb + ml * vec2(-0.090, -0.006);
    vec2 Q3 = lb + ml * vec2(-0.112, 0.022);
    vec2 nl1, nl2, nl3;
    float lf1 = sdTaper(u, lb, Q1, 0.022, 0.019, nl1);
    float lf2 = sdTaper(u, Q1, Q2, 0.019, 0.014, nl2);
    float lf3 = sdTaper(u, Q2, Q3, 0.014, 0.008, nl3);

    // shade fingers: chitin base blending into coral tips
    vec3 fc;
    float tip;
    tip = sstep(-0.105, -0.185, u.x);
    fc = mix(limbShade(rot(ang) * nu1, heat), clawTipShade(rot(ang) * nu1, heat), tip * 0.55);
    paint(o, fc, cov(uf1));
    fc = mix(limbShade(rot(ang) * nu2, heat), clawTipShade(rot(ang) * nu2, heat), tip);
    paint(o, fc, cov(uf2));
    fc = mix(limbShade(rot(ang) * nu3, heat), clawTipShade(rot(ang) * nu3, heat), tip);
    paint(o, fc, cov(uf3));

    tip = sstep(-0.115, -0.190, u.x);
    fc = mix(limbShade(rot(ang) * nl1, heat), clawTipShade(rot(ang) * nl1, heat), tip * 0.55);
    paint(o, fc, cov(lf1));
    fc = mix(limbShade(rot(ang) * nl2, heat), clawTipShade(rot(ang) * nl2, heat), tip);
    paint(o, fc, cov(lf2));
    fc = mix(limbShade(rot(ang) * nl3, heat), clawTipShade(rot(ang) * nl3, heat), tip);
    paint(o, fc, cov(lf3));

    // --- palm (drawn last so the finger roots merge into it cleanly)
    vec2 pc = u - vec2(-0.042, 0.024);
    float dPalm = sdEllipse(pc, vec2(0.060, 0.054));
    vec2 npu = normalize(pc / vec2(0.060 * 0.060, 0.054 * 0.054) + vec2(1e-7));
    vec2 np  = rot(ang) * npu;
    vec3 palmC = limbShade(np, heat) * 1.04 + vec3(0.05, 0.02, 0.015) * heat;
    // glowing freckles on the palm, echoing the spores on the shell
    vec2 pg = u * 46.0;
    vec2 pid = floor(pg);
    vec2 pf = fract(pg) - 0.5;
    vec2 po = (hash22(pid + 4.0) - 0.5) * 0.5;
    float pdot = sstep(0.10, 0.035, length(pf - po)) * sstep(0.72, 0.90, hash12(pid + 1.0));
    palmC += vec3(0.32, 0.92, 0.78) * pdot * (0.22 + 0.55 * heat);
    paint(o, palmC, cov(dPalm));
    // highlight ridge on top of the palm
    paint(o, vec3(1.0, 0.66, 0.34) * 0.35 * (0.5 + heat),
          cov(sdRoundBox(u - vec2(-0.050, 0.055), vec2(0.026, 0.005), 0.005)) * 0.55 * cov(dPalm));
}

// -----------------------------------------------------------------------------
//  The hero: a giant hermit crab carrying a lighthouse on its shell.
//  Returns premultiplied colour; additive glows may make rgb exceed alpha.
// -----------------------------------------------------------------------------
vec4 subject(vec2 p, Pose ps){
    vec4 o = vec4(0.0);

    // bounding box around the crab & lighthouse (fast reject for sky pixels)
    if (p.x < ps.anchor.x - 0.72 || p.x > ps.anchor.x + 0.48
        || p.y < GROUND - 0.10 || p.y > 0.52) return o;

    vec2 lv = p - ps.anchor;               // legs / feet space (stays level with the sand)
    vec2 q  = rot(-ps.tilt) * lv;          // upper body + shell + lighthouse space
    float lant = 1.0 + 0.07 * sin(11.0 * W0 * ps.t) + 0.05 * sin(23.0 * W0 * ps.t + 1.3)
               + 2.0 * ps.f1 + 2.8 * ps.f2;
    float heat = clamp(0.26 * min(lant, 3.2) + 0.55 * (ps.f1 + ps.f2), 0.0, 1.3);

    // --- Far-side legs (darker, offset, half a beat out of phase) ------------
    for (int i = 0; i < 4; i++){
        float fi = float(i);
        float hx = -0.120 + 0.106 * fi;
        float kx = (i == 0) ? -0.228 : (i == 1) ? -0.105 : (i == 2) ? 0.168 : 0.298;
        float ky = (i == 0) ? 0.150  : (i == 1) ? 0.168  : (i == 2) ? 0.170 : 0.140;
        float fx = (i == 0) ? -0.300 : (i == 1) ? -0.150 : (i == 2) ? 0.115 : 0.340;
        vec2 hip = rot(ps.tilt) * vec2(hx, 0.098);
        float u = fract(ps.gait / TAU + (((i == 0) || (i == 2)) ? 0.25 : 0.75));
        float sw;
        vec2 foot = gaitFoot(vec2(fx, 0.002), u, ps.walk, ps.dir, sw);
        vec2 knee = vec2(kx, ky) + vec2(0.0, 0.011 * sw * ps.walk);
        drawLeg(o, lv, hip, knee, foot, 0.017, 0.013, 0.008, heat, 1.0, sw * ps.walk);
    }

    // --- Body and shell -------------------------------------------------------
    bodyLayer(o, q, heat);
    shellLayer(o, q, ps.t, heat, lant);

    // --- Near-side legs (brighter, larger) ------------------------------------
    for (int k = 0; k < 4; k++){
        int i = 3 - k;                     // rear to front so the front legs overlap
        float fi = float(i);
        float hx = -0.152 + 0.108 * fi;
        float hy = (i == 0) ? 0.104 : (i == 3) ? 0.104 : 0.096;
        float kx = (i == 0) ? -0.278 : (i == 1) ? -0.150 : (i == 2) ? 0.150 : 0.308;
        float ky = (i == 0) ? 0.180  : (i == 1) ? 0.200  : (i == 2) ? 0.205 : 0.170;
        float fx = (i == 0) ? -0.335 : (i == 1) ? -0.195 : (i == 2) ? 0.090 : 0.352;
        vec2 hip = rot(ps.tilt) * vec2(hx, hy);
        float u = fract(ps.gait / TAU + (((i == 0) || (i == 2)) ? 0.0 : 0.5));
        float sw;
        vec2 foot = gaitFoot(vec2(fx, 0.0), u, ps.walk, ps.dir, sw);
        vec2 knee = vec2(kx, ky) + vec2(0.0, 0.013 * sw * ps.walk);
        drawLeg(o, lv, hip, knee, foot, 0.0205, 0.0155, 0.0090, heat, 0.0, sw * ps.walk);
    }

    // --- Face, claw, lighthouse ------------------------------------------------
    feelersLayer(o, q, ps.t, heat);
    eyesLayer(o, q, ps, heat);
    clawLayer(o, q, ps, heat);
    vec2 lq = rot(-ps.lhLean) * (q - LH_BASE);
    lighthouseLayer(o, lq, ps.t, lant, heat);
    return o;
}

// -----------------------------------------------------------------------------
//  Light, water rings, bioluminescent flowers, particles, foreground
// -----------------------------------------------------------------------------
// Bloom at the lantern (additive, drawn over the hero). Includes a soft star flare.
vec3 lanternHalo(vec2 p, Pose ps, vec2 lanternW, float lant, float heat, float t){
    vec2 lq = rot(-ps.lhLean) * (rot(-ps.tilt) * (p - ps.anchor) - LH_BASE);
    vec2 gq = lq - vec2(0.0, 0.296);
    float d = length(gq);
    float pul = 0.90 + 0.10 * sin(11.0 * W0 * t) + 0.05 * sin(23.0 * W0 * t + 1.2);
    float I = (0.56 + 0.20 * min(lant, 4.0)) * pul;
    vec3 c = vec3(1.0, 0.68, 0.34) * I * (0.50 * exp(-d * 26.0) + 0.19 * exp(-d * 7.5));
    float sx = exp(-abs(gq.x) * 130.0) * exp(-abs(gq.y) * 8.5);
    float sy = exp(-abs(gq.y) * 160.0) * exp(-abs(gq.x) * 10.0);
    float fl = 0.10 + 0.07 * heat + 0.24 * (ps.f1 + ps.f2);
    c += vec3(1.0, 0.86, 0.64) * (sx * 0.55 + sy * 0.45) * fl * (0.72 + 0.28 * abs(sin(3.0 * W0 * t)));
    c += vec3(0.42, 0.55, 1.0) * 0.10 * (0.45 + heat) * exp(-length(p - lanternW) * 5.0);
    return c;
}

// Additive rings on the wet sand: bloom shockwaves, pointer ripples, foot glows.
vec3 waterAdd(vec2 p, float t, Pose ps, float press){
    vec3 c = vec3(0.0);

    // --- Two expanding shockwaves from the lighthouse blooms.
    float age1 = t - 22.4;
    if (age1 > 0.0 && age1 < 8.5){
        vec2 q = vec2(p.x - 0.220, (p.y - GROUND) * 2.2);
        float dist = length(q);
        float radius = 0.03 + 0.125 * age1 + 0.010 * age1 * age1;
        float fade = exp(-age1 * 0.36) * sstep(8.5, 6.0, age1);
        float front = exp(-pow((dist - radius) / 0.022, 2.0));
        float ripple = 0.62 + 0.38 * sin(dist * 85.0 - age1 * 6.0 + p.x * 7.0);
        c += vec3(0.28, 1.0, 0.84) * front * ripple * fade * 0.58;
        c += vec3(0.10, 0.55, 0.58) * exp(-pow((dist - radius) / 0.10, 2.0)) * fade * 0.20;
        c += vec3(0.20, 0.80, 0.74) * exp(-pow((dist - radius * 0.82) / 0.010, 2.0)) * fade * 0.20;
    }
    float age2 = t - 46.5;
    if (age2 > 0.0 && age2 < 9.5){
        vec2 q = vec2(p.x - 0.275, (p.y - GROUND) * 2.2);
        float dist = length(q);
        float radius = 0.03 + 0.135 * age2 + 0.012 * age2 * age2;
        float fade = exp(-age2 * 0.32) * sstep(9.6, 7.0, age2);
        float front = exp(-pow((dist - radius) / 0.026, 2.0));
        float ripple = 0.62 + 0.38 * sin(dist * 80.0 - age2 * 6.0 + p.x * 6.0);
        c += vec3(0.30, 1.0, 0.86) * front * ripple * fade * 0.78;
        c += vec3(0.10, 0.55, 0.58) * exp(-pow((dist - radius) / 0.115, 2.0)) * fade * 0.26;
        c += vec3(0.22, 0.84, 0.76) * exp(-pow((dist - radius * 0.82) / 0.012, 2.0)) * fade * 0.28;
    }

    // --- Ripples radiating from the pointer when it hovers low over water/sand.
    float low = sstep(0.12, -0.14, p.y);
    float ph = fract(t * 0.5);                      // 30 ripples per loop, seamless
    vec2 pq = vec2(p.x - gPtr.x, (p.y - gPtr.y) * 1.8);
    float pd = length(pq);
    float pr = 0.012 + ph * 0.15;
    float prem = exp(-pow((pd - pr) / 0.010, 2.0)) * pow(1.0 - ph, 1.6);
    float prem2 = exp(-pow((pd - (pr * 0.62)) / 0.008, 2.0)) * pow(1.0 - ph, 2.0);
    c += vec3(0.42, 0.96, 0.86) * (prem + prem2 * 0.6) * low
       * (0.22 + 0.36 * press + 0.14 * (ps.f1 + ps.f2));
    c += vec3(0.16, 0.55, 0.62) * exp(-pd * 16.0) * low * (0.08 + 0.12 * press);

    // --- Four small step-rings around the near-side feet while walking.
    if (ps.walk > 0.01){
        for (int i = 0; i < 4; i++){
            float fi = float(i);
            float fx = (i == 0) ? -0.335 : (i == 1) ? -0.195 : (i == 2) ? 0.090 : 0.352;
            float phf = ((i == 0) || (i == 2)) ? 0.0 : 0.5;
            float u = fract(ps.gait / TAU + phf);
            float sw;
            vec2 foot = gaitFoot(vec2(fx, 0.0), u, ps.walk, ps.dir, sw);
            vec2 wf = ps.anchor + foot;
            vec2 dq = vec2(p.x - wf.x, (p.y - GROUND) * 2.3);
            float dist = length(dq);
            float ra = 0.012 + sstep(0.0, 0.5, u) * 0.085;
            float raA = sstep(0.50, 0.0, u);            // fades over the stance half
            float front = exp(-pow((dist - ra) / 0.014, 2.0));
            c += vec3(0.28, 0.92, 0.82) * front * raA * ps.walk * 0.30;
            c += vec3(0.14, 0.55, 0.58) * exp(-dist * 26.0) * ps.walk * 0.10;
        }
    }
    return c;
}

// Bioluminescent star-flowers growing from the waterline. They open wider when
// the pointer comes near, and during the blooms. Returns premultiplied colour.
vec4 flowerLayer(vec2 p, float t, Pose ps, float press){
    vec4 o = vec4(0.0);
    // Quick reject: flowers only live in a band around the shoreline.
    if (p.y > -0.20 || p.y < -0.48) return o;

    for (int i = 0; i < 9; i++){
        float fi = float(i);
        float h1 = hash11(fi * 4.13 + 1.7);
        float h2 = hash11(fi * 7.31 + 3.9);
        float side = (i < 5) ? -1.0 : 1.0;
        float bx = (side < 0.0) ? mix(-0.84, -0.22, h1) : mix(0.72, 0.87, h1);
        float by = -0.408 + 0.085 * h2 + 0.012 * sin(fi * 2.1);
        // keep the left-side flowers away from the crab's walking path
        if (side > 0.0) by -= 0.015;

        float dp = length(p - gPtr);
        float near = exp(-dp * dp / 0.050);
        float kf = 5.0 + floor(h1 * 4.0);            // integer cycles per loop
        float ks = 4.0 + floor(h2 * 3.0);
        float bloom = clamp(0.38 + 0.10 * sin(kf * W0 * t + fi * 1.7)
                          + 0.34 * (ps.f1 + 0.85 * ps.f2)
                          + 0.62 * near + 0.30 * press * near, 0.0, 1.25);
        float stemH = 0.045 + 0.040 * h1 + 0.050 * bloom;
        float sway = 0.012 * sin(ks * W0 * t + fi * 1.4)
                   + 0.008 * sin(9.0 * W0 * t + fi * 2.2);
        vec2 base  = vec2(bx, by);
        vec2 mid   = base + vec2(sway * 0.35, stemH * 0.55);
        vec2 head  = base + vec2(sway, stemH);

        vec2 n1, n2;
        float d1 = sdTaper(p, base, mid, 0.0060, 0.0045, n1);
        float d2 = sdTaper(p, mid, head, 0.0045, 0.0028, n2);
        vec3 stemC = vec3(0.035, 0.095, 0.110) + vec3(0.10, 0.40, 0.36) * (0.25 + 0.55 * clamp(-n1.x + 0.5, 0.0, 1.0));
        paint(o, stemC, cov(d1));
        paint(o, stemC, cov(d2));
        // tiny leaf
        vec2 lp = p - (base + vec2(0.012, stemH * 0.32));
        paint(o, vec3(0.04, 0.20, 0.20) + vec3(0.08, 0.30, 0.26) * bloom,
              cov(sdEllipse(rot(-0.5) * lp, vec2(0.021, 0.007))));

        // five-petal flower head
        float petalR = 0.0072 + 0.0068 * bloom;
        float petal = 1e3;
        for (int k = 0; k < 5; k++){
            float a = fi * 1.31 + float(k) * TAU / 5.0 + 0.25 * sway * 30.0;
            vec2 pp = head + vec2(cos(a), sin(a)) * (0.0085 + 0.0105 * bloom);
            petal = min(petal, length(p - pp) - petalR);
        }
        float pa = cov(petal);
        vec3 petalC = mix(vec3(0.16, 0.62, 0.68), vec3(0.78, 1.0, 0.90), 0.35 + 0.55 * bloom);
        petalC += vec3(0.30, 0.95, 0.82) * 0.55 * bloom;
        paint(o, petalC, pa);
        // warm golden centre
        float coreD = length(p - head);
        paint(o, vec3(1.0, 0.86, 0.50) * (0.9 + 0.6 * bloom), cov(coreD - (0.0055 + 0.003 * bloom)));
        // glow halo (additive)
        float gl = (0.20 + 0.65 * bloom) * (0.6 + 0.4 * near);
        o.rgb += vec3(0.28, 0.95, 0.82) * gl * (0.55 * exp(-coreD * 34.0) + 0.16 * exp(-coreD * 11.0));
        // floating pollen motes above the flower
        for (int k = 0; k < 2; k++){
            float fk = float(k);
            vec2 mp = head + vec2(0.030 * sin(3.0 * W0 * t + fi * 2.0 + fk * 2.4 + h1 * 6.0),
                                  0.022 + 0.020 * fk + 0.018 * sin(5.0 * W0 * t + fi + fk));
            float md = length(p - mp);
            o.rgb += vec3(0.75, 1.0, 0.78) * (0.25 + 0.55 * bloom) * (sstep(0.006, 0.0, md) + 0.3 * exp(-md * 55.0));
        }
    }
    return o;
}

// Fireflies, bloom sparks and the rising star-tide. All motion is periodic in the
// 60 s loop except the bursts, whose entire lives finish before the wrap.
vec3 particles(vec2 p, float t, Pose ps, vec2 lanternW){
    vec3 c = vec3(0.0);
    float bloom = clamp(ps.f1 + ps.f2, 0.0, 2.0);

    // --- 26 ambient fireflies. The last ten orbit the lighthouse shell.
    for (int i = 0; i < 26; i++){
        float fi = float(i);
        float h1 = hash11(fi * 7.13 + 1.7);
        float h2 = hash11(fi * 3.71 + 4.1);
        float h3 = hash11(fi * 9.33 + 2.9);
        float h4 = hash11(fi * 5.17 + 8.2);
        vec2 pos;
        if (i < 16){
            vec2 base = vec2(mix(-0.84, 0.80, h1), mix(-0.32, 0.24, h2 * h2 * 1.25));
            float k1 = 2.0 + floor(h3 * 3.0);
            float k2 = 3.0 + floor(h4 * 3.0);
            pos = base + vec2(0.055 * sin(k1 * W0 * t + h3 * TAU) + 0.018 * sin(6.0 * W0 * t + h1 * 23.0),
                              0.032 * sin(k2 * W0 * t + h4 * TAU) + 0.016 * cos(5.0 * W0 * t + h2 * 19.0));
        } else {
            float orbitK = 2.0 + floor(h1 * 4.0);
            float a = orbitK * W0 * t * 1.0 + h4 * TAU;
            float rx = 0.12 + 0.20 * h2;
            float ry = 0.08 + 0.15 * h3;
            pos = ps.anchor + vec2(0.03 + rx * cos(a), 0.275 + ry * sin(a)
                                  + 0.025 * sin(2.0 * orbitK * W0 * t + h2 * TAU));
        }
        float tw = 0.42 + 0.58 * pow(0.5 + 0.5 * sin((8.0 + floor(h2 * 8.0)) * W0 * t + h4 * TAU), 2.0);
        float d = length(p - pos);
        float core = sstep(0.0032, 0.0006, d);
        float halo = exp(-d * d * 8500.0);
        vec3 pc = mix(vec3(0.45, 1.0, 0.84), vec3(1.0, 0.76, 0.38), sstep(0.42, 0.68, h3));
        float boost = 1.0 + 0.5 * bloom;
        c += pc * (core * 1.15 + halo * 0.34 + 0.06 * exp(-d * 22.0)) * tw * boost;
    }

    // --- 40 radial sparks: 20 from each bloom at the lantern.
    for (int i = 0; i < 40; i++){
        float fi = float(i);
        float h1 = hash11(fi * 5.31 + 2.2);
        float h2 = hash11(fi * 8.17 + 4.7);
        float h3 = hash11(fi * 3.93 + 7.1);
        float h4 = hash11(fi * 6.29 + 0.6);
        bool first = i < 20;
        float ev = first ? 22.4 : 46.5;
        float life = 2.5 + 2.1 * h4;
        float age = t - ev;
        if (age > 0.0 && age < life){
            float u = age / life;
            float amp = first ? 1.0 : 1.45;
            vec2 o0 = first ? vec2(0.235, 0.270) : vec2(0.293, 0.270);
            float a = h1 * TAU;
            vec2 dir = normalize(vec2(cos(a), sin(a) * 0.85 + 0.34));
            float sp = 0.30 + 0.85 * h2;
            vec2 pos = o0 + dir * (1.0 - exp(-age * 1.55)) * sp * 0.90
                     + vec2(0.045 * sin(age * 2.1 + h3 * TAU), -0.058 * age * age + 0.052 * age)
                     + vec2(0.0, 0.045 * h3);
            float fade = sstep(0.0, 0.10, u) * (1.0 - sstep(0.55, 1.0, u));
            float tw = 0.70 + 0.30 * sin((15.0 + floor(h1 * 10.0)) * W0 * t + h2 * TAU);
            float d = length(p - pos);
            vec3 pc = mix(vec3(1.0, 0.78, 0.40), vec3(0.45, 1.0, 0.84), sstep(0.35, 0.72, h3));
            c += pc * amp * fade * tw * (1.30 * sstep(0.0042, 0.0009, d) + 0.40 * exp(-d * d * 6500.0) + 0.08 * exp(-d * 25.0));
        }
    }

    // --- 64 rising star-tide motes after the second bloom.
    if (t > 46.0){
        for (int i = 0; i < 64; i++){
            float fi = float(i);
            float h1 = hash11(fi * 4.71 + 1.1);
            float h2 = hash11(fi * 9.11 + 6.3);
            float h3 = hash11(fi * 6.53 + 2.8);
            float h4 = hash11(fi * 2.77 + 9.4);
            float t0 = 46.25 + h1 * 4.4;
            float life = 4.2 + 2.4 * h2;
            float age = t - t0;
            if (age > 0.0 && age < life){
                float u = age / life;
                vec2 start = vec2(mix(-0.22, 0.74, h3), mix(-0.305, -0.16, h4));
                float ease = 1.0 - pow(1.0 - u, 2.2);
                float xt = mix(-0.20, 0.27, h1) + 0.07 * sin(u * 5.0 + h2 * 9.0) + 0.11 * u;
                vec2 pos;
                pos.x = mix(start.x, xt, sstep(0.0, 0.68, u)) + 0.034 * sin(u * 15.0 + h3 * 21.0);
                pos.y = start.y + (0.66 + 0.40 * h2) * ease + 0.020 * sin(u * 17.0 + h1 * 15.0);
                float fade = sstep(0.0, 0.09, u) * (1.0 - sstep(0.70, 1.0, u));
                float tw = 0.64 + 0.36 * sin((13.0 + floor(h1 * 9.0)) * W0 * t + h4 * TAU);
                vec2 dq = p - pos;
                float d = length(dq * vec2(1.0, 0.52));          // softly elongated vertically
                vec3 pc = mix(vec3(0.34, 1.0, 0.86), vec3(1.0, 0.82, 0.44), sstep(0.58, 0.92, h4));
                float sz = 0.90 + 0.50 * h3;
                c += pc * fade * tw * 1.38
                   * (1.30 * sstep(0.0046 * sz, 0.0010, d) + 0.44 * exp(-d * d * 7600.0) + 0.08 * exp(-d * 22.0));
            }
        }
    }
    return c;
}

// The pointer: a luminous moth / wandering star. It is the only "cursor" and
// lives inside the world, so the camera and lighthouse beam share its position.
vec3 starMoth(vec2 p, vec2 ptrW, float t, float press){
    vec2 q = p - ptrW;
    float d = length(q);
    float flap = sin(24.0 * W0 * t);

    // two translucent wings, flapping above the bright body
    vec2 wc1 = q - vec2(-0.020 - 0.007 * flap, 0.018);
    vec2 wq1 = rot(0.62 + 0.28 * flap) * wc1;
    vec2 wc2 = q - vec2( 0.020 + 0.007 * flap, 0.018);
    vec2 wq2 = rot(-0.62 - 0.28 * flap) * wc2;
    float wing = exp(-pow(wq1.x / 0.014, 2.0) - pow(wq1.y / 0.044, 2.0))
               + exp(-pow(wq2.x / 0.014, 2.0) - pow(wq2.y / 0.044, 2.0));
    vec3 c = vec3(1.0, 0.80, 0.48) * wing * 0.46;
    c += vec3(0.40, 0.95, 0.90) * wing * wing * 0.22;
    // wing veins
    c += vec3(1.0, 0.92, 0.70) * 0.22 * (exp(-abs(wq1.x) * 150.0) * exp(-abs(wq1.y) * 45.0)
                                       + exp(-abs(wq2.x) * 150.0) * exp(-abs(wq2.y) * 45.0));

    // body glow
    c += vec3(1.0, 0.72, 0.38) * 0.24 * exp(-d * 15.0);
    c += vec3(1.0, 0.84, 0.54) * 0.58 * exp(-pow(d / 0.030, 2.0));
    c += vec3(1.0, 0.97, 0.86) * 1.45 * sstep(0.011, 0.003, d);
    // four-point sparkle
    c += vec3(1.0, 0.92, 0.72) * (0.40 * exp(-abs(q.x) * 95.0) * exp(-abs(q.y) * 15.0)
                                + 0.34 * exp(-abs(q.y) * 95.0) * exp(-abs(q.x) * 15.0));

    // three tiny motes circling the core
    for (int i = 0; i < 3; i++){
        float fi = float(i);
        float a = (7.0 + fi * 2.0) * W0 * t + fi * 2.1;
        vec2 mp = vec2(cos(a) * 0.050, sin(a) * 0.036 + 0.008 * sin(2.0 * a));
        float md = length(q - mp);
        vec3 mc = (i == 1) ? vec3(0.45, 1.0, 0.86) : vec3(1.0, 0.84, 0.52);
        c += mc * (sstep(0.0036, 0.0006, md) * 1.1 + 0.26 * exp(-md * 65.0));
    }

    // click pulse: a ring that expands and fades as u_press decays in the host
    float ringR = (1.0 - press) * 0.17;
    c += mix(vec3(1.0, 0.84, 0.55), vec3(0.45, 1.0, 0.86), 0.45)
       * exp(-pow((d - ringR) / 0.012, 2.0)) * press * 0.60;
    return c;
}

// Dark framing rocks and whispering reeds in the bottom corners. Painted last
// so the scene feels like we are peeking through the dunes at the lamplighter.
vec4 foregroundLayer(vec2 p, float t, Pose ps, float heat){
    vec4 o = vec4(0.0);
    if (p.y > -0.25) return o;

    float nz = vnoise(p * 24.0 + 3.0) - 0.5;
    vec2 lp = p - vec2(-0.770, -0.495);
    float dL = sdEllipse(lp, vec2(0.262, 0.098));
    dL = smin(dL, sdEllipse(p - vec2(-0.585, -0.515), vec2(0.085, 0.052)), 0.050);
    dL += 0.018 * nz + 0.010 * (vnoise(p * 62.0 + 1.0) - 0.5);

    vec2 rp = p - vec2(0.800, -0.495);
    float dR = sdEllipse(rp, vec2(0.232, 0.090));
    dR = smin(dR, sdEllipse(p - vec2(0.628, -0.518), vec2(0.070, 0.040)), 0.050);
    dR += 0.020 * (vnoise(p * 25.0 + 7.0) - 0.5) + 0.009 * (vnoise(p * 58.0 + 4.0) - 0.5);

    float dRk = min(dL, dR);
    float aRk = cov(dRk);
    float inside = -dRk;
    float rim = sstep(0.032, 0.004, inside) * sstep(0.0, 0.010, inside);
    float rockTex = fbm3(p * vec2(38.0, 70.0) + vec2(3.0, 1.0));
    vec3 rockC = vec3(0.010, 0.016, 0.034) * (0.55 + 0.85 * rockTex);
    rockC += vec3(0.075, 0.30, 0.34) * rim * (0.28 + 0.34 * rockTex);
    rockC += vec3(1.0, 0.56, 0.28) * rim * 0.24 * sstep(-0.1, 0.7, p.x);
    // wet sparkles on the upper faces
    float glint = sstep(0.84, 0.95, vnoise(p * vec2(88.0, 210.0) + vec2(2.0, 4.0)));
    rockC += vec3(0.45, 0.72, 0.82) * glint * sstep(0.075, 0.015, inside) * 0.34;
    paint(o, rockC, aRk);

    // --- Reeds and their glowing seed-heads, leaning in the sea breeze.
    for (int i = 0; i < 11; i++){
        float fi = float(i);
        float h1 = hash11(fi * 5.71 + 2.0);
        float h2 = hash11(fi * 3.13 + 7.0);
        bool leftSide = i < 7;
        float bx = leftSide ? mix(-0.87, -0.53, h1) : mix(0.73, 0.88, h1);
        float by = leftSide ? (-0.452 + 0.022 * h2) : (-0.446 + 0.016 * h2);
        float hgt = mix(0.085, 0.185, h2);
        float k = 4.0 + floor(h1 * 4.0);
        float sway = 0.020 * sin(k * W0 * t + fi * 1.9) + 0.010 * sin(9.0 * W0 * t + fi * 2.7);
        vec2 b0 = vec2(bx, by);
        vec2 b1 = vec2(bx + sway * 0.35, by + hgt * 0.55);
        vec2 b2 = vec2(bx + sway + (leftSide ? -0.010 : 0.012) * h1, by + hgt);
        vec2 n1, n2;
        float d1 = sdTaper(p, b0, b1, 0.0058, 0.0042, n1);
        float d2 = sdTaper(p, b1, b2, 0.0042, 0.0014, n2);
        vec3 rc1 = vec3(0.018, 0.040, 0.060) + vec3(0.06, 0.22, 0.25) * (0.25 + 0.5 * clamp(n1.x * (leftSide ? -1.0 : 1.0), 0.0, 1.0));
        vec3 rc2 = vec3(0.024, 0.055, 0.070) + vec3(0.08, 0.26, 0.28) * sstep(0.0, 0.14, p.y - by);
        paint(o, rc1, cov(d1));
        paint(o, rc2, cov(d2));
        float tipd = length(p - b2);
        paint(o, vec3(0.55, 1.0, 0.88) * (0.70 + 0.45 * heat), cov(tipd - 0.0062));
        o.rgb += vec3(0.24, 0.78, 0.72) * (0.16 + 0.10 * heat) * exp(-tipd * 42.0);
    }
    return o;
}

// -----------------------------------------------------------------------------
//  Main: one pass, back to front
// -----------------------------------------------------------------------------
void main(){
    vec2 res = u_res;
    float aspect = res.x / res.y;
    vec2 scr = (gl_FragCoord.xy - 0.5 * res) / res.y;    // y up, height-normalised

    float t = mod(u_time, LOOP);
    Cam cam = getCam(t);
    gAA = 1.25 / (res.y * cam.z);
    vec2 p = cam.c + scr / cam.z;

    // pointer -> world (same camera as the scene)
    vec2 ptrN = (u_pointer - 0.5) * vec2(aspect, 1.0);
    gPtr = cam.c + ptrN / cam.z;

    Pose ps = getPose(t);
    vec2 lanternW = lanternWorld(ps);
    float lant = 1.0 + 0.07 * sin(11.0 * W0 * t) + 0.05 * sin(23.0 * W0 * t + 1.3)
               + 2.0 * ps.f1 + 2.8 * ps.f2;
    float ptrNear = exp(-length(gPtr - lanternW) * length(gPtr - lanternW) / 0.065);
    float lantGlow = lant * (1.0 + 0.14 * ptrNear + 0.28 * u_press * ptrNear);
    float heat = clamp(0.26 * min(lantGlow, 3.2) + 0.55 * (ps.f1 + ps.f2), 0.0, 1.3);

    // --- 1. Sky, sea and wet sand -------------------------------------------
    vec3 col = skyColor(p, t);
    float shore = shoreline(p.x, t);

    if (p.y < HORIZON + 0.025){
        vec3 sea = seaColor(p, t, ps, lanternW, lantGlow, shore);
        col = mix(col, sea, sstep(HORIZON + 0.006, HORIZON - 0.006, p.y));
    }
    if (p.y < shore + 0.035){
        vec3 sand = sandColor(p, t, ps, shore, lanternW, lantGlow);
        col = mix(col, sand, sstep(shore + 0.006, shore - 0.006, p.y));
    }

    // shockwaves across the tide flat + pointer ripples + step rings
    col += waterAdd(p, t, ps, u_press);

    // --- 2. Lighthouse beam (behind the hero, in front of sky and sea) --------
    float beamI = 0.66 + 0.18 * ptrNear + 0.05 * sin(7.0 * W0 * t)
                + 1.15 * ps.f1 + 1.85 * ps.f2 + 0.32 * u_press;
    col += beamColor(p, lanternW, gPtr, t, beamI, ps.f1 + ps.f2);

    // --- 3. The lamplighter crab and its lighthouse ---------------------------
    vec4 hero = subject(p, ps);
    col = col * (1.0 - hero.a) + hero.rgb;

    // --- 4. Halos, fireflies, shore flowers -----------------------------------
    col += lanternHalo(p, ps, lanternW, lantGlow, heat, t);
    col += particles(p, t, ps, lanternW);

    vec4 flowers = flowerLayer(p, t, ps, u_press);
    col = col * (1.0 - flowers.a) + flowers.rgb;

    // --- 5. The star-moth pointer and the dark foreground framing -------------
    col += starMoth(p, gPtr, t, u_press);

    vec4 fg = foregroundLayer(p, t, ps, heat);
    col = col * (1.0 - fg.a) + fg.rgb;

    // soft local flash / atmosphere pickup at the blooms
    float flash = ps.f1 * 0.065 + ps.f2 * 0.10 + u_press * 0.03;
    col += vec3(0.32, 0.52, 0.64) * flash * exp(-length(p - vec2(0.25, 0.10)) * 1.4);

    // --- 6. Finishing: filmic shoulder, gentle grade, vignette, grain ----------
    col = max(col, 0.0);
    col = 1.0 - exp(-col * 1.28);
    col = pow(col, vec3(0.96));
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(luma), col, 1.10);

    vec2 sv = (gl_FragCoord.xy / res - 0.5) * vec2(aspect, 1.0);
    float vig = 1.0 - 0.40 * sstep(0.32, 1.06, length(sv * vec2(0.80, 1.0)));
    col *= vig;

    float fr = floor(u_time * 24.0);
    float grain = hash12(gl_FragCoord.xy + vec2(fr * 17.3, fr * 9.1)) - 0.5;
    col += grain * 0.020;
    col += (hash12(gl_FragCoord.xy + 71.0) - 0.5) / 255.0;

    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}

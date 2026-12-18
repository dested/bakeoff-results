#version 300 es
// =============================================================================
//  THE FIRST CINEMA
//
//  A limestone cave wall by the light of one flame. Ice Age animals are painted
//  on it. The fire wakes them and they gallop across the rock; the fire sinks and
//  they come to rest; then a painter's hand presses against the wall and ochre is
//  blown round it, leaving a stencil that says "I was here".
//
//  Everything on screen is computed in this one fragment shader, drawn once per
//  frame on a full-screen rectangle. The only input besides time, resolution and
//  pointer is this shader's OWN previous frame (uPrev), and only its alpha
//  channel is used as memory:
//      - every pixel's alpha  = how much ochre YOU have blown onto that spot
//      - pixels (0..15, 0)    = a tiny "save file": torch position, velocity, ...
//  RGB is the picture you see; alpha is never displayed.
//
//  How to read this file
//      1. noise               - the raw material for rock, pigment and flame
//      2. 2D distance shapes  - the alphabet the animals are written in
//      3. timeline            - one function of time drives the whole story
//      4. rock                - a height field, lit and shadowed by the flame
//      5. animals             - jointed silhouettes with a gallop cycle
//      6. hands               - stencils, and the living hand that makes them
//      7. fire                - flame, torch, embers
//      8. main                - memory, composition, lighting, grading
//
//  Coordinates: p is in "screen heights": y runs -0.5..0.5, x runs about
//  -0.89..0.89 on a 16:9 screen.
// =============================================================================
precision highp float;
precision highp int;

uniform vec2      uRes;      // canvas size in pixels
uniform float     uTime;     // seconds since the scene started
uniform vec4      uPointer;  // xy: pixels from bottom-left, z: button held, w: pointer present
uniform int       uFrame;    // 0 on the first frame (and after a resize)
uniform sampler2D uPrev;     // this shader's own previous frame

out vec4 outColor;

#define TAU 6.28318530718
// Loop bounds written as "N + ZERO" are unknown to the compiler, which stops it
// unrolling them and pasting a copy of every animal and hand into the program.
// That keeps compile time to a few seconds on Direct3D.
#define ZERO min(uFrame, 0)

// -----------------------------------------------------------------------------
// 1. NOISE
// -----------------------------------------------------------------------------
// Integer hashing: identical on every GPU and free of the banding that the
// classic fract(sin(x)*43758.) trick can show.
uint hashU(uvec2 q) {
    q *= uvec2(1597334673u, 3812015801u);
    uint n = (q.x ^ q.y) * 1597334673u;
    return n ^ (n >> 16);
}
float hash21(vec2 p) { return float(hashU(uvec2(ivec2(floor(p)) + 4096))) * (1.0 / 4294967295.0); }
vec2  hash22(vec2 p) { return vec2(hash21(p), hash21(p + vec2(37.0, 91.0))); }

// Gradient noise, returned in roughly 0..1. Smoother and less "square" than
// value noise, which matters because the flame's shadows will exaggerate it.
// One integer hash per corner gives both components of its gradient.
float corner(uvec2 q, vec2 f) {
    uint n = hashU(q);
    vec2 g = vec2(float(n & 65535u), float(n >> 16)) * (2.0 / 65535.0) - 1.0;
    return dot(g, f);
}
float noise(vec2 p) {
    vec2 i = floor(p), f = p - i;
    uvec2 q = uvec2(ivec2(i) + 4096);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float v0 = corner(q, f),                          v1 = corner(q + uvec2(1u, 0u), f - vec2(1, 0));
    float v2 = corner(q + uvec2(0u, 1u), f - vec2(0, 1)), v3 = corner(q + uvec2(1u, 1u), f - vec2(1, 1));
    return 0.5 + 0.65 * mix(mix(v0, v1, u.x), mix(v2, v3, u.x), u.y);
}
// Fractal noise. Each octave is rotated so lattice directions never line up.
float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    mat2 R = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < 4; i++) { s += a * noise(p); p = R * p + 1.7; a *= 0.5; }
    return s / 0.9375;
}

// -----------------------------------------------------------------------------
// 2. DISTANCE SHAPES  (negative inside, positive outside)
// -----------------------------------------------------------------------------
float smin(float a, float b, float k) {          // smooth union: flesh, not Lego
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}
float sdCircle(vec2 p, vec2 c, float r) { return length(p - c) - r; }
float sdEllipse(vec2 p, vec2 c, vec2 r) {
    p -= c;
    float k0 = length(p / r), k1 = length(p / (r * r));
    return k0 * (k0 - 1.0) / max(k1, 1e-5);
}
// A tapered capsule from a (radius r1) to b (radius r2): every limb and neck.
float sdCone(vec2 p, vec2 a, vec2 b, float r1, float r2) {
    p -= a;
    vec2 ab = b - a;
    float h = dot(ab, ab);
    vec2 q = vec2(abs(dot(p, vec2(ab.y, -ab.x))), dot(p, ab)) / h;
    float d = r1 - r2;
    vec2 c = vec2(sqrt(max(h - d * d, 0.0)), d);
    float k = c.x * q.y - c.y * q.x;
    float n = dot(q, q);
    if (k < 0.0)  return sqrt(max(h * n, 0.0)) - r1;
    if (k > c.x)  return sqrt(max(h * (n + 1.0 - 2.0 * q.y), 0.0)) - r2;
    return dot(c, q) - r1;
}
// A brush stroke along a quadratic Bezier A-B-C whose half-width goes r0 -> r1.
// (Closest-point solution of a cubic, after Inigo Quilez.)
float stroke(vec2 pos, vec2 A, vec2 B, vec2 C, float r0, float r1) {
    vec2 a = B - A, b = A - 2.0 * B + C, c = a * 2.0, d = A - pos;
    float kk = 1.0 / max(dot(b, b), 1e-5);
    float kx = kk * dot(a, b);
    float ky = kk * (2.0 * dot(a, a) + dot(d, b)) / 3.0;
    float kz = kk * dot(d, a);
    float pp = ky - kx * kx;
    float q = kx * (2.0 * kx * kx - 3.0 * ky) + kz;
    float h = q * q + 4.0 * pp * pp * pp;
    float t;
    if (h >= 0.0) {
        h = sqrt(h);
        vec2 x = (vec2(h, -h) - q) / 2.0;
        vec2 uv = sign(x) * pow(abs(x), vec2(1.0 / 3.0));
        t = clamp(uv.x + uv.y - kx, 0.0, 1.0);
    } else {
        float z = sqrt(-pp);
        float v = acos(clamp(q / (pp * z * 2.0), -1.0, 1.0)) / 3.0;
        float m = cos(v), n = sin(v) * 1.732050808;
        vec2 tt = clamp(vec2(m + m, -n - m) * z - kx, 0.0, 1.0);
        vec2 e0 = d + (c + b * tt.x) * tt.x, e1 = d + (c + b * tt.y) * tt.y;
        t = dot(e0, e0) < dot(e1, e1) ? tt.x : tt.y;
    }
    return length(d + (c + b * t) * t) - mix(r0, r1, t);
}

// -----------------------------------------------------------------------------
// 3. TIMELINE   (audio.js keeps the same numbers, so the sound stays in step)
// -----------------------------------------------------------------------------
const float WAKE  = 8.0;   // the herd first stirs
const float CYCLE = 50.0;  // wake -> gallop -> rest -> hand -> wake ...

// Cycle number and seconds into the cycle. Before WAKE we sit at rest.
float cycleTime(float t, out float k) {
    float c = max(t - WAKE, 0.0);
    k = floor(c / CYCLE);
    return c - k * CYCLE;
}
// How hard the animals are galloping, 0..1.
float gaitAt(float tc) { return smoothstep(0.3, 4.5, tc) * (1.0 - smoothstep(25.0, 31.0, tc)); }

// Distance run, in "seconds of full gallop": the exact integral of a speed curve
// with smoothstep ramps. Because the total (RUN) is a constant, an animal that
// covers a whole number of screen-widths ends precisely where it was painted.
const float UP0 = 1.0, UPD = 5.0, DN0 = 23.0, DND = 8.0;
const float RUN = 0.5 * UPD + (DN0 - UP0 - UPD) + 0.5 * DND;
float runDist(float tc) {
    float x = clamp((tc - UP0) / UPD, 0.0, 1.0);
    float d = UPD * (x * x * x - 0.5 * x * x * x * x);
    d += clamp(tc - UP0 - UPD, 0.0, DN0 - UP0 - UPD);
    float y = clamp((tc - DN0) / DND, 0.0, 1.0);
    d += DND * (y - y * y * y + 0.5 * y * y * y * y);
    return d;
}
// Strength of the fire over the story. 0 = unlit cave.
float fireStrength(float t) {
    float k; float tc = cycleTime(t, k);
    float s = smoothstep(1.45, 3.5, t);                              // catching
    if (t > WAKE) {
        s *= 1.0 + 0.22 * gaitAt(tc);                                // roaring
        s *= 1.0 - 0.42 * smoothstep(27.0, 33.0, tc) * (1.0 - smoothstep(34.0, 39.0, tc)); // guttering
    }
    float f0 = (t - WAKE - 0.4 - k * CYCLE) * 1.6, f1 = (t - WAKE - 0.4 - (k + 1.0) * CYCLE) * 1.6;
    float flare = exp(-f0 * f0) + exp(-f1 * f1);                     // a gust as each cycle turns
    return s + 0.35 * flare;
}

// Where the scripted painter leaves hand number k (x is scaled to the aspect).
vec2 handSpot(float k) {
    int i = int(mod(k, 5.0));
    vec2 s = i == 0 ? vec2( 0.615,  0.115) : i == 1 ? vec2(-0.690,  0.255)
           : i == 2 ? vec2( 0.335, -0.270) : i == 3 ? vec2(-0.300, -0.265)
           :          vec2( 0.690,  0.300);
    s.x *= uRes.x / uRes.y / 1.7778;
    return s;
}
// Where the torch drifts when nobody is holding it.
vec2 autoTorch(float t) {
    float k; float tc = cycleTime(t, k);
    float ax = uRes.x / uRes.y / 1.7778;
    vec2 a = mix(vec2(-0.40, -0.29), vec2(-0.08, -0.31), smoothstep(3.0, 8.5, t));
    if (t > WAKE) {
        a = vec2(-0.08, -0.31);
        a = mix(a, vec2(-0.30, -0.28), smoothstep(3.0, 10.0, tc));
        a = mix(a, vec2( 0.24, -0.29), smoothstep(11.0, 20.0, tc));
        a = mix(a, vec2( 0.00, -0.31), smoothstep(23.0, 30.0, tc));
        vec2 h = handSpot(k) / vec2(ax, 1.0);
        float side = h.x > 0.0 ? -1.0 : 1.0;                     // stand beside the hand
        float low = h.y < 0.0 ? 0.08 : 0.0;                       // wider berth for low hands
        vec2 s0 = vec2(h.x + side * (0.21 + low), max(h.y - 0.33, -0.34));
        a = mix(a, s0, smoothstep(31.0, 35.0, tc));
        a = mix(a, s0 + vec2(-side * 0.035, 0.015), smoothstep(43.0, 46.0, tc));
        a = mix(a, vec2(-0.08, -0.31), smoothstep(46.5, 50.0, tc));
    }
    a.x *= ax;
    a += vec2(sin(t * 0.53) + 0.5 * sin(t * 1.31), 0.6 * sin(t * 0.79)) * 0.014;
    return a;
}

// -----------------------------------------------------------------------------
// 4. ROCK
//  The wall is a height field h(x,y). Its slope gives a normal for lighting, and
//  marching from a point towards the flame tells us whether a bulge is in the way.
// -----------------------------------------------------------------------------
vec2 warp(vec2 p) {        // bend the domain so ridges wander like real strata
    return p + 0.24 * (vec2(noise(p * 2.1 + vec2(3.1, 1.7)), noise(p * 2.1 + vec2(8.3, 2.8))) - 0.5);
}
float rockCoarse(vec2 w) { // the big forms - also what casts shadows
    float h = 0.185 * (noise(w * 1.7 + 11.0) - 0.5)
            + 0.080 * (noise(mat2(0.8, 0.6, -0.6, 0.8) * w * 3.6 + 4.0) - 0.5);
    // the panel curves away into the ceiling and the passage walls
    float wob = noise(w * 3.1 + 2.0) - 0.5;
    float ceil_ = smoothstep(0.34, 0.60, w.y + 0.22 * wob);
    float side = smoothstep(0.62, 0.98, abs(w.x) * 1.7778 * uRes.y / uRes.x + 0.30 * wob);
    h -= 0.11 * ceil_ * ceil_ + 0.10 * side * side;
    float n = noise(w * vec2(1.5, 4.2) + 5.0) * 2.0 - 1.0;
    float r = 1.0 - sqrt(n * n + 0.035);                               // rounded ledges
    return h + 0.026 * r * r * r;
}
float rockFine(vec2 w) {   // the grain: pits, knobs, hairline cracks
    float h = 0.012 * (noise(mat2(0.6, -0.8, 0.8, 0.6) * w * 8.0) - 0.5)
            + 0.0055 * (noise(w * 21.0) - 0.5)
            + 0.0024 * (noise(mat2(0.8, -0.6, 0.6, 0.8) * w * 47.0) - 0.5)
            + 0.0011 * (noise(w * 109.0) - 0.5);
    float c = abs(noise(w * vec2(2.4, 1.3) + 17.0) + 0.30 * noise(w * 11.0) - 0.66);
    float m = smoothstep(0.56, 0.74, noise(w * 1.1 + 31.0));
    return h - 0.0045 * m * (1.0 - smoothstep(0.0, 0.016, c));
}
float rockH(vec2 w) { return rockCoarse(w) + rockFine(w); }

vec3 rockColor(vec2 w) {
    vec3 c = vec3(0.57, 0.43, 0.29);                                   // limestone
    c = mix(c, vec3(0.84, 0.73, 0.56), smoothstep(0.46, 0.66, fbm(w * 2.2 + 2.0)));   // calcite
    c = mix(c, vec3(0.54, 0.24, 0.09), 0.90 * smoothstep(0.50, 0.72, fbm(w * 2.9 + 19.0))); // iron
    c = mix(c, vec3(0.20, 0.15, 0.12), 0.55 * smoothstep(0.62, 0.82, fbm(w * 4.6 + 7.0)));  // manganese
    // vertical water streaks
    c *= 1.0 - 0.22 * smoothstep(0.5, 0.82, noise(vec2(w.x * 22.0, w.y * 1.8)));
    c *= 0.90 + 0.20 * noise(vec2(w.x * 2.0, w.y * 17.0));             // bedding planes
    c *= 0.82 + 0.36 * noise(w * 75.0);                                // speckle
    return c;
}

// -----------------------------------------------------------------------------
// 5. ANIMALS
//  Each one is returned as a handful of distances in its own local frame, so the
//  painting code can treat every part differently:
//      body   : the washed-in silhouette, thighs included
//      dark   : charcoal details (mane, horns, eyes, tail...)
//      shin   : near lower legs      far : the two legs behind the body
//      haunch : near thighs          face: the bison's head, for a sooty wash
//      ghost  : faint echo of where the legs were a moment ago. Palaeolithic
//               painters drew extra legs like this; under a flickering flame
//               they read as motion.
// -----------------------------------------------------------------------------
struct Beast { float body; float dark; float ghost; float far; float haunch; float face; float shin; };

vec2 dirA(float a) { return vec2(sin(a), -cos(a)); }   // angle from "straight down"
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x + s * p.y, -s * p.x + c * p.y); }

// One leg. hind: three bones zig-zag (thigh, shank, cannon). g = gallop amount.
// ph = phase in cycles. L = bone lengths, R = thickness at hip/knee/ankle/foot.
void leg(vec2 p, vec2 hip, bool hind, float ph, float g, vec3 L, vec4 R, out float upper, out float lower) {
    float s = sin(TAU * ph), c = max(cos(TAU * ph), 0.0);   // c > 0 while swinging forward
    float a1, a2, a3;
    if (hind) {
        a1 = mix( 0.42,  0.18 + 0.78 * s, g);
        a2 = mix(-0.55, -0.80 + 0.74 * s - 0.55 * c, g);
        a3 = mix( 0.10, -0.12 + 0.76 * s - 0.55 * c, g);
    } else {
        a1 = mix( 0.06,  0.16 + 0.84 * s, g);
        a2 = mix(-0.02,  0.08 + 0.82 * s - 1.45 * c, g);
        a3 = mix( 0.42,  0.42 + 0.70 * s - 1.90 * c, g);
    }
    vec2 j1 = hip + dirA(a1) * L.x;
    vec2 j2 = j1 + dirA(a2) * L.y;
    vec2 j3 = j2 + dirA(a3) * L.z;
    upper = sdCone(p, hip, j1, R.x, R.y * 0.74);
    lower = smin(sdCone(p, j1, j2, R.y * 0.72, R.z), sdCone(p, j2, j3, R.z, R.w), 0.012);
}

// Where a species' legs attach, their bone lengths and thicknesses.
struct Rig { vec2 fore, hind; vec3 Lf, Lh; vec4 Rf, Rh; };

// Four legs for any quadruped, then (i = 4..7) their echo a moment behind.
// Near legs join the body wash; far legs are painted first, behind it.
void fourLegs(vec2 p, inout Beast b, float ph, float g, Rig rig) {
    float u, l;
    for (int i = 0; i < 8 + ZERO; i++) {
        int j = i & 3;
        bool echo = i > 3;
        bool hind = j >= 2;
        bool far  = (j == 1 || j == 3);
        if (echo && (far || g <= 0.05)) continue;
        vec2 at = hind ? rig.hind : rig.fore;
        if (far) at += vec2(hind ? 0.075 : -0.085, 0.012);
        float phase = ph + (hind ? 0.5 : 0.0) + (far ? 0.11 : 0.0) - (echo ? 0.13 : 0.0);
        leg(p, at, hind, phase, g, hind ? rig.Lh : rig.Lf, hind ? rig.Rh : rig.Rf, u, l);
        if (echo)     b.ghost = min(b.ghost, l);
        else if (far) b.far = min(b.far, min(l, u + 0.012));
        else { b.body = smin(b.body, u, 0.065); b.shin = min(b.shin, l); b.haunch = min(b.haunch, u); }
    }
}

Beast horse(vec2 p, float ph, float g, float alive) {
    Beast b = Beast(1e3, 1e3, 1e3, 1e3, 1e3, 1e3, 1e3);
    float nod = g * 0.16 * sin(TAU * ph + 0.9) + alive * 0.14;
    // trunk: full round belly and small head, as at Lascaux
    b.body = sdEllipse(p, vec2(-0.02, -0.015), vec2(0.34, 0.185));
    b.body = smin(b.body, sdCircle(p, vec2(-0.27, 0.035), 0.175), 0.07);
    b.body = smin(b.body, sdCircle(p, vec2( 0.23, 0.030), 0.162), 0.07);
    // neck + head swing about the shoulder
    vec2 nk = vec2(0.24, 0.07);
    vec2 q = nk + rot(p - nk, nod);
    float neck = sdCone(q, nk, vec2(0.47, 0.30), 0.135, 0.072);
    float head = sdCone(q, vec2(0.47, 0.325), vec2(0.66, 0.195), 0.078, 0.033);
    head = smin(head, sdCircle(q, vec2(0.665, 0.19), 0.037), 0.02);
    head = min(head, sdCone(q, vec2(0.455, 0.38), vec2(0.435, 0.485), 0.024, 0.003));
    head = min(head, sdCone(q, vec2(0.495, 0.38), vec2(0.510, 0.475), 0.020, 0.003));
    b.body = smin(b.body, smin(neck, head, 0.035), 0.055);
    // bristling mane: a stroke whose edge is chopped into hairs
    float hair = 0.022 * abs(sin((q.x - q.y * 0.7) * 95.0));
    b.dark = stroke(q, vec2(0.455, 0.415), vec2(0.25, 0.39), vec2(0.13, 0.17), 0.030, 0.044) + hair - 0.012;
    b.dark = min(b.dark, sdCircle(q, vec2(0.535, 0.325), 0.014));                 // eye
    b.dark = min(b.dark, sdCircle(q, vec2(0.672, 0.180), 0.012));                 // nostril
    // streaming tail
    float sw = g * sin(TAU * ph - 1.2) * 0.09;
    b.dark = min(b.dark, stroke(p, vec2(-0.40, 0.09), vec2(-0.62, 0.17 + sw),
                                mix(vec2(-0.66, -0.20), vec2(-0.80, 0.02), g) + vec2(0, sw), 0.018, 0.052)
                         + 0.012 * noise(p * 60.0) - 0.006);
    return b;
}

Beast bison(vec2 p, float ph, float g, float alive) {
    Beast b = Beast(1e3, 1e3, 1e3, 1e3, 1e3, 1e3, 1e3);
    b.body = sdCircle(p, vec2(0.085, 0.11), 0.265);                               // the hump
    b.body = smin(b.body, sdEllipse(p, vec2(-0.10, -0.01), vec2(0.35, 0.19)), 0.09);
    b.body = smin(b.body, sdCircle(p, vec2(-0.355, -0.005), 0.145), 0.07);
    b.body = smin(b.body, sdCircle(p, vec2(0.21, -0.02), 0.215), 0.07);
    float nod = -g * 0.11 * (0.6 + sin(TAU * ph + 0.7)) + alive * 0.13;
    vec2 nk = vec2(0.28, 0.04);
    vec2 q = nk + rot(p - nk, nod);
    float head = sdCone(q, vec2(0.34, 0.055), vec2(0.535, -0.175), 0.165, 0.062);
    b.body = smin(b.body, head, 0.05);
    b.face = head;
    // beard, brow tuft, horns, eye
    float hair = 0.030 * noise(q * vec2(75.0, 28.0));
    b.dark = sdCone(q, vec2(0.425, -0.11), vec2(0.385, -0.295), 0.075, 0.006) + hair - 0.014;
    b.dark = min(b.dark, stroke(q, vec2(0.430, 0.130), vec2(0.615, 0.150), vec2(0.560, 0.335), 0.034, 0.002));
    b.dark = min(b.dark, stroke(q, vec2(0.385, 0.155), vec2(0.500, 0.235), vec2(0.435, 0.355), 0.023, 0.002));
    b.dark = min(b.dark, sdCircle(q, vec2(0.455, -0.005), 0.018));
    b.dark = min(b.dark, sdCircle(q, vec2(0.548, -0.170), 0.016));
    // shaggy mane along the hump
    b.dark = min(b.dark, stroke(p, vec2(0.385, 0.175), vec2(0.14, 0.455), vec2(-0.20, 0.155), 0.050, 0.018)
                         + 0.038 * noise(p * vec2(55.0, 30.0)) - 0.016);
    // tail flies up when charging
    vec2 tip = mix(vec2(-0.555, -0.20), vec2(-0.62, 0.27), g) + g * vec2(0.03 * sin(TAU * ph), 0.0);
    b.dark = min(b.dark, stroke(p, vec2(-0.47, 0.04), mix(vec2(-0.57, 0.0), vec2(-0.69, 0.06), g), tip, 0.019, 0.011));
    b.dark = min(b.dark, sdCone(p, tip, tip + mix(vec2(0.0, -0.07), vec2(0.06, 0.04), g), 0.028, 0.004));
    return b;
}

Beast stag(vec2 p, float ph, float g, float alive) {
    Beast b = Beast(1e3, 1e3, 1e3, 1e3, 1e3, 1e3, 1e3);
    b.body = sdEllipse(p, vec2(-0.02, 0.0), vec2(0.28, 0.125));
    b.body = smin(b.body, sdCircle(p, vec2(0.18, 0.015), 0.128), 0.06);
    b.body = smin(b.body, sdCircle(p, vec2(-0.23, 0.030), 0.118), 0.06);
    float nod = g * 0.12 * sin(TAU * ph + 0.9) + alive * 0.2;
    vec2 nk = vec2(0.20, 0.05);
    vec2 q = nk + rot(p - nk, nod);
    float head = sdCone(q, nk, vec2(0.385, 0.325), 0.095, 0.042);
    head = smin(head, sdCone(q, vec2(0.385, 0.34), vec2(0.535, 0.285), 0.055, 0.020), 0.03);
    head = min(head, sdCone(q, vec2(0.37, 0.37), vec2(0.285, 0.43), 0.022, 0.003));
    b.body = smin(b.body, head, 0.045);
    // antlers: two beams and a fistful of tines, each row = start, bend, tip
    const vec2 AT[21] = vec2[21](
        vec2(0.385,0.375), vec2(0.19,0.55), vec2(0.30,0.83),   vec2(0.33,0.445), vec2(0.45,0.49), vec2(0.50,0.60),
        vec2(0.262,0.570), vec2(0.36,0.62), vec2(0.40,0.73),   vec2(0.250,0.660), vec2(0.15,0.69), vec2(0.11,0.80),
        vec2(0.410,0.385), vec2(0.60,0.50), vec2(0.66,0.73),   vec2(0.490,0.440), vec2(0.59,0.43), vec2(0.71,0.50),
        vec2(0.590,0.545), vec2(0.56,0.63), vec2(0.55,0.70));
    float a = 1e3;
    for (int i = 0; i < 7 + ZERO; i++) {
        float r0 = i == 0 ? 0.019 : i == 4 ? 0.015 : 0.010;
        a = min(a, stroke(q, AT[i * 3], AT[i * 3 + 1], AT[i * 3 + 2], r0, i == 0 ? 0.006 : 0.003));
    }
    b.dark = min(a, sdCircle(q, vec2(0.425, 0.342), 0.012));
    b.dark = min(b.dark, sdCone(p, vec2(-0.33, 0.08), vec2(-0.42, 0.14), 0.035, 0.006));
    return b;
}

// Put one animal on the wall. kind: 0 horse, 1 bison, 2 stag.
// home: where it is painted. laps: whole screen-widths it runs per cycle.
// unseen: not painted at rest - only the roaring fire brings it out of the rock.
void drawBeast(inout vec3 alb, vec2 pw, int kind, vec2 home, float size,
               int laps, float delay, float stride, bool unseen, float grain) {
    float k; float tc = cycleTime(uTime, k);
    float ta = tc - delay;                             // each starts a beat apart
    float g = gaitAt(ta);
    float dist = runDist(ta);
    float asp = uRes.x / uRes.y;
    home.x *= asp / 1.7778;
    float L = asp + 0.74;                              // wrap length (off-screen margin)
    float x = home.x + dist / RUN * float(laps) * L;
    x = mod(x + 0.5 * L, L) - 0.5 * L;
    float ph = dist * stride + delay;
    float y = home.y + 0.035 * sin(TAU * dist / RUN * float(laps)) * g
                     + size * 0.045 * g * sin(TAU * ph + 2.2);
    vec2 p = (pw - vec2(x, y)) / size;
    float show = unseen ? smoothstep(0.05, 0.75, g) : 1.0;
    if (show <= 0.0 || p.x < -0.95 || p.x > 0.95 || p.y < -0.65 || p.y > 0.95) return;
    vec3 before = alb;
    p = rot(p, -0.085 * g * cos(TAU * ph));                         // rocking gallop
    // "stirring": the first twitch of the head before it runs
    float alive = smoothstep(-0.2, 0.8, ta) * (1.0 - smoothstep(1.2, 3.0, ta)) * step(WAKE, uTime);

    Beast b;
    Rig rig;
    if (kind == 0) {
        b = horse(p, ph, g, alive);
        rig = Rig(vec2(0.232, -0.108), vec2(-0.282, -0.068), vec3(0.165, 0.150, 0.055), vec3(0.160, 0.150, 0.125),
                  vec4(0.066, 0.038, 0.024, 0.033), vec4(0.105, 0.050, 0.025, 0.031));
    } else if (kind == 1) {
        b = bison(p, ph, g, alive);
        rig = Rig(vec2(0.215, -0.155), vec2(-0.318, -0.092), vec3(0.130, 0.125, 0.040), vec3(0.135, 0.125, 0.095),
                  vec4(0.092, 0.041, 0.023, 0.030), vec4(0.108, 0.047, 0.023, 0.030));
    } else {
        b = stag(p, ph, g, alive);
        rig = Rig(vec2(0.192, -0.072), vec2(-0.232, -0.036), vec3(0.175, 0.175, 0.045), vec3(0.170, 0.170, 0.135),
                  vec4(0.052, 0.027, 0.016, 0.022), vec4(0.084, 0.036, 0.018, 0.022));
    }
    float trunk = b.body * size;                       // the silhouette before it has legs
    fourLegs(p, b, ph, g, rig);

    float body = b.body * size, dark = b.dark * size, ghost = b.ghost * size;
    float farLeg = b.far * size, haunch = b.haunch * size, face = b.face * size, shin = b.shin * size;
    float aa = 1.2 / uRes.y;
    float jitter = (grain - 0.5) * 0.007;              // ragged pigment edges
    float mottle = noise(pw * 34.0 + vec2(float(kind) * 7.0, size * 90.0));
    float wash = fbm(p * 5.0 + size * 40.0);

    // wash colour: dark along the spine, pale at the belly
    vec3 cBack, cBelly; vec3 coal = vec3(0.040, 0.025, 0.018);
    if (kind == 0) { cBack = vec3(0.42, 0.155, 0.028); cBelly = vec3(0.74, 0.42, 0.085); }
    else if (kind == 1) {
        cBack = vec3(0.36, 0.052, 0.020); cBelly = vec3(0.55, 0.13, 0.030);
        cBack = mix(cBack, vec3(0.075, 0.033, 0.022), smoothstep(-0.02, 0.34, p.x));  // sooty forequarters
    } else { cBack = vec3(0.34, 0.072, 0.022); cBelly = vec3(0.58, 0.21, 0.050); }
    vec3 pig = mix(cBelly, cBack, smoothstep(-0.16, 0.12, p.y + (wash - 0.5) * 0.35));
    pig = mix(pig, coal, 0.35 * smoothstep(0.55, 0.8, wash));
    pig *= mix(0.60, 1.07, smoothstep(0.0, 0.075 * size, -body));                 // round, not flat
    if (kind == 1) {
        float shag = smoothstep(0.50, 0.78, noise(vec2(p.x * 62.0 + p.y * 30.0, p.y * 17.0)));
        pig = mix(pig, coal, 0.62 * shag * smoothstep(-0.12, 0.22, p.x + p.y * 0.6));
        pig *= 1.0 - 0.30 * (1.0 - smoothstep(0.004, 0.022, abs(p.y + 0.085 + 0.05 * sin(p.x * 9.0))))
                          * (1.0 - smoothstep(0.05, 0.25, abs(p.x + 0.06)));               // belly line
    }

    pig *= 1.0 - 0.24 * (1.0 - smoothstep(-0.012 * size, 0.004 * size, haunch));   // thigh, shoulder
    pig = mix(pig, vec3(0.085, 0.030, 0.018), 0.62 * (1.0 - smoothstep(-0.11 * size, 0.015 * size, face)));

    float below = smoothstep(-0.025 * size, 0.030 * size, trunk);        // thighs darken into legs
    pig = mix(pig, coal, 0.90 * below);

    float thin = clamp(0.72 + 0.55 * wash, 0.0, 0.97) * (0.86 + 0.28 * mottle);
    alb = mix(alb, alb * vec3(0.55, 0.42, 0.35), 0.35 * exp(-max(body, 0.0) / 0.012));  // smudged halo
    alb = mix(alb, coal * 1.7, (1.0 - smoothstep(-aa, aa, farLeg + jitter)) * (0.76 + 0.2 * grain));
    alb = mix(alb, pig, (1.0 - smoothstep(-aa, aa, body + jitter)) * min(thin, 1.0));
    // echo legs
    alb = mix(alb, coal, (1.0 - smoothstep(-aa, aa, ghost + jitter * 2.0)) * 0.36 * g);
    // charcoal contour, pressed harder along the top, breaking up in places
    float w = size * (0.0075 + 0.0085 * smoothstep(-0.1, 0.25, p.y)) * (0.35 + 1.3 * noise(pw * 19.0));
    float line = 1.0 - smoothstep(w - aa, w + aa, abs(body + jitter * 0.6));
    alb = mix(alb, coal, line * (0.70 + 0.3 * grain));
    // near shins, drawn over the contour so that each leg runs on unbroken
    alb = mix(alb, coal, (1.0 - smoothstep(-aa, aa, shin + jitter)) * (0.86 + 0.12 * grain)
                         * smoothstep(-0.045 * size, 0.0, trunk));
    alb = mix(alb, coal, (1.0 - smoothstep(-aa, aa, dark + jitter)) * (0.86 + 0.12 * grain));
    alb = mix(before, alb, show);
}

// The herd, in painting order (later ones overlap earlier ones).
//   HOME: x, y where it is painted, size, kind      (0 horse, 1 bison, 2 stag)
//   GAIT: screen-widths run per cycle, start delay, strides per second,
//         1 = not painted at rest: only the roaring fire brings it out
const int HERD = 12;
const vec4 HOME[12] = vec4[12](
    vec4( 1.040,  0.150, 0.270, 0), vec4(-1.150,  0.030, 0.330, 1), vec4( 0.990, -0.215, 0.225, 2),
    vec4(-1.060, -0.235, 0.215, 0), vec4( 1.270,  0.320, 0.185, 0),
    vec4(-0.690, -0.215, 0.235, 2), vec4( 0.365,  0.285, 0.205, 0), vec4(-0.135,  0.245, 0.265, 0),
    vec4(-0.265, -0.140, 0.165, 0), vec4( 0.640, -0.230, 0.230, 1), vec4( 0.165, -0.035, 0.500, 1),
    vec4(-0.475,  0.055, 0.350, 0));
const vec4 GAIT[12] = vec4[12](
    vec4(3, 0.70, 1.65, 1), vec4(3, 0.40, 1.45, 1), vec4(3, 1.10, 1.85, 1),
    vec4(3, 0.90, 2.00, 1), vec4(3, 1.20, 2.05, 1),
    vec4(3, 0.90, 1.75, 0), vec4(3, 0.45, 1.90, 0), vec4(3, 0.25, 1.75, 0),
    vec4(3, 0.20, 2.15, 0), vec4(3, 0.85, 1.65, 0), vec4(3, 0.55, 1.30, 0),
    vec4(3, 0.00, 1.55, 0));

// -----------------------------------------------------------------------------
// 6. HANDS
// -----------------------------------------------------------------------------
// A left hand, palm to the wall, fingers up. Units: about 2 tall.
float sdHand(vec2 p, float arm, float lean) {
    float d = sdCone(p, vec2(0.0, -0.22), vec2(0.04, 0.16), 0.34, 0.40);                  // palm
    d = smin(d, sdCone(p, vec2(-0.25, 0.25), vec2(-0.40, 1.00), 0.135, 0.100), 0.07);     // index
    d = smin(d, sdCone(p, vec2(-0.01, 0.30), vec2(-0.04, 1.14), 0.140, 0.105), 0.07);     // middle
    d = smin(d, sdCone(p, vec2( 0.21, 0.28), vec2( 0.31, 1.03), 0.132, 0.098), 0.07);     // ring
    d = smin(d, sdCone(p, vec2( 0.37, 0.14), vec2( 0.62, 0.76), 0.118, 0.085), 0.07);     // little
    d = smin(d, sdCone(p, vec2(-0.20,-0.28), vec2(-0.82, 0.25), 0.190, 0.108), 0.10);     // thumb
    vec2 mid = vec2(0.05 + 0.30 * lean, -0.30 - min(arm, 2.2));                           // wrist
    d = smin(d, sdCone(p, vec2(0.01, -0.30), mid, 0.31, 0.33 + 0.09 * min(arm, 2.2)), 0.14);
    if (arm > 2.2)                                                                        // forearm
        d = smin(d, sdCone(p, mid, vec2(0.30 + 3.6 * lean, -arm), 0.54, 1.45), 0.30);
    return d;
}
// Blown pigment: a soft mist plus individual spatters, never inside the hand.
float spray(vec2 p, float d) {
    float mist = 1.25 * exp(-max(d, 0.0) * 1.55) * exp(-0.10 * dot(p - vec2(0, 0.25), p - vec2(0, 0.25)));
    float blot = 0.55 + 0.9 * noise(p * 2.7 + 5.0);
    float v = mist * blot * (0.70 + 0.5 * noise(p * 14.0));
    for (int i = 0; i < 2; i++) {
        float sc = i == 0 ? 11.0 : 23.0;
        vec2 c = floor(p * sc), f = fract(p * sc);
        vec2 o = 0.2 + 0.6 * hash22(c + float(i) * 57.0);
        float r = 0.12 + 0.26 * hash21(c + 13.0);
        float on = step(hash21(c + 71.0), mist * 1.6);
        v = max(v, on * (1.0 - smoothstep(r * 0.6, r, length(f - o))) * 0.92);
    }
    return clamp(v, 0.0, 1.0) * smoothstep(-0.01, 0.035, d);
}

// A finished (or half-finished) stencil painted on the wall.
void stencil(inout vec3 alb, vec2 pw, vec2 at, float size, float tilt, bool mirror,
             vec3 pig, float amount, float grain) {
    if (amount <= 0.0) return;
    vec2 p = rot(pw - at, tilt) / size;
    if (abs(p.x) > 3.0 || p.y > 3.4 || p.y < -2.8) return;
    if (mirror) p.x = -p.x;
    float d = sdHand(p, 0.75, 0.0) + (noise(p * 9.0) - 0.5) * 0.07;
    float v = spray(p, d) * amount * (0.8 + 0.4 * grain);
    alb = mix(alb, pig, clamp(v * 1.05, 0.0, 0.93));
    // the clean rock inside reads paler than its surroundings
    alb *= 1.0 + 0.04 * amount * (1.0 - smoothstep(-0.05, 0.03, d));
}

// The living hand in front of the wall: warm skin, modelled by the flame.
void liveHand(inout vec3 col, vec2 p, vec2 at, float size, float tilt, float present, vec2 torch, float fire) {
    if (present <= 0.001) return;
    float lift = 1.0 - present;
    vec2 q = rot(p - at - vec2(0.05, -0.55) * lift * lift, tilt) / (size * (1.0 + 0.22 * lift));
    if (abs(q.x) > 8.0 || q.y > 2.6) return;
    float lean = at.x > 0.0 ? 1.0 : -1.0;
    // the hand's shape here, two neighbours (for its normal) and its shadow
    const float e = 0.04;
    vec2 away = normalize(at - torch + 1e-4) * (0.14 + 0.9 * lift);
    float d = 0.0, dx = 0.0, dy = 0.0, sh = 0.0;
    for (int i = 0; i < 4 + ZERO; i++) {
        vec2 o = i == 1 ? vec2(e, 0) : i == 2 ? vec2(0, e) : i == 3 ? -away : vec2(0);
        float v = sdHand(q + o, 9.0, lean);
        if (i == 0) d = v; else if (i == 1) dx = v; else if (i == 2) dy = v; else sh = v;
    }
    col *= 1.0 - 0.55 * present * (1.0 - smoothstep(-0.1, 0.25 + lift, sh));
    float aa = 1.5 / (uRes.y * size);
    float m = (1.0 - smoothstep(-aa, aa, d)) * smoothstep(0.0, 0.35, present);
    if (m <= 0.0) return;
    // inflate the silhouette into a rounded surface and light its edge
    vec2 gr = normalize(vec2(dx - d, dy - d) + 1e-5);
    float z = sqrt(clamp(-d / 0.30, 0.0, 1.0));
    vec3 n = normalize(vec3(gr * (1.0 - z), z + 0.15));
    vec3 l = normalize(vec3(torch - p, 0.10));
    float dif = max(dot(n, l), 0.0);
    float rim = pow(max(1.0 - n.z, 0.0), 2.5) * max(dot(normalize(n.xy + 1e-5), normalize(l.xy + 1e-5)), 0.0);
    vec3 skin = vec3(0.20, 0.075, 0.035) * (0.85 + 0.3 * noise(q * 8.0));
    vec3 c = skin * (0.05 + 0.62 * dif) * fire * vec3(1.25, 0.82, 0.55) + vec3(1.5, 0.52, 0.11) * rim * fire;
    // a sleeve of hide, ragged at the cuff
    float cuff = 1.0 - smoothstep(-4.6, -4.3, q.y + 0.9 * (noise(q * vec2(5.0, 1.2)) - 0.5) + 0.3 * q.x * lean);
    vec3 fur = vec3(0.050, 0.022, 0.010) * (0.4 + 1.5 * noise(q * vec2(11.0, 3.5))) * fire * (0.3 + dif)
               + vec3(0.9, 0.34, 0.07) * rim * fire * noise(q * 14.0);
    col = mix(col, mix(c, fur, cuff), m);
}

// -----------------------------------------------------------------------------
// 7. FIRE
// -----------------------------------------------------------------------------
vec3 torchAndFlame(vec3 col, vec2 p, vec2 F, vec2 vel, float fire) {
    float t = uTime;
    // --- the stick, held from below
    vec2 foot = F + vec2(0.085, -0.62);
    float stick = sdCone(p, F + vec2(0.0, -0.012), foot, 0.016, 0.022) + (noise(p * vec2(90, 18)) - 0.5) * 0.006;
    float wrap  = sdCone(p, F + vec2(0.000, -0.004), F + vec2(0.008, -0.064), 0.028, 0.020)
                  + (noise(p * 70.0) - 0.5) * 0.008;
    float aa = 1.3 / uRes.y;
    float glowDown = exp(-max(F.y - p.y, 0.0) * 9.0);
    vec3 wood = vec3(0.030, 0.014, 0.007) * (0.6 + noise(p * vec2(160, 26)))
                + vec3(0.50, 0.14, 0.02) * glowDown * 0.45 * min(fire, 1.0);
    col = mix(col, wood, (1.0 - smoothstep(-aa, aa, stick)) * (1.0 - smoothstep(0.22, 0.44, F.y - p.y)));
    float coals = smoothstep(0.52, 0.80, noise(p * 120.0 + vec2(0, t * 2.0)));
    vec3 resin = vec3(0.035, 0.012, 0.006) + vec3(1.3, 0.34, 0.02) * coals * min(fire, 1.0) * glowDown;
    col = mix(col, resin, 1.0 - smoothstep(-aa, aa, wrap));

    if (fire <= 0.0) return col;
    // --- flame: a teardrop torn by upward-scrolling noise, bent by movement
    vec2 q = p - F - vec2(0.0, -0.006);
    float H = 0.170 * (0.55 + 0.45 * fire) * (0.9 + 0.2 * noise(vec2(t * 5.0, 1.0))) * smoothstep(0.0, 0.5, fire);
    float y = q.y / max(H, 1e-3);
    q.x += clamp(vel.x, -2.0, 2.0) * 0.045 * y * y;
    float n1 = noise(vec2(q.x * 30.0, q.y * 17.0 - t * 6.0));
    float n2 = noise(vec2(q.x * 62.0 + 9.0, q.y * 40.0 - t * 11.0));
    q.x += (n1 - 0.5) * 0.050 * clamp(y, 0.0, 1.5) + (n2 - 0.5) * 0.020 * clamp(y, 0.0, 1.5);
    float yy = y + (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.3;
    float w = 0.043 * sqrt(clamp(y + 0.12, 0.0, 1.0)) * clamp(1.25 - yy, 0.0, 1.0) * 1.25;
    float f = clamp(1.0 - abs(q.x) / max(w, 1e-4), 0.0, 1.0) * smoothstep(-0.14, 0.08, y) * (1.0 - smoothstep(0.65, 1.25, yy));
    vec3 fc = mix(vec3(0.85, 0.09, 0.0), vec3(1.6, 0.55, 0.04), smoothstep(0.05, 0.45, f));
    fc = mix(fc, vec3(2.6, 1.9, 0.85), smoothstep(0.45, 0.9, f) * (1.0 - smoothstep(0.1, 0.75, y)));
    col = mix(col, fc, smoothstep(0.0, 0.35, f));
    col += fc * f * 0.25;
    vec2 gq = p - F - vec2(0.0, 0.035);
    col += vec3(1.0, 0.36, 0.06) * fire * (0.20 * exp(-dot(gq, gq) * 260.0) + 0.050 * exp(-length(gq) * 9.0));

    // --- embers
    bool nearFire = abs(p.x - F.x) < 0.30 && p.y > F.y - 0.02 && p.y < F.y + 0.75;
    for (int i = 0; i < 46 + ZERO && nearFire; i++) {
        float fi = float(i);
        vec2 h = hash22(vec2(fi, 3.0));
        float rate = 0.30 + 0.45 * h.x;
        float cyc = t * rate + h.y * 7.0;
        float life = fract(cyc);
        vec2 r = hash22(vec2(fi, floor(cyc)));
        vec2 e = F + vec2((r.x - 0.5) * 0.04, 0.045)
                 + vec2((r.x - 0.5) * 0.24 * life + 0.028 * sin(life * 9.0 + r.y * TAU) - vel.x * 0.05 * life,
                        life * (0.20 + 0.42 * r.y));
        vec2 dlt = (p - e) * vec2(1.0, 0.62);                       // streaked upward
        float sz = 0.0026 * (1.0 - life) * (0.4 + r.y);
        float on = step(h.x, 0.30 + 0.6 * clamp(fire - 0.6, 0.0, 0.6));
        col += vec3(1.8, 0.62, 0.10) * on * (1.0 - life) * sz * sz / (dot(dlt, dlt) + sz * sz * 0.35)
               * (1.0 - smoothstep(0.0, 0.03, length(dlt) - 0.02)) * min(fire, 1.2);
    }
    return col;
}
// The two flint strikes that start everything.
vec3 flint(vec2 p, vec2 F) {
    vec3 c = vec3(0.0);
    for (int s = 0; s < 2; s++) {
        float a = uTime - (s == 0 ? 0.55 : 1.30);
        if (a < 0.0 || a > 0.7) continue;
        float fade = exp(-a * 9.0);
        c += vec3(1.0, 0.75, 0.45) * fade * (0.9 * exp(-length(p - F) * 16.0));
        for (int i = 0; i < 40 + ZERO; i++) {
            vec2 r = hash22(vec2(float(i), float(s) * 9.0 + 1.0));
            float ang = r.x * TAU;
            vec2 v = vec2(cos(ang), sin(ang) * 0.7 + 0.35) * (0.12 + 0.5 * r.y);
            vec2 at = F + v * a * (2.0 - a) - vec2(0.0, 0.55 * a * a);
            vec2 tail = at - v * 0.035;
            float d = sdCone(p, tail, at, 0.0002, 0.0016);
            c += vec3(2.2, 1.4, 0.6) * exp(-max(d, 0.0) * 900.0) * exp(-a * 5.5);
        }
    }
    return c;
}

// -----------------------------------------------------------------------------
// 8. MAIN
// -----------------------------------------------------------------------------
float mem(int i) { return texelFetch(uPrev, ivec2(i, 0), 0).a; }

void main() {
    vec2 frag = gl_FragCoord.xy;
    vec2 p = (frag - 0.5 * uRes) / uRes.y;
    float t = uTime;
    bool first = uFrame == 0;

    // ---- memory: read last frame's torch, hand, ... --------------------------
    // 0,1 torch xy   2,3 torch velocity   4 time   5,6 last pointer   7 idle
    // 8,9 hand xy    10 hand presence     11 hold time               12 was down
    vec2  torch = vec2(mem(0), mem(1));
    vec2  vel   = vec2(mem(2), mem(3));
    float dt    = first ? 0.016 : clamp(t - mem(4), 0.0, 0.1);
    vec2  lastP = vec2(mem(5), mem(6));
    float idle  = mem(7);
    vec2  hand  = vec2(mem(8), mem(9));
    float press = mem(10);
    float held  = mem(11);
    float wasDown = mem(12);
    if (first) { torch = autoTorch(t); vel = vec2(0); idle = 99.0; hand = vec2(0); press = 0.0; held = 0.0; wasDown = 0.0; lastP = vec2(-9); }

    // ---- fire state ----------------------------------------------------------
    float base = fireStrength(t);
    float flick = 1.0 + 0.16 * (noise(vec2(t * 7.3, 0.5)) - 0.5) + 0.08 * (noise(vec2(t * 17.0, 4.5)) - 0.5)
                      + 0.20 * (noise(vec2(t * 2.1, 8.5)) - 0.5);
    float fire = base * flick;

    // ---- rock geometry at this pixel ------------------------------------------
    vec2 w = warp(p);
    float hc = rockCoarse(w);
    float h = hc + rockFine(w);
    float e = 1.4 / uRes.y;
    vec2 grad = vec2(rockH(warp(p + vec2(e, 0))) - h, rockH(warp(p + vec2(0, e))) - h) / e;
    vec3 n = normalize(vec3(-grad * 1.05, 1.0));

    // ---- albedo: rock, then everything ever painted on it ---------------------
    float grain = noise(p * 330.0) * 0.6 + noise(p * 140.0) * 0.4;
    vec3 alb = rockColor(w);
    vec2 pw = p + clamp(grad, -0.6, 0.6) * 0.013;       // paint hugs the relief

    float k; float tc = cycleTime(t, k);
    float ax = uRes.x / uRes.y / 1.7778;
    vec3 red = vec3(0.40, 0.050, 0.018), black = vec3(0.05, 0.028, 0.02), umber = vec3(0.30, 0.10, 0.025);

    // hands on the wall: 0..2 left long ago, 3..7 the painter's (one per cycle,
    // the newest still being blown)
    for (int i = 0; i < 8 + ZERO; i++) {
        vec2 at; float size, tilt, amt; bool mirror; vec3 pig;
        if (i == 0)      { at = vec2(-0.775 * ax, 0.045); size = 0.050; tilt =  0.35; mirror = true;  pig = red;   amt = 0.75; }
        else if (i == 1) { at = vec2( 0.790 * ax,-0.020); size = 0.047; tilt = -0.28; mirror = false; pig = umber; amt = 0.75; }
        else if (i == 2) { at = vec2( 0.095 * ax, 0.385); size = 0.040; tilt =  0.10; mirror = false; pig = black; amt = 0.50; }
        else {
            float kk = k - float(i - 3);
            if (kk < 0.0 || t < WAKE) continue;
            at = handSpot(kk); size = 0.090;
            mirror = int(mod(kk, 2.0)) == 1;
            tilt = mirror ? 0.25 : -0.22;
            pig = int(mod(kk, 3.0)) == 2 ? black : red;
            amt = i == 3 ? 0.36 * smoothstep(35.3, 36.4, tc) + 0.32 * smoothstep(37.6, 38.6, tc)
                           + 0.32 * smoothstep(39.9, 40.9, tc)
                         : 1.0 - 0.14 * (float(i - 4) + smoothstep(0.0, 6.0, tc));   // weathering, gently
            if (i == 7) amt *= 1.0 - smoothstep(6.0, 30.0, tc);    // its spot is needed next
        }
        stencil(alb, pw, at, size, tilt, mirror, pig, amt, grain);
    }
    // a row of red dots and a barred sign: the marks nobody can read any more
    for (int i = 0; i < 7; i++) {
        vec2 c = vec2((0.47 + 0.034 * float(i)) * ax, 0.405 - 0.004 * float(i) * float(i) * 0.4);
        float d = length(pw - c) - 0.0085 + (grain - 0.5) * 0.006;
        alb = mix(alb, red, (1.0 - smoothstep(-0.002, 0.002, d)) * 0.85);
    }
    {
        vec2 q = rot(pw - vec2(-0.50 * ax, 0.375), 0.12);
        float d = 1e3;
        for (int i = 0; i < 4; i++) d = min(d, sdCone(q, vec2(-0.045 + 0.03 * float(i), -0.035), vec2(-0.040 + 0.03 * float(i), 0.030), 0.0045, 0.003));
        d = min(d, sdCone(q, vec2(-0.065, -0.008), vec2(0.065, 0.006), 0.004, 0.004));
        alb = mix(alb, red, (1.0 - smoothstep(-0.002, 0.002, d + (grain - 0.5) * 0.006)) * 0.8);
    }

    // the herd
    for (int i = 0; i < HERD + ZERO; i++) {
        vec4 m = HOME[i], q = GAIT[i];
        drawBeast(alb, pw, int(m.w), m.xy, m.z, int(q.x), q.y, q.z, q.w > 0.5, grain);
    }

    // ---- your own ochre (kept in alpha from frame to frame) -------------------
    float pig = first ? 0.0 : texelFetch(uPrev, ivec2(frag), 0).a;
    if (frag.y < 1.0 && frag.x < 16.0) pig = 0.0;
    const float HS = 0.084;                              // your hand's size
    if (press > 0.85 && wasDown > 0.5) {
        vec2 q = rot(p - hand, -0.18) / HS;
        if (abs(q.x) < 3.2 && q.y < 3.4 && q.y > -3.0) {
            float d = sdHand(q, 0.75, 0.0) + (noise(q * 9.0) - 0.5) * 0.07;
            float puff = 0.55 + 0.45 * sin(held * 7.0);
            float target = min(1.0, spray(q, d) * 1.25);
            // grains arrive at random, so the stencil builds like real spatter
            float arrive = step(0.45, noise(q * 12.0 + floor(t * 30.0) * vec2(3.7, 9.1)));
            float amount = min(1.0, 0.25 + held * 0.55);
            pig = max(pig, min(target * amount, pig + target * dt * 1.8 * puff * (0.3 + 2.2 * arrive)));
        }
    }
    alb = mix(alb, red, clamp(pig * (0.82 + 0.36 * grain), 0.0, 0.94));

    // ---- light ------------------------------------------------------------------
    vec2 lxy = torch + vec2(0.0, 0.05)
             + 0.011 * vec2(noise(vec2(t * 8.0, 2.0)) - 0.5, noise(vec2(t * 6.0, 7.0)) - 0.5) * 2.0;
    vec3 S = vec3(p, h);
    vec3 Lp = vec3(lxy, 0.200);
    vec3 ld = Lp - S;
    float dist = length(ld);
    ld /= dist;

    // shadow: walk towards the flame and see whether the rock gets in the way
    float shade = 1.0;
    float jit = hash21(frag);
    vec2 bend = w - p;                        // the warp barely changes along the ray
    for (int i = 0; i < 14 + ZERO; i++) {
        float s = (float(i) + jit) / 14.0;
        s = s * s * 0.75 + 0.012;
        vec3 m = mix(vec3(p, hc), Lp, s);
        float over = m.z - rockCoarse(m.xy + bend);
        shade = min(shade, clamp(0.55 + over / (s * dist * 0.14 + 0.002), 0.0, 1.0));
        if (shade <= 0.0) break;
    }
    float dif = max(dot(n, ld), 0.0);
    // the pool of light widens as the fire grows
    float reach = 0.31 + 0.34 * clamp(fire, 0.0, 1.35);
    float fall = 1.0 / pow(1.0 + dot((p - lxy) / reach, (p - lxy) / reach), 1.45);
    float ao = clamp(1.0 + (h - hc) * 34.0, 0.55, 1.12);
    vec3 lamp = mix(vec3(1.0, 0.42, 0.13), vec3(1.0, 0.66, 0.36), fall);   // redder at the edges
    vec3 lit = alb * lamp * (0.12 + 0.88 * dif) * (0.34 + 0.66 * shade) * fall * min(fire, 1.45) * 2.35
             * (1.0 - 0.30 * exp(-dot(p - lxy, p - lxy) * 14.0));       // tame the hot spot
    lit += alb * ao * (vec3(0.012, 0.024, 0.058) * smoothstep(0.3, 3.0, t)         // cold cave air
                       + vec3(0.075, 0.030, 0.010) * min(fire, 1.2) * fall);     // warm bounce
    // wet calcite glints
    float wet = smoothstep(0.55, 0.8, noise(w * 3.0 + 40.0));
    vec3 hv = normalize(ld + vec3(0, 0, 1));
    lit += lamp * pow(max(dot(n, hv), 0.0), 90.0) * wet * shade * fall * fire * 0.13;
    vec3 col = lit * ao;

    // ---- hands in front of the wall ------------------------------------------
    for (int who = 0; who < 2 + ZERO; who++) {       // 0: the painter, 1: you
        float pres = press;
        vec2 at = hand; float tilt = -0.18;
        if (who == 0) {
            pres = smoothstep(32.6, 34.8, tc) * (1.0 - smoothstep(41.6, 43.6, tc));
            if (t < WAKE) pres = 0.0;
            at = handSpot(k);
            tilt = int(mod(k, 2.0)) == 0 ? -0.22 : 0.25;
        }
        liveHand(col, p, at, who == 0 ? 0.090 : HS, tilt, pres, torch, min(fire, 1.0) * 1.1);
    }
    // puffs of blown ochre hanging in the air
    for (int who = 0; who < 2; who++) {
        float a; vec2 at;
        if (who == 0) {
            a = 0.0;
            for (int i = 0; i < 3; i++) {
                float s = tc - (35.3 + 2.3 * float(i));
                a += smoothstep(0.0, 0.2, s) * (1.0 - smoothstep(0.6, 1.6, s));
            }
            if (t < WAKE) a = 0.0;
            at = handSpot(k);
        } else { a = press * wasDown * (0.5 + 0.4 * sin(held * 7.0)); at = hand; }
        if (a > 0.01) {
            vec2 d = p - at - vec2(0.0, 0.02);
            float cloud = exp(-dot(d, d) / 0.014) * smoothstep(0.42, 0.9, fbm(d * 26.0 + vec2(t * 1.7, -t)));
            col = mix(col, vec3(0.55, 0.11, 0.03) * (0.3 + 0.8 * fire * fall), clamp(cloud * a * 0.9, 0.0, 0.75));
        }
    }

    // ---- fire ------------------------------------------------------------------
    col = torchAndFlame(col, p, torch, vel, fire);
    col += flint(p, torch + vec2(0.0, 0.01));
    // dust turning in the warm air
    for (int i = 0; i < 2; i++) {
        float sc = i == 0 ? 17.0 : 29.0;
        vec2 q = p * sc + vec2(t * (0.11 + 0.07 * float(i)), -t * 0.21) + float(i) * 13.0;
        vec2 c = floor(q), f = fract(q);
        vec2 o = 0.3 + 0.4 * hash22(c) + 0.18 * vec2(sin(t * 0.7 + c.x), cos(t * 0.9 + c.y));
        float d = length(f - o) / sc;
        float tw = max(0.0, sin(t * (1.0 + hash21(c) * 2.0) + c.x * 7.0));
        col += vec3(1.0, 0.6, 0.3) * exp(-d * d * 500000.0) * tw * fall * fire * 0.20 * step(0.6, hash21(c + 5.0));
    }

    // ---- grade -------------------------------------------------------------------
    vec2 uv = frag / uRes;
    col *= 0.42 + 0.58 * pow(16.0 * uv.x * uv.y * (1.0 - uv.x) * (1.0 - uv.y), 0.24);
    col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);      // filmic curve
    col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
    col += (hash21(frag + fract(t * 7.0) * 911.0) - 0.5) * 0.028;                 // grain

    // ---- write memory --------------------------------------------------------------
    float alpha = pig;
    if (frag.y < 1.0 && frag.x < 16.0) {
        vec2 ptr = (uPointer.xy - 0.5 * uRes) / uRes.y;
        bool here = uPointer.w > 0.5;
        bool down = here && uPointer.z > 0.5;
        bool moved = here && (down || (lastP.x > -8.0 && distance(ptr, lastP) > 0.002));
        idle = moved ? 0.0 : idle + dt;
        bool mine = here && idle < 12.0;          // you have the torch; else it drifts
        vec2 aim = mine ? ptr : autoTorch(t);
        if (down && wasDown < 0.5) { hand = ptr; held = 0.0; press = min(press, 0.3); }
        if (down) { held += dt; press = min(1.0, press + dt * 3.6); }
        else      { press = max(0.0, press - dt * 2.2); }
        if (down) {                               // step aside so the hand can be seen
            float side = hand.x > 0.0 ? -1.0 : 1.0;
            aim = vec2(hand.x + side * 0.22, max(hand.y - 0.24, -0.40));
        }
        vec2 nt = mix(torch, aim, 1.0 - exp(-dt * (mine ? 9.0 : 2.6)));
        vec2 nv = mix(vel, (nt - torch) / max(dt, 1e-3), 1.0 - exp(-dt * 7.0));
        int i = int(frag.x);
        alpha = i == 0 ? nt.x : i == 1 ? nt.y : i == 2 ? nv.x : i == 3 ? nv.y : i == 4 ? t
              : i == 5 ? (here ? ptr.x : -9.0) : i == 6 ? (here ? ptr.y : -9.0) : i == 7 ? min(idle, 99.0)
              : i == 8 ? hand.x : i == 9 ? hand.y : i == 10 ? press : i == 11 ? held
              : i == 12 ? (down ? 1.0 : 0.0) : 0.0;
    }
    outColor = vec4(col, alpha);
}

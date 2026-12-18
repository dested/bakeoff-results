#version 300 es
// =============================================================================
//  TOTALITY  —  a total solar eclipse seen from a summit above a sea of clouds
// =============================================================================
//
//  Two people stand on a rock above the clouds, late in the afternoon. The moon
//  slides over the sun. The moon's shadow (the umbra) comes racing towards them
//  across the cloud sea, the sky goes dark from the horizon up, Baily's beads and
//  the diamond ring flare on the lunar limb, and then: the corona, pink
//  prominences, Venus, a ring of sunset light around the whole horizon. The
//  child raises an arm. After a while the light comes back.
//
//  Everything is drawn here, in one pass, with no textures.
//
//  THE ONE IDEA THAT DRIVES THE LIGHTING
//  -------------------------------------
//  `sunVisible(d)` returns how much of the sun's disk is uncovered when the
//  moon's centre is offset by `d` (measured in sun radii) from the sun's centre.
//  Seen from somewhere else in the world, the moon is offset by a slightly
//  different amount (parallax: the sun is "at infinity", the moon is not).
//  `localSun(Q)` does that shift for any point Q in the scene. So every cloud,
//  every bit of air in the sky, gets its own little eclipse, and the umbra,
//  the penumbra, the dark curtain in the sky and the 360-degree sunset all fall
//  out of one circle-overlap formula instead of being painted by hand.
//
//  Units: screen coordinates `p` have y in [-0.5, 0.5] and x in +-aspect/2.
//  World units: the camera sits CAM_H = 1 above the cloud tops.
// =============================================================================

precision highp float;

uniform vec2  uRes;      // canvas size in pixels
uniform float uTime;     // seconds since start
uniform vec4  uDrag;     // xy: pointer while pressed (px, GL origin bottom-left), z: 1 while pressed, w: time of last press/release (-100 = never)
uniform vec3  uHover;    // xy: current pointer (px), z: 1 if the pointer is over the page

out vec4 outColor;

const float PI = 3.14159265;

// ---------------------------------------------------------------- camera / sky
const float FOCAL  = 1.6;           // ~35 degree vertical field of view
const float PITCH  = 0.075;         // camera tilted up a little: horizon sits low in frame
const float CAM_H  = 1.0;           // height of the eye above the cloud tops
const vec2  SUN    = vec2(0.30, 0.165); // where the sun sits on screen (right third)
const float RS     = 0.056;         // sun radius on screen (exaggerated, as memory does)
const float RM     = 1.05;          // moon radius in sun radii (>1 means a total eclipse)
const float KSH    = 200.0;         // world units per sun radius of parallax (sets umbra size: (RM-1)*KSH = 10)
const float ATM_H  = 2.2;           // scale height of the air used for sky scattering

// ---------------------------------------------------------------- timeline
// Moon offset along its path is A*sinh(s/T): fast while it is far from the sun,
// slow near the middle, so 90 seconds can hold a long approach AND a 14 s
// totality. The cycle wraps while the moon is far off the sun and invisible in
// daylight, so it loops forever without a visible jump.
const float PERIOD = 90.0;
const float T_MID  = 29.0;          // mid-totality of the first cycle (t = 22..36 s is total)
const float SINH_A = 0.05;
const float SINH_T = 8.0;
const vec2  PATH_DIR  = vec2( 0.3303,  0.9439);   // moon climbs from lower left to upper right, so its shadow
                                                  // comes at us across the clouds from the sun's side
const vec2  PATH_PERP = vec2( 0.9439, -0.3303);

// =============================================================================
//  Small noise toolkit (hash-based value noise; no textures allowed)
// =============================================================================
// x*x. (Never pow(x, 2.0): GLSL's pow is undefined for x < 0 and gives NaN on many GPUs.)
float sq(float x) { return x * x; }

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}
float hash13(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x),
               mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
float vnoise3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    float a = mix(mix(hash13(i), hash13(i + vec3(1,0,0)), u.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), u.x), u.y);
    float b = mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), u.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), u.x), u.y);
    return mix(a, b, u.z);
}
// fractal sum; `oct` lets distant things use fewer octaves (less shimmer, less cost)
float fbm(vec2 p, int oct) {
    const mat2 R = mat2(1.6, 1.2, -1.2, 1.6);
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 7; i++) {
        if (i >= oct) break;
        s += a * vnoise(p);
        p = R * p;
        a *= 0.5;
    }
    return s;
}

// =============================================================================
//  Camera
// =============================================================================
vec3 cameraRay(vec2 p) {
    float c = cos(PITCH), s = sin(PITCH);
    return normalize(vec3(p.x, p.y * c + FOCAL * s, -p.y * s + FOCAL * c));
}
float horizonY() { return -FOCAL * tan(PITCH); }

// =============================================================================
//  The eclipse geometry
// =============================================================================

// Fraction of the sun's disk (radius 1) left uncovered by the moon (radius RM)
// whose centre is offset by d. Classic circle-circle intersection area.
float sunVisible(vec2 d) {
    float D = length(d);
    float r = RM;
    if (D >= 1.0 + r) return 1.0;
    if (D <= r - 1.0) return 0.0;
    float a1 = acos(clamp((D * D + 1.0 - r * r) / (2.0 * D), -1.0, 1.0));
    float a2 = acos(clamp((D * D + r * r - 1.0) / (2.0 * D * r), -1.0, 1.0));
    float k  = sqrt(max(0.0, (-D + 1.0 + r) * (D + 1.0 - r) * (D - 1.0 + r) * (D + 1.0 + r)));
    float inter = a1 + r * r * a2 - 0.5 * k;
    return clamp(1.0 - inter / PI, 0.0, 1.0);
}

// where the moon is on its scheduled path at time t (offset from the sun, in sun radii)
vec2 scheduledMoon(float t) {
    float s = mod(t - T_MID + PERIOD * 0.5, PERIOD) - PERIOD * 0.5;
    return PATH_DIR * (SINH_A * sinh(s / SINH_T)) + PATH_PERP * 0.012;
}

// pressing the pointer pulls the moon to it; letting go lets it drift home
vec2 moonOffset() {
    vec2 m = scheduledMoon(uTime);
    if (uDrag.w < -50.0) return m;
    vec2 ptr = ((uDrag.xy - 0.5 * uRes) / uRes.y - SUN) / RS;
    float since = uTime - uDrag.w;
    float w = uDrag.z > 0.5 ? smoothstep(0.0, 0.45, since) : 1.0 - smoothstep(0.0, 3.0, since);
    return mix(m, ptr, w);
}

// Basis perpendicular to the sun direction (screen right / up around the sun).
vec3 gSunDir, gSR, gSU;
void setupSun() {
    gSunDir = cameraRay(SUN);
    gSR = normalize(cross(vec3(0, 1, 0), gSunDir));
    gSU = cross(gSunDir, gSR);
}

// How much sun reaches world point Q (relative to the eye). The moon seen from Q
// is shifted against the sun by Q's sideways offset from the sun-camera line.
// The result is pow(fraction, 0.4): our eyes read light roughly
// logarithmically, so 1% of the sun still looks like dusk while 0% is night.
// Without this the umbra would be invisible against its dim penumbra.
float localSun(vec3 Q, vec2 dm) {
    return pow(sunVisible(dm - vec2(dot(Q, gSR), dot(Q, gSU)) / KSH), 0.4);
}

// The moon's mountains: valleys on the limb let the last sunlight through as
// Baily's beads. Returns the moon radius (sun radii) in direction `u`.
float moonLimb(vec2 u) {
    float n = vnoise(u * 9.0 + 3.0) * 0.6 + vnoise(u * 27.0 + 11.0) * 0.4;
    return RM - 0.018 * smoothstep(0.45, 0.85, n);
}

// =============================================================================
//  Sky
// =============================================================================

// Clear late-afternoon sky with the sun 11 degrees up, as if there were no moon.
vec3 daySky(vec3 rd) {
    float el = rd.y;
    vec3 horizon = vec3(1.00, 0.80, 0.60);
    vec3 zenith  = vec3(0.17, 0.36, 0.78);
    vec3 col = mix(horizon, zenith, smoothstep(-0.01, 0.24, el));
    float mu = max(dot(rd, gSunDir), 0.0);
    col += vec3(1.0, 0.72, 0.45) * (0.35 * pow(mu, 30.0) + 0.35 * pow(mu, 200.0));  // aureole
    col += vec3(0.25, 0.12, 0.05) * exp(-max(el, 0.0) * 18.0);                       // warm haze band
    return col;
}

// Fraction of the air along a sky ray that is in sunlight (weighted by density).
// Rays near the horizon run out of the umbra and find sunlit air: that is the
// glowing ring on the horizon during totality. `farDist` returns how far away
// the lit air was, used to redden it (long paths through air are orange).
float skyLit(vec3 rd, vec2 dm, out float farDist) {
    float acc = 0.0, wsum = 0.0, dsum = 0.0;
    float t = 0.5;
    for (int i = 0; i < 8; i++) {
        float tn = t * 2.0;
        float tm = 0.5 * (t + tn);
        vec3 Q = rd * tm;
        float dens = exp(-max(Q.y + CAM_H, 0.0) / ATM_H) * (tn - t);
        // light in the air is softened by multiple scattering, so the sharp
        // umbra edge the clouds receive is smeared out a little in the sky
        vec2 dl = dm - vec2(dot(Q, gSR), dot(Q, gSU)) / KSH;
        float l = pow(sunVisible(dl), 0.4) * smoothstep(-0.02, 0.12, length(dl) - (RM - 1.0));
        acc  += dens * l;
        dsum += dens * l * tm;
        wsum += dens;
        t = tn;
    }
    farDist = dsum / max(acc, 1e-5);
    return acc / max(wsum, 1e-5);
}

// =============================================================================
//  The sun itself: photosphere, chromosphere, prominences, corona
// =============================================================================
vec3 corona(vec2 q, float r, float t) {
    vec2 c = q / r;
    float lr = log(r);
    float ang = atan(c.y, c.x);
    // A slight twist with distance makes rays bend like field lines
    float tw = 0.18 * lr * sin(2.0 * (ang - 0.4));
    vec2 ct = vec2(cos(ang + tw), sin(ang + tw));
    float eq = abs(cos(ang - 0.4));               // streamers crowd the solar equator
    // Noise sampled on a circle in noise-space, varying slowly with log(r):
    // features stretch radially into rays.
    float n1 = vnoise3(vec3(ct * 4.0, lr * 0.9 + 1.7));
    float n2 = vnoise3(vec3(ct * 11.0, lr * 1.6 + 7.0));
    float n3 = vnoise3(vec3(ct * 31.0, lr * 2.2 + 3.0 + t * 0.015));
    float streak = n1 * 0.55 + n2 * 0.3 + n3 * 0.15;
    // helmet streamers: broad at the limb, narrowing to points far out
    float helm = smoothstep(0.38 + 0.16 * lr, 0.8, streak) * pow(eq, 1.3);
    // polar plumes: fine straight bristles near the poles
    float plume = pow(vnoise3(vec3(c * 46.0, lr * 0.35)), 2.5) * pow(1.0 - eq, 1.5);
    float inner = pow(r, -4.0);
    float outer = pow(r, -2.0);
    float I = inner * (0.28 + 0.7 * helm + 0.6 * plume + 0.25 * n2) + outer * (0.05 + 0.8 * helm + 0.12 * n3) + pow(r, -1.3) * 0.05 * helm * pow(eq, 3.0);
    vec3 col = mix(vec3(1.0, 0.94, 0.86), vec3(0.80, 0.88, 1.0), smoothstep(1.0, 3.5, r));
    return col * I;
}

// Prominences: tongues of pink hydrogen standing on the limb at a few places.
float prominence(vec2 c, float r, float t) {
    float ang = atan(c.y, c.x);
    float h = 0.0;
    h += 0.22 * exp(-sq((ang - 2.35) / 0.13));
    h += 0.16 * exp(-sq((ang + 0.75) / 0.10));
    h += 0.18 * exp(-sq((ang - 0.55) / 0.08));
    h += 0.14 * exp(-sq((ang + 2.6) / 0.14));
    h *= 0.75 + 0.5 * vnoise(vec2(ang * 40.0, r * 30.0 - t * 0.2));
    float hc = 0.012;   // the chromosphere: a thin pink skin all round
    float H = max(h, hc);
    return smoothstep(1.0 + H, 1.0 + H * 0.8, r) * step(1.0, r);
}

// =============================================================================
//  Clouds: a sea of cloud tops below the summit
// =============================================================================
// "Billow" noise: sum of |2n-1| gives round tops with sharp creases between
// them, which is what the top of a cumulus deck looks like.
float cloudH(vec2 x, int oct) {
    vec2 w = vec2(vnoise(x * 0.35 + 4.0), vnoise(x * 0.35 + 9.0));
    x += 1.4 * w;
    const mat2 R = mat2(1.7, 1.1, -1.1, 1.7);
    float s = 0.0, a = 0.55;
    for (int i = 0; i < 6; i++) {
        if (i >= oct) break;
        s += a * abs(2.0 * vnoise(x) - 1.0);
        x = R * x;
        a *= 0.48;
    }
    return s;
}

vec3 cloudSea(vec3 rd, vec2 dm, float gcam, out float dist) {
    float t = uTime;
    vec2 wind = vec2(0.05 * t, 0.012 * t);
    const float AMP = 0.30;            // how tall the cloud bumps are
    const float CF  = 0.55;            // cloud feature frequency
    // plane hit, then a few steps of parallax so bumps look like they have depth
    float tc = CAM_H / -rd.y;
    float H = 0.5;
    int oct = tc < 8.0 ? 5 : (tc < 20.0 ? 4 : 3);
    float amp = AMP * smoothstep(45.0, 6.0, CAM_H / -rd.y);   // relief fades with distance (no shimmer)
    for (int i = 0; i < 3; i++) {
        tc = (CAM_H - amp * (H - 0.5)) / -rd.y;
        H = cloudH(rd.xz * tc * CF + wind, oct);
    }
    vec3 Q = rd * tc;
    dist = tc;
    vec2 xz = Q.xz * CF + wind;
    float e = 0.05 + tc * 0.003;
    float hx = cloudH(xz + vec2(e, 0), oct), hz = cloudH(xz + vec2(0, e), oct);
    vec3 n = normalize(vec3(-(hx - H) / e * 0.9, 1.0, -(hz - H) / e * 0.9));
    n = normalize(mix(n, vec3(0, 1, 0), smoothstep(5.0, 30.0, tc)));  // calm the far field
    H = mix(H, 0.45, smoothstep(10.0, 60.0, tc));

    float sunL = localSun(Q, dm);                 // the umbra falls right here
    float mu = dot(rd, gSunDir);
    float g = 0.75;
    float hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * mu, 1.5) / (4.0 * PI);
    float ndl = dot(n, gSunDir);
    float wrap = clamp(ndl * 0.8 + 0.3, 0.0, 1.0);
    float edge = pow(1.0 - clamp(dot(n, -rd), 0.0, 1.0), 2.0) * smoothstep(30.0, 5.0, tc);  // no glitter far off
    vec3 sunCol = vec3(1.0, 0.82, 0.62);

    // creases between the billows are deep and shadowed
    float ao = smoothstep(0.05, 0.55, H);
    vec3 col = sunCol * sunL * (0.30 * wrap + 0.5 * hg * (0.3 + 1.8 * edge)) * (0.35 + 0.65 * ao);
    // skylight from above; during totality it comes from the bright horizon ring
    float horizonLight = localSun(vec3(0.0, 0.0, 120.0), dm);
    vec3 skyAmb = mix(vec3(0.30, 0.42, 0.65), vec3(0.55, 0.35, 0.30), 1.0 - gcam);
    col += skyAmb * (0.35 + 0.25 * n.y) * mix(horizonLight * 0.12, 0.22, gcam) * (0.5 + 0.5 * ao);
    return col;
}

// =============================================================================
//  Silhouettes: distant peaks, the summit rock, two figures
// =============================================================================
float peaksY(float x) {
    float hy = horizonY();
    // one big distant mountain on the left, balancing the sun on the right
    float big = 0.085 * exp(-sq((x + 0.47) / 0.16)) * (1.0 + 0.12 * sin(x * 40.0));
    big += 0.02 * exp(-sq((x + 0.30) / 0.05));
    // a low saw of far ridges on the right, half drowned in cloud
    float saw = 0.012 * smoothstep(0.15, 0.4, x) * (fbm(vec2(x * 9.0, 2.0), 4) - 0.35);
    return hy + max(big + 0.004 * (fbm(vec2(x * 30.0, 5.0), 3) - 0.5), saw);
}

float rockY(float x) {
    // summit edge: gently rising to a little ledge on the left, then falling away
    float base = -0.30 + 0.10 * exp(-sq((x + 0.52) / 0.30)) - 0.03 * smoothstep(-0.9, -0.6, -x);
    base -= 0.25 * smoothstep(-0.20, 0.10, x);
    base += 0.012 * (fbm(vec2(x * 14.0, 1.0), 4) - 0.5) + 0.004 * (vnoise(vec2(x * 90.0, 3.0)) - 0.5);
    return base;
}

float sdSeg(vec2 p, vec2 a, vec2 b, float r) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - r;
}

// A grown-up and a child, hand in hand, seen from behind. At totality the
// child's free arm rises to point at the sun.
const float FIG_S = 1.2;
float figures(vec2 p, float awe) {
    float d = 1e9;
    vec2 anchor = vec2(-0.49, rockY(-0.49));
    p = anchor + (p - anchor) / FIG_S;
    // grown-up
    vec2 a = vec2(-0.505, rockY(-0.505) - 0.004);
    float sway = 0.0015 * sin(uTime * 0.7);
    d = min(d, sdSeg(p, a + vec2(-0.0065, 0.0), a + vec2(-0.004, 0.040), 0.0048));
    d = min(d, sdSeg(p, a + vec2( 0.0065, 0.0), a + vec2( 0.004, 0.040), 0.0048));
    d = min(d, sdSeg(p, a + vec2(0.0, 0.044), a + vec2(sway, 0.068), 0.0095));
    d = min(d, length(p - (a + vec2(sway * 1.3, 0.0835 - 0.003 * awe))) - 0.0072);   // head tips back at totality
    d = min(d, sdSeg(p, a + vec2(-0.0095, 0.069), a + vec2(-0.013, 0.043), 0.0033));
    vec2 handA = a + vec2(0.020, 0.045);
    d = min(d, sdSeg(p, a + vec2(0.0095, 0.069), handA, 0.0033));
    // child
    vec2 c = vec2(-0.468, rockY(-0.468) - 0.003);
    d = min(d, sdSeg(p, c + vec2(-0.0045, 0.0), c + vec2(-0.003, 0.025), 0.0036));
    d = min(d, sdSeg(p, c + vec2( 0.0045, 0.0), c + vec2( 0.003, 0.025), 0.0036));
    d = min(d, sdSeg(p, c + vec2(0.0, 0.028), c + vec2(0.0, 0.043), 0.0072));
    d = min(d, length(p - (c + vec2(0.0, 0.0545))) - 0.0062);
    d = min(d, sdSeg(p, c + vec2(-0.007, 0.043), handA + vec2(0.0, -0.002), 0.0027));
    // the free arm: hanging down, rising to point at the sun with awe
    vec2 sh = c + vec2(0.0068, 0.043);
    vec2 toSun = normalize(SUN - sh);
    vec2 down = normalize(vec2(0.25, -1.0));
    vec2 dir = normalize(mix(down, toSun, smoothstep(0.0, 1.0, awe)));
    d = min(d, sdSeg(p, sh, sh + dir * 0.024, 0.0026));
    return d * FIG_S;
}

// =============================================================================
//  Main
// =============================================================================
void main() {
    vec2 frag = gl_FragCoord.xy;
    vec2 p = (frag - 0.5 * uRes) / uRes.y;
    float px = 1.0 / uRes.y;       // one pixel in screen units
    float t = uTime;
    setupSun();

    vec2  dm   = moonOffset();
    float fcam = sunVisible(dm);                      // how much sun the watchers see
    float gcam = pow(fcam, 0.4);                      // ...as the eye perceives it
    float dark = 1.0 - fcam;
    float total = smoothstep(0.004, 0.0, fcam);       // 1 during totality

    // The eye adapts: a half-covered sun barely dims the world, the last
    // few percent plunge it into night.
    float E = pow(0.5 + 0.5 * gcam, -0.5);

    // pointer hover moves your head a little: parallax between layers
    vec2 look = uHover.z > 0.5 ? (uHover.xy / uRes - 0.5) : vec2(0.0);
    vec2 pFore = p + look * vec2(0.010, 0.006);
    vec2 pMid  = p + look * vec2(0.002, 0.001);

    vec3 rd = cameraRay(p);
    vec3 col;
    float hy = horizonY();

    // ------------------------------------------------------------ sky / clouds
    if (rd.y > 0.0) {
        float far;
        float lit = skyLit(rd, dm, far);
        vec3 sky = daySky(rd);
        // lit air seen far away during the eclipse is sunset-coloured
        float redden = (0.6 + 0.4 * smoothstep(8.0, 70.0, far)) * smoothstep(0.35, 0.97, dark);
        sky *= mix(vec3(1.0), vec3(1.25, 0.62, 0.30), redden);
        col = sky * lit;
        // multiply-scattered twilight: the dim blue that remains at totality
        col += vec3(0.07, 0.10, 0.22) * 0.32 * (0.4 + 0.6 * smoothstep(0.25, 0.0, rd.y));
        col *= E;

        // stars and planets come out as it darkens (not under the horizon glow)
        float night = smoothstep(0.97, 1.0, dark) * smoothstep(0.02, 0.1, rd.y) * (1.0 - lit);
        vec2 g = p * 70.0;
        vec2 id = floor(g);
        float h = hash12(id);
        if (h > 0.972) {
            vec2 o = vec2(hash12(id + 17.0), hash12(id + 41.0)) * 0.7 + 0.15;
            float sd = length(fract(g) - o) / (70.0 * px);
            float b = pow((h - 0.972) / 0.028, 3.0) * (0.8 + 0.2 * sin(t * 3.0 + h * 90.0));
            col += vec3(0.85, 0.9, 1.0) * b * exp(-sd * sd * 0.9) * night * 1.2;
        }
        // Venus, low and brilliant, then Jupiter higher up
        float dv = length(p - (SUN + vec2(-0.40, -0.075))) / px;
        col += vec3(1.0, 0.97, 0.9) * (3.0 * exp(-dv * dv * 0.35) + 0.12 * exp(-dv * 0.5)) * smoothstep(0.6, 0.9, dark);
        float dj = length(p - vec2(-0.12, 0.40)) / px;
        col += vec3(1.0, 0.93, 0.82) * (1.4 * exp(-dj * dj * 0.5)) * smoothstep(0.85, 1.0, dark);
    } else {
        float dist;
        vec3 cl = cloudSea(rd, dm, gcam, dist);
        // haze towards the horizon picks up the horizon sky colour
        float far;
        vec3 hrd = normalize(vec3(rd.x, 0.004, rd.z));
        float lit = skyLit(hrd, dm, far);
        float redden = (0.6 + 0.4 * smoothstep(8.0, 70.0, far)) * smoothstep(0.35, 0.97, dark);
        vec3 hz = daySky(hrd) * lit * mix(vec3(1.0), vec3(1.25, 0.62, 0.30), redden);
        // the near air sits inside the shadow too, so its haze darkens with it
        float airLit = mix(localSun(rd * dist * 0.5, dm), lit, smoothstep(20.0, 160.0, dist));
        hz *= airLit / max(lit, 1e-3);
        cl = mix(cl, hz, 1.0 - exp(-dist * 0.012));
        col = cl * E;
    }

    // ------------------------------------------------------------ far peaks
    float pk = peaksY(pMid.x);
    if (pMid.y < pk && pMid.y > hy - 0.02) {
        vec3 hrd = normalize(vec3(rd.x, 0.004, rd.z));
        float far;
        float lit = skyLit(hrd, dm, far);
        float l60 = localSun(normalize(vec3(rd.x, 0.0, rd.z)) * 70.0, dm);
        // we see the shadowed side of the mountain, softened by 70 units of haze
        vec3 m = vec3(0.16, 0.19, 0.27) * (0.35 + 0.65 * l60) * mix(1.0, 0.3, smoothstep(0.5, 1.0, dark));
        // gullies and ridgelines, then thicker haze towards the drowned foot
        float gully = fbm(vec2(pMid.x * 70.0 + pMid.y * 25.0, pMid.y * 18.0), 4);
        m *= 0.75 + 0.5 * gully;
        float hazeAmt = mix(0.35, 0.7, smoothstep(pk, hy - 0.01, pMid.y)) * mix(1.0, 0.35, smoothstep(0.5, 1.0, dark));  // a silhouette at totality
        m = mix(m, daySky(hrd) * vec3(0.85, 0.85, 0.95), hazeAmt) * lit;
        m += vec3(1.0, 0.7, 0.45) * 0.3 * exp(-(pk - pMid.y) / 0.002) * l60 * l60; // sunlit rim
        // the mountain's foot is drowned in the cloud sea
        float a = smoothstep(pk, pk - px * 1.2, pMid.y) * smoothstep(hy - 0.016, hy + 0.004, pMid.y);
        col = mix(col, m * E, a);
    }

    // ------------------------------------------------------------ the sun
    vec2 q  = (p - SUN) / RS;
    float r = length(q);
    vec2 mq = q - dm;
    float mr = length(mq);
    float aa = px / RS;
    float limb = moonLimb(mq / max(mr, 1e-4));
    float inMoon = smoothstep(limb + aa, limb - aa, mr);
    if (r < 14.0 && p.y > hy) {
        // the moon is dark against the bright sky only faintly (it's in front of the air glow)
        col *= 1.0 - inMoon * (0.18 * smoothstep(0.2, 0.9, dark) + 0.6 * smoothstep(0.9, 0.995, dark) + 0.15 * total);
        float inSun = smoothstep(1.0 + aa, 1.0 - aa, r);
        float vis = 1.0 - inMoon;
        // photosphere: blinding, with a hint of limb darkening
        col += vec3(1.0, 0.92, 0.80) * 60.0 * inSun * vis * (0.6 + 0.4 * sqrt(max(0.0, 1.0 - r * r)));
        // corona and prominences only show when the photosphere is (nearly) gone
        float cvis = smoothstep(0.02, 0.0, fcam) * vis;
        if (r > 1.0 && cvis > 0.0) {
            col += corona(q, r, t) * 2.4 * cvis * smoothstep(14.0, 8.0, r);
            col = mix(col, vec3(1.0, 0.10, 0.26) * 1.3, prominence(q / r, r, t) * cvis);
        }
        // earthshine on the moon's night side, just barely
        col += vec3(0.006, 0.008, 0.012) * inMoon * total * (0.6 + 0.4 * vnoise(mq * 5.0));
    }

    // ------------------------------------------------------------ summit rock
    float ry = rockY(pFore.x);
    if (pFore.y < ry + 0.02) {
        float inRock = smoothstep(ry + px, ry - px, pFore.y);
        float depth = ry - pFore.y;
        vec3 rock = vec3(0.022, 0.024, 0.032) * (0.75 + 0.5 * fbm(pFore * vec2(90.0, 140.0), 4)) * (0.12 + 0.88 * gcam);
        // backlit edge: sun catches the very top of the stone
        rock += vec3(1.0, 0.72, 0.45) * 0.55 * exp(-depth / 0.0018) * gcam * gcam;
        // during totality the horizon ring paints a faint orange rim
        rock += vec3(1.0, 0.5, 0.25) * 0.012 * exp(-depth / 0.002) * total;
        col = mix(col, rock * E, inRock);
    }

    // ------------------------------------------------------------ the watchers
    if (abs(pFore.x + 0.49) < 0.07 && pFore.y < -0.05) {
        float awe = smoothstep(0.996, 1.0, dark);
        float d = figures(pFore, awe);
        float inF = smoothstep(px, -px, d);
        vec2 toSun = normalize(SUN - pFore);
        float rim = smoothstep(-0.0004, 0.0012, figures(pFore + toSun * 0.0022, awe));
        vec3 fc = vec3(0.012, 0.013, 0.018) * (0.1 + 0.9 * gcam) + vec3(1.0, 0.75, 0.5) * 0.7 * rim * gcam * gcam
                + vec3(1.0, 0.55, 0.3) * 0.05 * rim * total;
        col = mix(col, fc * E, inF);
    }

    // ------------------------------------------------------------ lens glare
    // Partial phases: the crescent glares. Its glow sits nearer the bright side.
    vec2 away = -normalize(dm + vec2(1e-5));
    vec2 cen = SUN + away * RS * clamp(1.0 - fcam, 0.0, 1.0) * 0.6;
    float dc = length(p - cen);
    float glareAmt = pow(fcam, 0.75) * E;
    col += vec3(1.0, 0.85, 0.65) * glareAmt * (0.9 * exp(-dc / (RS * 0.9)) + 0.18 * exp(-dc / 0.18) + 0.035 * exp(-dc / 0.7));

    // Baily's beads and the diamond ring: march along the last sliver of sun,
    // let each gap in the lunar mountains throw its own starburst.
    float beadW = 1.0 - smoothstep(0.0008, 0.008, fcam);
    if (beadW > 0.0 && fcam > 0.0) {
        float phi0 = atan(away.y, away.x);
        vec3 acc = vec3(0.0);
        float tot = 0.0;
        vec2 wsum = vec2(0.0);
        for (int i = 0; i < 28; i++) {
            float phi = phi0 + (float(i) / 27.0 - 0.5) * 2.0;
            vec2 L = vec2(cos(phi), sin(phi)) * 0.996;
            vec2 v = L - dm;
            float lv = length(v);
            float gap = lv - moonLimb(v / lv);
            if (gap <= 0.0) continue;
            float b = min(gap, 0.03) * 40.0;
            vec2 Lp = SUN + L * RS;
            float dd = length(p - Lp);
            acc += vec3(1.0, 0.93, 0.85) * b * (0.6 / (1.0 + pow(dd / 0.0028, 2.0)) + 0.03 * exp(-dd / 0.02));
            tot += b;
            wsum += Lp * b;
        }
        col += acc * beadW * 0.5;
        // the diamond: one big starburst at the centre of the remaining light
        if (tot > 0.0) {
            vec2 dp = p - wsum / tot;
            float dd = length(dp);
            float an = atan(dp.y, dp.x);
            float spikes = pow(abs(cos(an * 3.0 + 0.3)), 60.0) + 0.6 * pow(abs(cos(an * 3.0 + 1.35)), 90.0);
            float s = min(tot, 6.0) / 6.0;
            col += vec3(1.0, 0.95, 0.9) * beadW * s * (2.5 * exp(-dd / 0.010) + 0.35 * exp(-dd / 0.035) + 0.8 * spikes * exp(-dd / 0.08));
        }
    }

    // ------------------------------------------------------------ finish
    // ACES-ish filmic curve, gentle vignette, a little grain
    col = max(col, 0.0);
    col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
    vec2 vq = frag / uRes;
    col *= 0.55 + 0.45 * pow(16.0 * vq.x * vq.y * (1.0 - vq.x) * (1.0 - vq.y), 0.18);
    col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
    col += (hash12(frag + fract(t * 7.13) * 917.0) - 0.5) * 0.012;
    outColor = vec4(col, 1.0);
}

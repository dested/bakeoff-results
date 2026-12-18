#version 300 es
// ============================================================================
//  THE CAT AT THE WINDOW
//  One fragment shader, one full-screen triangle, one scene.
//
//  You are inside a dark room, looking at a window on a stormy night.  The
//  glass is fogged with condensation.  A black cat sits on the sill, watching
//  the storm -- and watching you.  Outside: storm clouds, a city skyline
//  across the water, rain, and lightning that comes closer and closer until
//  one huge strike lands right in front of the window.
//
//  What the page feeds the shader:  uTime, uRes, uPtr (pointer position +
//  whether it is over the glass) and uPrev (the previous frame's "memory").
//  Nothing else.  Every pixel below is computed from those.
//
//  THE MEMORY (feedback) -----------------------------------------------------
//  The second output is a texture that is fed back in next frame:
//     r = how foggy the glass is at this pixel   (1 = foggy, 0 = wiped clear)
//     g,b = where the pointer was last frame (scene coordinates)
//     a = the time, wrapped to 2 s (so we know the frame length)
//  This is what makes the wiping persistent: you clear the fog and it slowly
//  condenses back over the next ~15 seconds.
//
//  THE STORM'S TIMELINE ------------------------------------------------------
//  0-24 s   rain and wind build, lightning gets closer and brighter
//  26.0 s   the big one: a bolt right outside, the cat's ears go back,
//           pupils blow wide, tail fluffs up
//  30 s +   steady storm forever.  Strikes are placed by hashing their index,
//           so they never repeat and never "loop" with a visible jump.
// ============================================================================

precision highp float;
precision highp int;

layout(location = 0) out vec4 outColor;   // the picture
layout(location = 1) out vec4 outFog;     // the memory (see above)

uniform vec2  uRes;        // canvas size in pixels
uniform float uTime;       // seconds since the page started
uniform vec4  uPtr;        // xy = pointer in pixels (y up), w = 1 if it may wipe
uniform sampler2D uPrev;   // last frame's memory texture

// ----------------------------------------------------------------------------
//  Hashing and noise
// ----------------------------------------------------------------------------
uint  uhash(uint x){ x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16; return x; }
float hu(uint x){ return float(uhash(x) & 0xffffffu) / 16777216.0; }   // exact integer hash -> [0,1)
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2  h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }

float vnoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x),
               mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p){
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; }
    return s;
}

// ----------------------------------------------------------------------------
//  Small SDF toolbox
// ----------------------------------------------------------------------------
float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
float sdEllipse(vec2 p, vec2 r){ float k = length(p / r); return (k - 1.0) * min(r.x, r.y); }
float sdTri(vec2 p, vec2 p0, vec2 p1, vec2 p2){
    vec2 e0 = p1 - p0, e1 = p2 - p1, e2 = p0 - p2;
    vec2 v0 = p - p0, v1 = p - p1, v2 = p - p2;
    vec2 pq0 = v0 - e0 * clamp(dot(v0, e0) / dot(e0, e0), 0.0, 1.0);
    vec2 pq1 = v1 - e1 * clamp(dot(v1, e1) / dot(e1, e1), 0.0, 1.0);
    vec2 pq2 = v2 - e2 * clamp(dot(v2, e2) / dot(e2, e2), 0.0, 1.0);
    float s = sign(e0.x * e2.y - e0.y * e2.x);
    vec2 d = min(min(vec2(dot(pq0, pq0), s * (v0.x * e0.y - v0.y * e0.x)),
                     vec2(dot(pq1, pq1), s * (v1.x * e1.y - v1.y * e1.x))),
                     vec2(dot(pq2, pq2), s * (v2.x * e2.y - v2.y * e2.x)));
    return -sqrt(d.x) * sign(d.y);
}

// ----------------------------------------------------------------------------
//  Lightning schedule.  The first 30 seconds are a fixed, hand-told story;
//  afterwards a strike every ~3.1 s at a hashed offset, forever.
// ----------------------------------------------------------------------------
const int   NT = 10;
const float LTIME[NT] = float[NT](2.0, 6.5, 10.5, 14.0, 17.5, 20.5, 22.5, 24.2, 26.0, 28.3);
const float LINT [NT] = float[NT](0.25, 0.30, 0.40, 0.45, 0.55, 0.60, 0.75, 0.80, 1.00, 0.55);
const float LX    [NT] = float[NT](-1.10, -0.60, -1.30, -0.20, -0.90, 0.55, -0.40, -1.40, -0.72, 0.30);  // where each story bolt lands

// candidate j: returns (strike time, intensity, id).  j < NT = the story,
// j = NT, NT+1 = the two periodic strikes that could still be glowing.
vec3 strikeAt(int j, float n0){
    if (j < NT) return vec3(LTIME[j], LINT[j], float(j + 1));
    float n = n0 - float(j - NT);
    if (n < 0.0) return vec3(-1.0, 0.0, 0.0);
    uint un = uint(n);
    return vec3(30.0 + 3.1 * n + 1.1 * hu(un * 7u + 3u), 0.35 + 0.55 * hu(un * 29u + 11u), 1000.0 + n);
}

// flash (whole sky), bolt visibility, bolt id
vec3 lightning(float t, float n0){
    float flash = 0.0, bolt = 0.0, bid = 0.0;
    for (int j = 0; j < NT + 2; j++){
        vec3 S = strikeAt(j, n0);
        float dt = t - S.x;
        if (S.y <= 0.0 || dt < 0.0 || dt > 2.5) continue;
        // main flash decaying with a flicker, plus a re-strike 0.13 s later
        flash += S.y * (exp(-dt * 7.0) * (0.8 + 0.2 * sin(dt * 60.0 + S.z)) + 0.6 * exp(-(dt - 0.13) * (dt - 0.13) * 350.0));
        float b = S.y * exp(-dt * 9.0) * step(dt, 0.5) * (0.7 + 0.3 * step(0.5, fract(dt * 35.0)));
        if (b > bolt){ bolt = b; bid = S.z; }
    }
    return vec3(flash, bolt, bid);
}

// how startled the cat is: sums up recent strikes with a short reaction delay
float startle(float t, float n0){
    float s = 0.0;
    for (int j = 0; j < NT + 2; j++){
        vec3 S = strikeAt(j, n0);
        float dt = t - S.x - 0.12;
        if (S.y <= 0.0 || dt < 0.0 || dt > 5.0) continue;
        s += S.y * exp(-dt * 1.4) * (1.0 - exp(-dt * 20.0));
    }
    return s;
}

// The bolt itself: a jagged 16-segment path from the cloud base down to the
// horizon, with one side branch.  Every kink comes from the strike's id.
float boltX(uint id){
    if (id < uint(NT)) return LX[id];
    float x = -1.25 + 1.9 * hu(id * 13u + 5u);
    return (abs(x) < 0.14) ? x + 0.35 : x;   // never hide a bolt behind the mullion
}
float boltSDF(vec2 p, uint id){
    vec2 a = vec2(boltX(id), 0.72);
    float drift = (hu(id * 3u + 1u) - 0.5) * 0.5;
    float d = 1e9;
    vec2 br = a;
    for (int i = 1; i <= 16; i++){
        float f = float(i) / 16.0;
        vec2 b = vec2(boltX(id) + drift * f + (hu(id * 101u + uint(i)) - 0.5) * 0.24 * (1.0 - 0.5 * f), 0.72 - 1.02 * f);
        d = min(d, sdSeg(p, a, b));
        a = b;
        if (i == 6) br = b;
    }
    // side branch
    vec2 c = br;
    float dir = (hu(id * 5u + 7u) < 0.5) ? -1.0 : 1.0;
    for (int i = 1; i <= 5; i++){
        vec2 b = c + vec2(dir * (0.03 + 0.04 * hu(id * 57u + uint(i))), -0.05 - 0.04 * hu(id * 59u + uint(i)));
        d = min(d, sdSeg(p, c, b) + 0.006);
        c = b;
    }
    return d;
}

// ----------------------------------------------------------------------------
//  The world outside the glass
// ----------------------------------------------------------------------------
float gT, gWind, gRain, gFlash, gBolt, gBoltId, gBx;
const float HOR = -0.33;   // horizon line (scene units, y in [-1, 1])

float buildingH(float c){ return 0.04 + 0.24 * h21(vec2(c * 3.1, 1.7)) * (0.35 + 0.65 * h21(vec2(c, 7.0))); }
float cityMask(vec2 p){
    float u = (p.x + 3.0) / 0.075;
    float c = floor(u);
    float top = HOR + buildingH(c);
    float m = step(p.y, top) * step(HOR - 0.01, p.y);
    // some buildings have a stepped top
    float st = step(0.72, h21(vec2(c, 3.0))) * step(abs(fract(u) - 0.5), 0.28) * step(p.y, top + 0.06) * step(top, p.y);
    return max(m, st);
}
float cityWindows(vec2 p){
    vec2 w = (p - vec2(0.0, HOR)) / vec2(0.013, 0.019);
    vec2 id = floor(w), f = fract(w);
    float lit = step(0.64, h21(id));
    float inset = step(0.15, f.x) * step(f.x, 0.85) * step(0.2, f.y) * step(f.y, 0.8);
    return lit * inset * cityMask(p);
}
float rainLayer(vec2 p, float scale, float speed){
    vec2 q = p * vec2(60.0, 9.0) * scale + vec2(0.0, gT * 7.0 * speed);
    vec2 id = floor(q), f = fract(q);
    vec2 r = h22(id);
    float x = f.x - r.x * 0.9 - 0.05;
    float y = f.y - r.y;
    float streak = step(0.0, y) * step(y, 0.35 + 0.4 * r.y) * smoothstep(0.06, 0.0, abs(x));
    return streak * (0.4 + 0.6 * r.y) / scale;
}
float rain(vec2 p){
    float slant = 0.25 * gWind;
    vec2 q = vec2(p.x - p.y * slant, p.y);
    return rainLayer(q, 1.0, 1.0) + rainLayer(q * 1.0 + 3.7, 1.8, 1.4);
}

// Everything outside.  sharpMul scales the fine detail (rain, windows, bolt):
// fog blurs those away but leaves the broad sky and clouds.
vec3 outside(vec2 p, float sharpMul){
    // --- sky and storm clouds ---
    vec3 sky = mix(vec3(0.21, 0.175, 0.18), vec3(0.05, 0.055, 0.09), smoothstep(HOR, 0.95, p.y));
    sky += vec3(0.20, 0.23, 0.40) * gFlash;
    // two fbm layers: n is the cloud density, n2 the detail inside the cloud
    vec2 q = p * vec2(1.1, 2.4) + vec2(gT * 0.035 * gWind, 0.0);
    float n = fbm(q + 0.6 * fbm(q * 0.5 + vec2(gT * 0.02, 0.0)));
    float n2 = fbm(q * 2.2 + vec2(5.0, 1.0) + vec2(gT * 0.05 * gWind, 0.0));
    float dens = smoothstep(0.18, 0.80, n);
    float fade = smoothstep(HOR + 0.04, HOR + 0.55, p.y);
    float fall = exp(-abs(p.x - gBx) * 0.55);
    // cloud bellies catch the warm city glow; the tops stay dark
    vec3 cloud = mix(vec3(0.17, 0.12, 0.11) * (1.0 - fade) + vec3(0.02, 0.02, 0.04), vec3(0.05, 0.05, 0.08), n2 * 1.3);
    cloud += vec3(0.95, 0.97, 1.0) * gFlash * (0.2 + 1.3 * n2) * fall;
    vec3 col = mix(sky, cloud, dens * fade);
    col = mix(col, vec3(0.21, 0.18, 0.19) + vec3(0.55) * gFlash * 0.6, (1.0 - fade) * step(HOR, p.y));

    // --- the bolt (behind the skyline) ---
    float d = boltSDF(p, uint(gBoltId));
    float core = smoothstep(0.014, 0.0, d);
    float glow = exp(-d * 30.0) * 0.8 + 0.012 / (d + 0.01);
    // the core is fine detail (fog blurs it); the halo is broad and glows through
    col += vec3(0.85, 0.9, 1.0) * (core * 4.0 * (sharpMul + 0.35) + glow * 0.8) * gBolt;

    // --- skyline across the water ---
    float cm = cityMask(p);
    vec3 city = vec3(0.028, 0.03, 0.05) + vec3(0.16, 0.17, 0.22) * gFlash;
    col = mix(col, city, cm * step(HOR - 0.01, p.y));
    col += vec3(1.0, 0.78, 0.45) * cityWindows(p) * 0.55 * sharpMul;

    // --- water ---
    if (p.y < HOR){
        float depth = HOR - p.y;
        vec3 water = vec3(0.03, 0.035, 0.05) + vec3(0.35, 0.38, 0.45) * gFlash * (0.5 + 0.5 * vnoise(vec2(p.x * 30.0, p.y * 60.0 + gT * 2.0)));
        water += vec3(0.6, 0.7, 1.0) * gBolt * exp(-abs(p.x - gBx) * 6.0) * (0.5 + 0.5 * sin(p.y * 80.0 + gT * 20.0)) * exp(-depth * 3.0) * sharpMul;
        float wob = 0.012 * sin(p.y * 50.0 + gT * 4.0);
        water += vec3(1.0, 0.75, 0.45) * cityWindows(vec2(p.x + wob, 2.0 * HOR - p.y)) * 0.35 * exp(-depth * 2.5) * sharpMul;
        col = water;
    }

    // --- rain ---
    col += vec3(0.7, 0.75, 0.85) * rain(p) * gRain * (0.22 + 0.9 * gFlash) * (sharpMul + 0.1);
    return col;
}

// ----------------------------------------------------------------------------
//  The cat.  Local coordinates: origin at its base on the sill, facing left
//  (towards the storm), head turned towards us.
// ----------------------------------------------------------------------------
float catSDF(vec2 q, float ear, float fluff, float t, vec2 hd){
    // Body = overlapping circles: high shoulders, lower rump, big haunch.
    // A sitting cat's back slopes down from the shoulders to the rump.
    float d = length(q - vec2(-0.05, 0.33)) - 0.15;               // shoulders
    d = min(d, length(q - vec2(0.08, 0.22)) - 0.17);              // rump / back
    d = min(d, length(q - vec2(0.12, 0.14)) - 0.15);              // haunch
    d = min(d, length(q - vec2(-0.13, 0.19)) - 0.105);            // chest
    d = max(d, -q.y);                                              // flat where it sits
    d = min(d, sdSeg(q, vec2(-0.17, 0.0), vec2(-0.15, 0.22)) - 0.035); // front leg
    d = min(d, sdSeg(q, vec2(-0.08, 0.0), vec2(-0.07, 0.10)) - 0.035); // front paw
    // head + ears (ears sweep back when startled).  hd shifts the whole
    // head a little, which reads as the cat turning to look at something.
    vec2 hc = vec2(-0.12, 0.50) + hd * 0.028;
    float h = length(q - hc) - 0.105;
    vec2 tl = hc + mix(vec2(-0.085, 0.22), vec2(-0.15, 0.10), ear);
    vec2 tr = hc + mix(vec2(0.085, 0.22), vec2(0.15, 0.10), ear);
    h = min(h, sdTri(q, hc + vec2(-0.10, 0.06), hc + vec2(0.015, 0.085), tl));
    h = min(h, sdTri(q, hc + vec2(-0.015, 0.085), hc + vec2(0.10, 0.06), tr));
    d = min(d, h);
    // tail: a quadratic curve lying on the sill, tip curling up, swishing
    float sw = sin(t * 1.3) + 0.35 * sin(t * 2.9 + 1.0);
    vec2 A = vec2(0.18, 0.16), B = vec2(0.40, 0.06 + 0.04 * sw), C = vec2(0.58 + 0.07 * sw, 0.10 + 0.14 * sw);
    vec2 prev = A;
    for (int i = 1; i <= 8; i++){
        float s = float(i) / 8.0;
        vec2 cur = (1.0 - s) * (1.0 - s) * A + 2.0 * (1.0 - s) * s * B + s * s * C;
        d = min(d, sdSeg(q, prev, cur) - (0.026 + 0.014 * s) * (1.0 + 0.5 * fluff));
        prev = cur;
    }
    return d;
}

// ----------------------------------------------------------------------------
void main(){
    vec2 frag = gl_FragCoord.xy;
    float aspect = uRes.x / uRes.y;
    float fit = min(1.0, (aspect - 0.06) / 1.58);      // shrink the window if the screen is narrow
    vec2 p = (2.0 * frag - uRes) / uRes.y / fit;      // scene coordinates: y in [-1, 1]

    // ---- the storm's state ----
    float t = uTime;
    float n0 = floor((t - 30.0) / 3.1);
    vec3 Lm = lightning(t, n0);
    gFlash = min(Lm.x, 1.6);
    gBolt = Lm.y;
    gBoltId = Lm.z;
    gBx = boltX(uint(gBoltId));
    float build = smoothstep(2.0, 24.0, t);
    float gust = 0.85 + 0.15 * sin(t * 0.37) * sin(t * 0.23 + 1.0);
    gWind = (0.3 + 0.7 * build) * gust;
    gRain = 0.25 + 0.75 * build;
    gT = t;

    // ---- memory: fog + pointer history ----
    vec4 prev = texture(uPrev, frag / uRes);
    vec2 ptr = (2.0 * uPtr.xy - uRes) / uRes.y / fit;
    float tw = mod(t, 2.0);
    // (the memory is stored in 0..1 so it also survives an 8-bit fallback)
    float pa = prev.a * 2.0;
    float dt = (pa >= 0.0 && tw >= pa) ? min(tw - pa, 0.1) : 0.0;   // frame length
    float fog = (pa >= 0.0) ? prev.r : 1.0;
    fog = fog + (1.0 - fog) * (1.0 - exp(-dt * 0.07));              // condensation slowly returns

    // ---- window geometry ----
    vec2 outHalf = vec2(1.52, 0.88);
    vec2 glassHalf = outHalf - vec2(0.07, 0.07);
    float dOut = sdBox(p, outHalf);
    float dGlass = sdBox(p, glassHalf);
    float dMull = min(abs(p.x) - 0.018, abs(p.y - 0.30) - 0.018);
    float inGlass = step(dGlass, 0.0) * step(dOut, 0.0);

    // ---- wiping: the pointer is a finger on the glass ----
    float wipe = uPtr.w * smoothstep(0.10, 0.035, sdSeg(p, (prev.gb - 0.5) * 4.0, ptr));
    fog *= 1.0 - wipe * 0.97;

    // ---- runners: drops that slide down and leave a clear trail ----
    float trail = 0.0, head = 0.0;
    vec2 headN = vec2(0.0);
    for (int i = 0; i < 6; i++){
        float fi = float(i);
        float x0 = -1.36 + 2.72 * h21(vec2(fi, 1.0));
        float sp = 0.22 + 0.45 * h21(vec2(fi, 2.0));
        float ph = h21(vec2(fi, 3.0));
        float H = 2.0 * glassHalf.y - 0.02;
        float yTop = glassHalf.y - 0.01;
        float yh = yTop - fract(t * sp / H + ph) * H;
        float since = mod(t + (ph * H - (yTop - p.y)) / sp, H / sp);
        float w = 0.009 + 0.004 * sin(p.y * 70.0 + fi);
        float m = smoothstep(w, w * 0.4, abs(p.x - x0 - 0.012 * sin(p.y * 23.0 + fi * 7.0))) * step(yh, p.y);
        trail = max(trail, m * exp(-since * 0.6));
        float dh = length(p - vec2(x0, yh));
        float hm = smoothstep(0.024, 0.018, dh);
        if (hm > head){ head = hm; headN = (p - vec2(x0, yh)) / 0.024; }
    }
    fog *= 1.0 - trail * 0.9 * inGlass;
    fog *= 1.0 - head * inGlass;

    // ---- static droplets: little lenses in the fog ----
    vec2 dcell = floor(p * 34.0);
    vec2 df = fract(p * 34.0);
    vec2 dr = h22(dcell);
    vec2 dc = 0.5 + (dr - 0.5) * 0.6;
    float drad = (h21(dcell + 3.0) < 0.80) ? 0.0 : 0.09 + 0.18 * h21(dcell + 7.0);
    float dd = length(df - dc) / max(drad, 1e-4);
    float lens = step(dd, 1.0) * step(1e-3, drad);
    vec2 lensN = (df - dc) / max(drad, 1e-4);
    fog *= 1.0 - lens * 0.75 * inGlass;

    // ---- the glass ----
    float sharpMul = pow(1.0 - fog, 1.5);
    vec3 glass = outside(p, sharpMul);
    vec2 refr = -lensN * 0.035 * lens - headN * 0.06 * head;
    if (lens > 0.5 || head > 0.5){
        vec3 thru = outside(p + refr, 1.0);
        glass = mix(glass, thru, max(lens, head));
    }
    glass *= 1.0 - 0.3 * fog;
    // milky scatter, and the flash glowing through the fog
    // the veil is not uniform: it mottles slowly, like real condensation
    float veil = fog * (0.85 + 0.3 * fbm(p * 5.0 + vec2(gT * 0.01, 0.0)));
    glass += veil * vec3(0.14, 0.145, 0.16) * (1.0 + 1.1 * gFlash);
    // a fine grain of tiny droplets catching the light
    glass += fog * vec3(0.5, 0.55, 0.65) * pow(h21(floor(p * 180.0) + 0.5), 14.0) * (0.05 + 0.5 * gFlash);
    glass += vec3(0.6, 0.65, 0.8) * smoothstep(0.55, 0.0, length(lensN - vec2(-0.35, 0.45))) * lens * (0.2 + 0.3 * gFlash);
    glass += vec3(0.6, 0.65, 0.8) * smoothstep(0.5, 0.0, length(headN - vec2(-0.35, 0.45))) * head * (0.25 + 0.6 * gFlash);
    glass -= smoothstep(0.7, 1.0, dd) * lens * 0.08;

    // ---- the room: wall, frame, sill ----
    vec3 wall = vec3(0.085, 0.075, 0.065) * (0.7 + 0.5 * vnoise(p * 6.0));
    wall *= (0.55 + 1.2 * gFlash) * (0.35 + 0.65 * exp(-max(dOut, 0.0) * 1.4));
    vec3 wood = vec3(0.17, 0.11, 0.065) * (0.65 + 0.45 * vnoise(vec2(p.x * 50.0, p.y * 4.0)));
    // frame = inside the outer rect but outside the glass, plus the mullions over the glass
    float frameMask = step(dOut, 0.0) * max(step(0.0, dGlass), step(dMull, 0.0) * step(dGlass, 0.0));
    float sill = step(p.y, -glassHalf.y) * step(-outHalf.y, p.y) * step(abs(p.x), outHalf.x);
    vec3 frameCol = wood * (0.35 + 1.3 * gFlash) * (1.0 + 1.6 * sill);
    frameCol += vec3(0.7, 0.75, 0.9) * gFlash * 0.5 * smoothstep(0.012, 0.0, abs(dGlass)) * step(0.0, dGlass);
    vec3 col = wall;
    col = mix(col, glass, inGlass);
    col = mix(col, frameCol, frameMask);

    // ---- the cat ----
    vec2 catBase = vec2(0.62, -glassHalf.y);
    vec2 q = p - catBase;
    float st = startle(t, n0);
    float ear = clamp(st * 1.2, 0.0, 1.0);
    float fluff = clamp(st, 0.0, 1.0);
    vec2 headW = catBase + vec2(-0.12, 0.50);
    vec2 toP = ptr - headW;
    float near = uPtr.w * smoothstep(0.55, 0.2, length(toP));
    vec2 gaze = (uPtr.w > 0.5) ? normalize(toP) * min(length(toP) * 2.0, 1.0) : vec2(-0.7, 0.1);
    float m = floor(t / 4.0);
    float bt = t - (m * 4.0 + 2.5 * h21(vec2(m, 5.0)));
    float blink = smoothstep(0.0, 0.07, bt) * (1.0 - smoothstep(0.10, 0.18, bt));
    float slow = pow(0.5 - 0.5 * cos(t * 2.5), 6.0);      // a slow blink when you come close
    float open = clamp(1.0 - max(blink, near * slow), 0.0, 1.0);
    float dCat = catSDF(q, ear, fluff, t, gaze);
    if (dCat < 0.0){
        vec3 cat = vec3(0.012, 0.012, 0.015) * (1.0 + 0.6 * vnoise(q * 30.0));
        float rim = exp(-abs(dCat) * 30.0) * (0.08 + 0.7 * gFlash);
        cat += vec3(0.7, 0.75, 0.9) * rim * (0.5 + 0.5 * clamp(q.y / 0.7, 0.0, 1.0));
        col = cat;
    }
    // eyeshine spilling onto the glass around the head
    col += vec3(0.6, 0.75, 0.2) * exp(-length(q - vec2(-0.12, 0.50)) * 9.0) * 0.05 * (0.5 + gFlash) * step(0.0, dCat);
    // eyes
    float dilate = clamp(st * 1.5, 0.0, 1.0);
    vec2 ec = vec2(-0.12, 0.50) + gaze * 0.028;
    for (int e = 0; e < 2; e++){
        vec2 eo = (e == 0) ? vec2(-0.042, 0.0) : vec2(0.042, 0.0);
        vec2 v = q - (ec + eo);
        v = vec2(v.x * 0.97 - v.y * 0.25, v.x * 0.25 + v.y * 0.97);
        vec2 pr = gaze * 0.016;
        float de = sdEllipse(v, vec2(0.030, 0.018 * open + 0.0015));
        float dp = sdEllipse(v - pr, vec2(0.005 + 0.012 * dilate, 0.014 * open + 0.001));
        float inside = smoothstep(0.002, -0.002, de);
        vec3 iris = vec3(0.80, 0.88, 0.30) * (0.55 + 1.6 * gFlash);
        iris *= 0.75 + 0.25 * smoothstep(0.03, 0.0, length(v));
        float hl = smoothstep(0.007, 0.003, length(v - vec2(0.012, 0.008)));
        vec3 eye = mix(iris, vec3(0.005), smoothstep(0.001, -0.001, dp));
        eye += hl * (0.3 + 0.7 * gFlash);
        col = mix(col, eye, inside);
    }

    // ---- finishing: shoulder, vignette, grain ----
    col = col / (1.0 + 0.35 * col);
    col *= 1.0 - 0.4 * pow(length(p * vec2(0.5, 0.7)), 2.0);
    col += (h21(frag + fract(t) * 100.0) - 0.5) * 0.025;
    col = pow(max(col, 0.0), vec3(0.88));

    outColor = vec4(col, 1.0);
    outFog = vec4(fog, ptr / 4.0 + 0.5, tw * 0.5);
}

#version 300 es
// =============================================================================
//  THE KEEPER AND THE WHALE
//  One fragment shader, one full-screen rectangle, one pass, no textures.
//
//  A lighthouse stands on a crag above a sea of cloud.  The moon rises, and a
//  whale the size of a cathedral swims up out of the cloud, arcs across the
//  moon and dives back in.  The lighthouse beam follows the pointer.
//
//  HOW THE PICTURE IS BUILT (read main() at the bottom first):
//    1. build a camera ray for this pixel
//    2. sky: gradient + stars + a big textured moon            (pure function of direction)
//    3. solids: sphere-trace two signed distance fields         (whale, lighthouse)
//    4. clouds: march a volume in front of whatever was hit    (front-to-back compositing)
//    5. light beam, lamp flare, tone mapping, grain
//
//  Three tricks worth stealing:
//    * The whale swims round a vertical circle whose top pokes out of the
//      clouds.  Its body is modelled straight, then *bent along the circle* by
//      measuring points in polar coordinates (see whaleLocal).  That gives a
//      perfect endless loop and a naturally arched leap for free.
//    * Clouds are lit with ONE extra density sample towards the moon instead
//      of a second ray march.
//    * The beam is not marched at all: the closest approach between the view
//      ray and the beam axis gives a glow in closed form.
// =============================================================================
precision highp float;

uniform float uTime;     // seconds since the scene started
uniform vec2  uRes;      // drawing buffer size in pixels
uniform vec4  uPointer;  // xy = pointer in pixels (origin bottom-left)
                         // z  = 1 while the pointer is in use, fades to 0 when idle
                         // w  = 1 while a button is held (eased)
out vec4 fragColor;

const float PI  = 3.14159265;
const float TAU = 6.28318531;

// ----------------------------------------------------------------- the world
const float FOCAL    = 1.85;                   // camera focal length (bigger = narrower view)
const float WH_Z     = 34.0;                   // the whale swims in the plane z = WH_Z
const vec2  WH_C     = vec2(2.0, -12.0);       // centre of its circular path (x, y)
const float WH_R     = 26.0;                   // radius of the path; top is 14 above the clouds
const float WH_T     = 24.0;                   // seconds per lap
const float WH_APEX  = 12.5;                   // time of the first leap's highest point
const float WH_HALF  = 13.0;                   // half the body length
const vec3  LH       = vec3(-13.5, 1.2, 20.0); // lighthouse foot
const vec3  LAMP     = vec3(-13.5, 8.55, 20.0);// its lamp
const float CLOUD_TOP = 7.6;                   // nothing cloudy above this height
const float CLOUD_BOT = -3.0;                  // ...or below this one
const float MOON_RAD  = 0.235;                 // angular radius of the moon (radians) - huge

// Per-frame values, filled in once at the top of main() and read everywhere.
float gAlpha;     // where the whale is on its circle (0 = apex, + = moving right)
float gRoll;      // how far it has rolled about its own long axis
vec3  gMoon;      // unit vector towards the moon
vec3  gBeam;      // unit vector along the lighthouse beam
float gBeamEnd;   // how far the beam travels before it lands on something
vec4  gHeave;     // cloud swell where the whale breaks the surface (see heave())

// -------------------------------------------------------------------- hashing
// "Hash without sine" (Dave Hoskins): cheap, stable random numbers from position.
float hash21(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}
float hash31(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
}
vec3 hash33(vec3 p3) {
    p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yxz + 33.33);
    return fract((p3.xxy + p3.yxx) * p3.zyx);
}

// Value noise: random numbers on a lattice, smoothly blended.
float vnoise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash31(i),                 hash31(i + vec3(1, 0, 0)), f.x),
                   mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x),
                   mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

// Fractal noise: several octaves of value noise, normalised to 0..1.
// 'oct' may be fractional: the last octave fades in, so detail can be reduced
// smoothly with distance instead of popping.
float fbm(vec3 p, float oct) {
    float a = 0.5, s = 0.0, n = 0.0;
    for (int i = 0; i < 6; i++) {
        float w = clamp(oct - float(i), 0.0, 1.0);
        if (w <= 0.0) break;
        s += a * w * vnoise(p);
        n += a * w;
        p = p * 2.03 + vec3(17.1, 3.7, 9.2);
        a *= 0.5;
    }
    return s / n;
}

// smoothstep written out by hand.  The built-in is officially undefined when
// the first edge is larger than the second, and this file uses that "falling
// edge" form a lot (ss(1.0, 0.0, x) fades OUT as x grows), so we spell it out.
float ss(float a, float b, float x) {
    float t = clamp((x - a) / (b - a), 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// Polynomial smooth minimum: blends two shapes with a fillet of size k.
float smin(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return min(a, b) - h * h * k * 0.25;
}
// Approximate distance to an ellipsoid with radii r (Inigo Quilez).
float sdEllipsoid(vec3 p, vec3 r) {
    float k0 = length(p / r);
    float k1 = length(p / (r * r));
    return k0 * (k0 - 1.0) / k1;
}

// ====================================================================== WHALE
// Position on the circle as a function of time.  The sine term makes it linger
// at the top of the leap (slow motion) and hurry through the unseen deep.
float whaleAlpha(float t) {
    float ph = TAU * (t - WH_APEX) / WH_T;
    return ph - 0.55 * sin(ph);
}
// A point on the whale's path, 'a' radians past the apex.
vec3 whalePath(float a) {
    return vec3(WH_C.x + WH_R * sin(a), WH_C.y + WH_R * cos(a), WH_Z);
}

// World space -> "whale space".  x runs along the path (head at +x), y points
// away from the circle's centre (the whale's back), z is sideways.  Because x
// is measured as arc length, a straight model comes out bent along the circle.
vec3 whaleLocal(vec3 p) {
    vec2 q = p.xy - WH_C;
    float da = atan(q.x, q.y) - gAlpha;
    da -= TAU * floor(da / TAU + 0.5);                 // wrap to -PI..PI
    return vec3(da * WH_R, length(q) - WH_R, p.z - WH_Z);
}

// Whale space -> body space: tail beat, then roll.
vec3 whaleBody(vec3 l) {
    float tail = ss(5.0, -13.0, l.x);
    l.y -= sin(l.x * 0.2 + uTime * 1.25) * 1.3 * tail * tail;   // the stroke grows towards the flukes
    l.yz = rot(gRoll) * l.yz;
    return l;
}

// Cheap stand-in for the whale (a fat bent sausage).  Used for its glow in the
// clouds and for its shadow, where the real shape would cost too much.
float whaleProxy(vec3 p) {
    vec3 l = whaleLocal(p);
    l.x -= clamp(l.x, -11.0, 11.0);
    return length(l) - 2.4;
}

// The real shape, in body space.
float sdWhaleBody(vec3 b) {
    // Trunk: a body of revolution whose radius follows a teardrop profile.
    float u = clamp((b.x + WH_HALF) / (2.0 * WH_HALF), 0.0, 1.0);   // 0 = tail, 1 = snout
    float r = 6.9 * pow(u, 1.25) * pow(1.0 - u, 0.3) + 0.3;                    // heavy head, slim tail stock
    vec3 c = vec3(b.x - clamp(b.x, -WH_HALF, WH_HALF), b.y,
                  b.z * mix(1.45, 1.05, ss(0.08, 0.45, u)));           // the tail stock is a tall thin blade
    c.y += 0.65 * ss(0.45, 0.85, u) * (1.0 - ss(0.9, 1.0, u)); // the throat pouch hangs low
    c.y *= c.y > 0.0 ? 1.18 : 0.94;                                            // flatter back, fuller belly
    float d = length(c) - r;

    // Flukes: two flat lobes swept back from the tail stock.
    vec3 f = b - vec3(-WH_HALF - 0.2, 0.0, 0.0);
    f.z = abs(f.z);
    f.xz = rot(-0.62) * f.xz;
    d = smin(d, sdEllipsoid(f - vec3(-0.4, 0.0, 2.9), vec3(1.5, 0.2, 3.7)), 0.9);

    // Pectoral fins: long humpback oars that slowly row.
    vec3 g = b - vec3(4.6, -1.5, 0.0);
    g.z = abs(g.z) - 1.9;
    g.xz = rot(0.75) * g.xz;                                   // sweep back
    g.yz = rot(0.5 + 0.3 * sin(uTime * 0.7)) * g.yz;          // droop and row
    d = smin(d, sdEllipsoid(g - vec3(0.0, 0.0, 3.4), vec3(1.1, 0.26, 4.6)), 0.8);

    // Dorsal fin: a small hook two thirds of the way back.
    vec3 h = b - vec3(-4.2, 2.05, 0.0);
    h.xy = rot(0.5) * h.xy;
    d = smin(d, sdEllipsoid(h, vec3(1.3, 0.75, 0.22)), 0.7);
    return d;
}
float sdWhale(vec3 p) {
    // 0.6: the bend and the changing radius stretch space a little, so we
    // under-step to stay safe.
    return sdWhaleBody(whaleBody(whaleLocal(p))) * 0.55;
}
vec3 whaleNormal(vec3 p) {
    const vec2 e = vec2(0.02, -0.02);
    return normalize(e.xyy * sdWhale(p + e.xyy) + e.yyx * sdWhale(p + e.yyx) +
                     e.yxy * sdWhale(p + e.yxy) + e.xxx * sdWhale(p + e.xxx));
}

// Sphere-trace the whale inside a bounding sphere.  Returns distance or -1.
float traceWhale(vec3 ro, vec3 rd) {
    vec3 c = whalePath(gAlpha);
    vec3 oc = ro - c;
    float b = dot(oc, rd);
    float h = b * b - dot(oc, oc) + 17.0 * 17.0;
    if (h < 0.0) return -1.0;
    h = sqrt(h);
    float t = max(-b - h, 0.0), tEnd = -b + h;
    for (int i = 0; i < 72; i++) {
        float d = sdWhale(ro + rd * t);
        if (d < 0.002 * t) return t;
        t += d;
        if (t > tEnd) break;
    }
    return -1.0;
}

// ================================================================= LIGHTHOUSE
// Returns distance; 'mat' says what was hit: 1 rock, 2 tower, 3 lantern, 4 iron.
float sdLighthouse(vec3 p, out float mat) {
    vec3 q = p - LH;
    float rxz = length(q.xz);

    // Crag: a cone of rock roughened with noise.
    float k = clamp((q.y + 3.0) / 6.3, 0.0, 1.0);
    float rock = max(rxz - mix(4.4, 0.75, pow(k, 0.7)), q.y - 3.3);
    rock -= (fbm(q * 0.75 + 3.0, 3.0) - 0.5) * 1.6;
    rock *= 0.55;

    // Tower: a tapered cylinder.
    float h = clamp((q.y - 3.0) / 3.9, 0.0, 1.0);
    float tower = max(rxz - mix(0.62, 0.42, h), abs(q.y - 4.95) - 1.95);
    // Gallery (the walkway), lantern room and roof.
    float gal  = max(rxz - 0.74, abs(q.y - 6.95) - 0.06);
    float lant = max(rxz - 0.33, abs(q.y - 7.35) - 0.36);
    float roof = max(rxz - 0.5 * (1.0 - (q.y - 7.7) / 0.7), 7.7 - q.y);

    float d = rock; mat = 1.0;
    if (tower < d) { d = tower; mat = 2.0; }
    if (lant  < d) { d = lant;  mat = 3.0; }
    float iron = min(gal, roof * 0.7);
    if (iron  < d) { d = iron;  mat = 4.0; }
    return d;
}
float traceLighthouse(vec3 ro, vec3 rd, out float mat) {
    mat = 0.0;
    vec3 oc = ro - (LH + vec3(0.0, 3.2, 0.0));
    float b = dot(oc, rd);
    float h = b * b - dot(oc, oc) + 6.6 * 6.6;
    if (h < 0.0) return -1.0;
    h = sqrt(h);
    float t = max(-b - h, 0.0), tEnd = -b + h;
    for (int i = 0; i < 64; i++) {
        float d = sdLighthouse(ro + rd * t, mat);
        if (d < 0.0015 * t) return t;
        t += d;
        if (t > tEnd) break;
    }
    return -1.0;
}

// How strongly the lighthouse beam lights the point p (0..1 cone, with falloff).
float beamSpot(vec3 p) {
    vec3 v = p - LAMP;
    float d = length(v);
    float ca = dot(v / d, gBeam);
    return ss(0.990, 0.9990, ca) / (1.0 + 0.0009 * d * d);
}

// ======================================================================== SKY
// The sky without stars or moon: a night gradient plus the moon's glow in the
// air.  Distant cloud fades to exactly this colour, so there is no seam.
vec3 skyBase(vec3 rd) {
    float h = max(rd.y, 0.0);
    // Teal haze at the horizon, ink overhead.
    vec3 col = mix(vec3(0.026, 0.054, 0.108), vec3(0.004, 0.008, 0.026), pow(h, 0.45));
    float ang = acos(clamp(dot(rd, gMoon), -1.0, 1.0));
    col += vec3(0.16, 0.26, 0.44) * exp(-ang * 3.0) * 0.36;                           // wide soft halo
    col += vec3(0.75, 0.80, 0.85) * exp(-max(ang - MOON_RAD, 0.0) * 22.0) * 0.28;     // tight bright one
    return col;
}
vec3 sky(vec3 rd) {
    float h = max(rd.y, 0.0);
    vec3 col = skyBase(rd);
    float ang = acos(clamp(dot(rd, gMoon), -1.0, 1.0));

    // Stars: one possible star per cell of a grid laid over the sky dome.
    vec2 sp = rd.xy / (1.0 + rd.z) * 95.0;
    vec2 id = floor(sp);
    float rnd = hash21(id);
    vec2 off = vec2(hash21(id + 7.3), hash21(id + 19.1)) - 0.5;
    float star = ss(0.11, 0.0, length(fract(sp) - 0.5 - off * 0.7));
    star *= step(0.9, rnd) * (0.35 + 0.65 * sin(uTime * (1.0 + rnd * 3.0) + rnd * 90.0) * 0.5 + 0.5);
    col += star * vec3(0.8, 0.9, 1.0) * 1.4 * ss(0.0, 0.25, h) * ss(MOON_RAD, MOON_RAD * 2.2, ang);


    // The disc itself: treat it as a little sphere so the seas wrap and the limb darkens.
    if (ang < MOON_RAD + 0.01) {
        vec3 mr = normalize(cross(vec3(0, 1, 0), gMoon));
        vec3 mu = cross(gMoon, mr);
        vec2 mp = vec2(dot(rd, mr), dot(rd, mu)) / sin(MOON_RAD);
        float z = sqrt(max(1.0 - dot(mp, mp), 0.0));
        vec3 n = vec3(mp, z);
        float seas  = fbm(n * 1.7 + 4.0, 5.0);
        float rough = fbm(n * 7.0, 4.0);
        float alb = mix(0.42, 1.0, ss(0.38, 0.62, seas)) * (0.82 + 0.36 * rough);
        vec3 moon = vec3(1.0, 0.955, 0.86) * alb * (0.55 + 0.45 * pow(z, 0.5)) * 2.3;
        col = mix(col, moon, ss(MOON_RAD, MOON_RAD - 0.004, ang));
    }
    // Mist lies on the horizon, so the rising moon dissolves into it rather than being cut by a ruler.
    col = mix(skyBase(rd) * 1.25, col, ss(-0.005, 0.05, rd.y));
    return col;
}

// ===================================================================== CLOUDS
// Where the whale's body cuts the cloud surface it shoulders the cloud up into
// a mound and sends rings outward.  gHeave is set per frame in main():
//   x,y = mound height where it comes up / where it goes down
//   z,w = seconds since each of those two events began (for the rings)
float heave(vec2 xz) {
    float xs = sqrt(WH_R * WH_R - WH_C.y * WH_C.y);          // where the path crosses y = 0
    float rL = length(xz - vec2(WH_C.x - xs, WH_Z));
    float rR = length(xz - vec2(WH_C.x + xs, WH_Z));
    float hv = gHeave.x * exp(-rL * rL * 0.02) + gHeave.y * exp(-rR * rR * 0.02);
    // Expanding rings: a travelling sine wave under an envelope that widens and fades.
    hv += 0.9 * sin(rL * 0.75 - gHeave.z * 2.6) * exp(-rL * 0.075) * ss(0.0, 1.5, gHeave.z) * exp(-gHeave.z * 0.16)
              * ss(gHeave.z * 5.0 + 3.0, gHeave.z * 5.0 - 3.0, rL);
    hv += 1.1 * sin(rR * 0.75 - gHeave.w * 2.6) * exp(-rR * 0.075) * ss(0.0, 1.5, gHeave.w) * exp(-gHeave.w * 0.16)
              * ss(gHeave.w * 5.0 + 3.0, gHeave.w * 5.0 - 3.0, rR);
    return hv;
}

// Cloud "raw" value: > 0 inside cloud, < 0 in clear air, and the further below
// zero the further we are from any cloud (which lets the march take big steps).
// 'y' is height above the local (heaved) surface.
float cloudRaw(vec3 p, float y, float oct) {
    vec3 q = p * vec3(0.088, 0.15, 0.088);
    q.x += uTime * 0.022;                 // the whole sea drifts...
    q.z -= uTime * 0.035;                 // ...slowly towards us
    q.y += uTime * 0.012;                 // and boils very gently
    return fbm(q, oct) - 0.45 - y * 0.105;
}

// Where a ray is horizontally within 15 units of the point c (x = enter, y = leave).
vec2 cylSpan(vec3 ro, vec3 rd, vec2 c) {
    vec2 o = ro.xz - c, d = rd.xz;
    float a = dot(d, d), b = dot(o, d), h = b * b - a * (dot(o, o) - 225.0);
    if (h < 0.0) return vec2(1e5, -1e5);
    h = sqrt(h);
    return vec2(max((-b - h) / a, 0.0), (-b + h) / a);
}

// March the cloud layer from the camera out to tMax (a solid, or far away).
// Returns colour already multiplied by coverage in rgb, and what is left of
// the background (transmittance) in a.
vec4 marchClouds(vec3 ro, vec3 rd, float tMax, float dither) {
    float tStart = 0.0;
    float tEnd = min(tMax, 170.0);
    if (rd.y > 0.0) {
        // Looking upward, the only cloud that reaches above eye level is the swell
        // the whale raises, so march just the stretch of ray that passes over one of
        // the two places where it breaks the surface.  Most sky pixels march nothing.
        float xs = sqrt(WH_R * WH_R - WH_C.y * WH_C.y);
        vec2 sa = cylSpan(ro, rd, vec2(WH_C.x - xs, WH_Z));
        vec2 sb = cylSpan(ro, rd, vec2(WH_C.x + xs, WH_Z));
        tStart = min(sa.x, sb.x);
        tEnd = min(tEnd, min(max(sa.y, sb.y), (CLOUD_TOP - ro.y) / rd.y));
    } else {
        tEnd = min(tEnd, (CLOUD_BOT - ro.y) / rd.y);
    }

    float cosM = dot(rd, gMoon);
    // Forward scattering: cloud looks far brighter when you look towards the light.
    float phase = 0.10 + 1.5 * pow(max(cosM, 0.0), 7.0);
    vec3 haze = skyBase(normalize(vec3(rd.x, 0.0, rd.z)));

    vec3 sum = vec3(0.0);
    float T = 1.0;
    float t = tStart + 0.35 * dither;
    for (int i = 0; i < 96; i++) {
        if (t > tEnd || T < 0.02) break;
        vec3 p = ro + rd * t;
        float hv = heave(p.xz);
        float y = p.y - hv;
        float oct = mix(5.0, 3.0, ss(25.0, 120.0, t)); // less detail far away (it would only shimmer)
        float raw = cloudRaw(p, y, oct);
        // Every step is a slightly different length for every pixel: that turns
        // the tell-tale contour lines of a ray march into fine, film-like grain.
        float jit = 0.82 + 0.36 * fract(dither + float(i) * 0.618);
        float dt = max(0.17, 0.028 * t) * jit;
        if (raw > 0.0) {
            float den = min(raw * 4.5, 1.0);

            // One sample towards the moon tells us how buried this point is.
            // If the cloud thins in that direction this is a moon-facing slope:
            // bright.  If it thickens we are on the far side of a billow: dark.
            vec3 pl = p + gMoon * 1.5;
            float rawL = cloudRaw(pl, pl.y - hv, oct - 1.0);
            float sh = clamp(0.42 + (raw - rawL) * 7.0, 0.0, 1.0);
            sh *= sh * exp(-max(rawL, 0.0) * 5.0) * 1.6;

            // The whale's shadow: follow the moonlight back to the whale's plane.
            vec3 ps = p + gMoon * ((WH_Z - p.z) / gMoon.z);
            sh *= mix(0.25, 1.0, ss(-0.5, 2.5, whaleProxy(ps)) + step(WH_Z, p.z));

            vec3 amb = mix(vec3(0.008, 0.016, 0.042), vec3(0.03, 0.055, 0.11), ss(-1.5, 3.0, y));
            vec3 c = amb + vec3(0.80, 0.90, 1.0) * sh * phase * mix(1.0, 0.55, den);

            // The lighthouse: its beam, and a little warm spill around the lamp.
            vec3 vl = p - LAMP;
            float dl2 = dot(vl, vl);
            c += vec3(1.0, 0.58, 0.22) * (beamSpot(p) * 2.2 + 2.2 / (4.0 + dl2));

            // The whale glows through the cloud when it is near the surface.
            float dw = whaleProxy(p);
            c += vec3(0.10, 0.75, 0.70) * exp(-max(dw, 0.0) * 0.30) * 0.85;

            c = mix(haze, c, exp(-t * 0.0105));           // distance swallows everything
            float a = 1.0 - exp(-den * dt * 1.5);
            sum += T * a * c;
            T *= 1.0 - a;
        } else {
            dt = max(dt, -raw * 3.2 * jit);               // clear air: stride ahead
        }
        t += dt;
    }
    // Rays that reach the far limit of the layer dissolve into haze, not into a hole.
    if (tMax > 1e4 && rd.y <= 0.0) { sum += T * haze; T = 0.0; }
    return vec4(sum, T);
}

// ======================================================================= MAIN
void main() {
    vec2 uv = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;        // -1..1 vertically, wider horizontally
    float t = uTime;

    // ---- the whale's lap
    gAlpha = whaleAlpha(t);
    gRoll  = 0.35 + 0.8 * sin(gAlpha);                        // it rolls onto its side as it falls
    float aw = gAlpha - TAU * floor(gAlpha / TAU + 0.5);      // wrapped to -PI..PI
    float as = acos(-WH_C.y / WH_R);                          // angle at which the path meets the surface
    float head = aw + 0.5, tail = aw - 0.5;                   // the body spans a radian of arc
    gHeave.x = 2.6 * ss(-as - 0.3, -as, head) * (1.0 - ss(-as, -as + 0.3, tail));
    gHeave.y = 2.6 * ss( as - 0.3,  as, head) * (1.0 - ss( as,  as + 0.3, tail));
    // Seconds since the snout broke out / went back in, measured within this lap.
    float tau = mod(t - WH_APEX + 0.5 * WH_T, WH_T) - 0.5 * WH_T;   // seconds from this lap's apex
    gHeave.z = mod(tau + 7.9, WH_T);                          // snout out  ~7.9 s before the apex
    gHeave.w = mod(tau - 4.0 + WH_T, WH_T);                   // snout in   ~4.0 s after it

    // ---- the moon rises during the first half minute, then all but stops
    float el = -0.07 + 0.37 * (1.0 - exp(-t / 10.0));
    gMoon = normalize(vec3(0.06, el, 1.0));

    // ---- camera: almost still, breathing a little; the pointer leans it slightly
    vec2 m = (uPointer.xy * 2.0 - uRes) / uRes.y;
    vec3 ro = vec3(0.9 * sin(t * 0.06), 4.6 + 0.15 * sin(t * 0.11), 0.0);
    vec3 fw = normalize(vec3(0.012 * m.x * uPointer.z, 0.2 + 0.008 * m.y * uPointer.z, 1.0));
    vec3 rt = normalize(cross(vec3(0, 1, 0), fw));
    vec3 up = cross(fw, rt);
    vec3 rd = normalize(uv.x * rt + uv.y * up + FOCAL * fw);

    // ---- where the beam points
    // By hand: at whatever is under the pointer - the cloud tops, or failing that the whale's plane.
    vec3 md = normalize(m.x * rt + m.y * up + FOCAL * fw);
    float tp = (WH_Z - ro.z) / md.z;
    if (md.y < 0.0) tp = min(tp, (1.2 - ro.y) / md.y);
    vec3 aimHand = ro + md * tp;
    // By itself: it wanders over the cloud sea, and lifts to follow the whale whenever it is in the air.
    // (It aims at whichever end of the whale is highest: head on the way up, flukes on the way down.)
    vec3 mid = whalePath(gAlpha - 0.3 * clamp(aw * 1.5, -1.0, 1.0));
    vec3 aimAuto = vec3(14.0 + 13.0 * sin(t * 0.29), 1.2, 31.0 + 7.0 * sin(t * 0.21 + 1.0));
    aimAuto = mix(aimAuto, mid, ss(1.0, 5.0, mid.y));
    vec3 aim = mix(aimAuto, aimHand, uPointer.z);
    gBeam = normalize(aim - LAMP);
    // The beam stops on the whale, or on the clouds.
    gBeamEnd = 400.0;
    if (gBeam.y < 0.0) gBeamEnd = (1.0 - LAMP.y) / gBeam.y;
    if (gBeam.z > 0.0) {
        float sw = (WH_Z - LAMP.z) / gBeam.z;
        if (whaleProxy(LAMP + gBeam * sw) < 0.6) gBeamEnd = min(gBeamEnd, sw);
    }

    // ---- 2. sky
    vec3 col = sky(rd);
    float tSolid = 1e5;

    // ---- 3a. the whale
    float tw = traceWhale(ro, rd);
    if (tw > 0.0) {
        tSolid = tw;
        vec3 p = ro + rd * tw;
        vec3 n = whaleNormal(p);
        vec3 b = whaleBody(whaleLocal(p));                       // body-space position, for the markings
        float belly = ss(0.4, -1.2, b.y);

        // Skin: near-black blue above, paler pleated throat below.
        vec3 alb = mix(vec3(0.016, 0.026, 0.05), vec3(0.075, 0.10, 0.14), belly);
        float pleat = 0.5 + 0.5 * sin(atan(b.z, -b.y) * 36.0);
        alb *= 1.0 - 0.45 * belly * ss(-2.0, 2.0, b.x) * ss(0.3, 0.7, pleat);

        // A mouth line and a small dark eye make it an animal rather than a shape.
        float mouth = abs(b.y + 0.95 - 0.045 * (b.x - 8.5) * (b.x - 8.5));
        alb *= 1.0 - 0.75 * ss(0.16, 0.04, mouth) * ss(6.5, 7.5, b.x);
        float eye = length(b.xy - vec2(7.3, 0.05));
        alb = mix(alb, vec3(0.16, 0.20, 0.26), ss(0.5, 0.36, eye));   // a paler lid...
        alb *= ss(0.2, 0.3, eye);                                     // ...round a black pupil

        float spot = beamSpot(p);
        vec3 toLamp = normalize(LAMP - p);
        float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);

        vec3 c = alb * (vec3(0.25, 0.4, 0.75) * (0.5 + 0.5 * n.y)             // sky from above
                      + vec3(0.25, 0.42, 0.6) * (0.5 - 0.5 * n.y) * 0.8);     // moonlit cloud from below
        c += alb * vec3(0.9, 0.95, 1.0) * max(dot(n, gMoon), 0.0) * 3.0;      // the moon, where it reaches
        c += vec3(0.55, 0.72, 1.0) * fres * (0.25 + 0.75 * ss(-0.4, 0.6, dot(n, gMoon))) * 0.9; // wet rim
        c += alb * vec3(1.0, 0.6, 0.25) * spot * max(dot(n, toLamp), 0.0) * 34.0;  // lamplight
        c += vec3(1.0, 0.7, 0.4) * spot * pow(max(dot(reflect(rd, n), toLamp), 0.0), 20.0) * 6.0;
        c += vec3(0.7, 0.85, 1.0) * ss(0.11, 0.04, length(b.xy - vec2(7.38, 0.13))) * 1.6;    // glint in the eye

        // Living lights.  Scattered points like a star chart...
        vec3 cell = b * 1.15;
        vec3 ci = floor(cell);
        vec3 rnd = hash33(ci);
        float dots = ss(0.2, 0.02, length(cell - ci - 0.5 - (rnd - 0.5) * 0.55));
        dots *= step(0.62, rnd.z) * (0.55 + 0.45 * sin(t * 2.0 + rnd.x * 50.0));
        // ...and a thread of light down each flank with pulses running head to tail.
        float lineY = abs(b.y + 0.25 + 0.5 * sin(b.x * 0.25));
        float flank = exp(-lineY * 9.0) * (0.12 + 0.88 * pow(0.5 + 0.5 * sin(b.x * 0.55 + t * 2.4), 4.0))
                    * ss(-9.5, -6.5, b.x) * (1.0 - ss(9.0, 12.5, b.x));
        c += vec3(0.25, 1.0, 0.85) * (dots * 1.5 + flank * 2.2)
           * (1.0 + 5.0 * spot * 30.0 / (1.0 + spot * 30.0) + 1.5 * uPointer.w);  // they flare under the lamp, and answer a signal

        // A breath of haze between us and it, so the silhouette separates from the sky.
        col = mix(c, vec3(0.03, 0.06, 0.11), 0.07);
    }

    // ---- 3b. the lighthouse
    float lm;
    float tl = traceLighthouse(ro, rd, lm);
    if (tl > 0.0 && tl < tSolid) {
        tSolid = tl;
        vec3 p = ro + rd * tl;
        float dm;
        const vec2 e = vec2(0.01, -0.01);
        vec3 n = normalize(e.xyy * sdLighthouse(p + e.xyy, dm) + e.yyx * sdLighthouse(p + e.yyx, dm) +
                           e.yxy * sdLighthouse(p + e.yxy, dm) + e.xxx * sdLighthouse(p + e.xxx, dm));
        vec3 q = p - LH;
        vec3 alb = vec3(0.05, 0.055, 0.065);                                     // rock
        if (lm > 1.5) alb = mix(vec3(0.62, 0.64, 0.66), vec3(0.30, 0.05, 0.04),  // white tower, red bands
                                step(0.5, fract((q.y - 3.0) / 1.3 + 0.25)));
        if (lm > 3.5) alb = vec3(0.03);                                          // ironwork
        vec3 c = alb * (vec3(0.10, 0.17, 0.32) * (0.6 + 0.4 * n.y)
                      + vec3(0.9, 0.95, 1.0) * max(dot(n, gMoon), 0.0) * 1.5);
        c += vec3(0.5, 0.65, 0.9) * pow(1.0 - max(dot(n, -rd), 0.0), 3.0) * 0.25 * ss(-0.3, 0.5, dot(n, gMoon));
        // Lamp spill onto the gallery, roof and rock just below it.
        vec3 vl = LAMP - p;
        c += alb * vec3(1.0, 0.6, 0.25) * max(dot(n, normalize(vl)), 0.0) * 5.0 / (0.3 + dot(vl, vl));
        if (lm > 2.5 && lm < 3.5) c = vec3(1.0, 0.72, 0.32) * 5.0;               // the lit lantern room
        // A lit window half way up.
        if (lm > 1.5 && lm < 2.5) {
            vec2 w = vec2(atan(q.x, -q.z) * 0.5, q.y - 5.2);
            c += vec3(1.0, 0.65, 0.25) * 2.5 * step(abs(w.x), 0.055) * step(abs(w.y), 0.13);
        }
        col = c;
    }

    // ---- 4. clouds in front of everything so far
    float dither = hash21(gl_FragCoord.xy + fract(t) * 61.0);
    vec4 cl = marchClouds(ro, rd, tSolid, dither);
    col = col * cl.a + cl.rgb;

    // ---- 5a. the beam itself: closest approach between the view ray and the beam axis
    {
        vec3 w0 = ro - LAMP;
        float bb = dot(rd, gBeam), dd = dot(rd, w0), ee = dot(gBeam, w0);
        float den = max(1.0 - bb * bb, 1e-4);
        float sc = max((ee - bb * dd) / den, 0.0);           // distance along the beam
        float tc = max(bb * sc - dd, 0.0);                   // distance along the view ray
        float dist = length(w0 + rd * tc - gBeam * sc);
        float wd = 0.16 + sc * 0.062;                        // the beam widens as it goes
        float g = exp(-dist * dist / (wd * wd)) * (0.16 / wd) / sqrt(den);
        g *= exp(-sc * 0.022) * ss(gBeamEnd + 1.5, gBeamEnd - 1.5, sc);
        g *= step(tc, tSolid) * mix(1.0, cl.a, ss(2.6, 1.0, ro.y + rd.y * tc));
        col += vec3(1.0, 0.66, 0.30) * min(g, 3.0) * (1.3 + 1.2 * uPointer.w);   // hold the button: the keeper signals

        // 5b. the lamp: a small sun, flaring when the beam swings towards us
        float dl = length(cross(rd, LAMP - ro));
        float toward = pow(max(dot(gBeam, normalize(ro - LAMP)), 0.0), 24.0);
        col += vec3(1.0, 0.62, 0.26) * (0.010 + 0.012 * uPointer.w + 0.25 * toward) / (dl * dl + 0.006);
    }

    // ---- 5c. finishing: fade in, vignette, tone map (ACES fit), gamma, grain
    col *= ss(0.0, 2.5, t);
    col *= 1.0 - 0.28 * dot(uv * vec2(0.5, 0.75), uv * vec2(0.5, 0.75));
    col *= 1.15;
    col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
    col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));
    col += (hash21(gl_FragCoord.xy + fract(t * 7.0) * 113.0) - 0.5) * 0.018;
    fragColor = vec4(col, 1.0);
}

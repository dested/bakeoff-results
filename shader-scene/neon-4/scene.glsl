#version 300 es
precision highp float;

// ============================================================================
//  MIDNIGHT CROSSING (Fumikiri)
//  One fragment shader, one single pass, one unforgettable winter moment.
//
//  Designed so another programmer or shader artist can read and learn from it:
//    1. Exact Circular-Arc Track Frame (s, u, v):
//       Maps 3D world space distortion-free onto a 40m-radius curved track so
//       steel I-rails, wooden sleepers, catenary gantries, and a 6-car sleeper
//       train follow the curve with exact Euclidean distances.
//    2. Modular Signed Distance Fields (SDFs):
//       Snowy mountain road with tire ruts, timber plank crossing deck, dual
//       railway crossing posts with pivoting striped barrier arms, leaning
//       wooden utility pole with climbing rungs & gooseneck sodium lamp,
//       aerodynamic 6-car train with pantograph, snow-laden spruce valley.
//    3. Analytical Anti-Aliased Overhead Wires & 3D Parallax Train Cabins:
//       Sagging power & catenary lines are shaded analytically via ray-segment
//       distance (zero aliasing). Recessed train windows evaluate multi-layer
//       cabin parallax (warm ceiling lights, seats, swaying commuter straps).
//    4. Sphere-Clipped Volumetric Beams & Filmic Twilight Shading:
//       Every volumetric cone (streetlamp, twin locomotive headlights, pointer
//       handheld lantern) clips its integration interval analytically to its
//       bounding sphere for silky-smooth shafts with zero dither banding.
// ============================================================================

uniform vec2 u_resolution;
uniform float u_time;
uniform vec4 u_mouse; // xy: pointer px (y-up), z: lantern active 0..1, w: boost 0..1

out vec4 fragColor;

// ----------------------------------------------------------------------------
// Constants & Material IDs
// ----------------------------------------------------------------------------
const float PI  = 3.14159265359;
const float TAU = 6.28318530718;

const float MAX_DIST = 115.0;
const float SURF_EPS = 0.0014;

// Exact circular-arc railway geometry:
// Track centerline passes through world (0, 0) at s = 0, curving gracefully
// deep into the left-center alpine valley (s < 0) and sweeping boldly across
// the right foreground-midground (s > 0).
const float TRACK_R  = 40.0;
const vec2  TRACK_C  = vec2(15.0, 37.0809924);   // |TRACK_C| == 40.0
const vec2  TRACK_N0 = vec2(-0.375, -0.92702481); // outward radial (+u, toward camera)
const vec2  TRACK_T0 = vec2( 0.92702481, -0.375); // tangent (+s, left -> right)
const float RAIL_Y   = 0.24;

// Foreground-left leaning wooden utility pole & gooseneck sodium streetlamp
const vec3 LAMP_POLE_POS = vec3(-3.85, 0.0, -4.35);
const vec3 LAMP_BULB_POS = vec3(-2.32, 4.90, -3.72);

// 6-car night sleeper train specifications
const int   TRAIN_CARS  = 6;
const float CAR_LEN     = 11.2;
const float CAR_GAP     = 0.55;
const float CAR_PITCH   = CAR_LEN + CAR_GAP;
const float TRAIN_LEN   = float(TRAIN_CARS) * CAR_PITCH - CAR_GAP;
const float TRAIN_SPEED = 13.2; // majestic ~48 km/h mountain express
const float CYCLE_LEN   = 33.0; // seconds per alternating-direction cycle

// Material identifiers
const float MAT_SNOW        = 1.0;
const float MAT_RAIL        = 2.0;
const float MAT_WOOD        = 3.0;
const float MAT_DARK_METAL  = 4.0;
const float MAT_CROSSBUCK   = 5.0;
const float MAT_GATE_ARM    = 6.0;
const float MAT_RED_LENS    = 7.0;
const float MAT_LAMP_BULB   = 8.0;
const float MAT_PINE        = 9.0;
const float MAT_TRAIN_BODY  = 10.0;
const float MAT_TRAIN_WIN   = 11.0;
const float MAT_TRAIN_LIGHT = 12.0;
const float MAT_CONCRETE    = 13.0;

// ----------------------------------------------------------------------------
// Per-Frame Narrative State (computed once per fragment)
// ----------------------------------------------------------------------------
struct SceneState {
    float t;
    float ct;             // cycle-local time [0..CYCLE_LEN)
    float cycleIdx;       // 0, 1, 2... (even = L->R, odd = R->L)
    float dir;            // +1 left-to-right, -1 right-to-left
    float alarmOn;        // 0..1 crossing warning active
    float flashL;         // 0..1 left crimson lens brightness
    float flashR;         // 0..1 right crimson lens brightness
    float gateClosed;     // 0 = upright, 1 = lowered horizontally across lane
    float trainHeadS;     // arc coordinate s of locomotive front nose
    float trainTailS;     // arc coordinate s of rear observation end
    float trainActive;    // 1 if train is within visible valley corridor
    float trainNear;      // 0..1 proximity to crossing (tremor & snow wake)
    float sparkIntensity; // 0..1 electric cyan pantograph arc intensity
    vec3  sparkPos;       // world position of pantograph arc contact
    vec3  headPosL;       // left locomotive headlight world pos
    vec3  headPosR;       // right locomotive headlight world pos
    vec3  headDir;        // headlight beam direction
    vec3  tailPosL;       // left rear ruby taillight world pos
    vec3  tailPosR;       // right rear ruby taillight world pos
    vec3  tailDir;        // taillight backward direction
    vec3  nearPostPos;    // foreground-right crossing post anchor
    vec3  farPostPos;     // midground-left crossing post anchor
    vec3  nearLampL;      // exact world pos of near-post left red lens
    vec3  nearLampR;      // exact world pos of near-post right red lens
    vec3  farLampL;       // exact world pos of far-post left red lens
    vec3  farLampR;       // exact world pos of far-post right red lens
};

SceneState S;

// ----------------------------------------------------------------------------
// Math, Hashing & Procedural Noise Helpers
// ----------------------------------------------------------------------------
mat2 rot2(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, -s, s, c);
}

float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
}

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

vec3 hash33(vec3 p3) {
    p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yxz + 33.33);
    return fract((p3.xxy + p3.yxx) * p3.zyx);
}

float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    // Quintic C2-continuous interpolation eliminates grid facet creases on smooth snowdrifts
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(
        mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
        mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
        u.y
    );
}

float fbm2(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
        v += a * vnoise(p);
        p = m * p * 2.03 + vec2(17.1, 31.7);
        a *= 0.5;
    }
    return v;
}

// Ridged noise for crisp jagged alpine snow peaks on the twilight horizon
float ridgedFbm(vec2 p) {
    float v = 0.0, a = 0.55;
    for (int i = 0; i < 4; i++) {
        float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
        v += a * n * n;
        p = p * 2.15 + vec2(13.4, 7.2);
        a *= 0.48;
    }
    return v;
}

float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

float smax(float a, float b, float k) {
    return -smin(-a, -b, k);
}

// ----------------------------------------------------------------------------
// Exact Circular-Arc Track Coordinate Transforms
// ----------------------------------------------------------------------------
vec3 worldToTrack(vec3 p) {
    vec2 d  = p.xz - TRACK_C;
    float s = atan(dot(d, TRACK_T0), dot(d, TRACK_N0)) * TRACK_R;
    float u = length(d) - TRACK_R;
    return vec3(s, u, p.y - RAIL_Y);
}

vec3 trackToWorld(float s, float u, float v) {
    float a = s / TRACK_R;
    vec2 radial = TRACK_N0 * cos(a) + TRACK_T0 * sin(a);
    vec2 xz = TRACK_C + radial * (TRACK_R + u);
    return vec3(xz.x, RAIL_Y + v, xz.y);
}

vec3 trackTangent(float s) {
    float a = s / TRACK_R;
    vec2 tg = -TRACK_N0 * sin(a) + TRACK_T0 * cos(a);
    return vec3(tg.x, 0.0, tg.y);
}

// Crossing post local frames:
// Near post: +X right along track, +Z facing camera
// Far post:  +X left along track (so its arm reaches right across the far lane), +Z facing camera
vec3 toNearPost(vec3 p) {
    vec3 d = p - S.nearPostPos;
    return vec3(dot(d.xz, TRACK_T0), d.y, dot(d.xz, TRACK_N0));
}

vec3 toFarPost(vec3 p) {
    vec3 d = p - S.farPostPos;
    return vec3(-dot(d.xz, TRACK_T0), d.y, dot(d.xz, TRACK_N0));
}

// ----------------------------------------------------------------------------
// Signed Distance Primitives
// ----------------------------------------------------------------------------
float sdBox(vec3 p, vec3 b) {
    vec3 q = abs(p) - b;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdRoundBox(vec3 p, vec3 b, float r) {
    vec3 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
    vec3 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - r;
}

float sdCylinderY(vec3 p, float h, float r) {
    vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h);
    return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}

float sdConeCapped(vec3 p, float h, float r1, float r2) {
    vec2 q = vec2(length(p.xz), p.y);
    vec2 k1 = vec2(r2, h);
    vec2 k2 = vec2(r2 - r1, 2.0 * h);
    vec2 ca = vec2(q.x - min(q.x, (q.y < 0.0) ? r1 : r2), abs(q.y) - h);
    vec2 cb = q - k1 + k2 * clamp(dot(k1 - q, k2) / dot(k2, k2), 0.0, 1.0);
    float s = (cb.x < 0.0 && ca.y < 0.0) ? -1.0 : 1.0;
    return s * sqrt(min(dot(ca, ca), dot(cb, cb)));
}

vec2 opU(vec2 a, vec2 b) {
    return (a.x < b.x) ? a : b;
}

// ----------------------------------------------------------------------------
// Initialize Narrative State for Time `t`
// ----------------------------------------------------------------------------
void initSceneState(float t) {
    S.t = t;
    S.cycleIdx = floor(t / CYCLE_LEN);
    S.ct = mod(t, CYCLE_LEN);
    S.dir = (mod(S.cycleIdx, 2.0) < 0.5) ? 1.0 : -1.0;

    // Crossing alarm activates at 2.4s (visible within the very first 5 seconds!)
    S.alarmOn = smoothstep(2.3, 2.55, S.ct) * (1.0 - smoothstep(26.6, 27.1, S.ct));

    // Alternating incandescent halogen crossing lamps (1.25 Hz => 2.5 strikes/s)
    float blinkPhase = (S.ct - 2.4) * 1.25 * TAU;
    float waveL = 0.5 + 0.5 * sin(blinkPhase);
    float waveR = 0.5 - 0.5 * sin(blinkPhase);
    S.flashL = S.alarmOn * pow(smoothstep(0.12, 0.94, waveL), 1.5);
    S.flashR = S.alarmOn * pow(smoothstep(0.12, 0.94, waveR), 1.5);

    // Striped barrier arm lowers (3.5s -> 7.8s) with damped mechanical settle,
    // then rises cleanly (26.4s -> 29.8s).
    float downT = clamp((S.ct - 3.5) / 4.3, 0.0, 1.0);
    float downEase = downT * downT * (3.0 - 2.0 * downT);
    float bounceT = max(0.0, S.ct - 7.75);
    float bounce = exp(-bounceT * 4.2) * sin(bounceT * 14.0) * 0.032
                 * step(7.75, S.ct) * (1.0 - smoothstep(10.0, 11.0, S.ct));
    float upEase = smoothstep(26.4, 29.8, S.ct);
    S.gateClosed = clamp(downEase - bounce - upEase, 0.0, 1.05);

    // Majestic 6-car night sleeper motion along the curved valley tracks:
    // Locomotive nose crosses s = 0 at ct = 13.7s; tail clears s = 0 at ct = 19.0s;
    // Ruby taillights recede deep into the pines through ct = 25s!
    float sSigned = (S.ct - 13.7) * TRAIN_SPEED;
    S.trainHeadS = S.dir * sSigned;
    S.trainTailS = S.trainHeadS - S.dir * TRAIN_LEN;

    float sMin = min(S.trainHeadS, S.trainTailS);
    float sMax = max(S.trainHeadS, S.trainTailS);
    S.trainActive = (sMax > -96.0 && sMin < 62.0) ? 1.0 : 0.0;

    float distToZero = max(0.0, max(sMin, -sMax));
    S.trainNear = exp(-distToZero * distToZero * 0.009);

    // Exact world positions for twin locomotive headlights & rear ruby taillights
    float noseLead = S.dir * 0.30;
    S.headPosL = trackToWorld(S.trainHeadS + noseLead,  0.58, 1.16);
    S.headPosR = trackToWorld(S.trainHeadS + noseLead, -0.58, 1.16);
    S.headDir  = normalize(S.dir * trackTangent(S.trainHeadS) + vec3(0.0, -0.055, 0.0));

    float tailLead = -S.dir * 0.30;
    S.tailPosL = trackToWorld(S.trainTailS + tailLead,  0.60, 1.16);
    S.tailPosR = trackToWorld(S.trainTailS + tailLead, -0.60, 1.16);
    S.tailDir  = normalize(-S.dir * trackTangent(S.trainTailS));

    // Electric cyan pantograph arc sparks on Car 2 roof gliding along the overhead wire!
    // Guaranteed crisp bursts when the pantograph passes through the center crossing frame
    // plus intermittent organic crackles along the corridor.
    float pantoS = S.trainHeadS - S.dir * (CAR_PITCH * 1.35);
    S.sparkPos = trackToWorld(pantoS, 0.0, 4.78);
    float pantoVis = smoothstep(26.0, 10.0, abs(pantoS));
    float spCell = floor(t * 7.5);
    float spFrac = fract(t * 7.5);
    float spGate = step(0.62, hash11(spCell + S.cycleIdx * 19.3));
    float spEnv  = exp(-spFrac * 5.2) * smoothstep(0.0, 0.06, spFrac);
    // Hero dramatic electric arc burst right as the pantograph crosses near center (s ~ -1.5m)
    float heroBurst = exp(-pow((abs(pantoS) - 1.2) * 0.65, 2.0)) * (0.7 + 0.3 * sin(t * 95.0));
    S.sparkIntensity = clamp(pantoVis * (spGate * spEnv * 0.85 + heroBurst * 0.95), 0.0, 1.2);

    // Near-right and far-left crossing posts
    S.nearPostPos = trackToWorld( 2.80,  2.70, -RAIL_Y);
    S.farPostPos  = trackToWorld(-2.75, -2.85, -RAIL_Y);

    vec3 tAxis = vec3(TRACK_T0.x, 0.0, TRACK_T0.y);
    vec3 nAxis = vec3(TRACK_N0.x, 0.0, TRACK_N0.y);
    S.nearLampL = S.nearPostPos + vec3(0.0, 2.06, 0.0) - tAxis * 0.35 + nAxis * 0.19;
    S.nearLampR = S.nearPostPos + vec3(0.0, 2.06, 0.0) + tAxis * 0.35 + nAxis * 0.19;
    S.farLampL  = S.farPostPos  + vec3(0.0, 2.06, 0.0) + tAxis * 0.35 + nAxis * 0.19;
    S.farLampR  = S.farPostPos  + vec3(0.0, 2.06, 0.0) - tAxis * 0.35 + nAxis * 0.19;
}

// ----------------------------------------------------------------------------
// Snow Terrain & Snowy Mountain Lane Heightfield (smooth, crease-free!)
// ----------------------------------------------------------------------------
float roadCenterX(float z) {
    return 0.48 * sin(z * 0.14) * smoothstep(0.0, 4.5, abs(z));
}

float groundHeight(vec2 xz, float uTrack, float sTrack) {
    float h = 0.14 * sin(xz.x * 0.10 + 0.4) * cos(xz.y * 0.085 - 0.3);
    h += 0.09 * vnoise(xz * 0.34);

    float rx = xz.x - roadCenterX(xz.y);
    float roadMask = smoothstep(3.0, 1.35, abs(rx));
    float ruts = -0.062 * (exp(-pow((rx - 0.72) * 2.7, 2.0)) + exp(-pow((rx + 0.72) * 2.7, 2.0)));
    float berm = 0.24 * exp(-pow((abs(rx) - 2.65) * 0.95, 2.0)) * smoothstep(1.4, 3.3, abs(uTrack));

    float ballast = 0.16 * smoothstep(2.5, 1.0, abs(uTrack));
    float crossMask = smoothstep(3.4, 1.6, abs(sTrack)) * smoothstep(2.8, 1.15, abs(uTrack));
    float valleySlope = 0.036 * max(0.0, abs(uTrack) - 5.5) + 0.013 * max(0.0, xz.y - 12.0);

    float roadLevel = 0.03 + ruts;
    h = mix(h + berm + valleySlope, roadLevel, roadMask * smoothstep(1.8, 4.8, abs(uTrack)));
    // Smooth max prevents any sharp ridge crease along the snowbank shoulder!
    h = smax(h, ballast - 0.045, 0.10);
    h = mix(h, RAIL_Y - 0.052, crossMask);
    return h;
}

// ----------------------------------------------------------------------------
// Railway Crossing Signal Post (Fumikiri) SDF
// Exact bounding-volume cull (`dBound < bestD`) ensures zero fake bounding shells!
// ----------------------------------------------------------------------------
vec2 sdCrossingPost(vec3 p, float isNear, float bestD) {
    float dBound = sdBox(p - vec3(-1.35, 2.20, 0.12), vec3(2.45, 2.55, 0.48));
    if (dBound >= bestD) return vec2(1e5, MAT_DARK_METAL);

    vec2 res = vec2(1e5, MAT_DARK_METAL);

    // Concrete plinth half-buried in snowbank
    float plinth = sdRoundBox(p - vec3(0.0, 0.18, 0.0), vec3(0.24, 0.24, 0.24), 0.04);
    res = opU(res, vec2(plinth, MAT_CONCRETE));

    // Vertical steel signal mast + top cap + fresh snow cap
    float mast = sdCylinderY(p - vec3(0.0, 1.78, 0.0), 1.62, 0.068);
    float cap  = sdCylinderY(p - vec3(0.0, 3.43, 0.0), 0.03, 0.098);
    res = opU(res, vec2(min(mast, cap), MAT_DARK_METAL));
    float capSnow = length((p - vec3(0.0, 3.49, 0.0)) * vec3(1.0, 2.2, 1.0)) - 0.088;
    res = opU(res, vec2(capSnow, MAT_SNOW));

    // Iconic white/crimson-bordered X Crossbuck sign at y = 2.74
    vec3 pc = p - vec3(0.0, 2.74, 0.095);
    vec3 pc1 = pc; pc1.xy *= rot2( 0.72);
    vec3 pc2 = pc; pc2.xy *= rot2(-0.72);
    float blade1 = sdRoundBox(pc1, vec3(0.62, 0.092, 0.018), 0.01);
    float blade2 = sdRoundBox(pc2, vec3(0.62, 0.092, 0.018), 0.01);
    res = opU(res, vec2(min(blade1, blade2), MAT_CROSSBUCK));

    // Lamp crossbar & twin hooded circular housings facing +Z (camera)
    float bar = sdBox(p - vec3(0.0, 2.06, 0.055), vec3(0.42, 0.038, 0.042));
    res = opU(res, vec2(bar, MAT_DARK_METAL));

    vec3 pl = p - vec3(0.0, 2.06, 0.10);
    pl.x = abs(pl.x) - 0.35;
    float backing = max(length(pl.xy) - 0.215, abs(pl.z + 0.015) - 0.022);
    float drum    = max(length(pl.xy) - 0.145, abs(pl.z - 0.025) - 0.055);
    float hoodOut = max(length(pl.xy) - 0.156, abs(pl.z - 0.12) - 0.095);
    float hoodIn  = length(pl.xy) - 0.130;
    float hood    = max(max(hoodOut, -hoodIn), -pl.y - 0.02);
    res = opU(res, vec2(min(min(backing, drum), hood), MAT_DARK_METAL));

    // Subtle snow frosting resting atop each overhanging lamp visor
    float visorSnow = max(max(length(pl.xy - vec2(0.0, 0.03)) - 0.144, abs(pl.z - 0.11) - 0.072), -(pl.y - 0.11));
    res = opU(res, vec2(visorSnow, MAT_SNOW));

    // Domed crimson Fresnel glass lens
    float lens = length((pl - vec3(0.0, 0.0, 0.082)) * vec3(1.0, 1.0, 2.0)) - 0.122;
    res = opU(res, vec2(lens, MAT_RED_LENS));

    // Barrier hinge box & motor housing
    float hinge = sdRoundBox(p - vec3(0.0, 1.04, 0.12), vec3(0.16, 0.17, 0.14), 0.03);
    res = opU(res, vec2(hinge, MAT_DARK_METAL));

    // Pivoting red-and-white diagonal-striped boom barrier arm
    float armAngle = mix(1.36, 0.015, S.gateClosed);
    vec3 pa = p - vec3(0.0, 1.04, 0.22);
    pa.xy *= rot2(armAngle);

    float armBar = sdRoundBox(pa - vec3(-1.78, 0.0, 0.0), vec3(1.78, 0.044, 0.028), 0.015);
    res = opU(res, vec2(armBar, MAT_GATE_ARM));

    // Counterweight rods & iron drums
    float cwRod  = sdBox(pa - vec3(0.38, 0.0, 0.0), vec3(0.40, 0.03, 0.025));
    vec3 pw      = pa - vec3(0.72, 0.0, 0.0);
    float cwDrum = max(length(pw.xy) - 0.155, abs(pw.z) - 0.08);
    res = opU(res, vec2(min(cwRod, cwDrum), MAT_DARK_METAL));

    // Suspended glowing red safety marker lights along the near barrier arm
    if (isNear > 0.5 && pa.x < -0.55 && pa.x > -3.3) {
        vec3 pm = pa - vec3(-1.1, -0.072, 0.0);
        pm.x = mod(pm.x + 0.55, 1.1) - 0.55;
        res = opU(res, vec2(length(pm) - 0.032, MAT_RED_LENS));
    }

    return res;
}

// ----------------------------------------------------------------------------
// Leaning Cedar Utility Pole, Climbing Rungs & Gooseneck Sodium Streetlamp
// ----------------------------------------------------------------------------
vec2 sdStreetLamp(vec3 p, float bestD) {
    vec3 q = p - LAMP_POLE_POS;
    float dBound = sdBox(q - vec3(0.40, 3.45, 0.30), vec3(1.68, 3.65, 0.88));
    if (dBound >= bestD) return vec2(1e5, MAT_WOOD);

    vec2 res = vec2(1e5, MAT_WOOD);

    // Slightly leaning aged cedar timber pole
    vec3 qp = q;
    qp.x -= q.y * 0.020;
    float poleR = mix(0.135, 0.092, clamp(q.y / 6.8, 0.0, 1.0));
    float pole  = sdCylinderY(qp - vec3(0.0, 3.4, 0.0), 3.5, poleR);
    res = opU(res, vec2(pole, MAT_WOOD));

    // Alternating iron utility climbing rungs mounted up the pole!
    if (q.y > 1.3 && q.y < 5.2 && length(qp.xz) < 0.35) {
        float rungIdx = floor(q.y / 0.48);
        float ry = mod(q.y, 0.48) - 0.24;
        float side = (mod(rungIdx, 2.0) < 0.5) ? 1.0 : -1.0;
        float rung = sdCapsule(vec3(qp.x, ry, qp.z), vec3(side * 0.08, 0.0, 0.0), vec3(side * 0.24, 0.0, 0.0), 0.014);
        res = opU(res, vec2(rung, MAT_DARK_METAL));
    }

    // Upper wooden cross-arm + snow cap + white ceramic bell insulators
    float crossArm = sdBox(qp - vec3(0.0, 5.95, 0.0), vec3(1.05, 0.068, 0.068));
    res = opU(res, vec2(crossArm, MAT_WOOD));
    float armSnow = sdRoundBox(qp - vec3(0.0, 6.03, 0.0), vec3(1.02, 0.032, 0.058), 0.02);
    res = opU(res, vec2(armSnow, MAT_SNOW));

    vec3 qi = qp - vec3(0.0, 6.08, 0.0);
    qi.x = abs(qi.x) - 0.82;
    res = opU(res, vec2(sdCylinderY(qi, 0.075, 0.048), MAT_CONCRETE));

    // Curved steel gooseneck bracket & diagonal brace strut
    vec3 armStart = LAMP_POLE_POS + vec3(0.10, 4.68, 0.04);
    vec3 armMid   = mix(armStart, LAMP_BULB_POS, 0.56) + vec3(0.0, 0.46, 0.0);
    vec3 armEnd   = LAMP_BULB_POS + vec3(0.0, 0.14, 0.0);
    float pipe1 = sdCapsule(p, armStart, armMid, 0.034);
    float pipe2 = sdCapsule(p, armMid, armEnd, 0.030);
    float strut = sdCapsule(p, LAMP_POLE_POS + vec3(0.08, 4.08, 0.03), mix(armStart, armMid, 0.72), 0.022);
    res = opU(res, vec2(min(min(pipe1, pipe2), strut), MAT_DARK_METAL));

    // Fluted enameled conical reflector hood + snow drift cap + sodium glass bulb
    vec3 pl = p - LAMP_BULB_POS;
    float shade = sdConeCapped(pl - vec3(0.0, 0.12, 0.0), 0.095, 0.31, 0.075);
    res = opU(res, vec2(shade, MAT_DARK_METAL));
    float shadeSnow = sdConeCapped(pl - vec3(0.0, 0.155, 0.0), 0.06, 0.27, 0.065);
    res = opU(res, vec2(shadeSnow, MAT_SNOW));

    float bulb = length((pl - vec3(0.0, -0.025, 0.0)) * vec3(1.0, 0.78, 1.0)) - 0.105;
    res = opU(res, vec2(bulb, MAT_LAMP_BULB));

    return res;
}

// ----------------------------------------------------------------------------
// Track Infrastructure: Steel Rails, Wooden Ties, Plank Deck & Catenary Masts
// ----------------------------------------------------------------------------
vec2 sdTrackInfra(vec3 tr) {
    vec2 res = vec2(1e5, MAT_RAIL);
    float s = tr.x, u = tr.y, v = tr.z;

    if (abs(u) < 1.38 && v > -0.35 && v < 0.35) {
        float ru   = abs(u) - 0.72;
        float head = sdBox(vec3(0.0, v + 0.028, ru), vec3(1.0, 0.030, 0.044));
        float web  = sdBox(vec3(0.0, v + 0.098, ru), vec3(1.0, 0.072, 0.018));
        float foot = sdBox(vec3(0.0, v + 0.158, ru), vec3(1.0, 0.020, 0.064));
        res = opU(res, vec2(min(min(head, web), foot), MAT_RAIL));

        if (abs(s) > 2.25) {
            float sr  = mod(s + 0.34, 0.68) - 0.34;
            float tie = sdBox(vec3(sr, v + 0.205, u), vec3(0.11, 0.06, 1.14));
            res = opU(res, vec2(tie, MAT_WOOD));
        } else {
            float deck = sdBox(vec3(s, v + 0.068, u), vec3(2.35, 0.052, 1.18));
            float groove = sdBox(vec3(s, v + 0.02, abs(u) - 0.635), vec3(2.4, 0.045, 0.048));
            res = opU(res, vec2(max(deck, -groove), MAT_WOOD));
        }
    }

    // Trackside steel catenary gantries on the far side (u = -2.65m), every 18m
    float mastPeriod = 18.0;
    float sMast = mod(s + 11.0 + 0.5 * mastPeriod, mastPeriod) - 0.5 * mastPeriod;
    if (abs(u + 1.35) < 2.2 && v > -0.5 && v < 6.2) {
        float hPole    = sdBox(vec3(sMast, v - 2.9, u + 2.65), vec3(0.095, 3.15, 0.105));
        float upperArm = sdCapsule(vec3(sMast, v, u), vec3(0.0, 5.62, -2.58), vec3(0.0, 5.16, 0.18), 0.036);
        float lowerArm = sdCapsule(vec3(sMast, v, u), vec3(0.0, 4.72, -2.58), vec3(0.0, 4.82, 0.18), 0.030);
        float dropper  = sdCapsule(vec3(sMast, v, u), vec3(0.0, 5.16, 0.0), vec3(0.0, 4.82, 0.0), 0.018);
        res = opU(res, vec2(min(min(hPole, dropper), min(upperArm, lowerArm)), MAT_DARK_METAL));
    }

    return res;
}

// ----------------------------------------------------------------------------
// Illuminated 6-Car Night Sleeper Train SDF
// ----------------------------------------------------------------------------
vec2 sdTrain(vec3 tr, float bestD) {
    if (S.trainActive < 0.5) return vec2(1e5, MAT_TRAIN_BODY);

    float sFromHead = (S.trainHeadS - tr.x) * S.dir;
    float dBounds = max(
        max(abs(tr.y) - 1.55, abs(tr.z - 2.40) - 2.55),
        max(-sFromHead - 0.55, sFromHead - TRAIN_LEN - 0.55)
    );
    if (dBounds >= bestD) {
        return vec2(1e5, MAT_TRAIN_BODY);
    }

    vec2 res = vec2(1e5, MAT_TRAIN_BODY);
    float u = tr.y;
    float v = tr.z;

    float carIdx = clamp(floor(sFromHead / CAR_PITCH), 0.0, float(TRAIN_CARS - 1));
    float sc = sFromHead - (carIdx + 0.5) * CAR_PITCH + 0.5 * CAR_GAP;
    float halfLen = 0.5 * CAR_LEN;

    // Sculpted beveled coach body + curved stainless roof crown
    float lowerBody = sdRoundBox(vec3(sc, v - 2.12, u), vec3(halfLen, 1.38, 1.36), 0.14);
    float roofCrown = sdRoundBox(vec3(sc, v - 3.36, u), vec3(halfLen - 0.08, 0.36, 1.18), 0.22);
    float body = min(lowerBody, roofCrown);

    // Classic sloped aerodynamic locomotive nose & rear observation end
    if (carIdx < 0.5 && sc < -halfLen + 1.95) {
        float slant = dot(vec2(sc + halfLen - 0.24, v - 1.72), normalize(vec2(-0.88, 0.47)));
        body = max(body, slant - 0.28);
    }
    if (carIdx > float(TRAIN_CARS) - 1.5 && sc > halfLen - 1.95) {
        float slant = dot(vec2(-(sc - halfLen) - 0.24, v - 1.72), normalize(vec2(-0.88, 0.47)));
        body = max(body, slant - 0.28);
    }

    // Recessed panoramic passenger windows (5 wide windows per coach)
    float winDist = 1e5;
    if (abs(sc) < halfLen - 0.85 && v > 1.78 && v < 3.05) {
        float sw = mod(sc + 0.96, 1.92) - 0.96;
        float winCut = sdRoundBox(vec3(sw, v - 2.40, abs(u) - 1.37), vec3(0.76, 0.42, 0.11), 0.06);
        body = max(body, -winCut);
        float pane = sdBox(vec3(sw, v - 2.40, abs(u) - 1.31), vec3(0.77, 0.43, 0.025));
        winDist = min(winDist, pane);
    }

    // Sloped front cab windshield & rear observation glass flush-cut to the nose slant!
    if (carIdx < 0.5 && sc < -halfLen + 1.45) {
        float slant = dot(vec2(sc + halfLen - 0.24, v - 1.72), normalize(vec2(-0.88, 0.47)));
        float cabCut = sdRoundBox(vec3(sc + halfLen - 0.42, v - 2.46, u), vec3(0.55, 0.34, 0.98), 0.05);
        body = max(body, -max(cabCut, -(slant - 0.22)));
        float cabWin = max(sdRoundBox(vec3(sc + halfLen - 0.48, v - 2.46, u), vec3(0.52, 0.33, 0.96), 0.05), slant - 0.265);
        winDist = min(winDist, cabWin);
    }
    if (carIdx > float(TRAIN_CARS) - 1.5 && sc > halfLen - 1.45) {
        float slant = dot(vec2(-(sc - halfLen) - 0.24, v - 1.72), normalize(vec2(-0.88, 0.47)));
        float rearCut = sdRoundBox(vec3(sc - halfLen + 0.42, v - 2.46, u), vec3(0.55, 0.34, 0.98), 0.05);
        body = max(body, -max(rearCut, -(slant - 0.22)));
        float rearWin = max(sdRoundBox(vec3(sc - halfLen + 0.48, v - 2.46, u), vec3(0.52, 0.33, 0.96), 0.05), slant - 0.265);
        winDist = min(winDist, rearWin);
    }

    // Articulated dark rubber gangway bellows between cars
    if (sFromHead > 2.0 && sFromHead < TRAIN_LEN - 2.0) {
        float sGap = mod(sFromHead + 0.5 * CAR_GAP, CAR_PITCH) - 0.5 * CAR_GAP;
        float bellows = sdRoundBox(vec3(sGap, v - 2.15, u), vec3(0.36, 1.24, 1.02), 0.08);
        body = min(body, bellows);
    }

    // Streamlined roof HVAC units
    float acPod = sdRoundBox(vec3(abs(sc) - 2.4, v - 3.78, u), vec3(1.12, 0.15, 0.68), 0.05);
    body = min(body, acPod);

    // Dark undercarriage bogies, lower skirt & V-snowplow
    float bogie = sdBox(vec3(abs(sc) - 3.6, v - 0.44, u), vec3(1.15, 0.32, 0.98));
    float skirt = sdBox(vec3(sc, v - 0.58, u), vec3(2.15, 0.24, 1.12));
    float under = min(bogie, skirt);
    if (carIdx < 0.5 && sc < -halfLen + 1.15) {
        float plow = sdBox(vec3(sc + halfLen - 0.14, v - 0.46, u), vec3(0.42, 0.35, 1.18));
        under = min(under, plow);
    }

    res = opU(res, vec2(body * 0.78, MAT_TRAIN_BODY));
    res = opU(res, vec2(under * 0.85, MAT_DARK_METAL));
    res = opU(res, vec2(winDist * 0.85, MAT_TRAIN_WIN));

    // Recessed twin locomotive headlights + classic illuminated nose headmark badge + rear ruby taillights
    if (carIdx < 0.5 && sc < -halfLen + 0.85) {
        float hl = length(vec3(sc + halfLen - 0.04, v - 1.16, abs(u) - 0.58)) - 0.145;
        float badge = sdRoundBox(vec3(sc + halfLen - 0.06, v - 1.56, u), vec3(0.08, 0.14, 0.26), 0.03);
        res = opU(res, vec2(min(hl, badge), MAT_TRAIN_LIGHT));
    }
    if (carIdx > float(TRAIN_CARS) - 1.5 && sc > halfLen - 0.85) {
        float tl = length(vec3(sc - halfLen + 0.04, v - 1.16, abs(u) - 0.60)) - 0.135;
        res = opU(res, vec2(tl, MAT_TRAIN_LIGHT));
    }

    // Diamond scissor pantograph on Car 2 roof touching the overhead contact wire
    if (abs(carIdx - 1.0) < 0.5 && v > 3.55 && abs(sc + 1.5) < 1.45) {
        vec3 pp = vec3(sc + 1.5, v, u);
        float p1 = sdCapsule(pp, vec3(-0.35, 3.72, 0.0), vec3( 0.55, 4.28, 0.0), 0.026);
        float p2 = sdCapsule(pp, vec3( 0.55, 4.28, 0.0), vec3(-0.10, 4.78, 0.0), 0.024);
        float p3 = sdCapsule(pp, vec3( 0.35, 3.72, 0.0), vec3(-0.55, 4.28, 0.0), 0.026);
        float p4 = sdCapsule(pp, vec3(-0.55, 4.28, 0.0), vec3( 0.10, 4.78, 0.0), 0.024);
        float shoe = sdBox(pp - vec3(0.0, 4.78, 0.0), vec3(0.05, 0.025, 0.62));
        res = opU(res, vec2(min(min(min(p1, p2), min(p3, p4)), shoe), MAT_DARK_METAL));
    }

    return res;
}

// ----------------------------------------------------------------------------
// Pointed Snow-Dusted Alpine Spruce Forest (cell-safe, zero clipped edges!)
// ----------------------------------------------------------------------------
vec2 sdPineForest(vec3 p, float uTrack, float sTrack, float gH) {
    if (p.z < -4.0 || p.y > 10.2) return vec2(1e5, MAT_PINE);
    if (abs(uTrack) < 4.6) return vec2(max(4.6 - abs(uTrack), 0.35), MAT_PINE);

    const float cell = 5.6;
    vec2 id = floor(p.xz / cell);
    vec2 gv = p.xz - (id + 0.5) * cell;
    vec2 rnd = hash22(id + vec2(17.3, 43.9));

    // Keep offset + max bough radius strictly inside cell/2 (0.65 + 1.65 = 2.30 < 2.80)
    // so neighboring skipped cells NEVER clip a tree silhouette!
    vec2 offset = (rnd - 0.5) * 1.3;
    vec2 treeXZ = (id + 0.5) * cell + offset;

    vec3 tCheck = worldToTrack(vec3(treeXZ.x, 0.0, treeXZ.y));
    float tRoad = abs(treeXZ.x - roadCenterX(treeXZ.y));
    bool inVistaGap = (treeXZ.x > -8.2 && treeXZ.x < 4.2 && treeXZ.y > -1.0 && treeXZ.y < 18.0);
    if (abs(tCheck.y) < 6.0 || (tRoad < 4.8 && treeXZ.y < 9.0) || treeXZ.y < -3.0 || inVistaGap || hash12(id + 91.1) < 0.25) {
        // Safe distance to nearest cell edge prevents overstepping into adjacent trees
        float toEdge = 0.5 * cell - max(abs(gv.x), abs(gv.y));
        return vec2(max(toEdge + 0.25, 0.45), MAT_PINE);
    }

    vec2 q = gv - offset;
    float r = length(q);
    float treeH = 4.6 + 3.4 * hash12(id + 7.3);
    float y = p.y - (gH - 0.22);

    if (r > 2.2 || y > treeH + 0.5) {
        return vec2(max(r - 1.8, y - treeH), MAT_PINE);
    }

    float trunk = max(r - 0.16, abs(y - treeH * 0.24) - treeH * 0.24);

    // Graceful pointed spruce profile tapering cleanly to r = 0 at the crown spire!
    float yn = clamp(y / treeH, 0.0, 1.0);
    float taper = pow(1.0 - yn, 1.15);
    float angle = atan(q.y, q.x);
    float tierIdx = floor(yn * 6.8);
    float tier = fract(yn * 6.8);
    float boughFlute = 0.18 * sin(angle * 6.0 + id.x * 2.7 + tierIdx * 1.8)
                     + 0.08 * sin(angle * 11.0 - id.y * 3.1);
    float coneR = taper * (1.22 + 0.46 * pow(1.0 - tier, 1.4) + boughFlute);
    float foliage = (r - coneR) * 0.56;
    foliage = max(foliage, max(-y + 0.60, y - treeH));

    float d = min(trunk, foliage);
    return vec2(d, (d == trunk) ? MAT_WOOD : MAT_PINE);
}

// ----------------------------------------------------------------------------
// Complete Scene SDF (`map(p)`) & Fast Exact Shadow SDF (`mapShadow(p)`)
// ----------------------------------------------------------------------------
vec2 map(vec3 p) {
    vec3 tr = worldToTrack(p);
    float gH = groundHeight(p.xz, tr.y, tr.x);

    // 1. Snow-blanketed ground & plowed lane snowdrifts
    vec2 res = vec2((p.y - gH) * 0.72, MAT_SNOW);

    // 2. Curved steel rails, wooden ties, plank crossing deck, catenary gantries
    res = opU(res, sdTrackInfra(tr));

    // 3. Foreground-right & midground-left railway crossing posts (exact bounding cull)
    res = opU(res, sdCrossingPost(toNearPost(p), 1.0, res.x));
    res = opU(res, sdCrossingPost(toFarPost(p), 0.0, res.x));

    // 4. Foreground-left leaning wooden utility pole & warm sodium streetlamp
    res = opU(res, sdStreetLamp(p, res.x));

    // 5. Rustic snow-dusted wooden guardrail along left shoulder of the lane
    float dFenceBound = sdBox(p - vec3(-2.95, 0.45, -6.85), vec3(0.25, 0.65, 4.85));
    if (dFenceBound < res.x) {
        float pz = mod(p.z + 0.95, 1.9) - 0.95;
        float post = sdRoundBox(vec3(p.x + 2.95, p.y - 0.42, pz), vec3(0.068, 0.48, 0.068), 0.016);
        float bar  = sdBox(vec3(p.x + 2.90, p.y - 0.68, p.z + 6.85), vec3(0.038, 0.055, 4.65));
        res = opU(res, vec2(min(post, bar), MAT_WOOD));
    }

    // 6. Illuminated 6-car night sleeper train
    res = opU(res, sdTrain(tr, res.x));

    // 7. Pointed snow-dusted alpine spruce valley forest
    res = opU(res, sdPineForest(p, tr.y, tr.x, gH));

    return res;
}

// Fast, artifact-free shadow caster SDF for the foreground sodium streetlamp:
// excludes distant spruce cells & the streetlamp housing itself so shadow rays
// never intersect fake cell boundaries or the conical lamp shade!
float mapShadow(vec3 p) {
    vec3 tr = worldToTrack(p);
    float gH = groundHeight(p.xz, tr.y, tr.x);
    float d = (p.y - gH) * 0.72;

    // Crossing posts & barrier arms cast crisp real shadows onto the snowy lane!
    d = min(d, sdCrossingPost(toNearPost(p), 1.0, d).x);
    d = min(d, sdCrossingPost(toFarPost(p), 0.0, d).x);

    // Wooden guardrail along left shoulder casts cozy warm-blue snow shadows!
    float dFenceBound = sdBox(p - vec3(-2.95, 0.45, -6.85), vec3(0.25, 0.65, 4.85));
    if (dFenceBound < d) {
        float pz = mod(p.z + 0.95, 1.9) - 0.95;
        float post = sdRoundBox(vec3(p.x + 2.95, p.y - 0.42, pz), vec3(0.068, 0.48, 0.068), 0.016);
        float bar  = sdBox(vec3(p.x + 2.90, p.y - 0.68, p.z + 6.85), vec3(0.038, 0.055, 4.65));
        d = min(d, min(post, bar));
    }

    // Utility pole trunk itself (below gooseneck) casts its silhouette shadow
    vec3 qp = p - LAMP_POLE_POS;
    qp.x -= qp.y * 0.020;
    float pole = sdCylinderY(qp - vec3(0.0, 2.2, 0.0), 2.3, 0.115);
    d = min(d, pole);

    // Passing night train casts a massive dramatic shadow across the snow!
    d = min(d, sdTrain(tr, d).x);
    return d;
}

// ----------------------------------------------------------------------------
// Raymarching, Normals, Soft Shadows & Ambient Occlusion
// ----------------------------------------------------------------------------
vec2 raymarch(vec3 ro, vec3 rd) {
    float t = 0.05;
    float mat = -1.0;
    vec2 h = vec2(1e5, -1.0);
    for (int i = 0; i < 148; i++) {
        vec3 p = ro + rd * t;
        h = map(p);
        float eps = SURF_EPS * (1.0 + 0.075 * t);
        if (h.x < eps) {
            mat = h.y;
            break;
        }
        t += h.x;
        if (t > MAX_DIST) {
            mat = -1.0;
            break;
        }
    }
    // Accept grazing rays that almost grazed the snow terrain at loop end (prevents tiny dark grazing holes!)
    if (mat < 0.0 && t < MAX_DIST && h.x < 0.14) {
        mat = h.y;
    }
    return vec2(t, mat);
}

vec3 calcNormal(vec3 p, float t) {
    float e = max(0.0014, 0.0007 * t);
    vec2 k = vec2(1.0, -1.0);
    return normalize(
        k.xyy * map(p + k.xyy * e).x +
        k.yyx * map(p + k.yyx * e).x +
        k.yxy * map(p + k.yxy * e).x +
        k.xxx * map(p + k.xxx * e).x
    );
}

// Inigo Quilez's improved penumbra soft-shadow march using artifact-free mapShadow(p)
float softShadow(vec3 ro, vec3 rd, float mint, float maxt, float k) {
    float res = 1.0;
    float t = mint;
    float ph = 1e10;
    for (int i = 0; i < 28; i++) {
        float h = mapShadow(ro + rd * t);
        if (h < 0.001) return 0.0;
        float y = h * h / (2.0 * ph);
        float d = sqrt(max(0.0, h * h - y * y));
        res = min(res, k * d / max(0.0, t - y));
        ph = h;
        t += clamp(h, 0.025, 0.55);
        if (res < 0.01 || t > maxt) break;
    }
    return clamp(res, 0.0, 1.0);
}

float calcAO(vec3 pos, vec3 nor) {
    float occ = 0.0;
    float sca = 1.0;
    for (int i = 0; i < 4; i++) {
        float h = 0.045 + 0.16 * float(i);
        float d = max(0.0, map(pos + h * nor).x);
        occ += (h - d) * sca;
        sca *= 0.65;
    }
    return clamp(1.0 - 2.2 * occ, 0.18, 1.0);
}

// ----------------------------------------------------------------------------
// Analytical Anti-Aliased Overhead Power Lines & Curved Catenary Cables
// ----------------------------------------------------------------------------
float rayToSegmentDist(vec3 ro, vec3 rd, vec3 a, vec3 b, out float tRay) {
    vec3 u = rd, v = b - a, w = ro - a;
    float aDot = dot(u, u), bDot = dot(u, v), cDot = dot(v, v);
    float dDot = dot(u, w), eDot = dot(v, w);
    float denom = aDot * cDot - bDot * bDot;
    float sc = 0.0, tc = 0.0;
    if (denom < 1e-6) {
        tc = clamp(eDot / max(cDot, 1e-6), 0.0, 1.0);
    } else {
        sc = (bDot * eDot - cDot * dDot) / denom;
        tc = (aDot * eDot - bDot * dDot) / denom;
        if (tc < 0.0) { tc = 0.0; sc = -dDot / aDot; }
        else if (tc > 1.0) { tc = 1.0; sc = (bDot - dDot) / aDot; }
    }
    tRay = max(0.0, sc);
    return length((ro + u * tRay) - (a + v * tc));
}

float evalOverheadWires(vec3 ro, vec3 rd, float hitDist) {
    if (rd.y < -0.02) return 0.0;
    float alpha = 0.0;
    float pxScale = 1.15 / u_resolution.y;
    float sway = 0.055 * sin(S.t * 1.15) + 0.025 * sin(S.t * 2.4 + 1.0);

    vec3 pStartA = LAMP_POLE_POS + vec3(-0.78, 6.08, 0.0);
    vec3 pStartB = LAMP_POLE_POS + vec3( 0.78, 6.08, 0.0);
    vec3 pEndA   = vec3(10.5, 6.15, 5.5);
    vec3 pEndB   = vec3( 9.5, 5.85, 9.0);

    for (int w = 0; w < 2; w++) {
        vec3 A = (w == 0) ? pStartA : pStartB;
        vec3 B = (w == 0) ? pEndA   : pEndB;
        vec3 prevP = A;
        for (int i = 1; i <= 6; i++) {
            float f = float(i) / 6.0;
            float sag = -0.72 * 4.0 * f * (1.0 - f);
            vec3 curP = mix(A, B, f) + vec3(0.0, sag, sway * 4.0 * f * (1.0 - f));
            float tR;
            float d = rayToSegmentDist(ro, rd, prevP, curP, tR);
            if (tR > 0.5 && tR < hitDist) {
                float rad = max(0.010, tR * pxScale);
                alpha = max(alpha, 1.0 - smoothstep(rad * 0.4, rad * 1.25, d));
            }
            prevP = curP;
        }
    }

    vec3 prevC = trackToWorld(-38.0, 0.0, 4.82);
    vec3 prevM = trackToWorld(-38.0, 0.0, 5.38);
    for (int i = 1; i <= 9; i++) {
        float s = mix(-38.0, 18.0, float(i) / 9.0);
        float spanPhase = fract((s + 11.0) / 18.0);
        float mSag = -0.34 * 4.0 * spanPhase * (1.0 - spanPhase);
        vec3 curC = trackToWorld(s, 0.0, 4.82);
        vec3 curM = trackToWorld(s, 0.0, 5.42 + mSag);

        float tC, tM;
        float dC = rayToSegmentDist(ro, rd, prevC, curC, tC);
        float dM = rayToSegmentDist(ro, rd, prevM, curM, tM);
        if (tC > 0.5 && tC < hitDist) {
            float rad = max(0.009, tC * pxScale);
            alpha = max(alpha, 1.0 - smoothstep(rad * 0.4, rad * 1.25, dC));
        }
        if (tM > 0.5 && tM < hitDist) {
            float rad = max(0.008, tM * pxScale);
            alpha = max(alpha, 0.85 * (1.0 - smoothstep(rad * 0.4, rad * 1.25, dM)));
        }
        prevC = curC;
        prevM = curM;
    }

    return alpha;
}

// ----------------------------------------------------------------------------
// Deep Winter Blue-Hour Sky, Jagged Snowy Alpine Peaks, Distant Village Lights,
// Crescent Moon, Twinkling Stars & Quiet Shooting Star
// ----------------------------------------------------------------------------
vec3 renderSky(vec3 rd) {
    float az = atan(rd.x, rd.z);
    float el = rd.y;

    // Rich velvety midnight-indigo sky grading to electric sapphire & alpine apricot horizon
    vec3 zenith   = vec3(0.005, 0.013, 0.046);
    vec3 midSky   = vec3(0.020, 0.052, 0.158);
    vec3 lowSky   = vec3(0.082, 0.118, 0.245);
    vec3 duskBand = vec3(0.92, 0.40, 0.22);

    vec3 col = mix(lowSky, midSky, smoothstep(0.02, 0.24, max(el, 0.0)));
    col = mix(col, zenith, smoothstep(0.18, 0.58, max(el, 0.0)));

    // Crisp sunset afterglow ribbon tucked behind the distant western alpine valley
    float glowAz = exp(-pow((az + 0.16) * 1.9, 2.0));
    float glowEl = exp(-max(el - 0.045, 0.0) * 15.0) * smoothstep(0.00, 0.075, el);
    col += duskBand * glowAz * glowEl * 0.56;

    // Delicate twilight cirrus cloud streaks softly kissed by rose-gold dusk
    if (el > 0.03) {
        vec2 cUV = rd.xz / (el + 0.18);
        cUV.x += S.t * 0.015;
        float c1 = fbm2(cUV * 0.55 + vec2(0.4, 2.1));
        float c2 = fbm2(cUV * 1.35 - vec2(S.t * 0.010, 0.7));
        float cloud = smoothstep(0.52, 0.85, c1 * 0.65 + c2 * 0.35)
                    * smoothstep(0.04, 0.16, el) * smoothstep(0.65, 0.18, el);
        vec3 cloudCol = mix(vec3(0.06, 0.10, 0.22), vec3(0.65, 0.34, 0.28), glowAz * exp(-el * 4.5));
        col = mix(col, cloudCol, cloud * 0.52);
    }

    // Crisp twinkling winter stars across the midnight vault
    if (el > 0.07) {
        vec2 stUV = vec2(az * 30.0, el * 56.0);
        vec2 stId = floor(stUV);
        vec2 stF  = fract(stUV) - 0.5;
        vec2 rnd  = hash22(stId + 3.1);
        if (rnd.x > 0.70) {
            vec2 off = (rnd - 0.5) * 0.64;
            float d = length(stF - off);
            float twinkle = 0.65 + 0.35 * sin(S.t * (2.0 + rnd.y * 4.5) + rnd.x * 60.0);
            float star = smoothstep(0.072, 0.009, d) * smoothstep(0.08, 0.26, el) * twinkle;
            vec3 starCol = mix(vec3(0.76, 0.88, 1.0), vec3(1.0, 0.90, 0.74), rnd.y);
            col += starCol * star * 1.45;
        }
    }

    // Luminous winter crescent moon in upper-center-left sky
    vec3 moonDir = normalize(vec3(-0.20, 0.275, 0.94));
    float mCos = dot(rd, moonDir);
    if (mCos > 0.985) {
        vec3 mRight = normalize(cross(vec3(0.0, 1.0, 0.0), moonDir));
        vec3 mUp    = cross(moonDir, mRight);
        vec2 mUV    = vec2(dot(rd - moonDir, mRight), dot(rd - moonDir, mUp));
        float mR    = 0.021;
        float disc  = smoothstep(mR + 0.0015, mR - 0.0012, length(mUV));
        float cut   = smoothstep(mR * 0.90 + 0.0018, mR * 0.90 - 0.0018, length(mUV - vec2(0.0090, 0.0042)));
        float crescent = clamp(disc - cut, 0.0, 1.0);
        col += vec3(1.0, 0.96, 0.86) * crescent * 3.0;
        col += vec3(0.18, 0.28, 0.52) * disc * 0.14;
    }
    col += vec3(0.12, 0.20, 0.42) * pow(max(mCos, 0.0), 40.0) * 0.45;

    // Quiet shooting star streaking cleanly across the starry upper-right twilight vault!
    if (S.ct > 27.4 && S.ct < 29.9) {
        float st = (S.ct - 27.5) / 1.9;
        if (st > 0.0 && st < 1.0) {
            vec2 skyP  = vec2(az, el);
            vec2 mHead = mix(vec2(-0.04, 0.36), vec2(0.42, 0.21), st);
            vec2 mTail = mix(vec2(-0.04, 0.36), vec2(0.42, 0.21), max(0.0, st - 0.22));
            vec2 pa = skyP - mTail, ba = mHead - mTail;
            float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
            float d = length(pa - ba * h);
            float meteor = smoothstep(0.0028, 0.0004, d) * h * sin(st * PI);
            col += vec3(0.96, 0.98, 1.0) * meteor * 3.8;
        }
    }

    // Majestic jagged snow-crested alpine peaks towering cleanly behind the spruce valley!
    float peakA = 0.082 + 0.115 * ridgedFbm(vec2(az * 2.3 + 1.4, 0.8));
    // Sculpt a dramatic alpine pass dipping around az = -0.14 where the sunset dusk glow gathers
    float valleyDip = 1.0 - 0.30 * exp(-pow((az + 0.14) * 2.8, 2.0));
    float ridgeFar = peakA * valleyDip;

    // Closer pine-forested dark foothills
    float pineTeeth = 0.0065 * abs(sin(az * 135.0) * cos(az * 83.0));
    float ridgeMid = 0.036 + 0.038 * fbm2(vec2(az * 4.2 + 5.2, 2.6)) + pineTeeth;

    if (el < ridgeFar) {
        float mEdge = smoothstep(ridgeFar, ridgeFar - 0.0022, el);
        float slope = ridgedFbm(vec2(az * 2.3 + 1.45, 0.8)) - ridgedFbm(vec2(az * 2.3 + 1.35, 0.8));
        float snowLine = smoothstep(ridgeFar - 0.062, ridgeFar - 0.004, el);
        vec3 shadowFace = vec3(0.016, 0.032, 0.092);
        vec3 litSnow    = mix(vec3(0.16, 0.23, 0.42), vec3(0.48, 0.30, 0.34), glowAz * 0.55);
        vec3 mCol = mix(shadowFace, litSnow, clamp(snowLine * (0.48 + 3.8 * max(slope, 0.0)), 0.0, 1.0));
        col = mix(col, mCol, mEdge);
    }

    if (el < ridgeMid) {
        float mEdge = smoothstep(ridgeMid, ridgeMid - 0.0022, el);
        col = mix(col, vec3(0.011, 0.020, 0.052), mEdge);

        // Warm twinkling distant alpine village cottage lights nestled in the valley!
        if (az > -0.62 && az < 0.25 && el > 0.005 && el < 0.038) {
            vec2 vUV = vec2(az * 72.0, el * 145.0);
            vec2 vId = floor(vUV);
            vec2 vF  = fract(vUV) - 0.5;
            float vr = hash12(vId + 9.2);
            if (vr > 0.86) {
                float d = length(vF);
                float win = smoothstep(0.24, 0.03, d);
                col += vec3(1.0, 0.65, 0.22) * win * (0.72 + 0.28 * sin(S.t * 1.4 + vr * 40.0)) * 1.8;
            }
        }
    }

    return col;
}

// ----------------------------------------------------------------------------
// Analytical 3D Interior Parallax for Glowing Sleeper Train Windows
// ----------------------------------------------------------------------------
vec3 shadeTrainWindow(vec3 p, vec3 rd, vec3 n, vec3 tr) {
    float sFromHead = (S.trainHeadS - tr.x) * S.dir;
    float carIdx = clamp(floor(sFromHead / CAR_PITCH), 0.0, float(TRAIN_CARS - 1));
    float sc = sFromHead - (carIdx + 0.5) * CAR_PITCH + 0.5 * CAR_GAP;
    float halfLen = 0.5 * CAR_LEN;

    vec3 tg  = trackTangent(tr.x) * S.dir;
    vec3 rad = cross(vec3(0.0, 1.0, 0.0), tg);
    vec3 rdCar = vec3(-dot(rd, tg), rd.y, dot(rd, rad));

    float denom = max(abs(rdCar.z), 0.16);
    vec2 midSV = vec2(sc, tr.z) + rdCar.xy * (1.25 / denom);
    vec2 farSV = vec2(sc, tr.z) + rdCar.xy * (2.55 / denom);

    // Rich warm honey-gold sleeper cabin interior (distinct from cool indigo night!)
    vec3 warmTop = vec3(1.0, 0.90, 0.64);
    vec3 warmLow = mix(vec3(1.0, 0.52, 0.14), vec3(1.0, 0.62, 0.22), hash11(carIdx * 7.3 + 1.1));
    vec3 cabinCol = mix(warmLow, warmTop, smoothstep(2.02, 2.90, midSV.y));
    float ceilStrip = 0.95 + 1.25 * smoothstep(2.60, 2.95, midSV.y);

    // Silhouetted high-back sleeper seats + subtle seated passenger heads + swaying straps
    float seatCell = floor(midSV.x * 0.54);
    float seatX = fract(midSV.x * 0.54 + 0.25) - 0.5;
    float seatBack = smoothstep(2.28, 2.19, midSV.y) * smoothstep(0.18, 0.09, abs(seatX));
    float hasPass  = step(0.55, hash11(seatCell + carIdx * 13.7));
    float passHead = hasPass * smoothstep(0.11, 0.06, length(vec2(seatX * 0.9, (midSV.y - 2.34) * 1.1)));

    float strapX = abs(fract(midSV.x * 1.45 + 0.035 * sin(S.t * 4.2 + carIdx * 1.7)) - 0.5);
    float strap = smoothstep(0.052, 0.014, strapX)
                * smoothstep(2.58, 2.66, midSV.y) * smoothstep(2.90, 2.82, midSV.y);

    float farPillar = smoothstep(0.14, 0.04, abs(mod(farSV.x + 0.96, 1.92) - 0.96) - 0.72);
    float farDark = smoothstep(2.86, 2.93, farSV.y) + smoothstep(2.02, 1.94, farSV.y);

    float isCab = step(halfLen - 1.18, abs(sc));
    vec3 interior = cabinCol * ceilStrip * mix(1.0, 0.62, isCab);
    interior *= (1.0 - 0.72 * max(seatBack, passHead));
    interior *= (1.0 - 0.55 * strap);
    interior *= (1.0 - 0.42 * farPillar);
    interior *= (1.0 - 0.35 * clamp(farDark, 0.0, 1.0));

    // Crisp outer dark rubber frame + upper transom sash bar
    float sw = mod(sc + 0.96, 1.92) - 0.96;
    float frameMask = smoothstep(0.75, 0.69, abs(sw)) * smoothstep(0.41, 0.35, abs(tr.z - 2.40));
    float sashBar = 1.0 - 0.50 * smoothstep(0.022, 0.007, abs(tr.z - 2.68)) * (1.0 - isCab);
    interior *= mix(0.14, 1.0, max(frameMask, isCab)) * sashBar;

    // Exterior glass Fresnel reflection of twilight indigo & red crossing flasher
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
    vec3 refl = vec3(0.04, 0.08, 0.22) + vec3(0.95, 0.08, 0.04) * (S.flashL + S.flashR) * 0.45;

    return mix(interior * 2.15, refl, fres * 0.36);
}

// ----------------------------------------------------------------------------
// Physically-Inspired Multi-Light Twilight Surface Shading
// ----------------------------------------------------------------------------
vec3 shadeSurface(vec3 p, vec3 rd, float t, float mat, vec3 lanternOri, vec3 lanternDir, float lanternPower) {
    vec3 n = calcNormal(p, t);
    vec3 tr = worldToTrack(p);
    vec3 vDir = -rd;

    // Tactile micro-normal perturbation (wind-sculpted snow ripples & vertical cedar bark)
    if (mat == MAT_SNOW) {
        vec2 sp = p.xz * 2.2;
        float n1 = vnoise(sp);
        float n2 = vnoise(sp + vec2(0.09, 0.0));
        float n3 = vnoise(sp + vec2(0.0, 0.09));
        n = normalize(n + vec3((n1 - n2) * 1.35, 0.0, (n1 - n3) * 1.35) * 0.22);
    }

    vec3 albedo = vec3(0.8);
    float rough = 0.6;
    float metal = 0.0;
    vec3 emissive = vec3(0.0);
    bool isSnowLike = (mat == MAT_SNOW);

    if (mat == MAT_SNOW) {
        albedo = vec3(0.86, 0.91, 0.98);
        rough = 0.48;
    } else if (mat == MAT_RAIL) {
        // Mirror-polished brushed steel running crown catching long golden & ruby glints!
        float topFace = smoothstep(0.55, 0.88, n.y);
        albedo = mix(vec3(0.15, 0.085, 0.065), vec3(0.92, 0.94, 0.97), topFace);
        rough  = mix(0.68, 0.07, topFace);
        metal  = mix(0.25, 0.98, topFace);
    } else if (mat == MAT_WOOD) {
        bool onDeck = (abs(tr.x) < 2.38 && abs(tr.y) < 1.22 && p.y < 0.32);
        bool onPole = (length(p.xz - LAMP_POLE_POS.xz) < 1.3 && p.y > 0.25);
        if (onDeck) {
            float plankSeam = smoothstep(0.04, 0.10, abs(fract(tr.y * 3.8 + 0.5) - 0.5));
            float grain = 0.5 + 0.5 * sin(tr.x * 24.0 + 3.5 * vnoise(vec2(tr.x * 3.0, tr.y * 16.0)));
            albedo = mix(vec3(0.06, 0.045, 0.035), vec3(0.18, 0.125, 0.085), grain * 0.6 + 0.4) * (0.42 + 0.58 * plankSeam);
            float edgeSnow = smoothstep(1.35, 2.32, abs(tr.x)) * (0.55 + 0.45 * vnoise(p.xz * 4.5));
            albedo = mix(albedo, vec3(0.82, 0.88, 0.96), clamp(edgeSnow * 0.78, 0.0, 0.85));
            rough = 0.72;
        } else if (onPole) {
            // Authentic vertical weathered cedar utility pole grain & bark fibers!
            vec2 q = p.xz - LAMP_POLE_POS.xz;
            float ang = atan(q.y, q.x);
            float bark = vnoise(vec2(ang * 9.0, p.y * 1.4)) * 0.65 + vnoise(vec2(ang * 24.0, p.y * 3.2)) * 0.35;
            albedo = mix(vec3(0.085, 0.058, 0.042), vec3(0.21, 0.145, 0.098), bark);
            // Windward frost rime dusting the cold side of the cedar pole
            float frost = smoothstep(0.65, 0.92, n.y) * 0.75;
            albedo = mix(albedo, vec3(0.82, 0.88, 0.96), frost);
            rough = 0.85;
        } else {
            float g = vnoise(vec2(p.z * 6.0 + p.x * 6.0, p.y * 14.0));
            albedo = mix(vec3(0.10, 0.07, 0.05), vec3(0.21, 0.145, 0.095), g);
            float frost = smoothstep(0.62, 0.92, n.y) * smoothstep(0.38, 0.72, vnoise(p.xz * 4.5));
            albedo = mix(albedo, vec3(0.82, 0.88, 0.96), frost * 0.82);
            rough = 0.82;
        }
    } else if (mat == MAT_CONCRETE) {
        float c = vnoise(p.xz * 14.0 + p.y * 9.0);
        albedo = mix(vec3(0.28, 0.31, 0.38), vec3(0.45, 0.49, 0.56), c);
        albedo = mix(albedo, vec3(0.84, 0.90, 0.97), smoothstep(0.68, 0.94, n.y) * 0.75);
        rough = 0.88;
    } else if (mat == MAT_DARK_METAL) {
        albedo = vec3(0.075, 0.090, 0.120);
        albedo = mix(albedo, vec3(0.76, 0.84, 0.94), smoothstep(0.78, 0.96, n.y) * 0.45);
        rough = 0.34;
        metal = 0.74;
    } else if (mat == MAT_CROSSBUCK) {
        vec3 pn = (length(p - S.nearPostPos) < length(p - S.farPostPos)) ? toNearPost(p) : toFarPost(p);
        vec3 pc = pn - vec3(0.0, 2.74, 0.095);
        vec2 b1 = rot2( 0.72) * pc.xy;
        vec2 b2 = rot2(-0.72) * pc.xy;
        float inB1 = max(abs(b1.x) - 0.56, abs(b1.y) - 0.064);
        float inB2 = max(abs(b2.x) - 0.56, abs(b2.y) - 0.064);
        float border = smoothstep(0.0, 0.012, min(inB1, inB2));
        albedo = mix(vec3(0.95, 0.96, 0.98), vec3(0.74, 0.07, 0.07), border);
        rough = 0.25;
    } else if (mat == MAT_GATE_ARM) {
        vec3 pg = (length(p - S.nearPostPos) < length(p - S.farPostPos)) ? toNearPost(p) : toFarPost(p);
        float armAngle = mix(1.36, 0.015, S.gateClosed);
        vec3 pa = pg - vec3(0.0, 1.04, 0.22);
        pa.xy *= rot2(armAngle);
        float stripe = sin((pa.x + pa.y * 0.85) * 13.5);
        float isRed = smoothstep(-0.08, 0.08, stripe);
        albedo = mix(vec3(0.96, 0.96, 0.97), vec3(0.86, 0.07, 0.06), isRed);
        rough = 0.22;
    } else if (mat == MAT_RED_LENS) {
        bool isNear = length(p - S.nearPostPos) < length(p - S.farPostPos);
        vec3 pl = isNear ? toNearPost(p) : toFarPost(p);
        float isLeftSide = isNear ? step(pl.x, 0.0) : step(0.0, pl.x);
        float lampGlow = (pl.y < 1.5) ? S.alarmOn : mix(S.flashR, S.flashL, isLeftSide);
        // Subtle optical concentric Fresnel glass ring texture
        vec2 lensXY = vec2(abs(pl.x) - 0.35, pl.y - 2.06);
        float fresnelRings = 0.84 + 0.16 * sin(length(lensXY) * 180.0);
        albedo = vec3(0.22, 0.012, 0.012);
        rough = 0.12;
        emissive = vec3(1.0, 0.09, 0.03) * (0.05 + 9.2 * lampGlow) * fresnelRings;
    } else if (mat == MAT_LAMP_BULB) {
        albedo = vec3(1.0, 0.85, 0.55);
        emissive = vec3(1.0, 0.64, 0.22) * 12.0;
    } else if (mat == MAT_PINE) {
        float boughNoise = vnoise(p.xz * 2.1 + p.y * 1.4);
        float snowCap = smoothstep(0.28, 0.68, n.y + 0.34 * (boughNoise - 0.45));
        vec3 deepPine  = vec3(0.016, 0.042, 0.048);
        vec3 frostSnow = vec3(0.80, 0.87, 0.96);
        albedo = mix(deepPine, frostSnow, snowCap * 0.82);
        rough = mix(0.92, 0.56, snowCap);
        isSnowLike = (snowCap > 0.45);
    } else if (mat == MAT_TRAIN_BODY) {
        // Sleek midnight-navy alpine sleeper express with cream & crimson accent stripe
        float v = tr.z;
        vec3 navy    = vec3(0.038, 0.068, 0.148);
        vec3 cream   = vec3(0.88, 0.84, 0.76);
        vec3 crimson = vec3(0.74, 0.08, 0.08);
        float bandCream   = smoothstep(1.52, 1.56, v) * (1.0 - smoothstep(1.74, 1.78, v));
        float bandCrimson = smoothstep(1.40, 1.44, v) * (1.0 - smoothstep(1.53, 1.56, v));
        float roofSilver  = smoothstep(3.45, 3.58, v);
        albedo = navy;
        albedo = mix(albedo, crimson, bandCrimson);
        albedo = mix(albedo, cream, bandCream);
        albedo = mix(albedo, vec3(0.32, 0.37, 0.46), roofSilver);
        rough = mix(0.22, 0.38, roofSilver);
        metal = mix(0.65, 0.80, roofSilver);
    } else if (mat == MAT_TRAIN_WIN) {
        return shadeTrainWindow(p, rd, n, tr);
    } else if (mat == MAT_TRAIN_LIGHT) {
        float sFromHead = (S.trainHeadS - tr.x) * S.dir;
        bool isFront = (sFromHead < 4.5);
        albedo = vec3(1.0);
        // Illuminated warm destination headmark emblem on nose vs blazing headlights vs ruby taillights
        if (isFront && tr.z > 1.38) {
            emissive = vec3(1.0, 0.78, 0.38) * 4.5;
        } else {
            emissive = isFront ? vec3(1.0, 0.88, 0.58) * 18.0 : vec3(1.0, 0.08, 0.03) * 11.5;
        }
    }

    // ------------------------------------------------------------------------
    // Rich Deep Blue-Hour Twilight Ambient + Cool Moonlight Rim
    // ------------------------------------------------------------------------
    float ao = calcAO(p, n);
    vec3 skyAmb     = vec3(0.036, 0.072, 0.185);
    vec3 snowBounce = vec3(0.012, 0.025, 0.068);
    vec3 col = albedo * mix(snowBounce, skyAmb, 0.5 + 0.5 * n.y) * ao;

    vec3 moonDir = normalize(vec3(-0.20, 0.275, 0.94));
    float moonDiff = isSnowLike ? max(0.0, (dot(n, moonDir) + 0.28) / 1.28) : max(dot(n, moonDir), 0.0);
    col += albedo * vec3(0.12, 0.20, 0.40) * moonDiff * 0.40 * ao;

    float shininess = mix(128.0, 12.0, rough);
    vec3 specTint = mix(vec3(0.06), albedo, metal);

    // ------------------------------------------------------------------------
    // LIGHT 1: Warm Sodium-Vapor Streetlamp (softShadow stops outside metal hood!)
    // ------------------------------------------------------------------------
    {
        vec3 toL = LAMP_BULB_POS - p;
        float dist = length(toL);
        if (dist < 18.5) {
            vec3 L = toL / dist;
            float cone = smoothstep(0.14, 0.70, dot(-L, normalize(vec3(0.18, -1.0, 0.08))));
            float att = cone / (0.85 + 0.11 * dist * dist);
            float ndl = isSnowLike ? max(0.0, (dot(n, L) + 0.25) / 1.25) : max(dot(n, L), 0.0);
            if (att * ndl > 0.004) {
                float sh = (t < 24.0 && dist > 0.50) ? softShadow(p + n * 0.035, L, 0.06, dist - 0.35, 6.0) : 1.0;
                vec3 H = normalize(L + vDir);
                float spec = pow(max(dot(n, H), 0.0), shininess) * (1.2 - rough);
                vec3 lampCol = vec3(1.0, 0.52, 0.15) * 6.4;
                col += (albedo * ndl + specTint * spec * 2.0) * lampCol * att * sh;
            }
        }
    }

    // ------------------------------------------------------------------------
    // LIGHT 2: Alternating Crimson Crossing Signal Lamps (Near & Far posts)
    // ------------------------------------------------------------------------
    if (S.alarmOn > 0.01) {
        vec3 redCol = vec3(1.0, 0.07, 0.025) * 5.6;
        for (int k = 0; k < 2; k++) {
            vec3 lPos = (k == 0) ? S.nearLampL : S.nearLampR;
            float power = (k == 0) ? S.flashL : S.flashR;
            if (power > 0.01) {
                vec3 toL = lPos - p;
                float d = length(toL);
                if (d < 13.5) {
                    vec3 L = toL / d;
                    float att = power / (0.50 + 0.25 * d * d);
                    float ndl = isSnowLike ? max(0.0, (dot(n, L) + 0.30) / 1.30) : max(dot(n, L), 0.0);
                    vec3 H = normalize(L + vDir);
                    float spec = pow(max(dot(n, H), 0.0), shininess);
                    col += (albedo * ndl + specTint * spec * 3.4) * redCol * att;
                }
            }
        }
        vec3 farMid = 0.5 * (S.farLampL + S.farLampR);
        vec3 toF = farMid - p;
        float df = length(toF);
        if (df < 11.5) {
            vec3 L = toF / df;
            float att = (S.flashL + S.flashR) * 0.70 / (0.60 + 0.28 * df * df);
            float ndl = max(dot(n, L), 0.0);
            col += albedo * redCol * ndl * att;
        }
    }

    // ------------------------------------------------------------------------
    // LIGHT 3: Sweeping Twin Locomotive Headlights & Rear Ruby Taillights
    // ------------------------------------------------------------------------
    if (S.trainActive > 0.5) {
        vec3 hPos = 0.5 * (S.headPosL + S.headPosR);
        vec3 toH = hPos - p;
        float dh = length(toH);
        if (dh < 56.0) {
            vec3 L = toH / dh;
            float spot = smoothstep(0.65, 0.96, dot(-L, S.headDir));
            if (spot > 0.001) {
                float att = spot / (0.85 + 0.009 * dh * dh);
                float ndl = isSnowLike ? max(0.0, (dot(n, L) + 0.25) / 1.25) : max(dot(n, L), 0.0);
                vec3 H = normalize(L + vDir);
                float spec = pow(max(dot(n, H), 0.0), shininess * 1.4);
                // Rails catch extra-long grazing golden reflections even far down the curve!
                float railBoost = (mat == MAT_RAIL) ? 4.2 : 1.0;
                vec3 headCol = vec3(1.0, 0.80, 0.42) * 11.5;
                col += (albedo * ndl + specTint * spec * 4.2 * railBoost) * headCol * att;
            }
        }

        // Rear ruby taillights glowing down the curved steel rails
        vec3 tPos = 0.5 * (S.tailPosL + S.tailPosR);
        vec3 toT = tPos - p;
        float dt = length(toT);
        if (dt < 28.0) {
            vec3 L = toT / dt;
            float spot = smoothstep(0.20, 0.85, dot(-L, S.tailDir));
            float att = spot / (0.65 + 0.055 * dt * dt);
            float ndl = max(dot(n, L), 0.0);
            vec3 H = normalize(L + vDir);
            float spec = pow(max(dot(n, H), 0.0), shininess);
            float railBoost = (mat == MAT_RAIL) ? 3.2 : 1.0;
            col += (albedo * ndl + specTint * spec * 3.8 * railBoost) * vec3(1.0, 0.06, 0.03) * 6.8 * att;
        }

        // LIGHT 4: Sliding Golden Passenger Window Light Bars Projected onto Snow & Gate!
        float sFromHead = (S.trainHeadS - tr.x) * S.dir;
        if (sFromHead > 0.6 && sFromHead < TRAIN_LEN - 0.6 && abs(tr.y) > 1.30 && abs(tr.y) < 13.5) {
            float carIdx = floor(sFromHead / CAR_PITCH);
            float sc = sFromHead - (carIdx + 0.5) * CAR_PITCH + 0.5 * CAR_GAP;
            float sw = mod(sc + 0.96, 1.92) - 0.96;
            float bar = smoothstep(0.84, 0.36, abs(sw)) * smoothstep(0.5 * CAR_LEN, 0.5 * CAR_LEN - 1.0, abs(sc));
            float latD = abs(tr.y) - 1.30;
            float att = exp(-latD * 0.21) * smoothstep(4.5, 0.7, tr.z);
            vec3 winDir = normalize(trackToWorld(tr.x, sign(tr.y) * 1.3, 2.35) - p);
            float ndl = isSnowLike ? max(0.0, (dot(n, winDir) + 0.42) / 1.42) : max(dot(n, winDir), 0.0);
            col += albedo * vec3(1.0, 0.62, 0.18) * (0.08 + 1.18 * bar) * ndl * att * 2.25;
        }
    }

    // ------------------------------------------------------------------------
    // LIGHT 5: Electric Cyan Pantograph Spark Flash
    // ------------------------------------------------------------------------
    if (S.sparkIntensity > 0.01) {
        vec3 toS = S.sparkPos - p;
        float ds = length(toS);
        if (ds < 30.0) {
            vec3 L = toS / ds;
            float heightBias = 0.28 + 0.72 * smoothstep(0.2, 2.4, p.y);
            float att = S.sparkIntensity * heightBias / (0.75 + 0.036 * ds * ds);
            float ndl = max(dot(n, L), 0.0);
            vec3 H = normalize(L + vDir);
            float spec = pow(max(dot(n, H), 0.0), shininess);
            col += (albedo * ndl + specTint * spec * 3.4) * vec3(0.26, 0.82, 1.0) * 10.5 * att;
        }
    }

    // ------------------------------------------------------------------------
    // LIGHT 6: Pointer-Driven Handheld Stationmaster's Lantern
    // ------------------------------------------------------------------------
    if (lanternPower > 0.01) {
        vec3 toP = lanternOri - p;
        float dp = length(toP);
        if (dp < 36.0) {
            vec3 L = toP / dp;
            float coneOuter = mix(0.905, 0.950, u_mouse.w);
            float coneInner = mix(0.982, 0.994, u_mouse.w);
            float spot = smoothstep(coneOuter, coneInner, dot(-L, lanternDir));
            if (spot > 0.001) {
                float att = spot * lanternPower / (0.65 + 0.018 * dp * dp);
                float ndl = isSnowLike ? max(0.0, (dot(n, L) + 0.22) / 1.22) : max(dot(n, L), 0.0);
                vec3 H = normalize(L + vDir);
                float spec = pow(max(dot(n, H), 0.0), shininess * 1.2);
                vec3 lanCol = vec3(1.0, 0.80, 0.46) * mix(6.2, 10.5, u_mouse.w);
                col += (albedo * ndl + specTint * spec * 3.4) * lanCol * att;
            }
        }
    }

    // ------------------------------------------------------------------------
    // Sparkling Snow Micro-Crystals (ice facets glinting in every light!)
    // ------------------------------------------------------------------------
    if (mat == MAT_SNOW && t < 18.5) {
        vec3 cell = floor(p * 38.0);
        vec3 rnd = hash33(cell);
        vec3 microN = normalize(n + (rnd - 0.5) * 1.3);
        float glint = 0.0;

        vec3 toLamp = LAMP_BULB_POS - p;
        vec3 lLamp = normalize(toLamp);
        glint += pow(max(dot(microN, normalize(lLamp + vDir)), 0.0), 140.0) * (3.2 / (1.0 + 0.13 * dot(toLamp, toLamp)));

        if (S.alarmOn > 0.05) {
            vec3 toRed = S.nearLampL - p;
            vec3 lRed = normalize(toRed);
            float rGlint = pow(max(dot(microN, normalize(lRed + vDir)), 0.0), 120.0) * (S.flashL + S.flashR);
            col += vec3(1.0, 0.25, 0.15) * rGlint * step(0.84, rnd.y) * (2.2 / (1.0 + 0.22 * dot(toRed, toRed)));
        }
        if (lanternPower > 0.05) {
            vec3 lLan = normalize(lanternOri - p);
            float sp = smoothstep(0.90, 0.985, dot(-lLan, lanternDir));
            glint += pow(max(dot(microN, normalize(lLan + vDir)), 0.0), 105.0) * sp * lanternPower * 7.2;
        }
        float sparkleMask = step(0.82, rnd.x) * smoothstep(18.5, 4.0, t);
        col += vec3(1.0, 0.94, 0.80) * glint * sparkleMask * 2.4;
    }

    return col + emissive;
}

// ----------------------------------------------------------------------------
// Analytical Ray-Sphere Interval Helper for Silky, Zero-Banding Volumetrics!
// Clips volumetric integration strictly to each light cone's bounding sphere
// so every step lands inside the beam instead of empty air.
// ----------------------------------------------------------------------------
bool raySphereInterval(vec3 ro, vec3 rd, vec3 center, float radius, float maxT, out float t0, out float t1) {
    vec3 oc = ro - center;
    float b = dot(oc, rd);
    float c = dot(oc, oc) - radius * radius;
    float h = b * b - c;
    if (h < 0.0) return false;
    h = sqrt(h);
    t0 = max(0.05, -b - h);
    t1 = min(maxT, -b + h);
    return t1 > t0;
}

float pointGlow(vec3 ro, vec3 rd, vec3 pLight, float maxT, float radius) {
    float tProj = dot(pLight - ro, rd);
    if (tProj < 0.05 || tProj > maxT + 0.45) return 0.0;
    vec3 closest = ro + rd * tProj;
    float d2 = dot(closest - pLight, closest - pLight);
    float vis = smoothstep(tProj - 0.35, tProj + 0.12, maxT);
    return vis * (radius * radius) / (d2 + radius * radius);
}

vec3 renderVolumetrics(vec3 ro, vec3 rd, float hitDist, float dither, vec3 lanternOri, vec3 lanternDir, float lanternPower) {
    vec3 acc = vec3(0.0);
    float t0, t1;

    // 1. Warm Sodium Streetlamp Volumetric Cone (12 sphere-clipped smooth steps!)
    vec3 lampAim = normalize(vec3(0.18, -1.0, 0.08));
    vec3 lampSphereC = LAMP_BULB_POS + lampAim * 3.4;
    if (raySphereInterval(ro, rd, lampSphereC, 5.2, hitDist, t0, t1)) {
        const int N = 12;
        float dt = (t1 - t0) / float(N);
        for (int i = 0; i < N; i++) {
            float tv = t0 + (float(i) + 0.5) * dt;
            vec3 pv = ro + rd * tv;
            vec3 toL = pv - LAMP_BULB_POS;
            float dL = length(toL);
            float cone = smoothstep(0.60, 0.90, dot(toL / max(dL, 0.001), lampAim));
            float mist = 0.84 + 0.26 * vnoise(pv.xz * 0.45 + vec2(S.t * 0.28, -S.t * 0.16));
            float att = cone * exp(-dL * 0.28) / (0.55 + 0.16 * dL * dL);
            acc += vec3(1.0, 0.56, 0.18) * att * mist * 0.082 * dt;
        }
    }

    // 2. Twin Distinct Golden Locomotive Headlight Beams piercing the snowy curve!
    if (S.trainActive > 0.5) {
        vec3 hMid = 0.5 * (S.headPosL + S.headPosR);
        vec3 hSphereC = hMid + S.headDir * 14.0;
        if (raySphereInterval(ro, rd, hSphereC, 17.5, hitDist, t0, t1)) {
            const int N = 14;
            float dt = (t1 - t0) / float(N);
            float mie = 0.78 + 1.45 * pow(max(dot(rd, -S.headDir), 0.0), 3.0);
            for (int i = 0; i < N; i++) {
                float tv = t0 + (float(i) + dither * 0.4 + 0.3) * dt;
                vec3 pv = ro + rd * tv;
                // Evaluate BOTH left and right headlights for twin crisp shafts!
                vec3 toL = pv - S.headPosL;
                vec3 toR = pv - S.headPosR;
                float dL = length(toL), dR = length(toR);
                float cL = smoothstep(0.935, 0.995, dot(toL / max(dL, 0.001), S.headDir)) * exp(-dL * 0.062) / (0.9 + 0.018 * dL * dL);
                float cR = smoothstep(0.935, 0.995, dot(toR / max(dR, 0.001), S.headDir)) * exp(-dR * 0.062) / (0.9 + 0.018 * dR * dR);
                float mist = 0.82 + 0.30 * vnoise(pv.xz * 0.38 + vec2(S.t * 0.45, -S.t * 0.2));
                acc += vec3(1.0, 0.80, 0.42) * (cL + cR) * mist * mie * 0.068 * dt;
            }
        }
    }

    // 3. Pointer Handheld Lantern Silky-Smooth Volumetric Cone (zero dither hatch!)
    if (lanternPower > 0.01 && dot(rd, lanternDir) > 0.72) {
        float lEnd = min(hitDist, 19.0);
        if (lEnd > 0.55) {
            const int N = 12;
            float dt = (lEnd - 0.55) / float(N);
            float coneOuter = mix(0.925, 0.962, u_mouse.w);
            float coneInner = mix(0.990, 0.997, u_mouse.w);
            for (int i = 0; i < N; i++) {
                float tv = 0.55 + (float(i) + 0.5) * dt;
                vec3 pv = ro + rd * tv;
                vec3 toP = pv - lanternOri;
                float dP = length(toP);
                float cone = smoothstep(coneOuter, coneInner, dot(toP / max(dP, 0.001), lanternDir));
                float att = cone * lanternPower * exp(-dP * 0.13) / (0.72 + 0.05 * dP * dP);
                acc += vec3(1.0, 0.82, 0.48) * att * mix(0.044, 0.088, u_mouse.w) * dt;
            }
        }
    }

    // 4. Low Swirling Golden Spindrift Snow Plume Kicked Up Beneath the Passing Train!
    if (S.trainNear > 0.03) {
        vec3 plumeC = trackToWorld(0.0, 1.4, 0.55);
        if (raySphereInterval(ro, rd, plumeC, 6.5, hitDist, t0, t1)) {
            const int N = 6;
            float dt = (t1 - t0) / float(N);
            for (int i = 0; i < N; i++) {
                float tv = t0 + (float(i) + 0.5) * dt;
                vec3 pv = ro + rd * tv;
                vec3 ptr = worldToTrack(pv);
                if (ptr.z > -0.1 && ptr.z < 1.35 && abs(ptr.y) > 0.9 && abs(ptr.y) < 3.6) {
                    float hMask = smoothstep(1.35, 0.05, ptr.z) * smoothstep(3.6, 1.3, abs(ptr.y));
                    float billow = fbm2(vec2(ptr.x * 0.35 - S.t * 4.5 * S.dir, ptr.z * 1.4 - S.t * 0.8));
                    float dens = smoothstep(0.32, 0.78, billow) * hMask * S.trainNear;
                    acc += vec3(1.0, 0.74, 0.38) * dens * 0.055 * dt;
                }
            }
        }
    }

    // 5. Crisp Optical Bloom Halos Around All Luminous Emitters
    // Sodium streetlamp warm amber starburst
    acc += vec3(1.0, 0.62, 0.20) * pointGlow(ro, rd, LAMP_BULB_POS, hitDist, 0.36) * 1.55;
    acc += vec3(1.0, 0.48, 0.14) * pointGlow(ro, rd, LAMP_BULB_POS, hitDist, 1.45) * 0.28;

    // Alternating crimson crossing signal halos (near & far posts)
    if (S.alarmOn > 0.01) {
        acc += vec3(1.0, 0.10, 0.035) * pointGlow(ro, rd, S.nearLampL, hitDist, 0.22) * S.flashL * 2.05;
        acc += vec3(1.0, 0.10, 0.035) * pointGlow(ro, rd, S.nearLampR, hitDist, 0.22) * S.flashR * 2.05;
        acc += vec3(1.0, 0.07, 0.025) * pointGlow(ro, rd, S.nearLampL, hitDist, 0.90) * S.flashL * 0.28;
        acc += vec3(1.0, 0.07, 0.025) * pointGlow(ro, rd, S.nearLampR, hitDist, 0.90) * S.flashR * 0.28;

        acc += vec3(1.0, 0.09, 0.035) * pointGlow(ro, rd, S.farLampL, hitDist, 0.24) * S.flashL * 1.45;
        acc += vec3(1.0, 0.09, 0.035) * pointGlow(ro, rd, S.farLampR, hitDist, 0.24) * S.flashR * 1.45;
    }

    // Locomotive twin headlight lens flare + subtle horizontal anamorphic streak!
    if (S.trainActive > 0.5) {
        float headFace = smoothstep(-0.10, 0.70, dot(-rd, S.headDir));
        float gL = pointGlow(ro, rd, S.headPosL, hitDist, 0.42);
        float gR = pointGlow(ro, rd, S.headPosR, hitDist, 0.42);
        acc += vec3(1.0, 0.88, 0.56) * (gL + gR) * (0.55 + 2.05 * headFace);

        float tailFace = smoothstep(-0.20, 0.65, dot(-rd, S.tailDir));
        float tL = pointGlow(ro, rd, S.tailPosL, hitDist, 0.30);
        float tR = pointGlow(ro, rd, S.tailPosR, hitDist, 0.30);
        acc += vec3(1.0, 0.08, 0.035) * (tL + tR) * (0.50 + 1.85 * tailFace);
    }

    // Electric cyan pantograph arc starburst & crisp icy blue halo!
    if (S.sparkIntensity > 0.01) {
        float sgCore = pointGlow(ro, rd, S.sparkPos, hitDist, 0.26);
        float sgWide = pointGlow(ro, rd, S.sparkPos, hitDist, 1.55);
        acc += vec3(0.92, 0.98, 1.0) * sgCore * S.sparkIntensity * 6.5;
        acc += vec3(0.20, 0.72, 1.0) * sgWide * S.sparkIntensity * 1.9;
    }

    return acc;
}

// ----------------------------------------------------------------------------
// Delicate 3D Depth-Occluded Winter Snowfall + Turbulent Passing-Train Wake
// ----------------------------------------------------------------------------
vec3 renderSnowfall(vec3 ro, vec3 rd, float hitDist, vec3 lanternOri, vec3 lanternDir, float lanternPower) {
    vec3 snowCol = vec3(0.0);

    float depths[5] = float[5](3.4, 5.8, 9.2, 14.5, 21.5);
    vec3 hPos = 0.5 * (S.headPosL + S.headPosR);

    for (int i = 0; i < 5; i++) {
        float dLayer = depths[i];
        if (dLayer > hitDist) break;

        vec3 p = ro + rd * dLayer;
        float wakeGust = S.trainNear * smoothstep(3.0, 10.5, dLayer);
        float windX = 0.45 + 2.2 * wakeGust * S.dir + 0.18 * sin(S.t * 0.55 + float(i));
        float fallY = 1.08 + 0.24 * float(i) - 0.34 * wakeGust;

        float scale = 4.4 - 0.36 * float(i);
        vec2 uv = p.xy * scale;
        uv.x -= S.t * windX * scale * 0.38;
        uv.y += S.t * fallY * scale * 0.44;
        uv.x += sin(uv.y * 1.25 + S.t * 1.45 + float(i) * 2.3) * 0.22;

        if (wakeGust > 0.02) {
            uv += vec2(sin(p.y * 1.8 + S.t * 6.5), cos(p.x * 1.4 - S.t * 5.2)) * wakeGust * 0.58;
        }

        vec2 cell = floor(uv);
        vec2 f = fract(uv) - 0.5;
        vec2 rnd = hash22(cell + float(i) * 41.7);

        float thresh = mix(0.74, 0.52, float(i) / 4.0);
        if (rnd.x > thresh) {
            vec2 off = (rnd - 0.5) * 0.65;
            vec2 df = f - off;
            df.x /= (1.0 + 0.85 * wakeGust);
            float dist = length(df);

            float flakeR = mix(0.032, 0.020, float(i) / 4.0) * (0.55 + 0.65 * rnd.y);
            float soft   = mix(0.028, 0.011, float(i) / 4.0);
            float alpha  = smoothstep(flakeR + soft, flakeR * 0.15, dist) * mix(0.30, 0.72, float(i) / 4.0);

            if (alpha > 0.004) {
                vec3 lit = vec3(0.14, 0.23, 0.46);

                float dLamp = length(p - LAMP_BULB_POS);
                lit += vec3(1.0, 0.60, 0.20) * (6.0 / (0.6 + 0.28 * dLamp * dLamp));

                if (S.alarmOn > 0.01) {
                    float dNear = length(p - (S.nearPostPos + vec3(0.0, 2.0, 0.0)));
                    lit += vec3(1.0, 0.10, 0.04) * (S.flashL + S.flashR) * (3.6 / (0.7 + 0.28 * dNear * dNear));
                }

                if (S.trainActive > 0.5) {
                    vec3 toH = p - hPos;
                    float dH = length(toH);
                    float cone = smoothstep(0.76, 0.96, dot(toH / max(dH, 0.001), S.headDir));
                    lit += vec3(1.0, 0.84, 0.48) * cone * (14.0 / (1.0 + 0.020 * dH * dH));
                }

                if (S.sparkIntensity > 0.01) {
                    float dSp = length(p - S.sparkPos);
                    lit += vec3(0.38, 0.88, 1.0) * S.sparkIntensity * (12.0 / (1.0 + 0.045 * dSp * dSp));
                }

                if (lanternPower > 0.01) {
                    vec3 toP = p - lanternOri;
                    float dP = length(toP);
                    float cone = smoothstep(0.86, 0.978, dot(toP / max(dP, 0.001), lanternDir));
                    lit += vec3(1.0, 0.82, 0.52) * cone * lanternPower * (10.5 / (0.5 + 0.09 * dP * dP));
                }

                snowCol += lit * alpha;
            }
        }
    }

    return snowCol;
}

// ----------------------------------------------------------------------------
// ACES Filmic Tone Mapping
// ----------------------------------------------------------------------------
vec3 acesFilm(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

// ----------------------------------------------------------------------------
// Main Entry Point
// ----------------------------------------------------------------------------
void main() {
    initSceneState(u_time);

    vec2 uv = (gl_FragCoord.xy - 0.5 * u_resolution) / u_resolution.y;
    vec2 mNorm = (u_mouse.xy / max(u_resolution, vec2(1.0))) - 0.5;

    // Ground micro-tremor when the heavy sleeper train thunders across the planks
    float tremor = S.trainNear * 0.011;
    vec3 shake = vec3(
        sin(S.t * 31.0) * 0.5 + sin(S.t * 53.0) * 0.5,
        cos(S.t * 37.0) * 0.6 + sin(S.t * 61.0) * 0.4,
        0.0
    ) * tremor;

    vec3 ro = vec3(-0.35, 1.92, -10.8)
            + vec3(mNorm.x * 0.36, mNorm.y * 0.16, 0.0)
            + vec3(0.03 * sin(S.t * 0.25), 0.02 * cos(S.t * 0.32), 0.0)
            + shake;

    vec3 ta = vec3(-0.32, 2.38, 0.50)
            + vec3(mNorm.x * 1.35, mNorm.y * 0.72, 0.0);

    // Right-handed camera basis (+X screen right, +Y screen up, +Z forward)
    vec3 ww = normalize(ta - ro);
    vec3 uu = normalize(cross(vec3(0.0, 1.0, 0.0), ww));
    vec3 vv = cross(ww, uu);

    float fov = 1.18;
    vec3 rd = normalize(uv.x * uu + uv.y * vv + fov * ww);

    // Pointer-controlled handheld warm stationmaster's lantern
    vec2 mUV = (u_mouse.xy - 0.5 * u_resolution) / u_resolution.y;
    vec3 lanternOri = ro - uu * 0.42 - vv * 0.40 + ww * 0.25;
    vec3 lanternDir = normalize(mUV.x * uu + mUV.y * vv + fov * ww);
    float lanternPower = clamp(u_mouse.z, 0.0, 1.0);

    vec2 hit = raymarch(ro, rd);
    float hitDist = (hit.y > 0.0) ? hit.x : MAX_DIST;

    vec3 skyCol = renderSky(rd);
    vec3 col = skyCol;

    if (hit.y > 0.0) {
        vec3 p = ro + rd * hit.x;
        vec3 surf = shadeSurface(p, rd, hit.x, hit.y, lanternOri, lanternDir, lanternPower);

        // Deep winter sapphire mist blending distant spruce valley cleanly into alpine peaks
        float fogAmt = 1.0 - exp(-pow(hit.x * 0.0155, 1.48));
        vec3 fogCol = mix(vec3(0.018, 0.036, 0.105), skyCol, 0.45);
        if (S.trainActive > 0.5) {
            float dHead = length(p - 0.5 * (S.headPosL + S.headPosR));
            fogCol += vec3(0.58, 0.32, 0.11) * exp(-dHead * 0.048) * 0.62;
        }
        col = mix(surf, fogCol, clamp(fogAmt, 0.0, 0.94));
    }

    // Crisp anti-aliased overhead catenary & utility power lines against the twilight sky
    float wireAlpha = evalOverheadWires(ro, rd, hitDist);
    if (wireAlpha > 0.001) {
        vec3 wireCol = vec3(0.012, 0.018, 0.040);
        wireCol += vec3(0.32, 0.86, 1.0) * S.sparkIntensity * 1.1;
        col = mix(col, wireCol, wireAlpha * 0.92);
    }

    // Sphere-clipped silky volumetric light shafts & optical halos
    float dither = ign(gl_FragCoord.xy);
    col += renderVolumetrics(ro, rd, hitDist, dither, lanternOri, lanternDir, lanternPower);

    // Delicate 3D depth-occluded snowfall + turbulent wake of the passing train
    col += renderSnowfall(ro, rd, hitDist, lanternOri, lanternDir, lanternPower);

    // Filmic ACES tonemapping, sRGB encoding & natural cinema vignette
    col *= 1.06;
    col = acesFilm(col);
    col = pow(col, vec3(1.0 / 2.2));

    vec2 q = gl_FragCoord.xy / u_resolution;
    float vig = 0.74 + 0.26 * pow(16.0 * q.x * q.y * (1.0 - q.x) * (1.0 - q.y), 0.22);
    col *= vig;
    col += (dither - 0.5) / 255.0;

    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}

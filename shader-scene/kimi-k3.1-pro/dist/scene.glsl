#version 300 es
precision highp float;

/*
 * A LIGHT FOR LEVIATHAN
 * ---------------------
 * Every visible mark is made here, from signed-distance silhouettes and
 * procedural noise. There are no texture inputs and no other render passes.
 *
 * Coordinates: p is measured in half-screen-heights, with y=0 at the centre.
 * Thus one shape keeps its proportions at any window size. The composition is
 * a moon, a lighthouse on a sea-stack, and a whale following a small ballistic
 * arc. The pointer is the point at which the keeper aims the lamp.
 */

uniform vec2  u_resolution;
uniform float u_time;
uniform vec2  u_pointer;
out vec4 fragColor;

const float PI = 3.14159265359;
const vec2 MOON = vec2(1.03, 0.55);
const vec2 LAMP = vec2(-1.04, 0.605);

mat2 rot(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, s, -s, c);
}

float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 345.45));
    p += dot(p, p + 34.345);
    return fract(p.x * p.y);
}

float noise2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x),
               mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1)), f.x), f.y);
}

float fbm(vec2 p) {
    float f = 0.0, a = 0.5;
    mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
    for (int i = 0; i < 4; ++i) {
        f += a * noise2(p);
        p = m * p + 7.3;
        a *= 0.5;
    }
    return f;
}

// A stable ellipse distance approximation. Multiplying the implicit distance
// by the short radius gives a useful distance in world units, including inside.
float sdEllipse(vec2 p, vec2 r) {
    return (length(p / r) - 1.0) * min(r.x, r.y);
}

float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

float sdBox(vec2 p, vec2 b) {
    vec2 d = abs(p) - b;
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

// x is along the whale, from tail to nose. The animal is assembled from soft
// ellipses rather than a mesh; q is returned for belly, eye and mouth details.
float whaleDistance(vec2 p, vec2 centre, float angle, out vec2 q) {
    q = rot(-angle) * (p - centre);
    // Most pixels are far from the animal; avoid evaluating all eight pieces.
    if (dot(q, q) > 1.44) return length(q) - 1.05;
    float body = sdEllipse(q + vec2(0.01, 0.0), vec2(0.57, 0.175));
    float head = sdEllipse(q - vec2(0.36, 0.018), vec2(0.30, 0.185));
    float d = smin(body, head, 0.09);

    float stock = sdEllipse(rot(-0.04) * (q + vec2(0.58, 0.005)),
                            vec2(0.29, 0.060));
    d = smin(d, stock, 0.055);
    float flukeA = sdEllipse(rot(-0.58) * (q + vec2(0.82, -0.085)),
                             vec2(0.205, 0.058));
    float flukeB = sdEllipse(rot(0.58) * (q + vec2(0.82, 0.085)),
                             vec2(0.205, 0.058));
    d = smin(d, min(flukeA, flukeB), 0.025);

    // The long pectoral fin is the most useful whale cue during the breach.
    float fin = sdEllipse(rot(0.68) * (q - vec2(0.035, -0.175)),
                          vec2(0.285, 0.053));
    d = smin(d, fin, 0.025);
    float dorsal = sdEllipse(rot(-0.72) * (q + vec2(0.18, -0.155)),
                             vec2(0.145, 0.050));
    d = smin(d, dorsal, 0.025);
    return d;
}

// A soft-edged cone with a bright core. It extends beyond the pointer, as a
// real lamp would, and also supplies local light to the whale and the water.
float beamField(vec2 p, vec2 target) {
    vec2 v = target - LAMP;
    float targetDistance = max(length(v), 0.08);
    vec2 dir = v / targetDistance;
    vec2 rel = p - LAMP;
    float along = dot(rel, dir);
    float side = abs(rel.x * dir.y - rel.y * dir.x);
    float width = 0.012 + max(along, 0.0) * 0.064;
    float cone = 1.0 - smoothstep(width * 0.28, width, side);
    float start = smoothstep(0.015, 0.11, along);
    float beyond = exp(-max(along - targetDistance, 0.0) * 1.7);
    return cone * start * beyond * exp(-max(along, 0.0) * 0.10);
}

float seaLevel(float x, float t) {
    return -0.145 + 0.010 * sin(x * 9.0 - t * 1.45)
                  + 0.006 * sin(x * 19.0 + t * 1.9)
                  + 0.003 * sin(x * 37.0 - t * 2.4);
}

vec3 skyColour(vec2 p, float t) {
    float h = clamp((p.y + 0.16) / 1.3, 0.0, 1.0);
    vec3 col = mix(vec3(0.035, 0.115, 0.145), vec3(0.008, 0.018, 0.052), h);

    // Sparse stars occupy a jittered grid. Two size classes avoid uniform dust.
    vec2 g = p * 82.0;
    vec2 id = floor(g);
    float rnd = hash21(id);
    vec2 offs = vec2(hash21(id + 3.1), hash21(id + 8.7)) * 0.7 + 0.15;
    float sd = length(fract(g) - offs);
    float star = smoothstep(0.070, 0.005, sd) * step(0.982, rnd);
    float twinkle = 0.65 + 0.35 * sin(t * (1.0 + rnd * 2.0) + rnd * 80.0);
    star *= twinkle * smoothstep(-0.02, 0.35, p.y);
    col += star * mix(vec3(0.30, 0.55, 0.68), vec3(0.95, 0.83, 0.62), rnd);

    // Broad storm clouds move at two speeds; the horizon remains misty.
    vec2 cp = vec2(p.x * 1.25 + t * 0.014, p.y * 3.4);
    float clouds = fbm(cp + noise2(cp * 1.8 + 4.0));
    float cloudBand = smoothstep(0.47, 0.72, clouds + 0.10 * (1.0 - h));
    col = mix(col, vec3(0.035, 0.065, 0.090), cloudBand * 0.72);
    col += vec3(0.025, 0.055, 0.060) * exp(-abs(p.y + 0.12) * 8.0);
    return col;
}

vec3 addMoon(vec3 col, vec2 p, float t) {
    vec2 m = p - MOON;
    float r = length(m);
    col += vec3(0.17, 0.20, 0.19) * exp(-r * 7.0);
    col += vec3(0.12, 0.13, 0.105) * exp(-r * 23.0);

    float disc = 1.0 - smoothstep(0.184, 0.188, r);
    if (disc > 0.0) {
        vec2 q = m / 0.186;
        float z = sqrt(max(0.0, 1.0 - dot(q, q)));
        float maria = fbm(q * 3.1 + vec2(2.4, 8.1));
        float small = noise2(q * 17.0);
        float shade = 0.79 + 0.17 * z - 0.23 * smoothstep(0.46, 0.67, maria)
                           + 0.045 * (small - 0.5);
        vec3 moon = vec3(1.00, 0.88, 0.64) * shade;
        // A thin cool limb keeps the disc luminous rather than cardboard-flat.
        moon += vec3(0.16, 0.22, 0.22) * pow(1.0 - z, 3.0);
        col = mix(col, moon, disc);
    }

    // A translucent cloud occasionally crosses the lower limb.
    float veil = smoothstep(0.60, 0.77, fbm(vec2(p.x * 2.0 + t * 0.025, p.y * 8.0)));
    col = mix(col, vec3(0.075, 0.105, 0.12), veil * 0.18 * smoothstep(0.5, 0.0, r));
    return col;
}

vec3 oceanColour(vec2 p, float t, float beam) {
    float depth = max(0.0, -0.145 - p.y);
    vec3 col = mix(vec3(0.022, 0.105, 0.125), vec3(0.005, 0.025, 0.047),
                   clamp(depth * 1.35, 0.0, 1.0));

    // Perspective wave coordinates: more detail and shorter waves far away.
    vec2 wp = vec2(p.x * (3.0 + depth * 4.0) + sin(p.y * 31.0 + t) * 0.12,
                   depth * 57.0 + t * 0.80);
    float n = fbm(wp);
    float ridge = pow(1.0 - abs(2.0 * n - 1.0), 7.0);
    float longSwell = 0.5 + 0.5 * sin(depth * 70.0 - t * 1.7 + sin(p.x * 5.0));
    col += vec3(0.025, 0.105, 0.115) * ridge * (0.25 + 0.75 * longSwell);

    // Broken moon road. The high-frequency gate makes individual reflections
    // blink as wave facets turn, instead of drawing a solid yellow stripe.
    float roadWidth = 0.065 + depth * 0.23;
    float road = exp(-abs(p.x - MOON.x) / roadWidth);
    float facets = smoothstep(0.58, 0.83, noise2(vec2(p.x * 55.0, depth * 115.0 - t * 2.2)));
    float broken = smoothstep(0.28, 0.80, ridge + 0.35 * longSwell);
    col += vec3(0.80, 0.65, 0.35) * road * facets * broken * 0.64;
    col += vec3(0.26, 0.22, 0.12) * road * ridge * 0.28;

    // The lamp paints a separate, warm path and catches nearby wave ridges.
    col += vec3(0.55, 0.32, 0.12) * beam * (0.12 + ridge * 0.75);
    float foam = exp(-abs(p.y - seaLevel(p.x, t)) * 150.0);
    col += vec3(0.12, 0.24, 0.24) * foam * (0.25 + 0.75 * noise2(vec2(p.x * 35.0, t)));
    return col;
}

vec3 lighthouse(vec3 col, vec2 p, float t, out float lampMask) {
    float px = 2.0 / u_resolution.y;

    // Sea-stack: an ellipse perturbed at two scales, with sloping strata.
    float rockD = sdEllipse(p - vec2(-1.17, -0.66), vec2(0.74, 0.72));
    rockD += 0.030 * (noise2(p * 17.0) - 0.5) + 0.012 * (noise2(p * 43.0) - 0.5);
    float rock = 1.0 - smoothstep(-px, px, rockD);
    float rockRim = exp(-abs(rockD) * 65.0) * smoothstep(-0.2, 0.12, p.y);
    if (rock > 0.0) {
        float rockTex = fbm(p * vec2(8.0, 15.0));
        float strata = 0.5 + 0.5 * sin(p.y * 62.0 + p.x * 13.0 + rockTex * 4.0);
        vec3 rockCol = mix(vec3(0.018, 0.035, 0.043), vec3(0.065, 0.09, 0.09), rockTex);
        rockCol += vec3(0.025, 0.035, 0.031) * strata;
        col = mix(col, rockCol, rock);
    }
    col += vec3(0.10, 0.15, 0.14) * rockRim * 0.35;

    // Keeper's cottage, tucked into the left side of the tower.
    float house = 1.0 - smoothstep(-px, px, sdBox(p - vec2(-1.43, 0.105), vec2(0.17, 0.105)));
    col = mix(col, vec3(0.20, 0.25, 0.235), house);
    vec2 rp = p - vec2(-1.43, 0.235);
    float roofD = max(abs(rp.x) * 0.78 + rp.y * 0.52 - 0.115, -rp.y - 0.025);
    float roof = 1.0 - smoothstep(-px, px, roofD);
    col = mix(col, vec3(0.28, 0.065, 0.045), roof);
    float window = 1.0 - smoothstep(-px, px, sdBox(p - vec2(-1.42, 0.12), vec2(0.035, 0.047)));
    col = mix(col, vec3(1.0, 0.56, 0.19) * (0.85 + 0.08 * sin(t * 3.0)), window);
    col += vec3(0.8, 0.28, 0.055) * exp(-length(p - vec2(-1.42, 0.12)) * 30.0) * 0.18;

    // Tapered tower, painted mineral white with one faded vermilion band.
    float yy = clamp((p.y - 0.01) / 0.52, 0.0, 1.0);
    float halfWidth = mix(0.102, 0.064, yy);
    float towerD = max(abs(p.x + 1.04) - halfWidth, max(0.01 - p.y, p.y - 0.53));
    float tower = 1.0 - smoothstep(-px, px, towerD);
    float sideShade = clamp((p.x + 1.04) / halfWidth * 0.5 + 0.5, 0.0, 1.0);
    vec3 towerCol = mix(vec3(0.26, 0.34, 0.34), vec3(0.64, 0.67, 0.57), sideShade);
    float band = smoothstep(0.225, 0.235, p.y) * (1.0 - smoothstep(0.325, 0.335, p.y));
    towerCol = mix(towerCol, vec3(0.43, 0.095, 0.065) * (0.65 + 0.35 * sideShade), band);
    towerCol *= 0.88 + 0.12 * noise2(p * vec2(60.0, 24.0));
    col = mix(col, towerCol, tower);

    // Two small recessed windows and a gallery rail give the tower scale.
    float win1 = 1.0 - smoothstep(-px, px, sdBox(p - vec2(-1.04, 0.405), vec2(0.022, 0.038)));
    float win2 = 1.0 - smoothstep(-px, px, sdBox(p - vec2(-1.04, 0.145), vec2(0.025, 0.035)));
    col = mix(col, vec3(0.025, 0.055, 0.063), max(win1, win2) * tower);
    col = mix(col, vec3(0.95, 0.48, 0.14), win2 * tower * 0.8);
    float gallery = 1.0 - smoothstep(-px, px, sdBox(p - vec2(-1.04, 0.525), vec2(0.12, 0.018)));
    col = mix(col, vec3(0.035, 0.055, 0.058), gallery);

    // Lantern glass, dark mullions and a peaked copper roof.
    float lantern = 1.0 - smoothstep(-px, px, sdBox(p - LAMP, vec2(0.082, 0.070)));
    float flicker = 0.92 + 0.04 * sin(t * 7.0) + 0.04 * sin(t * 11.3);
    col = mix(col, vec3(1.0, 0.58, 0.19) * flicker, lantern);
    float mullions = 1.0 - smoothstep(0.006, 0.010,
        min(abs(p.x + 1.04), min(abs(p.x + 1.085), abs(p.x + 0.995))));
    mullions *= lantern;
    col = mix(col, vec3(0.055, 0.07, 0.065), mullions);
    vec2 roofP = p - vec2(-1.04, 0.69);
    float capD = max(abs(roofP.x) * 0.85 + roofP.y * 0.65 - 0.083, -roofP.y - 0.018);
    float cap = 1.0 - smoothstep(-px, px, capD);
    col = mix(col, vec3(0.08, 0.12, 0.115), cap);

    lampMask = exp(-length(p - LAMP) * 36.0);
    col += vec3(1.0, 0.48, 0.12) * lampMask * 0.72;
    col += vec3(1.0, 0.75, 0.35) * exp(-length(p - LAMP) * 105.0) * 1.5;
    return col;
}

void main() {
    vec2 p = (2.0 * gl_FragCoord.xy - u_resolution.xy) / u_resolution.y;
    float t = u_time;
    float pixel = 2.0 / u_resolution.y;

    // The encounter loops only while the whale is fully submerged. Starting at
    // second seven makes the first recorded frame an emergence, not an empty sea.
    float cycle = mod(t + 7.0, 32.0);
    float launch = smoothstep(4.0, 10.5, cycle);
    float fall = smoothstep(13.0, 19.0, cycle);
    float height = launch * (1.0 - fall);
    vec2 whaleCentre = vec2(0.20 + 0.25 * launch + 0.10 * fall,
                            -0.69 + 0.95 * height);
    float whaleAngle = mix(-0.08, 1.00, launch) - 1.40 * fall;
    float presence = smoothstep(1.5, 4.0, cycle) * (1.0 - smoothstep(20.5, 24.5, cycle));

    float surface = seaLevel(p.x, t);
    float beam = beamField(p, u_pointer);
    vec3 col = skyColour(p, t);
    col = addMoon(col, p, t);

    // Light lives in the atmosphere, not just on the surfaces. A little noise
    // breaks the cone into faint drifting wisps without an extra pass.
    float aerial = 0.80 + 0.20 * noise2(p * vec2(5.0, 13.0) + vec2(t * 0.08, 0.0));
    col += vec3(0.62, 0.35, 0.12) * beam * aerial * 0.43;
    col += vec3(0.90, 0.58, 0.23) * pow(beam, 3.0) * 0.15;

    if (p.y < surface + 0.012) {
        col = oceanColour(p, t, beam);
    }

    // The submerged body remains a dim, blue-green presence under the surface.
    vec2 q;
    float wd = whaleDistance(p, whaleCentre, whaleAngle, q);
    float whale = (1.0 - smoothstep(-pixel, pixel, wd)) * presence;
    float above = smoothstep(surface - 0.012, surface + 0.016, p.y);
    float underwater = whale * (1.0 - above);
    col = mix(col, vec3(0.018, 0.16, 0.16), underwater * 0.40);
    col += vec3(0.025, 0.18, 0.15) * exp(-max(wd, 0.0) * 13.0) * (1.0 - above) * 0.30 * presence;

    float lampMask;
    col = lighthouse(col, p, t, lampMask);

    // Moonlit back, pale belly and warm lamp light are kept separate so the
    // silhouette still reads when it crosses the bright lunar disc.
    float wetNoise = noise2(q * vec2(38.0, 55.0));
    float belly = smoothstep(0.015, -0.105, q.y) * smoothstep(0.58, 0.15, abs(q.x));
    vec3 whaleCol = mix(vec3(0.012, 0.038, 0.060), vec3(0.16, 0.25, 0.24), belly * 0.72);
    whaleCol *= 0.83 + wetNoise * 0.22;
    whaleCol += vec3(0.48, 0.31, 0.13) * beam * 0.82;
    float visibleWhale = whale * above;
    col = mix(col, whaleCol, visibleWhale);

    float rim = exp(-abs(wd) * 85.0) * visibleWhale;
    float moonSide = clamp(0.35 + q.y * 3.0 + q.x * 0.6, 0.0, 1.0);
    col += mix(vec3(0.08, 0.25, 0.28), vec3(0.65, 0.64, 0.43), moonSide) * rim * 0.70;

    // Pinpoint silver barnacles catch the lamp without cluttering the silhouette.
    vec2 barnacleGrid = q * vec2(47.0, 63.0);
    vec2 barnacleId = floor(barnacleGrid);
    float barnacleRnd = hash21(barnacleId);
    float barnacleDot = smoothstep(0.15, 0.025, length(fract(barnacleGrid) - 0.5));
    float barnacles = barnacleDot * step(0.92, barnacleRnd)
                    * smoothstep(-0.02, 0.12, q.y) * visibleWhale;
    col += vec3(0.28, 0.37, 0.34) * barnacles * (0.25 + 0.75 * beam);

    // Tiny eye and a restrained mouth line: details appear only at close range,
    // but make the silhouette an animal rather than an arbitrary ellipse.
    float eye = 1.0 - smoothstep(0.009, 0.014, length(q - vec2(0.475, 0.075)));
    col = mix(col, vec3(0.95, 0.73, 0.34), eye * visibleWhale);
    col += vec3(0.9, 0.55, 0.18) * eye * visibleWhale * 0.5;
    float mouth = exp(-abs(q.y + 0.035 + 0.11 * (q.x - 0.42)) * 180.0)
                * smoothstep(0.30, 0.38, q.x) * (1.0 - smoothstep(0.58, 0.63, q.x));
    col *= 1.0 - mouth * visibleWhale * 0.45;

    // Impact spray is a small deterministic particle system evaluated in the
    // fragment shader. It only costs anything during the seconds around impact.
    float splashLife = smoothstep(15.2, 16.4, cycle) * (1.0 - smoothstep(20.0, 22.5, cycle));
    if (splashLife > 0.001) {
        float age = clamp((cycle - 15.2) / 5.0, 0.0, 1.0);
        for (int i = 0; i < 18; ++i) {
            float fi = float(i);
            float h = hash21(vec2(fi, 4.7));
            float direction = fi < 9.0 ? -1.0 : 1.0;
            float speed = 0.22 + 0.40 * h;
            vec2 pos = vec2(0.57, -0.12);
            pos.x += direction * speed * age * (0.7 + h);
            pos.y += (0.65 + h * 0.85) * age - 1.10 * age * age;
            float drop = exp(-length((p - pos) * vec2(1.0, 1.8)) * (150.0 + h * 100.0));
            col += vec3(0.31, 0.56, 0.56) * drop * splashLife;
        }
        // Two low, noisy sheets connect the droplets to the impact point.
        vec2 sp = p - vec2(0.57, -0.145);
        float ax = abs(sp.x);
        float jetY = 1.65 * ax - 3.0 * ax * ax;
        float jets = exp(-abs(sp.y - jetY) * 65.0)
                   * smoothstep(0.025, 0.09, ax)
                   * (1.0 - smoothstep(0.28, 0.62, ax))
                   * smoothstep(0.0, 0.06, sp.y)
                   * (0.55 + 0.45 * noise2(sp * 38.0 + cycle));
        col += vec3(0.18, 0.39, 0.38) * jets * splashLife * (1.0 - age) * 0.85;

        vec2 rp = (p - vec2(0.57, -0.145)) * vec2(1.0, 3.8);
        float rr = length(rp);
        float ring = exp(-abs(rr - age * 0.48) * 75.0) * (1.0 - age);
        col += vec3(0.10, 0.28, 0.27) * ring * splashLife * 0.65;
    }

    // A brief blow at the beginning of the rise, backlit by the lighthouse.
    float blow = smoothstep(7.0, 8.0, cycle) * (1.0 - smoothstep(10.0, 12.0, cycle));
    if (blow > 0.001) {
        vec2 bp = p - (whaleCentre + rot(whaleAngle) * vec2(0.33, 0.18));
        float plumeNoise = fbm(bp * 13.0 - vec2(0.0, cycle * 0.8));
        float plume = exp(-abs(bp.x) * 24.0) * smoothstep(-0.02, 0.08, bp.y)
                    * (1.0 - smoothstep(0.08, 0.35, bp.y));
        plume *= smoothstep(0.28, 0.70, plumeNoise) * blow;
        col += vec3(0.31, 0.45, 0.43) * plume * 0.75;
    }

    // Fine diagonal rain, sparse enough that the whale remains the first read.
    vec2 rainP = vec2(p.x + p.y * 0.18, p.y + t * 0.75) * vec2(95.0, 10.0);
    vec2 rainId = floor(rainP);
    float rainRnd = hash21(rainId);
    float rain = smoothstep(0.065, 0.0, abs(fract(rainP.x) - 0.5))
               * smoothstep(0.55, 0.95, fract(rainP.y)) * step(0.965, rainRnd);
    col += vec3(0.09, 0.15, 0.17) * rain * 0.28;

    // Filmic finish: gentle vignette, cool shadows, warm highlights and grain.
    float vignette = 1.0 - 0.25 * dot(p * vec2(0.42, 0.65), p * vec2(0.42, 0.65));
    col *= clamp(vignette, 0.58, 1.0);
    col = max(col, 0.0);
    col = col / (col + vec3(0.72));
    col = pow(col, vec3(0.88));
    float grain = hash21(gl_FragCoord.xy + fract(t) * 173.0) - 0.5;
    col += grain * 0.012;
    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}

#version 300 es
precision highp float;

/* ===========================================================================
   THE LAST LIGHT
   ---------------------------------------------------------------------------
   A lighthouse in a storm at night.  A small yacht is out on the water and she
   is making for the harbour.

   Every pixel on screen -- sky, cloud, rain, sea, rocks, the tower, the
   sweeping beam, the boat, the lightning -- is produced here, by this one
   fragment shader, from three inputs: time, resolution and the pointer.
   There are no textures and no second pass.

   The story runs on a 60 second cycle so the scene can loop forever without a
   visible seam:

        0 - 20 s   the storm is at its worst, the yacht is far out on the right
        2 - 30 s   she sails in; the beam keeps finding her as she comes
       30 - 44 s   she is home; the rain thins, the sky clears, stars come out
       44 - 60 s   the weather turns again and she goes back out into it

   The pointer is the wind.  Moving it sideways bends the rain, leans the
   yacht, combs the crests of the swell and drags the cloud across the sky.
   =========================================================================== */

uniform vec2  u_res;
uniform float u_time;
uniform vec2  u_pointer;   // normalised 0..1, y up
uniform float u_film;      // 1.0 while the automated film is playing

out vec4 fragColor;

const float PI  = 3.14159265358979;
const float TAU = 6.28318530717959;

/* scene layout, in "q" space (centred, y in -0.5..0.5, x scaled by aspect) */
const float HY    = -0.08;   // the horizon
const float LX    = -0.60;   // the tower stands here
const float LY    = -0.03;   // ... on top of the rocks
const float TOWER =  0.33;   // height of the tower above the rocks
const float MWATER = HY - 0.055;   // the layer the yacht floats on
const float NWATER = HY - 0.175;   // the near, biggest swell

/* ---------------------------------------------------------------------------
   0.  Small utilities: hashing, value noise, fbm
   --------------------------------------------------------------------------- */

float hash11(float p){
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
}

float hash21(vec2 p){
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

/* bilinear value noise - cheap, smooth, good enough for cloud and water */
float noise2(vec2 p){
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i),               hash21(i + vec2(1.0, 0.0)), u.x),
               mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}

/* five octaves of noise, normalised to roughly 0..1 */
float fbm(vec2 p){
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++){
        s += a * noise2(p);
        p = p * 2.03 + vec2(11.3, 7.7);
        a *= 0.5;
    }
    return s;
}

float sat(float x){ return clamp(x, 0.0, 1.0); }
vec3  sat(vec3  x){ return clamp(x, 0.0, 1.0); }

/* ---------------------------------------------------------------------------
   1.  The story clock
   --------------------------------------------------------------------------- */

const float CYCLE = 60.0;              // seconds for one complete telling

/* position of the yacht across the screen */
float yachtX(float st){
    const float OUT  =  0.70;          // far off the right hand edge
    const float HOME = -0.22;          // moored just off the rocks
    float arrive = smoothstep( 2.0, 30.0, st);   // sailing in
    float depart = smoothstep(46.0, 60.0, st);   // sailing back out
    return mix(mix(OUT, HOME, arrive), OUT, depart);
}

/* 0..1 - how angry the sea and sky are.  Peaks at the start of the cycle and
   again at the very end so that the loop closes seamlessly. */
float fury(float st){
    float spent  = 1.0 - smoothstep(20.0, 34.0, st);   // storm breaks after she lands
    float rising = smoothstep(43.0, 57.0, st);         // and builds again at the end
    return 0.10 + 0.90 * max(spent, rising);
}

/* signed wind, -1 (blowing left) .. +1 (blowing right).
   In film mode it is scripted; otherwise it is whatever the pointer says. */
float windAt(float st){
    float scripted =
          0.62 * sin(TAU * st * 2.0 / CYCLE)
        + 0.38 * sin(TAU * st * 5.0 / CYCLE + 1.3)
        + 0.22 * sin(TAU * st * 9.0 / CYCLE + 4.1);
    scripted = clamp(scripted, -1.0, 1.0) * mix(0.35, 1.0, fury(st));
    float pointed = clamp((u_pointer.x - 0.5) * 2.6, -1.0, 1.0)
                  + 0.10 * sin(u_time * 0.37);
    return mix(scripted, pointed, 1.0 - u_film);
}

/* ---------------------------------------------------------------------------
   2.  Lightning
   ---------------------------------------------------------------------------
   Strikes are chosen on a fixed grid of time slots; a hash decides which slots
   actually fire, and each strike is a burst of two or three flickers.  The same
   idea is reproduced in JavaScript so the thunder can be lined up with it.
   ------------------------------------------------------------------------- */

float lightning(float t, float furyAmt){
    float slot  = 6.0;
    float k     = floor(t / slot);
    float h     = hash11(k * 3.71 + 11.0);
    float local = t - k * slot;
    float fires = step(0.42, h);                    // a little under half of them

    float e1 = exp(-local * 5.0) * (0.72 + 0.28 * sin(local * 47.0));
    float l2 = local - 0.26;
    float e2 = (l2 > 0.0) ? exp(-l2 * 6.5) * 0.85 : 0.0;
    float l3 = local - 0.55;
    float e3 = (l3 > 0.0) ? exp(-l3 * 9.0) * 0.55 : 0.0;

    return fires * max(max(e1, e2), e3) * (0.45 + 0.55 * hash11(k * 1.37)) * furyAmt;
}

/* the jagged channel of the bolt itself, drawn only while it is bright */
float boltChannel(vec2 q, float k){
    float seed = hash11(k * 5.13 + 2.0);
    float cx   = (seed - 0.5) * 1.5;                 // where it lands
    float top  = 0.44;                               // comes out of the cloud
    float bot  = HY;                                 // dies on the horizon
    if (q.y > top || q.y < bot) return 0.0;
    float f    = (q.y - bot) / (top - bot);          // 0 at the horizon, 1 in cloud
    float wander = (fbm(vec2(q.y * 5.0 + seed * 30.0, seed * 10.0)) - 0.5) * 0.30 * (1.0 - f * 0.5);
    float d    = abs(q.x - (cx + wander));
    float core = exp(-d * 300.0);
    float glow = exp(-d * 30.0) * 0.30;
    return (core + glow) * sat(f * 3.0) * sat((1.0 - f) * 4.0);
}

/* ---------------------------------------------------------------------------
   3.  Sky
   --------------------------------------------------------------------------- */

vec3 skyColor(vec2 q, float t, float wind, float fy, float flash){
    /* base: cold and heavy, a little lighter towards the horizon */
    vec3 zen = vec3(0.010, 0.017, 0.032);
    vec3 hor = vec3(0.052, 0.072, 0.092);
    vec3 col = mix(hor, zen, sat((q.y + 0.12) / 0.62));

    /* a weak moon, mostly veiled */
    vec2  md = q - vec2(0.52, 0.33);
    float mr = length(md * vec2(1.0, 1.3));
    col += vec3(0.22, 0.26, 0.32) * exp(-mr * 8.0) * 0.30;

    /* stars - only once the weather has gone */
    float clear = sat(1.0 - fy * 1.3);
    if (clear > 0.01){
        vec2  g  = q * vec2(52.0, 52.0);
        vec2  id = floor(g);
        float h  = hash21(id + 3.1);
        float br = sat((h - 0.962) * 26.0);
        if (br > 0.0){
            vec2  f  = fract(g) - 0.5 - (vec2(hash21(id + 7.0), hash21(id + 13.0)) - 0.5) * 0.6;
            float tw = 0.65 + 0.35 * sin(t * (1.5 + h * 4.0) + h * 40.0);
            col += vec3(0.70, 0.76, 0.92) * br * exp(-dot(f, f) * 110.0) * tw * clear;
        }
    }

    /* cloud: two drifting sheets of fbm, the lower one heavier and darker */
    float drift = t * (0.010 + 0.035 * wind);
    vec2  cp    = vec2(q.x * 1.10 + drift, q.y * 1.70 - 0.20);
    float base  = fbm(cp * 1.05 + vec2(0.0, t * 0.006));
    float detail= fbm(cp * 2.40 + vec2(base * 0.6, t * 0.016));
    float dens  = sat(base * 0.72 + detail * 0.34);

    float band  = sat((q.y + 0.20) / 0.55);                 // thin at the horizon
    float cover = sat(smoothstep(0.30, 0.86, dens)) * band;
    cover = mix(cover, cover * 0.5 + 0.06, sat(1.0 - fy) * 0.8);

    vec3 cloudDark  = vec3(0.020, 0.028, 0.042);
    vec3 cloudLight = vec3(0.070, 0.085, 0.105);
    vec3 cc = mix(cloudDark, cloudLight, sat(dens * 1.15 - 0.30));
    cc += vec3(0.075, 0.065, 0.050) * sat(1.0 - band * 1.8) * 0.6;   // horizon glow under it
    col = mix(col, cc, cover);

    /* lightning lights the whole cloud deck from inside */
    col += vec3(0.50, 0.58, 0.78) * flash * (0.30 + cover * 1.6);
    return col;
}

/* ---------------------------------------------------------------------------
   4.  Sea
   ---------------------------------------------------------------------------
   Three layers of swell are drawn as silhouettes, far to near, each a little
   darker and a little bigger than the one behind it.  That gives the water its
   depth without any raymarching.
   ------------------------------------------------------------------------- */

float swell(float x, float t, float amp, float wind, float seed){
    float h = 0.0;
    h += sin(x * 2.6 + t * 1.05 + wind * 1.4 + seed)        * 0.55;
    h += sin(x * 4.9 - t * 1.63 + seed * 2.0 + wind * 0.6)  * 0.30;
    h += sin(x * 8.7 + t * 2.27 + seed * 3.0)               * 0.15;
    h += sin(x * 15.1 - t * 3.10 + seed * 4.0)              * 0.07;
    h += (noise2(vec2(x * 3.3 + wind * 2.2, t * 0.55 + seed)) - 0.5) * 0.60;
    return h * amp;
}

/* foam sitting on a crest line: bright right under the curve, gone a little
   way down, broken up by noise so it never looks like a painted stripe */
float crestFoam(vec2 q, float y, float thick, float t, float freq, float seed, float amt){
    float d = y - q.y;                                   // > 0 below the crest
    float band = sat(d / (thick * 0.35)) * (1.0 - sat((d - thick * 0.35) / thick));
    float n = noise2(vec2(q.x * freq + seed, t * 1.2 + seed)) * 0.62
            + noise2(vec2(q.x * freq * 2.6 + seed * 3.0, t * 2.6)) * 0.38;
    return band * sat(n * 1.7 - 0.62) * amt;
}

vec3 seaColor(vec2 q, float t, float fy, float wind, float flash, float lampGlow){
    /* deep water: near black at the bottom, a little sky in it near the horizon */
    float depth = sat((HY - q.y) / 0.44);
    vec3  col   = mix(vec3(0.030, 0.048, 0.056), vec3(0.005, 0.012, 0.018), depth);

    /* sky reflected in the flat part of the sea */
    col += vec3(0.045, 0.060, 0.075) * exp(-depth * 8.0) * (1.0 - fy * 0.55);

    /* the lighthouse lays a broken ribbon of light down the water */
    float ribbon = exp(-abs(q.x - LX) * 13.0) * sat(1.0 - depth * 0.55);
    float glitter = noise2(vec2(q.x * 26.0, q.y * 64.0 - t * 2.4));
    glitter = pow(sat(glitter * 1.5 - 0.35), 2.0);
    col += vec3(1.00, 0.78, 0.48) * ribbon * glitter * lampGlow * 1.3;
    col += vec3(0.50, 0.38, 0.22) * ribbon * exp(-abs(q.y - HY + 0.05) * 6.0) * lampGlow * 0.55;

    /* lightning on the water */
    col += vec3(0.26, 0.32, 0.46) * flash * exp(-depth * 4.0) * 0.55;
    return col;
}

/* ---------------------------------------------------------------------------
   5.  Rain
   ---------------------------------------------------------------------------
   Each cell of a sheared grid holds one falling drop: a short vertical streak
   at a hashed position.  The field scrolls downward so the drops fall, and the
   cell above is checked too so a drop that crosses a cell boundary is not cut
   in half.  Three grids at different scales read as near, mid and far.
   ------------------------------------------------------------------------- */

float rainSheet(vec2 q, float t, float scale, float speed, float wind, float seed, float density){
    vec2 p = q * scale;
    p.x += wind * scale * 0.35 * (q.y + 0.70);   // shear: rain leans with the wind
    p.y += t * speed;                            // scroll: rain falls
    vec2 id = floor(p);
    vec2 f  = fract(p);
    float acc = 0.0;
    for (int i = 0; i < 2; i++){
        vec2  cid = id + vec2(0.0, float(i));
        float h1  = hash21(cid + seed);
        float h2  = hash21(cid * 1.37 + seed + 5.0);
        float x0  = 0.15 + 0.70 * h1;            // where across the cell it falls
        float len = 0.35 + 0.30 * h2;            // how long the streak is
        float dy  = f.y - (h2 - float(i));       // distance below the drop's head
        float inside = step(0.0, dy) * step(dy, len);
        float tail = sat(dy / len);
        float w = 0.055 * (1.0 - 0.35 * tail);
        float dx = 1.0 - sat(abs(f.x - x0) / w);
        acc += inside * dx * (0.55 + 0.45 * (1.0 - tail));
    }
    return sat(acc) * density;
}

/* ---------------------------------------------------------------------------
   6.  The beam
   --------------------------------------------------------------------------- */

/* how strongly a point is lit by the cone of light leaving the lamp */
float beamMask(vec2 p, vec2 origin, float ang, float spread){
    vec2  v = p - origin;
    float r = length(v);
    float a = atan(v.y, v.x);
    float d = abs(atan(sin(a - ang), cos(a - ang)));
    float w = spread * (0.22 + r * 1.25);            // the cone opens up with distance
    float core = 1.0 - sat(d / max(w, 1e-4));
    core = core * core * (3.0 - 2.0 * core);
    float fall = exp(-r * 0.34) * sat(r * 7.0);
    return core * fall;
}

/* a wide, dim halo around the same cone, so the beam has body in the mist */
float beamHalo(vec2 p, vec2 origin, float ang, float spread){
    vec2  v = p - origin;
    float r = length(v);
    float a = atan(v.y, v.x);
    float d = abs(atan(sin(a - ang), cos(a - ang)));
    float w = spread * (0.5 + r * 1.4);
    float c = 1.0 - sat(d / max(w, 1e-4));
    return c * c * exp(-r * 0.30) * sat(r * 5.0);
}

/* ---------------------------------------------------------------------------
   7.  The lighthouse and its rocks
   --------------------------------------------------------------------------- */

vec2 lampPos(){ return vec2(LX, LY + TOWER + 0.048); }

float rockTop(float x){
    float mound    = 0.150 * exp(-pow((x - LX) / 0.20, 2.0));
    float shoulder = 0.055 * sat((-0.30 - x) / 0.55);          // rises towards the left edge
    float jag      = 0.040 * (fbm(vec2(x * 9.0, 1.7)) - 0.5) * 2.0;
    return -0.170 + mound + shoulder + jag;
}

/* signed-ish distance to the tower: a column that tapers as it climbs */
float towerD(vec2 p){
    float y = sat(p.y / TOWER);
    float w = mix(0.058, 0.032, y);
    float d = abs(p.x) - w;
    d = max(d, -p.y);
    d = max(d, p.y - TOWER);
    return d;
}

/* ---------------------------------------------------------------------------
   8.  The yacht
   ---------------------------------------------------------------------------
   Local coordinates: x along the hull (-0.5 stern .. 0.5 bow), y up from the
   waterline, everything in boat lengths.
   ------------------------------------------------------------------------- */

float hullD(vec2 p){
    float sheer = 0.040 + 0.11 * pow(sat( p.x / 0.5), 2.0)
                        + 0.07 * pow(sat(-p.x / 0.5), 2.0);   // deck rises at bow and stern
    float ell   = length(vec2(p.x / 0.52, (p.y + 0.055) / 0.185)) - 1.0;
    return max(ell, p.y - sheer);
}

float mastD(vec2 p){
    float d = abs(p.x + 0.06) - 0.012;
    return max(d, max(-p.y - 0.02, p.y - 0.60));
}

/* a triangular mainsail with a slightly belly-ed leech */
float sailD(vec2 p){
    vec2  a = vec2(-0.055, 0.58);    // head
    vec2  b = vec2(-0.055, 0.06);    // tack
    vec2  c = vec2( 0.40, 0.06);     // clew
    float d1 = a.x - p.x;                                  // inboard of the mast
    float d2 = b.y - p.y;                                  // above the boom
    vec2  e  = c - a;
    float d3 = ((p.y - a.y) * e.x - (p.x - a.x) * e.y) / length(e);
    d3 += 0.040 * sin(sat((p.y - a.y) / (b.y - a.y)) * PI); // belly
    return max(max(d1, d2), d3);
}

/* ---------------------------------------------------------------------------
   9.  main
   --------------------------------------------------------------------------- */

void main(){
    vec2 uv = gl_FragCoord.xy / u_res;
    float aspect = u_res.x / u_res.y;

    /* q: centred, y in -0.5..0.5, x scaled by aspect so circles stay round */
    vec2 q = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

    float t    = u_time;
    float st   = mod(t, CYCLE);
    float fy   = fury(st);
    float wind = windAt(st);
    float fl   = lightning(t, fy);
    float k    = floor(t / 6.0);

    vec2 lp = lampPos();

    /* --- the beam sweeps: a slow oscillation across the water and sky ----- */
    float sweep  = -0.08 + 0.38 * sin(TAU * t / 9.0) + 0.05 * sin(TAU * t / 3.7 + 1.0);
    float beam   = beamMask(q, lp, sweep, 0.15);
    float halo   = beamHalo(q, lp, sweep, 0.15);
    float beamOn = 0.80 + 0.20 * sin(t * 2.3);

    /* --- sky -------------------------------------------------------------- */
    vec3 col = skyColor(q, t, wind, fy, fl);

    /* the beam through the mist: it lights the air and the cloud */
    col += vec3(1.00, 0.84, 0.62) * (beam * 0.65 + halo * 0.35) * beamOn * (0.35 + 0.55 * fy);

    /* --- a low headland on the right, to give the horizon some company ----
       it is a thin ridge sitting ON the horizon, not a wall in front of it */
    float ridge = HY + 0.020 + 0.045 * fbm(vec2(q.x * 1.6 + 9.0, 4.0))
                       + 0.014 * sin(q.x * 3.4 + 2.0);
    float headland = sat((ridge - q.y) / 0.006) * sat((q.y - HY + 0.004) / 0.006)
                   * sat(smoothstep(0.10, 0.60, q.x));
    col = mix(col, vec3(0.016, 0.024, 0.034) + vec3(0.06, 0.07, 0.09) * fl, headland * 0.85);

    /* a breath of mist on the horizon, separating sea from sky */
    col += vec3(0.05, 0.065, 0.08) * exp(-abs(q.y - HY) * 26.0) * (0.4 + 0.6 * fy);

    /* --- the sea, far layer to near --------------------------------------- */
    float ampF = 0.008 + 0.016 * fy;
    float ampM = 0.020 + 0.048 * fy;
    float ampN = 0.040 + 0.090 * fy;

    float yF = HY - 0.004 + swell(q.x, t, ampF, wind,  0.0);
    float yM = MWATER     + swell(q.x, t, ampM, wind, 11.0);
    float yN = NWATER     + swell(q.x, t, ampN, wind, 23.0);

    vec3 water = seaColor(q, t, fy, wind, fl, 0.60 + 0.40 * beamOn);

    /* far water */
    col = mix(col, water * 0.90 + vec3(0.012, 0.018, 0.024), sat((yF - q.y) / 0.004));
    col += vec3(0.42, 0.48, 0.54) * crestFoam(q, yF, 0.010, t, 38.0, 1.0, 0.30 + 0.55 * fy) * 0.5;

    /* mid water */
    col = mix(col, water * 0.66, sat((yM - q.y) / 0.005));
    col += vec3(0.48, 0.54, 0.60) * crestFoam(q, yM, 0.016, t, 28.0, 5.0, 0.35 + 0.65 * fy) * 0.7;

    /* the pool of light where the beam meets the water */
    if (sin(sweep) < -0.03){
        float s  = (HY - lp.y) / sin(sweep);
        float hx = lp.x + s * cos(sweep);
        vec2  hp = vec2((q.x - hx) / 0.40, (q.y - HY) / 0.026);
        col += vec3(1.00, 0.82, 0.56) * exp(-dot(hp, hp) * 1.5) * beamOn * 0.34;
    }

    /* --- the yacht is drawn further down, after the rocks, so that she is
           never hidden behind them ---------------------------------------- */

    /* --- the rocks and the tower ------------------------------------------ */
    float rt = rockTop(q.x);
    float rock = sat((rt - q.y) / 0.004);
    vec3 rockCol = vec3(0.007, 0.011, 0.017);
    rockCol += vec3(0.06, 0.05, 0.035) * exp(-max(0.0, rt - q.y) * 9.0) * 0.6;   // lamp spilling down
    rockCol += vec3(0.03, 0.026, 0.02) * sat(1.0 - abs(q.x - LX) * 2.6) * 0.5;
    col = mix(col, rockCol + vec3(0.10, 0.12, 0.16) * fl * 0.7, rock);

    /* spray where the sea breaks on the stones */
    float surf = sat(1.0 - abs(q.y - (rt + 0.012)) * 30.0);
    surf *= sat(noise2(vec2(q.x * 26.0 + t * 1.6, t * 2.2)) * 1.6 - 0.55);
    surf *= 0.30 + 0.70 * fy;
    col += vec3(0.55, 0.62, 0.70) * surf * 0.65;

    /* tower */
    vec2 tp = q - vec2(LX, LY);
    float dt = towerD(tp);
    float aT = sat(1.0 - dt / 0.004);
    vec3 towerCol;
    {
        /* shade it like a cylinder: dark at the edges, lit down the middle */
        float w   = mix(0.058, 0.032, sat(tp.y / TOWER));
        float cyl = sqrt(sat(1.0 - (tp.x / w) * (tp.x / w)));
        towerCol  = vec3(0.020, 0.026, 0.036) * (0.30 + 0.85 * cyl);
        /* two paint bands, kept subtle so they read at a glance */
        float b1 = sat(1.0 - abs(tp.y - TOWER * 0.42) / 0.030);
        float b2 = sat(1.0 - abs(tp.y - TOWER * 0.78) / 0.030);
        towerCol = mix(towerCol, vec3(0.13, 0.045, 0.038) * (0.4 + 0.7 * cyl), max(b1, b2) * 0.8);
        towerCol += vec3(0.30, 0.24, 0.17) * sat(1.0 - dt / 0.022) * 0.40;   // rim from the lamp
        towerCol += vec3(0.09, 0.11, 0.15) * fl * 0.9;
    }
    col = mix(col, towerCol, aT);

    /* gallery + lamp room */
    float gal = sat(1.0 - (abs(tp.x) - 0.046) / 0.004);
    gal *= sat(1.0 - abs(tp.y - (TOWER + 0.012)) / 0.010);
    col = mix(col, vec3(0.016, 0.020, 0.028), gal);

    vec2  lrd = q - lp;
    float lr2 = length(lrd);
    float lampCore = sat(1.0 - length(lrd * vec2(1.0, 1.6)) * 40.0);
    float lampGlow = exp(-lr2 * 30.0) * 1.0 + exp(-lr2 * 8.0) * 0.30;
    col += vec3(1.00, 0.80, 0.52) * lampGlow * beamOn;
    col += vec3(1.00, 0.93, 0.80) * lampCore * 1.6;

    /* --- the yacht --------------------------------------------------------
       drawn here, after the rocks, so she is never hidden behind them. */
    float bx = yachtX(st);
    float by = MWATER + swell(bx, t, ampM, wind, 11.0);
    float slope = (swell(bx + 0.05, t, ampM, wind, 11.0) - swell(bx - 0.05, t, ampM, wind, 11.0)) / 0.10;
    float heel = -atan(slope) * 0.5 - wind * 0.14;          // rides the swell, leans to the wind

    float scale = mix(0.078, 0.098, sat((bx + 0.22) / 0.92));   // a touch bigger as she comes in
    vec2  bp    = (q - vec2(bx, by)) / scale;
    float cs = cos(heel), sn = sin(heel);
    vec2  br = vec2(bp.x * cs + bp.y * sn, -bp.x * sn + bp.y * cs);

    float dHull = hullD(br);
    float dMast = mastD(br);
    float dSail = sailD(br);

    /* how much of the beam is falling on her right now */
    float lit = beamMask(vec2(bx, by + scale * 0.3), lp, sweep, 0.15);

    float aHull = sat(1.0 - dHull / (scale * 0.8));
    float aMast = sat(1.0 - dMast / (scale * 0.8));
    float aSail = sat(1.0 - dSail / (scale * 0.8));

    vec3 silhouette = vec3(0.010, 0.016, 0.024);
    vec3 rim        = vec3(1.00, 0.78, 0.52);

    /* sail: dark canvas, but it catches the beam and glows through */
    vec3 sailCol = mix(silhouette * 1.8, vec3(0.36, 0.30, 0.24), lit * 0.9);
    sailCol += rim * (0.05 + lit * 0.6);
    col = mix(col, sailCol, aSail * 0.95);

    vec3 hullCol = silhouette + rim * (0.05 + lit * 0.25);
    col = mix(col, hullCol, aHull);
    col = mix(col, hullCol * 1.3, aMast);

    /* her lantern: a small warm flame at the masthead, with a halo */
    vec2  lpos = vec2(bx, by) + vec2(-0.06, 0.58) * scale;
    vec2  ld   = (q - lpos) / scale;
    float lr   = length(ld);
    col += vec3(1.00, 0.55, 0.22) * exp(-lr * 5.0) * 0.6;
    col += vec3(1.00, 0.80, 0.50) * sat(1.0 - lr * 20.0);

    /* her reflection, broken up by the swell and kept off the rocks */
    vec2  rq = vec2(q.x + (noise2(vec2(q.y * 34.0, t * 1.4)) - 0.5) * 0.022, 2.0 * by - q.y);
    vec2  rp = (rq - vec2(bx, by)) / scale;
    vec2  rr = vec2(rp.x * cs + rp.y * sn, -rp.x * sn + rp.y * cs);
    float refl = sat(1.0 - hullD(rr) / (scale * 0.8)) * 0.30 + sat(1.0 - sailD(rr) / (scale * 0.8)) * 0.14;
    refl *= sat(1.0 - (by - q.y) * 6.0);                          // fades as it goes down
    refl *= sat((q.y - rockTop(bx)) * 40.0);                      // never on the stones
    refl *= 0.45 + 0.55 * noise2(vec2(q.x * 60.0, q.y * 24.0 - t * 2.2));
    col = mix(col, silhouette * 1.5 + rim * lit * 0.2, sat(refl) * sat((by - q.y) / 0.09));

    /* --- near water, over everything -------------------------------------- */
    float rip = 0.85 + 0.30 * noise2(vec2(q.x * 40.0, q.y * 90.0 - t * 1.5));
    col = mix(col, water * 0.42 * rip, sat((yN - q.y) / 0.006));
    col += vec3(0.55, 0.62, 0.68) * crestFoam(q, yN, 0.026, t, 18.0, 17.0, 0.50 + 0.50 * fy) * 0.7;
    col += vec3(0.40, 0.46, 0.52) * crestFoam(q, yN - 0.060, 0.014, t, 26.0, 31.0, 0.30 + 0.40 * fy) * 0.5;
    /* the beam catching the near crests as it slides over them */
    float crestBand = sat((yN - q.y) / 0.010) * (1.0 - sat((yN - q.y - 0.010) / 0.045));
    col += vec3(1.00, 0.84, 0.60) * beam * crestBand * 0.55 * beamOn;

    /* --- rain, three sheets ------------------------------------------------ */
    float stormRain = 0.12 + 0.88 * fy;
    float gust = (1.0 - u_film) * exp(-abs(q.x - (u_pointer.x - 0.5) * aspect) * 3.5) * 0.20;
    float r1 = rainSheet(q, t, 16.0, 3.0, wind,  0.0, 0.60 * stormRain + gust);
    float r2 = rainSheet(q, t,  8.0, 1.8, wind, 13.0, 0.42 * stormRain + gust);
    float r3 = rainSheet(q, t, 28.0, 4.6, wind, 29.0, 0.38 * stormRain + gust);
    float rain = sat(r1 + r2 + r3);
    vec3 rainCol = vec3(0.34, 0.42, 0.52);
    col = mix(col, rainCol, rain * 0.34);
    col += vec3(1.00, 0.86, 0.66) * rain * (beam * 0.7 + halo * 0.10) * beamOn;  // rain lit by the beam
    col += vec3(0.55, 0.64, 0.82) * rain * fl * 1.1;

    /* --- the bolt ---------------------------------------------------------- */
    if (fl > 0.02){
        col += vec3(0.72, 0.80, 1.00) * boltChannel(q, k) * fl * 3.2;
    }

    /* --- grade ------------------------------------------------------------- */
    col = col / (1.0 + col * 0.55);                       // gentle shoulder
    col = pow(sat(col), vec3(0.92));

    float vig = sat(1.0 - dot(q * vec2(0.70, 1.0), q * vec2(0.70, 1.0)) * 0.60);
    col *= mix(0.38, 1.0, vig);

    col += (hash21(gl_FragCoord.xy + fract(t) * 137.0) - 0.5) * 0.014;   // grain

    fragColor = vec4(sat(col), 1.0);
}
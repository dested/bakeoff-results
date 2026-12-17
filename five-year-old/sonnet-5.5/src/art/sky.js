// Full-screen painted skies, one shader. Rendered below the 2D canvas.

const VS = `#version 300 es
in vec2 p;
void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FS = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uPlace;   // 0 meadow 1 sea 2 clouds 3 moon 4 candy
uniform float uDusk;    // 0 day .. 0.5 sunset .. 1 night
uniform float uParty;
out vec4 o;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return s; }

vec3 grad3(float y, vec3 a, vec3 b, vec3 c){ return y<.5 ? mix(a,b,smoothstep(0.,.5,y)) : mix(b,c,smoothstep(.5,1.,y)); }

float stars(vec2 uv, float scale, float dens){
  vec2 g = uv*scale; vec2 i = floor(g), f = fract(g)-.5;
  float h = hash(i);
  if(h < dens) return 0.;
  vec2 off = vec2(hash(i+3.1), hash(i+7.7))-.5;
  float d = length(f-off*.6);
  float tw = .65+.35*sin(uTime*(1.+hash(i+1.)*3.)+h*40.);
  return smoothstep(.09,.0,d)*tw + smoothstep(.3,.0,d)*.12*tw;
}

float puffs(vec2 uv, float speed, float sc, float cover){
  vec2 p = vec2(uv.x*sc + uTime*speed, uv.y*sc*1.9);
  float n = fbm(p + fbm(p*1.7)*.55);
  return smoothstep(cover, cover+.22, n);
}

void main(){
  vec2 frag = gl_FragCoord.xy / uRes;
  float y = 1.0 - frag.y;                 // 0 top, 1 bottom
  float asp = uRes.x/uRes.y;
  vec2 uv = vec2(frag.x*asp, y);
  float t = uTime;
  vec3 col;
  float sunset = 1.0 - abs(uDusk-.5)*2.0; sunset = clamp(sunset,0.,1.);
  float night = smoothstep(.5,1.,uDusk);

  if(uPlace < .5){           // meadow sky
    col = grad3(y, vec3(.33,.66,.98), vec3(.62,.86,1.), vec3(1.,.93,.90));
    vec2 sp = vec2(asp*.2, .24);
    float d = distance(uv, sp);
    col += vec3(.5,.4,.15) * exp(-d*4.) * .5 * (1.-uDusk);
    float rays = pow(max(0., sin(atan(uv.y-sp.y, uv.x-sp.x)*11. + t*.12)), 3.);
    col += vec3(.6,.55,.35)*rays*exp(-d*2.2)*.14*(1.-uDusk);
    float c = puffs(uv, .006, 2.3, .56);
    float c2 = puffs(uv+vec2(3.,.02), .006, 2.3, .56);
    col = mix(col, mix(vec3(.86,.9,1.), vec3(1.), smoothstep(0.,1.,c-c2*.5)), c*smoothstep(.75,.15,y)*.9);
  } else if(uPlace < 1.5){   // under the sea
    col = grad3(y, vec3(.36,.93,.93), vec3(.10,.58,.86), vec3(.10,.20,.55));
    float ang = (uv.x - asp*.5) / (y+.55);
    float ray = noise(vec2(ang*7.+t*.22, t*.08))*noise(vec2(ang*13.-t*.3, 2.));
    col += vec3(.65,1.,.9) * pow(ray,1.5) * .75 * smoothstep(1.,.0,y);
    vec2 p = uv*7.;
    float ca = 0.;
    for(int i=0;i<3;i++){ p += vec2(sin(p.y*1.3+t*.7), cos(p.x*1.1-t*.6))*.45; ca += abs(sin(p.x)+sin(p.y)); }
    col += vec3(.5,1.,1.) * pow(max(0.,1.-ca/3.2),3.) * .5 * (1.-y*.7);
    float surf = smoothstep(.09,.0,y + sin(uv.x*9.+t*1.3)*.012 + sin(uv.x*17.-t)*.007);
    col += surf*.45;
    col += vec3(stars(uv+vec2(0., t*.02), 16., .93))*.22;
  } else if(uPlace < 2.5){   // cloud kingdom at golden hour
    col = grad3(y, vec3(.45,.55,.98), vec3(.96,.70,.90), vec3(1.,.87,.62));
    vec2 sp = vec2(asp*.2, .42);
    float d = distance(uv, sp);
    col += vec3(1.,.82,.45)*exp(-d*3.2)*.6;
    float rays = pow(max(0., sin(atan(uv.y-sp.y, uv.x-sp.x)*14. - t*.09)), 4.);
    col += vec3(1.,.9,.6)*rays*exp(-d*1.8)*.22;
    float c = puffs(uv*vec2(1.,1.), .008, 1.8, .55);
    col = mix(col, vec3(1.,.92,.96), c*.75);
    float low = puffs(uv+vec2(9.,0.), .016, 3.2, .42)*smoothstep(.55,.95,y);
    col = mix(col, vec3(1.,.97,.99), low);
    col += vec3(stars(uv, 14., .965))*smoothstep(.35,0.,y)*.5;
  } else if(uPlace < 3.5){   // the moon
    col = grad3(y, vec3(.05,.03,.18), vec3(.14,.07,.36), vec3(.36,.16,.52));
    vec2 q = uv*2.1 + vec2(t*.004,0.);
    float n = fbm(q + fbm(q*1.6+t*.006)*1.3);
    col += vec3(.85,.25,.75)*smoothstep(.45,.85,n)*.45;
    col += vec3(.15,.6,.9)*smoothstep(.5,.9,fbm(q*1.4+7.))*.4;
    col += vec3(stars(uv, 17., .82)) + vec3(.8,.9,1.)*stars(uv+2., 7., .86)*1.2;
    float band = exp(-pow((y-.22-sin(uv.x*2.1+t*.11)*.07-sin(uv.x*4.7-t*.07)*.035)*9.,2.));
    col += vec3(.2,.95,.7)*band*.22*(.6+.4*noise(vec2(uv.x*14.+t*.3, t*.1)));
  } else {                   // candy land
    col = grad3(y, vec3(.99,.62,.86), vec3(1.,.80,.87), vec3(1.,.93,.76));
    vec2 sp = vec2(asp*.5, .62);
    float ang = atan(uv.y-sp.y, uv.x-sp.x);
    float d = distance(uv, sp);
    float sw = smoothstep(-.15,.15, sin(ang*9. + d*5. - t*.18));
    col = mix(col, col*vec3(1.02,.90,1.04)+vec3(.05), sw*smoothstep(0.,.5,d)*.8);
    float c = puffs(uv, .007, 2.6, .57);
    col = mix(col, vec3(1.,.97,1.), c*smoothstep(.7,.1,y)*.85);
    col += vec3(stars(uv, 15., .95))*.55;
  }

  // the day winding down
  if(uDusk > 0.001){
    vec3 eve = grad3(y, vec3(.38,.25,.66), vec3(.95,.45,.58), vec3(1.,.72,.38));
    col = mix(col, eve*(.72+col*.38), sunset*.86);
    vec3 nt = grad3(y, vec3(.025,.035,.14), vec3(.08,.09,.30), vec3(.22,.17,.44));
    float n = fbm(uv*2.4 + vec2(t*.004,0.));
    nt += vec3(.12,.07,.2)*smoothstep(.45,.9,n);
    nt += vec3(stars(uv, 17., .86)) + vec3(1.,.95,.8)*stars(uv+5., 7., .9)*1.1;
    col = mix(col, nt, night);
  }
  if(uParty > 0.001){
    float a = atan(y-.6, uv.x-asp*.5);
    vec3 r = .5+.5*cos(6.283*(a*.9+t*.1+vec3(0.,.33,.67)));
    col = mix(col, mix(col, r, .5), uParty*.5);
  }
  col += (hash(gl_FragCoord.xy+fract(t))-.5)/200.;
  o = vec4(col, 1.);
}`;

export class Sky {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.ok = false;
    if (this.gl) this.init();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; });
    canvas.addEventListener('webglcontextrestored', () => this.init());
  }

  init() {
    const gl = this.gl;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(prog)); return; }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const n of ['uRes', 'uTime', 'uPlace', 'uDusk', 'uParty']) this.u[n] = gl.getUniformLocation(prog, n);
    this.ok = true;
  }

  resize(w, h) {
    // soft art: half resolution is indistinguishable and saves a tablet's battery
    const k = Math.min(1, 1300 / Math.max(w, h));
    this.canvas.width = Math.max(2, Math.round(w * k));
    this.canvas.height = Math.max(2, Math.round(h * k));
  }

  draw(time, place, dusk, party) {
    if (!this.ok) return;
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform2f(this.u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.u.uTime, time % 3000);
    gl.uniform1f(this.u.uPlace, place);
    gl.uniform1f(this.u.uDusk, dusk);
    gl.uniform1f(this.u.uParty, party);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

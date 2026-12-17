// The mouth of a foxglove, drawn by the graphics card. The file goes in, the customers come out.
const FRAG = `#version 300 es
precision highp float;
uniform vec2 res; uniform float time; uniform float open; uniform float dive; uniform vec2 at; uniform float size; uniform vec2 look;
out vec4 o;
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h2(vec2 p){ float n=h1(p); return vec2(n,h1(p+n+3.1)); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float a=0.,w=.5; for(int i=0;i<4;i++){ a+=w*ns(p); p=p*2.03+7.1; w*=.5; } return a; }

vec3 leaves(vec2 uv){
  vec3 c=mix(vec3(.022,.115,.082),vec3(.075,.27,.185),smoothstep(-.9,1.1,uv.y*.55+uv.x*.55));
  float f=fb(uv*1.5+vec2(0.,time*.012)); c*=.72+.62*f;
  // other bells on the stem, out of focus
  for(int i=0;i<9;i++){
    float k=float(i); vec2 r=h2(vec2(k,7.));
    vec2 c0=vec2(mix(-1.55,1.75,r.x),mix(-1.05,1.05,r.y))+.02*vec2(sin(time*.22+k),cos(time*.17+k*2.));
    float s=mix(.07,.24,h1(vec2(k,2.)));
    float d=length((uv-c0)*vec2(1.,.82))/s;
    vec3 pink=mix(vec3(.55,.12,.40),vec3(.85,.42,.70),h1(vec2(k,9.)));
    float a=smoothstep(1.,.35,d)*(.3+.7*smoothstep(-1.2,1.2,uv.x)); c=c*(1.-.5*a)+pink*vec3(1.,.45,.9)*.30*a;
  }
  return c;
}

void main(){
  vec2 uv=(gl_FragCoord.xy-.5*res)/res.y*2.;
  vec3 col=leaves(uv);
  vec2 p=(uv-at)/size;
  float z=1.+dive*dive*26.; p/=z;
  float sw=.018*sin(time*.5); p=mat2(cos(sw),-sin(sw),sin(sw),cos(sw))*p;
  p.y*=1.1;
  float th=atan(p.y,p.x), r=length(p);
  float low=-sin(th);
  float five=cos(5.*(th+1.5708)); float R=.86+.085*low+.034*five+.012*cos(3.*th+.6)+.006*sin(11.*th+time*.5)+.004*sin(23.*th-time*.3)+.05*open;
  float M=.57+.055*low+.009*five+.075*open+.006*sin(time*.7);
  // shadow on the leaves behind
  vec2 ps=p+vec2(-.07,.13); float ks=length(ps)/(R*1.02);
  col*=1.-.62*smoothstep(1.28,.78,ks)*(1.-dive);
  float k=r/R;
  float px=2./(res.y*size*z);
  float in0=smoothstep(R+px*1.5,R-px*1.5,r);
  if(in0>0.){
    float w=r<M ? 1.05*(M/max(r,.004)-1.) : -(r-M)*1.25;      // how far down the bell, from the lip
    vec2 par=look*.06*smoothstep(0.,2.,w);
    float tt=th+par.x*cos(th)-par.y*sin(th);
    vec3 c;
    vec3 pale=vec3(.988,.905,.953), rose=vec3(.905,.50,.755), deep=vec3(.70,.145,.50), dark=vec3(.12,.018,.085);
    if(r<M){
      float depth=1.-exp(-w*.80);
      c=mix(pale,rose,smoothstep(.10,.62,depth));
      c=mix(c,vec3(.50,.09,.35),smoothstep(.42,.74,depth));
      c=mix(c,dark,smoothstep(.60,.86,depth));
      float top=smoothstep(-.2,1.,-low);
      c=mix(c,c*vec3(1.02,.66,.86),top*.55*(1.-depth));           // light coming through the petal
      c*=1.-.07*smoothstep(0.,.10,M-r)*smoothstep(.26,.10,M-r)*(.5+.5*top);
      float vein=fb(vec2(tt*9.,w*1.2)); c*=mix(vec3(1.),mix(vec3(.96,.83,.91),vec3(1.05,1.03,1.04),smoothstep(.2,.75,vein)),smoothstep(0.,.5,w));
    } else {
      float n=(r-M)/max(R-M,.001);
      c=mix(mix(pale,rose,.10),rose,smoothstep(0.,.34,n)); c=mix(c,deep,smoothstep(.18,.86,n+.10*(fb(vec2(tt*5.,n*2.))-.5)));
      float roll=sin(clamp(n,0.,1.)*3.1416); float topl=smoothstep(-.2,1.,-low); c=mix(c,c*vec3(1.02,.66,.86),topl*.55*(1.-smoothstep(0.,.5,n)));
      c*=mix(1.,.80,smoothstep(.45,1.,n))+.16*roll;
      c=mix(c,vec3(1.,.80,.92),.40*pow(roll,3.)*smoothstep(.2,1.,-low+.35));
      float v=fb(vec2(tt*26.,n*1.6)); c=mix(c,deep*.72,.24*smoothstep(.52,.75,v)*(1.-n*.4));
      c+=.10*smoothstep(.93,1.,n);
    }
    // the speckles: dark, each in its pale ring, thickest on the lower lip
    float N=24.; vec2 g=vec2(tt/6.28318*N,w*N/6.28318*1.02);
    vec2 id=floor(g); float best=9.,bs=0.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 c0=id+vec2(x,y); vec2 q=vec2(mod(c0.x+N*4.,N),c0.y); vec2 j=h2(q+vec2(1.7,9.2));
      float a=(c0.x+.5)/N*6.28318; float want=smoothstep(-.28,.75,-sin(a))*smoothstep(-2.2,-.1,c0.y)*smoothstep(15.,5.,c0.y);
      if(h1(q+4.4)>want*1.05) continue;
      vec2 d=(g-(c0+.5+(j-.5)*.62))*vec2(1.,.86);
      float s=mix(.13,.30,j.x*j.x)*(.70+.40*want)*(c0.y<-.5?.74:1.); float e=length(d)+.016*sin(atan(d.y,d.x)*2.+j.y*6.)+.010*sin(atan(d.y,d.x)*5.+j.x*9.);
      if(e/s<best){best=e/s;bs=s;}
    }
    float fade=1.-smoothstep(1.2,3.4,w);
    c=mix(c,mix(vec3(1.,.965,.985),c,.12),.94*fade*smoothstep(1.85,1.45,best));
    c=mix(c,vec3(.30,.018,.165)*(.8+.45*fade),(.35+.65*fade)*smoothstep(1.06,.92,best));
    // fine hairs on the lower lip
    float hair=ns(vec2(tt*120.,w*9.)); c+=.05*smoothstep(.82,1.,hair)*smoothstep(.0,.6,low)*smoothstep(1.2,0.,w);
    c+=vec3(.16,.05,.11)*open*smoothstep(2.4,0.,w)*step(r,M);
    col=mix(col,c,in0);
  }
  col=mix(col,vec3(.066,.227,.172),smoothstep(.72,1.,dive));
  col+=(h1(gl_FragCoord.xy+fract(time))-.5)/255.*1.5;
  o=vec4(col,1.);
}`
const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`

export type Bell = { open(v: number): void; dive(): Promise<void>; surface(): void; stop(): void }

export function bell(canvas: HTMLCanvasElement, place: () => { x: number; y: number; r: number }): Bell | null {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })
  if (!gl) return null
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(s)); return null }
    return s
  }
  const v = sh(gl.VERTEX_SHADER, VERT), f = sh(gl.FRAGMENT_SHADER, FRAG)
  if (!v || !f) return null
  const prog = gl.createProgram()!
  gl.attachShader(prog, v)
  gl.attachShader(prog, f)
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null
  gl.useProgram(prog)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0)
  const u = (n: string) => gl.getUniformLocation(prog, n)
  const U = { res: u('res'), time: u('time'), open: u('open'), dive: u('dive'), at: u('at'), size: u('size'), look: u('look') }
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  let want = 0, open = 0, dive = 0, diving = 0, run = true, lx = 0, ly = 0, tx = 0, ty = 0, done: (() => void) | null = null
  const t0 = performance.now()
  const move = (e: PointerEvent) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = 1 - (e.clientY / innerHeight) * 2 }
  addEventListener('pointermove', move)
  let last = t0
  let cost = 0, frames = 0, scale = Math.min(devicePixelRatio || 1, 1.5)
  const draw = (t: number) => {
    if (!run) return
    const dt = Math.min(0.05, (t - last) / 1000)
    last = t
    // On a slow machine, draw fewer dots rather than fewer pictures.
    cost += dt
    if (++frames === 20) { if (cost / 20 > 0.03 && scale > 0.4) scale *= 0.7; cost = 0; frames = 0 }
    const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    gl.viewport(0, 0, w, h)
    open += (want - open) * Math.min(1, dt * 7)
    lx += (tx - lx) * Math.min(1, dt * 3)
    ly += (ty - ly) * Math.min(1, dt * 3)
    if (diving) { dive = Math.min(1, dive + dt / 0.75); if (dive >= 1 && done) { done(); done = null } }
    const b = place()
    const H = canvas.clientHeight || 1, W = canvas.clientWidth || 1
    gl.uniform2f(U.res, w, h)
    gl.uniform1f(U.time, still ? 4 : (t - t0) / 1000)
    gl.uniform1f(U.open, open)
    gl.uniform1f(U.dive, dive)
    gl.uniform2f(U.at, ((b.x - W / 2) / H) * 2, -((b.y - H / 2) / H) * 2)
    gl.uniform1f(U.size, (b.r / H) * 2)
    gl.uniform2f(U.look, lx, ly)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
  return {
    open(v) { want = v },
    dive() { diving = 1; return new Promise((r) => { if (still) { dive = 1; r() } else { done = r; setTimeout(() => { done?.(); done = null }, 1400) } }) },
    surface() { diving = 0; dive = 0 },
    stop() { run = false; removeEventListener('pointermove', move); gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
}

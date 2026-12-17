// Eyes and mouths are drawn by maths on patches that hug the head: crisp at any size,
// and every feeling is a slider.
import * as THREE from 'three';
import { ENV } from './toy.js';

const V = `varying vec2 vP; attribute vec4 tint; varying vec3 vN2; void main(){ vP = tint.xy*2.-1.; vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; }`;
const HEAD = `varying vec2 vP; uniform float uTime; uniform vec3 uAmbTop, uFaceSun;
vec3 lit(vec3 c){ return min(c * (uAmbTop*.62 + uFaceSun*.40), vec3(1.)); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
float heart(vec2 p){ p.x=abs(p.x); p.y+=.55; if(p.y+p.x>1.) return length(p-vec2(.25,.75))-.35355; return sqrt(min(dot(p-vec2(0.,1.),p-vec2(0.,1.)), dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y); }
#define INK vec3(.045,.022,.085)
`;
ENV.uFaceSun = { value: new THREE.Color(1, 1, 1) };

const EYE = HEAD + `uniform float uLid,uHappy,uWide,uDizzy,uHeart,uSide,uBrow,uStar; uniform vec2 uLook; uniform vec3 uIris, uSkin;
void main(){
  vec2 p = vP * 1.12; p.x *= uSide; float aa = fwidth(p.y) * 1.1;
  vec2 r = vec2(.66,.82) * (1. + .12*uWide);
  float k = length(p/r); float e = (k - 1.) * .72;
  float lid = clamp(uLid,0.,1.), x2 = p.x*p.x;
  float shut = smoothstep(.78,.96,lid), bend = mix(mix(-.25,-.42,lid), .62, shut); float top = mix(1.05, -.30, lid) + bend*x2 - (uBrow*.5+.22*lid*(1.-shut))*p.x*(1.-shut);
  float bot = mix(-1.1, .20 + .34*(1.-x2*1.6), uHappy);
  float open = max(max(e, (p.y - top)*.8), (bot - p.y)*.8);
  float inside = smoothstep(aa, -aa, open)*(1.-shut);
  vec2 c = uLook*vec2(.21,.17)*vec2(uSide,1.);
  float ir = .60 - .12*uWide, d = length((p - c)*vec2(1.06,.94));
  vec3 col = vec3(1.);
  vec3 iris = mix(INK*1.3, uIris, smoothstep(.22, -.5, p.y - c.y)); iris = mix(iris, uIris*1.5, smoothstep(.16,.0,abs(d-ir*.80))*smoothstep(.1,-.45,p.y-c.y)*.8);
  iris = mix(iris, INK, smoothstep(ir*.56+aa, ir*.56-aa, d));
  col = mix(col, iris, smoothstep(ir+aa, ir-aa, d));
  col = mix(col, INK, smoothstep(ir+.05, ir-.02, d)*smoothstep(ir-.08, ir, d));
  if (uDizzy > .01) { float a = atan(p.y,p.x), s = sin(a + length(p)*22. - uTime*9.); col = mix(col, mix(vec3(1.), vec3(.35,.2,.75), smoothstep(-.2,.2,s)), uDizzy); }
  if (uHeart > .01) { float h = heart((p-c*.4)*(1.25 + .12*sin(uTime*9.))); col = mix(col, mix(vec3(1.,.86,.9), vec3(1.,.10,.28), smoothstep(aa*2.,-aa*2.,h)), uHeart); }
  col = mix(col, col*vec3(.72,.66,.86), smoothstep(.42,.0, top - p.y)*.7*(1.-uHappy));
  vec2 hc = vec2(-.2*uSide,.30) + c*.5; float hl = smoothstep(.19+aa,.19-aa,length((p-hc)*vec2(1.,.85)));
  hl = max(hl, smoothstep(.085+aa,.085-aa,length(p-c*.6-vec2(.2*uSide,-.30)))*.85);
  if (uStar > .01) { vec2 q = p-c-vec2(.0,.0); float s4 = pow(abs(q.x),.5)+pow(abs(q.y),.5); hl = max(hl, uStar*smoothstep(.68,.60,s4)); }
  col = mix(lit(col), vec3(1.), hl*(1.-uHeart)*(1.-.0*uDizzy));
  col = mix(col, lit(INK), smoothstep(.6,.95,uHappy));
  // lash line follows whatever edge is on top
  float edge = max(abs(max(e, (p.y-top)*.8)) - .050, (bot + .02 - p.y));
  float line = smoothstep(aa, -aa, max(edge, -(p.y + .10 + lid*.45 - .25*abs(p.x))))*(1.-shut);
  line = max(line, smoothstep(aa, -aa, max(abs(p.y-top)*.86 - .058, abs(p.x) - r.x*.98))*shut);
  float ls = 9.;
  for (int i=0;i<3;i++){ float a = .42 + float(i)*.40; vec2 o = r*vec2(cos(a),sin(a)); float lt = top; 
    vec2 q = vec2(o.x, min(o.y, mix(1.05,-.30,lid) + bend*o.x*o.x - (uBrow*.5+.22*lid*(1.-shut))*o.x*(1.-shut))); vec2 dir = normalize(vec2(1., mix(.75, -.35, lid) + float(i)*.22)); ls = min(ls, seg(p, q*.97, q + dir*(.20 - .03*float(i))) - .036); }
  line = max(line, smoothstep(aa,-aa,ls));
  vec3 o = mix(col, lit(INK), line);
  float a = max(inside, line);
  if (a < .004) discard;
  gl_FragColor = vec4(o, a);
  #include <colorspace_fragment>
}`;

const MOUTH = HEAD + `uniform float uSmile,uOpen,uWideM,uOh,uWave,uTeeth;
void main(){
  vec2 p = vP * vec2(1.4, 1.); float aa = fwidth(p.y)*1.1;
  // nostrils
  float n = length(vec2((abs(p.x)-.36)*1.5 - (p.y-.66)*.35, p.y-.66))-.075;
  float A = smoothstep(aa,-aa,n)*.55; vec3 C = vec3(.75,.32,.42);
  vec2 q = p - vec2(0.,-.10);
  float w = mix(mix(.52,.78,uWideM), .26, uOh), xx = clamp(q.x/w,-1.2,1.2);
  float cv = uSmile*.34*xx*xx + uWave*.10*sin(q.x*13. + uTime*16.);
  float yu = cv + uOpen*mix(.10,.30,uOh)*(1.-xx*xx) - uSmile*.12, yl = cv - uSmile*.12 - uOpen*mix(.66,.44,uOh)*(1.-pow(abs(xx),mix(2.6,2.,uOh)));
  float mid = (yu+yl)*.5, hh = max((yu-yl)*.5, 0.);
  float dy = abs(q.y-mid)-hh, dx = abs(q.x)-w; float g = max(dy, dx);
  float sl = .8/(1. + abs(uSmile)*abs(xx)*.55 + uOpen*pow(abs(xx),3.)*1.6);
  float ln = smoothstep(aa,-aa, max(dy*sl - .050, dx*.9-.03));
  float inn = smoothstep(aa,-aa, max(dy*sl + .012, dx));
  vec3 m = mix(vec3(.42,.05,.16), vec3(.62,.08,.2), smoothstep(yu,yl,q.y));
  float tg = length((q-vec2(0., yl+.02))*vec2(.8,1.25))-w*.52; m = mix(m, vec3(1.,.42,.5), smoothstep(aa,-aa,tg));
  m = mix(m, vec3(1.), uTeeth*smoothstep(aa,-aa, (yu-.16)-q.y)*smoothstep(.2,.4,uOpen));
  vec3 o = mix(INK*1.5+vec3(.12,.02,.05), m, inn*step(.02,uOpen));
  C = mix(C, o, ln); A = max(A, ln);
  if (A < .004) discard;
  gl_FragColor = vec4(lit(C), A);
  #include <colorspace_fragment>
}`;

const mat = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: frag, uniforms: { uTime: ENV.uTime, uAmbTop: ENV.uAmbTop, uFaceSun: ENV.uFaceSun, ...uniforms }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
const u = (v) => ({ value: v });
export function eyeMaterials(iris, skin) {
  const s = { uLid: u(0), uHappy: u(0), uWide: u(0), uDizzy: u(0), uHeart: u(0), uBrow: u(0), uStar: u(0), uLook: u(new THREE.Vector2()), uIris: u(new THREE.Color(iris)), uSkin: u(skin) };
  return { s, L: mat(EYE, { ...s, uSide: u(1) }), R: mat(EYE, { ...s, uSide: u(-1) }) };
}
export function mouthMaterial() { const s = { uSmile: u(1), uOpen: u(0), uWideM: u(0.3), uOh: u(0), uWave: u(0), uTeeth: u(0) }; return { s, m: mat(MOUTH, s) }; }

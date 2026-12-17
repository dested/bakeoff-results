import { T, put, min } from './art.js'
export const canvas = document.querySelector('canvas')
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: false,
  alpha: false,
  powerPreference: 'high-performance',
})
renderer.autoClear = false
export const scene = new T.Scene(),
  overlay = new T.Scene()
const near = 0.1,
  far = 60
const camera = new T.OrthographicCamera(-8, 8, 10, 0, near, far)
camera.position.z = 24
export const size = { w: 16, h: 10, portrait: false }
const screen = new T.PlaneGeometry(2, 2),
  vertexShader = `
varying vec2 v;
void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
`
export const skyTop = new T.Color(),
  skyLow = new T.Color(),
  skyGlow = new T.Color()
export const weather = { value: 0 },
  airTime = { value: 0 },
  dusk = { value: 0 }
const sky = new T.Mesh(
  screen,
  new T.ShaderMaterial({
    vertexShader,
    fragmentShader: `
uniform vec3 top,low,glow;
uniform float weather,airTime,dusk;
varying vec2 v;
void main(){
 vec3 c=mix(low,top,smoothstep(.2,1.25,v.y));
 c=mix(c,glow,.56*(1.-smoothstep(.17,.73,length((v-vec2(.48,.37))*vec2(1.25,1.)))));
 if(weather==1.){
   float x=v.x+.185*v.y+.013*sin(v.y*11.+airTime*.8);
   float light=max(.0,.5+.5*sin(x*38.+sin(x*29.+airTime*.633)));
   float beam=pow(light,4.)+.6*pow(.5+.5*cos(x*91.+airTime),6.);
   c+=vec3(.18,.186,.114)*beam*pow(v.y,1.422);
   c+=vec3(.22,.36,.27)*smoothstep(.95,1.,v.y+.014*sin(v.x*33.+airTime));
 }else if(weather==3.){
   float r=v.y+v.x*.365+.172*sin(v.x*6.8+airTime*.22);
   c+=vec3(.17,.038,.242)*pow(.5+.5*sin(r*12.),3.);
 }else if(weather==6.){
   c+=vec3(.16,.28,.15)*pow(.5+.5*cos(v.y*10.+v.x*9.+sin(v.x*11.+airTime*.316)),5.);
 }
 c=mix(c,c*vec3(.61,.482,.76)+vec3(.073,.01,.13),dusk);
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 gl_FragColor=vec4(c+(grain-.5)*.008,1.);
}`,
    uniforms: {
      weather,
      airTime,
      dusk,
      top: { value: skyTop },
      low: { value: skyLow },
      glow: { value: skyGlow },
    },
    depthWrite: false,
    depthTest: false,
  })
)
sky.renderOrder = -5
sky.frustumCulled = false
scene.add(sky)
const buffer = new T.WebGLRenderTarget(2, 2, {
  depthTexture: new T.DepthTexture(2, 2),
  samples: navigator.maxTouchPoints > 1 ? 0 : 4,
})
const occlusion = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
const ratio = new T.Vector2(1, 1),
  pixel = new T.Vector2(1, 1)
const uniforms = {
  ratio: { value: ratio },
  pixel: { value: pixel },
  depth: { value: buffer.depthTexture },
  frame: { value: buffer.texture },
  shade: { value: occlusion.texture },
}
function pass(fragmentShader) {
  let obj = new T.Mesh(
    screen,
    new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthWrite: false, depthTest: false })
  )
  obj.frustumCulled = false
  return obj
}
// Compare linear view depth in opposite directions for soft contact shading.
const ao = pass(`
varying vec2 v;
uniform sampler2D depth;
uniform vec2 ratio,pixel;
float valley(vec2 offset,float d,float r){
 vec2 ctr=(floor(v/pixel)+.5)*pixel;
 offset=floor(offset/pixel+.5)*pixel;
 float a=(d-texture2D(depth,ctr+offset).r)*59.9;
 float b=(d-texture2D(depth,ctr-offset).r)*59.9;
 float u=clamp(a/r,-1.,1.);
 float w=clamp(b/r,-1.,1.);
 float amount=max(0.,u+w-.055);
 return amount*(1.-smoothstep(.35,1.65,max(a,b)));
}
void main(){
 float d=texture2D(depth,(floor(v/pixel)+.5)*pixel).r;
 if(d>.503){gl_FragColor=vec4(0.,d,0.,1.);return;}
 float rand=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec2 delta=vec2(cos(rand*3.14),sin(rand*3.14));
 float sum=0.;
 for(int i=0;i<10;i++){
   float x=(float(i)+.55)/10.;
   float r=.037+.57*x*x;
   sum+=valley(r*delta/ratio,d,r*1.3);
   delta=mat2(.362,.932,-.932,.362)*delta;
 }
 gl_FragColor=vec4(sum*.081*(1.-smoothstep(.41,.49,d)),d,0.,1.);
}`)
const combine = pass(`
varying vec2 v;
uniform sampler2D frame,shade,depth;
uniform vec2 pixel;
void main(){
 vec3 c=texture2D(frame,v).rgb;
 float d=texture2D(depth,v).r,total=0.,weight=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
   vec2 s=texture2D(shade,v+pixel*vec2(float(i),float(j))*1.55).rg;
   float w=1./(1.+8000.*(d-s.g)*(d-s.g));
   total+=w*s.r;weight+=w;
 }
 c=mix(c,vec3(.78,.79,1.),.186*smoothstep(.50,.683,d)*(1.-step(.99,d)));
 c*=1.-vec3(.62,.84,.59)*total/weight;
 gl_FragColor=vec4(c,1.);
}`)
export function resize() {
  let w = innerWidth,
    h = innerHeight,
    aspect = w / h
  size.portrait = aspect < 1.03
  size.h = aspect < 0.78 ? 10.5 / aspect : aspect < 1.32 ? 13.25 / aspect : 10
  size.w = size.h * aspect
  const scale = min(devicePixelRatio * 1.17, 2.4, Math.sqrt(3500000 / (w * h)))
  renderer.setSize(Math.round(w * scale), Math.round(h * scale), false)
  const { width, height } = canvas
  buffer.setSize(width, height)
  occlusion.setSize(Math.floor(width / 2), Math.floor(height / 2))
  ratio.set(size.w, size.h)
  pixel.set(1 / width, 1 / height)
  Object.assign(camera, { left: -size.w / 2, right: size.w / 2, top: size.h, bottom: 0 })
  camera.updateProjectionMatrix()
}
resize()
export function render() {
  renderer.setRenderTarget(buffer)
  renderer.clear()
  renderer.render(scene, camera)
  renderer.setRenderTarget(occlusion)
  renderer.render(ao, camera)
  renderer.setRenderTarget(null)
  renderer.render(combine, camera)
  renderer.render(overlay, camera)
}
const plane = new T.PlaneGeometry(2, 2)
export function sprite(parent, fragmentShader, uniforms = {}, depthTest = false) {
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest,
    depthWrite: false,
    vertexShader: `
 varying vec2 v;
 void main(){
   v=position.xy;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
    fragmentShader,
  })
  let o = put(parent, new T.Mesh(plane, mat))
  o.u = mat.uniforms
  return o
}
export function shadow(p) {
  const o = sprite(
    p,
    `
 varying vec2 v;
 uniform float amount;
 void main(){
   float d=dot(v,v);
   gl_FragColor=vec4(.35,.17,.6,amount*pow(max(0.,1.-d),2.5));
 }`,
    { amount: { value: 0.3 } },
    true
  )
  return o
}
export function bubble(p) {
  const o = sprite(
    p,
    `
 varying vec2 v;
 uniform float amount,t;
 void main(){
   vec2 a=v*1.04;
   float r=length(a);
   float px=fwidth(r)*.65;
   float z=sqrt(max(0.,1.-r*r));
   float h=sin(t*1.1)*.1;
   vec3 iri=.73+.32*cos(a.y*4.+z*8.0+a.x*2.+t*.72+vec3(0.,2.094,4.189));
   vec3 c=mix(iri,vec3(.96,1.,1.),.5*pow(r,4.));
   float edge=1.-smoothstep(.008,.033+px,abs(r-.978));
   float alpha=.07+.14*r+.52*pow(r,5.);
   float arc=smoothstep(-.45,.65,-a.y+.32*a.x);
   float thin=exp(-pow(abs(r-.81)*11.,2.))*arc;
   c=mix(c,iri*1.25,thin);
   alpha+=thin*.34;
   float white=edge*.94;
   vec2 b=mat2(.8,-.6,.6,.8)*a;
   float shine=length(vec2((b.x-h)*2.7,(b.y-.78+b.x*b.x*.56)*9.6));
   white+=1.-smoothstep(.7,1.1,shine);
   white+=1.-smoothstep(.05,.08,length(b-vec2(.46+h,.64)));
   white+=.9*(1.-smoothstep(.09,.13,length(b-vec2(-.47,-.73))));
   white+=.75*exp(-pow(abs(r-.9)*45.,2.))*smoothstep(.72,.91,-a.y);
   alpha=clamp(alpha+white,0.,1.);
   c=mix(c,vec3(1.),clamp(white,0.,1.));
   gl_FragColor=vec4(c,amount*alpha*(1.-smoothstep(1.-px,1.+px,r)));
 }`,
    { amount: { value: 1 }, t: { value: 0 } }
  )
  return o
}

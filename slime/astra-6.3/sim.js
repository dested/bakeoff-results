const shared = /* wgsl */ `
struct Params {
  // dimensions, time step and chemical deposited per visit
  grid: vec4f,
  traits: array<vec4f,3>,
  affinity: array<vec4f,3>,
  sensing: vec4f,
  diffusion: vec4f,
  stroke: vec4f,
  brush: vec4f,
  view: vec4f,
}
@group(0) @binding(0) var<uniform> u: Params;
@group(0) @binding(1) var trails: texture_2d<f32>;
@group(0) @binding(2) var linear: sampler;
@group(0) @binding(3) var<storage,read_write> visits: array<atomic<u32>>;

fn rotate(d: vec2f, a: f32) -> vec2f {
  let s=sin(a); let c=cos(a);
  return vec2f(c*d.x-s*d.y,s*d.x+c*d.y);
}
fn strokeDelta(p: vec2f) -> vec2f {
  let d = p-u.stroke.xy;
  let v = u.stroke.zw-u.stroke.xy;
  return d - v*clamp(dot(d,v)/max(.00001,dot(v,v)),0.,1.);
}
fn swirl(p: vec2f, inv: f32) -> vec3f {
  let off=p-u.stroke.zw;
  let k=1.-smoothstep(0.,u.brush.y,length(off));
  let twist=inv*k*k*.155*u.brush.z;
  let drift=clamp(u.stroke.zw-u.stroke.xy,vec2f(-24),vec2f(24));
  return vec3f(u.stroke.zw+rotate(off,twist)+inv*k*.57*drift,twist);
}
`
const walk =
  shared +
  /* wgsl */ `
@group(0) @binding(4) var<storage,read_write> agents: array<vec4f>;

fn hash(seed:u32) -> u32 {
  var n = seed;
  n = (n ^ (n >> 16u)) * 0x7feb352du;
  n = (n ^ (n >> 15u)) * 0x846ca68bu;
  return n ^ (n >> 16u);
}
fn jitter(v:u32) -> vec2f {
  return vec2f(vec2u(v&65535u,v>>16u))*(1./65536.);
}
fn sense(pos:vec2f, s:u32) -> f32 {
  let f = textureSampleLevel(trails,linear,pos/u.grid.xy,0.);
  return dot(f.rgb,u.affinity[s].xyz)-u.sensing.x*f[s]*f[s]-u.affinity[s].w*f.a;
}

@compute @workgroup_size(128)
fn main(@builtin(global_invocation_id) id:vec3u) {
  let agent=agents[id.x];
  // Upper bits store the short burst of momentum imparted by a brush.
  var kick=floor(agent.w*.25);
  let kind=agent.w-kick*4.;
  let s=u32(kind);
  let gene=fract(agent.w)-.5;
  let r=hash(id.x+u32(u.grid.z)*747796405u);
  let rnd=jitter(r)-.5;
  var p=agent.xy;
  var a=agent.z;
  let t=u.traits[s];
  let local=textureLoad(trails,vec2i(p),0)[s];
  let range=t.y*(1.+u.sensing.y*gene+.16*rnd.x)*(1.+u.sensing.z/(local+.7));
  let dir=vec2f(cos(a),sin(a))*range;
  let m=sense(p+dir,s);
  let l=sense(p+rotate(dir,t.z),s);
  let h=sense(p+rotate(dir,-t.z),s);
  var turn=0.;
  if(m<max(l,h)){
    turn=select(-1.,1.,l>h);
    if(m<min(l,h)){ turn=sign(rnd.x); }
  }
  a+=turn*t.w*(1.-.4*gene)/(1.+.18*kick) + u.sensing.w*rnd.y;
  p+=t.x*(1.+.42*gene)*(1.+.127*kick)*vec2f(cos(a),sin(a));
  kick=max(0.,kick-1.);

  if (u.brush.x==1.) {
    let v=swirl(p,1.);
    p=v.xy;
    a+=v.z;
  } else if(u.brush.x==2.) {
    let d=strokeDelta(p);
    let dist=length(d);
    if(dist<u.brush.y){
      let out=d/max(dist,.0001);
      p+=out*(u.brush.y-dist)*(.86+rnd.y*.57);
      kick=ceil(11.*(.5+rnd.x));
      a=atan2(out.y,out.x)+rnd.x*2.8;
    }
  } else if(u.brush.x==3. && f32(s)==u.brush.w && rnd.y+.5<u.brush.z) {
    let z=jitter(hash(r+314u));
    a=6.2831853*z.x;
    let offset=vec2f(cos(a),sin(a))*u.brush.y*sqrt(z.y);
    p=mix(u.stroke.xy,u.stroke.zw,rnd.x+.5)+offset;
    kick=ceil(4.+21.*z.y*z.y);
    a+=rnd.x*2.6;
  }
  p=fract(p/u.grid.xy)*u.grid.xy;
  if(abs(a)>32.){ a-=sign(a)*31.41592654; }
  agents[id.x]=vec4f(p,a,kind+kick*4.);
  let cell=u32(p.y)*u32(u.grid.x)+u32(p.x);
  // Three ten-bit visit counters and two bits for rare luminous agents.
  let mark=select(0u,1u<<30u,hash(id.x)<6500000u);
  atomicAdd(&visits[cell],(1u<<(s*10u))|mark);
}`

const spread =
  shared +
  /* wgsl */ `
@group(0) @binding(4) var dest: texture_storage_2d<rgba16float,write>;
@group(0) @binding(5) var activity: texture_storage_2d<rgba16float,write>;
fn blur(p:vec2f,d:f32)->vec4f{
  let xy=vec2f(d,d)/u.grid.xy;
  let yx=vec2f(-xy.x,xy.y);
  return .25*(textureSampleLevel(trails,linear,p+xy,0.)+
              textureSampleLevel(trails,linear,p-xy,0.)+
              textureSampleLevel(trails,linear,p+yx,0.)+
              textureSampleLevel(trails,linear,p-yx,0.));
}
@compute @workgroup_size(8,8)
fn main(@builtin(global_invocation_id) id:vec3u) {
  let q=id.xy;
  let i=q.y*u32(u.grid.x)+q.x;
  let b=atomicExchange(&visits[i],0u);
  let hits=vec3f(vec3u(b,b>>10u,b>>20u) & vec3u(1023u))*u.grid.w;
  var p=vec2f(q)+.5;
  var mask=1.;
  if(u.brush.x==1.) { p=swirl(p,-1.).xy; }
  if(u.brush.x==2.) {
    // Compress the severed chemicals into the two banks of the channel.
    let d=strokeDelta(p);
    let r=length(d)/u.brush.y;
    mask=smoothstep(.57,1.04,r);
    p-=d*(1.-smoothstep(.67,1.38,r))*.56;
  }
  let uv=p/u.grid.xy;
  let old=blur(uv,u.diffusion.x);
  let density=old.rgb*u.diffusion.y*mask+hits;
  let spent=mix(blur(uv,u.diffusion.z).a,dot(density,vec3f(1)),u.diffusion.w);
  textureStore(dest,q,vec4f(density,spent));
  textureStore(activity,q,vec4f(hits,f32(b>>30u)));
}`

export function simulation(gpu, w, h, count) {
  const { device, buffer, texture, kernel, linear } = gpu
  const agents = buffer(16 * count),
    visits = buffer(4 * w * h)
  const params = buffer(192, GPUBufferUsage.UNIFORM)
  const fields = [texture(w, h), texture(w, h)]
  const activity = texture(w, h)
  const stride = 128
  const step = kernel(walk),
    evolve = kernel(spread)
  const walkPass = fields.map((src) => step([params, src, linear, visits, agents]))
  const spreadPass = fields.map((src, i) =>
    evolve([params, src, linear, visits, fields[1 - i], activity], w / 8, h / 8)
  )
  const sim = {
    w,
    h,
    count,
    fields,
    activity,
    params,
    agents,
    index: 0,
    tick: 0,
    // Each row is Jade, Ember, then Iris. Speed, sensor length, sensor
    // half-angle and maximum turn (both angles in radians).
    traits: [1.2, 6.3, 0.435, 0.32, 0.9, 3.35, 1.14, 0.58, 1.51, 10, 0.36, 0.216],
    // Three signed trail coefficients followed by sensitivity to waste.
    affinity: [1, -1.15, 0.32, 1.58, 0.27, 1, -1.23, 0.57, -1.1, 0.25, 1, 1.58],
    // Overcrowding penalty, inherited variability, search range and jitter.
    sensing: [0.055, 1.08, 5.3, 0.115],
    // Attractant diffusion/retention, inhibitor diffusion/replacement.
    diffusion: [0.06, 0.925, 0.4, 0.02],
    stroke: [0, 0, 0, 0],
    brush: [0, 0, 0, 0],
    view: [1, 1, 0, 0],
    update(encoder, advance = true) {
      const { index, tick, traits, affinity, sensing, diffusion, stroke, brush, view } = sim
      // Maintain the same average trail mass at reduced population sizes.
      const amount = ((1 - diffusion[1]) * w * h) / sim.count
      device.queue.writeBuffer(
        params,
        0,
        new Float32Array([
          w,
          h,
          tick,
          amount,
          ...traits,
          ...affinity,
          ...sensing,
          ...diffusion,
          ...stroke,
          ...brush,
          ...view
        ])
      )
      if (advance) {
        const pass = encoder.beginComputePass()
        walkPass[index](pass, sim.count / stride)
        spreadPass[index](pass)
        pass.end()
        sim.index = 1 - index
        sim.tick++
      }
    }
  }
  return sim
}

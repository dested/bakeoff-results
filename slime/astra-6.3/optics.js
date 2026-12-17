// The lens sees only the chemicals and actual visits to the cells.
const downsample = /* wgsl */ `
@group(0) @binding(0) var src:texture_2d<f32>;
@group(0) @binding(1) var linear:sampler;
@group(0) @binding(2) var dest:texture_storage_2d<rgba16float,write>;
@compute @workgroup_size(8,8)
fn main(@builtin(global_invocation_id) id:vec3u){
  let dim = textureDimensions(dest);
  if (any(id.xy>=dim)){ return; }
  let uv = (vec2f(id.xy)+.5)/vec2f(dim);
  let d = 1./vec2f(textureDimensions(src));
  let o = vec2f(d.x,-d.y);
  let a = textureSampleLevel(src,linear,uv+d,0.)+textureSampleLevel(src,linear,uv-d,0.);
  let b = textureSampleLevel(src,linear,uv+o,0.)+textureSampleLevel(src,linear,uv-o,0.);
  textureStore(dest,id.xy,(a+b)*.25);
}`
const color = /* wgsl */ `
@group(0) @binding(0) var field:texture_2d<f32>;
@group(0) @binding(1) var linear:sampler;
@group(0) @binding(2) var fresh:texture_2d<f32>;
@group(0) @binding(3) var small:texture_2d<f32>;
@group(0) @binding(4) var medium:texture_2d<f32>;
@group(0) @binding(5) var large:texture_2d<f32>;
@group(0) @binding(6) var wide:texture_2d<f32>;
@group(0) @binding(7) var<uniform> params:array<vec4f,12>;
struct Position {
  @builtin(position) pos:vec4f,
  @location(0) uv:vec2f
}
@vertex fn vertex(@builtin(vertex_index) i:u32) -> Position {
  let uv=vec2f(f32((i<<1u)&2u),f32(i&2u));
  return Position(vec4f(uv*2.-1.,0.,1.),uv);
}
fn deep(v:vec3f) -> vec3f {
  return v.x*vec3f(.002,.183,.206)+v.y*vec3f(.38,.036,.019)+v.z*vec3f(.036,.046,.34);
}
fn bright(v:vec3f) -> vec3f {
  return v.x*vec3f(.195,1.,.54)+v.y*vec3f(1.,.49,.045)+v.z*vec3f(.46,.35,1.);
}
fn total(v:vec3f)->f32 {return v.x+v.y+v.z;}
fn energy(uv:vec2f) -> f32 {return total(textureSampleLevel(field,linear,uv,0.).rgb);}
fn star(uv:vec2f) -> f32 {return textureSampleLevel(fresh,linear,uv,0.).a;}
@fragment fn fragment(in:Position)->@location(0) vec4f {
  let frame=params[11];
  let q=select(in.uv,in.uv.yx,frame.x<0.);
  let uv=(q-.5)*frame.xy+frame.zw;
  let dx=vec2f(1.,0.)/params[0].xy;
  let dy=vec2f(0.,1.)/params[0].xy;
  let f=textureSampleLevel(field,linear,uv,0.);
  let hits=textureSampleLevel(fresh,linear,uv,0.);
  let a=textureSampleLevel(small,linear,uv,0.).rgb;
  let b=textureSampleLevel(medium,linear,uv,0.).rgb;
  let c=textureSampleLevel(large,linear,uv,0.).rgb;
  let d=textureSampleLevel(wide,linear,uv,0.).rgb;
  let v=f.rgb;
  let lift=energy(uv+dy-dx)-energy(uv-dy+dx);
  let ridge=max(vec3f(0.),v-a*.78);
  let halo=deep(a*.21+b*.195+c*.149+d*.112);
  let shimmer=hits.a*3.1+.39*(star(uv+dx)+star(uv-dx)+star(uv+dy)+star(uv-dy));
  let light=deep(v)*.56+bright(ridge)*.41+bright(hits.rgb)*.62;
  let hot=vec3f(.135,.46,.202)*v.x + vec3f(.62,.245,.014)*v.y + vec3f(.243,.136,.49)*v.z;
  let relief=.84+.59*lift/(1.+abs(lift));
  let pulse=clamp((total(v)+.2)/(f.a+.8),.3,2.);
  var rgb=light*relief*(.64+.36*pulse);
  rgb+=halo + hot*min(1.,total(v)*.163)*.48;
  rgb+=shimmer*(.51+bright(v)*.21);
  rgb+=vec3f(.54,.45,.23)*pow(max(0.,total(v)*.098),2.);
  rgb=1.-exp(-rgb);
  rgb+=.058*vec3f(.9,.96,1.)*smoothstep(.68,1.6,total(rgb));
  let radial=in.uv-.5;
  let grain=fract(52.982*fract(dot(in.pos.xy,vec2f(.06711056,.00583715))))-.5;
  let vignette=1.035-.64*dot(radial,radial);
  rgb=pow(max(vec3f(0.),rgb*vignette),vec3f(.9));
  return vec4f(rgb+vec3f(.007,.011,.023)+grain*.017,1.);
}`

export function optics({ kernel, texture, render, linear }, sim) {
  const levels = Array.from({ length: 6 }, (_, i) => texture(sim.w >> (i + 1), sim.h >> (i + 1)))
  const reduce = kernel(downsample)
  const steps = sim.fields.map((src) =>
    levels.map((level, i) => {
      const input = i === 0 ? src : levels[i - 1]
      return reduce([input, linear, level], Math.ceil(level.width / 8), Math.ceil(level.height / 8))
    })
  )
  const compose = render(
    color,
    sim.fields.map((src) => [
      src,
      linear,
      sim.activity,
      levels[0],
      levels[2],
      levels[3],
      levels[5],
      sim.params
    ])
  )
  return (encoder) => {
    const pass = encoder.beginComputePass()
    for (const step of steps[sim.index]) step(pass)
    pass.end()
    compose(encoder, sim.index)
  }
}

// Mass and momentum are transferred at cell centers. The projection
// runs on staggered faces. Distances are grid cells, time is 1/120s.
struct Totals {
    used:u32,
    available:atomic<u32>,
    drained:atomic<u32>,
    tick:u32,
    first:u32,
    recycled:u32,
    add:u32,
    finger:u32,
}
struct Mass {
    m:atomic<i32>,
    u:atomic<i32>,
    v:atomic<i32>,
}
struct Grid {
    density:f32,
    rhs:f32,
    coefficient:f32,
    uv:vec2f
}
struct Face {
    velocity:vec2f,
    delta:vec2f
}
@group(0) @binding(0) var<uniform> cfg:Config;
@group(0) @binding(1) var<storage,read_write> particles:array<vec4f>;
@group(0) @binding(2) var<storage,read_write> stats:Totals;
@group(0) @binding(3) var<storage,read> air:array<u32>;
@group(0) @binding(4) var<storage,read_write> bins:array<Mass>;
@group(0) @binding(5) var<storage,read_write> faces:array<Face>;
@group(0) @binding(6) var<storage,read_write> cells:array<Grid>;
@group(0) @binding(7) var<storage,read_write> pressure:array<f32>;
@group(0) @binding(8) var<storage,read_write> freeList:array<u32>;
// Tag particles by source so a click at the outlet cannot fake a solve.
@group(0) @binding(10) var<storage,read_write> fromTap:array<u32>;

fn rand(a:u32)->f32{
    var h=a*747796405u+2891336453u;
    h=((h>>((h>>28u)+4u))^h)*277803737u;
    return f32((h>>22u)^h)*(1./4294967296.);
}
fn coord(p:vec2f)->u32{return u32(p.x)+u32(p.y)*cfg.w;}
fn limit(v:vec2f,r:f32)->vec2f{return v*(r*inverseSqrt(max(dot(v,v),r*r)));}

// The pool is sparse. Reuse escaped particles in LIFO order before
// allocating new ones so flow can continue indefinitely without growth.
@compute @workgroup_size(1)
fn allocate(){
    let n=atomicLoad(&stats.available);
    let budget=cfg.cap-stats.used+n;
    stats.finger=min(cfg.finger,budget);
    stats.add=min(cfg.flow+stats.finger,budget);
    stats.first=stats.used;
    stats.recycled=min(n,stats.add);
    stats.used+=stats.add-stats.recycled;
    atomicStore(&stats.available,n-stats.recycled);
    stats.tick++;
}

@compute @workgroup_size(128)
fn pour(@builtin(global_invocation_id) id:vec3u){
    let j=id.x;
    if(j>=stats.add){return;}
    var k=stats.first+j-stats.recycled;
    if(j<stats.recycled){k=freeList[atomicLoad(&stats.available)+j];}
    let a=j*4+stats.tick*49237u;
    let u=rand(a)-.5;
    let v=rand(a+1);
    var x=vec2f(.5*f32(cfg.w)+5.2*u,2.05+.8*v);
    var vel=vec2f((rand(a+2)-.5)*.06,.54+.06*rand(a+3));
    if(j<stats.finger){
        let t=6.2831853*u;
        let d=vec2f(cos(t),sin(t))*sqrt(v)*1.9;
        x=cfg.point+d;
        if(any(x<vec2f(1))||any(x>=vec2f(f32(cfg.w)-1.,f32(cfg.h)-1.))||air[coord(x)]==0){
            x=cfg.point;
        }
        vel=d*.25;
    }
    fromTap[k]=u32(j>=stats.finger);
    particles[k]=vec4f(x,vel);
}
fn deposit(i:u32,home:u32,a:f32,v:vec2f){
    let bin=select(home,i,air[i]!=0);
    let mass=i32(round(a*8192.));
    atomicAdd(&bins[bin].m,mass);
    atomicAdd(&bins[bin].u,i32(round(f32(mass)*v.x)));
    atomicAdd(&bins[bin].v,i32(round(f32(mass)*v.y)));
}
// Moment reduction on a finer lattice saves contention on pressure-grid
// atomics. Keep total momentum and the center of mass of each occupied
// quarter-cell bin. Only this transfer uses groups. Advection remains
// fully Lagrangian, with individual velocities and fine-scale collisions.
struct Moments {
    m:atomic<u32>,
    x:atomic<i32>,
    y:atomic<i32>,
    u:atomic<i32>,
    v:atomic<i32>,
}
@group(0) @binding(9) var<storage,read_write> micro:array<Moments>;
const B=4u;
fn microIndex(p:vec2u)->u32{return p.y*cfg.w*B+p.x;}

@compute @workgroup_size(128)
fn clearFine(@builtin(global_invocation_id) id:vec3u){
    let k=id.x;
    if(k>=cfg.w*cfg.h*B*B){return;}
    atomicStore(&micro[k].m,0);
    atomicStore(&micro[k].x,0);
    atomicStore(&micro[k].y,0);
    atomicStore(&micro[k].u,0);
    atomicStore(&micro[k].v,0);
}
@compute @workgroup_size(128)
fn groupParticles(@builtin(global_invocation_id) id:vec3u){
    if(id.x>=stats.used){return;}
    let b=particles[id.x];
    if(b.x<0.){return;}
    let q=b.xy*f32(B);
    let k=microIndex(vec2u(q));
    let t=vec4i(round(vec4f(fract(q),b.zw)*16384.));
    atomicAdd(&micro[k].m,1);
    atomicAdd(&micro[k].x,t.x);
    atomicAdd(&micro[k].y,t.y);
    atomicAdd(&micro[k].u,t.z);
    atomicAdd(&micro[k].v,t.w);
}
@compute @workgroup_size(128)
fn transfer(@builtin(global_invocation_id) id:vec3u){
    let k=id.x;
    if(k>=cfg.w*cfg.h*B*B){return;}
    let n=f32(atomicLoad(&micro[k].m));
    if(n==0.){return;}
    let origin=vec2u(k%(cfg.w*B),k/(cfg.w*B));
    let a=vec4f(vec4i(atomicLoad(&micro[k].x),atomicLoad(&micro[k].y),
                      atomicLoad(&micro[k].u),atomicLoad(&micro[k].v)))/(16384.*n);
    let x=(vec2f(origin)+clamp(a.xy,vec2f(.00025),vec2f(.99975)))/f32(B);
    let v=a.zw+vec2f(0.,.018);
    let home=coord(x);
    let i=coord(x-.5);
    let t=fract(x-.5);
    deposit(i,home,n*(1.-t.x)*(1.-t.y),v);
    deposit(i+1,home,n*t.x*(1.-t.y),v);
    deposit(i+cfg.w,home,n*(1.-t.x)*t.y,v);
    deposit(i+cfg.w+1,home,n*t.x*t.y,v);
}
@compute @workgroup_size(128)
fn unpack(@builtin(global_invocation_id) id:vec3u){
    let k=id.x;
    if(k>=cfg.w*cfg.h||air[k]==0){return;}
    let s=1./(8192.*f32(cfg.ppc));
    cells[k].density=f32(atomicExchange(&bins[k].m,0))*s;
    cells[k].uv=vec2f(f32(atomicExchange(&bins[k].u,0)),f32(atomicExchange(&bins[k].v,0)))*s;
}
fn face(i:u32,k:u32)->vec2f{
    return (cells[i].uv+cells[k].uv)/max(.001,cells[i].density+cells[k].density);
}

@compute @workgroup_size(128)
fn stagger(@builtin(global_invocation_id) id:vec3u){
    let k=id.x;
    let w=cfg.w;
    if(k>=w*cfg.h){return;}
    let v=vec2f(face(k,k+1).x,face(k,k+w).y);
    faces[k].velocity=select(vec2f(0),v,vec2u(air[k+1],max(air[k+w],u32(k>=w*(cfg.h-1))))*air[k]>vec2u(0));
    faces[k].delta=v;
}

@compute @workgroup_size(128)
fn divergence(@builtin(global_invocation_id) id:vec3u){
    let i=id.x;
    let w=cfg.w;
    if(i>=w*cfg.h||air[i]==0){return;}
    let div=faces[i].velocity.x-faces[i-1].velocity.x+faces[i].velocity.y-faces[i-w].velocity.y;
    let edges=air[i+1]+air[i-1]+air[i-w]+max(air[i+w],u32(i>=w*(cfg.h-1)));
    cells[i].coefficient=1./f32(edges);
    cells[i].rhs=.2*(cells[i].density-1.)-div;
    pressure[i]*=.995;
}

// Project with warm-started red-black SOR. Pressure stays nonnegative
// with vented free surfaces. Each dispatch reads the opposite parity.
fn relax(i:u32){
    let w=cfg.w;
    if(i>=w*cfg.h||air[i]==0){return;}
    let p=(cells[i].rhs+pressure[i-1]+pressure[i+1]+pressure[i-w]+pressure[i+w])*cells[i].coefficient;
    pressure[i]=max(0.,pressure[i]+1.75*(p-pressure[i]));
}
@compute @workgroup_size(128)
fn red(@builtin(global_invocation_id) id:vec3u){relax(id.x*2);}
@compute @workgroup_size(128)
fn black(@builtin(global_invocation_id) id:vec3u){relax(id.x*2+1);}

@compute @workgroup_size(128)
fn correct(@builtin(global_invocation_id) id:vec3u){
    let i=id.x;
    let w=cfg.w;
    if(i>=w*cfg.h){return;}
    let free=vec2u(air[i+1],max(air[i+w],u32(i>=w*(cfg.h-1))))*air[i]>vec2u(0);
    let grad=vec2f(pressure[i+1],pressure[i+w])-pressure[i];
    let v=select(vec2f(0),faces[i].velocity-grad,free);
    faces[i].velocity=v;
    faces[i].delta=v-faces[i].delta;
}

fn sampleX(i:u32,u:f32)->vec2f{
    return mix(vec2f(faces[i-1].velocity.x,faces[i-1].delta.x),vec2f(faces[i].velocity.x,faces[i].delta.x),u);
}
fn sampleY(i:u32,v:f32)->vec2f{
    let j=i-cfg.w;
    return mix(vec2f(faces[j].velocity.y,faces[j].delta.y),vec2f(faces[i].velocity.y,faces[i].delta.y),v);
}

@compute @workgroup_size(128)
fn advance(@builtin(global_invocation_id) id:vec3u){
    let j=id.x;
    if(j>=stats.used){return;}
    let b=particles[j];
    if(b.x<0.){return;}
    let i=coord(b.xy);
    let t=fract(b.xy);
    let ix=select(i+cfg.w,i-cfg.w,t.y<.5);
    let iy=select(i+1,i-1,t.x<.5);
    let vx=mix(sampleX(i,t.x),sampleX(ix,t.x),f32(air[ix])*abs(t.y-.5));
    let vy=mix(sampleY(i,t.y),sampleY(iy,t.y),f32(air[iy])*abs(t.x-.5));
    let pic=vec2f(vx.x,vy.x);
    let flip=b.zw+vec2f(vx.y,vy.y+.018);
    var v=limit(mix(flip,pic,.06)*.996,1.4);
    let d=limit(mix(v,pic,.55)+shift(b.xy),.99);
    // Limit to less than a cell per axis so walls can't be skipped.
    var x=b.xy;
    if(air[coord(x+vec2f(d.x,0.))]>0){x.x+=d.x;}
    else{x.x=floor(x.x)+select(.002,.998,d.x>0.);v.x*=-.25;}
    if(x.y+d.y>=f32(cfg.h)){
        freeList[atomicAdd(&stats.available,1)]=j;
        atomicAdd(&stats.drained,fromTap[j]);
        particles[j]=vec4f(-1);
        return;
    }
    if(air[coord(x+vec2f(0.,d.y))]>0){x.y+=d.y;}
    else{x.y=floor(x.y)+select(.002,.998,d.y>0.);v.y*=-.25;}
    particles[j]=vec4f(x,v);
}
// Interpolate the gradient of subcell density excess. This small positional
// correction removes stripes that can develop under repeated MAC transfers.
fn excess(home:u32,x:vec2u)->f32{
    let k=(x.y/B)*cfg.w+x.x/B;
    let a=select(home,microIndex(x),air[k]>0);
    return max(0.,f32(atomicLoad(&micro[a].m))*(16./f32(cfg.ppc))-.59);
}
fn shift(p:vec2f)->vec2f{
    let home=microIndex(vec2u(p*4.));
    let sub=p*4.-.5;
    let t=fract(sub);
    let k=vec2u(sub);
    let l=excess(home,k);
    let r=excess(home,k+vec2u(1,0));
    let a=excess(home,k+vec2u(0,1));
    let b=excess(home,k+vec2u(1));
    return limit(vec2f(mix(l-r,a-b,t.y),mix(l-a,r-b,t.x))*.041,.137);
}

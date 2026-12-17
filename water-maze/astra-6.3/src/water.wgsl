// Reconstruct a continuous surface from subpixel particles. Two separable
// filters preserve the small ripples and produce a second, smoother normal.
@group(0) @binding(0) var<uniform> cfg:Config;
@group(0) @binding(1) var<storage,read> particles:array<vec4f>;
@group(0) @binding(2) var<storage,read> stats:array<u32>;
@group(0) @binding(3) var<storage,read_write> sums:array<atomic<u32>>;
@group(0) @binding(4) var horizontal:texture_storage_2d<rgba16float,write>;
@group(0) @binding(5) var temp:texture_2d<f32>;
@group(0) @binding(6) var surface:texture_storage_2d<rgba16float,write>;
@group(0) @binding(7) var water:texture_2d<f32>;
@group(0) @binding(8) var field:texture_2d<f32>;
@group(0) @binding(9) var bilinear:sampler;

// S is the number of samples per cell axis, set by the renderer.

@compute @workgroup_size(128)
fn splat(@builtin(global_invocation_id) id:vec3u){
    if(id.x>=stats[0]){return;}
    let b=particles[id.x];
    if(b.x<0.){return;}
    let px=vec2u(b.xy*f32(S));
    let k=px.y*cfg.w*S+px.x;
    let speed=min(14u,u32(14.*length(b.zw)));
    let dye=((id.x*4567u)>>22u)&7u;
    atomicAdd(&sums[k],1u+(speed<<9u)+(dye<<21u));
}

fn readPixel(k:u32)->vec3f{
    let a=atomicLoad(&sums[k]);
    return vec3f(f32(a&511),f32((a>>9u)&4095),f32(a>>21u));
}

@compute @workgroup_size(16,8)
fn blurX(@builtin(global_invocation_id) id:vec3u){
    if(id.x>=cfg.w*S||id.y>=cfg.h*S){return;}
    let k=id.y*cfg.w*S+id.x;
    let a=readPixel(k);
    let b=readPixel(k-1)+readPixel(k+1);
    let c=readPixel(k-2)+readPixel(k+2);
    let d=readPixel(k-3)+readPixel(k+3);
    let s=f32(S*S)/f32(cfg.ppc);
    let val=(a*20.+b*15.+c*6.+d)*(s/64.);
    textureStore(horizontal,vec2i(id.xy),vec4f(val*vec3f(1.,.07143,.142857),(a.x*.56+b.x*.22)*s));
}
@compute @workgroup_size(16,8)
fn blurY(@builtin(global_invocation_id) id:vec3u){
    let q=vec2i(id.xy);
    if(id.x>=cfg.w*S||id.y>=cfg.h*S){return;}
    let a=textureLoad(temp,q,0);
    let b=textureLoad(temp,q+vec2i(0,1),0)+textureLoad(temp,q-vec2i(0,1),0);
    let c=textureLoad(temp,q+vec2i(0,2),0)+textureLoad(temp,q-vec2i(0,2),0);
    let d=textureLoad(temp,q+vec2i(0,3),0)+textureLoad(temp,q-vec2i(0,3),0);
    let val=(a*20.+b*15.+c*6.+d)/64.;
    textureStore(surface,q,vec4f(val.xyz,a.w*.56+b.w*.22));
}

@vertex fn screen(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
    let uv=vec2f(f32((i<<1u)&2u),f32(i&2u));
    return vec4f(uv*2.-1.,0.,1.);
}

fn hash(uv:vec2f)->f32{
    let p=fract(vec3f(uv.xyx)*.1031);
    let s=p+dot(p,p.yzx+33.33);
    return fract((s.x+s.y)*s.z);
}
fn sdf(uv:vec2f)->f32{return textureSampleLevel(field,bilinear,uv,0.).r*7.96875-2.;}
fn sampleAt(uv:vec2f)->vec4f{return textureSampleLevel(water,bilinear,uv,0.);}
fn height(x:vec4f)->f32{
    return min(1.65,x.x)*.85+min(1.8,x.w)*.15;
}
fn sat(x:f32)->f32{return clamp(x,0.,1.);}

@fragment fn shade(@builtin(position) pos:vec4f)->@location(0) vec4f{
    let window=pos.xy/cfg.screen;
    let uv=cfg.offset+window/cfg.zoom;
    let size=vec2f(f32(cfg.w),f32(cfg.h));
    let p=uv*size;
    let dx=vec2f(1./size.x,0.);
    let dy=vec2f(0.,1./size.y);
    let aa=size.x/cfg.screen.x/cfg.zoom;
    let d=sdf(uv);
    let depth=sdf(uv-.17*dx-.69*dy);
    let noise=hash(pos.xy);
    let light=normalize(vec2f(-.34,-.94));
    var col=vec3f(0.);

    if(min(d,depth)>-aa){
        // Dimpled, anodized basin
        let dotP=(fract((p-vec2f(1.5,4.5))/2.5+.5)-.5)*2.5;
        let dots=1.-smoothstep(.065,.065+aa,length(dotP));
        let shade=sat(.45*d)*sat(.34*depth);
        col=mix(vec3f(.045,.076,.138),vec3f(.134,.196,.28),.34+.6*shade);
        col+=dots*.07+.01*noise;
        let fluid=sampleAt(uv);
        if(fluid.x>.018){
            let west=sampleAt(uv-dx*.19);
            let east=sampleAt(uv+dx*.19);
            let north=sampleAt(uv-dy*.19);
            let south=sampleAt(uv+dy*.19);
            let l=sampleAt(uv-dx*.46);
            let r=sampleAt(uv+dx*.46);
            let u=sampleAt(uv-dy*.46);
            let b=sampleAt(uv+dy*.46);
            let mass=fluid.x;
            let speed=sat(fluid.y/max(mass,.16));
            let dye=sat((fluid.z+.25*(l.z+r.z+u.z+b.z))/max(mass+.25*(l.x+r.x+u.x+b.x),.1));
            let h=height(fluid);
            let gradient=vec2f(height(east)-height(west),height(south)-height(north));
            let slope=vec2f(height(r)-height(l),height(b)-height(u));
            let avg=(l+r+u+b)*.25;
            let calm=smoothstep(.53,.96,avg.x)*(1.-smoothstep(.08,.37,avg.y));
            let face=normalize(vec3f((-1.07*gradient-.52*slope)*(1.-calm*.78),.73));
            let wv=cfg.time*.75;
            let agit=sin(p*.72+wv+sin(p.yx*1.75-wv+face.xy))*sin(p.yx*.51+wv*.71);
            let n=normalize(face+vec3f(agit*.18,0.));
            let edge=(1.-smoothstep(.18,.79,mass))*(1.-.8*calm);
            let swing=sat(.5+dot(n.xy,light));
            let pool=sat(.5+.74*(dye-.5)+.22*agit.y+.16*agit.x+.22*n.x);
            var blue=mix(vec3f(.007,.155,.805),vec3f(.0,.665,1.07),pool);
            blue+=vec3f(.02,.12,.08)*(swing+speed);
            blue=mix(blue,vec3f(.05,.93,1.08),sat(.8*edge+speed*.4+length(slope)*.23*(1.-calm)));
            blue*=.53+.47*smoothstep(-.12,2.45,depth);
            blue+=vec3f(0.,.1,.14)*(1.-smoothstep(.05,.68,d));
            let refl=dot(n,normalize(vec3f(light*.62,1.)));
            let glint=pow(sat(refl),64.);
            let sky=smoothstep(.2,.7,n.y);
            blue+=vec3f(.53,.46,.34)*glint+vec3f(.44,.41,.3)*sky;
            blue+=vec3f(.7,.46,.25)*pow(1.-n.z,1.9);
            // White ridges at the free surface and tiny air bubbles.
            let air=smoothstep(.21,.54,mass-fluid.w);
            let churn=smoothstep(.32,.69,abs(fluid.w-mass));
            let crest=(1.-smoothstep(.05,.26,abs(h-.35)))*smoothstep(.16,.46,length(gradient));
            // Small bands of refracted light, most visible in the still water.
            let q=p*.9+agit*.72+n.xy*.84;
            let ridge=sin(q.x+wv+1.8*sin(q.y+wv))+sin(q.y-wv*.8+1.6*cos(q.x-wv*.77));
            let caustic=pow(sat(1.-abs(ridge)*.62),5.);
            blue+=vec3f(.15,.32,.27)*caustic*(.25+.55*calm);
            blue=mix(blue,vec3f(.92,1.,1.),sat(air*.56+churn*.54*speed+crest*.83)*(1.-calm*.90));
            let droplet=smoothstep(.028,.16,h);
            blue+=vec3f(.48,.39,.28)*(1.-smoothstep(.03,.19,h))*smoothstep(.1,.24,fluid.w);
            col=mix(col,blue,droplet);
        }
        let shadow=sat(sdf(uv-.45*dx-1.2*dy)*.6);
        col*=.74+.26*shadow;
    }
    // Extruded edges and light catching the small chamfer.
    let nv=vec2f(sdf(uv+.18*dx)-sdf(uv-.18*dx),sdf(uv+.18*dy)-sdf(uv-.18*dy))/.36;
    let nd=dot(nv,light);
    let side=mix(vec3f(.31,.4,.51),vec3f(.69,.744,.793),sat(.65+nd*.45-.48*d));
    col=mix(col,side,1.-smoothstep(-aa*.55,aa*.55,depth));
    let topLight=.977-.068*window.y;
    var top=vec3f(topLight-.012,topLight+.003,topLight+.022);
    top+=(.012*noise-.006);
    let rim=sampleAt(uv+.47*(dx*nv.x+dy*nv.y)).x;
    top+=vec3f(-.22,.005,.08)*(smoothstep(-.91,-.18,d)*sat(rim));
    top+=clamp(.05+.23*nd,-.18,.11)*smoothstep(-.32,-.073,d);
    top-=.08*smoothstep(-.105,.0,d);
    col=mix(col,top,1.-smoothstep(-aa*.6,aa*.6,d));
    // The tray remains stationary as the inspection camera looks around.
    if(cfg.zoom>1.){
        let edge=min(window,1.-window)*size;
        let q=vec2f(4.35,7.35)-edge;
        let margin=1.35-(length(max(q,vec2f(0.)))+min(max(q.x,q.y),0.));
        let frame=mix(vec3f(.965,.98,.999),vec3f(.902,.918,.94),window.y);
        let border=1.-smoothstep(-aa*cfg.zoom,aa*cfg.zoom,margin);
        let bevel=smoothstep(-.32,.0,margin)*(1.-smoothstep(0.,.55,margin));
        let unzoom=smoothstep(1.,1.21,cfg.zoom);
        let c=mix(col*(.72+.28*smoothstep(.2,1.45,margin)),frame,border);
        col=mix(col,c-vec3f(.094,.071,.055)*bevel,unzoom);
    }
    return vec4f(col,1.);
}

// A sparse subset of the same moving particles supplies the pinpricks
// of reflected light and entrained bubbles. Stretch with the flow.
struct Bubble {
    @builtin(position) pos:vec4f,
    @location(0) at:vec2f,
    @location(1) params:vec2f,
}
@vertex fn particle(@builtin(vertex_index) i:u32,@builtin(instance_index) id:u32)->Bubble{
    var o:Bubble;
    o.pos=vec4f(-2.,-2.,0.,1.);
    let k=id*max(7u,cfg.ppc/2);
    if(k>=stats[0]){return o;}
    let b=particles[k];
    if(b.x<0.){return o;}
    let h=hash(vec2f(f32(id%2048u),f32(id/2048u)));
    let speed=length(b.zw);
    let alpha=min(1.,.22+speed*1.34)*(.29+.60*h);
    let at=vec2f(f32(i&1u),f32(i>>1u))*2.-1.;
    let dir=normalize(b.zw+vec2f(.0001,0.));
    let radius=(.079+.20*h*h)*select(1.,.76,cfg.ppc<32);
    let p=b.xy+(at.x*dir*(1.+speed*1.22)+at.y*vec2f(-dir.y,dir.x))*radius;
    let uv=p/vec2f(f32(cfg.w),f32(cfg.h));
    let clip=(uv-cfg.offset)*cfg.zoom;
    // Cull the entire quad together to keep all four vertices consistent.
    let center=(b.xy/vec2f(f32(cfg.w),f32(cfg.h))-cfg.offset)*cfg.zoom;
    let edge=min(center,1.-center)*vec2f(f32(cfg.w),f32(cfg.h));
    if(cfg.zoom>1.&&any(edge<vec2f(3.,6.))){return o;}
    o.pos=vec4f(clip*vec2f(2.,-2.)+vec2f(-1.,1.),0.,1.);
    o.at=at;
    o.params=vec2f(alpha,radius);
    return o;
}
@fragment fn foam(b:Bubble)->@location(0) vec4f{
    let v=b.at;
    let r=length(v);
    let s=1.-smoothstep(.54,1.,r);
    let highlight=1.-smoothstep(.0,.48,length(v+vec2f(.28)));
    let a=s*b.params.x*(1.-smoothstep(.14,.29,b.params.y)*.76*(1.-smoothstep(.35,.58,r)));
    return vec4f(.83,.99,1.,a+highlight*.73);
}

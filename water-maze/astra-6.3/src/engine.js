import solver from './solver.wgsl';
import water from './water.wgsl';
import {relief} from './geometry';
const prelude=`
struct Config {
 w:u32,h:u32,cap:u32,ppc:u32,
 flow:u32,finger:u32,point:vec2f,
 screen:vec2f,time:f32,zoom:f32,
 offset:vec2f,
}
`;
const simulation=['allocate','pour','clearFine','groupParticles','transfer','unpack','stagger','divergence','red','black','correct','advance'];
const rendering=['splat','blurX','blurY','shade','foam'];

export class Tank {
  async init(canvas){
    this.canvas=canvas;
    const adapter=await navigator.gpu?.requestAdapter({powerPreference:'high-performance'});
    if(!adapter) throw Error('This simulation needs WebGPU. Please enable graphics acceleration in Chrome.');
    this.soft=adapter.info?.isFallbackAdapter||/swiftshader|llvmpipe/.test(adapter.info?.architecture);
    this.samples=this.soft?3:6;
    if(this.soft){
      const {instance}=await WebAssembly.instantiateStreaming(fetch('ref.wasm'));
      this.ref=instance.exports;
    }
    const d=this.device=await adapter.requestDevice();
    d.addEventListener('uncapturederror',e=>console.error(e.error.message));
    this.ctx=canvas.getContext('webgpu');
    const format=navigator.gpu.getPreferredCanvasFormat();
    this.ctx.configure({device:d,format,alphaMode:'opaque'});
    const shaders=[solver,water].map((code,i)=>d.createShaderModule({label:i?'Water':'Pressure',code:prelude+'const S='+this.samples+'u;\n'+code}));
    for(const s of shaders){
      const report=await s.getCompilationInfo();
      for(const m of report.messages){
        if(m.type==='error') throw Error(m.message+' at '+m.lineNum);
        console.warn(m.message);
      }
    }
    this.pipelines={};
    this.programs=this.soft?rendering:simulation.concat(rendering);
    await Promise.all(this.programs.map(async name=>{
      const module=shaders[+rendering.includes(name)];
      if(name==='foam'){
        this.pipelines[name]=await d.createRenderPipelineAsync({label:name,layout:'auto',
          vertex:{module,entryPoint:'particle'},primitive:{topology:'triangle-strip'},
          fragment:{module,entryPoint:name,targets:[{format,blend:{color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},alpha:{srcFactor:'zero',dstFactor:'one'}}}]}});
        return;
      }
      this.pipelines[name]=await(name==='shade'?
        d.createRenderPipelineAsync({label:name,layout:'auto',vertex:{module,entryPoint:'screen'},
          fragment:{module,entryPoint:name,targets:[{format}]}}):
        d.createComputePipelineAsync({label:name,layout:'auto',compute:{module,entryPoint:name}}));
    }));
    this.pending=0;
    this.params=new ArrayBuffer(64);
    this.ui=new Uint32Array(this.params);
    this.fp=new Float32Array(this.params);
  }
  clear(){
    this.owned?.forEach(v=>v.destroy());
    this.owned=[];
  }
  reset(maze){
    this.clear();
    const d=this.device,U=GPUBufferUsage,T=GPUTextureUsage;
    const buf=(size,usage=U.STORAGE)=>{
      const b=d.createBuffer({size,usage});
      this.owned.push(b);
      return b;
    };
    const tex=(width,height,format='rgba16float',flags=T.STORAGE_BINDING)=>{
      const t=d.createTexture({size:[width,height],format,usage:flags|T.TEXTURE_BINDING});
      this.owned.push(t);
      return t;
    };
    const {w,h,mask,size}=this.maze=maze;
    // Target roughly the same maximum storage on each size.
    const ppc=this.ppc=(this.soft?[16,10,7]:[480,288,160])[size];
    this.capacity=Math.ceil(mask.reduce((a,b)=>a+b)*ppc*1.07);
    this.ui.set([w,h,this.capacity,ppc]);
    this.clock=0;
    this.slots=0;
    this.alive=this.out=0;
    this.lastRead=-1;
    const n=w*(h+1);
    const params=this.cfg=buf(64,U.UNIFORM|U.COPY_DST);
    const particles=this.particles=buf(16*this.capacity,U.STORAGE|U.COPY_DST);
    const counters=this.stats=buf(32,U.STORAGE|U.COPY_SRC|U.COPY_DST);
    const air=buf(n*4,U.STORAGE|U.COPY_DST);
    d.queue.writeBuffer(air,0,mask);
    if(this.soft){
      const r=this.ref;
      new Uint32Array(r.memory.buffer,r.cells(),n).fill(0).set(mask);
      r.init(w,h,this.capacity);
      this.simView=new Float32Array(r.memory.buffer,r.particles(),this.capacity*4);
    }
    const fluid=this.soft?null:[params,particles,counters,air,buf(n*12),buf(n*16),buf(n*24),buf(n*4),buf(this.capacity*4),buf(n*16*20),buf(this.capacity*4)];
    const reliefData=relief(maze);
    const field=tex(reliefData.W,reliefData.H,'r8unorm',T.COPY_DST);
    d.queue.writeTexture({texture:field},reliefData.bytes,{bytesPerRow:reliefData.W},[reliefData.W,reliefData.H]);
    const x=w*this.samples,y=h*this.samples;
    const temp=tex(x,y).createView(),smoothed=tex(x,y).createView();
    const sums=this.sums=buf(x*y*4,U.STORAGE|U.COPY_DST);
    const scene=[params,particles,counters,sums,temp,temp,smoothed,smoothed,field.createView(),
       d.createSampler({magFilter:'linear',minFilter:'linear'})];
    const slots={
      allocate:[0,2],pour:[0,1,2,3,8,10],clearFine:[0,9],groupParticles:[0,1,2,9],transfer:[0,3,4,9],unpack:[0,3,4,6],
      stagger:[0,3,5,6],divergence:[0,3,5,6,7],red:[0,3,6,7],black:[0,3,6,7],
      correct:[0,3,5,7],advance:[0,1,2,3,5,8,9,10],splat:[0,1,2,3],blurX:[0,3,4],blurY:[0,5,6],shade:[0,7,8,9],foam:[0,1,2]
    };
    this.groups={};
    for(const name of this.programs){
      const resources=rendering.includes(name)?scene:fluid;
      this.groups[name]=d.createBindGroup({layout:this.pipelines[name].getBindGroupLayout(0),label:name,
        entries:slots[name].map(binding=>{
          const item=resources[binding];
          return {binding,resource:item instanceof GPUBuffer?{buffer:item}:item};
        })});
    }
    this.reading=null;
  }
  draw(steps,rate,point,cam={z:1,x:0,y:0}){
    const {w,h}=this.maze;
    const d=this.device;
    const cmd=d.createCommandEncoder();
    const flow=Math.round(rate*this.ppc);
    const finger=point?Math.round(this.ppc*2.5):0;
    this.clock+=steps;
    this.ui.set([flow,finger],4);
    if(point)this.fp.set(point,6);
    this.fp.set([this.canvas.width,this.canvas.height,this.clock/120,cam.z,cam.x,cam.y],8);
    d.queue.writeBuffer(this.cfg,0,this.params);

    const compute=(pass,name,x=1,y=1)=>{
      pass.setPipeline(this.pipelines[name]);
      pass.setBindGroup(0,this.groups[name]);
      pass.dispatchWorkgroups(x,y);
    };
    const dispatch=n=>Math.max(1,Math.ceil(n/128));
    if(this.soft){
      for(let i=0;i<steps;i++){
        this.alive=this.ref.advance(this.ppc,rate,this.fp[6],this.fp[7],finger);
      }
      this.slots=this.alive;
      this.out=this.ref.outflow();
      d.queue.writeBuffer(this.particles,0,this.simView,0,this.slots*4);
      d.queue.writeBuffer(this.stats,0,new Uint32Array([this.alive,0,this.out]));
    }else if(steps>0){
      const pass=cmd.beginComputePass();
      const grid=dispatch(w*h),half=dispatch(w*h/2);
      for(let i=0;i<steps;i++){
        this.slots=Math.min(this.capacity,this.slots+flow+finger);
        const batch=dispatch(this.slots);
        if(flow+finger){
          compute(pass,'allocate');
          compute(pass,'pour',dispatch(flow+finger));
        }
        compute(pass,'clearFine',dispatch(w*h*16));
        compute(pass,'groupParticles',batch);
        compute(pass,'transfer',dispatch(w*h*16));
        compute(pass,'unpack',grid);
        compute(pass,'stagger',grid);
        compute(pass,'divergence',grid);
        for(let j=0;j<26;j++){
          compute(pass,'red',half);
          compute(pass,'black',half);
        }
        compute(pass,'correct',grid);
        compute(pass,'advance',batch);
      }
      pass.end();
    }
    cmd.clearBuffer(this.sums);
    const filter=cmd.beginComputePass();
    compute(filter,'splat',dispatch(this.slots));
    for(const name of ['blurX','blurY'])compute(filter,name,Math.ceil(w*this.samples/16),Math.ceil(h*this.samples/8));
    filter.end();
    const draw=cmd.beginRenderPass({colorAttachments:[{view:this.ctx.getCurrentTexture().createView(),loadOp:'clear',storeOp:'store'}]});
    draw.setPipeline(this.pipelines.shade);
    draw.setBindGroup(0,this.groups.shade);
    draw.draw(3);
    draw.setPipeline(this.pipelines.foam);
    draw.setBindGroup(0,this.groups.foam);
    if(this.slots)draw.draw(4,Math.ceil(this.slots/Math.max(7,Math.floor(this.ppc/2))));
    draw.end();
    let read;
    if(!this.soft&&!this.reading&&this.clock-this.lastRead>=5){
      read=this.reading=d.createBuffer({size:16,usage:GPUBufferUsage.MAP_READ|GPUBufferUsage.COPY_DST});
      this.lastRead=this.clock;
      cmd.copyBufferToBuffer(this.stats,0,read,0,16);
    }
    d.queue.submit([cmd.finish()]);
    this.pending++;
    d.queue.onSubmittedWorkDone().then(()=>this.pending--);
    if(read)read.mapAsync(GPUMapMode.READ).then(()=>{
      if(this.reading===read){
        const [n,free,out]=new Uint32Array(read.getMappedRange());
        this.alive=n-free;
        this.out=out;
        this.reading=null;
      }
      read.destroy();
    });
  }
}

 // WebGL2 stable fluids + GPU particles
export class FluidSim{
  constructor(canvas){
    this.canvas=canvas
    this.gl=canvas.getContext('webgl2',{alpha:false,depth:false,stencil:false,antialias:false})
    if(!this.gl) throw new Error('WebGL2 not supported')
    const gl=this.gl
    // extensions
    gl.getExtension('EXT_color_buffer_float')
    gl.getExtension('OES_texture_float_linear')
    this.W=512; this.H=512
    this.dt=0.016
    this.iterPressure=18
    this.particleCount= 600000 // ~600k for perf; RTX can handle 1M but keep safe
    // textures
    this.createShaders()
    this.createFramebuffers()
    this.createParticles()
    this.createObstacleTexture()
    this.time=0
    this.pour=0
    this.autoPour=true
    this.flowSpeed=1.4
  }
  createShaders(){
    const gl=this.gl
    const vs=`#version 300 es
    in vec2 aPos;
    out vec2 vUv;
    void main(){ vUv=aPos*0.5+0.5; gl_Position=vec4(aPos,0.,1.); }`
    const compile=(type,src)=>{
      const s=gl.createShader(type); gl.shaderSource(s,src); gl.compileShader(s)
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)+'\n'+src.slice(0,500))
      return s
    }
    const link=(vsSrc,fsSrc)=>{
      const p=gl.createProgram()
      gl.attachShader(p,compile(gl.VERTEX_SHADER,vsSrc))
      gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fsSrc))
      gl.linkProgram(p)
      if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
      return p
    }
    this.quadVBO=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,this.quadVBO)
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW)

    const advectFS=`#version 300 es
    precision highp float;
    in vec2 vUv; uniform sampler2D uVel; uniform sampler2D uSrc; uniform sampler2D uObs;
    uniform vec2 uTexel; uniform float uDt; uniform float uDissip;
    out vec4 outColor;
    void main(){
      vec2 vel=texture(uVel,vUv).xy;
      // obstacle bounce
      float obs=texture(uObs,vUv).r;
      // backtrace
      vec2 p=vUv - vel*uDt*0.5;
      vec4 c=texture(uSrc,p);
      c*=uDissip;
      if(obs>0.5) c=vec4(0.);
      outColor=c;
    }`
    const divergenceFS=`#version 300 es
    precision highp float; in vec2 vUv; uniform sampler2D uVel; uniform sampler2D uObs; uniform vec2 uTexel; out vec4 outColor;
    void main(){
      float L=texture(uVel,vUv+vec2(-uTexel.x,0.)).x;
      float R=texture(uVel,vUv+vec2(uTexel.x,0.)).x;
      float B=texture(uVel,vUv+vec2(0.,-uTexel.y)).y;
      float T=texture(uVel,vUv+vec2(0.,uTexel.y)).y;
      // obstacle handling: zero vel inside wall
      float oL=texture(uObs,vUv+vec2(-uTexel.x,0.)).r;
      float oR=texture(uObs,vUv+vec2(uTexel.x,0.)).r;
      float oB=texture(uObs,vUv+vec2(0.,-uTexel.y)).r;
      float oT=texture(uObs,vUv+vec2(0.,uTexel.y)).r;
      if(oL>0.5) L=texture(uVel,vUv).x;
      if(oR>0.5) R=texture(uVel,vUv).x;
      if(oB>0.5) B=texture(uVel,vUv).y;
      if(oT>0.5) T=texture(uVel,vUv).y;
      float div=0.5*((R-L)+(T-B));
      if(texture(uObs,vUv).r>0.5) div=0.;
      outColor=vec4(div,0.,0.,1.);
    }`
    const jacobiFS=`#version 300 es
    precision highp float; in vec2 vUv; uniform sampler2D uP; uniform sampler2D uDiv; uniform sampler2D uObs; uniform vec2 uTexel; out vec4 outColor;
    void main(){
      float L=texture(uP,vUv+vec2(-uTexel.x,0.)).r;
      float R=texture(uP,vUv+vec2(uTexel.x,0.)).r;
      float B=texture(uP,vUv+vec2(0.,-uTexel.y)).r;
      float T=texture(uP,vUv+vec2(0.,uTexel.y)).r;
      float C=texture(uP,vUv).r;
      float div=texture(uDiv,vUv).r;
      // obstacle => Neumann (copy self)
      if(texture(uObs,vUv+vec2(-uTexel.x,0.)).r>0.5) L=C;
      if(texture(uObs,vUv+vec2(uTexel.x,0.)).r>0.5) R=C;
      if(texture(uObs,vUv+vec2(0.,-uTexel.y)).r>0.5) B=C;
      if(texture(uObs,vUv+vec2(0.,uTexel.y)).r>0.5) T=C;
      float p=(L+R+B+T - div)*0.25;
      if(texture(uObs,vUv).r>0.5) p=0.;
      outColor=vec4(p,0.,0.,1.);
    }`
    const projectFS=`#version 300 es
    precision highp float; in vec2 vUv; uniform sampler2D uVel; uniform sampler2D uP; uniform sampler2D uObs; uniform vec2 uTexel; out vec4 outColor;
    void main(){
      float L=texture(uP,vUv+vec2(-uTexel.x,0.)).r;
      float R=texture(uP,vUv+vec2(uTexel.x,0.)).r;
      float B=texture(uP,vUv+vec2(0.,-uTexel.y)).r;
      float T=texture(uP,vUv+vec2(0.,uTexel.y)).r;
      vec2 vel=texture(uVel,vUv).xy;
      vec2 grad=vec2(R-L,B-T)*0.5;
      vel-=grad;
      if(texture(uObs,vUv).r>0.5) vel=vec2(0.);
      // zero vel on obstacle neighbor
      outColor=vec4(vel,0.,1.);
    }`
    const splatFS=`#version 300 es
    precision highp float; in vec2 vUv; uniform sampler2D uBase; uniform vec2 uPoint; uniform vec3 uColor; uniform float uRadius; out vec4 outColor;
    void main(){
      vec4 base=texture(uBase,vUv);
      float d=distance(vUv,uPoint);
      float s=exp(-d*d/uRadius);
      base.rgb+=uColor*s;
      base.a=1.;
      outColor=base;
    }`
    const splatVelFS=`#version 300 es
    precision highp float; in vec2 vUv; uniform sampler2D uVel; uniform vec2 uPoint; uniform vec2 uForce; uniform float uRadius; out vec4 outColor;
    void main(){
      vec2 base=texture(uVel,vUv).xy;
      float d=distance(vUv,uPoint);
      float s=exp(-d*d/uRadius);
      base+=uForce*s*0.8;
      outColor=vec4(base,0.,1.);
    }`
    const displayFS=`#version 300 es
    precision highp float; in vec2 vUv; uniform sampler2D uDye; uniform sampler2D uObs; uniform vec3 uBg; out vec4 outColor;
    void main(){
      float obs=texture(uObs,vUv).r;
      if(obs>0.5){ outColor=vec4(0.12,0.10,0.13,1.); return; }
      vec3 dye=texture(uDye,vUv).rgb;
      float w=clamp(dot(dye,vec3(0.33)),0.,1.);
      // water color ramp
      vec3 col=mix(uBg, vec3(0.15,0.55,0.95), smoothstep(0.,0.6,w));
      col+= dye*0.12;
      // subtle caustics
      col+= vec3(0.06,0.08,0.02)*sin(dye.r*18.+dye.g*12.);
      outColor=vec4(col,1.);
    }`

    this.progAdvect=link(vs,advectFS)
    this.progDiv=link(vs,divergenceFS)
    this.progJacobi=link(vs,jacobiFS)
    this.progProject=link(vs,projectFS)
    this.progSplat=link(vs,splatFS)
    this.progSplatVel=link(vs,splatVelFS)
    this.progDisplay=link(vs,displayFS)

    // particle update & render
    const partUpdateFS=`#version 300 es
    precision highp float; in vec2 vUv; uniform sampler2D uPos; uniform sampler2D uVel; uniform sampler2D uObs; uniform float uDt; uniform vec2 uTexel;
    out vec4 outColor;
    float rand(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec2 pos=texture(uPos,vUv).xy;
      vec2 vel=texture(uVel,pos).xy;
      // if outside or in wall, respawn at top
      float obs=texture(uObs,pos).r;
      vec2 np=pos + vel*uDt*0.9;
      // gravity
      np.y -= 0.0002;
      if(np.x<0.01||np.x>0.99||np.y<0.01||np.y>0.995||obs>0.5){
        float r=rand(vUv+vec2(0.13,0.71));
        float r2=rand(vUv.yx*1.3);
        np=vec2(0.44+ r*0.12, 0.93+ r2*0.04);
      }
      outColor=vec4(np,0.,1.);
    }`
    const partVS=`#version 300 es
    precision highp float;
    in vec2 aPos; // dummy quad positions
    in float aId; // we use instance
    uniform sampler2D uPosTex; uniform float uPCount; uniform vec2 uPRes;
    uniform mat4 uMvp;
    out float vAlpha;
    void main(){
      float idx=aId;
      float x=mod(idx,uPRes.x);
      float y=floor(idx/uPRes.x);
      vec2 uv=(vec2(x,y)+0.5)/uPRes;
      vec2 p=texture(uPosTex,uv).xy;
      // p in 0..1 -> clip
      vec2 clip=p*2.-1.;
      gl_Position=vec4(clip,0.,1.);
      gl_PointSize=1.6;
      vAlpha=0.9;
    }`
    const partFS=`#version 300 es
    precision highp float; in float vAlpha; uniform sampler2D uDye; uniform vec3 uWater; out vec4 outColor;
    void main(){
      vec2 d=gl_PointCoord-0.5; if(dot(d,d)>0.25) discard;
      float a=1.-length(d)*1.2;
      outColor=vec4(uWater,a*0.65);
    }`
    this.progPartUpdate=link(vs,partUpdateFS)
    // particles render program uses custom VS
    this.progPartRender=link(partVS,partFS)
  }

  createFramebuffers(){
    const gl=this.gl
    const makeTex=(w,h,filter=gl.LINEAR)=>{
      const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,null)
      return t
    }
    const makeFBO=(tex)=>{ const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0); return f }
    const W=this.W,H=this.H
    this.texVelA=makeTex(W,H); this.texVelB=makeTex(W,H)
    this.texDyeA=makeTex(W,H); this.texDyeB=makeTex(W,H)
    this.texPressureA=makeTex(W,H,gl.NEAREST); this.texPressureB=makeTex(W,H,gl.NEAREST)
    this.texDiv=makeTex(W,H,gl.NEAREST)
    this.fboVelA=makeFBO(this.texVelA); this.fboVelB=makeFBO(this.texVelB)
    this.fboDyeA=makeFBO(this.texDyeA); this.fboDyeB=makeFBO(this.texDyeB)
    this.fboPA=makeFBO(this.texPressureA); this.fboPB=makeFBO(this.texPressureB)
    this.fboDiv=makeFBO(this.texDiv)
    // obstacle
    this.texObs=makeTex(W,H,gl.NEAREST)
    this.fboObs=makeFBO(this.texObs)
    // particle pos textures
    const pw=1024, ph=Math.ceil(this.particleCount/pw) // e.g. 1024x586 ~600k
    this.pW=pw; this.pH=ph
    this.texPosA=makeTex(pw,ph,gl.NEAREST); this.texPosB=makeTex(pw,ph,gl.NEAREST)
    this.fboPosA=makeFBO(this.texPosA); this.fboPosB=makeFBO(this.texPosB)
    // init dye/vel clear
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fboVelA); gl.viewport(0,0,W,H); gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fboVelB); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fboDyeA); gl.clearColor(0.02,0.02,0.03,1); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fboDyeB); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fboPA); gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fboPB); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fboPosA); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    this.vel={read:this.texVelA, write:this.texVelB, fboRead:this.fboVelA, fboWrite:this.fboVelB}
    this.dye={read:this.texDyeA, write:this.texDyeB, fboRead:this.fboDyeA, fboWrite:this.fboDyeB}
    this.press={read:this.texPressureA, write:this.texPressureB, fboRead:this.fboPA, fboWrite:this.fboPB}
    this.pos={read:this.texPosA, write:this.texPosB, fboRead:this.fboPosA, fboWrite:this.fboPosB}
  }
  swap(o){ const t=o.read; o.read=o.write; o.write=t; const f=o.fboRead; o.fboRead=o.fboWrite; o.fboWrite=f }

  createObstacleTexture(){
    // set from maze later; init all open
    this.maze=null
  }
  setMaze(maze){
    this.maze=maze
    const gl=this.gl; const W=this.W,H=this.H
    // create pixel data: 1 where wall
    const data=new Float32Array(W*H*4)
    const cols=maze.W, rows=maze.H
    for(let y=0;y<H;y++){
      for(let x=0;x<W;x++){
        const mx=Math.floor(x/W*cols)
        const my=Math.floor((1 - y/H)*rows) // flip y
        const v=maze.grid[my]?.[mx] ?? 1
        const idx=(y*W+x)*4
        data[idx]= v?1:0; data[idx+1]=0; data[idx+2]=0; data[idx+3]=1
      }
    }
    gl.bindTexture(gl.TEXTURE_2D,this.texObs)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,W,H,gl.RGBA,gl.FLOAT,data)
    // randomize particle positions at entrance
    const pw=this.pW, ph=this.pH
    const pdata=new Float32Array(pw*ph*4)
    for(let i=0;i<pw*ph;i++){
      const r=Math.random(), r2=Math.random()
      pdata[i*4]=0.44+r*0.12
      pdata[i*4+1]=0.92+r2*0.05
      pdata[i*4+2]=0; pdata[i*4+3]=1
    }
    gl.bindTexture(gl.TEXTURE_2D,this.texPosA)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,pw,ph,gl.RGBA,gl.FLOAT,pdata)
    gl.bindTexture(gl.TEXTURE_2D,this.texPosB)
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,pw,ph,gl.RGBA,gl.FLOAT,pdata)
    // clear dye
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fboDyeA); gl.viewport(0,0,W,H); gl.clearColor(0.02,0.02,0.04,1); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fboDyeB); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  }

  createParticles(){
    const gl=this.gl
    // instance ids
    const ids=new Float32Array(this.particleCount)
    for(let i=0;i<this.particleCount;i++) ids[i]=i
    this.particleVBO=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,this.particleVBO)
    gl.bufferData(gl.ARRAY_BUFFER,ids,gl.STATIC_DRAW)
    // dummy quad
    this.quad2=gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER,this.quad2)
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW)
  }

  drawQuad(prog){
    const gl=this.gl
    const loc=gl.getAttribLocation(prog,'aPos')
    gl.bindBuffer(gl.ARRAY_BUFFER,this.quadVBO)
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0)
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
    gl.disableVertexAttribArray(loc)
  }

  splat(x,y,forceX,forceY,color){
    const gl=this.gl
    const W=this.W,H=this.H
    // vel
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.vel.fboWrite); gl.viewport(0,0,W,H)
    gl.useProgram(this.progSplatVel)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.vel.read); gl.uniform1i(gl.getUniformLocation(this.progSplatVel,'uVel'),0)
    gl.uniform2f(gl.getUniformLocation(this.progSplatVel,'uPoint'),x,y)
    gl.uniform2f(gl.getUniformLocation(this.progSplatVel,'uForce'),forceX,forceY)
    gl.uniform1f(gl.getUniformLocation(this.progSplatVel,'uRadius'),0.0009)
    this.drawQuad(this.progSplatVel)
    this.swap(this.vel)
    // dye
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.dye.fboWrite); gl.viewport(0,0,W,H)
    gl.useProgram(this.progSplat)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.dye.read); gl.uniform1i(gl.getUniformLocation(this.progSplat,'uBase'),0)
    gl.uniform2f(gl.getUniformLocation(this.progSplat,'uPoint'),x,y)
    gl.uniform3f(gl.getUniformLocation(this.progSplat,'uColor'),color[0],color[1],color[2])
    gl.uniform1f(gl.getUniformLocation(this.progSplat,'uRadius'),0.0012)
    this.drawQuad(this.progSplat)
    this.swap(this.dye)
  }

  step(){
    const gl=this.gl; const W=this.W,H=this.H
    const dt=this.dt
    // advect velocity
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.vel.fboWrite); gl.viewport(0,0,W,H)
    gl.useProgram(this.progAdvect)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.vel.read); gl.uniform1i(gl.getUniformLocation(this.progAdvect,'uVel'),0)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,this.vel.read); gl.uniform1i(gl.getUniformLocation(this.progAdvect,'uSrc'),1)
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,this.texObs); gl.uniform1i(gl.getUniformLocation(this.progAdvect,'uObs'),2)
    gl.uniform2f(gl.getUniformLocation(this.progAdvect,'uTexel'),1/W,1/H); gl.uniform1f(gl.getUniformLocation(this.progAdvect,'uDt'),dt); gl.uniform1f(gl.getUniformLocation(this.progAdvect,'uDissip'),0.998)
    this.drawQuad(this.progAdvect); this.swap(this.vel)
    // advect dye
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.dye.fboWrite)
    gl.useProgram(this.progAdvect)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.vel.read); gl.uniform1i(gl.getUniformLocation(this.progAdvect,'uVel'),0)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,this.dye.read); gl.uniform1i(gl.getUniformLocation(this.progAdvect,'uSrc'),1)
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,this.texObs); gl.uniform1i(gl.getUniformLocation(this.progAdvect,'uObs'),2)
    gl.uniform1f(gl.getUniformLocation(this.progAdvect,'uDissip'),0.9985)
    this.drawQuad(this.progAdvect); this.swap(this.dye)

    // divergence
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fboDiv); gl.viewport(0,0,W,H)
    gl.useProgram(this.progDiv)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.vel.read); gl.uniform1i(gl.getUniformLocation(this.progDiv,'uVel'),0)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,this.texObs); gl.uniform1i(gl.getUniformLocation(this.progDiv,'uObs'),1)
    gl.uniform2f(gl.getUniformLocation(this.progDiv,'uTexel'),1/W,1/H)
    this.drawQuad(this.progDiv)
    // clear pressure
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.press.fboRead); gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT)
    // jacobi
    gl.useProgram(this.progJacobi)
    for(let i=0;i<this.iterPressure;i++){
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.press.fboWrite)
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.press.read); gl.uniform1i(gl.getUniformLocation(this.progJacobi,'uP'),0)
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,this.texDiv); gl.uniform1i(gl.getUniformLocation(this.progJacobi,'uDiv'),1)
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,this.texObs); gl.uniform1i(gl.getUniformLocation(this.progJacobi,'uObs'),2)
      gl.uniform2f(gl.getUniformLocation(this.progJacobi,'uTexel'),1/W,1/H)
      this.drawQuad(this.progJacobi); this.swap(this.press)
    }
    // project
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.vel.fboWrite)
    gl.useProgram(this.progProject)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.vel.read); gl.uniform1i(gl.getUniformLocation(this.progProject,'uVel'),0)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,this.press.read); gl.uniform1i(gl.getUniformLocation(this.progProject,'uP'),1)
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,this.texObs); gl.uniform1i(gl.getUniformLocation(this.progProject,'uObs'),2)
    gl.uniform2f(gl.getUniformLocation(this.progProject,'uTexel'),1/W,1/H)
    this.drawQuad(this.progProject); this.swap(this.vel)

    // particle update
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.pos.fboWrite); gl.viewport(0,0,this.pW,this.pH)
    gl.useProgram(this.progPartUpdate)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.pos.read); gl.uniform1i(gl.getUniformLocation(this.progPartUpdate,'uPos'),0)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,this.vel.read); gl.uniform1i(gl.getUniformLocation(this.progPartUpdate,'uVel'),1)
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D,this.texObs); gl.uniform1i(gl.getUniformLocation(this.progPartUpdate,'uObs'),2)
    gl.uniform1f(gl.getUniformLocation(this.progPartUpdate,'uDt'),dt)
    this.drawQuad(this.progPartUpdate); this.swap(this.pos)
  }

  renderToScreen(){
    const gl=this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.viewport(0,0,gl.canvas.width,gl.canvas.height)
    gl.useProgram(this.progDisplay)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.dye.read); gl.uniform1i(gl.getUniformLocation(this.progDisplay,'uDye'),0)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,this.texObs); gl.uniform1i(gl.getUniformLocation(this.progDisplay,'uObs'),1)
    gl.uniform3f(gl.getUniformLocation(this.progDisplay,'uBg'),0.06,0.06,0.08)
    this.drawQuad(this.progDisplay)
    // particles
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
    gl.useProgram(this.progPartRender)
    // bind pos tex
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,this.pos.read); gl.uniform1i(gl.getUniformLocation(this.progPartRender,'uPosTex'),0)
    gl.uniform1f(gl.getUniformLocation(this.progPartRender,'uPCount'),this.particleCount)
    gl.uniform2f(gl.getUniformLocation(this.progPartRender,'uPRes'),this.pW,this.pH)
    gl.uniform3f(gl.getUniformLocation(this.progPartRender,'uWater'),0.45,0.78,1.0)
    // aId attrib
    const loc=gl.getAttribLocation(this.progPartRender,'aId')
    gl.bindBuffer(gl.ARRAY_BUFFER,this.particleVBO)
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,1,gl.FLOAT,false,0,0)
    gl.drawArrays(gl.POINTS,0,this.particleCount)
    gl.disableVertexAttribArray(loc)
    gl.disable(gl.BLEND)
  }
}

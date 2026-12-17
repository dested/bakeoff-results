// Shared GLSL for every bug: rest pose -> animated pose in the vertex stage, procedural surface detail in the fragment stage.
import * as THREE from 'three';

export const MAX_LEGS = 16;

export interface RigParams {
  /** world units walked per full leg cycle, stance fraction, foot lift */
  stride?: number; duty?: number; lift?: number;
  /** gait body motion: bob (units), roll, yaw, pitch (radians) */
  bob?: number; roll?: number; yaw?: number; pitch?: number;
  /** flyers / idle: rad/s used in place of the gait phase when stride = 0 */
  hover?: number;
  /** feelers: yaw amp, pitch amp, rad/s */
  feel?: [number, number, number];
  /** head: start x, pivot y, yaw amp, pitch amp, blend width */
  head?: [number, number, number, number, number];
  /** undulation: lateral amp, wavenumber, vertical amp, vertical wavenumber */
  und?: [number, number, number, number];
  /** wings: hinge y, hinge |z|, amplitude, rad/s */
  wing?: [number, number, number, number];
  /** wing dihedral offset, tip lag */
  wing2?: [number, number];
  /** tail: root x, sway amp (units), wavenumber, rad/s */
  tail?: [number, number, number, number];
  /** breathing / pulsing: amp, centre y, rad/s */
  pulse?: [number, number, number];
  /** curl: spine length, base y, ball radius */
  curl?: [number, number, number];
  /** fur: length, comb, cells per unit, gravity droop */
  fur?: [number, number, number, number];
  /** kind selector for a few one-off surface details: 1 = rat */
  special?: number;
  legs?: { H: number[]; K: number[]; A: number[]; F: number[]; ph: number }[];
}

const VERT_PARS = /* glsl */`
attribute vec4 aRig;  // type, index, t, pattern
attribute vec4 aPiv;  // uv / pivot / curl target, shell height
attribute vec4 aMat;  // rough, metal, coat, fuzz(+)/glow(-)
attribute vec4 iA;    // walk (local units), phase, flash, fade
attribute vec4 iB;    // tint rgb, amount
attribute vec4 iC;    // curl, squash, frozen, seed
uniform float uTime;
uniform vec3 uLegH[${MAX_LEGS}]; uniform vec3 uLegK[${MAX_LEGS}]; uniform vec3 uLegA[${MAX_LEGS}]; uniform vec3 uLegF[${MAX_LEGS}];
uniform float uLegP[${MAX_LEGS}];
uniform vec4 uGait;  // stride, duty, lift, hover rate
uniform vec4 uBob;   // bob, roll, yaw, pitch
uniform vec4 uFeel;
uniform vec4 uHead; uniform float uHeadW;
uniform vec4 uUnd;
uniform vec4 uWing; uniform vec4 uWing2;
uniform vec4 uTail;
uniform vec4 uPulse;
uniform vec4 uCurl;
uniform vec4 uFur;
varying vec3 vBR; varying vec4 vBU; varying vec4 vBM; varying vec4 vBS; varying vec4 vBT; varying vec4 vBF;

float bTm, bGp; // local time, gait phase (radians)
vec2 bRot(vec2 v, float a){ float c=cos(a), s=sin(a); return vec2(v.x*c-v.y*s, v.x*s+v.y*c); }
vec3 bRotTo(vec3 a, vec3 b, vec3 v){ vec3 c=cross(a,b); float d=dot(a,b); return v*d + cross(c,v) + c*(dot(c,v)/max(1.0+d,1e-3)); }

// Deformations shared by everything that rides on the body, including hips.
void bBody(inout vec3 p, inout vec3 n){
  if(uPulse.x>0.0){
    float s=uPulse.x*(0.65*sin(bTm*uPulse.z+iA.y)+0.35*sin(bTm*uPulse.z*1.9+iA.y*2.0+p.x*6.0));
    p.y=uPulse.y+(p.y-uPulse.y)*(1.0+s); p.xz*=1.0-s*0.6;
  }
  if(uHeadW>0.0){
    float w=smoothstep(uHead.x,uHead.x+uHeadW,p.x);
    float ya=w*uHead.z*(0.6*sin(bTm*1.7+iA.y)+0.4*sin(bTm*3.1+iA.y*1.7)+0.35*sin(bGp));
    float pa=w*uHead.w*(0.6*sin(bTm*2.3+iA.y*1.3)+0.5*sin(bGp*2.0+0.6));
    p.xy-=uHead.xy; p.xy=bRot(p.xy,pa); n.xy=bRot(n.xy,pa); p.xz=bRot(p.xz,ya); n.xz=bRot(n.xz,ya); p.xy+=uHead.xy;
  }
  if(uUnd.y>0.0){
    float w=uUnd.x*smoothstep(-0.1,0.35,abs(p.x)+0.1), th=uUnd.y*(p.x+iA.x);
    p.z+=w*sin(th); n.xz=bRot(n.xz, atan(w*uUnd.y*cos(th)));
    float v=uUnd.z*sin(uUnd.w*p.x-iA.x*uUnd.w*1.5);
    p.y*=1.0+v; 
  }
  if(uCurl.x>0.0){
    float c=iC.x;
    if(c>0.0005){
      float tot=6.2832*c*0.985, rho=uCurl.x/tot;
      float ang=p.x/uCurl.x*tot, h=p.y-uCurl.y;
      // at full curl plates fan out onto a sphere: targets are baked in aPiv (radius, z)
      float rBall=uCurl.z, cc=c*c;
      float rr=rho+h;
      float zT=p.z;
      if(aPiv.x>0.0){ rr=mix(rr, aPiv.x, cc); zT=mix(p.z, aPiv.y, cc); } else { rr=mix(rr, min(rr,rBall*0.8), cc); zT=mix(p.z,p.z*0.8,cc); }
      float s=sin(ang), k=cos(ang);
      // arch up on head and tail while closing so nothing dips through the table
      vec2 ctr=vec2(0.0, max(uCurl.y-rho, -mix(rho+0.02,rBall,cc)*cos(3.14159*c*0.985)));
      if(aPiv.x<-0.5) p=vec3(0.0,ctr.y,0.0)+n*mix(0.03,rBall*0.955,smoothstep(0.2,1.0,c));
      else { p=vec3(ctr.x+rr*s, ctr.y+rr*k, zT); n.xy=bRot(n.xy,-ang); }
      float w=smoothstep(0.9,1.0,c);
      float ro=mod(iA.x/rBall+3.14159,6.28318)-3.14159; ro*=w;
      p.y-=ctr.y; p.xy=bRot(p.xy,-ro); n.xy=bRot(n.xy,-ro); p.y+=ctr.y;
    }
  }
  float k=1.0-iC.y; if(uCurl.x>0.0) k*=1.0-iC.x;
  float yw=uBob.z*sin(bGp)*k, ro=uBob.y*sin(bGp)*k, pt=uBob.w*sin(bGp*2.0+0.8)*k;
  p.xz=bRot(p.xz,yw); n.xz=bRot(n.xz,yw);
  p.yz=bRot(p.yz,ro); n.yz=bRot(n.yz,ro);
  p.xy=bRot(p.xy,pt); n.xy=bRot(n.xy,pt);
  p.y+=uBob.x*(0.5-0.5*cos(bGp*2.0))*k;
}
vec3 bPoint(vec3 p){ vec3 n=vec3(0.0,1.0,0.0); bBody(p,n); return p; }

void bPose(vec3 p0, vec3 n0, out vec3 p, out vec3 n){
  p=p0; n=n0;
  bTm=uTime*(1.0-iC.z);
  bGp=uGait.x>0.0 ? 6.28318*iA.x/uGait.x : bTm*uGait.w+iA.y;
  float sh=aPiv.w; int ty=int(aRig.x+0.5);
  if(sh>0.0 && uFur.x>0.0){
    vec3 tg=vec3(-1.0,-uFur.w,0.0); tg-=n*dot(tg,n); tg/=max(length(tg),0.3);
    float L=uFur.x*aPiv.x;
    p+=n*(L*sh*(1.0-0.25*uFur.y*sh)) + tg*(L*uFur.y*sh*sh);
  }
  if(ty==1 || ty==5){
    int i=int(aRig.y+0.5);
    vec3 H0=uLegH[i],K0=uLegK[i],A0=uLegA[i],F0=uLegF[i];
    vec3 H=bPoint(H0), F=F0; float up=0.0;
    if(uGait.x>0.0){
      float ph=fract(iA.x/uGait.x+uLegP[i]), ex=uGait.x*uGait.y;
      if(ph<uGait.y) F.x+=ex*(0.5-ph/uGait.y);
      else { float s=(ph-uGait.y)/(1.0-uGait.y), e=s*s*(3.0-2.0*s); F.x+=ex*(e-0.5); up=sin(3.14159*s); F.y+=uGait.z*up; }
    } else { F+=H-H0; F.x-=0.02*(0.5+0.5*sin(bTm*3.0+iA.y+float(i))); }
    F.xz*=1.0+0.4*iC.y; 
    if(uCurl.x>0.0 && iC.x>0.0){ float k=1.0-smoothstep(0.0,0.45,iC.x); F=mix(H,F,k); p=mix(H0,p,k); if(k<0.01){ p=H; return; } }
    vec3 A=F+(A0-F0); A.x-=up*abs(A0.y-F0.y)*0.4;
    float L1=length(K0-H0), L2=length(A0-K0);
    vec3 d=A-H; float D=length(d); vec3 dh=d/max(D,1e-5);
    if(ty==5){ vec3 r0=normalize(F0-H0), r1=normalize(F-H); p=H+bRotTo(r0,r1,p-H0); n=bRotTo(r0,r1,n); return; }
    float Dc=clamp(D,abs(L1-L2)+1e-4,(L1+L2)*0.999);
    float a=(L1*L1-L2*L2+Dc*Dc)/(2.0*Dc), hh=sqrt(max(L1*L1-a*a,0.0));
    vec3 po=K0-H0; po-=dh*dot(po,dh); po/=max(length(po),1e-5);
    vec3 K=H+dh*a+po*hh; A=H+dh*Dc;
    int sg=int(aRig.z+0.5);
    vec3 s0,s1,q0,q1;
    if(sg==0){ s0=H0;s1=K0;q0=H;q1=K; } else if(sg==1){ s0=K0;s1=A0;q0=K;q1=A; } else { s0=A0;s1=F0;q0=A;q1=F; }
    vec3 r0=normalize(s1-s0), r1=normalize(q1-q0+vec3(0.0,0.0,1e-6));
    p=q0+bRotTo(r0,r1,p-s0); n=bRotTo(r0,r1,n);
    return;
  }
  if(ty==2){
    float t=aRig.z, sg=aRig.y;
    float ya=uFeel.x*t*(0.7*sin(bTm*uFeel.z+iA.y+sg*1.9)+0.3*sin(bTm*uFeel.z*2.3+iA.y*1.7+sg));
    float pa=uFeel.y*t*(0.7*sin(bTm*uFeel.z*1.31+iA.y*1.3+sg*0.8)+0.3*sin(bGp*2.0+sg));
    p-=aPiv.xyz; p.xy=bRot(p.xy,pa); n.xy=bRot(n.xy,pa); p.xz=bRot(p.xz,ya); n.xz=bRot(n.xz,ya); p+=aPiv.xyz;
  }
  if(ty==3 || ty==6){
    float sd=sign(p0.z), z=abs(p.z)-uWing.y, t=clamp(z*2.2,0.0,1.0);
    float fl=bTm*uWing.w+iA.y*3.0;
    float an=uWing2.x+uWing.z*(ty==6 ? aRig.y*0.9+0.12*sin(fl+aRig.y*2.0) : sin(fl-uWing2.y*t-aRig.y*0.35));
    an=mix(an,uWing2.x*0.3,iC.z*0.6+0.0);
    if(iC.y>0.0) an=mix(an,0.05,iC.y);
    vec2 r=bRot(vec2(z,p.y-uWing.x),an); vec2 m=bRot(vec2(n.z*sd,n.y),an);
    p.z=sd*(uWing.y+r.x); p.y=uWing.x+r.y; n.z=m.x*sd; n.y=m.y;
  }
  if(ty==4){
    float t=aRig.z, x=uTail.x-p.x;
    float w=uTail.y*t*(1.1-0.1*t), th=uTail.z*x-bTm*uTail.w-iA.x*2.0+iA.y;
    float o=w*(sin(th)+0.35*sin(th*0.43+1.0)), sl=-w*uTail.z*cos(th);
    float a=atan(-sl); 
    vec3 c=vec3(p.x,aPiv.y,aPiv.z), q=p-c; q.xz=bRot(q.xz,-a); n.xz=bRot(n.xz,-a);
    p=c+q; p.z+=o; p.y+=t*(1.0-t)*0.12*uTail.y*sin(th*0.7+2.0);
  }
  bBody(p,n);
}
`;

const VARY = /* glsl */`
  vBR=position; vBU=aPiv; vBM=aMat; vBS=vec4(aRig.w,aRig.z,iC.w,iA.z); vBT=iB; vBF=vec4(iA.w,aRig.x,aRig.y,iC.y);
`;

const FRAG_PARS = /* glsl */`
varying vec3 vBR; varying vec4 vBU; varying vec4 vBM; varying vec4 vBS; varying vec4 vBT; varying vec4 vBF;
uniform vec4 uFur; uniform float uSpecial;
float bHash(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
vec3 bHash3(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float bNoise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(bHash(i),bHash(i+vec3(1,0,0)),f.x),mix(bHash(i+vec3(0,1,0)),bHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(bHash(i+vec3(0,0,1)),bHash(i+vec3(1,0,1)),f.x),mix(bHash(i+vec3(0,1,1)),bHash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float bFbm(vec3 p){ return 0.55*bNoise(p)+0.3*bNoise(p*2.07+7.1)+0.15*bNoise(p*4.3+3.3); }
// nearest jittered point: x = distance, yzw = random id
vec4 bCell(vec3 p){ vec3 i=floor(p-0.5); float d=9.0; vec3 id=vec3(0.0);
  for(int x=0;x<2;x++)for(int y=0;y<2;y++)for(int z=0;z<2;z++){ vec3 c=i+vec3(x,y,z); vec3 r=bHash3(c+17.0); vec3 q=c+0.2+0.6*r-p; float e=dot(q,q); if(e<d){d=e;id=r;} }
  return vec4(sqrt(d),id); }
float bBayer(vec2 p){ ivec2 q=ivec2(mod(p,4.0)); int x=q.x^q.y; int v=((x&1)<<3)|((q.y&1)<<2)|((x&2))|((q.y&2)>>1); return (float(v)+0.5)/16.0; }
vec3 bBump(vec3 pos, vec3 N, float h){
  vec3 sx=dFdx(pos), sy=dFdy(pos); vec3 r1=cross(sy,N), r2=cross(N,sx); float det=dot(sx,r1)*(gl_FrontFacing?1.0:-1.0);
  vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); float m=length(g)/max(abs(det)*0.9,1e-20); g/=max(m,1.0); return normalize(abs(det)*N-g); }
float bScar(vec3 q){ // hairless slashes on the rat
  float s=0.0; vec3 a;
  a=q-vec3(0.97,0.60,0.12); s=max(s,(1.0-smoothstep(0.0,0.018,abs(a.x*0.55+a.z*0.95)))*(1.0-smoothstep(0.12,0.17,length(a)))); // across the brow
  for(int i=0;i<3;i++){ a=q-vec3(-0.30-0.145*float(i),0.91,0.02); float l=0.22-0.035*float(i); // three claw marks over the back
    s=max(s,(1.0-smoothstep(0.014,0.034,abs(a.x*0.85-a.z*0.5+0.018*sin(q.z*21.0+float(i)))))*(1.0-smoothstep(l*0.75,l,abs(a.z)))*step(0.6,q.y)); }
  a=q-vec3(-0.80,0.74,0.25); s=max(s,0.95*(1.0-smoothstep(0.07,0.12,length(a*vec3(0.8,1.0,1.1))+0.03*bNoise(q*30.0))));
  return s; }
float bugRough,bugMetal,bugCoat,bugFuzz,bugGlow,bugH,bugAlpha; vec3 bugSheen,bugTilt,bugEmit;
// Noise and derivatives are evaluated once up front with per-pattern scales: keeps the program small and quick to compile.
vec3 bugSurface(vec3 c){
  int pat=int(vBS.x+0.5); vec3 q=vBR; float u=vBU.x,a=vBU.y,L=vBU.w;
  float px=length(fwidth(q))+1e-5, dU=fwidth(u), dA=fwidth(a), dT=fwidth(vBS.y);
  float det=1.0-smoothstep(0.004,0.012,px); // fade micro detail at game scale
  bugRough=vBM.x;bugMetal=vBM.y;bugCoat=vBM.z;bugFuzz=max(vBM.w,0.0);bugGlow=max(-vBM.w,0.0);bugH=0.0;bugAlpha=1.0;bugTilt=vec3(0.0);bugEmit=vec3(0.0);
  float n1=bNoise(q*26.0);
#ifdef BUG_CLEAR
  { // membranous wing; vBS.y = motion-blur ghost amount
    float r=u,v=a,s=v*7.0,aw=dA*7.0, gh=vBS.y; float ve=abs(fract(s)-0.5)*2.0; float vl=smoothstep(0.80-aw,0.97,ve)*smoothstep(0.02,0.1,r);
    float cr=(1.0-smoothstep(0.012,0.03+dU,abs(r-0.55-0.06*sin(v*20.0))))*step(0.25,v)*step(v,0.8); vl=max(vl,max(cr,smoothstep(0.93,0.99,r))*0.8)*(1.0-gh);
    vec3 ir=0.5+0.5*cos(6.2832*(6.0*(r*0.8+0.6*v+0.25*n1)*(1.0-0.6*gh)+vec3(0.0,0.33,0.67)));
    c=mix(mix(c,c*(0.55+ir),0.55),c*vec3(0.22,0.14,0.08),vl); bugAlpha=mix(mix(1.0,0.8*smoothstep(1.0,0.75,r)*smoothstep(0.0,0.2,r),gh),2.4,vl); bugH=0.002*vl; return c; }
#else
  // per-pattern scales: cells, fbm, extra noise
  vec3 cs=vec3(0.0), fs=vec3(20.0), ns=vec3(90.0);
  if(pat==2) { cs=uFur.z*vec3(0.36,1.0,1.0); ns=uFur.z*vec3(0.10,0.17,0.17); }
  else if(pat==13){ cs=vec3(uFur.z); fs=vec3(9.0); ns=vec3(17.0); }
  else if(pat==3){ cs=vec3(16.0,30.0,30.0); fs=vec3(9.0,13.0,13.0); }
  else if(pat==14) cs=vec3(260.0);
  else if(pat==12) fs=vec3(14.0);
  else if(pat==5){ fs=vec3(24.0,30.0,30.0); ns=vec3(30.0,20.0,42.0); }
  else if(pat==6||pat==7){ ns=vec3(18.0,0.0,18.0); }
  else if(pat==10){ fs=vec3(34.0); ns=vec3(42.0,30.0,42.0); }
  else if(pat==15){ fs=vec3(13.0); ns=vec3(60.0,14.0,60.0); }
  else if(pat==11) ns=vec3(6.0,20.0,20.0);
  else if(pat==1) ns=vec3(7.0);
  vec4 k=cs.x>0.0?bCell(q*cs):vec4(0.5); float fb=bFbm(q*fs+3.0), n2=bNoise(q*ns+5.0);
  if(pat==0){ c*=0.86+0.28*n1; bugH=0.0008*n1*det; }
  else if(pat==1){ // weevil elytra: punctured striae
    float s=abs(a)*14.4, f=abs(fract(s)-0.5)*2.0, aw=dA*14.4, fd=1.0-smoothstep(0.35,0.9,aw);
    float gro=smoothstep(0.55-aw,1.0,f)*fd, hole=gro*1.0, su=1.0-smoothstep(0.0,0.02+dA,abs(a));
    bugH=-0.0028*hole-0.004*su; c*=mix(1.12,0.20,max(hole*mix(0.75+0.25*cos(u*150.0),0.75,smoothstep(0.3,1.2,dU*150.0)),su)); bugRough=mix(bugRough,0.6,hole);
    c=mix(c,c*vec3(1.5,0.75,1.9),smoothstep(0.35,0.75,n2)*0.6); }
  else if(pat==2||pat==13){ // shells of mammal fur or mould hyphae
    bool mam=pat==2; float den=uFur.z, sc=(mam&&uSpecial>0.5)?bScar(q):0.0, lod=smoothstep(0.45,1.3,px*den);
    float top=mam?(0.30+0.70*k.y)*(0.62+0.6*n2):(0.35+0.65*k.y)*(0.5+0.85*n2), r=mix(k.x*(mam?1.45:1.3),0.43,lod);
    if(L>0.0){ if(sc>0.35) discard; float lim=top*(1.0-r*r); if(L>mix(lim,lim*0.8+0.21,lod)) discard; }
    float tip=mix(L,L*0.6+0.25,lod);
    if(mam) c*=mix(0.40,1.25,pow(tip,0.8))*(0.80+0.40*k.z)*(0.70+0.55*n2);
    else { vec3 pale=vec3(0.46,0.70,0.68), cc=mix(c*vec3(0.30,0.40,0.52),c,smoothstep(0.30,0.52,fb)); cc=mix(cc,pale,smoothstep(0.60,0.76,fb)*0.7); c=mix(cc*mix(0.35,1.15,tip)*(0.8+0.4*k.z),pale,0.26*tip*tip); }
    bugTilt=(k.yzw-0.5)*(mam?0.7:0.9)*(1.0-lod*0.7); bugFuzz*=0.35+0.8*L;
    if(sc>0.0){ vec3 sk=mix(vec3(0.36,0.13,0.12),vec3(0.50,0.26,0.23),n1); c=mix(c,sk,smoothstep(0.25,0.6,sc)); bugRough=mix(bugRough,0.42,sc); bugFuzz*=1.0-sc; bugTilt*=1.0-sc; bugH=-0.006*sc; } }
  else if(pat==3){ // slug skin: glossy tubercles, leopard spots
    float g=smoothstep(0.75,0.2,k.x), spot=smoothstep(0.56,0.70,fb)*smoothstep(1.0,0.55,abs(a)); c=mix(c*0.62,c*1.2,g); c=mix(c,c*vec3(0.16,0.15,0.16),spot*0.85); bugH=0.005*g*(0.4+0.6*det); }
  else if(pat==12){ // slug mantle: fingerprint ridges
    float w=sin(length((q-vec3(0.17,0.2,0.03))*vec3(1.0,0.5,1.7))*150.0+3.0*n1)*(1.0-smoothstep(0.005,0.013,px)); c*=1.0+0.07*w; c=mix(c,c*vec3(0.16,0.15,0.16),smoothstep(0.54,0.68,fb)*0.8); bugH=0.0006*w+0.002*n1; }
  else if(pat==4){ // ant gaster: overlapping tergites
    float N=vBU.z, f=fract(u*N), e=1.0-smoothstep(0.0,0.10+dU*N,f); c*=mix(1.0,0.35,e)*(0.9+0.35*smoothstep(0.4,1.0,f))*(0.85+0.3*n1); bugH=0.003*f*(1.0-e); bugRough+=0.12*n2*det; }
  else if(pat==16){ // queen abdomen: dark tergites riding a swollen amber membrane
    float N=vBU.z, f=fract(u*N), aw=dU*N, ed=0.52+0.11*cos(a*6.0)+0.03*sin(a*40.0); float band=smoothstep(ed-0.05-aw,ed+0.05+aw,f)*(1.0-smoothstep(0.97-aw,1.0,f));
    vec3 amb=mix(vec3(0.50,0.105,0.008),vec3(0.88,0.31,0.028),smoothstep(0.0,0.35,f)*smoothstep(1.0,0.2,abs(a)*1.4))*(0.8+0.35*n1);
    c=mix(amb,c,band); bugMetal=mix(0.25,0.55,band); bugRough=mix(0.28,0.22,band); bugH=0.004*band; bugEmit=amb*0.07*(1.0-band); }
  else if(pat==5){ // pillbug plates: slate, pale hind margin, shadowed overlap
    u=vBS.y; a=abs(asin(clamp(vBU.y/0.154,-1.0,1.0))/1.5708); c*=0.60+0.80*fb; c*=mix(0.30,1.0,smoothstep(0.10,0.34,u)); c=mix(c,c*1.7+vec3(0.030,0.034,0.042),smoothstep(0.74,0.96,u));
    c=mix(c,vec3(0.45,0.42,0.36),smoothstep(0.62,0.72,n2)*0.5*smoothstep(0.1,0.35,a)*smoothstep(0.9,0.5,a)); bugH=0.0014*fb*det; bugRough+=0.12*(fb-0.5); }
  else if(pat==6||pat==7){ // moth wings
    float z=abs(q.z), r=u, v=a, aw=dU*1.5+0.012; vec3 cream=c; bool fo=pat==6; float b1=r+0.05*(n2-0.5)+0.015*sin(v*70.0);
    vec3 dk=vec3(0.085,0.060,0.050), och=vec3(0.42,0.20,0.07);
    #define LINE(x,wd) (1.0-smoothstep((wd),(wd)+aw,abs(b1-(x))))
    c=mix(c,c*0.58,smoothstep(0.30,0.0,r)); c=mix(c,mix(c,och,0.30)*0.72,smoothstep(0.0,0.03,b1-0.74)); c=mix(c,dk,0.75*LINE(0.34,0.010)); c=mix(c,dk,0.8*LINE(0.74,0.012)); c=mix(c,cream*1.25,0.8*LINE(0.775,0.008)); c=mix(c,dk*1.2,0.55*smoothstep(0.90,0.94,b1));
    float vl=smoothstep(0.84,1.0,abs(fract(v*(fo?13.0:10.0))-0.5)*2.0)*smoothstep(0.12,0.3,r)*det; c*=1.0-0.28*vl; bugH=0.0012*vl;
    float R=fo?0.066:0.078; vec2 dd=vec2(q.x,z)-(fo?vec2(0.055,0.315):vec2(-0.235,0.225)); dd.y*=fo?0.85:1.0; float d=length(dd)/R, ad=px/R;
    c=mix(c,vec3(0.82,0.72,0.54),1.0-smoothstep(1.0-ad,1.05+ad,d)); c=mix(c,dk*0.7,1.0-smoothstep(0.84-ad,0.88+ad,d)); c=mix(c,vec3(0.66,0.27,0.055),1.0-smoothstep(0.66-ad,0.70+ad,d)); c=mix(c,vec3(0.010,0.010,0.022),1.0-smoothstep(0.46-ad,0.50+ad,d)); c=mix(c,vec3(0.75,0.85,0.95),1.0-smoothstep(0.10,0.16+ad,length(dd/R-vec2(0.16,-0.14))));
    c*=0.80+0.4*mix(0.5,bHash(floor(q*260.0)),det); if(vBU.z>0.5) c=mix(c,cream*0.8,0.55); bugFuzz=0.5; }
  else if(pat==9){ // ringed naked tail
    float N=vBU.x, f=fract(vBS.y*N), kk=1.0-smoothstep(0.3,0.8,dT*N), gr=smoothstep(0.65,1.0,abs(f-0.5)*2.0)*kk; c*=(1.0-0.42*gr)*(0.82+0.36*n1); bugH=0.005*(1.0-gr)*kk; bugRough+=0.1*gr; }
  else if(pat==10){ // spider abdomen: ochre folium, pale cross
    float wob=(n1-0.5)*0.016, X=q.x+wob, Z=abs(q.z)+wob*0.8, ad=px, fol=0.092+0.032*sin(q.x*56.0)+0.10*(q.x+0.30), lf=smoothstep(fol-0.008-ad,fol+0.008+ad,Z);
    c=mix(c*(0.55+0.5*fb),mix(c,vec3(0.36,0.145,0.035),0.75)*(0.5+0.9*fb),lf*0.9); c=mix(c,vec3(0.50,0.28,0.10),(1.0-smoothstep(0.004,0.010+ad,abs(Z-fol)))*0.8);
    float cr=max((1.0-smoothstep(0.017-ad*0.5,0.025+ad,Z*(1.0-1.3*(q.x+0.14))))*smoothstep(-0.335,-0.315,q.x)*(1.0-smoothstep(-0.035,-0.015,q.x)), (1.0-smoothstep(0.017-ad*0.5,0.025+ad,abs(X+0.118+Z*0.25)))*(1.0-smoothstep(0.100,0.112,Z)));
    cr*=mix(1.0,smoothstep(0.22,0.42,n2),0.45)*smoothstep(0.12,0.14,q.y); c=mix(c,vec3(0.88,0.78,0.58),cr); bugH=0.002*fb+0.002*cr; }
  else if(pat==11){ // roach tegmina: overlap seam and long veins
    float z=q.z-0.018*smoothstep(0.1,-0.3,q.x)-0.012, seam=1.0-smoothstep(0.0,0.005+px,abs(z)), s=a*19.0+q.x*(a>0.0?7.0:-7.0), aw=dA*19.0+px*7.0, ve=smoothstep(0.35,1.0,abs(fract(s)-0.5)*2.0)*(1.0-smoothstep(0.2,0.6,aw));
    c*=0.72+0.55*n2; c=mix(c*1.12,c*0.58,ve*0.7); c=mix(c,c*0.18,seam); c=mix(c,c*vec3(2.2,2.0,1.6),smoothstep(0.30,0.48,abs(a))*0.6); bugH=-0.0006*ve-0.003*seam; }
  else if(pat==18){ // roach pronotum: pale margin, two dark lobes
    vec2 m=vec2((q.x-0.205)/0.082,abs(q.z)/0.145); float r=length(m), lobe=1.0-smoothstep(0.40,0.52,length(vec2(m.x+0.02,m.y-0.40)*vec2(0.72,1.0))+0.10*n1), mid=1.0-smoothstep(0.05,0.12,m.y);
    vec3 col=mix(vec3(0.56,0.27,0.085),c*0.62,lobe); col=mix(col,c,mid*0.5); c=mix(col,c*0.7,smoothstep(0.93,1.0,r)); bugH=0.002*n1; }
  else if(pat==14){ float f=det*(1.0-smoothstep(0.3,0.8,px*260.0)); c*=mix(1.0,1.3-k.x,f); bugH=-0.0008*k.x*f; } // compound eye
  else if(pat==15){ // enamelled, rusting bottle cap
    float ru=smoothstep(0.54,0.72,fb+0.10*u), chip=smoothstep(0.80,0.9,n2); c=mix(c,vec3(0.85,0.62,0.30),chip*0.6); c=mix(c,mix(vec3(0.20,0.065,0.02),vec3(0.40,0.15,0.04),n1),ru*0.85); bugMetal=mix(bugMetal,0.2,ru); bugRough=mix(bugRough+0.1*n1,0.8,ru); bugH=0.003*ru*fb; bugCoat*=1.0-ru; bugGlow*=1.0-ru; }
  else if(pat==17){ c*=0.82+0.36*n1; bugH=0.0012*n2*det; } // bare skin
  else if(pat==19){ // banded spider legs
    c=mix(c,c*vec3(2.9,2.5,1.9)+vec3(0.030,0.018,0.006),smoothstep(0.32,0.46,u)*smoothstep(0.84,0.70,u)*0.8); c*=0.75+0.5*n2; bugH=0.001*n2*det; }
  return c;
#endif
}
void bugTint(inout vec3 c, vec3 Nw){
  float k=vBT.w; if(k<=0.0) return; vec3 t=vBT.rgb; float mx=max(t.r,max(t.g,t.b)), mn=min(t.r,min(t.g,t.b));
  float crust=1.0-smoothstep(0.25,0.55,(mx-mn)/max(mx,1e-3)); // pale tints crust over, saturated ones coat glossily
  float px=length(fwidth(vBR)), hi=bNoise(vBR*64.0), n=0.62*bNoise(vBR*23.0+3.0)+0.38*hi; float up=clamp(Nw.y*0.5+0.5,0.0,1.0);
  float f=0.62*n+0.38*up; float e=mix(0.22,0.07,crust); float th=mix(1.05,0.18,k); float cov=smoothstep(th-e,th+e,f);
  float base=k*mix(0.45,0.16,crust); float m=clamp(base+cov*(1.0-base)*mix(0.75,0.95,crust),0.0,1.0);
  vec3 tc=t*mix(1.0,0.82+0.3*hi,crust);
  c=mix(c,mix(tc*(0.35+1.1*dot(c,vec3(0.3333))+0.45),tc,crust),m);
  bugRough=mix(bugRough,mix(0.22,0.92,crust),m); bugMetal*=1.0-m; bugCoat=mix(bugCoat,1.0-crust,m); bugFuzz*=1.0-m*0.8; bugH+=mix(0.002,0.006,crust)*cov*(0.5+0.5*hi)*(1.0-smoothstep(0.003,0.012,px)); bugEmit*=1.0-m; }
`;

const DEPTH_FRAG_DISCARD = /* glsl */`
  if(vBF.x>0.0 && bBayer(gl_FragCoord.xy)<vBF.x) discard;
`;

export interface BugUniforms { [k: string]: THREE.IUniform }

export function makeUniforms(r: RigParams): BugUniforms {
  const v4 = (a?: number[]) => new THREE.Vector4(a?.[0] ?? 0, a?.[1] ?? 0, a?.[2] ?? 0, a?.[3] ?? 0);
  const L = r.legs ?? [];
  const arr = (k: 'H' | 'K' | 'A' | 'F') => Array.from({ length: MAX_LEGS }, (_, i) => (L[i] ? new THREE.Vector3(...(L[i][k] as [number, number, number])) : new THREE.Vector3(k === 'K' ? 0.1 : 0, k === 'A' ? -0.1 : 0, k === 'F' ? 0.1 : 0)));
  return {
    uLegH: { value: arr('H') }, uLegK: { value: arr('K') }, uLegA: { value: arr('A') }, uLegF: { value: arr('F') },
    uLegP: { value: Array.from({ length: MAX_LEGS }, (_, i) => L[i]?.ph ?? 0) },
    uGait: { value: v4([r.stride ?? 0, r.duty ?? 0.6, r.lift ?? 0.03, r.hover ?? 2]) },
    uBob: { value: v4([r.bob ?? 0, r.roll ?? 0, r.yaw ?? 0, r.pitch ?? 0]) },
    uFeel: { value: v4(r.feel ?? [0.2, 0.15, 3]) },
    uHead: { value: v4(r.head) }, uHeadW: { value: r.head?.[4] ?? 0 },
    uUnd: { value: v4(r.und) }, uWing: { value: v4(r.wing) }, uWing2: { value: v4(r.wing2) },
    uTail: { value: v4(r.tail) }, uPulse: { value: v4(r.pulse) }, uCurl: { value: v4(r.curl) }, uFur: { value: v4(r.fur) },
    uSpecial: { value: r.special ?? 0 },
  };
}

function patchVertex(sh: { vertexShader: string }, depth: boolean) {
  let v = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS);
  const pose = 'vec3 bugP, bugN; bPose(position, normal, bugP, bugN);\n' + VARY;
  if (!depth) {
    v = v.replace('#include <beginnormal_vertex>', pose + 'vec3 objectNormal = bugN;')
      .replace('#include <defaultnormal_vertex>', /* glsl */`
        vec3 transformedNormal;
        #ifdef USE_INSTANCING
          { mat3 im=mat3(instanceMatrix); transformedNormal=cross(im[1],im[2])*objectNormal.x+cross(im[2],im[0])*objectNormal.y+cross(im[0],im[1])*objectNormal.z; }
        #else
          transformedNormal=objectNormal;
        #endif
        transformedNormal=normalize(normalMatrix*transformedNormal);
        #ifdef FLIP_SIDED
          transformedNormal=-transformedNormal;
        #endif`)
      .replace('#include <begin_vertex>', 'vec3 transformed = bugP;');
  } else {
    v = v.replace('#include <begin_vertex>', pose + 'vec3 transformed = aPiv.w > 0.0 ? vec3(0.0, -1.0, 0.0) : bugP;');
  }
  sh.vertexShader = v;
}

const uTime: THREE.IUniform = { value: 0 };
export const setBugTime = (t: number) => { uTime.value = t; };

export function makeMaterials(r: RigParams, clear: boolean) {
  const u = makeUniforms(r); u.uTime = uTime;
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: clear ? 0 : 1, clearcoatRoughness: 0.12, sheen: clear ? 0 : 1, sheenRoughness: 0.5, sheenColor: new THREE.Color(1, 1, 1) });
  if (clear) { m.transparent = true; m.opacity = 0.3; m.depthWrite = false; m.side = THREE.DoubleSide; m.forceSinglePass = true; }
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    patchVertex(sh, false);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\n' + (clear ? '#define BUG_CLEAR\n' : '') + FRAG_PARS)
      .replace('#include <color_fragment>', /* glsl */`
        ${DEPTH_FRAG_DISCARD}
        diffuseColor.rgb = bugSurface(vColor);
        bugTint(diffuseColor.rgb, inverseTransformDirection(normalize(vNormal), viewMatrix));
        bugSheen = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333))), 0.2) * 1.6 + 0.04; bugSheen *= bugFuzz;
        ${clear ? 'diffuseColor.a = clamp(opacity*bugAlpha*mix(1.0,1.6,vBT.w),0.0,1.0);' : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(bugRough,0.06,1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(bugMetal,0.0,1.0);')
      .replace('#include <normal_fragment_maps>', /* glsl */`
        if(vBU.w>0.0 || int(vBS.x+0.5)==2) normal = normalize(normal + bugTilt);
        normal = bBump(-vViewPosition, normal, bugH);`)
      .replace('#include <emissivemap_fragment>', /* glsl */`
        totalEmissiveRadiance += bugEmit + diffuseColor.rgb*bugGlow + vBS.w*vec3(1.6,1.35,1.05)*(0.75+0.25*normal.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0,0.96,0.9), vBS.w*0.8);`)
      .replace('#include <lights_physical_fragment>', /* glsl */`
        #include <lights_physical_fragment>
        ${clear ? '' : 'material.clearcoat *= bugCoat; material.sheenColor = bugSheen;'}`);
  };
  m.customProgramCacheKey = () => 'bug-' + (clear ? 'clear' : 'body');
  const dep = (mat: THREE.Material, key: string) => {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      patchVertex(sh, true);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\nvarying vec4 vBF;\nfloat bBayer(vec2 p){ ivec2 q=ivec2(mod(p,4.0)); int x=q.x^q.y; int v=((x&1)<<3)|((q.y&1)<<2)|((x&2))|((q.y&2)>>1); return (float(v)+0.5)/16.0; }')
        .replace('#include <map_fragment>', DEPTH_FRAG_DISCARD);
    };
    mat.customProgramCacheKey = () => 'bug-' + key;
    return mat;
  };
  const depth = dep(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'depth');
  const dist = dep(new THREE.MeshDistanceMaterial(), 'dist');
  return { mat: m, depth, dist };
}

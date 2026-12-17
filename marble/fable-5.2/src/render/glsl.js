// Shared shader code: the light in the shop. A soft painted sky, one sun, and two paned
// windows that only exist as reflections: they are what makes glaze look like glaze.
const HEAD = /* glsl */ `
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
uniform vec3 uCam, uSun, uSunCol, uTop, uMid, uLow, uAbyss, uWinA, uWinB, uRight, uFwd;
uniform float uTime, uAmb, uFogNear, uBaseY, uBeat, uWinI;
uniform vec4 uMarble; uniform vec3 uMarbleCol;
uniform sampler2DShadow uShadow; uniform mat4 uShadowMat; uniform float uShadowPx;
#define TAU 6.2831853
`;
export const COMMON = HEAD + /* glsl */ `
float h11(float p){ p = fract(p*.1031); p *= p+33.33; return fract(p*(p+p)); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q += dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float crackle(vec2 p){ // distance to the nearest cell wall
  vec2 n=floor(p), f=fract(p), mg, mr; float md=8.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=vec2(i,j), o=h22(n+g), r=g+o-f; float d=dot(r,r); if(d<md){ md=d; mr=r; mg=g; } }
  md=8.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 g=mg+vec2(i,j), o=h22(n+g), r=g+o-f; if(dot(mr-r,mr-r)>1e-4) md=min(md,dot(.5*(mr+r),normalize(r-mr))); }
  return md; }
vec3 skyCol(vec3 d){
  float y=d.y; vec3 c=mix(uLow,uMid,smoothstep(.02,.3,y)); c=mix(c,uTop,smoothstep(.22,.8,y));
  c=mix(c,uAbyss,smoothstep(0.,-.55,y));
  float g=max(dot(d,uSun),0.); return c + uSunCol*(pow(g,6.)*.05+pow(g,40.)*.08); }
float pane(vec3 r, vec3 w, vec2 sz, float s, float bars){
  float f=dot(r,w); if(f<=.05) return 0.; vec3 t=normalize(cross(vec3(0,1,0),w)), b=cross(w,t); vec2 p=vec2(dot(r,t),dot(r,b))/f;
  vec2 e=smoothstep(sz+s,sz-s,abs(p)); float m=e.x*e.y; float bw=.022;
  if(bars>0.){ float k=smoothstep(bw-s*.6,bw+s*.6+.002,abs(p.x)); float yy=abs(abs(p.y)-sz.y*.33); k*=smoothstep(bw-s*.6,bw+s*.6+.002,yy); m*=mix(k,1.,smoothstep(.0,.25,s)); }
  return m; }
vec3 windows(vec3 r, float rough){ float s=.012+rough*.55; return (uSunCol*.55+.45)*uWinI*(pane(r,uWinA,vec2(.3,.42),s,1.)*4.2+pane(r,uWinB,vec2(.2,.6),s,1.)*2.6)/(1.+rough*6.); }
vec3 env(vec3 r, float rough){ return skyCol(r)+windows(r,rough); }
float shadow(vec3 P, vec3 N){
  vec4 q=uShadowMat*vec4(P+N*.05,1.); vec3 p=q.xyz*.5+.5; if(any(lessThan(p.xy,vec2(.01)))||any(greaterThan(p.xy,vec2(.99)))||p.z>1.) return 1.;
  p.z-=.0012; float s=0.;
#ifdef HQ
  float a=h21(gl_FragCoord.xy)*TAU; mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
  for(int i=0;i<10;i++){ float r=sqrt((float(i)+.5)/10.), t=float(i)*2.39996; s+=textureLod(uShadow,vec3(p.xy+m*vec2(cos(t),sin(t))*r*uShadowPx*3.2,p.z),0.); } s/=10.;
#else
  for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)*2.-1.; s+=textureLod(uShadow,vec3(p.xy+o*uShadowPx*.9,p.z),0.); } s/=4.;
#endif
  vec2 e=smoothstep(vec2(.5),vec2(.44),abs(p.xy-.5)); return mix(1.,s,e.x*e.y); }
vec3 fog(vec3 c, vec3 P){
  vec3 v=P-uCam; float d=length(v); vec3 dir=v/d; float f=1.-exp(-pow(max(0.,d-uFogNear)*.021,1.7));
  float below=max(0.,uBaseY-1.2-P.y); float hf=1.-exp(-below*.16-below*below*.012); f=1.-(1.-f)*(1.-hf);
  f=clamp(f,0.,1.); vec3 a=skyCol(normalize(vec3(dir.x,mix(dir.y*.6,dir.y,hf),dir.z))); return mix(min(c,vec3(mix(14.,1.6,smoothstep(.1,.8,f)))),a,f); }
// what stands in the mist dissolves before it reaches the painted floor
void sink(vec3 P){ float b=max(0.,uBaseY-1.2-P.y); if(exp(-b*.16-b*b*.012)<.13*h21(gl_FragCoord.xy)) discard; }
// the marble as seen in a glossy surface, and the darkness under it
vec3 marbleRefl(vec3 P, vec3 R, vec3 e){
  vec3 o=uMarble.xyz-P; float b=dot(o,R), q=dot(o,o)-b*b, r2=uMarble.w*uMarble.w; if(b<0.) return e; float k=1.-smoothstep(r2*.82,r2*1.06,q);
  if(k<=0.) return e; vec3 n=normalize(P+R*(b-sqrt(max(0.,r2-q)))-uMarble.xyz); return mix(e, uMarbleCol*(.45+.55*max(0.,dot(n,uSun)))+skyCol(reflect(R,n))*.45+windows(reflect(R,n),.02)*.3, k); }
float marbleOcc(vec3 P, vec3 N){ vec3 o=uMarble.xyz-P; float l2=dot(o,o); return 1.-clamp(dot(N,o)/sqrt(l2),0.,1.)*min(1.,uMarble.w*uMarble.w/l2)*.85; }
const vec3 GOLD=vec3(.95,.56,.17);
vec3 glaze(vec3 P, vec3 N, vec3 V, vec3 alb, float rough, float coat, float gold, float ao, float trans, vec3 emis){
  float sh=shadow(P,N), nl=dot(N,uSun), occ=marbleOcc(P,N); ao*=occ;
  vec3 up=mix(uMid,uTop,.3), dn=uAbyss; vec3 amb=mix(dn*.8+.05,up,N.y*.5+.5); amb=mix(vec3(dot(amb,vec3(.3,.5,.2))),amb,.46)*uAmb;
  vec3 dif=alb*(uSunCol*max(nl,0.)*sh*.62+amb*.62*ao);
  dif+=alb*uSunCol*trans*(.10+.22*smoothstep(-.8,.6,nl))*ao;
  vec3 R=reflect(-V,N); float nv=max(dot(N,V),0.), fr=pow(1.-nv,5.);
  vec3 e=marbleRefl(P,R,env(R,rough)); float so=clamp(ao*1.25-.1,0.,1.);
  vec3 H=normalize(uSun+V); float shin=mix(900.,18.,sqrt(rough)); float sp=pow(max(dot(N,H),0.),shin)*(shin+8.)*.04*sh*step(0.,nl);
  float F=(.045+.8*fr*(1.-rough*.8))*coat; vec3 c=dif*(1.-F*.6)+e*F*so+uSunCol*sp*F*.5*coat;
  vec3 ge=env(R,.12+rough*.4); ge=mix(ge,vec3(dot(ge,vec3(.33))),.75); vec3 g=GOLD*(ge*.9*so+uSunCol*(.3*max(nl,0.)*sh+sp*.25)+.16*uAmb); c=mix(c,g,gold);
  return c+emis; }
`;
export const SKY_VS = `out vec3 vD; uniform mat4 projectionMatrix,modelViewMatrix; in vec3 position; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }`;
export const SKY_FS = COMMON + `in vec3 vD; out vec4 o; uniform sampler2D uPanoA,uPanoB; uniform vec4 uWipe; uniform float uRotA,uRotB; uniform vec4 uSeaA,uSeaB; uniform vec3 uTopB,uMidB,uLowB,uAbyssB,uTopA,uMidA,uLowA,uAbyssA;
vec3 grad(vec3 d, vec3 t, vec3 m, vec3 l, vec3 a){ float y=d.y; vec3 c=mix(l,m,smoothstep(.02,.3,y)); c=mix(c,t,smoothstep(.22,.8,y)); return mix(c,a,smoothstep(0.,-.55,y)); }
vec3 painted(sampler2D s, vec3 c, vec3 d, float rot){ float el=asin(clamp(d.y,-1.,1.)); vec2 uv=vec2((atan(d.x,-d.z)/TAU+rot)*3.+.5, (el+.045)/.56); if(uv.y<=0.) return c; uv.x=fract(uv.x); vec2 fw=vec2(fwidth(d.x)+fwidth(d.z),fwidth(el)/.56); 
  vec4 t=textureGrad(s,uv,vec2(min(.01,fwidth(el)*3./TAU),0.),vec2(0.,fw.y)); float a=t.a*smoothstep(1.,.8,uv.y); return mix(c,t.rgb,a*.94); }
// the bottom of the bowl, far below, is painted too; it slides past and makes the height and the speed felt
float ln(float x, float w, float fw){ return 1.-smoothstep(w,w+fw*1.5+.001,abs(x)); }
float sea(vec2 p, float k){
  if(k<.5){ p/=vec2(7.,3.6); float a=0., fw=fwidth(p.y); for(int j=1;j>=-1;j--){ float row=floor(p.y)+float(j); vec2 c=vec2(floor(p.x+.5*mod(row,2.))+.5-.5*mod(row,2.),row); float r=length((p-c)*vec2(1.,.62)); if(r<.5){ a=0.; for(int i=0;i<3;i++) a=max(a,ln(r-.47+float(i)*.14,.018,fw)); } } return a; } // waves
  if(k<1.5){ p/=6.; vec2 f=fract(p)-.5, fw=fwidth(p); float a=max(ln(abs(f.x)-.5,.02,fw.x),ln(abs(f.y)-.5,.02,fw.y)); float m=max(abs(f.x),abs(f.y)); a=max(a,ln(m-.36,.025,fw.x)); a=max(a,ln(length(f)-.2,.03,fw.x)); return a; } // tiles
  if(k<2.5){ vec2 q=p/13., c=floor(q), o=h22(c)*.5+.25; float r=length(fract(q)-o), w=vnoise(p*.12)*.14; float fw=fwidth(r); float ring=abs(fract((r+w)*9.)-.5)/9.; return ln(ring,.004,fw)*smoothstep(.62,.5,r)*.9; } // raked sand, ripples
  if(k<3.5){ float c=crackle(p*.16); return 1.-smoothstep(.015,.05+fwidth(c),c); } // cracks
  if(k<4.5){ p/=5.; vec2 f=abs(fract(p)-.5), fw=fwidth(p); float a=ln(f.x+f.y-.5,.025,fw.x*1.5); a=max(a,ln(max(f.x,f.y)-.34,.02,fw.x)); return a; } // stars
  vec2 q=p/5., c=floor(q), o=h22(c); vec2 f=fract(q)-.5-(o-.5)*.5; float an=o.x*TAU; f=mat2(cos(an),sin(an),-sin(an),cos(an))*f; float s=h21(c+3.); float fw=fwidth(q.x); return s<.4?ln(f.y-.07*sin(f.x*30.),.028,fw)*step(abs(f.x),.3):s<.7?1.-smoothstep(.1,.1+fw,length(f)):ln(f.y,.05,fw)*step(abs(f.x),.2); } // squiggles
vec3 floorOf(vec3 c, vec3 d, vec4 q){ if(d.y>-.03||q.w<0.) return c; float t=(uCam.y-uBaseY+22.)/-d.y; vec2 p=uCam.xz+d.xz*t; float a=sea(p,q.w)*exp(-t*.0105)*smoothstep(-.03,-.12,d.y); return mix(c,q.rgb,a*.34); }
void main(){ vec3 d=normalize(vD); vec3 a=painted(uPanoA,grad(d,uTopA,uMidA,uLowA,uAbyssA),d,uRotA); a=floorOf(a,d,uSeaA); vec3 c=a;
  if(uWipe.w>0.){ vec3 b=painted(uPanoB,grad(d,uTopB,uMidB,uLowB,uAbyssB),d,uRotB); b=floorOf(b,d,uSeaB); float ang=acos(clamp(dot(d,uWipe.xyz),-1.,1.)); float n=vnoise(d.xy*7.+d.z*5.)*.35+vnoise(d.xy*26.+d.z*19.)*.1; float e=1.75*smoothstep(.04,.72,uWipe.w)+3.*smoothstep(.62,1.,uWipe.w)-.3-n-ang; float k=smoothstep(0.,.05,e); c=mix(a,b,k); c+=uSunCol*.35*smoothstep(.16,.0,abs(e))*step(uWipe.w,.98); }
  float g=max(dot(d,uSun),0.); c+=uSunCol*(pow(g,6.)*.05+pow(g,60.)*.12); 
  o=vec4(c,1.); }`;

const ROT = `
vec3 rotA(vec3 v, vec3 k, float a){ float c=cos(a), s=sin(a); return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c); }
vec3 qrot(vec4 q, vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
`;
// ------------------------------------------------------------ plates
export const PLATE_VS = HEAD + ROT + `
uniform mat4 uVP; in vec3 position, normal; in vec4 aShard; in vec2 aEdge;
in vec4 iPos, iRot, iMisc, iState, iImp;
out vec3 vP, vN, vL; out vec2 vE; flat out vec4 vMisc, vState, vImp; out float vTop;
void main(){
  vec3 p=position, n=normal; vec3 c=vec3(aShard.x,0.,aShard.y); float id=aShard.z, id2=fract(id*7.31+iImp.w), depth=iRot.w;
  if(iMisc.z>0.){ float a=atan(p.z,p.x); float q=pow(pow(abs(cos(a)),7.)+pow(abs(sin(a)),7.),-1./7.); float k=mix(1.,q,iMisc.z*.86); p.xz*=k; }
  vL=p; vTop=normal.y;
  p.y*=depth; n=normalize(vec3(n.x*depth,n.y,n.z*depth)); c.y=p.y*.0+.06*depth;
  vec3 rad=normalize(vec3(c.x+1e-4,0.,c.z));
  float hide=0.;
  if(iState.y>1.5 && id>.86) hide=1.;                 // old cracked plates miss a piece
  p.xz+=rad.xz*min(iState.y,1.)*.006*(.4+id2); p.y+=min(iState.y,1.)*.012*(id-.5);
  vec3 ax=normalize(vec3(id-.5,id2-.5,fract(id*3.7)-.5)+1e-3);
  float q=1.-iState.w; if(q>0.){ float a=q*q*(3.+5.*id); p=c+rotA(p-c,ax,a); n=rotA(n,ax,a); p+=rad*q*q*(2.+2.4*id2)+vec3(0.,(id-.35)*q*q*5.,0.); }
  float t=iState.x-id2*.06; if(t>0.){ float a=t*(2.5+7.*id); p=c+rotA(p-c,ax,a); n=rotA(n,ax,a); p+=(rad*(.5+1.3*id)+vec3(iImp.x,0.,iImp.y)*-.3)*t+vec3(0.,(.6+2.4*id2)*t-7.5*t*t,0.); }
  p*=iPos.w;
  float cs=cos(iRot.x), sn=sin(iRot.x); p.xz=mat2(cs,sn,-sn,cs)*p.xz; n.xz=mat2(cs,sn,-sn,cs)*n.xz;
  p=rotA(p,vec3(1,0,0),iRot.y); n=rotA(n,vec3(1,0,0),iRot.y); p=rotA(p,vec3(0,0,1),iRot.z); n=rotA(n,vec3(0,0,1),iRot.z);
  p+=iPos.xyz; vP=p; vN=n; vE=aEdge; vMisc=iMisc; vState=iState; vImp=iImp;
  gl_Position=hide>.5?vec4(2.,2.,2.,1.):uVP*vec4(p,1.);
}`;
export const PLATE_FS = () => COMMON + CUT + `
in vec3 vP, vN, vL; in vec2 vE; flat in vec4 vMisc, vState, vImp; in float vTop; out vec4 o;
uniform sampler2DArray uTex; uniform vec4 uMat[4]; uniform vec4 uPlate[4]; uniform vec4 uClay[4]; uniform vec4 uSpot; uniform vec4 uRing; uniform vec2 uSites[14];
float seam(vec2 p){ // how far to the nearest edge between two pieces; the same cells as in geo.js
  float r=length(p), a=atan(p.y,p.x); vec2 q=p+.05*vec2(sin(a*9.+r*11.),cos(a*7.-r*13.)); float d1=9.; vec2 s1=vec2(0.); for(int i=0;i<14;i++){ float d=dot(q-uSites[i],q-uSites[i]); if(d<d1){ d1=d; s1=uSites[i]; } }
  float m=9.; for(int i=0;i<14;i++){ vec2 e=uSites[i]-s1; float l=dot(e,e); if(l>1e-4) m=min(m,dot(.5*(s1+uSites[i])-q,e)/sqrt(l)); } return m; }
void main(){
  if(vMisc.w!=0.&&cut(vL,vMisc.w)<0.) discard;
  sink(vP); int s=int(vMisc.y+.5); vec4 m=uMat[s]; vec3 V=normalize(uCam-vP), N=normalize(vN); if(!gl_FrontFacing) N=-N;
  vec2 uv=vL.xz*.5*.97+.5; vec4 t=texture(uTex,vec3(uv,vMisc.x)); t=mix(vec4(uPlate[s].rgb,1.),t,uPlate[s].w);
  float top=smoothstep(-.1,.2,vTop); vec3 alb=mix(uPlate[s].rgb,t.rgb,top); float gold=(1.-t.a)*top, rough=m.x, coat=m.y, ao=1.;
  float r=length(vL.xz); ao*=mix(.55,1.,top); ao*=mix(1.,.82,smoothstep(.1,.0,abs(r-.62))*top*.6);
  alb*=mix(1.,.93,smoothstep(.12,0.,abs(r-.64))*top);                      // glaze pools at the bend
  alb=mix(alb,uClay[s].rgb,smoothstep(.02,0.,abs(r-.995))*.35*top);         // and runs thin at the lip
  if(m.z>0.){ float c=crackle(vL.xz*9.+vImp.w*30.); float l=1.-smoothstep(.0,.045,c); alb*=1.-l*m.z*.42; }
  N=normalize(N+(vec3(vnoise(vL.xz*5.+vImp.w*9.),0.,vnoise(vL.xz*5.+20.+vImp.w*9.))-vec3(.5,0.,.5))*.035*(1.-rough));
  // the ring of a landing runs out over the plate
  float age=vImp.z; if(age>0.&&age<.7){ float d=length(vP.xz-uRing.xz); float w=(d-age*4.2)/.16; float a=exp(-w*w)*exp(-age*5.); N=normalize(N+vec3(vP.x-uRing.x,0.,vP.z-uRing.z)/max(d,.05)*a*.5*sign(w)); gold=max(gold,min(1.,a*uRing.w*1.2)); }
  float crack=min(vState.y,1.); if(crack>0.){ float sm=seam(vL.xz), lw=fwidth(length(vL.xz))*1.1; float l=1.-smoothstep(.5,1.,sm/max((vState.z>0.?.017:.011)*crack,lw)); if(vState.z>.0) gold=max(gold,l*vState.z); else alb*=1.-.8*l; coat*=1.-l*.6; }
  if(vState.y>1.5){ float g=dot(alb,vec3(.33)); alb=mix(alb,vec3(g)*vec3(.72,.66,.6),.72)*.62; rough=.6; coat*=.35; gold*=.2; float c=crackle(vL.xz*3.2+vImp.w*17.); alb*=.25+.75*smoothstep(.0,.07,c); }
  if(vState.z>1.5) gold=max(gold,.92*top*smoothstep(.1,.3,abs(fract(r*4.)-.5)*2.));
  float wall=vE.y; if(vMisc.w!=0.&&!gl_FrontFacing) wall=1.; if(wall>.5){ alb=uClay[s].rgb; rough=.9; coat=.1; gold=0.; if(vState.z>0.) gold=.8; }
  if(uSpot.w>0.&&abs(vP.y-uSpot.y)<.7&&top>.5){ float d=length(vP.xz-uSpot.xz); alb*=1.-uSpot.w*.62*smoothstep(.40,.27,d); alb=mix(alb,uMarbleCol*1.3+.12,uSpot.w*smoothstep(.25,.12,d)); }
  vec3 em=vec3(0.); float gl=uClay[s].w; if(gl>0.&&uPlate[s].w>0.){ if(m.w>.5) em=vec3(1.,.78,.5)*alb*gl*(.35+.3*smoothstep(1.,.2,r))*(top*.6+.4); else { float l=dot(t.rgb,vec3(.5,.4,.1)); em=t.rgb*t.rgb*smoothstep(.32,.8,l)*gl*1.1*top+vec3(1.,.25,.04)*(1.-top)*.35; } }
  o=vec4(fog(glaze(vP,N,V,alb,rough,coat,gold,ao,m.w,em),vP),1.);
}`;
// ------------------------------------------------------------ models, beads, shards, shelves
export const MODEL_VS = HEAD + ROT + `
uniform mat4 uVP; uniform vec2 uDim; in vec3 position, normal; in vec4 aPaint; in vec4 iPos, iQuat, iMisc;
out vec3 vP,vN,vL; out vec4 vPaint; flat out vec4 vMisc;
void main(){ vec3 p=qrot(iQuat,position*iPos.w)+iPos.xyz; vP=p; vN=qrot(iQuat,normal); vL=position; vPaint=aPaint; vMisc=iMisc; gl_Position=uVP*vec4(p,1.); }`;
export const MODEL_FS = COMMON + `
in vec3 vP,vN,vL; in vec4 vPaint; flat in vec4 vMisc; out vec4 o; uniform vec2 uDim;
uniform sampler2DArray uTex; uniform vec4 uMat[4]; uniform vec4 uBody[4]; uniform vec4 uPlate[4]; uniform vec4 uClay[4]; uniform vec4 uAcc[4];
void main(){
  sink(vP); int s=int(vMisc.y+.5); vec4 m=uMat[s]; vec3 V=normalize(uCam-vP), N=normalize(vN); if(!gl_FrontFacing) N=-N;
  float a=atan(vL.x,vL.z)/TAU, b=fract(a); float u=fwidth(a)<fwidth(b)+1e-4?a:b; vec2 uv=vec2(a,vL.y/uDim.x); vec2 gx=vec2(dFdx(u),dFdx(uv.y)), gy=vec2(dFdy(u),dFdy(uv.y));
  vec3 base=uBody[s].rgb; float gold=0.; float kind=vMisc.z; // 0 painted pot, 1 plain body, 2 plain plate colour, 3 gold, 4 raw clay
  if(kind<.5){ vec4 t=textureGrad(uTex,vec3(uv,vMisc.x),gx,gy); t=mix(vec4(base,1.),t,uBody[s].w); base=t.rgb; gold=1.-t.a; } else if(kind>3.5) base=uClay[s].rgb; else if(kind>2.5) gold=1.; else if(kind>1.5) base=uPlate[s].rgb;
  vec3 alb=base; float w=.5; alb=mix(alb,uAcc[s].rgb,smoothstep(.42,.58,vPaint.y)); float ink=smoothstep(.42,.58,vPaint.w); gold=max(gold*(1.-ink),smoothstep(.42,.58,vPaint.z)); alb=mix(alb,vec3(.035,.03,.04),ink);
  if(m.z>0.&&kind<2.5){ float c=crackle(vec2(a*18.*uDim.y*3.,vL.y*9.)); alb*=1.-(1.-smoothstep(0.,.05,c))*m.z*.35; }
  float ao=vPaint.x*vPaint.x; N=normalize(N+(vec3(vnoise(vL.xy*6.),vnoise(vL.yz*6.+7.),vnoise(vL.zx*6.+3.))-.5)*.05*(1.-m.x));
  vec3 em=vec3(0.); float gl=uClay[s].w; if(gl>0.&&uPlate[s].w>0.&&kind<2.5){ if(m.w>.5) em=vec3(1.,.8,.55)*alb*gl*.4*ao; else em=alb*alb*smoothstep(.3,.7,dot(alb,vec3(.5,.4,.1)))*gl*1.1+vec3(1.,.22,.03)*smoothstep(.4,.0,uv.y)*.5*gl; }
  o=vec4(fog(glaze(vP,N,V,alb,kind>3.5?.85:m.x,kind>3.5?.15:m.y,gold,ao,m.w,em),vP),1.); }`;
// ------------------------------------------------------------ poles
export const POLE_VS = HEAD + `
uniform mat4 uVP; in vec3 position, normal; in vec4 iPos, iLean; out vec3 vP,vN,vL; flat out vec2 vS;
void main(){ float h=clamp(1.+position.y/30.,0.,1.); vec3 p=position; p.xz*=iPos.w; p.xz+=iLean.xy*h*h; vP=p+iPos.xyz; vN=normal; vL=position; vS=iLean.zw; gl_Position=uVP*vec4(vP,1.); }`;
export const POLE_FS = COMMON + `
in vec3 vP,vN,vL; flat in vec2 vS; out vec4 o; uniform vec4 uMat[4]; uniform vec4 uPole[4]; uniform vec4 uAcc[4];
void main(){ sink(vP); int s=int(vS.x+.5); vec4 m=uMat[s]; vec3 alb=uPole[s].rgb; float b=smoothstep(.06,.04,abs(vL.y+.62))+smoothstep(.06,.04,abs(vL.y+.95)); alb=mix(alb,uAcc[s].rgb,min(b,1.)*.85); o=vec4(fog(glaze(vP,normalize(vN),normalize(uCam-vP),alb,m.x,m.y,vS.y,smoothstep(.0,.5,-vL.y)*.6+.4,m.w,vec3(0.)),vP),1.); }`;
// half a plate: the break runs through the middle, where the rules say it does
const CUT = `float cut(vec3 l, float side){ float z=l.z*6.+side*3.; float f=floor(z), k=fract(z); float a=fract(sin(f*12.99)*43758.5), b=fract(sin((f+1.)*12.99)*43758.5); return l.x*side+.07*(mix(a,b,k)-.5); }`;
export const PLATE_DEPTH_FS = `precision highp float; in vec3 vL; flat in vec4 vMisc; out vec4 o; ${CUT} void main(){ if(vMisc.w!=0.&&cut(vL,vMisc.w)<0.) discard; o=vec4(1.); }`;
export const DEPTH_FS = `precision highp float; out vec4 o; void main(){ o=vec4(1.); }`;
// ------------------------------------------------------------ the marble: traced glass with a twisted ribbon inside
export const MARBLE_VS = HEAD + `uniform mat4 uVP; in vec3 position; out vec3 vP; uniform float uGrow; void main(){ vP=uMarble.xyz+position*uMarble.w*uGrow; gl_Position=uVP*vec4(vP,1.); }`;
export const MARBLE_FS = COMMON + `
in vec3 vP; out vec4 o; uniform mat3 uSpin; uniform vec3 uCoreA,uCoreB; uniform vec4 uUnder; uniform float uUnderLayer; uniform mat2 uUnderRot; uniform sampler2DArray uTex; uniform float uGilt; uniform vec4 uPlate[4]; uniform float uUnderSlot;
vec3 below(vec3 p, vec3 d){ vec3 c=skyCol(d)+windows(d,.05)*.6; if(d.y<-.02&&uUnder.w>0.){ float t=(uUnder.y-p.y)/d.y; if(t>0.){ vec2 q=(p+d*t).xz-uUnder.xz; float r=length(q)/uUnder.w; if(r<1.){ q=uUnderRot*q; vec4 x=textureLod(uTex,vec3(q/uUnder.w*.485+.5,uUnderLayer),2.); vec3 pc=mix(uPlate[int(uUnderSlot)].rgb,x.rgb,uPlate[int(uUnderSlot)].w); c=mix(pc*(uSunCol*.5+.35*uMid),c,smoothstep(.96,1.,r)); } } } return c; }
void main(){
  vec3 V=normalize(uCam-vP), N=normalize(vP-uMarble.xyz); float nv=max(dot(N,V),0.); vec3 I=-V; vec3 T=refract(I,N,1./1.5);
  vec3 p0=N, e=T; float L=-2.*dot(p0,e); // through the unit ball
  float dens=0.; vec3 acc=vec3(0.); float tr=1.; float jit=h21(gl_FragCoord.xy);
  const int n=STEPS; for(int i=0;i<n;i++){ vec3 q=uSpin*(p0+e*L*(float(i)+jit)/float(n)); float r=length(q.xz); float env1=smoothstep(.9,.62,abs(q.y)); float a=atan(q.z,q.x)+q.y*2.1; float k=cos(a*2.); float w=.78*sqrt(max(0.,1.-q.y*q.y))*env1;
    float sheet=smoothstep(.12,.02,abs(k)*r)*smoothstep(w,w-.12,r); float side=sin(a*2.); vec3 col=side>0.?uCoreA:uCoreB; col=mix(col,vec3(.95),.5*smoothstep(.06,.0,abs(r-w*.8)-.01)*step(0.,side)); float core=smoothstep(.15,.08,r)*env1;
    float d=sheet*10.+core*14.; float al=1.-exp(-d*L/float(n)); vec3 wn=normalize(uMarble.xyz+N-uMarble.xyz+vec3(0.,.4,0.)); col=mix(col,uCoreB,core*.6); acc+=tr*al*col*(uSunCol*.27*(.6+.4*q.y)+(.2+uMid*.22)*uAmb); tr*=1.-al; }
  vec3 p1=normalize(p0+e*L); vec3 X=refract(e,-p1,1.5); if(dot(X,X)<.01) X=reflect(e,-p1);
  vec3 back=below(uMarble.xyz+p1*uMarble.w,X); back*=mix(vec3(.86,.96,.97),vec3(1.),nv); // a breath of green in the glass
  float edge=pow(1.-nv,2.2); back*=mix(vec3(1.),uCoreA*.35+.04,.8*edge);
  vec3 c=acc+back*tr; vec3 R=reflect(I,N); float F=.04+.96*pow(1.-nv,5.); c=mix(c,skyCol(R),F*.85)+windows(R,.0)*(.10+F)*1.1; // glass
  vec3 cau=uSunCol*pow(max(0.,dot(-N,uSun)),6.)*.8; c+=cau*tr;
  c=mix(c,GOLD*(env(R,.1)*.9+.1),uGilt*smoothstep(.25,.95,1.-nv)*.75);
  o=vec4(c,1.); }`;
// ------------------------------------------------------------ billboards: steam, glitter, dust, petals
export const PUFF_VS = HEAD + `uniform mat4 uVP; uniform vec3 uCamR,uCamU; in vec2 position; in vec4 iPos,iCol,iShape; out vec2 vQ; out vec4 vC; flat out float vK; out vec3 vP;
void main(){ float c=cos(iShape.x), s=sin(iShape.x); vec2 q=mat2(c,s,-s,c)*(position*vec2(1.,iShape.y)); vP=iPos.xyz+(uCamR*q.x+uCamU*q.y)*iPos.w; vQ=position; vC=iCol; vK=iShape.z; gl_Position=uVP*vec4(vP,1.); }`;
export const PUFF_FS = COMMON + `in vec2 vQ; in vec4 vC; flat in float vK; in vec3 vP; out vec4 o;
void main(){ float r=length(vQ); float a; vec3 c=vC.rgb;
  if(vK<.5){ a=smoothstep(1.,.0,r); a*=a; } // steam
  else if(vK<1.5){ float s=max(0.,1.-abs(vQ.x)*abs(vQ.y)*26.)*max(0.,1.-r); a=clamp(s*1.6+smoothstep(.35,.05,r),0.,1.); c*=2.2; } // glint
  else if(vK<2.5){ float w=.5*(1.-vQ.y*vQ.y)*(1.+.3*vQ.y); a=smoothstep(w,w-.12,abs(vQ.x)); c*=.8+.3*vQ.x; } // petal or leaf
  else if(vK<3.5){ a=step(max(abs(vQ.x),abs(vQ.y)),.7); } // confetti
  else { a=smoothstep(1.,.5,r)*.8; } // dust
  a*=vC.a; if(a<.004) discard; o=vec4(c*a,a*(vK>.5&&vK<1.5?.15:1.)); }`;

// ------------------------------------------------------------ after the picture
export const QUAD_VS = `in vec2 position; out vec2 vU; void main(){ vU=position*.5+.5; gl_Position=vec4(position,0.,1.); }`;
export const DOF_FS = `precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uT,uD; uniform vec2 uPx; uniform vec3 uLens; uniform vec2 uNF;
float lin(float z){ return uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); } float coc(vec2 u){ float d=lin(textureLod(uD,u,0.).r); float c=(d-uLens.x)/d; if(d>150.) return .22; return clamp(c>0.?max(0.,c-.34)*uLens.y:min(0.,c+.22)*uLens.z,-1.,1.); }
void main(){ float c0=coc(vU), m=abs(c0); vec3 acc=textureLod(uT,vU,0.).rgb; float w=1.; float R=11.; float near=max(0.,-c0);
  for(int i=0;i<32;i++){ float r=sqrt((float(i)+.5)/32.), a=float(i)*2.39996; vec2 u=vU+vec2(cos(a),sin(a))*r*R*uPx; float c=coc(u); float k=smoothstep(r-.2,r+.05,c<0.?-c:min(c,max(m,.0)+.02)); near=max(near,c<0.?-c*k:0.); acc+=min(textureLod(uT,u,0.).rgb,vec3(6.))*k; w+=k; } o=vec4(acc/w,max(m,near)); }`;
export const DOWN_FS = `precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst;
void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; vec3 s=textureLod(uT,vU+d*uPx,0.).rgb; if(uFirst>.5){ float l=max(s.r,max(s.g,s.b)); s=min(s,vec3(9.))*smoothstep(1.35,3.4,l); } c+=s; } o=vec4(c*.25,1.); }`;
export const UP_FS = `precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uT; uniform vec2 uPx; uniform float uK;
void main(){ vec3 c=textureLod(uT,vU,0.).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)*2.-1.; c+=textureLod(uT,vU+d*uPx,0.).rgb*2.; } for(int i=0;i<4;i++){ vec2 d=i<2?vec2(i*2-1,0.):vec2(0.,i*2-5); c+=textureLod(uT,vU+d*uPx*1.4,0.).rgb*1.; } o=vec4(c/16.*uK,1.); }`;
export const FINAL_FS = `precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uT,uB,uG; uniform float uBloom,uTime,uDof,uDim,uFlash; uniform vec2 uRes; uniform vec3 uTint;
vec3 neutral(vec3 c){ float sc=.8-.04, des=.15; float x=min(c.r,min(c.g,c.b)); float off=x<.08?x-6.25*x*x:.04; c-=off; float p=max(c.r,max(c.g,c.b)); if(p<sc) return c; float d=1.-sc; float np=1.-d*d/(p+d-sc); c*=np/p; float g=1.-1./(des*(p-np)+1.); return mix(c,vec3(np),g); }
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec3 c=texture(uT,vU).rgb; if(uDof>.5){ vec4 b=texture(uB,vU); c=mix(c,b.rgb,smoothstep(.04,.3,b.a)); } c+=texture(uG,vU).rgb*uBloom; 
  vec2 q=vU-.5; q.x*=min(1.4,uRes.x/uRes.y)*.8; float v=dot(q,q); c*=1.-v*.34; c=mix(c,c*uTint,uDim); c*=1.-uDim*.25; c+=uFlash*uTint*.16; c=max(c,0.); { float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l),c,1.14); c=max(c,0.); c*=mix(.86,1.04,smoothstep(.0,.55,l)); } c=neutral(c*1.02); c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); c+=(h(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.014; o=vec4(c,1.); }`;

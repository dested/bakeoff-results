// Small implementation of the solver for software rendering and offline tests.
using uint = unsigned;
constexpr int N=50000;
struct V {
  float x,y;
  inline V operator+(V b)const{return{x+b.x,y+b.y};}
  inline V operator-(V b)const{return{x-b.x,y-b.y};}
  inline V operator*(float s)const{return{x*s,y*s};}
};
struct Particle{V x,v;};
struct Cell{float m;V momentum;};
struct Face{V vel,dv;};
Particle part[500000];
unsigned char fromTap[500000];
int capacity;
Cell c[N];
Face f[N];
uint openCell[N];
float p[N],rhs[N],coeff[N];
int idx[N],n[2],count,drained,w,h;
uint state;
inline float rand1(){
  state=state*1664525u+1013904223u;
  return float(state>>8)*(1.f/16777216);
}
inline float min1(float a,float b){return a<b?a:b;}
inline float max1(float a,float b){return a>b?a:b;}
inline float dot(V a,V b){return a.x*b.x+a.y*b.y;}
inline V clampLength(V a,float r){return dot(a,a)>r*r?a*(r/__builtin_sqrtf(dot(a,a))):a;}
constexpr int B=2;
int fine[N*B*B];
int fineCoord(V t){return int(t.y*B)*w*B+int(t.x*B);}
inline float excess(int a,int b,int ppc){
   const int j=b/(w*B)/B*w+b%(w*B)/B;
   float m=(openCell[j]?fine[b]:fine[a])*(float(B*B)/ppc);
   return max1(0,m-.59f);
}
V relax(V pos,int ppc){
   int a=fineCoord(pos);
   V t=pos*B-V{.5f,.5f};
   int b=int(t.y)*w*B+int(t.x);
   float f=t.x-int(t.x),g=t.y-int(t.y);
   float l=excess(a,b,ppc),r=excess(a,b+1,ppc),d=excess(a,b+w*B,ppc),e=excess(a,b+w*B+1,ppc);
   return clampLength(V{(l-r)*(1-g)+(d-e)*g,(l-d)*(1-f)+(r-e)*f}*.054f,.17f);
}
const float g=.018f;
extern "C" {
uint* cells(){return openCell;}
Particle* particles(){return part;}
int outflow(){return drained;}
void init(int W,int H,int cap=490000){
  capacity=cap;
  w=W; h=H; count=drained=0; state=123;int k=0;
  for(int a=0;a<2;++a){
    for(int i=0;i<w*h;++i){
      p[i]=0;c[i]={};f[i]={};
      if(openCell[i]&&((i+i/w*(w+1))&1)==a){
        idx[k++]=i;
        coeff[i]=1.f/(openCell[i-1]+openCell[i+1]+openCell[i-w]+(i>=w*(h-1)||openCell[i+w]));
      }
    }
    n[a]=k;
  }
}
inline void deposit(int i,float a,V v){
  c[i].m+=a; c[i].momentum=c[i].momentum+v*a;
}
inline void transfer(Particle b,float mass){
  V t=b.x;
  const int x=int(t.x-.5f),y=int(t.y-.5f),i=x+y*w;
  t=t-V{x+.5f,y+.5f};
  int home=int(b.x.x)+int(b.x.y)*w;
  deposit(openCell[i]?i:home,(1-t.x)*(1-t.y)*mass,b.v);
  deposit(openCell[i+1]?i+1:home,t.x*(1-t.y)*mass,b.v);
  deposit(openCell[i+w]?i+w:home,(1-t.x)*t.y*mass,b.v);
  deposit(openCell[i+w+1]?i+w+1:home,t.x*t.y*mass,b.v);
}
inline V face(int i,int k){
  // interpolate velocity onto the face i -> k
  return (c[i].momentum+c[k].momentum)*(1/max1(.001f,c[i].m+c[k].m));
}
int advance(int ppc,float rate,float clickX,float clickY,int emit){
  if(count<capacity) {
    for(int j=0;count<capacity && j<int(ppc*rate+.5f);j++){
      float u=rand1()-.5f;float v=rand1();
      fromTap[count]=1;
      part[count++]={{w*.5f+u*5.2f,2.05f+v*.8f},{(rand1()-.5f)*.06f,.54f+rand1()*.06f}};
    }
    for(int j=0;count<capacity && j<emit;j++){
      fromTap[count]=0;
      V d={(rand1()-.5f)*3.8f,(rand1()-.5f)*3.8f},x={clickX+d.x,clickY+d.y};
      if(dot(d,d)<3.61f && x.x>1&&x.x<w-1&&x.y>1&&x.y<h-1&&openCell[int(x.x)+int(x.y)*w])part[count++]={x,d*.25f};
    }
  }
  for(int a=0;a<n[1];++a)c[idx[a]]={};
  for(int i=0;i<B*B*w*h;i++)fine[i]=0;
  for(int i=0;i<count;++i){
    fine[fineCoord(part[i].x)]++;
    part[i].v.y+=g;
    transfer(part[i],1.f/ppc);
  }
  for(int a=0;a<n[1];++a){
    int i=idx[a];
    float u=face(i,i+1).x,v=face(i,i+w).y;
    f[i].vel={u*openCell[i+1],v*(i>=w*(h-1)||openCell[i+w])};
    f[i].dv={u,v};
    if(!openCell[i-1])f[i-1].dv.x=face(i,i-1).x;
    if(!openCell[i-w])f[i-w].dv.y=face(i,i-w).y;
  }
  for(int a=0;a<n[1];++a){
    int i=idx[a];
    float div=f[i].vel.x-f[i-1].vel.x+f[i].vel.y-f[i-w].vel.y;
    rhs[i]=.20f*(c[i].m-1)-div;
    p[i]*=.995f;
  }
  for(int it=0;it<26;it++){
    for(int a=0;a<n[1];++a){
      int i=idx[a];
      float q=(rhs[i]+p[i-1]+p[i+1]+p[i-w]+p[i+w])*coeff[i];
      p[i]=max1(0,p[i]+1.75f*(q-p[i]));
    }
  }
  for(int a=0;a<n[1];++a){
    int i=idx[a];
    if(openCell[i+1])f[i].vel.x+=p[i]-p[i+1];
    if(i>=w*(h-1)||openCell[i+w])f[i].vel.y+=p[i]-p[i+w];
    f[i].dv=f[i].vel-f[i].dv;
    if(!openCell[i-1])f[i-1].dv.x=-f[i-1].dv.x;
    if(!openCell[i-w])f[i-w].dv.y=-f[i-w].dv.y;
  }
  for(int j=0;j<count;j++){
    Particle &b=part[j];
    int x=int(b.x.x),y=int(b.x.y),i=x+y*w;
    float u=b.x.x-x,v=b.x.y-y;
    // Bilinear interpolation on each staggered lattice
    int ix=i+(v<.5f?-w:w),iy=i+(u<.5f?-1:1);
    float sx=openCell[ix]?__builtin_fabsf(v-.5f):0.f,sy=openCell[iy]?__builtin_fabsf(u-.5f):0.f;
    #define interp(a) V{(f[i].a.x*u+f[i-1].a.x*(1-u))*(1-sx)+(f[ix].a.x*u+f[ix-1].a.x*(1-u))*sx, \
        (f[i].a.y*v+f[i-w].a.y*(1-v))*(1-sy)+(f[iy].a.y*v+f[iy-w].a.y*(1-v))*sy}
    V pic=interp(vel),flip=b.v+interp(dv);
    b.v=clampLength((flip*.94f+pic*.06f)*.996f,1.4f);
    V d=clampLength(b.v*.45f+pic*.55f+relax(b.x,ppc),.99f);
    if(openCell[y*w+int(b.x.x+d.x)])b.x.x+=d.x;
    else {b.x.x=x+(d.x>0?.998f:.002f); b.v.x*=-.25f;}
    if(b.x.y+d.y>=h){drained+=fromTap[j];b=part[--count];fromTap[j]=fromTap[count];--j;continue;}
    if(openCell[int(b.x.x)+int(b.x.y+d.y)*w])b.x.y+=d.y;
    else {b.x.y=y+(d.y>0?.998f:.002f); b.v.y*=-.25f;}
  }
  return count;
}
}

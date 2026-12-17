// Optional, offline propagation of the starting colony. The binary ships
// with the site so there is no growth delay before the first frame.
// The incubator uses stronger separation and longer sensors. Live cultures
// adapt to their neighbours more aggressively (see sim.js).
#include <cstdint>
#include <cmath>
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <vector>
using namespace std;
struct Particle { float x,y,heading,gene; };
struct Traits { float speed,range,spread,turn; };
const Traits traits[3] = {
  {1.31f,7.6f,.39f,.28f}, {1.f,5.3f,.78f,.56f}, {1.82f,13.f,.315f,.238f}
};
const float taste[3][3] = {{1,-1.65f,-.85f}, {-.63f,1,-1.6f}, {-1.35f,-.25f,1}};
const float diffusion=.058f, persistence=.936f;
using U = uint32_t;
U hash32(U n) {
  n = (n ^ (n >> 16u)) * 0x7feb352du;
  n = (n ^ (n >> 15u)) * 0x846ca68bu;
  return n ^ (n >> 16u);
}
U seed=78;
float rnd(){ return ((seed=seed*1664525u+1013904223u)>>8)*0x1p-24f; }

int main(int argc,char**argv){
  if(argc!=2) return 1;
  const int W=2304,H=1296,N=W*H,n=1769472;

  // Scatter the three species in diffuse, randomly placed inoculations.
  vector<Particle> agents(n);
  float colonies[3][4][3];
  for(auto &row:colonies)for(auto &c:row){ c[0]=rnd();c[1]=rnd();c[2]=.04+.14*rnd(); }
  for(int i=0;i<n;++i){
    int s=(i>>7)%3;
    float r0=rnd();
    auto &c=colonies[s][int(r0*r0*4)];
    float a=rnd()*6.2831853f, length=sqrtf(-2*logf(1-rnd()))*c[2]*H;
    agents[i]={fmodf(c[0]*W+length*cosf(a)+W,W),fmodf(c[1]*H+length*sinf(a)+H,H),rnd()*6.2831853f,s+rnd()*.99999f};
  }
  vector<float> field(N*3),sense(N*3),scratch(N*3);
  vector<int> fresh(N*3);
  const float crowd=.055f, adjust=5.3f, rebound=1.52f, recov=.0165f;
  vector<float> spent(N),tmp(N);
  const float jitter=.115f, variation=1.15f;
  const float dx=diffusion*.5f, mx=1.f-diffusion, strength=(1-persistence)*N/n;
  for(int tick=0;tick<142;tick++){
    // Diffuse and decay the three attractants on a torus.
    #pragma omp parallel for schedule(static)
    for(int k=0;k<3*H;k++){
      const int y=k%H;
      auto a=field.data()+k*W;
      auto f=fresh.data()+k*W;
      auto dest=scratch.data()+k*W;
      auto top=a+(y==0?H-1:-1)*W;
      auto bot=a+(y==H-1?1-H:1)*W;
      for(int x=0;x<W;x++){
        int l=x==0?W-1:x-1,r=x==W-1?0:x+1;
        dest[x]=persistence*(a[x]*(mx*mx)+(top[x]+bot[x]+a[l]+a[r])*(dx*mx)+(top[l]+top[r]+bot[l]+bot[r])*(dx*dx))+strength*f[x];
        f[x]=0;
      }
    }
    field.swap(scratch);

    // Delayed inhibition in heavily visited areas. Prepare one plane
    // per species for fast interpolation by the three sensors.
    #pragma omp parallel for schedule(static)
    for(int i=0;i<N;i++){
      int l=i%W?i-1:i+W-1,r=i%W==W-1?i+1-W:i+1;
      int u=i>=W?i-W:i+N-W,d=i+W>=N?i+W-N:i+W;
      tmp[i]=(.36f*spent[i]+.16f*(spent[l]+spent[r]+spent[u]+spent[d]))*(1-recov)+recov*(field[i]+field[i+N]+field[i+N*2]);
      float a=field[i],b=field[i+N],c=field[i+2*N];
      for(int s=0;s<3;s++){
        const auto m=taste[s];
        float v=field[i+N*s];
        sense[i+N*s]=m[0]*a+m[1]*b+m[2]*c-crowd*v*v-rebound*spent[i];
      }
    }
    spent.swap(tmp);

    // One walker per iteration. The only shared writes are hit counts.
    #pragma omp parallel for schedule(static)
    for(int i=0;i<n;++i){
      auto &p=agents[i];
      int s=int(p.gene);
      float g=p.gene-s-.5f;
      auto layer=sense.data()+N*s;
      float local=field[N*s+int(p.y)*W+int(p.x)];
      auto read=[&](float x,float y){
        x-=.5f;y-=.5f;
        if(x<0)x+=W;
        if(y<0)y+=H;
        if(x>=W)x-=W;
        if(y>=H)y-=H;
        int ix=x,iy=y,jx=ix==W-1?0:ix+1,jy=iy==H-1?0:iy+1;
        x-=ix;y-=iy;
        return (1-y)*((1-x)*layer[iy*W+ix]+x*layer[iy*W+jx])+y*((1-x)*layer[jy*W+ix]+x*layer[jy*W+jx]);
      };
      U r=hash32(i+tick*747796405u);
      float u=(r&65535)/65536.f-.5f,v=(r>>16)/65536.f-.5f;
      Traits t=traits[s];
      float range=t.range*(1+variation*g+.16f*u)*(1+adjust/(local+.7f));
      float x=cosf(p.heading)*range,y=sinf(p.heading)*range;
      float ca=cosf(t.spread),sa=sinf(t.spread);
      float m=read(p.x+x,p.y+y);
      float l=read(p.x+x*ca-y*sa,p.y+y*ca+x*sa);
      float h=read(p.x+x*ca+y*sa,p.y+y*ca-x*sa);
      float turn=0;
      if(m<l||m<h){
        turn=l>h?1:-1;
        if(m<min(l,h))turn=u>0?1:-1;
      }
      p.heading+=turn*t.turn*(1-.4f*g)+jitter*v;
      float speed=t.speed*(1+.42f*g);
      p.x+=speed*cosf(p.heading);
      p.y+=speed*sinf(p.heading);
      if(p.x<0)p.x+=W;
      if(p.y<0)p.y+=H;
      if(p.x>=W)p.x-=W;
      if(p.y>=H)p.y-=H;
      int pixel=int(p.x)+W*int(p.y)+N*s;
      #pragma omp atomic update
      fresh[pixel]++;
    }
  }

  // Save normalized positions, heading and phenotype, then four planes
  // of square-root-encoded chemical densities. See culture.js.
  FILE *file=fopen(argv[1],"wb");
  if(!file) return 1;
  auto put=[&](float a){
    uint16_t v=roundf(clamp(a,0.f,1.f)*65535);
    fputc(v&255,file);
    fputc(v>>8,file);
  };
  for(auto p:agents){
    put(p.x/W);
    put(p.y/H);
    float f=p.heading*(1.f/6.283185307f);
    fputc(int((f-floor(f))*256.f)&255,file);
    fputc(int((p.gene-int(p.gene))*256.f)&255,file);
  }
  for(auto v:field) fputc(min(255.f,sqrtf(v)*30+.5f),file);
  for(auto v:spent) fputc(min(255.f,sqrtf(v)*40+.5f),file);
  return fclose(file)!=0;
}

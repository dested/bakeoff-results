// Offline procedural sky. Compile with g++ -O3 -fopenmp and pipe the PPM into a WebP encoder.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <algorithm>
#include <random>
using namespace std;
constexpr int W=3200,H=1800;
struct RGB{
 float r,g,b;
 RGB operator +(RGB c) const{return {r+c.r,g+c.g,b+c.b};}
 RGB operator *(float v) const{return {r*v,g*v,b*v};}
} sky[H][W];
mt19937 rng(997);
float randf(){return rng()/4294967296.f;}
float clampf(float x){return min(1.f,max(0.f,x));}
float mix(float a,float b,float x){return a+(b-a)*x;}
float fade(float a){return a*a*a*(a*(a*6-15)+10);}
float field[512][512];
float noise(float x,float y){
 int i=floor(x),j=floor(y);
 float u=fade(x-i),v=fade(y-j);
 i&=511;j&=511;
 return mix(mix(field[j][i],field[j][(i+1)&511],u),mix(field[(j+1)&511][i],field[(j+1)&511][(i+1)&511],u),v);
}
float fbm(float x,float y,int n,float p=.55){
 float w=1,f=0;
 for(int i=0;i<n;i++){
  f+=w*noise(x,y);
  float a=x*1.7f+y*1.19f+23.8f;
  y=y*1.7f-x*1.19f+53;
  x=a;
  w*=p;
 }
 return f;
}
float gauss(float x){return exp(-x*x);}
void spark(float x,float y,float r,RGB color,float rays){
 int s=ceil(r*(rays>0?16:5));
 for(int i=max(0,(int)y-s);i<=min(H-1,(int)y+s);i++){
  for(int j=max(0,(int)x-s);j<=min(W-1,(int)x+s);j++){
   float a=abs(j-x)/r,b=abs(i-y)/r,d2=a*a+b*b;
   float light=exp(-1.35f*d2)+.11f*exp(-.16f*d2);
   if(rays>0)light+=rays*(.06f*exp(-.015f*d2)+.55f*exp(-.22f*(a+b))*(exp(-5.f*a)+exp(-4.f*b)));
   sky[i][j]=sky[i][j]+color*light;
  }
 }
}
float density(float x,float y){
 float drift=fbm(x*2.6f+151,y*4.2f+6,7,.44f);
 float edge=fbm(x*3.f+51,y*5.f+9,8,.49f);
 float u=x+.092f*drift,v=y+.078f*edge;
 float billow=fbm(u*7,v*7,9,.57f);
 float dust=fbm(u*12+.46f*billow,v*9+.6f*billow,7,.59f);
 float smoke=fbm(x*18+.78f*edge,y*14+1.23f*billow,7,.59f);
 float val=.6f+.42f*billow+.27f*edge+.27f*dust+.15f*smoke;
 val=clampf(val*.67f);
 return val*val+.045f*smoke;
}
int main(){
 for(auto &row:field)for(auto &v:row)v=randf()*2-1;
 #pragma omp parallel for schedule(dynamic)
 for(int i=0;i<H;i++)for(int j=0;j<W;j++){
  float x=(j-W*.5f)/H,y=(i-H*.5f)/H;
  float u=x-.32*y,v=y+.48*x;
  float a=v+.11f*fbm(u*2.6+1,v*3,7,.5)+.05*sin(8*u);
  float b=v-.35f+.13f*fbm(x*4,y*4+11,8,.5);
  float band=gauss(a*4.6f)*(.12f+.88f*clampf(abs(x)*1.55f))+.26f*gauss(b*5.f);
  float haze=density(u,v*1.32f);
  float wisps=density(v+32,u-177);
  float gas=fbm(u*4+32,v*6+14,6);
  float bright=band*(.23f+1.25f*haze)*(.7f+.37f*gas);
  float dust=clampf(.66f+.62f*fbm(x*4+143,y*6+76,8,.56f));
  float vig=1-.22*clampf(x*x+1.6f*y*y);
  RGB c={3,6,15};
  float warm=clampf(.38f+.49f*sin(x*7+gas+2.3)+.32f*gas);
  RGB blue=RGB{17,61,113}*(1-warm)+RGB{79,51,147}*warm;
  c=c+RGB{12,23,47}*((.17f+.36f*wisps)*(.7f+dust));
  c=c+blue*(bright*(.4f+.7f*dust)+.085f*wisps);
  c=c+RGB{67,108,147}*(band*gauss(a*15)*max(0.f,gas+.75f)*haze*dust);
  c=c+RGB{87,41,73}*(.47f*wisps*gauss(b*4.5)*clampf(x+.25f));
  c=c*vig;
  sky[i][j]=c;
 }
 for(int i=0;i<93000;i++){
  float x=randf()*W,y=randf()*H;
  float t=randf(),l=randf();
  float v=(y-H*.5+.48*(x-W*.5))/H;
  float d=gauss(v*5);
  if(i>28500&&randf()>d*.75f)continue;
  float strength=powf(l,6);
  float r=.46f+randf()*.53f+strength*strength*.53f;
  float q=randf();
  RGB c=q<.13?RGB{1,.79,.64}:q<.54?RGB{.73,.82,1}:RGB{.52,.71,1};
  float ray=i<270&&l>.74?1:0;
  float lum=(8+strength*114)*(.45f+t);
  if(i>21000)lum*=.25f;
  if(ray){lum=120+t*90;r=1.65f+randf()*1.23f;}
  spark(x,y,r,c*lum,ray);
 }
 printf("P6\n%d %d\n255\n",W,H);
 for(auto &row:sky)for(auto c:row){
  float grain=(randf()+randf()-1)*2.5f;
  for(float v:{c.r,c.g,c.b})putchar(max(0.f,min(255.f,v+grain+.5f)));
 }
}

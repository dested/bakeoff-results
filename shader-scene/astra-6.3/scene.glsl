#version 300 es
precision highp float;
precision highp int;
out vec4 fragColor;
uniform vec2 resolution;
uniform float time;
uniform vec3 pointer; // normalized position, and how recently the pointer was used

// The Lantern Keeper
// Coordinates are in picture heights. Colour is painted in display space,
// with a little headroom for gilding and firelight.
const float TAU = 6.28318531;
const float WATER = .17;
const vec3 INK = vec3(.014,.037,.069);
const vec3 GOLD = vec3(1.,.54,.135);
const vec3 CREAM = vec3(1.,.92,.70);
// px measures a pixel in the current coordinate system. pulse is the
// longitudinal position of the wave of light. second warms the sky.
float px, t, flash, pulse, sizeKoi, second;
vec2 lamp, snout;
float tilt;

float sat(float x){ return clamp(x,0.,1.); }
// Smooth Hermite ramp. Reversed bounds give the complementary falloff.
float S(float a, float b, float x) {
    float v=sat((x-a)/(b-a));
    return v*v*(3.-2.*v);
}
float sq(float x){return x*x;}
float len2(vec2 p){return dot(p,p);}
vec2 turn(vec2 p,float a) {
    float s=sin(a), c=cos(a);
    return vec2(c*p.x-s*p.y,s*p.x+c*p.y);
}
float glow(vec2 p,float r){return 1./(1.+len2(p)/(r*r));}
// Distance fields below use negative distances inside the shape. The
// small transition around zero softens an edge over roughly one pixel.
float fill(float d){return S(px*.68,-px*.68,d);}
float line(vec2 p,vec2 a,vec2 b){
    vec2 ab=b-a;
    return length(p-a-ab*sat(dot(p-a,ab)/dot(ab,ab)));
}
float box(vec2 p, vec2 b){
    vec2 d=abs(p)-b;
    return length(max(d,0.))+min(max(d.x,d.y),0.);
}

// Random values are indexed by location. The grid stays fixed while we
// move the point that samples it, so the image is coherent across frames.
float hash(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
}
vec2 hash2(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.xx+a.yz)*a.zy);
}
float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
// Rotate and approximately double the frequency at each octave to
// keep the square grid of value noise from showing in the clouds.
const mat2 OCT=mat2(1.62,1.23,-1.23,1.62);
float fbm(vec2 p){
    float n=.5*noise(p);p=OCT*p;
    n+=.25*noise(p);p=OCT*p;
    n+=.125*noise(p);p=OCT*p;
    n+=.0625*noise(p);p=OCT*p;
    return n+.03125*noise(p);
}

// The fish is drawn in a frame that tips as it bows. X runs from nose
// to caudal fin. A travelling wave, delayed at the tail, bends the spine.
float spine(float x){
    return .050*sin(5.8*x)-.205*x*x+.095*x*x*sin(1.12*t-6.*x)
         -.20*x*exp(-7.*x);
}
float widthAt(float x){
    // Elliptical head, then a smooth taper to the tail joint
    float front=.156*sqrt(max(0.,1.-sq((x-.323)/.323)));
    float d=x-.323;
    float back=.156-.123*S(.0,.438,d)+.007*S(.429,.483,d);
    return mix(front,back,S(.24,.406,x))+.010*exp(-sq((x-.005)*98.));
}

// Light from the lantern moves down the fish in its local coordinates.
// Its trailing edge takes longer to pass than the leading edge.
float gild(float x) {
    float start=S(-.14,.17,pulse-x);
    return start*(1.-S(2.16,3.92,pulse-x*.67));
}

// Each fin is a flexible sheet with a centre line and a variable span.
// Going across the sheet gives the ray number. Cut back the webbing
// between the rays and run a fine line of gold along each one.
vec3 silk(vec3 bg, vec2 q, float reach, float drop, float fan, float wave,
          float phase, float rays, float red, float root) {
    float u=q.x/reach;
    if(u<0. || u>1.38) return bg;
    float w=1.72*t+phase-6.*u;
    float bend=sin(w);
    float middle=drop*u*(1.68-.68*u)+wave*u*bend;
    float span=fan*(.09+u*(1.65-.76*u))*(1.+.15*sin(w+2.));
    float v=(q.y-middle)/span;
    if(abs(v)>1.62)return bg;
    float b=v+.08*(1.-v*v)*sin(5.*u+v*3.-t+phase);
    float n=(.5+.5*b)*rays+phase;
    float ray=abs(fract(n+.5)-.5);
    float r=hash(vec2(floor(n+.5),phase));
    float strand=S(.901,.98,r)*S(.209,.012,ray);
    float end=1.-.26*v*v+.095*sin(5.*b+phase)+.061*sin(11.*b+phase)
                 +(.022+.061*r)*S(.5,.012,ray)+.115*strand;
    float d=max((abs(v)-1.)*span,(u-end)*reach*.54);
    float base=S(.0,.081,u);
    float edge=S(.62,1.,abs(v));
    float fire=S(.51,.82,noise(vec2(6.*u,b*4.+phase))+.28*edge);
    // Fade subpixel rays at the joint to keep it stable in motion.
    float visible=S(1.,3.,2.*span/(rays*px));
    float fluting=sin(n*TAU)*visible;
    float surge=exp(-sq((root+u*reach-pulse)*7.));
    vec3 c=mix(vec3(.56,.037,.055),vec3(1.1,.34,.064),.41+.45*bend+.21*r);
    c=mix(vec3(.96,.82,.69),c,sat(red+.55*fire-.42*edge));
    c*=.74+.23*r+.102*fluting+.14*sin(18.*b+3.*u+t)+.13*u;
    float paint=noise(vec2(5.*u,10.*b+phase))-.5;
    c*=1.+.27*paint;
    float gold=gild(root+u*reach);
    vec3 light=mix(vec3(.80,.17,.013),vec3(1.19,.926,.556),
                sat(.51+.34*bend+.24*fluting+.34*r-.45*red+.41*edge+paint*.7));
    c=mix(c,light,gold);
    c+=vec3(1.,.723,.25)*surge*(.48+.35*fluting);
    c+=vec3(1.,.61,.23)*(.14+.38*u)*S(.14,.01,ray)*visible;
    c+=CREAM*(.52*S(.003,0.,abs(d))+.034*sq(fluting));
    float a=(.98-.45*u+.16*r+.035*fluting)+.28*S(.15,.02,ray)*visible;
    bg=mix(bg,c,fill(d)*sat(a)*base);
    return bg+GOLD*((.139+.19*surge)*exp(-abs(d)*310.)+.13*gold*exp(-abs(d)*74.))*base;
}

// Round staggered, overlapping scales. Test two rows and keep the one
// nearest the gills that covers this pixel, like roof shingles.
vec3 scales(vec3 base,vec2 p,float k,float z) {
    vec2 uv=p*vec2(45.,56.);
    float row=floor(uv.y);
    vec2 a=vec2(uv.x+.5*mod(row,2.),fract(uv.y));
    vec2 b=vec2(a.x+.5,a.y-1.);
    // At height y, a circular rim extends sqrt(1-y*y) along x.
    // Offset by that much before wrapping so our seam follows the arc.
    float da=fract(a.x-sqrt(max(0.,1.-a.y*a.y))*.78);
    float db=fract(b.x-sqrt(max(0.,1.-b.y*b.y))*.78);
    float xa=da+sqrt(max(0.,1.-a.y*a.y))*.78;
    float xb=db+sqrt(max(0.,1.-b.y*b.y))*.78;
    bool first=xa>xb;
    float x=first?xa:xb,y=first?a.y:b.y;
    float r=hash(vec2(floor(uv.x-x+.25),row+(first?0.:1.)));
    float d=min(first?da:db,abs(xa-xb));
    float flick=.5+.5*sin(34.*p.x+19.*p.y-2.1*t+19.*r);
    float rim=S(.13,.0,d);
    float light=S(.03,.0,abs(d-.081))*.4 + S(.4,.05,d)*(.45-y*.46);
    float surge=exp(-sq((p.x+.026*r-pulse)*9.));
    float glint=pow(sat(1.-abs(d-.12)*4.),3.)*sq(sat(1.-abs(y+.27)*1.8));
    vec3 col=base*(.85+.20*r+.12*y-.27*rim);
    col+=gild(p.x)*GOLD*(.46*rim+.16*flick+.16*r);
    return mix(base,col+GOLD*(light*(.49+surge)+r*.065)+CREAM*glint*(z*.63+(3.*S(.81,.99,r)+3.*surge)*flick),k);
}

// A pair of golden barbels. Distance to a tapered, sampled cubic
// gives us a line which can double back on itself in the current.
float whisker(vec2 p,vec2 a,vec2 b,vec2 c,vec2 d,float w) {
    vec2 u=a;
    float r=1.;
    for(int i=1;i<=24;i++) {
        float x=float(i)/24., y=1.-x;
        vec2 v=y*y*(a*y+3.*b*x)+x*x*(3.*c*y+d*x);
        r=min(r,line(p,u,v)-w*(1.04-x));
        u=v;
    }
    return r;
}
vec3 filament(vec3 bg, float d) {
    bg=mix(bg,vec3(.89,.378,.114)+CREAM*.326*S(.0003,-.0016,d),fill(d));
    return bg+vec3(1.,.4,.032)*(.127*exp(-abs(d)*169.)+.09*exp(-abs(d)*61.));
}

vec3 koi(vec3 bg,vec2 p) {
    vec2 q=turn((p-snout)/sizeKoi,tilt);
    q.x=-q.x;
    float x=q.x;
    if(x<-.23 || x>1.54 || abs(q.y)>.85)return bg;
    float y=q.y-spine(x);
    float sw=sin(t*1.12-4.65);
    vec2 tail=q-vec2(.733,spine(.733));
    // far side, tail, sail, paired ventral fins
    bg=silk(bg,tail,.493,.106+.10*sw,.164,.057,2.,24.,.86,.733);
    bg=silk(bg,tail,.445,-.28+.079*sw,.121,.048,5.,20.,.60,.733);
    bg=silk(bg,q-vec2(.247,.145),.446,-.086,.076,.023,1.,21.,.82,.247);
    bg=silk(bg,q-vec2(.19,-.064),.161,-.186,.053,.017,2.,12.,.9,.19);
    bg=silk(bg,q-vec2(.49,spine(.49)-.065),.268,-.186,.053,.028,2.,13.,.68,.49);
    bg=silk(bg,q-vec2(.61,spine(.61)-.037),.199,-.104,.038,.018,1.,11.,.92,.61);
    vec2 j=(p-snout)/sizeKoi;
    if(abs(j.x)<.32&&abs(j.y)<.24){
        float d=whisker(j,vec2(-.009,-.007),vec2(.05,-.158),
                   vec2(-.136,-.078+.029*sin(t*1.62)),vec2(-.198,-.17+.027*sin(t*2.17)),.0022);
        bg=filament(bg,d);
    }
    // With the far fins in place, intersect the local cross section.
    // v is normalized height and z points towards the viewer. Together
    // they give the lighting normal of an approximately round flank.
    float h=widthAt(x);
    float d=max(max(-x,x-.794),abs(y)-h);
    if(x<.021) d=mix(length(vec2(x-.036,y*.76))-.036,d,S(.005,.021,x));
    float gold=gild(x);
    bg+=vec3(1.,.32,.068)*(.145+.31*gold)*exp(-max(0.,d)*(36.-16.*gold))*S(.85,.71,x);
    if(d<px){
        float v=clamp(y/max(.001,h),-1.,1.);
        float z=sqrt(max(0.,1.-v*v));
        float l=sat(x/.26);
        // A cylindrical map keeps the scale pattern tight near the contour.
        vec2 skin=vec2(x,asin(v)*mix(.145,h,.63));
        skin.x+=.048*(1.-z);
        float f=fbm(skin*vec2(11.,14.)+2.7);
        float pigment=f+.095*noise(skin*132.)+.02*noise(skin*623.);
        float red=S(.498,.525,pigment+.15*v-.21*S(.127,.035,x)*S(.027,-.03,q.y)+.275*S(.086,.038,length(q-vec2(.089,.079))));
        float sumi=S(.69,.725,fbm(skin*17.+6.)+.096*noise(skin*164.))*l;
        vec3 body=mix(vec3(.99,.924,.784),mix(vec3(1.,.327,.044),vec3(.82,.04,.022),S(.39,.7,f)),red);
        body=mix(body,vec3(.052,.048,.092),sumi);
        vec3 luminous=mix(vec3(1.19,1.007,.797),vec3(1.08,.37,.012),red);
        luminous+=second*vec3(.0,.016,.059);
        luminous=mix(luminous,vec3(.56,.142,.013),sumi);
        body=mix(body,luminous,gold);
        body=scales(body,skin,S(.183,.245,skin.x)*S(.796,.68,x),z);
        float lum=.57+.28*z+.17*v;
        body*=mix(vec3(.415,.479,.67),vec3(1.04,1.,.97),S(-.89,.52,v))*lum;
        body+=.113*vec3(.56,.82,1.)*exp(-sq((v-.53)*3.8))*z;
        body+=vec3(1.,.48,.15)*(.77*pow(1.-z,2.)+.3*S(.73,1.,v));
        body+=CREAM*S(.0026,.0,abs(d))*.65;
        // Reflected cool light in the shadow, warm light from the lamp.
        body+=vec3(.054,.117,.18)*S(.0,-.92,v)*z;
        body+=vec3(1.,.372,.064)*glow(p-lamp,.109)*(.18+.54*(1.-z)+.11*flash);
        body+=GOLD*exp(-sq((x-pulse)*8.))*.34;
        body+=gold*(GOLD*.18+vec3(.22,.149,.033)*z*S(.6,-.33,v));
        // gill shield
        float g=length((q-vec2(.079,.04))*vec2(1.,.8))-.123-.0026*sin(2.51*t);
        float mask=S(.108,.152,x)*S(.155,.064,q.y);
        body*=1.-.4*mask*S(.0025,.0,abs(g));
        body+=mask*vec3(.35,.27,.15)*exp(-abs(g+.006)*210.);
        float mouth=q.y+.011+.005*sin(x*47.)+.002*sin(2.6*t)*(1.-S(0.,.04,x));
        float lip=S(.043,.008,x);
        body=mix(body,vec3(.66,.074,.022)+.24*gold,.29*S(.009,.003,abs(mouth+.002))*lip);
        body+=vec3(.19,.084,.03)*S(.063,.0,x)*exp(-abs(mouth+.006)*306.);
        body*=1.-.86*S(.057,.036,x)*S(.0032+.0028*flash*lip,.001,abs(mouth));
        body*=1.-.58*fill(length((q-vec2(.031,.031))*vec2(.68,1.))-.0038);
        body+=GOLD*.68*fill(length((q-vec2(.032,.036))*vec2(.64,1.))-.002);
        // eye, amber iris, catchlights
        vec2 e=q-vec2(.105,.048);
        float de=length(e);
        body*=1.-.55*exp(-de*33.);
        body+=GOLD*.74*S(.025,.019,de);
        body+=vec3(.41,.21,.09)*exp(-abs(de-.028)*415.)*S(.005,.021,e.y);
        body=mix(body,vec3(.066,.025,.025),fill(de-.020));
        body=mix(body,vec3(.98,.49,.09)*(.73-.36*e.y/.018),fill(de-.0175));
        // The iris catches a moving gold caustic. The pupil seeks the lamp.
        vec2 gaze=turn(lamp-p,tilt)*vec2(-1.,1.);
        gaze*=.0045/max(.018,length(gaze));
        body+=GOLD*.30*(.5+.5*cos(atan(e.y,e.x)*41.))*S(.018,.016,de);
        body=mix(body,vec3(.027,.021,.035),fill(length(e-gaze)-.0118));
        body+=vec3(.09,.103,.129)*S(.016,.011,de)*S(.0,.01,e.y);
        body+=CREAM*.77*fill(length(e-gaze+vec2(.003,.007))-.0016);
        body+=CREAM*(.23*exp(-sq((de-.014)*620.))+fill(length(e-vec2(.003,.006))-.004));
        bg=mix(bg,body,fill(d)*S(.795,.733,x));
    }
    bg=silk(bg,q-vec2(.209,-.015),.31,-.252+.039*sin(t*1.41),.101,.027,4.,18.,.41,.209);
    if(abs(j.x)<.39&&abs(j.y)<.25){
        vec2 base=turn(vec2(-.039,-.014),-tilt);
        vec2 tip=vec2(-.295,-.132+.043*cos(t*1.72));
        float d=whisker(j,base,base+vec2(-.047,-.124),
                        vec2(-.244,-.192+.037*sin(t*1.5)),tip,.0034);
        bg=mix(bg,filament(bg,d),S(.0,.016,length(j-base)));
    }
    return bg;
}

const vec2 MOON = vec2(1.224,.683);

// Faint pin lights with independent twinkle phases. A larger cell size
// is used for our nearer, brighter motes of light.
float stars(vec2 p,float n) {
    vec2 id=floor(p*n),f=fract(p*n);
    vec2 r=hash2(id);
    float d=length(f-r*.82-.09);
    float a=.65+.35*sin(t*(1.+r.x)+123.*r.y);
    return a*(.06+.85*pow(r.x,4.))*S(.075,.0,d);
}

// A thin frosted halo, then a disc with basalt seas and a pale rim.
vec3 sky(vec2 p) {
    vec2 m=p-MOON;
    float r=length(m);
    float shine=glow(m,.31);
    float fall=S(.12,.98,p.y);
    vec3 c=mix(vec3(.019,.156,.241),vec3(.004,.027,.088),fall);
    c+=vec3(.152,.367,.401)*shine;
    c+=vec3(.079,.237,.249)*glow(m+vec2(-.12,.4),.36);
    vec2 wind=vec2(t*.005,0.);
    float dust=fbm(p*4.-wind);
    c+=vec3(.037,.12,.15)*(dust-.36);
    c+=vec3(.52,.87,1.)*(stars(p,63.)*.51+stars(p,27.))*S(.28,.81,p.y);
    c+=vec3(.515,.403,.204)*exp(-max(0.,r-.172)*15.);
    if(r<.182){
        vec2 uv=m/.176;
        vec2 warp=uv*2.+fbm(uv*6.);
        float sea=fbm(warp+9.);
        float basalt=S(.49,.66,sea)*(.55+.45*fbm(uv*18.));
        float chalk=.57*fbm(uv*24.)+.43*noise(uv*166.);
        vec3 surface=mix(vec3(1.122,1.01,.829),vec3(.66,.704,.643),basalt*.65);
        surface+=(chalk-.5)*.129+.08*uv.y+.1*S(.86,1.,length(uv));
        c=mix(c,surface,fill(r-.175));
    }
    // Wind shear keeps the exposed wisps drifting faster than the big banks.
    vec2 cloud=vec2(p.x*2.44,p.y*6.8)+wind*1.8;
    cloud.y+=dust*.74+.19*sin(6.*p.x);
    float field=fbm(cloud);
    float vapor=fbm(cloud*vec2(2.54,5.3)+wind*3.);
    float f=field*.68+vapor*.32;
    float a=S(.455,.65,f)*(.36+.56*S(.96,.35,p.y));
    vec3 shade=mix(vec3(.026,.104,.185),vec3(.29,.505,.543),shine);
    shade*=.87+.42*S(.64,.51,f);
    c=mix(c,shade,a);
    c+=vec3(.224,.386,.41)*S(.58,.28,p.y)*(.44+.56*dust);
    float blush=second*S(.635,.31,p.y);
    c=mix(c,c*vec3(1.,.775,.919)+vec3(.392,.055,.01)*(.41+.59*dust),blush);
    c+=vec3(.068,.006,.034)*second;
    return c;
}

// Cut-paper ridges. Faster octaves receive less height, down to the
// scale of the little teeth made by the far forest canopy.
float ridge(float x, float seed) {
    vec2 u=vec2(x,seed);
    float h=.57*noise(u);
    h+=.21*noise(u*2.8)+.108*noise(u*6.7)+.064*noise(u*14.4);
    return h+.029*noise(u*31.)+.018*noise(u*77.)+.009*noise(u*172.);
}
// Several tiers of overhanging tiled roofs. Distances here are world
// units so even the tip of the spire can be anti-aliased.
vec3 temple(vec3 c, vec2 p,vec3 ink) {
    vec2 q=p-vec2(1.584,.301);
    if(abs(q.x)>.113||q.y<-.06||q.y>.225)return c;
    float x=abs(q.x);
    float d=max(x-.026,q.y-.08);
    float fire=0.;
    for(int i=0;i<5;i++){
        float j=float(i);
        float h=.038+.024*j;
        float w=.069-j*.006;
        float u=x/w;
        float y=q.y-h;
        float edge=.008*smoothstep(.53,1.08,u);
        float tile=max(-y+edge-.004,y-edge-.004-.021*sq(sat(1.-u)));
        d=min(d,max(x-w,tile));
        d=min(d,max(x-.57*w,max(y,-.026-y)));
        d=min(d,max(x-.714*w,abs(y+.02)-.002));
        float window=box(vec2(q.x,y+.013),vec2(.48*w,.0036));
        fire+=fill(window)*S(.07,.26,abs(fract(q.x*162.)-.5))*(.57+.37*hash(vec2(j,floor(q.x*162.))));
        fire+=.15*exp(-abs(y+.013)*126.-x*34.);
    }
    d=min(d,max(x-.0014,q.y-.201));
    d=min(d,max(x-.0035-.0016*sin(q.y*1050.),abs(q.y-.171)-.014));
    d=min(d,length(vec2(q.x,q.y-.19))-.003);
    d=min(d,max(x-.061,q.y-.015));
    c=mix(c,ink,fill(d));
    return c+vec3(1.,.482,.126)*fire*.76;
}

// Jagged clumps of evergreens follow the profile of the nearer ridges.
float canopy(float x,float y,float n) {
    float id=floor(x*n);
    vec2 r=hash2(vec2(id,n));
    float h=.3+.85*r.x;
    float u=y*n/h;
    float v=abs(fract(x*n)-.5+.12*r.y*u);
    float tapering=.42-.185*floor(u*1.4)*.5;
    return max(v-tapering*(1.-.55*fract(u*1.4)),u-2.)/n;
}
vec3 hills(vec3 c,vec2 p) {
    if(p.y>.62)return c;
    float x=p.x;
    float valley=sat(.24+abs(x-1.12)*1.22);
    float light=glow((p-MOON+vec2(0.,.45))*vec2(1.,.52),.32);
    float mist=fbm(p*vec2(5.3,30.)+vec2(-.016*t,.01*t));
    float hazeBank=fbm(p*vec2(2.,9.)+mist+.009*t);
   
    for(int i=0;i<4;i++){
        float j=float(i);
        float h=ridge(x*(3.4+j*.6)+2.*j,13.19+j);
        float y=.164+(.255-.060*j)*(.39+.75*valley)
                    +(.377-.068*j)*(h-.49)*(.50+valley);
        y+=.056*S(.31,.04,abs(x-1.57))*(1.-.18*j);
        if(i==2)y=mix(y,.297+.08*(h-.45),S(.256,.054,abs(x-1.584)));
        if(i==3)y+=.046*S(.127,.0,abs(x-1.62));
        vec3 ink=mix(vec3(.032,.171,.228),vec3(.001,.024,.062),j/3.);
        ink+=second*vec3(.088,-.012,.042)*(1.-.27*j);
        vec3 haze=vec3(.106,.404,.488)+light*vec3(.24,.245,.174);
        haze+=second*vec3(.39,-.039,-.042);
        float fog=exp(-max(0.,p.y-WATER)*6.);
        float smoke=S(.21,.75,mist*.4+hazeBank*.6);
        vec3 hill=mix(ink,haze,(.09+.9*fog+light*.04)*(1.-j*.286)*(.53+.73*smoke));
        hill+=vec3(.006,.015,.02)*smoothstep(.31,.82,noise(p*vec2(204.,113.)));
        float d=p.y-y;
        if(i>=2){
            if(i==2) c=temple(c,p,hill);
            if(abs(d)<.039){
                float canopyHeight=canopy(x,d+.006,153.-j*24.);
                d=min(d,canopyHeight);
            }
        }
        c=mix(c,hill,fill(d));
    }
    // illuminated windows along the far shore
    vec2 g=(p-vec2(0.,.179))*vec2(173.,264.);
    vec2 id=floor(g);
    vec2 r=hash2(id);
    float a=length(fract(g)-.32-.33*r);
    float lights=(.46+.21*sin(2.*t+434.*r.x))*S(.29,.05,a)+.16*S(.53,.0,a);
    lights*=S(.66,.88,noise(id*vec2(.11,.42))*.38+r.x*.62);
    lights*=S(.02,.002,abs(p.y-.186)-.014*noise(vec2(id.x*.19,0.)));
    c+=vec3(1.,.585,.23)*lights;
    float low=S(.258,.173,p.y)*(.65*mist+.35*hazeBank);
    c+=vec3(.128,.265,.292)*low*(.51+light);
    return c;
}
// Surface slopes displace the coordinates BEFORE drawing the scene.
// Thus a water pixel only ever shades one version of the world.
vec2 mirrorPoint(vec2 p, out float slope){
    float z=WATER-p.y;
    float depth=sqrt(z/.17);
    vec2 q=vec2(10.*p.x/(.57+depth),27.*depth);
    float a=noise(q+vec2(.43*t,-.74*t));
    float b=noise(q*vec2(2.,3.1)+vec2(.54*t,-1.04*t));
    float fine=noise(q*vec2(4.,6.2)+vec2(1.17*t,-1.81*t));
    float w=.614*a+.322*b+.064*fine-.5;
    slope=w;
    p.x+=.054*w*depth;
    p.y=WATER+2.68*z+w*(.006+depth*.171);
    return p;
}

// Tilt circular waves into the plane of the lake. Only the lit sides
// catch the lantern. Its height controls the strength of the wave train.
float ripples(vec2 p,float slope){
    vec2 q=(p-vec2(lamp.x,.105))*vec2(1.,6.1);
    q.y+=.018*slope;
    float r=length(q);
    float g=mod(t-12.5,32.);
    float wave=r-.139*g;
    float touch=S(.32,.203,lamp.y);
    float a=exp(-sq(wave*6.4))*S(.0,.82,g)*S(4.9,2.7,g);
    float phase=r*79.-11.0*t;
    float edge=S(.64,1.,sin(phase+1.7*slope));
    float b=touch*S(.42,.025,r);
    return (.06+.9*edge)*(.29*a+.56*b)*S(.0,.069,r)*S(.5,.29,r)
              *(.68+.32*sin(q.x*93.+1.4*t));
}

// Subtract a varying radius from distance to a segment to taper it.
float taper(vec2 p,vec2 a,vec2 b,float wa,float wb) {
    vec2 ab=b-a;
    float u=sat(dot(p-a,ab)/dot(ab,ab));
    return length(p-a-ab*u)-mix(wa,wb,u);
}

const vec3 BLACK=vec3(.009,.012,.031);
const vec2 FOOT=vec2(1.318,.205);
const vec2 HAND=vec2(1.254,.308);

// Timber pier in silhouette. The horizontal rail is tied with slack ropes.
vec3 pier(vec3 col, vec2 p) {
    if(p.x<1.17||p.y>.295)return col;
    vec2 q=p-FOOT;
    float planks=floor((q.x+.105)*23.);
    float n=hash(vec2(planks,7.));
    float top=q.y+.0015*n;
    float d=max(max(top,-top-.009-n*.002),-q.x-.105);
    d=min(d,max(abs(q.y+.013)-.004,-q.x-.086));
    float a=q.x+.068;
    float u=fract(a/.164+.5)-.5;
    float i=floor(a/.164+.5);
    float height=.054+.014*hash(vec2(i,9.));
    float post=abs(u*.164)-.009;
    d=min(d,max(post,q.y-(i<.5?.004:height)));
    float beam=line(vec2(abs(u)*.164,q.y),vec2(.003,-.044),vec2(.055,-.012))-.003;
    d=min(d,max(beam,-q.x-.086));
    float rope=abs(q.y-.042+.017*(1.-sq(1.-2.*abs(u))))-.0014;
    d=min(d,max(rope,.098-q.x));
    vec3 wood=BLACK;
    wood+=vec3(.083,.061,.048)*pow(noise(q*vec2(62.,1395.)),3.);
    wood+=vec3(.104,.068,.044)*S(.0015,.0,abs(q.y-height+.013)) * S(.011,.009,abs(u*.164));
    wood+=vec3(.47,.193,.066)*S(.003,0.,-top)*step(top,0.)*step(.0,post);
    wood+=vec3(.4,.222,.116)*S(.002,.0,abs(q.y-height));
    return mix(col,wood,fill(d));
}

// A small articulated silhouette, painted back to front. The breeze which
// pulls the scarf also catches the hem of the coat and the hat streamers.
vec3 keeper(vec3 col,vec2 p) {
    vec2 q=p-FOOT;
    if(q.x<-.10||q.x>.23||q.y<-.003||q.y>.174)return col;
    float w=sin(t*2.5);
    float reach=(S(.0,6.,mod(t,32.))-S(14.,20.,mod(t,32.)));
    vec2 neck=vec2(-.007,.104+.0015*w);
    float d=line(q, vec2(-.007,.034), vec2(-.013,.006))-.0055;
    d=min(d,line(q,vec2(.011,.036),vec2(.018,.006))-.0055);
    d=min(d,box(q+vec2(.016,-.004),vec2(.009,.004)));
    d=min(d,box(q-vec2(.016,.004),vec2(.008,.004)));
    d=min(d,taper(q,neck,vec2(.003,.035),.012,.022));
    // Far sleeve, with a hanging cuff and one hand cupped to the sky.
    vec2 arm=turn(q-vec2(-.008,.096),.263*reach+.017*w)+vec2(-.008,.096);
    d=min(d,taper(arm,neck-vec2(0.,.01),vec2(-.035,.083),.010,.013));
    d=min(d,taper(arm,vec2(-.034,.08),vec2(-.051,.096),.012,.008));
    d=min(d,taper(arm,vec2(-.043,.089),vec2(-.045,.062),.011,.003));
    d=min(d,line(arm,vec2(-.052,.096),vec2(-.064,.100))-.004);
    d=min(d,line(arm,vec2(-.064,.099),vec2(-.069,.104))-.002);
    vec2 head=turn(q-neck,.088*reach);
    d=min(d,length(head-vec2(-.002,.015))-.0138);
    d=min(d,line(head,vec2(-.012,.015),vec2(-.015,.011))-.003);
    col=mix(col,mix(BLACK,vec3(.59,.23,.076),S(-.048,-.064,q.x)),fill(d));

    // Robe folds. Shear stronger towards the loose end.
    float v=sat(1.-q.y/.103);
    float fold=q.x+.006-v*v*(.046+.007*sin(3.*t-6.*v));
    float width=.013+.049*v*v;
    float bottom=.017+.009*w*v+.005*sin(220.*fold+2.*t)+.27*(q.x+.02);
    float coat=max(max(abs(fold)-width,bottom-q.y),q.y-.101);
    vec3 cloth=mix(vec3(.028,.022,.048),vec3(.29,.031,.044),.63+.34*sin(fold/width*13.+.8));
    cloth+=vec3(.49,.09,.028)*S(.003,.0,min(fold+width,q.y-bottom));
    col=mix(col,cloth,fill(coat));
    // Scarf streamers
    head=q-neck;
    float f=head.x;
    for(int i=0;i<2;i++){
        float j=float(i);
        float lift=.010+.003*j;
        float tail=head.y-(.005-.008*j)+f*(.09+.11*j)
            -lift*sin(46.*f-3.9*t+1.4*j)*S(0.,.08,f)
            -.012*sin(28.*f-2.6*t)*S(0.,.07,f);
        float swidth=(.0061+.00167*sin(85.*f-t*4.))*(1.-S(.054,.186-.04*j,f));
        float scarf=max(abs(tail)-swidth,max(-f,f-.182+.047*j-.011*w+tail*.85));
        vec3 red=mix(vec3(.68,.023,.033),vec3(1.,.205,.042),S(-.004,.006,tail));
        col=mix(col,red,fill(scarf));
    }
    float collar=line(head,vec2(-.011,.002),vec2(.013,-.002))-.0054;
    col=mix(col,vec3(.94,.085,.019),fill(collar));
    // Straw rain hat, slightly tipped up toward the animal.
    vec2 hat=turn(head-vec2(-.002,.027),.112+.13*reach);
    float brim=max(max(abs(hat.x)-.044,-hat.y-.005+sq(11.*hat.x)*.006),
                 hat.y-.018+abs(hat.x)*.475);
    vec3 straw=vec3(.06,.033,.029)+vec3(.32,.124,.03)*S(.02,-.031,hat.x);
    straw+=vec3(.48,.24,.052)*S(.002,.0,.018-abs(hat.x)*.475-hat.y);
    straw*=.8+.2*sin(atan(hat.x,.019-hat.y)*52.);
    col=mix(col,straw,fill(brim));
    return col;
}

// Painted rice-paper lantern with two dark hoops and a small flame.
vec3 lantern(vec3 col,vec2 p, float size,float lean,float fire) {
    vec2 q=turn(p,lean)/size;
    float r=dot(q,q);
    if(r>72.)return col;
    float w=.64+.075*cos(2.4*q.y);
    float d=box(q,vec2(w-.125,.875))-.125;
    vec3 c=mix(vec3(.86,.117,.017),vec3(1.42,1.09,.482),S(1.13,.0,r));
    c*=.91+.09*sin(31.*q.y);
    c+=vec3(.26,.09,.008)*S(.7,.0,abs(q.x));
    float hoop=box(vec2(q.x,abs(q.y)-.976),vec2(.633,.091));
    col=mix(col,c,S(px,-px,d*size));
    col=mix(col,vec3(.148,.047,.022),S(px,-px,hoop*size));
    col+=fire*(vec3(1.,.214,.027)*.9/(1.+r)+vec3(.95,.61,.19)*.29/(1.+r*.29))*S(72.,40.,r);
    return col;
}

vec3 beacon(vec3 col,vec2 p) {
    float fire=1.+.042*sin(t*6.)+.036*sin(t*10.)+.55*flash;
    vec2 q=p-lamp;
    col=lantern(col,q,.0175,.107*sin(t*1.6)+.05,fire);
    col+=vec3(1.,.299,.023)*fire*(.13*glow(q,.115)+.35*glow(q,.052));
    return col;
}

// After the kiss a procession of little lanterns rises. Each occupies
// one column of a sheared grid. Sampling adjacent columns lets a light
// wander across its boundary without clipping or drawing every lantern.
vec3 procession(vec3 col, vec2 p, float layer) {
    float n=layer<.5?28.:(layer<1.5?16.:6.);
    float size=layer<.5?.0030:(layer<1.5?.0084:.0178);
    float wind=.072*layer;
    float x=p.x-wind*(p.y-.2);
    float colID=floor(x*n);
    for(int i=-1;i<=1;i++) {
        float id=colID+float(i);
        float seed=17.+4.6*layer;
        vec2 r=hash2(vec2(id,seed));
        vec2 s=hash2(vec2(seed+3.,id));
        float release=13.+s.x*4.+2.*abs(id/n-1.18);
        float age=mod(t-release,32.);
        float cycle=floor((t-release)/32.);
        float j=hash(vec2(cycle,id));
        float phase=9.*r.x+t*(.82+.35*s.x);
        float y=.183+age*(.028+.016*r.x+.018*layer+.011*j);
        float loc=(id+.12+.74*r.y+.23*sin(phase)+.34*(j-.5))/n;
        float radius=size*(.68+.55*s.y);
        vec2 q=vec2(x-loc,p.y-y);
        if(abs(q.y)>radius*8.6)continue;
        float fade=S(.188,.264,y)*S(31.,25.,age);
        if(layer>1.5)fade*=S(.31,.58,abs(loc-1.10))*.92;
        float flare=.81+.065*sin(phase*4.6);
        col=mix(col,lantern(col,q,radius,.13*sin(phase)+wind,flare),fade*(.63+.185*layer));
    }
    return col;
}

// Floating sparks. The combined motion of two broad waves bends
// the flow lines, while each mote blinks on its own clock.
vec3 embers(vec3 c, vec2 p, float n, vec2 velocity, float power) {
    vec2 grid=p-velocity*t;
    grid.y+=.026*sin(p.x*13.+t*1.04)+.042*sin(p.x*4.1-2.*p.y+.7*t);
    grid.x+=.02*cos(p.y*14.-p.x*2.+t);
    vec2 cell=floor(grid*n);
    vec2 a=hash2(cell);
    vec2 q=(fract(grid*n)-.165-a*.67)/n;
    float h=hash(cell+4.);
    float flicker=sq(.5+.5*sin(t*(1.4+h)+521.*a.x));
    float g=glow(q,(.00059+.00137*h));
    float spark=1.6*g+.124*glow(q,.006);
    float y=S(.184,.332,p.y);
    c+=vec3(1.,.53,.132)*spark*flicker*y*S(.22,.49,h)*power;
    return c;
}

// Near bank. The tips move most because the wind bends a leaf at its stem.
float blade(vec2 p, vec2 start,vec2 end, float k, float w) {
    vec2 a=p-start,b=end-start;
    float u=dot(a,b)/dot(b,b);
    float v=abs(dot(a,vec2(b.y,-b.x))/length(b)+u*(1.-u)*k);
    return max(max(-u,u-1.)*.07,v-w*(1.-u)*(.6+2.8*u));
}
vec3 grass(vec3 c,vec2 p) {
    if(p.x>.445||p.y>.299)return c;
    float d=1.;
    for(int i=0;i<33;i++){
        float j=float(i);
        vec2 r=hash2(vec2(j,4.));
        vec2 a=vec2(.31*r.x-.097,-.052);
        vec2 b=a+vec2(.275*hash(vec2(6.,j))-.10,.08+(.211-.57*a.x)*r.y);
        b.x+=.016*sin(2.3*t+8.*a.x+.46*r.y);
        d=min(d,blade(p,a,b,.061*(.9+.31*sin(j)),.002+.005*r.x));
    }
    return mix(c,vec3(.003,.012,.022),S(.0025,-.0025,d));
}
float leaves(vec2 p,vec2 o,float w,float seed) {
    if(length(p-o)>w*1.38)return 1.;
    float d=1.;
    for(int i=0;i<8;i++){
        float j=float(i);
        vec2 h=hash2(vec2(j,seed));
        float th=2.61*h.x-.78+.15*sin(seed+2.2*t+2.*h.y)+.39*cos(seed);
        vec2 b=o+w*(.48+.83*h.y)*vec2(-sin(th),-cos(th));
        d=min(d,blade(p,o,b,1.18*(h.x-.4)*w,(.048+.023*h.y)*w));
    }
    return d;
}
vec3 hanging(vec3 c,vec2 p) {
    if(p.x<1.25||p.y<.593)return c;
    vec2 q=p-vec2(.032,.029);
    q.x+=.006*sin(t*2.23+q.x*8.)*S(1.,.774,q.y);
    float d=taper(q,vec2(1.9,1.079),vec2(1.72,.924),.016,.006);
    d=min(d,taper(q,vec2(1.72,.924),vec2(1.56,.875),.006,.0032));
    d=min(d,taper(q,vec2(1.56,.875),vec2(1.494,.826),.004,.0015));
    d=min(d,taper(q,vec2(1.72,.924),vec2(1.641,.804),.004,.002));
    d=min(d,taper(q,vec2(1.641,.804),vec2(1.629,.753),.002,.001));
    d=min(d,taper(q,vec2(1.592,.884),vec2(1.527,.93),.003,.0016));
    d=min(d,taper(q,vec2(1.527,.93),vec2(1.424,.916),.002,.0009));
    d=min(d,taper(q,vec2(1.722,.924),vec2(1.743,.82),.003,.001));
    d=min(d,taper(q,vec2(1.76,.956),vec2(1.618,.991),.007,.002));
    d=min(d,taper(q,vec2(1.757,.952),vec2(1.819,.73),.004,.002));
    d=min(d,taper(q,vec2(1.678,.905),vec2(1.603,.86),.002,.0008));
    d=min(d,taper(q,vec2(1.55,.865),vec2(1.479,.856),.0016,.001));
    d+=.0016*(noise(q*106.)-.5);
    d=min(d,leaves(q,vec2(1.819,.73),.089,12.));
    d=min(d,leaves(q,vec2(1.603,.86),.078,13.));
    d=min(d,leaves(q,vec2(1.479,.856),.044,14.));
    d=min(d,leaves(q,vec2(1.424,.916),.062,4.));
    d=min(d,leaves(q,vec2(1.527,.93),.072,5.));
    d=min(d,leaves(q,vec2(1.494,.826),.073,6.));
    d=min(d,leaves(q,vec2(1.567,.884),.059,3.));
    d=min(d,leaves(q,vec2(1.629,.753),.083,7.));
    d=min(d,leaves(q,vec2(1.66,.839),.086,9.));
    d=min(d,leaves(q,vec2(1.743,.82),.097,11.));
    d=min(d,leaves(q,vec2(1.618,.991),.091,10.));
    return mix(c,vec3(.012,.022,.042)+vec3(.008,.015,.025)*S(.002,-.001,abs(d)),S(.0016,-.0016,d));
}

void main(){
    t=time;
    // The light lifts from the hand. The fish approaches, pauses at
    // contact and sweeps away. Slower currents keep the cycles distinct.
    float visit=mod(t,64.);
    float beat=mod(t,32.);
    // The second approach is from farther away, under a warmer sky.
    second=S(24.,43.,visit)-S(53.,64.,visit);
    float driftBack=S(23.,30.,visit)-S(34.,43.,visit);
    driftBack+=.95*(1.-S(.5,7.5,visit)+S(55.5,63.,visit));
    sizeKoi=1.-.224*driftBack;
    float lift=S(1.,10.,beat)-S(17.,30.,beat);
    float bow=S(.5,12.,beat)-S(14.,22.,beat);
    flash=exp(-sq((beat-13.)*1.2));
    pulse=(beat-12.86)*.266;
    float bloom=S(12.,16.,beat)-S(22.,30.,beat);

    // Slow dolly toward the two faces, followed by a wide view.
    float zoom=1.-.166*bow+.052*bloom+.021*driftBack;
    vec2 center=vec2(.889+.052*bow+.016*sin(.22*t),.5-.009*bow+.008*cos(.3*t));
    px=zoom/min(resolution.y,resolution.x*.64);
    vec2 p=(gl_FragCoord.xy-resolution*.5)*px+center;
    vec2 goal=vec2(1.189,.369)+vec2(-.05,.067)*second+vec2(.005*sin(1.2*t),.007*cos(1.4*t));
    lamp=mix(HAND+vec2(-.006,.023+.002*sin(3.*t)),goal,lift);
    vec2 aim=(pointer.xy-.5)*resolution*px+center;
    aim.y=max(aim.y,WATER+.022);
    lamp=mix(lamp,aim,pointer.z);
    float nod=.032*sin(t*.79+.8)+.112*bloom;
    vec2 idle=vec2(1.036+.042*sin(.57*t),.462+nod);
    idle+=vec2(.115,.044)*driftBack+vec2(.09,.036)*bloom*second;
    snout=mix(idle,goal+vec2(-.016,.01),bow);
    // Let the animal track a moving light without leaving the frame.
    vec2 chase=clamp(aim+vec2(-.021,.018),vec2(.822,.314),vec2(1.34,.628));
    snout=mix(snout,chase,pointer.z*.83);
    tilt=.289+.145*bow-.149*bloom*S(14.,20.,beat)+.041*sin(.94*t)+pointer.z*clamp(.62*(.42-aim.y),-.30,.105);
    float slope=0.;
    // Compose from far to near. Keep p for the water surface and
    // foreground leaves. Everything reflected is evaluated at world.
    vec2 world=p.y<WATER ? mirrorPoint(p,slope) : p;
    vec3 col=hills(sky(world),world);
    col+=vec3(.19,.075,.015)*bloom*glow(world-vec2(.644,.516),.53);
    col=procession(col,world,0.);
    col=procession(col,world,1.);
    px/=sizeKoi;
    col=koi(col,world);
    px*=sizeKoi;
    col=procession(col,world,2.);
    float drift=glow((world-snout+vec2(.61,-.13))*vec2(.48,1.),.31);
    col=embers(col,world,17.,vec2(-.082,.032),.16+.89*drift+.56*bloom);
    col=embers(col,world,32.,vec2(-.188,.094),.87*drift*bloom);
    col=embers(col,world,9.,vec2(-.045,.051),.68+.81*bloom);
    col=pier(col,world);
    col=keeper(col,world);
    col=beacon(col,world);
    if(p.y<WATER){
        float z=(WATER-p.y)/.17;
        col=mix(col*vec3(.68,.76,.87),INK,.12+z*.29);
        col+=vec3(.51,.88,1.)*S(.20,.405,slope)*.32;
        col+=GOLD*ripples(p,slope);
        float g=glow(vec2(p.x-lamp.x,.44*(p.y-.10)),.035);
        col+=vec3(1.,.42,.092)*g*(.103+.66*S(.09,.21,abs(slope)));
    }
    vec2 foreground=(p-center)*(1.+(zoom-1.)*.46)+center;
    col=grass(col,foreground);
    col=hanging(col,foreground);
    vec2 uv=gl_FragCoord.xy/resolution;
    col*=1.-.41*smoothstep(.24,.74,length(uv-.5));
    // Soft shoulder for gold highlights, then the grain of the print.
    col=pow(max(col,0.),vec3(1.025,.983,.956));
    vec3 over=max(col-.865,0.);
    col=min(col,.865)+.151*(1.-exp(-7.1*over));
    col+=.031*(hash(gl_FragCoord.xy)-.5);
    fragColor=vec4(col,1.);
}

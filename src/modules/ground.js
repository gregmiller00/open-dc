// Ground: near tiles (constrained polygon mesh with material ids), paint overlay, bridge decks, far mesh, water, and exact ground heights.
import * as THREE from 'three';
import { patch, G } from '../core/shading.js';
import { loadDCB } from '../core/dcb.js';
import { loadTrees } from '../core/treedata.js';
import { raise, byTile } from '../core/humps.js';
import { WU, WATER, WaterMirror } from '../core/reflect.js';
import { TILE, I0, I1, J0, J1, JP, XMIN, ZMIN, tkey } from '../core/frame.js';
const NI = I1 - I0, NJ = J1 - J0;
const VP = 'attribute vec4 aCol;varying vec3 vCol;flat varying vec4 vGM;varying float vAux;', VS = 'vCol=pow(aCol.rgb,vec3(2.2));vGM=vec4(mod(aPosW,64.),cos(aCol.a*3.14159265),sin(aCol.a*3.14159265),floor(aPosW/64.));vAux=aAuxW;';
/** ground map: a 96 m square around the camera, drawn from the same meshes. uGA r turf, g gravel, b paving, a bare ring round trunks (mipmapped, so blurred reads = distance to an edge). uGH height. */
export const GSIZE = 96, GRES = 1024;
export const GM = { uGA: { value: null }, uGH: { value: null }, uGR: { value: new THREE.Vector4(1e6, 1e6, 1 / GSIZE, 0) }, uMac: { value: null }, uCan: { value: null }, uMapR: { value: new THREE.Vector4(I0 * TILE, J0 * TILE, 1 / (NI * TILE), 1 / ((JP - J0) * TILE)) } };
/* shared by the turf, the blades and the far layer, in vertex and fragment stages */
export const TURF = /* glsl */`
uniform sampler2D uGA,uGH,uMac,uCan;uniform vec4 uGR,uMapR;
vec4 gN(vec2 p){return texture(uNoise,p);}
/* south of the pictures: plain lawn, no canopy */
vec3 gMac(vec2 p){if(p.y>${JP * TILE}.)return vec3(.5,.30,1.);return texture(uMac,(p-uMapR.xy)*uMapR.zw).rgb;}
vec3 gCan(vec2 p){if(p.y>${JP * TILE}.)return vec3(0.,0.,.4);return texture(uCan,(p-uMapR.xy)*uMapR.zw).rgb;}
/* ragged borders between turf and paths */
vec2 gRag(vec2 p){return (gN(p*.83).rg-.5)*.26+(gN(p*3.7).rg-.5)*.13+(gN(p*11.3).gr-.5)*.07;}
vec3 gSeason(vec3 a,vec3 b,vec3 c,vec3 d){return uSeason<.5?a:uSeason<1.5?b:uSeason<2.5?c:d;}
/* tufts of 10 to 30 cm: 0 thatch between them .. 1 dense */
float gTuft(vec2 p){return smoothstep(.36,.60,gN(p*.37+.11).g*.42+gN(p*1.07+.3).r*.34+gN(p*2.9).g*.24);}
/* colour of a lawn at p; bare = share of naked soil */
vec3 gTurf(vec2 p,vec3 mac,float shade,float wood,out float bare){
  float n1=gN(p*.0131).g,n2=gN(p*.067+.3).g,n3=gN(p*.29+.7).g;
  vec3 lush=gSeason(vec3(.142,.128,.056),vec3(.098,.150,.030),vec3(.108,.142,.032),vec3(.124,.142,.037));
  float k=uSeason<.5?1.:uSeason<1.5?.62:uSeason<2.5?.58:.66;
  float dry=clamp(mac.g*1.25-.12+(n2-.5)*.7+(n3-.5)*.45,0.,1.);
  vec3 c=mix(lush*vec3(.86,1.03,.92),lush*vec3(1.16,1.0,.95),smoothstep(.34,.66,n1*.5+n2*.5));
  c=mix(c,vec3(.215,.178,.078),smoothstep(.22,1.,dry)*k*.80);
  c=mix(mix(c,vec3(.285,.232,.112),.22+.50*dry*k),c,gTuft(p));
  bare=smoothstep(.80,1.15,dry+(n3-.5)*.5)*k*.9;
  c*=mix(1.,clamp(mac.r*2.,.6,1.5),.8); c*=.90+.22*n3; c*=1.-.25*shade;
  if(wood>.5)c*=vec3(.72,.66,.70);
  return c;}
/* mown stripes on the big formal lawns, seen as light and dark by the lean of the grass */
float gMow(vec2 p,vec2 v){ if(p.y<-330.||p.y>130.||p.x<-560.||p.x>1900.)return 0.; float q=abs(p.y)<62.&&p.x>540.?p.y:p.x*.94+p.y*.34; float t=fract(q/3.4);return (smoothstep(.0,.06,t)-smoothstep(.5,.56,t)-.5)*(q==p.y?v.y:v.x);}
`;
const GLSL = TURF+WATER+/* glsl */`
varying vec3 vCol;flat varying vec4 vGM;varying float vAux;
/* water: broad gusts bend and roughen three trains of ripples, so no repeat lines up. Ripples too small to draw make the mirror duller instead.
   The idea of wind patches that bend the short waves, and of calmer water early and late, is from Open Cambridge (viewer/memorial-water.mjs); the code is ours. */
void gWater(vec3 wp,vec3 N,vec3 V,float shore,inout Surf s){
  vec2 w=wp.xz;float t=uTime,d=length(uCamPos-wp),fw=max(length(dFdx(w)),length(dFdy(w)));
  float calm=smoothstep(.075,.115,s.albedo.g),sh=smoothstep(0.,.9,shore);
  vec2 g1=textureLod(uNoise,w*.0011+t*vec2(.0008,.0005),2.).rg,g2=textureLod(uNoise,mat2(.80,.60,-.60,.80)*w*.0037+g1*.35-t*vec2(.0016,.0010),2.).rg;
  float gust=smoothstep(.36,.66,g1.y*.5+g2.y*.5),wind=uWatK.z*(.35+1.1*gust)*mix(.45,1.,sh)*mix(1.,.16,calm);w+=(g2-.5)*9.;
  vec2 a=texture(uTexN,vec3(mat2(.96,.28,-.28,.96)*w*.83+t*vec2(.071,-.093),23.)).xy-.5,b=texture(uTexN,vec3(mat2(.62,-.78,.78,.62)*w*.057+t*vec2(-.013,.017),23.)).xy-.5,c3=texture(uTexN,vec3(w*.21+t*vec2(.043,.031),23.)).xy-.5;
  float r1=clamp(1.4-fw*.22,0.,1.),r2=clamp(1.4-fw*1.1,0.,1.),r3=clamp(1.4-fw*4.,0.,1.);
  vec2 sl=(a*.95*r3+b*.42*r1+c3*.90*r2)*wind;float un=wind*(.006+.010*(1.-r1)+.016*(1.-r2)+.012*(1.-r3));
  vec3 Nw=normalize(vec3(-sl.x,1.,-sl.y)),R=reflect(-V,Nw);R.y=abs(R.y);
  float mu=max(dot(Nw,V),0.),F=.02+.98*pow(1.-min(sqrt(mu*mu+un*un*20.),1.),5.);
  vec3 c=mix(s.albedo*vec3(1.15,.62,.30)+vec3(.014,.013,.004),s.albedo*vec3(.90,.42,.22),sh);
  c*=.86+.3*g1.x;c*=mix(1.,.42,calm*step(s.albedo.b,.2));
  vec3 sky=dcSky(vec3(R.x,R.y+un,R.z));if(uWatK.y>.003){float l=un*26.;vec3 q=dcShoreIn(R,l);if(un>.003)q=mix(q,dcShoreIn(vec3(R.x,R.y+un*1.8,R.z),l),.5);sky=mix(sky,q,uWatK.y);} /* seen at a slant, waves pull a reflection out into upright streaks */
  if(calm>.5&&wp.x<-300.&&wp.x>-1300.&&abs(wp.z)<60.){ /* Reflecting Pool: the Monument, the Memorial and the elms seen in still water */
    w=wp.xz;float l2=max(dot(R.xz,R.xz),1e-5),tt=dot(-w,R.xz)/l2,y=wp.y+R.y*tt-10.,la=length(w+R.xz*tt),hw=y<152.?mix(8.4,5.25,y/152.):max(0.,5.25*(1.-(y-152.)/17.));
    float tz=((R.z>0.?64.:-52.)-w.y)/(abs(R.z)<1e-4?1e-4:R.z),ty=wp.y+R.y*tz,tx=w.x+R.x*tz;float tr=(1.-smoothstep(-.6,.6,ty-(13.+5.*dcN(vec2(tx*.012,.3)).g+3.*dcN(vec2(tx*.05,.7)).g)))*step(-1300.,tx)*step(tx,-330.);
    vec3 lit=vec3(.80,.77,.70)*(.35+.45*max(uSunDir.y,0.))*mix(uHorizon*1.2+uSunColor*.12,vec3(1.,.85,.62)*.5,uNight);
    if(R.x<0.){float tl=(-1523.-w.x)/min(R.x,-1e-4),ly=wp.y+R.y*tl,lz=w.y+R.z*tl-8.;sky=mix(sky,lit*.9,step(abs(lz),29.)*step(ly,mix(27.,37.,step(abs(lz),21.))));}
    sky=mix(sky,vec3(.045,.065,.022)*(uHorizon+uSunColor*.15)*(1.-.9*uNight),tr*(1.-uWatK.y));
    if(tt>0.&&y>-4.)sky=mix(sky,lit,1.-smoothstep(-.3,.3,la-hw));F=max(F,.12);
  }
  s.emit+=sky*F*mix(1.,mix(.6,1.,uWatK.y),uNight)+c*dot(uHorizon*.45+uZenith*.55,vec3(.21,.72,.07)); /* the sky's light in the water; the shared environment light is left out below */
  s.albedo=c*2.4;s.sun=.42;s.rough=clamp(sqrt(un*1.6+.004),.1,.45);s.h=0.;s.ao=0.;s.n=Nw;
}

/* tangent normal to world on level ground: along the world axes, or along the paving */
vec3 gDn(vec2 n){return vec3(n.x,0.,n.y);}
vec3 gDr(vec2 n){return vec3(n.x*vGM.y-n.y*vGM.z,0.,n.x*vGM.z+n.y*vGM.y);}
const vec3 GSOIL=vec3(.225,.165,.098);
/* constant-width line (metres) along an iso-contour of a noise value */
float gIso(float n,float c,vec2 uv,float w){float g=length(vec2(dFdx(n),dFdy(n))),px=length(fwidth(uv))*.7071;float m=abs(n-c)/max(g,1e-6)*px;return (1.-smoothstep(w*.5,w*.5+px,m))*clamp(w/px*1.4,0.,1.);}
/* what the trees drop: d 0..1 */
void gLitter(vec2 p,float d,float hue,inout Surf s,vec3 wp,vec3 N){
  if(d<.012)return; vec4 C,n;dcTex(19,p,C,n); float cl=gN(p*.37+.2).g*.6+gN(p*1.7).g*.4; d*=smoothstep(.18,.72,cl+d*.35)*1.25; float f=dcFade(p,.30);
  float m=smoothstep(1.-d*1.02,1.08-d*1.02,C.a*.86+.05); m=mix(min(d*.72,.85),m,f);
  vec3 y=mix(vec3(.42,.255,.050),vec3(.30,.085,.030),clamp(hue+(gN(p*1.1).a-.5)*.7,0.,1.)); y=mix(y,vec3(.17,.095,.045),uSeason<.5?.85:.22);
  s.albedo=mix(s.albedo*(1.-.25*d),y*mix(vec3(1.),C.rgb*.62,f),m*.94); s.dn=mix(s.dn,gDn(n.xy),m); s.rough=mix(s.rough,.72,m); }
void gPetals(vec2 p,float d,inout Surf s){ if(d<.01)return; float cl=gN(p*.31).g*.55+gN(p*1.9+.4).g*.45; d*=smoothstep(.25,.75,cl+d*.3);
  vec2 q=p/.021,i=floor(q),f=fract(q)-.5; float h=dcHash(i),h2=dcHash(i+9.7); f-=(vec2(h,h2)-.5)*.5; float a=h2*6.28; f=mat2(cos(a),sin(a),-sin(a),cos(a))*f; float m=(1.-smoothstep(.26,.36,length(f*vec2(1.,1.45))))*step(h,d*1.25); m=mix(min(d*.42,.6),m,dcFade(p,.021));
  s.albedo=mix(s.albedo,vec3(.80,.60,.63)*(.86+.2*h2),m*.95);}
void gGrass(vec3 wp,vec3 N,vec3 V,float wood,vec4 near,float gw,vec3 can,inout Surf s){
  vec2 p=wp.xz;vec3 mac=gMac(p);float bare,shade=clamp(max(can.r,can.g*.6),0.,1.);vec3 c=gTurf(p,mac,shade,wood,bare);
  float dist=length(uCamPos-wp),n4=gN(p*1.31).g,n5=gN(p*.51+.13).g;
  bare=max(bare,smoothstep(.30,.75,near.a*1.15+(n4-.5)*.8));                          /* packed soil round trunks */
  bare=max(bare,gw*smoothstep(.20,.62,near.g+(n4-.5)*.45+(n5-.5)*.3)*.85);            /* feet cut the corners along gravel */
  bare=max(bare,smoothstep(.62,.95,shade+(n5-.5)*.9)*.55*(1.-wood));
  vec4 C,n;dcTex(0,p,C,n); vec3 t=c*mix(vec3(1.),C.rgb,.95); vec2 nx=n.xy; float ao=n.w;
  if(bare>.01){ vec4 D,m;dcTex(1,p,D,m); float g=clamp((D.a-.42)*2.4,0.,1.); float b=smoothstep(0.,1.,bare*1.7-g*.75); vec3 so=GSOIL*mix(1.,mac.r*2.,.5)*(.8+.4*n5)*mix(1.,dot(D.rgb,vec3(.34)),.9); t=mix(t,mix(c*1.05*D.rgb,so,smoothstep(.35,.8,b)),b); nx=mix(nx,m.xy,b); ao=mix(ao,m.w,b);}
  /* tufts and thatch, readable where single blades are not */
  float mid=gN(p*2.7).g*.5+gN(p*vec2(5.3,6.1)+.4).r*.5; t*=mix(1.,.70+.60*mid,.75*dcFade(p,.55)*(1.-bare*.5)); t*=.93+.14*gN(p*.17).g;
  /* clover */
  float cv=smoothstep(.60,.72,gN(p*.047+.61).g*.6+gN(p*.41).g*.4)*(1.-bare)*(uSeason<.5?.3:1.); float lf=gN(p*7.7).b; t=mix(t,vec3(.066,.128,.030)*mix(1.,.55+1.1*(1.-lf),dcFade(p,.09)),cv*.62);
  t*=1.+gMow(p,normalize(V.xz+1e-4))*.17*(1.-bare)*smoothstep(4.,18.,dist);
  t*=mix(1.,.82,(1.-smoothstep(5.,30.,dist))*(1.-bare)*step(.5,uGR.w));                 /* between the standing blades it is dark */
  if(wood>.5){ float lt=smoothstep(.36,.60,gN(p*.09).g*.5+n5*.5+.10); gLitter(p,lt*.55,.75,s,wp,N); t=mix(t,s.albedo*.9+vec3(.03,.018,.008),lt*.8);}
  s.albedo=t;s.rough=.95;s.ao=mix(1.,ao,.85);s.dn=gDn(nx*.9);s.h=(n4*.02+n5*.03)*dcFade(p,.8);}
void gGravel(vec3 wp,vec3 N,vec4 near,float gw,vec3 col,inout Surf s){
  vec2 p=wp.xz;vec4 C,n;dcTex(2,p,C,n);float e=near.r*gw,n1=gN(p*.019).g,n2=gN(p*.13+.2).g,n3=gN(p*.77).g,mr=gMac(p).r*2.;
  float loose=smoothstep(.02,.40,e+(n3-.5)*.35+(n2-.5)*.30);                                /* swept to the sides, packed in the middle */
  vec3 c=col*vec3(.83,.78,.70)*(.84+.32*n1)*(.90+.20*n2)*mix(1.,mr,.5);
  c=mix(c,c*vec3(.80,.76,.70),smoothstep(.52,.72,n2*.6+n3*.4)*.55);                         /* damp, trodden-in fines */
  float tr=0.; if(gw>.0){float q=near.r+(n2-.5)*.03;tr=(exp(-pow((q-.050)/.016,2.))+exp(-pow((q-.012)/.005,2.)))*gw*dcFade(p,1.2);} c*=1.-.10*tr;   /* cart tracks run parallel to the edge */
  c*=mix(vec3(1.),pow(C.rgb,vec3(1.25)),mix(.75,1.35,loose)); float sc=gN(p*vec2(1.9,2.3)).g; c*=1.+(sc-.5)*.16*dcFade(p,.5);
  c=mix(c,c*vec3(.66,.60,.50),smoothstep(.16,.46,e+(n3-.5)*.4)*.75);                        /* soil creeping in */
  s.albedo=c;s.rough=.97;s.dn=gDn(n.xy*mix(.7,1.5,loose));s.ao=mix(1.,n.w,.8);s.h=((sc-.5)*.005+(n3-.5)*.014-.008*tr)*dcFade(p,.6);}
void gAsphalt(vec2 uv,vec3 wp,vec3 N,vec4 near,float gw,inout Surf s){
  vec2 p=wp.xz;vec4 C,n;dcTex(3,uv,C,n);float n1=gN(p*.009).g,n2=gN(p*.083).g,n3=gN(p*.61+.4).g,f=dcFade(uv,.5);
  vec3 c=s.albedo*vec3(1.16,1.17,1.14)+.006;c*=.82+.36*n1;c*=.90+.20*n2;float pol=0.;
  if(vGM.w>.5){float q=mod(vGM.w,16.),ph=floor(vGM.w/16.)/16.,w=2.4+.15*q,x=vAux*16.+(gN(p*.031).g-.5)*.35,u=fract(x/w-ph)*w,cx=abs(u-w*.5);
    float tk=exp(-pow((cx-.80)/.27,2.)),ol=exp(-pow(cx/.24,2.)); pol=tk; c*=1.+.13*tk*(.6+.8*n2); c*=1.-.30*ol*smoothstep(.30,.68,n3*.45+n2*.55);
    float dr=smoothstep(.80,.93,gN(uv*vec2(.9,2.1)).b)*ol; c*=1.-.35*dr*dcFade(uv,.2);}
  else {float bl=smoothstep(.60,.74,n2*.55+n3*.45);c*=1.-.16*bl;}
  /* utility cuts: aligned with the street, tarred round the edge */
  vec2 g=uv/vec2(8.3,4.1),gi=floor(g),gf=fract(g);float r1=dcHash(gi+3.1),r2=dcHash(gi+7.7),r3=dcHash(gi+1.3);
  if(r1>.66){vec2 hs=vec2(.10+.34*r2,.12+.22*r3),q=(abs(gf-.5)-hs)*vec2(8.3,4.1);float dd=max(q.x,q.y)+(n3-.5)*.05,px=length(fwidth(uv));float in_=1.-smoothstep(-px,px,dd),ln=(1.-smoothstep(.012,.02+px,abs(dd)))*clamp(.05/px,0.,1.);c*=mix(1.,r2>.45?.78:1.18,in_);pol*=1.-in_;c=mix(c,vec3(.016),ln*.5);s.rough=mix(.93,.6,ln);}
  /* crack sealing and open cracks */
  float zn=smoothstep(.40,.56,gN(p*.0071+.2).g),px2=length(fwidth(uv)),tar=0.;
  {float k=uv.y/3.5,w=(gN(vec2(uv.x*.0075,floor(k)*.37)).g-.5)*.50+(gN(vec2(uv.x*.06,.7)).g-.5)*.035,r=floor(k+w),d1=abs(fract(k+w)-.5)*3.5,sg=floor(uv.x/19.+dcHash(vec2(r,3.))),e1=abs(fract(uv.x/19.+dcHash(vec2(r,3.)))-.5);
   tar=(1.-smoothstep(.020,.034+px2,d1))*step(.45,dcHash(vec2(sg,r)))*smoothstep(.5,.47,e1);
   float k2=uv.x/11.,w2=(gN(vec2(uv.y*.013,floor(k2)*.41)).g-.5)*.22+(gN(vec2(uv.y*.08,.2)).g-.5)*.012,r3b=floor(k2+w2),d2=abs(fract(k2+w2)-.5)*11.;
   tar=max(tar,(1.-smoothstep(.018,.030+px2,d2))*step(.42,dcHash(vec2(r3b,floor(uv.y/3.5)+9.))));}
  tar*=zn*clamp(.07/max(px2,.001),0.,1.)*(.55+.45*n3); c=mix(c,vec3(.014,.014,.015),tar*.72); s.rough=mix(s.rough,.55,tar);
  float ck=gIso(gN(uv*.17+(n3-.5)*.02).g,.5,uv,.006)*smoothstep(.60,.72,gN(p*.033+.5).g)*(1.-tar); c*=1.-.6*ck;
  float e=near.b*gw; c=mix(c,c*vec3(1.10,1.02,.90)*.86,smoothstep(.10,.5,e+(n3-.5)*.3)*.7);            /* grit in the gutter */
  c*=mix(vec3(1.),C.rgb,mix(.85,1.15,pol)); s.albedo=c;s.rough=min(s.rough,.94)-.12*pol;s.dn=gDr(n.xy*mix(1.,.6,pol));s.ao=mix(1.,n.w,.7);s.h=(n2-.5)*.02*f-.004*ck;}
/* spots of old chewing gum */
float gGum(vec2 uv,float k){float o=0.;vec2 q=uv/.31,i=floor(q),f=fract(q);float h=dcHash(i+41.),h2=dcHash(i+13.);vec2 c=vec2(.2+.6*h,.2+.6*h2);float r=mix(.030,.062,fract(h*17.));o=(1.-smoothstep(r*.7,r,length((f-c)*vec2(1.,.8+.4*h2))))*step(h2,k);return o*dcFade(uv,.05);}
void gWalk(vec2 uv,vec3 wp,vec3 N,vec4 near,float gw,inout Surf s){
  vec2 p=wp.xz,b;float d;float j=dcJoint(uv,vec2(.914,.914),0.,.006,b,d),r=dcHash(b),r2=dcHash(b+5.3),nr=dcFade(uv,.9),n1=gN(p*.017).g,n2=gN(p*.19).g,n3=gN(p*1.3).g;vec4 C,n;vec2 m=uv+vec2(r,r2)*3.;dcTex1(4,r>.5?m:m.yx,C,n);
  vec3 c=s.albedo*.94;c*=1.+(r-.5)*.15*nr;vec2 sl=floor(b/vec2(3.,2.));float rs=dcHash(sl+2.);c*=mix(vec3(1.),rs>.86?vec3(1.13,1.12,1.09):rs<.12?vec3(.84,.83,.81):vec3(1.),nr);   /* relaid bays */
  c*=.86+.28*n1;c*=.93+.14*n2;c*=mix(vec3(1.),C.rgb,1.5);
  float st=smoothstep(.50,.76,gN(p*.11+.31).g*.55+n3*.45);c=mix(c,c*vec3(.74,.71,.66),st*.55);float dk=smoothstep(.70,.82,gN(p*.37+.7).g);c*=1.-.24*dk;
  float e5=abs(fract(uv.x/4.57+.5)-.5)*4.57,ex=(1.-smoothstep(.008,.014+length(fwidth(uv)),e5))*nr; j=max(j,ex);
  c*=1.+.05*smoothstep(.055,.03,d)*nr*(1.-j); c*=1.-.10*exp(-d*30.)*nr;                    /* trowelled edge, dirt by the joint */
  if(r2>.93){float cr=gIso(gN(uv*.21+r*5.).g,.5,uv,.004)*nr;c*=1.-.55*cr;s.h-=.002*cr;}
  c*=1.-.40*gGum(uv,.10+.42*smoothstep(.4,.7,n1)); c*=1.-.16*(1.-smoothstep(.18,.0,abs(gN(uv*.53).b-.05)))*0.;
  c=mix(c,vec3(.060,.052,.040),j*.72);float mo=smoothstep(.55,.75,gN(p*.071).g)*gw*smoothstep(.02,.3,near.r);c=mix(c,vec3(.050,.066,.022),j*mo*.8);c=mix(c,c*vec3(.70,.68,.58),mo*.4);
  s.albedo=c;s.rough=.90+n.z;s.h+=-.006*j+(r2-.5)*.0;s.dn=gDr(n.xy*.8);s.ao=mix(1.,n.w,.8);}
void gBrick(vec2 uv,vec3 wp,vec3 N,vec4 near,float gw,inout Surf s){
  vec2 p=wp.xz;vec4 C,n;dcTex(6,uv,C,n);float n1=gN(p*.021).g,n2=gN(p*.17).g,n3=gN(p*.9).g,f=dcFade(uv,.12);vec3 c=s.albedo*vec3(1.06,.98,.95);
  c*=.80+.40*n1;c*=.90+.20*n2;c*=mix(vec3(1.),pow(C.rgb,vec3(1.35)),1.);float jt=(1.-smoothstep(.34,.50,C.a))*f;
  c=mix(c,vec3(.105,.090,.070),jt*.55);float mo=smoothstep(.54,.74,gN(p*.043).g*.7+n3*.3);c=mix(c,vec3(.050,.075,.022),jt*mo*.8);c=mix(c,c*vec3(.72,.72,.70),smoothstep(.52,.74,n2*.5+n3*.5)*.5);c=mix(c,c*1.2+.02,smoothstep(.70,.80,gN(p*.29+.6).g)*.35);
  c*=1.-.35*gGum(uv,.12);s.albedo=c;s.rough=.88+n.z;s.dn=gDr(n.xy*1.2);s.ao=mix(1.,n.w,.9);s.h=(n3-.5)*.010*dcFade(uv,.5);}
void gPlaza(vec2 uv,vec3 wp,vec3 N,inout Surf s){
  vec2 p=wp.xz,b;float d;float j=dcJoint(uv,vec2(1.22,1.22),0.,.006,b,d),r=dcHash(b),r2=dcHash(b+4.),nr=dcFade(uv,1.2);bool tan_=s.albedo.r>s.albedo.b*1.45;vec4 C,n;dcTex1(tan_?5:7,uv+vec2(r,r2)*2.,C,n);vec3 c=s.albedo*.95;
  c*=1.+(r-.5)*.15*nr;c*=.86+.28*gN(p*.013).g;c*=.93+.14*gN(p*.16).g;c*=mix(vec3(1.),C.rgb,tan_?.62:.42);float st=smoothstep(.52,.76,gN(p*.09+.31).g*.55+gN(p*1.3).g*.45);c=mix(c,c*vec3(.78,.76,.72),st*.5);c*=1.-.10*exp(-d*24.)*nr;c*=1.-.34*gGum(uv,.16);
  c=mix(c,vec3(.075,.066,.052),j*.6);s.albedo=c;s.rough=(tan_?.9:.74)+n.z*.6;s.h=-.005*j;s.dn=gDr(n.xy*(tan_?.9:.35));s.ao=mix(1.,n.w,.7);}
/* poured exposed aggregate without joints: Pennsylvania Avenue before the White House */
void gExposed(vec2 uv,vec3 wp,inout Surf s){ vec4 C,n;dcTex(5,uv,C,n);vec2 p=wp.xz;s.albedo*=mix(vec3(1.),C.rgb,.8)*(.86+.28*gN(p*.017).g)*(.92+.16*gN(p*.23).g);s.rough=.88+n.z*.6;s.dn=gDr(n.xy*.9);s.ao=mix(1.,n.w,.7);}
void gSurf(int id,vec3 wp,vec3 N,vec3 V,inout Surf s){
  vec2 uv;if(N.y>.5){vec2 p=wp.xz;uv=vec2(p.x*vGM.y+p.y*vGM.z,-p.x*vGM.z+p.y*vGM.y);}else{vec2 t=normalize(vec2(-N.z,N.x)+1e-5);uv=vec2(dot(wp.xz,t),wp.y);}
  if(id==19){gWater(wp,N,V,vAux,s);return;}
  if(id==17||id==18||id==14||id==15||id==16||id==35||id==37||id==28||id==39){
    vec2 p=wp.xz,gq=(p-uGR.xy)*uGR.z;float gw=1.-smoothstep(.38,.48,max(abs(gq.x-.5),abs(gq.y-.5)));vec4 near=vec4(0.);
    float wood=id==17?step(s.albedo.g+.01,s.albedo.r):0.;
    if(gw>0.){ near=textureLod(uGA,gq,3.); near=mix(near,textureLod(uGA,gq,4.3),.4);
      if(id==17||id==18){vec4 e=texture(uGA,gq+gRag(p)*uGR.z*gw); if(id==18&&e.r>.5)id=17; else if(id==17&&e.g>.5){id=18;s.albedo=vec3(.415,.325,.200);} }
      else if(id!=14&&id!=28){vec4 e=texture(uGA,gq+(gRag(p)*.42)*uGR.z*gw); if(e.r>.5)id=17;} }
    vec3 can=gCan(p);
    if(id==17)gGrass(wp,N,V,wood,near,gw,can,s); else if(id==18)gGravel(wp,N,near,gw,s.albedo,s); else if(id==14)gAsphalt(uv,wp,N,near,gw,s); else if(id==15)gWalk(uv,wp,N,near,gw,s); else if(id==16)gBrick(uv,wp,N,near,gw,s); else if(id==35)gPlaza(uv,wp,N,s); else if(id==37)gExposed(uv,wp,s); else dcSurf(id==39?18:id,uv,wp,N,V,s);
    if(id==17||id==18)s.h*=1.-smoothstep(.25,.7,4.*near.r*(1.-near.r));
    float au=uSeason>2.5?1.:uSeason<.5?.16:.03,d=can.r*au; if(id==14)d*=vGM.w>.5?.10+.9*smoothstep(.15,.55,near.b):.16+.6*smoothstep(.15,.55,near.b); else if(id!=17&&id!=28)d*=.42; else d*=.85;
    gLitter(p,d*(1.-.35*uSnow),can.b,s,wp,N); if(uSeason>.5&&uSeason<1.5)gPetals(p,can.g*(id==14?.35:id==17?.75:.9),s);
    if(id==17&&uWet>.01){s.albedo.g=max(s.albedo.g,s.albedo.r*1.13);s.ao*=1.-.30*uWet;}   /* turf soaks, it does not puddle */
    return;}
  if(id==3&&N.y<.5){ vec4 C,n;dcTex(7,uv,C,n); s.albedo*=.80+.2*smoothstep(-.02,.1,uv.y-floor(uv.y));s.albedo*=mix(vec3(1.),C.rgb,.55);s.albedo*=.80+.35*gN(uv*vec2(.37,.9)).g;s.albedo*=1.-.45*smoothstep(.62,.8,gN(uv*vec2(.9,.21)+.3).g);float q=abs(fract(uv.x/1.8)-.5)*1.8;s.albedo*=1.-.45*step(.892,q)*dcFade(uv,.05);s.rough=.75;s.ao=.8;return;}
  if(id==38){ s.albedo*=.92+.14*dcN(uv*.03).g+.04*dcN(uv*2.).a;s.rough=.85;return;}
  if(id==40){ s.albedo*=.85+.12*step(.5,fract(uv.x/9.))+.2*dcN(uv*1.1).g*dcFade(uv,.2);s.rough=.95;return;}
  if(id==41){ float dp=.5;s.albedo=vec3(.004);s.rough=1.;s.ao=.0;float k=smoothstep(3.6,3.9,fract(uv.y/4.5)*4.5);s.emit+=vec3(1.,.72,.40)*.02*k;return;}
  if(id==42){ vec2 q=fract(uv/.06)-.5;float r=length(q);float f=dcFade(uv,.06);s.albedo*=mix(.9,1.12-.35*smoothstep(.22,.42,r),f);s.h=.004*(1.-smoothstep(.2,.36,r))*f;s.rough=.85;return;}
  if(id==43||id==44){ vec2 q=wp.xz;float f=dcFade(q,.06);float k=id==43?step(.5,fract(q.x/.07))*step(.5,fract(q.y/.07)):step(.42,fract(uv.x/.05));s.albedo*=mix(.8,.45+.75*k,f);s.metal=.35;s.rough=.55;s.h=.004*k*f;return;}
  dcSurf(id,uv,wp,N,V,s);
}
`;
let mat, markMat; export const maskTex = new THREE.DataTexture(new Uint8Array(NI * NJ), NI, NJ, THREE.RedFormat); maskTex.unpackAlignment = 1; maskTex.needsUpdate = true;
const groundMaterial = () => mat ||= patch(new THREE.MeshStandardMaterial({ color: 0xffffff }), { key: 'ground2', uniforms: { ...GM, ...WU }, vertexPars: 'attribute float aMat;attribute float aAux;' + VP, vertex: VS.replaceAll('aPosW', 'aMat').replace('aAuxW', 'aAux'), fragmentPars: GLSL, surface: 's.albedo=vCol;gSurf(int(vGM.x+.5),vWp,N,V,s);if(int(vGM.x+.5)==19)N=vec3(0.,0.,1.);/* no puddles or snow on water */' });
const markMaterial = () => markMat ||= patch(new THREE.MeshStandardMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -3 }), { key: 'groundmark2', uniforms: { ...GM, ...WU }, vertexPars: 'attribute float aMat;' + VP, vertex: VS.replaceAll('aPosW', 'aMat').replace('aAuxW', '0.') + 'objectNormal=vec3(0.,1.,0.);{vec3 wq=(modelMatrix*vec4(position,1.)).xyz;float dq=distance(wq,uCamPos);transformed.y+=(.004+dq*.00042)*240.;}', fragmentPars: GLSL + `
void gMark(int id,vec3 wp,vec3 N,vec3 V,inout Surf s){
  if(id==2){ vec2 p=wp.xz,u=vec2(p.x*vGM.y+p.y*vGM.z,-p.x*vGM.z+p.y*vGM.y);vec4 C,n;dcTex(7,u,C,n);float q=abs(fract(u.x/2.13)-.5)*2.13,r=dcHash(vec2(floor(u.x/2.13),floor(u.y)));vec3 c=s.albedo*(.86+.22*r)*mix(vec3(1.),C.rgb,.6)*(.82+.32*gN(p*.4).g);c*=1.-.6*step(1.055,q)*dcFade(u,.03);c=mix(c,vec3(.03),smoothstep(.60,.78,gN(p*vec2(.7,.9)+.2).g)*.45);s.albedo=c;s.rough=.7;s.dn=gDr(n.xy*.5);
    if(uSeason>2.5)gLitter(p,gCan(p).r*.35,gCan(p).b,s,wp,N);return;}
  if(id==6){ vec2 p=wp.xz,u=vec2(p.x*vGM.y+p.y*vGM.z,-p.x*vGM.z+p.y*vGM.y);vec4 C,n;dcTex(4,u,C,n);float g=gN(p*.23).g,h=gN(p*1.1).g;vec3 c=s.albedo*.92*C.rgb*(.80+.4*g);c=mix(c,vec3(.085,.075,.060),smoothstep(.40,.72,g*.4+h*.6)*.62);c*=1.-.5*step(1.50,abs(fract(u.x/3.05)-.5)*3.05)*dcFade(u,.04);s.albedo=c;s.rough=.92;s.dn=gDr(n.xy);vec3 can=gCan(p);gLitter(p,can.r*(uSeason>2.5?1.35:uSeason<.5?.35:.06),can.b,s,wp,N);if(uSeason>.5&&uSeason<1.5)gPetals(p,can.g*1.3,s);return;}
  if(id>=31&&id<=34){vec2 u=wp.xz;float f=dcFade(u,.05);float w=dcN(u*.19).g*.55+dcN(u*1.1).g*.25+mix(.1,dcN(u*2.9).a*.2,f);float k=smoothstep(id<33?.25:.22,id<33?.36:.33,w);vec4 C=dcTexC(3,u);k*=mix(1.,smoothstep(.30,.52,1.-C.a+k*.35),.55*f);float cr=smoothstep(.0,.02,abs(dcN(u*.31).g-.5));k*=mix(1.,.35+.65*cr,f*.7);s.albedo=mix(vec3(.075,.077,.08),s.albedo*(.86+.2*dcN(u*.7).g),mix(.30,1.,k));s.rough=.72;s.h=0.;return;}
  if(id==46){vec2 p=wp.xz;float f=dcFade(p,.012),k=dcN(p*9.3).a,g=dcN(p*.21).g,h=dcN(p*1.7).g;s.albedo*=(.86+.28*g)*(.94+.12*h)*mix(1.,.72+.56*k,f);s.rough=.92;s.h=.0015*k*f;vec3 can=gCan(p);gLitter(p,can.r*(uSeason>2.5?.4:.05),can.b,s,wp,N);return;} /* poured rubber crumb */
  if(id==47){vec2 p=wp.xz;float br,w=dcN(p*1.3).g*.6+dcN(p*5.1).g*.4;vec3 g=gTurf(p,gMac(p),gCan(p).r,0.,br);s.albedo=mix(g,s.albedo*.92,smoothstep(.22,.42,w)*.85);s.rough=.95;s.dn=vec3(0.);return;} /* paint on grass */
  if(id==48){vec2 p=wp.xz;vec4 C=dcTexC(0,p*1.7);float f=dcFade(p,.02),k=dcN(p*11.7).a,g=dcN(p*.13).g,h=dcN(p*.9).g;s.albedo*=(.86+.28*g)*(.92+.16*h)*mix(vec3(1.),C.rgb,.55)*mix(1.,.70+.60*k,f*.8);s.rough=.95;s.ao=.92;return;} /* artificial turf with its rubber grains */
  gSurf(id,wp,N,V,s);}`, surface: 's.albedo=vCol;gMark(int(vGM.x+.5),vWp,N,V,s);' });
const up = new Int8Array([0, 127, 0, 0]);
function geo(d, pre, y0, y1) {
  const b = d.bufs; if (!b[pre + 'idx']) return null; const g = new THREE.BufferGeometry(), P = new THREE.InterleavedBuffer(b[pre + 'pos'].array, 4); g.setAttribute('position', new THREE.InterleavedBufferAttribute(P, 3, 0)); g.setAttribute('aMat', new THREE.InterleavedBufferAttribute(P, 1, 3));
  if (b[pre + 'nrm']) { const N = new THREE.InterleavedBuffer(b[pre + 'nrm'].array, 4); g.setAttribute('normal', new THREE.InterleavedBufferAttribute(N, 3, 0, true)); g.setAttribute('aAux', new THREE.InterleavedBufferAttribute(N, 1, 3, true)); }
  g.setAttribute('aCol', new THREE.BufferAttribute(b[pre + 'col'].array, 4, true)); g.setIndex(new THREE.BufferAttribute(b[pre + 'idx'].array, 1));
  const Q = 1 / d.meta.q, c = (y0 + y1) / 2 * Q; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, c, 0), Math.hypot(128 * Math.SQRT2, (y1 - y0) / 2) * Q + 2); return g;
}
/** surfaces and lines of another module's tile (buffers mpos, mcol, midx as in the ground's own files), drawn just above the paint on the ground */
let overMat; export function groundLayer(d) {
  const m = d.meta, g = geo(d, 'm', m.y0 - 1, m.y1 + 1); if (!g) return null; if (!overMat) { const b = markMaterial(); overMat = b.clone(); overMat.onBeforeCompile = b.onBeforeCompile; overMat.customProgramCacheKey = b.customProgramCacheKey; overMat.polygonOffsetFactor = -3; overMat.polygonOffsetUnits = -12; }
  const o = new THREE.Mesh(g, overMat); o.position.set(m.x, 0, m.z); o.scale.setScalar(m.q); return o;
}
/** where a tile has water and how high it stands, or null */
export function waterIn(d) {
  const p = d.bufs.pos?.array, q = d.meta.q; if (!p) return null; let a = 1e9, b = -1e9, c = 1e9, e = -1e9, y = 0, n = 0;
  for (let i = 0; i < p.length; i += 4) if ((p[i + 3] & 63) === 19) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); c = Math.min(c, p[i + 2]); e = Math.max(e, p[i + 2]); y += p[i + 1]; n++; }
  return n ? { x0: d.meta.x + a * q, x1: d.meta.x + b * q, z0: d.meta.z + c * q, z1: d.meta.z + e * q, y: y / n * q } : null;
}
/** exact height lookup on the visible triangles, 2 m buckets, built on first use */
export class Nav {
  constructor(d, pre) { const b = d.bufs; this.p = b[pre + 'pos'].array; this.ix = b[pre + 'idx'].array; this.cx = d.meta.x; this.cz = d.meta.z; this.q = d.meta.q; }
  build() {
    const S = 128, p = this.p, ix = this.ix, q = this.q / 2, n = ix.length / 3, cnt = new Uint32Array(S * S + 1), keep = [];
    const c = v => v < 0 ? 0 : v > S - 1 ? S - 1 : v | 0;
    const each = f => { for (let t = 0; t < n; t++) { const a = ix[t * 3] * 4, b = ix[t * 3 + 1] * 4, e = ix[t * 3 + 2] * 4, ax = p[a], az = p[a + 2], bx = p[b], bz = p[b + 2], ex = p[e], ez = p[e + 2]; if ((bz - az) * (ex - ax) - (bx - ax) * (ez - az) < 2) continue;
      const i0 = c(Math.min(ax, bx, ex) * q + 64), i1 = c(Math.max(ax, bx, ex) * q + 64), j0 = c(Math.min(az, bz, ez) * q + 64), j1 = c(Math.max(az, bz, ez) * q + 64); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * S + i, t); } };
    each(k => { cnt[k + 1]++; }); for (let k = 0; k < S * S; k++) cnt[k + 1] += cnt[k]; const list = new Uint32Array(cnt[S * S]), at = cnt.slice(); each((k, t) => { list[at[k]++] = t; }); this.cell = cnt; this.list = list;
  }
  /** highest surface at x,z not above lim; NaN if none */
  y(x, z, lim) {
    if (!this.cell) this.build(); const p = this.p, ix = this.ix, X = (x - this.cx) / this.q, Z = (z - this.cz) / this.q, i = Math.min(127, Math.max(0, (x - this.cx) / 2 + 64 | 0)), j = Math.min(127, Math.max(0, (z - this.cz) / 2 + 64 | 0)), k = j * 128 + i; let best = NaN;
    for (let o = this.cell[k], e = this.cell[k + 1]; o < e; o++) { const t = this.list[o] * 3, a = ix[t] * 4, b = ix[t + 1] * 4, c = ix[t + 2] * 4, ax = p[a], az = p[a + 2], v0x = p[b] - ax, v0z = p[b + 2] - az, v1x = p[c] - ax, v1z = p[c + 2] - az, dx = X - ax, dz = Z - az, D = v0x * v1z - v1x * v0z, u = (dx * v1z - v1x * dz) / D, v = (v0x * dz - dx * v0z) / D; if (u < -.002 || v < -.002 || u + v > 1.002) continue;
      const y = (p[a + 1] + u * (p[b + 1] - p[a + 1]) + v * (p[c + 1] - p[a + 1])) * this.q; if (y <= lim && !(y <= best)) best = y; }
    return best;
  }
}
/** draws the near ground from straight above into uGA (what it is) and uGH (how high it is); redrawn when the camera has moved a few metres */
class GroundMap {
  constructor(r) {
    this.r = r; this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.cam = new THREE.Camera(); this.m = new Map(); this.dirty = true; this.c = new THREE.Vector2(1e9, 1e9); this.ver = 0;
    const vs = 'in vec3 position;in vec4 aCol;in float aMat;uniform mat4 modelMatrix;uniform vec4 uGR;flat out float vM;flat out float vW;out float vY;void main(){vec4 w=modelMatrix*vec4(position,1.);vM=mod(aMat,64.);vW=aCol.r>aCol.g?1.:0.;vY=w.y;gl_Position=vec4((w.xz-uGR.xy)*uGR.z*2.-1.,-w.y*.004,1.);}', o = { glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uGR: GM.uGR } };
    this.mA = new THREE.RawShaderMaterial({ ...o, vertexShader: vs, fragmentShader: 'precision highp float;flat in float vM;flat in float vW;out vec4 o;void main(){int i=int(vM+.5);o=vec4(i==17?1.:0.,i==18||i==39?1.:0.,i==14||i==17||i==18||i==19||i==39||i==28?0.:1.,0.);}' });
    this.mH = new THREE.RawShaderMaterial({ ...o, vertexShader: vs, fragmentShader: 'precision highp float;in float vY;out vec4 o;void main(){o=vec4(vY,0.,0.,1.);}' });
    this.A = new THREE.WebGLRenderTarget(GRES, GRES, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace });
    this.H = new THREE.WebGLRenderTarget(GRES, GRES, { format: THREE.RedFormat, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    this.O = new THREE.WebGLRenderTarget(64, 64, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); GM.uGA.value = this.A.texture; GM.uGH.value = this.H.texture;
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.occ = new THREE.Mesh(q, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, uniforms: { uGA: GM.uGA, uCan: GM.uCan, uGR: GM.uGR, uMapR: GM.uMapR }, vertexShader: 'in vec3 position;void main(){gl_Position=vec4(position,1.);}', fragmentShader: 'precision highp float;uniform sampler2D uGA,uCan;uniform vec4 uGR,uMapR;out vec4 o;void main(){vec2 u=gl_FragCoord.xy/64.;vec2 p=u/uGR.z+uGR.xy;vec4 c=texture(uCan,(p-uMapR.xy)*uMapR.zw);o=vec4(textureLod(uGA,u,4.).r*8.,c.r*3.,c.g*3.,1.);}' })); this.occ.frustumCulled = false; this.os = new THREE.Scene(); this.os.add(this.occ);
    // bare rings round trunks, added on top
    const g = this.dg = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); this.db = new THREE.InstancedBufferAttribute(new Float32Array(600 * 3), 3); this.db.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iT', this.db); g.instanceCount = 0;
    const d = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uGR: GM.uGR }, vertexShader: 'in vec3 position;in vec3 iT;uniform vec4 uGR;out vec2 q;void main(){q=position.xy;gl_Position=vec4((iT.xy+position.xy*iT.z-uGR.xy)*uGR.z*2.-1.,0.,1.);}', fragmentShader: 'precision highp float;in vec2 q;out vec4 o;void main(){o=vec4(0.,0.,0.,1.-smoothstep(.35,1.,length(q)));}' })); d.frustumCulled = false; this.ds = new THREE.Scene(); this.ds.add(d);
  }
  async trees() { const d = await loadTrees().catch(() => null); if (!d) return; this.t = { P: d.bufs.pos.array, D: d.bufs.dim.array, x0: d.meta.x0, z0: d.meta.z0, m: new Map(d.meta.tiles.map(q => [q[0] + '_' + q[1], q])) }; this.dirty = true; }
  add(k, src) { const o = new THREE.Mesh(src.geometry); o.position.copy(src.position); o.scale.copy(src.scale); o.updateMatrixWorld(true); o.frustumCulled = false; this.m.set(k, o); this.scene.add(o); this.dirty = true; }
  remove(k) { const o = this.m.get(k); if (o) { this.scene.remove(o); this.m.delete(k); } }
  update(p) {
    if (!this.dirty && Math.abs(p.x - this.c.x) < 7 && Math.abs(p.z - this.c.y) < 7) return; if (this.dirty && this.last && performance.now() - this.last < 120) return; this.last = performance.now(); this.dirty = false;
    const S = GSIZE, x = Math.round(p.x / 1.5) * 1.5, z = Math.round(p.z / 1.5) * 1.5, r = this.r; this.c.set(x, z); GM.uGR.value.set(x - S / 2, z - S / 2, 1 / S, GM.uGR.value.w);
    for (const o of this.m.values()) o.visible = Math.abs(o.position.x - x) < 128 + S / 2 && Math.abs(o.position.z - z) < 128 + S / 2;
    let n = 0; if (this.t) { const { P, D, x0, z0, m } = this.t, a = this.db.array, i0 = Math.floor((x - S / 2) / TILE), i1 = Math.floor((x + S / 2) / TILE), j0 = Math.floor((z - S / 2) / TILE), j1 = Math.floor((z + S / 2) / TILE);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const q = m.get(i + '_' + j); if (!q) continue; for (let k = q[2], e = q[2] + q[3]; k < e && n < 600; k++) { const X = x0 + P[k * 2] / 8, Z = z0 + P[k * 2 + 1] / 8; if (Math.abs(X - x) > S / 2 + 2 || Math.abs(Z - z) > S / 2 + 2) continue; a[n * 3] = X; a[n * 3 + 1] = Z; a[n * 3 + 2] = .45 + D[k * 4 + 2] * .01 * 1.6 + D[k * 4 + 1] * .1 * .09; n++; } } this.db.needsUpdate = true; } this.dg.instanceCount = n;
    const old = r.getRenderTarget(), cc = r.getClearColor(this._c ||= new THREE.Color()).clone(), ca = r.getClearAlpha(), ac = r.autoClear; r.autoClear = false;
    r.setClearColor(0, 0); this.scene.overrideMaterial = this.mA; r.setRenderTarget(this.A); r.clear(); const gen = this.A.texture.generateMipmaps; this.A.texture.generateMipmaps = !n; r.render(this.scene, this.cam); this.A.texture.generateMipmaps = gen; if (n) r.render(this.ds, this.cam);
    this.scene.overrideMaterial = this.mH; r.setRenderTarget(this.H); r.clear(); r.render(this.scene, this.cam); r.setRenderTarget(this.O); r.render(this.os, this.cam);
    r.setRenderTarget(old); r.setClearColor(cc, ca); r.autoClear = ac; const v = ++this.ver, X = x - S / 2, Z = z - S / 2, buf = new Uint8Array(64 * 64 * 4);
    r.readRenderTargetPixelsAsync(this.O, 0, 0, 64, 64, buf).then(() => { if (v === this.ver) this.occD = { x: X, z: Z, d: buf }; }).catch(() => {});
  }
}
export default {
  name: 'ground', busy: true, list: [],
  async init(app) {
    this.app = app; const self = this, gm = this.map = new GroundMap(app.renderer); this.mirror = new WaterMirror(app); gm.trees(); const tl = new THREE.TextureLoader(), tx = async (k, u) => { const t = await tl.loadAsync('data/groundfar/' + u); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = 4; t.needsUpdate = true; GM[k].value = t; gm.dirty = true; }; GM.uMac.value = GM.uCan.value = new THREE.DataTexture(new Uint8Array([128, 100, 0, 255]), 1, 1); GM.uMac.value.needsUpdate = true;
    const humps = byTile((await fetch('data/humps.json').then(r => r.ok ? r.json() : null).catch(() => null))?.humps || []);
    const maps = Promise.all([tx('uMac', 'macro.webp'), tx('uCan', 'canopy.webp')]).catch(e => console.error('ground maps', e));
    this.layer = app.tiles.register({ name: 'ground', dir: 'ground', radius: 620, build(d, i, j, group) {
      const m = d.meta, hp = humps.get(tkey(i, j)); if (hp) { const a = new Nav(d, ''), e = d.bufs.didx && new Nav(d, 'd'); raise(d, hp, (x, z) => { const y = a.y(x, z, 1e9), w = e ? e.y(x, z, 1e9) : NaN; return w === w && !(y > w) ? w : y === y ? y : app.terrainY(x, z); }); }
      const nav = new Nav(d, ''), add = (pre, mt, y0, y1) => { const g = geo(d, pre, y0, y1); if (!g) return null; const o = new THREE.Mesh(g, mt); o.position.set(m.x, 0, m.z); o.scale.setScalar(m.q); group.add(o); return o; };
      const main = add('', groundMaterial(), m.y0 - 1, m.y1 + 1); if (main) gm.add(tkey(i, j), main); const dk = add('d', groundMaterial(), m.y0 - 1, m.y1 + 2); if (dk) app.shadow.add(dk); const mk = add('m', markMaterial(), m.y0 - 1, m.y1 + 1); if (mk) mk.renderOrder = 1;
      self.mask(i, j, 255); if (d.bufs.wall) app.colliders.add('ground:' + tkey(i, j), { segs: d.bufs.wall.array }); return { nav, deck: dk ? new Nav(d, 'd') : null, wet: waterIn(d) };
    }, unload(r) { gm.remove(tkey(r.i, r.j)); app.colliders.remove('ground:' + tkey(r.i, r.j)); self.mask(r.i, r.j, 0); } });
    await app.tiles.loadIndex(this.layer); const nd = await loadDCB('data/nav/decks.bin').catch(() => null); if (nd) this.decks = { ...nd.meta, y: nd.bufs.y.array }; app.groundY = (x, z, hint) => this.groundY(x, z, hint);
    this.far().catch(e => console.error('groundfar', e)).then(() => maps).finally(() => { this.busy = false; });
  },
  mask(i, j, v) { maskTex.image.data[(j - J0) * NI + i - I0] = v; maskTex.needsUpdate = true; },
  setSurface(v) { for (const m of [this.farG, this.farS]) if (m) m.visible = v; },
  /** y of the walkable surface. hint = current feet height: picks the bridge deck or the road under it. Without a hint the top surface wins. */
  groundY(x, z, hint) {
    const o = this.layer.recs.get(tkey(Math.floor(x / TILE), Math.floor(z / TILE)))?.out; const lim = hint === undefined ? 1e9 : hint + .8; if (!o?.nav) { const D = this.decks; if (D) { const a = (x - XMIN) / D.step | 0, b = (z - ZMIN) / D.step | 0; if (a >= 0 && b >= 0 && a < D.w && b < D.h) { const y = D.y[b * D.w + a]; if (y > -32768 && y * D.scale <= lim) return y * D.scale; } } return this.app.terrainY(x, z); }
    if (o.deck) { const y = o.deck.y(x, z, lim); if (y === y) return y; } let y = o.nav.y(x, z, lim); if (y !== y) y = o.nav.y(x, z, 1e9); return y === y ? y : this.app.terrainY(x, z);
  },
  async far() { this.farG = await this.farMesh('mesh.bin', 'in.webp'); this.farMesh('dca.bin', 'dca.webp').then(m => { if (m) { this.farS = m; m.visible = this.farG.visible; } }).catch(e => console.error('groundfar dca', e)); }, // the start does not wait for the bank
  /** the ground seen from far: mesh.bin with the pictures of the city and its surroundings, dca.bin with that of the Virginia bank down to the airport */
  async farMesh(file, pic) {
    const d = await loadDCB('data/groundfar/' + file); if (!d) return; const g = new THREE.BufferGeometry(), b = d.bufs; g.setAttribute('position', new THREE.BufferAttribute(b.pos.array, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.nrm.array, 4, true)); g.setAttribute('aTile', new THREE.BufferAttribute(b.tile.array, 2)); g.setIndex(new THREE.BufferAttribute(b.idx.array, 1));
    const L = new THREE.TextureLoader(), T = async u => { const t = await L.loadAsync('data/groundfar/' + u); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
    const [tin, tout] = await Promise.all([T(pic), this.tout ||= T('out.webp')]), r = d.meta;
    const farMat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff }), { key: 'groundfar2', uniforms: { uFarIn: { value: tin }, uFarOut: { value: tout }, uRin: { value: new THREE.Vector4(...r.in) }, uRout: { value: new THREE.Vector4(...r.out) }, uMaskT: { value: maskTex }, ...GM, ...WU },
      vertexPars: 'attribute vec2 aTile;uniform sampler2D uMaskT;', vertex: 'if(aTile.x<200.&&texelFetch(uMaskT,ivec2(aTile),0).r>.5)transformed=vec3(0.,-9e9,0.);',
      fragmentPars: GLSL.replace('\nvarying vec3 vCol;flat varying vec4 vGM;varying float vAux;\n', 'vec3 vCol=vec3(0.);vec4 vGM=vec4(0.,1.,0.,0.);float vAux=1.;\n') + 'uniform sampler2D uFarIn,uFarOut;uniform vec4 uRin,uRout;', surface: `vec2 a=(vWp.xz-uRin.xy)*uRin.zw,b=(vWp.xz-uRout.xy)*uRout.zw;bool ins=min(a.x,a.y)>0.&&max(a.x,a.y)<1.;vec4 cI=texture(uFarIn,a),cO=texture(uFarOut,b);vec3 c=ins?cI.rgb:cO.rgb;
        float wa=smoothstep(.02,.06,c.b-c.r)*step(c.r,.12)*step(vWp.y,.9);s.albedo=c*(.9+.2*dcN(vWp.xz*.013).g);s.rough=.95;
        if(ins){vec3 mac=gMac(vWp.xz),cn=gCan(vWp.xz);float br;float gk=mac.b*smoothstep(1.02,1.10,c.g/max(c.r,.001));vec3 t=gTurf(vWp.xz,mac,cn.r,0.,br);t=mix(t,GSOIL*1.2,br*.8);float au=cn.r*(uSeason>2.5?.62:uSeason<.5?.12:0.);t=mix(t,mix(vec3(.36,.21,.05),vec3(.26,.085,.03),cn.b),au);if(uSeason>.5&&uSeason<1.5)t=mix(t,vec3(.62,.46,.48),cn.g*.4);s.albedo=mix(s.albedo*mix(1.,mac.r*2.,.8),t,gk);}
        else if(c.g>c.r*1.05)s.albedo*=uSeason<.5?vec3(1.15,.90,.95):uSeason>2.5?vec3(1.15,.88,.9):vec3(.92,.86,.9);
        if(wa>.5){vec3 al=vec3(.026,.068,.078);Surf w=s;w.albedo=al;gWater(vWp,N,V,1.,w);s.albedo=w.albedo;s.sun=w.sun;s.emit=w.emit;s.rough=w.rough;s.ao=0.;s.n=w.n;N=vec3(0.,0.,1.);}` });
    const m = new THREE.Mesh(g, farMat); m.frustumCulled = false; m.position.y = -.12; this.app.scene.add(m); m.updateMatrixWorld(true); return m;
  },
  update(dt, app) { if (app.underground) return; app.camera.getWorldPosition(this._p ||= new THREE.Vector3()); this.map.update(this._p); this.mirror.update(dt, this._p, this.waterLevel(this._p.x, this._p.z)); },
  /** height of the nearest water within 350 m of a place, or null */
  waterLevel(x, z) { let best = 350, y = null; for (const r of this.layer.recs.values()) { const w = r.out?.wet; if (!w) continue; const d = Math.hypot(Math.max(w.x0 - x, 0, x - w.x1), Math.max(w.z0 - z, 0, z - w.z1)); if (d < best) { best = d; y = w.y; } } return y; },
};

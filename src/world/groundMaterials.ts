// Ground materials: scanned surfaces (scans.ts) under a story of use. They need only position + normal: everything is looked up by world x,z.
// Optional vertex colour on `road` (kerb-to-kerb meshes that know their lanes): r = lane number / 16 counted from the kerb (0 at the kerb, 1/16 at the first lane line...),
// g = how strong tyre tracks are (0 in junctions, 1 on links), b = 0 old and pale ... 1 fresh and dark. Without colours the road is plain asphalt.
// `paint` takes its colour from vertex colour, and its worn edges from aEdge (ground/decals.ts), which `iron` (covers, grates, patches, tactile tiles) needs too.
// Dirt along walls and kerbs comes from ground/plan.ts. The alpha they write says how much of a mirror wet ground is, for post.ts.
import * as THREE from 'three';
import { G } from '../core/shared';
import type { Quality } from '../core/types';
import { BLADE_GLSL, bladeReach } from './ground/blades';
import { PLAN_GLSL, Plan } from './ground/plan';
import { groundTextures } from './ground/textures';
import { RIPPLES } from './ground/wet';
import { SCAN_GLSL, scans } from './scans';

/** For blades and lawn alike, so that both have one colour. SEE = how a stage reads a texture. */
const LAWN = /* glsl */`
uniform sampler2D tMacro; ${PLAN_GLSL}
/** The plan at p, fading out towards its border: r grass, g road, b buildings. */
float planned(vec2 u){ vec2 e=min(u,1.-u); return uPlan.w*smoothstep(0.,.07,min(e.x,e.y)); }
vec4 plan(vec2 p){ vec2 u=(p-uPlan.xy)*uPlan.z; return textureLod(tPlan,u,0.)*planned(u); }
/** Share of grass within a metre or two: low at the corners people cut. */
float wideGrass(vec2 p){ vec2 u=(p-uPlan.xy)*uPlan.z; return mix(1.,textureLod(tPlan,u,3.2).r,planned(u)); }
/** Lawn at p: x = dry, y = lush, z = worn to the soil. */
vec3 lawn(vec2 p,float wide){ vec4 m=SEE(tMacro,p/83.), m2=SEE(tMacro,p/17.+.3), m3=SEE(tMacro,p/4.1);
  float worn=smoothstep(.68,.86,m2.g*.55+m3.g*.5), rim=smoothstep(.36,.66,1.-wide+.55*(m3.g-.5)); return vec3(clamp(smoothstep(.47,.80,m.r*.4+m2.g*.35+m3.r*.25)+rim*.35,0.,1.),smoothstep(.36,.66,m2.r*.5+m3.b*.5),max(worn,rim)); }
vec3 turf(vec3 k){ return mix(mix(vec3(.086,.112,.030),vec3(.058,.090,.022),k.y),vec3(.168,.150,.062),k.x*.55); }
`;
const PARS = /* glsl */`
varying vec3 vWp, vWn; varying vec4 vEdge;
uniform sampler2D tStory; uniform float uWet,uRain,uTime; uniform int uKind;
${RIPPLES}
${SCAN_GLSL}
float gSheen=1.; vec3 gCol; vec2 gN; float gRough,gPool,gAo,gSoak,gFilm,gH; // share of the sheen a closed surface would have, colour, slope, roughness, puddle 0..1, cavity, how much water darkens it, how smooth a film of water lies on it, height of the grain
mat2 turn(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
/** Standing water: low spots fill first and empty last. lo = height field 0..1 */
void pool(float lo,float share){ float lvl=uWet*share; gPool=smoothstep(lvl+.045,lvl-.045,lo)*smoothstep(.05,.3,uWet); }
/** soft-edged line of half width w at distance d, never thinner than the pixel */
float line(float d,float w,float px){ return clamp((w-abs(d))/max(px,1e-4)+.5,0.,1.)*min(1.,2.*w/max(px,1e-4)); }
/** Which way x,z has to go for e to grow, and how fast. */
vec2 uphill(float e,vec2 dx,vec2 dy){ float a=dFdx(e),b=dFdy(e),d=dx.x*dy.y-dx.y*dy.x; return abs(d)<1e-12?vec2(0.):vec2(a*dy.y-b*dx.y,b*dx.x-a*dy.x)/d; }
/** A scan laid at p, w metres across: its light and shade on a colour of our own. */
void lay(int k,vec3 mean,vec2 p,float w,vec3 tint,float bump,vec2 dx,vec2 dy){ vec4 a=scanColorGrad(k,p/w,dx/w,dy/w), d=scanDetailGrad(k,p/w,dx/w,dy/w); gCol=tint*a.rgb/mean; gN=d.xy*bump; gRough=d.z; gH=d.w; }
`;
const ASPHALT = /* glsl */`
void asphalt(vec2 p,float dist){
  vec4 m=texture2D(tMacro,p/97.), m2=texture2D(tMacro,p.yx/31.+.4), s=texture2D(tStory,turn(.6)*p/13.), s2=texture2D(tStory,turn(-1.1)*p/37.+.21); mat2 R=turn(.35); vec2 uv=R*p/3.;
  vec3 a=scanColor(SC_ASPHALT,uv).rgb/SM_ASPHALT; vec4 d=scanDetail(SC_ASPHALT,uv); float age=clamp(.5+(m.r-.5)*1.5+(m2.r-.5)*.8,0.,1.), sl=.8;
#ifndef LOW
  // where the road is old, the same asphalt with its cracks
  float old=smoothstep(.50,.62,s2.b*.6+age*.45); if(old>.01){ mat2 Q=turn(-.7); vec2 v=Q*p/3.4+.3, vx=Q*dFdx(p)/3.4, vy=Q*dFdy(p)/3.4; vec4 d2=scanDetailGrad(SC_CRACKED,v,vx,vy); a=mix(a,scanColorGrad(SC_CRACKED,v,vx,vy).rgb/SM_CRACKED,old); d=mix(d,vec4(d2.xy*Q,d2.zw),old); }
#endif
  // from a moving bus the grain further off would only flicker
  float calm=smoothstep(3.,16.,dist); a=mix(vec3(1.),a,mix(1.15,.72,calm)); sl*=mix(1.,.55,calm); vec3 c=mix(vec3(.060,.062,.065),vec3(.122,.121,.117),age)*max(a,.1); c*=.90+.20*s.b; c=mix(c,c*vec3(1.05,1.,.93),s2.b);
  c*=1.-.45*s.r*smoothstep(.40,.65,s2.b); c*=1.-.34*s.g*smoothstep(.45,.7,s2.a); gRough=clamp(.90+(d.z-.77)*.5,.6,1.);
  if(uKind==ROAD){ float lane=vColor.r*16., u=fract(lane)-.5, k=vColor.g, tr=exp(-pow(abs(abs(u)-.255)*9.,2.)), mid=exp(-u*u*60.), id=fract(sin((floor(lane)+floor(vColor.b*40.)*7.)*12.9)*437.5);
    vec4 st=texture2D(tMacro,vec2(lane*.31+vColor.b*5.,dot(p,vec2(.8,1.27))/170.)); // long streaks along the lane
    c=mix(c,vec3(.050,.051,.053)*max(a,.1),vColor.b*.7*step(vColor.b,.99)); c*=1.+k*((id-.5)*.16+(st.b-.5)*.34); c*=1.-k*(.55+.9*s2.b*m2.a)*(.17*tr+.20*mid*(.4+.6*s.b)); c=mix(c,vec3(dot(c,vec3(.33))),.4*k*tr); sl*=1.-.4*k*tr; gRough-=.12*k*tr; }
  float low=0.;
#ifndef LOW
  if(vWp.y<.6){ vec4 pl=plan(p); float w=planned((p-uPlan.xy)*uPlan.z), rim=smoothstep(.015,.47,w-pl.g)*w; if(rim>0.){ // the gutter: dust, tyre rubber, leaves blown together, and where rain stands
      float dust=rim*(.35+.75*m2.a)*(.6+.8*s.b); c=mix(c,vec3(.112,.098,.078)*(.6+.4*a),clamp(dust,0.,1.)*.62); low=rim*.30;
      float fall=smoothstep(.50,.80,wideGrass(p)*1.3+(s2.a-.5)*.9+rim*.25)*smoothstep(.1,.5,rim); if(fall>.01){ vec2 v=turn(2.1)*p/1.7, vx=turn(2.1)*dFdx(p)/1.7, vy=turn(2.1)*dFdy(p)/1.7; vec4 l=scanColorGrad(SC_LITTER,v,vx,vy); float on=smoothstep(.62,.74,l.a+.22*fall); c=mix(c,l.rgb*1.35,on*.85); } } }
#endif
  gCol=c; gN=(d.xy*R)*sl; gAo=mix(.80+.40*d.w,1.,smoothstep(8.,40.,dist)); gSoak=1.; gFilm=.42+.42*s2.a+low; gH=d.w;
  pool(s.a*.62+m2.a*.25+s2.a*.13+(1.-d.w)*-.03+.03-low*.55,.44);
}`;
/** Which body each material uses. All write gCol, gN, gRough, gPool, gAo, gSoak, gFilm from world position. */
const BODY: Record<string, string> = {
  road: '', // asphalt and nothing else
  paint: /* glsl */`vec3 road=gCol; vec4 s=texture2D(tStory,p.yx/7.), m=texture2D(tMacro,p/23.), m3=texture2D(tMacro,p/2.9); float e=9., far=smoothstep(9.,32.,dist);
  #ifndef LOW
    e=min(vEdge.y-abs(vEdge.x),min(vEdge.z,vEdge.w));
  #endif
    // melted on, millimetres thick: the stones come through first, the rim crumbles, tyres leave their grey
    float wear=clamp(.20+.75*m.r+.35*(s.b-.5)+.5*(m3.g-.5),0.,1.), T=mix(1.06,.62,wear), on=1.-smoothstep(T-.07,T+.07,gH+.55*s.r); on=mix(on,.93-.22*wear,far);
    float rim=e-.016*(gH*1.4+m3.r-.6)*(.4+wear); on*=mix(smoothstep(-.001,.004,rim),1.,far);
    vec3 pc=vColor.rgb*.86*(.90+.20*gH)*mix(vec3(1.),vec3(.70,.67,.62),clamp(m.g*.55+.5*(m3.b-.35)+.25*wear,0.,1.)); pc*=mix(1.-.30*smoothstep(.022,.0,e),1.,far); gCol=mix(road*mix(.86,1.,far),pc,on);
    gN*=1.-.55*on; if(dist<16.) gN-=uphill(e,dx,dy)*smoothstep(.016,.002,e)*step(-.5,e)*.55*on*smoothstep(16.,8.,dist); gRough=mix(gRough,.58+.2*m3.r,on); gSoak=mix(1.,.30,on); gPool*=1.-.55*on; gAo=mix(gAo,1.,on);`,
  walk: /* glsl */`vec4 m=texture2D(tMacro,p/61.), m2=texture2D(tMacro,p/9.+.5), g=texture2D(tMacro,p/2.3), s=texture2D(tStory,turn(.4)*p/11.);
    vec3 z=hash32(floor(p/72.)); vec2 zl=abs(fract(p/72.)-.5); float px=max(fwidth(p.x),fwidth(p.y)), joint=0.; gSoak=.9; gFilm=.30; // each block of the city has its own paving
    if(z.x<.34){ lay(SC_SLAB,SM_SLAB,p,1.8,mix(vec3(.270,.256,.232),vec3(.345,.330,.300),z.y),.7,dx,dy); vec2 q=vec2(p.x/.6-.5*mod(floor(p.y/.3)+1.,2.),p.y/.3); float h=hash32(floor(q)).x; gCol*=.88+.22*h; gCol*=1.+.22*step(.965,h); }
    else if(z.x<.56){ lay(SC_HERRING,SM_HERRING,p,2.,mix(mix(vec3(.215,.105,.074),vec3(.185,.118,.090),z.y),vec3(.215,.200,.180),step(.62,z.z)*.85),.9,dx,dy); gCol=mix(gCol,gCol*vec3(1.12,.98,.92),g.r); gCol*=.86+.30*m2.a; gFilm=.22; }
    else if(z.x<.70){ lay(SC_GRANITE,SM_GRANITE,p,1.5,mix(vec3(.245,.238,.226),vec3(.305,.292,.270),z.y),.6,dx,dy); vec2 q=floor(p/.3); float h=hash32(q).y; gCol*=.86+.26*h; gCol*=mix(1.,.55,step(.5,z.z)*step(mod(q.x,10.),.5)); gRough+=.2; }
    else { lay(SC_PLASTER2,SM_PLASTER2,p,2.3,mix(vec3(.275,.262,.236),vec3(.350,.336,.304),z.y),.8,dx,dy); vec2 q=p/vec2(1.5), f=abs(fract(q)-.5)*1.5; float b=.75-max(f.x,f.y); // cast on the spot: brushed bays, a smooth border, a joint
      float rake=vnoise1(p.x*140.+3.*g.b)*exp(-dist*.22); gCol*=1.-.10*(rake-.5)*step(.055,b); gCol*=.93+.14*hash32(floor(q)).z; gCol*=1.+.06*smoothstep(.055,.050,b); joint=line(b,.006,px); }
    gCol*=1.-.62*joint; gCol=mix(gCol,vec3(.27,.26,.24)*(.9+.2*g.a),line(.5-max(zl.x,zl.y),.0018,px/72.)); // a course of kerb stones between two pavings
    float grime=smoothstep(.42,.85,m2.r*.6+m.g*.55); gCol*=1.-.32*grime; float green=smoothstep(.52,.8,m2.b*.7+s.b*.35); // algae film
    float gum=smoothstep(.79,.84,texture2D(tMacro,p/1.7+.2).a); gCol*=1.-.30*gum*exp(-dist*.06); gCol*=1.-.35*s.r*smoothstep(.4,.7,m2.r); gCol*=1.-.22*s.g;
  #ifndef LOW
    { vec4 pl=plan(p); float wall=smoothstep(.02,.52,pl.b)*(.55+.7*g.g), soil=smoothstep(.10,.55,pl.r+.5*(g.r-.5)*step(.02,pl.r)); gCol*=1.-.50*clamp(wall,0.,1.); green=max(green,smoothstep(.02,.4,pl.b+pl.r*.6)*(.3+.9*m2.g)); gCol=mix(gCol,vec3(.105,.080,.052)*(.55+.9*gH),soil*.72); gCol*=1.-.16*smoothstep(.02,.5,pl.g)*m2.a; }
  #endif
    gCol*=mix(vec3(1.),vec3(.80,.86,.68),clamp(green,0.,1.)*.75); gRough=clamp(gRough+.06,.45,1.); gAo=.82+.36*gH; gFilm+=.3*(m2.g-.5); pool(m2.r*.50+m.a*.38+.12*gH,.40);`,
  plaza: /* glsl */`vec4 m=texture2D(tMacro,p/71.), m2=texture2D(tMacro,p/11.), g=texture2D(tMacro,p/2.6); vec3 z=hash32(floor(p/110.)+3.);
    if(z.x<.6){ lay(SC_GRANITE,SM_GRANITE,p,2.3,mix(vec3(.330,.306,.275),vec3(.300,.290,.272),z.y),.5,dx,dy); vec2 q=floor(p/.46); float h=hash32(q).x; gCol*=.88+.22*h; vec2 k=mod(q,9.); gCol*=mix(1.,.42,step(min(k.x,k.y),.5)); gRough-=.02; gFilm=.55; }
    else { lay(SC_SLAB,SM_SLAB,p.yx,2.4,vec3(.325,.300,.262),.55,dx.yx,dy.yx); gN=gN.yx; vec2 q=vec2(p.y/.8-.5*mod(floor(p.x/.4)+1.,2.),p.x/.4); float h=hash32(floor(q)).y; gCol*=.86+.26*h; gCol*=mix(vec3(1.),vec3(.72,.60,.52),step(.80,hash32(floor(q)).z)); gFilm=.38; }
    gCol*=1.-.26*smoothstep(.45,.85,m2.r*.6+m.g*.5); gCol*=1.-.28*smoothstep(.78,.84,g.a)*exp(-dist*.06);
  #ifndef LOW
    { vec4 pl=plan(p); gCol*=1.-.38*smoothstep(.02,.52,pl.b)*(.5+.7*g.g); gCol=mix(gCol,vec3(.105,.080,.052),smoothstep(.12,.6,pl.r)*(.3+.5*g.r)); }
  #endif
    gAo=.88+.24*gH; gSoak=.60; gFilm+=.3*(m2.g-.5); pool(m2.r*.55+m.a*.33+.12*gH,.42);`,
  grass: /* glsl */`vec3 k=lawn(p,wideGrass(p)); vec2 uv=turn(.2)*p/1.9;
  { float la=length(dx), lb=length(dy), l=max(la,lb)*.35; dx*=max(1.,l/max(la,1e-6)); dy*=max(1.,l/max(lb,1e-6)); } // grass is soft: a third of the filtering does, at a slant that is most of its price
  mat2 T=turn(.2); vec4 a=scanColorGrad(SC_GRASS,uv,T*dx/1.9,T*dy/1.9), d=scanDetailGrad(SC_GRASS,uv,T*dx/1.9,T*dy/1.9);
  #ifndef LOW
    float near=smoothstep(45.,30.,dist); /* beyond that a scan is one even colour */ if(dist>2.&&near>0.) a=mix(a,scanColorGrad(SC_GRASS,turn(1.3)*p/3.1+.4,turn(1.3)*dx/3.1,turn(1.3)*dy/3.1),smoothstep(2.,12.,dist)*.5*near); // two sizes hide the repeat
  #endif
    vec3 t=a.rgb/SM_GRASS; t=mix(vec3(dot(t,vec3(.4,.4,.2))),t,.55); t*=mix(.62+.76*d.w,1.,smoothstep(6.,40.,dist)); vec3 c=turf(k)*t; float o=0.; gRough=.92; gN=(d.xy*turn(.2))*.9;
    float straw=clamp(k.x*1.1-.25,0.,1.); if(straw>.01){ vec3 l=vec3(1.); if(dist<35.) l=mix(l,scanColorGrad(SC_LAWN,p/2.1,dx/2.1,dy/2.1).rgb/SM_LAWN,smoothstep(35.,22.,dist)); c=mix(c,l*vec3(.128,.110,.052),straw*.70); }
    if(k.z>.02){ vec4 e=scanColorGrad(SC_WORN,p/2.2,dx/2.2,dy/2.2); o=smoothstep(.0,.28,k.z*1.25-d.w*.75); c=mix(c,e.rgb/SM_WORN*vec3(.128,.092,.060),o); gN*=1.-.5*o; }
  #ifndef LOW
    { float off=smoothstep(7.,26.,dist); vec4 f=texture2D(tMacro,turn(.5)*p/4.3); // far off no blade is seen, but tufts, thin spots and seed heads are
      c*=1.+off*((f.g-.5)*.9+(f.b-.5)*.8); c=mix(c,vec3(.150,.140,.064),off*.45*smoothstep(.56,.74,f.a*.6+f.r*.4)); }
  #endif
  #ifdef BLADES_ON
    c*=mix(1.,.74,smoothstep(BLADE_R,5.,dist)*(1.-o)); // between the blades
  #endif
    gCol=c; gSheen=mix(.25,.7,uWet); gAo=1.; gSoak=.50; gFilm=0.; if(uWet>0.) pool(d.w*.25+texture2D(tMacro,p/4.1).a*.35+.40*texture2D(tMacro,p/17.+.3).b,.12+.26*k.z);`,
  kerb: /* glsl */`vec3 N=normalize(vWn); bool top=N.y>.6; vec2 t=normalize(vec2(N.z,-N.x)+1e-5), q=top?p:vec2(dot(p,t),vWp.y); lay(SC_PLASTER2,SM_PLASTER2,q,1.7,vec3(.300,.288,.262),top?.7:0.,dFdx(q),dFdy(q));
    vec4 m=texture2D(tMacro,p/7.), m2=texture2D(tMacro,p/2.1), m3=texture2D(tMacro,q/vec2(1.1,.5)); float px=max(fwidth(q.x)+fwidth(q.y),1e-4); gCol*=.80+.40*m.r; gCol*=1.-.40*smoothstep(.45,.8,m2.g);
    if(!top){ gCol*=mix(.42,1.,smoothstep(-.03,.10,mod(vWp.y+.03,.3))); gCol*=1.-.70*line(abs(fract(q.x/.9)-.5)*.9,.006,px); gCol=mix(gCol,vec3(.040,.040,.042),.62*smoothstep(.60,.74,m3.a)*smoothstep(.35,.65,m.g)); } // tyres have been here
    gCol*=mix(vec3(1.),vec3(.74,.82,.60),smoothstep(.5,.75,m.b)*.8); gRough=.88; gAo=.85+.3*gH; gSoak=.85; gFilm=.45; gPool=top?.25*uWet*smoothstep(.55,.4,m2.a):0.;`,
  concrete: /* glsl */`vec3 N=normalize(vWn),aN=abs(N); vec2 q=aN.y>.7?p:aN.x>aN.z?vWp.zy:vWp.xy; bool wall=aN.y<=.7; if(wall) lay(SC_CONCRETE,SM_CONCRETE,q,3.2,vec3(.330,.316,.284),0.,dFdx(q),dFdy(q)); else lay(SC_PLASTER2,SM_PLASTER2,q,2.6,vec3(.320,.306,.276),.6,dFdx(q),dFdy(q));
    vec4 m=texture2D(tMacro,q/19.), m2=texture2D(tMacro,q/4.3+.2), run=texture2D(tMacro,vec2(q.x/3.7,q.y/41.)); gCol*=(.80+.36*m.r)*(.86+.28*m2.r); if(wall){ float st=smoothstep(.40,.95,run.g*.75+m.g*.35)*(.35+.65*m2.g); gCol*=1.-.42*st; gCol*=mix(vec3(1.),vec3(.76,.84,.64),smoothstep(.58,.8,run.b)); }
    gRough=.90; gAo=1.; gSoak=.75; gFilm=wall?.15:.55; gPool=0.; if(!wall) pool(m2.r*.6+m.a*.4,.34);`,
  iron: /* glsl */`int what=int(vColor.r*255./32.+.5); vec2 q=vEdge.xy, h=vEdge.zw, tx=vec2(cos(vColor.b*6.2831853),-sin(vColor.b*6.2831853)), tz=vec2(-tx.y,tx.x); float px=max(fwidth(q.x),fwidth(q.y)), e=min(h.x-abs(q.x),h.y-abs(q.y)), near=exp(-dist*.05); vec4 m=texture2D(tMacro,p/3.1);
    if(what<2){ bool lid=what==0; float w=lid?.8:.70; vec2 u=(lid?q:q.yx)/w+.5, ux=dFdx(u), uy=dFdy(u); int k=lid?SC_MANHOLE:SC_GRATE; vec4 a=scanColorGrad(k,u,ux,uy), d=scanDetailGrad(k,u,ux,uy); float on=smoothstep(.35,.65,a.a), l=dot(a.rgb,vec3(.33)); // wheels keep iron grey, only the hollows rust
      vec3 c=mix(a.rgb,vec3(l),.62)*(lid?.52:.62); c=mix(c,c*vec3(1.25,.95,.75),smoothstep(.5,.8,m.g)*.6); vec2 n=lid?d.xy:d.yx; gCol=mix(gCol*mix(1.,.72,smoothstep(.0,.2,on)),c,on); gN=mix(gN,(tx*n.x+tz*n.y)*1.2,on); gRough=mix(gRough,clamp(d.z*.75,.35,1.),on); gAo=mix(gAo,1.,on); gSoak=mix(gSoak,.35,on); gPool*=1.-.7*on; }
    else if(what==2){ float t=vColor.g, in_=clamp(.5+(e-.02)/max(px,.004),0.,1.); gCol*=mix(1.,mix(.52,1.34,t*t),in_*.9); gCol*=1.-.55*line(e-.03+.03*(m.r-.5),.018,px)*(.4+.6*m.a); gN+=uphill(e,dx,dy)*smoothstep(.04,.0,abs(e-.03))*(t-.6)*.4*near; } // a trench filled again, its rim sealed with tar
    else if(what==3){ lay(SC_PLASTER2,SM_PLASTER2,p,2.3,vec3(.265,.252,.228)*(.8+.4*vColor.g),.7,dx,dy); gCol*=1.-.30*smoothstep(.45,.8,m.r); float mid=h.y>h.x*1.5?abs(q.y):9., rim=min(e-.012,mid-.004); // steel frame, filled with concrete; two lids if it is long
      float st=line(rim-.010,.013,px), gap=line(rim-.026,.0035,px)+line(e,.005,px); gCol=mix(gCol,vec3(.150,.142,.132)*(.7+.6*m.a),st); gCol*=1.-.75*clamp(gap,0.,1.); gRough=mix(.9,.48,st); vec2 c4=abs(q)-h*vec2(.55,mid<8.?.5:.55); gCol*=1.-.8*(1.-smoothstep(.014,.014+px,length(c4)))*step(.01,near); gAo=1.; gSoak=.8; gFilm=.5; pool(m.r*.5+m.a*.5,.3); }
    else { vec2 u=q/1.8+.5; vec4 a=scanColor(SC_TACTILE,u), d=scanDetail(SC_TACTILE,u); float l=dot(a.rgb,vec3(.5))/.39; gCol=mix(vec3(.400,.262,.040),vec3(.330,.250,.090),m.g)*l*(.82+.3*m.r); gCol=mix(gCol,vec3(.16,.14,.11),smoothstep(.55,.85,m.a)*.6); gN=(tx*d.x+tz*d.y)*.9; gRough=.72; gAo=1.; gSoak=.5; gFilm=.4; pool(m.r*.5+m.a*.5,.25); }`,
};
const KINDS = Object.keys(BODY);
/** After the body: soak, puddles, rings, then hand over to three's lighting. */
const FINISH = /* glsl */`
  float up=smoothstep(.75,.95,normalize(vWn).y), wetIn=uWet*mix(.55,1.,up); gPool*=up;
  gCol*=mix(1.,mix(.90,.58,gSoak),wetIn); gCol=mix(gCol,gCol*vec3(.74,.75,.74),gPool);
  float film=clamp(gFilm,0.,1.)*smoothstep(.25,.9,uWet)*up; gRough=mix(gRough,mix(gRough,.30,.35+.65*gSoak),wetIn); gRough=mix(gRough,.11,film); gRough=mix(gRough,.05,gPool); gN*=mix(1.,.62,wetIn)*(1.-.7*film)*(1.-gPool);
  gCol*=mix(gAo,1.,gPool); float mirror=max(film*.9,gPool);
  if(uRain>.01&&up>0.&&dist<34.){ float k=smoothstep(34.,14.,dist)*uWet; vec3 r=rings(vWp.xz*3.1,uTime,uRain);
#ifndef LOW
    r+=rings(vWp.zx*4.3+11.,uTime*1.13,uRain); r+=rings((vWp.xz+vWp.zx*.3)*6.7+3.,uTime*1.31,uRain)*.6;
#endif
    gN+=r.xy*k*mix(.10,.34,gPool); gCol+=r.z*k*.22; }
`;
/** Blades have their colour from the lawn at their root (vTint): dark at the foot, a pale rib, sun through the tips. */
const BLADE = /* glsl */`float mirror=0., k=vBlade.y; vec3 v=normalize(vWp-cameraPosition); float thru=pow(max(dot(v,uSunDir),0.),3.)*k*.8;
  gCol=vTint*mix(1.,mix(.50,1.30,k)*(1.+.12*(1.-smoothstep(.0,.35,abs(vBlade.x)))),vBlade.z); gCol*=1.+vec3(.9,1.,.35)*thru; gRough=mix(.62,.50,uWet); gSheen=.5; gN=vec2(0.); gCol*=mix(1.,.78,uWet);`;

type Extra = { q: Quality; mirror: boolean; tex: Record<string, THREE.IUniform>; plan: Plan | null };
/** One program for all kinds, which differ by a number: a phone links it several times faster than seven, and the lighting is most of each. Blades have their own. */
function make(name: string, { q, mirror, tex, plan }: Extra, opt: THREE.MeshStandardMaterialParameters = {}) {
  const m = new THREE.MeshStandardMaterial({ name: 'ground', vertexColors: true, ...opt }), blades = name === 'blades';
  const defs = (q.tier === 'low' ? '#define LOW\n' : '#define BLADES_ON\n') + `#define BLADE_R ${bladeReach(q).toFixed(1)}\n`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uWet: G.uWet, uRain: G.uRain, uTime: G.uTime, uKind: { value: KINDS.indexOf(name) }, ...tex, ...(plan?.uniforms ?? { tPlan: { value: null }, uPlan: { value: new THREE.Vector4() } }) }); if (blades) Object.assign(s.uniforms, { uWind: G.uWind, uSunDir: G.uSunDir });
    s.vertexShader = defs + s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp, vWn; ' + (blades ? `attribute vec4 aR; attribute vec3 aT, iP; varying vec3 vTint, vBlade, vBlown; uniform float uTime, uWind;\n#define SEE(t,u) textureLod(t,u,0.)\n${LAWN}` : 'attribute vec4 aEdge; varying vec4 vEdge;'))
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz; ' + (blades ? 'vWn=vBlown;' : 'vWn=mat3(modelMatrix)*objectNormal; vEdge=aEdge;'));
    if (blades) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);').replace('#include <begin_vertex>', BLADE_GLSL);
    const head = blades ? 'varying vec3 vWp, vWn, vTint, vBlade; uniform vec3 uSunDir; uniform float uWet; float gSheen; vec3 gCol; vec2 gN; float gRough;\n' : `#define SEE(t,u) texture2D(t,u)\n#define ROAD ${KINDS.indexOf('road')}\n#define PAINT ${KINDS.indexOf('paint')}\n#define IRON ${KINDS.indexOf('iron')}\n${LAWN}${PARS}float vnoise1(float x){ float i=floor(x),f=x-i; return mix(fract(sin(i*12.99)*4375.5),fract(sin((i+1.)*12.99)*4375.5),f*f*(3.-2.*f)); }\n${ASPHALT}`;
    const body = blades ? BLADE : `vec2 p=vWp.xz, dx=dFdx(p), dy=dFdy(p); if(uKind==ROAD||uKind==PAINT||(uKind==IRON&&vColor.r<.3)) asphalt(p,dist);\n${KINDS.map((k, i) => (BODY[k] && !(k === 'iron' && q.tier === 'low') ? `if(uKind==${i}){ ${BODY[k]} }` : '')).filter(Boolean).join('\nelse ')}\n${FINISH}`;
    // no blade is wide enough to show a soft edge: they take the plain shadow, which is half the price
    if (blades) s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', THREE.ShaderChunk.shadowmap_pars_fragment.replace(/#define SOFT_SUN.*\n/, ''));
    s.fragmentShader = defs + s.fragmentShader.replace('#include <common>', '#include <common>\n#include <color_pars_fragment>\n' + head)
      .replace('#include <color_pars_fragment>\n#include <uv_pars_fragment>', '#include <uv_pars_fragment>')
      .replace('#include <color_fragment>', `float dist=length(vViewPosition);\n${body}\n diffuseColor.rgb=gCol;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(normalize(vWn)+vec3(gN.x,0.,gN.y)),0.)).xyz);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.specularColor*=gSheen; material.specularColorBlended*=gSheen; material.specularF90*=gSheen;')
      // two bits of alpha: one pixel in so many says mirror
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n' + (mirror && !blades ? 'gl_FragColor.a=floor((1.-clamp(mirror,0.,1.))*3.+.999*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))))/3.;' : ''));
  };
  m.customProgramCacheKey = () => `ground-${blades ? 'blades-' : ''}${q.tier}${mirror ? '-mirror' : ''}`;
  return m;
}

/** The materials by name, and the plan they read, which somebody has to feed (ground/dress.ts). Phones get neither covers nor blades nor plan. */
export function createGround(q: Quality, r: THREE.WebGLRenderer) {
  const mirror = THREE.ShaderChunk.tonemapping_pars_fragment.includes('store('); // setTone(true): post.ts finishes the picture and reads alpha. On the bare canvas alpha must stay 1
  const t = groundTextures(q, r), plan = q.tier === 'low' ? null : new Plan(r, q), x: Extra = { q, mirror, plan, tex: { tStory: { value: t.road }, tMacro: { value: t.macro }, ...scans(r, q).uniforms } }, over = (n: number) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -2 * n });
  const under = { depthFunc: THREE.LessDepth }; // see ORDER in ground/dress.ts
  return { plan, road: make('road', x, under), lanes: make('road', x, { ...over(1), ...under }), walk: make('walk', x), plaza: make('plaza', x), grass: make('grass', x), kerb: make('kerb', x), concrete: make('concrete', x), paint: make('paint', x, over(3)), ...(plan && { iron: make('iron', x, over(2)), blades: make('blades', x, { side: THREE.DoubleSide }) }) };
}
export type Ground = ReturnType<typeof createGround>;

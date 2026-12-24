// Ground materials. They need only position + normal: everything is looked up by world x,z.
// Optional vertex colour on `road` (kerb-to-kerb meshes that know their lanes): r = lane number / 16 counted from the kerb (0 at the kerb, 1/16 at the first lane line...),
// g = how strong tyre tracks are (0 in junctions, 1 on links), b = 0 old and pale ... 1 fresh and dark. Without colours the road is plain asphalt.
// Optional vertex colour on `walk`: r = dirt (1 along walls and kerbs). `paint` takes its colour from vertex colour.
import * as THREE from 'three';
import { G } from '../core/shared';
import type { Quality } from '../core/types';
import { groundTextures } from './ground/textures';
import { RIPPLES } from './ground/wet';

const PARS = /* glsl */`
varying vec3 vWp; varying vec3 vWn;
uniform sampler2D tDetail,tStory,tMacro; uniform float uWet,uRain,uTime; uniform int uKind;
${RIPPLES}
vec3 gCol; vec2 gN; float gRough,gPool,gAo,gSoak,gFilm; // colour, slope, roughness, puddle 0..1, cavity, how much water darkens it, how smooth a film of water lies on it
vec2 slope(vec4 t){ return t.xy*2.-1.; }
mat2 turn(float a){ float c=cos(a),s=sin(a); return mat2(c,s,-s,c); }
/** Standing water: low spots fill first and empty last. lo = height field 0..1 */
void pool(float lo,float share){ float lvl=uWet*share; gPool=smoothstep(lvl+.045,lvl-.045,lo)*smoothstep(.05,.3,uWet); }
/** soft-edged line of half width w at distance d, never thinner than the pixel */
float line(float d,float w,float px){ return clamp((w-abs(d))/max(px,1e-4)+.5,0.,1.)*min(1.,2.*w/max(px,1e-4)); }
`;
const ASPHALT = /* glsl */`
void asphalt(vec2 p,float dist){
  vec4 m=texture2D(tMacro,p/97.), m2=texture2D(tMacro,p.yx/31.+.4), d=texture2D(tDetail,p/1.6);
  vec4 s=texture2D(tStory,turn(.6)*p/13.); vec4 s2=texture2D(tStory,turn(-1.1)*p/37.+.21);
#ifndef LOW
  vec4 e=texture2D(tDetail,turn(.9)*p/3.7+.3); d=mix(d,e,.25+.35*smoothstep(.4,.6,m2.g)); // two scales, unevenly mixed, hide the repeat
#endif
  float near=exp(-dist*.05);
  float tone=.62+.62*d.b; float age=clamp(.5+(m.r-.5)*1.5+(m2.r-.5)*.7,0.,1.);
  vec3 c=mix(vec3(.066,.069,.074),vec3(.124,.125,.124),age)*tone; c*=.88+.26*s.b; c=mix(c,c*vec3(1.03,1.,.96),s2.b);
  float slopeK=.55*near;
#ifndef LOW
  // squares cut out and filled again, each with a dark sealed edge
  vec2 q=turn(.45)*p/vec2(19.,13.); vec2 i=floor(q); vec3 h=hash32(i); vec2 half_=vec2(.5+1.5*h.y,.7+2.6*fract(h.x*9.)), o=(q-i-.5)*vec2(19.,13.)-(h.xy-.5)*vec2(9.,5.); vec2 a=abs(o)-half_; float edge=max(a.x,a.y), px=max(fwidth(p.x),fwidth(p.y));
  if(h.z<.34){ float in_=clamp(.5-edge/max(px,.01),0.,1.); c=mix(c,mix(vec3(.052,.053,.057),vec3(.095,.092,.088),h.x)*(.7+.5*d.b),in_*.8); c*=1.-.5*line(edge+.02*(d.b-.5),.022,px)*(.4+.6*s.b); }
  float cr=s.r*smoothstep(.45,.7,s2.b); c*=1.-.62*cr; slopeK*=1.-cr;
#endif
  c*=1.-.30*s.g*smoothstep(.45,.7,s2.a);
  gRough=.93;
  if(uKind==ROAD){ float lane=vColor.r*16., u=fract(lane)-.5, k=vColor.g; float tr=exp(-pow((abs(u)-.255)*9.5,2.)), mid=exp(-u*u*60.);
  float ragged=.65+.7*s2.b*m2.a*1.4; c*=1.-k*ragged*(.20*tr+.17*mid*s.b); slopeK*=1.-.45*k*tr; gRough=.93-.14*k*tr; c=mix(c,vec3(.050,.051,.055)*tone,vColor.b*.75*step(vColor.b,.99)); }
  gCol=c; gN=slope(d)*slopeK; gAo=mix(1.,.72+.28*d.a,near); gSoak=1.; gFilm=.30+.35*s2.a;
  pool(s.a*.62+m2.a*.25+s2.a*.13+(1.-d.a)*-.03+.03,.44);
}`;
/** Which body each material uses. All write gCol, gN, gRough, gPool, gAo, gSoak from world position. */
const BODY: Record<string, string> = {
  road: '', // asphalt and nothing else
  paint: /* glsl */`vec3 road=gCol; vec4 d=texture2D(tDetail,vWp.xz/1.6), s=texture2D(tStory,vWp.zx/7.), m=texture2D(tMacro,vWp.xz/23.);
    float wear=.30+.55*m.r+.25*s.b; float on=smoothstep(wear*.62+.16,wear*.62-.10,d.a*.62+s.r*.8+.05); on=mix(on,.86-.3*m.r,smoothstep(8.,45.,dist)); on*=.94;
    vec3 pc=vColor.rgb*(.74+.16*d.b)*mix(vec3(1.),vec3(.86,.83,.77),m.g*.8); gCol=mix(road,pc,on); gN*=1.-.6*on; gRough=mix(gRough,.62,on); gSoak=mix(1.,.35,on); gPool*=1.-.55*on;`,
  walk: /* glsl */`vec2 p=vWp.xz; vec4 m=texture2D(tMacro,p/61.), m2=texture2D(tMacro,p/9.+.5), g=texture2D(tMacro,p/2.3);
    vec3 z=hash32(floor(p/56.)); vec2 zl=abs(fract(p/56.)-.5); float pav=step(.45,z.x), px=max(fwidth(p.x),fwidth(p.y)); // each block of the city has its own paving
    vec4 a=texture2D(tDetail,p/1.6), b=texture2D(tStory,p/vec2(4.8,4.8)); float near=exp(-dist*.055);
    vec3 grey=mix(vec3(.215,.208,.195),vec3(.33,.318,.295),a.b), red=mix(vec3(.195,.072,.050),vec3(.295,.122,.082),a.b);
    float band=smoothstep(.5,.62,abs(fract(p.x/4.8)-.5)*2.); vec3 pv=mix(grey,red,z.y>.5?band*.9:smoothstep(.55,.75,a.b)*.8); pv*=.42+.58*smoothstep(.15,.75,a.a);
    vec3 sl=mix(vec3(.235,.230,.215),vec3(.385,.375,.350),b.b)*(.5+.5*smoothstep(.2,.8,b.a))*(.93+.14*g.a);
    gCol=mix(sl,pv,pav); gN=mix(slope(b)*.5,slope(a)*.55,pav)*near; gCol=mix(gCol,vec3(.26,.25,.235)*(.9+.2*g.a),line(.5-max(zl.x,zl.y),.0022,px/56.)); // kerb-stone course between two pavings
    float grime=smoothstep(.45,.85,m2.r*.6+m.g*.55); gCol*=1.-.30*grime; gCol*=mix(vec3(1.),vec3(.90,.93,.84),smoothstep(.55,.8,m2.b)); // algae film
    float gum=smoothstep(.77,.83,texture2D(tMacro,p/2.3+.2).a)*.22; gCol*=1.-gum;
    gCol*=1.-.5*clamp(vColor.r*step(vColor.r,.999)*(.6+.8*m2.r),0.,1.);
    gRough=.88; gAo=1.; gSoak=.9; gFilm=mix(.62,.42,pav)+.3*(m2.g-.5); pool(m2.r*.50+m.a*.38+.12*mix(b.a,a.a,pav),.40);`,
  plaza: /* glsl */`vec2 p=vWp.xz; vec4 m=texture2D(tMacro,p/71.), m2=texture2D(tMacro,p/11.), f=texture2D(tDetail,p/.93), s=texture2D(tStory,p/9.6); float px=max(fwidth(p.x),fwidth(p.y));
    vec2 k=abs(fract(p/9.6+.0625)-.0625); float strip=step(min(k.x,k.y),.0625); // a dark course every eighth tile
    vec3 c=mix(vec3(.30,.275,.25),vec3(.40,.375,.345),s.b); vec3 dk=mix(vec3(.095,.098,.105),vec3(.150,.150,.155),s.b); c=mix(c,dk,strip);
    float sp=f.b; float nr=exp(-dist*.09); c*=1.+((sp-.45)*.75)*nr; c*=.55+.45*smoothstep(.1,.75,s.a); c*=1.-.20*smoothstep(.5,.85,m2.r*.6+m.g*.5);
    gCol=c; gN=slope(s)*.35*exp(-dist*.06); gRough=.50+.22*m2.r; gAo=1.; gSoak=.55; gFilm=.85+.3*(m2.g-.5); pool(m2.r*.55+m.a*.33+.12*s.a,.42);`,
  grass: /* glsl */`vec2 p=vWp.xz; vec4 m=texture2D(tMacro,p/83.), m2=texture2D(tMacro,p/17.+.3), m3=texture2D(tMacro,p/4.1); vec2 uv=p/1.8;
  #ifdef TUFTS
    if(dist<16.){ // step through the blade heights along the view ray
      vec3 v=normalize(vWp-cameraPosition); vec2 st=v.xz/max(-v.y,.22)*(.07/1.8)/8.; vec2 gx=dFdx(uv),gy=dFdy(uv); float hh=1.; float amt=smoothstep(16.,8.,dist); vec2 q=uv;
      for(int i=0;i<8;i++){ float t=textureGrad(tDetail,q,gx,gy).a; if(t>=hh) break; q+=st*amt; hh-=.125; } uv=q; }
  #endif
    vec4 a=texture2D(tDetail,uv);
  #ifndef LOW
    vec4 b=texture2D(tDetail,turn(1.1)*p/2.9+.4); a=mix(a,b,smoothstep(3.,14.,dist)*.5);
  #endif
    float near=exp(-dist*.05), dry=smoothstep(.48,.80,m.r*.55+m2.g*.55+.04*(m3.r-.5)), lush=smoothstep(.45,.7,m2.r);
    vec3 lo=vec3(.018,.028,.008), hi=mix(vec3(.118,.172,.036),vec3(.075,.135,.030),lush); hi=mix(hi,vec3(.205,.185,.075),dry*.75);
    vec3 c=mix(lo,hi*1.12,smoothstep(.14,.66,a.b)); c=mix(c,vec3(.24,.215,.105),smoothstep(.72,.95,a.b)*.7); c*=mix(1.,.45+.75*a.a,.35+.65*near); c*=.80+.42*m3.r;
    float bare=smoothstep(.70,.82,m2.g*.6+m3.g*.45); c=mix(c,vec3(.150,.108,.070)*(.7+.6*a.b),bare*.75); // worn earth
    gCol=c; gN=slope(a)*.8*near+(m3.xy-.5)*.5; gRough=.95; gAo=1.; gSoak=.45; gFilm=0.; pool(m3.a*.5+m2.b*.5+.12*a.a,.22*bare+.10);`,
  kerb: /* glsl */`vec3 N=normalize(vWn); bool top=N.y>.6; vec2 t=normalize(vec2(N.z,-N.x)+1e-5); vec2 p=top?vWp.xz:vec2(dot(vWp.xz,t),vWp.y);
    vec4 f=texture2D(tDetail,p/1.1), m=texture2D(tMacro,vWp.xz/7.), m2=texture2D(tMacro,p/2.1); float px=max(fwidth(p.x),1e-4);
    vec3 c=mix(vec3(.27,.262,.243),vec3(.40,.39,.365),m.r)*(.84+.32*f.b); c*=1.-.35*smoothstep(.45,.8,m2.g); if(!top){ c*=mix(.58,1.,smoothstep(-.02,.10,mod(vWp.y+.03,.3))); c*=1.-.55*line(abs(fract(p.x/.9)-.5)*.9,.006,px); c=mix(c,vec3(.05),.45*smoothstep(.66,.74,m2.a)); }
    gCol=c; gN=slope(f)*.25*exp(-dist*.08); gRough=.86; gAo=1.; gSoak=.85; gFilm=.35; gPool=top?.25*uWet*smoothstep(.55,.4,m2.a):0.;`,
  concrete: /* glsl */`vec3 N=normalize(vWn),aN=abs(N); vec2 p=aN.y>.7?vWp.xz:aN.x>aN.z?vWp.zy:vWp.xy; bool wall=aN.y<=.7;
    vec4 f=texture2D(tDetail,p/1.9), m=texture2D(tMacro,p/19.), m2=texture2D(tMacro,p/4.3+.2), run=texture2D(tMacro,vec2(p.x/3.7,p.y/41.));
    vec3 c=mix(vec3(.285,.275,.252),vec3(.43,.418,.388),m.r)*(.90+.2*f.b); c*=.86+.28*m2.r; if(wall){ float st=smoothstep(.42,.95,run.g*.75+m.g*.35)*(.35+.65*m2.g); c*=1.-.32*st; c=mix(c,c*vec3(.80,.86,.70),smoothstep(.6,.8,run.b)); }
    gCol=c; gN=wall?vec2(0.):slope(f)*.25*exp(-dist*.08); gRough=.88; gAo=1.; gSoak=.75; gFilm=wall?.15:.45; gPool=0.; if(!wall) pool(m2.r*.6+m.a*.4,.34);`,
};
const KINDS = Object.keys(BODY);
/** After the body: soak, puddles, rings, then hand over to three's lighting. */
const FINISH = /* glsl */`
  float up=smoothstep(.75,.95,normalize(vWn).y), wetIn=uWet*mix(.55,1.,up); gPool*=up;
  gCol*=mix(1.,mix(.90,.60,gSoak),wetIn); gCol=mix(gCol,gCol*vec3(.74,.75,.74),gPool);
  float film=clamp(gFilm,0.,1.)*smoothstep(.25,.9,uWet)*up; gRough=mix(gRough,mix(gRough,.30,.35+.65*gSoak),wetIn); gRough=mix(gRough,.11,film); gRough=mix(gRough,.05,gPool); gN*=mix(1.,.62,wetIn)*(1.-.7*film)*(1.-gPool);
  gCol*=mix(gAo,1.,gPool);
  if(uRain>.01&&up>0.&&dist<34.){ float k=smoothstep(34.,14.,dist)*uWet; vec3 r=rings(vWp.xz*3.1,uTime,uRain);
#ifndef LOW
    r+=rings(vWp.zx*4.3+11.,uTime*1.13,uRain); r+=rings((vWp.xz+vWp.zx*.3)*6.7+3.,uTime*1.31,uRain)*.6;
#endif
    gN+=r.xy*k*mix(.10,.34,gPool); gCol+=r.z*k*.22; }
  diffuseColor.rgb=gCol;
`;

/** One program for all kinds, which differ by a number: a phone links it several times faster than seven, and the lighting is most of each. */
function make(name: string, tex: Record<'tDetail' | 'tStory' | 'tMacro', THREE.Texture>, q: Quality, opt: THREE.MeshStandardMaterialParameters = {}) {
  const m = new THREE.MeshStandardMaterial({ name: 'ground', vertexColors: true, ...opt }), low = q.tier === 'low';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uWet: G.uWet, uRain: G.uRain, uTime: G.uTime, uKind: { value: KINDS.indexOf(name) } }); for (const [k, v] of Object.entries(tex)) s.uniforms[k] = { value: v };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz; vWn=mat3(modelMatrix)*objectNormal;');
    const defs = (low ? '#define LOW\n' : '') + (q.tier === 'high' ? '#define TUFTS\n' : '');
    s.fragmentShader = defs + s.fragmentShader.replace('#include <common>', '#include <common>\n#include <color_pars_fragment>\n' + `#define ROAD ${KINDS.indexOf('road')}\n#define PAINT ${KINDS.indexOf('paint')}\n` + PARS + ASPHALT)
      .replace('#include <color_pars_fragment>\n#include <uv_pars_fragment>', '#include <uv_pars_fragment>')
      .replace('#include <color_fragment>', `float dist=length(vViewPosition);\nif(uKind==ROAD||uKind==PAINT) asphalt(vWp.xz,dist);\n${KINDS.map((k, i) => `if(uKind==${i}){ ${BODY[k]} }`).join('\nelse ')}\n${FINISH}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(normalize(vWn)+vec3(gN.x,0.,gN.y)),0.)).xyz);');
  };
  m.customProgramCacheKey = () => `ground-${q.tier}`;
  return m;
}

export function createGround(q: Quality, r: THREE.WebGLRenderer) {
  const t = groundTextures(q, r), asph = { tDetail: t.asphalt, tStory: t.road, tMacro: t.macro };
  return {
    road: make('road', asph, q),
    lanes: make('road', asph, q, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    walk: make('walk', { tDetail: t.paver, tStory: t.slab, tMacro: t.macro }, q),
    plaza: make('plaza', { tDetail: t.asphalt, tStory: t.slab, tMacro: t.macro }, q),
    grass: make('grass', { tDetail: t.grass, tStory: t.road, tMacro: t.macro }, q),
    kerb: make('kerb', asph, q), concrete: make('concrete', asph, q),
    paint: make('paint', asph, q, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
  };
}

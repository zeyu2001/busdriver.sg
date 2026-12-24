// The two materials of the cab. Solid parts share one standard material whose sun, sky and night light are masked for a box with windows,
// so sun patches stay sharp without spending shadow-map texels on it. Glass is one small shader with rain, runs and wiped arcs.
import * as THREE from 'three';
import { G } from '../../core/shared';
import { grimeTex } from '../shine';
import type { Cab } from './cab';

/** Grain value that says: this is skin. */
export const SKIN_GRAIN = 0.34;

export const LAMP = { none: 0, back: 1, left: 2, right: 3, frontOpen: 4, frontShut: 5, rearOpen: 6, rearShut: 7, beam: 8, bell: 9, tap: 10, reader: 11, needle: 12, brake: 13, saloon: 14, air: 15 } as const;

export interface CabUniforms {
  uLamp: { value: number[] }; uWin: { value: THREE.Vector4[] }; uWall: { value: THREE.Vector4 }; uPost: { value: number }; uBlind: { value: THREE.Vector3 };
  uWheelC: { value: THREE.Vector3 }; uWheelN: { value: THREE.Vector3 }; uWheelS: { value: THREE.Vector4 }; uSweep: { value: THREE.Vector2 }; uTapPos: { value: THREE.Vector3 };
}
export function cabUniforms(c: Cab): CabUniforms {
  return {
    uLamp: { value: new Array(16).fill(0) },
    uWin: { value: [new THREE.Vector4(c.xr + 0.05, c.xl - 0.06, c.gy0, c.gy1), new THREE.Vector4(c.side.z0, c.side.z1, c.side.y0, c.side.y1), new THREE.Vector4(c.door.z0 + 0.05, c.door.z1 - 0.05, c.door.y0 + 0.12, c.door.y1 - 0.08)] },
    uWall: { value: new THREE.Vector4(c.xr, c.xl, c.glassZ(0.05, 0) - 0.02, c.lean / (c.gy1 - c.gy0)) }, uPost: { value: c.post ?? 99 }, uBlind: { value: new THREE.Vector3(c.blind.x0, c.blind.x1, c.blind.y) },
    uWheelC: { value: c.wheel.c.clone() }, uWheelN: { value: c.wheel.n.clone() }, uWheelS: { value: new THREE.Vector4(1, 0, 0, c.wheel.r) }, uSweep: { value: new THREE.Vector2() }, uTapPos: { value: new THREE.Vector3() },
  };
}

const NOISE = /* glsl */`
float cabHash(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float cabNoise(vec3 p){ vec3 i=floor(p), f=p-i; f=f*f*(3.-2.*f);
  return mix(mix(mix(cabHash(i),cabHash(i+vec3(1,0,0)),f.x),mix(cabHash(i+vec3(0,1,0)),cabHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(cabHash(i+vec3(0,0,1)),cabHash(i+vec3(1,0,1)),f.x),mix(cabHash(i+vec3(0,1,1)),cabHash(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

export function solidMaterial(atlas: THREE.Texture, u: CabUniforms, detail: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, roughness: 1, metalness: 0, fog: false });
  if (detail) m.defines = { ...m.defines, CAB_DETAIL: '' };
  m.customProgramCacheKey = () => 'cab-solid' + (detail ? 1 : 0);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uSunDir: G.uSunDir, uNight: G.uNight });
    s.vertexShader = s.vertexShader.replace('#include <common>', /* glsl */`#include <common>
attribute vec4 aSurf; attribute vec2 aLamp; uniform float uLamp[16]; uniform vec3 uSunDir, uTapPos; uniform float uNight; uniform vec2 uSweep;
varying vec4 vSurf; varying vec3 vCab, vBind, vSunL, vGlowL; varying float vVis, vGlow, vUp;`)
      .replace('#include <skinning_vertex>', /* glsl */`#include <skinning_vertex>
vSurf=aSurf; vCab=transformed; vBind=position; vSunL=normalize(transpose(mat3(modelMatrix))*uSunDir); vUp=objectNormal.y; vGlow=uLamp[int(aLamp.x+.5)];
vec3 cn=normalize(objectNormal); vVis=aLamp.y;
#ifdef USE_SKINNING
if(aLamp.y<1.5){ // moving parts: daylight from the windscreen, the side window and the door glass, by angle
  vec3 a=vec3(.35,.0,.95)-vCab, b=vec3(-.75,.05,.1)-vCab, d=vec3(1.9,-.5,.2)-vCab;
  vVis=.17+.52*max(0.,dot(cn,normalize(a))*.65+.35)/(.6+dot(a,a))+.22*max(0.,dot(cn,normalize(b))*.65+.35)/(.6+dot(b,b))+.12*max(0.,dot(cn,normalize(d)));
}
#endif
{ // Night: the saloon behind, the glow of the dials and screen, the reader's flash, and street lamps passing overhead.
  vec3 a=vec3(.95,.30,-1.25)-vCab, b=vec3(.02,-.34,.62)-vCab, d=vec3(.46,-.27,.60)-vCab, e=uTapPos-vCab;
  #define LIT(q,k) (max(0.,dot(cn,normalize(q))*.75+.25)/(1.+k*dot(q,q)))
  vGlowL=uNight*(vec3(1.,.90,.74)*.17*LIT(a,1.3)+vec3(.55,.80,1.)*.045*LIT(b,14.)+vec3(.35,.75,1.)*.075*LIT(d,9.))+vec3(.1,1.,.35)*max(0.,uLamp[10]-.5)*LIT(e,10.)*(.03+.08*uNight);
  float w=vCab.z*.8+vCab.y*.3-uSweep.x; vGlowL+=vec3(1.,.72,.40)*uSweep.y*min(vVis,1.)*exp(-w*w*5.);
  vGlowL+=vec3(1.,.93,.8)*uLamp[14]*uNight*.5*LIT(vec3(1.35,.42,-.1)-vCab,1.2);
}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
varying vec4 vSurf; varying vec3 vCab, vBind, vSunL, vGlowL; varying float vVis, vGlow, vUp;
float cabSkin=0.;
uniform vec4 uWin[3], uWall, uWheelS; uniform vec3 uBlind, uWheelC, uWheelN; uniform float uPost;
${detail ? NOISE : ''}
float cabIn(float v,float a,float b,float s){ return smoothstep(a-s,a+s,v)*(1.-smoothstep(b-s,b+s,v)); }
float cabSun(){
  if(vVis>1.5) return 1.;
  vec3 p=vCab, d=normalize(vSunL); float m=0., k=d.z+uWall.w*d.y, t, s; vec3 q;
  if(k>.002){ t=max(0.,(uWall.z-p.z-uWall.w*p.y)/k); q=p+d*t; s=.005+t*.012;
    m=cabIn(q.x,uWin[0].x,uWin[0].y,s)*cabIn(q.y,uWin[0].z,uWin[0].w,s)*(1.-cabIn(q.x,uPost-.03,uPost+.03,s))*(1.-.86*cabIn(q.x,uBlind.x,uBlind.y,s)*smoothstep(uBlind.z-s,uBlind.z+s,q.y)); }
  if(d.x<-.002){ t=max(0.,(uWall.x-p.x)/d.x); q=p+d*t; s=.005+t*.012; m+=cabIn(q.z,uWin[1].x,uWin[1].y,s)*cabIn(q.y,uWin[1].z,uWin[1].w,s); }
  if(d.x>.002){ t=max(0.,(uWall.y-p.x)/d.x); q=p+d*t; s=.005+t*.012; float mid=.5*(uWin[2].x+uWin[2].y); m+=cabIn(q.z,uWin[2].x,uWin[2].y,s)*cabIn(q.y,uWin[2].z,uWin[2].w,s)*(1.-cabIn(q.z,mid-.05,mid+.05,s)); }
  #ifdef CAB_DETAIL
  { vec3 c=p-uWheelC; float h=dot(c,uWheelN), kd=dot(d,uWheelN); t=-h/(abs(kd)<.001?.001:kd);
    if(t>.02&&(abs(h)>.05||length(c)>uWheelS.w+.04)){ q=c+d*t; float r=length(q), al=dot(q,uWheelS.xyz), so=.004+t*.012;
      float ring=1.-smoothstep(.014-so*.5,.014+so,abs(r-uWheelS.w)), sp=(1.-smoothstep(.02-so*.5,.02+so,length(q-uWheelS.xyz*al)))*step(r,uWheelS.w), hub=1.-smoothstep(.07-so*.5,.07+so,r);
      m*=1.-.92*max(ring,max(sp,hub)); } }
  #endif
  return min(m,1.);
}`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
#ifdef CAB_DETAIL
{ float a=cabNoise(vBind*34.), b=cabNoise(vBind*115.+7.), px=max(length(dFdx(vBind)),length(dFdy(vBind)));
  float c=mix(.5,cabNoise(vBind*620.),clamp(1.6-px*900.,0.,1.));
  diffuseColor.rgb*=1.+vSurf.w*((a-.5)*.06+(b-.5)*.06+(c-.5)*.24);
  float rub=smoothstep(.95-vSurf.z,1.35-vSurf.z,a*.35+b*.4+c*.25)*step(.01,vSurf.z);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.2+vec3(.05,.048,.044),rub*.6*(1.-smoothstep(.04,.3,diffuseColor.g)));
  cabSkin=1.-smoothstep(.004,.008,abs(vSurf.w-.34));
  if(cabSkin>.5){ float k=cabNoise(vBind*58.+3.); diffuseColor.rgb=diffuseColor.rgb/max(1.+vSurf.w*((a-.5)*.06+(b-.5)*.06+(c-.5)*.24),.5)*mix(vec3(.93,.87,.85),vec3(1.09,1.12,1.13),a*.45+k*.35+b*.2); } // blotches, a little red, pores
  else diffuseColor.rgb+=vec3(.030,.028,.024)*vSurf.w*smoothstep(.55,1.,vUp)*(.55+a*.45); }
#else
diffuseColor.rgb+=vec3(.026,.024,.021)*vSurf.w*smoothstep(.55,1.,vUp)+vec3(.04)*vSurf.z;
#endif`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=vSurf.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=vSurf.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(vGlow+vGlowL);')
      // The sun is multiplied by the window mask right after three has worked out the light.
      .replace('#include <lights_fragment_begin>', 'float cabS=cabSun();\n' + THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', '$& directLight.color*=cabS;').replace('getSunLightInfo( sunLight, directLight );', '$& directLight.color*=cabS;'))
      .replace('#include <lights_fragment_maps>', /* glsl */`#include <lights_fragment_maps>
{ float v=min(vVis,1.); irradiance*=v*mix(vec3(1.13,1.01,.87),vec3(1.),smoothstep(.1,.8,v)); radiance*=v*v; } // light that has bounced round the cab is warmer than the sky`)
      .replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
#if defined(CAB_DETAIL) && NUM_DIR_LIGHTS > 0
if(cabSkin>.5){ reflectedLight.directDiffuse*=mix(vec3(1.25,1.,.92),vec3(1.),smoothstep(.0,.55,dot(geometryNormal,directionalLights[0].direction))); reflectedLight.indirectDiffuse*=vec3(1.04,1.,.98); reflectedLight.directSpecular*=.7; }
#endif`);
  };
  return m;
}

export interface GlassUniforms { uWater: { value: number }; uWiped: { value: THREE.DataTexture }; uWipe: { value: THREE.Vector4[] }; uArc: { value: THREE.Vector2 }; uBand: { value: number }; uSlip: { value: number } }
export function glassMaterial(u: GlassUniforms, detail: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, defines: detail ? { CAB_DETAIL: '' } : {},
    uniforms: { ...u, uTime: G.uTime, uNight: G.uNight, uRain: G.uRain, uSunDir: G.uSunDir, ...(detail ? { tGrime: { value: grimeTex() } } : {}) },
    vertexShader: /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec3 aGlass; varying vec3 vG; varying vec2 vP; varying vec3 vV, vN;
void main(){
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vG=aGlass; vP=uv; vec4 mv=modelViewMatrix*vec4(transformed,1.); vV=-mv.xyz; vN=normalMatrix*objectNormal; gl_Position=projectionMatrix*mv;
}`,
    fragmentShader: /* glsl */`
#include <common>
// vG: x kind (0 windscreen, 1 other window, 2 perspex, 3 smoked screen), y rain share, z distance to the frame in metres
varying vec3 vG; varying vec2 vP; varying vec3 vV, vN;
uniform vec3 uSunDir; uniform sampler2D tGrime; uniform float uTime, uNight, uRain, uWater, uBand, uSlip; uniform sampler2D uWiped; uniform vec4 uWipe[2]; uniform vec2 uArc;
vec3 h3(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
vec4 over(vec4 a, vec4 b){ float o=b.a+a.a*(1.-b.a); return vec4((b.rgb*b.a+a.rgb*a.a*(1.-b.a))/max(o,1e-4),o); }
// A bead is a tiny lens: it shows the world upside down, so bright below and dark above, with one hard glint.
vec4 bead(vec2 d, vec3 h, float px, float r){ float l=length(d); if(l>1.) return vec4(0.);
  vec3 day=mix(vec3(.62,.67,.70),vec3(.10,.115,.12),smoothstep(-.65,.45,d.y+(h.x-.5)*.3))*(1.-.45*smoothstep(.65,1.,l));
  vec3 lamp=h.z<.45?vec3(1.,.55,.2):h.z<.7?vec3(1.,.12,.06):h.z<.9?vec3(1.,.93,.8):vec3(.15,1.,.55);
  vec3 ngt=vec3(.016,.02,.028)+lamp*(.05+.9*step(.62,h.y))*smoothstep(.5,.0,length(d-vec2((h.x-.5)*.5,-.38)));
  vec3 c=mix(day,ngt,uNight); c+=mix(.75,.10,uNight)*smoothstep(.26,.08,length(d-vec2(-.32,.42)));
  return vec4(c,smoothstep(1.,1.-min(.9,px/r*1.5),l)*mix(.62,.8,uNight)); }
vec4 beads(vec2 p, float cell, float r0, float r1, float w, float px, float seed){
  vec2 id=floor(p/cell); vec3 h=h3(id+seed), k=h3(id*1.7+seed+9.); float grow=smoothstep(h.z*.95,h.z*.95+.22,w); if(grow<=0.) return vec4(0.);
  float r=mix(r0,r1,k.x*k.x)*(.45+.55*grow); vec2 c=(id+.5)*cell+(h.xy-.5)*(cell-2.*r); vec2 d=(p-c)/r; d.x*=1.+.25*(k.y-.3)*d.y; return bead(d,k,px,r); }
void main(){
  float px=max(length(dFdx(vP)),length(dFdy(vP))); vec3 V=normalize(vV); float fr=pow(1.-abs(dot(V,normalize(vN))),4.);
  vec4 o=vec4(.55,.66,.64,.014+.05*fr); float day=1.-uNight; o.rgb*=mix(.10,1.,day);
  o=over(o,vec4(vec3(.42,.41,.37)*mix(.08,1.,day),.13*smoothstep(.10,.0,vG.z)));                 // road film the blades never reach
  #ifdef CAB_DETAIL
  if(vG.x<1.5){ // film and wiper smears, hardly there until one looks towards the sun
    float f=max(-dot(V,normalize((viewMatrix*vec4(uSunDir,0.)).xyz)),0.), sm=.25+.75*texture2D(tGrime,vP*.9).r+.5*texture2D(tGrime,vP.yx*2.3).g;
    if(vG.x<.5) for(int i=0;i<2;i++){ vec4 q=uWipe[i]; vec2 d=vP-q.xy; float r=length(d), a=(atan(d.y,d.x)-uArc.x)/(uArc.y-uArc.x), w=smoothstep(q.z,q.z+.01,r)*smoothstep(q.w+.004,q.w-.004,r)*step(0.,a)*step(a,1.);
      sm=mix(sm,.22+1.5*texture2D(tGrime,vec2(r*1.7+float(i)*.4,a*.12)).g+.5*smoothstep(.012,.0,abs(r-q.w)),w); }
    o=over(o,vec4(vec3(1.,.97,.90)*mix(.06,.9,day),min(.5,sm*(.008+.17*pow(f,8.)*day)))); }
  #endif
  if(vG.x<.5) o=over(o,vec4(.03,.09,.10,.42*smoothstep(uBand-.10,uBand+.03,vP.y)));             // shade band
  else if(vG.x>1.5&&vG.x<2.5){ o=vec4(vec3(.8,.86,.88)*mix(.09,1.,day),.045+.16*fr); float e=smoothstep(.007,.002,vG.z); o=over(o,vec4(vec3(.75,.88,.90)*mix(.12,.9,day),e*.55));
    float s=h3(floor(vec2(vP.x*7.+vP.y*3.,vP.x*-190.+vP.y*420.))).x; o=over(o,vec4(vec3(1.)*mix(.1,.9,day),.05*step(.93,s))); }
  else if(vG.x>2.5) o=vec4(vec3(.02,.025,.03),.72);
  float w=uWater*vG.y;
  if(w>.004||uRain*vG.y>.01){
    float fresh=0.;
    if(vG.x<.5) for(int i=0;i<2;i++){ vec4 q=uWipe[i]; vec2 d=vP-q.xy; float r=length(d), a=(atan(d.y,d.x)-uArc.x)/(uArc.y-uArc.x);
      if(r>q.z&&r<q.w&&a>-.01&&a<1.01){ float t=texture2D(uWiped,vec2(clamp(a,.01,.99),.5)).r; w=min(w,t); float g=h3(vec2(floor(r*420.),float(i))).x; fresh=max(fresh,(1.-smoothstep(0.,.10,t))*smoothstep(.55,1.,g)); } }
    o=over(o,vec4(mix(vec3(.60,.64,.67),vec3(.05,.045,.045),uNight),.17*w+.10*fresh*uRain));
    vec4 b=beads(vP,.0115,.0010,.0032,w,px,3.); o=over(o,b);
    b=beads(vP+.007,.029,.0030,.0092,w*.95,px,41.); o=over(o,b);
    #ifdef CAB_DETAIL
    b=beads(vP+.003,.0068,.0007,.0016,w*1.05,px,77.); o=over(o,b);
    #endif
    // Runs: one drop per column slides down in jerks and leaves a wet trail.
    for(int i=0;i<2;i++){ float cw=i==0?.047:.071, col=floor(vP.x/cw); vec3 h=h3(vec2(col,17.+float(i)*31.)); if(h.z>w*1.5) continue;
      float T=uTime*(.05+.11*h.x)*(1.+uSlip)+h.y*3., y=1.1-fract(T)*2.6-.05*sin(T*40.+h.x*9.), x=(col+.5)*cw+(h.x-.5)*cw*.4+sin(vP.y*23.+h.y*30.)*.0045+sin(vP.y*61.+h.x*20.)*.0015;
      vec2 d=vP-vec2(x,y); float r=.0044+.0032*h.y; b=bead(vec2(d.x/r,d.y/(r*1.35)),h,px,r); o=over(o,b);
      if(d.y>0.&&d.y<.42){ float tw=r*(.75-.9*d.y), e=smoothstep(tw,tw*.4,abs(d.x)); o=over(o,vec4(mix(mix(vec3(.30,.33,.35),vec3(.8,.85,.88),smoothstep(-tw,tw,d.x)),vec3(.05,.045,.04),uNight),e*.5*(1.-d.y/.42))); } }
  }
  gl_FragColor=o;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
}

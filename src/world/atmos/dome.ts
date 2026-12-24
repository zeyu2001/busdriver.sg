// The sky you see, and the same sky as a light source (environment map).
import * as THREE from 'three';
import type { Quality } from '../../core/types';
import { bakeTexture, Pass } from './gpu';
import { CLOUD_ALT, PANO_GLSL } from './clouds';
import { HAZE_GLSL, uHaze } from './haze';
import { newTones } from './palette';

/** r streaky, g soft lumps, b fine lumps, a second soft field */
const NOISE = /* glsl */`
void main(){ vec2 w=vec2(fbm(vUv,4.,1.,4),fbm(vUv,4.,2.,4));
  float st=fbm(vUv+w*.22,8.,3.,5);
  float a=fbm(vUv+w*.05,5.,4.,6), b=1.-cells(vUv*24.+w*2.,24.,5.,1.).x*.7-cells(vUv*48.,48.,6.,1.).x*.35, c=fbm(vUv,3.,8.,5);
  gl_FragColor=vec4(st*1.1+.5,a*1.1+.5,clamp(b,0.,1.),c*1.1+.5); }`;

export const SKY_GLSL = /* glsl */`
${HAZE_GLSL}
${PANO_GLSL}
uniform sampler2D tCa,tCb,tSoft; uniform float uCmix,uTime,uNight,uFlash; uniform vec4 uCdrift;
uniform vec3 zenith,band,cloudSun,cloudTop,cloudBase,uSun,uMoon,uDisc,uFlashDir;
uniform vec4 uVeil;   // rgb of the overcast sheet, a = how much of the sky it covers
uniform vec4 uStorm;  // xy direction the storm comes from, z shelf cloud strength, w cirrus amount
float hash1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
vec3 airColor(vec3 d,out vec3 hz){
  float y=max(d.y,0.); hz=hazeColor(vec3(d.x,y,d.z));
  float t=1.-exp(-y*4.6), t2=1.-exp(-y*13.);
  vec3 c=mix(hz,mix(mix(hz,zenith,.62),zenith,t),t2);
  float s=max(dot(d,uSun),0.), b=y-.17; c+=band*exp(-b*b*60.)*(.45+.55*s);
  float s2=s*s,s8=s2*s2*s2*s2; c+=uDisc*(s8*s8*.018+pow(s,90.)*.05+pow(s,900.)*.22+pow(s,7000.)*.9)*(1.-.5*y);
  return c;
}
vec4 cumulus(vec3 d){
  vec3 e=vec3(d.x,max(d.y,.012),d.z), P=e*(${CLOUD_ALT.toFixed(1)}/e.y);
  vec4 a=textureLod(tCa,panoUv(normalize(P-vec3(uCdrift.x,0.,uCdrift.y))),0.), b=textureLod(tCb,panoUv(normalize(P-vec3(uCdrift.z,0.,uCdrift.w))),0.);
  return mix(a,b,uCmix);
}
/** the overcast sheet and the storm shelf: x = brightness, y = cover */
vec2 sheet(vec3 d){
  vec2 p=d.xz/(max(d.y,0.)+.10); float dr=uTime*.0022;
  float n=textureLod(tSoft,p*.055+dr,0.).g, m=textureLod(tSoft,p*.17-dr*1.7,0.).a, f=textureLod(tSoft,p*.42+dr*2.,0.).b;
  float bright=mix(.86+.75*(n-.5)+.38*(m-.5)+.10*(f-.5),.70+1.15*(n-.5)+.62*(m-.5)+.16*(f-.5),uStorm.z);
  float az=dot(normalize(d.xz+1e-5),uStorm.xy)*.5+.5;
  float edge=.10+.13*az+(textureLod(tSoft,vec2(atan(d.z,d.x)*.6366198,.3),0.).a-.5)*.16;
  float k=uStorm.z*smoothstep(.15,.9,az), y=d.y-edge;
  float roll=textureLod(tSoft,vec2(atan(d.z,d.x)*.6366198*2.,y*3.2+dr*2.),0.).g-.5;
  float shelf=smoothstep(-.012,.03,y+roll*.05)*exp(-max(y,0.)*4.5);   // dark lip, fading up
  float under=(1.-smoothstep(-.05,.012,y+roll*.04));                 // pale rain-lit gap beneath
  bright=mix(bright,bright*.85*(1.-.55*shelf)+roll*.4*shelf+under*.62,k);
  return vec2(max(bright,.16+.1*n),uVeil.a);
}
vec3 skyColor(vec3 d,bool disc){
  vec3 hz; vec3 c=airColor(d,hz); float up=smoothstep(-.01,.03,d.y), s=max(dot(d,uSun),0.);
  if(disc&&uNight>.3&&d.y>.1){ // few stars: it is a city
    vec3 q=d*90.; vec3 i=floor(q); float h=hash1(i.xy+i.z*17.31); if(h>.9955){ vec3 f=q-i-.5; c+=vec3(.75,.8,1.)*exp(-dot(f,f)*60.)*.35*uNight*smoothstep(.1,.5,d.y)*(.4+.6*fract(h*7919.))*(.8+.2*sin(uTime*3.+h*9e4)); } }
  if(uStorm.w>0.&&d.y>.0){ // high ice cloud, still lit after sunset
    vec2 p=d.xz/(d.y+.16); p+=uTime*vec2(-.0006,.0003); vec2 q=vec2(p.x*.8+p.y*.6,p.y*.8-p.x*.6);
    float n=textureLod(tSoft,q*vec2(.05,.21),0.).r*.62+textureLod(tSoft,q*vec2(.13,.5)+.3,0.).r*.38, k=textureLod(tSoft,p*.045+.1,0.).a;
    float a=smoothstep(.47,.86,n+(k-.5)*.75)*uStorm.w*smoothstep(.03,.22,d.y)*.72; c=mix(c,cloudSun*(.52+.5*s*s*s*s)+cloudTop*.45,a); }
  vec4 k=cumulus(d); float a=k.a;
#ifndef ENV_SKY
  if(a>.003&&a<.995){ vec2 q=d.xz/(d.y+.22); float n=textureLod(tSoft,q*.31,0.).b*.6+textureLod(tSoft,q*.83,0.).g*.4; a=clamp(a+(n-.52)*2.2*a*(1.-a),0.,1.); k.rgb*=.90+.19*n; }
#endif
  float ph=.80+.34*s*s+.9*pow(s,14.);
  if(disc) c+=uDisc*(smoothstep(.99984,.99995,dot(d,uSun))*9.)*(1.-a)*(1.-uVeil.a);
  if(uNight>.2){ float m=dot(d,uMoon); vec3 mo=vec3(.62,.70,.86)*uNight; if(disc&&m>.9997)c+=mo*1.5*smoothstep(.99990,.99992,m)*(.75+.25*textureLod(tSoft,d.xy*3.,0.).g)*(1.-a); c+=mo*(pow(max(m,0.),900.)*.09+pow(max(m,0.),40.)*.012); }
  float g=clamp(k.g/max(k.a,1e-3),0.,1.); vec3 cl=cloudSun*1.3*k.r*ph+mix(cloudBase,cloudTop,g)*k.a*(.52+.30*g);
  cl=mix(hz*k.a,cl,clamp(k.b/max(k.a,1e-3)*1.12,0.,1.));
  float fl=uFlash*(.25+1.6*pow(max(dot(d,uFlashDir),0.),6.)); cl+=vec3(.75,.85,1.15)*fl*k.a;
  c=mix(c,cl/max(k.a,1e-3),a*up);
  if(uVeil.a>0.){ vec2 v=sheet(d); vec3 vc=uVeil.rgb*v.x*mix(vec3(1.),vec3(.86,.99,1.17),uStorm.z*(1.-uNight)*smoothstep(1.,.3,v.x)); vc=mix(vc,hazeColor(d),exp(-max(d.y,0.)*mix(11.,8.5,uStorm.z))*.96); vc+=vec3(.62,.75,1.05)*fl*(.4+v.x); c=mix(c,vc,v.y*(up*.999)); }
  return mix(hz*.92,c,up);
}`;

/** Sky seen by reflections: no disc, plus a hazy ring of buildings (lit windows at night) and sunlit ground below. */
const ENV = /* glsl */`
${SKY_GLSL}
uniform int uFace; uniform vec3 uGround;
vec3 faceDir(int f,vec2 p){ vec3 d=f==0?vec3(1.,-p.y,-p.x):f==1?vec3(-1.,-p.y,p.x):f==2?vec3(p.x,1.,p.y):f==3?vec3(p.x,-1.,-p.y):f==4?vec3(p.x,-p.y,1.):vec3(-p.x,-p.y,-1.); return normalize(d); }
void main(){
  vec3 d=faceDir(uFace,vUv*2.-1.), c=skyColor(d,false);
  float az=(atan(d.z,d.x)*.15915494+.5)*88., i=floor(az), h=hash1(vec2(i,3.)); float top=.03+.17*h*h+.03*hash1(vec2(floor(az*.25),9.));
  if(d.y<top){
    vec3 hz=hazeColor(d); float side=.55+.45*dot(normalize(d.xz+1e-4),-normalize(uSun.xz+1e-4)); vec3 wall=uGround*(.55+.8*hash1(vec2(i,5.)))*mix(.75,1.5,side)+cloudBase*.25;
    wall=mix(wall,hz,.6);
    vec2 w=vec2(floor(az*3.),floor(d.y*70.)); float on=step(.60,hash1(w+7.)); vec3 lamp=mix(vec3(1.,.60,.26),vec3(.75,.88,1.),step(.62,hash1(w+21.)));
    wall+=lamp*on*uNight*(.30+1.3*pow(hash1(w+3.),6.));
    c=mix(c,wall,smoothstep(top,top-.012,d.y));
  }
  vec3 g=uGround+vec3(1.,.72,.45)*.085*uNight; c=mix(c,g,smoothstep(.004,-.03,d.y));
  gl_FragColor=vec4(min(c,vec3(12.)),1.);
}`;

/** One prefiltered level of the environment. Few samples are enough: the source is already smooth and has mips. */
const FILTER = /* glsl */`
uniform samplerCube tEnv; uniform int uFace; uniform float uRough,uLod,uMix;
vec3 faceDir(int f,vec2 p){ vec3 d=f==0?vec3(1.,-p.y,-p.x):f==1?vec3(-1.,-p.y,p.x):f==2?vec3(p.x,1.,p.y):f==3?vec3(p.x,-1.,-p.y):f==4?vec3(p.x,-p.y,1.):vec3(-p.x,-p.y,-1.); return normalize(d); }
void main(){
  vec3 N=faceDir(uFace,vUv*2.-1.); if(uRough<.001){ gl_FragColor=vec4(textureLod(tEnv,N,0.).rgb,uMix); return; }
  float a=uRough*uRough,a2=a*a,W=0.; vec3 up=abs(N.z)<.999?vec3(0.,0.,1.):vec3(1.,0.,0.),T=normalize(cross(up,N)),B=cross(N,T),c=vec3(0.);
  for(int i=0;i<SAMPLES;i++){ float x=(float(i)+.5)/float(SAMPLES), ph=float(i)*2.39996323; float q=1./(1.-x+a2*x), nl=(1.-x-a2*x)*q; if(nl<=0.) continue;
    float st=2.*a*sqrt(x*(1.-x))*q; vec3 L=N*nl+(T*cos(ph)+B*sin(ph))*st; c+=textureLod(tEnv,L,max(log2(a2*q)+uLod,0.)).rgb*nl; W+=nl; }
  c/=W; float dif=smoothstep(.45,1.,uRough); // soft light has also bounced off streets and walls: less blue than the open sky
  c=mix(c,dot(c,vec3(.3,.55,.15))*vec3(1.05,1.,.94),.42*dif)*(1.+.12*dif); gl_FragColor=vec4(c,uMix);
}`;

export function createDome(r: THREE.WebGLRenderer, q: Quality, cloudU: Record<string, THREE.IUniform>, shared: Record<string, THREE.IUniform>) {
  const tone = newTones();
  const tSoft = bakeTexture(r, q.tier === 'low' ? 256 : 512, NOISE); tSoft.minFilter = THREE.LinearFilter;
  const u: Record<string, THREE.IUniform> = {
    ...cloudU, ...shared, uHaze, tSoft: { value: tSoft }, uFlash: { value: 0 }, uFlashDir: { value: new THREE.Vector3(0, 0.3, 1) },
    zenith: { value: tone.zenith }, band: { value: tone.band }, cloudSun: { value: tone.cloudSun }, cloudTop: { value: tone.cloudTop }, cloudBase: { value: tone.cloudBase },
    uSun: { value: new THREE.Vector3(0, 1, 0) }, uMoon: { value: new THREE.Vector3(0, 1, 0) }, uDisc: { value: new THREE.Vector3() }, uVeil: { value: new THREE.Vector4() }, uStorm: { value: new THREE.Vector4(-0.8, 0.6, 0, 0) },
  };
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({
    name: 'sky', uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=vec4(p.xy,p.w*.999999,p.w);}',
    fragmentShader: `varying vec3 vD;\n${SKY_GLSL}\nvoid main(){ gl_FragColor=vec4(skyColor(normalize(vD),true),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n gl_FragColor.rgb+=(hash1(gl_FragCoord.xy)-.5)/200.; }`, // the grain hides 8-bit bands in the gradient
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 900; mesh.name = 'sky'; // after all solid things, so hidden sky costs nothing
  mesh.raycast = () => {};

  // environment map, laid out like PMREMGenerator's, but filled one small piece per frame and blended in place, so it never jumps or stalls
  const size = q.tier === 'high' ? 256 : 128, maxLod = Math.log2(size) - 3;
  const opt = { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false } as const;
  const src = new THREE.WebGLCubeRenderTarget(size, { ...opt, generateMipmaps: true }), env = new THREE.WebGLCubeRenderTarget(size, { ...opt, generateMipmaps: false });
  for (let l = 0; l <= maxLod; l++) (env.texture.mipmaps as unknown[]).push({ width: size >> l, height: size >> l });
  (env.texture as unknown as { isPMREMTexture: boolean }).isPMREMTexture = true;
  const srcTex = src.texture as unknown as { mipmapsAutoUpdate: boolean };
  const ground = new THREE.Vector3(), face = { value: 0 };
  const draw = new Pass(ENV, { ...u, uFace: face, uGround: { value: ground } }, { defines: { ENV_SKY: 1 } });
  const SAMPLES = q.tier === 'low' ? 32 : 56;
  const filt = new Pass(FILTER, { tEnv: { value: src.texture }, uFace: face, uRough: { value: 0 }, uLod: { value: 0 }, uMix: { value: 1 } }, { defines: { SAMPLES }, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, transparent: true });
  const total = 6 + 6 * (maxLod + 1); let step = total;
  const piece = (mix: number) => {
    if (step < 6) { face.value = step; srcTex.mipmapsAutoUpdate = step === 5; draw.draw(r, src, step); }
    else { const k = step - 6, l = Math.floor(k / 6), rough = 1 - Math.sqrt(1 - l / maxLod); face.value = k % 6; filt.u.uRough.value = rough; filt.u.uMix.value = mix;
      filt.u.uLod.value = rough > 0 ? Math.log2(size) + 0.5 * Math.log2(6 / (SAMPLES * rough ** 4)) + 0.7 : 0; filt.draw(r, env, k % 6, l); }
    step++;
  };
  return {
    mesh, u, tone, ground, env: env.texture, linked: Promise.all([draw.warm(r, src), filt.warm(r, env)]),
    envNow() { step = 0; while (step < total) piece(1); },
    /** One small piece per call. Returns true when idle. */
    envStep(mix: number) { if (step < total) piece(mix); return step >= total; },
    envStart() { if (step >= total) step = 0; },
    dispose() { src.dispose(); env.dispose(); tSoft.dispose(); draw.dispose(); filt.dispose(); mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); },
  };
}

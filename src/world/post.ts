// What a camera does to a picture: light that does not reach into corners (ambient occlusion), wet ground that mirrors the street, glare around bright things, and one film-like tone curve for the lot.
// The street is drawn into a multisampled target through store(), a curve that keeps highlights and can be undone exactly, so edges are smoothed and glass is blended just as on a screen.
import * as THREE from 'three';
import { G } from '../core/shared';
import type { Quality } from '../core/types';
import { Pass, whenLinked } from './atmos/gpu';
import { LOAD_GLSL, TONE_GLSL } from './atmos/haze';

const DEPTH = /* glsl */`
uniform sampler2D tDepth; uniform vec4 uLens; // tan of half the view across and up, near, far
float distAt(vec2 uv){ float d=textureLod(tDepth,uv,0.).r; return uLens.z*uLens.w/(uLens.w-d*(uLens.w-uLens.z)); }
vec3 placeAt(vec2 uv,float z){ return vec3((uv*2.-1.)*uLens.xy*z,-z); }
vec3 placeAt(vec2 uv){ return placeAt(uv,distAt(uv)); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715)))); }
/** The way the surface faces, from its neighbours on the side where the depth does not jump. */
vec3 facing(vec2 uv,vec3 p,vec2 px){
  vec3 l=p-placeAt(uv-vec2(px.x,0.)), r=placeAt(uv+vec2(px.x,0.))-p, d=p-placeAt(uv-vec2(0.,px.y)), u=placeAt(uv+vec2(0.,px.y))-p;
  return normalize(cross(abs(l.z)<abs(r.z)?l:r, abs(d.z)<abs(u.z)?d:u)); }
`;
/** Horizon-based ambient occlusion (after Jimenez et al. 2016): how much of the sky each point sees, from a few steps along lines through it. */
const AO = /* glsl */`
${DEPTH}
uniform vec2 uPx; // of the full picture
void main(){
  float z=distAt(vUv); if(z>170.){ gl_FragColor=vec4(1.,z,0.,1.); return; }
  vec3 p=placeAt(vUv,z), n=facing(vUv,p,uPx), v=normalize(-p); p+=n*z*.0012;
  float R=clamp(.30+.10*z,.4,4.5), rot=ign(gl_FragCoord.xy), off=ign(gl_FragCoord.yx+17.), sum=0.; vec2 reach=R/(2.*uLens.xy*z);
  for(int s=0;s<SLICES;s++){
    float a=(float(s)+rot)*3.14159265/float(SLICES); vec2 o=vec2(cos(a),sin(a)); vec3 dir=vec3(o,0.), t=dir-v*dot(dir,v), ax=normalize(cross(t,v)), pn=n-ax*dot(n,ax);
    float pl=length(pn), g=sign(dot(pn,t))*acos(clamp(dot(pn,v)/max(pl,1e-4),-1.,1.)); vec2 h=vec2(-1.);
    for(int k=0;k<2;k++){ float sg=k==0?1.:-1., hc=-1.;
      for(int i=0;i<STEPS;i++){ float q=(float(i)+off)/float(STEPS); q=q*q+.012; vec2 uv=vUv+sg*o*reach*q; if(any(greaterThan(abs(uv-.5),vec2(.5)))) break;
        vec3 e=placeAt(uv)-p; float d=length(e), c=dot(e/d,v); c=mix(-1.,c,clamp(1.6-1.6*d/R,0.,1.)); hc=c>hc?c:mix(hc,c,.12); }
      h[k]=hc; }
    float h1=g+max(-acos(h.y)-g,-1.5707963), h2=g+min(acos(h.x)-g,1.5707963), sn=sin(g), cn=cos(g);
    sum+=pl*.25*((-cos(2.*h1-g)+cn+2.*h1*sn)+(-cos(2.*h2-g)+cn+2.*h2*sn)); }
  float ao=clamp(sum/float(SLICES),0.,1.); gl_FragColor=vec4(mix(ao,1.,smoothstep(90.,170.,z)),z,0.,1.);
}`;
const BLUR = /* glsl */`
uniform sampler2D tIn; uniform vec2 uDir;
void main(){ vec2 c=textureLod(tIn,vUv,0.).rg; float w=1., s=c.r;
  for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 t=textureLod(tIn,vUv+uDir*float(i),0.).rg; float k=exp(-float(i*i)*.11)*max(0.,1.-abs(t.g-c.g)/(.035*c.g+.02)); s+=t.r*k; w+=k; }
  gl_FragColor=vec4(s/w,c.g,0.,1.); }`;
/** Glare: ever smaller pictures, then back up again. The first step tames single bright pixels, which would flicker. */
const DOWN = /* glsl */`
uniform sampler2D tIn; uniform vec2 uPx; ${LOAD_GLSL}
vec3 tap(vec2 o){ vec3 c=textureLod(tIn,vUv+o*uPx,0.).rgb;
#ifdef FIRST
  c=load(c); c/=1.+max(c.r,max(c.g,c.b))*.25;
#endif
  return c; }
void main(){ vec3 a=tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)), b=tap(vec2(-2.,0.))+tap(vec2(2.,0.))+tap(vec2(0.,-2.))+tap(vec2(0.,2.)), c=tap(vec2(0.));
  gl_FragColor=vec4(a*.15+b*.07+c*.12,1.); }`;
const UP = /* glsl */`
uniform sampler2D tIn, tBig; uniform vec2 uPx; uniform float uKeep;
void main(){ vec3 s=vec3(0.); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); s+=textureLod(tIn,vUv+o*uPx,0.).rgb*(x==0?2.:1.)*(y==0?2.:1.)*.0625; }
  gl_FragColor=vec4(mix(textureLod(tBig,vUv,0.).rgb,s,uKeep),1.); }`;
/** Wet ground: follow the mirrored view ray through the depth picture and take what it meets from the glare pictures, blurrier where the film of water is thin. The ground says how wet it is in the alpha channel. */
const WET = /* glsl */`
${DEPTH}
uniform sampler2D tCol, tSmall, tSmaller; uniform mat4 uCam; uniform float uTime,uRain; uniform vec2 uPx; ${LOAD_GLSL}
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y); }
void main(){
  float gloss=0.; for(int i=0;i<4;i++) gloss+=.25-.25*textureLod(tCol,vUv+(vec2(i&1,i>>1)-.5)*2.*uPx,0.).a; gl_FragColor=vec4(0.); if(gloss<.04) return; // two bits, dithered by the ground
  float z=distAt(vUv); if(z>220.) return; vec3 p=placeAt(vUv,z), v=normalize(p), w=(uCam*vec4(p,1.)).xyz;
  vec2 q=w.xz*5.+uTime*vec2(.5,.3)*uRain; vec2 wob=(vec2(noise(q),noise(q+37.))-.5)*(.035+.05*(1.-gloss)+.03*uRain); vec3 up=normalize(vec3(wob.x,1.,wob.y)), n=normalize((vec4(up,0.)*uCam).xyz), d=reflect(v,n);
  float F=.02+.98*pow(1.-max(dot(-v,n),0.),5.), k=gloss*min(1.,F*2.2); if(k<.004) return; // more than water gives: a phone lifts the dark road just as much
  float t=.12+.02*z, jit=ign(gl_FragCoord.xy), last=0.; bool hit=false; vec2 uv=vUv; vec3 q3;
  for(int i=0;i<26;i++){ float to=t+(.10+t*.17)*(i==0?jit:1.); q3=p+d*to; if(q3.z>-.3) break; uv=q3.xy/(-q3.z*uLens.xy)*.5+.5; if(uv.x<0.||uv.x>1.||uv.y>1.) break;
    float s=distAt(uv), over=-q3.z-s; if(over>0.&&over<(to-t)*1.6+.25+.02*z){ hit=true; float a=t,b=to; for(int j=0;j<5;j++){ float m=(a+b)*.5; q3=p+d*m; uv=q3.xy/(-q3.z*uLens.xy)*.5+.5; if(-q3.z>distAt(uv)) b=m; else a=m; } last=b; break; } t=to; }
  if(!hit) return; vec2 e=smoothstep(vec2(0.),vec2(.12),uv)*smoothstep(vec2(0.),vec2(.07),1.-uv); float soft=clamp((1.-gloss)*1.6+last*.02,0.,1.);
  vec3 c=mix(textureLod(tSmall,uv,0.).rgb,textureLod(tSmaller,uv,0.).rgb,soft); k=clamp(k*e.x*e.y,0.,1.); gl_FragColor=vec4(c*k,k); // colour times strength, so that hits and misses can be averaged
}`;
const FINAL = /* glsl */`
uniform sampler2D tCol, tGlow, tAo, tWet; uniform vec2 uPx, uHalf; uniform float uGlow, uAoK, uWetK, uNight, uTime, uShade; ${LOAD_GLSL}
${TONE_GLSL}
#ifdef AO_ON
${DEPTH}
float shadeAt(){ float z=distAt(vUv); vec2 f=vUv/uHalf-.5, b=floor(f); f-=b; float s=0.,w=1e-4;
  for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1); vec2 t=textureLod(tAo,(b+o+.5)*uHalf,0.).rg; float k=mix(1.-f.x,f.x,o.x)*mix(1.-f.y,f.y,o.y)*max(.001,1.-abs(t.g-z)/(.06*z+.05)); s+=t.r*k; w+=k; } return s/w; }
#endif
float grain(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uTime)*43758.5453); }
void main(){
  vec4 raw=textureLod(tCol,vUv,0.); vec3 c=load(raw.rgb);
#ifdef SHARP
  { vec3 b=load(textureLod(tCol,vUv+vec2(uPx.x,0.),0.).rgb)+load(textureLod(tCol,vUv-vec2(uPx.x,0.),0.).rgb)+load(textureLod(tCol,vUv+vec2(0.,uPx.y),0.).rgb)+load(textureLod(tCol,vUv-vec2(0.,uPx.y),0.).rgb); c=max(c+(c-b*.25)*SHARP,min(c,b*.25)*.6); }
#endif
#ifdef AO_ON
  // corners lose light from the sky, not light from the sun: what is bright keeps most of it. Pale things light their own corners (Jimenez' fit for many bounces).
  float a=shadeAt(), l=dot(c,vec3(.3,.55,.15)); a=mix(1.,pow(a,1.25),uAoK*mix(1.,.42,smoothstep(.22,.95,l))); vec3 al=clamp(c*1.2,.02,.8); c*=max(vec3(a),((a*(2.0404*al-.3324)+(-4.7951*al+.6417))*a+(2.7552*al+.6903))*a);
#endif
#ifdef WET_ON
  if(uWetK>0.){ vec4 r=vec4(0.); float dry=raw.a; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)-.5; r+=textureLod(tWet,vUv+o*uHalf*2.,0.)*.25; dry+=textureLod(tCol,vUv+o*uPx*2.,0.).a; }
    r*=uWetK*smoothstep(.01,.08,1.-dry*.2); c=c*(1.-r.a)+r.rgb; } // the half-size picture runs over people and wheels: only ground takes it
#endif
  c=mix(c,textureLod(tGlow,vUv,0.).rgb,uGlow);
  c=film(c,vUv); c+=(grain(gl_FragCoord.xy)-.5)*(.012+.010*uNight)*(1.-.5*c.g);
  gl_FragColor=vec4(c,1.); }`;

type RT = THREE.WebGLRenderTarget;
export interface Post { /** Draw the scene through the camera onto the screen. */ render(scene: THREE.Scene, camera: THREE.PerspectiveCamera): void; /** In pixels. The screen may be larger. */ resize(w: number, h: number): void; readonly linked: Promise<unknown>; readonly target: RT }

export function createPost(r: THREE.WebGLRenderer, q: Quality): Post {
  const hi = q.tier === 'high', ao = q.tier !== 'low', wet = hi, half = (o: THREE.RenderTargetOptions = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o });
  const main = half({ depthBuffer: true, samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGB10_A2', type: 'UNSIGNED_INT_2_10_10_10_REV' as unknown as THREE.TextureDataType }); // ten bits on a curve look like floats and cost half; three takes any type WebGL knows by name
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  (main as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true; // three then draws into it as if it were the screen: same shaders, tone curve and sRGB included
  const ao1 = half({ format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), ao2 = ao1.clone(), pool = half(), LEVELS = 6, down = Array.from({ length: LEVELS }, () => half()), up = down.slice(1).map(() => half());
  const lens = new THREE.Vector4(), px = new THREE.Vector2(), hp = new THREE.Vector2(), tDepth = { value: main.depthTexture }, uLens = { value: lens }, uPx = { value: px }, tCol = { value: main.texture };
  const pAo = new Pass(AO, { tDepth, uLens, uPx }, { defines: { SLICES: hi ? 2 : 1, STEPS: hi ? 5 : 4 } }), pBlur = new Pass(BLUR, { tIn: { value: null }, uDir: { value: new THREE.Vector2() } });
  const pFirst = new Pass(DOWN, { tIn: tCol, uPx }, { defines: { FIRST: 1 } }), pDown = new Pass(DOWN, { tIn: { value: null }, uPx: { value: new THREE.Vector2() } }), pUp = new Pass(UP, { tIn: { value: null }, tBig: { value: null }, uPx: { value: new THREE.Vector2() }, uKeep: { value: 0.6 } });
  const cam = { value: new THREE.Matrix4() }, pWet = new Pass(WET, { tDepth, uLens, uPx, tCol, tSmall: { value: down[0].texture }, tSmaller: { value: up[0].texture }, uCam: cam, uTime: G.uTime, uRain: G.uRain });
  const defines: Record<string, unknown> = {}; if (ao) defines.AO_ON = 1; if (wet) defines.WET_ON = 1; if (hi) defines.SHARP = '.18';
  const last = new Pass(FINAL, { tCol, tGlow: { value: up[0].texture }, tAo: { value: ao1.texture }, tWet: { value: pool.texture }, tDepth, uLens, uPx, uHalf: { value: hp }, uGlow: { value: 0.05 }, uAoK: { value: 1 }, uWetK: { value: 0 }, uNight: G.uNight, uTime: G.uTime, uShade: { value: 0 } }, { defines });
  const all: [Pass, RT | null][] = [[pFirst, down[0]], [pDown, down[1]], [pUp, up[0]], [last, null]]; if (ao) all.push([pAo, ao1], [pBlur, ao2]); if (wet) all.push([pWet, pool]);
  const linked = Promise.all(all.map(([p, t]) => p.warm(r, t))); void whenLinked(linked, () => undefined);
  const texel = (v: THREE.Vector2, t: RT) => v.set(1 / t.width, 1 / t.height);
  return {
    linked, target: main,
    resize(w, h) {
      w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (main.width === w && main.height === h) return; main.setSize(w, h); px.set(1 / w, 1 / h); let x = Math.ceil(w / 2), y = Math.ceil(h / 2); hp.set(1 / x, 1 / y);
      if (ao) { ao1.setSize(x, y); ao2.setSize(x, y); } if (wet) pool.setSize(x, y); for (let i = 0; i < LEVELS; i++) { down[i].setSize(x, y); if (i < LEVELS - 1) up[i].setSize(x, y); x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); }
    },
    render(scene, camera) {
      const night = G.uNight.value, w = wet ? G.uWet.value : 0, was = r.getRenderTarget(); r.setRenderTarget(main); r.render(scene, camera);
      const t = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom; lens.set(t * camera.aspect, t, camera.near, camera.far); cam.value.copy(camera.matrixWorld);
      if (ao) { const dir = pBlur.u.uDir.value as THREE.Vector2; pAo.draw(r, ao1); pBlur.u.tIn.value = ao1.texture; dir.set(hp.x, 0); pBlur.draw(r, ao2); pBlur.u.tIn.value = ao2.texture; dir.set(0, hp.y); pBlur.draw(r, ao1); }
      pFirst.draw(r, down[0]); for (let i = 1; i < LEVELS; i++) { pDown.u.tIn.value = down[i - 1].texture; texel(pDown.u.uPx.value, down[i - 1]); pDown.draw(r, down[i]); }
      for (let i = LEVELS - 2, from: RT = down[LEVELS - 1]; i >= 0; from = up[i--]) { pUp.u.tIn.value = from.texture; pUp.u.tBig.value = down[i].texture; texel(pUp.u.uPx.value, from); pUp.draw(r, up[i]); }
      if (w > 0.05) pWet.draw(r, pool); last.u.uWetK.value = w > 0.05 ? 1 : 0; last.u.uGlow.value = 0.045 + 0.05 * night + 0.03 * G.uRain.value;
      last.screen(r); r.setRenderTarget(was);
    },
  };
}

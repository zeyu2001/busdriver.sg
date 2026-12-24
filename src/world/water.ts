// Water for flat polygons: Marina Bay (green-blue), Singapore River and canals (silty green-brown). Waves are looked up by world x,z.
import * as THREE from 'three';
import { G, toX, toZ } from '../core/shared';
import type { Quality } from '../core/types';
import { RIPPLES } from './ground/wet';

/** Slopes of 40 short waves that all fit a 256-texel square, so it repeats. rg = slope, b = height. */
function waves(n: number): THREE.DataTexture {
  const sin = Float32Array.from({ length: 1024 }, (_, i) => Math.sin((i / 1024) * Math.PI * 2)), sx = new Float32Array(n * n), sy = new Float32Array(n * n), h = new Float32Array(n * n);
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let w = 0; w < 40; w++) { const k = 2 + 22 * R() ** 1.6, a = (R() - 0.5) * 2.6 + 0.5, kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k), kk = Math.hypot(kx, ky) || 1, amp = 1 / kk ** 1.15, ph = R() * 1024, s = 1024 / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = ((kx * x + ky * y) * s + ph) & 1023, c = sin[(p + 256) & 1023] * amp, i = y * n + x; h[i] += sin[p] * amp; sx[i] += c * kx; sy[i] += c * ky; } }
  const d = new Uint8Array(n * n * 4), b = (v: number) => Math.max(0, Math.min(255, Math.round(v * 127 + 128)));
  for (let i = 0; i < n * n; i++) { d[i * 4] = b(sx[i] * 0.16); d[i * 4 + 1] = b(sy[i] * 0.16); d[i * 4 + 2] = b(h[i] * 0.55); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

export function createWater(q: Quality): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ name: 'water', roughness: 0.1 }), low = q.tier === 'low', tex = waves(low ? 128 : 256);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tWave: { value: tex }, uTime: G.uTime, uRain: G.uRain, uWind: G.uWind, uNight: G.uNight, uBay: { value: new THREE.Vector2(toX(103.8575), toZ(1.2838)) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = (low ? '#define LOW\n' : '') + s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWp; uniform sampler2D tWave; uniform float uTime,uRain,uWind,uNight; uniform vec2 uBay;
${RIPPLES}
vec3 wN; float wRough;
/** Lamps and lit towers on the far bank, smeared into streaks by the waves. Placed on a ring round the camera: that keeps each streak pointing at the viewer. */
vec3 bankLights(vec3 r){ vec3 sum=vec3(0.); float e=max(r.y,0.); vec2 d=normalize(r.xz+1e-5);
  for(int i=0;i<2;i++){ vec2 q=cameraPosition.xz+d*(380.+350.*float(i)), c=floor(q/19.); vec3 h=hash32(c+float(i)*31.); vec2 o=q-(c+.5+(h.xy-.5)*.5)*19.; float on=step(.50,h.z);
    vec3 col=h.x<.55?vec3(1.,.62,.28):h.x<.82?vec3(.85,.92,1.):h.x<.90?vec3(.25,.55,1.):h.x<.95?vec3(1.,.20,.22):vec3(.25,1.,.62);
    sum+=col*on*exp(-dot(o,o)*.045)*exp(-e*mix(26.,7.,fract(h.z*9.)))*(.35+1.6*fract(h.y*5.)); } return sum; }`)
      .replace('#include <color_fragment>', `
  float dist=length(vViewPosition); vec2 p=vWp.xz; float bay=smoothstep(780.,520.,distance(p,uBay)), t=uTime;
  vec2 a=texture2D(tWave,p/29.+t*vec2(.011,.017)).xy*2.-1.004, b=texture2D(tWave,p.yx/9.7-t*vec2(.034,.019)).yx*2.-1.004;
  vec2 n=a*.9+b*.8;
#ifndef LOW
  n+=(texture2D(tWave,vec2(p.x*.8+p.y*.6,p.y*.8-p.x*.6)/3.1+t*vec2(.09,-.05)).xy*2.-1.004)*.8*exp(-dist*.012);
#endif
  float gustq=texture2D(tWave,p/310.+t*.004).b; // cat's paws: rough and smooth patches
  float chop=mix(.55,1.,bay)*(.05+.085*uWind)*(.45+1.1*gustq); n*=chop*(.35+.65*exp(-dist*.004));
  if(uRain>.01){ float k=smoothstep(60.,20.,dist); vec3 r=rings(p*1.7,t,uRain)+rings(p.yx*2.6+5.,t*1.2,uRain); n+=r.xy*.32*k; n+=(hash32(floor(p*9.)+floor(t*14.)).xy-.5)*.05*uRain*exp(-dist*.02); }
  wN=normalize(vec3(-n.x,1.,-n.y)); vec3 V=normalize(vWp-cameraPosition), rr=reflect(V,wN); if(rr.y<.015) wN=normalize(normalize(vec3(rr.x,.015,rr.z))-V); // never mirror what is under the surface
  wRough=.055+.10*chop*4.*(1.-exp(-dist*.006))+.16*uRain;
  vec3 deep=mix(vec3(.052,.056,.026),vec3(.014,.050,.046),bay); float up_=clamp(dot(wN,-V),0.,1.);
  diffuseColor.rgb=deep*(.75+.5*gustq)*(1.+.55*uRain)+vec3(.010,.022,.014)*max(a.x+b.y,0.);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=wRough;')
      .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(wN,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'if(uNight>.02){ vec3 r2=reflect(V,normalize(wN*vec3(1.6,1.,1.6))); float f=.02+.98*pow(1.-up_,5.); totalEmissiveRadiance+=bankLights(vec3(r2.x,abs(r2.y),r2.z))*f*uNight*uNight*1.5; }');
  };
  m.customProgramCacheKey = () => 'water-' + low;
  return m;
}

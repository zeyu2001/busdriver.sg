// Tiling ground textures, drawn once on the GPU. All hold: rg = slope (0.5 = flat), b = tone, a = height or joint depth.
import type * as THREE from 'three';
import type { Quality } from '../../core/types';
import { bakeTexture } from '../atmos/gpu';

/** Runs vec2 H(uv) (height, tone) three times to get the slope. k = steepness. */
const withSlope = (k: number, eps = 1 / 1024) => /* glsl */`
void main(){ vec2 v[3]; for(int i=0;i<3*uOne;i++) v[i]=H(vUv+${eps.toFixed(7)}*vec2(i&1,i>>1)); gl_FragColor=vec4(clamp((v[0].xx-vec2(v[1].x,v[2].x))*${k.toFixed(2)}+.5,0.,1.),v[0].yx); }`;

/** Dense-graded asphalt, 1.6 m: stones of three sizes pressed into a dark binder, a few pale or reddish ones. */
const ASPHALT = /* glsl */`
vec2 H(vec2 uv){ vec2 w=uv+vec2(vnoise(uv*60.,60.,1.),vnoise(uv*60.,60.,2.))*.004;
  vec3 a=cells(w*118.,118.,3.,1.), b=cells(w*205.,205.,4.,1.), c=cells(w*340.,340.,5.,1.);
  float big=step(.52,a.z)*smoothstep(.54,.24,a.x+(a.z-.5)*.2), mid=smoothstep(.55,.25,b.x), fin=smoothstep(.6,.2,c.x);
  float h=max(big*(.72+.28*fract(a.z*7.)),max(mid*.62,fin*.4)); h*=.72+.28*vnoise(uv*18.,18.,6.);
  float id=big>.35?fract(a.z*13.7):mid>.4?fract(b.z*9.1):.25; float tone=mix(.22,.35+.65*id*id,smoothstep(.15,.5,h)); tone+=.10*(vnoise(uv*300.,300.,8.)-.5);
  return vec2(h,clamp(tone,0.,1.)); }`;

/** Road story, 13 m: r cracks, g oil and stains, b blotches of wear, a = how high the surface lies (puddles fill the low spots). */
const ROAD = /* glsl */`
float crack(vec2 uv,float per,float s,float w){ vec2 q=uv+vec2(fbm(uv,14.,s,4),fbm(uv,14.,s+1.,4))*.05; vec3 c=cells(q*per,per,s,.95); return smoothstep(w,w*.25,c.y-c.x); }
void main(){ float keep=smoothstep(.02,.16,fbm(vUv,4.,2.,3)), k2=smoothstep(.06,.2,fbm(vUv+.37,5.,3.,3));
  float c=max(crack(vUv,5.,11.,.018)*keep,crack(vUv,17.,12.,.045)*k2*keep);
  float o=0.; for(int i=0;i<3;i++){ float p=9.+7.*float(i); vec3 s=cells(vUv*p,p,20.+float(i),1.); o=max(o,step(.86,s.z)*smoothstep(.34*fract(s.z*17.)+.04,.0,s.x+.12*fbm(vUv,40.,31.,2))); }
  float b=fbm(vUv,6.,41.,5)*1.2+.5, h=fbm(vUv,3.,51.,4)*1.15+.5;
  gl_FragColor=vec4(c,o,clamp(b,0.,1.),clamp(h,0.,1.)); }`;

/** Interlocking blocks 20 x 10 cm in herringbone, 1.6 m. tone = one random value per block. */
const PAVER = /* glsl */`
vec2 H(vec2 uv){ vec2 p=uv*16.,i=floor(p),f=p-i; float k=mod(i.x-i.y,4.); vec2 st=i,q=f,sz=vec2(2.,1.);
  if(k>.5&&k<1.5){ st.x-=1.; q.x+=1.; } else if(k>2.5){ sz=vec2(1.,2.); } else if(k>1.5){ st.y-=1.; q.y+=1.; sz=vec2(1.,2.); }
  vec3 r=h2(mod(st,16.),7.); q+=(r.xy-.5)*.05; vec2 e=min(q,sz-q); float d=min(e.x,e.y), n=fbm(uv,48.,3.,3);
  float h=smoothstep(.022,.125,d+n*.04); h*=.86+.14*r.z+.12*n; return vec2(h,clamp(r.z+n*.22,0.,1.)); }`;

/** Cast slabs, 8 x 8 to the tile, with tight joints and a chipped corner here and there. */
const SLAB = /* glsl */`
vec2 H(vec2 uv){ vec2 p=uv*8.,i=floor(p),f=p-i; vec3 r=h2(mod(i,8.),9.); vec2 e=min(f,1.-f); float n=fbm(uv,36.,3.,4), d=min(e.x,e.y);
  float chip=step(.86,r.x)*smoothstep(.12,.06,length(e)+n*.12); float h=smoothstep(.004,.017,d+n*.006)*(1.-.55*chip);
  h*=.90+.05*r.y+.05*r.z*(f.x-.5)*2.+.10*n; return vec2(h,clamp(.5+(r.z-.5)*.62+n*.55-chip*.25,0.,1.)); }`;

/** Cowgrass, 1.5 m: short broad blades in rosettes over runners and soil. */
const GRASS = /* glsl */`
vec2 H(vec2 uv){ float h=.06+.1*vnoise(uv*90.,90.,1.),tone=.10+.2*vnoise(uv*50.,50.,2.);
  for(int l=0;l<4;l++){ float per=16.+5.*float(l), base=.15+.17*float(l); vec2 p=uv*per,i=floor(p),f=p-i;
    for(int y=-uOne;y<=uOne;y++)for(int x=-uOne;x<=uOne;x++){ vec2 o=vec2(x,y); vec3 r=h2(mod(i+o,per),10.+float(l)),s=h2(mod(i+o,per),40.+float(l)); vec2 q=f-o-r.xy;
      float a0=r.z*6.2832; for(int b=0;b<4;b++){ float a=a0+float(b)*1.62+s.x*.6, L=.62+.42*fract(s.y*(3.+float(b)*5.)); vec2 d=vec2(cos(a),sin(a)); float t=dot(q,d); if(t<=0.||t>L) continue;
        float u=t/L, bend=(s.z-.5)*.35*u*u, v=abs(dot(q,vec2(-d.y,d.x))-bend), w=.085*(1.-u*u*u)*(.55+.9*sqrt(min(u*4.,1.))); if(v>w) continue;
        float hh=base+.36*sin(u*2.5+.25)-.10*v/w; if(hh>h){ h=hh; tone=.30+.42*fract(s.x*7.+float(b)*.31)+.16*u-.10*(1.-smoothstep(0.,.02,v))+step(.955,fract(s.y*31.))*.4; } } } }
  return vec2(clamp(h,0.,1.),clamp(tone,0.,1.)); }`;

/** Slow variation for everything, sampled at 40 to 300 m: r, g, a soft fields, b streaky stains. */
const MACRO = /* glsl */`
void main(){ vec2 w=vec2(fbm(vUv,4.,1.,3),fbm(vUv,4.,2.,3))*.12; gl_FragColor=clamp(vec4(fbm(vUv+w,4.,3.,6)*1.25+.5,fbm(vUv-w,8.,4.,5)*1.25+.5,fbm(vUv+vec2(w.x,0.),16.,5.,5)*1.3+.5,fbm(vUv,24.,6.,4)*1.3+.5),0.,1.); }`;

export type GroundTextures = Record<'asphalt' | 'road' | 'paver' | 'slab' | 'grass' | 'macro', THREE.Texture>;
export function groundTextures(q: Quality, r: THREE.WebGLRenderer): GroundTextures {
  const n = q.tier === 'low' ? 512 : 1024, an = q.tier === 'high' ? 8 : q.tier === 'mid' ? 4 : 2;
  return { asphalt: bakeTexture(r, n, ASPHALT + withSlope(0.55), an), road: bakeTexture(r, n, ROAD, an), paver: bakeTexture(r, n, PAVER + withSlope(1.6), an), slab: bakeTexture(r, n, SLAB + withSlope(1.1), an), grass: bakeTexture(r, n, GRASS + withSlope(1.0, 1 / 512), an), macro: bakeTexture(r, 512, MACRO, 2) };
}

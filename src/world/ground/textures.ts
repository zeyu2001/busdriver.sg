// What no scan holds: the slow story of a street, drawn once on the GPU.
import type * as THREE from 'three';
import type { Quality } from '../../core/types';
import { bakeTexture } from '../atmos/gpu';

/** Road story, 13 m: r cracks, g oil and stains, b blotches of wear, a = how high the surface lies (puddles fill the low spots). */
const ROAD = /* glsl */`
float crack(vec2 uv,float per,float s,float w){ vec2 q=uv+vec2(fbm(uv,14.,s,4),fbm(uv,14.,s+1.,4))*.05; vec3 c=cells(q*per,per,s,.95); return smoothstep(w,w*.25,c.y-c.x); }
void main(){ float keep=smoothstep(.02,.16,fbm(vUv,4.,2.,3)), k2=smoothstep(.06,.2,fbm(vUv+.37,5.,3.,3));
  float c=max(crack(vUv,5.,11.,.018)*keep,crack(vUv,17.,12.,.045)*k2*keep);
  float o=0.; for(int i=0;i<3;i++){ float p=9.+7.*float(i); vec3 s=cells(vUv*p,p,20.+float(i),1.); o=max(o,step(.86,s.z)*smoothstep(.34*fract(s.z*17.)+.04,.0,s.x+.12*fbm(vUv,40.,31.,2))); }
  float b=fbm(vUv,6.,41.,5)*1.2+.5, h=fbm(vUv,3.,51.,4)*1.15+.5;
  gl_FragColor=vec4(c,o,clamp(b,0.,1.),clamp(h,0.,1.)); }`;

/** Slow variation for everything, sampled at 40 to 300 m: r, g, a soft fields, b streaky stains. */
const MACRO = /* glsl */`
void main(){ vec2 w=vec2(fbm(vUv,4.,1.,3),fbm(vUv,4.,2.,3))*.12; gl_FragColor=clamp(vec4(fbm(vUv+w,4.,3.,6)*1.25+.5,fbm(vUv-w,8.,4.,5)*1.25+.5,fbm(vUv+vec2(w.x,0.),16.,5.,5)*1.3+.5,fbm(vUv,24.,6.,4)*1.3+.5),0.,1.); }`;

export type GroundTextures = Record<'road' | 'macro', THREE.Texture>;
export function groundTextures(q: Quality, r: THREE.WebGLRenderer): GroundTextures {
  const n = q.tier === 'low' ? 512 : 1024, an = q.tier === 'high' ? 8 : q.tier === 'mid' ? 4 : 2; return { road: bakeTexture(r, n, ROAD, an), macro: bakeTexture(r, 512, MACRO, 2) };
}

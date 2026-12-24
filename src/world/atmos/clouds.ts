// The cumulus layer. A real cloud volume (flat bases, piled-up tops) is ray marched into a panorama texture,
// a few rows per frame, then two such panoramas are cross-faded and drifted with the wind by the sky shader.
import * as THREE from 'three';
import type { Quality } from '../../core/types';
import { clamp } from '../../core/shared';
import { Pass, TILE_NOISE, whenLinked } from './gpu';

export interface CloudSet { cover: number; sheet: number; base: number; thick: number; density: number }
export const CLOUD_ALT = 1500, TILE = 26000;

/** Shared by the bake and the sky shader: direction <-> panorama coordinates. Rows are packed towards the horizon. */
export const PANO_GLSL = /* glsl */`
vec2 panoUv(vec3 d){ return vec2(atan(d.z,d.x)*.15915494+.5, pow(clamp(asin(clamp(d.y,-1.,1.))/1.5707963,0.,1.),.62)); }
vec3 panoDir(vec2 uv){ float e=pow(uv.y,1./.62)*1.5707963,a=(uv.x-.5)*6.2831853; return vec3(cos(e)*cos(a),sin(e),cos(e)*sin(a)); }
`;

// top height map: domes of many sizes in clusters. r = cloud top 0..1, g = same but only for the big ones
const HEAPS = TILE_NOISE + /* glsl */`
uniform float uCover,uSheet;
float heaps(vec2 uv,float per,float s,float cov,float fat){
  vec2 p=uv*per,i=floor(p),f=p-i; float t=0.;
  for(int y=-uOne;y<=uOne;y++)for(int x=-uOne;x<=uOne;x++){ vec2 o=vec2(x,y); vec3 h=h2(mod(i+o,per),s), g=h2(mod(i+o,per),s+31.);
    float size=smoothstep(1.-cov,1.-cov*.35,h.z); if(size<=0.) continue;
    vec2 q=o+.5+(h.xy-.5)*.75-f; float an=g.x*3.14159; q=mat2(cos(an),-sin(an),sin(an),cos(an))*q; q.x*=mix(1.,1.7,g.y);
    float rr=dot(q,q)/(fat*fat*(.35+.65*size)); if(rr<1.) t=max(t,(.35+.65*size*g.z)*sqrt(1.-rr)*size); }
  return t; }
void main(){
  float cl=smoothstep(-.2,.24,fbm(vUv,3.,5.,3)); // open and crowded parts of the sky
  vec2 w=vUv+vec2(fbm(vUv,9.,11.,3),fbm(vUv,9.,12.,3))*.035;
  float cov=clamp(uCover*(.35+1.0*cl),0.,1.);
  float big=heaps(w,7.,1.,cov*.95,.70), tw=max(heaps(w,23.,7.,.95,.72),.75*heaps(w,41.,8.,.95,.72)); // a big one is a crowd of towers, not one dome
  float mid=heaps(w,15.,2.,cov,.66)*(.35+.65*tw)*.62, sml=heaps(w,31.,3.,cov*.95,.7)*.25;
  float t=max(big*(.30+.85*tw),max(mid,sml));
  t=max(t,uSheet*(.55+.9*fbm(vUv,7.,21.,4)+.35*cl));
  gl_FragColor=vec4(clamp(t,0.,1.),big,cl,1.);
}`;

// r = lumps (inverted cells + smooth noise), g = finer lumps, b = finest
const LUMPS = /* glsl */`
uniform float uZ;
vec3 hh(vec3 p,float per,float s){ return h3(mod(p,per)+vec3(0.,0.,s*97.)); }
float wor(vec3 p,float per,float s){ vec3 i=floor(p),f=p-i; float d=9.; for(int z=-uOne;z<=uOne;z++)for(int y=-uOne;y<=uOne;y++)for(int x=-uOne;x<=uOne;x++){ vec3 o=vec3(x,y,z),h=hh(i+o,per,s); d=min(d,length(o+h-f)); } return 1.-clamp(d,0.,1.); }
float vn(vec3 p,float per,float s){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); float v=0.; for(int k=0;k<8*uOne;k++){ vec3 o=vec3(k&1,(k>>1)&1,k>>2),w=mix(1.-f,f,o); v+=w.x*w.y*w.z*hh(i+o,per,s).x; } return v; }
void main(){ vec3 p=vec3(vUv,uZ);
  float a=wor(p*4.,4.,1.)*.6+wor(p*8.,8.,2.)*.28+wor(p*16.,16.,3.)*.12;
  float b=wor(p*8.,8.,4.)*.6+wor(p*16.,16.,5.)*.4;
  float n=vn(p*4.,4.,6.)*.55+vn(p*8.,8.,7.)*.3+vn(p*16.,16.,8.)*.15;
  gl_FragColor=vec4(a*.7+n*.45-.08,b,wor(p*20.,20.,9.),1.);
}`;

const MARCH = /* glsl */`
precision highp sampler3D;
uniform sampler3D tLumps; uniform sampler2D tHeaps;
uniform vec3 uSun; uniform vec2 uOff; uniform vec4 uShape; // base m, thickness m, density, how open the sky is overhead (towers read better from the side)
${PANO_GLSL}
const float RE=6371000.;
float shell(float y,float h){ float b=y*RE; return 2.*h*RE/(sqrt(b*b+2.*RE*h)+b); }
float lump;
float dens(vec3 p,float alt,bool fine){
  vec3 q=vec3(p.x+uOff.x,alt*.9,p.z+uOff.y); vec3 wv=textureLod(tLumps,q.zxy/5200.,0.).rgb-.5;
  float top=textureLod(tHeaps,(q.xz+wv.xy*1300.)/${TILE.toFixed(1)},0.).r*uShape.y*mix(1.,smoothstep(1200.,7000.,length(p.xz)),uShape.w), a=alt-uShape.x;
  top=max(top-160.,0.)*1.06; if(top<=0.||a<=0.||a>top*1.45+200.) return 0.;
  float up=smoothstep(0.,600.,a), big=top/uShape.y;
  lump=textureLod(tLumps,q/3300.,0.).r-.52; float sd=top-a+lump*mix(380.,2100.,up)*(.10+.90*big);
  if(fine){ float m=textureLod(tLumps,q/1500.,0.).g-.52; sd+=m*mix(140.,1000.,up)*(.25+.75*big); lump+=m*.8; }
  return clamp(sd/130.,0.,1.)*smoothstep(0.,60.,a+lump*70.);
}
float curve(vec3 p){ return p.y+dot(p.xz,p.xz)/(2.*RE); }
void main(){
  vec3 d=panoDir(vUv); float t0=shell(d.y,uShape.x), t1=min(shell(d.y,uShape.x+uShape.y*1.3+200.),62000.);
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float T=1.,sunL=0.,amb=0.,far=0.,t=t0; vec3 L=uSun; bool inside=false;
  for(int i=0;i<STEPS;i++){
    if(t>t1||T<.02) break;
    float st=max(60.,t*.0085); vec3 p=d*t; float r=dens(p,curve(p),true);
    if(r<=0.){ inside=false; t+=st*1.5; continue; }
    if(!inside&&i>0){ inside=true; float lo=t-st*1.5,hi=t; for(int k=0;k<4;k++){ float m=(lo+hi)*.5; vec3 q=d*m; if(dens(q,curve(q),true)>0.) hi=m; else lo=m; } t=hi+st*.3*jit; p=d*t; r=dens(p,curve(p),true); } // find the skin, or flat bases show steps
    float alt=curve(p), lm=lump, tau=0., s=45.;
    for(int k=0;k<LSTEPS;k++){ vec3 q=p+L*s; float o=dens(q,curve(q),k<3); tau+=o*s*.62; s*=2.05; }
    tau*=uShape.z;
    float h=clamp((alt-uShape.x)/uShape.y,0.,1.);
    float lit=.74*exp(-tau*1.25)+.19*exp(-tau*.25)+.07*exp(-tau*.05);
    float crease=smoothstep(-.30,.24,lm); // dents between lumps see less sky
    float e=exp(-r*uShape.z*st), w=T*(1.-e);
    sunL+=w*lit*(.45+.55*crease); amb+=w*mix(.22,1.,pow(h,.5))*(.45+.55*crease); far+=w*exp(-t/26000.); T*=e; t+=st;
  }
  float a=(1.-T)*smoothstep(62000.,40000.,t0); float k=a/max(1.-T,1e-4);
  gl_FragColor=vec4(sunL*k,amb*k,far*k,a);
}`;

export class Clouds {
  readonly a: THREE.WebGLRenderTarget; readonly b: THREE.WebGLRenderTarget;
  /** for the sky shader: which panorama, how much of b, and how far each has drifted since it was made */
  readonly u = { tCa: { value: null as THREE.Texture | null }, tCb: { value: null as THREE.Texture | null }, uCmix: { value: 0 }, uCdrift: { value: new THREE.Vector4() } };
  private lumps: THREE.WebGL3DRenderTarget; private heaps: THREE.WebGLRenderTarget; private heapPass: Pass; private march: Pass;
  private row = -1; private heapRow = -1; private off = new THREE.Vector2(3000, 9000); private bakeOff = [new THREE.Vector2(), new THREE.Vector2()]; private back = 1; private fade = 1; private idle = 0;
  private wind = new THREE.Vector2(-9, 5); private rowsPerFrame: number;
  /** Nothing may be drawn before this. */
  readonly linked: Promise<void>;
  constructor(private r: THREE.WebGLRenderer, q: Quality) {
    const [w, h] = q.tier === 'high' ? [2048, 640] : q.tier === 'mid' ? [1536, 448] : [1024, 256];
    const o = { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter } as const;
    this.a = new THREE.WebGLRenderTarget(w, h, o); this.b = new THREE.WebGLRenderTarget(w, h, o);
    this.rowsPerFrame = q.tier === 'high' ? 6 : 4;
    const n = 64; this.lumps = new THREE.WebGL3DRenderTarget(n, n, n, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    this.lumps.texture.wrapR = THREE.RepeatWrapping;
    const lp = new Pass(TILE_NOISE + LUMPS, { uZ: { value: 0 } });
    this.heaps = new THREE.WebGLRenderTarget(512, 512, { ...o, wrapT: THREE.RepeatWrapping });
    this.heapPass = new Pass(HEAPS, { uCover: { value: 0 }, uSheet: { value: 0 } });
    this.march = new Pass(MARCH, { tLumps: { value: this.lumps.texture }, tHeaps: { value: this.heaps.texture }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uOff: { value: new THREE.Vector2() }, uShape: { value: new THREE.Vector4() } });
    this.march.mat.defines = { STEPS: q.tier === 'low' ? 64 : 140, LSTEPS: q.tier === 'low' ? 4 : 6 };
    this.u.tCa.value = this.a.texture; this.u.tCb.value = this.b.texture;
    this.linked = whenLinked(Promise.all([lp.warm(r, this.lumps), this.heapPass.warm(r, this.heaps), this.march.warm(r, this.a)]), () => { for (let z = 0; z < n; z++) { lp.u.uZ.value = (z + 0.5) / n; lp.draw(r, this.lumps, z); } lp.dispose(); });
  }
  private begin(c: CloudSet, sun: THREE.Vector3) {
    this.heapPass.u.uCover.value = c.cover; this.heapPass.u.uSheet.value = c.sheet; this.heapRow = 0;
    (this.march.u.uSun.value as THREE.Vector3).set(sun.x, Math.max(sun.y, 0.05), sun.z).normalize();
    (this.march.u.uShape.value as THREE.Vector4).set(c.base, c.thick, c.density, clamp(1.15 - c.cover, 0, 1));
    this.bakeOff[this.back].copy(this.off); (this.march.u.uOff.value as THREE.Vector2).copy(this.off).multiplyScalar(-1); this.row = 0;
  }
  /** One helping of work; true when the panorama is complete. Low rows look through far more air than high ones, so they come fewer at a time. */
  private rows(n: number) {
    if (this.heapRow >= 0) { const e = Math.min(512, this.heapRow + n * 8); this.heapPass.draw(this.r, this.heaps, 0, 0, [this.heapRow, e]); this.heapRow = e >= 512 ? -1 : e; return false; }
    const t = this.back ? this.b : this.a, e = Math.min(t.height, this.row + Math.max(2, Math.round(n * (0.5 + 1.2 * this.row / t.height)))); 
    this.march.draw(this.r, t, 0, 0, [this.row, e]); this.row = e >= t.height ? -1 : e; return this.row < 0;
  }
  /** Whole panorama at once: only at start-up or for a hard cut. */
  now(c: CloudSet, sun: THREE.Vector3) { this.begin(c, sun); while (!this.rows(32)); this.fade = 1; this.place(); this.back ^= 1; this.idle = 0; }
  private place() {
    const m = this.back ? this.fade : 1 - this.fade; this.u.uCmix.value = m;
    this.u.uCdrift.value.set(this.off.x - this.bakeOff[0].x, this.off.y - this.bakeOff[0].y, this.off.x - this.bakeOff[1].x, this.off.y - this.bakeOff[1].y);
  }
  /** hurry = weather is changing, so do not rest between panoramas */
  update(dt: number, c: CloudSet, sun: THREE.Vector3, windy: number, hurry: boolean) {
    this.off.addScaledVector(this.wind, dt * (0.6 + windy));
    if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt / (hurry ? 2.5 : 7)); this.place(); if (this.fade >= 1) { this.back ^= 1; this.idle = 0; } return; }
    if (this.row >= 0) { if (this.rows(this.rowsPerFrame * (hurry ? 2 : 1))) this.fade = 0; else { this.placeHeld(); } return; }
    this.placeHeld(); this.idle += dt; if (this.idle > (hurry ? 0 : 9)) this.begin(c, sun);
  }
  private placeHeld() { const f = this.back ^ 1; this.u.uCmix.value = f; const d = this.u.uCdrift.value; if (f) { d.z = this.off.x - this.bakeOff[1].x; d.w = this.off.y - this.bakeOff[1].y; } else { d.x = this.off.x - this.bakeOff[0].x; d.y = this.off.y - this.bakeOff[0].y; } }
  dispose() { for (const t of [this.a, this.b, this.lumps, this.heaps]) t.dispose(); this.heapPass.dispose(); this.march.dispose(); }
}

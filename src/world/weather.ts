// Weather kinds as numbers that can be blended, and what falls from the sky: streaks and splashes.
import * as THREE from 'three';
import { clamp } from '../core/shared';
import type { Ctx, Quality } from '../core/types';
import { HAZE_GLSL, uHaze } from './atmos/haze';

export type WeatherKind = 'clear' | 'cloudy' | 'drizzle' | 'storm';
export interface Mood {
  cover: number; sheet: number; base: number; thick: number; density: number;   // cumulus
  veil: number; veilLight: number; shelf: number; cirrus: number;               // overcast sheet, its brightness, storm shelf cloud, ice cloud
  sun: number; haze: number; hazeTall: number;                      // direct sun, air density per metre, height of the haze layer in metres
  rain: number; wind: number; dull: number;                                      // dull = how far colours of the air go to slate
}
export const MOODS: Record<WeatherKind, Mood> = {
  clear: { cover: 0.25, sheet: 0, base: 850, thick: 3700, density: 0.0085, veil: 0, veilLight: 1, shelf: 0, cirrus: 0.75, sun: 1, haze: 0.00027, hazeTall: 1100, rain: 0, wind: 0.3, dull: 0 },
  cloudy: { cover: 0.62, sheet: 0.16, base: 750, thick: 2700, density: 0.0085, veil: 0.12, veilLight: 0.95, shelf: 0, cirrus: 0.4, sun: 0.42, haze: 0.00036, hazeTall: 1100, rain: 0, wind: 0.5, dull: 0.3 },
  drizzle: { cover: 0.9, sheet: 0.5, base: 600, thick: 2200, density: 0.009, veil: 0.95, veilLight: 0.80, shelf: 0, cirrus: 0, sun: 0.07, haze: 0.00095, hazeTall: 2600, rain: 0.38, wind: 0.55, dull: 0.8 },
  storm: { cover: 1, sheet: 0.65, base: 480, thick: 2600, density: 0.011, veil: 1, veilLight: 0.40, shelf: 1, cirrus: 0, sun: 0.02, haze: 0.0026, hazeTall: 4000, rain: 1, wind: 1.15, dull: 1 },
};
const keys = Object.keys(MOODS.clear) as (keyof Mood)[];
export const mixMood = (a: Mood, b: Mood, t: number, out: Mood) => { for (const k of keys) out[k] = a[k] + (b[k] - a[k]) * t; return out; };

/** Drops live in world space and wrap around the camera, so driving through them looks right by itself. */
const STREAK_V = /* glsl */`
attribute vec4 aSeed; uniform vec3 uCam,uVel,uFall,uBox; uniform float uT,uAmount,uExpo,uWide; uniform mat4 uCover; uniform vec3 uCoverHalf; uniform sampler2D tGust;
varying vec2 vQ; varying float vA; varying vec3 vRay;
float hs(float x){ return fract(sin(x*127.1)*43758.5453); }
void main(){
  vec3 v=uFall*(.85+.3*aSeed.w); v.xz+=(vec2(hs(aSeed.x*91.),hs(aSeed.z*77.))-.5)*1.4;
  vec3 p=aSeed.xyz*uBox+v*uT; p=mod(p-uCam+uBox*.5,uBox)-uBox*.5; // relative to the camera
  vec3 rel=(v-uVel)*uExpo; float len=length(rel);
  vec3 mid=p; float dist=length(p);
  vec2 g=(p.xz+uCam.xz)*.011+uT*vec2(.21,.13); float gust=texture2D(tGust,g).g; // curtains of heavier rain sweep past
  float keep=step(aSeed.w,uAmount*(.45+1.4*smoothstep(.36,.64,gust)));
  vec3 side=normalize(cross(rel,p)+1e-5); float wpx=max(uWide,dist*.00085);
  vA=keep*smoothstep(1.1,2.6,dist)*smoothstep(.5,.36,max(abs(p.x/uBox.x),abs(p.z/uBox.z)))*(uWide/wpx)*min(1.,.55/max(len,.3)+.35);
  vec3 c=(uCover*vec4(p+uCam,1.)).xyz; if(all(lessThan(abs(c),uCoverHalf))) vA=0.; // dry inside the bus
  vec3 q=mid+rel*(position.y-.5)+side*position.x*wpx; vQ=vec2(position.x*2.,position.y); vRay=q;
  gl_Position=vA<=.003?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(q+uCam,1.);
}`;
const STREAK_F = /* glsl */`
varying vec2 vQ; varying float vA; varying vec3 vRay; uniform vec3 uLight;
${HAZE_GLSL}
void main(){
  float a=vA*(1.-vQ.x*vQ.x)*smoothstep(0.,.25,vQ.y)*smoothstep(1.,.6,vQ.y);
  vec3 c=hazeColor(normalize(vRay))*1.15+uLight;
  gl_FragColor=vec4(c,a*.36);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const SPLASH_V = /* glsl */`
attribute vec4 aAt; attribute float aSeed; uniform vec3 uCam; uniform float uT; varying vec2 vQ; varying float vL; varying vec3 vRay;
void main(){
  float l=(uT-aAt.w)/.26; vL=l; vec3 c=aAt.xyz; vec3 to=uCam-c; float d=length(to); vec2 s=normalize(vec2(to.z,-to.x)+1e-5);
  float sz=(.022+.038*aSeed*aSeed)*(.5+.9*min(l,1.))*(1.+d*.05); vQ=position.xy*vec2(2.,1.);
  vec3 p=c+vec3(s.x,0.,s.y)*position.x*sz*1.7+vec3(0.,position.y*sz*1.25,0.); vRay=p-uCam;
  gl_Position=l<0.||l>1.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const SPLASH_F = /* glsl */`
varying vec2 vQ; varying float vL; varying vec3 vRay; uniform vec3 uLight;
${HAZE_GLSL}
void main(){ // a little crown: an arc that opens and thins, with beads
  float y=vQ.y, w=abs(vQ.x), arc=.25+.75*y; float rim=smoothstep(.34,.0,abs(w-arc*(.35+.6*vL)))*smoothstep(1.,.35,y)*(1.-vL);
  float foot=smoothstep(.16,0.,y)*smoothstep(1.,.3,w)*(1.-vL);
  float a=(rim*(.45+.3*sin(vQ.x*17.+y*9.))+foot*.7)*.36; if(a<.01) discard;
  gl_FragColor=vec4(hazeColor(normalize(vRay))*1.3+uLight,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Rain {
  readonly group = new THREE.Group();
  private near: THREE.Mesh; private far: THREE.Mesh; private splash: THREE.Mesh; private at: THREE.InstancedBufferAttribute; private cursor = 0; private due = 0; private t = 0;
  private prev = new THREE.Vector3(NaN); private vel = new THREE.Vector3(); private u: Record<string, THREE.IUniform>; private counts: [number, number, number];
  constructor(q: Quality, gust: THREE.Texture) {
    this.counts = q.tier === 'high' ? [13000, 13000, 900] : q.tier === 'mid' ? [7000, 6000, 500] : [1700, 1300, 140];
    this.u = { uHaze, uCam: { value: new THREE.Vector3() }, uVel: { value: this.vel }, uFall: { value: new THREE.Vector3() }, uT: { value: 0 }, uAmount: { value: 0 }, uLight: { value: new THREE.Vector3() }, tGust: { value: gust }, uCover: { value: new THREE.Matrix4().makeScale(0, 0, 0).setPosition(1e6, 0, 0) }, uCoverHalf: { value: new THREE.Vector3() } };
    const quad = new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]);
    const make = (n: number, vert: string, frag: string, extra: Record<string, THREE.IUniform>, attr: (g: THREE.InstancedBufferGeometry) => void, order: number) => {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(quad, 3)); g.instanceCount = n; attr(g);
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...this.u, ...extra }, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.frustumCulled = false; m.renderOrder = order; m.raycast = () => {}; this.group.add(m); return m;
    };
    const seeds = (n: number) => (g: THREE.InstancedBufferGeometry) => { const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(a, 4)); };
    this.far = make(this.counts[1], STREAK_V, STREAK_F, { uBox: { value: new THREE.Vector3(84, 30, 84) }, uExpo: { value: 0.07 }, uWide: { value: 0.018 } }, seeds(this.counts[1]), 950);
    this.near = make(this.counts[0], STREAK_V, STREAK_F, { uBox: { value: new THREE.Vector3(24, 14, 24) }, uExpo: { value: 0.036 }, uWide: { value: 0.0042 } }, seeds(this.counts[0]), 951);
    const n = this.counts[2]; this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    this.splash = make(n, SPLASH_V, SPLASH_F, {}, (g) => { g.setAttribute('aAt', this.at); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, () => Math.random()), 1)); }, 949);
    this.group.name = 'rain'; this.group.visible = false;
  }
  shelter(m: THREE.Matrix4 | null, half?: THREE.Vector3) { if (m && half) { (this.u.uCover.value as THREE.Matrix4).copy(m).invert(); (this.u.uCoverHalf.value as THREE.Vector3).copy(half); } else (this.u.uCoverHalf.value as THREE.Vector3).setScalar(0); }
  update(dt: number, cam: THREE.Vector3, amount: number, wind: number, light: THREE.Vector3, focus: THREE.Vector3, ctx?: Ctx) {
    if (this.prev.x === this.prev.x && dt > 0) { const k = 1 - Math.exp(-dt * 10), jump = this.prev.distanceToSquared(cam) > 400; if (jump) this.vel.set(0, 0, 0); else this.vel.lerp(this.prev.sub(cam).divideScalar(-dt).clampLength(0, 40), k); }
    this.prev.copy(cam); this.group.visible = amount > 0.004; if (!this.group.visible) return;
    this.t += dt; const u = this.u; u.uT.value = this.t; u.uAmount.value = amount; (u.uCam.value as THREE.Vector3).copy(cam);
    // light rain falls slower and in finer lines
    const fall = 5.5 + 4 * amount; (u.uFall.value as THREE.Vector3).set(-1.6 * wind, -fall, 1.0 * wind);
    (u.uLight.value as THREE.Vector3).copy(light);
    const g = (m: THREE.Mesh, n: number) => { (m.geometry as THREE.InstancedBufferGeometry).instanceCount = n; };
    g(this.near, Math.round(this.counts[0] * clamp(0.35 + amount, 0, 1))); g(this.far, Math.round(this.counts[1] * clamp(amount * 1.1, 0, 1)));
    // splashes are placed from here because the ground is not flat
    const n = this.counts[2]; this.due += (n / 0.27) * dt * clamp(amount * 1.2, 0, 1); let k = Math.min(n, Math.floor(this.due)); this.due -= Math.floor(this.due); if (!k) return;
    const a = this.at.array as Float32Array, first = this.cursor, w = ctx?.world;
    while (k-- > 0) { const r = 2 + 20 * Math.random() ** 1.5, an = Math.random() * 6.2832, x = cam.x + Math.cos(an) * r + this.vel.x * 0.15, z = cam.z + Math.sin(an) * r + this.vel.z * 0.15, i = this.cursor * 4;
      a[i] = x; a[i + 1] = w ? w.groundY(x, z, focus.y) : 0; a[i + 2] = z; a[i + 3] = this.t + Math.random() * dt; this.cursor = (this.cursor + 1) % n; }
    this.at.clearUpdateRanges(); if (this.cursor > first) this.at.addUpdateRange(first * 4, (this.cursor - first) * 4); this.at.needsUpdate = true;
  }
  dispose() { for (const m of [this.near, this.far, this.splash]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } }
}

/** Lightning: a few pulses over half a second. value() is the brightness now. */
export class Lightning {
  readonly dir = new THREE.Vector3(0, 0.3, 1); private wait = 4; private t = 9; private power = 0; private beats: number[] = [];
  constructor(private hit: (dist: number) => void) {}
  strike(from?: THREE.Vector2) {
    const dist = 400 + 5200 * Math.random() ** 1.6, az = from ? Math.atan2(from.y, from.x) + (Math.random() - 0.5) * 2.4 : Math.random() * 6.28;
    this.dir.set(Math.cos(az), 0.12 + 0.35 * Math.random(), Math.sin(az)).normalize(); this.power = clamp(1500 / (dist + 500), 0.28, 1.3); this.t = 0;
    this.beats = [0, 0.09 + Math.random() * 0.08, 0.24 + Math.random() * 0.15].slice(0, 1 + Math.floor(Math.random() * 3)); this.hit(dist);
  }
  update(dt: number, storm: number, from: THREE.Vector2) {
    this.t += dt; if (storm > 0.6) { this.wait -= dt; if (this.wait < 0) { this.wait = 5 + 17 * Math.random(); this.strike(from); } }
  }
  value() { if (this.t > 1) return 0; let v = 0; for (const b of this.beats) if (this.t >= b) v = Math.max(v, Math.exp(-(this.t - b) * 13)); return v * this.power; }
}

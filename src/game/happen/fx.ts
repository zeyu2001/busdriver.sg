// Soft particles (steam, spray, smoke, fireworks) and the flood water. All motion runs in the shader: a particle costs one write when it is born.
import * as THREE from 'three';
import { G, lerp } from '../../core/shared';
import type { Game } from '../api';

/** Ring buffer of round sprites. The oldest one is replaced when it is full. */
class Puffs {
  readonly points: THREE.Points; private a: THREE.BufferAttribute[]; private n = 0; private lo = 1e9; private hi = -1; private wrapped = false; private last = -99; readonly u;
  constructor(readonly max: number, glow: boolean) {
    const g = new THREE.BufferGeometry(), at = (name: string) => { const b = new THREE.BufferAttribute(new Float32Array(max * 4), 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, b); return b; };
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3)); this.a = [at('aFrom'), at('aGo'), at('aCol'), at('aForm')]; this.u = { uTime: G.uTime, uH: { value: 800 }, uLit: { value: new THREE.Color(1, 1, 1) } };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: this.u, defines: glow ? { GLOW: 1 } : {},
      vertexShader: /* glsl */`
uniform float uTime, uH; attribute vec4 aFrom, aGo, aCol, aForm; varying vec4 vC; varying float vCore; // from: xyz, birth. go: velocity, life. form: size, growth, fall, drag
void main() {
  float t = uTime - aFrom.w, k = t / max(aGo.w, .01); if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vC = vec4(0.); vCore = 0.; return; }
  float d = max(aForm.w, .001); vec3 p = aFrom.xyz + aGo.xyz * (1. - exp(-d * t)) / d; p.y -= .5 * aForm.z * t * t; vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
  gl_PointSize = min(420., max(1.5, (aForm.x + aForm.y * t) * uH * projectionMatrix[1][1] * .5 / max(.1, -mv.z)));
#ifdef GLOW
  vCore = step(aForm.x, 60.); vC = vec4(aCol.rgb * (1.7 + 3. * exp(-k * 5.)), aCol.a * (1. - k * k) * (.75 + .25 * sin(uTime * 34. + aFrom.x * 7. + aGo.y))); // a star keeps its colour nearly to the end
#else
  vCore = 0.; vC = vec4(aCol.rgb, aCol.a * smoothstep(0., .12, k) * (1. - k) * smoothstep(.4, 2.2, -mv.z));
#endif
}`,
      fragmentShader: /* glsl */`
uniform vec3 uLit; varying vec4 vC; varying float vCore;
void main() {
  float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard;
#ifdef GLOW
  gl_FragColor = vec4(vC.rgb * (pow(1. - r, 2.) + vCore * .8 * smoothstep(.45, .0, r)), vC.a);
#else
  gl_FragColor = vec4(vC.rgb * uLit, vC.a * pow(1. - r * r, 1.5));
#endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.visible = false; this.points.renderOrder = glow ? 9 : 8;
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, grow: number, fall: number, drag: number, r: number, g: number, b: number, alpha: number, wait = 0) {
    const i = this.n, t = G.uTime.value + wait; this.n = (i + 1) % this.max; if (!this.n) this.wrapped = true; const A = this.a; A[0].setXYZW(i, x, y, z, t); A[1].setXYZW(i, vx, vy, vz, life); A[2].setXYZW(i, r, g, b, alpha); A[3].setXYZW(i, size, grow, fall, drag); this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i); this.last = Math.max(this.last, t + life);
  }
  flush(h: number) {
    this.points.visible = G.uTime.value < this.last; this.u.uH.value = h; if (this.hi < 0) return; const lo = this.wrapped ? 0 : this.lo, n = this.wrapped ? this.max : this.hi - this.lo + 1; for (const a of this.a) { if (a.updateRanges.length > 20) { a.clearUpdateRanges(); a.addUpdateRange(0, this.max * 4); } else a.addUpdateRange(lo * 4, n * 4); a.needsUpdate = true; } // three empties the list when it has sent it this.lo = 1e9; this.hi = -1; this.wrapped = false;
  }
}

export type Shell = 'ball' | 'willow' | 'ring' | 'palm' | 'crackle';
export interface Fx {
  soft: Puffs; glow: Puffs;
  /** Water thrown up at a point, going (dx, dz), k = 0..1 how much. */
  splash(x: number, y: number, z: number, dx: number, dz: number, k: number): void;
  /** One breath of white steam or smoke. */
  steam(x: number, y: number, z: number, size: number, alpha: number, life?: number): void;
  /** A burst of small bits (dust, confetti). */
  bits(x: number, y: number, z: number, n: number, hex: number, v: number, size?: number): void;
  shell(x: number, y: number, z: number, kind: Shell, hex: number, size: number): void;
  update(dt: number): void;
}
export function createFx(g: Game): Fx {
  const low = g.quality.tier === 'low', soft = new Puffs(low ? 260 : 700, false), glow = new Puffs(low ? 1100 : 5200, true), R = Math.random, c = new THREE.Color(), size = new THREE.Vector2(); let steamT = 0;
  g.scene.add(soft.points, glow.points);
  const fx: Fx = {
    soft, glow,
    splash(x, y, z, dx, dz, k) {
      const n = Math.round((low ? 6 : 17) * k) + 2; for (let i = 0; i < n; i++) { const veil = i % 5 === 0, u = R(), v = (1.2 + u * 4.2) * (0.5 + k), s = R() * 0.5 - 0.25; soft.add(x + s, y, z + s, dx * v + (R() - 0.5) * 1.3, (1.6 + (1 - u) * 1.2 + R() * 1.9) * (0.4 + 0.75 * k), dz * v + (R() - 0.5) * 1.3, 0.6 + R() * 0.45, veil ? 0.35 + 0.4 * k : 0.05 + R() * 0.09, veil ? 1.5 * k : 0.12, 8.5, 0.6, 0.8, 0.77, 0.7, veil ? 0.2 : 0.75); } // a few thin veils, many drops
    },
    steam(x, y, z, s, a, life = 3) { soft.add(x, y, z, (R() - 0.5) * 0.3 + G.uWind.value * 0.4, 0.35 + R() * 0.35, (R() - 0.5) * 0.3, life * (0.7 + R() * 0.6), s, s * 0.45, -0.03, 0.2, 0.95, 0.96, 0.97, a); },
    bits(x, y, z, n, hex, v, s = 0.09) { c.setHex(hex); for (let i = 0; i < n; i++) { const a = R() * 6.283, w = v * (0.3 + R()); soft.add(x, y, z, Math.sin(a) * w, v * (0.6 + R()), Math.cos(a) * w, 0.7 + R() * 0.8, s * (0.6 + R()), 0, 6, 1.2, c.r, c.g, c.b, 0.9); } },
    shell(x, y, z, kind, hex, sz) {
      c.setHex(hex); const n = (low ? 60 : 190) * (kind === 'palm' ? 0.4 : kind === 'ring' ? 0.45 : 1); glow.add(x, y, z, 0, 0, 0, 0.7, sz * 2.6, 0, 0, 0, 0.3 + c.r * 0.5, 0.3 + c.g * 0.5, 0.3 + c.b * 0.5, 0.16);
      const tail = kind === 'palm' || kind === 'willow' ? (low ? 2 : 4) : kind === 'ball' && !low ? 2 : 1, tilt = R() * 6.283;
      for (let i = 0; i < n; i++) {
        const u = R() * 2 - 1, a = R() * 6.283, q = Math.sqrt(1 - u * u); let dx = q * Math.cos(a), dy = u, dz = q * Math.sin(a); if (kind === 'ring') { const b = (i / n) * 6.283; dx = Math.cos(b); dy = Math.sin(b) * 0.35 + (R() - 0.5) * 0.05; dz = Math.sin(b); const k = Math.cos(tilt), s = Math.sin(tilt); [dx, dz] = [dx * k + dz * s, dz * k - dx * s]; }
        const v = sz * (kind === 'ball' || kind === 'crackle' ? 0.75 + R() * 0.35 : 1) * (kind === 'willow' ? 0.8 : 1.15), life = (kind === 'willow' ? 3.4 : kind === 'palm' ? 2.6 : 1.9) * (0.75 + R() * 0.4), gold = kind === 'willow' || kind === 'palm';
        for (let k = 0; k < tail; k++) { const w = 1 - k * 0.045; glow.add(x, y, z, dx * v * w, dy * v * w, dz * v * w, life * (1 - k * 0.08), sz * 0.05 * (1 - k * 0.14), 0, gold ? sz * 0.05 : sz * 0.035, 1.25, gold ? 1 : c.r * 1.25, gold ? 0.66 : c.g * 1.25, gold ? 0.28 : c.b * 1.25, 0.95 - k * 0.2); }
        if (kind === 'crackle' && i % 3 === 0) { const e = (1 - Math.exp(-1.25 * 1.5)) / 1.25; glow.add(x + dx * v * e, y + dy * v * e - sz * 0.04, z + dz * v * e, 0, 0, 0, 0.25, sz * 0.07, 0, 0, 0, 1, 0.9, 0.7, 1, 1.3 + R() * 0.7); }
      }
    },
    update(dt) {
      // hot road after the rain: thin wisps come off the tar ahead of the player
      const e = g.env, hot = e.wet * (1 - Math.min(1, e.rain * 5)) * (1 - e.night) * Math.max(0, Math.min(1, e.sunDir.y * 2.5)); soft.u.uLit.value.setScalar(lerp(1, 0.2, e.night) * lerp(1, 0.72, e.rain)); // white things are only as white as the light
      if (hot > 0.12 && !low && (steamT -= dt) <= 0) { steamT = 0.035 / hot; const c0 = g.camera.matrixWorld.elements, a = Math.atan2(-c0[8], -c0[10]) + (R() - 0.5) * 1.1, d = 7 + R() * R() * 48, x = g.px + Math.sin(a) * d, z = g.pz + Math.cos(a) * d; if (g.world.surface(x, z, 0.3) === 'road') fx.steam(x, 0.2, z, 1.4 + R() * 2, 0.24 * hot, 4); }
      g.renderer.getDrawingBufferSize(size); soft.flush(size.y); glow.flush(size.y);
    },
  };
  return fx;
}

/** Deep brown water lying across the road: x across (0 = middle), z along. uPush = waves from the bus. */
export function floodMesh(w: number, len: number): { mesh: THREE.Mesh; push: { value: number }; level: { value: number } } {
  const push = { value: 0 }, level = { value: 0 }, m = new THREE.MeshStandardMaterial({ color: 0x8c7452, roughness: 0.09, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: G.uTime, uRain: G.uRain, uPush: push, uLevel: level, uSize: { value: new THREE.Vector2(w / 2, len / 2) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vP; uniform float uTime, uRain, uPush, uLevel; uniform vec2 uSize;
float hsh(vec2 p) { p = fract(p * vec2(127.13, 311.71)); p += dot(p, p + 34.3); return fract(p.x * p.y); }
float nse(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hsh(i), hsh(i + vec2(1., 0.)), f.x), mix(hsh(i + vec2(0., 1.)), hsh(i + 1.), f.x), f.y); }
float wav(vec2 p) { float h = nse(p * 1.3 + uTime * .35) * .5 + nse(p * 3.1 - uTime * .5) * .22 + sin(p.y * 2.4 - uTime * 5.) * uPush * .8 + sin(p.x * 3.1 + uTime * 4.) * uPush * .35;
  if (uRain > .02) { vec2 c = floor(p * 1.6), q = fract(p * 1.6) - .5; float t = fract(uTime * 1.1 + hsh(c)), r = length(q - (hsh(c + 7.) - .5) * .4); h += sin((r - t * .5) * 40.) * exp(-abs(r - t * .5) * 22.) * (1. - t) * uRain * .5; } return h; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 e = abs(vP) / uSize; float edge = 1. - max(e.x * .8, length(e * vec2(.55, 1.))) + (nse(vP * .45) - .5) * .35 + (nse(vP * 1.7) - .5) * .1 - (1. - uLevel); float deep = smoothstep(0., .35, edge);
  float foam = smoothstep(.0, .03, edge) * (1. - smoothstep(.03, .1, edge)) * smoothstep(.35, .7, nse(vP * 5. + uTime * .2)) + smoothstep(.72, .9, nse(vP * vec2(2.2, .9) + vec2(uTime * .12, 0.))) * .45 * deep; diffuseColor.a = max(smoothstep(0., .07, edge) * mix(.6, .96, deep), foam * .8); diffuseColor.rgb *= mix(1.2, .9, deep) * (.8 + .4 * nse(vP * .8 + uTime * .1)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .68, .6), foam * .7); if (diffuseColor.a < .01) discard; }`)
      .replace('#include <normal_fragment_maps>', '{ float a = wav(vP), dx = wav(vP + vec2(.06, 0.)) - a, dz = wav(vP + vec2(0., .06)) - a; normal = normalize(normal - mat3(viewMatrix) * vec3(dx, 0., dz) * 1.1 / (1. + length(vViewPosition) * .05)); }');
  };
  m.customProgramCacheKey = () => 'happen-flood';
  const geo = new THREE.PlaneGeometry(w, len, 1, 1); geo.rotateX(-Math.PI / 2); const mesh = new THREE.Mesh(geo, m); mesh.receiveShadow = true; mesh.renderOrder = 2; return { mesh, push, level };
}

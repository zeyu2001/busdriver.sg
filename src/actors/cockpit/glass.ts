// Glass of the cab in one mesh: windscreen, side window, quarter light, both door leaves, the cab's perspex, and the dark pane behind the driver.
import * as THREE from 'three';
import type { Cab } from './cab';
import type { V3 } from './kit';
import { BONE } from './rig';

export function glassGeometry(c: Cab, hi: boolean): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], g: number[] = [], sk: number[] = [], idx: number[] = [];
  /** kind and rain share: see glassMaterial. w, h in metres give the distance to the frame. */
  const pane = (nu: number, nv: number, w: number, h: number, kind: number, rain: number, bone: number, f: (u: number, v: number) => V3, uvAt: (u: number, v: number) => [number, number], n: V3) => {
    const b = pos.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; pos.push(...f(u, v)); nor.push(...n); uv.push(...uvAt(u, v)); g.push(kind, rain, Math.min(u * w, (1 - u) * w, v * h, (1 - v) * h)); sk.push(bone, 0, 0, 0); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = b + j * (nu + 1) + i; idx.push(k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1); }
  };
  const mix = (a: number, b: number, t: number) => a + (b - a) * t, a = c.xr + 0.045, b = c.xl - 0.045, d = c.door, W = (d.z1 - d.z0) / 2 - 0.008, H = d.y1 - d.y0, s = c.side;
  pane(hi ? 28 : 16, 8, b - a, c.gy1 - c.gy0, 0, 1, 0, (u, v) => { const x = mix(a, b, u), y = mix(c.gy0, c.gy1, v); return [x, y, c.glassZ(x, y)]; }, (u, v) => [mix(a, b, u), mix(c.gy0, c.gy1, v)], [0, 0, -1]);
  pane(4, 4, s.z1 - s.z0, s.y1 - s.y0, 1, 0.75, 0, (u, v) => [c.xr, mix(s.y0, s.y1, v), mix(s.z0, s.z1, u)], (u, v) => [mix(s.z0, s.z1, u), mix(s.y0, s.y1, v)], [1, 0, 0]);
  for (const sg of [-1, 1]) pane(2, 4, W - 0.09, H - 0.22, 1, 0.7, sg < 0 ? BONE.doorA : BONE.doorB, (u, v) => [0, mix(0.15, H - 0.07, v), sg * mix(0.05, W - 0.04, u)], (u, v) => [sg * mix(0.05, W - 0.04, u) + 3, mix(0.15, H - 0.07, v)], [-1, 0, 0]);
  pane(2, 2, 1.1, 0.55, 3, 0, 0, (u, v) => [mix(c.xr, 0.63, u), mix(-0.25, 0.3, v), -0.86], (u, v) => [u, v], [0, 0, 1]);
  // Perspex beside the driver, front top corner cut round.
  pane(14, 6, 1.0, 0.62, 2, 0, 0, (u, v) => { const [z, y] = round(u); return [0.625, mix(-0.505, y, v), z]; }, (u, v) => { const [z, y] = round(u); return [z, mix(-0.505, y, v)]; }, [-1, 0, 0]);
  function round(u: number): [number, number] { const a = (Math.max(0, u - 0.35) / 0.65) * Math.PI * 0.5; return u < 0.35 ? [mix(-0.8, -0.06, u / 0.35), 0.115] : [-0.06 + 0.26 * Math.sin(a), 0.115 - 0.26 * (1 - Math.cos(a))]; }
  const G = new THREE.BufferGeometry(), F = (x: number[], n: number) => new THREE.BufferAttribute(new Float32Array(x), n);
  G.setAttribute('position', F(pos, 3)); G.setAttribute('normal', F(nor, 3)); G.setAttribute('uv', F(uv, 2)); G.setAttribute('aGlass', F(g, 3)); G.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(sk), 4)); G.setAttribute('skinWeight', F(sk.map((_, i) => (i % 4 ? 0 : 1)), 4)); G.setIndex(idx); return G;
}

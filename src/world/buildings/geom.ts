// Footprint geometry and the vertex writer. Runs in a worker: numbers only.
import { Earcut } from 'three/src/extras/Earcut.js';

export type P2 = [number, number];
/** Whole-number hash -> 0..1. Same answer in shells, detail and across calls. */
export function hash(a: number, b = 0, c = 0): number {
  let h = Math.imul((a | 0) ^ 0x27d4eb2d, 0x85ebca6b) ^ Math.imul((b | 0) + 0x165667b1, 0xc2b2ae35) ^ Math.imul((c | 0) + 0x9e3779b9, 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
export const pick = <T>(a: readonly T[], r: number): T => a[Math.min(a.length - 1, Math.floor(r * a.length))];

/** > 0 when counter-clockwise in (x, -z), the order the contract asks for. */
export function area(r: P2[]): number { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[i][0] * r[j][1] - r[j][0] * r[i][1]; return s / 2; }

/** Local metres, right winding, no doubles, no needless points on straight walls. */
export function clean(ring: Float32Array | number[], ox: number, oz: number, sign = 1, tol = 0.09): P2[] {
  let r: P2[] = [];
  for (let i = 0; i + 1 < ring.length; i += 2) { const x = ring[i] - ox, z = ring[i + 1] - oz; if (!Number.isFinite(x + z)) continue; const q = r[r.length - 1]; if (!q || Math.hypot(q[0] - x, q[1] - z) > 0.12) r.push([x, z]); }
  if (r.length > 1 && Math.hypot(r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]) < 0.12) r.pop();
  for (let pass = 0, cut = true; cut && pass < 4; pass++) {
    cut = false;
    for (let i = 0; i < r.length && r.length > 3; i++) {
      const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length], dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 0.05 || Math.abs((b[0] - a[0]) * dz - (b[1] - a[1]) * dx) / l < tol) { r.splice(i--, 1); cut = true; }
    }
  }
  if (area(r) * sign < 0) r.reverse();
  return r;
}
export function inside(x: number, z: number, r: P2[]): boolean {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
}
/** Triangle indices into outer+holes, wound to face up (+y). Never throws; a broken ring gives []. */
export function triangulate(outer: P2[], holes: P2[][] = []): number[] {
  const flat: number[] = [], at: number[] = []; let n = outer.length;
  for (const p of outer) flat.push(p[0], p[1]);
  for (const h of holes) { at.push(n); n += h.length; for (const p of h) flat.push(p[0], p[1]); }
  let t: number[]; try { t = Earcut.triangulate(flat, at.length ? at : undefined, 2); } catch { return []; }
  for (let i = 0; i < t.length; i += 3) {
    const [a, b, c] = [t[i] * 2, t[i + 1] * 2, t[i + 2] * 2];
    if ((flat[b] - flat[a]) * (flat[c + 1] - flat[a + 1]) - (flat[b + 1] - flat[a + 1]) * (flat[c] - flat[a]) > 0) { const s = t[i + 1]; t[i + 1] = t[i + 2]; t[i + 2] = s; }
  }
  return t;
}
/** Tightest box round a ring. u = long axis, corners in the ring's own winding starting so that corner 0->1 runs along +u. */
export interface Box { cx: number; cz: number; ux: number; uz: number; hl: number; hs: number; fill: number }
export function box(r: P2[]): Box {
  let best = Infinity, o: Box = { cx: 0, cz: 0, ux: 1, uz: 0, hl: 1, hs: 1, fill: 0 };
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.6) continue;
    const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of r) { const u = p[0] * ux + p[1] * uz, v = p[1] * ux - p[0] * uz; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    const w = u1 - u0, d = v1 - v0;
    if (w * d < best - 0.01) { best = w * d; const u = (u0 + u1) / 2, v = (v0 + v1) / 2, long = w >= d; o = { cx: u * ux - v * uz, cz: u * uz + v * ux, ux: long ? ux : -uz, uz: long ? uz : ux, hl: Math.max(w, d) / 2, hs: Math.min(w, d) / 2, fill: 0 }; }
  }
  o.fill = Math.abs(area(r)) / Math.max(best, 0.01); return o;
}
export function boxRing(b: Box, grow = 0): P2[] {
  const l = b.hl + grow, s = b.hs + grow, vx = -b.uz, vz = b.ux, c = (i: number, j: number): P2 => [b.cx + b.ux * l * i + vx * s * j, b.cz + b.uz * l * i + vz * s * j];
  return [c(-1, 1), c(1, 1), c(1, -1), c(-1, -1)];
}
/** Move every wall of a ring sideways by d (positive = outward). null when the result folds over itself. */
export function offset(r: P2[], d: number): P2[] | null {
  const n = r.length, out: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = r[(i + n - 1) % n], b = r[i], c = r[(i + 1) % n], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const n1x = -(b[1] - a[1]) / l1, n1z = (b[0] - a[0]) / l1, n2x = -(c[1] - b[1]) / l2, n2z = (c[0] - b[0]) / l2, k = 1 + n1x * n2x + n1z * n2z;
    if (!(k > 0.25)) return null;
    out.push([b[0] + ((n1x + n2x) / k) * d, b[1] + ((n1z + n2z) / k) * d]);
  }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; if ((r[j][0] - r[i][0]) * (out[j][0] - out[i][0]) + (r[j][1] - r[i][1]) * (out[j][1] - out[i][1]) <= 0) return null; }
  return out;
}

/** Typed array that grows. */
export class Buf<T extends Float32Array | Uint8Array | Int8Array | Uint32Array> {
  n = 0;
  constructor(public a: T) {}
  need(k: number): void { if (this.n + k > this.a.length) { const b = new (this.a.constructor as new (n: number) => T)(Math.max(this.a.length * 2, this.n + k)); b.set(this.a as never); this.a = b; } }
  done(): T { return this.a.slice(0, this.n) as T; }
}
/** Middle and radius of a point cloud, so the main thread need not walk the vertices again. */
export function sphere(p: Float32Array): Float32Array {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < lo[k]) lo[k] = p[i]; if (p[i] > hi[k]) hi[k] = p[i]; }
  if (!p.length) return new Float32Array(4);
  return new Float32Array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2]);
}

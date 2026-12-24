// Geometry builder for the civic landmarks. Everything lands in at most two meshes: walls (one shared shader) and signs (one atlas).
// Frames: `at(x, z, heading)` turns local +Z to face `heading`; seen from the front, local +X runs to the RIGHT. Heights in metres above ground.
import * as THREE from 'three';
import type { LandmarkDef, Quality } from '../../../core/types';
import { K, signMat, signRect, wallMat } from './mat';
export { K, art, text } from './mat';

/** Surface: c colour, s kind (K.*), cw/ch cell size in metres for [cell] kinds, a/b 0..1 shape, g night floodlight, p glass tint. */
export interface Sty { c: number; s?: number; cw?: number; ch?: number; a?: number; b?: number; g?: number; p?: number }
export interface Open { x: number; w: number; y: number; h: number; k?: 0 | 1 | 2 | 3 | 4 /* flat, round, pointed, segmental, circle */; back?: Sty | null }
type P3 = [number, number, number];
const CELL = new Set<number>([K.WIN, K.CURT, K.SHUT, K.SCREEN, K.SHOP, K.ARCH, K.BALC, K.SKIN, K.LOUV]);
export const sty = (c: number, s = 0, o: Partial<Sty> = {}): Sty => ({ c, s, ...o });

export class Kit {
  readonly hi: boolean; readonly q: Quality | null;
  private P = new Float32Array(12288); private N = new Int8Array(16384); private U = new Float32Array(8192); private C = new Uint8Array(16384); private W = new Uint8Array(16384);
  private n = 0; private I: number[] = []; private sP: number[] = []; private sN: number[] = []; private sU: number[] = []; private sI: number[] = [];
  private ox = 0; private oy = 0; private oz = 0; private co = 1; private si = 0; private h = 0;
  private cb = [255, 255, 255, 0]; private wb = [0, 0, 0, 0]; private st: Sty = { c: 0xffffff }; private seed = 1;
  /** multiplies the colour of what follows: use < 1 for recesses and soffits */
  shade = 1;
  constructor(q: Quality | null) { this.q = q; this.hi = !!q && q.tier !== 'low'; }
  /** pick by quality */
  d(hi: number, lo: number) { return this.hi ? hi : lo; }

  at(x: number, z: number, h: number, fn: () => void, y = 0) {
    const s = [this.ox, this.oy, this.oz, this.co, this.si, this.h] as const;
    this.ox = s[0] + x * s[3] + z * s[4]; this.oz = s[2] - x * s[4] + z * s[3]; this.oy = s[1] + y; this.h = s[5] + h; this.co = Math.cos(this.h); this.si = Math.sin(this.h);
    fn(); [this.ox, this.oy, this.oz, this.co, this.si, this.h] = s;
  }
  use(s: Sty) {
    this.st = s; const f = this.shade; this.cb = [Math.min(255, ((s.c >> 16) & 255) * f), Math.min(255, ((s.c >> 8) & 255) * f), Math.min(255, (s.c & 255) * f), (s.g ?? 0) * 255];
    const sd = this.seed++ % 31; let a = s.a ?? 0.5, b = s.b ?? 0.5; if (s.s === K.SHOP) { a = (s.cw ?? 4) / 25.5; b = (s.ch ?? 4) / 25.5; }
    const hi = s.s === K.ARCH ? Math.min(31, Math.round(((s.ch ?? 4) / (s.cw ?? 3)) * 8)) : sd; this.wb = [s.s ?? 0, Math.min(255, Math.round(a * 255)), Math.min(255, Math.round(b * 255)), (s.p ?? 0) | (hi << 3)];
  }
  /** Darken the current surface: undersides and reveals, where a real wall sits in its own shade. */
  private dim(f: number) { this.cb = [this.cb[0] * f, this.cb[1] * f, this.cb[2] * f, this.cb[3]]; }
  private grow() { const g = <T extends Float32Array | Int8Array | Uint8Array>(a: T): T => { const b = new (a.constructor as new (n: number) => T)(a.length * 2); b.set(a as never); return b; }; this.P = g(this.P); this.N = g(this.N); this.U = g(this.U); this.C = g(this.C); this.W = g(this.W); }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): number {
    const i = this.n++, { co, si } = this; if (i * 3 + 3 > this.P.length) this.grow();
    this.P[i * 3] = this.ox + x * co + z * si; this.P[i * 3 + 1] = this.oy + y; this.P[i * 3 + 2] = this.oz - x * si + z * co;
    const l = 127 / (Math.hypot(nx, ny, nz) || 1); this.N[i * 4] = (nx * co + nz * si) * l; this.N[i * 4 + 1] = ny * l; this.N[i * 4 + 2] = (-nx * si + nz * co) * l;
    this.U[i * 2] = u; this.U[i * 2 + 1] = v; for (let k = 0; k < 4; k++) { this.C[i * 4 + k] = this.cb[k]; this.W[i * 4 + k] = this.wb[k]; }
    return i;
  }
  tri(a: number, b: number, c: number) { this.I.push(a, b, c); }
  /** Corners anticlockwise as seen: bottom-left, bottom-right, top-right, top-left. uv = [u0, v0, u1, v1]. */
  quad(a: P3, b: P3, c: P3, d: P3, uv?: [number, number, number, number]) {
    const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = d[0] - a[0], fy = d[1] - a[1], fz = d[2] - a[2]; let nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
    if (nx * nx + ny * ny + nz * nz < 1e-12) { const gx = c[0] - a[0], gy = c[1] - a[1], gz = c[2] - a[2]; nx = ey * gz - ez * gy; ny = ez * gx - ex * gz; nz = ex * gy - ey * gx; }
    if (!uv) { const w = Math.hypot(ex, ey, ez), h = Math.hypot(fx, fy, fz); uv = CELL.has(this.st.s ?? 0) ? [0, 0, Math.max(1, Math.round(w / (this.st.cw ?? w))), Math.max(1, Math.round(h / (this.st.ch ?? h)))] : [0, 0, w, h]; }
    const i = this.vert(...a, nx, ny, nz, uv[0], uv[1]); this.vert(...b, nx, ny, nz, uv[2], uv[1]); this.vert(...c, nx, ny, nz, uv[2], uv[3]); this.vert(...d, nx, ny, nz, uv[0], uv[3]); this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3);
  }
  /** Upright wall from p0 to p1 (left to right as seen from outside). */
  wall(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, S: Sty) {
    this.use(S); const L = Math.hypot(x1 - x0, z1 - z0), cell = CELL.has(S.s ?? 0), o = (this.seed * 7) % 60;
    this.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], cell ? [o, 0, o + Math.max(1, Math.round(L / (S.cw ?? L))), Math.max(1, Math.round((y1 - y0) / (S.ch ?? y1 - y0)))] : [0, y0, L, y1]);
  }
  box(cx: number, y0: number, cz: number, w: number, h: number, d: number, S?: Sty, bottom = false) {
    if (S) this.use(S); const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); if (bottom) { const c = this.cb; this.dim(0.62); this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); this.cb = c; }
  }
  /** Sloping or upright bar between two points, square section. */
  bar(a: P3, b: P3, t: number, S?: Sty, seg = 4) {
    if (S) this.use(S); const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); d.normalize(); const u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), v = d.clone().cross(u);
    const i0 = this.n; for (let k = 0; k <= seg; k++) { const an = (k / seg) * Math.PI * 2 + Math.PI / seg, c = Math.cos(an), s = Math.sin(an), nx = u.x * c + v.x * s, ny = u.y * c + v.y * s, nz = u.z * c + v.z * s, r = t * (seg === 4 ? 0.707 : 0.5); this.vert(a[0] + nx * r, a[1] + ny * r, a[2] + nz * r, nx, ny, nz, k * t, 0); this.vert(b[0] + nx * r, b[1] + ny * r, b[2] + nz * r, nx, ny, nz, k * t, L); }
    for (let k = 0; k < seg; k++) { const p = i0 + k * 2; this.tri(p, p + 2, p + 3); this.tri(p, p + 3, p + 1); }
  }
  /** Surface of revolution; profile from bottom to top as [radius, height]. Smooth round, faceted when flat = true. */
  lathe(cx: number, cz: number, prof: [number, number][], seg: number, S: Sty, a0 = 0, a1 = Math.PI * 2, flat = false) {
    this.use(S); const cell = CELL.has(S.s ?? 0), R = Math.max(...prof.map((p) => p[0])); let v = 0; const nu = cell ? Math.max(1, Math.round((R * (a1 - a0)) / (S.cw ?? 3))) : R * (a1 - a0);
    for (let j = 0; j + 1 < prof.length; j++) {
      const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], L = Math.hypot(r1 - r0, y1 - y0); if (L < 1e-4) continue; const nr = (y1 - y0) / L, ny = (r0 - r1) / L, v1 = v + (cell ? Math.max(1, Math.round(L / (S.ch ?? L))) : L);
      const step = (a1 - a0) / seg, put = (a: number, r: number, y: number, na: number, vv: number) => this.vert(cx + Math.sin(a) * r, y, cz + Math.cos(a) * r, Math.sin(na) * nr, ny, Math.cos(na) * nr, ((a - a0) / (a1 - a0)) * nu, vv);
      if (flat) for (let k = 0; k < seg; k++) { const a = a0 + k * step, m = a + step / 2, p = put(a, r0, y0, m, v); put(a + step, r0, y0, m, v); put(a + step, r1, y1, m, v1); put(a, r1, y1, m, v1); if (r0 > 1e-3) this.tri(p, p + 1, p + 2); if (r1 > 1e-3) this.tri(p, p + 2, p + 3); }
      else { const i0 = this.n; for (let k = 0; k <= seg; k++) { const a = a0 + k * step; put(a, r0, y0, a, v); put(a, r1, y1, a, v1); } for (let k = 0; k < seg; k++) { const p = i0 + k * 2; if (r0 > 1e-3) this.tri(p, p + 2, p + 3); if (r1 > 1e-3) this.tri(p, p + 3, p + 1); } }
      v = v1;
    }
  }
  cyl(cx: number, y0: number, cz: number, r0: number, r1: number, h: number, seg: number, S: Sty, cap = false) { this.lathe(cx, cz, cap ? [[r0, y0], [r1, y0 + h], [0, y0 + h]] : [[r0, y0], [r1, y0 + h]], seg, S); }
  /** Flat lid (up) or soffit (down) over a ring of x,z pairs, with optional holes. */
  lid(ring: number[], y: number, S: Sty, up = true, holes: number[][] = []) {
    this.use(S); const v2 = (r: number[]) => { const o: THREE.Vector2[] = []; for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i], -r[i + 1])); return o; };
    const c = v2(ring), hs = holes.map(v2), all = [...c, ...hs.flat()], i0 = this.n; for (const p of all) this.vert(p.x, y, -p.y, 0, up ? 1 : -1, 0, p.x, -p.y);
    for (const [p, q, r] of THREE.ShapeUtils.triangulateShape(c, hs)) { const ar = (all[q].x - all[p].x) * (all[r].y - all[p].y) - (all[r].x - all[p].x) * (all[q].y - all[p].y); if (ar > 0 === up) this.tri(i0 + p, i0 + q, i0 + r); else this.tri(i0 + p, i0 + r, i0 + q); }
  }
  /** Walls round a closed ring (or along an open line). Gentle corners are smoothed; cells are fitted between sharp ones. */
  skirt(ring: number[], y0: number, y1: number, S: Sty, o: { open?: boolean; bulge?: (t: number, len: number) => number; rows?: number; crisp?: boolean } = {}) {
    const m = ring.length / 2, seg = o.open ? m - 1 : m, X = (i: number) => ring[(((i % m) + m) % m) * 2], Z = (i: number) => ring[(((i % m) + m) % m) * 2 + 1];
    const nr = (i: number): [number, number] => { const dx = X(i + 1) - X(i), dz = Z(i + 1) - Z(i), l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };
    const sharp = (i: number) => { if (o.open && (i <= 0 || i >= m - 1)) return true; const a = nr(i - 1), b = nr(i); return a[0] * b[0] + a[1] * b[1] < (o.crisp ? 2 : 0.8); };
    let start = 0; while (start < m && !sharp(start)) start++; if (start === m) start = 0; const cell = CELL.has(S.s ?? 0);
    for (let k = 0; k < seg;) {
      let e = k + 1; while (e < seg && !sharp(start + e)) e++;
      let L = 0; const cum = [0]; for (let i = k; i < e; i++) cum.push((L += Math.hypot(X(start + i + 1) - X(start + i), Z(start + i + 1) - Z(start + i))));
      this.use(S); const off = cell ? (this.seed * 7) % 60 : 0, su = cell ? Math.max(1, Math.round(L / (S.cw ?? L))) / L : 1, nv = cell ? Math.max(1, Math.round((y1 - y0) / (S.ch ?? y1 - y0))) : y1 - y0, v0 = cell ? 0 : y0, i0 = this.n;
      for (let i = k; i <= e; i++) { const a = nr(start + (i === k && sharp(start + k) ? i : i - 1)), b = nr(start + (i === e && (sharp(start + e) || o.open) ? i - 1 : i)); const nx = a[0] + b[0], nz = a[1] + b[1]; this.vert(X(start + i), y0, Z(start + i), nx, 0, nz, off + cum[i - k] * su, v0); this.vert(X(start + i), y1, Z(start + i), nx, 0, nz, off + cum[i - k] * su, v0 + nv); }
      for (let i = 0; i < e - k; i++) { const p = i0 + i * 2; this.tri(p, p + 2, p + 3); this.tri(p, p + 3, p + 1); }
      k = e;
    }
  }
  prism(ring: number[], y0: number, y1: number, S: Sty, top: Sty | null = ROOF) { this.skirt(ring, y0, y1, S); if (top) this.lid(ring, y1, top); }
  /** Projecting course (cornice, slab edge, canopy) round a ring. */
  band(ring: number[], y: number, h: number, out: number, S: Sty, open = false) {
    const o = open ? offsetLine(ring, out) : offset(ring, out); this.skirt(o, y, y + h, S, { open, crisp: false }); this.use(S); const m = ring.length / 2, seg = open ? m - 1 : m;
    for (let i = 0; i < seg; i++) { const j = (i + 1) % m, a = [ring[i * 2], ring[i * 2 + 1]], b = [ring[j * 2], ring[j * 2 + 1]], c = [o[i * 2], o[i * 2 + 1]], d = [o[j * 2], o[j * 2 + 1]]; this.quad([c[0], y + h, c[1]], [d[0], y + h, d[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]]); const cb = this.cb; this.dim(0.58); this.quad([a[0], y, a[1]], [b[0], y, b[1]], [d[0], y, d[1]], [c[0], y, c[1]]); this.cb = cb; }
  }
  /** Wall with real openings: reveals of depth d and a back panel (style per opening or o.back; null leaves it open). Openings that touch y0 become doors. */
  face(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, S: Sty, ops: Open[], o: { d?: number; back?: Sty | null; rev?: Sty; trim?: Sty; tw?: number; sill?: Sty } = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0), tx = (x1 - x0) / L, tz = (z1 - z0) / L, nx = -tz, nz = tx, D = o.d ?? 0.3; const p3 = (u: number, y: number, d: number): P3 => [x0 + tx * u - nx * d, y, z0 + tz * u - nz * d];
    const seg = this.d(8, 4); const outs = ops.map((q) => outline(q, seg)); const cont: number[] = [0, y0]; const holes: number[][] = [];
    ops.map((q, i) => [q, i] as const).sort((a, b) => a[0].x - b[0].x).forEach(([q, i]) => { if (q.k !== 4 && q.y <= y0 + 1e-3) cont.push(...outs[i]); else holes.push(outs[i]); });
    cont.push(L, y0, L, y1, 0, y1); this.use(S); const V = (r: number[]) => { const v: THREE.Vector2[] = []; for (let i = 0; i < r.length; i += 2) v.push(new THREE.Vector2(r[i], r[i + 1])); return v; };
    const c = V(cont), hs = holes.map(V), all = [...c, ...hs.flat()], i0 = this.n; for (const p of all) this.vert(...p3(p.x, p.y, 0), nx, 0, nz, p.x, p.y);
    for (const [p, q, r] of THREE.ShapeUtils.triangulateShape(c, hs)) { const ar = (all[q].x - all[p].x) * (all[r].y - all[p].y) - (all[r].x - all[p].x) * (all[q].y - all[p].y); if (Math.abs(ar) < 1e-6) continue; if (ar > 0) this.tri(i0 + p, i0 + q, i0 + r); else this.tri(i0 + p, i0 + r, i0 + q); }
    ops.forEach((q, i) => {
      const r = outs[i], m = r.length / 2, closed = q.k === 4 || q.y > y0 + 1e-3; this.use(o.rev ?? S); this.dim(0.86);
      for (let k = 0; k < (closed ? m : m - 1); k++) { const j = (k + 1) % m, a = [r[k * 2], r[k * 2 + 1]], b = [r[j * 2], r[j * 2 + 1]]; this.quad(p3(a[0], a[1], 0), p3(a[0], a[1], D), p3(b[0], b[1], D), p3(b[0], b[1], 0)); }
      const bk = q.back === undefined ? o.back : q.back;
      if (bk) { this.use(bk); const cell = CELL.has(bk.s ?? 0), n = cell ? Math.max(1, Math.round(q.w / (bk.cw ?? q.w))) : q.w, mm = cell ? Math.max(1, Math.round(q.h / (bk.ch ?? q.h))) : q.h, b0 = this.n, off = ((i * 3 + this.seed) % 50) * 8; for (let k = 0; k < m; k++) this.vert(...p3(r[k * 2], r[k * 2 + 1], D), nx, 0, nz, off * (cell ? 1 : 0) + ((r[k * 2] - q.x) / q.w + 0.5) * n, ((r[k * 2 + 1] - q.y) / q.h) * mm); for (let k = 1; k < m - 1; k++) this.tri(b0, b0 + k + 1, b0 + k); }
      if (o.trim && this.hi) { const w = o.tw ?? 0.18, e = grow(r, w, closed); this.use(o.trim); for (let k = 0; k < (closed ? m : m - 1); k++) { const j = (k + 1) % m; this.quad(p3(e[k * 2], e[k * 2 + 1], -0.07), p3(r[k * 2], r[k * 2 + 1], -0.07), p3(r[j * 2], r[j * 2 + 1], -0.07), p3(e[j * 2], e[j * 2 + 1], -0.07)); this.quad(p3(e[k * 2], e[k * 2 + 1], 0), p3(e[k * 2], e[k * 2 + 1], -0.07), p3(e[j * 2], e[j * 2 + 1], -0.07), p3(e[j * 2], e[j * 2 + 1], 0)); } }
      if (o.sill && this.hi && closed && q.k !== 4) { this.use(o.sill); const l = q.x - q.w / 2 - 0.12, rr = q.x + q.w / 2 + 0.12, y = q.y; this.quad(p3(l, y - 0.14, -0.16), p3(rr, y - 0.14, -0.16), p3(rr, y, -0.16), p3(l, y, -0.16)); this.quad(p3(l, y, -0.16), p3(rr, y, -0.16), p3(rr, y, 0), p3(l, y, 0)); }
    });
  }
  /** n equal openings along a wall. */
  bays(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, S: Sty, n: number, op: Omit<Open, 'x'>[], o: Parameters<Kit['face']>[8] = {}) {
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, w = Math.hypot(x1 - x0, z1 - z0) / n; this.face(x0 + (x1 - x0) * a, z0 + (z1 - z0) * a, x0 + (x1 - x0) * b, z0 + (z1 - z0) * b, y0, y1, S, op.map((q) => ({ ...q, x: w / 2 })), o); }
  }
  /** Classical column: base, tapered shaft, capital (order 0 plain, 1 scrolls, 2 leafy bell). */
  col(x: number, z: number, y0: number, h: number, r: number, S: Sty, order: 0 | 1 | 2 = 0) {
    const s = this.d(r > 0.35 ? 12 : 8, 6), ch = order === 2 ? r * 2.3 : order === 1 ? r * 0.9 : r * 0.7, bh = r * 0.55; if (!this.hi) { this.cyl(x, y0, z, r, r * 0.86, h - ch, s, S); this.box(x, y0 + h - ch, z, r * 2.5, ch, r * 2.5, S, true); return; }
    this.box(x, y0, z, r * 2.7, bh * 0.6, r * 2.7, S); this.lathe(x, z, [[r * 1.3, y0 + bh * 0.6], [r * 1.3, y0 + bh], [r, y0 + bh * 1.3], [r * 0.98, y0 + h * 0.4], [r * 0.84, y0 + h - ch]], s, S);
    const t = y0 + h - ch; if (order === 2) this.lathe(x, z, [[r * 0.98, t], [r * 0.9, t + ch * 0.12], [r * 1.18, t + ch * 0.45], [r * 0.98, t + ch * 0.5], [r * 1.42, t + ch * 0.86]], s, S); else this.lathe(x, z, [[r * 0.96, t], [r * 1.25, t + ch * 0.6]], s, S);
    if (order === 1) { this.box(x, t + ch * 0.1, z, r * 2.8, ch * 0.55, r * 1.7, S, true); } this.box(x, y0 + h - ch * (order === 2 ? 0.14 : 0.4), z, r * 2.75, ch * (order === 2 ? 0.14 : 0.4), r * 2.75, S, true);
  }
  /** Hipped roof on a w (x) by d (z) box centred at cx, cz; ridge along the longer side. gable: 0 none, 1 both ends upright. */
  roof(cx: number, cz: number, w: number, d: number, y: number, h: number, ov: number, S: Sty, gable: Sty | null = null, soffit: Sty | null = null) {
    const W = w / 2 + ov, Dp = d / 2 + ov, long = w >= d, g = gable ? 0 : long ? Dp : W; const A: P3 = [cx - W, y, cz + Dp], B: P3 = [cx + W, y, cz + Dp], C: P3 = [cx + W, y, cz - Dp], E: P3 = [cx - W, y, cz - Dp];
    const p: P3 = long ? [cx - W + g, y + h, cz] : [cx, y + h, cz + Dp - g], q: P3 = long ? [cx + W - g, y + h, cz] : [cx, y + h, cz - Dp + g]; this.use(S);
    const sl = (a: P3, b: P3, c: P3, e: P3) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), ux = (b[0] - a[0]) / L, uz = (b[2] - a[2]) / L, pu = (v: P3) => (v[0] - a[0]) * ux + (v[2] - a[2]) * uz, ph = (v: P3) => Math.hypot(v[1] - a[1], Math.abs((v[0] - a[0]) * -uz + (v[2] - a[2]) * ux)); const nx = -uz * 1, nz = ux, rise = c[1] - a[1], run = Math.abs((c[0] - a[0]) * -uz + (c[2] - a[2]) * ux) || 1e-3; const N: P3 = [nx * rise, run, nz * rise]; const i = this.vert(...a, ...N, pu(a), 0); this.vert(...b, ...N, pu(b), 0); this.vert(...c, ...N, pu(c), ph(c)); this.vert(...e, ...N, pu(e), ph(e)); this.tri(i, i + 1, i + 2); if (Math.hypot(c[0] - e[0], c[2] - e[2]) > 1e-3) this.tri(i, i + 2, i + 3); };
    if (long) { sl(A, B, q, p); sl(C, E, p, q); if (!gable) { sl(B, C, q, q); sl(E, A, p, p); } else { this.use(gable); const i = this.vert(cx + W - ov, y, cz + Dp - ov, 1, 0, 0, 0, y); this.vert(cx + W - ov, y, cz - Dp + ov, 1, 0, 0, d, y); this.vert(cx + W - ov, y + h * (1 - ov / Dp), cz, 1, 0, 0, d / 2, y + h); this.tri(i, i + 1, i + 2); const j = this.vert(cx - W + ov, y, cz - Dp + ov, -1, 0, 0, 0, y); this.vert(cx - W + ov, y, cz + Dp - ov, -1, 0, 0, d, y); this.vert(cx - W + ov, y + h * (1 - ov / Dp), cz, -1, 0, 0, d / 2, y + h); this.tri(j, j + 1, j + 2); } }
    else { sl(B, C, q, p); sl(E, A, p, q); if (!gable) { sl(A, B, p, p); sl(C, E, q, q); } else { this.use(gable); const i = this.vert(cx - W + ov, y, cz + Dp - ov, 0, 0, 1, 0, y); this.vert(cx + W - ov, y, cz + Dp - ov, 0, 0, 1, w, y); this.vert(cx, y + h * (1 - ov / W), cz + Dp - ov, 0, 0, 1, w / 2, y + h); this.tri(i, i + 1, i + 2); const j = this.vert(cx + W - ov, y, cz - Dp + ov, 0, 0, -1, 0, y); this.vert(cx - W + ov, y, cz - Dp + ov, 0, 0, -1, w, y); this.vert(cx, y + h * (1 - ov / W), cz - Dp + ov, 0, 0, -1, w / 2, y + h); this.tri(j, j + 1, j + 2); } }
    if (soffit && ov > 0) { this.use(soffit); this.quad(E, C, B, A); }
  }
  /** Ridged roof between two lines with the same number of points (a on the left when looking along them): follows curved wings. */
  strip(a: number[], b: number[], y: number, h: number, S: Sty) {
    const m = a.length / 2, r: number[] = []; for (let i = 0; i < m; i++) r.push((a[i * 2] + b[i * 2]) / 2, (a[i * 2 + 1] + b[i * 2 + 1]) / 2); const inn = (i: number, j: number) => { const t = 0.4; return [r[i * 2] + (r[j * 2] - r[i * 2]) * t, r[i * 2 + 1] + (r[j * 2 + 1] - r[i * 2 + 1]) * t]; }; const p0 = inn(0, 1), p1 = inn(m - 1, m - 2); [r[0], r[1]] = p0; [r[m * 2 - 2], r[m * 2 - 1]] = p1; this.use(S); const P = (l: number[], i: number, hh: number): P3 => [l[i * 2], y + hh, l[i * 2 + 1]];
    for (let i = 0; i < m - 1; i++) { this.quad(P(a, i + 1, 0), P(a, i, 0), P(r, i, h), P(r, i + 1, h)); this.quad(P(b, i, 0), P(b, i + 1, 0), P(r, i + 1, h), P(r, i, h)); } this.quad(P(a, 0, 0), P(b, 0, 0), P(r, 0, h), P(r, 0, h)); this.quad(P(b, m - 1, 0), P(a, m - 1, 0), P(r, m - 1, h), P(r, m - 1, h));
  }
  /** Hipped skirt over any ring: rises h while moving in by `inset`, flat on top. */
  hip(ring: number[], y: number, h: number, inset: number, S: Sty, top: Sty | null = S) {
    const o = offset(ring, -inset), m = ring.length / 2; this.use(S);
    for (let i = 0; i < m; i++) { const j = (i + 1) % m, L = Math.hypot(ring[j * 2] - ring[i * 2], ring[j * 2 + 1] - ring[i * 2 + 1]); this.quad([ring[i * 2], y, ring[i * 2 + 1]], [ring[j * 2], y, ring[j * 2 + 1]], [o[j * 2], y + h, o[j * 2 + 1]], [o[i * 2], y + h, o[i * 2 + 1]], [0, 0, L, Math.hypot(h, inset)]); }
    if (top) this.lid(o, y + h, top);
  }
  /** Triangular pediment on a wall facing +Z, centred at x, standing on y. */
  pediment(x: number, z: number, y: number, w: number, h: number, d: number, S: Sty, field: Sty = S) {
    const l = x - w / 2, r = x + w / 2, zf = z + d / 2, zb = z - d / 2, t = Math.min(0.6, h * 0.22); this.use(field); const i = this.vert(l, y, zf - 0.35, 0, 0, 1, 0, y); this.vert(r, y, zf - 0.35, 0, 0, 1, w, y); this.vert(x, y + h, zf - 0.35, 0, 0, 1, w / 2, y + h); this.tri(i, i + 1, i + 2); this.use(S);
    const e = (t * w) / 2 / h; this.quad([l, y, zf], [l + e, y, zf], [x, y + h - t, zf], [x, y + h, zf]); this.quad([r - e, y, zf], [r, y, zf], [x, y + h, zf], [x, y + h - t, zf]);
    this.quad([l, y, zb], [l, y, zf], [x, y + h, zf], [x, y + h, zb]); this.quad([r, y, zf], [r, y, zb], [x, y + h, zb], [x, y + h, zf]); this.box(x, y - 0.45, z, w, 0.45, d, S, true);
  }
  /** Flight of steps facing +Z, top edge at z, going down and out. */
  steps(x: number, z: number, w: number, top: number, n: number, S: Sty, run = 0.36, sides = false) { for (let i = 0; i < n; i++) { const h = (top * (n - i)) / n, e = run * (i + 1); this.box(x, 0, z + e / 2, w + (sides ? 2 * e : 0), h, e, S); } }
  /** Sign from the atlas, centred at x,y,z, facing local +Z turned by rot. */
  sign(id: number, x: number, y: number, z: number, w: number, rot = 0, h?: number) {
    const r = signRect(id), H = (h ?? w / r.asp) / 2, c = Math.cos(rot), s = Math.sin(rot), W = w / 2, i = this.sP.length / 3; const put = (a: number, b: number, u: number, v: number) => { const lx = x + a * c, lz = z - a * s; this.sP.push(this.ox + lx * this.co + lz * this.si, this.oy + y + b, this.oz - lx * this.si + lz * this.co); this.sN.push(Math.sin(this.h + rot), 0, Math.cos(this.h + rot)); this.sU.push(u, v); };
    put(-W, -H, r.u0, r.v0); put(W, -H, r.u1, r.v0); put(W, H, r.u1, r.v1); put(-W, H, r.u0, r.v1); this.sI.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  /** Sign bent along a curved or straight run of x,z points. */
  signRun(id: number, line: number[], y0: number, y1: number) {
    const r = signRect(id), m = line.length / 2; let L = 0; const cum = [0]; for (let i = 1; i < m; i++) cum.push((L += Math.hypot(line[i * 2] - line[i * 2 - 2], line[i * 2 + 1] - line[i * 2 - 1]))); const i0 = this.sP.length / 3;
    for (let i = 0; i < m; i++) { const j = Math.min(i, m - 2), dx = line[j * 2 + 2] - line[j * 2], dz = line[j * 2 + 3] - line[j * 2 + 1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l, x = line[i * 2] + nx * 0.08, z = line[i * 2 + 1] + nz * 0.08; for (const [y, v] of [[y0, r.v0], [y1, r.v1]]) { this.sP.push(this.ox + x * this.co + z * this.si, this.oy + y, this.oz - x * this.si + z * this.co); this.sN.push(nx * this.co + nz * this.si, 0, -nx * this.si + nz * this.co); this.sU.push(r.u0 + ((r.u1 - r.u0) * cum[i]) / L, v); } }
    for (let i = 0; i < m - 1; i++) { const p = i0 + i * 2; this.sI.push(p, p + 2, p + 3, p, p + 3, p + 1); }
  }
  get tris() { return (this.I.length + this.sI.length) / 3; }
  done(name: string, shadow = true): THREE.Object3D {
    const grp = new THREE.Group(); grp.name = name; const g = new THREE.BufferGeometry(), n = this.n; g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, n * 4), 4, true)); g.setAttribute('aUv', new THREE.BufferAttribute(this.U.slice(0, n * 2), 2)); g.setAttribute('aCol', new THREE.BufferAttribute(this.C.slice(0, n * 4), 4, true)); g.setAttribute('aW', new THREE.BufferAttribute(this.W.slice(0, n * 4), 4)); g.setIndex(n > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, wallMat(this.hi)); m.castShadow = shadow; m.receiveShadow = shadow; m.name = name; grp.add(m);
    if (this.sI.length) { const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(this.sP, 3)); s.setAttribute('normal', new THREE.Float32BufferAttribute(this.sN, 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(this.sU, 2)); s.setIndex(this.sI); const sm = new THREE.Mesh(s, signMat()); sm.name = name + ' signs'; sm.receiveShadow = false; sm.renderOrder = 1; grp.add(sm); }
    return grp;
  }
}
export const ROOF: Sty = { c: 0xa9a69c };

function outline(q: Open, seg: number): number[] {
  const l = q.x - q.w / 2, r = q.x + q.w / 2, b = q.y, t = q.y + q.h, o: number[] = []; const arc = (cx: number, cy: number, R: number, a0: number, a1: number, n: number) => { for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; o.push(cx + Math.cos(a) * R, cy + Math.sin(a) * R); } };
  if (q.k === 4) { const n = seg * 2; for (let i = 0; i < n; i++) { const a = Math.PI - (i / n) * Math.PI * 2; o.push(q.x + (Math.cos(a) * q.w) / 2, q.y + q.h / 2 + (Math.sin(a) * q.h) / 2); } return o; }
  o.push(l, b); if (!q.k) o.push(l, t, r, t); else if (q.k === 1) arc(q.x, t - q.w / 2, q.w / 2, Math.PI, 0, seg); else if (q.k === 2) { const y = t - q.w * 0.866; arc(r, y, q.w, Math.PI, (Math.PI * 2) / 3, seg / 2); arc(l, y, q.w, Math.PI / 3, 0, seg / 2); } else { const s = q.w * 0.18, R = (q.w * q.w * 0.25 + s * s) / (2 * s), a = Math.asin(q.w / 2 / R); arc(q.x, t - R, R, Math.PI / 2 + a, Math.PI / 2 - a, Math.max(3, seg / 2)); }
  o.push(r, b); return o;
}
/** push a clockwise (y up) outline outward by w */
function grow(r: number[], w: number, closed: boolean): number[] {
  const m = r.length / 2, o: number[] = []; const nr = (i: number, j: number) => { const dx = r[j * 2] - r[i * 2], dy = r[j * 2 + 1] - r[i * 2 + 1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
  for (let i = 0; i < m; i++) { const a = !closed && i === 0 ? nr(0, 1) : nr((i + m - 1) % m, i), b = !closed && i === m - 1 ? a : nr(i, (i + 1) % m); const nx = a[0] + b[0], ny = a[1] + b[1], k = (2 * w) / Math.max(0.5, nx * nx + ny * ny); o.push(r[i * 2] + nx * k, r[i * 2 + 1] + ny * k); }
  return o;
}
/** Ring moved outward (positive) or inward by d, mitred. */
export function offset(r: number[], d: number): number[] { return shift(r, d, false); }
export function offsetLine(r: number[], d: number): number[] { return shift(r, d, true); }
function shift(r: number[], d: number, open: boolean): number[] {
  const m = r.length / 2, o: number[] = []; const nr = (i: number, j: number) => { const dx = r[j * 2] - r[i * 2], dz = r[j * 2 + 1] - r[i * 2 + 1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };
  for (let i = 0; i < m; i++) { const a = open && i === 0 ? nr(0, 1) : nr((i + m - 1) % m, i), b = open && i === m - 1 ? a : nr(i, (i + 1) % m); const nx = a[0] + b[0], nz = a[1] + b[1], k = (2 * d) / Math.max(0.6, nx * nx + nz * nz); o.push(r[i * 2] + nx * k, r[i * 2 + 1] + nz * k); }
  return o;
}
/** Round off a ring by corner cutting. */
export function soften(r: number[], n = 1, k = 0.25): number[] { for (let q = 0; q < n; q++) { const o: number[] = [], m = r.length / 2; for (let i = 0; i < m; i++) { const j = (i + 1) % m, ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1]; o.push(ax + (bx - ax) * k, az + (bz - az) * k, ax + (bx - ax) * (1 - k), az + (bz - az) * (1 - k)); } r = o; } return r; }
/** Points every ~step metres round a closed ring. */
export function resample(r: number[], step: number): number[] { const m = r.length / 2, o: number[] = []; for (let i = 0; i < m; i++) { const j = (i + 1) % m, dx = r[j * 2] - r[i * 2], dz = r[j * 2 + 1] - r[i * 2 + 1], n = Math.max(1, Math.round(Math.hypot(dx, dz) / step)); for (let k = 0; k < n; k++) o.push(r[i * 2] + (dx * k) / n, r[i * 2 + 1] + (dz * k) / n); } return o; }
/** Edge i of a ring as [x0, z0, x1, z1]. */
export function edge(r: number[], i: number): [number, number, number, number] { const m = r.length / 2, a = ((i % m) + m) % m, b = (a + 1) % m; return [r[a * 2], r[a * 2 + 1], r[b * 2], r[b * 2 + 1]]; }
/** Outward heading of the wall from p0 to p1. */
export const out = (x0: number, z0: number, x1: number, z1: number) => Math.atan2(-(z1 - z0), x1 - x0);
/** Rectangle ring, counter-clockwise from above, in the current frame. */
export const rect = (cx: number, cz: number, w: number, d: number): number[] => [cx - w / 2, cz + d / 2, cx + w / 2, cz + d / 2, cx + w / 2, cz - d / 2, cx - w / 2, cz - d / 2];
export const disc = (cx: number, cz: number, r: number, n: number): number[] => { const o: number[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; o.push(cx + Math.sin(a) * r, cz + Math.cos(a) * r); } return o; };

/** Wrap builders into the shared contract. */
export function landmark(id: string, name: string, x: number, z: number, radius: number, replaces: number[], build: (k: Kit) => void, far?: (k: Kit) => void): LandmarkDef {
  return { id, name, x, z, radius, replaces, build(q) { const k = new Kit(q); build(k); return k.done(name); }, far: far && (() => { const k = new Kit(null); far(k); return k.done(name + ' far', false); }) };
}

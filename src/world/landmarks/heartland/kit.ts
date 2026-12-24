// Geometry kit: builds one merged mesh of vertex-coloured, patterned triangles plus one mesh of atlas cards.
import * as THREE from 'three';
import { rng } from '../../../core/shared';
import type { LandmarkDef, Quality } from '../../../core/types';
import { atlasTexture, tiles } from './atlas';
import { PAT, cardsMaterial, solidMaterial } from './material';

export interface Paint { c: Uint8Array; m: Uint8Array; g: Uint8Array; w: Uint8Array; gw: number; gh: number; key: number }
interface PaintOpt {
  m?: number; r?: number; wear?: number; glow?: number;
  pat?: keyof typeof PAT; gl?: number; lit?: number;       // pattern, second colour, share of lit windows
  gw?: number; gh?: number; fw?: number; fh?: number;       // cell size in metres, window share of the cell
  panes?: number; seed?: number;
}
const rgb = (h: number) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
const b8 = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
export function P(c: number, o: PaintOpt = {}): Paint {
  return {
    c: Uint8Array.from([...rgb(c), b8(o.glow ?? 0)]), m: Uint8Array.from([b8(o.m ?? 0), b8(o.r ?? 0.85), b8(o.wear ?? 0.55), PAT[o.pat ?? 'plain']]),
    g: Uint8Array.from([...rgb(o.gl ?? 0x2c3a44), b8(o.lit ?? 0)]), w: Uint8Array.from([b8(o.fw ?? 0.6), b8(o.fh ?? 0.6), o.seed ?? 1, o.panes ?? 1]), gw: o.gw ?? 3, gh: o.gh ?? 3, key: c,
  };
}
/** Same paint with a different base colour or glow. */
export const tint = (p: Paint, c: number, glow?: number): Paint => ({ ...p, c: Uint8Array.from([...rgb(c), glow === undefined ? p.c[3] : b8(glow)]), key: c });
export const mixHex = (a: number, b: number, t: number) => { const x = rgb(a), y = rgb(b); return (Math.round(x[0] + (y[0] - x[0]) * t) << 16) | (Math.round(x[1] + (y[1] - x[1]) * t) << 8) | Math.round(x[2] + (y[2] - x[2]) * t); };

export type Ring = number[];                                // x,z pairs
export type Prof = [number, number][];                      // radius, height
export type V3 = [number, number, number];
const area = (r: Ring) => { let s = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; s += r[i] * r[j + 1] - r[j] * r[i + 1]; } return s; };
/** Ring turned so that walls built from it face outwards. */
export const orient = (r: Ring): Ring => { if (area(r) > 0) return r; const o: Ring = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i], r[i + 1]); return o; };
export const ringOf = (n: number, rad: number, a0 = 0, cx = 0, cz = 0): Ring => { const o: Ring = []; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2; o.push(cx + Math.cos(a) * rad, cz + Math.sin(a) * rad); } return o; };
export const rect = (w: number, d: number, cx = 0, cz = 0): Ring => [cx - w / 2, cz - d / 2, cx + w / 2, cz - d / 2, cx + w / 2, cz + d / 2, cx - w / 2, cz + d / 2];
/** Scale a ring about its centroid, or push every wall out by d metres (mitred). */
export function grow(ring: Ring, d: number): Ring {
  const r = orient(ring), n = r.length / 2, o: Ring = [];
  for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n, q = (i + 1) % n; let ax = r[i * 2] - r[p * 2], az = r[i * 2 + 1] - r[p * 2 + 1], bx = r[q * 2] - r[i * 2], bz = r[q * 2 + 1] - r[i * 2 + 1];
    const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1; ax /= la; az /= la; bx /= lb; bz /= lb;
    let mx = az + bz, mz = -(ax + bx); const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l; const k = d / Math.max(0.35, mx * az - mz * ax);
    o.push(r[i * 2] + mx * k, r[i * 2 + 1] + mz * k);
  }
  return o;
}
/** Round the corners of a ring. */
export function rounded(ring: Ring, rad: number, seg = 3): Ring {
  const r = orient(ring), n = r.length / 2, o: Ring = [];
  for (let i = 0; i < n; i++) {
    const p = (i + n - 1) % n, q = (i + 1) % n, x = r[i * 2], z = r[i * 2 + 1], ax = r[p * 2] - x, az = r[p * 2 + 1] - z, bx = r[q * 2] - x, bz = r[q * 2 + 1] - z, la = Math.hypot(ax, az), lb = Math.hypot(bx, bz), k = Math.min(rad, la * 0.48, lb * 0.48);
    for (let s = 0; s <= seg; s++) { const t = s / seg, a = (1 - t) * (1 - t) * k / la, b = t * t * k / lb; o.push(x + ax * a + bx * b, z + az * a + bz * b); }
  }
  return o;
}

/** Bounding box middle of a ring, for far shapes and signs. */
export const mid = (r: Ring): [number, number] => { let a = 0, b = 0; for (let i = 0; i < r.length; i += 2) { a += r[i]; b += r[i + 1]; } return [(a * 2) / r.length, (b * 2) / r.length]; };
/** Calls fn for each wall of a ring in a frame that sits at the wall's middle and looks outwards; L is its length. */
export function edges(k: Kit, ring: Ring, fn: (L: number, i: number) => void, min = 0) {
  const r = orient(ring), n = r.length; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, dx = r[i] - r[j], dz = r[i + 1] - r[j + 1], L = Math.hypot(dx, dz); if (L > min) k.at((r[i] + r[j]) / 2, 0, (r[i + 1] + r[j + 1]) / 2, Math.atan2(-dz, dx), () => fn(L, i / 2)); }
}

/** Growable mesh. All coordinates go through the current frame (see Kit.at). */
class Geo {
  pos = new Float32Array(3 * 4096); nrm = new Int8Array(4 * 4096); uv = new Float32Array(2 * 4096); col = new Uint8Array(4 * 4096); aM = new Uint8Array(4 * 4096); aG = new Uint8Array(4 * 4096); aW = new Uint8Array(4 * 4096);
  idx = new Uint32Array(3 * 4096); n = 0; ni = 0;
  constructor(readonly k: Kit) {}
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number, p: Paint): number {
    if (this.n * 3 >= this.pos.length) this.growV();
    const m = this.k.e, i = this.n++, q = this.k.q;
    this.pos[i * 3] = m[0] * x + m[4] * y + m[8] * z + m[12]; this.pos[i * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; this.pos[i * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    let a = q[0] * nx + q[3] * ny + q[6] * nz, b = q[1] * nx + q[4] * ny + q[7] * nz, c = q[2] * nx + q[5] * ny + q[8] * nz; const l = 127 / (Math.hypot(a, b, c) || 1); a *= l; b *= l; c *= l;
    this.nrm[i * 4] = a; this.nrm[i * 4 + 1] = b; this.nrm[i * 4 + 2] = c; this.uv[i * 2] = u; this.uv[i * 2 + 1] = w;
    this.col.set(p.c, i * 4); this.aM.set(p.m, i * 4); this.aG.set(p.g, i * 4); this.aW.set(p.w, i * 4);
    return i;
  }
  growV() { const f = <T extends Float32Array | Int8Array | Uint8Array>(a: T): T => { const b = new (a.constructor as new (n: number) => T)(a.length * 2); b.set(a as never); return b; }; this.pos = f(this.pos); this.nrm = f(this.nrm); this.uv = f(this.uv); this.col = f(this.col); this.aM = f(this.aM); this.aG = f(this.aG); this.aW = f(this.aW); }
  tri(a: number, b: number, c: number) {
    if (this.ni + 3 > this.idx.length) { const t = new Uint32Array(this.idx.length * 2); t.set(this.idx); this.idx = t; }
    this.idx[this.ni++] = a; if (this.k.flip) { this.idx[this.ni++] = c; this.idx[this.ni++] = b; } else { this.idx[this.ni++] = b; this.idx[this.ni++] = c; }
  }
  /** Flat quad, corners counter-clockwise from the front, starting bottom left. */
  quad(a: V3, b: V3, c: V3, d: V3, p: Paint, u0 = 0, v0 = 0, u1 = 1, v1 = 1, n?: V3) {
    let nx: number, ny: number, nz: number;
    if (n) [nx, ny, nz] = n; else { const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2]; nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx; }
    const i = this.v(a[0], a[1], a[2], nx, ny, nz, u0, v0, p), j = this.v(b[0], b[1], b[2], nx, ny, nz, u1, v0, p), k = this.v(c[0], c[1], c[2], nx, ny, nz, u1, v1, p), l = this.v(d[0], d[1], d[2], nx, ny, nz, u0, v1, p);
    this.tri(i, j, k); this.tri(i, k, l);
  }
  tri3(a: V3, b: V3, c: V3, p: Paint, ua = 0, va = 0, ub = 1, vb = 0, uc = 0.5, vc = 1) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    this.tri(this.v(a[0], a[1], a[2], nx, ny, nz, ua, va, p), this.v(b[0], b[1], b[2], nx, ny, nz, ub, vb, p), this.v(c[0], c[1], c[2], nx, ny, nz, uc, vc, p));
  }
  mesh(mat: THREE.Material, cards: boolean): THREE.Mesh {
    const g = new THREE.BufferGeometry(), n = this.n, at = (a: THREE.TypedArray, s: number, norm: boolean) => new THREE.BufferAttribute(a, s, norm);
    g.setAttribute('position', at(this.pos.slice(0, n * 3), 3, false)); g.setAttribute('normal', at(this.nrm.slice(0, n * 4), 4, true)); g.setAttribute('uv', at(this.uv.slice(0, n * 2), 2, false));
    g.setAttribute('color', at(this.col.slice(0, n * 4), 4, true)); g.setAttribute('aM', at(this.aM.slice(0, n * 4), 4, true));
    if (!cards) { g.setAttribute('aG', at(this.aG.slice(0, n * 4), 4, true)); g.setAttribute('aW', at(this.aW.slice(0, n * 4), 4, true)); }
    g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(this.idx.subarray(0, this.ni)) : this.idx.slice(0, this.ni), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; return m;
  }
}

export type ArchKind = 'round' | 'pointed' | 'cusped' | 'horseshoe' | 'flat';
/** Height of an arch above its springing line, t = -1..1 across the opening. */
const archY = (kind: ArchKind, t: number) => { const a = Math.min(1, Math.abs(t)); switch (kind) {
  case 'round': return Math.sqrt(1 - a * a); case 'flat': return a < 0.999 ? 1 : 0; case 'pointed': return Math.pow(1 - Math.pow(a, 1.75), 0.72);
  case 'cusped': return Math.max(0, Math.pow(1 - Math.pow(a, 1.6), 0.8) - 0.10 * Math.abs(Math.sin(a * Math.PI * 2.5)) * (1 - a * 0.4)); case 'horseshoe': return Math.pow(1 - Math.pow(a, 2.6), 0.62); } };

/** The builder handed to every landmark: `g` = patterned solids, `a` = atlas cards, both in the same movable frame. */
export class Kit {
  e = new THREE.Matrix4().elements; q = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]); flip = false;
  g = new Geo(this); a = new Geo(this);
  private m = new THREE.Matrix4();
  constructor(readonly lo: boolean) { atlasTexture(lo); }
  /** Run fn in a frame at x,y,z turned by heading ry (front +Z -> (sin ry, 0, cos ry)), optionally scaled. */
  at(x: number, y: number, z: number, ry: number, fn: () => void, sx = 1, sy = sx, sz = sx) {
    this.frame(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(sx, sy, sz)), fn);
  }
  frame(l: THREE.Matrix4, fn: () => void) { const old = this.m; this.m = old.clone().multiply(l); this.load(); fn(); this.m = old; this.load(); }
  private load() { const n = new THREE.Matrix3().getNormalMatrix(this.m); this.e = this.m.elements; this.q.set(n.elements); this.flip = this.m.determinant() < 0; }

  /** Vertical wall. (xl,zl) is its left end seen from outside. */
  wall(xl: number, zl: number, xr: number, zr: number, y0: number, y1: number, p: Paint) {
    const L = Math.hypot(xr - xl, zr - zl); if (L < 0.01 || y1 - y0 < 0.01) return;
    this.g.quad([xl, y0, zl], [xr, y0, zr], [xr, y1, zr], [xl, y1, zl], p, 0, 0, Math.max(1, Math.round(L / p.gw)), Math.max(1, Math.round((y1 - y0) / p.gh)));
  }
  /** Extruded footprint. top: paint of the flat roof, null = open. bottom only where it can be seen. */
  prism(ring: Ring, y0: number, y1: number, p: Paint, top: Paint | null = ROOF, bottom?: Paint) {
    const r = orient(ring), n = r.length;
    for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; this.wall(r[j], r[j + 1], r[i], r[i + 1], y0, y1, p); }
    if (top) this.cap(r, y1, top); if (bottom) this.cap(r, y0, bottom, true);
  }
  /** Walls between two rings with the same number of points. */
  loft(r0: Ring, y0: number, r1: Ring, y1: number, p: Paint, top: Paint | null = null) {
    if (area(r0) < 0) { r0 = orient(r0); r1 = orient(r1); } const n = r0.length;
    for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, L = Math.max(Math.hypot(r0[j] - r0[i], r0[j + 1] - r0[i + 1]), Math.hypot(r1[j] - r1[i], r1[j + 1] - r1[i + 1])); if (L < 0.02) continue;
      this.g.quad([r0[j], y0, r0[j + 1]], [r0[i], y0, r0[i + 1]], [r1[i], y1, r1[i + 1]], [r1[j], y1, r1[j + 1]], p, 0, 0, Math.max(1, Math.round(L / p.gw)), Math.max(1, Math.round(Math.hypot(y1 - y0, 0.01) / p.gh))); }
    if (top) this.cap(r1, y1, top);
  }
  cap(ring: Ring, y: number, p: Paint, down = false, holes: Ring[] = []) {
    const v2 = (r: Ring) => { const o: THREE.Vector2[] = []; for (let i = 0; i < r.length; i += 2) o.push(new THREE.Vector2(r[i], r[i + 1])); return o; }, c = v2(orient(ring)), hs = holes.map((h) => v2(orient(h)).reverse());
    const f = THREE.ShapeUtils.triangulateShape(c, hs), all = [c, ...hs].flat(), base = all.map((q) => this.g.v(q.x, y, q.y, 0, down ? -1 : 1, 0, q.x / p.gw, q.y / p.gh, p));
    for (const [a, b, d] of f) { const cr = (all[b].x - all[a].x) * (all[d].y - all[a].y) - (all[d].x - all[a].x) * (all[b].y - all[a].y); if ((cr > 0) === down) this.g.tri(base[a], base[b], base[d]); else this.g.tri(base[a], base[d], base[b]); }
  }
  /** Box standing at y0. The underside is drawn when it hangs in the air. */
  box(cx: number, y0: number, cz: number, w: number, h: number, d: number, p: Paint, top: Paint = p) {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
    this.wall(x0, z1, x1, z1, y0, y1, p); this.wall(x1, z1, x1, z0, y0, y1, p); this.wall(x1, z0, x0, z0, y0, y1, p); this.wall(x0, z0, x0, z1, y0, y1, p);
    this.g.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, 0, 0, w / top.gw, d / top.gh);
    if (y0 > 0.05) this.g.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], p.m[3] ? top : p);
  }
  /** Beam between two points, w wide and h high, drawn on all long sides. */
  beam(a: V3, b: V3, w: number, h: number, p: Paint) {
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, sx = (-dz / l) * w / 2, sz = (dx / l) * w / 2, c = (q: V3, s: number, t: number): V3 => [q[0] + sx * s, q[1] + h * t, q[2] + sz * s];
    const A = [c(a, 1, 0), c(a, -1, 0), c(a, -1, 1), c(a, 1, 1)], B = [c(b, 1, 0), c(b, -1, 0), c(b, -1, 1), c(b, 1, 1)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.g.quad(A[j], A[i], B[i], B[j], p); } this.g.quad(A[0], A[1], A[2], A[3], p); this.g.quad(B[1], B[0], B[3], B[2], p);
  }
  /** Turned shape. n sides; flat = faceted (octagons). Paint may change per profile step. */
  lathe(cx: number, y0: number, cz: number, prof: Prof, n: number, p: Paint | Paint[], flat = false, a0 = 0, a1 = Math.PI * 2, sx = 1, sz = 1) {
    const m = prof.length - 1, nr: [number, number][] = [];
    for (let i = 0; i < m; i++) { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1; nr.push([dy / l, -dr / l]); }
    const blend = (i: number, j: number): [number, number] => { if (j < 0 || j >= m) return nr[i]; const d = nr[i][0] * nr[j][0] + nr[i][1] * nr[j][1]; return d > 0.6 ? [(nr[i][0] + nr[j][0]) / 2, (nr[i][1] + nr[j][1]) / 2] : nr[i]; };
    let vv = 0;
    for (let i = 0; i < m; i++) {
      const q = Array.isArray(p) ? p[Math.min(i, p.length - 1)] : p, [r0, h0] = prof[i], [r1, h1] = prof[i + 1], b = blend(i, i - 1), t = blend(i, i + 1), R = Math.max(r0, r1), uN = Math.max(1, Math.round((R * (a1 - a0)) / q.gw / n)), dv = Math.max(0.02, Math.hypot(r1 - r0, h1 - h0) / q.gh); if (R < 0.001) continue;
      const vA = q.m[3] ? Math.round(vv) : vv, vB = q.m[3] ? vA + Math.max(1, Math.round(dv)) : vv + dv; vv = vB;
      let pb = -1, pt = -1;
      for (let s = 0; s <= n; s++) {
        const a = a0 + ((a1 - a0) * s) / n, c = Math.cos(a) * sx, d = Math.sin(a) * sz;
        if (flat) { if (s === n) break; const e = a0 + ((a1 - a0) * (s + 1)) / n, c2 = Math.cos(e) * sx, d2 = Math.sin(e) * sz; const A: V3 = [cx + c2 * r0, y0 + h0, cz + d2 * r0], B: V3 = [cx + c * r0, y0 + h0, cz + d * r0], C: V3 = [cx + c * r1, y0 + h1, cz + d * r1], D: V3 = [cx + c2 * r1, y0 + h1, cz + d2 * r1]; const mc = Math.cos((a + e) / 2) / sx, ms = Math.sin((a + e) / 2) / sz;
          this.g.quad(A, B, C, D, q, 0, vA, uN, vB, [mc * nr[i][0], nr[i][1], ms * nr[i][0]]); continue; }
        const ib = this.g.v(cx + c * r0, y0 + h0, cz + d * r0, (c * b[0]) / (sx * sx), b[1], (d * b[0]) / (sz * sz), s * uN, vA, q), it = this.g.v(cx + c * r1, y0 + h1, cz + d * r1, (c * t[0]) / (sx * sx), t[1], (d * t[0]) / (sz * sz), s * uN, vB, q);
        if (s > 0) { if (r0 > 0.001) this.g.tri(ib, pb, pt); if (r1 > 0.001) this.g.tri(ib, pt, it); } pb = ib; pt = it;
      }
    }
  }
  cyl(cx: number, y0: number, cz: number, r0: number, r1: number, h: number, n: number, p: Paint, cap = true) { this.lathe(cx, y0, cz, cap ? [[r0, 0], [r1, h], [0, h]] : [[r0, 0], [r1, h]], n, p); }
  /** Round column with base and capital. */
  column(x: number, z: number, y0: number, h: number, r: number, p: Paint, cap: Paint = p) {
    const n = this.lo ? 6 : 10; this.box(x, y0, z, r * 2.7, r * 0.7, r * 2.7, cap); this.lathe(x, y0 + r * 0.7, z, [[r * 1.18, 0], [r, r * 0.35], [r * 0.88, h - r * 2.1], [r * 1.25, h - r * 1.4]], n, p); this.box(x, y0 + h - r * 0.75, z, r * 2.8, r * 0.75, r * 2.8, cap);
  }
  /** Flat outline in the XY plane, facing +Z, d thick (0 = front only). */
  plate(pts: [number, number][], z: number, d: number, p: Paint, edge: Paint = p) {
    let s = 0; pts.forEach((q, i) => { const w = pts[(i + 1) % pts.length]; s += q[0] * w[1] - w[0] * q[1]; }); const c = (s > 0 ? pts : [...pts].reverse()).map((q) => new THREE.Vector2(q[0], q[1]));
    const f = THREE.ShapeUtils.triangulateShape(c, []), i = c.map((q) => this.g.v(q.x, q.y, z, 0, 0, 1, q.x / p.gw, q.y / p.gh, p)); for (const [a, b, e] of f) this.g.tri(i[a], i[b], i[e]);
    if (d > 0) c.forEach((q, j) => { const w = c[(j + 1) % c.length]; this.g.quad([q.x, q.y, z - d], [w.x, w.y, z - d], [w.x, w.y, z], [q.x, q.y, z], edge); });
  }
  /** Wall panel facing +Z at z, centred on x, with one arched opening and its reveals. back: what fills the opening. */
  arch(x: number, y0: number, z: number, w: number, h: number, aw: number, spring: number, rise: number, kind: ArchKind, depth: number, p: Paint, rev: Paint = p, back: Paint | null = null, sillY = 0, trim?: Paint) {
    const n = kind === 'flat' ? 1 : this.lo ? (aw > 2.5 ? 6 : 4) : aw > 4 ? 14 : kind === 'cusped' && aw > 1 ? 12 : aw < 1.6 ? 6 : 8, hx = aw / 2, x0 = x - w / 2, x1 = x + w / 2, top = y0 + h, g = this.g, sy = y0 + sillY;
    this.wall(x0, z, x - hx, z, y0, top, p); this.wall(x + hx, z, x1, z, y0, top, p); if (sillY > 0.01) { this.wall(x - hx, z, x + hx, z, y0, sy, p); g.quad([x - hx, sy, z], [x + hx, sy, z], [x + hx, sy, z - depth], [x - hx, sy, z - depth], rev); }
    const ys = y0 + spring, ay = (i: number) => (kind === 'flat' ? ys + rise : ys + rise * archY(kind, (i / n) * 2 - 1)), ax = (i: number) => x - hx + (aw * i) / n;
    g.quad([x - hx, sy, z], [x - hx, sy, z - depth], [x - hx, ay(0), z - depth], [x - hx, ay(0), z], rev); g.quad([x + hx, sy, z - depth], [x + hx, sy, z], [x + hx, ay(n), z], [x + hx, ay(n), z - depth], rev);
    for (let i = 0; i < n; i++) {
      const a = ax(i), b = ax(i + 1), ya = ay(i), yb = ay(i + 1); g.quad([a, ya, z], [b, yb, z], [b, top, z], [a, top, z], p); g.quad([b, yb, z], [a, ya, z], [a, ya, z - depth], [b, yb, z - depth], rev);
      if (trim && !this.lo) { const o = Math.min(0.2, aw * 0.11), k = (t: number, yy: number): [number, number] => { const s = (t / n) * 2 - 1; return [x + s * (hx + o), yy + o * (1 - Math.abs(s) * 0.4)]; }, [ox, oy] = k(i, ya), [px, py] = k(i + 1, yb); g.quad([a, ya, z + 0.05], [b, yb, z + 0.05], [px, py, z + 0.05], [ox, oy, z + 0.05], trim); }
    }
    // one plain quad: the reveals hide its corners
    if (back) g.quad([x - hx, sy, z - depth], [x + hx, sy, z - depth], [x + hx, ys + rise, z - depth], [x - hx, ys + rise, z - depth], back, 0, 0, Math.max(1, Math.round(aw / back.gw)), Math.max(1, Math.round((spring + rise - sillY) / back.gh)));
  }
  /** Row of equal arches centred on x. */
  arcade(n: number, x: number, y0: number, z: number, L: number, h: number, aw: number, spring: number, rise: number, kind: ArchKind, depth: number, p: Paint, rev?: Paint, back?: Paint | null, sill = 0, trim?: Paint) {
    const w = L / n; for (let i = 0; i < n; i++) this.arch(x - L / 2 + w * (i + 0.5), y0, z, w, h, aw, spring, rise, kind, depth, p, rev, back, sill, trim);
  }
  /** Curved Chinese roof on all four sides, from an inner rectangle (ai x bi half sizes, y+H) down to the eave (a x b, y).
   *  bi = 0 gives a hip roof with a ridge. under = height of the soffit at the wall. fine = smoother curves. */
  tang(cx: number, y: number, cz: number, ai: number, bi: number, a: number, b: number, H: number, lift: number, tile: Paint, ridge: Paint, soffit: Paint, under = 0, fine = !this.lo) {
    const nt = fine ? 4 : 3, ns = fine ? 8 : 6, g = this.g, eave = 0.22;
    const pt = (sd: number, t: number, s: number): V3 => { // sd: 0 +z, 1 +x, 2 -z, 3 -x
      const hx = ai + (a - ai) * t, hz = bi + (b - bi) * t, k = Math.abs(s) ** 4 * t * t, yy = y + H * (1 - t) ** 1.45 + lift * k, o = 1 + 0.05 * k;
      return sd === 0 ? [cx + s * hx * o, yy, cz + hz * o] : sd === 1 ? [cx + hx * o, yy, cz - s * hz * o] : sd === 2 ? [cx - s * hx * o, yy, cz - hz * o] : [cx - hx * o, yy, cz + s * hz * o];
    };
    for (let sd = 0; sd < 4; sd++) {
      const L = (sd % 2 ? b : a) * 2, D = Math.hypot(sd % 2 ? a - ai : b - bi, H), uN = Math.max(4, Math.round(L / tile.gw)), vN = Math.max(2, Math.round(D / tile.gh)), li = (sd % 2 ? bi : ai) / (sd % 2 ? b : a);
      for (let i = 0; i < nt; i++) { const t0 = i / nt, t1 = (i + 1) / nt, w0 = li + (1 - li) * t0, w1 = li + (1 - li) * t1; let p0 = -1, p1 = -1;
        for (let j = 0; j <= ns; j++) { const s = (j / ns) * 2 - 1, A = pt(sd, t0, s), B = pt(sd, t1, s), A2 = pt(sd, Math.min(1, t0 + 0.05), s), B2 = pt(sd, t1 - 0.05, s), nn = (q: V3, r: V3): V3 => { const dy = r[1] - q[1], dh = Math.hypot(r[0] - q[0], r[2] - q[2]) || 1, l = Math.abs(dy) / dh; return sd === 0 ? [0, 1, l] : sd === 1 ? [l, 1, 0] : sd === 2 ? [0, 1, -l] : [-l, 1, 0]; }, na = nn(A, A2), nb = nn(B2, B);
          const ia = g.v(A[0], A[1], A[2], na[0], na[1], na[2], (s * w0 * uN) / 2, vN * (1 - t0), tile), ib = g.v(B[0], B[1], B[2], nb[0], nb[1], nb[2], (s * w1 * uN) / 2, vN * (1 - t1), tile);
          if (j) { g.tri(p1, ib, ia); g.tri(p1, ia, p0); } p0 = ia; p1 = ib; } }
      for (let j = 0; j < ns; j++) { const s0 = (j / ns) * 2 - 1, s1 = ((j + 1) / ns) * 2 - 1, A = pt(sd, 1, s0), B = pt(sd, 1, s1), dn = (q: V3): V3 => [q[0], q[1] - eave, q[2]], C = pt(sd, 0, s0), E = pt(sd, 0, s1); g.quad(dn(A), dn(B), B, A, ridge);
        const inn = (q: V3): V3 => [q[0], y + under - 0.06, q[2]]; if (bi > 0 || under > 0) g.quad(inn(C), inn(E), dn(B), dn(A), soffit, (s0 * uN) / 4, 0, (s1 * uN) / 4, 1); }
      // hip ridge up the corner, ending in a small upturned tip
      const pr = pt(sd, 0, 1); let q0: V3 = pr; for (let i = 1; i <= nt; i++) { const q1 = pt(sd, i / nt, 1); this.beam(q0, q1, 0.26, 0.26, ridge); q0 = q1; } const e = pt(sd, 1, 1), d = pt(sd, 0.86, 1); this.beam(e, [e[0] + (e[0] - d[0]) * 0.35, e[1] + 0.45, e[2] + (e[2] - d[2]) * 0.35], 0.2, 0.22, ridge);
    }
    if (bi <= 0.02 && ai > 0.02) this.beam([cx - ai - 0.1, y + H - 0.05, cz], [cx + ai + 0.1, y + H - 0.05, cz], 0.4, 0.5, ridge);
  }
  /** Straight hip or gable roof over a rectangle, ridge along X. */
  hip(cx: number, y: number, cz: number, w: number, d: number, h: number, ridge: number, tile: Paint, trim: Paint, gableP?: Paint) {
    const a = w / 2, b = d / 2, r = ridge / 2, g = this.g, L = Math.hypot(b, h), vN = Math.max(1, Math.round(L / tile.gh)), uN = Math.round(w / tile.gw), u2 = Math.round(d / tile.gw), T = (x: number, yy: number, z: number): V3 => [cx + x, y + yy, cz + z];
    for (const s of [1, -1]) { const A = T(-a * s, 0, b * s), B = T(a * s, 0, b * s), C = T(r * s, h, 0), D = T(-r * s, h, 0); g.quad(A, B, C, D, tile, 0, 0, uN, vN); const E = T(a * s, 0, b * s), F = T(a * s, 0, -b * s), H = T(r * s, h, 0);
      if (gableP) g.tri3(E, F, H, gableP, 0, 0, d / gableP.gw, 0, d / gableP.gw / 2, h / gableP.gh); else { g.tri3(E, F, H, tile, 0, 0, u2, 0, u2 / 2, vN); for (const k of [1, -1]) this.beam(T(a * s, 0, b * k), H, 0.18, 0.12, trim); } }
    this.beam(T(-r, h - 0.03, 0), T(r, h - 0.03, 0), 0.24, 0.18, trim); g.quad(T(-a, -0.02, -b), T(a, -0.02, -b), T(a, -0.02, b), T(-a, -0.02, b), trim);
  }
  /** Horizontal moulding around a ring. */
  band(ring: Ring, y: number, h: number, out: number, p: Paint, top: Paint = p) { const o = grow(ring, out); this.prism(o, y, y + h, p, null); this.rim(o, ring, y + h, top); if (y > 0.3) this.rim(o, ring, y, p, true); }
  /** Flat strip between two rings of equal length. */
  rim(outer: Ring, inner: Ring, y: number, p: Paint, down = false) { const o = orient(outer), i = orient(inner), n = o.length; for (let k = 0; k < n; k += 2) { const j = (k + 2) % n; const A: V3 = [o[k], y, o[k + 1]], B: V3 = [o[j], y, o[j + 1]], C: V3 = [i[j], y, i[j + 1]], D: V3 = [i[k], y, i[k + 1]]; if (down) this.g.quad(A, B, C, D, p); else this.g.quad(B, A, D, C, p); } }
  /** Low wall round a flat roof, with an inner face. */
  parapet(ring: Ring, y: number, h: number, t: number, p: Paint) { const r = orient(ring), i = grow(r, -t), n = r.length; this.prism(r, y, y + h, p, null); this.rim(r, i, y + h, p); for (let k = 0; k < n; k += 2) { const j = (k + 2) % n; this.wall(i[k], i[k + 1], i[j], i[j + 1], y, y + h, p); } }

  /** Atlas card facing +Z, centred on x, standing on y. Give width or height (0 = from the picture). */
  card(key: string, x: number, y: number, z: number, w: number, h = 0, col = 0xffffff, glow = 0, sway = 0) { const t = tiles[key]; if (!t) return; if (!h) h = w / t.ar; if (!w) w = h * t.ar; const p = P(col, { m: sway, glow }); this.a.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], p, t.u0, t.v0, t.u1, t.v1); }
  /** Run of a repeating card (railing, fence, ironwork) from left to right end as seen from the front. */
  run(key: string, xl: number, zl: number, xr: number, zr: number, y: number, h: number, col: number, glow = 0) {
    const t = tiles[key], L = Math.hypot(xr - xl, zr - zl), n = Math.max(1, Math.round(L / (h * t.ar))), p = P(col, { glow, r: 0.6 }); for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; this.a.quad([xl + (xr - xl) * a, y, zl + (zr - zl) * a], [xl + (xr - xl) * b, y, zl + (zr - zl) * b], [xl + (xr - xl) * b, y + h, zl + (zr - zl) * b], [xl + (xr - xl) * a, y + h, zl + (zr - zl) * a], p, t.u0, t.v0, t.u1, t.v1); }
  }
  fenceRing(key: string, ring: Ring, y: number, h: number, col: number) { const r = orient(ring), n = r.length; for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; this.run(key, r[j], r[j + 1], r[i], r[i + 1], y, h, col); } }
  /** Leafy clump: crossed cards with soft upward normals. */
  bush(x: number, y: number, z: number, w: number, h: number, seed: number, col = 0xffffff, key = 'leaf') {
    const t = tiles[key], r = rng(seed * 7919 + 13), n = this.lo ? 2 : 3, a0 = r() * 3; const p = P(mixHex(col, 0x9aa880, r() * 0.35), { m: 0.12, r: 0.8 });
    for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI, c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, fl = r() < 0.5, u0 = fl ? t.u1 : t.u0, u1 = fl ? t.u0 : t.u1; const N = (sx: number, up: number): V3 => [c * sx * 1.4 / w, up, s * sx * 1.4 / w];
      const v = [this.a.v(x - c, y, z - s, ...N(-1, 0.35), u0, t.v0, p), this.a.v(x + c, y, z + s, ...N(1, 0.35), u1, t.v0, p), this.a.v(x + c, y + h, z + s, ...N(1, 1), u1, t.v1, p), this.a.v(x - c, y + h, z - s, ...N(-1, 1), u0, t.v1, p)]; this.a.tri(v[0], v[1], v[2]); this.a.tri(v[0], v[2], v[3]); }
    if (!this.lo && h > w * 0.6) { const q = w * 0.46, yy = y + h * 0.62, k = [[-q, -q], [q, -q], [q, q], [-q, q]].map(([dx, dz], i) => this.a.v(x + dx, yy + (i % 2 ? 0.12 : -0.08) * h, z + dz, dx * 0.3 / w, 1, dz * 0.3 / w, i === 1 || i === 2 ? t.u1 : t.u0, i > 1 ? t.v1 : t.v0, p)); this.a.tri(k[0], k[2], k[1]); this.a.tri(k[0], k[3], k[2]); }
  }
  tree(x: number, y: number, z: number, h: number, seed: number, w = h * 0.75) { const r = rng(seed + 5); this.g.k.cyl(x, y, z, h * 0.028, h * 0.018, h * 0.62, 5, BARK, false); const n = this.lo ? 1 : 3; for (let i = 0; i < n; i++) this.bush(x + (r() - 0.5) * w * 0.5 * (n > 1 ? 1 : 0), y + h * (0.34 + 0.12 * i), z + (r() - 0.5) * w * 0.5 * (n > 1 ? 1 : 0), w * (0.95 - i * 0.12), h * 0.55, seed * 3 + i); }
  palm(x: number, y: number, z: number, h: number, seed: number) {
    const r = rng(seed + 3), t = tiles.palm, n = this.lo ? 5 : 9, p = P(0xffffff, { m: 0.2, r: 0.7 }); this.cyl(x, y, z, h * 0.026, h * 0.017, h * 0.8, 5, BARK, false);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + r() * 0.5, L = Math.min(3.2, h * 0.36), c = Math.cos(a), s = Math.sin(a), w = L * 0.21, up = 0.55 + r() * 0.5, m = this.lo ? 2 : 3;
      const q = (f: number, sd: number): V3 => { const d = L * (f - 0.12 * f * f), dy = L * (up * f - (up + 0.45) * f * f); return [x + c * d - s * w * sd, y + h * 0.8 + dy - Math.abs(sd) * 0.12 * L, z + s * d + c * w * sd]; };
      for (let j = 0; j < m; j++) { const f = j / m, e = (j + 1) / m, v0 = t.v0 + (t.v1 - t.v0) * f, v1 = t.v0 + (t.v1 - t.v0) * e; this.a.quad(q(f, -1), q(f, 1), q(e, 1), q(e, -1), p, t.u0, v0, t.u1, v1, [c * (0.2 + f), 1, s * (0.2 + f)]); }
    }
  }
  finish(): THREE.Object3D {
    const o = new THREE.Group(); if (this.g.ni) o.add(this.g.mesh(solidMaterial(this.lo), false)); if (this.a.ni) { const m = this.a.mesh(cardsMaterial(this.lo), true); o.add(m); } return o;
  }
}

// Paints used all over the folder
export const ROOF = P(0x8b8a84, { wear: 0.9, r: 0.95 }), CONC = P(0xb9b5aa, { wear: 0.8 }), DARK = P(0x2b2c2d, { wear: 0.2, r: 0.6 }), WHITE = P(0xeeebe2, { wear: 0.5 }), GRANITE = P(0x8f8c86, { r: 0.55, wear: 0.4 }), GOLD = P(0xe0a52a, { m: 0.85, r: 0.3, wear: 0.15, glow: 0.35 }), BARK = P(0x6a5a48, { wear: 0.3 });
export const SEAMS = (p: Paint, gw: number, gh: number, c: number): Paint => ({ ...p, m: Uint8Array.from([p.m[0], p.m[1], p.m[2], PAT.brick]), g: Uint8Array.from([...rgb(c), 0]), w: Uint8Array.from([6, 8, 1, 1]), gw, gh });
export const TILE = (c: number, gw = 0.3, gh = 0.42) => P(c, { pat: 'tile', gw, gh, r: 0.8, wear: 0.5 });
export const GLASSY = (c: number, lit = 0.45, gw = 1.5, gh = 3.9, frame = 0x54595d, fw = 0.93, fh = 0.9) => P(frame, { pat: 'window', gl: c, lit, gw, gh, fw, fh, m: 0.4, r: 0.4, wear: 0.15 });

type Build = (k: Kit, q: Quality) => void;
/** Wrap a builder into the contract's LandmarkDef. far uses the same materials, so it costs one draw call. */
export function landmark(id: string, name: string, x: number, z: number, radius: number, replaces: number[], build: Build, far: (k: Kit) => void): LandmarkDef {
  return { id, name, x, z, radius, replaces, build(q) { const k = new Kit(q.tier === 'low'); build(k, q); const o = k.finish(); o.name = id; return o; }, far() { const k = new Kit(true); far(k); const o = k.finish(); o.name = id + '-far'; return o; } };
}

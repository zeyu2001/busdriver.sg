// A small modelling kit: paint, then add shapes. Everything ends up in one indexed geometry with packed attributes.
import * as THREE from 'three';
import { rng } from '../../core/shared';
import { cell } from './art';

export type V3 = [number, number, number];
/** What the shader does with a surface. Must match the K_ numbers in material.ts. */
export const K = {
  PLAIN: 0, ART: 1, TALL: 2, STRIP_A: 3, STRIP_B: 4, WIDE: 5, LENS: 6, PED: 7, TINT: 9, CAT: 10, OTTER: 11,
  LEAF: 13, BLINK: 14, PICK_U: 15, PICK_V: 16, PERF: 17, WELL: 18, BUSH: 19,
} as const;
/** Moving parts; the weight w says how much a vertex follows. SHINE marks collectibles, which get a rim glow. */
export const PART = { TAIL: 1, HEAD: 2, LEG_A: 3, LEG_B: 4, BODY: 5, BREATH: 6, SHINE: 7 } as const;

export interface Paint { r?: number; m?: number; /** glow at night, 0..6 */ e?: number; /** glow always, 0..4 */ on?: number; k?: number; a?: number; part?: number }
interface TubeOpt { cap?: boolean; w?: (t: number) => number; flat?: number }

const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Geo {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private uv: number[] = []; private mat: number[] = []; private aux: number[] = [];
  private idx: number[] = [];
  private mx = new THREE.Matrix4(); private nm = new THREE.Matrix3(); private moved = false;
  private c: V3 = [255, 255, 255]; private pm: number[] = [0, 0, 0, 0]; private pa = 0; private on = 0; private part = 0;
  /** which model of a pool the next shapes belong to */
  variant = 0;
  /** how far (-1..1) the next shapes move outwards when the item is wider than normal */
  stretch: number | ((x: number) => number) = 0;
  /** weight of the next shapes for moving parts */
  w = 0;
  /** darken towards the ground, a cheap contact shade */
  ground = true;

  paint(hex: number, p: Paint = {}): this {
    this.c = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
    this.pm = [(p.r ?? 0.6) * 255, (p.m ?? 0) * 255, Math.min(1, (p.e ?? 0) / 6) * 255, (p.k ?? K.PLAIN) | ((p.part ?? this.part) << 5)];
    this.pa = p.a ?? 0; this.on = Math.min(1, (p.on ?? 0) / 4); return this;
  }
  /** every later paint gets this moving part */
  move(part: number, w = 0): this { this.part = part; this.w = w; this.pm[3] = (this.pm[3] & 31) | (part << 5); return this; }
  at(x: number, y: number, z: number, fn: () => void, ry = 0, rx = 0, rz = 0, s: number | V3 = 1): this {
    const keep = this.mx.clone(), was = this.moved;
    P.set(x, y, z); Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')); typeof s === 'number' ? S1.setScalar(s) : S1.set(...s);
    this.mx.multiply(M.compose(P, Q, S1)); this.nm.getNormalMatrix(this.mx); this.moved = true;
    fn(); this.mx.copy(keep); this.moved = was; this.nm.getNormalMatrix(this.mx); return this;
  }
  get count() { return this.pos.length / 3; }
  get tris() { return this.idx.length / 3; }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u = 0, v = 0, w = this.w): number {
    const st = typeof this.stretch === 'number' ? this.stretch : this.stretch(x);
    if (this.moved) { P.set(x, y, z).applyMatrix4(this.mx); x = P.x; y = P.y; z = P.z; P.set(nx, ny, nz).applyMatrix3(this.nm).normalize(); nx = P.x; ny = P.y; nz = P.z; }
    const g = this.ground && !this.on ? 0.7 + 0.3 * Math.min(1, Math.max(0, y / 0.35)) : 1;
    this.pos.push(x, y, z); this.nor.push(nx * 127, ny * 127, nz * 127, 0); this.uv.push(u, v);
    this.col.push(this.c[0], this.c[1], this.c[2], g * 255); this.mat.push(...this.pm);
    this.aux.push(this.variant, this.pa, (this.on || w) * 255, 128 + st * 127);
    return this.pos.length / 3 - 1;
  }
  /** corners counter-clockwise from the front; uv runs a(0,1) b(1,1) c(1,0) d(0,0), v down */
  quad(a: V3, b: V3, c: V3, d: V3, uv: [number, number, number, number] = [0, 0, 1, 1]): this {
    const n = norm(cross(sub(b, a), sub(d, a))), [u0, v0, u1, v1] = uv;
    const i = this.vert(...a, ...n, u0, v1); this.vert(...b, ...n, u1, v1); this.vert(...c, ...n, u1, v0); this.vert(...d, ...n, u0, v0);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); return this;
  }
  /** Box by centre and size. bevel > 0 gives soft edges (44 triangles). faces: any of 'xXyYzZ', lower case is the minus side. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, bevel = 0, faces = 'xXyYzZ'): this {
    const hw = w / 2, hh = h / 2, hd = d / 2, b = Math.min(bevel, hw * 0.9, hh * 0.9, hd * 0.9);
    const id: number[][] = []; // face -> its 4 corners, indexed by the two free signs
    for (let f = 0; f < 6; f++) {
      const ax = f >> 1, s = f & 1 ? 1 : -1, a1 = (ax + 1) % 3, a2 = (ax + 2) % 3, half = [hw, hh, hd], q: number[] = [];
      if (!bevel && !faces.includes('xXyYzZ'[f])) { id.push([]); continue; }
      for (let k = 0; k < 4; k++) {
        const p: V3 = [0, 0, 0], n: V3 = [0, 0, 0]; n[ax] = s; p[ax] = s * half[ax]; p[a1] = (k & 1 ? 1 : -1) * (half[a1] - b); p[a2] = (k & 2 ? 1 : -1) * (half[a2] - b);
        q.push(this.vert(x + p[0], y + p[1], z + p[2], n[0], n[1], n[2], (k & 1) * half[a1] * 2, (k >> 1) * half[a2] * 2));
      }
      s > 0 ? this.idx.push(q[0], q[1], q[3], q[0], q[3], q[2]) : this.idx.push(q[0], q[3], q[1], q[0], q[2], q[3]);
      id.push(q);
    }
    if (!bevel) return this;
    // Corner c = sign bits per axis. The vertex of face(axis) at that corner:
    const at = (axis: number, sg: number[]) => id[axis * 2 + (sg[axis] > 0 ? 1 : 0)][(sg[(axis + 1) % 3] > 0 ? 1 : 0) + (sg[(axis + 2) % 3] > 0 ? 2 : 0)];
    const face3 = (a: number, b2: number, c: number, sg: number[]) => (sg[0] * sg[1] * sg[2] > 0 ? this.idx.push(a, b2, c) : this.idx.push(a, c, b2));
    for (let c = 0; c < 8; c++) { const sg = [c & 1 ? 1 : -1, c & 2 ? 1 : -1, c & 4 ? 1 : -1]; face3(at(0, sg), at(1, sg), at(2, sg), sg); }
    for (let ax = 0; ax < 3; ax++) for (let k = 0; k < 4; k++) {
      const lo = [0, 0, 0], hi = [0, 0, 0], a1 = (ax + 1) % 3, a2 = (ax + 2) % 3; lo[ax] = -1; hi[ax] = 1; lo[a1] = hi[a1] = k & 1 ? 1 : -1; lo[a2] = hi[a2] = k & 2 ? 1 : -1;
      const p = at(a1, lo), q = at(a1, hi), r = at(a2, hi), t = at(a2, lo);
      hi[a1] * hi[a2] > 0 ? this.idx.push(p, r, q, p, t, r) : this.idx.push(p, q, r, p, r, t);
    }
    return this;
  }
  /** Upright tapered cylinder standing on (x, y, z). caps: 1 bottom, 2 top, 3 both. */
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, seg = 8, caps = 2): this {
    const ny = (r0 - r1) / Math.hypot(h, r0 - r1), nr = Math.sqrt(1 - ny * ny), i0 = this.count;
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); this.vert(x + s * r0, y, z + c * r0, s * nr, ny, c * nr, i / seg, 1); this.vert(x + s * r1, y + h, z + c * r1, s * nr, ny, c * nr, i / seg, 0); }
    for (let i = 0; i < seg; i++) { const a = i0 + i * 2; this.idx.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    if (caps & 2) this.disc(x, y + h, z, r1, seg, 1); if (caps & 1) this.disc(x, y, z, r0, seg, -1);
    return this;
  }
  /** flat round face looking up (dir 1) or down (-1) */
  disc(x: number, y: number, z: number, r: number, seg = 12, dir = 1): this {
    const c = this.vert(x, y, z, 0, dir, 0, 0.5, 0.5);
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; this.vert(x + Math.sin(a) * r, y, z + Math.cos(a) * r, 0, dir, 0, 0.5 + Math.sin(a) / 2, 0.5 + Math.cos(a) / 2); if (i) dir > 0 ? this.idx.push(c, c + i, c + i + 1) : this.idx.push(c, c + i + 1, c + i); }
    return this;
  }
  /** round face looking to +Z, mapped to an atlas cell */
  dial(name: string | null, x: number, y: number, z: number, r: number, seg = 12): this {
    const q = name ? cell(name) : [0, 0, 0, 0], u = (a: number, b: number): [number, number] => [q[0] + (q[2] - q[0]) * (0.5 + a / 2), q[1] + (q[3] - q[1]) * (0.5 - b / 2)];
    const c = this.vert(x, y, z, 0, 0, 1, ...u(0, 0));
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, s = Math.sin(a), k = Math.cos(a); this.vert(x - s * r, y + k * r, z, 0, 0, 1, ...u(-s, k)); if (i) this.idx.push(c, c + i, c + i + 1); }
    return this;
  }
  /** Turned shape: profile of [radius, y] from bottom to top. Corners sharper than ~40 degrees stay sharp. */
  lathe(x: number, y: number, z: number, prof: [number, number][], seg = 12): this {
    const nn: [number, number][] = []; for (let i = 0; i + 1 < prof.length; i++) { const dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1; nn.push([dy / l, -dr / l]); }
    const mix = (i: number, j: number): [number, number] => { const a = nn[i], b = nn[j]; if (!b || a[0] * b[0] + a[1] * b[1] < 0.75) return a; const r = a[0] + b[0], h = a[1] + b[1], l = Math.hypot(r, h); return [r / l, h / l]; };
    for (let i = 0; i + 1 < prof.length; i++) {
      const lo = mix(i, i - 1), hi = mix(i, i + 1), i0 = this.count, [r0, y0] = prof[i], [r1, y1] = prof[i + 1];
      for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); this.vert(x + s * r0, y + y0, z + c * r0, s * lo[0], lo[1], c * lo[0], k / seg, y0); this.vert(x + s * r1, y + y1, z + c * r1, s * hi[0], hi[1], c * hi[0], k / seg, y1); }
      for (let k = 0; k < seg; k++) { const a = i0 + k * 2; if (r0 > 1e-4) this.idx.push(a, a + 2, a + 3); if (r1 > 1e-4) this.idx.push(a, a + 3, a + 1); }
    }
    return this;
  }
  /** Pipe along a line of points. r: one radius, or a function of 0..1 giving a radius or [side, up] radii. */
  tube(pts: V3[], r: number | ((t: number) => number | [number, number]), seg = 6, opt: TubeOpt = {}): this {
    const n = pts.length, i0 = this.count; let side: V3 | null = null; const ring: V3[][] = [];
    for (let i = 0; i < n; i++) {
      const tan = norm(sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]));
      if (!side) side = Math.abs(tan[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0];
      const d = side[0] * tan[0] + side[1] * tan[1] + side[2] * tan[2]; side = norm([side[0] - tan[0] * d, side[1] - tan[1] * d, side[2] - tan[2] * d]);
      const up = cross(tan, side), q = typeof r === 'number' ? r : r(i / (n - 1)), [rs, ru] = typeof q === 'number' ? [q, q] : q, row: V3[] = [];
      for (let k = 0; k < seg; k++) { const a = (k / seg) * Math.PI * 2, c = Math.cos(a) * rs, s = Math.sin(a) * ru; row.push([pts[i][0] + side[0] * c + up[0] * s, pts[i][1] + side[1] * c + up[1] * s, pts[i][2] + side[2] * c + up[2] * s]); }
      ring.push(row);
    }
    for (let i = 0; i < n; i++) for (let k = 0; k <= seg; k++) {
      const q = k % seg, p = ring[i][q], du = sub(ring[Math.min(n - 1, i + 1)][q], ring[Math.max(0, i - 1)][q]), dv = sub(ring[i][(q + 1) % seg], ring[i][(q + seg - 1) % seg]);
      let m = norm(cross(du, dv)); const out = sub(p, pts[i]); if (m[0] * out[0] + m[1] * out[1] + m[2] * out[2] < 0) m = [-m[0], -m[1], -m[2]];
      if (Math.hypot(...dv) < 1e-5) m = norm(i ? sub(pts[i], pts[i - 1]) : sub(pts[0], pts[1]));
      this.vert(...p, ...m, i / (n - 1), k / seg, opt.w ? opt.w(i / (n - 1)) : this.w);
    }
    for (let i = 0; i + 1 < n; i++) for (let k = 0; k < seg; k++) { const a = i0 + i * (seg + 1) + k, b = a + seg + 1; this.idx.push(a, b + 1, b, a, a + 1, b + 1); }
    if (opt.cap !== false) for (const e of [0, n - 1]) {
      const m = norm(e ? sub(pts[n - 1], pts[n - 2]) : sub(pts[0], pts[1])), c = this.vert(...pts[e], ...m, e ? 1 : 0, 0, opt.w ? opt.w(e ? 1 : 0) : this.w);
      for (let k = 0; k < seg; k++) this.vert(...ring[e][k], ...m, e ? 1 : 0, k / seg, opt.w ? opt.w(e ? 1 : 0) : this.w);
      for (let k = 0; k < seg; k++) { const a = c + 1 + k, b = c + 1 + ((k + 1) % seg); e ? this.idx.push(c, a, b) : this.idx.push(c, b, a); }
    }
    return this;
  }
  /** Smooth body through key rings [x, y, z, sideRadius, upRadius]; `sub` steps between keys. */
  loft(keys: [number, number, number, number, number][], steps = 2, seg = 8, w?: (t: number) => number): this {
    const at = (i: number) => keys[Math.max(0, Math.min(keys.length - 1, i))], pts: V3[] = [], rad: [number, number][] = [], n = (keys.length - 1) * steps;
    for (let j = 0; j <= n; j++) {
      const i = Math.min(keys.length - 2, Math.floor(j / steps)), t = j / steps - i, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const v = a.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t));
      pts.push([v[0], v[1], v[2]]); rad.push([Math.max(0.0005, v[3]), Math.max(0.0005, v[4])]);
    }
    return this.tube(pts, (t) => rad[Math.round(t * n)], seg, { w, cap: true });
  }
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, seg = 8, rows = 5): this {
    const i0 = this.count;
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
      const b = (j / rows) * Math.PI, a = (i / seg) * Math.PI * 2, sx = Math.sin(b) * Math.sin(a), sy = Math.cos(b), sz = Math.sin(b) * Math.cos(a), l = Math.hypot(sx / rx, sy / ry, sz / rz);
      this.vert(x + sx * rx, y + sy * ry, z + sz * rz, sx / rx / l, sy / ry / l, sz / rz / l, j / rows, i / seg);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const a = i0 + j * (seg + 1) + i, b = a + seg + 1; if (j) this.idx.push(a, b + 1, a + 1); if (j < rows - 1) this.idx.push(a, b, b + 1); }
    return this;
  }
  /** Flat outline [a, b] pushed along X: a is z, b is y. Either winding works. */
  slabX(outline: [number, number][], x0: number, x1: number, caps = true): this {
    let area = 0; outline.forEach((p, i) => { const q = outline[(i + 1) % outline.length]; area += p[0] * q[1] - q[0] * p[1]; });
    const o = area > 0 ? outline : [...outline].reverse();
    for (let i = 0; i < o.length; i++) { const [z0, y0] = o[i], [z1, y1] = o[(i + 1) % o.length]; this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]); }
    if (caps) { const v = o.map((p) => new THREE.Vector2(p[0], p[1])), t = THREE.ShapeUtils.triangulateShape(v, []);
      for (const s of [0, 1]) { const i0 = this.count; o.forEach(([z, y]) => this.vert(s ? x1 : x0, y, z, s ? 1 : -1, 0, 0));
        for (const [a, b, c] of t) { const cw = (o[b][0] - o[a][0]) * (o[c][1] - o[a][1]) - (o[c][0] - o[a][0]) * (o[b][1] - o[a][1]) < 0; (cw === !!s) ? this.idx.push(i0 + a, i0 + b, i0 + c) : this.idx.push(i0 + a, i0 + c, i0 + b); } } }
    return this;
  }
  /** Picture from the atlas on an upright panel, looking to +Z turned by ry. */
  art(name: string, x: number, y: number, z: number, w: number, h: number, ry = 0, p: Paint = {}, hex = 0xffffff): this {
    const q = cell(name); if (p.k === K.PICK_U) q[2] = q[0] + (q[2] - q[0]) / 4 - 0.001; if (p.k === K.PICK_V) q[3] = q[1] + (q[3] - q[1]) / 4 - 0.001; // one of four, chosen by seed in the shader
    this.paint(hex, { k: K.ART, r: 0.5, ...p });
    return this.at(x, y, z, () => { this.quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], q); }, ry);
  }
  /** One patch of a bent sheet carrying a picture: f gives the shape for u, v in 0..1 (v up). */
  sheet(name: string, f: (u: number, v: number) => V3, u0: number, v0: number, u1: number, v1: number, p: Paint = {}): this {
    const q = cell(name), e = 0.01; this.paint(0xffffff, { k: K.ART, ...p });
    const put = (u: number, v: number) => { const a = f(u, v), n = norm(cross(sub(f(u + e, v), f(u - e, v)), sub(f(u, v + e), f(u, v - e)))); return this.vert(...a, ...n, q[0] + (q[2] - q[0]) * u, q[3] + (q[1] - q[3]) * v); };
    const a = put(u0, v0), b = put(u1, v0), c = put(u1, v1), d = put(u0, v1); this.idx.push(a, b, c, a, c, d); return this;
  }
  /** Picture bent around an upright drum of radius r, centred on the side that `turn` points to. */
  label(name: string, y: number, r: number, w: number, h: number, turn = 0, p: Paint = {}, seg = 4): this {
    const q = cell(name), a = w / r / 2; this.paint(0xffffff, { k: K.ART, r: 0.45, ...p }); const i0 = this.count;
    for (let i = 0; i <= seg; i++) { const t = i / seg, b = turn + (t * 2 - 1) * a, s = Math.sin(b), c = Math.cos(b), u = q[0] + (q[2] - q[0]) * t; this.vert(s * r, y - h / 2, c * r, s, 0, c, u, q[3]); this.vert(s * r, y + h / 2, c * r, s, 0, c, u, q[1]); if (i) { const k = i0 + i * 2 - 2; this.idx.push(k, k + 2, k + 3, k, k + 3, k + 1); } }
    return this;
  }
  /** Panel whose picture is a text slot (K.TALL, K.STRIP_A ...) */
  text(k: number, x: number, y: number, z: number, w: number, h: number, ry = 0, p: Paint = {}, hex = 0xffffff): this {
    this.paint(hex, { r: 0.45, ...p, k });
    return this.at(x, y, z, () => { this.quad([-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]); }, ry);
  }
  /** Lumpy mound of foliage; the shader draws the leaves on it. The uv runs in metres from the crown down, so there is no seam. */
  bush(x: number, y: number, z: number, rx: number, ry: number, rz: number, hex: number, seed = 1): this {
    const R = rng(seed), n = 8, rows = 4, keep = this.ground, i0 = this.count; this.ground = false; this.paint(hex, { r: 0.9, k: K.BUSH }); const c0 = this.c;
    const put = (a: number, b: number, k: number) => { const d: V3 = [Math.sin(b) * Math.sin(a), Math.cos(b), Math.sin(b) * Math.cos(a)], s = 0.55 + 0.45 * Math.max(0, d[1]); this.c = [c0[0] * s, c0[1] * s, c0[2] * s]; this.vert(x + d[0] * rx * k, y + d[1] * ry * k, z + d[2] * rz * k, ...norm([d[0] / rx, d[1] / ry, d[2] / rz]), Math.sin(a) * b * rx + seed, Math.cos(a) * b * rz); };
    put(0, 0, 1); for (let j = 1; j <= rows; j++) for (let i = 0; i < n; i++) put(((i + (j % 2) * 0.5) / n) * Math.PI * 2, (j / rows) * 2.2, 0.8 + R() * 0.34);
    for (let i = 0; i < n; i++) { const q = (i + 1) % n; this.idx.push(i0, i0 + 1 + i, i0 + 1 + q); for (let j = 1; j < rows; j++) { const o = i0 + 1 + (j - 1) * n, u = o + n, h = j % 2; if (h) this.idx.push(o + i, u + i, u + q, o + i, u + q, o + q); else this.idx.push(o + i, u + i, o + q, u + i, u + q, o + q); } }
    this.c = c0; this.ground = keep; return this;
  }
  /** Leaves or petals: n folded cards on an ellipsoid shell, lit as one soft lump. */
  leaves(x: number, y: number, z: number, rx: number, ry: number, rz: number, n: number, size: number, cols: number[], seed = 1, p: Paint = {}): this {
    const R = rng(seed), keep = this.ground; this.ground = false;
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, h = R() * 1.7 - 0.7, q = Math.sqrt(Math.max(0, 1 - h * h)), d: V3 = [Math.sin(a) * q, h, Math.cos(a) * q], k = 0.6 + R() * 0.4, c: V3 = [x + d[0] * rx * k, y + d[1] * ry * k, z + d[2] * rz * k];
      const t = norm([R() - 0.5, R() * 0.6 - 0.2, R() - 0.5]), b = norm(cross(d, t)), s = size * (0.7 + R() * 0.6), f = norm([d[0], d[1] + 0.35, d[2]]), dk = 0.55 + 0.45 * k * (0.6 + 0.4 * h);
      const hex = cols[Math.floor(R() * cols.length)]; this.paint(hex, { r: 0.65, k: K.LEAF, ...p }); this.c = [this.c[0] * dk, this.c[1] * dk, this.c[2] * dk];
      const w = 0.4 + 0.6 * R(), i0 = this.vert(c[0] - t[0] * s, c[1] - t[1] * s, c[2] - t[2] * s, ...f, 0, 0, w);
      this.vert(c[0] + b[0] * s * 0.55, c[1] + b[1] * s * 0.55 + s * 0.12, c[2] + b[2] * s * 0.55, ...f, 0, 0, w); this.vert(c[0] + t[0] * s, c[1] + t[1] * s, c[2] + t[2] * s, ...f, 0, 0, w); this.vert(c[0] - b[0] * s * 0.55, c[1] - b[1] * s * 0.55 + s * 0.12, c[2] - b[2] * s * 0.55, ...f, 0, 0, w);
      this.idx.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
    }
    this.ground = keep; return this;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), n = this.count;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.nor), 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8ClampedArray(this.col), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8ClampedArray(this.mat), 4, true));
    g.setAttribute('aAux', new THREE.BufferAttribute(new Uint8ClampedArray(this.aux), 4, true));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    return g;
  }
}

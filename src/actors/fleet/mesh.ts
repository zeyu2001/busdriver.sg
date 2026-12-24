// Small modelling kit for the fleet: triangles with a material each, lofted shells, and the packer that turns them into one compact vertex layout.
import * as THREE from 'three';
import { lerp } from '../../core/shared';

export type P3 = [number, number, number];
export type Rect = [number, number, number, number];            // u0, v0, u1, v1 in the atlas, v grows downwards
/** paint: 0 own colour, 1 times the car's paint, 2 times the car's second colour. id: what the shader does with it, see ID. */
export interface Mat { c: number; paint: 0 | 1 | 2; r: number; m: number; id: number }
export const ID = { none: 0, head: 1, drl: 2, tail: 3, brake: 4, left: 5, right: 6, sign: 8, siren: 9, siren2: 10, led: 11, glass: 20, busGlass: 21, plate: 22, plate2: 23, variant: 24 } as const;
export const mat = (c: number, r = 0.6, m = 0, id = 0, paint: 0 | 1 | 2 = 0): Mat => ({ c, r, m, id, paint });
export const M = {
  paint: mat(0xffffff, 0.2, 0, 0, 1), paint2: mat(0xffffff, 0.34, 0, 0, 2), gap: mat(0x2b2b2b, 0.9, 0, 0, 1),
  gloss: mat(0x0c0d0f, 0.18), trim: mat(0x202225, 0.72), rubber: mat(0x1a1b1c, 0.9), dark: mat(0x060607, 1),
  chrome: mat(0xd4d7da, 0.16, 1), alloy: mat(0xb4b8bd, 0.32, 0.85), steel: mat(0x8b8f93, 0.5, 0.7), white: mat(0xeceae4, 0.5),
  glass: mat(0x10151a, 0.05, 0, ID.glass), busGlass: mat(0x10151a, 0.05, 0, ID.busGlass),
};

/** A bag of triangles that share smoothing. With sym on, every triangle is also added mirrored (left and right lamps swap). */
export class Part {
  p: number[] = []; t: number[] = []; m: Mat[] = [];
  constructor(public sym = false, public crease = 38) {}
  tri(a: P3, b: P3, c: P3, m: Mat, ua = 0, va = 0, ub = 0, vb = 0, uc = 0, vc = 0) {
    const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2];
    const nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
    if (nx * nx + ny * ny + nz * nz < 1e-12) return;
    this.p.push(...a, ...b, ...c); this.t.push(ua, va, ub, vb, uc, vc); this.m.push(m);
    if (!this.sym) return;
    this.p.push(-a[0], a[1], a[2], -c[0], c[1], c[2], -b[0], b[1], b[2]); this.t.push(ua, va, uc, vc, ub, vb);
    this.m.push(m.id === ID.left ? { ...m, id: ID.right } : m.id === ID.siren ? { ...m, id: ID.siren2 } : m);
  }
  /** Corners anticlockwise seen from outside: bottom-left, bottom-right, top-right, top-left. */
  quad(a: P3, b: P3, c: P3, d: P3, m: Mat, r?: Rect) {
    const [u0, v0, u1, v1] = r ?? [0, 0, 0, 0];
    if (dist2(a, c) <= dist2(b, d)) { this.tri(a, b, c, m, u0, v1, u1, v1, u1, v0); this.tri(a, c, d, m, u0, v1, u1, v0, u0, v0); }
    else { this.tri(a, b, d, m, u0, v1, u1, v1, u0, v0); this.tri(b, c, d, m, u1, v1, u1, v0, u0, v0); }
  }
  /** Box with chamfered edges. faces: override the material of +x -x +y -y +z -z (null = leave out). */
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, b: number, m: Mat, faces: (Mat | null | undefined)[] = []) {
    const lo = [x0, y0, z0], hi = [x1, y1, z1];
    const at = (s: number[], ax: number): P3 => [0, 1, 2].map((i) => (s[i] > 0 ? hi[i] - (i === ax ? 0 : b) : lo[i] + (i === ax ? 0 : b))) as P3;
    for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) {
      const f = faces[ax * 2 + (s > 0 ? 0 : 1)]; if (f === null) continue;
      const u = (ax + 1) % 3, v = (ax + 2) % 3, q = (a: number, c: number) => { const k = [0, 0, 0]; k[ax] = s; k[u] = a * s; k[v] = c; return at(k, ax); };
      this.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), f ?? m);
    }
    if (!b) return;
    for (let ax = 0; ax < 3; ax++) { // the 12 edges, by the axis they run along
      const u = (ax + 1) % 3, v = (ax + 2) % 3;
      for (const [su, sv] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
        const k = (e: number, face: number) => { const s = [0, 0, 0]; s[ax] = e; s[u] = su; s[v] = sv; return at(s, face); };
        const a = k(-1, u), c = k(1, u), d = k(1, v), e = k(-1, v);
        if (su * sv > 0) this.quad(a, e, d, c, m); else this.quad(a, c, d, e, m);
      }
    }
    for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) { const s = [sx, sy, sz], a = at(s, 0), c = at(s, 1), d = at(s, 2); if (sx * sy * sz > 0) this.tri(a, c, d, m); else this.tri(a, d, c, m); }
  }
  /** Tube through points with a radius at each; closed ends. */
  tube(pts: P3[], r: number | number[], sides: number, m: Mat) {
    const rad = (i: number) => (typeof r === 'number' ? r : r[i]), rings: P3[][] = [];
    const up = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3();
    pts.forEach((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      if (i === 0) up.set(0, 1, 0).addScaledVector(d, -d.y).lengthSq() < 0.05 ? up.set(0, 0, 1) : 0;
      s.crossVectors(up, d).normalize(); up.crossVectors(d, s);
      rings.push(Array.from({ length: sides }, (_, k) => { const t = (k / sides) * Math.PI * 2, c = Math.cos(t) * rad(i), e = Math.sin(t) * rad(i); return [p[0] + s.x * c + up.x * e, p[1] + s.y * c + up.y * e, p[2] + s.z * c + up.z * e] as P3; }));
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) { const n = (k + 1) % sides; this.quad(rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k], m); }
    const last = rings.length - 1;
    for (let k = 0; k < sides; k++) { const n = (k + 1) % sides; this.tri(pts[0], rings[0][n], rings[0][k], m); this.tri(pts[last], rings[last][k], rings[last][n], m); }
  }
  ball(c: P3, r: P3, seg: number, rings: number, m: Mat | ((v: number, u: number) => Mat | null), tilt = 0) {
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const at = (i: number, j: number): P3 => { const a = (i / seg) * Math.PI * 2, b = (j / rings) * Math.PI, y = -Math.cos(b) * r[1], z = Math.sin(b) * Math.cos(a) * r[2]; return [c[0] + Math.sin(b) * Math.sin(a) * r[0], c[1] + y * ct - z * st, c[2] + y * st + z * ct]; };
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const q = typeof m === 'function' ? m((j + 0.5) / rings, (i + 0.5) / seg) : m; if (q) this.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), q); }
  }
  /** Turned shape round an X axis through (cy, cz). prof = [radius, x, material of the band to the next point]. s = side the face looks to. */
  turnX(cx: number, cy: number, cz: number, prof: [number, number, Mat?][], seg: number, s: number) {
    const at = (i: number, k: number): P3 => { const a = (i / seg) * Math.PI * 2; return [cx + prof[k][1] * s, cy + Math.cos(a) * prof[k][0], cz + Math.sin(a) * prof[k][0]]; };
    for (let k = 0; k + 1 < prof.length; k++) { const m = prof[k][2]; if (!m) continue; for (let i = 0; i < seg; i++) { if (s < 0) this.quad(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), m); else this.quad(at(i + 1, k), at(i + 1, k + 1), at(i, k + 1), at(i, k), m); } }
  }
}
const dist2 = (a: P3, b: P3) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

/** Smooth curve y(z) through points given in any order. */
export function crv(pts: [number, number][]): (z: number) => number {
  const p = [...pts].sort((a, b) => a[0] - b[0]), n = p.length;
  const s = p.map((_, i) => (i === 0 || i === n - 1 ? (p[Math.min(n - 1, i + 1)][1] - p[Math.max(0, i - 1)][1]) / (p[Math.min(n - 1, i + 1)][0] - p[Math.max(0, i - 1)][0] || 1) : (p[i + 1][1] - p[i - 1][1]) / (p[i + 1][0] - p[i - 1][0])));
  return (z) => {
    if (z <= p[0][0]) return p[0][1]; if (z >= p[n - 1][0]) return p[n - 1][1];
    let i = 0; while (z > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], t = (z - p[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return p[i][1] * (2 * t3 - 3 * t2 + 1) + s[i] * h * (t3 - 2 * t2 + t) + p[i + 1][1] * (3 * t2 - 2 * t3) + s[i + 1] * h * (t3 - t2);
  };
}

// ---------------------------------------------------------------- lofted shell
/** One horizontal outline. t slides slanted side columns (0 at the belt, 1 at the roof).
 *  zf and zr are the z of the front and rear end on the centre line. */
export interface Lev { y: number | ((z: number) => number); hw: number; zf: number; zr: number; t?: number; rx?: number; rz?: number; rrx?: number; rrz?: number; bow?: number; rbow?: number }
/** Column of the shell: F/R = fraction across the front/rear, C/Q = angle 0..1 round the front/rear corner, S = z on the side (belt, roof). */
export type Col = ['F' | 'C' | 'Q' | 'R', number] | ['S', number, number?];
export interface Arch { z: number; r: number; top: number; sill: number }
export interface Shell { P: P3[][]; cols: Col[]; levs: Lev[] }

/** Left half of a shell (front centre, round the left side, to the rear centre), bottom level first. */
export function shell(cols: Col[], levs: Lev[], o: { taper?: (z: number) => number; arches?: Arch[]; lip?: number; step?: number } = {}): Shell {
  const taper = o.taper ?? (() => 1);
  const P = cols.map((c) => levs.map((l, li): P3 => {
    const Y = (z: number) => (typeof l.y === 'number' ? l.y : l.y(z));
    if (c[0] === 'S') {
      const z = lerp(c[1], c[2] ?? c[1], l.t ?? 0); let x = l.hw * taper(z), y = Y(z);
      for (const a of o.arches ?? []) { const d = Math.abs(z - a.z) / a.r; if (d > 1.0001) continue; const e = a.sill + (a.top - a.sill) * Math.pow(Math.max(0, 1 - d ** 2.3), 1 / 2.3), k = e + li * (o.step ?? 0.016); if (y < k) { y = k; if (li < 2) x += o.lip ?? 0; } }
      return [x, y, z];
    }
    const front = c[0] === 'F' || c[0] === 'C', s = front ? 1 : -1, end = front ? l.zf : -l.zr, bow = (front ? l.bow : l.rbow) ?? 0;
    const hw0 = l.hw || 1e-6, rx = Math.min((front ? l.rx : l.rrx) ?? 0, hw0), rz = (front ? l.rz : l.rrz) ?? 0;
    const hw = hw0 * taper(s * (end - bow - rz)), xc = hw - rx, zs = end - bow * (xc / hw) ** 2 - rz;
    let x: number, z: number;
    if (c[0] === 'F' || c[0] === 'R') { x = c[1] * xc; z = end - bow * (x / hw) ** 2; } else { const a = c[1] * Math.PI / 2; x = xc + rx * Math.sin(a); z = zs + rz * Math.cos(a); }
    z *= s; return [x, Y(z), z];
  }));
  return { P, cols, levs };
}
export function skin(part: Part, s: Shell, m: (c: number, l: number, z: number, back: number) => Mat | null) {
  for (let c = 0; c + 1 < s.P.length; c++) for (let l = 0; l + 1 < s.levs.length; l++) {
    const a = s.P[c][l], b = s.P[c + 1][l], d = s.P[c + 1][l + 1], e = s.P[c][l + 1], q = m(c, l, (a[2] + b[2]) / 2, Math.min(a[2], b[2], d[2], e[2]));
    if (q) part.quad(a, b, d, e, q);
  }
}
/** Turn the bottom edge inwards, so sills and wheel arches have thickness. */
export function hem(part: Part, s: Shell, depth: number, m: Mat) {
  for (let c = 0; c + 1 < s.P.length; c++) { const a = s.P[c][0], b = s.P[c + 1][0], i = (p: P3): P3 => { const k = Math.max(0, p[0] - depth); return [k, p[1], s.cols[c][0] === 'S' ? p[2] : p[2] * 0.93]; }; part.quad(b, a, i(a), i(b), m); }
}
export const colZ = (s: Shell, z: number) => { let best = 0; for (let c = 0; c + 1 < s.cols.length; c++) { const a = s.P[c][2][2], b = s.P[c + 1][2][2]; if (s.cols[c][0] === 'S' && s.cols[c + 1][0] === 'S' && a >= z && b <= z) return c + (a - z) / (a - b || 1); if (a >= z) best = c; } return best; };
const lv = (s: Shell, c: number, l: number, k: 0 | 1 | 2) => { const i = Math.min(s.P.length - 2, Math.max(0, Math.floor(c))); return lerp(s.P[i][l][k], s.P[i + 1][l][k], c - i); };
/** Level interval that holds height y at column c. */
const cell = (s: Shell, c: number, y: number) => { let l = 0; while (l < s.levs.length - 2 && lv(s, c, l + 1, 1) < y) l++; return l; };
/** Point on the shell at column c (may be fractional) and height y, pushed out by off along the normal. */
export function onShell(s: Shell, c: number, y: number, off: number): P3 {
  const l = cell(s, c, y), a: P3 = [lv(s, c, l, 0), lv(s, c, l, 1), lv(s, c, l, 2)], b: P3 = [lv(s, c, l + 1, 0), lv(s, c, l + 1, 1), lv(s, c, l + 1, 2)], k = Math.min(1.5, Math.max(-0.5, (y - a[1]) / (b[1] - a[1] || 1)));
  const f = Math.min(s.P.length - 1.001, Math.max(0.001, c)), e = [lv(s, f + 0.0005, l, 0) - lv(s, f - 0.0005, l, 0), lv(s, f + 0.0005, l, 1) - lv(s, f - 0.0005, l, 1), lv(s, f + 0.0005, l, 2) - lv(s, f - 0.0005, l, 2)], v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const n = [e[1] * v[2] - e[2] * v[1], e[2] * v[0] - e[0] * v[2], e[0] * v[1] - e[1] * v[0]], q = off / (Math.hypot(n[0], n[1], n[2]) || 1);
  return [lerp(a[0], b[0], k) + n[0] * q, lerp(a[1], b[1], k) + n[1] * q, lerp(a[2], b[2], k) + n[2] * q];
}
/** Sheet lying on the shell between columns c0 < c1; y(u) gives its lower and upper edge, u 0..1 from the front end to the rear end.
 *  It breaks where the shell breaks, so it never sinks in. side: 0 both, 1 left, -1 right with readable text. */
export function patch(part: Part, s: Shell, c0: number, c1: number, y: (u: number) => [number, number], m: Mat, o: { off?: number; r?: Rect; side?: 0 | 1 | -1; n?: number } = {}) {
  const off = o.off ?? 0.006, side = o.side ?? 0, r = o.r, was = part.sym, cs = [c0]; for (let c = Math.floor(c0) + 1; c < c1 - 0.02; c++) if (c > c0 + 0.02) cs.push(c); cs.push(c1);
  if (o.n) for (let i = 1; i < o.n; i++) { const c = lerp(c0, c1, i / o.n); if (cs.every((q) => Math.abs(q - c) > 0.1)) cs.push(c); } cs.sort((p, q) => p - q);
  let l0 = 99, l1 = 0; const U = cs.map((c) => (c - c0) / (c1 - c0)), Y = U.map((u) => y(u)); cs.forEach((c, i) => { l0 = Math.min(l0, cell(s, c, Y[i][0]) + 1); l1 = Math.max(l1, cell(s, c, Y[i][1])); });
  // pictures are laid out by real length, columns are not evenly spaced
  const run = [0]; for (let i = 1; i < cs.length; i++) { const [a, b] = [onShell(s, cs[i - 1], (Y[i - 1][0] + Y[i - 1][1]) / 2, 0), onShell(s, cs[i], (Y[i][0] + Y[i][1]) / 2, 0)]; run.push(run[i - 1] + Math.sqrt(dist2(a, b))); }
  part.sym = side === 0; const g = cs.map((c, i) => { const [a, b] = Y[i], v = [a]; for (let l = l0; l <= l1; l++) v.push(Math.min(b, Math.max(v[v.length - 1], lv(s, c, l, 1)))); v.push(b); return v.map((h) => { const p = onShell(s, c, h, off); if (side < 0) p[0] = -p[0]; const k = run[i] / run[run.length - 1]; return { p, u: r ? lerp(r[0], r[2], side < 0 ? 1 - k : k) : 0, v: r ? lerp(r[3], r[1], (h - a) / (b - a || 1)) : 0 }; }); });
  const T = (a: { p: P3; u: number; v: number }, b: typeof a, c: typeof a) => (side < 0 ? part.tri(a.p, c.p, b.p, m, a.u, a.v, c.u, c.v, b.u, b.v) : part.tri(a.p, b.p, c.p, m, a.u, a.v, b.u, b.v, c.u, c.v));
  for (let i = 0; i + 1 < g.length; i++) for (let j = 0; j + 1 < g[i].length; j++) { const a = g[i][j], b = g[i + 1][j], c = g[i + 1][j + 1], d = g[i][j + 1]; if (dist2(a.p, c.p) <= dist2(b.p, d.p)) { T(a, b, c); T(a, c, d); } else { T(a, b, d); T(b, c, d); } }
  part.sym = was;
}
/** Thin line on the side of a shell through [z, y] points: door gaps, mouldings. It too breaks at every fold of the shell. */
export function line(part: Part, s: Shell, pts: [number, number][], w: number, m: Mat, off = 0.005) {
  const at = (z: number, y: number) => onShell(s, colZ(s, z), y, off), where = (z: number, y: number) => { const c = colZ(s, z); return Math.floor(c) * 100 + cell(s, c, y); };
  for (let i = 0; i + 1 < pts.length; i++) {
    const [z0, y0] = pts[i], [z1, y1] = pts[i + 1], L = Math.hypot(z1 - z0, y1 - y0) || 1, nz = -(y1 - y0) / L * w / 2, ny = (z1 - z0) / L * w / 2, ts = [0], N = Math.ceil(L / 0.012);
    for (let k = 1, last = where(z0, y0); k <= N; k++) { const q = where(lerp(z0, z1, k / N), lerp(y0, y1, k / N)); if (q !== last) { ts.push((k - 0.5) / N); last = q; } } ts.push(1);
    for (let k = 0; k + 1 < ts.length; k++) {
      const [za, ya, zb, yb] = [lerp(z0, z1, ts[k]), lerp(y0, y1, ts[k]), lerp(z0, z1, ts[k + 1]), lerp(y0, y1, ts[k + 1])], a = at(za - nz, ya - ny), b = at(zb - nz, yb - ny), c = at(zb + nz, yb + ny), d = at(za + nz, ya + ny);
      if ((b[1] - a[1]) * (d[2] - a[2]) > (b[2] - a[2]) * (d[1] - a[1])) part.quad(a, b, c, d, m); else part.quad(b, a, d, c, m);
    }
  }
}

// ---------------------------------------------------------------- packer
export type Spin = [number, number, number, number]; // pivot and what moves: 1 wheel, 2 wheel that also steers, 3 cement drum, 4 steers only
/** Collects parts and writes one indexed geometry: position, normal, uv, aCol (rgb + paint), aMat (rough, metal, id, shade), aPiv. */
export class Model {
  private pos: number[] = []; private nor: number[] = []; private uv: number[] = []; private col: number[] = []; private mt: number[] = []; private piv: number[] = []; private idx: number[] = [];
  constructor(private shade: (p: P3, n: P3) => number = () => 1) {}
  add(part: Part, piv: Spin = [0, 0, 0, 0]): this {
    const { p, t, m } = part, nT = m.length, cos = Math.cos(part.crease * Math.PI / 180), F = new Float32Array(nT * 3), A = new Float32Array(nT);
    for (let i = 0; i < nT; i++) {
      const o = i * 9, x1 = p[o + 3] - p[o], y1 = p[o + 4] - p[o + 1], z1 = p[o + 5] - p[o + 2], x2 = p[o + 6] - p[o], y2 = p[o + 7] - p[o + 1], z2 = p[o + 8] - p[o + 2];
      const x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2, l = Math.hypot(x, y, z) || 1; F[i * 3] = x / l; F[i * 3 + 1] = y / l; F[i * 3 + 2] = z / l; A[i] = Math.sqrt(l);
    }
    const near = new Map<number, number[]>(), key = (o: number) => Math.round(p[o] * 2000 + 40000) * 6.4e9 + Math.round(p[o + 1] * 2000 + 2000) * 80000 + Math.round(p[o + 2] * 2000 + 40000);
    const keys: number[] = [];
    for (let i = 0; i < nT * 3; i++) { const k = key(i * 3); keys.push(k); const q = near.get(k); if (q) q.push((i / 3) | 0); else near.set(k, [(i / 3) | 0]); }
    const seen = new Map<number, number[]>();
    for (let i = 0; i < nT * 3; i++) {
      const f = (i / 3) | 0, fx = F[f * 3], fy = F[f * 3 + 1], fz = F[f * 3 + 2]; let x = 0, y = 0, z = 0;
      for (const g of near.get(keys[i])!) { const gx = F[g * 3], gy = F[g * 3 + 1], gz = F[g * 3 + 2]; if (gx * fx + gy * fy + gz * fz >= cos) { x += gx * A[g]; y += gy * A[g]; z += gz * A[g]; } }
      const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      const q = m[f], tu = t[i * 2], tv = t[i * 2 + 1], id = q.c * 64 + q.id + q.paint * 0.25 + q.r * 0.1 + q.m * 0.01;
      let list = seen.get(keys[i]), hit = -1; if (!list) seen.set(keys[i], (list = []));
      for (const v of list) if (Math.abs(this.nor[v * 4] / 32767 - x) + Math.abs(this.nor[v * 4 + 1] / 32767 - y) + Math.abs(this.nor[v * 4 + 2] / 32767 - z) < 0.01 && this.tag[v] === id && Math.abs(this.uv[v * 2] / 65535 - tu) + Math.abs(this.uv[v * 2 + 1] / 65535 - tv) < 1e-4) { hit = v; break; }
      if (hit < 0) {
        hit = this.pos.length / 3; list.push(hit); this.tag.push(id);
        const P: P3 = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];
        this.pos.push(...P); this.nor.push(x * 32767, y * 32767, z * 32767, 0); this.uv.push(tu * 65535, tv * 65535);
        this.col.push(q.c >> 16, (q.c >> 8) & 255, q.c & 255, q.paint === 1 ? 255 : q.paint === 2 ? 128 : 0);
        this.mt.push(q.r * 255, q.m * 255, q.id, this.shade(P, [x, y, z]) * 255); this.piv.push(...piv);
      }
      this.idx.push(hit);
    }
    return this;
  }
  private tag: number[] = [];
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int16Array(this.nor), 4, true));
    g.setAttribute('aUv', new THREE.BufferAttribute(new Uint16Array(this.uv), 2, true));
    g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(this.col), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(this.mt), 4));
    g.setAttribute('aPiv', new THREE.BufferAttribute(new Float32Array(this.piv), 4));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(this.idx), 1));
    return g;
  }
}

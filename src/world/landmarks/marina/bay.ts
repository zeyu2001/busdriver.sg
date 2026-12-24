// Things on and beside the water: ArtScience Museum, Helix Bridge, the crystal pavilion, the glass sphere, the Merlion, the glass wedge at Marina Boulevard.
import * as THREE from 'three';
import { G } from '../../../core/shared';
import type { LandmarkDef, Quality } from '../../../core/types';
import { GLASS, Geo, LATTICE, PANEL, SCALE, STRIPE, add, ccw, cross, inset, mix3, smooth, sub, unit, type Lod, type P2, type V } from './kit';

const lod = (q: Quality): Lod => (q.tier === 'low' ? 1 : 2);
const def = (id: string, name: string, x: number, z: number, radius: number, replaces: number[], make: (d: Lod) => THREE.Object3D): LandmarkDef =>
  ({ id, name, x, z, radius, replaces, build: (q) => make(lod(q)), far: () => make(0) });

// ------------------------------------------------------------------ ArtScience Museum: ten white fingers round a dish
// [bearing (degrees, 0 = east, 90 = south), reach, tip height, half width at the widest, half width at the tip]
const FINGERS: number[][] = [
  [-68, 37, 60, 8.4, 3.8], [-27, 41, 47, 8.8, 5.2], [7, 43, 41, 9, 5.8], [40, 43, 36, 8.8, 5.8], [75, 41, 33, 8.4, 5.6],
  [108, 32, 28, 7.6, 5.4], [141, 31, 26, 7.2, 5.4], [178, 31, 25, 7.2, 5.4], [214, 31, 26, 7.2, 5.4], [251, 32, 30, 7.4, 5],
];
function artscience(d: Lod): THREE.Object3D {
  const g = new Geo(), n = d === 2 ? 16 : d === 1 ? 9 : 4, y0 = 6.5, skin = { rough: 0.55, pat: PANEL, a: 3 / 25.5, b: 3 / 25.5, glow: 0xd9c9ff, gk: 0.16 };
  for (const [deg, R, H, w0, w1] of FINGERS) {
    const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), P = (r: number, y: number, w: number): V => [c * r - s * w, y, s * r + c * w];
    // underside: a quarter ellipse from the middle of the dish out to the tip; the tall ones finish by curling upright
    const phi = 1.5 + 0.05 * (H > 40 ? 1 : 0), low = (t: number): P2 => { const q = 0.12 + t * (phi - 0.12); return [R * Math.sin(q), y0 + (H - y0) * (1 - Math.cos(q)) ** (H > 40 ? 1.12 : 1)]; };
    const wid = (t: number) => { const r = low(t)[0], w = w0 + (w1 - w0) * smooth(0.5, 1, t); return Math.min(w, r * 0.33 + 0.25); };
    const thick = (t: number) => 5 + 3 * Math.sin(Math.PI * Math.min(1, t * 1.05)) - (H > 40 ? 1.6 : 0.4) * t;
    const nrm = (t: number): P2 => { const p = low(Math.max(0, t - 0.01)), q = low(Math.min(1, t + 0.01)), l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; };
    const top = (t: number): P2 => { const p = low(t), m = nrm(t), k = thick(t); return [Math.max(0.4, p[0] + m[0] * k), p[1] + m[1] * k]; };
    const nw = d === 2 ? 6 : d === 1 ? 3 : 1;
    g.paint(0xebe8e1, skin).grid(n, nw, (t, v) => { const p = low(t), k = v * 2 - 1, m = nrm(t), bulge = 1.3 * k * k * smooth(0, 0.3, t); return P(p[0] + m[0] * bulge, p[1] + m[1] * bulge, k * wid(t)); }, (t, v) => [t * (R + H) * 0.8, 30 + (v * 2 - 1) * wid(t)], true);
    g.paint(0xdedbd3, skin).grid(n, 1, (t, v) => { const p = top(t); return P(p[0], p[1], (v * 2 - 1) * wid(t) * 0.97); }, (t, v) => [t * R, 30 + (v * 2 - 1) * wid(t)]);
    for (const k of [-1, 1]) g.grid(n, 1, (t, v) => { const p = low(t), m = nrm(t), b = 1.3 * smooth(0, 0.3, t), q = top(t), e = mix3([p[0] + m[0] * b, p[1] + m[1] * b, 1], [q[0], q[1], 0.97], v); return P(e[0], e[1], k * wid(t) * e[2]); }, (t, v) => [t * (R + H) * 0.8, v * 7], k < 0);
    // the cut fingertip is a skylight, framed in white
    const p = low(1), q = top(1), w = wid(1), A = P(p[0] - 0.1, p[1] + 1.3, -w), B = P(p[0] - 0.1, p[1] + 1.3, w), C = P(q[0], q[1], w * 0.97), D = P(q[0], q[1], -w * 0.97), mid = mix3(mix3(A, B, 0.5), mix3(C, D, 0.5), 0.5), f = (x: V, k: number) => mix3(x, mid, k);
    g.paint(0xf2f0ea, { rough: 0.5, glow: 0xd9c9ff, gk: 0.2 }).quad(B, A, f(A, 0.12), f(B, 0.12)).quad(A, D, f(D, 0.12), f(A, 0.12)).quad(D, C, f(C, 0.12), f(D, 0.12)).quad(C, B, f(B, 0.12), f(C, 0.12));
    g.paint(0x26343a, { rough: 0.1, metal: 0.6, pat: GLASS, a: 0.05, b: 0.05, glow: 0x59666a, gk: 0.9 }).quad(f(B, 0.12), f(A, 0.12), f(D, 0.12), f(C, 0.12), 0, 0, 4, 2);
  }
  const k = d === 2 ? 40 : d === 1 ? 20 : 8;
  g.paint(0xe4e1d9, skin).lathe(0, 0, [[0.5, y0], [9, y0 + 0.4], [15, y0 + 2.2], [18, y0 + 5]], k, [60, 1]);                 // dish under the fingers
  g.grid(k, 2, (u, v) => { const a = u * Math.PI * 2, r = 19 - 13 * v; return [Math.cos(a) * r, 15 - 3.5 * v, -Math.sin(a) * r]; }, (u, v) => [u * 60, v * 13], false, true);
  // glass drum below and the slanting legs
  g.paint(0x4d6468, { rough: 0.12, metal: 0.35, pat: GLASS, a: 0.08, b: 0.08, glow: 0xdadcd6, gk: 0.95 }).lathe(0, 0, [[9.5, 0], [9.5, y0 + 0.6]], k, [20, 0.45]);
  if (d) { g.paint(0xf0eee8, { rough: 0.45, glow: 0xffe6c4, gk: 0.12 });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.2, b = a + 0.32, f: V = [Math.cos(a) * 12.5, 0, Math.sin(a) * 12.5]; g.tube([f, [Math.cos(b) * 17, 9.6, Math.sin(b) * 17]], 0.45, 8).tube([f, [Math.cos(a - 0.32) * 17, 9.6, Math.sin(a - 0.32) * 17]], 0.45, 8); }
    g.paint(0x9aa3a0, { rough: 0.7 }).lathe(0, 0, [[22.5, -0.4], [22.5, 0.35], [14, 0.4]], k);
    // glass entrance pavilion on the promenade side
    const q = ccw([[24, -14], [36, -28], [30, -35], [16, -22]]); g.paint(0x86a5a6, { rough: 0.1, metal: 0.4, pat: LATTICE, a: 0.06, b: 0, glow: 0xe8ebe8, gk: 0.55 }).walls(q, 0, 5, 2, 2).flat(q, (p) => 5 + (p[0] > 25 ? 2 : 0)); }
  return g.mesh();
}

// ------------------------------------------------------------------ The Helix
const HX = 945, HZ = 590;
const helixPath = new THREE.CatmullRomCurve3([[925.5, 450.2], [937.1, 480.3], [946.8, 511], [953.9, 545.2], [957.8, 572], [959.3, 599.1], [958, 631.8], [952.1, 661.6], [945, 685.5], [935.5, 709], [925, 730]].map((p) => new THREE.Vector3(p[0] - HX, 0, p[1] - HZ)));
const HL = helixPath.getLength();
function helix(d: Lod): THREE.Object3D {
  const g = new Geo(), rise = (m: number) => 0.25 + 4 * smooth(0, 62, m) * smooth(0, 58, HL - m);
  const pt = (m: number, x: number, y: number): V => { const u = Math.max(0, Math.min(1, m / HL)), p = helixPath.getPointAt(u), t = helixPath.getTangentAt(u); return [p.x + t.z * x, rise(m) + y, p.z - t.x * x]; };
  const m0 = 12, m1 = HL - 10, len = m1 - m0, spin = (R: number, hand: number, ph: number, m: number): V => { const a = ph + (hand * m * Math.PI * 2) / 44, end = Math.min(1, (m - m0) / 10 + 0.55, (m1 - m) / 10 + 0.55); return pt(m, Math.cos(a) * R * end, 3.1 + Math.sin(a) * R * end); };
  const ns = d === 2 ? 156 : d === 1 ? 64 : 26, steel = { rough: 0.28, metal: 0.85 };
  for (const [R, hand, n, col] of [[5.4, 1, 6, 0xff4fb8], [4.7, -1, 5, 0x7a6bff]]) for (let k = 0, strands = d ? n : 2; k < strands; k++) {
    const q: V[] = []; for (let i = 0; i <= ns; i++) q.push(spin(R, hand, (k / strands) * Math.PI * 2, m0 + (len * i) / ns));
    g.paint(0xc9cbcc, { ...steel, glow: k % 2 ? col : 0xffd6f0, gk: 0.32, a: 0.6 }).tube(q, d ? 0.15 : 0.22, d === 2 ? 5 : 3);
  }
  // deck, kerbs, glass balustrade
  const nd = d === 2 ? 64 : d === 1 ? 30 : 8, M = (u: number) => u * HL;
  g.paint(0x6f6a64, { rough: 0.9 }).grid(nd, 1, (u, v) => pt(M(u), -3 + 6 * v, 0), (u, v) => [u * HL, v * 6]);
  g.paint(0x9a9c9b, { rough: 0.5, metal: 0.4 }).grid(nd, 1, (u, v) => pt(M(u), 3 - 6 * v, -0.55));
  for (const s of [-1, 1]) g.grid(nd, 1, (u, v) => pt(M(u), 3 * s, -0.55 + 0.6 * v), undefined, s > 0);
  if (d) {
    const step = d === 2 ? 2.75 : 5.5, W = Math.PI * 2;
    // hoops and struts that tie the two spirals together
    g.paint(0xb9bcbd, { ...steel, glow: 0xffd6f0, gk: 0.16 });
    for (let m = m0 + step; m < m1; m += step) { const near = (R: number, hand: number, k: number) => spin(R, hand, (k / (hand > 0 ? 6 : 5)) * W, m);
      for (let k = 0; k < 6; k++) { const a = near(5.4, 1, k); let b = a, bd = 1e9; for (let j = 0; j < 5; j++) { const c = near(4.7, -1, j), e = Math.hypot(...sub(a, c)); if (e < bd) { bd = e; b = c; } } g.tube([a, b], 0.055, 3); if (d === 2 && k < 5 && Math.sin(((k + 0.5) / 5) * W - (m * W) / 44) > -0.12) g.tube([near(4.7, -1, k), near(4.7, -1, (k + 1) % 5)], 0.03, 3); } }
    g.paint(0xd4d6d6, { rough: 0.3, metal: 0.7, glow: 0xfff0dc, gk: 0.4 }); for (const s of [-2.9, 2.9]) { const q: V[] = []; for (let i = 0; i <= nd; i++) q.push(pt(M(i / nd), s, 1.15)); g.tube(q, 0.045, 4); }
    g.paint(0x9fb8b8, { rough: 0.1, metal: 0.45 }); for (const s of [-2.92, 2.92]) g.grid(nd, 1, (u, v) => pt(M(u), s, 0.1 + 0.95 * v)).grid(nd, 1, (u, v) => pt(M(u), s, 0.1 + 0.95 * v), undefined, true);
    // canopy panels here and there
    g.paint(0x4f8fa8, { rough: 0.15, metal: 0.4, pat: LATTICE, a: 0.05, glow: 0xb8c4c4, gk: 0.02 }); for (let i = 0; i < 9; i++) { const m = 30 + i * 25; const f = (u: number, v: number): V => { const a = Math.PI * (0.28 + 0.44 * v); return pt(m + u * 11, Math.cos(a) * 4.5, 3.1 + Math.sin(a) * 4.5); }; g.grid(3, 3, f, (u, v) => [u * 5, v * 4]).grid(3, 3, f, (u, v) => [u * 5, v * 4], true); }
    // four viewing pods over the bay, each on a pier with splayed steel legs
    for (const m of [68, 132, 195, 246]) {
      const p = pt(m, -7.2, 0), u = Math.min(1, m / HL), t = helixPath.getTangentAt(u), yaw = Math.atan2(t.x, t.z), c = Math.cos(yaw), s = Math.sin(yaw), P = (a: number, k: number, y: number): V => { const x = Math.cos(a) * 4.6 * k, z = Math.sin(a) * 7.4 * k; return [p[0] + x * c + z * s, y, p[2] - x * s + z * c]; }, k = d === 2 ? 24 : 12;
      const ring = (rk: number, y: number): V[] => Array.from({ length: k }, (_, i) => P((i / k) * W, rk, y));
      g.paint(0x6f6a64, { rough: 0.9 }).flat(ring(1, 0).map((q): P2 => [q[0], q[2]]), p[1] + 0.02);
      g.paint(0xc4c7c7, { rough: 0.35, metal: 0.6, glow: 0xffc4ea, gk: 0.3 }).grid(k, 1, (a, v) => P(-a * W, 1 - 0.12 * (1 - v), p[1] - 0.7 + 0.75 * v), undefined, false, true).flat(ring(0.88, 0).map((q): P2 => [q[0], q[2]]), p[1] - 0.7, true);
      g.paint(0x9fb8b8, { rough: 0.1, metal: 0.45 }).grid(k, 1, (a, v) => P(-a * W, 1, p[1] + 0.05 + 1.05 * v), undefined, false, true).grid(k, 1, (a, v) => P(-a * W, 0.995, p[1] + 0.05 + 1.05 * v), undefined, true, true);
      g.paint(0xd4d6d6, { rough: 0.3, metal: 0.7, glow: 0xffc4ea, gk: 0.4 }).tube(ring(1, p[1] + 1.12), 0.05, 4, true);
      const b = pt(m, -1.5, 0); g.paint(0xc9cbcc, steel); for (const e of [-3.2, 3.2]) for (const f of [-2.8, 2.8]) g.tube([[b[0] + e * 0.42 * c, -1, b[2] - e * 0.42 * s + f * 0.4], pt(m + f * 1.5, -1.5 + e, -0.6)], 0.26, 6);
      g.paint(0xb5b2aa, { rough: 0.85 }); const pad = ccw(Array.from({ length: 12 }, (_, i): P2 => { const a = (i / 12) * W; return [b[0] + Math.cos(a) * 7 * c + Math.sin(a) * 3 * s, b[2] - Math.cos(a) * 7 * s + Math.sin(a) * 3 * c]; })); g.walls(pad, -3, -0.7).flat(pad, -0.7);
    }
  }
  return g.mesh();
}

// ------------------------------------------------------------------ crystal pavilion on the bay
function crystal(d: Lod): THREE.Object3D {
  const g = new Geo(), b: V[] = [[-5.5, 1.6, -31], [19, 1.6, -21], [23, 1.6, -12.5], [4.5, 1.6, 23], [-10, 1.6, 11], [-17, 1.6, -5]], t: V[] = [[-3, 9, -30.5], [18, 7.4, -20], [21.5, 7.4, -12], [4, 9, 20.5], [-15.5, 16.5, 13.5], [-26, 20, -8]], r1: V = [8, 12.4, -11], r2: V = [-7, 14, -5.5];
  const uv = (p: V, q: V, s: V): [P2, P2, P2] => { const u = unit(sub(q, p)), n = unit(cross(sub(q, p), sub(s, p))), v = cross(n, u), f = (x: V): P2 => { const e = sub(x, p); return [(e[0] * u[0] + e[1] * u[1] + e[2] * u[2]) / 2.4, (e[0] * v[0] + e[1] * v[1] + e[2] * v[2]) / 2.4]; }; return [f(p), f(q), f(s)]; };
  const face = (p: V, q: V, s: V) => { const m: V = [0, 7, -5], n = cross(sub(q, p), sub(s, p)), c = sub(mix3(mix3(p, q, 0.5), s, 1 / 3), m); if (n[0] * c[0] + n[1] * c[1] + n[2] * c[2] < 0) g.tri(p, s, q, uv(p, s, q)); else g.tri(p, q, s, uv(p, q, s)); };
  g.paint(0x6f8794, { rough: 0.06, metal: 0.65, pat: LATTICE, a: 0.05, b: 0, glow: 0x3c4246, gk: 0.62 });
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; face(b[i], b[j], t[j]); face(b[i], t[j], t[i]); }
  for (const [p, q, s] of [[t[0], t[1], r1], [t[1], t[2], r1], [t[2], t[3], r1], [t[3], r2, r1], [t[3], t[4], r2], [t[4], t[5], r2], [t[5], t[0], r2], [t[0], r1, r2]] as V[][]) face(p, q, s);
  if (d) { g.paint(0x2c3236, { rough: 0.4, metal: 0.5 }); const e = [...t, t[0]]; for (let i = 0; i < 6; i++) { g.tube([e[i], e[i + 1]], 0.14, 4).tube([b[i], t[i]], 0.14, 4); } for (const [p, q] of [[t[1], r1], [t[2], r1], [t[3], r1], [t[0], r1], [r1, r2], [t[3], r2], [t[4], r2], [t[5], r2], [t[0], r2]] as V[][]) g.tube([p, q], 0.12, 4); }
  const base = ccw(b.map((p): P2 => [p[0], p[2]]));
  g.paint(0x54585a, { rough: 0.6, pat: PANEL, a: 2.4 / 25.5, b: 1.6 / 25.5 }).walls(inset(base, 2), -3, 1.6, 1, 1, base).flat(base, 1.6);
  g.paint(0x8a8378, { rough: 0.8 }); if (d) { const w = ccw([[1, 22], [7, 22], [9, 26.5], [25, 27], [31, 33], [28, 35.5], [23, 30.5], [1, 30]]); g.walls(w, -1, 0.25).flat(w, 0.25); }
  return g.mesh();
}

// ------------------------------------------------------------------ the floating glass sphere
function sphere(d: Lod): THREE.Object3D {
  const g = new Geo(), R = 15.6, cy = 4.4, k = d === 2 ? 40 : d === 1 ? 24 : 12, nv = d === 2 ? 14 : d === 1 ? 9 : 5, a0 = Math.asin((0.6 - cy) / R);
  const P = (u: number, b: number, r = R): V => [Math.cos(u) * Math.cos(b) * r, cy + Math.sin(b) * r, -Math.sin(u) * Math.cos(b) * r];
  g.paint(0x33454c, { rough: 0.05, metal: 0.55, pat: GLASS, a: 0.07, b: 0.05, glow: 0x20272a, gk: 1 }).grid(k, nv, (u, v) => P(u * Math.PI * 2, a0 + (Math.PI / 2 - a0) * v), (u, v) => [u * 10, v * 9], false, true);
  if (d) { g.paint(0xb9bdbd, { rough: 0.35, metal: 0.5, glow: 0xffe9c8, gk: 0.12 }); const rings = d === 2 ? 13 : 7; for (let i = 1; i <= rings; i++) { const b = a0 + ((1.35 - a0) * i) / rings, w = 0.95 * Math.cos(b * 0.9); g.grid(k, 1, (u, v) => { const p = P(u * Math.PI * 2, b), e = unit([p[0], 0, p[2]]); return add(p, e, (1 - v) * w); }, undefined, false, true).grid(k, 1, (u, v) => { const p = P(u * Math.PI * 2, b), e = unit([p[0], 0, p[2]]); return add([p[0], p[1] - 0.06, p[2]], e, (1 - v) * w); }, undefined, true, true); } }
  g.paint(0x7d7f7d, { rough: 0.7 }).lathe(0, 0, [[16.8, -2], [16.8, 0.6], [14, 0.6]], k);
  g.paint(0x4a4d4d, { rough: 0.8, pat: STRIPE, a: 0.4 / 25.5, b: 0.12, glow: 0x3a3c3c }); const w = ccw([[12, 13], [15, 10], [28, 33], [25, 36]]); g.walls(w, -1, 0.5).flat(w, 0.5);
  return g.mesh();
}

// ------------------------------------------------------------------ glass wedge gallery at Marina Boulevard
function wedge(d: Lod): THREE.Object3D {
  const g = new Geo(), r = ccw([[7.1, -31.4], [-14.2, 1], [-10, 23.6], [-11.6, 26.2], [-10.5, 34], [11, -0.9], [9.1, -8.2], [12, -12.8]]), h = (p: P2) => 9 + (p[1] < -20 ? 5.5 : p[1] > 20 ? 3 : -1.5);
  g.paint(0x7ba39a, { rough: 0.08, metal: 0.5, pat: GLASS, a: 0.06, b: 0.05, glow: 0x4c5a58, gk: 0.9 });
  for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.4, B: V = [b[0], 0, b[1]], T: V = [a[0], h(a), a[1]]; g.tri(B, [a[0], 0, a[1]], T, [[L, 0], [0, 0], [0, h(a) / 3.2]]).tri(B, T, [b[0], h(b), b[1]], [[L, 0], [0, h(a) / 3.2], [L, h(b) / 3.2]]); }
  g.paint(0x6d8f8a, { rough: 0.12, metal: 0.5, pat: LATTICE, a: 0.06, b: 0, glow: 0x4c5a58, gk: 0.3 }).flat(r.map((p): P2 => [p[0], p[1]]), h);
  if (d) { g.paint(0xb5252b, { rough: 0.5, glow: 0xff3030, gk: 0.2 }).box(-4, 0, -14, 4, 7.5, 4, 0.55); }
  return g.mesh();
}

// ------------------------------------------------------------------ the Merlion, carved as a distance field and skinned once
const sm = (a: number, b: number, k: number) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * 0.25; };
const ell = (x: number, y: number, z: number, a: number, b: number, c: number) => { const k = Math.hypot(x / a, y / b, z / c), q = Math.hypot(x / (a * a), y / (b * b), z / (c * c)); return k < 1e-6 ? -Math.min(a, b, c) : (k * (k - 1)) / q; };
const cap = (x: number, y: number, z: number, a: V, b: V, ra: number, rb: number) => { const p = [x - a[0], y - a[1], z - a[2]], e = sub(b, a), t = Math.max(0, Math.min(1, (p[0] * e[0] + p[1] * e[1] + p[2] * e[2]) / (e[0] * e[0] + e[1] * e[1] + e[2] * e[2]))); return Math.hypot(p[0] - e[0] * t, p[1] - e[1] * t, p[2] - e[2] * t) - (ra + (rb - ra) * t); };
/** Lion head on a fish. Faces +Z, feet at 0, crown at 8.55 m. Same on both sides, so only |x| matters. */
function lion(x0: number, y: number, z: number): number {
  const x = Math.abs(x0);
  // fish body, a thick column leaning into an S
  let f = cap(x, y, z, [0, 0.7, -0.5], [0, 2.4, -0.62], 1.12, 1.14); f = sm(f, cap(x, y, z, [0, 2.4, -0.62], [0, 5.4, -0.35], 1.14, 1), 0.5);
  // the tail comes forward along the ground, climbs in front of the belly (leaving a hole) and curls out like a leaf at the chest
  let t = sm(cap(x, y, z, [0, 0.5, 0.2], [0, 0.62, 1], 0.72, 0.52), cap(x, y, z, [0, 0.62, 1], [0, 1.7, 1.5], 0.52, 0.4), 0.3);
  t = sm(t, cap(x, y, z, [0, 1.7, 1.5], [0, 3.1, 1.2], 0.4, 0.4), 0.3); t = sm(t, cap(x, y, z, [0, 3.1, 1.2], [0, 4.3, 1.62], 0.4, 0.26), 0.3);
  t = sm(t, cap(x * 0.55, y, z, [0, 4.3, 1.62], [0, 4.95, 2.08], 0.2, 0.17), 0.2); f = sm(f, t, 0.3);
  // mane: combed grooves, three flaring tiers of locks behind and one long fall at each side of the chest
  const a = Math.atan2(x, -z - 0.1), groove = 0.2 * (1 - Math.abs(Math.sin(a * 5.5))) ** 2, lock = 0.08 + 0.08 * Math.tanh(4 * Math.sin(a * 5));
  let m = ell(x, y - 6.85, z + 0.22, 1.36 - groove, 1.72, 1.4 - groove);
  for (const [top, bot] of [[8, 6.25], [6.9, 4.85], [5.6, 3.45]]) {
    const k = Math.max(0, Math.min(1, (top - y) / (top - bot))), r = 1.22 + 0.5 * k * k - groove, q = Math.hypot(x * 1.06, z + 0.32) - r; m = Math.min(m, Math.max(q, y > 7 ? ell(x, y - 6.7, z + 0.25, 1.46, 1.86, 1.5) : -1, bot + lock + 0.35 * Math.max(0, z + 0.9) - y, y - top, z - 0.1));
  }
  const fall = Math.max(cap(x, y, z, [0.62, 7.1, 0.2], [0.62, 3.9, 0.72], 0.84, 0.66) + 0.17 * (1 - Math.abs(Math.sin((z - y * 0.17) * 7.5))) ** 2, 3.85 + lock * 0.8 - y); m = sm(m, fall, 0.12);
  const ruff = Math.hypot(Math.hypot(x * 1.04, (y - 6.95) * 0.86) - 1.3, (z - 0.3 - (y - 6.95) * 0.1) * 0.8) - 0.3 + 0.09 * (1 - Math.abs(Math.sin(Math.atan2(x, y - 6.95) * 6))) ** 2;   // the thick edge of hair that frames the face
  f = sm(f, sm(m, ruff, 0.15), 0.08);
  // skull, brow, broad nose, whisker pads, cheeks, jaw
  let h = ell(x, y - 7.3, z - 0.42, 1.12, 1.16, 1.12); h = sm(h, cap(x, y, z, [0.24, 7.84, 1.36], [0.86, 7.78, 1.02], 0.19, 0.14), 0.12); h = sm(h, cap(x * 0.85, y, z, [0, 7.8, 1.2], [0, 7.25, 1.95], 0.36, 0.28), 0.2);
  h = sm(h, ell(x - 0.38, y - 6.88, z - 1.62, 0.5, 0.42, 0.56), 0.14); h = sm(h, ell(x, y - 7.2, z - 2.06, 0.44, 0.19, 0.2), 0.07); h = sm(h, ell(x - 0.72, y - 6.75, z - 0.8, 0.46, 0.8, 0.62), 0.3);
  h = Math.max(h, -ell(x - 0.17, y - 7.13, z - 2.24, 0.1, 0.09, 0.09));
  h = sm(h, cap(x * 0.8, y, z, [0.1, 5.72, 0.6], [0.08, 5.8, 1.55], 0.52, 0.36), 0.2);
  h = Math.max(h, -ell(x, y - 6.3, z - 1.75, 0.62, 0.27, 0.95));                                   // open mouth
  h = Math.max(h, -ell(x - 0.5, y - 7.48, z - 1.42, 0.27, 0.18, 0.22)); h = Math.min(h, ell(x - 0.5, y - 7.47, z - 1.22, 0.21, 0.19, 0.19));   // eye under its lid
  h = Math.min(h, cap(x, y, z, [0.38, 6.56, 1.98], [0.36, 6.26, 2.02], 0.1, 0.03), cap(x, y, z, [0.36, 6.02, 1.72], [0.35, 6.25, 1.76], 0.09, 0.03));   // fangs
  h = sm(h, ell(x - 0.9, y - 8.2, z - 0.42, 0.29, 0.44, 0.18), 0.1); h = Math.max(h, -ell(x - 0.94, y - 8.2, z - 0.6, 0.16, 0.29, 0.14));   // ears
  return sm(f, h, 0.1);
}
/** Naive surface nets: one vertex per cell the surface crosses. */
function skin(f: (x: number, y: number, z: number) => number, lo: V, hi: V, s: number): { pos: number[]; nor: number[]; idx: number[] } {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / s - 1e-6) + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz), I = new Int32Array(nx * ny * nz).fill(-1), at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {   // the field is a distance, so far from the skin several cells can be filled at once; both sides are alike
    if (i * 2 >= nx) { F[at(i, j, k)] = F[at(nx - 1 - i, j, k)]; continue; }
    const d = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s); F[at(i, j, k)] = d; for (let m = Math.floor(Math.abs(d) / (s * 1.6)) - 1; m > 0 && i + 1 < nx; m--) F[at(++i, j, k)] = d; }
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const b0 = at(i, j, k), neg = F[b0] < 0; if (F[b0 + 1] < 0 === neg && F[b0 + nx] < 0 === neg && F[b0 + nx + 1] < 0 === neg && F[b0 + nx * ny] < 0 === neg && F[b0 + nx * ny + 1] < 0 === neg && F[b0 + nx * ny + nx] < 0 === neg && F[b0 + nx * ny + nx + 1] < 0 === neg) continue;
    let c = 0, X = 0, Y = 0, Z = 0; const v = (a: number, b: number, e: number) => F[at(i + a, j + b, k + e)];
    const edge = (a: number, b: number, e: number, a2: number, b2: number, e2: number) => { const p = v(a, b, e), q = v(a2, b2, e2); if (p < 0 === q < 0) return; const t = p / (p - q); X += a + (a2 - a) * t; Y += b + (b2 - b) * t; Z += e + (e2 - e) * t; c++; };
    for (const a of [0, 1]) for (const b of [0, 1]) { edge(0, a, b, 1, a, b); edge(a, 0, b, a, 1, b); edge(a, b, 0, a, b, 1); }
    const twin = I[at(nx - 2 - i, j, k)] * 3; I[b0] = pos.length / 3; const x = lo[0] + (i + X / c) * s, y = lo[1] + (j + Y / c) * s, z = lo[2] + (k + Z / c) * s, e = 0.05, o = twin < 0 ? f(x, y, z) : 0;
    const g: V = twin >= 0 ? [-nor[twin], nor[twin + 1], nor[twin + 2]] : unit([f(x + e, y, z) - o, f(x, y + e, z) - o, f(x, y, z + e) - o]); pos.push(x, y, z); nor.push(...g);
  }
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const p = F[at(i, j, k)] < 0;
    if (p !== F[at(i + 1, j, k)] < 0) quad(I[at(i, j - 1, k - 1)], I[at(i, j, k - 1)], I[at(i, j, k)], I[at(i, j - 1, k)], !p);
    if (p !== F[at(i, j + 1, k)] < 0) quad(I[at(i - 1, j, k - 1)], I[at(i - 1, j, k)], I[at(i, j, k)], I[at(i, j, k - 1)], !p);
    if (p !== F[at(i, j, k + 1)] < 0) quad(I[at(i - 1, j - 1, k)], I[at(i, j - 1, k)], I[at(i, j, k)], I[at(i - 1, j, k)], !p); }
  return { pos, nor, idx };
}
/** Water thrown from the mouth: a widening ribbon tube that breaks up as it falls. */
function jetMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: G.uTime, uNight: G.uNight },
    vertexShader: 'varying vec2 vU; varying float vF; uniform float uTime; void main(){ vU = uv; vec3 p = position + normal * (sin(uTime * 9. - uv.y * 40. + uv.x * 12.) * .1 * uv.y); vec4 m = modelViewMatrix * vec4(p, 1.); vF = abs(dot(normalize(normalMatrix * normal), normalize(-m.xyz))); gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec2 vU; varying float vF; uniform float uTime, uNight; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
      void main(){ float t = vU.y, s = n(vec2(vU.x * 14., t * 16. - uTime * 7.)) * .6 + n(vec2(vU.x * 34., t * 46. - uTime * 15.)) * .4; float a = mix(.92, smoothstep(.34, .72, s), smoothstep(.0, .55, t)) * (.45 + .55 * vF) * (1. - .3 * t);
      gl_FragColor = vec4(mix(vec3(.82, .9, .93), vec3(1.), s) * mix(1., .55, uNight), min(1., a * 1.15)); #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`.replace(/; #include/g, ';\n#include'),
  });
}
let jetMat: THREE.ShaderMaterial | null = null;
function merlion(d: Lod): THREE.Object3D {
  const g = new Geo(), up = 1.75, yaw = 1.4, c = Math.cos(yaw), s = Math.sin(yaw), turn = (x: number, y: number, z: number): V => [x * c + z * s, y, -x * s + z * c];
  const cell = d === 2 ? 0.148 : d === 1 ? 0.22 : 0.62, sk = skin(lion, [-cell * Math.ceil(2.2 / cell), -0.2, -2.7], [cell * Math.ceil(2.2 / cell), 8.9, 2.7], cell), pos: number[] = [], nor: number[] = [], loc = sk.pos;
  for (let i = 0; i < sk.pos.length; i += 3) { const p = turn(sk.pos[i], sk.pos[i + 1] + up, sk.pos[i + 2]), n = turn(sk.nor[i], sk.nor[i + 1], sk.nor[i + 2]); pos.push(...p); nor.push(...n); }
  // scales below the mane; the same paint is used with zero strength above, so split the triangles
  const low: number[] = [], high: number[] = []; for (let i = 0; i < sk.idx.length; i += 3) { const t = sk.idx.slice(i, i + 3), y = (loc[t[0] * 3 + 1] + loc[t[1] * 3 + 1] + loc[t[2] * 3 + 1]) / 3, z = loc[t[0] * 3 + 2], x = Math.abs(loc[t[0] * 3]); (y < 3.4 || (y < 4.6 && z < 0.7 && Math.hypot(x, z + 0.5) < 1.13) ? low : high).push(...t); }
  const uv = (i: number): P2 => { const x = loc[i * 3], y = loc[i * 3 + 1], z = loc[i * 3 + 2]; return [(Math.atan2(x, -z - 0.1) / Math.PI) * 9, y / 0.36]; };
  g.paint(0xe2dfd6, { rough: 0.75, pat: SCALE, a: d ? 1 : 0.4, glow: 0xfff1d8, gk: 0.16 }).shell(pos, nor, low, uv);
  g.paint(0xe6e3db, { rough: 0.7, glow: 0xfff1d8, gk: 0.18 }).shell(pos, nor, high, uv);
  if (d) { g.paint(0x23221f, { rough: 0.3 }); for (const e of [-1, 1]) { const p = turn(e * 0.52, 7.46 + up, 1.365); g.blob(p[0], p[1], p[2], 0.11, 0.11, 7, 0); } g.paint(0x6e665a, { rough: 0.6 }).tube([turn(0, 6.2 + up, 0.9), turn(0, 6.27 + up, 1.95)], 0.13, 8); }
  // blue mosaic waves under it, then the granite drum in the water
  const k = d === 2 ? 56 : d === 1 ? 28 : 10, swell = (a: number) => 0.2 * Math.sin(a * 5 + 0.6) + 0.08 * Math.sin(a * 9);
  g.paint(0x122c66, { rough: 0.3, pat: STRIPE, a: 0.26 / 25.5, b: 0.2, glow: 0x7d8696 }).grid(k, d ? 7 : 2, (u, v) => { const a = u * Math.PI * 2, r = 1 - v ** 1.4, q = 1 - 0.75 * v; return turn(Math.cos(a) * (0.4 + 2.5 * r), 0.42 + (up - 0.3) * Math.sin((v * Math.PI) / 2) + swell(a) * Math.sin(v * Math.PI) * q * 2, -Math.sin(a) * (0.4 + 4.3 * r)); }, (u, v) => [u * 20, v * 2.3 + swell(u * Math.PI * 2) * 0.9], false, true);
  if (d) for (const e of [-1, 1]) for (const w of [-1.1, 0, 1.1]) { g.tube([turn(w - 0.5, 0.62, e * 3.95), turn(w + 0.5, 0.62, e * 3.95)], 0.5, 9).grid(9, 1, (u, v) => { const a = u * Math.PI * 2; return turn(w + e * 0.5, 0.62 + Math.sin(a) * 0.5 * (1 - v), e * 3.95 + Math.cos(a) * 0.5 * (1 - v)); }, undefined, e > 0, true); }   // scrolls at the ends
  g.paint(0x8f8a80, { rough: 0.85, pat: PANEL, a: 1.2 / 25.5, b: 0.6 / 25.5, glow: 0xffe0b0, gk: 0.1 }).lathe(0, 0, [[5.4, -3], [5.4, 0.35], [5.6, 0.35], [5.6, 0.7], [4.9, 0.7], [4.9, 0.45], [0.1, 0.45]], k, [34, 1]);
  const o = new THREE.Group(); o.add(g.mesh());
  if (d) {
    const n = 26, m = d === 2 ? 10 : 6, q: number[] = [], nn: number[] = [], t: number[] = [], ix: number[] = [], v0 = 8.2;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const e = i / n, T = e * 1.62, a = (j / m) * Math.PI * 2, r = 0.13 + 0.75 * e ** 1.3, z = 1.9 + v0 * T, y = 6.27 + up + 1 * T - 4.9 * T * T * 0.94, p = turn(Math.cos(a) * r, y + Math.sin(a) * r, z), w = turn(Math.cos(a), Math.sin(a), 0); q.push(...p); nn.push(...w); t.push(j / m, e); if (i < n && j < m) { const b = i * (m + 1) + j; ix.push(b, b + 1, b + m + 2, b, b + m + 2, b + m + 1); } }
    const jet = new THREE.BufferGeometry(); jet.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); jet.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); jet.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); jet.setIndex(ix);
    const w = new THREE.Mesh(jet, (jetMat ??= jetMaterial())); w.renderOrder = 2; o.add(w);
  }
  return o;
}

export const bay: LandmarkDef[] = [
  def('artscience', 'ArtScience Museum', 798, 764, 62, [14314416, 261191086, ...Array.from({ length: 77 }, (_, i) => 827855854 + i)], artscience),
  def('helix', 'The Helix Bridge', HX, HZ, 160, [], helix),
  def('merlion', 'The Merlion', 278.6, 687.4, 22, [], merlion),
  def('crystal', 'Crystal Pavilion', 729, 873.7, 34, [172013197], crystal),
  def('sphere', 'The floating glass sphere', 620.1, 1069.2, 42, [821764692], sphere),
  def('wedge', 'Marina Boulevard gallery', 475.8, 1428.1, 38, [116801907], wedge),
];

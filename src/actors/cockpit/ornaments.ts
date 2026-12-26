// The captain's bit of home on the dashboard. Each one is a small skinned mesh with three bones: 0 stands still, 1 hangs on the spring, 2 does its own thing.
import * as THREE from 'three';
import { clamp } from '../../core/shared';
import { pic } from './atlas';
import type { Cab } from './cab';
import { Kit, type Style, type V3 } from './kit';
import { blob, type Solid } from './sdf';

export type OrnamentId = 'none' | 'cat' | 'merlion' | 'durian' | 'orchid' | 'kopi' | 'tissue' | 'otter' | 'cup';
interface Spec { build(k: Kit, hi: boolean): void; pivot: V3; hz: number; damp: number; gain: number; max: number; hang?: boolean; arm?: V3 }

const st = (c: number, r = 0.7, o: Partial<Style> = {}): Style => ({ c, r, grain: 0.15, wear: 0.2, ...o });
const soft = (k: Kit, s: Solid[], hi: boolean, style: Style, fine = 0.0048) => k.blob(blob(s, hi ? fine : fine * 1.7), style);
const dot = (k: Kit, p: V3, rx: number, ry: number, rz: number, s: Style, rot: V3 | null = null, seg = 8) => k.at(p, rot, () => k.ball(rx, ry, rz, seg, s));
const line = (k: Kit, pts: V3[], r: number, s: Style, rings = 6, seg = 5) => k.tube(pts, r, seg, rings, s);
const both = (k: Kit, nu: number, nv: number, f: (u: number, v: number) => V3, s: Style | ((u: number, v: number) => Style)) => { k.grid(nu, nv, f, s); k.grid(nu, nv, f, s, { flip: true }); };
const base = (k: Kit, r: number, h: number, s: Style, seg: number) => k.lathe([[0, 0], [r, 0], [r, h * 0.6], [r - 0.0015, h], [0, h]], seg, s);
/** Coil between the base and the bobbing part. */
const coil = (k: Kit, y0: number, y1: number, r: number, turns: number, hi: boolean) => { const p: V3[] = [], n = turns * (hi ? 10 : 6); for (let i = 0; i <= n; i++) { const a = (i / n) * turns * Math.PI * 2; p.push([Math.cos(a) * r, y0 + ((y1 - y0) * i) / n, Math.sin(a) * r]); } k.tube(p, 0.0009, 4, n, st(0xb4b4b2, 0.35, { m: 0.8 })); };

const SPECS: Record<Exclude<OrnamentId, 'none'>, Spec> = {
  // Fortune cat: the paw never stops.
  cat: { pivot: [0, 0.004, 0], hz: 4.2, damp: 0.09, gain: 0.018, max: 0.16, arm: [-0.0215, 0.05, 0.004], build(k, hi) {
    const W = 0xf1ece0, cream = st(W, 0.42), black = st(0x17130f, 0.4), red = st(0xc4271f, 0.5), gold = st(0xe0a92c, 0.38, { m: 0.45 });
    base(k, 0.029, 0.004, st(0x8e2219, 0.6), hi ? 28 : 16); k.bone = 1;
    soft(k, [{ a: [0, 0.029, 0], r: [0.0265, 0.028, 0.0225], c: W, k: 0.008 }, { a: [0, 0.0715, 0.001], r: [0.0278, 0.0235, 0.0225], c: W, k: 0.006 }, { a: [0.0165, 0.0855, 0], b: [0.0215, 0.1005, -0.001], r: 0.0092, r2: 0.0022, c: W, k: 0.006 }, { a: [-0.0165, 0.0855, 0], b: [-0.0215, 0.1005, -0.001], r: 0.0092, r2: 0.0022, c: 0xd98a34, k: 0.006 },
      { a: [0, 0.0655, 0.0165], r: [0.0115, 0.0078, 0.0085], c: W, k: 0.006 }, { a: [0.0125, 0.0085, 0.018], r: [0.0092, 0.0068, 0.0115], c: W, k: 0.004 }, { a: [-0.0125, 0.0085, 0.018], r: [0.0092, 0.0068, 0.0115], c: W, k: 0.004 }, { a: [0.0195, 0.044, 0.008], b: [0.010, 0.0335, 0.0255], r: 0.0075, r2: 0.0068, c: W, k: 0.005 }, { a: [0.012, 0.012, -0.022], b: [0.030, 0.024, -0.016], r: 0.0065, r2: 0.005, c: 0xd98a34, k: 0.006 }], hi, cream);
    for (const s of [1, -1]) { dot(k, [s * 0.0188, 0.0915, 0.0052], 0.0044, 0.0062, 0.0022, red, [0, 0, -s * 0.32]); line(k, [[s * 0.0145, 0.0732, 0.0188], [s * 0.0105, 0.0762, 0.0208], [s * 0.0062, 0.0732, 0.0222]], 0.0011, black, 6); for (const a of [-0.12, 0.1, 0.32]) line(k, [[s * 0.0105, 0.0655 + a * 0.004, 0.0222], [s * 0.0255, 0.0655 + a * 0.028, 0.0205]], 0.00035, black, 1, 4); dot(k, [s * 0.0165, 0.0662, 0.0184], 0.0036, 0.0024, 0.0012, st(0xeb9c8e, 0.6)); }
    dot(k, [0, 0.0688, 0.0246], 0.0021, 0.0015, 0.0014, red); line(k, [[-0.0045, 0.0634, 0.0238], [-0.0022, 0.0615, 0.0246], [0, 0.0638, 0.025], [0.0022, 0.0615, 0.0246], [0.0045, 0.0634, 0.0238]], 0.0006, black, 8, 4);
    const ring: V3[] = []; for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; ring.push([Math.cos(a) * 0.0215, 0.0508 - Math.sin(a) * 0.0022, Math.sin(a) * 0.0185]); } k.tube(ring, 0.0024, 6, hi ? 26 : 16, red, { closed: true }); dot(k, [0, 0.0465, 0.0215], 0.0045, 0.0045, 0.0045, gold, null, 10);
    k.at([0.001, 0.0265, 0.0255], [0.1, 0, 0.06], () => { k.at([0, 0, -0.002], null, () => k.plate(0.0185, 0.0275, 0.004, 0.009, gold, { bevel: 0.0012 })); k.at([0, 0, 0.0021], null, () => { k.box(0.0016, 0.014, 0.0006, black, 0); k.box(0.008, 0.0016, 0.0006, black, 0); k.at([0, 0.005, 0], null, () => k.box(0.006, 0.0014, 0.0006, black, 0)); }); });
    k.bone = 2; soft(k, [{ a: [0, 0, 0], b: [-0.0095, 0.024, 0.0065], r: 0.0082, r2: 0.0074, c: W, k: 0.004 }, { a: [-0.0105, 0.0335, 0.0085], r: [0.0092, 0.0098, 0.0088], c: W, k: 0.005 }], hi, cream); for (const x of [-0.0145, -0.0105, -0.0065]) dot(k, [x, 0.0375, 0.0162], 0.0016, 0.0022, 0.0012, st(0xeb9c8e, 0.6), null, 6); } },

  merlion: { pivot: [0, 0.049, -0.002], hz: 3.1, damp: 0.06, gain: 0.045, max: 0.42, build(k, hi) {
    const W = 0xe9e8e1, D = 0xc4cbcc, stone = st(W, 0.62), dark = st(0x4b5457, 0.6), sea = st(0x2e7f97, 0.35), foam = st(0xe4f3f5, 0.6);
    base(k, 0.032, 0.006, st(0x3c4a4f, 0.6), hi ? 28 : 16); k.at([0, 0.006, 0], null, () => k.lathe([[0.03, 0], [0.027, 0.005], [0.018, 0.009], [0, 0.011]], hi ? 24 : 14, sea));
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + 0.2; dot(k, [Math.cos(a) * 0.0235, 0.0115, Math.sin(a) * 0.0235], 0.0075, 0.0045, 0.0045, foam, [0, -a, 0.35]); }
    soft(k, [{ a: [0, 0.016, 0.002], b: [0, 0.047, -0.003], r: 0.0178, r2: 0.0128, c: W, k: 0.006 }, { a: [0, 0.014, -0.012], b: [0.014, 0.017, -0.02], r: 0.0125, r2: 0.0092, c: W, k: 0.008 }, { a: [0.014, 0.017, -0.02], b: [0.0255, 0.033, -0.018], r: 0.009, r2: 0.0052, c: W, k: 0.007 }, { a: [0.0255, 0.04, -0.018], r: [0.0135, 0.0085, 0.003], rot: [0, 0, 0.7], c: D, k: 0.004 }, { a: [0.0335, 0.0325, -0.018], r: [0.0105, 0.006, 0.0028], rot: [0, 0, -0.35], c: D, k: 0.004 }], hi, stone);
    if (hi) for (let j = 0; j < 5; j++) for (let i = -3; i <= 3; i++) { const a = (i + (j % 2) * 0.5) * 0.36, y = 0.017 + j * 0.0062, r = 0.0181 - j * 0.001; dot(k, [Math.sin(a) * r, y, 0.002 - j * 0.001 + Math.cos(a) * r], 0.0034, 0.0036, 0.0013, st(D, 0.6), [0.25, a, 0], 6); }
    coil(k, 0.043, 0.054, 0.006, 4, hi); k.bone = 1;
    soft(k, [{ a: [0, 0.0715, 0.001], r: [0.0185, 0.0185, 0.0175], c: W, k: 0.006 }, { a: [0, 0.0655, 0.0165], r: [0.0112, 0.0088, 0.0098], c: W, k: 0.005 }, { a: [0, 0.0585, 0.0145], r: [0.0085, 0.004, 0.0085], c: W, k: 0.003 }, { a: [0, 0.0608, 0.0265], r: [0.0072, 0.0022, 0.011], c: 0x8c3a30, k: 0.002, cut: true }, ...Array.from({ length: 13 }, (_, i): Solid => { const a = (i / 13) * Math.PI * 2; return { a: [Math.sin(a) * 0.0185, 0.0715 + Math.cos(a) * 0.0185, -0.003], b: [Math.sin(a) * 0.0265, 0.069 + Math.cos(a) * 0.0265, -0.009], r: 0.0072, r2: 0.0042, c: D, k: 0.0035 }; }), { a: [0.0125, 0.0885, 0.006], r: 0.0052, c: W, k: 0.003 }, { a: [-0.0125, 0.0885, 0.006], r: 0.0052, c: W, k: 0.003 }], hi, stone, 0.0044);
    for (const s of [1, -1]) { dot(k, [s * 0.0076, 0.0765, 0.0168], 0.0027, 0.0025, 0.002, dark); line(k, [[s * 0.0125, 0.0795, 0.0148], [s * 0.0085, 0.0818, 0.0168], [s * 0.004, 0.0812, 0.018]], 0.0013, stone, 5); } dot(k, [0, 0.0702, 0.0258], 0.0042, 0.0028, 0.0024, dark);
    line(k, [[0, 0.0612, 0.02], [0, 0.0605, 0.031], [0, 0.0545, 0.0395], [0, 0.044, 0.0435]], 0.0021, st(0x9fd6e6, 0.2), 8, 7); } },

  durian: { pivot: [0, 0.006, 0], hz: 2.6, damp: 0.07, gain: 0.05, max: 0.4, build(k, hi) {
    base(k, 0.024, 0.005, st(0x5a3a22, 0.7), hi ? 24 : 14); coil(k, 0.005, 0.019, 0.0085, 3, hi); k.bone = 1; const C: V3 = [0, 0.052, 0], n = hi ? 170 : 90;
    dot(k, C, 0.031, 0.034, 0.03, st(0x6d7a24, 0.8), null, hi ? 18 : 12);
    for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996, d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), t = new THREE.Vector3(-d.z, 0, d.x).normalize(), b = new THREE.Vector3().crossVectors(d, t), w = hi ? 0.0048 : 0.0064, P = (u: number, v: number, h: number): V3 => [C[0] + d.x * (0.0295 + h) + (t.x * u + b.x * v) * w, C[1] + d.y * (0.0325 + h) + (t.y * u + b.y * v) * w, C[2] + d.z * (0.0285 + h) + (t.z * u + b.z * v) * w];
      const c = [P(1, 0, 0), P(0, 1, 0), P(-1, 0, 0), P(0, -1, 0)], T = P(0, 0, 0.0098), lo = st(0x7b8a2a, 0.8), up = st(0xb3a653, 0.75); for (let q = 0; q < 4; q++) { const A = c[q], B = c[(q + 1) % 4], N = new THREE.Vector3(A[0] + B[0], 0, 0).set((A[0] + B[0]) / 2 - C[0] - d.x * 0.018, (A[1] + B[1]) / 2 - C[1] - d.y * 0.018, (A[2] + B[2]) / 2 - C[2] - d.z * 0.018).addScaledVector(d, -0.006).normalize(); const v = [A, T, B].map((p, j) => k.vert(p[0], p[1], p[2], N.x, N.y, N.z, j === 1 ? up : lo)); const e1 = new THREE.Vector3(...T).sub(new THREE.Vector3(...A)), e2 = new THREE.Vector3(...B).sub(new THREE.Vector3(...A)); if (e1.cross(e2).dot(N) > 0) k.tri(v[0], v[1], v[2]); else k.tri(v[0], v[2], v[1]); } }
    line(k, [[0, 0.084, 0], [0.001, 0.096, 0.001], [0.005, 0.104, 0.002]], 0.0042, st(0x6b4a22, 0.8), 6, 8);
    for (const s of [1, -1]) { dot(k, [s * 0.0105, 0.0575, 0.0355], 0.0068, 0.0076, 0.004, st(0xf7f6f0, 0.35), null, 12); dot(k, [s * 0.0092, 0.0567, 0.0392], 0.0031, 0.0036, 0.0016, st(0x121212, 0.3), null, 10); } line(k, [[-0.0075, 0.0435, 0.0385], [0, 0.0405, 0.0402], [0.0075, 0.0435, 0.0385]], 0.0011, st(0x2a200f, 0.6), 8); } },

  // Vanda Miss Joaquim, the national flower, in a small glazed pot.
  orchid: { pivot: [0, 0.036, 0], hz: 1.5, damp: 0.12, gain: 0.03, max: 0.3, build(k, hi) {
    const seg = hi ? 24 : 14; k.lathe([[0, 0], [0.0165, 0], [0.0225, 0.028], [0.0245, 0.03], [0.0245, 0.034], [0.0215, 0.034], [0.0205, 0.029], [0, 0.029]], seg, st(0x2f6c8a, 0.35, { grain: 0.3 })); k.lathe([[0.0193, 0.0135], [0.0208, 0.0165], [0.0212, 0.0195]], seg, st(0xe9e3d0, 0.4)); dot(k, [0, 0.0285, 0], 0.0205, 0.004, 0.0205, st(0x3d2b1c, 0.95, { grain: 1 }), null, 12);
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, l = 0.05 + (i % 3) * 0.009; both(k, 2, 6, (u, v) => { const r = v * l, w = (u - 0.5) * 0.0095 * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.12)), y = 0.031 + Math.sin(v * 2.1) * l * 0.62 + Math.abs(u - 0.5) * 0.004; return [Math.cos(a) * r - Math.sin(a) * w, y, Math.sin(a) * r + Math.cos(a) * w]; }, (_u, v) => st(v > 0.7 ? 0x5e8f3c : 0x3f7434, 0.6)); }
    const stem = (t: number): V3 => [0.004 + Math.sin(t * 1.7) * 0.014, 0.03 + t * 0.082, 0.004 + t * t * 0.018], green = st(0x4f7d35, 0.6); k.tube([0, 0.25, 0.5, 0.75, 1].map(stem), (t) => 0.0017 - t * 0.0008, 6, 10, green, { boneAt: (t) => [0, 1, clamp(t * 2.2, 0, 1)] }); k.bone = 1;
    [[0.42, -1.1, 1], [0.55, 1.0, 1], [0.7, -0.35, 1.05], [0.84, 0.75, 0.9], [0.97, -0.5, 0.72]].forEach(([t, side, s], i) => { const p = stem(t), q: V3 = [p[0] + side * 0.013, p[1] + 0.004, p[2] + 0.0115]; line(k, [p, [(p[0] + q[0]) / 2, p[1] + 0.005, (p[2] + q[2]) / 2], q], 0.0007, green, 4, 4);
      k.at(q, [-0.1 + i * 0.05, side * 0.42, side * -0.12], () => { const petal = (a: number, L: number, W: number, c0: number, c1: number, z: number) => both(k, 2, hi ? 5 : 3, (u, v) => { const w = (u - 0.5) * W * Math.sin(Math.PI * Math.min(1, v * 0.8 + 0.16)), r = v * L, zz = z + Math.sin(v * 2.4) * 0.0022 - Math.abs(u - 0.5) * 0.002; return [Math.sin(a) * r + Math.cos(a) * w, Math.cos(a) * r - Math.sin(a) * w, zz]; }, (_u, v) => st(v > 0.45 ? c0 : c1, 0.7));
        for (const a of [0, 2.2, -2.2]) petal(a, 0.0125 * s, 0.0105 * s, 0xd9a4d6, 0xeed3ea, 0); for (const a of [1.15, -1.15]) petal(a, 0.0145 * s, 0.0145 * s, 0xc77cc8, 0xe7bfe4, 0.0011); petal(Math.PI, 0.012 * s, 0.0145 * s, 0x8e2f9c, 0xf0b63c, 0.0034); dot(k, [0, 0.0004, 0.0032], 0.0017, 0.0024, 0.002, st(0xf6e6f2, 0.5), null, 6); }); });
    dot(k, stem(1), 0.0026, 0.0038, 0.0026, st(0xa268a6, 0.6), [0.4, 0, 0.3], 6); } },

  // Kopi peng, tapow: bag, raffia loop and straw, swinging from the hook on the pillar. Origin is the hook.
  kopi: { pivot: [0, 0, 0], hz: 1.15, damp: 0.05, gain: 0.1, max: 0.7, hang: true, build(k, hi) {
    const seg = hi ? 22 : 12, raffia = st(0xd8395e, 0.55), clear = st(0xd9d2c4, 0.28), bag = (y: number): [number, number] => { const t = clamp((y + 0.206) / 0.106, 0, 1), q = Math.min(1, t / 0.2), foot = Math.sqrt(1 - (1 - q) ** 2), neck = 1 - 0.8 * clamp((t - 0.58) / 0.42, 0, 1) ** 1.6; return [0.036 * (0.62 + 0.38 * foot) * neck, 0.0245 * (0.08 + 0.92 * foot) * neck]; };
    k.box(0.03, 0.045, 0.006, st(0x9c9d9d, 0.4, { m: 0.8 }), 0.003); line(k, [[0, 0.008, 0.003], [0, 0.002, 0.016], [0, -0.008, 0.019], [0, -0.013, 0.013], [0, -0.008, 0.007]], 0.0024, st(0x9c9d9d, 0.4, { m: 0.8 }), 10, 7); k.bone = 1;
    const Z = 0.0125, y1 = -0.142; k.tube([[0, -0.012, Z], [0.011, -0.05, Z], [0.007, -0.088, Z], [0, -0.1, Z]], 0.0013, 5, 10, raffia); k.tube([[0, -0.012, Z], [-0.011, -0.05, Z], [-0.007, -0.088, Z], [0, -0.1, Z]], 0.0013, 5, 10, raffia);
    const shape = (y0: number, yb: number, g: number, s: Style, n: number) => k.grid(seg, n, (u, v) => { const y = y0 + (yb - y0) * v, [a, b] = bag(y), q = -u * Math.PI * 2, crease = 1 + 0.05 * Math.sin(u * 44) * clamp((y + 0.15) * 22, 0, 1); return [Math.cos(q) * (a + g) * crease, y, Z + Math.sin(q) * (b + g) * crease]; }, s);
    shape(-0.206, y1, 0, st(0x56290f, 0.24, { grain: 0 }), 10); shape(y1, -0.1, 0.0004, clear, 6); k.at([0, y1 - 0.0008, Z], null, () => k.ball(bag(y1)[0] * 0.99, 0.0022, bag(y1)[1] * 0.99, seg, st(0xb98a5c, 0.5)));
    k.at([0, -0.1, Z], null, () => { k.ball(0.0085, 0.004, 0.0065, 8, raffia); both(k, 8, 3, (u, v) => { const a = u * Math.PI * 1.9, r = 0.0045 + v * 0.0125; return [Math.cos(a) * r, v * 0.02 + Math.sin(u * 30) * 0.002, Math.sin(a) * r * 0.6]; }, clear); });
    line(k, [[0.008, -0.17, Z], [0.004, -0.1, Z], [-0.012, -0.045, Z + 0.004]], 0.0027, st(0xf2c230, 0.45), 8, 8); } },

  // The night race: gold, two handles, a checked ribbon. It rattles.
  cup: { pivot: [0, 0.004, 0], hz: 6.5, damp: 0.12, gain: 0.012, max: 0.09, build(k, hi) {
    const seg = hi ? 28 : 16, gold = st(0xe6ae2e, 0.24, { m: 0.75, wear: 0.05, grain: 0.05 }), wood = st(0x3a1d10, 0.45); k.bone = 1;
    k.lathe([[0, 0], [0.026, 0], [0.026, 0.012], [0.0235, 0.015], [0, 0.015]], seg, wood); k.at([0, 0.0075, 0.0255], null, () => k.plate(0.024, 0.008, 0.001, 0.001, gold));
    k.lathe([[0, 0.015], [0.018, 0.015], [0.016, 0.019], [0.006, 0.024], [0.0045, 0.034], [0.0065, 0.039], [0.017, 0.047], [0.0255, 0.062], [0.0285, 0.083], [0.0305, 0.0855], [0.0285, 0.0865], [0.0255, 0.083], [0.0225, 0.064], [0, 0.051]], seg, gold);
    for (const s of [1, -1]) line(k, [[s * 0.0275, 0.079, 0], [s * 0.039, 0.081, 0], [s * 0.0445, 0.07, 0], [s * 0.038, 0.057, 0], [s * 0.022, 0.0525, 0]], 0.0023, gold, hi ? 14 : 8, 7);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) k.at([(i - 1.5) * 0.0055, 0.064 + (j - 0.5) * 0.0055, 0.0262 + j * 0.0012], [-0.2, 0, 0], () => k.plate(0.0055, 0.0055, 0.0008, 0.0002, st((i + j) % 2 ? 0x151515 : 0xf5f3ec, 0.6))); } },

  tissue: { pivot: [0, 0.002, 0], hz: 5, damp: 0.14, gain: 0.012, max: 0.1, build(k, hi) {
    k.bone = 1; k.at([0, 0.034, 0], [-0.32, 0.1, 0.02], () => { k.at([0, 0, -0.011], null, () => k.plate(0.098, 0.066, 0.022, 0.009, st(0xdbe9f0, 0.3), { bevel: 0.006, back: true, uv: pic('tissue'), face: st(0xffffff, 0.3, { grain: 0.05 }), seg: hi ? 5 : 3 })); k.at([0, 0.026, 0.0112], null, () => k.plate(0.06, 0.004, 0.0006, 0.0015, st(0xf7f7f4, 0.8))); });
    k.bone = 2; both(k, 7, 4, (u, v) => { const x = (u - 0.5) * 0.05 * (1 - v * 0.5); return [x + v * 0.006, 0.062 + v * 0.026 - Math.abs(u - 0.5) * 0.018 * v, -0.012 + Math.sin(u * 9) * 0.004 * (0.4 + v) - v * 0.004]; }, st(0xf8f8f5, 0.95)); }, arm: [0, 0, 0] },

  // Smooth-coated otter with the morning's catch.
  otter: { pivot: [0, 0.058, 0], hz: 3, damp: 0.065, gain: 0.045, max: 0.4, build(k, hi) {
    const F = 0x6a4a34, L = 0xbda184, fur = st(F, 0.85, { grain: 0.5 }), black = st(0x120e0c, 0.3); base(k, 0.028, 0.005, st(0x55706a, 0.7), hi ? 26 : 14);
    soft(k, [{ a: [0, 0.022, -0.002], b: [0, 0.052, -0.002], r: 0.0215, r2: 0.0145, c: F, k: 0.008 }, { a: [0, 0.03, 0.0095], r: [0.0135, 0.0215, 0.0125], c: L, k: 0.004 }, { a: [0.012, 0.0085, 0.013], r: [0.0078, 0.005, 0.0115], c: F, k: 0.004 }, { a: [-0.012, 0.0085, 0.013], r: [0.0078, 0.005, 0.0115], c: F, k: 0.004 }, { a: [0.0145, 0.045, 0.004], b: [0.0085, 0.0345, 0.0215], r: 0.0062, r2: 0.0048, c: F, k: 0.004 }, { a: [-0.0145, 0.045, 0.004], b: [-0.0085, 0.0345, 0.0215], r: 0.0062, r2: 0.0048, c: F, k: 0.004 }, { a: [0, 0.014, -0.018], b: [-0.021, 0.0105, -0.024], r: 0.0085, r2: 0.0065, c: F, k: 0.007 }, { a: [-0.021, 0.0105, -0.024], b: [-0.035, 0.009, -0.01], r: 0.0065, r2: 0.003, c: F, k: 0.006 }], hi, fur);
    k.at([0, 0.0345, 0.0255], [0, 0, 0.2], () => { dot(k, [0, 0, 0], 0.0145, 0.0052, 0.0035, st(0x9fb4bd, 0.25, { m: 0.4 }), null, 12); for (const s of [1, -1]) both(k, 1, 2, (u, v) => [0.013 + v * 0.0085, s * v * 0.0065 * u, 0], st(0x7d959f, 0.35)); dot(k, [-0.0105, 0.001, 0.003], 0.0011, 0.0011, 0.0008, black, null, 6); });
    coil(k, 0.052, 0.062, 0.0055, 3, hi); k.bone = 1;
    soft(k, [{ a: [0, 0.0765, 0], r: [0.0195, 0.0162, 0.018], c: F, k: 0.005 }, { a: [0, 0.0705, 0.0145], r: [0.0118, 0.0082, 0.0088], c: L, k: 0.004 }, { a: [0, 0.0655, 0.006], r: [0.0145, 0.0068, 0.0115], c: L, k: 0.005 }, { a: [0.0165, 0.0855, -0.003], r: 0.0044, c: F, k: 0.003 }, { a: [-0.0165, 0.0855, -0.003], r: 0.0044, c: F, k: 0.003 }], hi, fur, 0.0044);
    for (const s of [1, -1]) { dot(k, [s * 0.0092, 0.0795, 0.0152], 0.0023, 0.0025, 0.0017, black); for (const a of [-0.3, 0, 0.3]) line(k, [[s * 0.0085, 0.0705, 0.0205], [s * 0.022, 0.0705 + a * 0.016, 0.0185]], 0.0003, st(0xe9e2d6, 0.6), 1, 4); } dot(k, [0, 0.0745, 0.0232], 0.0044, 0.0029, 0.0022, black, null, 10); } },
};

/** Damped spring in two axes, pushed by the bus's own accelerations. */
export class Ornament {
  readonly mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), undefined); id: OrnamentId = 'none';
  private bones = [0, 1, 2].map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); private sk = new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4()));
  private a = [0, 0]; private v = [0, 0]; private acc = [0, 0, 0]; private place = new THREE.Matrix4();
  constructor(private c: Cab, mat: THREE.Material, private white: [number, number], private hi: boolean) { this.mesh.material = mat; this.mesh.bindMode = THREE.DetachedBindMode; this.mesh.bind(this.sk, new THREE.Matrix4()); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.receiveShadow = true; }
  set(id: OrnamentId) {
    if (id === this.id) return; this.id = id; this.mesh.geometry.dispose(); this.mesh.visible = id !== 'none'; if (id === 'none') return;
    const k = new Kit(this.white, !this.hi), s = SPECS[id]; s.build(k, this.hi); this.mesh.geometry = k.geometry(true); this.a = [0, 0]; this.v = [0.5, 0.8];
    const o = this.c.ornament, h = this.c.hook, y = Math.PI + (s.hang ? -0.55 : 0.3); this.place.makeRotationY(y).setPosition(s.hang ? h[0] : o[0], s.hang ? h[1] : o[1], s.hang ? h[2] : o[2]); if (!s.hang) this.place.scale(new THREE.Vector3(1.12, 1.12, 1.12));
  }
  /** Accelerations of the bus in m/s², in bus axes, for this frame. */
  jolt(x: number, y: number, z: number) { this.acc[0] += x; this.acc[1] += y; this.acc[2] += z; }
  update(dt: number, t: number) {
    if (this.id === 'none') return; const s = SPECS[this.id], w = s.hz * Math.PI * 2, n = 4, h = dt / n, sg = s.hang ? 1 : -1; // hanging things lag behind like a pendulum, standing ones tip the same way
    const buzz = 0.0025 * Math.sin(t * 37), push = [clamp(this.acc[0] * -sg * s.gain, -1, 1), clamp(this.acc[2] * -sg * s.gain, -1, 1)], hop = this.acc[1] * s.gain * 0.35; this.acc = [0, 0, 0];
    for (let i = 0; i < n; i++) for (const q of [0, 1]) { this.v[q] += ((push[q] + buzz * (q ? 1 : -0.6) + hop * (q ? 0.7 : 0.4) - this.a[q]) * w * w - 2 * s.damp * w * this.v[q]) * h; this.a[q] += this.v[q] * h; if (Math.abs(this.a[q]) > s.max) { this.a[q] = Math.sign(this.a[q]) * s.max; this.v[q] *= -0.3; } }
    // spring axes are in bus space, the model is turned towards the driver: rotate about the bus axes through the pivot
    const p = new THREE.Vector3(...s.pivot).applyMatrix4(this.place), R = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(this.a[1] * -sg * -1, 0, this.a[0] * -sg)), T = new THREE.Matrix4().makeTranslation(p).multiply(R).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)), b = this.bones;
    b[0].matrixWorld.copy(this.place); b[1].matrixWorld.copy(T).multiply(this.place); b[2].matrixWorld.copy(b[1].matrixWorld);
    if (s.arm) { const beat = this.id === 'cat' ? 0.28 + 0.42 * Math.sin(t * 4.4) : 0.1 * Math.sin(t * 7) + this.a[1]; b[2].matrixWorld.multiply(new THREE.Matrix4().makeTranslation(...s.arm)).multiply(new THREE.Matrix4().makeRotationX(this.id === 'cat' ? beat : beat * 0.3)); }
    this.sk.update();
  }
  dispose() { this.mesh.geometry.dispose(); this.sk.dispose(); }
}

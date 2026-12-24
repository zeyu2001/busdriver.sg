// Marina Bay Sands: three towers on curved legs, the SkyPark, The Shoppes with the expo, casino and theatre blocks.
// Measured from survey photos and the OSM outlines. Offsets are from (945, 1035); x east, z south.
import * as THREE from 'three';
import { rng } from '../../../core/shared';
import type { LandmarkDef, Quality } from '../../../core/types';
import { BALCONY, DIAMOND, GLASS, Geo, LATTICE, LEAF, PANEL, STRIPE, WATER, along, ccw, inset, mix2, smooth, type Lod, type P2, type V } from './kit';

const WHITE = 0xdcd6c8, ROOF_Y = 187, DECK = 199.8, FLOOR = 3.4;
interface Tower { nw: P2; sw: P2; ax: P2; lean: number; f: number }
const TOWERS: Tower[] = [
  { nw: [-38.9, 68.4], sw: [-72.4, 116.2], ax: [0.822, 0.569], lean: 6.5, f: 0.92 },     // 1, south, the widest stance
  { nw: [12.3, -32.4], sw: [-13.6, 22.5], ax: [0.917, 0.4], lean: 5.5, f: 0.64 },
  { nw: [45.4, -121.9], sw: [31.3, -72.2], ax: [0.963, 0.27], lean: 4, f: 0.42 },
];
// Outline of tower 1 seen from its end: distance from the foot of the west face, by height share.
const HV = [0, 0.15, 0.29, 0.48, 0.69, 1], EO = [60, 49.5, 40.8, 29.9, 26.8, 29.1], EI = [46.5, 34.2, 24.5, 16.4, 13.2, 11.9];
function curve(xs: number[], ys: number[], x: number): number {
  let i = 0; while (i < xs.length - 2 && x > xs[i + 1]) i++;
  const m = (k: number) => k <= 0 ? (ys[1] - ys[0]) / (xs[1] - xs[0]) : k >= xs.length - 1 ? (ys[k] - ys[k - 1]) / (xs[k] - xs[k - 1]) : (ys[k + 1] - ys[k - 1]) / (xs[k + 1] - xs[k - 1]);
  const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, a = t * t * t, b = t * t;
  return (2 * a - 3 * b + 1) * ys[i] + (a - 2 * b + t) * h * m(i) + (3 * b - 2 * a) * ys[i + 1] + (a - b) * h * m(i + 1);
}
const wo = (t: Tower, v: number) => -t.lean * v ** 1.5;
const wi = (t: Tower, v: number) => wo(t, v) + 13.3 + 3.2 * v;
const eo = (t: Tower, v: number) => { const s = 27 + 2.1 * v; return s + (curve(HV, EO, v) - s) * t.f; };
const ei = (t: Tower, v: number) => { const s = 14.6 - 2.7 * v; return s + (curve(HV, EI, v) - s) * t.f; };
/** Point in a tower: s 0 north .. 1 south, x metres east of the foot of the west face, height share v. */
const at = (t: Tower, s: number, x: number, v: number): V => { const b = mix2(t.nw, t.sw, s); return [b[0] + t.ax[0] * x, v * ROOF_Y, b[1] + t.ax[1] * x]; };

function tower(g: Geo, t: Tower, d: Lod) {
  const nv = d === 2 ? 16 : d === 1 ? 9 : 4, L = Math.hypot(t.sw[0] - t.nw[0], t.sw[1] - t.nw[1]), bays = Math.round(L / 3.2), fl = ROOF_Y / FLOOR;
  g.paint(0x5a7480, { rough: 0.1, metal: 0.8, pat: GLASS, a: 0.12, b: 0.09, glow: 0x7b898c, gk: 0.3 }).grid(1, nv, (u, v) => at(t, u, wo(t, v), v), (u, v) => [u * bays, v * fl]);
  g.paint(WHITE, { rough: 0.8, pat: BALCONY, a: 0.34, b: 0.07, gk: 0.42 }).grid(1, nv, (u, v) => at(t, u, eo(t, v), v), (u, v) => [u * 15, v * fl], true);
  for (const s of [0, 1]) {
    const south = s === 1, rec = south ? 1 - 2.6 / L : 2.6 / L, wash = { rough: 0.7, pat: PANEL, a: FLOOR / 25.5, b: FLOOR / 25.5, glow: 0xb9b4ff, gk: 0.17 };
    g.paint(WHITE, wash).grid(1, nv, (u, v) => at(t, s, wo(t, v) + (wi(t, v) - wo(t, v)) * u, v), (u, v) => [u * 15, v * ROOF_Y], !south);
    g.grid(d ? 2 : 1, nv, (u, v) => at(t, s, ei(t, v) + (eo(t, v) - ei(t, v)) * u, v), (u, v) => [u * 15, v * ROOF_Y], !south);
    // the glass slot between the two legs, set back; low down it opens into the atrium
    const cap = 0.1 + 0.2 * t.f;
    g.paint(0x4f7f88, { rough: 0.15, metal: 0.5, pat: GLASS, a: 0.1, b: 0.1, glow: 0x9fb0ae, gk: 0.55 }).grid(1, nv, (u, v) => at(t, rec, wi(t, v) + (ei(t, v) - wi(t, v)) * u, v), (u, v) => [u * Math.max(1, (ei(t, v) - wi(t, v)) / 3), v * fl], !south);
    if (!d) continue;
    g.paint(0xc9c3b6, { rough: 0.8 }).grid(1, nv, (u, v) => at(t, s + (rec - s) * u, wi(t, v), v), undefined, south).grid(1, nv, (u, v) => at(t, s + (rec - s) * u, ei(t, v), v), undefined, !south);
    g.paint(0x5d9490, { rough: 0.15, metal: 0.4, pat: GLASS, a: 0.12, b: 0.06, glow: 0xb8cfc9, gk: 0.9 }).grid(1, 6, (u, v) => at(t, south ? 1 - 0.4 / L : 0.4 / L, wi(t, v * cap) + (ei(t, v * cap) - wi(t, v * cap)) * u, v * cap), (u, v) => [u * Math.max(1, (ei(t, v * cap) - wi(t, v * cap)) / 3), v * cap * fl], !south);
    const y = cap * ROOF_Y, a = at(t, s, wi(t, cap) - 0.8, cap), b = at(t, s, ei(t, cap) + 1.5, cap), out: P2 = south ? [-t.ax[1], t.ax[0]] : [t.ax[1], -t.ax[0]];
    g.paint(0xeae6dc, { rough: 0.7, glow: 0xfff0d8, gk: 0.12 });
    const A: V = [a[0] + out[0] * 2.5, y, a[2] + out[1] * 2.5], C: V = [b[0] + out[0] * 2.5, y, b[2] + out[1] * 2.5], up = (p: V): V => [p[0], p[1] + 3, p[2]], q: P2[] = ccw([[a[0], a[2]], [b[0], b[2]], [C[0], C[2]], [A[0], A[2]]]);
    g.walls(q, y, up(a)[1]).flat(q, y + 3).flat(q, y, true);
  }
  // roof, set-back plant storey and the white V struts that carry the ship
  const c = (s: number, x: number): P2 => { const p = at(t, s, x, 1); return [p[0], p[2]]; }, W = wo(t, 1), E = eo(t, 1);
  g.paint(0x8f8b82, { rough: 0.9 }).flat([c(0, W), c(1, W), c(1, E), c(0, E)], ROOF_Y);
  g.paint(0x40585c, { rough: 0.2, metal: 0.5, pat: GLASS, a: 0.1, b: 0.08, glow: 0x5c6a6a, gk: 0.85 }).walls(ccw([c(0.06, W + 3), c(0.94, W + 3), c(0.94, E - 3), c(0.06, E - 3)]), ROOF_Y, ROOF_Y + 8, 3, 4);
  if (d) {
    g.paint(0xf0ece2, { rough: 0.5, glow: 0xd8d2ff, gk: 0.3 });
    for (const s of d === 2 ? [0.03, 0.5, 0.97] : [0.03, 0.97]) for (const k of [0.27, 0.73]) for (const e of [-4.2, 4.2]) {
      const x = W + (E - W) * k, foot = at(t, s, x, 1), top = at(t, s, x + e, 1); if (s === 0.5 && k < 0.5 === e > 0) continue;
      g.tube([foot, [top[0], ROOF_Y + 9, top[2]]], 0.55, 5);
    }
  }
  if (d === 2) {
    // planter boxes on the garden side, floor by floor, and the walls between rooms
    g.paint(0xd9d4c8, { rough: 0.85 });
    for (let k = 2; k < fl - 1; k++) { const y0 = (k * FLOOR - 0.1) / ROOF_Y, y1 = (k * FLOOR + 1) / ROOF_Y, x = eo(t, y0), o = 1.15;
      g.quad(at(t, 1, x + o, y0), at(t, 0, x + o, y0), at(t, 0, x + o, y1), at(t, 1, x + o, y1)).quad(at(t, 1, x + o, y1), at(t, 0, x + o, y1), at(t, 0, x - 0.6, y1), at(t, 1, x - 0.6, y1)).quad(at(t, 1, x - 0.6, y0), at(t, 0, x - 0.6, y0), at(t, 0, x + o, y0), at(t, 1, x + o, y0)); }
    for (let k = 0; k <= 15; k++) { const s = k / 15, w = 0.14 / L;
      g.grid(1, 12, (u, v) => at(t, s, eo(t, v) - 0.3 + 1.4 * u, v), undefined, false).grid(1, 12, (u, v) => at(t, s, eo(t, v) - 0.3 + 1.4 * u, v), undefined, true).grid(1, 12, (u, v) => at(t, s - w + 2 * w * u, eo(t, v) + 1.1, v), undefined, true); }
    // thin glass fins on the city side
    g.paint(0xb9c4c3, { rough: 0.3, metal: 0.5 });
    for (let k = 0; k <= bays; k++) { const s = k / bays;
      g.grid(1, 8, (u, v) => at(t, s, wo(t, v) - 0.42 * u, v), undefined, false).grid(1, 8, (u, v) => at(t, s, wo(t, v) - 0.42 * u, v), undefined, true); }
  }
  if (d) { // porte-cochere along Bayfront Avenue
    const q = ccw([c0(t, 0.08, -8), c0(t, 0.92, -8), c0(t, 0.92, 1), c0(t, 0.08, 1)]);
    g.paint(0xe9e5da, { rough: 0.6, glow: 0xffe2b0, gk: 0.3 }).walls(q, 6.4, 7.3).flat(q, 7.3).flat(q, 6.4, true);
    g.paint(0xbdb8ab, { rough: 0.5 }); for (let k = 0; k < 7; k++) { const p = c0(t, 0.12 + k * 0.1267, -6.6); g.tube([[p[0], 0, p[1]], [p[0], 6.4, p[1]]], 0.32, 8); }
    g.paint(0x33454a, { rough: 0.12, metal: 0.4, pat: GLASS, a: 0.06, b: 0.08, glow: 0x8c9290, gk: 1 }).grid(1, 1, (u, v) => at(t, u, wo(t, v * 0.034) - 0.5, v * 0.034), (u, v) => [u * 14, v * 1.4]);
  }
}
const c0 = (t: Tower, s: number, x: number): P2 => { const p = at(t, s, x, 0); return [p[0], p[2]]; };

// ------------------------------------------------------------------ SkyPark
const spine = new THREE.CatmullRomCurve3([[67, -180], [63.8, -150], [57.4, -118.5], [43.3, -68.8], [23.1, -27.7], [-2.8, 27.2], [-29.6, 74.8], [-63.1, 122.6], [-69, 130.5]].map((p) => new THREE.Vector3(p[0], 0, p[1])));
const LEN = spine.getLength();
const half = (m: number) => 19.3 * Math.max(0, 1 - Math.max(0, 1 - m / 62) ** 2.2) ** 0.6 * (1 - 0.14 * smooth(LEN - 7, LEN, m));
const deep = (m: number) => 2 + 7.6 * smooth(0, 78, m);
/** Point m metres from the bow, x metres to the east side, height y. */
function deck(m: number, x: number, y: number): V { const u = Math.max(0, Math.min(1, m / LEN)), p = spine.getPointAt(u), t = spine.getTangentAt(u); return [p.x + t.z * x, y, p.z - t.x * x]; }
const yaw = (m: number) => { const t = spine.getTangentAt(Math.min(1, m / LEN)); return Math.atan2(t.x, t.z); };

function skypark(g: Geo, d: Lod) {
  const ns = d === 2 ? 56 : d === 1 ? 26 : 9, na = d === 2 ? 14 : d === 1 ? 8 : 4;
  const M = (u: number) => LEN * (d ? u ** 1.25 : u ** 1.15);       // stations crowd together at the bow
  const hull = (u: number, v: number): V => { const m = M(u), a = Math.PI * v, c = Math.cos(a), h = half(m); return deck(m, Math.sign(c) * Math.abs(c) ** 0.7 * h, DECK - deep(m) * Math.sin(a) ** 0.85); };
  g.paint(0xacb0b2, { rough: 0.4, metal: 0.5, pat: DIAMOND, a: 2.6 / 25.5, glow: 0xa9a6ff, gk: 0.2 }).grid(ns, na, hull, (u, v) => [M(u), v * 46], false);
  // stern plate
  const e: V[] = []; for (let i = 0; i <= na; i++) e.push(hull(1, i / na)); for (let i = 1; i < na; i++) g.tri(e[0], e[i + 1], e[i]);
  // deck, white rim and glass parapet
  const edge = (k: number, y: number) => (u: number, side: number): V => { const m = M(u); return deck(m, side * Math.max(0, half(m) + k), y); };
  const rim0 = edge(0, DECK - 0.5), rim1 = edge(0.35, DECK + 0.55), rim2 = edge(-0.5, DECK + 0.55);
  g.paint(0x8d7b62, { rough: 0.9 }).grid(ns, 1, (u, v) => edge(-0.4, DECK + 0.1)(u, 2 * v - 1), (u, v) => [M(u), v * 38]);
  g.paint(0xe6e2d8, { rough: 0.5, glow: 0xfff3da, gk: 0.55 });
  for (const s of [1, -1]) { g.grid(ns, 1, (u, v) => (v ? rim1 : rim0)(u, s), undefined, s > 0); if (d) g.grid(ns, 1, (u, v) => (v ? rim2 : rim1)(u, s), undefined, s > 0); }
  if (!d) { g.paint(0x3c5a2c, { rough: 0.9, pat: LEAF }); for (const m of [120, 250]) g.blob(...deck(m, 4, DECK + 2.5), 11, 5, 5, m); g.paint(0xd9dadb, { rough: 0.6 }); for (const m of [84, 303]) { const p = deck(m, 2, DECK); g.box(p[0], p[1], p[2], 13, 8.5, 21, yaw(m)); } return; }
  g.paint(0xa9c2c4, { rough: 0.1, metal: 0.5 }); for (const s of [1, -1]) g.grid(ns, 1, (u, v) => edge(-0.3, DECK + 0.5 + 1.2 * v)(u, s), undefined, s > 0).grid(ns, 1, (u, v) => edge(-0.34, DECK + 0.5 + 1.2 * v)(u, s), undefined, s < 0);
  // the pool along the city edge
  const pool = (m0: number, m1: number, x0: number, x1: number, y: number, n = 12) => g.grid(n, 1, (u, v) => { const m = m0 + (m1 - m0) * u; return deck(m, -half(m) + x0 + (x1 - x0) * v, y); }, (u, v) => [u * (m1 - m0), v * (x1 - x0)]);
  g.paint(0xe4e0d4, { rough: 0.6 }); pool(118, 270, 0.6, 13, DECK + 0.45);
  g.paint(0x2fa3b8, { rough: 0.06, metal: 0.1, pat: WATER, glow: 0x35c8e8, gk: 0.3 }); for (const [a, b] of [[120, 168], [170, 218], [220, 268]]) pool(a, b, 0.9, 8.6, DECK + 0.95);
  // lift cores, restaurants, sun decks
  const put = (m: number, x: number, w: number, h: number, l: number, y = 0) => { const p = deck(m, x, DECK + y); g.box(p[0], p[1], p[2], w, h, l, yaw(m), y > 0); };
  g.paint(0xdcdedd, { rough: 0.55, metal: 0.1, pat: PANEL, a: 2.4 / 25.5, b: 1.5 / 25.5, glow: 0xfff0dc, gk: 0.22 }); put(84, 2, 13, 8.8, 21); put(305, 2, 13, 8.8, 21); put(66, 1, 9, 4.2, 10);
  g.paint(0x3a4b50, { rough: 0.15, metal: 0.4, pat: GLASS, a: 0.1, b: 0.1, glow: 0xb0a898, gk: 1 }); for (const m of [160, 183, 206]) put(m, 9, 8, 3.6, 19);
  g.paint(0xf1eee6, { rough: 0.6, glow: 0xffe6c0, gk: 0.25 }); for (const m of [160, 183, 206]) put(m, 8.6, 13, 0.5, 21.5, 3.6);
  g.paint(0xa8322a, { rough: 0.8, glow: 0xff7a4a, gk: 0.2 }); const R = rng(57);
  for (let i = 0; i < (d === 2 ? 14 : 6); i++) { const p = deck(34 + R() * 26, -9 + R() * 18, DECK + 2.6); g.lathe(p[0], p[2], [[1.9, p[1]], [0.05, p[1] + 0.8]], 6); }
  // palms and rain trees
  const n = d === 2 ? 62 : 22;
  for (let i = 0; i < n; i++) {
    const m = i % 2 ? 98 + R() * 54 : 214 + R() * 84, x = i % 5 === 0 ? -5 + R() * 5 : 1 + R() * 15.5, p = deck(m, x, DECK), h = 3.6 + R() * 4.2;
    g.paint(0x6d5a45, { rough: 0.95 }).tube([p, [p[0] + R() - 0.5, p[1] + h, p[2] + R() - 0.5]], 0.17, 3);
    g.paint([0x47702f, 0x3b6129, 0x587f35][i % 3], { rough: 0.9, pat: LEAF, glow: 0x9fd060, gk: 0.05 });
    if (d === 2 && i % 3 === 0) for (let k = 0; k < 8; k++) { const a = k * 0.785 + i, c = Math.cos(a), s = Math.sin(a), T: V = [p[0], p[1] + h, p[2]], q: V = [p[0] + c * 1.7, p[1] + h + 0.75, p[2] + s * 1.7], z: V = [p[0] + c * 3.1, p[1] + h - 0.7, p[2] + s * 3.1], o: V = [-s * 0.42, 0, c * 0.42];
      const l: V = [q[0] + o[0], q[1], q[2] + o[2]], r: V = [q[0] - o[0], q[1], q[2] - o[2]]; g.tri(T, l, r).tri(T, r, l).tri(l, z, r).tri(r, z, l); }
    else g.blob(p[0], p[1] + h, p[2], 1.9 + R() * 1.6, 1.5 + R(), d === 2 ? 7 : 5, i);
  }
  g.paint(0x4c7030, { rough: 0.9, pat: LEAF, a: 0.5 }); for (const [a, b] of [[96, 150], [214, 292]]) g.grid(8, 1, (u, v) => { const m = a + (b - a) * u; return deck(m, half(m) - 0.7 - 4.5 * v, DECK + 1.5 - 0.6 * v); }, (u, v) => [u * 50, v * 4]);
}

// ------------------------------------------------------------------ podium: expo, casino, theatres, shopping arcade
const EXPO: P2[] = [[-191.5, 18.2], [-225.4, 68.4], [-264.1, 118], [-303, 161.6], [-343, 200.9], [-294.1, 238.1], [-276.2, 249], [-248.7, 260.2], [-189.7, 194], [-154.9, 145.2], [-134.5, 118.8], [-130.8, 111.8], [-143.6, 90.5]];
const CASINO: P2[] = [[-117.4, 63.2], [-172.9, -26.2], [-133.5, -104.9], [-120.9, -134.7], [-24.9, -57.3], [-39.3, -28.2], [-57.4, 2.9], [-96.6, 57], [-111.5, 71.8]];
const THEATRE: P2[] = [[-1, -232], [-18.5, -238.4], [-38.7, -240.3], [-51.3, -238.8], [-63, -234.1], [-80.4, -223.2], [-87, -216.3], [-97.1, -201.7], [-110.8, -172.5], [-115.1, -154.3], [-18.2, -74.5], [4.2, -129.5], [12.7, -192.2], [12.8, -215.3]];
// Every roof is a fan of overlapping curved shells. Each row: south-west end line and north-east end line of the fan, with the peak between them.
interface Fan { a: P2[]; m: P2[]; b: P2[]; n: number; lo: number; hi: number }
const FANS: Fan[] = [
  { a: [[-317, 224], [-296, 236], [-258, 255], [-246, 257]], m: [[-262, 168], [-236, 190], [-212, 204], [-196, 203]], b: [[-213, 30], [-186, 68], [-160, 102], [-136, 116]], n: 17, lo: 27, hi: 38 },
  { a: [[-149, 12], [-138, 26], [-127, 39], [-115, 30]], m: [[-126, -24], [-108, -6], [-92, 9], [-75, 9]], b: [[-120, -128], [-92, -104], [-54, -76], [-29, -64]], n: 14, lo: 27, hi: 36 },
  { a: [[-88, -136], [-70, -122], [-52, -109], [-36, -108]], m: [[-74, -163], [-52, -152], [-30, -143], [-11, -146]], b: [[-71, -232], [-48, -229], [-22, -227], [-4, -226]], n: 13, lo: 27, hi: 35 },
];
function fan(g: Geo, f: Fan, d: Lod) {
  const n = d === 2 ? f.n : d === 1 ? Math.ceil(f.n / 2) : 3, seg = d === 2 ? 6 : d === 1 ? 4 : 2;
  const P = (t: number, s: number): P2 => { const k = t * 2; return k < 1 ? mix2(along(f.a, s), along(f.m, s), k) : mix2(along(f.m, s), along(f.b, s), k - 1); };
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, up = (t0 + t1) / 2 < 0.5, h = (t: number) => f.lo + (f.hi - f.lo) * Math.sin(Math.PI * t) ** 0.8, y = Math.max(h(t0), h(t1)), low = y - (d === 2 ? 1.5 : 2.6);
    const arch = (s: number) => 3.2 * Math.sin(Math.PI * Math.min(1, s * 1.15)) - 1.6 * (1 - s);
    // white shell, tipped towards the ends, with a dark clerestory under its high edge
    g.paint(0xe9e8e3, { rough: 0.55, glow: 0xfff2dc, gk: 0.05 }).grid(seg, 1, (u, v) => { const p = P(t0 + (t1 - t0) * v, u); return [p[0], (up === (v === 1) ? y : low) + arch(u), p[1]]; }, undefined, true);
    const te = up ? t1 : t0, drop = d === 2 ? 2.6 : 4.5;
    g.paint(0x3f474b, { rough: 0.5, metal: 0.2, glow: 0xffd9a0, gk: 0.12 }).grid(seg, 1, (u, v) => { const p = P(te, u); return [p[0], y + arch(u) - drop * (1 - v), p[1]]; }, undefined, up);
    for (const s of [0, 1]) { const a = P(t0, s), b = P(t1, s), ya = (up ? low : y) + arch(s), yb = (up ? y : low) + arch(s), A: V = [a[0], 22, a[1]], C: V = [b[0], 22, b[1]], A1: V = [a[0], ya, a[1]], C1: V = [b[0], yb, b[1]]; g.paint(0x6a7276, { rough: 0.6, pat: STRIPE, a: 1.2 / 25.5, b: 0.3, glow: 0xb9bcb9 }); if (s === 0) g.quad(C, A, A1, C1, 0, 22, 8, y); else g.quad(A, C, C1, A1, 0, 22, 8, y); }
  }
}
function block(g: Geo, ring: P2[], d: Lod) {
  const r = ccw(ring);
  g.paint(0x46595c, { rough: 0.12, metal: 0.3, pat: GLASS, a: 0.1, b: 0.05, glow: 0xa8aca6, gk: 0.96 }).walls(r, 0, 7, 3, 3.5);
  g.paint(0xe2ded3, { rough: 0.75, pat: PANEL, a: 6 / 25.5, b: 2.4 / 25.5, glow: 0xffe9cc, gk: 0.05 }).walls(r, 12.5, 24.5);
  g.paint(0x4a5a5c, { rough: 0.3, metal: 0.3, pat: GLASS, a: 0.3, b: 0.22, glow: 0xdad6ca, gk: 0.7 }).walls(d ? inset(r, 1.6) : r, 7, 12.5, 5, 2.75);
  g.paint(0xe2ded3, { rough: 0.8 }).flat(r, 24.5);
  if (!d) return;
  g.paint(0xefece3, { rough: 0.7, glow: 0xffe6c0, gk: 0.12 }); const o = inset(r, -1.2);
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L, n = Math.round(L / (d === 2 ? 6 : 14)); for (let k = 0; k < n; k++) { const c = mix2(p, q, (k + 0.5) / n); g.box(c[0] + nx * 0.5, 12.6, c[1] + nz * 0.5, 1, 11.6, 0.35, Math.atan2(-nz, nx)); } }
  g.walls(o, 24.2, 25.3).flat(o, 25.3).flat(o, 24.2, true).walls(o, 6.6, 7.5).flat(o, 6.6, true).flat(o, 7.5).flat(r, 12.5, true);
  if (d === 2) { g.paint(0x4a7030, { rough: 0.9, pat: LEAF, a: 0.6 }); const q = inset(r, 0.6), b = inset(r, 2.2); for (let i = 0; i < q.length; i++) { const j = (i + 1) % q.length; g.quad([b[i][0], 26, b[i][1]], [b[j][0], 26, b[j][1]], [q[j][0], 26.4, q[j][1]], [q[i][0], 26.4, q[i][1]]).quad([q[j][0], 25.2, q[j][1]], [q[i][0], 25.2, q[i][1]], [q[i][0], 26.4, q[i][1]], [q[j][0], 26.4, q[j][1]]); } }
}
// The arcade: water side line, inner line. Its glass vault leans on the blocks and comes down towards the promenade.
const ARC_O: P2[] = [[-370.9, 171.1], [-337.6, 144.9], [-286.5, 85.5], [-233, 6.5], [-191, -69], [-155, -132.9], [-141.4, -164.3], [-128.1, -207.7], [-107.9, -237.8], [-79.8, -259.9], [-57.6, -268.4]];
const ARC_I: P2[] = [[-343, 200.9], [-309, 168], [-261, 114], [-197, 27], [-172.9, -26.2], [-133.5, -104.9], [-117, -155], [-105, -186], [-87, -216.3], [-66, -232], [-51.3, -238.8]];
function arcade(g: Geo, d: Lod) {
  const n = ARC_O.length - 1, per = d === 2 ? 5 : d === 1 ? 2 : 1, nu = n * per, nv = d === 2 ? 8 : d === 1 ? 5 : 2;
  const line = (L: P2[], u: number): P2 => { const k = Math.min(n - 1e-6, u * n), i = Math.floor(k); return mix2(L[i], L[i + 1], k - i); };
  const T = (u: number, v: number, k = 0): V => { const o = line(ARC_O, u), i = line(ARC_I, u), p = mix2(o, i, v); return [p[0], 5.2 + k + 13 * Math.sin((v * Math.PI) / 2) ** 0.9, p[1]]; };
  const m = nu * (d === 2 ? 3 : 6);
  g.paint(0x7f9da0, { rough: 0.12, metal: 0.55, pat: LATTICE, a: 0.07, glow: 0xe8ebe8, gk: 0.3 }).grid(nu, nv, T, (u, v) => [u * m, v * 7], true);
  g.paint(0x3c4c4e, { rough: 0.12, metal: 0.4, pat: GLASS, a: 0.1, b: 0.05, glow: 0xc8c8c0, gk: 0.97 }).grid(nu, 1, (u, v) => { const o = line(ARC_O, u); return [o[0], 5.2 * v, o[1]]; }, (u, v) => [u * 180, v], true);
  // arched glass ends
  for (const u of [0, 1]) for (let i = 0; i < nv; i++) { const a = T(u, i / nv), b = T(u, (i + 1) / nv), A: V = [a[0], 0, a[2]], C: V = [b[0], 0, b[2]]; if (u) g.quad(A, C, b, a, i * 0.8, 0, i * 0.8 + 0.8, 3); else g.quad(C, A, a, b, i * 0.8, 0, i * 0.8 + 0.8, 3); }
  if (!d) return;
  g.paint(0xf2f0ea, { rough: 0.5, glow: 0xffe4bc, gk: 0.2 });
  const ribs = d === 2 ? 58 : 20; for (let k = 0; k <= ribs; k++) { const u = k / ribs, q: V[] = []; for (let j = 0; j <= nv; j++) q.push(T(u, j / nv, 0.2)); const o = line(ARC_O, u), i = line(ARC_I, u), e = mix2(o, i, -0.24); g.tube([[e[0], 6.2, e[1]], ...q], 0.17, d === 2 ? 4 : 3); }
  // white slatted sunshade over the promenade
  const slats = d === 2 ? 5 : 2; for (let s = 0; s < slats; s++) g.grid(nu, 1, (u, v) => { const p = mix2(line(ARC_O, u), line(ARC_I, u), -0.03 - 0.21 * ((s + v * 0.55) / slats)); return [p[0], 6.45 + 0.1 * s, p[1]]; }).grid(nu, 1, (u, v) => { const p = mix2(line(ARC_O, u), line(ARC_I, u), -0.03 - 0.21 * ((s + v * 0.55) / slats)); return [p[0], 6.4 + 0.1 * s, p[1]]; }, undefined, true);
  // masts and stays at the entrances between the blocks
  for (const u of [0.02, 0.27, 0.32, 0.36, 0.44, 0.52, 0.58, 0.86, 0.97]) { const o = line(ARC_O, u), i = line(ARC_I, u), b = mix2(o, i, -0.05), top: V = [b[0] - (i[0] - o[0]) * 0.18, 31, b[1] - (i[1] - o[1]) * 0.18];
    g.tube([[b[0], 0, b[1]], top], (t) => 0.42 - 0.27 * t, 5); if (d === 2) for (const e of [-0.02, 0, 0.02]) { const p = T(Math.max(0, Math.min(1, u + e)), 0.85); g.tube([top, p], 0.05, 3); } }
}
const LINKS: [P2[], number][] = [[[[-13.6, 22.5], [-23.5, 47.7], [-38.9, 68.4], [-1.2, 94.4], [32.3, 43.6]], 24], [[[31.3, -72.2], [12.3, -32.4], [44.6, -17.6], [61.2, -63.8]], 17]];
function podium(g: Geo, d: Lod) {
  block(g, EXPO, d); block(g, CASINO, d); block(g, THEATRE, d); FANS.forEach((f) => fan(g, f, d)); arcade(g, d);
  // low roofs over the two cross streets of the mall and the north hall
  const low = (r: P2[], h: number) => { const q = ccw(r); g.paint(0x4d6163, { rough: 0.15, metal: 0.4, pat: GLASS, a: 0.12, b: 0.06, glow: 0xc8ccc6, gk: 0.96 }).walls(q, 0, h - 1, 3, 4); g.paint(0xe9e6dd, { rough: 0.7, glow: 0xffe4bc, gk: 0.12 }); const o = d ? inset(q, -1.5) : q; g.walls(o, h - 1, h).flat(o, h); if (d) g.flat(o, h - 1, true); };
  low([[-197, 27], [-172.9, -26.2], [-117.4, 63.2], [-143.6, 90.5], [-191.5, 18.2]], 15); low([[-133.5, -104.9], [-120.9, -134.7], [-115.1, -154.3], [-18.2, -74.5], [-15.8, -63.6], [-24.9, -57.3]], 15);
  low([[-57.6, -268.4], [-52.2, -285], [-22, -281.9], [-21.2, -275.1], [15, -263.8], [7.3, -235.4], [-1, -232], [-51.3, -238.8]], 13);
  for (const [r, h] of LINKS) { const q = ccw(r); g.paint(0x5f9490, { rough: 0.15, metal: 0.45, pat: GLASS, a: 0.1, b: 0.06, glow: 0xb8cfc9, gk: 0.9 }).walls(q, 0, h, 3, 3.4, inset(q, 2)); g.paint(0xcfd2cc, { rough: 0.5 }).flat(inset(q, 2), h); }
}

function make(d: Lod): THREE.Object3D { const g = new Geo(); TOWERS.forEach((t) => tower(g, t, d)); skypark(g, d); podium(g, d); return g.mesh(); }
export const mbs: LandmarkDef = {
  id: 'mbs', name: 'Marina Bay Sands', x: 945, z: 1035, radius: 420,
  replaces: [116801004, 172307472, 172307471, 116800998, 827847308, 827847309, 2298319, 12633419, 172014438, 172014440, 172014442, 395907258, 679034073, 679034074, 1056849313, 1056849314, 1056849315, ...Array.from({ length: 44 }, (_, i) => 827847264 + i)],
  build: (q: Quality) => make(q.tier === 'low' ? 1 : 2), far: () => make(0),
};

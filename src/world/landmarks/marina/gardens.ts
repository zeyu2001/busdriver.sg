// Gardens by the Bay: the Supertrees with their skyway, and the two cooled conservatories.
import type { LandmarkDef, Quality } from '../../../core/types';
import { GLASS, Geo, LATTICE, LEAF, PLAIN, ccw, mix3, smooth, type Lod, type P2, type V } from './kit';

const lod = (q: Quality): Lod => (q.tier === 'low' ? 1 : 2), TAU = Math.PI * 2;
const GX = 1328, GZ = 1223;
// x, z, height, 0 grove / 1 golden / 2 silver
const TREES: number[][] = [[1328, 1223, 50, 0], [1354, 1180, 42, 0], [1306, 1262, 42, 0], [1290, 1184, 37, 0], [1371, 1216, 37, 0], [1389, 1195, 34, 0], [1318, 1169, 32, 0], [1276, 1217, 32, 0], [1382, 1244, 30, 0], [1350, 1254, 28, 0], [1298, 1293, 25, 0], [1380, 1162, 25, 0], [1284, 951, 26, 1], [1261, 956, 26, 1], [1288, 974, 30, 1], [1427, 1321, 34, 2], [1441, 1335, 28, 2], [1418, 1340, 30, 2]];
const RODS = [0x7a3f5e, 0xa57a36, 0xa3a9ad], NIGHT = [[0xb03cff, 0x5a4bff], [0xff9a2e, 0xffc860], [0x4fb8ff, 0x8fe0ff]];
const WALK: P2[] = [[-24.5, 45], [-28, 41.9], [-28.6, 36.1], [-30.5, 31.3], [-36.2, 22.2], [-39.4, 13.3], [-40.5, 1], [-40.1, -5], [-37.4, -14.5], [-32.6, -24.9], [-24.2, -36.4], [-17.9, -42.2], [-11.6, -45.8], [-4, -48.3], [2.5, -49.2], [14.9, -46.5], [19.7, -46.3], [23.3, -48.4]];

function supertree(g: Geo, T: number[], d: Lod) {
  const x = T[0] - GX, z = T[1] - GZ, H = T[2], R = H * 0.39, kind = T[3], [n0, n1] = NIGHT[kind], hy = 0.66;
  // radius of the steel skin: a slightly waisted trunk that opens like a trumpet
  const rad = (t: number) => H * (0.082 - 0.032 * smooth(0, 0.45, t)) + (t > hy ? R * 0.94 * ((t - hy) / (1 - hy)) ** 1.75 : 0), P = (a: number, t: number, k = 0): V => [x + Math.cos(a) * (rad(t) + k), t * H, z + Math.sin(a) * (rad(t) + k)];
  const m = d === 2 ? 14 : d === 1 ? 9 : 5;
  g.paint(0x3f5f35, { rough: 0.95, pat: LEAF, a: 0.85, glow: n1, gk: 0.13 }).lathe(x, z, d ? [[rad(0) * 0.93, 0], [rad(0.2) * 0.93, H * 0.2], [rad(0.45) * 0.93, H * 0.45], [rad(0.68) * 0.93, H * 0.68], [rad(0.76) * 0.7, H * 0.76]] : [[rad(0), 0], [rad(0.7), H * 0.7]], m, [m * 1.4, 1]);
  const ribs = d === 2 ? 14 : d === 1 ? 10 : 6, col = RODS[kind], steel = { rough: 0.5, metal: 0.25, pat: PLAIN, a: 0.5, glow: n0 }, sg = d === 2 ? 4 : d === 1 ? 3 : 1;
  if (!d) { g.paint([0x9d8796, 0xb09a72, 0xa9afb3][kind], { ...steel, gk: 0.2 });   // an open mesh of rods seen from afar is half sky
    for (const f of [false, true]) g.grid(8, 2, (u, v) => P(-u * TAU, 0.69 + 0.31 * v), undefined, f, true); return; }
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * TAU, h = (TAU / ribs) * 0.26, q: V[] = [P(a, 0, 0.12), P(a, 0.4, 0.12)]; for (let k = 0; k <= sg; k++) q.push(P(a, hy + 0.02 + ((0.86 - hy - 0.02) * k) / sg, 0.12));
    g.paint(col, { ...steel, gk: 0.34 }).tube(q, d === 2 ? 0.16 : 0.2, 3);
    for (const s of [-1, 1]) { const e = P(a + s * h, 1), c = P(a + s * h * 0.55, 0.93); g.tube([P(a, 0.86, 0.12), c, e], 0.12, 3); if (d === 2) g.tube([P(a, 0.78, 0.1), P(a + s * h * 1.95, 0.9), P(a + s * h * 1.3, 1)], 0.085, 3); }
  }
  g.paint(col, { ...steel, gk: 0.42 }); for (const t of d === 2 ? [0.8, 0.88, 1] : [0.88, 1]) { const q: V[] = [], c = ribs * (d === 2 && t > 0.85 ? 2 : 1); for (let i = 0; i < c; i++) q.push(P((i / c) * TAU, t)); g.tube(q, t === 1 ? 0.17 : 0.1, 3, true); }
  if (H === 50) { // the tallest one carries a lookout
    g.paint(0xcfd2d0, { rough: 0.5, metal: 0.2, glow: 0xffd9a0, gk: 0.3 }).lathe(x, z, [[3, H * 0.82], [9, H * 0.9], [9.4, H * 0.915], [0.1, H * 0.916]], 20); g.paint(0x506468, { rough: 0.15, metal: 0.4, pat: GLASS, a: 0.1, b: 0.08, glow: 0xd0cfc6, gk: 0.95 }).lathe(x, z, [[6.4, H * 0.916], [6.4, H * 0.99]], 20, [14, 0.27]); g.paint(0xdedfdc, { rough: 0.5 }).lathe(x, z, [[8.4, H * 0.99], [8.4, H], [0.1, H * 1.015]], 20);
  }
}
function supertrees(d: Lod) {
  const g = new Geo(); for (const t of TREES) supertree(g, t, t[3] && d === 2 ? 1 : d);   // the outlying ones stand far from any road
  // the skyway: a narrow yellow truss deck slung from the canopies 22 m up
  const n = d === 2 ? 60 : d === 1 ? 28 : 12, L = WALK.length - 1, at = (u: number): P2 => { const k = Math.min(L - 1e-6, u * L), i = Math.floor(k), t = k - i, p = WALK[Math.max(0, i - 1)], a = WALK[i], b = WALK[i + 1], c = WALK[Math.min(L, i + 2)], f = (e: 0 | 1) => 0.5 * (2 * a[e] + (b[e] - p[e]) * t + (2 * p[e] - 5 * a[e] + 4 * b[e] - c[e]) * t * t + (3 * a[e] - p[e] - 3 * b[e] + c[e]) * t * t * t); return [f(0), f(1)]; };
  const E = (u: number, s: number, y: number): V => { const a = at(Math.max(0, u - 0.004)), b = at(Math.min(1, u + 0.004)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, p = at(u); return [p[0] - ((b[1] - a[1]) / l) * s, 22 + y, p[1] + ((b[0] - a[0]) / l) * s]; };
  const gold = { rough: 0.5, metal: 0.2, glow: 0xffc14a, gk: 0.34 };
  g.paint(0x7a7266, { rough: 0.9 }).grid(n, 1, (u, v) => E(u, 1.1 - 2.2 * v, 0), undefined, false).paint(0xcf9f35, gold).grid(n, 1, (u, v) => E(u, 1.1 - 2.2 * v, -0.45), undefined, true);
  for (const s of [-1.1, 1.1]) g.grid(n, 1, (u, v) => E(u, s, -0.45 + 0.5 * v), undefined, s < 0).grid(n, 1, (u, v) => E(u, s, -0.45 + 0.5 * v), undefined, s > 0);
  if (d) {
    for (const s of [-1.1, 1.1]) { const q: V[] = []; for (let i = 0; i <= n; i++) q.push(E(i / n, s, 1.2)); g.paint(0xcf9f35, gold).tube(q, 0.06, 3); if (d === 2) for (let i = 0; i <= n; i++) g.tube([E(i / n, s, 0), E(i / n, s, 1.2)], 0.035, 3); }
    g.paint(0xc9ccce, { rough: 0.4, metal: 0.5 }); const hang = d === 2 ? 26 : 12; for (let i = 0; i <= hang; i++) { const p = E(i / hang, i % 2 ? 1.1 : -1.1, 0.1); let b = TREES[1], bd = 1e9; for (const t of TREES) { const e = Math.hypot(t[0] - GX - p[0], t[1] - GZ - p[2]); if (t[2] > 36 && e < bd) { bd = e; b = t; } } const X = b[0] - GX, Z = b[1] - GZ, l = Math.hypot(p[0] - X, p[2] - Z), k = Math.min(1, (b[2] * 0.3) / l); g.tube([p, [X + (p[0] - X) * k, b[2] * 0.95, Z + (p[2] - Z) * k]], 0.05, 3); }
    g.paint(0xb9bcbb, { rough: 0.6 }); for (const u of [0, 1]) { const p = E(u, 0, 0); g.tube([[p[0], 0, p[2]], [p[0], 21.6, p[2]]], 1.1, 10); }
  }
  return g.mesh();
}

// ------------------------------------------------------------------ conservatories
interface Shell { north: P2[]; south: P2[]; h: number; peak: number; ribs: number }
const SHELLS: Shell[] = [
  { h: 38, peak: 0.47, ribs: 14, north: [[1331.2, 903.3], [1332.7, 894.2], [1347.6, 888.9], [1370.5, 885.7], [1392.8, 886.4], [1415.9, 891.1], [1447.7, 904.9], [1463.1, 916.3], [1476.7, 929.2], [1492.9, 951.2]], south: [[1331.2, 903.3], [1333.8, 915.3], [1348, 941], [1363.9, 968.1], [1383.9, 984], [1402.7, 988.4], [1430.1, 987.2], [1455.7, 980.4], [1471.7, 972.5], [1490.1, 960.6]] },
  { h: 58, peak: 0.66, ribs: 12, north: [[1510.9, 987.4], [1515.2, 973.4], [1525.5, 965.7], [1540.2, 963.9], [1555.7, 965.7], [1572.7, 970.6], [1588.1, 979.4], [1597, 987.7], [1604.7, 997.2], [1611.5, 1012.2], [1613.6, 1032.2]], south: [[1510.9, 987.4], [1511.5, 999.6], [1515.4, 1018.6], [1523.8, 1035.5], [1541.7, 1050.3], [1563.2, 1053.8], [1580, 1053.4], [1603.2, 1051.5], [1610.7, 1047.5], [1613.4, 1043.1]] },
];
const DX = 1472, DZ = 970;
function domes(d: Lod) {
  const g = new Geo(), run = (L: P2[]) => { const c = [0]; for (let i = 1; i < L.length; i++) c.push(c[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); return (t: number): P2 => { const s = t * c[c.length - 1]; let i = 0; while (i < L.length - 2 && s > c[i + 1]) i++; const k = (s - c[i]) / (c[i + 1] - c[i]); return [L[i][0] + (L[i + 1][0] - L[i][0]) * k - DX, L[i][1] + (L[i + 1][1] - L[i][1]) * k - DZ]; }; };
  for (const s of SHELLS) {
    const N = run(s.north), S = run(s.south), ht = (t: number) => { const e = Math.log(0.5) / Math.log(s.peak); return 3 + (s.h - 3) * Math.sin(Math.PI * t ** e) ** 0.72; };
    const P = (t: number, v: number, k = 0): V => { const a = N(t), b = S(t), q = Math.PI * v, c = 0.5 - 0.5 * Math.cos(q), h = ht(t) + k; const o = k * -Math.cos(q), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [a[0] + (b[0] - a[0]) * c + ((b[0] - a[0]) / l) * o, h * Math.sin(q) ** 0.82, a[1] + (b[1] - a[1]) * c + ((b[1] - a[1]) / l) * o]; };
    const nu = d === 2 ? 44 : d === 1 ? 22 : 8, nv = d === 2 ? 20 : d === 1 ? 10 : 5;
    // paint is set corner by corner, so the glass greens towards the planting at its foot
    g.grid(nu, nv, (u, v) => P(u, v), (u, v) => { const y = Math.sin(Math.PI * v), k = smooth(0.15, 0.85, y), c = mix3([0x4c, 0x70, 0x56], [0x86, 0xa4, 0xab], k); g.paint((Math.round(c[0]) << 16) | (Math.round(c[1]) << 8) | Math.round(c[2]), { rough: 0.1, metal: 0.5, pat: LATTICE, a: 0.05, b: 0.04, glow: 0xc9d0cf, gk: 0.2 - 0.12 * k }); return [u * 60, v * 36]; }, true);
    // white arches standing clear of the glass, fanned out along its length
    g.paint(0xeceeed, { rough: 0.45, metal: 0.1, glow: 0xdfeaff, gk: 0.2 }); const ribs = d ? s.ribs : 5, m = d === 2 ? 18 : d === 1 ? 10 : 6;
    for (let i = 0; i < ribs; i++) { const t = 0.04 + (0.92 * i) / (ribs - 1), q: V[] = []; for (let j = 0; j <= m; j++) q.push(P(t, j / m, 1.9)); g.tube(q, d ? 0.62 : 1, d === 2 ? 6 : 4); if (d === 2) for (let j = 2; j < m - 1; j += 3) g.tube([P(t, j / m, 1.9), P(t, j / m, 0)], 0.14, 3); }
    const ring = ccw([...Array.from({ length: 45 }, (_, i) => N(i / 44)), ...Array.from({ length: 43 }, (_, i) => S(1 - (i + 1) / 44))]); g.paint(0xb9b5a9, { rough: 0.85 }).walls(ring, -2, 0.7);
  }
  if (d) { // low planted link and entrance hall between the two
    const r = ccw([[1486, 960], [1512, 975], [1514, 1010], [1530, 1040], [1500, 1036], [1478, 998], [1458, 984]].map(([x, z]): P2 => [x - DX, z - DZ])); g.paint(0x51666a, { rough: 0.15, metal: 0.4, pat: GLASS, a: 0.1, b: 0.06, glow: 0xb9bdba, gk: 0.9 }).walls(r, 0, 5, 3, 5); g.paint(0xd9d7ce, { rough: 0.7, glow: 0xffe6c0, gk: 0.1 }).walls(r, 5, 6.4); g.paint(0x5a7f42, { rough: 0.95, pat: LEAF, a: 0.3 }).flat(r, 6.4);
  }
  return g.mesh();
}
export const gardens: LandmarkDef[] = [
  { id: 'supertrees', name: 'Supertree Grove', x: GX, z: GZ, radius: 290, replaces: [172288947, 172288948, 172288950, 172288952, 172288953, 172288955, 172288956, 172288958, 172288975, ...Array.from({ length: 16 }, (_, i) => 572839866 + i), 681693634, 681693635, 681693636, 681693637, ...Array.from({ length: 28 }, (_, i) => 681695775 + i).filter((i) => i !== 681695781 && i !== 681695791), 681695804, 681695806, 681695808, 681695810, 591619300, 591619301, 591619302, 687928356], build: (q) => supertrees(lod(q)), far: () => supertrees(0) },
  { id: 'domes', name: 'Flower Dome and Cloud Forest', x: DX, z: DZ, radius: 160, replaces: [171142595, 171142597], build: (q) => domes(lod(q)), far: () => domes(0) },
];

// Office towers at Marina Boulevard and Raffles Quay whose survey heights are wrong, and the grandstand of The Float.
import type { LandmarkDef, Quality } from '../../../core/types';
import { GLASS, Geo, PANEL, PLAIN, STRIPE, ccw, inset, mix2, type Lod, type P2, type Paint, type V } from './kit';

const lod = (q: Quality): Lod => (q.tier === 'low' ? 1 : 2);
const rel = (r: P2[], x: number, z: number): P2[] => ccw(r.map((p) => [p[0] - x, p[1] - z]));
/** Straight glass tower whose roof follows a plane; the window grid stays level under the slant. */
function shaft(g: Geo, r: P2[], y0: number, top: (p: P2) => number, paint: [number, Paint], bay: number, floor: number, crown = 7) {
  const wall = (lo: (p: P2) => number, hi: (p: P2) => number) => { for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / bay)), A: V = [a[0], lo(a), a[1]], B: V = [b[0], lo(b), b[1]], C: V = [a[0], hi(a), a[1]], D: V = [b[0], hi(b), b[1]]; g.tri(B, A, C, [[n, B[1] / floor], [0, A[1] / floor], [0, C[1] / floor]]).tri(B, C, D, [[n, B[1] / floor], [0, C[1] / floor], [n, D[1] / floor]]); } };
  g.paint(...paint); wall(() => y0, (p) => top(p) - crown);
  g.paint(0xa9bcc4, { rough: 0.15, metal: 0.5, pat: GLASS, a: 0.05, b: 0.05, glow: 0x9fb4c8, gk: 0.96 }); wall((p) => top(p) - crown, top);   // glass screen round the plant, lit at night
  g.paint(0x6d7478, { rough: 0.85 }).flat(r, (p) => top(p) - 2.5);
}
const blue: [number, Paint] = [0x64839a, { rough: 0.1, metal: 0.75, pat: GLASS, a: 0.16, b: 0.06, glow: 0x9aa8b0, gk: 0.3 }], pale: [number, Paint] = [0x8aa3ae, { rough: 0.12, metal: 0.65, pat: GLASS, a: 0.24, b: 0.1, glow: 0xc3c9cb, gk: 0.34 }], green: [number, Paint] = [0x4d7672, { rough: 0.1, metal: 0.7, pat: GLASS, a: 0.15, b: 0.07, glow: 0x7f948f, gk: 0.3 }];

function mbfc(d: Lod) {
  const g = new Geo(), X = 270, Z = 1480, R = (r: P2[]) => rel(r, X, Z), tilt = (H: number, ax: number, az: number, k: number) => (p: P2) => H + (p[0] * ax + p[1] * az) * k;
  const T1 = R([[213, 1435.9], [230.2, 1388.4], [279.5, 1401.2], [264.7, 1442], [248.3, 1448]]), T2 = R([[234.5, 1482.7], [216.2, 1511.7], [172.8, 1484.6], [191.1, 1455.6]]), T3a = R([[247.1, 1560.3], [279.9, 1564.6], [285.1, 1525.6], [244.7, 1520.3], [239.5, 1559.2]]), T3b = R([[264.1, 1562.5], [261.7, 1580.9], [300.2, 1586], [305.5, 1546.3], [282.8, 1543.3], [279.9, 1564.6]]), T3c = R([[282.8, 1543.3], [305.5, 1546.3], [307.9, 1528.7], [285.1, 1525.6]]), T3d = R([[262.4, 1575.1], [264.1, 1562.5], [247.1, 1560.3], [245.5, 1572.9]]);
  shaft(g, T1, 0, tilt(188, 0.35, -0.94, 0.12), blue, 3, 4.2); shaft(g, T2, 0, tilt(236, -0.5, 0.8, 0.14), blue, 3, 4.2);
  if (d) { const c = inset(T2, 5); g.paint(0xa9bcc4, { rough: 0.2, metal: 0.5, pat: STRIPE, a: 1.2 / 25.5, b: 0.3, glow: 0x5f7078 }).walls(c, 225, 245); }
  shaft(g, T3a, 0, tilt(233, 0, 1, 0.08), blue, 3, 4.2); shaft(g, T3b, 0, tilt(228, 0, 1, 0.08), blue, 3, 4.2); if (d) { shaft(g, T3c, 0, () => 218, blue, 3, 4.2, 4); shaft(g, T3d, 0, () => 218, blue, 3, 4.2, 4); }
  shaft(g, R([[382.6, 1463.8], [366.4, 1483.9], [339, 1498.9], [326.1, 1476.7], [348.4, 1465.7], [363.6, 1451.3]]), 0, tilt(222, 1, 0, 0.08), pale, 3.2, 3.5, 6); shaft(g, R([[284.8, 1491.8], [293.7, 1497.7], [342.4, 1449.7], [334, 1443.8]]), 0, tilt(212, 0.7, -0.7, 0.12), pale, 3.2, 3.5, 6);
  const p = R([[230.2, 1388.4], [155.3, 1514.5], [239.5, 1559.2], [247.1, 1560.3], [245.5, 1572.9], [262.4, 1575.1], [261.7, 1580.9], [300.2, 1586], [307.9, 1528.7], [339, 1498.9], [366.4, 1483.9], [382.6, 1463.8], [279.5, 1401.2]]);
  g.paint(0x566a70, { rough: 0.12, metal: 0.4, pat: GLASS, a: 0.1, b: 0.05, glow: 0xb5b9b8, gk: 0.94 }).walls(p, 0, 8, 4, 4); g.paint(0xc8c4ba, { rough: 0.75, pat: PANEL, a: 4 / 25.5, b: 1.4 / 25.5, glow: 0xffe4c0, gk: 0.05 }).walls(p, 8, 19).flat(p, 19);
  if (d) { g.paint(0xdedcd5, { rough: 0.6, glow: 0xffe4c0, gk: 0.22 }); const o = inset(p, -2.6); g.walls(o, 6.4, 7.2).flat(o, 7.2).flat(o, 6.4, true); }
  return g.mesh();
}
function orq(d: Lod) {
  const g = new Geo(), X = 0, Z = 1310, R = (r: P2[]) => rel(r, X, Z), N = R([[0.2, 1303.3], [-17.4, 1274.3], [-20.7, 1269.6], [26.6, 1240], [30, 1244.7], [48.1, 1273.7]]), S = R([[-2.8, 1329], [-28.5, 1373.4], [-68.9, 1344.5], [-43.1, 1303.1]]);
  const step = (r: P2[], H: number) => { shaft(g, r, 0, () => H - 12, green, 3, 4.1, 5); if (d) { shaft(g, inset(r, 4), H - 14, () => H, green, 3, 4.1, 6); } };
  step(N, 245); step(S, 140); const c = R([[-39.7, 1314.6], [-11.1, 1330.9], [-31.1, 1363.9], [-60.3, 1342.8], [-50.5, 1327.4]]); if (d) shaft(g, c, 126, () => 146, pale, 4, 4);
  const p = R([[7.2, 1225.4], [-10, 1243], [-27.8, 1267.3], [-55, 1306], [-79.1, 1347.2], [-49.4, 1373.5], [-29.9, 1393.7], [15, 1330], [40, 1292], [59.5, 1259.3]]);
  g.paint(0x54756f, { rough: 0.1, metal: 0.45, pat: GLASS, a: 0.08, b: 0.05, glow: 0xa6b0aa, gk: 0.92 }).walls(p, 0, 24, 3.4, 4.8, inset(p, -1.5)); g.paint(0x8f9896, { rough: 0.7, metal: 0.2, pat: PANEL, a: 5 / 25.5, b: 5 / 25.5 }).flat(inset(p, -1.5), 24);
  return g.mesh();
}

/** Seats climb away from the water in coloured blocks; the stage deck lies in front. */
function float(d: Lod) {
  const g = new Geo(), F: P2[] = [[-104, -2], [-60, 0], [-16, -1], [32, 14], [76, 37]], B: P2[] = [[-126, -84], [-64, -91], [2, -92], [72, -82], [130, -46]], n = 4, line = (L: P2[], u: number): P2 => { const k = Math.min(n - 1e-6, u * n), i = Math.floor(k); return mix2(L[i], L[i + 1], k - i); };
  const S = (u: number, v: number): V => { const p = mix2(line(F, u), line(B, u), v * 0.86); return [p[0], 1.8 + 25 * v ** 1.12, p[1]]; }, seats = [0xa81f22, 0xc4540f, 0xcc9312, 0x1f7a3c, 0x155c9c, 0x4e2c86, 0x96205c, 0xa81f22];
  const blocks = d ? 8 : 4; for (let b = 0; b < blocks; b++) for (const [v0, v1] of [[0, 0.46], [0.52, 1]] as P2[]) { const u0 = b / blocks + 0.006, u1 = (b + 1) / blocks - 0.006; g.paint(seats[(b * (8 / blocks)) % 8], { rough: 0.6, pat: STRIPE, a: 1.4 / 25.5, b: 0.28, glow: 0x77756f, gk: 0.16 }).grid(d ? 3 : 1, d ? 5 : 1, (u, v) => S(u0 + (u1 - u0) * u, v0 + (v1 - v0) * v), (u, v) => [u * 28, (v0 + (v1 - v0) * v) * 60]); }
  g.paint(0xa7a59d, { rough: 0.85, glow: 0xffffff, gk: 0.03 }).grid(d ? 16 : 4, d ? 6 : 2, (u, v) => { const p = S(u, v); return [p[0], p[1] - 0.25, p[2]]; });
  // front wall, back wall with terraces, ends
  const wall = (f: (u: number) => V, lo: number, flip: boolean) => g.grid(d ? 16 : 4, 1, (u, v) => { const p = f(u); return [p[0], lo + (p[1] - lo) * v, p[2]]; }, (u, v) => [u * 66, v * 5], flip);
  g.paint(0xc9c7bf, { rough: 0.8, pat: PANEL, a: 1 / 25.5, b: 1 / 25.5 }); wall((u) => S(u, 0), 0, false);
  g.paint(0x5d6b70, { rough: 0.3, metal: 0.3, pat: GLASS, a: 0.3, b: 0.14, glow: 0xd0d0ca, gk: 0.5 }); wall((u) => S(u, 1), 0, true);
  g.paint(0xb8b6ae, { rough: 0.8 }); for (const e of [0, 1]) for (let i = 0; i < 4; i++) { const a = S(e, i / 4), b = S(e, (i + 1) / 4); if (e) g.quad([a[0], 0, a[2]], [b[0], 0, b[2]], b, a); else g.quad([b[0], 0, b[2]], [a[0], 0, a[2]], a, b); }
  // stage deck with its green pitch
  const deck = ccw([[-133, 42], [-107, 6], [-14, 4], [70, 41], [96, 118], [-70, 120]]); g.paint(0x8f9290, { rough: 0.85, pat: PANEL, a: 10 / 25.5, b: 10 / 25.5 }).walls(deck, -3, 0.35).flat(deck, 0.35);
  const pitch = ccw([[-62, 28], [40, 34], [52, 100], [-58, 100]]); g.paint(0x3f6f2e, { rough: 0.95, pat: STRIPE, a: 10 / 25.5, b: 0.5, glow: 0x38652a, gk: 0.4 }).flat(pitch, 0.4);
  if (d) { // light masts and the white roof over the middle block
    g.paint(0xd9dad8, { rough: 0.5, metal: 0.3 }); for (const [x, z] of [[-128, -30], [-112, 30], [98, 0], [104, 70]] as P2[]) { g.tube([[x, 0, z], [x, 36, z]], (t) => 0.7 - 0.35 * t, 8); const ry = Math.atan2(x, z - 60); g.paint(0xf4f4ee, { rough: 0.4, pat: PLAIN, glow: 0xf4f8ff, gk: 0.75 }).box(x, 34, z, 6.5, 4.5, 0.8, ry, true).paint(0xd9dad8, { rough: 0.5, metal: 0.3 }); }
    const C = (u: number, v: number): V => { const p = S(0.36 + 0.28 * u, 0.62 + 0.5 * v); return [p[0], 33 + 4 * (1 - v) + 1.2 * Math.sin(u * Math.PI), p[2]]; };
    g.paint(0xecebe6, { rough: 0.5, glow: 0xffffff, gk: 0.1 }).grid(8, 3, C).grid(8, 3, (u, v) => { const p = C(u, v); return [p[0], p[1] - 0.3, p[2]]; }, undefined, true); for (let i = 0; i <= 4; i++) { const a = S(0.36 + 0.07 * i, 0.98), b = C(i / 4, 0.3); g.tube([[a[0], a[1], a[2]], b], 0.28, 5); }
  }
  return g.mesh();
}
const def = (id: string, name: string, x: number, z: number, radius: number, replaces: number[], make: (d: Lod) => ReturnType<Geo['mesh']>): LandmarkDef => ({ id, name, x, z, radius, replaces, build: (q) => make(lod(q)), far: () => make(0) });
export const city: LandmarkDef[] = [
  def('float', 'The Float at Marina Bay', 775, 470, 150, [1492514975], float),
  def('mbfc', 'Marina Bay Financial Centre', 270, 1480, 130, [116905040, 116905042, 116905041, 116905045, 116905047, 728243729, 509003525, 509003526, 509003527, 509003528, 509003529], mbfc),
  def('orq', 'One Raffles Quay', 0, 1310, 105, [47345006, 172915345, 172915347, 852006596], orq),
];

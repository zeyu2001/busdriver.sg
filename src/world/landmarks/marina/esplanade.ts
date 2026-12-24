// The Esplanade theatres: two glass domes under folded aluminium sunshades, on a rose granite podium. Offsets are from (360, 350).
import type { LandmarkDef } from '../../../core/types';
import { DIAMOND, GLASS, Geo, LATTICE, PANEL, STONE, add, ccw, cross, mix3, smooth, sub, unit, type Lod, type P2, type V } from './kit';

const rel = (r: P2[]): P2[] => r.map(([x, z]) => [x - 360, z - 350]);
const THEATRE = rel([[361.2, 307.8], [354.8, 293.5], [354.7, 283.9], [358.2, 275.2], [362.4, 268.1], [369.2, 260.7], [377.2, 257.3], [387.8, 255.4], [397.1, 257.1], [406.4, 262.2], [413, 268.5], [417.4, 278.6], [424.4, 302.2], [432.9, 335.7], [432.8, 342], [430.8, 346.7], [427.9, 349.6], [418.9, 355.8], [409.4, 359.9], [398.2, 362.2], [389.4, 361], [383.2, 357.1], [380.3, 352]]);
const CONCERT = rel([[368.2, 425.8], [347, 435.4], [340.7, 437.3], [331.8, 437.9], [321.3, 434.8], [313.6, 427.3], [309.3, 420.9], [306.4, 409], [306.9, 398.5], [310.2, 390.1], [316.6, 381.7], [327.5, 376.2], [375.4, 364.7], [383, 364.6], [388.4, 367.4], [394.1, 374.8], [398.2, 382.9], [402.2, 395.7], [402.3, 402.7], [399.6, 410.6], [395.2, 415.5]]);
const PODIUM: P2[] = [[124.2, 67.4], [126.5, 67.6], [129.8, 4.4], [132.6, 4.1], [128.6, -14.3], [119.5, -25.9], [110.3, -33.1], [100.7, -37.2], [98.9, -33.8], [89.2, -37.4], [83.1, -37.3], [78.2, -52.3], [64.4, -47.8], [72.9, -14.3], [72.8, -8], [70.8, -3.3], [58.9, 5.8], [49.4, 9.9], [38.2, 12.2], [29.4, 11], [23.2, 7.1], [1.2, -42.2], [-14.3, -26.7], [-21.7, -15.2], [-27.7, -2.7], [-31.6, 10], [-32.5, 26.2], [15.4, 14.7], [23, 14.6], [28.4, 17.4], [38.2, 32.9], [42.2, 45.7], [42.3, 52.7], [39.6, 60.6], [35.2, 65.5], [58.4, 75.9], [62.4, 61.9], [73.4, 62.6], [100.4, 65.5]];
interface Dome { ring: P2[]; low: P2; high: P2 }        // the rim beam climbs from the low end to the high end
const DOMES: Dome[] = [{ ring: THEATRE, low: [30, -95], high: [55, 12] }, { ring: CONCERT, low: [-54, 60], high: [42, 45] }];

function dome(g: Geo, o: Dome, d: Lod) {
  const r = ccw(o.ring), e: P2 = [o.high[0] - o.low[0], o.high[1] - o.low[1]], L2 = e[0] ** 2 + e[1] ** 2;
  const rim = (p: P2) => 5.5 + 7 * smooth(0, 1, ((p[0] - o.low[0]) * e[0] + (p[1] - o.low[1]) * e[1]) / L2);
  const xs = r.map((p) => p[0]), zs = r.map((p) => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  // outline as distance by bearing, eased so the corners of the survey do not crease the shell
  const N = 96, dist = Array.from({ length: N }, (_, i) => { const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); let best = 0; for (let k = 0; k < r.length; k++) { const p = r[k], q = r[(k + 1) % r.length], ex = q[0] - p[0], ez = q[1] - p[1], den = c * ez - s * ex; if (Math.abs(den) < 1e-9) continue; const t = ((p[0] - cx) * ez - (p[1] - cz) * ex) / den, u = ((p[0] - cx) * s - (p[1] - cz) * c) / den; if (t > 0 && u >= -0.001 && u <= 1.001) best = Math.max(best, t); } return best; });
  const soft = dist.map((_, i) => { let t = 0; for (let k = -3; k <= 3; k++) t += dist[(i + k + N) % N]; return t / 7; });
  const edge = (a: number) => { const f = (((a / (Math.PI * 2)) % 1) + 1) % 1 * N, i = Math.floor(f) % N; return soft[i] + (soft[(i + 1) % N] - soft[i]) * (f - Math.floor(f)); };
  const S = (x: number, z: number): V => { const q = Math.min(1, Math.hypot(x, z)), a = Math.atan2(z, x), R = edge(a), p: P2 = [cx + Math.cos(a) * R * q, cz + Math.sin(a) * R * q], y = rim([cx + Math.cos(a) * R, cz + Math.sin(a) * R]); return [p[0], y + (35 - y) * (1 - q ** 2.3) ** 0.62, p[1]]; };
  const disc = (u: number, v: number): V => S(u * Math.sqrt(1 - (v * v) / 2), v * Math.sqrt(1 - (u * u) / 2));
  const m = d === 2 ? 26 : d === 1 ? 14 : 5;
  if (d) g.paint(0x4d7f7c, { rough: 0.14, metal: 0.45, pat: LATTICE, a: 0.05, b: 0.9, glow: 0x56605e, gk: 0.5 }); else g.paint(0x8f9a86, { rough: 0.4, metal: 0.3, pat: DIAMOND, a: 0.03, glow: 0xffa040, gk: 0.12 });   // far off, glass and shades blend
  g.grid(m, m, (u, v) => disc(u * 2 - 1, v * 2 - 1), (u, v) => [u * 26, v * 26], true);
  // sunshades: one folded awning over every diamond, hung from its upper corner
  const n = d === 2 ? 48 : d === 1 ? 26 : 0;
  for (let i = 1; i < n; i++) for (let j = 1; j < n; j++) {
    if ((i + j) % 2 === 0) continue;
    const q = (a: number, b: number) => disc((a / n) * 2 - 1, (b / n) * 2 - 1), c4 = [q(i - 1, j), q(i, j - 1), q(i + 1, j), q(i, j + 1)]; let t = 0; for (let k = 1; k < 4; k++) if (c4[k][1] > c4[t][1] + 0.01) t = k;
    const T = c4[t], A = c4[(t + 1) % 4], B = c4[(t + 2) % 4], C = c4[(t + 3) % 4], mid = mix3(mix3(A, C, 0.5), mix3(T, B, 0.5), 0.5); let nn = unit(cross(sub(C, A), sub(T, B))); if (nn[1] < 0) nn = [-nn[0], -nn[1], -nn[2]];
    const w = Math.hypot(...sub(A, C)), steep = 1 - nn[1], P = add(add(mid, nn, w * (0.36 + 0.26 * steep)), sub(B, T), 0.22), up = (p: V) => add(p, nn, 0.25), a = up(A), c = up(C), o1 = up(T);
    const s = cross(sub(a, o1), sub(P, o1)), flip = s[0] * nn[0] + s[1] * nn[1] + s[2] * nn[2] < 0;
    g.paint(0xb5a988, { rough: 0.4, metal: 0.4, glow: 0xffd9a0 }); if (flip) g.tri(o1, P, a).tri(o1, c, P); else g.tri(o1, a, P).tri(o1, P, c);
    g.paint(0x6e6147, { rough: 0.5, metal: 0.3, glow: 0xffa040, gk: 0.1 }); if (flip) g.tri(o1, a, P).tri(o1, P, c); else g.tri(o1, P, a).tri(o1, c, P);
  }
  // rim beam, forked columns and the glass foyer behind them
  const k = d === 2 ? 64 : d === 1 ? 32 : 14, E = (u: number, out: number, dy: number): V => { const a = u * Math.PI * 2, R = edge(a) + out; const p: P2 = [cx + Math.cos(a) * R, cz + Math.sin(a) * R]; return [p[0], rim([cx + Math.cos(a) * edge(a), cz + Math.sin(a) * edge(a)]) + dy, p[1]]; };
  g.paint(0xe9e8e2, { rough: 0.5, glow: 0xffe6c0, gk: 0.2 }).grid(k, 3, (u, v) => { const q: P2[] = [[-1.5, 0.35], [1.7, 0.15], [1.7, -0.7], [-3.5, -1.1]], t = q[Math.round(v * 3)]; return E(u, t[0], t[1]); }, undefined, false, true);
  g.paint(0x3f5355, { rough: 0.14, metal: 0.35, pat: GLASS, a: 0.07, b: 0.05, glow: 0xb8b6ac, gk: 0.94 }).grid(k, 1, (u, v) => { const p = E(u, -4.5, -0.9); return [p[0], p[1] * v, p[2]]; }, (u, v) => [u * 84, v * 2.4], true);
  if (d) { const cols = d === 2 ? 26 : 18; g.paint(0xe9e8e2, { rough: 0.5, glow: 0xffe6c0, gk: 0.24 });
    for (let i = 0; i < cols; i++) { const u = i / cols, f = E(u, -2.6, 0), h = f[1]; if (h < 6) continue; const b: V = [f[0], 0, f[2]], y: V = [f[0], h * 0.42, f[2]]; g.tube([b, y], 0.42, 6); for (const s of [-1, 1]) { const t = E(u + (s * 0.36) / cols, 0, -0.7); g.tube([y, t], (q) => 0.4 - 0.12 * q, 6); } } }
}
function make(d: Lod) {
  const g = new Geo(); for (const o of DOMES) dome(g, o, d);
  const p = ccw(PODIUM);
  g.paint(0xa98474, { rough: 0.8, pat: STONE, a: 0.55, b: 0.42, glow: 0xffd9a8, gk: 0.12 }).walls(p, 0, 11, 5, 5.5);
  g.paint(0xb08d7d, { rough: 0.85, pat: PANEL, a: 1.5 / 25.5, b: 0.75 / 25.5, glow: 0xffd9a8, gk: 0.06 }).walls(p, 11, 13).flat(p, 13);
  if (d) {
    // fly tower and the round roofs with dark eaves
    g.paint(0xb79684, { rough: 0.85, pat: PANEL, a: 2 / 25.5, b: 1 / 25.5 }); for (const [x, z, w, h, l] of [[104, 22, 26, 20, 34], [84, -16, 20, 17, 22]]) g.box(x, 13, z, w, h - 13, l, 0.06);
    const k = d === 2 ? 40 : 20; for (const [x, z, R, y] of [[52, 22, 13, 16.5], [104, 22, 19, 21.5]] as number[][]) { g.paint(0x4b5f60, { rough: 0.15, metal: 0.3, pat: GLASS, a: 0.1, b: 0.08, glow: 0xb0aca2, gk: 0.9 }).lathe(x, z, [[R - 3, 13], [R - 3, y]], k, [24, 0.28]); g.paint(0x3a3c3e, { rough: 0.6, metal: 0.2 }).lathe(x, z, [[R - 3, y - 0.2], [R, y], [R, y + 0.45], [0.1, y + 1.8]], k); }
    // open-air stage by the water: white sails on leaning masts
    const S = (u: number, v: number): V => { const x = 60 + 50 * u, z = 88 + 35 * v; return [x, 7.5 + 5.5 * (2 * u - 1) ** 2 + 2.5 * (1 - v) - 3 * Math.sin(Math.PI * v), z]; };
    g.paint(0xefeee9, { rough: 0.6, glow: 0xdfe4ff, gk: 0.16 }).grid(12, 6, S, undefined, true); g.paint(0xe2e1da, { rough: 0.7, glow: 0xffe6c8, gk: 0.26 }).grid(12, 6, (u, v) => add(S(u, v), [0, -0.08, 0]));
    g.paint(0xe9e8e2, { rough: 0.4 }); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const t = S(a, b), q: V = [t[0] + (a ? 5 : -5), t[1] + 5, t[2] + (b ? 3 : -3)]; g.tube([[t[0] + (a ? 1.5 : -1.5), 0, t[2]], q], 0.32, 7).tube([q, t], 0.07, 3); }
  }
  return g.mesh();
}
export const esplanade: LandmarkDef = { id: 'esplanade', name: 'Esplanade Theatres on the Bay', x: 360, z: 350, radius: 150, replaces: [256163012, 256163011, 97582570, 164881347], build: (q) => make(q.tier === 'low' ? 1 : 2), far: () => make(0) };

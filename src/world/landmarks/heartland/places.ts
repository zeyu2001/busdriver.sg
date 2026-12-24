import type { LandmarkDef } from '../../../core/types';
import { CONC, DARK, GLASSY, GOLD, GRANITE, Kit, P, type Paint, ROOF, type Ring, TILE, WHITE, edges, grow, landmark, mid, rect, ringOf, rounded, tint } from './kit';
import { shopfront } from './housing';
import { dome, onion } from './mosques';
import { IDS, R } from './rings';

const leafRoof = P(0x5f7f3c, { wear: 0.9, r: 1 }), louv = (c: number, lit = 0): Paint => P(c, { pat: 'louvre', gl: 0x23282a, gw: 1, gh: 0.16, fh: 0.62, lit, wear: 0.25 });

// ------------------------------------------------------------------ Lau Pa Sat
function lauPaSat(k: Kit) {
  const iron = P(0xf2efe6, { wear: 0.35, r: 0.55, glow: 0.12 }), roofP = TILE(0x8a5648, 0.4, 0.6), a0 = 0.148, C: [number, number] = [2.5, 2.5], N = 8, oct = (r: number) => ringOf(N, r, a0, ...C), slat = P(0xe9e4d6, { pat: 'louvre', gl: 0x4a4c48, gw: 2, gh: 0.3, fh: 0.5, lit: 0.8, wear: 0.3 });
  k.prism(oct(37.6), -0.4, 0.35, GRANITE, P(0xb5aa98, { pat: 'brick', gl: 0x8f8575, gw: 0.8, gh: 0.8, fw: 0.03, fh: 0.03 }));
  // three rings of tiled roof, each with a louvred clerestory above it
  k.loft(oct(38), 4.9, oct(25.5), 8.9, roofP); k.prism(oct(25.5), 8.9, 10.4, slat, null); k.loft(oct(26.4), 10.2, oct(13.5), 14.4, roofP); k.prism(oct(13.5), 14.4, 16, slat, null); k.loft(oct(14.3), 15.8, oct(3.6), 19.2, roofP); k.band(oct(37.9), 4.55, 0.4, 0.15, iron); k.band(oct(26.3), 9.95, 0.25, 0.15, iron); k.band(oct(14.2), 15.55, 0.25, 0.15, iron); k.cap(oct(37.8), 4.9, tint(iron, 0xd8d2c4), true);
  for (const [r, y0, y1] of [[38, 4.95, 8.95], [26.4, 10.25, 14.45], [14.3, 15.85, 19.2]]) { const q = r === 38 ? 25.5 : r === 26.4 ? 13.5 : 3.6; for (let i = 0; i < N; i++) { const a = a0 + (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a); k.beam([C[0] + c * r, y0, C[1] + s * r], [C[0] + c * q, y1, C[1] + s * q], 0.35, 0.22, iron); } }
  // clock tower: open belfry stage, four faces, small pointed cupola
  const T = (r: number) => ringOf(8, r, Math.PI / 8, ...C); k.prism(T(3.3), 18.6, 21, slat, null); k.band(T(3.3), 20.8, 0.5, 0.35, iron); k.prism(T(2.5), 21.3, 25.2, iron, null); k.band(T(2.5), 24.9, 0.6, 0.5, iron); k.loft(T(3.1), 25.5, T(0.3), 29, roofP); k.lathe(C[0], 28.9, C[1], [[0.3, 0], [0.45, 0.3], [0.1, 0.7], [0.05, 2.6]], 6, GOLD);
  for (let f = 0; f < 4; f++) k.at(C[0], 0, C[1], (f * Math.PI) / 2, () => { k.card('clock', 0, 22, 2.38, 2.3, 0, 0xffffff, 0.9); k.box(0, 21.4, 2.3, 1.7, 0.2, 0.2, iron); });
  // cast-iron columns with filigree brackets; food stalls and tables inside
  edges(k, oct(37), (L, side) => { const n = 7; for (let j = 0; j <= n; j++) k.column(-L / 2 + (L * j) / n, 0, 0.35, 4.4, 0.17, iron); k.run('iron', -L / 2, 0, L / 2, 0, 3.75, 0.95, 0xf4f1e8, 0.15); if (!k.lo) k.run('rail', -L / 2 + 5, 0.1, -L * 0.2, 0.1, 0.35, 0.95, 0xf4f1e8, 0.1);
    // gabled entrance porch in the middle of every side; pulled in where Raffles Quay runs past
    k.at(0, 0, side ? 0.6 : -1.9, 0, () => { for (const s of [1, -1]) k.column(s * 2.6, 2.4, 0, 4.9, 0.2, iron); k.at(0, 4.9, -3.6, Math.PI / 2, () => k.hip(0, 0, 0, 14.8, 6.6, 2.5, 14.8, roofP, iron, iron)); k.box(0, 4.55, 2.6, 6.4, 0.4, 0.3, iron); k.run('iron', -2.5, 2.42, 2.5, 2.42, 3.6, 0.95, 0xf4f1e8, 0.15); k.lathe(0, 5.9, 3.62, [[0.75, 0], [0.75, 0.01], [0, 0.02]], 8, iron); k.card('lps', 0, 5.05, 3.84, 3.6, 0, 0xffffff, 0.9); if (!k.lo) k.card('lpsH', 0, 5.9, 3.84, 1.5, 0, 0xffffff, 0.9); }); });
  for (let i = 0; i < N; i++) { const a = a0 + (i + 0.5) * Math.PI / 4; for (const [r, m] of [[23.5, 2], [13, 1]]) for (let j = 0; j < m; j++) k.at(C[0] + Math.cos(a) * r, 0, C[1] + Math.sin(a) * r, Math.PI / 2 - a, () => { const x = (j - (m - 1) / 2) * 7.4; k.box(x, 0.35, -1, 6.6, 2.9, 2.2, P(0x9c9486, { wear: 0.3 })); k.card('shopB', x, 0.5, 0.13, 6.4, 2.5, 0xffffff, 0.9); k.card(`s${1 + ((i + j * 3 + m) % 7)}`, x, 3.25, 0.2, 4.4, 0, 0xffffff, 0.9); }); }
  edges(k, oct(25.2), (L) => { for (let j = 0; j <= 4; j++) k.cyl(-L / 2 + (L * j) / 4, 0.35, 0, 0.16, 0.14, 9, 6, iron, false); });
  if (!k.lo) for (let i = 0; i < 40; i++) { const a = i * 0.7854 * 0.62, r = 29 + (i % 3) * 2.3, x = C[0] + Math.cos(a) * r, z = C[1] + Math.sin(a) * r; k.cyl(x, 1.05, z, 0.5, 0.5, 0.05, 8, P(0xd8c9a8)); k.cyl(x, 0.35, z, 0.06, 0.06, 0.7, 4, DARK, false); for (const b of [0.6, 2.2, 3.8, 5.4]) k.cyl(x + Math.cos(b) * 0.85, 0.35, z + Math.sin(b) * 0.85, 0.17, 0.17, 0.45, 5, P(i % 2 ? 0xc8553a : 0x3f7f78)); }
}

// ------------------------------------------------------------------ Parkroyal on Pickering
/** Smooth outline: back edge straight at z1, front edge waving between x0 and x1. */
const wave = (x0: number, x1: number, z1: number, z0: number, amp: number, ph: number, n: number): Ring => { const o: Ring = [x0, z1, x1, z1]; for (let i = n; i >= 0; i--) { const t = i / n, x = x0 + (x1 - x0) * t; o.push(x, z0 + amp * (Math.sin(t * 7.2 + ph) * 0.6 + Math.sin(t * 13 + ph * 1.7) * 0.4)); } return o; };
function parkroyal(k: Kit) {
  const g = GLASSY(0x4f8290, 0.5, 1.6, 3.3, 0x9fa9a6), sand = [0xcdb48e, 0xb99c74, 0xe0ccaa, 0xa88a64].map((c) => P(c, { wear: 0.35, glow: 0.14 })), sl = P(0xd9cdb6, { wear: 0.3, glow: 0.2 }), n = k.lo ? 14 : 34;
  k.at(0, 0, 0, 2.641, () => {
    k.prism(rect(119, 27, 5.5, -2), -0.3, 9.5, P(0x6d6a60, { pat: 'window', gl: 0x7a664a, gw: 4, gh: 5, fw: 0.92, fh: 0.9, panes: 2, lit: 1 }), null); for (let i = 0; i <= 12; i++) for (const z of [14.6, 8]) k.lathe(-53 + i * 10, -0.3, z, [[0.85, 0], [0.75, 6], [1.0, 8.6], [1.9, 10.4]], k.lo ? 6 : 12, sl);
    // podium: contour layers like eroded sandstone, planted on the ledges
    for (let i = 0; i < 13; i++) { const y = 10 + i * 1.28, x1 = i > 2 ? 100 : 66, r = wave(-55, x1, -16.5, 15 - Math.abs(i - 6) * 0.25, 3.4 - (i % 3) * 0.5, i * 0.32, n); k.prism(r, y, y + 1.28, sand[(i * 3) % 4], i === 12 ? leafRoof : sand[(i * 3) % 4], sand[2]); }
    for (let i = 0; i < (k.lo ? 14 : 46); i++) { const x = -53 + (i * 151) / 46 * (k.lo ? 3.2 : 1); k.bush(x, 26.4, 11 + ((i * 7) % 4), 4.2, 2.6, i, 0xffffff, i % 4 ? 'leaf' : 'fern'); if (!k.lo && i % 2) k.card('vine', x, 21.8, 17.2 + Math.sin(i) * 1.2, 3.4, 5, 0xffffff, 0, 0.1); } for (let i = 0; i < 9; i++) k.palm(-48 + i * 17, 26.4, 7, 9 + (i % 3), i);
    for (const [x0, x1] of [[48.7, 66], [-3.1, 14.2], [-54.9, -37.6]]) { const r = rect(x1 - x0, 33.4, (x0 + x1) / 2, 0); for (let i = 0; i < 6; i++) k.cyl(x0 + 2 + (i % 3) * 6.6, 26, i < 3 ? 13 : -13, 0.8, 0.8, 7.6, 8, sl, false); k.prism(r, 33.6, 88, g, ROOF, sl); k.band(r, 33.2, 0.9, 0.4, sl); k.band(r, 87.4, 1.4, 0.4, sl); k.box((x0 + x1) / 2, 88, 0, 11, 4, 20, P(0x8c9490, { pat: 'louvre', gl: 0x4a504e, gw: 2, gh: 0.8, fh: 0.5 }), leafRoof); for (let j = 1; j < 4; j++) for (const s of [1, -1]) k.box(x0 + (j * 17.3) / 4, 33.6, s * 16.8, 0.35, 54.4, 0.5, sl); }
    for (const [x0, x1] of [[14.2, 48.9], [-37.6, -3.1]]) {
      const cx = (x0 + x1) / 2; k.prism(rect(x1 - x0, 9.2, cx, -6.8), 33.6, 78.6, g, leafRoof, sl); k.band(rect(x1 - x0, 9.2, cx, -6.8), 77.8, 1.2, 0.3, sl);
      // sky gardens every fourth floor, swelling out between the towers
      for (let f = 0; f < 4; f++) { const y = 33.2 + f * 13.3, r = wave(x0, x1, -2.4, 12 + (f % 2) * 3, 3.6, f * 1.9 + x0 * 0.05, k.lo ? 8 : 16); k.prism(r, y, y + 1.0, sl, leafRoof, sl); k.prism(grow(r, 0.5), y + 1.0, y + 1.5, sand[1], leafRoof); const m = k.lo ? 4 : 11; for (let i = 0; i < m; i++) { const x = x0 + 1.6 + ((x1 - x0 - 3.2) * i) / (m - 1), z = 10.5 + (f % 2) * 3; k.bush(x, y + 1.3, z + Math.sin(i * 2) * 1.6, 4.4, 3.2, i + f * 20, 0xffffff, i % 3 ? 'leaf' : 'fern'); if (!k.lo) k.card('vine', x, y - 3.6, z + 2.6 + Math.sin(i * 1.3) * 1.4, 3.6, 5.2, 0xffffff, 0, 0.12); } for (let i = 0; i < (k.lo ? 2 : 5); i++) k.palm(x0 + 4 + i * 6.6, y + 1.2, 5 + (i % 2) * 3, 8.5, i + f * 7); }
    }
    k.box(5, 8.6, 17.5, 16, 0.5, 6, sl); k.box(5, 9.1, 20.3, 14, 1.3, 0.15, DARK); k.card('roy', 5, 9.25, 20.42, 13, 0, 0xffffff, 1);
  });
}

// ------------------------------------------------------------------ Golden Mile Complex
function goldenMile(k: Kit) {
  const conc = P(0xd6cdb8, { wear: 0.95, r: 0.9 }), trim = P(0xe7dfcb, { wear: 0.8 }), win = P(0xc9bfa9, { pat: 'window', gl: 0x39444a, gw: 2.3, gh: 3.1, fw: 0.9, fh: 0.66, panes: 2, lit: 0.55, wear: 0.8, seed: 4 }), cor = P(0xcdc3ad, { pat: 'louvre', gl: 0x33332f, gw: 4.5, gh: 3.1, fh: 0.5, lit: 0.35, wear: 0.9 });
  const T: [number, number][] = [[5, 17.9], [6, 13.1], [7, 9], [8, 5.5], [9, 1.6], [10, -5.1], [11, -8.3], [12, -11.1], [13, -14.2], [14, -17.4], [15, -18.8], [16, -20.3]], Y = (l: number) => 16 + (l - 5) * 3.1, x0 = -83.6, x1 = 34.4, W = x1 - x0, cx = (x0 + x1) / 2, back = -33;
  k.at(0, 0, 0, 0.65, () => {
    // podium: shops, two trays of offices, a deep canopy on the Beach Road side
    k.prism(rect(W + 6, 63.6, cx, -1.2), 4.6, 15, P(0xcfc5af, { pat: 'window', gl: 0x3f4a4c, gw: 4.5, gh: 5.2, fw: 0.9, fh: 0.5, panes: 3, lit: 0.8, wear: 0.9 }), ROOF, trim); k.prism(rect(W + 3, 61, cx, -1.2), -0.3, 4.6, shopfront(), null); for (const y of [4.4, 9.7, 14.9]) k.band(rect(W + 6, 63.6, cx, -1.2), y, 1.2, 0.9, trim);
    for (let i = 0; i <= 26; i++) { const x = x0 + (W * i) / 26; for (const z of [31.6, -33.8]) k.box(x, -0.3, z, 0.7, 5, 0.7, conc); }
    k.at(0, 0, back - 0.05, Math.PI, () => { for (let i = 0; i < 26; i++) { const x = -x1 + (W * (i + 0.5)) / 26; if (i % 3 !== 2) k.card(i % 2 ? 'shopA' : 'shopB', x, 0, -1.2, 3.9, 2.8, 0xffffff, 0.9); if (!k.lo && i % 2) k.card(`s${1 + (i % 9)}`, x, 3.2, -1.1, 0, 0.8, 0xffffff, 0.9); } k.box(-cx, 5.6, 1.4, 30, 3.4, 0.4, tint(trim, 0xe7dfcb, 0.5)); k.card('gmc', -cx + 4, 6.2, 1.65, 19, 0, 0xffffff, 0.5); k.card('gmcT', -cx - 10.5, 6.0, 1.65, 6.4, 0, 0xffffff, 0.5); });
    // the terraces: every floor steps back towards the road, all balconies look at the sea
    for (const [l, t] of T) { const y = Y(l), d = t - back; k.wall(x0, t - 2.0, x1, t - 2.0, y, y + 3.1, win); k.wall(x1, back, x0, back, y, y + 3.1, cor); k.box(cx, y - 0.35, (t + back) / 2, W, 0.35, d, trim); k.box(cx, y - 0.35, t - 0.1, W, 1.25, 0.28, trim); if (!k.lo) k.box(cx, y + 0.6, t - 0.6, W, 0.3, 0.8, tint(leafRoof, 0x5d7a3c)); if (!k.lo) for (let i = 0; i < 13; i++) { const s = (i * 5 + l * 3) % 13; if (s < 6) k.bush(x0 + 4 + i * 9.1, y + 0.8, t - 0.5, 2.6, 1.5, l * 20 + i, 0xffffff, s === 1 ? 'bloom' : 'leaf'); } if (!k.lo && l % 2) for (let i = 0; i < 4; i++) { const x = x0 + 6 + ((i * 31 + l * 17) % 106); k.box(x, y + 1.3, t - 0.9, 4, 1.5, 0.1, P([0x7fa6b8, 0xc9a45a, 0x8aa878, 0xb86a4a][i], { wear: 0.6 })); } }
    k.box(cx, Y(17), (T[11][1] + back) / 2, W, 1.2, T[11][1] - back, conc, ROOF);
    // sloping party walls every flat
    const side: [number, number][] = [[back, 15]]; for (const [l, t] of T) { side.push([t + 0.35, Y(l) - 0.4], [t + 0.35, Y(l) + 1.1]); } side.push([T[11][1] + 0.2, Y(17) + 0.6], [back, Y(17) + 0.6]); const m = k.lo ? 9 : 26; for (let i = 0; i <= m; i++) k.at(x0 + (W * i) / m, 0, 0, Math.PI / 2, () => { if (i === 0 || i === m) k.plate(side.map(([a, b]) => [-a, b]), 0.2, 0.4, conc); else for (const [l, t] of T) k.g.quad([-t, Y(l), 0.12], [-t + 2.2, Y(l), 0.12], [-t + 2.2, Y(l) + 2.75, 0.12], [-t, Y(l) + 1.4, 0.12], conc), k.g.quad([-t + 2.2, Y(l), -0.12], [-t, Y(l), -0.12], [-t, Y(l) + 1.4, -0.12], [-t + 2.2, Y(l) + 2.75, -0.12], conc); });
    // lift and stair towers, slotted concrete
    for (const [a, b, l] of [[-91, -83, 18], [34, 40, 19]]) { k.box((a + b) / 2, 0, -27.5, b - a, Y(l), 10, conc, ROOF); for (let i = 4; i < l; i++) k.box((a + b) / 2, Y(i) + 1, -32.6, (b - a) * 0.5, 1.5, 0.12, DARK); } for (let i = 0; i < 4; i++) k.box(-70 + i * 28, Y(17) + 1.2, -27, 8, 3.4, 5, trim, ROOF);
    if (!k.lo) for (let i = 0; i <= 26; i += 2) k.box(x0 + (W * i) / 26, 15, back - 0.25, 0.5, Y(17) - 15, 0.6, trim);
  });
  const rr = R[1077996308]; k.prism(rr, 0, 1.1, conc, ROOF); k.prism(rr, 3.4, 4.5, conc, ROOF, conc); k.prism(rr, 6.8, 7.9, conc, ROOF, conc); const [rx, rz] = mid(rr); k.cyl(rx, 0, rz, 2.4, 2.4, 10, 12, conc);
}

// ------------------------------------------------------------------ Istana Kampong Glam, the Malay Heritage Centre
function malay(k: Kit) {
  const y = P(0xecc95c, { wear: 0.5, glow: 0.16 }), w = P(0xf6f1e2, { wear: 0.4, glow: 0.18 }), shut = louv(0x5b7a58), rf = TILE(0x9a5a44);
  const block = (x0: number, x1: number, z0: number, z1: number, sides: number) => { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, a = x1 - x0, b = z1 - z0; k.box(cx, -0.3, cz, a + 0.6, 0.9, b + 0.6, GRANITE); ([[cx, z1, 0, a], [x1, cz, Math.PI / 2, b], [cx, z0, Math.PI, a], [x0, cz, -Math.PI / 2, b]] as const).forEach(([x, z, r, L], i) => { if (!(sides & (1 << i))) return; k.at(x, 0, z, r, () => { const n = Math.max(1, Math.round(L / 3.3)); k.arcade(n, 0, 0.6, 0, L, 4.4, 1.5, 2.6, 0.75, 'round', 0.4, y, w, shut, 0, w); k.arcade(n, 0, 5, 0, L, 4.2, 1.5, 3.0, 0.01, 'flat', 0.35, y, w, shut, 0.7, w); k.box(0, 4.8, 0.1, L, 0.4, 0.4, w); k.box(0, 8.75, 0.15, L + 0.3, 0.5, 0.6, w); for (let j = 0; j <= n; j++) k.box(-L / 2 + (L * j) / n, 0.6, 0.1, 0.45, 8.2, 0.28, w); }); }); };
  k.at(0, 0, 0, 0.575, () => {
    block(-9.5, 7.7, -16.6, 10.3, 15); block(-12.3, 10.3, -10.5, 0.9, 15); k.hip(-0.9, 9.2, -3.1, 19.4, 29, 5, 0.1, rf, w); k.at(-1, 9.2, -4.8, 0, () => k.hip(0, 0, 0, 24.8, 13.4, 3.6, 11, rf, w));
    // porch: open arches below, timber gallery above
    k.box(-0.75, -0.3, 13, 8.6, 0.8, 6.2, GRANITE); for (let i = 0; i < 3; i++) k.box(-0.75, -0.3, 16.4 + i * 0.35, 5, 0.65 - i * 0.2, 0.7, GRANITE); k.arcade(3, -0.75, 0.5, 15.5, 7.7, 4.5, 1.9, 2.7, 0.95, 'round', 0.45, y, w, null, 0, w); for (const s of [1, -1]) k.at(-0.75 + s * 3.85, 0, 12.9, (s * Math.PI) / 2, () => k.arcade(2, 0, 0.5, 0, 5.2, 4.5, 1.8, 2.7, 0.9, 'round', 0.45, y, w, null, 0, w)); k.box(-0.75, 5, 12.9, 8.1, 0.45, 5.6, w); k.box(-0.75, 5.4, 12.9, 7.6, 3.6, 5.1, y); for (let i = 0; i < 5; i++) k.box(-3.75 + i * 1.5, 6.1, 15.5, 1.15, 2.2, 0.12, shut); k.run('rail', -4.6, 15.75, 3.1, 15.75, 5.4, 0.9, 0xf6f1e2, 0.2); k.at(-0.75, 9, 12.9, Math.PI / 2, () => k.hip(0, 0, 0, 6.6, 9, 2.9, 6.6, rf, w, w)); k.card('malay', -0.75, 4.35, 15.62, 6, 0, 0xffffff, 0.8);
    // garden wall with gate piers towards Sultan Gate
    const f = 27; for (const s of [1, -1]) { k.box(-0.75 + s * 13, 0, f, 20, 1.1, 0.35, y); k.run('fence', s > 0 ? 2.2 : -23.7, f, s > 0 ? 22.2 : -3.7, f, 1.1, 1.1, 0x4a5a48); k.box(-0.75 + s * 2.9, 0, f, 0.9, 3.1, 0.9, y); k.box(-0.75 + s * 2.9, 3.1, f, 1.2, 0.3, 1.2, w); k.lathe(-0.75 + s * 2.9, 3.4, f, onion(0.4, 0.9), 8, w); } for (let i = 0; i < 6; i++) k.palm(-18 + i * 7 + (i > 2 ? 4 : 0), 0, 21.5, 8 + (i % 2) * 2, i);
  });
}

// ------------------------------------------------------------------ Ellison Building
function ellison(k: Kit) {
  const w = P(0xf0ebdc, { wear: 0.6, glow: 0.14 }), t = P(0xd9cfb6, { wear: 0.5, glow: 0.14 }), sh = louv(0x7a5238), r = R[231927792];
  k.prism(grow(r, -2.6), 0, 4.4, shopfront(), null); k.prism(grow(r, -0.6), -0.3, 0.15, GRANITE, tint(ROOF, 0xa2694f)); k.cap(r, 4.3, t, true); k.cap(r, 9.4, ROOF);
  edges(k, r, (L, i) => {
    const n = Math.max(1, Math.round(L / 3.9)), W = L / n; k.arcade(n, 0, 0, 0, L, 4.5, W - 0.9, 3.1, 0.8, k.lo ? 'flat' : 'round', 0.6, w, t, null, 0, t); k.arcade(k.lo ? n : n * 2, 0, 4.5, 0, L, 4.4, k.lo ? W * 0.6 : 1.05, 2.5, 0.52, 'round', 0.35, w, t, sh, 0.7, t);
    k.box(0, 4.35, 0.15, L + 0.1, 0.4, 0.5, t); k.box(0, 8.75, 0.2, L + 0.1, 0.55, 0.75, t); for (let j = 0; j <= n; j++) { k.box(-L / 2 + j * W, 4.7, 0.1, 0.4, 4.1, 0.3, t); k.box(-L / 2 + j * W, 9.3, 0.1, 0.5, 1.35, 0.5, w); } k.run('rail', -L / 2, 0.1, L / 2, 0.1, 9.35, 0.95, 0xf0ebdc, 0.12);
    if (!k.lo) for (let j = 0; j < n; j++) { const x = -L / 2 + (j + 0.5) * W; if ((i + j) % 2) k.card('shopA', x, 0.1, -2.5, 3.2, 2.6, 0xffffff, 0.8); if ((i + j) % 3 === 0) k.card(`s${1 + ((i + j) % 9)}`, x, 3.5, -1.2, 0, 0.55, 0xffffff, 0.8); }
    if (L > 25) { k.plate([[-3.2, 9.3], [3.2, 9.3], [3.2, 10.7], [1.8, 11.3], [1.2, 12.3], [0, 12.8], [-1.2, 12.3], [-1.8, 11.3], [-3.2, 10.7]], 0.4, 0.5, w, t); k.card('ellY', 0, 11.2, 0.42, 1.6, 0, 0xffffff, 0.5); k.card('ell', 0, 10.1, 0.42, 5.2, 0, 0xffffff, 0.5); }
  }, 1);
  // the two rooftop pavilions with ribbed cupolas
  for (const [x, z] of [[6.4, -22.6], [-7, 23.4]] as [number, number][]) { k.prism(ringOf(8, 2.6, 0.39, x, z), 9.4, 10.6, w, t); for (let i = 0; i < 8; i++) { const a = 0.39 + i * 0.7854; k.column(x + Math.cos(a) * 2.1, z + Math.sin(a) * 2.1, 10.6, 2.5, 0.17, w, t); } k.band(ringOf(8, 2.4, 0.39, x, z), 13.0, 0.45, 0.35, t); k.cap(ringOf(8, 2.4, 0.39, x, z), 13.1, t, true); k.lathe(x, 13.4, z, dome(2.55, 2.3), k.lo ? 8 : 16, P(0xc9c2ae, { wear: 0.6, glow: 0.2 })); k.lathe(x, 15.6, z, [[0.4, 0], [0.5, 0.3], [0.15, 0.6], [0.06, 1.7]], 6, t); }
}

// ------------------------------------------------------------------ House of Tan Teng Niah
function tan(k: Kit) {
  const hue = [0xe2483d, 0xf0a030, 0xf2d43c, 0x58b058, 0x3f9fd0, 0x5a62c0, 0xb050a8, 0xe87aa0, 0x38b8a8], c = (i: number) => P(hue[((i % 9) + 9) % 9], { wear: 0.18, glow: 0.12 }), lv = (i: number) => louv(hue[((i % 9) + 9) % 9]), wall = P(0xf1e08a, { wear: 0.3, glow: 0.12 }), rf = TILE(0xc8623c, 0.26, 0.4), jade = P(0x3f9a6a, { pat: 'tile', gw: 0.18, gh: 0.4, wear: 0.2 });
  k.at(-4.15, 0, 4.2, -0.64, () => {
    const W = 14.6, D = 15.4, f = D / 2; k.box(0, -0.3, 0, W + 0.6, 0.65, D + 0.6, GRANITE); k.box(0, 0.35, -1, W, 7.0, D - 2, wall); k.box(0, 4.0, f - 1, W, 0.35, 2, c(3)); k.box(0, 7.1, f - 1, W, 0.3, 2, c(4));
    // five-bay verandah: square columns in every colour, shutters slat by slat
    for (let i = 0; i <= 5; i++) { const x = -W / 2 + 0.3 + ((W - 0.6) * i) / 5; k.box(x, 0.35, f - 0.3, 0.5, 3.7, 0.5, c(i)); k.box(x, 0.35, f - 0.3, 0.64, 0.6, 0.64, c(i + 4)); k.box(x, 3.55, f - 0.3, 0.68, 0.3, 0.68, c(i + 2)); k.box(x, 4.35, f - 0.3, 0.36, 2.8, 0.36, c(i + 5)); k.box(x, 6.7, f - 0.3, 0.55, 0.25, 0.55, c(i + 7)); }
    for (let i = 0; i < 5; i++) { const x = -W / 2 + 0.3 + ((W - 0.6) * (i + 0.5)) / 5, z = f - 1.95; if (i === 2) { k.box(x, 0.35, z, 2.1, 2.9, 0.2, c(0)); k.card('doorR', x, 0.4, z + 0.13, 1.7, 2.6, 0xffffff, 0.4); k.card('tanT', x, 3.3, z + 0.14, 1.15, 0, 0xffffff, 0.8); k.box(x, 0.4, z + 0.5, 1.8, 1.3, 0.08, lv(4)); }
      for (const [y, h] of i === 2 ? [[4.6, 2.2]] : [[1.1, 2.1], [4.6, 2.2]]) { k.box(x, y - 0.12, z, 1.9, h + 0.24, 0.16, c(i * 2 + 1)); for (const s of [-0.68, -0.23, 0.23, 0.68]) { const id = Math.round(i * 4 + s * 4 + y); k.box(x + s, y, z + 0.1, 0.42, h * 0.5 - 0.04, 0.09, lv(id)); k.box(x + s, y + h * 0.5, z + 0.1, 0.42, h * 0.5, 0.09, lv(id + 4)); } k.plate([[x - 0.95, y + h + 0.12], [x + 0.95, y + h + 0.12], [x + 0.6, y + h + 0.42], [x, y + h + 0.55], [x - 0.6, y + h + 0.42]], z + 0.1, 0, c(i + 6)); }
      for (let q = 0; q < (k.lo ? 0 : 9); q++) k.box(x - 1.15 + q * 0.288, 4.35, f - 0.25, 0.1, 0.85, 0.1, c(q + i)); k.box(x, 5.2, f - 0.25, 2.6, 0.1, 0.16, c(i + 3)); }
    // side and rear windows
    for (const s of [1, -1]) k.at((s * W) / 2, 0, -1, (s * Math.PI) / 2, () => { for (let i = 0; i < 4; i++) for (const y of [1.2, 4.6]) { const x = -4.8 + i * 3.2; k.box(x, y - 0.1, 0.02, 1.6, 2.2, 0.14, c(i + y)); for (const e of [-0.36, 0.36]) k.box(x + e, y, 0.08, 0.66, 2, 0.1, lv(i * 2 + (e > 0 ? 1 : 0) + Math.round(y))); } k.box(0, 4.0, 0.05, D - 2, 0.35, 0.3, c(s + 5)); }); k.at(0, 0, 1 - f, Math.PI, () => { for (let i = 0; i < 4; i++) for (const y of [1.2, 4.6]) k.box(-5 + i * 3.3, y, 0.02, 1.5, 2, 0.14, lv(i * 3 + Math.round(y))); });
    // pan-tile roofs with green glazed eaves and curled ridge ends
    k.hip(0, 7.4, -0.2, W + 1.0, D + 1.4, 3.6, W + 1.0, rf, jade, wall); k.box(0, 7.15, f + 0.45, W + 1, 0.35, 0.12, jade); k.box(0, 4.35, f + 0.35, W + 0.4, 0.1, 1.4, jade); for (const s of [1, -1]) k.at((s * (W + 1)) / 2, 0, -0.2, (s * Math.PI) / 2, () => k.plate([[-1.4, 10.0], [1.4, 10.0], [1.6, 10.9], [0.9, 11.7], [0, 12.0], [-0.9, 11.7], [-1.6, 10.9]], 0.2, 0.4, c(1), c(0)));
    // kitchen wing behind, low garden wall in front
    k.at(-2, 0, -12, 0, () => { k.box(0, 0, 0, 8, 6, 8.4, P(0x8fd0b8, { wear: 0.3, glow: 0.1 })); k.at(0, 6, 0, Math.PI / 2, () => k.hip(0, 0, 0, 9.2, 8.8, 2.1, 9.2, rf, jade, wall)); for (const s of [1, -1]) for (let i = 0; i < 2; i++) for (const y of [1.1, 3.8]) k.box(s * 4.02, y, -2 + i * 4, 0.12, 1.7, 1.4, lv(i * 3 + Math.round(y) + s)); });
    for (const s of [1, -1]) { k.box(s * 5, 0, f + 3.6, 6, 0.8, 0.25, wall); k.box(s * 5, 0.8, f + 3.6, 6.1, 0.12, 0.35, c(4)); k.bush(s * 5.6, 0, f + 2.3, 2.2, 1.7, s + 3, 0xffffff, 'bloom'); k.box(s * 1.9, 0, f + 3.6, 0.5, 1.6, 0.5, c(s + 6)); }
  });
}

// ------------------------------------------------------------------ The all-night store ("Saleem Centre")
function bazaar(k: Kit) {
  const w = P(0xdcd8cc, { pat: 'window', gl: 0x3f7a86, gw: 2.4, gh: 4.2, fw: 0.94, fh: 0.7, lit: 0.55, wear: 0.5, m: 0.1 }), green = P(0x1a7a4a, { wear: 0.3, glow: 0.2 }), band = P(0xefebe0, { wear: 0.5 }), H = 23;
  for (const id of [47198841, 178437069, 178437070, 178437071]) { const r = R[id]; k.prism(grow(r, -1.8), -0.3, 4.3, shopfront(1), null); k.prism(r, 4.3, H, w, ROOF, band); for (let y = 4.3; y < H; y += 4.6) k.band(r, y, 0.9, 0.35, band); k.parapet(r, H, 1.2, 0.25, green);
    edges(k, r, (L, i) => { const n = Math.max(1, Math.round(L / 5.4)); k.box(0, 3.5, 1.2, L, 0.25, 2.6, green); for (let j = 0; j < n; j++) { const x = -L / 2 + (L * (j + 0.5)) / n; k.box(x - L / n / 2, 0, 0.2, 0.5, 4.3, 0.5, band); k.card((i + j) % 3 ? 'shopA' : 'shopB', x, 0.1, -1.7, 4.4, 2.9, 0xffffff, 1); if (!k.lo) { k.card(['baz', 's8', 'baz24', 's9'][(i + j) % 4], x, 3.75, 2.55, Math.min(4.6, L / n - 0.4), 0.62, 0xffffff, 1); if (j % 2) { k.box(x, 0, 2.0, 1.8, 0.9, 1.0, P([0xc87a3a, 0x4a7a9a, 0x9a4a6a][j % 3], { wear: 0.3 })); for (let q = 0; q < 6; q++) k.box(x - 0.75 + q * 0.3, 0.9, 2.0, 0.26, 0.2 + (q % 3) * 0.1, 0.8, P([0xd8b040, 0xb83a2a, 0x3f8a5a, 0xe8e0c8, 0x5a5ab0, 0xd87a9a][q], { wear: 0.1 })); } } }
      if (L > 26) { const s = Math.min(26, L * 0.5); k.box(0, 13.4, 0.5, s + 1.5, 5.4, 0.5, green); k.card('baz', 0, 14.6, 0.8, s, 0, 0xffffff, 1.2); k.card('bazT', -L * 0.36, 9.6, 0.6, Math.min(9, L * 0.2), 0, 0xffffff, 1.2); k.card('baz24', L * 0.36, 9.6, 0.6, Math.min(9, L * 0.2), 0, 0xffffff, 1.2); } }, 5); }
  k.prism(R[178437074], 5.2, 12, w, ROOF, band); for (const [x, z] of [[-70, -55], [70, 60], [20, 25]]) k.box(x, H, z, 9, 4, 7, band, ROOF);
}

// ------------------------------------------------------------------ Tiong Bahru Market
function tbMarket(k: Kit) {
  const w = P(0xeae4d4, { wear: 0.6 }), l = P(0xe3dccb, { pat: 'louvre', gl: 0x4a4a44, gw: 2, gh: 0.55, fh: 0.5, lit: 0.8, wear: 0.6 }), red = P(0x8f3f2e, { wear: 0.4 }), r = rounded(R[21297472], 5, k.lo ? 1 : 3), hole = R[212974721];
  k.prism(grow(r, -3), -0.3, 4.6, shopfront(), null); k.cap(grow(r, -0.6), 4.6, w, true, [hole]); for (const [a, b] of [[4.6, 8.8], [9.6, 13]]) k.prism(grow(r, -0.6), a, b, l, null); for (const [y, h, o] of [[4.2, 1.1, 1.1], [8.7, 1.3, 0.5], [12.8, 1.4, 0.7]]) k.band(grow(r, -0.6), y, h, o, w); k.band(grow(r, -0.6), 14.2, 0.35, 0.9, red); k.cap(grow(r, -0.5), 13.2, P(0x9a968c, { wear: 0.9 }), false, [hole]); k.prism([...hole].reverse(), 0, 13.2, l, null);
  edges(k, R[21297472], (L, i) => { if (L < 9) return; const n = Math.max(1, Math.round(L / 6)); for (let j = 0; j <= n; j++) k.cyl(-L / 2 + (L * j) / n, -0.3, -0.5, 0.35, 0.35, 5, k.lo ? 5 : 10, w, false); for (let j = 0; j < n; j++) { const x = -L / 2 + (L * (j + 0.5)) / n; k.card((i + j) % 2 ? 'shopB' : 'shopA', x, 0, -2.85, 5, 2.8, 0xffffff, 0.9); if (!k.lo && j % 2) k.card(`s${1 + ((i + j) % 9)}`, x, 3.2, -2.6, 0, 0.7, 0xffffff, 0.9); if (!k.lo && j % 2) k.box(x, 0, -1.2, 2.6, 0.95, 1.2, P(j % 4 ? 0x6f9a50 : 0xc87a3a, { wear: 0.3 })); } if (L > 30) { k.box(-1.5, 8.7, 0.1, 25, 1.75, 0.36, w); k.card('tbm', 2, 9.05, 0.35, 14, 0, 0xffffff, 0.8); k.card('tbmH', -9.5, 8.95, 0.35, 6.4, 0, 0xffffff, 0.8); } });
  // clock drum at the rounded corner
  k.lathe(-36, 0, 47, [[7.5, 4.6], [7.5, 15.5], [8.1, 15.5], [8.1, 16.2], [6.4, 16.2], [6.4, 20], [0, 21]], k.lo ? 12 : 26, [l, red, w, red, w, red]); for (const a of [0, 1.57, 3.14, 4.71]) k.at(-36, 0, 47, a, () => k.card('clock', 0, 16.7, 6.5, 2.8, 0, 0xffffff, 0.8)); if (!k.lo) for (let i = 0; i < 6; i++) k.tree(-12 + i * 4, 0.1, 4 - i * 2, 9, i);
}

// ------------------------------------------------------------------ Newton Food Centre
/** Pitched roof on four real corners; the ridge runs along the longer side. */
function gableOn(k: Kit, r: Ring, y: number, h: number, tile: Paint, trim: Paint) { const L1 = Math.hypot(r[2] - r[0], r[3] - r[1]), L2 = Math.hypot(r[4] - r[2], r[5] - r[3]), a = L1 >= L2 ? r : [...r.slice(2), r[0], r[1]], [cx, cz] = mid(r), dx = a[2] - a[0], dz = a[3] - a[1]; k.at(cx, y, cz, Math.atan2(-dz, dx), () => { const W = Math.max(L1, L2) + 1.6, D = Math.min(L1, L2) + 2.4; k.hip(0, 0, 0, W, D, h, W * 0.72, tile, trim); k.box(0, h * 0.72, 0, W * 0.6, 1.5, 3.2, louv(0xe9e2d2, 0.8)); k.hip(0, h * 0.72 + 1.5, 0, W * 0.64, 4.8, 1.3, W * 0.5, tile, trim); }); }
function newton(k: Kit) {
  const tile = TILE(0x954a50), w = P(0xefe8d8, { wear: 0.4, glow: 0.1 }), wood = P(0x7a4a34, { wear: 0.4 });
  const parts: Ring[] = [[-3.1, -20.8, 5.3, -28.5, 17.3, -14.4, 9.4, -6], [-5.9, -20.8, -14.3, -30.7, -28.3, -17.8, -20, -9.1], [-19.2, 11.9, -31.8, 13.1, -33.7, -5.4, -21.1, -6.6], [0.4, 12.7, -16.6, 14.1, -15.2, 31.2, 1.4, 30], [3.6, 12.4, 4.7, 29.7, 20.9, 28.5, 19.8, 11.1], [24.8, 28.2, 34.4, 27.5, 33.5, 10, 23.7, 10.7], [18.8, -13.1, 13.2, -2.9, 29.8, 3.7, 33.6, -6.6]];
  // paving up to the footpath: 40 m, less where Bukit Timah Road and Clemenceau Avenue North come closer
  const near: Record<number, number> = { 10: 35, 11: 33, 12: 34, 18: 34, 19: 32.5, 20: 32, 21: 33.5, 22: 38 };
  k.prism(ringOf(24, 1).map((v, i) => v * (near[i >> 1] ?? 40)), -0.4, 0.12, GRANITE, P(0xb0a493, { pat: 'brick', gl: 0x8d8272, gw: 0.6, gh: 0.6, fw: 0.04, fh: 0.04 }));
  parts.forEach((r, p) => { gableOn(k, r, 4.3, 3.4, tile, w); k.cap(grow(r, 0.8), 4.25, w, true); for (let i = 0; i < 8; i += 2) k.box(r[i], 0, r[i + 1], 0.45, 4.3, 0.45, w);
    edges(k, grow(r, -1.2), (L, i) => { const n = Math.max(1, Math.round(L / 4.2)); for (let j = 0; j < n; j++) { const x = -L / 2 + (L * (j + 0.5)) / n; k.box(x, 0, -1.1, 3.9, 3.0, 2.0, tint(w, 0xcfc8b8)); k.card('shopB', x, 0.15, 0.0, 3.8, 2.3, 0xffffff, 0.9); k.card(`s${1 + ((p * 5 + i * 2 + j) % 7)}`, x, 3.05, 0.02, 3.6, 0.62, 0xffffff, 1); } }, 6); });
  // round tables under big umbrellas in the court
  for (let i = 0; i < (k.lo ? 10 : 34); i++) { const a = i * 2.399, d = 3 + Math.sqrt(i) * 2.6, x = -2 + Math.cos(a) * d * 1.05, z = 1 + Math.sin(a) * d * 0.75; if (Math.abs(z - 1) > 10.5 || Math.abs(x) > 20) continue; k.cyl(x, 0.75, z, 0.7, 0.7, 0.06, 10, P(0xd8d2c4)); k.cyl(x, 0.1, z, 0.07, 0.07, i % 3 ? 0.7 : 2.6, 5, wood, false); if (i % 3 === 0) k.lathe(x, 2.3, z, [[1.9, 0], [0, 0.85]], 8, P([0xb8402e, 0x2f7a5a, 0xd8a030][i % 9 / 3 | 0], { wear: 0.2 }), true); if (!k.lo) for (let q = 0; q < 6; q++) k.cyl(x + Math.cos(q * 1.047) * 1.15, 0.1, z + Math.sin(q * 1.047) * 1.15, 0.17, 0.17, 0.45, 5, P(0xc8553a)); }
  if (!k.lo) for (let i = 0; i < 9; i++) k.palm(Math.cos(i * 0.7) * 37.5, 0, Math.sin(i * 0.7) * 37.5, 9 + (i % 3), i); k.at(37, 0, 9, 1.5, () => { for (const s of [1, -1]) k.box(s * 4.4, 0, 0, 0.6, 5.4, 0.6, w); k.box(0, 4.0, 0, 9.4, 1.5, 0.4, wood); k.card('newton', 0, 4.15, 0.25, 8.8, 0, 0xffffff, 1); k.hip(0, 5.5, 0, 10.6, 2.4, 1, 8, tile, w); });
}

// ------------------------------------------------------------------ Bowyer Block, Singapore General Hospital
function bowyer(k: Kit) {
  const w = P(0xf1ede1, { wear: 0.5, glow: 0.16 }), t = P(0xdcd6c6, { wear: 0.4, glow: 0.16 }), sh = louv(0x5f7a70);
  k.at(-2.3, 0, 3.9, 1.03, () => { // long side along X
    const W = 23, D = 16.8, f = D / 2; k.box(0, -0.3, 0, W + 0.8, 0.9, D + 0.8, GRANITE);
    for (const [r, L, d] of [[0, W, f], [Math.PI, W, f], [Math.PI / 2, D, W / 2], [-Math.PI / 2, D, W / 2]]) k.at(0, 0, 0, r, () => { const n = Math.round(L / 3.3); k.arcade(n, 0, 0.6, d, L, 4.6, 1.9, 2.7, 0.95, 'round', 0.9, w, t, P(0x9fb0a8, { pat: 'window', gl: 0x33403f, gw: 1.9, gh: 3.6, fw: 0.8, fh: 0.8, panes: 2, lit: 0.8 }), 0, t); k.arcade(n, 0, 5.2, d, L, 4.6, 1.5, 3.3, 0.01, 'flat', 0.5, w, t, sh, 0.9, t); k.box(0, 5.0, d + 0.1, L + 0.2, 0.45, 0.5, t); k.box(0, 9.5, d + 0.2, L + 0.6, 0.6, 0.9, t); for (let j = 0; j <= n; j++) k.box(-L / 2 + (L * j) / n, 0.6, d + 0.08, 0.5, 8.9, 0.3, t); k.run('rail', -L / 2, d + 0.2, L / 2, d + 0.2, 10.1, 0.95, 0xf1ede1, 0.15); }); k.cap(rect(W, D), 10.1, ROOF);
    // porch with paired columns, then the clock tower above it
    k.box(0, -0.3, f + 2.4, 8.4, 0.75, 5.2, GRANITE); for (const s of [1, -1]) for (const e of [0, 1.1]) k.column(s * (3.3 - e), f + 4.3, 0.45, 4.5, 0.3, w, t); k.box(0, 4.95, f + 2.4, 8.2, 0.9, 4.9, w); k.box(0, 5.85, f + 2.4, 8.6, 0.25, 5.3, t); k.run('rail', -4.1, f + 4.8, 4.1, f + 4.8, 6.1, 0.9, 0xf1ede1, 0.15); k.card('bow', 0, 5.1, f + 4.9, 5.2, 0, 0xffffff, 0.7);
    k.box(0, 10.1, f - 3, 5.4, 6.6, 5.4, w); k.band(rect(5.4, 5.4, 0, f - 3), 16.2, 0.6, 0.45, t); k.box(0, 16.8, f - 3, 4.6, 4.2, 4.6, w); for (const s of [1, -1]) for (const e of [1, -1]) k.box(s * 2.2, 16.8, f - 3 + e * 2.2, 0.7, 4.2, 0.7, t); k.band(rect(4.6, 4.6, 0, f - 3), 20.7, 0.6, 0.55, t);
    for (let q = 0; q < 4; q++) k.at(0, 0, f - 3, (q * Math.PI) / 2, () => { k.card('clock', 0, 17.7, 2.36, 2.5, 0, 0xffffff, 1); k.arch(0, 11, 2.76, 2.6, 4.6, 1.2, 2.8, 0.6, 'round', 0.05, t, t, sh, 0.4); }); k.lathe(0, 21.3, f - 3, [[2.7, 0], [2.3, 0.4], [1.7, 0.7], [1.7, 2.2], [2.0, 2.4]], 8, [t, t, P(0xf1ede1, { pat: 'louvre', gl: 0x39423f, gw: 0.6, gh: 0.25, fh: 0.5, lit: 0.8 }), t], true, 0.39, 6.67); k.lathe(0, 23.7, f - 3, dome(1.95, 1.7), k.lo ? 8 : 16, P(0x7f9a8c, { wear: 0.5, m: 0.3, r: 0.5, glow: 0.2 })); k.cyl(0, 25.3, f - 3, 0.14, 0.02, 2.6, 5, t);
  });
}
const plain = (c: number, gw = 3, gh = 3.4, glow = 0) => P(c, { glow, pat: 'window', gl: 0x3f4a4c, gw, gh, fw: 0.7, fh: 0.5, lit: 0.6 });

export const places: LandmarkDef[] = [
  landmark('lau-pa-sat', 'Lau Pa Sat', -171, 1367, 50, IDS.lps, lauPaSat, (k) => { const o = (r: number) => ringOf(8, r, 0.148, 2.5, 2.5), rf = P(0x8a5648), iron = P(0xf2efe6, { glow: 0.12 }); k.prism(o(37), 0, 4.8, iron, null); k.loft(o(38), 4.8, o(25.5), 8.9, rf); k.prism(o(25.5), 8.9, 10.3, iron, null); k.loft(o(26.4), 10.2, o(13.5), 14.4, rf); k.prism(o(13.5), 14.4, 15.8, iron, null); k.loft(o(14.3), 15.8, o(3), 19.2, rf); k.box(2.5, 18.5, 2.5, 5, 7, 5, iron); k.loft(rect(6, 6, 2.5, 2.5), 25.5, rect(0.4, 0.4, 2.5, 2.5), 29, rf); }),
  landmark('parkroyal', 'Parkroyal Collection Pickering', -618.9, 822.8, 115, IDS.parkroyal, parkroyal, (k) => k.at(0, 0, 0, 2.641, () => { const g = GLASSY(0x4f8290); k.box(5.5, 0, 0, 120, 26, 32, P(0xc4ab84, { pat: 'louvre', gl: 0x9a7e58, gw: 6, gh: 2.6, fh: 0.5 }), leafRoof); k.box(83, 13, 0, 34, 13, 32, P(0xc4ab84), leafRoof); for (const x of [57.3, 5.5, -46.2]) k.box(x, 26, 0, 17.3, 62, 33, g, ROOF); for (const x of [31.5, -20.3]) { k.box(x, 26, -6.8, 34, 52, 9, g, leafRoof); for (let f = 0; f < 4; f++) k.box(x, 33.2 + f * 13.3, 5, 34, 3, 16, leafRoof); } })),
  landmark('golden-mile', 'Golden Mile Complex', 1476, -1089, 105, IDS.gmc, goldenMile, (k) => k.at(0, 0, 0, 0.65, () => { const c = plain(0xcfc5af, 4.5, 3.1); k.box(-24.6, 0, -1.2, 124, 15, 63, c, ROOF); for (const [y, h, t] of [[15, 6, 15], [21, 6, 7], [27, 6, 0], [33, 6, -9], [39, 6, -14], [45, 8, -20]]) k.box(-24.6, y, (t - 33) / 2, 118, h, t + 33, c, CONC); k.box(-87, 0, -27.5, 8, 56, 10, CONC); k.box(37, 0, -27.5, 6, 59, 10, CONC); })),
  landmark('malay-heritage', 'Malay Heritage Centre', 873, -1092, 32, IDS.malay, malay, (k) => k.at(0, 0, 0, 0.575, () => { const y = plain(0xecc95c, 3, 4.4, 0.16), rf = P(0x9a5a44); k.box(-0.9, 0, -3.1, 17.2, 9.2, 27, y); k.box(-1, 0, -4.8, 22.6, 9.2, 11.4, y); k.hip(-0.9, 9.2, -3.1, 19.4, 29, 5, 0.1, rf, rf); k.hip(-1, 9.2, -4.8, 24.8, 13.4, 3.6, 11, rf, rf); k.box(-0.75, 0, 12.9, 7.7, 9, 5.2, y); })),
  landmark('ellison', 'Ellison Building', -190, -1290, 36, IDS.ell, ellison, (k) => { k.prism(R[231927792], 0, 10.4, plain(0xf0ebdc, 2, 4.6)); for (const [x, z] of [[6.4, -22.6], [-7, 23.4]]) k.lathe(x, 10, z, [[2.4, 0], [2.4, 3.4], [1.6, 5], [0, 5.8]], 6, WHITE); }),
  landmark('tan-teng-niah', 'House of Tan Teng Niah', -116, -1556, 22, IDS.tan, tan, (k) => k.at(-4.15, 0, 4.2, -0.64, () => { k.box(0, 0, 0, 14.6, 7.4, 15.4, P(0xe0c878, { pat: 'mosaic', gl: 0x4a9ab0, gw: 1, gh: 1, fw: 0.4 })); k.hip(0, 7.4, 0, 15.6, 16.6, 3.6, 15.6, P(0xc8623c), P(0x3f9a6a), WHITE); k.box(-2, 0, -12, 8, 6, 8.4, P(0x8fd0b8)); })),
  landmark('saleem-centre', 'Saleem Centre', 430, -1840, 145, IDS.mus, bazaar, (k) => { for (const id of [47198841, 178437069, 178437070, 178437071]) k.prism(R[id], 0, 24, P(0xdcd8cc, { pat: 'window', gl: 0x3f7a86, gw: 2.4, gh: 4.2, fw: 0.94, fh: 0.7, lit: 0.9 })); }),
  landmark('tiong-bahru-market', 'Tiong Bahru Market', -2177, 900, 72, IDS.tbm, tbMarket, (k) => { k.prism(R[21297472], 0, 14, P(0xe3dccb, { pat: 'louvre', gl: 0x4a4a44, gw: 2, gh: 2.2, fh: 0.5, lit: 0.8 })); k.cyl(-36, 0, 47, 7.5, 7, 19, 10, WHITE); }),
  landmark('newton', 'Newton Food Centre', -1388, -2110, 42, IDS.newton, newton, (k) => { const rf = P(0x954a50); for (const r of [[-3.1, -20.8, 5.3, -28.5, 17.3, -14.4, 9.4, -6], [-5.9, -20.8, -14.3, -30.7, -28.3, -17.8, -20, -9.1], [-19.2, 11.9, -31.8, 13.1, -33.7, -5.4, -21.1, -6.6], [0.4, 12.7, -16.6, 14.1, -15.2, 31.2, 1.4, 30], [3.6, 12.4, 4.7, 29.7, 20.9, 28.5, 19.8, 11.1], [24.8, 28.2, 34.4, 27.5, 33.5, 10, 23.7, 10.7], [18.8, -13.1, 13.2, -2.9, 29.8, 3.7, 33.6, -6.6]]) { k.prism(r, 0, 4.3, CONC, null); k.loft(grow(r, 1), 4.3, grow(r, -4), 8, rf, rf); } }),
  landmark('bowyer', 'Bowyer Block', -1800, 1443, 26, IDS.bow, bowyer, (k) => k.at(-2.3, 0, 3.9, 1.03, () => { const w = P(0xf1ede1, { glow: 0.16 }); k.box(0, 0, 0, 23, 10.8, 16.8, plain(0xf1ede1, 3.3, 4.8, 0.16), ROOF); k.box(0, 10, 5.4, 5, 11.4, 5, w); k.lathe(0, 21.4, 5.4, [[2.2, 0], [2, 2.4], [1.4, 3.8], [0, 4.4]], 6, P(0x7f9a8c)); k.box(0, 0, 10.8, 8.2, 6, 5, w); })),
];


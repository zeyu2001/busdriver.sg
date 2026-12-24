import type { LandmarkDef } from '../../../core/types';
import { CONC, DARK, GLASSY, GOLD, GRANITE, Kit, P, type Paint, ROOF, type Ring, WHITE, edges, grow, landmark, mid, orient, ringOf, rounded, tint } from './kit';
import { shopfront } from './housing';
import { IDS, R, UOB } from './rings';

const leafRoof = P(0x5f7f3c, { wear: 0.9, r: 1 });
const lobby = P(0x8b8d8c, { pat: 'window', gl: 0x7a6a50, gw: 3.2, gh: 6, fw: 0.94, fh: 0.94, panes: 2, lit: 1, r: 0.4 });
/** Upright fins standing off the walls of a ring, step metres apart. ok(x, z) can leave some out. */
function fins(k: Kit, ring: Ring, y0: number, y1: number, step: number, w: number, d: number, p: Paint, ok: (L: number, x: number, i: number) => boolean = () => true) {
  edges(k, ring, (L, i) => { const n = Math.max(1, Math.round(L / step)); for (let j = 0; j <= n; j++) { const x = -L / 2 + (L * j) / n; if (!ok(L, x, i)) continue; k.g.quad([x - w / 2, y0, d], [x + w / 2, y0, d], [x + w / 2, y1, d], [x - w / 2, y1, d], p); k.g.quad([x - w / 2, y0, 0], [x - w / 2, y0, d], [x - w / 2, y1, d], [x - w / 2, y1, 0], p); k.g.quad([x + w / 2, y0, d], [x + w / 2, y0, 0], [x + w / 2, y1, 0], [x + w / 2, y1, d], p); } }, step * 0.6);
}
/** Entrance: glass doors in a frame under a canopy, with the building's name. */
function entrance(k: Kit, w: number, h: number, sign: string, sw: number, p: Paint, glow = 1) { k.box(0, h, 1.8, w, 0.4, 4.4, p); k.box(0, 0, 0.1, w - 1.2, h, 0.25, tint(lobby, 0x5a5d5e)); for (const s of [1, -1]) k.box(s * (w / 2 - 0.4), 0, 3.5, 0.5, h, 0.5, p); k.card(sign, 0, h + 0.55, 3.9, sw, 0, 0xffffff, glow); }
/** Planted edge along a ring: a trough with bushes and hanging vines. */
function planted(k: Kit, ring: Ring, y: number, step: number, seed: number, vines = true) { edges(k, ring, (L, i) => { const n = Math.max(1, Math.round(L / step)); for (let j = 0; j < n; j++) { const x = -L / 2 + (L * (j + 0.5)) / n, s = seed + i * 13 + j; k.bush(x, y - 0.2, -0.5, step * 1.15, 1.6 + (s % 3) * 0.6, s, 0xffffff, s % 5 === 0 ? 'fern' : 'leaf'); if (vines && !k.lo && s % 2) k.card('vine', x, y - 3, 0.12, step * 0.9, 3.1, 0xffffff, 0, 0.1); } }, step * 0.5); }

// ------------------------------------------------------------------ UOB Plaza
const uobSkin = (seed: number): Paint => P(0xc6c8c8, { pat: 'window', gl: 0x33424e, gw: 2.6, gh: 4, fw: 0.64, fh: 0.58, lit: 0.45, seed, m: 0.15, r: 0.5, wear: 0.25 });
const UOB_POD: Ring = [-28.4, 2.6, -26.9, -14.5, -23.9, -14.2, -22.5, -26, 42.4, -20.7, 42, -11.6, 39.4, -4.2, 40.3, 3.2, 49.7, 14.9, 47.2, 18.9, 46.7, 23.2, 42.9, 22.8, 42.1, 26.9, 37.6, 26.5, 37.2, 30.6, -27.9, 24];
function uob(k: Kit) {
  UOB.forEach(([y0, y1, ...r], i) => { const a = Math.max(y0, 0); k.prism(r, a, y1, uobSkin(i % 5), ROOF, a > 1 ? CONC : undefined); if (!k.lo && (y1 === 280 || y1 === 162 || y1 === 226)) k.band(r, y1 - 1.6, 1.6, 0.25, P(0xd9dada, { m: 0.2, r: 0.5 })); });
  // banking hall lifted on tall columns: people walk through to the river
  const st = P(0xb7b6b0, { r: 0.45, wear: 0.3 }); k.prism(grow(UOB_POD, -5), 0, 15, lobby, null); k.prism(UOB_POD, 15, 32, P(0xbfc0be, { pat: 'window', gl: 0x35444c, gw: 3.2, gh: 5.6, fw: 0.7, fh: 0.6, lit: 0.6, m: 0.1, r: 0.5 }), ROOF, CONC); k.band(UOB_POD, 14.4, 1.5, 0.4, st); k.band(UOB_POD, 31, 1.6, 0.5, st);
  edges(k, grow(UOB_POD, -1.4), (L) => { const n = Math.max(1, Math.round(L / 9)); for (let j = 0; j <= n; j++) k.cyl(-L / 2 + (L * j) / n, 0, 0, 1.15, 1.15, 15, k.lo ? 6 : 14, st, false); }, 14);
  for (const [x, z] of [[-55, -9.5], [58, -2.5]] as [number, number][]) { k.prism(ringOf(8, 17.5, 0.42, x, z), 0, 9, lobby, null); k.band(ringOf(8, 17.5, 0.42, x, z), 8.6, 1.4, 0.8, st); }
  k.at(5, 0, 27.4, -0.08, () => k.card('uob', 0, 27.2, 0.6, 13, 0, 0xffffff, 0.6)); k.at(8, 0, -23.7, 3.06, () => k.card('uob', 0, 27.2, 0.6, 13, 0, 0xffffff, 0.6)); k.lathe(-49, 280, -8.6, [[7, 0], [6.4, 2.5], [0, 3]], 8, P(0xb9bcbc), true);
}

// ------------------------------------------------------------------ OCBC Centre, the "calculator"
function ocbc(k: Kit) {
  const conc = P(0xc4beb0, { wear: 0.9, pat: 'brick', gl: 0xa79f90, gw: 3, gh: 4, fw: 0.015, fh: 0.02 }), key = P(0xb9b3a5, { pat: 'window', gl: 0x2f3a40, gw: 2.1, gh: 3.7, fw: 0.72, fh: 0.62, lit: 0.5, wear: 0.6 }), core = R[335167787];
  k.prism(core, 0, 198, conc, ROOF); k.band(core, 194, 4, 0.5, tint(conc, 0xd0cabc)); k.prism(grow(core, -4), 198, 202, conc, ROOF);
  const blocks = [[16, 76], [85, 136], [142, 188]]; for (const id of [325793729, 335167802]) for (const [a, b] of blocks) { const r = grow(R[id], 0.4); k.prism(r, a, b, key, ROOF, CONC); k.band(r, a, 2.2, 0.35, conc); k.band(r, b - 2.2, 2.2, 0.35, conc); edges(k, r, (L) => { if (L > 20) for (let j = 0; j <= 9; j++) k.box(-L / 2 + (L * j) / 9, a + 2, 0.15, 0.7, b - a - 4, 0.5, conc); }); }
  for (const id of [325793729, 335167802]) edges(k, grow(R[id], 0), (L) => { if (L < 20) return; for (const [a, b] of [[76, 85], [136, 142]]) k.box(0, a, -1.6, L - 3, b - a, 0.5, P(0x2c3336, { m: 0.5, r: 0.3 })); });
  // lower blocks behind, lobby and forecourt
  k.prism(R[407705487], 6, 56, GLASSY(0x43606c, 0.5, 1.6, 3.9, 0x8d9698), ROOF); k.prism(grow(R[407705487], -1.5), -0.3, 6, lobby, null); k.prism(R[407705497], 5, 24, key, ROOF); k.prism(grow(R[407705497], -1.2), -0.3, 5, lobby, null); k.prism(R[407705501], -0.3, 30, P(0xb9b3a5, { pat: 'louvre', gl: 0x3a3e3d, gw: 3, gh: 3, fh: 0.5, lit: 0.4, wear: 0.8 }), ROOF); k.band(R[407705501], 28.6, 1.6, 0.3, conc);
  edges(k, core, (L) => { if (L > 30) { k.box(0, 0, 0.2, 26, 9, 0.6, tint(lobby, 0x6c6a64)); k.box(0, 9, 2.4, 30, 0.8, 5.4, conc); for (const s of [-1, 0, 1]) k.box(s * 11, 0, 4.4, 0.9, 9, 0.9, conc); } }); k.at(0.5, 0, -11.4, 2.67, () => k.card('ocbc', 0, 10.6, 5.3, 13, 0, 0xffffff, 0.8));
}

// ------------------------------------------------------------------ Republic Plaza
const REP: [number, number, Ring][] = [[0, 83, [-18.8, 9.5, -13.8, 4.6, 22.1, 3.4, 27.4, 8.9, 28.4, 41.9, 21.5, 48.6, -12.7, 49.7, -17.7, 44.6]], [83, 181, [-9.1, 4.4, 18.2, 3.6, 27.5, 13.2, 28.3, 38.2, 17.4, 48.8, -8.4, 49.6, -17.9, 39.9, -18.7, 13.7]], [181, 263, [-4.2, 4.3, 13.8, 3.7, 27.7, 17.9, 28.2, 34, 12.8, 48.9, -3.8, 49.4, -18, 34.9, -18.5, 18.2]], [263, 275, [-18.4, 22.4, -18.2, 30, 0.7, 49.3, 8.4, 49, 28, 30.1, 27.8, 22.7, 8.9, 3.9, 0.9, 4.1]]];
function republic(k: Kit) {
  const stone = P(0x8d877c, { r: 0.45, wear: 0.2 }), skin = P(0x8d877c, { pat: 'window', gl: 0x1f2c38, gw: 1.7, gh: 3.95, fw: 0.78, fh: 0.68, lit: 0.45, m: 0.2, r: 0.4, wear: 0.15 }), dark = GLASSY(0x20303e, 0.4, 1.7, 3.95, 0x4a5056, 0.95, 0.9);
  REP.forEach(([a, b, r], t) => { edges(k, r, (L, i) => { const p = i % 2 ? skin : dark; k.g.quad([-L / 2, a ? a : 11, 0], [L / 2, a ? a : 11, 0], [L / 2, b, 0], [-L / 2, b, 0], p, 0, 0, Math.max(1, Math.round(L / 1.7)), Math.round((b - (a || 11)) / 3.95)); if (!k.lo && i % 2) for (const s of [1, -1]) k.box(s * (L / 2 - 0.4), a || 11, 0.2, 0.8, b - (a || 11), 0.5, stone); }); k.cap(r, b, stone); k.band(r, b - 1.5, 1.8, 0.4, stone); if (t === 0) { k.prism(grow(r, -2.5), 0, 11, lobby, null); edges(k, r, (L) => { const n = Math.max(1, Math.round(L / 8)); for (let j = 0; j <= n; j++) k.box(-L / 2 + (L * j) / n, 0, -0.6, 1.6, 11, 1.6, stone); }, 9); k.cap(r, 11, stone, true); } });
  k.lathe(4.8, 275, 26.5, [[17, 0], [17, 4.5], [14, 4.5], [14, 6.5], [0, 7]], 8, [stone, stone, dark, stone], true, 0.39, 6.67);
  const pod: Ring = [19.2, -39, -17.8, -41.8, -22.1, -7.8, -21, 6, 33, 6, 34.7, 4.5, 36.6, 2, 37.2, -1.9, 16.7, -3.3], annex: Ring = [-53.8, -44.1, -19.9, -42, -22.1, -7.8, -55.9, -9.9]; k.prism(pod, 7, 43, skin, ROOF); k.prism(grow(pod, -1.5), 0, 7, lobby, null); k.band(pod, 6.4, 1.2, 0.5, stone); k.prism(annex, 7, 96, dark, ROOF); k.prism(grow(annex, -1.5), 0, 7, lobby, null); k.band(annex, 6.4, 1.2, 0.5, stone); k.band(annex, 95, 1.6, 0.4, stone); fins(k, annex, 8, 95, 6.8, 0.6, 0.5, stone);
  k.at(3, 0, 49.6, -0.03, () => entrance(k, 13, 7.5, 'rep', 10, stone)); k.at(28.4, 0, 26, 1.54, () => entrance(k, 13, 7.5, 'rep', 10, stone));
}

// ------------------------------------------------------------------ CapitaSpring
function capita(k: Kit) {
  const t = R[1157548672], pod = R[1157548671], glass = GLASSY(0x54707c, 0.5, 1.5, 4.1, 0x79858a), fin = P(0xd6d2c8, { m: 0.35, r: 0.42, wear: 0.1 }), slab = P(0xe4e0d6, { wear: 0.3, glow: 0.25 }), inner = grow(t, -5.5);
  k.prism(t, 22, 98, glass, null); k.prism(t, 134, 268, glass, ROOF); k.prism(inner, 98, 134, P(0x8a9088, { pat: 'window', gl: 0x4a5a50, gw: 2.4, gh: 4.5, lit: 0.9 }), null); k.prism(grow(t, -3), 0, 22, lobby, null); k.cap(t, 22, slab, true); k.cap(t, 134, slab, true);
  // green oasis: four spiral floors open to the air, 100 m up
  for (let i = 0; i < 5; i++) { const y = 98 + i * 8.6, r = grow(t, i % 2 ? -1.8 : 0.2); k.prism(r, y - 0.5, y + 0.4, slab, leafRoof, slab); planted(k, r, y + 0.4, k.lo ? 9 : 4.5, 20 + i * 50); if (!k.lo) edges(k, grow(t, -2.6), (L, e) => { for (let j = 0; j < Math.round(L / 9); j++) k.tree(-L / 2 + 4 + j * 9, y + 0.4, 0, 7, i * 40 + e * 9 + j); }, 12); }
  edges(k, grow(t, -1.2), (L) => { const n = Math.round(L / 11); for (let j = 0; j <= n; j++) k.cyl(-L / 2 + (L * j) / n, 98, 0, 0.55, 0.55, 36, 6, slab, false); }, 11);
  // fins run the full height; at the garden, at the foot and at the top some of them are pulled apart
  const st = k.lo ? 4.6 : 2.1, open = (L: number, x: number) => Math.abs(x) > L * 0.36; fins(k, t, 24, 96, st, 0.24, 0.6, fin); fins(k, t, 136, 280, st, 0.24, 0.6, fin); fins(k, t, 96, 136, st, 0.24, 0.6, fin, open); fins(k, t, 9, 24, st * 2, 0.24, 0.6, fin, open);
  k.prism(grow(t, -3), 268, 272, slab, leafRoof); planted(k, grow(t, -1.2), 271, k.lo ? 10 : 5, 900, false); if (!k.lo) for (let i = 0; i < 12; i++) k.tree(-12 + (i % 4) * 9, 272, -8 + Math.floor(i / 4) * 14, 5, 700 + i);
  // eight-storey podium that sweeps back along Market Street
  const pg = grow(pod, -0.8); k.prism(pg, 5.5, 34, P(0xcfcac0, { pat: 'louvre', gl: 0x4c565a, gw: 3, gh: 3.8, fh: 0.5, lit: 0.6 }), leafRoof); k.prism(grow(pod, -2.5), 0, 5.5, shopfront(1), null); k.cap(pg, 5.5, slab, true); for (let y = 5.5; y < 36; y += 7.1) k.band(pg, y, 1.1, 0.8, slab); fins(k, grow(pod, 0.2), 6.6, 34, k.lo ? 7 : 2.4, 0.22, 0.5, fin); for (let i = 0; i < (k.lo ? 4 : 10); i++) k.tree(13 + (i % 2) * 8, 34, -100 + i * 8, 6, 720 + i);
  k.at(9, 0, 42.8, 0.38, () => entrance(k, 12, 6, 'cap', 8, slab)); k.at(23.2, 0, 20, Math.PI / 2, () => entrance(k, 12, 6, 'cap', 8, slab));
}

// ------------------------------------------------------------------ Tanjong Pagar Centre
function guoco(k: Kit) {
  const g = GLASSY(0x4b6674, 0.45, 1.5, 4.2, 0x7d8a90), g2 = GLASSY(0x5d7681, 0.6, 1.5, 3.4, 0x8b979b), wh = P(0xdfe2e2, { m: 0.25, r: 0.4, wear: 0.1, glow: 0.08 }), pod = R[393100849];
  k.prism(R[393100845], 30, 180, g, ROOF); k.prism(R[393100848], 180, 284, g2, ROOF); k.prism(grow(R[393100848], -1), 284, 290, P(0x8f9a9e, { pat: 'louvre', gl: 0x3a4448, gw: 3, gh: 1.2, fh: 0.5, lit: 0.9, glow: 0.2 }), ROOF); k.prism(R[393100850], 30, 98, g2, leafRoof);
  for (const [id, a, b] of [[393100845, 31, 181], [393100848, 181, 285], [393100850, 31, 99]]) { fins(k, R[id], a, b, k.lo ? 9 : 4.5, 0.4, 0.55, wh); for (let y = a + 21; y < b; y += 21) k.band(R[id], y, 0.9, 0.5, wh); k.band(R[id], b - 1.4, 1.5, 0.6, wh); } for (let i = 0; i < 6; i++) k.tree(-50 + i * 6, 98, -8 + (i % 2) * 5, 6, 30 + i);
  // white crystalline podium and the tall glass canopy of the City Room
  k.prism(grow(pod, -2), 0, 6, shopfront(1), null); k.prism(pod, 6, 29, P(0xd9dcdc, { pat: 'window', gl: 0x5c6e76, gw: 4, gh: 5.6, fw: 0.86, fh: 0.8, panes: 3, lit: 0.7, m: 0.2, r: 0.4 }), leafRoof, wh); for (const y of [5.6, 13.2, 21, 28.6]) k.band(pod, y, 1.3, 0.9, wh); edges(k, pod, (L) => { for (let j = 0; j < Math.round(L / 11); j++) k.beam([-L / 2 + j * 11, 6.5, 0.5], [-L / 2 + j * 11 + 5.5, 28.6, 0.5], 0.5, 0.5, wh); }, 20); if (!k.lo) for (let i = 0; i < 14; i++) k.tree(-52 + (i % 7) * 15, 29, i < 7 ? 14 : 20, 6, 60 + i);
  k.at(26, 0, 27, 3.02 - Math.PI, () => { k.box(0, 17, 7, 40, 0.5, 16, P(0xa9c0c8, { m: 0.5, r: 0.15, glow: 0.2 })); for (const s of [-18, -6, 6, 18]) { k.cyl(s, 0, 14, 0.4, 0.4, 17, 8, wh, false); k.beam([s, 16.6, 0], [s, 16.6, 14.5], 0.35, 0.8, wh); } k.card('guoco', 0, 17.7, 15.1, 17, 0, 0xffffff, 1); });
}

// ------------------------------------------------------------------ Marina One
function marinaOne(k: Kit) {
  const g = GLASSY(0x4e6a78, 0.5, 1.6, 4.1, 0x8f9a9e), sun = P(0xdadcd8, { m: 0.3, r: 0.42, wear: 0.1 }), resi = P(0xc9ccca, { pat: 'window', gl: 0x4a5a66, gw: 3.2, gh: 3.35, fw: 0.9, fh: 0.66, panes: 2, lit: 0.45, wear: 0.3 }), white = P(0xe6e6e0, { wear: 0.3 });
  for (const id of [463857945, 463857946]) { const r = R[id]; k.prism(r, 20, 207, g, ROOF); k.prism(grow(r, -2), 0, 20, lobby, null); for (let y = 24; y < 207; y += k.lo ? 33 : 12.4) k.band(r, y, 0.5, 1.2, sun); k.band(r, 200, 7.5, 0.7, P(0xd4d6d2, { pat: 'louvre', gl: 0x687276, gw: 2, gh: 1.2, fh: 0.55, lit: 0.6 })); fins(k, r, 24, 200, k.lo ? 12 : 6.4, 0.25, 0.8, sun); }
  // the green heart: slabs like terraced rice fields on the inner curves of the two office towers
  const inner: Ring = [-30.7, 19.4, -32.8, 34, -25.4, 55.3, -22.9, 65.5, 2, 80, 30, 48, 34, 12, 34.9, -26.2, 20.7, -23.2, -0.2, -17.7, -11.4, -12.9]; for (let i = 0; i < 6; i++) { const y = 6 + i * 6.4, r = rounded(grow(inner, -2.5 - Math.abs(i - 2) * 1.6), 7, 2), hole = rounded(grow(inner, -13 + Math.abs(i - 2) * 1.2), 9, 2); k.prism(r, y - 0.6, y, white, null); k.cap(r, y, leafRoof, false, [hole]); k.cap(r, y - 0.6, white, true, [hole]); k.prism(orient(hole), y - 0.6, y, white, null); planted(k, hole, y, k.lo ? 11 : 5, 300 + i * 40, true); } k.prism(inner, -0.3, 0.12, GRANITE, tint(leafRoof, 0x55753a)); for (let i = 0; i < (k.lo ? 5 : 16); i++) k.tree(-14 + ((i * 11) % 36), 0.1, -4 + ((i * 17) % 58), 11 + (i % 4) * 2, 400 + i);
  for (const id of [463858904, 463858905]) { const r = R[id]; k.prism(r, 5, 141, resi, ROOF); k.prism(grow(r, -0.8), 0, 5, lobby, null); if (!k.lo) for (let y = 18; y < 141; y += 13.4) k.band(r, y, 0.7, 0.4, white); k.band(r, 140, 1.6, 0.3, white); }
  for (const [id, y0, y1] of [[463857949, 0, 22], [941456993, 22, 28], [941456994, 22, 28], [941456996, 22, 28], [941456997, 22, 28], [463857947, 0, 24], [463857948, 0, 24]]) k.prism(R[id], y0, y1, y0 ? white : P(0xcfd2d0, { pat: 'window', gl: 0x5a6a70, gw: 3, gh: 4.4, fw: 0.9, fh: 0.8, lit: 0.8 }), leafRoof, y0 ? white : undefined);
  k.at(10, 0, -78, 2.59, () => entrance(k, 16, 7, 'm1', 9, sun)); k.at(-86, 0, 13, -2.12 + Math.PI * 2, () => entrance(k, 16, 7, 'm1', 9, sun));
}

// ------------------------------------------------------------------ DUO
function duo(k: Kit) {
  const hexR = P(0xcdc6b4, { pat: 'hex', gl: 0x33434c, gw: 3.3, gh: 3.3, fw: 0.2, lit: 0.42, m: 0.25, r: 0.45, wear: 0.15 }), hexO = P(0xc3bba6, { pat: 'hex', gl: 0x2c3d48, gw: 3.3, gh: 3.3, fw: 0.16, lit: 0.5, m: 0.3, r: 0.4, wear: 0.15 }), rim = P(0xd9d2bf, { m: 0.25, r: 0.4, wear: 0.1, glow: 0.12 });
  // hexagon rows are 1.73 cells high, so v has to be stretched to keep the cells regular
  const tower = (id: number, y0: number, y1: number, p: Paint, first: boolean) => { const r = R[id]; let u = 0; const o = orient(r), n = o.length; for (let i = n - 2; i >= 0; i -= 2) { const j = (i + 2) % n, L = Math.hypot(o[j] - o[i], o[j + 1] - o[i + 1]), du = L / p.gw; k.g.quad([o[j], y0, o[j + 1]], [o[i], y0, o[i + 1]], [o[i], y1, o[i + 1]], [o[j], y1, o[j + 1]], p, u, y0 / p.gh, u + du, y1 / p.gh); u += du; } k.cap(r, y1, ROOF); if (!first) k.cap(r, y0, rim, true); k.band(r, y1 - 0.9, 1.2, 0.5, rim); k.band(r, y0, 0.7, 0.4, rim); };
  tower(432375292, 9, 76, hexR, true); tower(432375294, 76, 102, hexR, false); tower(432375288, 102, 193, hexR, false); tower(432375291, 9, 73, hexO, true); tower(432375293, 73, 127, hexO, false); tower(432375289, 127, 185, hexO, false);
  for (const id of [432375292, 432375291]) { k.prism(grow(R[id], -2), 0, 9, lobby, null); k.cap(R[id], 9, rim, true); edges(k, grow(R[id], -0.8), (L) => { if (!k.lo) for (const s of [1, -1]) k.beam([s * L * 0.5, 0, 0], [0, 9, 0], 0.5, 0.6, rim); }, 6); }
  for (const [y, id] of [[76, 432375294], [73, 432375293], [102, 432375288], [127, 432375289]] as [number, number][]) planted(k, grow(R[id], 0.6), y + 0.6, k.lo ? 14 : 7, y, false);
  // retail galleria and low blocks, planted roofs, with round openings echoing the towers
  for (const [id, h] of [[560240327, 14], [560275278, 6], [1075253548, 18], [1075253549, 18], [1075253551, 12], [1075253552, 12], [1075253553, 12]]) { const r = R[id]; k.prism(grow(r, -1), 0, 4.8, shopfront(1), null); k.prism(r, 4.8, h, h > 6 ? tint(hexO, 0xd2cab6) : rim, leafRoof, rim); k.band(r, 4.5, 0.9, 0.9, rim); } k.prism(R[560275084], 11, 13, rim, leafRoof, rim); edges(k, grow(R[560275084], -1), () => k.cyl(0, 0, 0, 0.35, 0.35, 11, 6, rim, false), 8); if (!k.lo) for (let i = 0; i < 16; i++) { const a = R[560275278], j = ((i * 5) % (a.length / 2)) * 2, [mx, mz] = mid(a); k.tree(a[j] + (mx - a[j]) * 0.2, 6, a[j + 1] + (mz - a[j + 1]) * 0.2, 6, i); }
  k.at(47.4, 0, -74.6, 3.0, () => k.card('duo', 0, 5.6, 1.2, 8, 0, 0xffffff, 1)); k.at(-6, 0, 70.5, 0.69, () => k.card('duo', 0, 9.6, 1.0, 9, 0, 0xffffff, 1));
}

// ------------------------------------------------------------------ The Gateway
function gateway(k: Kit) {
  const g = GLASSY(0x2f5a7c, 0.45, 1.5, 4, 0x4f6f86, 0.96, 0.93), st = P(0xb7bcc0, { m: 0.4, r: 0.35 });
  for (const id of [47126588, 47126589]) { const r = R[id]; k.prism(r, 0, 150, g, ROOF); k.band(r, 148.6, 1.6, 0.12, st); const [x, z] = mid(r); k.prism(grow(r, 4), -0.4, 0.35, GRANITE, tint(ROOF, 0xaaa79e)); edges(k, r, (L) => { if (L < 30) return; k.box(0, 5.2, 1.6, 14, 0.4, 4, st); k.box(0, 0, 0.1, 12, 5.2, 0.3, lobby); for (const s of [1, -1]) k.box(s * 6.6, 0, 3.2, 0.4, 5.2, 0.4, st); k.card('gate', 0, 5.75, 3.7, 8, 0, 0xffffff, 1); }); if (!k.lo) for (let i = 0; i < 6; i++) k.palm(x + Math.cos(i) * 34, 0, z + Math.sin(i * 1.7) * 34, 9, i); }
}

// ------------------------------------------------------------------ Parkview Square
/** Robed bronze figure, h metres tall, one arm raised. */
function bronzeMan(k: Kit, x: number, y: number, z: number, h: number, p: Paint) {
  k.lathe(x, y, z, [[0.17, 0], [0.13, 0.25], [0.11, 0.52], [0.165, 0.74], [0.14, 0.81], [0.045, 0.85], [0.075, 0.92], [0.06, 0.99], [0, 1.02]].map(([a, b]) => [a * h, b * h] as [number, number]), k.lo ? 5 : 8, p, false, 0, Math.PI * 2, 1, 0.72);
  k.beam([x + h * 0.13, y + h * 0.76, z], [x + h * 0.24, y + h * 0.98, z + h * 0.08], h * 0.06, h * 0.06, p); k.beam([x - h * 0.14, y + h * 0.77, z], [x - h * 0.17, y + h * 0.5, z + h * 0.09], h * 0.06, h * 0.06, p);
}
function parkview(k: Kit) {
  const st = P(0x8a7a64, { wear: 0.35, r: 0.55, glow: 0.12 }), pale = P(0xa8977c, { wear: 0.3, r: 0.55, glow: 0.2 }), win = P(0x857560, { pat: 'window', gl: 0x33291c, gw: 2.0, gh: 5.4, fw: 0.6, fh: 0.8, lit: 0.6, r: 0.5, wear: 0.3, glow: 0.05 }), bronze = P(0xb07a32, { m: 0.75, r: 0.35, glow: 0.5 });
  const tw = R[560274698], full = R[560274695], [cx, cz] = mid(tw), h = 2.332; // facade faces the plaza to the north-west and Beach Road behind
  k.prism(grow(full, 1), -0.4, 0.8, GRANITE); for (const id of [560274696, 560274697]) { k.prism(R[id], 0.8, 46, win, ROOF); k.band(R[id], 44, 2.6, 0.7, pale); k.band(R[id], 11, 1.2, 0.5, pale); }
  k.prism(tw, 0.8, 112, win, null); k.at(cx, 0, cz, h, () => {
    const W = 27, D = 40.2; // piers run up and end in setbacks, like a 1930s skyscraper
    for (const f of [0, 1, 2, 3]) k.at(0, 0, 0, (f * Math.PI) / 2, () => { const w = f % 2 ? D : W, d = f % 2 ? W : D, n = f % 2 ? 8 : 6; for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * w, big = i % 2 === 0; k.box(x, 0.8, d / 2 + (big ? 0.5 : 0.25), big ? 1.7 : 0.9, big ? 118 : 110, big ? 1.4 : 0.8, big ? pale : st); if (big) { k.lathe(x, 118.8, d / 2 + 0.5, [[1.0, 0], [0.8, 1.6], [0.3, 2.2], [0, 4]], 4, bronze, true, 0.785, 7.07); } } k.box(0, 10.5, d / 2 + 0.9, w + 1, 1.4, 1.2, pale); });
    k.box(0, 112, 0, W, 3, D, pale, ROOF); let y = 115; for (const [w, d, hh] of [[23, 34, 11], [18, 27, 9], [12, 19, 7]]) { k.box(0, y, 0, w, hh, d, win, ROOF); k.box(0, y + hh - 1.2, 0, w + 0.9, 1.4, d + 0.9, pale, ROOF); for (const a of [1, -1]) for (const b of [1, -1]) { k.box((a * w) / 2, y, (b * d) / 2, 1.8, hh + 2.6, 1.8, pale); k.lathe((a * w) / 2, y + hh + 2.6, (b * d) / 2, [[0.9, 0], [0.4, 1.2], [0, 3]], 4, bronze, true, 0.785, 7.07); } y += hh; }
    k.box(0, y, 0, 8, 2.4, 13, pale); k.lathe(0, y + 2.4, 0, [[2.6, 0], [2.2, 1.4], [1.2, 2.2], [0.8, 3.8], [0.1, 9]], 8, bronze, true);
    // sculpted figures holding lamps on the shoulders of the tower
    for (const a of [1, -1]) for (const b of [1, -1]) k.at((a * W) / 2, 112, (b * D) / 2, 0, () => { bronzeMan(k, 0, 3, 0, 7.6, bronze); k.lathe(1.9, 10.4, 0.6, [[0, 0], [1, 0.6], [1.1, 1.4], [0.6, 2.2], [0, 2.4]], 8, P(0xf4dca0, { glow: 1 })); });
    for (const s of [1, -1]) k.at((s * W) / 2, 0, 0, (s * Math.PI) / 2, () => { for (const e of [1, -1]) k.box(e * 6.7, 0.8, 1.4, 0.6, 18, 2.76, pale); k.box(0, 18.8, 1.45, 14.6, 0.9, 3, pale); k.arch(0, 0.8, 2.8, 14, 18, 8, 9.5, 5.5, 'round', 1.2, pale, bronze, P(0x4a3a24, { pat: 'lattice', gl: 0xc08a3c, gw: 1, gh: 1, lit: 1, m: 0.4 }), 0, bronze); k.box(0, 0.8, 1.6, 5, 5, 0.4, lobby); k.box(0, 0.3, 4, 18, 0.5, 5, GRANITE); k.box(0, 15.95, 2.82, 12, 1.5, 0.1, DARK); k.card('park', 0, 16.2, 2.95, 11, 0, 0xffffff, 1); for (const e of [1, -1]) k.lathe(e * 8.2, 0.8, 4.6, [[0.9, 0], [0.6, 0.6], [0.35, 1], [0.3, 4], [0.7, 4.4], [0.9, 5], [0, 6]], 8, bronze); });
  });
  // formal plaza with clipped hedges and bronze figures on pedestals
  const pl: Ring = [-1.2, 40.6, -20.4, 22.2, 21.9, -21.7, 0.6, -53.7, -11.4, -55.7, -52.3, -8.5, -50.2, -0.1]; k.prism(pl, -0.4, 0.3, GRANITE, P(0xb3a894, { pat: 'brick', gl: 0x7e7360, gw: 2, gh: 2, fw: 0.04, fh: 0.04 })); k.at(-20, 0, -17, 0.806, () => { for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const z = -14 + i * 9; k.box(s * 11, 0.3, z, 2, 1.8, 2, st); bronzeMan(k, s * 11, 2.1, z, 2.5, bronze); k.box(s * 15.5, 0.3, z, 3, 1.1, 7, P(0x44632e, { wear: 0.9 })); } k.cyl(0, 0.3, 0, 5, 5, 0.6, 20, st); k.cyl(0, 0.9, 0, 4.4, 4.4, 0.06, 20, P(0x3f6470, { m: 0.6, r: 0.1 })); k.lathe(0, 0.9, 0, [[0.9, 0], [0.4, 1], [0.4, 2.6], [1.6, 3], [1.5, 3.2], [0.2, 3.3], [0.1, 5]], 10, bronze); });
}
const farR = (k: Kit, id: number, a: number, b: number, p: Paint) => k.prism(R[id].length > 36 ? R[id].filter((_, i) => i % 4 < 2) : R[id], a, b, p);

export const cbd: LandmarkDef[] = [
  landmark('uob', 'UOB Plaza', -150, 840, 85, IDS.uob, uob, (k) => { k.prism(ringOf(8, 21.5, 0.42, -50, -8.6), 0, 226, uobSkin(1)); k.prism(ringOf(8, 18.5, 0.1, -50, -8.6), 226, 280, uobSkin(1)); k.prism(ringOf(8, 18.5, 0.42, 58, -2.5), 0, 162, uobSkin(2)); k.prism(UOB_POD, 0, 32, CONC); }),
  landmark('ocbc', 'OCBC Centre', -298, 857, 90, IDS.ocbc, ocbc, (k) => { farR(k, 335167787, 0, 198, tint(CONC, 0xc4beb0)); for (const id of [325793729, 335167802]) for (const [a, b] of [[16, 76], [85, 136], [142, 188]]) k.prism(grow(R[id], 0.6), a, b, P(0xaca698, { pat: 'window', gl: 0x2f3a40, gw: 2.1, gh: 3.7, fw: 0.72, fh: 0.62, lit: 0.5 }), CONC, CONC); farR(k, 407705487, 0, 56, GLASSY(0x43606c)); farR(k, 407705497, 0, 24, CONC); farR(k, 407705501, 0, 30, CONC); }),
  landmark('republic', 'Republic Plaza', -125, 1080, 75, IDS.rep, republic, (k) => { for (const [a, b, r] of REP) k.prism(r, a, b, P(0x7d786e, { pat: 'window', gl: 0x1f2c38, gw: 1.7, gh: 3.95, fw: 0.82, fh: 0.72, lit: 0.45, m: 0.3, r: 0.4 })); k.box(-36, 0, -26, 34, 96, 33, GLASSY(0x20303e), ROOF); k.box(0, 0, -20, 38, 43, 42, CONC, ROOF); }),
  landmark('capitaspring', 'CapitaSpring', -217, 998, 120, IDS.cap, capita, (k) => { const g = GLASSY(0x6e8389, 0.5, 1.5, 4.1, 0xbdbdb5, 0.6, 0.95), t = R[1157548672]; k.prism(t, 0, 98, g); k.prism(grow(t, -4), 98, 134, leafRoof); k.prism(t, 134, 278, g, leafRoof, CONC); farR(k, 1157548671, 0, 34, P(0xcfcac0, { pat: 'louvre', gl: 0x4c565a, gw: 3, gh: 3.8, fh: 0.5 })); }),
  landmark('tanjong-pagar-centre', 'Tanjong Pagar Centre', -720, 1765, 85, IDS.guoco, guoco, (k) => { farR(k, 393100845, 0, 180, GLASSY(0x4b6674)); farR(k, 393100848, 180, 290, GLASSY(0x5d7681)); farR(k, 393100850, 0, 98, GLASSY(0x5d7681)); farR(k, 393100849, 0, 29, WHITE); }),
  landmark('marina-one', 'Marina One', 102, 1716, 150, IDS.m1, marinaOne, (k) => { farR(k, 463857945, 0, 207, GLASSY(0x4e6a78)); farR(k, 463857946, 0, 207, GLASSY(0x4e6a78)); farR(k, 463858904, 0, 141, P(0xc9ccca, { pat: 'window', gl: 0x4a5a66, gw: 3.2, gh: 3.35, fw: 0.9, fh: 0.66 })); farR(k, 463858905, 0, 141, P(0xc9ccca, { pat: 'window', gl: 0x4a5a66, gw: 3.2, gh: 3.35, fw: 0.9, fh: 0.66 })); }),
  landmark('duo', 'DUO', 690, -720, 165, IDS.duo, duo, (k) => { const p = P(0xcdc6b4, { pat: 'hex', gl: 0x33434c, gw: 3.3, gh: 3.3, fw: 0.2, lit: 0.42 }); for (const [id, a, b] of [[432375292, 0, 76], [432375294, 76, 102], [432375288, 102, 193], [432375291, 0, 73], [432375293, 73, 127], [432375289, 127, 185]]) farR(k, id, a, b, p); }),
  landmark('gateway', 'The Gateway', 790, -650, 95, IDS.gateway, gateway, (k) => { for (const id of [47126588, 47126589]) k.prism(R[id], 0, 150, GLASSY(0x2f5a7c, 0.45, 1.5, 4, 0x4f6f86, 0.96, 0.93)); }),
  landmark('parkview', 'Parkview Square', 625, -790, 70, IDS.parkview, parkview, (k) => { const p = P(0x857560, { pat: 'window', gl: 0x33291c, gw: 2, gh: 5.4, fw: 0.6, fh: 0.8, lit: 0.6, glow: 0.05 }), [x, z] = mid(R[560274698]); k.prism(R[560274698], 0, 115, p); k.prism(R[560274695], 0, 46, p); k.at(x, 0, z, 2.332, () => { k.box(0, 115, 0, 22, 14, 33, p); k.box(0, 129, 0, 14, 13, 22, p); k.lathe(0, 142, 0, [[4, 0], [0, 9]], 4, GOLD, true); }); }),
];


// Tall and modern: Raffles City with The Stamford, Suntec City and its fountain, National Library, Bras Basah Complex; then the small ones: Fort Canning gate and lighthouse, Clarke Quay canopies.
import type { LandmarkDef } from '../../../core/types';
import { K, Kit, ROOF, art, disc, landmark, offset, rect, sty, text, type Sty } from './kit';
import { R } from './rings';
import { S, SALE, W, edges, fascia, looks, mallBase, pinnacle, roofKit } from './common';

const T = {
  rc: text('RAFFLES CITY', 330, 46, '#1c5a9c', '', '700 %px Arial, sans-serif'), st: text('THE STAMFORD', 330, 40, '#ffffff', '', '600 %px Arial, sans-serif'), sun: text('SUNTEC CITY', 330, 46, '#ffffff', '', '700 %px Arial, sans-serif'), conv: text('CONVENTION & EXHIBITION CENTRE', 330, 30, '#ffffff', '', '700 %px Arial, sans-serif'),
  nlb: text('NATIONAL LIBRARY', 330, 40, '#ffffff', '', '600 %px Arial, sans-serif'), bbc: text('BRAS BASAH COMPLEX', 330, 34, '#ffffff', '#8a3b2a', '700 %px Arial, sans-serif'), cq: text('CLARKE QUAY', 240, 38, '#ffffff', '', '800 %px Arial, sans-serif'),
  five: art(72, 72, (c) => { const cs = ['#d8432f', '#f0a92e', '#3f8f52', '#2f7fb0', '#7b4a9a']; cs.forEach((q, i) => { c.fillStyle = q; c.beginPath(); c.ellipse(12 + i * 12, 40 - [6, 14, 18, 14, 4][i] / 2, 4.6, 14 + [6, 14, 18, 14, 4][i] / 2, 0, 0, 7); c.fill(); }); }),
  mural: art(110, 170, (c, w, h) => { c.fillStyle = '#e9c98c'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9583a'; c.beginPath(); c.arc(w * 0.68, h * 0.24, 24, 0, 7); c.fill(); c.fillStyle = '#2f5f6b'; c.fillRect(0, h * 0.72, w, h * 0.28); c.fillStyle = '#3b2a22'; c.beginPath(); c.arc(w * 0.4, h * 0.36, 12, 0, 7); c.fill(); c.fillRect(w * 0.27, h * 0.44, 30, 58); c.strokeStyle = '#f7ead0'; c.lineWidth = 4; c.beginPath(); c.moveTo(w * 0.2, h * 0.62); c.lineTo(w * 0.86, h * 0.44); c.stroke(); c.fillStyle = '#8a4a24'; c.beginPath(); c.ellipse(w * 0.6, h * 0.56, 17, 10, -0.4, 0, 7); c.fill(); c.fillStyle = '#f7ead0'; for (let i = 0; i < 5; i++) c.fillRect(10 + i * 19, h * 0.86, 13, 16); }),
};
const alu = sty(0xdfe1e0, K.METAL, { a: 0.6, b: 0.32, g: 0.25 });

// ------------------------------------------------------------------ Raffles City and The Stamford
function stamford(k: Kit) {
  const { p, s, f, r } = R.stam, white = sty(0xe9e8e3, K.BALC, { cw: 3.5, ch: 2.95, a: 0.4, b: 0.1, p: 7 }), slab = sty(0xe9e8e3, K.WALL, { g: 0.12 });
  mallBase(k, p, 6.6, alu, { cw: 5.5, every: 11, from: 2, pier: alu }); k.skirt(p, 6.6, 12.4, sty(0xdfe1e0, K.CURT, { cw: 2.2, ch: 5.8, a: 0.9, b: 0.06, p: 0 })); k.skirt(p, 12.4, 30, sty(0xd9dbda, K.METAL, { a: 1, b: 0.45, g: 0.25 })); k.lid(p, 30, ROOF); for (const [y, h, o] of [[6.4, 0.5, 2.4], [12.2, 0.7, 0.5], [21, 0.3, 0.15], [29.4, 1.2, 0.5]]) k.band(p, y, h, o, alu);
  edges(p, (x0, z0, x1, z1, L, h) => { if (L < 40) return; const n = Math.floor(L / 13); k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => {
    for (let i = 0; i < n; i++) { const x = -L / 2 + ((i + 0.5) * L) / n; if (i % 3 === 1) { k.wall(x - 4.4, 0.16, x + 4.4, 0.16, 14.4, 27.6, sty(0xdfe1e0, K.CURT, { cw: 1.7, ch: 3.3, a: 0.96, b: 0.06, p: 0 })); for (const e of [-1, 1]) k.box(x + e * 4.6, 14, 0.15, 0.4, 14, 0.5, alu); } else if (i % 3 === 0 && L > 60) k.sign(SALE[(i / 3) % 3], x, 20.8, 0.3, 6.4); }
    if (L > 60) { const x = -L * 0.5 + ((Math.floor(n / 3) * 3 - 1 + 0.5) * L) / n; k.box(x, 13.6, 0.9, 13, 9, 0.9, S.dark, true); k.wall(x - 6.1, 1.38, x + 6.1, 1.38, 14, 22.2, sty(0, K.SCREEN)); k.sign(T.rc, x, 26, 0.35, 12.5); }
  }); });
  // atrium roof between the towers
  k.at(2, -2, 0.6, () => k.lathe(0, 0, [[17, 30], [17, 32], [9, 38], [0, 39.5]], 4, sty(0xdfe5e6, K.CURT, { cw: 2.4, ch: 2.4, a: 1, b: 0.08, p: 4 }), Math.PI / 4, Math.PI * 2.25, true));
  // 73 storeys, all balconies; plant floors break the shaft into bundles
  k.skirt(s, 30, 219, white); k.lid(s, 219, ROOF); for (const y of [30, 88, 147, 205]) { k.skirt(offset(s, 0.12), y, y + 4.2, sty(0xb9bab7, K.FINS, { a: 0.22, b: 0.45 })); k.band(s, y - 0.4, 0.6, 0.9, slab); k.band(s, y + 4.1, 0.6, 0.9, slab); } if (k.hi) for (let y = 37; y < 218; y += 5.9) if (Math.abs(((y - 30) % 58.6) - 2) > 4) k.band(s, y, 0.35, 0.55, slab);
  k.band(s, 218, 1.8, 0.7, slab); const c0 = offset(s, -4); k.skirt(c0, 219, 226, sty(0xdcdcd8, K.FINS, { a: 0.3, b: 0.35, g: 0.3 })); k.lid(c0, 226, ROOF); k.band(c0, 225, 1.1, 0.4, slab); if (k.hi) for (let i = 0; i < 3; i++) k.cyl(-8 + i * 4, 226, 56 + i * 2, 0.14, 0.05, 9, 5, S.steel);
  k.at(-32.6, 55, -1.5, () => k.sign(T.st, 0, 222.4, -3.2, 17));
  k.skirt(f, 30, 84, white); k.lid(f, 84, ROOF); k.band(f, 83.4, 1.4, 0.7, slab); if (k.hi) for (let y = 38; y < 83; y += 5.9) k.band(f, y, 0.35, 0.55, slab); const f2 = offset(f, -3.5); k.skirt(f2, 84, 88, alu); k.lid(f2, 88, ROOF);
  const strip = sty(0xd2d5d6, K.WIN, { cw: 1.5, ch: 3.9, a: 1, b: 0.42, p: 5 }); k.skirt(r, 30, 154, strip); k.lid(r, 154, ROOF); k.band(r, 151, 3.4, 0.4, alu); k.band(r, 88, 2.6, 0.25, alu);
}

// ------------------------------------------------------------------ Suntec City
function suntec(k: Kit) {
  const q = R.sun, stone = sty(0xd6cdbd, K.STONE, { a: 0.6, b: 0.4, g: 0.25 }), gl: Sty = sty(0xd2ccc0, K.CURT, { cw: 1.6, ch: 3.95, a: 0.62, b: 0.1, p: 6 }), trim = sty(0xe2ddd2, K.METAL, { a: 0.5, b: 0.3, g: 0.4 });
  const face = (ring: number[], y0: number, y1: number) => { k.skirt(ring, y0, y1, gl); k.lid(ring, y1, ROOF); k.band(ring, y1 - 1.6, 1.9, 0.5, trim); };
  for (const [t, m, c] of [[q.t1, q.m1, q.c1], [q.t2, q.m2, q.c2], [q.t3, q.m3, q.c3], [q.t4, q.m4, q.c4]]) {
    face(t, 14, 90); face(m, 90, 150); face(c, 150, 176); const top = offset(c, -1.5); k.skirt(top, 176, 181, sty(0xe6e2d8, K.FINS, { a: 0.2, b: 0.4, g: 0.8 })); k.lid(top, 181, ROOF); for (const y of [34, 54, 74]) k.band(t, y, 0.8, 0.35, trim); for (const y of [110, 130]) k.band(m, y, 0.8, 0.35, trim);
    edges(t, (x0, z0, x1, z1, L, h) => { if (L > 38) k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => { k.box(0, 14, 0.25, 5.2, 74, 0.7, stone); k.wall(-1.7, 0.64, 1.7, 0.64, 18, 86, { ...gl, cw: 1.7, a: 0.9, p: 5 }); }); }); // stone rib up each broad side
  }
  face(q.t5, 14, 72); for (const y of [34, 54]) k.band(q.t5, y, 0.8, 0.35, trim);
  for (const [i, p] of [q.p1, q.p2, q.p3, q.p4].entries()) { mallBase(k, p, 6.4, stone, { cw: 5.5, every: 14, from: i * 3, pier: k.hi && i < 2 ? stone : null }); k.skirt(p, 6.4, 11, sty(0xd6cdbd, K.CURT, { cw: 2.4, ch: 4.6, a: 0.85, b: 0.07, p: 6 })); k.skirt(p, 11, 20, stone); k.lid(p, 20, ROOF); k.band(p, 6.1, 0.5, 1.8, trim); k.band(p, 19.2, 1.2, 0.5, trim); if (k.hi) k.band(p, 15, 0.3, 0.15, trim); }
  k.skirt(q.dr, 0, 6, sty(0xd6cdbd, K.SHOP, { cw: 5, ch: 6 })); k.skirt(q.dr, 6, 33, sty(0xd8d3c7, K.CURT, { cw: 2, ch: 4.5, a: 0.8, b: 0.08, p: 6 })); k.lid(q.dr, 33, ROOF); k.band(q.dr, 32, 1.6, 0.8, trim);
  // convention centre: glazed base, stone box, light screens, rows of roof lanterns
  mallBase(k, q.cv, 7.5, stone, { cw: 7, every: 30, from: 5, pier: null }); k.skirt(q.cv, 7.5, 15, sty(0xdcd6ca, K.CURT, { cw: 2.5, ch: 3.75, a: 0.9, b: 0.06, p: 6 })); k.skirt(q.cv, 15, 30, sty(0xd9d2c4, K.STONE, { a: 1, b: 0.6, g: 0.3 })); k.lid(q.cv, 30, ROOF); k.band(q.cv, 7.2, 0.6, 3, trim); k.band(q.cv, 14.8, 0.7, 0.6, trim); k.band(q.cv, 29.2, 1.6, 0.8, trim);
  edges(q.cv, (x0, z0, x1, z1, L, h) => { if (L > 100) k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => { const near = looks(h, 2.62, 0.4); if (near || looks(h, 1.05, 0.5)) { k.box(0, 15.6, 0.7, 33, 13, 1.1, S.dark, true); k.wall(-16, 1.28, 16, 1.28, 16.2, 28, sty(0, K.SCREEN)); k.sign(T.conv, 34, 24, 0.3, 26); k.sign(T.five, 34, 19.4, 0.3, 5); } for (let i = 0; i < Math.floor(L / 14); i++) { const x = -L / 2 + 7 + i * 14; if (Math.abs(x) > 17) k.box(x, 15.4, 0.3, 1.2, 13.8, 0.8, stone); } }); });
  k.at(-160, 130, 1.05, () => { const n = k.d(7, 3), m = k.d(6, 3); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) k.roof(-76 + ((i + 0.5) * 146) / n, -46 + ((j + 0.5) * 116) / m, 104 / n, 82 / m, 30, 3.6, 0, sty(0xc9d0d0, K.CURT, { cw: 1.6, ch: 1.6, a: 1, b: 0.1, p: 4 })); });
  edges(q.p2, (x0, z0, x1, z1, L, h) => { if (L > 55) k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => { k.sign(T.sun, 0, 16.4, 0.6, 16); k.sign(SALE[0], 16, 14.6, 0.3, 4.4); k.sign(SALE[2], -16, 14.6, 0.3, 4.4); }); });
  // Fountain of Wealth: a bronze ring on four leaning legs, water falling inwards from the rim
  k.at(30.4, -5.3, 0.5, () => {
    const br = sty(0x8a6236, K.METAL, { a: 0.8, b: 0.5, g: 1 }), n = k.d(40, 20); k.lathe(0, 0, [[15.2, 7.2], [17.2, 6.4], [17.8, 7.4], [16.4, 8.6], [15.2, 7.9], [15.2, 7.2]], n, br);
    for (let i = 0; i < 4; i++) k.at(0, 0, Math.PI / 4 + (i * Math.PI) / 2, () => { k.bar([-1.4, 0, 21], [-0.5, 7.3, 16.8], 1.3, br, 6); k.bar([1.4, 0, 21], [0.5, 7.3, 16.8], 1.3, br, 6); k.box(0, 0, 21, 5.6, 0.7, 2.6, stone); });
    k.lathe(0, 0, [[19.4, 0], [19.4, 0.55], [18.4, 0.55], [18.4, 0.3]], n, stone); k.lid(disc(0, 0, 18.4, n), 0.32, sty(0x4f8790, K.WATER)); const w = sty(0xcfe3e6, K.WATER); for (let i = 0; i < n; i += 1) { const a0 = (i / n) * 6.2832, a1 = a0 + (6.2832 / n) * 0.5; k.lathe(0, 0, [[15.3, 7.2], [13.8, 5.4], [12.6, 0.35]], 1, w, a0, a1); k.use(w); const P = (a: number, r: number, y: number): [number, number, number] => [Math.sin(a) * r, y, Math.cos(a) * r]; k.quad(P(a1, 12.6, 0.35), P(a0, 12.6, 0.35), P(a0, 13.8, 5.4), P(a1, 13.8, 5.4)); k.quad(P(a1, 13.8, 5.4), P(a0, 13.8, 5.4), P(a0, 15.3, 7.2), P(a1, 15.3, 7.2)); }
    k.cyl(0, 0.3, 0, 0.5, 0.16, 4.6, 8, w); for (let i = 0; i < k.d(8, 4); i++) { const a = (i * 6.2832) / k.d(8, 4); k.bar([Math.sin(a) * 3.4, 0.3, Math.cos(a) * 3.4], [Math.sin(a) * 1.8, 3, Math.cos(a) * 1.8], 0.22, w, 4); } k.lathe(0, 0, [[23.5, 0.02], [19.4, 0.03]], n, S.pave);
  });
}

// ------------------------------------------------------------------ National Library
function library(k: Kit) {
  const white = sty(0xeef0ee, K.METAL, { a: 0.5, b: 0.5, g: 0.35 }), gl = sty(0xd4dadb, K.CURT, { cw: 1.7, ch: 5.1, a: 0.82, b: 0.06, p: 0 }), core = sty(0xcac7be, K.STONE, { a: 0.5, b: 0.35, g: 0.3 }); k.at(0, 0, 0.94, () => {
    const a = [-15.9, 37.5, -15.1, 39.3, 65.9, 39.4, 79.8, 33.8, 81.7, 28.8, 80.2, 19.8, 78.6, 17.1, 67.9, 12.2, -14.6, 9], b = [-14.2, -2, 67.6, -2, 67.5, -8.1, 77.2, -42, 82.7, -49.9, 75.9, -54.7, 53.2, -62.1, 26.4, -54.1, -13.3, -56];
    for (const [r, y1] of [[a, 88], [b, 95]] as const) { k.skirt(offset(r, -4.5), 0, 13, sty(0xd8dcdc, K.CURT, { cw: 2, ch: 4.3, a: 0.94, b: 0.05, p: 4, g: 0.3 })); k.lid(r, 13, white, false); k.skirt(r, 13, y1, gl); k.lid(r, y1, ROOF); edges(r, (x0, z0, x1, z1, L) => { const n = Math.floor(L / 9); for (let i = 0; i <= n; i++) { const t = n ? 0.04 + (i / n) * 0.92 : 0.5, z = z0 + (z1 - z0) * t * 0.98; k.cyl(Math.min(x0 + (x1 - x0) * t * 0.98, 75.5 - z * 0.05), 0, z, 0.55, 0.55, 13, k.d(10, 6), white); } });
      for (let y = 13, i = 0; y < y1; y += k.d(5.1, 10.2), i++) k.band(r, y, 0.42, i % 3 === 2 ? 2.6 : 1.5, white); k.band(r, y1 - 0.6, 1, 3, white); }
    // stair cores, glass street between the blocks with bridges, viewing pod on the roof
    k.box(-10, 0, 3.4, 12, 100, 11, core); k.box(58, 0, 4, 9, 97, 14, core); k.wall(66, 9, 66, -2, 13, 86, { ...gl, a: 0.95 }); k.wall(-15.8, -2, -15.8, 9, 0, 88, { ...gl, a: 0.95 }); k.lid([-14, 9, 66, 9, 66, -2, -14, -2], 88, sty(0xd5dcdd, K.CURT, { cw: 2.4, ch: 2.4, a: 1, b: 0.08, p: 4 })); for (let y = 24; y < 86; y += 10.2) k.box(20, y, 3.5, 5, 3.2, 11, white, true);
    k.lathe(34, -30, [[14, 95], [15, 96], [15, 101], [13, 102], [0, 102.6]], k.d(24, 12), { ...gl, cw: 2, ch: 5, a: 0.96, g: 0.5 }); k.box(20, 95, -30, 40, 0.6, 24, white); k.sign(T.nlb, 24, 14.6, 43.6, 22); k.box(24, 12.4, 41.5, 60, 0.5, 5, white, true); k.box(26.5, 0.02, 24, 93, 0.06, 38, S.pave); // columns and paving stay off Middle Road
    for (const x of [6, 20, 46]) k.sign(SALE[x === 20 ? 2 : 1], x, 6.4, 35, 3);
  });
}

// ------------------------------------------------------------------ Bras Basah Complex
function brasbasah(k: Kit) {
  const { p, a, b } = R.bbc, cream = sty(0xe6dcc6, K.WALL, { g: 0.2 }), rust = sty(0xa9573b, K.WALL, { g: 0.2 }); mallBase(k, p, 5, cream, { cw: 4.5, every: 6.5, from: 1, pier: rust }); k.skirt(p, 5, 20, sty(0xe6dcc6, K.BALC, { cw: 4.4, ch: 3.75, a: 0.34, b: 0.1, p: 7 })); k.lid(p, 20, ROOF); for (const y of [4.7, 8.6, 12.4, 16.2]) k.band(p, y, 0.4, 1.3, cream); k.band(p, 19.4, 1.3, 0.8, rust);
  edges(p, (x0, z0, x1, z1, L, h) => { if (L < 45) return; fascia(k, x0, z0, x1, z1, 9.6, 9, 7, 1.36, 4); fascia(k, x0, z0, x1, z1, 13.4, 13, 2, 1.36, 4); k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => k.sign(T.bbc, 0, 18, 0.95, 16)); });
  for (const s of [a, b]) { edges(s, (x0, z0, x1, z1, L) => { const end = L > 9 && L < 11.5; k.wall(x0, z0, x1, z1, 20, 23, sty(0xb9b2a2, K.FINS, { a: 0.9, b: 0.75 })); if (L < 3) k.wall(x0, z0, x1, z1, 23, 75, rust); else k.wall(x0, z0, x1, z1, 23, 75, end ? cream : sty(0xe6dcc6, K.WIN, { cw: 3.1, ch: 2.75, a: 0.62, b: 0.46, p: 7 })); if (end) { const h = Math.atan2(-(z1 - z0), x1 - x0); k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => { k.sign(T.mural, 0, 58, 0.1, 9.4, 0, 26); k.box(0, 23, 0.1, 1.2, 20, 0.3, rust); }); } });
    k.lid(s, 75, ROOF); for (let y = 23; y < 75; y += k.d(5.5, 16.5)) k.band(s, y, 0.4, 0.4, cream); k.band(s, 74.6, 1.4, 0.7, rust); const n = s.length / 2; let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += s[i * 2] / n; cz += s[i * 2 + 1] / n; } roofKit(k, cx, cz, 75, -0.675, 24, 7); }
}

// ------------------------------------------------------------------ Fort Canning gate and lighthouse
function canning(k: Kit) {
  const w = sty(0xeae5d6, K.STONE, { a: 0.24, b: 0.12, g: 0.9 }), t = sty(0xeeeade, K.WALL, { g: 0.9 }); k.at(6.3, -0.25, -0.25, () => {
    k.face(-3.4, 1.5, 3.4, 1.5, 0, 6.6, w, [{ x: 3.4, w: 3.3, y: 0, h: 4.9, k: 2, back: null }], { d: 1.5, trim: t, tw: 0.35 }); k.face(3.4, -1.5, -3.4, -1.5, 0, 6.6, w, [{ x: 3.4, w: 3.3, y: 0, h: 4.9, k: 2, back: null }], { d: 1.5, trim: t, tw: 0.35 }); k.lid(rect(0, 0, 6.8, 3), 6.6, t); k.pediment(0, 1.35, 7, 5.4, 1.7, 0.5, t, w);
    for (const e of [-1, 1]) { const x = e * 4.7; k.lathe(x, 0, [[2, 0], [2, 0.6], [1.7, 0.7], [1.7, 7.6], [2.05, 7.9], [2.05, 8.5]], 8, w, Math.PI / 8, Math.PI * 2.125, true); k.lid(disc(x, 0, 2, 8), 8.3, S.step); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + Math.PI / 8; k.box(x + Math.sin(a) * 1.8, 8.5, Math.cos(a) * 1.8, 0.6, 0.7, 0.6, t); if (k.hi && i % 2) k.at(x, 0, a - Math.PI / 8, () => { k.box(0, 3, 1.6, 0.5, 2.2, 0.12, W.dark); k.box(0, 2.8, 1.62, 0.8, 0.2, 0.2, t); }); } pinnacle(k, x, 0, 8.3, 0.7, 3, t); }
    for (const e of [-1, 1]) { k.box(e * 10, 0, 0, 7, 2.2, 0.6, w); k.box(e * 10, 2.2, 0, 7.2, 0.25, 0.8, t); }
  });
}
function lighthouse(k: Kit) {
  const w = sty(0xf0eee7, K.WALL, { g: 1 }), n = k.d(24, 12), red = sty(0xb2352b, K.METAL, { a: 0.4, b: 0.4, g: 0.5 }); k.at(0, 0.7, 0, () => {
    k.lathe(0, 0, [[6.8, 0], [6.8, 0.6], [6.3, 0.6], [6.3, 0.9]], n, S.step); k.lid(disc(0, 0, 6.8, n), 0.6, S.pave); k.lathe(0, 0, [[2.5, 0.6], [2.35, 1.2], [1.75, 8.6], [2.5, 9.1], [2.5, 9.4]], n, w); k.lid(disc(0, 0, 2.5, n), 9.4, S.step); k.lathe(0, 0, [[2.4, 9.4], [2.4, 10.4]], n, { ...w, s: K.RAIL }); k.lathe(0, 0, [[1.25, 9.4], [1.25, 9.9]], n, w); k.lathe(0, 0, [[1.2, 9.9], [1.2, 11.7]], k.d(12, 8), sty(0xe9efe9, K.CURT, { cw: 0.9, ch: 0.9, a: 1, b: 0.09, p: 4 })); k.lathe(0, 0, [[0.5, 10], [0.62, 10.8], [0.5, 11.5]], 10, sty(0xffe2a0, K.LAMP)); k.lathe(0, 0, [[1.15, 11.55], [1.55, 11.7], [1.4, 12], [0.5, 12.9], [0.2, 13.1], [0.2, 13.5], [0, 13.7]], n, red);
    for (const [a, y] of [[0.6, 3.6], [2.7, 5.4], [4.8, 7]]) k.at(0, 0, a, () => { const r = 2.35 - (y - 1.2) * 0.08; k.box(0, y, r - 0.1, 0.6, 0.95, 0.3, w); k.wall(-0.2, r + 0.07, 0.2, r + 0.07, y + 0.12, y + 0.82, W.dark); }); k.at(0, 0, -0.6, () => { k.box(0, 0.6, 2.2, 1.5, 2.5, 0.5, w); k.wall(-0.5, 2.47, 0.5, 2.47, 0.6, 2.8, W.door); });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832; k.cyl(Math.sin(a) * 6.5, 0.6, Math.cos(a) * 6.5, 0.05, 0.05, 1, 5, S.steel); } k.lathe(0, 0, [[6.53, 1.52], [6.53, 1.6]], n, S.steel);
  });
}

// ------------------------------------------------------------------ Clarke Quay canopies
function clarke(k: Kit) {
  const steel = sty(0xdfe4e6, K.METAL, { a: 1, b: 1, g: 0.6 }), skin = sty(0xe4eaec, K.FILM);
  const umbrella = (x: number, z: number, r: number, y: number) => { const n = k.d(12, 8); k.cyl(x, 0, z, 0.32, 0.22, y - 4, k.d(8, 5), steel); for (let i = 0; i < k.d(6, 4); i++) { const a = (i * 6.2832) / k.d(6, 4); k.bar([x, y - 4.2, z], [x + Math.sin(a) * r * 0.62, y - 0.5, z + Math.cos(a) * r * 0.62], 0.16, steel, 4); } k.lathe(x, z, [[0.4, y - 1.6], [r * 0.45, y - 0.7], [r, y + 0.4]], n, skin); k.lathe(x, z, [[r, y + 0.4], [r * 0.98, y + 0.75], [r * 0.45, y + 0.2], [0, y - 0.6]], n, skin); };
  const along = (pts: number[], step: number, fn: (x: number, z: number, i: number, a: number) => void) => { let c = 0; for (let i = 0; i + 3 < pts.length; i += 2) { const dx = pts[i + 2] - pts[i], dz = pts[i + 3] - pts[i + 1], L = Math.hypot(dx, dz), n = Math.round(L / step); for (let j = 0; j < n; j++) fn(pts[i] + (dx * (j + 0.5)) / n, pts[i + 1] + (dz * (j + 0.5)) / n, c++, Math.atan2(dx, dz)); } };
  for (const s of [[-45, -120, -88, -5, -125, 85], [-160, -35, -88, -5, -17, 32]]) along(s, 14.5, (x, z, i) => { if (Math.hypot(x + 88, z + 5) > 8) umbrella(x, z, 6.4, 16.6 + (i % 2) * 0.9); }); umbrella(-88, -5, 9.5, 19.5);
  const cs = [0x3f9a8c, 0xe07a3a, 0x5b6fb8, 0xc94f6d, 0xe3b23c]; along([-20, 36, -62, 67, -122, 91], 8.4, (x, z, i, a) => { const st = sty(cs[i % 5], K.WALL, { g: 1 }), y = 4.3 + (i % 3) * 0.55; k.at(x, z, a, () => { k.cyl(0, 0, 0, 0.16, 0.12, y, 7, steel); for (const e of [-1, 0, 1]) k.bar([0, y - 1.4, 0], [Math.cos(e * 2.1) * 1.9, y, Math.sin(e * 2.1) * 1.9], 0.1, steel, 4); k.lathe(0, 0, [[0, y - 0.1], [2.9, y + 0.12]], k.d(14, 8), st); k.lathe(0, 0, [[2.9, y + 0.12], [2.95, y + 0.34], [0, y + 0.2]], k.d(14, 8), st); if (k.hi) { k.cyl(1.1, 0, 0.2, 0.05, 0.05, 0.74, 5, steel); k.cyl(1.1, 0.72, 0.2, 0.5, 0.5, 0.05, 10, S.steel, true); k.lathe(0, 0, [[3.2, 0.02], [3.2, 0.14], [0, 0.14]], 14, sty(0x9a7a54, K.PAVE)); } }); });
  k.at(-17, 30, 1.1, () => { for (const x of [-4.2, 4.2]) k.cyl(x, 0, 0, 0.2, 0.16, 6.4, 8, steel); k.box(0, 5, 0, 9.4, 1.8, 0.4, S.dark, true); k.sign(T.cq, 0, 5.9, 0.24, 8.4); k.sign(T.cq, 0, 5.9, -0.24, 8.4, Math.PI); });
}

const tower = (c: number, cw: number, ch: number, a: number, p: number) => sty(c, K.CURT, { cw, ch, a, b: 0.1, p });
export const marina: LandmarkDef[] = [
  landmark('stamford', 'Raffles City and The Stamford', 165, -90, 130, [39487263, 172364973, 172364974, 172364975], stamford, (k) => { const w = sty(0xe9e8e3, K.BALC, { cw: 3.5, ch: 2.95, a: 0.4, b: 0.1, p: 7 }); k.prism(R.stam.p, 0, 30, alu); k.prism(R.stam.s, 30, 226, w); k.prism(R.stam.f, 30, 86, w); k.prism(R.stam.r, 30, 154, sty(0xd2d5d6, K.WIN, { cw: 1.5, ch: 3.9, a: 1, b: 0.42, p: 5 })); }),
  landmark('suntec', 'Suntec City and Fountain of Wealth', 740, -190, 300, [46595137, 46595145, 46595146, 46595147, 46595148, 102938119, 393090489, 393210508, 393210509, 492114727, 46594818, 172373825, 172373826, 172373827, 393090483, 393090484, 393090485, 393090486, 393090487, 741937828, 741937829, 741937830, 741937831, 741937832, 6802333, 460430417, 460430418, 460430419, 460430420, 393090403, 393090406, 393090408, 393090409, 393090410, 393090414, 393090416, 393090418, 393090419, 393090422, 393090426, 393090429, 393090431, 393090439, 393090451, 393090454, 393090455, 393090456, 393090457, 393090458, 393090459, 393090468, 393090470, 393090471, 393090474, 393090476, 393090478, 393090481, 463425266, 463425278, 463425281, 463425292, 463425293, 463425294, 463425295, 463425296, 463425297, 463425298, 463425299, 463425303, 463425304, 463425305, 463425306], suntec, (k) => { const q = R.sun, g = tower(0xd2ccc0, 1.6, 3.95, 0.62, 6); for (const [t, m, c] of [[q.t1, q.m1, q.c1], [q.t2, q.m2, q.c2], [q.t3, q.m3, q.c3], [q.t4, q.m4, q.c4]]) { k.prism(t, 0, 90, g); k.prism(m, 90, 150, g); k.prism(c, 150, 181, g); } k.prism(q.t5, 0, 72, g); for (const p of [q.p4, q.p3]) k.prism(p, 0, 20, S.cream); k.prism(q.cv, 0, 31, S.cream); k.lathe(30.4, -5.3, [[15, 7], [17.6, 7], [17, 8.5]], 14, sty(0x8a6236)); }),
  landmark('nlb', 'National Library', 240, -480, 95, [44414539], library, (k) => k.prism(R.nlb.m, 0, 95, tower(0xe4e8e8, 1.7, 5.1, 0.72, 0))),
  landmark('brasbasah', 'Bras Basah Complex', 150, -420, 105, [44414531, 164177282, 164177283, 935032527], brasbasah, (k) => { k.prism(R.bbc.p, 0, 20, sty(0xe6dcc6, K.BALC, { cw: 4.4, ch: 3.75, a: 0.34, b: 0.1, p: 7 })); for (const s of [R.bbc.a, R.bbc.b]) k.prism(s, 20, 75, sty(0xe6dcc6, K.WIN, { cw: 3.1, ch: 2.75, a: 0.62, b: 0.46, p: 7 })); }),
  landmark('canninggate', 'Fort Canning Gate', -690, -218, 20, [688185418], canning),
  landmark('canninglight', 'Fort Canning Lighthouse', -471, 98, 9, [465136070], lighthouse),
  landmark('clarkequay', 'Clarke Quay canopies', -640, 300, 180, [], clarke),
];

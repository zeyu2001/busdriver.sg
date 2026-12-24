// Orchard Road: ION, Tang Plaza, Wisma Atria, Ngee Ann City, 313, Orchard Gateway, Orchard Central, Plaza Singapura, The Cathay, Istana gate.
import type { LandmarkDef } from '../../../core/types';
import { K, Kit, ROOF, art, disc, landmark, offset, offsetLine, out, rect, soften, sty, text, type Sty } from './kit';
import { R } from './rings';
import { IRON, S, SALE, SHOPS, bollards, edges, fascia, looks, mallBase, roofKit } from './common';

const T = {
  ion: text('ION ORCHARD', 420, 62, '#5b3a9e', '', '400 %px "Helvetica Neue", Arial, sans-serif'), tang: text('TANG PLAZA', 330, 58, '#c8202b', '', '700 %px Georgia, "Times New Roman", serif'), tangV: art(56, 210, (c, w, h) => { c.fillStyle = '#b01c24'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e9c46a'; c.lineWidth = 4; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#f6e3b0'; c.font = '700 38px Georgia, serif'; c.textAlign = 'center'; 'TANG'.split('').forEach((t, i) => c.fillText(t, w / 2, 48 + i * 45)); }),
  nac: text('NGEE ANN CITY', 420, 50, '#f3dfb0', '', '600 %px Georgia, "Times New Roman", serif'), wis: text('WISMA ATRIA', 360, 50, '#ffffff', '', '700 %px Arial, sans-serif'), s313: text('313@somerset', 330, 54, '#ffffff', '', '700 %px Arial, sans-serif'), gate: text('orchardgateway', 330, 50, '#ffffff', '', '400 %px Arial, sans-serif'), oc: text('orchard central', 330, 50, '#ffffff', '', '700 %px Arial, sans-serif'),
  psr: text('PLAZA SINGAPURA', 420, 50, '#c22a2a', '', '800 %px Arial, sans-serif'), cat: text('THE CATHAY', 330, 54, '#fff0cf', '', '700 %px "Arial Narrow", Arial, sans-serif'),
  catV: art(48, 250, (c, w, h) => { c.fillStyle = '#7c1f1b'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe9b8'; c.font = '800 38px Arial, sans-serif'; c.textAlign = 'center'; 'CATHAY'.split('').forEach((t, i) => c.fillText(t, w / 2, 42 + i * 40)); }),
  arms: art(100, 100, (c) => { const g = '#d9ae4a'; c.fillStyle = g; c.beginPath(); c.moveTo(28, 22); c.lineTo(72, 22); c.lineTo(72, 58); c.quadraticCurveTo(70, 76, 50, 86); c.quadraticCurveTo(30, 76, 28, 58); c.fill(); c.fillStyle = '#b3262b'; c.beginPath(); c.moveTo(33, 27); c.lineTo(67, 27); c.lineTo(67, 58); c.quadraticCurveTo(64, 72, 50, 80); c.quadraticCurveTo(36, 72, 33, 58); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(50, 48, 11, 0, 7); c.fill(); c.fillStyle = '#b3262b'; c.beginPath(); c.arc(55, 46, 10.5, 0, 7); c.fill(); c.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const a = -1.57 + (i * 6.283) / 5; c.beginPath(); c.arc(55 + Math.cos(a) * 5, 47 + Math.sin(a) * 5, 1.7, 0, 7); c.fill(); } c.fillStyle = g; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(50 + s * 31, 54, 8, 24, s * 0.25, 0, 7); c.fill(); c.beginPath(); c.arc(50 + s * 30, 26, 8, 0, 7); c.fill(); } c.fillRect(18, 86, 64, 7); }),
  istana: text('ISTANA', 150, 34, '#6b5426', '#efe8d6', '600 %px Georgia, serif'),
};
const slabs = (k: Kit, ring: number[], y0: number, step: number, n: number, h: number, o: number, s: Sty) => { for (let i = 0; i < n; i++) k.band(ring, y0 + i * step, h, o, s); };

// ------------------------------------------------------------------ ION
/** Billowing glass skin along a line of x,z points: leans and bulges, wavy top edge. */
function sail(k: Kit, line: number[], y0: number, top: (t: number) => number, bulge: number, rows: number, st: Sty) {
  const m = line.length / 2, cum = [0]; let L = 0; for (let i = 1; i < m; i++) cum.push((L += Math.hypot(line[i * 2] - line[i * 2 - 2], line[i * 2 + 1] - line[i * 2 - 1]))); k.use(st); const ids: number[] = [];
  const pt = (i: number, j: number) => { const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1), dx = line[b * 2] - line[a * 2], dz = line[b * 2 + 1] - line[a * 2 + 1], l = Math.hypot(dx, dz) || 1, t = cum[i] / L, v = j / rows, edge = Math.min(1, 6 * t, 6 * (1 - t)), o = edge * bulge * (Math.sin(v * 2.6) + 0.5 * Math.sin(v * 5 + t * 17) + 0.35 * Math.sin(t * 29)); return [line[i * 2] - (dz / l) * o, y0 + (top(t) - y0) * v, line[i * 2 + 1] + (dx / l) * o]; };
  for (let i = 0; i < m; i++) for (let j = 0; j <= rows; j++) { const p = pt(i, j), a = pt(Math.max(0, i - 1), j), b = pt(Math.min(m - 1, i + 1), j), c = pt(i, Math.max(0, j - 1)), d = pt(i, Math.min(rows, j + 1)); const ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = d[0] - c[0], fy = d[1] - c[1], fz = d[2] - c[2]; ids.push(k.vert(p[0], p[1], p[2], ey * fz - ez * fy, ez * fx - ex * fz, ex * fy - ey * fx, cum[i] / 2.6, (p[1] - y0) / 2.6)); }
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < rows; j++) { const p = ids[i * (rows + 1) + j], q = ids[(i + 1) * (rows + 1) + j], r = q + 1, s = p + 1; k.tri(p, q, r); k.tri(p, r, s); }
  return (i: number, j: number) => pt(i, j);
}
function ion(k: Kit) {
  const g = R.ion.g, white = sty(0xeef0ef, K.METAL, { a: 0.5, b: 0.5, g: 0.35 }), skin = sty(0xd8dfe4, K.SKIN, { p: 4 });
  mallBase(k, g, 6.6, sty(0xe8e6e0, K.METAL, { a: 0.45, b: 0.3 }), { cw: 6, every: 11, from: 1, pier: white });
  // back and sides: calm glass; the Orchard and Paterson sides get the sail
  const m = g.length / 2, front: number[] = [], back: number[] = []; let s0 = -1; edges(g, (_a, _b, _c, _d, _L, h, i) => { if (s0 < 0 && looks(h, 2.62, 1.75) && !looks(out(...([g[((i + m - 1) % m) * 2], g[((i + m - 1) % m) * 2 + 1], g[i * 2], g[i * 2 + 1]] as [number, number, number, number])), 2.62, 1.75)) s0 = i; });
  let n = 0; for (; n < m; n++) { const i = (s0 + n) % m, j = (i + 1) % m, h = out(g[i * 2], g[i * 2 + 1], g[j * 2], g[j * 2 + 1]); front.push(g[i * 2], g[i * 2 + 1]); if (g[i * 2 + 1] > -2 && n > 4 && !looks(h, 2.62, 1.2)) break; }
  for (let q = n; q <= m; q++) { const i = (s0 + q) % m; back.push(g[i * 2], g[i * 2 + 1]); }
  k.skirt(back, 6.6, 23, sty(0xdfe3e4, K.CURT, { cw: 2.2, ch: 5.4, a: 0.86, b: 0.05, p: 4 }), { open: true }); k.band(back, 23, 0.9, 0.7, white, true);
  const line: number[] = []; for (let i = 0; i + 3 < front.length; i += 2) { const dx = front[i + 2] - front[i], dz = front[i + 3] - front[i + 1], c = Math.max(1, Math.round(Math.hypot(dx, dz) / k.d(2.4, 6))); for (let j = 0; j < c; j++) line.push(front[i] + (dx * j) / c, front[i + 1] + (dz * j) / c); } line.push(front[front.length - 2], front[front.length - 1]);
  const top = (t: number) => 23.5 + 3.2 * Math.sin(t * 6.283 * 1.5 + 0.6) + 1.6 * Math.sin(t * 6.283 * 4); const rows = k.d(9, 3); const pt = sail(k, line, 6.6, top, 1.5, rows, skin);
  const lm = line.length / 2; // white ribs that flow over the skin, and its top and bottom hems
  for (const j of k.hi ? [0, rows / 3, (rows * 2) / 3, rows] : [0, rows]) for (let i = 0; i < lm - 1; i++) { const a = pt(i, j), b = pt(i + 1, j); k.bar([a[0], a[1], a[2]], [b[0], b[1], b[2]], j === 0 || j === rows ? 0.55 : 0.28, white); }
  k.lid(g, 22.6, S.green); k.lid(offset(g, -5), 22.9, ROOF);
  // LED wall facing Orchard Road
  k.at(36, -46, Math.PI + 0.02, () => { k.box(0, 8.4, 1.1, 27, 13.2, 1.4, white); k.wall(-12.9, 1.86, 12.9, 1.86, 9, 21, sty(0, K.SCREEN)); }); k.at(-49.4, -56, 2.45, () => k.box(0, 0, -1, 7, 24, 3, white));
  // canopy: a leaf of glass over the forecourt on branching trunks
  const raw: number[] = []; for (let i = 0; i < R.ion.c.length; i += 2) if (R.ion.c[i] < 20) raw.push(R.ion.c[i], R.ion.c[i + 1]); const c = soften(raw, 1), co = offset(c, 0.6); k.lid(co, 18.4, sty(0xe9edee, K.SKIN, { cw: 2, p: 4 })); k.lid(co, 17.5, sty(0xdfe5e8, K.SKIN, { p: 4 }), false); k.skirt(co, 17.5, 18.4, white);
  for (const [x, z, r] of [[-34, -57, 0], [-19, -61, 1.3], [-4, -57, 0.5], [9, -51, 2.2]] as const) { k.cyl(x, 0, z, 0.5, 0.34, 7.5, k.d(10, 6), white); const nb = k.d(5, 3); for (let i = 0; i < nb; i++) { const a = r + (i / nb) * 6.283; k.bar([x, 7.2, z], [x + Math.cos(a) * 4.4, 17.6, z + Math.sin(a) * 3.4], 0.3, white, 5); } }
  // the little glass bubble over the station stairs
  k.at(-3, -60, 0, () => { k.lathe(0, 0, k.hi ? [[6.6, 0], [6.8, 1.5], [6, 3.4], [4, 4.7], [0, 5.3]] : [[6.6, 0], [6, 3.4], [0, 5.3]], k.d(16, 8), sty(0xe5eaec, K.CURT, { cw: 1.7, ch: 1.4, a: 0.98, b: 0.09, p: 0 })); k.box(0, 0, -6.6, 5, 2.9, 1.2, white); k.wall(2.2, -7.25, -2.2, -7.25, 0, 2.5, sty(0xffffff, K.SHOP, { cw: 4.4, ch: 2.5 })); });
  // The Orchard Residences
  const t = soften(R.ion.t, 1), glass = sty(0xdcdad2, K.CURT, { cw: 1.7, ch: 3.4, a: 0.74, b: 0.1, p: 0 }); k.skirt(t, 22.6, 205, glass); k.lid(t, 205, ROOF); const tr = offset(t, -1.6); k.skirt(tr, 205, 212, sty(0xe6e4dc, K.CURT, { cw: 1.7, ch: 7, a: 0.97, b: 0.08, p: 4 })); k.lid(tr, 212, ROOF);
  slabs(k, t, 38, 34, k.d(5, 2), 1.6, 0.5, white); if (k.hi) { const tm = t.length / 2; for (let i = 0; i < tm; i += 3) k.bar([t[i * 2], 22.6, t[i * 2 + 1]], [t[i * 2], 210, t[i * 2 + 1]], 0.4, white); }
  { const tm = t.length / 2, i0 = Math.floor(tm * 0.1), seg: number[] = []; for (let i = 0; i < tm * 0.42; i++) { const j = (i0 + i) % tm; seg.push(t[j * 2], t[j * 2 + 1]); } const o2 = offsetLine(seg, 0.25); k.skirt(o2, 200, 218, sty(0xe8ecec, K.CURT, { cw: 1.7, ch: 3.6, a: 0.95, b: 0.1, p: 4 }), { open: true }); k.skirt(offsetLine(seg, -0.3).reverse().reduce<number[]>((q, v, i, a) => (i % 2 ? (q.push(v, a[i - 1]), q) : q), []), 205, 218, white, { open: true }); k.band(seg, 217.6, 0.7, 0.6, white, true); }
  k.at(5.6, -56.9, 2.66, () => { k.box(0, 18.3, 0.1, 19, 0.45, 0.4, white); k.sign(T.ion, 0, 20, 0.3, 18); }); k.at(-59.5, -31.5, out(-52.1, -47.9, -58.3, -31.6) + Math.PI, () => k.sign(T.ion, 0, 25.4, 1, 14));
  bollards(k, -30, -70, 30, -58, 2.4);
}

// ------------------------------------------------------------------ Tang Plaza
/** Eight-sided Chinese roof: concave slopes, corners that flick up, gold ridges. */
function pagoda(k: Kit, cx: number, cz: number, y: number, h: number, r0: number, r1: number, lift: number, rot: number, tile: Sty) {
  const nu = k.d(8, 4), nv = k.d(5, 3); for (let s = 0; s < 8; s++) {
    const a0 = rot + (s * Math.PI) / 4, a1 = a0 + Math.PI / 4; k.use(tile); const ids: number[] = []; const p = (u: number, v: number): [number, number, number] => { const r = r0 + (r1 - r0) * v, cv = v * v * 0.55 + v * 0.45, c = Math.abs(u * 2 - 1), l = lift * c ** 5 * (1 - v) ** 2, ext = 1 + 0.06 * c ** 5 * (1 - v); const x = (Math.sin(a0) * (1 - u) + Math.sin(a1) * u) * r * ext, z = (Math.cos(a0) * (1 - u) + Math.cos(a1) * u) * r * ext; return [cx + x, y + h * cv + l, cz + z]; };
    const am = (a0 + a1) / 2; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const v = j / nv, q = p(i / nu, v), sl = h * (1.1 * v + 0.45), run = (r0 - r1) * 0.924; ids.push(k.vert(...q, Math.sin(am) * sl, run, Math.cos(am) * sl, (i / nu - 0.5) * (r0 + (r1 - r0) * v) * 0.765, v * Math.hypot(h, run))); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const b = ids[j * (nu + 1) + i]; const c = ids[j * (nu + 1) + i + 1], d = ids[(j + 1) * (nu + 1) + i + 1], e = ids[(j + 1) * (nu + 1) + i]; k.tri(b, c, d); k.tri(b, d, e); }
    k.use({ ...S.white, c: 0xb23b2c, g: 0.8 }); const e0 = p(0, 0), e1 = p(0.5, 0), e2 = p(1, 0), q1 = 0.8; for (const [a, b] of [[e0, e1], [e1, e2]]) { k.quad([a[0] * 1, a[1] - 0.6, a[2]], [b[0], b[1] - 0.6, b[2]], b, a); k.quad([cx + (a[0] - cx) * q1, y + 0.2, cz + (a[2] - cz) * q1], [cx + (b[0] - cx) * q1, y + 0.2, cz + (b[2] - cz) * q1], [b[0], b[1] - 0.6, b[2]], [a[0], a[1] - 0.6, a[2]]); }
    for (let j = 0; j < nv; j++) { const a = p(0, j / nv), b = p(0, (j + 1) / nv); k.bar([a[0], a[1] + 0.15, a[2]], [b[0], b[1] + 0.15, b[2]], 0.5, sty(0x2a6b49, K.WALL, { g: 0.3 })); } const c0 = p(0, 0); k.bar(c0, [cx + (c0[0] - cx) * 1.05, c0[1] + 1.1, cz + (c0[2] - cz) * 1.05], 0.4, S.gold);
  }
}
function tangs(k: Kit) {
  const { p, t, i: inner } = R.tangs, cream = sty(0xe9dfc8, K.STONE, { a: 0.4, b: 0.22, g: 0.25 }), red = sty(0xa8231f, K.WALL, { g: 0.7 }), green = S.tileGreen;
  const road = (h: number) => looks(h, -0.48, 0.5) || looks(h, -1.25, 0.6); const up = 21;
  edges(inner, (x0, z0, x1, z1, L, h) => {
    if (!road(h)) { k.wall(x0, z0, x1, z1, -1, up, sty(0xe3dac4, K.WIN, { cw: 5, ch: 5.2, a: 0.5, b: 0.3, p: 7 })); return; }
    k.wall(x0, z0, x1, z1, 0, 5.2, sty(0xe9dfc8, K.SHOP, { cw: 5.5, ch: 5.2 })); k.wall(x0, z0, x1, z1, 5.2, 8.4, cream); if (L < 12) { k.wall(x0, z0, x1, z1, 8.4, up, cream); return; }
    const n = Math.round(L / 6.4); k.bays(x0, z0, x1, z1, 8.4, up, cream, n, [{ w: 4, y: 9.4, h: 9.6, back: sty(0xb79a5c, K.CURT, { cw: 1, ch: 1.9, a: 0.95, b: 0.09, p: 3 }) }], { d: 0.5, trim: red, tw: 0.25 });
    // Banners hang on the wall's own window bays, so each covers one window whole; the short side keeps clear of the blade sign.
    k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => { for (let i = n % 2 ? 1 : 3; i < n; i += 4) k.sign(SALE[(i >> 2) % 3], -L / 2 + (i + 0.5) * (L / n), 14.2, 0.3, 4.5, 0, 10); });
  });
  k.lid(inner, up, ROOF);
  edges(p, (x0, z0, x1, z1, L, h) => { // arcade eave on red columns, then the roof-line eave above
    if (!road(h) || L < 10) return; k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => {
      const n = Math.round(L / 6.4); for (let i = 0; i <= n; i++) { const x = (-L / 2 + 0.6) + (i / n) * (L - 1.2); k.col(x, -0.7, 0, 5.4, 0.42, red); if (k.hi) { k.bar([x, 4.3, -0.7], [x, 5.5, 0.35], 0.22, S.gold); k.sign(SHOPS[(i * 3) % SHOPS.length], x, 4.6, 0.55, 2.4); } }
      k.box(0, 5.4, -2.2, L + 0.6, 0.5, 4.2, sty(0x9c2a22, K.WALL, { g: 0.6 }), true); k.use(green); k.quad([-L / 2 - 1, 5.8, 1], [L / 2 + 1, 5.8, 1], [L / 2, 8.6, -4], [-L / 2, 8.6, -4]); k.use(red); k.quad([-L / 2 - 1, 5.45, 1], [L / 2 + 1, 5.45, 1], [L / 2 + 1, 5.8, 1], [-L / 2 - 1, 5.8, 1]);
    });
  });
  { const w = offset(inner, 1.5), hi2 = offset(inner, -2.6), m = w.length / 2; k.use(green); for (let i = 0; i < m; i++) { const j = (i + 1) % m, h = out(w[i * 2], w[i * 2 + 1], w[j * 2], w[j * 2 + 1]); if (!road(h)) continue; k.use(green); k.quad([w[i * 2], up - 0.2, w[i * 2 + 1]], [w[j * 2], up - 0.2, w[j * 2 + 1]], [hi2[j * 2], up + 3.4, hi2[j * 2 + 1]], [hi2[i * 2], up + 3.4, hi2[i * 2 + 1]]); k.use(red); k.quad([w[i * 2], up - 0.7, w[i * 2 + 1]], [w[j * 2], up - 0.7, w[j * 2 + 1]], [w[j * 2], up - 0.2, w[j * 2 + 1]], [w[i * 2], up - 0.2, w[i * 2 + 1]]); k.quad([inner[i * 2], up - 0.7, inner[i * 2 + 1]], [inner[j * 2], up - 0.7, inner[j * 2 + 1]], [w[j * 2], up - 0.7, w[j * 2 + 1]], [w[i * 2], up - 0.7, w[i * 2 + 1]]); k.bar([hi2[i * 2], up + 3.4, hi2[i * 2 + 1]], [hi2[j * 2], up + 3.4, hi2[j * 2 + 1]], 0.7, sty(0x2a6b49)); k.bar([w[i * 2], up - 0.2, w[i * 2 + 1]], [w[i * 2] * 1.02, up + 1.1, w[i * 2 + 1] * 1.02], 0.4, S.gold); } }
  k.at(34, -4, 0, () => k.cyl(5.8, up, -14, 9.3, 9.3, 3, k.d(20, 10), sty(0xe3dac4, K.FINS, { a: 0.1, b: 0.3 }), true));
  // hotel tower: star-shaped plan, window strips, then the pagoda crown
  const wall = sty(0xe8dcc2, K.WIN, { cw: 2.5, ch: 3.05, a: 0.7, b: 0.58, p: 3, g: 0.15 }), cx = -11.4, cz = 0.4; k.skirt(t, up, 92, wall); k.band(t, 91.2, 1.6, 0.9, red); k.band(t, up + 5, 1, 0.5, red); k.lid(t, 92.8, ROOF);
  const oct = disc(cx, cz, 17.5, 8); k.skirt(oct, 92.8, 99.4, sty(0x7a5a3a, K.CURT, { cw: 1.6, ch: 6.6, a: 0.97, b: 0.12, p: 3, g: 0.6 }), { crisp: true }); for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.2832, r = 20.6 - 0.8 * Math.abs(Math.sin(a * 4)); k.cyl(cx + Math.sin(a) * r, 92.8, cz + Math.cos(a) * r, 0.5, 0.45, 6.8, k.d(8, 5), red); }
  pagoda(k, cx, cz, 99.2, 7.5, 28, 15, 2.6, 0, green); const o2 = disc(cx, cz, 15.2, 8); k.skirt(o2, 105, 109.4, sty(0xf0e6cc, K.CURT, { cw: 1.5, ch: 4.4, a: 0.9, b: 0.25, p: 3, g: 1 }), { crisp: true }); k.band(o2, 106.2, 0.5, 0.35, red);
  pagoda(k, cx, cz, 109, 11, 21, 0.6, 2.3, 0, green); k.lathe(cx, cz, [[1.3, 119.6], [1.7, 120.6], [0.7, 121.4], [1, 122.2], [0.25, 123], [0, 126]], 10, sty(0xd8a93c, K.WALL, { g: 1 }));
  k.at(-72.5, 2, -1.27, () => { k.box(0, 7.6, 2.4, 0.5, 14, 3.6, red); for (const r of [-1, 1]) k.sign(T.tangV, r * 0.3, 14.6, 2.4, 3.4, (r * Math.PI) / 2); }); { const h = out(-79.3, 18.2, 38.1, 79.9); k.at((-79.3 - 1.9) / 2, 38, h, () => k.sign(T.tang, 6, 19.4, 0.5, 15)); }
}

// ------------------------------------------------------------------ Wisma Atria
function wisma(k: Kit) {
  const { p, t0, t1, t2 } = R.wisma, white = sty(0xe4e8ea, K.METAL, { a: 0.45, b: 0.3, g: 0.3 }), blue = sty(0xdfe8ee, K.CURT, { cw: 1.6, ch: 2.3, a: 0.97, b: 0.07, p: 1 });
  edges(p, (x0, z0, x1, z1, L, h) => {
    if (!looks(h, 2.66, 0.35) || L < 60) { k.wall(x0, z0, x1, z1, -1, 21, sty(0xcfd6da, K.CURT, { cw: 3, ch: 4.4, a: 0.6, b: 0.06, p: 0 })); return; }
    k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => {
      const l = -L / 2, r = L / 2; k.wall(l, -5, r, -5, 0, 5.2, sty(0xe4e8ea, K.SHOP, { cw: 6, ch: 5.2 })); fascia(k, l, -5, r, -5, 4.7, 9, 4, 0.2); k.shade = 0.9; k.use(white); k.quad([l, 5.6, -5], [r, 5.6, -5], [r, 5.6, 0], [l, 5.6, 0]); k.shade = 1; k.use(S.lamp); for (let x = l + 4; x < r - 3; x += 7) k.quad([x - 0.5, 5.58, -3], [x + 0.5, 5.58, -3], [x + 0.5, 5.58, -2], [x - 0.5, 5.58, -2]);
      const n = 17; for (let i = 0; i <= n; i++) k.cyl(l + 0.8 + (i / n) * (L - 1.6), 0, -0.7, 0.34, 0.34, 5.6, k.d(12, 6), white);
      // crystal front: facets lean in and out by turns
      const m = 15; for (let i = 0; i < m; i++) { const a = l + (i / m) * L, b = l + ((i + 1) / m) * L, za = i % 2 ? 1.5 : 0.1, zb = i % 2 ? 0.1 : 1.5; k.wall(a, za, b, zb, 5.6, 19.5 + (i % 3), blue); k.bar([a, 5.6, za], [a, 19.5 + (i % 3), za], 0.22, white); k.use(white); k.quad([a, 5.6, -0.2], [b, 5.6, -0.2], [b, 5.6, zb], [a, 5.6, za]); }
      k.box(0, 5.2, 0.2, L, 0.5, 1, white, true); k.box(-L * 0.23, 5.6, 1.5, 17, 13, 1.6, white, true); k.wall(-L * 0.23 - 8, 2.36, -L * 0.23 + 8, 2.36, 6.4, 17.8, sty(0, K.SCREEN)); k.sign(T.wis, L * 0.18, 14.6, 4.8, 17); k.sign(T.wis, L * 0.18, 4.4, 0.4, 8);
      k.box(L * 0.18, 4.9, 1.6, 12, 0.35, 5, white, true); k.wall(L * 0.18 - 5, -4.8, L * 0.18 + 5, -4.8, 0, 4.4, S.glassDk);
    });
  });
  k.lid(p, 20.6, ROOF); k.band(p, 20.4, 0.7, 0.2, white); roofKit(k, -35, -8, 20.6, 0.48, 34, 20);
  const of = sty(0xc6d2dc, K.CURT, { cw: 1.5, ch: 3.9, a: 0.58, b: 0.07, p: 1 }); k.prism(t0, 20.6, 68, of); k.prism(t1, 68, 76, of); k.prism(t2, 76, 85, of); k.band(t0, 67.4, 0.9, 0.5, white); k.band(t1, 75.4, 0.9, 0.5, white); k.band(t2, 84.4, 1.2, 0.5, white);
}

// ------------------------------------------------------------------ Ngee Ann City
/** Seated guardian lion on a plinth, facing +Z. */
function lion(k: Kit, x: number, z: number, s: Sty, base: Sty) {
  k.box(x, 0, z, 1.9, 1.5, 2.8, base); k.box(x, 1.5, z, 2.1, 0.16, 3, s); const n = k.d(10, 5); k.lathe(x, z - 0.65, [[0.62, 1.6], [0.78, 2.1], [0.55, 2.8], [0, 3]], n, s); k.bar([x, 1.9, z - 0.7], [x, 3.2, z + 0.35], 1, s, 6);
  for (const d of [-1, 1]) { k.bar([x + d * 0.32, 1.6, z + 0.7], [x + d * 0.3, 2.9, z + 0.4], 0.32, s, 5); k.box(x + d * 0.32, 1.62, z + 0.85, 0.36, 0.24, 0.5, s); }
  k.lathe(x, z + 0.42, [[0.3, 2.75], [0.72, 3.1], [0.76, 3.6], [0.5, 4.05], [0, 4.15]], n, s); k.box(x, 3.15, z + 1, 0.6, 0.5, 0.5, s); k.box(x, 3.65, z + 0.95, 0.5, 0.14, 0.4, s);
}
function ngee(k: Kit) {
  const { p, m, f1, f2, e, a0, a1, a2, a3, b0, b1, b2, b3 } = R.ngee; const rock = 0x9a5340, st = sty(rock, K.STONE, { a: 0.35, b: 0.2, g: 0.35 }), dark = sty(0x6e3529, K.STONE, { a: 0.35, b: 0.2, g: 0.3 }), trim = sty(0xc79a7c, K.WALL, { g: 0.4 });
  const win = sty(rock, K.WIN, { cw: 3, ch: 4.2, a: 0.56, b: 0.52, p: 3, g: 0.12 }), F = 2.66;
  edges(p, (x0, z0, x1, z1, L, h) => {
    if (L < 16) { k.wall(x0, z0, x1, z1, -1, 26, st); return; } const front = looks(h, F, 0.4) || looks(h, 1.09, 0.4);
    if (!front) { k.wall(x0, z0, x1, z1, -1, 26, sty(rock, K.WIN, { cw: 7, ch: 6.5, a: 0.3, b: 0.36, p: 3 })); return; }
    k.wall(x0, z0, x1, z1, -1, 7, sty(rock, K.SHOP, { cw: 6, ch: 7 })); const n = Math.max(2, Math.round(L / 6.6)); k.bays(x0, z0, x1, z1, 7, 26, st, n, [{ w: 3.4, y: 8.6, h: 15.4, k: 1, back: sty(0x7c4a35, K.CURT, { cw: 0.9, ch: 2.6, a: 0.8, b: 0.12, p: 3, g: 0.2 }) }], { d: 0.7, trim, tw: 0.35 });
  });
  k.lid(p, 26, ROOF); k.band(p, 25, 1.4, 0.8, trim); k.prism(m, 26, 35, win); k.band(m, 34.2, 1.2, 0.7, trim);
  // terraces along the pavement: boutique fronts with a balustrade
  for (const [f, s] of [[f1, 2], [f2, 9]] as const) { edges(f, (x0, z0, x1, z1, L, h) => { k.wall(x0, z0, x1, z1, 0, 6, L > 8 && !looks(h, F + Math.PI, 0.9) ? sty(0x7b3f31, K.SHOP, { cw: 6.5, ch: 6 }) : dark); if (L > 8) fascia(k, x0, z0, x1, z1, 5.4, 10, s, 0.25); if (L > 20 && looks(h, F, 0.4)) { const n = Math.round(L / 6.5); for (let i = 0; i <= n; i++) k.at(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, h, () => { k.box(0, 0, 0.25, 1.1, 6.2, 0.7, st); k.box(0, 6.2, 0.25, 1.3, 0.35, 0.9, trim); }); } }); k.lid(f, 6.2, S.pave); k.band(f, 5.9, 0.6, 0.5, trim); k.skirt(offset(f, -0.3), 6.2, 7.2, sty(0xc79a7c, K.RAIL)); }
  // grand portal over the civic plaza
  k.lid(e, 26.6, trim); k.lid(e, 14, trim, false); k.skirt(e, 14, 26.6, st); k.band(e, 25.6, 1.3, 0.6, trim);
  const h = out(6.6, -6, 31.1, 5.8); k.at(19.5, -1.6, h, () => { k.wall(-12, -5.6, 12, -5.6, 0, 14, sty(0x8a5a45, K.CURT, { cw: 1.5, ch: 3.5, a: 0.95, b: 0.08, p: 3 })); for (const x of [-9.4, -5.4, 5.4, 9.4]) k.col(x, 1.4 + 1.5 - Math.abs(x) * 0.18, 0, 14, 0.85, dark, 1); k.sign(T.nac, 0, 21.4, 6.2, 15); k.steps(0, 3.6, 26, 0.6, 4, S.step, 0.4, true); });
  for (const [x, z] of [[-3, -40], [66, -8]] as const) k.at(x, z, F, () => lion(k, 0, 0, trim, st));
  for (const [q0, q1, q2, q3] of [[a0, a1, a2, a3], [b0, b1, b2, b3]]) {
    const y = [26, 92, 100.5, 105, 110]; [q0, q1, q2, q3].forEach((r, i) => { k.prism(r, y[i], y[i + 1], i < 3 ? win : { ...win, s: K.STONE, a: 0.35, b: 0.2 }); k.band(r, y[i + 1] - 1, 1.3, 0.6, trim); });
    edges(q0, (x0, z0, x1, z1, L, hh) => { if (L < 18) return; k.at((x0 + x1) / 2, (z0 + z1) / 2, hh, () => { k.box(0, 26, 0.3, 7.6, 68, 1, dark); k.wall(-3, 0.82, 3, 0.82, 30, 92.5, sty(0x7c4a35, K.CURT, { cw: 1.5, ch: 4.2, a: 0.86, b: 0.1, p: 5 })); for (const s of [-1, 1]) k.box(s * L * 0.36, 26, 0.12, 1, 66, 0.5, trim); }); });
  }
}

// ------------------------------------------------------------------ 313, Orchard Gateway, Orchard Central
const SX = -1430, SZ = -870;
function s313(k: Kit) {
  const a = R.som.a, fr = sty(0xe6e8e8, K.METAL, { a: 0.5, b: 0.3, g: 0.2 }); const road = (h: number, L: number) => (looks(h, 2.75, 0.75) || looks(h, -0.22, 0.4)) && L > 9; mallBase(k, a, 6.2, fr, { cw: 5, only: road, canopy: 3, from: 6 });
  const cols = [0x9fc6d6, 0xe7edee, 0x6d9fb4, 0xd9c48a, 0xbfd8dc, 0x86b39c]; edges(a, (x0, z0, x1, z1, L, h, i) => {
    if (!road(h, L)) { k.wall(x0, z0, x1, z1, 6.2, 40, sty(0xc9ced0, K.CURT, { cw: 3, ch: 4.2, a: 0.55, b: 0.05 })); return; }
    k.wall(x0, z0, x1, z1, 6.2, 40, sty(0xe6e8e8, K.CURT, { cw: 1.25, ch: 4.25, a: 0.9, b: 0.06, p: 4 })); if (!looks(h, 2.75, 0.75)) return; // rippling blades of tinted glass
    k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => { const n = Math.floor(L / k.d(1.25, 2.6)); for (let j = 0; j < n; j++) { const x = -L / 2 + (j + 0.5) * (L / n), q = Math.sin(j * 0.55 + i * 2) * 0.5 + 0.5, y0 = 8 + 5 * (Math.sin(j * 0.21 + i) * 0.5 + 0.5), y1 = 39.5 - 4 * (Math.sin(j * 0.33 + 1) * 0.5 + 0.5); const c = cols[(j * 7 + i) % 6]; k.use(sty(c, K.WALL, { g: 0.55 })); const dx = 0.5, dz = 0.5 + q * 1.1; k.quad([x - dx, y0, 0.1], [x + dx * 0.4, y0, dz], [x + dx * 0.4, y1, dz], [x - dx, y1, 0.1]); k.quad([x + dx * 0.4, y0, dz], [x - dx, y0, 0.1], [x - dx, y1, 0.1], [x + dx * 0.4, y1, dz]); } });
  });
  k.lid(a, 40, ROOF); k.band(a, 39.4, 1, 0.4, fr); roofKit(k, -90, -12, 40, 0.43, 40, 26);
  { k.at(-100.8, -61.4, out(-85, -53.9, -116.7, -68.9), () => { k.box(0, 13, 1.6, 21, 12.6, 1.4, S.dark, true); k.wall(-10, 2.32, 10, 2.32, 13.6, 25, sty(0, K.SCREEN)); }); k.at(-48, -39.9, out(-29.1, -33.7, -65.3, -45.8), () => k.sign(T.s313, 0, 34, 2.4, 17)); }
}
function gateway(k: Kit) {
  const { g1, g2, g3, g4, g5, g6 } = R.som, fr = sty(0xe2e5e6, K.METAL, { a: 0.5, b: 0.3, g: 0.2 }), gl = sty(0xd5dde1, K.CURT, { cw: 1.5, ch: 4, a: 0.8, b: 0.06, p: 0 }), hotel = sty(0xe7e6e0, K.WIN, { cw: 3.2, ch: 3.4, a: 0.72, b: 0.6, p: 0 });
  const only = (h: number, L: number) => L > 8 && (looks(h, 2.75, 0.6) || looks(h, -0.22, 0.4)); for (const g of [g1, g2, g3]) mallBase(k, g, 6.2, fr, { only: (h, L) => L > 4 || only(h, L), from: 3, pier: null });
  for (const g of [g4, g5, g6]) mallBase(k, g, 6.2, fr, { only, from: 8, pier: null }); k.prism(g2, 6.2, 38, gl); k.prism(g3, 6.2, 38, gl); k.prism(g1, 6.2, 96, gl); k.band(g1, 95, 1.6, 0.4, fr); k.prism(g4, 6.2, 80, hotel); k.prism(g5, 6.2, 80, hotel); k.prism(g6, 6.2, 52, hotel); slabs(k, g5, 20, 20, 4, 1, 0.4, fr); k.band(g2, 37.2, 1.2, 0.4, fr);
  { const h = out(-6.8, -26.5, -26.6, -32.9); k.at(-17, -30.6, h, () => { k.sign(T.gate, 0, 33, 1.4, 15); k.box(0, 6.2, 1.6, 20, 0.4, 3.4, fr, true); }); }
  // the glass tube over Orchard Road
  const x0 = -19.9, z0 = -30.2, x1 = -29.8, z1 = -70.4, L = Math.hypot(x1 - x0, z1 - z0); k.at((x0 + x1) / 2, (z0 + z1) / 2, Math.atan2(x1 - x0, z1 - z0), () => {
    const n = k.d(20, 10), r = 3.9, cy = 11.6, tube = sty(0xe8eef0, K.CURT, { p: 4, a: 0.99, b: 0.1 }); k.use(tube); const ids: number[] = []; for (let i = 0; i <= n; i++) { const a = (i / n) * 6.2832, nx = -Math.sin(a), ny = Math.cos(a); for (const z of [L / 2, -L / 2]) ids.push(k.vert(nx * r * 1.05, cy + ny * r, z, nx, ny, 0, z > 0 ? 0 : 16, (i / n) * 12)); }
    for (let i = 0; i < n; i++) { const a = ids[i * 2], b = ids[i * 2 + 1], c = ids[i * 2 + 2], d = ids[i * 2 + 3]; k.tri(a, b, d); k.tri(a, d, c); }
    const rn = k.d(9, 5); for (let j = 0; j <= rn; j++) { const z = -L / 2 + (j / rn) * L; for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832; k.bar([-Math.sin(a) * r * 1.09, cy + Math.cos(a) * r * 1.04, z], [-Math.sin(b) * r * 1.09, cy + Math.cos(b) * r * 1.04, z], 0.26, fr); } }
    k.box(0, 8.2, 0, 4.4, 0.7, L, fr, true); k.use(S.lamp); for (let z = -L / 2 + 3; z < L / 2 - 2; z += 4) k.quad([-0.6, 8.18, z - 0.12], [0.6, 8.18, z - 0.12], [0.6, 8.18, z + 0.12], [-0.6, 8.18, z + 0.12]);
  });
}
function ocentral(k: Kit) {
  const oc = R.som.oc, fr = sty(0xcfc9bd, K.METAL, { a: 0.5, b: 0.3, g: 0.2 }), bronze = sty(0xa89878, K.CURT, { cw: 1.4, ch: 4.1, a: 0.8, b: 0.08, p: 7 }); const only = (h: number, L: number) => L > 5 || !looks(h, -0.22, 1); mallBase(k, oc, 6.4, fr, { only, cw: 5, canopy: 0, from: 11, pier: null }); k.prism(oc, 6.4, 49, bronze, S.green); k.band(oc, 48.2, 1.4, 0.5, fr); roofKit(k, 20, 14, 49, -0.27, 40, 16);
  slabs(k, oc, 14.6, 8.2, 4, 0.7, 0.5, fr);
  // the lit membrane: discs strung over the Orchard Road face, and red escalators climbing across it
  const x0 = 83.5, z0 = 1.1, x1 = 0.5, z1 = -24, h = out(x0, z0, x1, z1), L = Math.hypot(x1 - x0, z1 - z0); k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => {
    k.wall(-L / 2 + 2, 1.5, L / 2 - 22, 1.5, 11, 45, sty(0xd9cfb8, K.SKIN, { cw: 3.4, ch: 3.4, p: 7 })); k.box(-10, 10.4, 0.8, L - 24, 0.7, 1.7, fr, true); k.box(-10, 45, 0.8, L - 24, 0.7, 1.7, fr, true);
    const red = sty(0xc23a2b, K.METAL, { a: 0.6, b: 0.5, g: 0.8 }); const pts: [number, number][] = [[L / 2 - 20, 6.6], [L / 2 - 2, 15], [L / 2 - 20, 23.4], [L / 2 - 2, 31.8], [L / 2 - 20, 40.2]]; for (let i = 0; i < 4; i++) { const [a, ya] = pts[i], [b, yb] = pts[i + 1]; for (const dz of [1.1, 3.1]) k.bar([a, ya, dz], [b, yb, dz], 0.35, red); k.use(red); const l = a < b ? [a, ya, b, yb] : [b, yb, a, ya]; k.quad([l[0], l[1] - 0.2, 1.1], [l[2], l[3] - 0.2, 1.1], [l[2], l[3] - 0.2, 3.1], [l[0], l[1] - 0.2, 3.1]); k.use(sty(0xffffff, K.CURT, { cw: 1.6, ch: 1.2, a: 1, b: 0.08, p: 4 })); k.quad([l[0], l[1], 3.1], [l[2], l[3], 3.1], [l[2], l[3] + 1.2, 3.1], [l[0], l[1] + 1.2, 3.1]); k.box(b, yb - 0.4, 1.8, 3.4, 0.5, 3.6, fr, true); }
    k.sign(T.oc, -16, 42.6, 1.7, 20); k.sign(SALE[1], L / 2 - 26, 28, 1.8, 6);
  });
}

// ------------------------------------------------------------------ Plaza Singapura
function plaza(k: Kit) {
  const { a, f, t1, t2 } = R.plaza, white = sty(0xeceae4, K.METAL, { a: 0.6, b: 0.4, g: 0.35 }), cream = sty(0xe4ddcf, K.STONE, { a: 0.5, b: 0.3, g: 0.2 });
  edges(a, (x0, z0, x1, z1, L, h) => { const road = looks(h, -0.35, 0.5); if (road && L > 8) { k.wall(x0, z0, x1, z1, 0, 6, sty(0xeceae4, K.SHOP, { cw: 5, ch: 6 })); k.wall(x0, z0, x1, z1, 6, 32, white); } else k.wall(x0, z0, x1, z1, -1, 32, L > 20 ? sty(0xe4ddcf, K.WIN, { cw: 8, ch: 4.6, a: 0.7, b: 0.2, p: 7 }) : cream); }); k.lid(a, 32, ROOF); k.band(a, 31.2, 1.4, 0.4, white); roofKit(k, -45, -50, 32, 0.4, 30, 60); if (k.hi) for (let i = 0; i < 5; i++) edges(a, (x0, z0, x1, z1, L, h) => { if (L > 40) k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => k.box(0, 7 + i * 4.6, 0.15, L, 0.5, 0.4, white, true)); });
  // front wing: folded white panels over a glazed ground floor
  mallBase(k, f, 6, white, { cw: 5, canopy: 0, from: 13, pier: null, only: (h) => !looks(h, 2.8, 0.9) }); edges(f, (x0, z0, x1, z1, L, h, i) => {
    if (L < 9) { k.wall(x0, z0, x1, z1, 6, 16, white); return; } k.wall(x0, z0, x1, z1, 6, 16, sty(0xeceae4, K.CURT, { cw: 1.8, ch: 5, a: 0.92, b: 0.06, p: 4 })); if (!looks(h, 0, 1.4)) return;
    k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => { const n = Math.max(2, Math.round(L / 4.6)), W = L / n, cs = [0xf2f0ea, 0xf2f0ea, 0xd8432f, 0xf2f0ea, 0xf0a92e, 0xf2f0ea, 0x3b8fb0]; for (let j = 0; j < n; j++) { const l = -L / 2 + j * W, up = (j * 5 + i) % 4 < 2, c = sty(cs[(j * 3 + i) % 7], K.WALL, { g: 0.5 }); k.use(c); const y0 = up ? 9.6 : 6.4, y1 = up ? 16.6 : 12.8; k.quad([l + 0.2, y0, 0.3], [l + W * 0.55, y0, 1.5], [l + W * 0.55, y1, 1.5], [l + 0.2, y1, 0.3]); k.quad([l + W * 0.55, y0, 1.5], [l + W - 0.2, y0, 0.3], [l + W - 0.2, y1, 0.3], [l + W * 0.55, y1, 1.5]); k.shade = 0.7; k.use(c); k.tri(k.vert(l + 0.2, y0, 0.3, 0, -1, 0, 0, 0), k.vert(l + W - 0.2, y0, 0.3, 0, -1, 0, 1, 0), k.vert(l + W * 0.55, y0, 1.5, 0, -1, 0, 0, 1)); k.shade = 1; k.tri(k.vert(l + 0.2, y1, 0.3, 0, 1, 0, 0, 0), k.vert(l + W * 0.55, y1, 1.5, 0, 1, 0, 0, 1), k.vert(l + W - 0.2, y1, 0.3, 0, 1, 0, 1, 0)); } });
  });
  k.lid(f, 16, ROOF); k.band(f, 15.5, 1, 0.3, white); const of = sty(0xe2e6e4, K.CURT, { cw: 1.5, ch: 4, a: 0.72, b: 0.07, p: 2 }); for (const t of [t1, t2]) { k.prism(t, 16, 52, of); k.band(t, 51, 1.8, 0.7, white); if (k.hi) for (let y = 20; y < 50; y += 4) k.band(t, y - 0.15, 0.3, 0.45, white); }
  { const h = out(-26.5, 91.8, 35.8, 110.7); k.at(4.6, 101.2, h, () => { /* the kerb is 2.4 m from this wall: a deeper porch stands in the bus lane */ k.box(0, 5.2, 0.9, 26, 0.5, 2.6, white, true); for (const x of [-11, -4, 4, 11]) k.cyl(x, 0, 1.7, 0.3, 0.3, 5.2, 10, white); k.box(1.5, 13, 2.4, 23, 3.2, 0.5, white, true); k.sign(T.psr, 1.5, 14.6, 2.72, 21); k.box(-20, 7, 1.7, 13, 9, 1, S.dark, true); k.wall(-26, 2.24, -14, 2.24, 7.5, 15.5, sty(0, K.SCREEN)); }); const w = out(-100.7, 17.4, -80.7, 25.4); k.at(-90.7, 21.4, w, () => { k.sign(T.psr, 0, 27.5, 0.3, 16); k.sign(SALE[0], 0, 17, 0.3, 8); }); }
}

// ------------------------------------------------------------------ The Cathay
function cathay(k: Kit) {
  const { p, t } = R.cathay, brown = sty(0x9a6a44, K.BRICK, { g: 0.6 }), cream = sty(0xeadfc6, K.WALL, { g: 0.6 }), fr = sty(0xc9ced1, K.METAL, { a: 0.5, b: 0.3 });
  const back = (h: number) => !looks(h, 0.35, 1.25); edges(p, (x0, z0, x1, z1, L, h) => { k.wall(x0, z0, x1, z1, back(h) ? -1 : 6, 33, sty(0xcfd5d8, K.CURT, { cw: 1.5, ch: 4, a: 0.88, b: 0.07, p: 5 })); if (!back(h)) { k.wall(x0, z0, x1, z1, 0, 6, sty(0xc9ced1, K.SHOP, { cw: Math.min(5, L), ch: 6 })); if (L > 9) fascia(k, x0, z0, x1, z1, 5.3, 8, 5, 0.2); } });
  k.lid(p, 33, ROOF); k.band(p, 32, 1.4, 0.5, fr); slabs(k, p, 12.6, 8, 3, 0.5, 0.35, fr); k.prism(t, 33, 66, sty(0xd9d6cd, K.CURT, { cw: 1.7, ch: 3.3, a: 0.62, b: 0.08, p: 0 })); k.band(t, 65, 1.6, 0.6, fr);
  // the 1939 front: brown tile, cream bands, a stepped fin with the name
  const arc: number[] = []; const n = k.d(14, 7); for (let i = 0; i <= n; i++) { const a = -0.62 + (i / n) * 1.36; arc.push(-1 + Math.sin(a + 0.12) * 32, -17 + Math.cos(a + 0.12) * 32); }
  k.skirt(arc, 6.6, 18.5, brown, { open: true }); k.skirt(arc, 0, 5.4, sty(0x5f4a38, K.SHOP, { cw: 4.6, ch: 5.4 }), { open: true }); k.skirt(arc, 5.4, 6.6, cream, { open: true }); for (const [y, h, o] of [[5.4, 0.5, 2.6], [10.2, 0.35, 0.35], [14.2, 0.35, 0.35], [18.4, 0.9, 0.7]]) k.band(arc, y, h, o, cream, true);
  const inn = offsetLine(arc, -7); { const r: number[] = [...arc]; for (let i = inn.length - 2; i >= 0; i -= 2) r.push(inn[i], inn[i + 1]); k.lid(r, 18.6, ROOF); k.skirt([arc[arc.length - 2], arc[arc.length - 1], inn[inn.length - 2], inn[inn.length - 1]], 0, 18.6, brown, { open: true }); k.skirt([inn[0], inn[1], arc[0], arc[1]], 0, 18.6, brown, { open: true }); }
  for (let i = 0; i < n; i++) { const x0 = arc[i * 2], z0 = arc[i * 2 + 1], x1 = arc[i * 2 + 2], z1 = arc[i * 2 + 3], h = out(x0, z0, x1, z1), L = Math.hypot(x1 - x0, z1 - z0); k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => { for (const y of [7.4, 11, 15]) { k.box(0, y, 0.06, L * 0.62, 2.5, 0.3, cream); k.wall(-L * 0.27, 0.22, L * 0.27, 0.22, y + 0.2, y + 2.3, sty(0x7c4a33, K.WIN, { cw: L * 0.27, ch: 2.1, a: 0.86, b: 0.9, p: 5 })); } }); }
  k.at(5.5, 14.2, 0.2, () => { k.box(0, 5.6, 0.6, 5.4, 19.4, 2.6, brown); k.box(0, 25, 0.6, 5.8, 0.6, 3, cream); k.box(0, 25.6, 0.4, 3.6, 1.8, 2, cream); for (const x of [-2.3, 2.3]) k.box(x, 6.6, 2, 0.5, 18.4, 0.5, cream); k.sign(T.catV, 0, 16.4, 1.98, 3.1); k.box(0, 4.9, 3.6, 13, 0.7, 4.6, cream, true); k.box(0, 5.6, 5.4, 9.6, 1.6, 0.3, sty(0x6e1d18, K.WALL)); k.sign(T.cat, 0, 6.4, 5.58, 8.4); k.use(S.lamp); for (let x = -5; x <= 5; x += 1.25) k.quad([x - 0.2, 4.88, 3.4], [x + 0.2, 4.88, 3.4], [x + 0.2, 4.88, 3.8], [x - 0.2, 4.88, 3.8]); });
  k.at(-14, 6.8, -0.42, () => { k.sign(SALE[2], 0, 12.8, 1.4, 4.4); }); k.at(20, 10.4, 0.55, () => k.sign(SALE[1], 0, 12.8, 1.4, 4.4));
}

// ------------------------------------------------------------------ Istana main gate
function istana(k: Kit) {
  const w = sty(0xf0ede3, K.WALL, { g: 0.9 }), cap = sty(0xe4dfd1, K.WALL, { g: 0.9 }), H = -0.303; const post = (x: number, z: number, s: number, h: number) => { k.box(x, 0, z, s * 1.35, 0.55, s * 1.35, w); k.box(x, 0.55, z, s, h, s, w); if (k.hi) for (const [dx, dz, rw, rd] of [[0, s / 2, s * 0.6, 0.06], [0, -s / 2, s * 0.6, 0.06], [s / 2, 0, 0.06, s * 0.6], [-s / 2, 0, 0.06, s * 0.6]]) k.box(x + dx, 1.1, z + dz, rw, h - 1.2, rd, cap); k.box(x, h + 0.55, z, s * 1.3, 0.3, s * 1.3, cap, true); k.box(x, h + 0.85, z, s * 1.05, 0.25, s * 1.05, w); };
  const ball = (x: number, z: number, y: number, r: number) => k.lathe(x, z, [[r * 0.5, y], [r * 0.4, y + r * 0.4], [r * 0.9, y + r * 0.9], [r, y + r * 1.4], [r * 0.7, y + r * 2], [0, y + r * 2.3]], k.d(12, 6), w);
  k.at(5, -0.5, H, () => {
    for (const s of [-1, 1]) { post(s * 4.4, 0, 1.5, 5); ball(s * 4.4, 0, 6.1, 0.55); post(s * 8.4, 0, 1.1, 3.9); ball(s * 8.4, 0, 5, 0.42);
      for (let i = 0; i < 2; i++) k.sign(IRON, s * (5.65 + i * 1.5), 1.85, 0, 1.5, 0, 3.3); // side gates
      k.sign(IRON, s * 0.95, 2.3, 0.02, 1.9, 0, 4.2); k.sign(IRON, s * 2.8, 2.1, 0.02, 1.8, 0, 3.9); k.bar([0, 4.5, 0], [s * 3.7, 4.05, 0], 0.09, S.dark); k.bar([s * 0.04, 0.1, 0], [s * 0.04, 4.6, 0], 0.09, S.dark); k.sign(T.arms, s * 1.9, 2.5, 0.06, 1.15);
      // sentry posts on plinths
      k.at(s * 11.4, 1.6, 0, () => { k.box(0, 0, 0, 2.2, 0.35, 2.2, S.step); for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) k.box(x, 0.35, z, 0.2, 2.5, 0.2, w); k.box(0, 0.35, -0.85, 1.6, 2.5, 0.12, w); k.box(0, 2.85, 0, 2.1, 0.22, 2.1, cap, true); k.roof(0, 0, 2.1, 2.1, 3.07, 0.9, 0.15, S.tileRed); });
    }
    k.sign(T.arms, 0, 5.3, 0.05, 1.7); k.box(0, 0.01, 6, 15, 0.05, 10, S.pave);
    for (const s of [-1, 1]) { k.at(s * 14.6, -7, 0, () => { k.box(0, 0, 0, 6.4, 3.4, 5, w); k.wall(-2.6, 2.52, 2.6, 2.52, 0.9, 2.7, sty(0xf4f1e8, K.WIN, { cw: 1.3, ch: 1.8, a: 0.8, b: 0.9 })); k.roof(0, 0, 6.4, 5, 3.4, 1.9, 0.7, S.tileRed, null, cap); }); }
  });
  // white wall with railings, sweeping out to Orchard Road and along it
  const run = (pts: number[]) => { for (let i = 0; i + 3 < pts.length; i += 2) { const [x0, z0, x1, z1] = pts.slice(i, i + 4), L = Math.hypot(x1 - x0, z1 - z0), h = out(x0, z0, x1, z1), n = Math.max(1, Math.round(L / 3.2)); k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => { k.box(0, 0, 0, L, 0.85, 0.4, w); k.box(0, 0.85, 0, L, 0.1, 0.52, cap); for (let j = 0; j <= n; j++) { const x = -L / 2 + (j / n) * L; k.box(x, 0, 0, 0.55, 2.45, 0.55, w); k.box(x, 2.45, 0, 0.72, 0.16, 0.72, cap); if (k.hi) ball(x, 0, 2.6, 0.16); if (j < n) k.sign(IRON, x + L / n / 2, 1.62, 0, L / n - 0.55, 0, 1.45); } }); } };
  run([-84, -11.6, -72, -7.6, -20, 9.8, -9.6, 11.6, -4.6, -3.4]); run([14.6, 2.6, 8.4, 17.6, 15, 24.4, 45, 33.4]); k.at(-15, 10.75, -0.17, () => k.sign(T.istana, 0, 1.7, 0.45, 1.9));
}

export const orchard: LandmarkDef[] = [
  landmark('ion', 'ION Orchard', -2224, -1220, 95, [231917869, 231917896, 539668176, 539668177, 539668178, 539668179], ion, (k) => { const w = sty(0xeef0ef, K.METAL, { a: 0.5, b: 0.5 }); k.prism(R.ion.g, 0, 23, sty(0xd8dfe4, K.SKIN, { cw: 5, ch: 5, p: 4 })); k.prism(soften(R.ion.t, 0), 23, 214, sty(0xdcdad2, K.CURT, { cw: 1.7, ch: 3.4, a: 0.74, b: 0.1 }), w); }),
  landmark('tangs', 'Tang Plaza', -2100, -1335, 95, [172518499, 160969934, 539668170, 539668171, 539668172, 539668173, 539668174, 539668175, 430705685], tangs, (k) => { k.prism(rect(-10, -2, 90, 60), 0, 23, S.cream); k.prism(R.tangs.t, 23, 97, sty(0xe8dcc2, K.WIN, { cw: 2.3, ch: 3.05, a: 0.62, b: 0.5, p: 3 })); k.lathe(-11.4, 0.4, [[28, 99], [15, 106], [15, 109], [21, 109], [8, 114], [0, 123]], 8, S.tileGreen, 0, Math.PI * 2, true); }),
  landmark('wisma', 'Wisma Atria', -2075, -1185, 80, [172518503, 319963473, 539763821, 539763822, 539763823, 539763824, 539763825, 539763826, 539763827], wisma, (k) => { k.prism(R.wisma.p, 0, 21, sty(0xdfe8ee, K.CURT, { cw: 1.6, ch: 2.3, a: 0.97, b: 0.07, p: 1 })); k.prism(R.wisma.t0, 21, 85, sty(0xc6d2dc, K.CURT, { cw: 1.5, ch: 3.9, a: 0.58, b: 0.07, p: 1 })); }),
  landmark('ngeeann', 'Ngee Ann City', -1935, -1070, 150, [46515799, 319657801, 539763800, 539763801, 539763802, 539763803, 539763804, 539763805, 539763806, 539763807, 539763808, 539763809, 539763810, 539763811, 539763812, 539763813, 539763814, 539763815, 539763816, 539763817], ngee, (k) => { const w = sty(0x9a5340, K.WIN, { cw: 3, ch: 4.2, a: 0.56, b: 0.52, p: 3 }); k.prism(R.ngee.p, 0, 26, w); for (const [a, b] of [[R.ngee.a1, R.ngee.a3], [R.ngee.b1, R.ngee.b3]]) { k.prism(a, 26, 101, w); k.prism(b, 101, 110, w); } }),
  landmark('313', '313@Somerset', SX, SZ, 175, [52236347, 1344795078, 1344795079, 256974411], s313, (k) => k.prism(R.som.a, 0, 40, sty(0xdfe6e8, K.CURT, { cw: 1.25, ch: 4.25, a: 0.9, b: 0.06, p: 4 }))),
  landmark('orchardgateway', 'Orchard Gateway', SX, SZ, 105, [182822197, 1344794477, 1344794478, 1344794479, 1344794480, 1344794481, 1344794482, 1344794483], gateway, (k) => { const g = sty(0xd5dde1, K.CURT, { cw: 1.5, ch: 4, a: 0.8, b: 0.06 }); k.prism(R.som.g1, 0, 96, g); k.prism(R.som.g4, 0, 80, g); k.prism(R.som.g5, 0, 80, g); k.prism(R.som.g6, 0, 52, g); k.prism(R.som.g2, 0, 38, g); k.prism(R.som.g3, 0, 38, g); }),
  landmark('orchardcentral', 'Orchard Central', SX, SZ, 170, [41889999, 1344794475, 1344794476], ocentral, (k) => k.prism(R.som.oc, 0, 49, sty(0x8c7558, K.CURT, { cw: 1.4, ch: 4.1, a: 0.84, b: 0.08, p: 3 }))),
  landmark('plazasing', 'Plaza Singapura', -740, -800, 170, [539767937, 372072125, 372072104, 372072222, 372072223, 46503588], plaza, (k) => { k.prism(R.plaza.a, 0, 32, S.cream); k.prism(R.plaza.f, 0, 16, S.white); for (const t of [R.plaza.t1, R.plaza.t2]) k.prism(t, 16, 52, sty(0xe2e6e4, K.CURT, { cw: 1.5, ch: 4, a: 0.72, b: 0.07, p: 2 })); }),
  landmark('cathay', 'The Cathay', -470, -690, 80, [46503590, 429681826], cathay, (k) => { k.prism(R.cathay.p, 0, 33, sty(0xcfd5d8, K.CURT, { cw: 1.5, ch: 4, a: 0.88, b: 0.07, p: 5 })); k.prism(R.cathay.t, 33, 66, sty(0xd9d6cd, K.CURT, { cw: 1.7, ch: 3.3, a: 0.62, b: 0.08 })); k.box(5.5, 0, 12, 34, 18.5, 6, sty(0x9a6a44)); }),
  landmark('istana', 'Istana Main Gate', -905, -775, 60, [], istana),
];

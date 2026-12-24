// Shop signs, stock surfaces and small street-level pieces used by several civic landmarks.
import { K, Kit, ROOF, art, offset, out, sty, text, type Sty } from './kit';

export const S = {
  white: sty(0xe9e6dc, K.WALL, { g: 0.5 }), cream: sty(0xe6dcc3, K.WALL, { g: 0.5 }), grey: sty(0xb8b5ab), dark: sty(0x3b3d40), steel: sty(0xd9dcdd, K.METAL, { a: 0.6, b: 0.3 }),
  tileRed: sty(0xa6533a, K.TILE), tileGreen: sty(0x12623c, K.TILE, { a: 0.9, g: 0.35 }), step: sty(0xb9b3a4, K.PAVE), pave: sty(0xc3b9a7, K.PAVE), dim: sty(0x8b877c), door: sty(0x5a4030), gold: sty(0xc99a3a), glassDk: sty(0x30363c, K.CURT, { cw: 1.4, ch: 3, a: 0.97, b: 0.06, p: 5 }), lamp: sty(0xffdca0, K.LAMP), green: sty(0x56793f),
};
const names = ['KOPI SIAM SIAM', 'SHIOK BAKERY', 'WAH! SHOES', 'KAYA & CO', 'BATIK LAH', 'MEI MEI JEWELS', 'CHOPE CAFE', 'SIN HENG GOLD', 'BOBA BOLEH', 'LIM KEE OPTICAL', 'PANDAN HOUSE', 'UNCLE TIMES', 'MAKAN CORNER', 'NICE ONE TAILOR', 'TROPIKA', 'LOBANG STORE'];
const paint: [string, string][] = [['#fff', '#7b2d26'], ['#4a2b17', '#f3e2b8'], ['#fff', '#1d1f24'], ['#1f4a3a', '#efe9da'], ['#ffe9a8', '#1f3a5f'], ['#e8c987', '#22181c'], ['#fff', '#c8552b'], ['#8a1c1c', '#f0c75a'], ['#fff', '#2f7f79'], ['#1b2b52', '#f2f2ee'], ['#fff', '#3c6b34'], ['#f2f2ee', '#3a3a40'], ['#fff', '#b3282d'], ['#2b2118', '#d8c3a0'], ['#fff', '#0f6a86'], ['#111', '#f4c81f']];
export const SHOPS = names.map((n, i) => text(n, 236, 36, paint[i][0], paint[i][1]));
export const SALE = [['BIG BIG LOBANG', 'EVERYTHING ALSO SALE', '#d5263a', '#fff'], ['DURIAN WEEK', 'SMELL FIRST, BUY LATER', '#e8b11a', '#2c3b14'], ['LEPAK HERE', 'AIRCON VERY COLD ONE', '#1b6f8c', '#fff']].map(([a, b, bg, fg]) => art(180, 250, (c, w, h) => {
  c.fillStyle = bg; c.fillRect(0, 0, w, h); c.globalAlpha = 0.18; c.fillStyle = fg; for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(w * 0.5, h * 0.42, 20 + i * 22, 0, 7); c.lineWidth = 7; c.strokeStyle = fg; c.stroke(); } c.globalAlpha = 1; c.textAlign = 'center'; c.font = '900 34px Arial, sans-serif';
  a.split(' ').forEach((t, i, l) => c.fillText(t, w / 2, h * 0.45 + (i - (l.length - 1) / 2) * 38, w * 0.88)); c.font = '700 14px Arial, sans-serif'; c.fillText(b, w / 2, h * 0.9, w * 0.9);
}));
/** See-through iron railing, one 2.4 m panel. */
export const IRON = art(128, 96, (c, w, h) => { c.fillStyle = '#17191b'; for (let i = 0; i < 12; i++) { const x = (i + 0.5) * (w / 12); c.fillRect(x - 1.3, 8, 2.6, h - 10); c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 3.6, 9); c.lineTo(x - 3.6, 9); c.fill(); } c.fillRect(0, 16, w, 3.5); c.fillRect(0, h - 14, w, 4); });

/** Walk the edges of a ring: x0,z0,x1,z1, length, outward heading. */
export function edges(r: number[], fn: (x0: number, z0: number, x1: number, z1: number, L: number, h: number, i: number) => void) { const m = r.length / 2; for (let i = 0; i < m; i++) { const j = (i + 1) % m, a = r[i * 2], b = r[i * 2 + 1], c = r[j * 2], d = r[j * 2 + 1]; fn(a, b, c, d, Math.hypot(c - a, d - b), out(a, b, c, d), i); } }
/** Does heading h look roughly towards f (within da)? */
export const looks = (h: number, f: number, da = 0.8) => Math.cos(h - f) > Math.cos(da);

/** Invented shop names along a wall, one every `every` metres, at height y. */
export function fascia(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, every: number, from: number, off = 0.12, w = 3.4) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / every); if (n < 1) return; const h = out(x0, z0, x1, z1), nx = Math.sin(h) * off, nz = Math.cos(h) * off;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; k.sign(SHOPS[(from + i * 5) % SHOPS.length], x0 + (x1 - x0) * t + nx, y, z0 + (z1 - z0) * t + nz, Math.min(w, every * 0.8), h); }
}
/** Mall ground floor: lit shops, fascia with names, stub piers, thin canopy. */
export function mallBase(k: Kit, ring: number[], y1: number, frame: Sty, o: { cw?: number; canopy?: number; from?: number; every?: number; only?: (h: number, L: number) => boolean; pier?: Sty | null; canopyS?: Sty } = {}) {
  const top = y1 - 1.3; edges(ring, (x0, z0, x1, z1, L, h, i) => {
    if (o.only && !o.only(h, L)) { k.wall(x0, z0, x1, z1, -1, y1, sty(0xaaa59a, K.STONE, { a: 0.3, b: 0.15 })); return; }
    k.wall(x0, z0, x1, z1, 0, top, { ...frame, s: K.SHOP, cw: o.cw ?? 5, ch: top }); k.wall(x0, z0, x1, z1, top, y1, frame); fascia(k, x0, z0, x1, z1, top + 0.65, o.every ?? 9, (o.from ?? 0) + i * 3);
    if (o.pier !== null && L > 6) { const n = Math.round(L / ((o.cw ?? 5) * 2)); for (let j = 0; j <= n; j++) { const t = Math.min(0.995, Math.max(0.005, j / n)); k.at(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, h, () => k.box(0, 0, 0.1, 0.7, top, 0.5, o.pier ?? frame)); } }
    if (o.canopy && L > 8) k.at((x0 + x1) / 2, (z0 + z1) / 2, h, () => { k.box(0, y1 - 0.2, o.canopy! / 2, L, 0.28, o.canopy!, o.canopyS ?? S.steel, true); k.use(S.lamp); for (let x = -L / 2 + 3; x < L / 2 - 2; x += 6) k.quad([x - 0.7, y1 - 0.215, o.canopy! * 0.5 - 0.1], [x + 0.7, y1 - 0.215, o.canopy! * 0.5 - 0.1], [x + 0.7, y1 - 0.215, o.canopy! * 0.5 + 0.1], [x - 0.7, y1 - 0.215, o.canopy! * 0.5 + 0.1]); });
  });
}
/** Boxes, tanks and a parapet so roofs seen from a flyover are not bare. */
export function roofKit(k: Kit, x: number, z: number, y: number, h: number, w: number, d: number) { k.at(x, z, h, () => { k.box(-w * 0.2, y, 0, w * 0.35, 3, d * 0.5, S.grey); k.box(w * 0.25, y, d * 0.1, w * 0.2, 2, d * 0.35, sty(0x9da3a6, K.FINS, { a: 0.1, b: 0.4 })); if (k.hi) for (let i = 0; i < 4; i++) k.cyl(-w * 0.35 + i * w * 0.22, y, -d * 0.36, 0.9, 0.9, 1.6, 8, S.steel, true); }); }
/** Bollards along a line. */
export function bollards(k: Kit, x0: number, z0: number, x1: number, z1: number, step: number, S1: Sty = S.dark) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(L / step); for (let i = 0; i <= n; i++) k.cyl(x0 + ((x1 - x0) * i) / n, 0, z0 + ((z1 - z0) * i) / n, 0.11, 0.11, 0.85, 6, S1, true); }

/** Window backs for old buildings: small white-framed panes, tall French windows, timber louvres, dark void. */
export const W = {
  pane: sty(0xefece2, K.CURT, { cw: 0.75, ch: 0.9, a: 1, b: 0.11, p: 5 }), arch: sty(0xefece2, K.CURT, { cw: 0.95, ch: 1.25, a: 1, b: 0.09, p: 5 }), warm: sty(0x6b4a33, K.CURT, { cw: 0.8, ch: 1.1, a: 1, b: 0.12, p: 3 }),
  shut: sty(0xf0eee6, K.SHUT), green: sty(0x4c6a55, K.SHUT), dark: sty(0x2b2a28), door: sty(0x5e3b27, K.FINS, { a: 0.07, b: 0.14, g: 0.4 }), stain: sty(0xb9b4a6, K.CURT, { cw: 0.62, ch: 0.9, a: 1, b: 0.13, p: 5, g: 0.6 }),
};
/** One storey of a masonry front: opening w wide and oh high, y above the storey floor. pil = flat pilasters between bays. */
export interface Storey { h: number; S: Sty; w: number; y: number; oh: number; k?: 0 | 1 | 2 | 3; back?: Sty; d?: number; pil?: Sty; sill?: boolean }
/** A row of openings: real reveals on high tiers, painted windows on low. */
export function row(k: Kit, x0: number, z0: number, x1: number, z1: number, y: number, n: number, s: Storey, trim?: Sty, real = true) {
  const L = Math.hypot(x1 - x0, z1 - z0), P = L / n; if (k.hi && real) { k.bays(x0, z0, x1, z1, y, y + s.h, s.S, n, [{ w: Math.min(s.w, P * 0.86), y: y + s.y, h: s.oh, k: s.k, back: s.back ?? W.pane }], { d: s.d ?? 0.35, trim, tw: 0.2, sill: s.sill ? trim : undefined }); }
  else k.wall(x0, z0, x1, z1, y, y + s.h, { ...s.S, s: s.k ? K.ARCH : K.WIN, cw: P, ch: s.h, a: Math.min(0.9, s.w / P), b: Math.min(0.95, s.oh / s.h), p: 5 });
  if (s.pil && real) { const h = out(x0, z0, x1, z1); for (let i = 0; i <= n; i++) k.at(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, h, () => { k.box(0, y, 0.08, 0.5, s.h, 0.3, s.pil!); if (k.hi) k.box(0, y + s.h - 0.55, 0.12, 0.72, 0.3, 0.4, s.pil!); }); }
}
/** Old masonry building over a ring, storey by storey. view(heading, length, i): 2 modelled, 1 painted windows, 0 leave the edge out. */
export function classic(k: Kit, ring: number[], y0: number, st: Storey[], o: { pitch: number; trim?: Sty; view?: (h: number, L: number, i: number) => number; course?: Sty; top?: Sty | null; cornice?: [number, number]; parapet?: number; rail?: boolean }) {
  const C = o.course ?? S.white; let y = y0; for (const s of st) { edges(ring, (x0, z0, x1, z1, L, h, i) => { const v = o.view ? o.view(h, L, i) : 2; if (!v) return; if (L < o.pitch * 0.5) k.wall(x0, z0, x1, z1, y, y + s.h, s.S); else row(k, x0, z0, x1, z1, y, Math.max(1, Math.round(L / o.pitch)), s, o.trim, v > 1); }); y += s.h; if (s !== st[st.length - 1]) k.band(ring, y - 0.16, 0.32, 0.2, C); }
  const [ch, co] = o.cornice ?? [0.8, 0.6]; k.band(ring, y, ch, co, C); if (k.hi) k.band(ring, y - 0.35, 0.35, co * 0.45, C); y += ch; if (o.parapet) { const q = offset(ring, -0.15); k.skirt(q, y, y + o.parapet, o.rail ? { ...C, s: K.RAIL } : C); k.skirt([...offset(ring, -0.45)].reduce<number[]>((a, _v, i, r) => (i % 2 ? a : [r[i], r[i + 1], ...a]), []), y, y + o.parapet, C); k.band(offset(ring, -0.45), y + o.parapet, 0.18, 0.4, C); }
  if (o.top !== null) k.lid(ring, y - 0.02, o.top ?? ROOF); return y;
}
/** Dome on a drum with ribs and a lantern. y is the drum foot, r the dome radius. */
export function dome(k: Kit, x: number, z: number, y: number, r: number, drum: number, h: number, skin: Sty, stone: Sty, o: { lantern?: number; ribs?: number; ribS?: Sty; cols?: number; tip?: Sty } = {}) {
  const n = k.d(28, 14), t = y + drum; k.lathe(x, z, [[r * 0.94, y], [r * 0.94, t]], n, k.hi ? { ...stone, s: K.ARCH, cw: (r * 5.9) / (o.cols ?? 12), ch: drum, a: 0.42, b: 0.62, p: 5 } : stone); if (o.cols && k.hi) for (let i = 0; i < o.cols; i++) { const a = (i / o.cols) * 6.2832; k.cyl(x + Math.sin(a) * r, y, z + Math.cos(a) * r, 0.28, 0.24, drum, 7, stone); }
  k.lathe(x, z, [[r * 0.94, t - 0.1], [r * 1.12, t], [r * 1.12, t + 0.5], [r, t + 0.6]], n, stone); const pr: [number, number][] = [], m = k.d(9, 5); for (let i = 0; i <= m; i++) { const a = (i / m) * 1.5; pr.push([r * Math.cos(a), t + 0.55 + h * Math.sin(a)]); } k.lathe(x, z, pr, n, skin);
  const rb = k.hi ? (o.ribs ?? 0) : 0; for (let i = 0; i < rb; i++) { const a = (i / rb) * 6.2832; for (let j = 0; j < m; j += 1) k.bar([x + Math.sin(a) * pr[j][0], pr[j][1], z + Math.cos(a) * pr[j][0]], [x + Math.sin(a) * pr[j + 1][0], pr[j + 1][1], z + Math.cos(a) * pr[j + 1][0]], 0.24, o.ribS ?? skin, 3); }
  const l = o.lantern ?? 0; if (l) { const q = t + 0.5 + h, w = r * 0.2; k.lathe(x, z, [[w * 1.35, q - 0.5], [w * 1.35, q + 0.1], [w, q + 0.15], [w, q + l * 0.5], [w * 1.3, q + l * 0.52], [w * 0.8, q + l * 0.72], [0.12, q + l * 0.8], [0.08, q + l]], k.d(10, 6), o.tip ?? stone); }
}
/** Square pinnacle: shaft with a tapering cap and a knob. */
export function pinnacle(k: Kit, x: number, z: number, y: number, w: number, h: number, s: Sty) { k.box(x, y, z, w, h * 0.45, w, s); const q = Math.PI / 4; k.lathe(x, z, [[w * 0.86, y + h * 0.45], [w * 0.86, y + h * 0.5], [w * 0.6, y + h * 0.52], [0, y + h]], 4, s, q, q + Math.PI * 2, true); if (k.hi) k.box(x, y + h * 0.95, z, w * 0.34, w * 0.3, w * 0.34, s); }
export function cross(k: Kit, x: number, y: number, z: number, h: number, s: Sty) { const t = Math.max(0.12, h * 0.09); k.box(x, y, z, t, h, t, s); k.box(x, y + h * 0.6, z, h * 0.6, t, t, s, true); }
/** Several hipped roofs in one frame: [cx, cz, w, d]. */
export function roofs(k: Kit, l: [number, number, number, number][], y: number, h: number, ov: number, s: Sty, soffit: Sty | null = null) { for (const [x, z, w, d] of l) k.roof(x, z, w, d, y, h, ov, s, null, soffit); }

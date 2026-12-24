// Bras Basah and City Hall heritage: National Museum, old St Joseph's (Singapore Art Museum), Raffles Hotel, CHIJMES, St Andrew's Cathedral.
import type { LandmarkDef } from '../../../core/types';
import { K, Kit, ROOF, art, landmark, rect, sty, text, type Sty } from './kit';
import { R } from './rings';
import { S, W, classic, cross, dome, looks, pinnacle, roofs, row, type Storey } from './common';

const T = {
  nms: text('NATIONAL MUSEUM OF SINGAPORE', 420, 30, '#6d675a', '', '600 %px Georgia, serif'), sam: text('SINGAPORE ART MUSEUM', 330, 32, '#6d675a', '', '600 %px Georgia, serif'), raf: text('RAFFLES HOTEL', 330, 44, '#8a6d2f', '', '700 %px Georgia, serif'), chij: text('CHIJMES', 200, 40, '#7a6238', '', '600 %px Georgia, serif'),
  show: [['OLD MAPS', 'NEW STORIES', '#1c4f6b', '#f4e6c1'], ['TIGER', 'YEAR ROUND', '#c4531f', '#ffe9b0'], ['ROJAK', 'AN EXHIBITION', '#2f6b4f', '#f8efd6']].map(([a, b, bg, fg]) => art(72, 190, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.globalAlpha = 0.9; for (let i = 0; i < 5; i++) c.fillRect(10, 74 + i * 15, w - 20 - i * 8, 6); c.globalAlpha = 1; c.textAlign = 'center'; c.font = '800 21px Georgia, serif'; a.split(' ').forEach((t, i) => c.fillText(t, w / 2, 32 + i * 22, w - 10)); c.font = '700 9px Arial, sans-serif'; c.fillText(b, w / 2, h - 14); })),
};
const wash = sty(0xf0ede4, K.WALL, { g: 0.75 }), rust = sty(0xeae6da, K.STONE, { a: 0.3, b: 0.12, g: 0.75 }), clay = sty(0x8f4a2e, K.TILE), slate = sty(0x6d7378, K.TILE, { a: 0.3 });

// ------------------------------------------------------------------ National Museum
function natmus(k: Kit) {
  const { n, s, c, r, g, b, b2, d } = R.natmus, F = 2.278; const lower: Storey = { h: 6.2, S: rust, w: 1.7, y: 1.6, oh: 3.3, k: 3, back: W.arch, sill: true }, upper: Storey = { h: 5.9, S: wash, w: 1.8, y: 1, oh: 3.9, k: 1, back: W.arch, pil: wash, sill: true };
  const view = (h: number) => (looks(h, F, 1.7) ? 2 : 1); for (const w of [n, s]) classic(k, w, 0, [lower, upper], { pitch: 3.5, trim: wash, view, course: wash, cornice: [0.9, 0.8], parapet: 1, rail: true });
  classic(k, c, 0, [lower, { ...upper, h: 7, oh: 4.4 }], { pitch: 3.7, trim: wash, view: (h, L) => (looks(h, F, 0.3) && L > 20 ? 2 : 1), course: wash, cornice: [1, 0.9], parapet: 1 });
  classic(k, r, 0, [{ ...lower, w: 1.5 }, { ...upper, pil: undefined }], { pitch: 4, view: (h, L) => (looks(h, F, 0.4) && L > 20 ? 2 : 1), course: wash, cornice: [0.7, 0.7], top: ROOF });
  k.at(22.6, -11.2, F, () => {
    roofs(k, [[18, 0, 16, 12.4], [-18, 0, 16, 12.4], [31, 0.4, 12, 15], [-30.4, -0.4, 12.4, 15]], 13.1, 3.6, -0.7, clay); roofs(k, [[0.6, -28, 165, 13]], 12.8, 3.8, 0.4, clay);
    // porte-cochère with a columned loggia and pediment over it
    const z0 = 10.8, z1 = 17.4, x = 7.4; k.face(-x, z1, x, z1, 0, 6.4, rust, [-4.8, 0, 4.8].map((q) => ({ x: x + q, w: 3.5, y: 0, h: 5.2, k: 1 as const, back: null })), { d: 0.9, trim: wash, tw: 0.3 }); for (const e of [-1, 1]) k.face(e * x, e > 0 ? z1 : z0, e * x, e > 0 ? z0 : z1, 0, 6.4, rust, [{ x: 3.3, w: 3.7, y: 0, h: 5.2, k: 1, back: null }], { d: 0.9, trim: wash, tw: 0.3 });
    k.lid(rect(0, (z0 + z1) / 2, 14.8, 6.6), 6, wash, false); k.lid(rect(0, (z0 + z1) / 2, 14.8, 6.6), 6.9, S.step); k.band(rect(0, (z0 + z1) / 2, 14.8, 6.6), 6.3, 0.6, 0.4, wash); k.wall(-5.4, 10.95, 5.4, 10.95, 0.2, 4.6, W.arch);
    for (const q of [-6.5, -5.1, -1.8, 1.8, 5.1, 6.5]) k.col(q, 16.5, 6.9, 6.2, 0.4, wash, 2); k.skirt([-7, 17, 7, 17], 6.9, 7.8, { ...wash, s: K.RAIL }, { open: true }); k.box(0, 13.1, 14, 15.4, 1.1, 6.6, wash, true); k.pediment(0, 14, 14.6, 15.8, 3.2, 6.8, wash, rust); k.roof(0, 13, 14.6, 8, 14.3, 3, 0.1, clay, wash); k.sign(T.nms, 0, 13.65, 17.36, 12.4);
    for (const e of [-1, 1]) for (let i = 0; i < 2; i++) k.sign(T.show[(i + (e > 0 ? 1 : 0)) % 3], e * (12.9 + i * 10.6), 8.7, 6.75 + (i ? 1.6 : 0), 1.7, 0, 5.4);
    k.box(0, 13.9, 0, 17, 1.4, 17, wash); dome(k, 0, 0, 15.2, 7.2, 3.8, 6.6, sty(0x99a1a3, K.TILE, { a: 0.75, g: 0.25 }), wash, { lantern: 4, ribs: 12, ribS: sty(0xc3c8c8, K.WALL, { g: 0.3 }), cols: 16 }); k.steps(0, 17.6, 18, 0.45, 3, S.step, 0.4, true);
    dome(k, -14, -28, 13.4, 4.6, 1.8, 4, sty(0xb9c2c5, K.CURT, { cw: 1.2, ch: 1.4, a: 1, b: 0.1, p: 0 }), wash, { lantern: 1.6 });
  });
  // the 2006 extension behind: quiet glass and grey stone, and the round gallery
  const gl = sty(0xd4d8d8, K.CURT, { cw: 2.2, ch: 4, a: 0.95, b: 0.05, p: 0 }), st = sty(0x9c9a94, K.STONE, { a: 0.6, b: 0.25 }); k.prism(g, 0, 12, gl); k.prism(b, 0, 11, st); k.prism(b2, 0, 9, st); k.prism(d, 0, 15, sty(0xb4b1a8, K.FINS, { a: 0.12, b: 0.3 }));
}

// ------------------------------------------------------------------ Old St Joseph's
function sam(k: Kit) {
  const F = -0.682, p = R.sam.p, lo: Storey = { h: 5.4, S: rust, w: 2.3, y: 0.3, oh: 4.2, k: 1, back: W.arch, d: 1.1, pil: wash }, up: Storey = { h: 5, S: wash, w: 2.2, y: 0.9, oh: 3.2, k: 1, back: W.green, d: 0.9, pil: wash };
  classic(k, p, 0, [lo, up], { pitch: 3.5, trim: wash, view: (h, L) => (looks(h, F, 1.85) && L > 1.5 ? 2 : 1), course: wash, cornice: [0.7, 0.7], parapet: 1.1, rail: true });
  k.at(-3, 0, F, () => {
    roofs(k, [[0.5, -20, 46, 23], [-1.8, -44, 11, 22]], 11.2, 4, -0.8, clay); k.strip([24.6, -6, 25.4, -5.6, 30, -2.6, 33.4, 1.2, 37.4, 7.8, 38.9, 19.8], [13.6, -5, 13.8, 3.8, 18.6, 5.9, 22.6, 10.4, 25.4, 15.6, 26, 20.2], 11.3, 3.2, clay); k.strip([-12.4, -6, -13, 4, -19.2, 5.3, -25, 9.5, -25.8, 16.4], [-28.3, -9.6, -33.2, -4.8, -38.8, 2.2, -40.6, 10.2, -40.4, 17.4], 11.3, 3.2, clay);
    // centre: three arches, a columned loggia, pediment with the cross, dome behind
    const f = 4.4; k.box(0, 0, -1.7, 13, 11.2, 9.6, wash); k.face(-6.5, f, 6.5, f, 0, 5.6, rust, [-4.1, 0, 4.1].map((x) => ({ x: 6.5 + x, w: 2.6, y: 0.4, h: 4.3, k: 1 as const, back: W.door })), { d: 0.7, trim: wash, tw: 0.25 }); k.wall(-6.5, 3.1, -6.5, f, 0, 5.6, rust); k.wall(6.5, f, 6.5, 3.1, 0, 5.6, rust); k.box(0, 5.5, 3.6, 13.8, 0.5, 2.2, wash, true);
    row(k, -6.5, 3.5, 6.5, 3.5, 6, 3, { h: 4.9, S: wash, w: 1.9, y: 0.3, oh: 3.9, k: 1, back: W.green, d: 0.32 }, wash); for (const x of [-5.9, -5, -1.7, 1.7, 5, 5.9]) k.col(x, 4.2, 6, 4.9, 0.3, wash, 1); k.box(0, 10.9, 3, 13.6, 0.9, 3.4, wash, true); k.pediment(0, 3, 12.2, 13.8, 2.9, 3.6, wash, rust); k.sign(T.sam, 0, 11.35, 4.74, 8.6);
    k.box(0, 11, -3, 9.6, 2.6, 9.6, wash); dome(k, 0, -3, 13.4, 4.2, 2.6, 3.9, sty(0xa7b0b0, K.METAL, { a: 0.3, b: 0.3, g: 0.4 }), wash, { lantern: 1.6, ribs: 8, cols: 8 }); cross(k, 0, 21.6, -3, 2.2, wash); k.steps(0, f, 14, 0.4, 3, S.step, 0.4, true);
    for (const e of [-1, 1]) { k.at(e * 32.3 - (e < 0 ? 1.4 : -0.9), 21.4 - (e < 0 ? 4 : 0), e < 0 ? 0.08 : 0, () => { k.pediment(0, -0.4, 11.6, 9.6, 2.4, 1.2, wash, rust); k.sign(T.show[e < 0 ? 1 : 2], 0, 8.4, 0.35, 1.5, 0, 4); }); }
  });
}

// ------------------------------------------------------------------ Raffles Hotel
function raffles(k: Kit) {
  const { m, bar, w1, w2 } = R.raffles, F = 0.986, tile = sty(0x8f4a2e, K.TILE), rail: Sty = { ...wash, s: K.RAIL }; const g: Storey = { h: 5.2, S: rust, w: 2.5, y: 0.2, oh: 4, k: 1, back: W.arch, d: 1.2 }, u1: Storey = { h: 4.6, S: wash, w: 2.2, y: 0.5, oh: 3.3, k: 1, back: W.warm, d: 1, pil: wash }, u2: Storey = { h: 3.9, S: wash, w: 2, y: 0.5, oh: 2.6, back: W.warm, d: 0.9, pil: wash };
  classic(k, m, 0, [g, u1, u2], { pitch: 3.6, trim: wash, view: (h) => (looks(h, F, 0.9) ? 2 : 1), course: wash, cornice: [0.6, 1], top: null });
  for (const r of [bar, w1, w2]) classic(k, r, 0, [{ ...g, h: 4.8, oh: 3.7 }, { ...u1, h: 4.4 }], { pitch: 3.8, trim: wash, view: (h, L) => (L > 12 && (looks(h, F, 0.4) || looks(h, F - 1.57, 0.4)) ? 2 : 1), course: wash, cornice: [0.5, 0.9], top: null });
  k.at(0, 0, F, () => {
    roofs(k, [[-4, -20, 34, 67], [-2.8, -74, 30, 53], [-3.2, -103, 9, 12]], 14.2, 5, 0.9, tile, wash); for (const [x, z, w] of [[12.9, 11.8, 8.2], [-21.4, 11, 8.4]]) k.at(x, z, Math.PI / 4, () => k.roof(0, 0, w, w * 0.96, 14.3, 3.6, 0.5, tile, null, wash));
    roofs(k, [[-40, -80, 21, 63], [-37.5, -40, 34, 20]], 9.6, 4.2, 0.9, tile, wash); roofs(k, [[24, -39, 22, 20.5], [55, -40, 42, 22], [65, -0.5, 20.5, 59], [51, -4.7, 9, 9]], 9.6, 4.2, 0.9, tile, wash); k.at(-45.4, 8.6, -0.06, () => roofs(k, [[0, 0, 22.4, 35.5]], 9.6, 5, 1, tile, wash));
    // garden front: Palladian centre with gable, balustraded balcony, iron and glass porch
    k.at(-4.3, 12.8, 0, () => {
      k.box(0, 0, 0, 11.4, 14.4, 1, wash); k.face(-5.7, 1.15, 5.7, 1.15, 0, 5, rust, [-3.7, 0, 3.7].map((x) => ({ x: 5.7 + x, w: 2.6, y: 0.2, h: 4, k: 1 as const, back: W.door })), { d: 0.6, trim: wash, tw: 0.24 }); for (const y of [5.4, 10]) { k.box(0, y, 1.6, 11.8, 0.3, 1.4, wash, true); k.skirt([-5.8, 2.2, 5.8, 2.2], y + 0.3, y + 1.2, rail, { open: true }); k.box(0, y + 1.2, 2.2, 11.7, 0.12, 0.2, wash); }
      for (const [y, h] of [[5.7, 3.4], [10.3, 3.2]]) for (const x of [-3.7, 0, 3.7]) { k.face(x - 1.4, 1.15, x + 1.4, 1.15, y, y + h + 0.5, wash, [{ x: 1.4, w: 1.9, y: y, h, k: x ? 0 : 1, back: W.warm }], { d: 0.4, trim: wash, tw: 0.18 }); }
      for (const x of [-5.3, -1.9, 1.9, 5.3]) k.col(x, 1.6, 5.7, 8.7, 0.26, wash, 1); k.pediment(0, 0.9, 14.9, 12.6, 3.3, 2.6, wash, rust); k.sign(T.raf, 0, 15.5, 1.9, 7.2); k.box(0, 14.3, 0.9, 12.4, 0.35, 2.4, wash, true);
      const iron = sty(0xf2f0e8, K.METAL, { a: 0.4, b: 0.4, g: 0.6 }); k.box(0, 4.4, 6.4, 12, 0.35, 10, iron, true); k.use(sty(0xe8eeee, K.CURT, { cw: 1, ch: 1, a: 1, b: 0.12, p: 4 })); k.quad([-6, 4.76, 11.4], [0, 5.7, 11.4], [0, 5.7, 1.4], [-6, 4.76, 1.4]); k.quad([0, 5.7, 11.4], [6, 4.76, 11.4], [6, 4.76, 1.4], [0, 5.7, 1.4]); k.pediment(0, 11.3, 4.8, 12, 1, 0.3, iron, iron); for (const x of [-5.4, 5.4]) for (const z of [2.4, 6.6, 10.8]) k.cyl(x, 0, z, 0.16, 0.12, 4.4, k.d(8, 5), iron); k.use(S.lamp); for (const z of [4, 8]) k.quad([-0.4, 4.38, z - 0.4], [0.4, 4.38, z - 0.4], [0.4, 4.38, z + 0.4], [-0.4, 4.38, z + 0.4]); k.box(0, 0.02, 7, 14, 0.06, 12, S.pave);
    });
  });
}

// ------------------------------------------------------------------ Gothic churches
interface Nave { z0: number; z1: number; hw: number; aw: number; ya: number; yc: number; yr: number; n: number; S: Sty; tile: Sty; glass: Sty; pin: number }
/** Nave and aisles along local Z between z0 (altar) and z1 (door), with pointed windows, buttresses and pinnacles. */
function nave(k: Kit, o: Nave) {
  const { z0, z1, hw, aw, ya, yc, yr, n, S: s, tile, glass } = o, L = z1 - z0, P = L / n, rise = Math.min(2.4, (yc - ya) * 0.45);
  for (const e of [-1, 1]) {
    const a = e > 0 ? z1 : z0, b = e > 0 ? z0 : z1; row(k, e * aw, a, e * aw, b, 0, n, { h: ya, S: s, w: P * 0.36, y: ya * 0.24, oh: ya * 0.58, k: 2, back: glass, d: 0.45 }, s); row(k, e * hw, a, e * hw, b, ya + rise - 0.3, n, { h: yc - ya - rise + 0.3, S: s, w: P * 0.4, y: 0.6, oh: yc - ya - rise - 0.7, k: 2, back: glass, d: 0.35 }, s);
    k.box(e * aw, ya - 0.05, (z0 + z1) / 2, 0.7, 0.75, L, s, true); k.box(e * hw, yc - 0.05, (z0 + z1) / 2, 0.7, 0.8, L, s, true); k.use(tile); const lean = (x0: number, y0: number, x1: number, y1: number) => (e > 0 ? k.quad([x0, y0, z1], [x0, y0, z0], [x1, y1, z0], [x1, y1, z1]) : k.quad([x0, y0, z0], [x0, y0, z1], [x1, y1, z1], [x1, y1, z0])); lean(e * aw, ya + 0.3, e * hw, ya + rise); lean(e * (hw + 0.1), yc + 0.4, 0, yr);
    for (let i = 0; i <= n; i++) { const z = z0 + i * P; k.box(e * (aw + 0.45), 0, z, 1, ya * 0.62, 0.75, s); k.box(e * (aw + 0.2), ya * 0.62, z, 0.6, ya * 0.38 + 0.4, 0.65, s); pinnacle(k, e * (aw + 0.1), z, ya + 0.4, 0.55, o.pin, s); if (k.hi) pinnacle(k, e * hw, z, yc + 0.6, 0.45, o.pin * 0.8, s); }
  }
  for (const [z, d] of [[z1, 1], [z0, -1]]) { k.use(s); const l = -hw * d, r = hw * d, i = k.vert(l, 0, z, 0, 0, d, 0, 0); k.vert(r, 0, z, 0, 0, d, hw * 2, 0); k.vert(r, yc, z, 0, 0, d, hw * 2, yc); k.vert(0, yr + 0.4, z, 0, 0, d, hw, yr); k.vert(l, yc, z, 0, 0, d, 0, yc); k.tri(i, i + 1, i + 2); k.tri(i, i + 2, i + 3); k.tri(i, i + 3, i + 4); for (const e of [-1, 1]) { const x0 = e * hw, x1 = e * aw, j = k.vert(x0, 0, z, 0, 0, d, 0, 0); k.vert(x1, 0, z, 0, 0, d, aw - hw, 0); k.vert(x1, ya + 0.3, z, 0, 0, d, aw - hw, ya); k.vert(x0, ya + rise, z, 0, 0, d, 0, ya + rise); if (e * d > 0) { k.tri(j, j + 1, j + 2); k.tri(j, j + 2, j + 3); } else { k.tri(j, j + 2, j + 1); k.tri(j, j + 3, j + 2); } } k.bar([l, yc + 0.5, z], [0, yr + 0.5, z], 0.6, s); k.bar([0, yr + 0.5, z], [r, yc + 0.5, z], 0.6, s); }
}
/** Four gothic wall faces of a square tower stage. */
function stage(k: Kit, x: number, z: number, w: number, y0: number, y1: number, s: Sty, op: { w: number; y: number; h: number }[], back: Sty | null, trim: Sty) {
  for (let i = 0; i < 4; i++) k.at(x, z, (i * Math.PI) / 2, () => { if (k.hi) k.face(-w / 2, w / 2, w / 2, w / 2, y0, y1, s, op.map((o, j) => ({ x: w / 2 + (j - (op.length - 1) / 2) * (w / (op.length + 0.35)), w: o.w, y: y0 + o.y, h: o.h, k: 2 as const, back })), { d: 0.5, trim, tw: 0.2 }); else k.wall(-w / 2, w / 2, w / 2, w / 2, y0, y1, op.length ? { ...s, s: K.ARCH, cw: w / op.length, ch: y1 - y0, a: 0.4, b: 0.66, p: 5 } : s); });
}
function spire(k: Kit, x: number, z: number, y0: number, y1: number, r: number, s: Sty) {
  const e = Math.PI / 8; k.lathe(x, z, [[r, y0], [r * 0.52, y0 + (y1 - y0) * 0.5], [0.12, y1]], 8, s, e, e + Math.PI * 2, true); if (!k.hi) return; for (const f of [0.08, 0.36]) for (let i = 0; i < 4; i++) k.at(x, z, (i * Math.PI) / 2, () => { const y = y0 + (y1 - y0) * f, q = r * (1 - f * 0.96) * 0.92, w = r * 0.3 * (1 - f); k.box(0, y, q - w * 0.2, w, w * 1.7, w * 0.8, s); k.wall(-w * 0.3, q + w * 0.23, w * 0.3, q + w * 0.23, y + w * 0.3, y + w * 1.6, W.dark); k.pediment(0, q - w * 0.1, y + w * 1.75, w * 1.3, w * 1.2, w, s); });
}
function andrews(k: Kit) {
  const s = sty(0xf1efe8, K.WALL, { g: 0.95 }), gl = W.stain; k.at(-12, 41.5, -0.4674, () => {
    nave(k, { z0: -57.6, z1: -4.8, hw: 5.9, aw: 10, ya: 9.6, yc: 17, yr: 23.2, n: 9, S: s, tile: slate, glass: gl, pin: 2.6 });
    // transepts with great windows, then the carriage porches
    for (const e of [-1, 1]) {
      const z = -37.6, w = 11.4, x = 19.4; k.at(e * 5.9, z, (e * Math.PI) / 2, () => {
        const L = x - 5.9; for (const f of [-1, 1]) { const a = f > 0 ? L : 0, b = f > 0 ? 0 : L; row(k, f * w * 0.5, a, f * w * 0.5, b, 0, 2, { h: 17, S: s, w: 1.9, y: 4, oh: 9, k: 2, back: gl, d: 0.45 }, s); k.box(f * w * 0.5, 16.95, L / 2, 0.7, 0.8, L, s, true); k.use(slate); if (f > 0) k.quad([w * 0.5, 17.4, L], [w * 0.5, 17.4, 0], [0, 23, 0], [0, 23, L]); else k.quad([-w * 0.5, 17.4, 0], [-w * 0.5, 17.4, L], [0, 23, L], [0, 23, 0]); k.box(f * w * 0.5, 0, L + 0.2, 1.3, 17.6, 1.3, s); pinnacle(k, f * w * 0.5, L + 0.2, 17.6, 1.1, 5, s); }
        k.face(-w / 2, L, w / 2, L, 0, 17.4, s, [{ x: w / 2, w: 4.8, y: 7.2, h: 8.6, k: 2, back: gl }], { d: 0.6, trim: s, tw: 0.35 }); k.use(s); const i = k.vert(-w / 2, 17.4, L, 0, 0, 1, 0, 0); k.vert(w / 2, 17.4, L, 0, 0, 1, w, 0); k.vert(0, 23.6, L, 0, 0, 1, w / 2, 6); k.tri(i, i + 1, i + 2); k.bar([-w / 2, 17.6, L], [0, 23.8, L], 0.6, s); k.bar([0, 23.8, L], [w / 2, 17.6, L], 0.6, s); cross(k, 0, 23.8, L, 1.8, s);
        const pl = 11.4, pw = 10; for (const f of [-1, 1]) k.bays(f * pw * 0.5, f > 0 ? L + pl : L + 0.6, f * pw * 0.5, f > 0 ? L + 0.6 : L + pl, 0, 6.6, s, 2, [{ w: 3.4, y: 0, h: 5.2, k: 2, back: null }], { d: 0.6, trim: s, tw: 0.22 }); k.face(-pw / 2, L + pl, pw / 2, L + pl, 0, 6.6, s, [{ x: pw / 2, w: 5, y: 0, h: 5.9, k: 2, back: null }], { d: 0.6, trim: s, tw: 0.3 }); k.roof(0, L + pl / 2 + 0.2, pw, pl, 6.6, 3, 0.1, slate, s, s); for (const f of [-1, 1]) { k.box(f * pw * 0.5, 0, L + pl, 1, 6.8, 1, s); pinnacle(k, f * pw * 0.5, L + pl, 6.8, 0.9, 3.2, s); } k.wall(-2, L + 0.06, 2, L + 0.06, 0, 4.6, W.door);
      });
    }
    // apse
    k.lathe(0.3, -57.6, [[6.2, 0], [6.2, 14]], 8, { ...s, s: k.hi ? K.ARCH : K.WALL, cw: 2.6, ch: 14, a: 0.42, b: 0.62, p: 5 }, Math.PI / 2, Math.PI * 1.5, true); k.lathe(0.3, -57.6, [[6.5, 14], [6.5, 14.7], [0, 20]], 8, slate, Math.PI / 2, Math.PI * 1.5, true); for (let i = 0; i <= 4; i++) { const a = Math.PI / 2 + (i / 4) * Math.PI; pinnacle(k, 0.3 + Math.sin(a) * 6.3, -57.6 + Math.cos(a) * 6.3, 14, 0.7, 2.8, s); k.box(0.3 + Math.sin(a) * 6.5, 0, -57.6 + Math.cos(a) * 6.5, 0.9, 11, 0.9, s); }
    // tower and spire, 63 m
    const x = -0.1, z = 0.7, w = 9.8; stage(k, x, z, w, 10.6, 19.4, s, [{ w: 1.5, y: 1.6, h: 5.6 }, { w: 1.5, y: 1.6, h: 5.6 }], gl, s); stage(k, x, z, w - 0.5, 19.9, 30, s, [{ w: 1.7, y: 1.6, h: 6.8 }, { w: 1.7, y: 1.6, h: 6.8 }], sty(0x8a8a86, K.SHUT), s); for (let i = 0; i < 4; i++) k.at(x, z, (i * Math.PI) / 2, () => { if (i !== 2) k.face(-w / 2, w / 2, w / 2, w / 2, 0, 10.2, s, [{ x: w / 2, w: 3.8, y: 0, h: 7.4, k: 2, back: W.door }], { d: 1.1, trim: s, tw: 0.4 }); });
    for (const y of [10.2, 19.4, 29.8]) k.band(rect(x, z, w, w), y, 0.5, 0.4, s); for (const a of [-1, 1]) for (const b of [-1, 1]) { const px = x + a * w * 0.5, pz = z + b * w * 0.5; k.box(px, 0, pz, 2.4, 10.4, 2.4, s); k.box(px, 10.4, pz, 1.9, 9.2, 1.9, s); k.box(px, 19.6, pz, 1.5, 10.8, 1.5, s); pinnacle(k, px, pz, 30.2, 1.4, 7.4, s); }
    k.lid(rect(x, z, w, w), 30.3, S.step); spire(k, x, z, 30.3, 61, 4.7, s); cross(k, x, 60.8, z, 2.4, S.gold);
  });
}
function chijmes(k: Kit) {
  const { ca, do: dorm, lo, vi, nb } = R.chijmes, s = sty(0xeee9dc, K.WALL, { g: 0.9 }), cream = sty(0xe9e2cf, K.WALL, { g: 0.55 }), base = sty(0xe3dcc9, K.STONE, { a: 0.3, b: 0.14, g: 0.5 }), F = -2.168; k.at(-24, -15, F, () => {
    const cx = 1.2; k.at(cx, 0, 0, () => {
      nave(k, { z0: -12.8, z1: 17.6, hw: 4.8, aw: 8.6, ya: 8.4, yc: 14.6, yr: 20.4, n: 6, S: s, tile: slate, glass: W.stain, pin: 2.4 });
      k.lathe(-0.6, -12.8, [[5, 0], [5, 12]], 8, { ...s, s: k.hi ? K.ARCH : K.WALL, cw: 2, ch: 12, a: 0.4, b: 0.6, p: 5 }, Math.PI / 2, Math.PI * 1.5, true); k.lathe(-0.6, -12.8, [[5.3, 12], [5.3, 12.6], [0, 17.6]], 8, slate, Math.PI / 2, Math.PI * 1.5, true);
      // west front: porch, belfry, slim spire held by flying buttresses
      const z = 19.6, w = 6; k.face(-w / 2, z + w / 2, w / 2, z + w / 2, 0, 9, s, [{ x: w / 2, w: 2.8, y: 0, h: 6.4, k: 2, back: W.door }], { d: 1, trim: s, tw: 0.35 }); k.wall(-w / 2, z - w / 2, -w / 2, z + w / 2, 0, 9, s); k.wall(w / 2, z + w / 2, w / 2, z - w / 2, 0, 9, s); stage(k, 0, z, w, 9.3, 17, s, [{ w: 2.6, y: 1.2, h: 5.6 }], W.stain, s); stage(k, 0, z, w - 0.7, 17.4, 24.6, s, [{ w: 1.1, y: 1, h: 5 }, { w: 1.1, y: 1, h: 5 }], W.dark, s); for (const y of [9, 17, 24.6]) k.band(rect(0, z, w, w), y, 0.4, 0.3, s);
      for (const a of [-1, 1]) for (const b of [-1, 1]) { const px = a * w * 0.5, pz = z + b * w * 0.5; k.box(px, 0, pz, 1.3, 17, 1.3, s); k.box(px, 17, pz, 1, 7.8, 1, s); pinnacle(k, px, pz, 24.8, 0.9, 5, s); if (b > 0) { k.box(px + a * 3.2, 0, pz - 1, 1.1, 11, 1.4, s); pinnacle(k, px + a * 3.2, pz - 1, 11, 1, 4.6, s); k.bar([px + a * 3.2, 10.6, pz - 1], [px, 15.6, pz - 0.4], 0.5, s); } }
      k.lid(rect(0, z, w, w), 25, S.step); spire(k, 0, z, 25, 41, 2.7, s); cross(k, 0, 40.8, z, 2, S.gold); k.steps(0, z + w / 2, 7, 0.45, 3, S.step, 0.4, true);
    });
  });
  const lower: Storey = { h: 4.6, S: base, w: 2.2, y: 0.2, oh: 3.6, k: 1, back: W.arch, d: 0.9 }, pt: Storey = { h: 4.4, S: cream, w: 1.6, y: 0.9, oh: 2.8, k: 2, back: W.green, d: 0.4, sill: true }, tile = sty(0x8a4e34, K.TILE), long = (h: number, L: number) => (L > 45 && !looks(h, F, 0.4) ? 2 : 1);
  classic(k, dorm, 0, [lower, pt, { ...pt, h: 4.2 }], { pitch: 4.1, trim: s, view: long, course: s, cornice: [0.6, 0.7] }); classic(k, lo, 0, [{ ...lower, h: 4.4, oh: 3.4 }, { ...pt, h: 4, k: 0, w: 1.4, oh: 2.4 }], { pitch: 4.4, trim: s, view: (h, L) => (L > 60 && looks(h, F + Math.PI, 1.9) ? 2 : 1), course: s, cornice: [0.5, 0.6] }); for (const r of [vi, nb]) classic(k, r, 0, [{ ...lower, h: 4.4, oh: 3.4 }, { ...pt, h: 4.2 }], { pitch: 4.2, view: () => 1, course: s, cornice: [0.5, 0.6] }); for (const r of [vi, nb]) k.hip(r, 9.1, 2.6, 3.4, tile); k.hip(ca, 10.5, 3, 4.6, tile);
  k.at(0, 0, F, () => { roofs(k, [[-12.5, -49.6, 74, 16.4], [-41.6, -14, 15.6, 57]], 13.7, 4.4, 0.4, tile); roofs(k, [[-18.5, -73, 86, 8.8], [-57.6, -12, 7.4, 126]], 8.8, 2.8, 0.4, tile); });
  classic(k, ca, 0, [{ ...lower, h: 5, w: 1.6, oh: 3.6 }, { h: 4.8, S: s, w: 1.5, y: 0.7, oh: 3.3, back: W.green, pil: s }], { pitch: 3.7, trim: s, view: (h) => (looks(h, F, 1.75) ? 2 : 1), course: s, cornice: [0.7, 0.8], parapet: 0.9 }); k.at(-8, -45, F, () => { k.lathe(-15.8, 2, [[6.6, 0], [6.6, 10.4]], k.d(16, 8), { ...s, s: K.WIN, cw: 2.4, ch: 5, a: 0.5, b: 0.62, p: 5 }); k.lathe(-15.8, 2, [[7.2, 10.4], [7.2, 11], [0, 14.4]], k.d(16, 8), tile); });
  k.at(0, 0, F, () => k.sign(T.chij, -20, 7.9, -78.4, 6, Math.PI));
}

export const museum: LandmarkDef[] = [
  landmark('natmus', 'National Museum of Singapore', -390, -400, 100, [32342169, ...Array.from({ length: 10 }, (_, i) => 1066693844 + i)], natmus, (k) => { const { n, s, c, r, g, b, b2, d } = R.natmus; for (const q of [n, s, c, r]) k.prism(q, 0, 13, { ...wash, s: K.WIN, cw: 3.6, ch: 6, a: 0.45, b: 0.55 }, clay); for (const q of [g, b, b2, d]) k.prism(q, 0, 11, S.grey); k.at(22.6, -11.2, 2.278, () => { k.box(0, 0, 14, 14.8, 14, 6.6, wash); k.roof(0, 13, 14.8, 8, 14, 3, 0.1, clay, wash); k.lathe(0, 0, [[7, 13], [7, 19.5], [6, 23], [3.4, 25.4], [0, 27]], 12, sty(0x99a1a3)); }); }),
  landmark('sam', "Old St Joseph's (Singapore Art Museum)", -115, -464, 70, [172596735], sam, (k) => { k.prism(R.sam.p, 0, 11.5, { ...wash, s: K.ARCH, cw: 3.5, ch: 5.2, a: 0.6, b: 0.7 }, clay); k.at(-3, 0, -0.682, () => { k.box(0, 0, -1, 13, 13, 11, wash); k.lathe(0, -3, [[4.2, 13], [4.2, 16], [3, 19], [0, 20.4]], 10, S.steel); }); }),
  landmark('raffles', 'Raffles Hotel', 290, -195, 130, [3413910, 254815862, 254815951, 254816013, 254815979, 254815947, 254816010, 254815975, 254816029, 254815967, 254816025, 254815995, 254816048, 254816042, 254816011, 254815989, 254816031, 254816040, 254815972, 254816030, 254816039, 254815936, 254815935, 254816044, 254816004, 254815960, 254816043, 254816036, 254816033, 254816017, 254815983, 254815939, 254816015, 254816032, 254816008, 254815973, 254816046, 254816006, 254815966, 254816022, 254815992, 254816055, 254816041, 1228813829, 1228813830, 254833690, 254833691, 254833693], raffles, (k) => { const w = { ...wash, s: K.WIN, cw: 3.6, ch: 4.6, a: 0.55, b: 0.6, p: 5 }, t = sty(0x8f4a2e, K.TILE); k.prism(R.raffles.m, 0, 14, w); for (const r of [R.raffles.bar, R.raffles.w1, R.raffles.w2]) k.prism(r, 0, 9.5, w, t); k.at(0, 0, 0.986, () => roofs(k, [[-4, -20, 34, 67], [-2.8, -74, 30, 53]], 14, 5, 0.9, t)); }),
  landmark('chijmes', 'CHIJMES', 10, -227, 95, [97666818, 97666817, 183320721, 183319245, 97666815, 97666910], chijmes, (k) => { const c = sty(0xe9e2cf, K.WIN, { cw: 4, ch: 4.4, a: 0.4, b: 0.6, p: 5 }), t = sty(0x9a5b42, K.TILE); k.prism(R.chijmes.do, 0, 13.5, c, t); k.prism(R.chijmes.lo, 0, 8.8, c, t); k.prism(R.chijmes.ca, 0, 10, c, t); k.at(-24, -15, -2.168, () => { k.box(1.2, 0, 2.4, 17, 8.4, 30, wash); k.box(1.2, 0, 2.4, 9.6, 14.6, 30, wash); k.roof(1.2, 2.4, 9.6, 30, 14.6, 5.8, 0, slate, wash); k.box(1.2, 0, 19.6, 6.6, 25, 6.6, wash); k.lathe(1.2, 19.6, [[2.9, 25], [0, 42]], 6, wash); }); }),
  landmark('standrews', "St Andrew's Cathedral", 25, 60, 75, [155980025, 699194152, ...Array.from({ length: 13 }, (_, i) => 699194155 + i)], andrews, (k) => k.at(-12, 41.5, -0.4674, () => { const w = { ...wash, s: K.ARCH, cw: 5.8, ch: 9, a: 0.35, b: 0.6, p: 5 }; k.box(0, 0, -31, 20, 9.6, 53, w); k.box(0, 0, -31, 11.8, 17, 53, w); k.roof(0, -31, 11.8, 53, 17, 6, 0, slate, wash); k.box(0, 0, -37.6, 39, 17, 11.4, w); k.roof(0, -37.6, 39, 11.4, 17, 6, 0, slate, wash); k.box(0, 0, -37.6, 62, 8, 10, wash); k.box(0, 0, 0.7, 11.6, 30.5, 11.6, w); k.lathe(0, 0.7, [[5, 30.5], [0, 62]], 8, wash); for (const a of [-1, 1]) for (const b of [-1, 1]) k.lathe(a * 5, 0.7 + b * 5, [[1, 30.5], [0, 38]], 4, wash); })),
];

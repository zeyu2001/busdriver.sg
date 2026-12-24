import type { LandmarkDef } from '../../../core/types';
import { rng } from '../../../core/shared';
import { DARK, GOLD, GRANITE, Kit, P, type Paint, type Prof, type V3, ROOF, TILE, WHITE, landmark, mixHex, rect, tint } from './kit';

// ------------------------------------------------------------------ Buddha Tooth Relic Temple
const red = P(0xa3261c, { r: 0.55, wear: 0.2, glow: 0.14 }), redLo = P(0x7a1a14, { r: 0.6, wear: 0.2, glow: 0.1 }), plaster = P(0xefe6d3, { wear: 0.35, glow: 0.2 }), slate = TILE(0x59605f, 0.34, 0.5), slateRidge = P(0x767b78, { wear: 0.35, r: 0.7 }), rafters = P(0x8e2a1c, { pat: 'rafters', gl: 0x3b120d, gw: 0.5, gh: 2, r: 0.7, glow: 0.16 }), bronze = P(0xb98a34, { pat: 'lattice', gl: 0x241009, gw: 0.34, gh: 0.34, lit: 0.95, m: 0.5, r: 0.45 }), stone = P(0xb9b4a8, { r: 0.7, wear: 0.4 });
const lantern = P(0xd2281c, { r: 0.6, wear: 0, glow: 0.75 });

/** One storey of a timber front, L long, facing +Z at z=0: columns, tie beams, bracket sets, lattice windows. */
function timber(k: Kit, L: number, y0: number, y1: number, bays: number, r = 0.24, window = true, fine = !k.lo) {
  const w = L / bays, h = y1 - y0; k.wall(-L / 2, 0, L / 2, 0, y0, y1, plaster);
  k.box(0, y1 - 1.4, 0.1, L, 0.34, 0.34, red); k.box(0, y1 - 0.34, 0.16, L, 0.34, 0.5, red); k.box(0, y0, 0.08, L, 0.3, 0.3, redLo);
  for (let i = 0; i <= bays; i++) { const x = -L / 2 + i * w; if (!fine) k.box(x, y0, 0.05, r * 1.8, h, r * 2, red); else { k.cyl(x, y0, 0.08, r, r * 0.92, h, 7, red, false); k.box(x, y0, 0.08, r * 2.9, 0.22, r * 2.9, stone); }
    // dougong: stacked arms on every column and between
    if (fine) for (const dx of i < bays ? [0, w / 2] : [0]) { k.box(x + dx, y1 - 1.0, 0.25, 0.3, 0.2, 0.5, tint(red, 0xc85a32)); k.box(x + dx, y1 - 0.8, 0.34, 0.95, 0.17, 0.24, tint(red, 0xd9b45a)); k.box(x + dx, y1 - 0.63, 0.45, 0.3, 0.2, 0.75, tint(red, 0xc85a32)); } }
  if (window) for (let i = 0; i < bays; i++) { const x = -L / 2 + (i + 0.5) * w, ww = Math.min(w * 0.68, 2.4), hh = h * 0.42, y = y0 + h * 0.26; k.g.quad([x - ww / 2, y, 0.05], [x + ww / 2, y, 0.05], [x + ww / 2, y + hh, 0.05], [x - ww / 2, y + hh, 0.05], bronze, 0, 0, Math.round(ww / 0.34), Math.round(hh / 0.34)); if (fine) { k.g.quad([x - ww / 2 - 0.12, y, 0.03], [x + ww / 2 + 0.12, y, 0.03], [x + ww / 2 + 0.12, y + hh + 0.12, 0.03], [x - ww / 2 - 0.12, y + hh + 0.12, 0.03], red); k.box(x, y - 0.12, 0.08, ww + 0.3, 0.12, 0.16, red); } }
}
/** A storey on all four sides of a rectangle (half sizes a, b). */
function storey(k: Kit, cx: number, cz: number, a: number, b: number, y0: number, y1: number, bay = 3.3, sides = 15, win = true, fine = !k.lo) {
  const F: [number, number, number, number][] = [[0, b, 0, a], [a, 0, Math.PI / 2, b], [0, -b, Math.PI, a], [-a, 0, -Math.PI / 2, b]];
  F.forEach(([x, z, r, h], i) => { if (sides & (1 << i)) k.at(cx + x, 0, cz + z, r, () => timber(k, h * 2, y0, y1, Math.max(1, Math.round((h * 2) / bay)), 0.22, win, fine && i !== 2)); });
}
const roof = (k: Kit, x: number, y: number, z: number, ai: number, bi: number, a: number, b: number, H: number, lift = 0.9) => k.tang(x, y, z, ai, bi, a, b, H, lift, slate, slateRidge, rafters, 0.7, !k.lo && z > -14);
/** Ridge ornaments: fish tails at the ends, a flaming pearl in the middle. */
function ridgeEnds(k: Kit, x: number, y: number, z: number, L: number, s: number, alongZ = false) {
  k.at(x, y, z, alongZ ? Math.PI / 2 : 0, () => { for (const e of [1, -1]) k.at(e * L, 0, 0, e > 0 ? 0 : Math.PI, () => k.plate([[-0.5 * s, 0], [0.35 * s, 0], [0.4 * s, 0.6 * s], [0.05 * s, 1.5 * s], [-0.45 * s, 1.9 * s], [-0.15 * s, 1.3 * s], [-0.3 * s, 0.7 * s]], 0.14 * s, 0.28 * s, GOLD)); });
}
/** Sitting guardian lion on a plinth. */
function lion(k: Kit, x: number, z: number, y: number) { k.box(x, y, z, 1.1, 1.0, 1.5, GRANITE); k.box(x, y + 1, z - 0.25, 0.62, 0.62, 0.85, stone); k.lathe(x, y + 1.0, z + 0.2, [[0.2, 0], [0.34, 0.4], [0.32, 0.8], [0.2, 1.0]], 7, stone); k.lathe(x, y + 1.75, z + 0.3, [[0.18, 0], [0.42, 0.2], [0.45, 0.45], [0.28, 0.72], [0, 0.8]], 7, stone); k.box(x, y + 1.95, z + 0.68, 0.34, 0.26, 0.3, stone); for (const s of [1, -1]) k.box(x + s * 0.2, y + 1, z + 0.48, 0.17, 0.6, 0.2, stone); }

function tooth(k: Kit) {
  k.at(0, 0, 0, 1.073, () => {
    const X = -1.75; k.prism(rect(31.4, 66.5, -1.9, -18.25), -0.5, 1, GRANITE, tint(ROOF, 0xa8a49a)); k.prism(rect(27.1, 11.6, -1.35, 20.8), -0.5, 0.45, GRANITE, tint(ROOF, 0xb1aca1)); for (let i = 0; i < 3; i++) k.box(X, 0.4, 15.2 + i * 0.4, 13 - i * 0.6, 0.55 - i * 0.18, 0.8, GRANITE);
    // front hall: three storeys, each with its own roof
    storey(k, X, 6.65, 12.6, 5.0, 1, 7.4, 3.6, 15, false); roof(k, X, 6.9, 6.65, 11.4, 3.8, 15.2, 7.7, 1.9, 1.1);
    storey(k, X, 6.65, 11.2, 3.8, 8.4, 12.7, 3.2); roof(k, X, 12.2, 6.65, 10, 2.9, 13.7, 6.6, 1.8, 1.05);
    storey(k, X, 6.65, 9.8, 2.9, 13.6, 17.5, 2.8); roof(k, X, 17.0, 6.65, 7.6, 0, 12.8, 5.9, 5.6, 1.25); ridgeEnds(k, X, 22.6, 6.65, 7.4, 1.05);
    // entrance: three pairs of studded doors under a black and gold name board
    for (const s of [-1, 0, 1]) { const w = s ? 2.7 : 3.3, x = X + s * 3.6; k.box(x, 1, 11.75, w + 0.4, s ? 3.9 : 4.4, 0.2, redLo); k.card('doorR', x, 1.05, 11.88, w, s ? 3.6 : 4.1, 0xffffff, 0.5); }
    for (const s of [-1, 1]) for (const j of [0, 1]) { const x = X + s * (7.3 + j * 3.6); k.g.quad([x - 1.25, 2.3, 11.72], [x + 1.25, 2.3, 11.72], [x + 1.25, 4.9, 11.72], [x - 1.25, 4.9, 11.72], bronze, 0, 0, 7, 8); k.box(x, 2.1, 11.75, 2.8, 0.2, 0.2, red); k.box(x, 4.9, 11.75, 2.8, 0.2, 0.2, red); }
    k.at(X, 8.9, 10.62, 0, () => { k.box(0, 0, 0, 6.2, 1.75, 0.25, redLo); k.card('btrtHan', 0, 0.18, 0.15, 5.8, 1.4, 0xffffff, 0.9); });
    // long relic hall behind, with a garden on its roof
    storey(k, -2.7, -23, 9.2, 24, 1, 7.4, 3.9, 14, true, false); roof(k, -2.7, 6.9, -23, 8.2, 23, 11.6, 26.2, 1.7, 0.9);
    storey(k, -2.7, -23, 8.3, 23, 8.3, 12.7, 3.8, 14, true, false); roof(k, -2.7, 12.2, -23, 7.4, 22, 10.4, 25, 1.6, 0.85);
    storey(k, -2.7, -23, 7.5, 22.2, 13.5, 17.4, 3.7, 14, true, false); roof(k, -2.7, 16.9, -23, 6.6, 21, 9.6, 24.2, 1.6, 0.9); k.cap(rect(14, 43, -2.7, -23), 18.2, P(0x8d9a72, { wear: 0.6 })); k.parapet(rect(13.6, 42.6, -2.7, -23), 18.2, 0.9, 0.2, plaster);
    // rear cross wing
    storey(k, -2.7, -30.7, 12.4, 4.7, 1, 7.4, 3.3, 10, true, false); roof(k, -2.7, 12.3, -30.7, 8, 0, 14, 7, 4.6, 1.1); storey(k, -2.7, -30.7, 11.6, 4.4, 7.4, 12.7, 3.3, 15, true, false);
    // ten thousand buddhas pavilion: two roofs, bronze spire
    const Z = -13.4; storey(k, -2.35, Z, 4.5, 4.4, 18.2, 21.9, 3); roof(k, -2.35, 21.4, Z, 3.4, 3.3, 6.6, 6.5, 1.7, 0.9); storey(k, -2.35, Z, 3.3, 3.2, 22.9, 25.3, 2.2); roof(k, -2.35, 24.9, Z, 0.3, 0.3, 5.2, 5.1, 3.4, 1.0); k.lathe(-2.35, 28.2, Z, [[0.6, 0], [0.75, 0.25], [0.4, 0.45], [0.5, 0.8], [0.32, 0.95], [0.4, 1.3], [0.22, 1.45], [0.28, 1.75], [0.1, 1.9], [0.16, 2.2], [0.02, 3.1]], 10, GOLD);
    for (const [x, z] of [[-8, -40], [2.6, -40]]) { for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.cyl(x + a * 1.2, 18.2, z + b * 1.2, 0.15, 0.14, 2.6, 6, red, false); roof(k, x, 20.6, z, 0.12, 0.12, 2.3, 2.3, 1.5, 0.5); }
    if (!k.lo) for (let i = 0; i < 12; i++) k.bush(-7.5 + (i % 2) * 9.6, 18.2, -20 - i * 1.5, 2, 1.5, i, 0xffffff, i % 3 ? 'leaf' : 'bloom');
    // bell tower and drum tower with the link walls that close the forecourt
    for (const s of [1, -1]) { const x = X + s * 8.6; storey(k, x, 20.4, 3.0, 3.0, 0.45, 5.9, 3.0); roof(k, x, 5.5, 20.4, 2.4, 2.4, 4.7, 4.7, 1.3, 0.7); storey(k, x, 20.4, 2.35, 2.35, 6.6, 10.1, 2.4); roof(k, x, 9.7, 20.4, 0.2, 0.2, 4.2, 4.2, 3.0, 0.85); k.lathe(x, 12.6, 20.4, [[0.3, 0], [0.42, 0.2], [0.16, 0.45], [0.28, 0.75], [0.02, 1.4]], 8, GOLD);
      k.at(x + s * 2.5, 0, 14.9, (s * Math.PI) / 2, () => { timber(k, 5.6, 0.45, 4.4, 2, 0.2); }); k.at(x + s * 2.5, 0, 14.9, (-s * Math.PI) / 2, () => k.wall(-2.8, 0.3, 2.8, 0.3, 0.45, 4.4, plaster)); k.at(x + s * 2.5, 4.4, 14.9, Math.PI / 2, () => k.hip(0, 0, 0, 5.6, 1.8, 0.8, 5.6, slate, slateRidge, plaster)); lion(k, X + s * 4.6, 18.4, 0.45); }
    if (!k.lo) { for (let i = 0; i < 9; i++) { if (i === 4) continue; const x = X - 13.6 + i * 3.4; k.lathe(x, 5.75, 13.9, [[0.06, 0], [0.24, 0.06], [0.36, 0.3], [0.36, 0.45], [0.24, 0.68], [0.06, 0.74]], 8, lantern); }
      k.cyl(X, 0.45, 21, 0.75, 0.95, 0.3, 10, stone); k.lathe(X, 0.75, 21, [[0.5, 0], [0.95, 0.25], [1.05, 0.7], [0.9, 0.95], [1.05, 1.05]], 12, P(0x7c6330, { m: 0.7, r: 0.45 })); for (const s of [1, -1]) k.beam([X + s * 1.0, 1.7, 21], [X + s * 1.0, 2.3, 21], 0.12, 0.3, P(0x7c6330, { m: 0.7, r: 0.45 }));
      k.card('btrt', X, 0.95, 26.72, 6.4, 0, 0xffffff, 0.6); k.box(X, 0, 26.55, 7, 1.35, 0.25, redLo); }
  });
}

// ------------------------------------------------------------------ South Indian temples
interface Skin { body: Paint; hi: Paint; lo: Paint; cornice: Paint; cloth: number[]; skin: number[] }
const skin = (body: number, hi: number, lo: number, cor: number): Skin => ({ body: P(body, { wear: 0.25, glow: 0.14 }), hi: P(hi, { wear: 0.2, glow: 0.16 }), lo: P(lo, { wear: 0.25, glow: 0.12 }), cornice: P(cor, { pat: 'kudu', gl: lo, gw: 0.55, gh: 0.55, wear: 0.2, glow: 0.14 }), cloth: [0xc8483a, 0xe0b040, 0x3f7fb0, 0x4f9a62, 0xd98a9a, 0xe8e0c8, 0x8a5a9a, 0xd87a34], skin: [0xe0b090, 0xd8a078, 0x7fb0cc, 0x8cc09a, 0xe8c4a4, 0xc98a62] });
const fig = (c: number) => P(c, { wear: 0.12, r: 0.7, glow: 0.18 });
/** Standing deity or attendant, s metres tall, facing +Z: draped legs, torso, head with tall crown, two or four arms. round = seen from behind too. */
function figure(k: Kit, x: number, y: number, z: number, s: number, sk: Skin, seed: number, seated = false, round = false) {
  const r = rng(seed * 131 + 7), body = fig(sk.skin[Math.floor(r() * sk.skin.length)]), cloth = fig(sk.cloth[Math.floor(r() * sk.cloth.length)]), gold = tint(GOLD, 0xe4b545, 0.3), full = round || k.lo, n = k.lo ? 4 : full ? 5 : 3, A = full ? Math.PI * 2 : Math.PI, sway = (r() - 0.5) * 0.06 * s, Y = seated ? y - s * 0.16 : y;
  if (seated) k.box(x, y, z, s * 0.5, s * 0.2, s * 0.3, cloth); else k.lathe(x, y, z, [[0.12, 0], [0.1, 0.28], [0.125, 0.47]].map(([a, b]) => [a * s, b * s]) as Prof, n, cloth, false, 0, A, 1, 0.8);
  k.lathe(x + sway, Y + s * 0.45, z, [[0.085, 0], [0.13, 0.2], [0.04, 0.28], [0.072, 0.34], [0.068, 0.41]].filter((_, i) => !k.lo || i % 2 === 0).map(([a, b]) => [a * s, b * s]) as Prof, n, body, false, 0, A, 1, 0.75); k.lathe(x + sway, Y + s * 0.84, z, [[0.08 * s, 0], [0.055 * s, 0.07 * s], [0, 0.2 * s]], n, gold, false, 0, A); if (k.lo) return;
  const limb = (a: V3, b: V3, w: number) => { k.g.quad([a[0] - w / 2, a[1], a[2]], [a[0] + w / 2, a[1], a[2]], [b[0] + w / 2, b[1], b[2]], [b[0] - w / 2, b[1], b[2]], body, 0, 0, 1, 1, [0, 0.4, 1]); k.g.quad([b[0] - w / 2, b[1], b[2]], [b[0] + w / 2, b[1], b[2]], [a[0] + w / 2, a[1], a[2]], [a[0] - w / 2, a[1], a[2]], body, 0, 0, 1, 1, [0, 0.4, 1]); if (s < 0.95) return; const e = w * 0.8; k.g.quad([a[0], a[1], a[2]], [b[0], b[1], b[2]], [b[0], b[1] + e, b[2] - e / 2], [a[0], a[1] + e, a[2] - e / 2], body); k.g.quad([b[0], b[1], b[2]], [a[0], a[1], a[2]], [a[0], a[1] + e, a[2] - e / 2], [b[0], b[1] + e, b[2] - e / 2], body); };
  const arms = r() < 0.4 ? 4 : 2; for (let i = 0; i < arms; i++) { const sd = i % 2 ? 1 : -1, up = i > 1 ? 0.62 + r() * 0.12 : r() < 0.5 ? 0.42 : 0.55, ex = x + sway + sd * s * (0.19 + (i > 1 ? 0.03 : 0)), ey = Y + s * (i > 1 ? 0.6 : 0.52); limb([x + sway + sd * s * 0.1, Y + s * 0.62, z], [ex, ey, z + s * 0.03], s * 0.05); limb([ex, ey, z + s * 0.03], [ex + sd * s * (i > 1 ? 0.02 : -0.05), Y + s * (i > 1 ? up + 0.14 : up), z + s * 0.14], s * 0.045); }
}
/** Resting cow (Nandi), about s metres long, facing +Z. */
function cow(k: Kit, x: number, y: number, z: number, s: number, ry: number, p: Paint = fig(0xf1eee4)) {
  k.at(x, y, z, ry, () => { // long body, neck stretched forward, hanging dewlap, short horns
    k.lathe(0, 0, -s * 0.12, [[0.17 * s, 0], [0.2 * s, 0.12 * s], [0.17 * s, 0.27 * s], [0.07 * s, 0.34 * s], [0, 0.35 * s]], k.lo ? 5 : 8, p, false, 0, 6.2832, 0.85, 2); k.lathe(0, s * 0.3, s * 0.06, [[0.09 * s, 0], [0.05 * s, 0.08 * s], [0, 0.1 * s]], 5, p);
    k.beam([0, s * 0.12, s * 0.2], [0, s * 0.3, s * 0.42], s * 0.16, s * 0.2, p); k.beam([0, s * 0.36, s * 0.36], [0, s * 0.27, s * 0.62], s * 0.14, s * 0.13, p); for (const e of [1, -1]) { k.beam([e * s * 0.05, s * 0.47, s * 0.38], [e * s * 0.14, s * 0.54, s * 0.36], s * 0.03, s * 0.03, tint(p, 0x5a4a3a)); k.box(e * s * 0.13, 0, s * 0.24, s * 0.08, s * 0.07, s * 0.28, p); }
    if (!k.lo) k.box(0, s * 0.33, s * 0.2, s * 0.22, s * 0.05, s * 0.1, GOLD); });
}
/** Miniature shrine for tier corners. */
function aedicule(k: Kit, x: number, y: number, z: number, w: number, h: number, sk: Skin, i: number) { const c = tint(sk.hi, sk.cloth[i % sk.cloth.length]); k.box(x, y, z, w, h * 0.5, w, sk.hi); k.box(x, y + h * 0.5, z, w * 1.25, h * 0.1, w * 1.25, sk.lo); k.lathe(x, y + h * 0.6, z, [[w * 0.48, 0], [w * 0.62, h * 0.12], [w * 0.4, h * 0.3], [w * 0.08, h * 0.38]], k.lo ? 4 : 6, c); if (!k.lo) k.cyl(x, y + h * 0.97, z, w * 0.1, 0.01, h * 0.2, 4, GOLD, false); }

/** Gate tower. w along X, d along Z; front +Z. base = height of the stone storey with the doorway. */
function gopuram(k: Kit, cx: number, cz: number, w: number, d: number, base: number, H: number, tiers: number, sk: Skin, seed: number, doorW = 2) {
  k.at(cx, 0, cz, 0, () => {
    const back = k.lo ? 0 : 1; k.box(0, -0.3, 0, w + 0.9, 0.9, d + 0.9, GRANITE);
    for (const r of [0, Math.PI]) k.at(0, 0, 0, r, () => { k.arch(0, 0.0, d / 2, w, base, doorW, base * 0.62, 0.01, 'flat', d * 0.32, sk.body, sk.lo, r ? DARK : null, 0, GOLD); if (!r) { k.card('doorR', 0, 0.1, d * 0.2, doorW, base * 0.62, 0xf0c8a0, 0.6); }
      for (const s of [1, -1]) { for (const e of [0.62, 0.95]) k.box(s * w * 0.5 * e, 0.5, d / 2 + 0.08, 0.34, base - 1.1, 0.24, sk.hi); figure(k, s * w * 0.385, 0.75, d / 2 + 0.28, base * 0.52, sk, seed + s + 3); } });
    for (const s of [1, -1]) { k.at((s * w) / 2, 0, 0, (s * Math.PI) / 2, () => { k.wall(-d / 2, 0, d / 2, 0, 0, base, sk.body); for (const e of [-0.42, 0, 0.42]) k.box(d * e, 0.5, 0.08, 0.34, base - 1.1, 0.24, sk.hi); }); }
    k.band(rect(w, d), base - 0.65, 0.3, 0.25, sk.lo); k.band(rect(w, d), base - 0.35, 0.6, 0.5, sk.cornice, sk.hi);
    const top0 = H * 0.8, sum = (tiers * (tiers + 1)) / 2 + tiers * 2.2; let y = base + 0.25, id = seed;
    for (let t = 0; t < tiers; t++) {
      const h = ((top0 - base) * (tiers - t + 2.2)) / sum, f = (y - base) / (top0 - base), g = (y + h - base) / (top0 - base), W = w * (1 - 0.42 * f), D = d * (1 - 0.40 * f), W1 = w * (1 - 0.42 * g) + 0.1, D1 = d * (1 - 0.40 * g) + 0.1;
      const body = tint(sk.body, mixHex(sk.body.key, sk.cloth[(t * 3 + 2) % sk.cloth.length], 0.22)); k.loft(rect(W - 0.5, D - 0.5), y, rect(W1 - 0.35, D1 - 0.35), y + h, body, sk.hi); k.band(rect(W1 - 0.5, D1 - 0.5), y + h - 0.5, 0.55, 0.42, sk.cornice, sk.hi); k.box(0, y, 0, W - 0.1, 0.18, D - 0.1, sk.lo);
      const F: [number, number, number, number, number][] = [[0, D / 2, 0, W, 1], [W / 2, 0, Math.PI / 2, D, back], [0, -D / 2, Math.PI, W, back * 2], [-W / 2, 0, -Math.PI / 2, D, back]];
      for (const [x, z, r0, L, on] of F) k.at(x, y, z, r0, () => {
        const c = h * 1.02, nw = Math.min(L * 0.24, 1.7); // central niche with its horseshoe gable
        k.box(0, 0.1, -0.12, nw, h * 0.86, 0.5, DARK); for (const s of [1, -1]) k.box(s * nw * 0.5, 0.1, 0.06, 0.16, h * 0.86, 0.42, sk.hi); const gy = h * 0.9, gr = nw * 0.62; k.plate(Array.from({ length: k.lo ? 7 : 11 }, (_, i, a = (i / (k.lo ? 6 : 10)) * Math.PI * 1.24 - 0.377) => [Math.cos(a) * gr, gy + Math.sin(a) * gr * 0.95 + gr * 0.3]), 0.3, 0.3, sk.hi, sk.lo); k.plate(Array.from({ length: 7 }, (_, i, a = (i / 6) * Math.PI * 1.2 - 0.314) => [Math.cos(a) * gr * 0.6, gy + Math.sin(a) * gr * 0.58 + gr * 0.3]), 0.32, 0, tint(sk.hi, sk.cloth[(t + id) % sk.cloth.length]));
        figure(k, 0, 0.18, 0.12, h * 0.78, sk, id++, t % 2 === 1); if (!on) return;
        const room = L / 2 - nw / 2 - 0.55, n = Math.max(1, Math.round(room / (k.lo ? 1.6 : on > 1 ? 1.7 : r0 ? 1.1 : 0.8))); for (const s of [1, -1]) for (let i = 0; i < n; i++) { const xx = s * (nw / 2 + 0.12 + ((i + 0.5) / n) * room), big = (i + t) % 2 === 0; if (!big && !k.lo) k.box(xx, 0.15, -0.1, 0.16, h - 0.55, 0.3, sk.hi); figure(k, xx, 0.18, big ? 0.1 : 0.16, (big ? 0.76 : 0.6) * c, sk, id++, r() < 0.2); }
        function r() { return Math.abs(Math.sin(id * 12.9898 + seed) * 43758.5453) % 1; }
      });
      for (const a of [1, -1]) for (const b of [1, -1]) aedicule(k, a * (W / 2 - 0.3), y + 0.1, b * (D / 2 - 0.3), Math.min(0.75, h * 0.34), h * 0.9, sk, t * 2 + (a + 1) + (b > 0 ? 1 : 0)); y += h;
    }
    // barrel roof with horseshoe ends and its row of pots
    const L = w * 0.56, D = d * 0.56, h = H - top0, n = k.lo ? 6 : 12, B: [number, number][] = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 1.16 - 0.25; B.push([Math.cos(a) * D * 0.62, h * 0.30 + Math.sin(a) * h * 0.46]); } k.box(0, y, 0, L * 0.92, h * 0.25, D * 0.95, sk.body); const vault = tint(sk.cornice, mixHex(sk.hi.key, sk.cloth[2], 0.35));
    for (let i = 0; i < n; i++) { const [z0, y0] = B[i], [z1, y1] = B[i + 1]; k.g.quad([-L / 2, y + y0, z0], [L / 2, y + y0, z0], [L / 2, y + y1, z1], [-L / 2, y + y1, z1], vault, 0, i * 0.5, Math.round(L / 0.55), i * 0.5 + 0.5); }
    for (const s of [1, -1]) k.at((s * L) / 2, y, 0, (s * Math.PI) / 2, () => { k.plate(B.map(([a, b]) => [a * 1.2, b * 1.08]), 0.22, 0.24, sk.hi, sk.lo); k.plate(B.map(([a, b]) => [a * 0.78, h * 0.32 + (b - h * 0.3) * 0.74]), 0.24, 0, tint(sk.hi, sk.cloth[3])); figure(k, 0, h * 0.18, 0.3, h * 0.5, sk, seed + 77 + s); });
    figure(k, 0, y + h * 0.05, D * 0.6, h * 0.62, sk, seed + 91, true); const pots = Math.max(3, Math.round(L / 0.8) | 1); for (let i = 0; i < pots; i++) k.lathe(-L * 0.42 + (L * 0.84 * i) / (pots - 1), y + h * 0.74, 0, [[0.1, 0], [0.22, 0.14], [0.2, 0.28], [0.08, 0.38], [0.13, 0.46], [0.02, 0.85]], k.lo ? 5 : 8, GOLD);
  });
}
/** Tower over a sanctum: square tiers, eight-sided dome, gold pot. */
function vimana(k: Kit, x: number, y: number, z: number, r: number, h: number, sk: Skin, seed: number) {
  k.at(x, y, z, 0, () => { const w = r * 2; k.box(0, 0, 0, w, h * 0.22, w, sk.body); k.band(rect(w, w), h * 0.17, h * 0.07, 0.22, sk.cornice, sk.hi); const w1 = w * 0.74; k.box(0, h * 0.24, 0, w1, h * 0.2, w1, sk.body); k.band(rect(w1, w1), h * 0.39, h * 0.06, 0.18, sk.cornice, sk.hi); let id = seed;
    for (let f = 0; f < 4; f++) k.at(0, 0, 0, (f * Math.PI) / 2, () => { figure(k, 0, h * 0.24, w1 / 2 + 0.24, h * 0.22, sk, id++, true); if (!k.lo && r > 1.9) for (const s of [1, -1]) figure(k, s * w1 * 0.32, h * 0.24, w1 / 2 + 0.2, h * 0.17, sk, id++); aedicule(k, w * 0.42, h * 0.24, w * 0.42, r * 0.26, h * 0.2, sk, f); aedicule(k, w1 * 0.42, h * 0.45, w1 * 0.42, r * 0.2, h * 0.14, sk, f + 3); });
    k.lathe(0, h * 0.45, 0, [[r * 0.5, 0], [r * 0.5, h * 0.09], [r * 0.72, h * 0.13], [r * 0.78, h * 0.2], [r * 0.66, h * 0.3], [r * 0.38, h * 0.38], [r * 0.12, h * 0.42]], 8, [sk.body, sk.lo, tint(sk.hi, sk.cloth[2]), tint(sk.hi, sk.cloth[2]), sk.hi, sk.hi], true, Math.PI / 8, Math.PI * 2.125);
    for (let f = 0; f < 4; f++) k.at(0, h * 0.6, 0, (f * Math.PI) / 2, () => { const g = r * 0.36; k.plate(Array.from({ length: 9 }, (_, i, a = (i / 8) * Math.PI * 1.24 - 0.377) => [Math.cos(a) * g, Math.sin(a) * g + g * 0.6]), r * 0.78, r * 0.3, sk.hi, sk.lo); });
    k.lathe(0, h * 0.86, 0, [[r * 0.1, 0], [r * 0.2, h * 0.03], [r * 0.18, h * 0.06], [r * 0.06, h * 0.08], [0.01, h * 0.16]], 8, GOLD); });
}
/** Compound wall with sunk panels, facing +Z. */
function compound(k: Kit, x0: number, x1: number, z: number, h: number, sk: Skin, cows: boolean) {
  const L = x1 - x0, n = Math.max(1, Math.round(L / 1.9)), x = (x0 + x1) / 2; k.box(x, 0, z - 0.2, L, h, 0.36, sk.body); k.box(x, h, z - 0.2, L + 0.2, 0.22, 0.6, sk.lo); k.box(x, 0, z, L, 0.5, 0.12, sk.lo);
  for (let i = 0; i < n; i++) { const c = x0 + (L * (i + 0.5)) / n; if (!k.lo) k.arch(c, 0.5, z + 0.1, L / n, h - 0.5, L / n - 0.5, (h - 0.5) * 0.55, (h - 0.5) * 0.25, 'round', 0.1, sk.hi, sk.lo, tint(sk.body, mixHex(sk.body.key, sk.cloth[(i * 2) % 8], 0.3))); }
  if (cows) for (let i = 0; i < Math.max(2, Math.round(L / 2.6)); i++) cow(k, x0 + 0.8 + (i * (L - 1.6)) / (Math.max(2, Math.round(L / 2.6)) - 1), h + 0.2, z - 0.15, 1.35, i % 2 ? 0.5 : -0.5);
}

function mariamman(k: Kit) {
  const s = skin(0xe6dcc4, 0xf4ecd8, 0x5f93a8, 0xd8c08a), tile = P(0xa85c44, { pat: 'brick', gl: 0x7c4231, gw: 0.4, gh: 0.4, fw: 0.06, fh: 0.06, wear: 0.3 });
  k.at(0, 0, 0, 1.424, () => {
    k.prism(rect(28, 50, 0.5, 8.5), -0.4, 0.25, GRANITE, tile); gopuram(k, -1.9, 32.4, 7.4, 4.6, 4.9, 15.4, 5, s, 11, 2.1); k.card('mari', -1.9, 3.46, 34.85, 4.0, 0, 0xffffff, 0.8);
    compound(k, -13.2, -5.7, 34.2, 3.2, s, true); compound(k, 1.9, 13.8, 34.2, 3.2, s, true); for (const e of [1, -1]) k.at(0.5 + e * 13.7, 0, 9, (e * Math.PI) / 2, () => { k.box(0, 0, 0, 50, 3.0, 0.35, s.body); k.box(0, 3, 0, 50, 0.2, 0.55, s.lo); });
    k.at(-9.4, 0, 34.33, 0, () => k.card('mariT', 0, 1.6, 0, 4.2, 0, 0xffffff, 0.8));
    // open pillared hall on the way in
    k.box(1.8, 4.7, 14, 19.5, 0.5, 26, s.hi, ROOF); k.band(rect(19.5, 26, 1.8, 14), 4.75, 0.5, 0.3, s.cornice, s.hi); for (let i = 0; i < 6; i++) for (const x of [-7.4, -2.4, 6, 11]) k.column(x, 1.8 + i * 4.9, 0.25, 4.5, 0.24, i % 2 ? s.hi : tint(s.hi, 0xe8d4a0), s.lo);
    k.box(1.8, 0.25, 7, 12, 4.4, 9, s.body); for (let i = 0; i < 8 && !k.lo; i++) figure(k, -7 + i * 2.5, 5.25, 26.6, 1.25, s, 200 + i, false, true); for (const x of [-7.7, 11.3]) cow(k, x, 5.25, 26.4, 1.5, 0);
    // sanctum block with four towers
    k.box(0.4, 0.25, -6.2, 21, 4.6, 11.5, s.body, ROOF); k.band(rect(21, 11.5, 0.4, -6.2), 4.5, 0.55, 0.35, s.cornice, s.hi); for (let i = 0; i < 9; i++) k.box(-9.6 + i * 2.5, 0.25, -12.0, 0.4, 4.3, 0.25, s.hi);
    vimana(k, -2.5, 4.9, -8.7, 2.8, 7.6, s, 300); vimana(k, -7.3, 4.9, -4.7, 2.2, 5.6, s, 320); vimana(k, 2.2, 4.9, -5.2, 2.2, 5.6, s, 340); vimana(k, 8.2, 4.9, -5, 2.2, 5.6, s, 360);
    vimana(k, -11, 0.25, 21, 1.5, 5.2, s, 380); k.cyl(-2, 5.2, 24, 0.16, 0.1, 6.5, 8, GOLD); for (let i = 0; i < 3; i++) k.box(-1.6, 10 + i * 0.55, 24, 1.1, 0.1, 0.16, GOLD);
  });
}
function veera(k: Kit) {
  const s = skin(0xd9c9a4, 0xf2e2ae, 0x9a3f34, 0xc98f4a);
  k.at(0, 0, 0, 1.03, () => {
    k.prism(rect(27, 52, 0.5, -2.5), -0.4, 0.35, GRANITE, P(0xb0a08a, { pat: 'brick', gl: 0x8a7a66, gw: 0.5, gh: 0.5, fw: 0.05, fh: 0.05 })); gopuram(k, -1.5, 19.4, 9, 6, 5.4, 18, 5, s, 41, 2.6); k.card('veera', -1.5, 3.55, 22.55, 5.0, 0, 0xffffff, 0.9); k.card('veeraT', -1.5, 4.08, 22.56, 4.6, 0, 0xffffff, 0.9);
    // red-and-white halls either side, statues along the roof edge
    const wall = P(0xefe0b8, { wear: 0.3, glow: 0.14 }); for (const [x0, x1] of [[-11.3, -6.2], [3.2, 13.6]]) { const L = x1 - x0, x = (x0 + x1) / 2; k.arcade(Math.round(L / 2.6), x, 0.35, 21.6, L, 5, 1.6, 2.6, 0.5, 'cusped', 0.5, wall, s.lo, P(0x7d3a2c, { pat: 'lattice', gl: 0x241009, gw: 0.4, gh: 0.4, lit: 0.8 }), 0.9, s.lo); k.box(x, 5.2, 21.4, L + 0.3, 0.55, 0.9, s.cornice); const n = Math.round(L / 1.5); for (let i = 0; i < n; i++) i % 3 === 1 ? cow(k, x0 + ((i + 0.5) * L) / n, 5.75, 21.3, 1.2, 0) : figure(k, x0 + ((i + 0.5) * L) / n, 5.75, 21.4, 1.55, s, 500 + i + x0 * 3, i % 4 === 0, true); }
    for (const [x, w] of [[-8.75, 5.1], [8.4, 10.3]]) k.box(x, 0.35, 19.4, w, 5, 3.2, wall, ROOF); k.box(1.1, 0.35, -4.2, 24.6, 5.0, 44.4, wall, ROOF); k.band(rect(24.6, 44.4, 1.1, -4.2), 4.9, 0.6, 0.35, s.cornice, s.hi); for (const e of [1, -1]) k.at(1.1 + e * 12.35, 0, -2.6, (e * Math.PI) / 2, () => { const n = 12; for (let i = 0; i <= n; i++) k.box(-23.4 + (i * 46.8) / n, 0.35, 0.06, 0.45, 4.5, 0.3, s.lo); if (!k.lo) for (let i = 0; i < n; i += 2) figure(k, -21.4 + (i * 46.8) / n, 5.5, -0.2, 1.35, s, 600 + i + e * 20, false, true); });
    vimana(k, -1.5, 5.4, -14.5, 3.2, 9.6, s, 700); vimana(k, -7.4, 5.4, -17, 2, 6, s, 720); vimana(k, 4.6, 5.4, -17, 2, 6, s, 740); vimana(k, 8.8, 5.4, 6, 1.9, 5.4, s, 760); vimana(k, -7.6, 5.4, 4, 1.7, 5, s, 780);
    k.cyl(-1.5, 5.4, 9, 0.18, 0.1, 6, 8, GOLD); for (let i = 0; i < 3; i++) k.box(-1.1, 10 + i * 0.5, 9, 1, 0.1, 0.16, GOLD);
  });
}
const gopFar = (k: Kit, x: number, z: number, w: number, d: number, H: number, c: number, c2: number) => { k.box(x, 0, z, w, H * 0.32, d, P(c, { glow: 0.14 })); for (let i = 0; i < 4; i++) k.box(x, H * (0.32 + i * 0.125), z, w * (0.95 - i * 0.12), H * 0.125, d * (0.95 - i * 0.12), P(i % 2 ? c : c2, { pat: 'kudu', gl: c2, gw: 0.8, gh: 0.8, glow: 0.14 })); k.lathe(x, H * 0.82, z, [[d * 0.36, 0], [d * 0.4, H * 0.06], [d * 0.2, H * 0.15], [0, H * 0.18]], 6, P(c2), false, 0, 6.2832, (w / d) * 0.9, 1); };

export const temples: LandmarkDef[] = [
  landmark('tooth', 'Buddha Tooth Relic Temple', -852.4, 1277.6, 55, [47298635, 429674890, 429674892, 429674893, 429674895, 429674896, 429674905], tooth, (k) => k.at(0, 0, 0, 1.073, () => { const w = P(0xe4d8c4, { pat: 'louvre', gl: 0x8c2a1e, gw: 3.4, gh: 5, fh: 0.3, glow: 0.16 }); k.box(-1.75, 0, 6.65, 24, 17, 9, w); k.box(-2.7, 0, -23, 18, 17, 48, w, ROOF); const sk = P(0x59605f); for (const y of [7, 12.3]) { k.box(-1.75, y, 6.65, 28, 0.8, 13.5, sk); k.box(-2.7, y, -23, 21, 0.8, 51, sk); } k.hip(-1.75, 17, 6.65, 25.6, 11.8, 5.6, 15, sk, sk); k.box(-2.35, 17, -13.4, 9, 5, 9, w); k.loft(rect(13, 13, -2.35, -13.4), 21.5, rect(6, 6, -2.35, -13.4), 24, sk); k.loft(rect(10, 10, -2.35, -13.4), 24.9, rect(0.5, 0.5, -2.35, -13.4), 29.5, sk); for (const s of [1, -1]) { k.box(-1.75 + s * 8.6, 0, 20.4, 6, 10, 6, w); k.loft(rect(8.4, 8.4, -1.75 + s * 8.6, 20.4), 9.7, rect(0.4, 0.4, -1.75 + s * 8.6, 20.4), 13, sk); } })),
  landmark('mariamman', 'Sri Mariamman Temple', -768.5, 1140.3, 42, [300380459, 692228313, 692228316, 692228319, 692228322, 692228325, 692228329, 692228330], mariamman, (k) => k.at(0, 0, 0, 1.424, () => { gopFar(k, -1.9, 32.4, 7.4, 4.6, 15.4, 0xe6dcc4, 0x9ab0a0); k.box(1.8, 0, 8, 20, 5.2, 40, WHITE, ROOF); for (const [x, z, r] of [[-2.5, -8.7, 2.8], [-7.3, -4.7, 2.2], [2.2, -5.2, 2.2], [8.2, -5, 2.2]]) k.lathe(x, 5, z, [[r, 0], [r * 0.8, r], [r * 0.7, r * 1.8], [0, r * 2.6]], 6, P(0xd8c8a0, { glow: 0.14 })); })),
  landmark('veeramakaliamman', 'Sri Veeramakaliamman Temple', 36, -1657, 38, [155991884, 1078263462], veera, (k) => k.at(0, 0, 0, 1.03, () => { gopFar(k, -1.5, 19.4, 9, 6, 18, 0xd9b484, 0x9a5a44); k.box(1.1, 0, -2.6, 24.6, 5.4, 47.6, P(0xe6d2a4, { glow: 0.12 }), ROOF); for (const [x, z, r] of [[-1.5, -14.5, 3.2], [-7.4, -17, 2], [4.6, -17, 2], [8.8, 6, 1.9]]) k.lathe(x, 5.4, z, [[r, 0], [r * 0.8, r], [r * 0.7, r * 1.8], [0, r * 3]], 6, P(0xc9a468, { glow: 0.14 })); })),
];

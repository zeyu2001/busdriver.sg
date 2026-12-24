// The Fullerton Hotel, the grey granite former General Post Office. Offsets are from (121, 754); the long front looks east over the bay.
import type { LandmarkDef } from '../../../core/types';
import { GLASS, Geo, LEAF, PANEL, STONE, STRIPE, ccw, inset, mix2, type Lod, type P2 } from './kit';

const MASS: P2[] = [[-41.6, -4.6], [-41.8, -19.1], [-16.6, -61.1], [-10.9, -67.4], [7.4, -66.8], [15.9, -61.9], [19, -57], [18.5, -34], [18, 16], [16, 46.5], [9.3, 51.8], [10.2, 56.7], [-9.7, 60.7], [-14.6, 56.6], [-23.3, 44.7], [-41.2, 5.1]];
const TOWERS: [number, number, number][] = [[13.2, -53.5, 0], [-13.6, -57.5, -0.55], [11.4, 42.5, 0.06], [-17, 45.5, 0.42], [-36.2, -15.5, -0.5], [-36, 1.5, 0.42]];

/** Square block whose windows fall in whole bays. */
const block = (x: number, z: number, w: number, l: number, ry: number): P2[] => { const c = Math.cos(ry), s = Math.sin(ry); return ccw([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]): P2 => { const u = (a * w) / 2, v = (b * l) / 2; return [x + u * c + v * s, z - u * s + v * c]; })); };

function make(d: Lod) {
  const g = new Geo(), r = ccw(MASS), G0 = 0xa8a499, fl = { glow: 0xffd9a0 };
  g.paint(G0, { rough: 0.9, pat: STONE, a: 0.36, b: 0.5, ...fl, gk: 0.14 }).walls(r, 0, 6, 4.6, 6);
  g.paint(0x9b978c, { rough: 0.9, pat: STONE, a: 0.52, b: 0.72, ...fl, gk: 0.27 }).walls(d ? inset(r, 3) : r, 6, 19, 4.6, 6.5);
  const band = (o: number, y0: number, y1: number, hex: number, gk: number, pat = PANEL) => { const q = inset(r, o); g.paint(hex, { rough: 0.85, pat, a: 2.3 / 25.5, b: 1 / 25.5, ...fl, gk }).walls(q, y0, y1); return q; };
  if (d) {
    const ledge = band(-0.5, 5.4, 6.2, 0xb3afa4, 0.12); g.flat(ledge, 6.2).flat(inset(r, 0), 5.4, true);
    // giant fluted columns between the corner blocks
    g.paint(0xb4b0a5, { rough: 0.85, ...fl, gk: 0.2 });
    for (let i = 0; i < r.length; i++) {
      const a = inset(r, 0.9)[i], b = inset(r, 0.9)[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 4.6)), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      for (let k = 0; k < n; k++) { const c = mix2(a, b, (k + 0.5) / n); if (TOWERS.some((t) => Math.hypot(t[0] - c[0], t[1] - c[1]) < 6.6)) continue;
        if (d === 2) g.lathe(c[0], c[1], [[0.86, 6.2], [0.86, 6.7], [0.68, 6.8], [0.7, 11], [0.57, 17.8], [0.85, 18.3]], 10).box(c[0], 18.3, c[1], 1.75, 0.7, 1.75, ry); else g.lathe(c[0], c[1], [[0.7, 6.2], [0.6, 19]], 6); }
    }
    g.flat(r, 19, true);
  }
  // entablature, white balustrade, attic, red-tiled roof
  band(-0.1, 19, 21.6, 0xaeaa9f, 0.12); const c = band(-1, 21.6, 22.5, 0xb8b4a9, 0.16); g.flat(c, 22.5); if (d) { g.flat(c, 21.6, true); band(0.2, 22.5, 23.7, 0xe6e4dc, 0.2, STRIPE); }
  g.paint(0xa39f94, { rough: 0.9, pat: STONE, a: 0.4, b: 0.55, ...fl, gk: 0.16 }).walls(inset(r, 3.4), 22.5, 26.4, 4.6, 3.9);
  const e0 = inset(r, 2.1), e1 = inset(r, 7); g.paint(0x9d9a90, { rough: 0.85 }).flat(e0, 26.4, true); g.paint(0xb04a30, { rough: 0.8, pat: STRIPE, a: 0.55 / 25.5, b: 0.18, glow: 0x7e2f1e }).walls(e0, 26.4, 30, 1, 1, e1);
  if (d === 2) { const m = inset(r, 4.6); for (let i = 0; i < m.length; i++) { const a = m[i], b = m[(i + 1) % m.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / 6.5), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); for (let k = 0; k < n; k++) { const p = mix2(a, b, (k + 0.5) / n); g.paint(0xe9e7e0, { rough: 0.6, pat: STONE, a: 0.8, b: 0.75, ...fl, gk: 0.05 }).walls(block(p[0], p[1], 2.2, 2.4, ry), 27.2, 28.8, 2.3, 1.7).flat(block(p[0], p[1], 2.4, 2.6, ry), 28.8); } } }
  // set-back white storeys round a court
  g.paint(0xe9e7e0, { rough: 0.7, pat: STONE, a: 0.62, b: 0.6, ...fl, gk: 0.2 }).flat(e1, 30).walls(inset(r, 9), 30, 34, 4.6, 4).walls(inset(r, 10.2), 34, 38, 4.6, 4);
  const top = inset(r, 9.8), court = inset(r, 20); g.paint(0xdedcd4, { rough: 0.8, ...fl, gk: 0.1 }).flat(inset(r, 8.4), 34).walls(top, 37.4, 38.2).flat(top, 38.2, false, d ? [court] : []);
  if (d) {
    g.paint(0xcfe0e0, { rough: 0.2, metal: 0.3, pat: GLASS, a: 0.1, b: 0.08, glow: 0xe0e0da, gk: 0.8 }); g.flat(court, 34.5);
    for (let i = 0; i < court.length; i++) { const a = court[i], b = court[(i + 1) % court.length]; g.quad([a[0], 34.5, a[1]], [b[0], 34.5, b[1]], [b[0], 38.2, b[1]], [a[0], 38.2, a[1]], 0, 0, Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3)), 1); }
    // roof pavilion over the bay front
    g.paint(0xe9e7e0, { rough: 0.6, pat: STONE, a: 0.7, b: 0.7, ...fl, gk: 0.3 }).walls(block(6, 3, 7, 13, 0), 38.2, 41.8, 3.4, 3.6); g.paint(0xf0eee8, { rough: 0.6, ...fl, gk: 0.25 }).lathe(6, 3, [[7.4, 41.8], [0.2, 45]], 4, [1, 1], 0.8, 1.35);
    g.paint(0x4c7038, { rough: 0.9, pat: LEAF, a: 0.4 }).walls(inset(r, 7.6), 30, 31, 1, 1, inset(r, 8.1));
  }
  // corner blocks with flat, wide-brimmed roofs
  for (const [x, z, ry] of TOWERS) {
    g.paint(G0, { rough: 0.9, pat: STONE, a: 0.3, b: 0.42, ...fl, gk: 0.2 }).walls(block(x, z, 9.6, 9.6, ry), 0, 19, 4.8, 6.4); if (!d) { g.walls(block(x, z, 7, 7, ry), 19, 33, 3.5, 5).flat(block(x, z, 7, 7, ry), 33); continue; }
    g.paint(0xaaa69b, { rough: 0.9, pat: PANEL, a: 1.4 / 25.5, b: 0.7 / 25.5, ...fl, gk: 0.12 }).box(x, 22.5, z, 8, 6, 8, ry).box(x, 28.5, z, 6.4, 3.6, 6.4, ry).box(x, 28.2, z, 8.8, 0.6, 8.8, ry, true);
    g.paint(0xb8b4a9, { rough: 0.8, ...fl, gk: 0.16 }).box(x, 32.1, z, 9.4, 0.5, 9.4, ry, true); g.paint(0x8f9698, { rough: 0.6, metal: 0.3 }).lathe(x, z, [[6.4, 32.6], [0.2, 34]], 4);
  }
  if (d) { // garden terrace on the bay side
    const t = ccw([[18.5, -30], [27, -24], [30.5, -9], [27, 6], [18, 12]]); g.paint(0xb1ada2, { rough: 0.9, pat: STONE, a: 0.55, b: 0.68, ...fl, gk: 0.2 }).walls(t, 0, 5.2, 4.6, 5.2); g.paint(0xc9c5ba, { rough: 0.85, ...fl, gk: 0.1 }).flat(t, 5.2).walls(inset(t, 0.2), 5.2, 6.2);
    g.paint(0xf1efe9, { rough: 0.7, ...fl, gk: 0.2 }).lathe(23, -9, [[5.4, 8.2], [0.15, 10.4]], 8);
  }
  return g.mesh();
}
export const fullerton: LandmarkDef = { id: 'fullerton', name: 'The Fullerton Hotel', x: 121, z: 754, radius: 80, replaces: [46595395, 407926378, 407926385], build: (q) => make(q.tier === 'low' ? 1 : 2), far: () => make(0) };

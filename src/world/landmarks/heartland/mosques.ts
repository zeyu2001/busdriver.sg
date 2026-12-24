import type { LandmarkDef } from '../../../core/types';
import { DARK, GOLD, GRANITE, Kit, P, SEAMS, type Paint, type Prof, ROOF, TILE, WHITE, landmark, rect, ringOf, tint } from './kit';
import { R } from './rings';

/** Onion dome outline: r = widest radius, h = height to the tip. */
export const onion = (r: number, h: number, fine = true): Prof => ([[0.84, 0], [0.95, 0.08], [1, 0.19], [0.99, 0.29], [0.93, 0.4], [0.81, 0.52], [0.63, 0.64], [0.42, 0.75], [0.23, 0.85], [0.1, 0.93], [0.03, 1]] as Prof).filter((_, i) => fine || i % 2 === 0).map(([a, b]) => [a * r, b * h]);
export const dome = (r: number, h: number, n = 7): Prof => { const o: Prof = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; o.push([Math.cos(a) * r, Math.sin(a) * h]); } return o; };
/** Finial: stacked balls, spike, and a crescent with a star turned towards +Z. */
function crescent(k: Kit, x: number, y: number, z: number, s: number, p: Paint = GOLD) {
  k.lathe(x, y, z, [[0.05, 0], [0.2, 0.12], [0.2, 0.28], [0.06, 0.4], [0.13, 0.52], [0.13, 0.62], [0.04, 0.72], [0.03, 1.25]].map(([a, b]) => [a * s, b * s]) as Prof, k.lo ? 5 : 8, p);
  const o: [number, number][] = [], n = k.lo ? 6 : 10; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + 0.55 - (i / n) * (2 * Math.PI - 1.1) * -1; o.push([Math.cos(a) * 0.36, Math.sin(a) * 0.36]); } for (let i = n; i >= 0; i--) { const a = -Math.PI / 2 + 0.85 + (i / n) * (2 * Math.PI - 1.7); o.push([Math.cos(a) * 0.28, Math.sin(a) * 0.28 + 0.07]); }
  // two horns up: the opening of the ring points to the sky
  k.plate(o.map(([a, b]) => [x + a * s, y + (1.6 - b) * s] as [number, number]).reverse(), z + 0.03 * s, 0.06 * s, p);
  if (!k.lo) { const st: [number, number][] = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.05 : 0.12; st.push([x + Math.cos(a) * r * s, y + (1.66 + Math.sin(a) * r) * s]); } k.plate(st, z + 0.03 * s, 0.06 * s, p); }
}
/** Small open kiosk with a dome, for roof corners. */
function chhatri(k: Kit, x: number, y: number, z: number, s: number, p: Paint, cap: Paint) {
  k.box(x, y, z, 1.7 * s, 0.35 * s, 1.7 * s, p); const n = k.lo ? 4 : 6; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.52; k.cyl(x + Math.cos(a) * 0.62 * s, y + 0.35 * s, z + Math.sin(a) * 0.62 * s, 0.1 * s, 0.08 * s, 1.25 * s, 5, p, false); }
  k.lathe(x, y + 1.55 * s, z, [[0.6 * s, 0], [1.02 * s, 0.1 * s], [1.02 * s, 0.22 * s], [0.74 * s, 0.32 * s]], k.lo ? 6 : 10, p); k.lathe(x, y + 1.85 * s, z, onion(0.78 * s, 1.35 * s, false), k.lo ? 6 : 10, cap); k.cyl(x, y + 3.15 * s, z, 0.05 * s, 0.01, 0.6 * s, 4, GOLD, false);
}
const pinnacle = (k: Kit, x: number, y: number, z: number, h: number, p: Paint) => { k.box(x, y, z, h * 0.17, h * 0.42, h * 0.17, p); k.lathe(x, y + h * 0.42, z, [[0.13, 0], [0.08, 0.08], [0.115, 0.2], [0.03, 0.42], [0, 0.6]].map(([a, b]) => [a * h, b * h]) as Prof, 4, p); };

// ------------------------------------------------------------------ Sultan Mosque
const cream = P(0xddc08a, { wear: 0.6, glow: 0.16 }), creamHi = P(0xeedbaf, { wear: 0.4, glow: 0.22 }), creamLo = P(0xb99a66, { wear: 0.5, glow: 0.1 }), gold = P(0xdca22a, { m: 0.62, r: 0.36, wear: 0.12, glow: 0.8 });
const screen = P(0x6f7c58, { pat: 'lattice', gl: 0x18211a, lit: 0.55, gw: 0.42, gh: 0.42, r: 0.7 });
const bottles = P(0x17160f, { pat: 'bottle', gl: 0x2e3a24, gw: 0.19, gh: 0.19, r: 0.4, glow: 0 });

/** Two storeys of arches with mouldings and a crest, L metres long, facing +Z at z = 0. */
function sultanWall(k: Kit, L: number, y0: number, y1: number, bays: number) {
  const w = L / bays, mid = y0 + (y1 - y0) * 0.52, h1 = mid - y0, h2 = y1 - mid;
  k.arcade(bays, 0, y0, 0, L, h1, Math.min(2.1, w * 0.6), h1 * 0.42, h1 * 0.32, 'pointed', 0.55, cream, creamLo, screen, 0.9, creamHi);
  if (k.lo) k.arcade(bays, 0, mid, 0, L, h2, w * 0.5, h2 * 0.36, h2 * 0.26, 'pointed', 0.3, cream, creamLo, screen, h2 * 0.2);
  else k.arcade(bays * 2, 0, mid, 0, L, h2, w * 0.27, h2 * 0.44, h2 * 0.2, 'cusped', 0.4, cream, creamLo, screen, h2 * 0.2, creamHi);
  k.box(0, mid - 0.2, 0.1, L, 0.32, 0.5, creamHi); k.box(0, y1 - 0.45, 0.15, L + 0.3, 0.5, 0.8, creamHi); k.box(0, y1 - 0.8, 0.05, L, 0.16, 0.4, creamLo);
  if (!k.lo) for (let i = 0; i <= bays; i++) k.box(-L / 2 + i * w, y0, 0.08, 0.42, y1 - y0 - 0.5, 0.3, creamHi);
  k.run('crest', -L / 2, 0.42, L / 2, 0.42, y1 + 0.02, 1.15, 0xf0e2c0, 0.2);
  const n = Math.max(1, Math.round(L / (k.lo ? 10 : 5.2))); for (let i = 0; i <= n; i++) pinnacle(k, -L / 2 + (L * i) / n, y1, 0.35, 3.4, creamHi);
}
function sultanDome(k: Kit, z: number) {
  const n = k.lo ? 14 : 26;
  k.lathe(0, 16.9, z, [[6.3, 0], [6.3, 0.5], [5.7, 0.6], [5.7, 2.0], [6.0, 2.1], [6.0, 2.35], [5.2, 2.45]], 8, creamHi, true, Math.PI / 8, Math.PI * 2.125);
  k.lathe(0, 19.2, z, [[5.25, 0], [5.32, 1.05]], n, bottles); k.lathe(0, 20.2, z, [[5.35, 0], [5.45, 0.12], [5.35, 0.24]], n, gold);
  k.lathe(0, 20.35, z, onion(5.75, 8.9), n, k.lo ? gold : SEAMS(gold, 1.1, 1.3, 0xa87616)); crescent(k, 0, 29.1, z, 1.75, gold);
}
function sultanMinaret(k: Kit, x: number, z: number) {
  const n = 8, a = Math.PI / 8; k.prism(rect(2.9, 2.9, x, z), 0, 11.6, cream, creamHi); k.band(rect(2.9, 2.9, x, z), 6.2, 0.35, 0.15, creamHi); k.band(rect(2.9, 2.9, x, z), 11.2, 0.5, 0.25, creamHi);
  if (!k.lo) for (const [dx, dz, r] of [[0, 1.46, 0], [1.46, 0, Math.PI / 2], [0, -1.46, Math.PI], [-1.46, 0, -Math.PI / 2]]) k.at(x + dx, 0, z + dz, r, () => { for (const y of [2, 7.3]) k.arch(0, y, 0.12, 1.5, 3.4, 0.8, 1.7, 0.8, 'cusped', 0.12, creamHi, creamLo, screen, 0.3); });
  k.lathe(x, 11.7, z, [[1.45, 0], [1.38, 0.3], [1.25, 0.4], [1.2, 5.6], [1.35, 5.7], [1.9, 6.3], [1.95, 6.55]], n, cream, true, a, a + Math.PI * 2); k.cyl(x, 18.24, z, 1.95, 1.95, 0.06, 8, creamHi); const rr = ringOf(8, 1.88, a, x, z); k.fenceRing('rail', rr, 18.3, 0.85, 0xf3e6c6);
  k.lathe(x, 18.3, z, [[1.0, 0], [0.97, 4.2], [1.15, 4.35], [1.5, 4.7], [1.5, 4.9]], n, creamHi, true, a, a + Math.PI * 2); if (!k.lo) k.lathe(x, 19.2, z, [[1.02, 0], [1.02, 2.2]], 8, P(0xe9d6ac, { pat: 'lattice', gl: 0x6b5a38, gw: 0.4, gh: 0.5, lit: 0.4 }), true, a, a + Math.PI * 2);
  for (let i = 0; i < 6; i++) { const t = (i / 6) * 6.283; k.cyl(x + Math.cos(t) * 0.95, 23.2, z + Math.sin(t) * 0.95, 0.12, 0.1, 2, k.lo ? 4 : 6, creamHi, false); } k.cyl(x, 23.2, z, 0.35, 0.35, 2, 6, creamLo, false);
  k.lathe(x, 25.1, z, [[0.9, 0], [1.45, 0.12], [1.45, 0.3], [1.05, 0.42]], k.lo ? 8 : 12, creamHi); k.lathe(x, 25.5, z, onion(1.18, 2.5, false), k.lo ? 8 : 12, creamHi); crescent(k, x, 27.9, z, 0.8, gold);
}
function sultan(k: Kit) {
  k.at(0, 0, 0, 1.16, () => {
    // stone platform
    k.prism(rect(35, 43.5, 0, 2.6), -0.5, 1, GRANITE, tint(ROOF, 0xb0aba0)); k.prism(rect(23, 7, 0, 28), -0.5, 1, GRANITE, tint(ROOF, 0xb0aba0)); k.prism(rect(23, 7.6, 0, -21.8), -0.5, 1, GRANITE); // North Bridge Road starts at z = -26
    for (let i = 0; i < 5; i++) k.box(0, -0.4, 31.6 + i * 0.36, 9.5 - i * 0.0, 1.2 - i * 0.2, 0.36 * 2, GRANITE);
    // hall roof and clerestory
    k.cap(rect(33, 41.6, 0, 2.6), 12, ROOF); k.cap(rect(42.4, 13.4, 0, 4.1), 12, ROOF);
    k.prism(rect(15.8, 37.8, 0, 0.4), 12, 15, P(0xe9d6ac, { pat: 'window', gl: 0x3f4a3c, gw: 2.4, gh: 3, fw: 0.45, fh: 0.5, lit: 0.6 }), null); k.at(0, 15, 0.4, Math.PI / 2, () => k.hip(0, 0, 0, 39, 17.4, 2.4, 39, TILE(0x94a08c, 0.5, 2), creamLo, cream));
    const F: [number, number, number, number, number][] = [ // x, z, heading, length, bays
      [16.5, -10.4, 1, 15.6, 4], [16.5, 17.1, 1, 12.6, 3], [21.2, 4.1, 1, 13.4, 4], [18.85, 10.8, 0, 4.7, 1], [18.85, -2.6, 2, 4.7, 1]];
    for (const [x, z, h, L, b] of F) for (const s of [1, -1]) k.at(x * s, 0, z, h === 1 ? (s * Math.PI) / 2 : h === 0 ? 0 : Math.PI, () => sultanWall(k, L, 1, 12, b));
    for (const s of [1, -1]) { k.at(s * 13.7, 0, 23.4, 0, () => sultanWall(k, 5.6, 1, 12, 1)); k.at(s * 13.6, 0, -18.2, Math.PI, () => sultanWall(k, 5.8, 1, 12, 1)); }
    // side porches: three open arches and a balustrade
    for (const s of [1, -1]) k.at(s * 24.3, 0, 4.1, (s * Math.PI) / 2, () => {
      k.box(0, -0.4, 0, 13.6, 1.0, 6.4, GRANITE); k.arcade(4, 0, 0.6, 3.1, 13.4, 4.6, 2.3, 2.1, 1.3, 'cusped', 0.5, cream, creamLo, null, 0, creamHi);
      for (const e of [1, -1]) k.at(e * 6.7, 0, 0, (e * Math.PI) / 2, () => k.arcade(2, 0, 0.6, 0, 6.2, 4.6, 2.2, 2.1, 1.3, 'cusped', 0.5, cream, creamLo, null));
      k.box(0, 5.1, 0, 14, 0.35, 6.9, creamHi); k.run('rail', -6.8, 3.2, 6.8, 3.2, 5.45, 0.9, 0xf3e6c6); for (const e of [1, -1]) { k.run('rail', e * 6.8, e * 3.2, e * 6.8, e * -3.2, 5.45, 0.9, 0xf3e6c6); chhatri(k, e * 6.5, 5.45, 2.9, 0.8, creamHi, creamHi); }
    });
    // the two domed gate pavilions
    for (const f of [1, -1]) k.at(0, 0, f > 0 ? 30.4 : -24.9, f > 0 ? 0 : Math.PI, () => {
      const D = f > 0 ? 5.4 : 5.6, back = f > 0 ? 11 : 11;
      const flank = (s: number) => k.at(s * 8.2, 0, f > 0 ? 0 : -5.7, 0, () => { sultanWall(k, 5.4, 1, 16.6, 2); k.at(s * 2.7, 0, -D / 2, (s * Math.PI) / 2, () => sultanWall(k, D, 1, 16.6, 2)); k.cap(rect(5.4, D, 0, -D / 2), 16.6, ROOF); chhatri(k, s * 2.0, 16.6, -0.8, 1.35, creamHi, gold); });
      flank(1); flank(-1);
      if (f < 0) for (const s of [1, -1]) k.at(s * 5.5, 0, -2.85, (s * Math.PI) / 2, () => sultanWall(k, 5.7, 1, 16.6, 2));
      for (const s of [1, -1]) k.wall(s > 0 ? 5.5 : -5.5, s > 0 ? -D : -back, s > 0 ? 5.5 : -5.5, s > 0 ? -back : -D, 1, 16.6, cream);
      // great arch: deep porch, doors below, pierced screen above
      k.arch(0, 1, 0.35, 11, 15.6, 5.6, 6.2, 4.2, 'pointed', 2.4, cream, creamLo, screen, 0, creamHi); k.arch(0, 1, 0.55, 8.6, 12.6, 6.6, 6.4, 4.7, 'pointed', 0.2, creamHi, creamHi);
      k.box(0, 1, -1.85, 5.6, 0.2, 0.4, GRANITE); if (f > 0) { for (const s of [-1.75, 0, 1.75]) k.arch(s, 1, -1.6, 1.86, 4.4, 1.35, 2.2, 0.8, 'cusped', 0.25, creamHi, creamLo); for (const s of [-1.75, 0, 1.75]) k.card('door', s, 1, -1.84, 1.5, 3.2); k.box(0, 5.4, -1.72, 5.6, 0.95, 0.3, creamHi); k.card('sultanJawi', 0, 5.45, -1.55, 2.6, 0, 0xffffff, 0.8); }
      k.box(0, 14.0, 0.5, 11.2, 0.4, 0.8, creamHi); k.box(0, 16.2, 0.45, 11.4, 0.5, 1.0, creamHi); k.run('crest', -5.6, 0.8, 5.6, 0.8, 16.7, 1.4, 0xf0e2c0, 0.2); k.cap(rect(11, back, 0, -back / 2), 16.7, ROOF);
      if (!k.lo) for (let i = 0; i < 7; i++) k.arch(-4.5 + i * 1.5, 14.4, 0.5, 1.5, 1.8, 0.8, 0.7, 0.5, 'cusped', 0.15, cream, creamLo, screen, 0.25);
      for (const s of [1, -1]) chhatri(k, s * 5.4, 16.7, -0.2, 1.2, creamHi, gold);
      sultanDome(k, -5.6);
    });
    for (const [x, z] of [[18, 23.7], [-18, 23.7], [17.8, -19.8], [-17.8, -19.8]]) sultanMinaret(k, x, z);
    if (!k.lo) { for (const s of [1, -1]) { k.run('fence', s > 0 ? 6 : -26, 36.5, s > 0 ? 26 : -6, 36.5, 0.4, 1.5, 0x2f5a40); k.box(s * 16, -0.3, 36.5, 20, 0.75, 0.35, creamHi); k.box(s * 6, 0, 36.5, 0.7, 2.3, 0.7, creamHi); if (s < 0) { k.box(-9, 0, 36.6, 4.4, 1.9, 0.4, creamHi); k.card('sultan', -9, 0.8, 36.82, 3.8, 0, 0xffffff, 0.9); } for (let i = 0; i < 3; i++) k.palm(s * (13 + i * 4.6), 0, 34.2, 6.5 + (i % 3), i + (s > 0 ? 0 : 9)); } }
  });
}
function sultanFar(k: Kit) { k.at(0, 0, 0, 1.16, () => { k.box(0, 0, 2.6, 33, 12, 41.6, cream, ROOF); k.box(0, 0, 4.1, 42.4, 12, 13.4, cream, ROOF); for (const z of [24.8, -19.7]) { k.box(0, 0, z, 21, 16.6, 10.6, cream, ROOF); k.lathe(0, 17, z, [[5.4, 0], [5.4, 3], ...onion(5.75, 8.9).filter((_, i) => i % 2 === 0).map(([a, b]) => [a, b + 3] as [number, number])], 8, [creamHi, gold]); } for (const [x, z] of [[18, 23.7], [-18, 23.7], [17.8, -19.8], [-17.8, -19.8]]) k.cyl(x, 0, z, 1.4, 0.9, 28, 5, creamHi); }); }

// ------------------------------------------------------------------ Jamae (Chulia) Mosque
const jade = P(0xa6d1b0, { wear: 0.5, glow: 0.14 }), jadeHi = P(0xf2f1e1, { wear: 0.35, glow: 0.2 }), jadeLo = P(0x3f8f68, { wear: 0.3, glow: 0.12 });
function jamaeMinaret(k: Kit, x: number, z: number) {
  // eight sides, seven storeys, each face with a tiny niche
  const a = Math.PI / 8; let y = 0; const H = [2.9, 1.9, 1.7, 1.6, 1.5, 1.4, 1.2];
  H.forEach((h, i) => { const r = 1.25 - i * 0.055, r1 = r - 0.02; k.lathe(x, y, z, [[r + 0.12, 0], [r + 0.12, 0.12], [r, 0.18], [r1, h - 0.3], [r + 0.08, h - 0.24], [r + 0.2, h - 0.12], [r + 0.2, h]], 8, [jadeHi, jadeHi, jade, jadeHi, jadeHi, jadeHi], true, a, a + Math.PI * 2);
    if (!k.lo) for (let f = 0; f < 8; f++) { const t = (f + 0.5) * Math.PI / 4 + a; k.at(x + Math.cos(t) * r * 0.925, y, z + Math.sin(t) * r * 0.925, Math.PI / 2 - t, () => { const w = r * 0.42, q = h * 0.24, m = h * 0.5; k.plate([[-w / 2, q], [w / 2, q], [w / 2, m], [w * 0.3, m + w * 0.42], [0, m + w * 0.8], [-w * 0.3, m + w * 0.42], [-w / 2, m]], 0.035, 0, i % 2 ? jadeHi : jadeLo); }); }
    y += h; });
  k.lathe(x, y, z, [[1.0, 0], [0.75, 0.15], [0.7, 0.5], [0.95, 0.6]], 8, jadeHi, true, a, a + Math.PI * 2); k.lathe(x, y + 0.55, z, onion(0.92, 1.7), k.lo ? 8 : 14, jade); for (let i = 0; i < 8 && !k.lo; i++) { const t = i * Math.PI / 4 + a; pinnacle(k, x + Math.cos(t) * 1.02, y, z + Math.sin(t) * 1.02, 0.9, jadeHi); } crescent(k, x, y + 2.2, z, 0.62, GOLD);
}
function jamae(k: Kit) {
  k.at(28.6, 0, 4.45, 1.063, () => {
    // miniature palace front between the minarets
    const W = 5.0, tiers: [number, number, number][] = [[0, 4.3, 2.4], [4.3, 1.7, 2.0], [6.0, 1.5, 1.7], [7.5, 1.2, 1.4]];
    k.arch(0, 0, 1.5, W, 4.3, 2.3, 2.4, 0.9, 'pointed', 1.45, jade, jadeLo, DARK, 0, jadeHi); k.card('door', 0, 0, 0.1, 2.3, 3.3); k.card('jamae', 0, 3.55, 1.6, 4.2, 0, 0xffffff, 0.5);
    tiers.slice(1).forEach(([y, h, d], i) => { const n = 7 - i * 2, w = W - 0.5 - i * 1.0; k.box(0, y, 1.5 - d / 2, w, h, d, jade); k.box(0, y + h - 0.2, 1.5 - d / 2, w + 0.35, 0.2, d + 0.3, jadeHi);
      if (!k.lo) for (let j = 0; j < n; j++) { const x = ((j + 0.5) / n - 0.5) * w, s = w / n * 0.3; k.plate([[x - s, y + 0.25], [x + s, y + 0.25], [x + s, y + h * 0.5], [x, y + h * 0.5 + s * 1.3], [x - s, y + h * 0.5]], 1.53, 0, j % 2 ? jadeHi : jadeLo); }
      for (const s of [1, -1]) pinnacle(k, s * w / 2, y + h, 1.35, 1.2, jadeHi); });
    k.box(0, 4.1, 0.9, W, 0.25, 1.9, jadeHi); k.box(0, 0, -1.2, 6.2, 5.0, 2.4, jade); k.lathe(0, 8.7, 0.8, onion(0.7, 1.2), k.lo ? 6 : 10, jadeHi); k.box(0, -0.3, 2.0, 3.2, 0.45, 1.2, GRANITE);
    for (const s of [1, -1]) jamaeMinaret(k, s * 3.1, 0.6);
    k.box(6.5, 0, 0.9, 4.6, 3.1, 0.35, jade); k.box(6.5, 3.1, 0.9, 4.8, 0.25, 0.55, jadeHi); k.box(-6.5, 0, 0.9, 4.6, 3.1, 0.35, jade); k.box(-6.5, 3.1, 0.9, 4.8, 0.25, 0.55, jadeHi);
  });
  // prayer halls behind: plain neoclassical, tiled hip roofs. Axis turned to the qibla
  const wall = P(0xb9dcc0, { wear: 0.6 }), tile = TILE(0x9d5a44); k.prism(R[508994096], -0.4, 0.5, GRANITE, tint(ROOF, 0xa7a49b));
  k.at(-10, 0, -2.6, 0.22, () => {
    k.at(0, 0, 0, Math.PI, () => k.arcade(9, 0, 0.5, 11.7, 45, 6.6, 2.6, 3.2, 1.3, 'round', 0.5, wall, jadeHi, DARK, 0, jadeHi)); k.arcade(9, 0, 0.5, 11.7, 45, 6.6, 2.6, 3.2, 1.3, 'round', 0.5, wall, jadeHi, DARK, 0, jadeHi);
    for (const s of [1, -1]) k.at(s * 22.5, 0, 0, (s * Math.PI) / 2, () => k.arcade(5, 0, 0.5, 0, 23.4, 6.6, 2.4, 3.2, 1.2, 'round', 0.5, wall, jadeHi, DARK, 0, jadeHi));
    k.box(0, 6.7, 0, 46, 0.5, 24.4, jadeHi); k.hip(0, 7.2, 0, 46.6, 25, 4.2, 26, tile, jadeHi); k.prism(rect(26, 8), 9.6, 11.6, P(0xb9dcc0, { pat: 'louvre', gl: 0x3f8f68, gw: 1, gh: 0.3 }), null); k.hip(0, 11.6, 0, 27.6, 9.6, 2.2, 19, tile, jadeHi);
  });
  k.at(-14.5, 0, 13, 0.22, () => { k.box(0, 0.5, 0, 7.6, 5.6, 10, wall); k.hip(0, 6.1, 0, 9, 11.4, 2, 1, tile, jadeHi); });
}

// ------------------------------------------------------------------ Abdul Gafoor Mosque
const yel = P(0xf0dc8e, { wear: 0.45, glow: 0.18 }), grn = P(0x4d9a63, { wear: 0.35, glow: 0.1 }), wht = P(0xf7f3e2, { wear: 0.35, glow: 0.2 });
function gafoorTurret(k: Kit, x: number, y: number, z: number, h: number, r = 0.42) {
  k.lathe(x, y, z, [[r * 1.3, 0], [r * 1.3, 0.2], [r, 0.3], [r, h * 0.62], [r * 1.5, h * 0.66], [r * 1.5, h * 0.7]], k.lo ? 6 : 8, [wht, wht, yel, grn, grn], true); k.lathe(x, y + h * 0.7, z, onion(r * 1.15, h * 0.24, r > 0.4), k.lo ? 5 : 8, grn); if (r > 0.4) crescent(k, x, y + h * 0.92, z, h * 0.09 + 0.12); else k.cyl(x, y + h * 0.92, z, 0.05, 0.01, 0.5, 4, GOLD, false);
}
function gafoor(k: Kit) {
  k.at(1.1, 0, 4.8, 2.254, () => { // entrance towards Dunlop Street's lane
    const W = 24.8, D = 24, y0 = 0.9; k.prism(rect(37, 35.5, 0, 1.75), -0.4, 0.15, GRANITE, tint(ROOF, 0xb9b3a4)); k.box(0, -0.3, 0, W + 2, 1.2, D + 2, GRANITE); for (let i = 0; i < 4; i++) k.box(0, -0.3, D / 2 + 1.2 + i * 0.35, 7, 1.05 - i * 0.25, 0.7, GRANITE);
    for (const [r, L, d, n] of [[0, W, D / 2, 7], [Math.PI / 2, D, W / 2, 7], [Math.PI, W, D / 2, 7], [-Math.PI / 2, D, W / 2, 7]]) k.at(0, 0, 0, r, () => {
      k.arcade(n, 0, y0, d, L, 5.2, 2.3, 2.3, 1.25, 'cusped', 0.45, yel, wht, null, 0, grn); k.arcade(n, 0, y0, d - 2.4, L - 4.8, 5.2, 1.7, 2.4, 0.9, 'pointed', 0.3, yel, wht, screen, 0.0, grn);
      for (let i = 0; i <= n; i++) k.column(-L / 2 + (L * i) / n, d + 0.12, y0, 4.0, 0.2, wht, grn);
      k.box(0, y0 + 5.0, d + 0.1, L + 0.7, 0.4, 0.8, wht); k.box(0, y0 + 4.7, d + 0.05, L, 0.28, 0.4, grn); k.run('crest', -L / 2, d + 0.3, L / 2, d + 0.3, y0 + 5.4, 0.95, 0xf2e2a0, 0.2); for (let i = 0; i <= n; i++) gafoorTurret(k, -L / 2 + (L * i) / n, y0 + 5.3, d - 0.1, i % n ? 2.6 : 4.6, i % n ? 0.26 : 0.5);
    });
    k.cap(rect(W, D), y0 + 5.4, ROOF);
    // the sunburst over the door: 25 rays for the 25 prophets, inside a stepped gable
    k.at(0, 0, D / 2 + 0.5, 0, () => {
      k.box(0, y0, -0.65, 6.4, 7.2, 0.7, yel); k.box(0, y0 + 5, 0.06, 6.4, 2.2, 0.76, yel); for (const s of [1, -1]) k.box(s * 3.1, y0, 0.06, 0.2, 5, 0.76, yel); k.arch(0, y0, 0.45, 6.4, 5, 2.5, 2.4, 1.2, 'cusped', 0.7, yel, wht, DARK, 0, grn); k.card('door', 0, y0, -0.2, 2.5, 3.6); k.card('gaf', 0, y0 + 4.35, 0.52, 4.6, 0, 0xffffff, 0.5); k.plate([[-3.4, y0 + 7.2], [3.4, y0 + 7.2], [3.4, y0 + 7.9], [2.3, y0 + 8.7], [1.5, y0 + 9.3], [0, y0 + 10.5], [-1.5, y0 + 9.3], [-2.3, y0 + 8.7], [-3.4, y0 + 7.9]], 0.35, 0.8, wht, grn);
      const n = 25, cy = y0 + 7.1, R0 = 0.55, R1 = 1.95; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + Math.PI / 2, b = 0.105, c = (r: number, t: number): [number, number, number] => [Math.cos(t) * r, cy + Math.sin(t) * r, 0.5]; k.g.quad(c(R0, a - b), c(R1 - 0.15, a - b * 0.8), c(R1 - 0.15, a + b * 0.8), c(R0, a + b), i % 2 ? grn : GOLD, 0, 0, 1, 1, [0, 0, 1]); k.g.tri3(c(R1 - 0.15, a - b * 0.8), c(R1 + 0.1, a), c(R1 - 0.15, a + b * 0.8), GOLD); }
      k.plate(Array.from({ length: 16 }, (_, i) => [Math.cos(i * 0.3927) * 0.5, cy + Math.sin(i * 0.3927) * 0.5]), 0.52, 0.05, wht); for (const s of [1, -1]) gafoorTurret(k, s * 3.35, y0 + 7.0, 0, 4.6, 0.42); });
    // main dome on a clerestory with small windows and its ring of little minarets
    k.prism(ringOf(8, 6.6, Math.PI / 8), 6.2, 9.2, yel, ROOF); if (!k.lo) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; k.at(Math.cos(a) * 6.12, 6.4, Math.sin(a) * 6.12, Math.PI / 2 - a, () => k.arcade(3, 0, 0, 0, 4.8, 2.4, 0.8, 1.2, 0.5, 'pointed', 0.12, yel, wht, screen, 0.5, grn)); }
    k.band(ringOf(8, 6.6, Math.PI / 8), 8.9, 0.4, 0.3, wht); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8; gafoorTurret(k, Math.cos(a) * 6.5, 9.2, Math.sin(a) * 6.5, 3.4, 0.32); }
    k.lathe(0, 9.3, 0, [[4.9, 0], [4.9, 1.2], [5.2, 1.3], [5.2, 1.55]], k.lo ? 12 : 24, [P(0xf0dc8e, { pat: 'window', gl: 0x3a5a44, gw: 1.1, gh: 1.2, fw: 0.5, fh: 0.7, lit: 0.8 }), wht]); k.lathe(0, 10.8, 0, onion(5.2, 6.6), k.lo ? 14 : 28, P(0x5a9f6c, { r: 0.5, wear: 0.3, glow: 0.2 })); crescent(k, 0, 17.2, 0, 1.3);
    // low wall and railings, open at the gate
    if (!k.lo) for (const [r, d, L, x] of [[0, 19.5, 15, 11], [0, 19.5, 15, -11], [Math.PI / 2, 18.5, 35.5, -1.75], [Math.PI, 16, 37, 0], [-Math.PI / 2, 18.5, 35.5, 1.75]] /* Mayo Street runs behind z = -17 */) k.at(0, 0, 0, r, () => { k.box(x, 0, d, L, 0.5, 0.2, wht); k.run('fence', x - L / 2, d, x + L / 2, d, 0.5, 1.4, 0x3f7d55); if (x) for (const e of [1, -1]) { k.box(x + (e * L) / 2, 0, d, 0.55, 2.3, 0.55, yel); k.box(x + (e * L) / 2, 2.3, d, 0.75, 0.2, 0.75, grn); } });
  });
}

// ------------------------------------------------------------------ Central Sikh Temple
function sikh(k: Kit) {
  const w = P(0xefece2, { wear: 0.5, glow: 0.1 }), grey = P(0xb8b2a6, { pat: 'mosaic', gl: 0xe6ddc6, gw: 0.25, gh: 0.25, fw: 0.5 }), gl = P(0xf1eee4, { pat: 'window', gl: 0x35424a, gw: 2.2, gh: 3.4, fw: 0.72, fh: 0.62, lit: 0.5, panes: 2 });
  k.at(9.3, 0, 8.9, -0.678, () => { // front (+Z) looks at Towner Road
    k.box(0, -0.4, 0, 46.4, 1.0, 25, GRANITE); k.arcade(8, 0, 0.6, 12.1, 46, 5, 4.2, 2.7, 1.5, 'round', 1.6, w, grey, gl, 0, grey); k.at(0, 0, 0, Math.PI, () => k.arcade(8, 0, 0.6, 12.1, 46, 5, 4.2, 2.7, 1.5, 'round', 0.8, w, grey, gl, 0)); for (const s of [1, -1]) k.at(s * 23, 0, 0, (s * Math.PI) / 2, () => k.arcade(4, 0, 0.6, 0, 24.2, 5, 4, 2.7, 1.5, 'round', 0.8, w, grey, gl, 0));
    k.box(0, 5.6, 0, 47.4, 0.8, 25.6, w); k.box(0, 6.4, 0, 45, 4.2, 23, gl, ROOF); k.box(0, 10.4, 0, 46.4, 0.9, 24.4, w, ROOF); k.fenceRing('rail', rect(46, 24), 11.3, 0.9, 0xf3efe4);
    k.at(13.4, 0, 0.6, 0, () => { // octagonal hall and its 13 m dome
      const a = Math.PI / 8; k.lathe(0, 10.6, 0, [[8.8, 0], [8.8, 4.6], [9.3, 4.8], [9.3, 5.4], [7.2, 5.6], [6.9, 6.6]], 8, [P(0xefece2, { pat: 'window', gl: 0x2f3f49, gw: 1.6, gh: 4.4, fw: 0.6, fh: 0.8, lit: 0.8 }), w], true, a, a + Math.PI * 2); for (let i = 0; i < 8; i++) { const t = a + i * Math.PI / 4; k.lathe(Math.cos(t) * 8.9, 15.9, Math.sin(t) * 8.9, [[0.5, 0], [0.5, 0.7], ...onion(0.62, 1.3).map(([r, y]) => [r, y + 0.7] as [number, number])], k.lo ? 6 : 10, w); }
      k.lathe(0, 17.1, 0, [[6.5, 0], [6.6, 0.5], [6.5, 1.0]], k.lo ? 16 : 28, P(0xe0a52a, { m: 0.6, r: 0.4, glow: 0.3 })); k.lathe(0, 18, 0, ([[6.45, 0], [6.75, 1.2], [6.7, 2.4], [6.2, 4], [5.2, 5.5], [3.6, 6.8], [1.8, 7.7], [0.5, 8.1]] as Prof), k.lo ? 16 : 32, P(0xf2eee0, { r: 0.45, wear: 0.25, glow: 0.3 })); k.lathe(0, 26, 0, [[0.9, 0], [0.5, 0.3], [0.65, 0.7], [0.2, 1.1], [0.3, 1.4], [0.05, 1.8], [0.04, 2.8]], 8, GOLD); });
    k.at(-28.3, 0, -0.2, 0, () => { k.box(0, 0, 0, 9.6, 24.6, 24.2, P(0xe9e5da, { pat: 'window', gl: 0x35424a, gw: 2.7, gh: 3.5, fw: 0.55, fh: 0.5, lit: 0.4, panes: 2 }), ROOF); k.band(rect(9.6, 24.2), 24.2, 1, 0.3, w); });
    k.card('sikh', -2, 5.55, 16.85, 9.4, 0, 0xffffff, 0.7); k.box(0, 0.2, 14, 9, 0.4, 3.2, GRANITE); k.box(-2, 5.0, 14.6, 10, 0.35, 4.4, w); for (const s of [-6, 2]) k.column(s, 16.2, 0, 5, 0.28, w);
    // Nishan Sahib: the flag pole wrapped in saffron cloth
    k.cyl(19, 0, 15.6, 0.17, 0.12, 21, 8, P(0xe8871e, { r: 0.7 })); k.g.quad([19.1, 18.6, 15.6], [21.6, 19.4, 15.6], [19.1, 20.2, 15.6], [19.1, 20.2, 15.6], P(0xf0901f)); k.g.quad([21.6, 19.4, 15.59], [19.1, 18.6, 15.59], [19.1, 20.2, 15.59], [19.1, 20.2, 15.59], P(0xf0901f));
  });
}

export const mosques: LandmarkDef[] = [
  landmark('sultan', 'Sultan Mosque', 776.5, -1020.9, 40, [155990076, 685610171, 694102548, 694102549, 1165450368, 1165450369, 1165450370, 1165450371, 1165450372, 1165450373, 1165450374, 1165450375, 1165450376, 1165450377, 1165450378, 1165450379, 1165450380, ...Array.from({ length: 28 }, (_, i) => 1165452713 + i)], sultan, sultanFar),
  landmark('jamae', 'Jamae Mosque', -729.5, 1088.2, 40, [508994096, 692228331], jamae, (k) => { k.prism(R[508994096], 0, 8, jade, TILE(0x9d5a44)); for (const s of [1, -1]) k.at(28.6, 0, 4.45, 1.063, () => k.cyl(s * 3.1, 0, 0.6, 1.2, 0.8, 14, 6, jadeHi)); }),
  landmark('gafoor', 'Masjid Abdul Gafoor', 192.3, -1265.3, 32, [176326990], gafoor, (k) => k.at(1.1, 0, 4.8, 2.254, () => { k.box(0, 0, 0, 25, 6.6, 24, yel, ROOF); k.lathe(0, 6.6, 0, [[6.4, 0], [5, 4], ...onion(5.2, 6.6).filter((_, i) => i % 2 === 0).map(([a, b]) => [a, b + 4] as [number, number])], 8, [yel, grn]); })),
  landmark('sikh', 'Central Sikh Temple', 932, -2864, 38, [439336839, 700265587, 700265590, 700265591, 700265592, 700265593], sikh, (k) => k.at(9.3, 0, 8.9, -0.678, () => { k.box(0, 0, 0, 46, 11, 25, WHITE, ROOF); k.box(-28.3, 0, 0, 9.6, 25, 24, WHITE, ROOF); k.lathe(13.4, 11, 0.6, [[8.8, 0], [8.8, 5], [6.6, 7], [6.7, 9.4], [5.2, 12.5], [0, 15]], 10, WHITE); })),
];

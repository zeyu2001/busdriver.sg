import type { LandmarkDef } from '../../../core/types';
import { CONC, DARK, Kit, P, type Paint, ROOF, type Ring, TILE, WHITE, edges, grow, landmark, mid, rounded, tint } from './kit';
import { IDS, R } from './rings';

const hdb = (c: number, seed = 1, gw = 3.3, lit = 0.5): Paint => P(c, { pat: 'hdb', gl: 0x39444a, gw, gh: 2.8, fw: 0.72, fh: 0.5, panes: 3, lit, seed, wear: 0.7 });
export const shopfront = (lit = 0.95) => P(0xd8d2c2, { pat: 'window', gl: 0x6a5a40, gw: 3.2, gh: 3.4, fw: 0.94, fh: 0.88, panes: 3, lit, wear: 0.3 });


/** Block of flats on a real, many-cornered footprint: long walls get windows or access corridors, short ones plain coloured strips. */
function flats(k: Kit, ring: Ring, y0: number, y1: number, wall: Paint, strips: number[], corridor = 0xd9d6cc) {
  const fl = Math.round((y1 - y0) / 2.8), cor = P(corridor, { pat: 'louvre', gl: 0x3b3d3c, gw: 3, gh: 2.8, fh: 0.45, lit: 0.55, wear: 0.6 });
  edges(k, ring, (L, i) => {
    const plain = L < 4.2, p = plain ? P(strips[i % strips.length], { wear: 0.7 }) : L > 15 && i % 2 === 0 ? cor : wall; k.g.quad([-L / 2, y0, 0], [L / 2, y0, 0], [L / 2, y1, 0], [-L / 2, y1, 0], p, 0, 0, Math.max(1, Math.round(L / p.gw)), fl);
    if (!k.lo && L > 6) for (const s of [1, -1]) k.box(s * (L / 2 - 0.25), y0, 0.1, 0.5, y1 - y0, 0.3, P(strips[(i + 1) % strips.length], { wear: 0.6 }));
  }, 0.3);
  k.cap(ring, y1, ROOF); k.parapet(ring, y1, 1.1, 0.25, tint(CONC, strips[0])); const [x, z] = mid(ring); k.box(x, y1, z, 7, 3.4, 5, tint(CONC, 0xd8d4c8), ROOF); k.box(x + 6, y1, z + 2, 4, 2.4, 4, tint(CONC, strips[0]), ROOF);
}
/** Dark, set-back ground floor with a canopy and shops on a podium ring. */
function streetShops(k: Kit, ring: Ring, y1: number, canopy: Paint, min = 9) {
  k.prism(grow(ring, -0.02), -0.4, y1, shopfront(), null); if (!k.lo) edges(k, ring, (L, i) => { const n = Math.max(1, Math.round(L / 6.4)); k.box(0, y1 - 0.5, 1.3, L, 0.22, 2.6, canopy); for (let j = 0; j <= n; j++) k.box(-L / 2 + (L * j) / n, 0, 2.2, 0.4, y1 - 0.5, 0.4, tint(CONC, 0xd6d2c6)); for (let j = 0; j < n; j++) { const x = -L / 2 + (L * (j + 0.5)) / n; if ((i + j) % 3 !== 2) k.card((i + j) % 2 ? 'shopA' : 'shopB', x, 0.1, 0.05, 4.6, 2.5, 0xffffff, 0.9); if ((i + j) % 2) k.card(`s${1 + ((i * 3 + j) % 9)}`, x, y1 - 1.3, 0.09, 0, 0.62, 0xffffff, 0.9); } }, min);
}

// ------------------------------------------------------------------ The Pinnacle@Duxton
const SLABS = [97585683, 97585682, 97585685, 97585684, 97585679, 97585687, 97585681];
const chain: [number, number][] = [[7.1, 146.9], [-3.9, 101.5], [-9.5, 31.3], [28, -2.8], [47, -60.4], [17.7, -99.4], [-32.5, -103.6]];
function pinnacle(k: Kit) {
  const wall = hdb(0xe4e0d6, 3, 3.3, 0.45), alt = hdb(0xc9c4b8, 9, 3.3, 0.45), rib = P(0xb8ae9e, { wear: 0.6 }), pale = P(0xf0ede5, { wear: 0.6 });
  SLABS.forEach((id, t) => {
    const r = R[id]; k.prism(grow(r, -2.2), -0.3, 11, P(0x9d978b, { pat: 'window', gl: 0x303a40, gw: 4, gh: 5.4, lit: 0.8 }), null);
    edges(k, r, (L, i) => {
      k.g.quad([-L / 2, 11, 0], [L / 2, 11, 0], [L / 2, 150, 0], [-L / 2, 150, 0], i % 2 ? wall : alt, 0, 0, Math.round(L / 3.3), 47); const n = Math.round(L / 3.3); for (let j = 0; j <= n; j += k.lo ? n : 2) k.box(-L / 2 + (L * j) / n, -0.3, -0.4, 0.8, 11.3, 0.8, pale);
      if (L < 30) { for (const x of [-L * 0.32, 0, L * 0.32]) k.box(x, 11, 0.35, 0.55, 139, 0.7, rib); return; }
      // the kit of parts: bays, planter boxes and balconies stacked in long vertical runs of uneven length
      for (let j = 0; j < n; j++) { const s = (j * 7 + t * 5 + i * 3) % 11, x = -L / 2 + (L * (j + 0.5)) / n; if (s > 6) continue; const a = 11 + 2.95 * ((s * 5 + t * 3 + j) % 14), b = Math.min(150, a + 2.95 * (14 + ((s * 9 + j * 4 + t) % 22))), d = s % 2 ? 1.2 : 0.7; k.box(x, a, d / 2, L / n - 0.5, b - a, d, s % 3 === 0 ? pale : tint(j % 2 ? wall : alt, s % 2 ? 0xd8cdb9 : 0xf0ede5)); }
      if (!k.lo) for (let j = 1; j < n; j += 3) k.box(-L / 2 + (L * j) / n, 11, 0.12, 0.3, 139, 0.5, rib);
    });
    k.cap(r, 150, ROOF); k.cap(grow(r, 0), 11, CONC, true);
  });
  // two ribbons of bridges: 26th storey and the 50th storey sky garden
  const steel = P(0x9ba0a2, { m: 0.4, r: 0.5, wear: 0.3 }), under = P(0xd9d7d0, { wear: 0.2, glow: 0.22 }), grass = P(0x6d8a45, { wear: 0.9, r: 1 });
  for (let i = 0; i < 6; i++) { const [x0, z0] = chain[i], [x1, z1] = chain[i + 1], L = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
    k.at((x0 + x1) / 2, 0, (z0 + z1) / 2, ry, () => { for (const [y, w, e] of [[76.5, 12, 2], [151.5, 15, 9]]) { k.box(0, y, 0, L + e, 1.1, w, under, y > 100 ? grass : ROOF); k.box(0, y - 2.2, 0, L * 0.7, 2.2, w * 0.45, steel); for (const s of [1, -1]) k.run('bars', (s * (L + e)) / 2, (s * w) / 2, (-s * (L + e)) / 2, (s * w) / 2, y + 1.1, 1.5, 0xc8ced0); if (!k.lo) for (const s of [1, -1]) for (let q = -3; q < 3; q++) k.beam([(q * L) / 7, y - 2.2, s * w * 0.22], [((q + 1) * L) / 7, y, s * w * 0.46], 0.45, 0.45, steel); if (y > 100) for (let q = 0; q < (k.lo ? 3 : 8); q++) k.tree(((q + 0.5) / 8 - 0.5) * L, y + 1.1, ((q * 5) % 3 - 1) * 4, 5 + (q % 3), i * 10 + q); } }); }
  SLABS.forEach((id, t) => { const r = R[id], g = grow(r, 0.8), [x, z] = mid(r); k.prism(g, 150, 152.6, under, grass); k.fenceRing('bars', grow(r, 0.6), 152.6, 1.5, 0xc8ced0); k.box(x, 152.6, z, 9, 4.2, 7, pale, ROOF); if (!k.lo) for (let q = 0; q < 5; q++) k.tree(x + Math.cos(q * 2.1 + t) * 9, 152.6, z + Math.sin(q * 2.1 + t) * 8, 5, t * 9 + q); });
  // car park with a green roof, open sides
  const deck = R[325836609]; k.prism(deck, -0.4, 5.2, P(0xc9c5ba, { pat: 'louvre', gl: 0x2e3130, gw: 4, gh: 1.5, fh: 0.5, lit: 0.6 }), null); k.prism(grow(deck, 0.5), 5.2, 6.0, pale, grass); const rr = grow(deck, -4), m = rr.length / 2; if (!k.lo) for (let i = 0; i < 26; i++) { const a = (i * 5) % m, b = (a + 1) % m, f = (i * 0.37) % 1; k.tree(rr[a * 2] + (rr[b * 2] - rr[a * 2]) * f, 6, rr[a * 2 + 1] + (rr[b * 2 + 1] - rr[a * 2 + 1]) * f, 6 + (i % 4), 100 + i); }
  k.at(-46, 0, -30, -1.4, () => { k.box(0, 0.3, 1.2, 14, 2.2, 0.5, pale); k.card('pin', 0, 0.85, 1.5, 12.6, 0, 0xffffff, 0.6); });
}

// ------------------------------------------------------------------ People's Park Complex
function ppc(k: Kit) {
  const Y = 0xe3cf5c, G = 0x5e9a58, slab = R[326926558], pod = R[699177556], win = P(Y, { pat: 'hdb', gl: 0x3b464a, gw: 3.4, gh: 2.9, fw: 0.75, fh: 0.5, panes: 3, lit: 0.55, seed: 5, wear: 0.8 }), green = P(G, { wear: 0.7 }), yellow = P(Y, { wear: 0.7 }), podW = P(0xb4d3a6, { wear: 0.8 });
  edges(k, slab, (L) => { const n = Math.round(L / 3.4); k.g.quad([-L / 2, 25, 0], [L / 2, 25, 0], [L / 2, 102, 0], [-L / 2, 102, 0], win, 0, 0, n, 26); if (L < 30) { k.box(0, 25, 0.3, 3, 80, 0.9, green); return; }
    // split-level flats: a deep shelf on every third floor, green fins between the bays
    for (let f = 0; f <= 26; f += 1) if (f % 3 === 0 || (!k.lo && f % 3 === 1)) k.box(0, 25 + f * 2.96, 0.45, L, f % 3 ? 0.35 : 0.9, f % 3 ? 0.7 : 1.1, f % 3 ? yellow : green); for (let j = 0; j <= n; j += k.lo ? 4 : 2) k.box(-L / 2 + (L * j) / n, 25, 0.5, 0.45, 77, 1.1, j % 4 ? yellow : green); });
  k.prism(slab, 102, 104.5, green, ROOF); const [sx, sz] = mid(slab); for (const s of [-28, 0, 28]) k.at(sx, 0, sz, -0.69, () => k.box(s, 104.5, 0, 9, 4.5, 8, yellow, ROOF));
  // podium: heavy concrete trays, big signs, shops at street level
  k.prism(grow(pod, -1.4), 4.4, 24, P(0xb4d3a6, { pat: 'window', gl: 0x3a4540, gw: 3.6, gh: 4.9, fw: 0.9, fh: 0.5, panes: 2, lit: 0.8, wear: 0.8 }), null); streetShops(k, grow(pod, -1.4), 4.4, tint(CONC, 0xe5e0d2)); for (const y of [4.4, 9.3, 14.2, 19.1]) k.band(grow(pod, -1.4), y, 1.7, 1.5, podW); k.prism(pod, 23.4, 25.2, green, P(0x668f62, { wear: 0.9 })); k.parapet(grow(pod, -0.3), 25.2, 1, 0.3, podW);
  edges(k, pod, (L, i) => { if (L < 38) return; k.box(0, 15.6, 0.5, Math.min(26, L * 0.7), 3.6, 0.5, tint(green, 0xb22a1f)); k.card('ppc', L > 60 ? 3.6 : 2.4, 16.2, 0.8, Math.min(18, L * 0.45), 0, 0xffffff, 1); k.card('ppcH', L > 60 ? -8.8 : -7.2, 15.8, 0.8, 0, 3.1, 0xffffff, 1); if (!k.lo) for (let j = 0; j < 4; j++) k.card(`s${1 + ((i + j * 2) % 9)}`, -L / 2 + (L * (j + 0.5)) / 4, 10.9 + (j % 2) * 0.1, 0.2, 0, 1.6, 0xffffff, 1); });
  // stepped roof lantern over the old atrium and planting on the deck
  k.at(28, 0, -14, -0.69, () => { k.box(0, 25.2, 0, 24, 4, 20, P(0xd8d2c0, { pat: 'window', gl: 0x44504e, gw: 2, gh: 2, lit: 0.6 }), ROOF); k.hip(0, 29.2, 0, 25, 21, 3, 14, P(0x7a9a86, { pat: 'louvre', gl: 0x4c6658, gw: 1, gh: 0.8, m: 0.3, r: 0.5 }), podW); }); if (!k.lo) for (let i = 0; i < 12; i++) k.tree(48 + ((i * 17) % 22) - 14, 25.2, -48 + i * 5.2, 5 + (i % 3), 40 + i);
}

// ------------------------------------------------------------------ Chinatown Complex and Tekka Centre
function chinatownComplex(k: Kit) {
  const pod = R[47298646], w = P(0xe7ddc8, { pat: 'window', gl: 0x46504c, gw: 3.4, gh: 4, fw: 0.9, fh: 0.45, panes: 4, lit: 0.8, wear: 0.8 }), red = P(0xa93a2e, { wear: 0.5 });
  streetShops(k, pod, 4.2, tint(CONC, 0xcfc8b8), 10); k.prism(pod, 4.2, 12, w, P(0xa09a8c, { wear: 0.9 })); for (const y of [4.1, 8.0, 11.7]) k.band(pod, y, 0.9, 1.1, tint(CONC, 0xe6dcc6)); k.parapet(grow(pod, 1), 12.6, 0.8, 0.25, red);
  flats(k, R[171985727], 12, 12 + 2.8 * 22, hdb(0xb9cfe6, 4), [0x7fa6cc, 0xf0ece0, 0xb4ccea]); flats(k, R[870261063], 12, 12 + 2.8 * 18, hdb(0xc3d5e8, 6), [0x7fa6cc, 0xf0ece0, 0xb4ccea]);
  edges(k, pod, (L) => { if (L < 40) return; k.box(0, 8.8, 1.3, 19, 2.7, 0.35, red); k.card('ctc', 2.6, 9.2, 1.52, 13, 0, 0xffffff, 1); k.card('ctcH', -6.7, 8.95, 1.52, 5.4, 0, 0xffffff, 1); k.card('ctcF', 0, 5.2, 1.3, 14, 0, 0xffffff, 1); });
  // green pitched roofs over the entrances
  const jade = TILE(0x4f8a6a); edges(k, pod, (L, i) => { if (L > 22 && i % 2 === 0) k.at(-L * 0.38, 0, 2.6, 0, () => { for (const s of [1, -1]) k.column(s * 2.8, 1.6, -0.4, 5, 0.3, red); k.hip(0, 4.6, 0, 8, 6, 2.2, 5, jade, red); }); });
}
const TEK: [number, number, number][] = [[1078501059, 23, 1], [1078501060, 25, 2], [1078501061, 21, 3], [1078501062, 25, 4], [1078501063, 25, 5], [1078501064, 23, 6]];
function tekka(k: Kit) {
  const pod = R[47198835], blue = P(0x2f6fb4, { wear: 0.5 }), orange = P(0xe08a34, { wear: 0.5 }), w = P(0xf0e6d0, { pat: 'louvre', gl: 0x5a5a50, gw: 3, gh: 0.7, fh: 0.5, lit: 0.6, wear: 0.7 });
  streetShops(k, pod, 4.6, tint(CONC, 0xded6c4), 11); k.prism(pod, 4.6, 9.4, w, null); k.band(pod, 4.3, 0.9, 1.4, blue); k.prism(grow(pod, 1.2), 9.4, 10.5, orange, ROOF);
  edges(k, pod, (L) => { if (L < 34) return; k.box(0, 5.6, 0.5, 17, 2.8, 0.4, tint(blue, 0x1f5ea8)); k.card('tekka', 0, 6.0, 0.75, 16, 0, 0xffffff, 1); });
  for (const [id, L, s] of TEK) flats(k, R[id], 0, 4 + L * 2.8, hdb(0xefe8d8, s), s % 2 ? [0x3f7fc0, 0xf2ecdc, 0xe8943a] : [0xe8943a, 0xf2ecdc, 0x3f7fc0]);
  for (const id of [1078501060, 1078501061]) k.prism(grow(R[id], 0.25), -0.4, 3.2, P(0xcfc6b2, { pat: 'window', gl: 0x3a3f3e, gw: 4, gh: 3.6, fw: 0.8, fh: 0.85, lit: 0.8 }), CONC);
}

// ------------------------------------------------------------------ Tiong Bahru walk-up flats, 1936-41
function tiongBahru(k: Kit) {
  const white = P(0xf1eee4, { wear: 0.75 }), ledge = P(0xfbf9f2, { wear: 0.6 }), red = P(0xa5523c, { wear: 0.5 }), green = P(0x58786a, { wear: 0.4 });
  const blocks: [number, number, string][] = [[172241887, 3, 'b58'], [172241906, 3, 'b57'], [172241922, 3, 'b55'], [172242417, 4, 'b55'], [172241920, 3, 'b57'], [172241892, 3, 'b58'], [1173008761, 4, 'b78']];
  for (const [id, lv, no] of blocks) {
    const curved = id === 1173008761, r = curved ? R[id] : rounded(R[id], 3.4, k.lo ? 1 : 2), fl = 3.35, top = lv * fl + 0.6;
    const band = P(0xf1eee4, { pat: 'window', gl: 0x4c5f5c, gw: 2.6, gh: fl, fw: 0.72, fh: 0.42, panes: 4, lit: 0.55, seed: lv + id % 7, wear: 0.8 });
    k.prism(r, -0.4, 0.6 + fl * lv, band, null); k.band(r, -0.4, 0.95, 0.12, tint(white, 0xb8b2a4));
    for (let f = 1; f < lv; f++) { k.band(r, f * fl + 0.45, 0.22, 0.95, ledge); if (!k.lo) k.band(r, f * fl + 1.28, 0.16, 0.12, ledge); } k.prism(grow(r, 0.7), top, top + 0.5, ledge, ROOF, ledge); k.parapet(grow(r, 0.2), top + 0.5, 0.75, 0.25, white);
    edges(k, curved ? r : R[id], (L, i) => {
      if (L < 11) return; const n = Math.max(1, Math.round(L / 19)); for (let j = 0; j < n; j++) k.at(-L / 2 + (L * (j + 0.5)) / n, 0, 0, 0, () => {
        // stair tower: porch, glass-brick slot, flagpole; block number in red
        k.lathe(0, -0.3, 0, [[2.0, 0], [2.0, top + 1.6], [2.25, top + 1.6], [2.25, top + 1.95], [0, top + 1.95]], k.lo ? 5 : 9, white, false, 0, Math.PI, 1, 0.75); k.box(0, 0, 1.45, 1.5, 2.4, 0.2, tint(green, 0x7a4a34)); k.box(0, 2.6, 1.9, 3, 0.2, 2, ledge); for (const x of [-0.7, 0, 0.7]) k.box(x, 3.4, 1.42, 0.35, top - 4, 0.12, P(0x9fb4ac, { m: 0.3, r: 0.3, glow: 0.4 })); k.box(0, 2.85, 2.6, 1.6, 0.85, 0.12, ledge); k.card(no, 0, 2.9, 2.68, 0, 0.75, 0xffffff, 0.4); k.cyl(0, top + 1.6, 0.4, 0.06, 0.03, 4, 4, white, false); });
      if (k.lo) return; // curved balconies between the stairs, timber shop doors below
      const m = Math.round(L / 9.5); for (let j = 0; j < m; j++) { const x = -L / 2 + (L * j) / m + 2.6; if (Math.abs(((x + L / 2) / (L / n)) % 1 - 0.5) < 0.16) continue; for (let f = 1; f < lv; f++) { k.lathe(x, f * fl + 0.4, 0, [[1.9, 0], [1.9, 1.15], [1.75, 1.15], [1.75, 0.2]], 6, white, false, 0, Math.PI, 1, 0.62); k.box(x, f * fl + 0.7, 0.03, 2.1, 2.2, 0.1, DARK); } if ((i + j) % 2) { k.box(x, 0, 0.06, 2.6, 2.6, 0.16, green); k.box(x, 2.75, 0.8, 3.4, 0.12, 1.6, red); } else k.card('shopA', x, 0.1, 0.12, 3, 2.3, 0xffffff, 0.8); }
    }, 6);
    if (curved) k.at(0, 0, 0, 0, () => { edges(k, r, (_, i) => { if (i === 0) k.card('koon', 0, top - 1.2, 1.1, 7, 0, 0xffffff, 0.4); }, 8); });
  }
}
const farRing = (k: Kit, id: number, y0: number, y1: number, p: Paint) => k.prism(R[id], y0, y1, p);

export const housing: LandmarkDef[] = [
  landmark('pinnacle', 'The Pinnacle@Duxton', -1197, 1781, 175, IDS.pinnacle, pinnacle, (k) => { const p = hdb(0xdcd7cb, 3); SLABS.forEach((id) => farRing(k, id, 0, 153, p)); for (let i = 0; i < 6; i++) for (const y of [77, 151]) k.beam([chain[i][0], y, chain[i][1]], [chain[i + 1][0], y, chain[i + 1][1]], 13, 2.6, CONC); }),
  landmark('peoples-park', "People's Park Complex", -1063, 981, 100, IDS.ppc, ppc, (k) => { farRing(k, 699177556, 0, 25, P(0xb4d3a6, { pat: 'window', gl: 0x3a4540, gw: 4, gh: 5 })); farRing(k, 326926558, 25, 104, hdb(0xc9c25c, 5)); }),
  landmark('chinatown-complex', 'Chinatown Complex', -989, 1165, 95, IDS.ctc, chinatownComplex, (k) => { farRing(k, 47298646, 0, 13, tint(CONC, 0xe0d6c0)); k.prism(R[171985727].filter((_, i) => i % 8 < 2), 12, 74, hdb(0xb9cfe6, 4)); k.prism(R[870261063].filter((_, i) => i % 8 < 2), 12, 62, hdb(0xc3d5e8, 6)); }),
  landmark('tekka', 'Tekka Centre', -174, -1468, 105, IDS.tekka, tekka, (k) => { farRing(k, 47198835, 0, 10, WHITE); for (const [id, L, s] of TEK) k.prism(R[id].filter((_, i) => i % 8 < 2), 0, 4 + L * 2.8, hdb(s % 2 ? 0xd6dce2 : 0xe8d9bc, s)); }),
  landmark('tiong-bahru', 'Tiong Bahru Estate', -2130, 1000, 300, IDS.tb, tiongBahru, (k) => { for (const id of [172241887, 172241906, 172241922, 172242417, 172241920, 172241892]) farRing(k, id, 0, 12, P(0xf1eee4, { pat: 'window', gl: 0x4c5f5c, gw: 2.6, gh: 3.4, fw: 0.72, fh: 0.42 })); k.prism(R[1173008761].filter((_, i) => i % 4 < 2), 0, 14, P(0xf1eee4, { pat: 'window', gl: 0x4c5f5c, gw: 2.6, gh: 3.4, fw: 0.72, fh: 0.42 })); }),
];


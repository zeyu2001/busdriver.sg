// Bigger street pieces: bus shelter, MRT entrance, overhead bridge, linkway, taxi stand, stall, kopi table, ice-cream cart.
import { K, type Geo, type V3 } from './kit';
import { DARK, GREEN, STEEL, bin, bollard, metal, painted } from './street';

const alu = { r: 0.35, m: 0.45 }, conc = { r: 0.85 };
const arc = (n: number, f: (t: number) => [number, number]) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

// ---- bus shelter: 9.3 m long, open side to +Z
const roofY = (t: number) => 2.5 + 0.42 * t - 0.17 * t * t, roofZ = (t: number) => -1.4 + 2.95 * t;
export function shelter(g: Geo) {
  g.paint(0xb9b4a8, conc).box(0, 0.015, 0.1, 9.5, 0.03, 3.1, 0, 'xXYzZ'); g.paint(0xe8c02a, { r: 0.7, k: K.PERF }).box(0, 0.032, 1.36, 9.3, 0.008, 0.3, 0, 'Y'); for (let i = 0; i < 7; i++) g.paint(i % 2 ? 0xa9a498 : 0xc4bfb2, conc).box(-4.02 + i * 1.34, 0.031, -0.15, 1.32, 0.004, 2.5, 0, 'Y');
  // roof: standing-seam sheets above, white lining below, green edge
  const N = 6; for (let p = 0; p < 11; p++) { const x0 = -4.62 + p * 0.84, x1 = x0 + 0.84; g.paint(p % 2 ? 0xc5cbcc : 0xb4bbbd, alu); for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N; g.quad([x0, roofY(a) + 0.07, roofZ(a)], [x0, roofY(b) + 0.07, roofZ(b)], [x1, roofY(b) + 0.07, roofZ(b)], [x1, roofY(a) + 0.07, roofZ(a)]); } if (p) g.box(x0, roofY(0.5) + 0.1, 0.05, 0.03, 0.05, 1.6, 0, 'xXY'); }
  g.paint(0xe9ebe7, { r: 0.6 }); for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N; g.quad([4.62, roofY(a), roofZ(a)], [4.62, roofY(b), roofZ(b)], [-4.62, roofY(b), roofZ(b)], [-4.62, roofY(a), roofZ(a)]); }
  const side = [...arc(6, (t) => [roofZ(t), roofY(t) + 0.1]), ...arc(6, (t) => [roofZ(1 - t), roofY(1 - t) - 0.05])] as [number, number][];
  g.paint(GREEN, { r: 0.36 }).slabX(side, 4.62, 4.7).slabX(side, -4.7, -4.62).box(0, roofY(1) + 0.02, roofZ(1) + 0.03, 9.4, 0.19, 0.08, 0.025); g.paint(0xf1efe6, { r: 0.4 }).box(0, roofY(1) - 0.045, roofZ(1) + 0.073, 9.38, 0.025, 0.006, 0, 'Z'); g.paint(0x8d9599, alu).box(0, roofY(0) + 0.02, roofZ(0) - 0.05, 9.4, 0.12, 0.12, 0, 'xXyYz');
  for (const x of [-4.2, -1.4, 1.4, 4.2]) { // posts with a rib each
    g.paint(0xa4abaf, alu).cyl(x, 0.03, -0.95, 0.055, 0.055, 2.5, 10, 0); g.paint(0x6d7579, alu).cyl(x, 0.03, -0.95, 0.09, 0.085, 0.03, 10);
    const rib = [...arc(4, (t) => [roofZ(0.06 + t * 0.9), roofY(0.06 + t * 0.9)]), ...arc(4, (t) => { const q = 0.96 - t * 0.9; return [roofZ(q), roofY(q) - 0.06 - 0.12 * Math.max(0, 1 - Math.abs(q - 0.16) * 1.5)]; })] as [number, number][]; g.paint(0xa4abaf, alu).slabX(rib, x - 0.035, x + 0.035);
  }
  g.paint(0x8b9397, alu); for (const y of [0.36, 2.12]) g.box(0, y, -0.95, 8.4, 0.05, 0.045, 0, 'yYzZ'); for (const x of [-2.8, 0]) g.box(x, 1.24, -0.95, 0.03, 1.72, 0.03, 0, 'xXzZ');
  // route boards in the right bay
  g.paint(0x2e3539, painted).box(2.12, 1.24, -0.9, 1.0, 1.72, 0.05, 0.012).box(3.42, 1.24, -0.9, 1.3, 1.72, 0.05, 0.012); g.text(K.TALL, 2.12, 1.24, -0.872, 0.8, 1.6, 0, { e: 1.2 }); g.art('map', 3.42, 1.24, -0.872, 1.2, 1.6, 0, { e: 1.2 });
  // advert light box at the end
  g.paint(0x33393d, { r: 0.4, m: 0.4 }).box(-4.33, 1.27, 0.12, 0.17, 2.08, 1.42, 0.03).box(-4.33, 0.12, 0.12, 0.1, 0.22, 1.1); for (const s of [1, -1]) g.art('ads', -4.33 + s * 0.0865, 1.29, 0.12, 1.28, 1.86, s * Math.PI / 2, { k: K.PICK_U, a: 40, on: 0.25, e: 2.6, r: 0.2 });
  // long perforated seat, and a shorter, higher plank one
  g.paint(0xaab0b2, { r: 0.4, m: 0.4, k: K.PERF }).box(-2.35, 0.455, -0.52, 2.9, 0.03, 0.4, 0, 'Y'); g.paint(0x9aa1a4, alu).box(-2.35, 0.44, -0.31, 2.92, 0.06, 0.035, 0.015).box(-2.35, 0.44, -0.73, 2.92, 0.06, 0.035, 0.015).box(-2.35, 0.425, -0.52, 2.9, 0.02, 0.4, 0, 'y');
  for (const x of [-3.6, -2.35, -1.1]) g.box(x, 0.22, -0.52, 0.05, 0.4, 0.3, 0, 'xXzZ'); for (const x of [-2.85, -1.85]) g.tube([[x, 0.46, -0.36], [x, 0.63, -0.4], [x, 0.63, -0.66], [x, 0.46, -0.7]], 0.014, 5, { cap: false });
  [-0.4, -0.52, -0.64].forEach((z, i) => g.paint([0x9b6a3f, 0x8b5c35, 0xa2703f][i], { r: 0.55 }).box(0.1, 0.665, z, 1.7, 0.04, 0.105, 0.012)); g.paint(0x6d7579, alu); for (const x of [-0.6, 0.8]) g.box(x, 0.34, -0.52, 0.05, 0.62, 0.26, 0, 'xXzZ');
  // arrivals board hung from the roof, readable from both ends
  g.paint(0x22272a, painted).box(1.4, 2.27, 0.45, 0.09, 0.32, 1.08, 0.015); for (const z of [0.1, 0.8]) g.box(1.4, 2.5, z, 0.02, 0.2, 0.02, 0, 'xXzZ'); for (const s of [1, -1]) g.text(K.STRIP_B, 1.4 + s * 0.0465, 2.27, 0.45, 1.0, 0.25, s * Math.PI / 2, { on: 1.5 });
  // stop name on the roof edge, facing the road
  g.paint(0x2e3539, painted).box(-2.4, 3.09, 1.5, 2.12, 0.58, 0.06, 0.015); for (const x of [-3.2, -1.6]) g.box(x, 2.8, 1.47, 0.05, 0.14, 0.05, 0, 'xXzZ'); g.text(K.STRIP_A, -2.4, 3.09, 1.5312, 2.04, 0.51, 0, { e: 1.6 }); g.text(K.STRIP_A, -2.4, 3.09, 1.4688, 2.04, 0.51, Math.PI, { e: 1.6 });
  g.paint(0xf6f7f2, { e: 4, r: 0.3 }).box(-2.4, 2.61, 0.15, 3.2, 0.035, 0.09, 0, 'xXyzZ').box(2.6, 2.61, 0.15, 3, 0.035, 0.09, 0, 'xXyzZ');
  g.at(4.95, 0, -0.55, () => bin(g)); for (const x of [-3.9, -2.3, -0.7, 0.9, 2.5, 4.1]) g.at(x, 0, 1.95, () => bollard(g));
}
export function shelterFar(g: Geo) {
  const sec = [...arc(3, (t) => [roofZ(t), roofY(t) + 0.1]), ...arc(3, (t) => [roofZ(1 - t), roofY(1 - t) - 0.05])] as [number, number][]; g.paint(0xc2c8c9, alu).slabX(sec, -4.62, 4.62); g.paint(GREEN, painted).box(0, roofY(1) + 0.02, roofZ(1) + 0.03, 9.4, 0.19, 0.08);
  g.paint(0xb9b4a8, conc).box(0, 0.015, 0.1, 9.5, 0.03, 3.1, 0, 'YZ'); g.paint(0xa4abaf, alu); for (const x of [-4.2, -1.4, 1.4, 4.2]) g.box(x, 1.25, -0.95, 0.1, 2.5, 0.1, 0, 'xXzZ');
  g.art('map', 3.42, 1.24, -0.86, 1.3, 1.72, 0, { e: 1.2 }); g.art('tallNo', 2.12, 1.24, -0.86, 0.9, 1.7, 0, { e: 1.2 }); g.paint(0x9aa1a4, alu).box(-2.35, 0.42, -0.52, 2.9, 0.08, 0.42, 0, 'xXYzZ'); g.paint(0x9b6a3f, painted).box(0.1, 0.66, -0.52, 1.7, 0.05, 0.36);
  g.paint(0x33393d, painted).box(-4.33, 1.2, 0.12, 0.17, 2.2, 1.42, 0, 'yYzZ'); for (const s of [1, -1]) g.art('ads', -4.33 + s * 0.086, 1.29, 0.12, 1.42, 2.08, s * Math.PI / 2, { k: K.PICK_U, a: 40, on: 0.25, e: 2.6 }); g.paint(0x1b2226, { e: 0.4 }).box(-2.4, 3.09, 1.5, 2.12, 0.58, 0.06); g.paint(0xf6f7f2, { e: 4 }).box(0, 2.6, 0.15, 8.4, 0.03, 0.1, 0, 'y');
  g.paint(GREEN, painted).cyl(4.95, 0, -0.55, 0.24, 0.25, 1.05, 6); g.paint(0xc9b04a, painted); for (const x of [-3.9, -2.3, -0.7, 0.9, 2.5, 4.1]) g.box(x, 0.47, 1.95, 0.11, 0.94, 0.11, 0, 'xXYzZ');
}

// ---- MRT entrance: raised three steps against floods, glass sides, wing roof, totem. Opens to +Z.
export function mrt(g: Geo) {
  g.paint(0xa9a69d, conc); for (let i = 0; i < 3; i++) g.box(0, 0.075 + i * 0.15, 0.1 - i * 0.16, 6.6, 0.15, 9.4 - i * 0.32 + 0.3, 0, 'xXYzZ'); g.paint(0xe8c02a, { r: 0.7, k: K.PERF }).box(0, 0.454, 3.95, 5.4, 0.006, 0.34, 0, 'Y'); for (let i = 0; i < 3; i++) g.paint(0x4a4d4f, conc).box(0, 0.152 + i * 0.15, 4.88 - i * 0.32, 6.4, 0.004, 0.05, 0, 'Y');
  g.paint(0x8f9290, { r: 0.35 }).box(0, 0.453, 2.9, 5.6, 0.004, 1.7, 0, 'Y'); g.paint(0xffffff, { r: 1, k: K.WELL }).box(0, 0.456, -1.4, 5.4, 0.004, 5.7, 0, 'Y');
  for (const x of [-1.45, 1.45]) { g.paint(0x9aa1a4, alu).box(x, 0.47, 1.75, 1.1, 0.03, 0.45, 0, 'xXYZ');
    for (const s of [-0.62, 0.62]) { g.paint(0xb9c0c3, alu).box(x + s, 0.6, 1.62, 0.16, 0.3, 0.9, 0.03); g.slabX([[2.05, 0.7], [2.05, 1.24], [1.7, 1.3], [0.2, 0.47], [1.2, 0.47]], x + s - 0.02, x + s + 0.02); g.paint(0x111315, { r: 0.45 }).tube([[x + s, 0.7, 2.06], [x + s, 0.82, 2.24], [x + s, 1.02, 2.33], [x + s, 1.24, 2.26], [x + s, 1.35, 2.06], [x + s, 1.34, 1.8], [x + s, 1.2, 1.5], [x + s, 0.44, 0.16]], 0.04, 6); } }
  g.paint(0x9ba2a6, alu); for (const x of [-2.9, 2.9]) { for (const z of [-4.3, -2.3, -0.3, 1.7, 3.7]) g.box(x, 1.8, z, 0.09, 2.7, 0.09, 0, 'xXzZ'); g.box(x, 0.5, -0.3, 0.12, 0.1, 8.1, 0, 'xXYzZ').box(x, 2.55, -0.3, 0.05, 0.05, 8, 0, 'xXyY'); } for (const x of [-1.45, 0, 1.45]) g.box(x, 1.8, -4.3, 0.07, 2.7, 0.07, 0, 'xXzZ'); g.box(0, 0.5, -4.3, 5.8, 0.1, 0.12, 0, 'YzZ');
  g.paint(0xd9dcda, { r: 0.4, m: 0.2 }).slabX([[-5.1, 3.12], [-5.1, 3.42], [5.0, 3.62], [5.24, 3.56], [4.9, 3.1]], -3.75, 3.75); g.paint(0x8a9195, alu); for (const x of [-1.9, 0, 1.9]) g.box(x, 3.56, 0, 0.05, 0.06, 9.4, 0, 'xXY');
  g.paint(0xf4f8fa, { on: 0.2, e: 3.6 }); for (const x of [-1.7, 1.7]) g.box(x, 3.1, 0, 0.16, 0.03, 8, 0, 'xXy'); g.paint(0x23272b, { r: 0.4 }).box(0, 3.3, 5.3, 7.5, 0.72, 0.14, 0.03).box(0, 2.6, 1.2, 3.0, 0.75, 0.1, 0.02);
  g.text(K.STRIP_A, -2.05, 3.3, 5.3712, 2.6, 0.65, 0, { e: 1.8 }); g.at(3.2, 3.3, 5.371, () => { g.paint(0xffffff, { k: K.ART, e: 1.6 }).dial('roundel', 0, 0, 0, 0.3, 20); }); g.art('mrtIn', 0, 2.6, 1.252, 1.98, 0.715, 0, { on: 0.5, e: 1.6 });
  g.art('ads', 0, 1.7, -4.18, 1.3, 1.88, 0, { k: K.PICK_U, a: 40, on: 0.3, e: 2 });
  g.at(4.35, 0, 4.5, () => { // totem
    g.paint(0x8d8f8c, conc).box(0, 0.05, 0, 1.3, 0.1, 0.6, 0.02); g.paint(0x23272b, { r: 0.35 }).box(0, 2.3, 0, 1.06, 4.4, 0.24, 0.04); g.paint(0x0f7f8c, { r: 0.4, e: 0.8 }).box(0, 0.62, 0, 1.066, 0.12, 0.246, 0, 'xXzZ');
    for (const s of [0, Math.PI]) g.at(0, 0, 0, () => { g.paint(0xffffff, { k: K.ART, e: 1.9, r: 0.3 }).dial('roundel', 0, 3.92, 0.1215, 0.42, 24); g.text(K.STRIP_A, 0, 3.17, 0.1215, 1.0, 0.25, 0, { e: 1.8 }); g.art('mrtIn', 0, 2.78, 0.1215, 0.94, 0.34, 0, { e: 1.4 }); }, s);
  });
}
export function mrtFar(g: Geo) {
  g.paint(0xa9a69d, conc).box(0, 0.22, 0, 6.6, 0.44, 9.6, 0, 'xXYzZ'); g.paint(0x8fa3a6, { r: 0.15 }).box(0, 1.7, -0.6, 5.76, 2.5, 7.3, 0, 'xXz'); g.paint(0x5d686c, { r: 0.6 }).box(0, 0.46, -0.6, 5.7, 0.02, 7.2, 0, 'Y').box(0, 1.7, -3.9, 5.6, 2.5, 0.1, 0, 'Z'); g.paint(0x6f7a7e, conc).box(0, 0.72, 1.6, 5, 0.5, 0.1, 0, 'zZ'); g.paint(0xd9dcda, alu).slabX([[-5.1, 3.12], [-5.1, 3.42], [5.0, 3.62], [5.24, 3.56], [4.9, 3.1]], -3.75, 3.75); g.paint(0x23272b, painted).box(0, 3.3, 5.3, 7.5, 0.72, 0.14).box(4.35, 2.3, 4.5, 1.06, 4.5, 0.24);
  g.paint(0xf4f8fa, { e: 3.6 }).box(0, 3.08, 0, 4, 0.03, 8, 0, 'y'); for (const s of [0, Math.PI]) g.at(4.35, 0, 4.5, () => { g.art('roundel', 0, 3.92, 0.122, 0.84, 0.84, 0, { e: 1.9 }); }, s); for (const x of [-2.9, 2.9]) for (const z of [-4.3, -0.3, 3.7]) g.paint(0x9ba2a6, alu).box(x, 1.8, z, 0.1, 2.7, 0.1, 0, 'xXzZ');
}

// ---- pedestrian overhead bridge. Deck top at 5.6 m; the module is 4 m along Z.
const BOUG = [0xd3246f, 0xe63f92, 0xb51a63, 0xef5aa6, 0x3f7d33, 0x2f6a2a];
export function bridgeSpan(g: Geo) {
  g.ground = false; g.paint(0xcfc8b8, conc).box(0, 5.36, 0, 2.7, 0.36, 4, 0, 'y'); g.paint(0x9a6a55, conc).box(0, 5.6, 0, 2.7, 0.01, 4, 0, 'Y');
  for (const s of [-1, 1]) {
    g.paint(0xe2dccb, conc).box(s * 1.42, 5.44, 0, 0.16, 0.56, 4, 0, 'xXyY'); g.paint(0x2c7d55, painted).box(s * 1.503, 5.5, 0, 0.012, 0.1, 4, 0, s > 0 ? 'X' : 'x');
    g.paint(0x9fa6a9, metal); for (const z of [-1.5, -0.5, 0.5, 1.5]) g.box(s * 1.4, 6.2, z, 0.045, 0.98, 0.045, 0, 'xXzZ'); for (const y of [5.95, 6.2, 6.45]) g.box(s * 1.4, y, 0, 0.022, 0.022, 4, 0, 'xXyY'); g.box(s * 1.4, 6.71, 0, 0.07, 0.05, 4, 0, 'xXyY');
    g.paint(0xd6cfbd, conc).box(s * 1.74, 5.78, 0, 0.42, 0.36, 3.92, 0, s > 0 ? 'XyzZ' : 'xyzZ'); for (const [z, h] of [[-1.3, 0.34], [0.1, 0.27], [1.4, 0.36]]) g.bush(s * 1.76, 5.95, z, 0.32, h, 0.82, 0x4c7338, 31 + Math.round(z * 7) + s); for (const [z, h] of [[-1.5, 0.26], [-0.45, 0.36], [0.95, 0.3]]) g.bush(s * 1.93, 5.88, z, 0.12, h, 0.42, 0xc24a86, 61 + Math.round(z * 7) + s); g.leaves(s * 1.8, 5.98, 0, 0.34, 0.3, 1.9, 34, 0.06, BOUG, 11 + s);
  }
}
export function bridgeColumn(g: Geo) { g.paint(0xd2cbbb, conc).cyl(0, 0, 0, 0.4, 0.4, 4.7, 14, 0); g.at(0, 4.85, 0, () => { g.box(0, 0.12, 0, 2.7, 0.24, 0.85).box(0, -0.12, 0, 1.6, 0.26, 0.8); }); g.paint(0xf0c22a, painted).cyl(0, 0.5, 0, 0.405, 0.405, 0.3, 14, 0); g.paint(0x1a1c1e, painted).cyl(0, 0.8, 0, 0.405, 0.405, 0.3, 14, 0); }
export function bridgeSpanFar(g: Geo) { g.ground = false; g.paint(0xe2dccb, conc).box(0, 5.42, 0, 3, 0.54, 4, 0, 'xXyY'); for (const s of [-1, 1]) { g.paint(0x9fa6a9, metal).box(s * 1.4, 6.71, 0, 0.07, 0.06, 4, 0, 'xXyY').box(s * 1.4, 6.25, 0, 0.03, 0.04, 4, 0, 'xX'); g.leaves(s * 1.85, 5.98, 0, 0.34, 0.3, 1.95, 16, 0.34, BOUG, 5 + s); } }
export function bridgeStairs(g: Geo) { // starts at the deck edge (z = 0), comes down towards +Z, reaches the ground at z = 11.1
  const W = 2.2, X = W / 2, rise = 0.2, go = 0.3, y1 = 5.6 - 14 * rise, z1 = 1.5 + 14 * go, z2 = z1 + 1.2; g.paint(0xb5aea0, conc).quad([-X, 5.6, 1.5], [X, 5.6, 1.5], [X, 5.6, -0.1], [-X, 5.6, -0.1]).quad([-X, y1, z2], [X, y1, z2], [X, y1, z1], [-X, y1, z1]);
  for (let f = 0; f < 2; f++) for (let i = 0; i < 14; i++) { const y = (f ? y1 : 5.6) - i * rise, z = (f ? z2 : 1.5) + i * go; g.paint(0xa39c8f, conc).quad([-X, y - rise, z], [X, y - rise, z], [X, y, z], [-X, y, z]); if (i < 13) g.paint(0xb5aea0, conc).quad([-X, y - rise, z + go], [X, y - rise, z + go], [X, y - rise, z], [-X, y - rise, z]); g.paint(0xe4bd35, painted).quad([-X, y + 0.002, z], [X, y + 0.002, z], [X, y + 0.002, z - 0.05], [-X, y + 0.002, z - 0.05]); }
  const str: [number, number][] = [[-0.1, 5.7], [1.55, 5.7], [z1 + 0.05, y1 + 0.1], [z2 + 0.05, y1 + 0.1], [z2 + 14 * go, 0.12], [z2 + 14 * go, 0], [z2 + 13.2 * go, 0], [z2 - 0.1, y1 - 0.32], [z1 - 0.15, y1 - 0.32], [1.4, 5.24], [-0.1, 5.24]]; g.paint(0xe2dccb, conc).slabX(str, X, X + 0.14).slabX(str, -X - 0.14, -X);
  g.paint(0xc4bdad, conc).quad([X, 5.24, -0.1], [X, 5.24, 1.4], [-X, 5.24, 1.4], [-X, 5.24, -0.1]).quad([X, 5.24, 1.4], [X, y1 - 0.32, z1 - 0.15], [-X, y1 - 0.32, z1 - 0.15], [-X, 5.24, 1.4]).quad([X, y1 - 0.32, z1 - 0.15], [X, y1 - 0.32, z2 - 0.1], [-X, y1 - 0.32, z2 - 0.1], [-X, y1 - 0.32, z1 - 0.15]).quad([X, y1 - 0.32, z2 - 0.1], [X, 0, z2 + 13.2 * go], [-X, 0, z2 + 13.2 * go], [-X, y1 - 0.32, z2 - 0.1]);
  const line = (h: number): V3[] => [[0, 5.6 + h, -0.1], [0, 5.6 + h, 1.5], [0, y1 + h, z1], [0, y1 + h, z2], [0, h, z2 + 14 * go]]; g.paint(0x9fa6a9, metal);
  for (const s of [-1, 1]) g.at(s * (X + 0.06), 0, 0, () => { for (const h of [1.08, 0.75, 0.42]) g.tube(line(h), h > 1 ? 0.034 : 0.014, h > 1 ? 6 : 4); for (let i = 0; i <= 8; i++) { const [a, b, q] = i < 1 ? [5.6, 0.6, 0] : i < 5 ? [5.6 - (i - 1) * 0.933, 1.55 + (i - 1) * 1.4, 0] : [y1 - (i - 5) * 0.933, z2 + (i - 5) * 1.4, 0]; g.box(q, Math.max(0, a) + 0.56, b, 0.04, 1.02, 0.04, 0, 'xXzZ'); } });
  g.paint(0xd2cbbb, conc).cyl(0, 0, z1 + 0.6, 0.24, 0.24, y1 - 0.3, 10, 0).cyl(0, 0, 0.7, 0.3, 0.3, 5.25, 10, 0);
}

// ---- covered linkway, 3 m along Z
export function linkway(g: Geo) {
  for (const s of [-1, 1]) { g.paint(0xe6e8e4, { r: 0.45 }).box(s * 1.2, 1.33, 0, 0.12, 2.66, 0.12, 0, 'xXzZ'); g.paint(GREEN, painted).box(s * 1.2, 0.2, 0, 0.128, 0.4, 0.128, 0, 'xXzZ'); g.paint(0x8d9599, painted).box(s * 1.2, 0.02, 0, 0.26, 0.04, 0.26, 0, 'xXYzZ'); }
  g.paint(0xe6e8e4, { r: 0.45 }).box(0, 2.7, 0, 2.5, 0.12, 0.1, 0, 'yzZ'); const y = (x: number) => 2.86 - x * x * 0.055, n = 6; g.ground = false;
  for (let i = 0; i < n; i++) { const a = -1.5 + (i * 3) / n, b = a + 3 / n; g.paint(i % 2 ? 0xbfc6c8 : 0xb1b9bb, alu).quad([a, y(a) + 0.06, 1.5], [b, y(b) + 0.06, 1.5], [b, y(b) + 0.06, -1.5], [a, y(a) + 0.06, -1.5]); g.paint(0xeceeea, { r: 0.6 }).quad([a, y(a), -1.5], [b, y(b), -1.5], [b, y(b), 1.5], [a, y(a), 1.5]); for (const s of [1, -1]) s > 0 ? g.quad([a, y(a), 1.5], [b, y(b), 1.5], [b, y(b) + 0.06, 1.5], [a, y(a) + 0.06, 1.5]) : g.quad([b, y(b), -1.5], [a, y(a), -1.5], [a, y(a) + 0.06, -1.5], [b, y(b) + 0.06, -1.5]); }
  g.paint(GREEN, { r: 0.4 }).box(1.51, 2.74, 0, 0.05, 0.15, 3, 0, 'xXyY').box(-1.51, 2.74, 0, 0.05, 0.15, 3, 0, 'xXyY'); g.paint(0xfff6e4, { e: 4, r: 0.4 }).box(0, 2.63, 0, 0.9, 0.05, 0.12, 0, 'xXyzZ');
}
export function linkwayFar(g: Geo) { g.paint(0xe6e8e4, { r: 0.5 }); for (const s of [-1, 1]) g.box(s * 1.2, 1.33, 0, 0.12, 2.66, 0.12, 0, 'xXzZ'); g.ground = false; g.paint(0xbcc3c5, alu).box(0, 2.84, 0, 3, 0.06, 3, 0, 'yYzZ'); g.paint(GREEN, painted).box(1.51, 2.76, 0, 0.05, 0.15, 3, 0, 'xX').box(-1.51, 2.76, 0, 0.05, 0.15, 3, 0, 'xX'); g.paint(0xfff6e4, { e: 4 }).box(0, 2.79, 0, 0.9, 0.04, 0.12, 0, 'y'); }

// ---- taxi stand
export function taxiStand(g: Geo) {
  g.paint(0xd7dad6, { r: 0.45, m: 0.2 }).slabX([[-1.05, 2.42], [-1.05, 2.52], [0.95, 2.68], [1.1, 2.6], [0.9, 2.52]], -2.3, 2.3); g.paint(0xf2c21d, { r: 0.4 }).box(0, 2.62, 1.09, 4.62, 0.13, 0.06, 0.02); g.paint(0xf6f7f2, { e: 4 }).box(0, 2.47, -0.05, 3.4, 0.03, 0.1, 0, 'xXyzZ');
  g.paint(0x8f979b, alu); for (const x of [-1.9, 1.9]) g.cyl(x, 0, -0.75, 0.055, 0.055, 2.46, 9, 0).box(x, 2.44, 0, 0.06, 0.08, 1.8, 0, 'xXyZ'); for (const z of [-0.35, 0.55]) { for (const x of [-1.5, 0, 1.5]) g.cyl(x, 0, z, 0.024, 0.024, 0.98, 6, 0); for (const y of [0.98, 0.55]) g.tube([[-1.7, y, z], [1.7, y, z]], 0.024, 6); }
  g.cyl(2.75, 0, 0.8, 0.036, 0.036, 2.9, 8); g.paint(0x1c1f22, painted).box(2.75, 2.45, 0.8, 0.62, 0.77, 0.09, 0.02); for (const s of [0, Math.PI]) g.at(2.75, 2.45, 0.8, () => { g.art('taxi', 0, 0, 0.0462, 0.56, 0.7, 0, { e: 1.9, on: 0.1 }); }, s);
  [-0.42, -0.52, -0.62].forEach((z, i) => g.paint([0x9b6a3f, 0x8b5c35, 0xa2703f][i], { r: 0.55 }).box(0, 0.45, z - 0.2, 1.6, 0.035, 0.09, 0, 'xXyYzZ')); g.paint(0x6d7579, alu).box(-0.6, 0.22, -0.72, 0.05, 0.44, 0.24, 0, 'xXzZ').box(0.6, 0.22, -0.72, 0.05, 0.44, 0.24, 0, 'xXzZ');
}

// ---- hawker stall, 2.8 m wide, front to +Z
function duck(g: Geo, x: number, y: number, z: number, turn: number, hex: number) {
  g.at(x, y, z, () => { g.paint(0x8f969a, metal).tube([[0, 0.12, 0], [0, 0.02, 0], [0.012, -0.01, 0]], 0.004, 3); g.paint(hex, { r: 0.2 }).loft([[0, 0.02, 0.03, 0.014, 0.014], [0, 0.0, 0.005, 0.018, 0.02], [0, -0.06, -0.012, 0.016, 0.016], [0, -0.13, 0, 0.026, 0.028], [0, -0.2, 0.012, 0.062, 0.058], [0, -0.3, 0.018, 0.078, 0.07], [0, -0.37, 0.008, 0.052, 0.046], [0, -0.41, -0.01, 0.012, 0.012]], 1, 8); g.ball(0, 0.025, 0.03, 0.02, 0.02, 0.024, 6, 4); g.paint(0xc98a2c, { r: 0.3 }).box(0, 0.018, 0.062, 0.018, 0.008, 0.03); for (const s of [-1, 1]) g.paint(hex, { r: 0.25 }).ball(s * 0.066, -0.25, 0.0, 0.018, 0.06, 0.03, 5, 4).tube([[s * 0.03, -0.36, 0.0], [s * 0.04, -0.46, 0.01]], 0.011, 4); }, turn);
}
export function stall(g: Geo, roast: boolean) {
  g.paint(0x8b8c88, conc).box(0, 0.02, 0, 2.9, 0.04, 2.3, 0, 'xXYzZ'); g.paint(0xe9e6db, { r: 0.4 }).box(0, 1.33, -1.1, 2.8, 2.66, 0.08, 0, 'zZ').box(-1.4, 1.33, -0.345, 0.06, 2.66, 1.59, 0, 'xXZ').box(1.4, 1.33, -0.345, 0.06, 2.66, 1.59, 0, 'xXZ'); for (const x of [-0.93, 0, 0.93]) g.art('tiles', x, 1.6, -1.055, 0.93, 0.93, 0, { r: 0.25 });
  for (const x of [-0.93, 0, 0.93]) g.art('tiles', x, 0.48, 1.002, 0.93, 0.86, 0, { r: 0.22 }, roast ? 0xe8b9a8 : 0xa9d3c0); g.paint(0xd9d6ca, { r: 0.4 }).box(0, 0.46, 0.72, 2.79, 0.86, 0.56, 0, 'xXz'); g.paint(0xb7bdc0, { r: 0.25, m: 0.75 }).box(0, 0.92, 0.72, 2.86, 0.05, 0.64, 0.015); g.paint(0x9c2f23, painted).box(0, 0.07, 1.004, 2.79, 0.1, 0.006, 0, 'Z');
  // sign box and awning lip
  g.paint(0x2b2e31, painted).box(0, 2.36, 1.0, 2.9, 0.74, 0.2, 0.025); g.art('menu', 0, 2.36, 1.102, 2.8, 0.642, 0, { k: K.PICK_V, a: 22, on: 0.35, e: 2.2, r: 0.3 }); g.paint(0xdfe1dc, { r: 0.6 }).box(0, 2.68, -0.05, 2.9, 0.06, 2.2, 0, 'xXyYz'); g.paint(0xfdf9ee, { e: 4.5, on: 0.15 }).box(0, 2.6, 0.45, 2.2, 0.04, 0.06, 0, 'yzZ'); g.paint(STEEL, metal); for (const x of [-1.37, 1.37]) g.box(x, 1.5, 1.0, 0.05, 1.15, 0.05, 0, 'xXzZ');
  // display case on the left
  g.paint(0xa9b0b3, alu); for (const x of [-1.3, -0.14]) for (const z of [0.5, 0.94]) g.box(x, 1.31, z, 0.025, 0.74, 0.025, 0, 'xXzZ'); g.box(-0.72, 1.69, 0.72, 1.2, 0.03, 0.48, 0, 'xXyYzZ'); g.paint(0xffe6b8, { e: 4, on: 0.3 }).box(-0.72, 1.67, 0.72, 1, 0.012, 0.04, 0, 'y');
  if (roast) {
    g.paint(0x9aa1a4, metal).tube([[-1.28, 1.63, 0.74], [-0.16, 1.63, 0.74]], 0.01, 5); [0x7a2606, 0x6a1f05, 0x86300c, 0x732307].forEach((h, i) => duck(g, -1.16 + i * 0.2, 1.52, 0.74, 0.5 - i * 0.35, h));
    for (let i = 0; i < 3; i++) g.paint([0x9a1810, 0xa82412, 0x8c140e][i], { r: 0.22 }).box(-0.38 + i * 0.09, 1.42, 0.74, 0.05, 0.3, 0.045, 0.018); g.paint(0x8f5a30, { r: 0.7 }).cyl(0.18, 0.945, 0.72, 0.19, 0.19, 0.07, 14, 2); g.paint(0x8a3410, { r: 0.25 }).ball(0.16, 1.03, 0.72, 0.1, 0.045, 0.07, 8, 4); g.paint(0xc6ccce, { r: 0.2, m: 0.8 }).box(0.3, 1.025, 0.78, 0.02, 0.012, 0.2).box(0.3, 1.03, 0.9, 0.02, 0.07, 0.1, 0.004); // block and chopper
  } else [0xb5401c, 0xe0a030, 0x5f7f2c, 0x8a3b1a, 0xe9dfb8, 0xc22a1a].forEach((h, i) => { const x = -1.12 + (i % 3) * 0.4, z = i < 3 ? 0.62 : 0.84; g.paint(0xc6ccce, { r: 0.25, m: 0.7 }).box(x, 0.98, z, 0.36, 0.07, 0.19, 0.012); g.paint(h, { r: 0.35 }).ball(x, 1.005, z, 0.155, 0.05, 0.075, 7, 4); });
  // right side: trays, bowls, bottles, notice
  g.paint(0xc5432c, { r: 0.4 }); for (let i = 0; i < 4; i++) g.paint(i % 2 ? 0x2f7d58 : 0xb93a2b, { r: 0.4 }).box(1.05, 0.96 + i * 0.022, 0.76, 0.42, 0.016, 0.32, 0.007); g.paint(0xf0eee4, { r: 0.25 }); for (let i = 0; i < 5; i++) g.lathe(0.62, 0.945 + i * 0.026, 0.62, [[0.05, 0], [0.1, 0.05], [0.094, 0.05], [0, 0.012]], 10); [0xc22a1a, 0x2b1a12, 0xd9a02c].forEach((h, i) => g.paint(h, { r: 0.25 }).lathe(0.5 + i * 0.09, 0.945, 0.9, [[0.028, 0], [0.028, 0.13], [0.01, 0.165], [0.01, 0.2], [0, 0.2]], 7)); g.art('serve', 1.05, 1.13, 0.9, 0.34, 0.185);
  // stove, pots and shelf at the back
  g.paint(0x9aa1a4, { r: 0.35, m: 0.6 }).box(0.3, 0.42, -0.72, 2, 0.8, 0.6, 0, 'xXYzZ').box(0, 1.98, -0.95, 2.6, 0.03, 0.26, 0, 'xXyYzZ'); g.paint(0x3f8fff, { on: 1.2 }).cyl(0.65, 0.825, -0.7, 0.13, 0.1, 0.03, 8, 0); for (const [x, r, h] of [[0.65, 0.24, 0.36], [-0.1, 0.19, 0.26]]) { g.paint(0xb5bbbe, { r: 0.25, m: 0.75 }).lathe(x, 0.85, -0.7, [[r * 0.96, 0], [r, 0.02], [r, h], [r + 0.015, h + 0.01], [r * 0.9, h + 0.012], [r * 0.9, h - 0.05]], 14); g.paint(0x7b3f16, { r: 0.2 }).disc(x, 0.85 + h - 0.05, -0.7, r * 0.9, 12); }
  for (let i = 0; i < 6; i++) g.paint([0xc22a1a, 0xe5b32e, 0x3a7a3f, 0xd8d3c4, 0x8a5a2c, 0x2e62a8][i], { r: 0.4 }).cyl(-1.05 + i * 0.36, 1.995, -0.94, 0.07, 0.07, 0.17 + (i % 3) * 0.05, 8, 2);
}
export function stallFar(g: Geo) { g.paint(0xe9e6db, painted).box(0, 1.35, -1.1, 2.8, 2.7, 0.08, 0, 'zZY').box(-1.4, 1.35, -0.2, 0.06, 2.7, 1.8, 0, 'xX').box(1.4, 1.35, -0.2, 0.06, 2.7, 1.8, 0, 'xX').box(0, 2.68, -0.05, 2.9, 0.06, 2.2, 0, 'yYz'); g.paint(0xc9c4b4, painted).box(0, 0.47, 0.72, 2.8, 0.94, 0.58, 0, 'YZ'); g.paint(0x2b2e31).box(0, 2.36, 1, 2.9, 0.74, 0.2, 0, 'xXyYz'); g.art('menu', 0, 2.36, 1.101, 2.9, 0.74, 0, { k: K.PICK_V, a: 22, on: 0.35, e: 2.2 }); g.paint(0x8a3410, { r: 0.3 }).box(-0.8, 1.3, 0.74, 0.8, 0.36, 0.1); g.paint(0xa9b0b3, metal).box(0.3, 0.65, -0.75, 2, 1.1, 0.5, 0, 'YZ'); }

// ---- kopitiam table, stools, cups, and the tissue packet that means "taken"
function cup(g: Geo, x: number, z: number, brew: number) { g.at(x, 0.735, z, () => { g.paint(0xf3f0e6, { r: 0.2 }).lathe(0, 0, 0, [[0.03, 0], [0.072, 0.012], [0.07, 0.016], [0, 0.008]], 12).lathe(0, 0.01, 0, [[0.026, 0], [0.04, 0.03], [0.043, 0.065], [0.038, 0.065], [0.036, 0.052]], 12); g.paint(0x2c7a4f, { r: 0.25 }).cyl(0, 0.055, 0, 0.0418, 0.0428, 0.007, 12, 0); g.paint(brew, { r: 0.3 }).disc(0, 0.063, 0, 0.037, 12); g.paint(0xf3f0e6, { r: 0.2 }).tube([[0.04, 0.062, 0], [0.066, 0.052, 0], [0.058, 0.03, 0], [0.036, 0.024, 0]], 0.0055, 4); g.paint(0xb9bfc2, metal).tube([[-0.02, 0.022, 0.05], [0.06, 0.026, 0.03]], 0.004, 3); }); }
export function kopiTable(g: Geo) {
  g.paint(0x4a4f52, { r: 0.45, m: 0.4 }).lathe(0, 0, 0, [[0.24, 0], [0.24, 0.02], [0.06, 0.06], [0.035, 0.1], [0.035, 0.66], [0.13, 0.7]], 12); g.paint(0x8e9599, metal).cyl(0, 0.7, 0, 0.424, 0.424, 0.034, 24, 1); g.at(0, 0.7345, 0, () => { g.paint(0xffffff, { k: K.ART, r: 0.18 }).dial('marble', 0, 0, 0, 0.42, 24); }, 0, -Math.PI / 2);
  [0.5, 1.95, 3.6, 5.2].forEach((a, i) => { const x = Math.sin(a) * 0.68, z = Math.cos(a) * 0.68, c = i % 2 ? 0x1f7a4d : 0xc42a2a; g.at(x, 0, z, () => { g.paint(c, { r: 0.35 }).lathe(0, 0, 0, [[0.165, 0.38], [0.17, 0.43], [0.155, 0.452], [0, 0.455]], 14); for (let k = 0; k < 4; k++) { const b = 0.785 + k * 1.571; g.paint(c, { r: 0.4 }).tube([[Math.sin(b) * 0.17, 0, Math.cos(b) * 0.17], [Math.sin(b) * 0.13, 0.4, Math.cos(b) * 0.13]], 0.018, 4, { cap: false }); } g.tube([[0.108, 0.17, 0.108], [-0.108, 0.17, 0.108], [-0.108, 0.17, -0.108], [0.108, 0.17, -0.108], [0.108, 0.17, 0.108]], 0.01, 3, { cap: false }); }, a); });
  cup(g, 0.17, 0.12, 0x4a2410); cup(g, -0.2, -0.05, 0xb06a34); g.at(-0.02, 0.748, 0.24, () => { g.art('tissue', 0, 0, 0.0116, 0.11, 0.076); g.paint(0x3d9ad2, { r: 0.3 }).box(0, 0, 0, 0.115, 0.08, 0.022, 0.008); }, 0.4, -Math.PI / 2); g.paint(0xf3f0e6, { r: 0.2 }).lathe(0.06, 0.735, -0.22, [[0.05, 0], [0.09, 0.016], [0.086, 0.018], [0, 0.008]], 14); g.paint(0xc98a3c, { r: 0.6 }).box(0.05, 0.757, -0.22, 0.07, 0.02, 0.08, 0.006).box(0.075, 0.775, -0.215, 0.07, 0.02, 0.08, 0.006);
}
export function tableFar(g: Geo) { g.paint(0xe1ded4, { r: 0.3 }).cyl(0, 0.7, 0, 0.42, 0.42, 0.035, 8, 3); g.paint(0x4a4f52).box(0, 0.35, 0, 0.07, 0.7, 0.07, 0, 'xXzZ'); [0.5, 1.95, 3.6, 5.2].forEach((a, i) => g.paint(i % 2 ? 0x1f7a4d : 0xc42a2a, painted).box(Math.sin(a) * 0.68, 0.225, Math.cos(a) * 0.68, 0.28, 0.45, 0.28, 0, 'xXYzZ')); }

// ---- ice-cream uncle's motorcycle with side cart. Front to +Z, cart on the kerb side (+X).
const RAIN = [0xe2352f, 0xf28a24, 0xf6d22e, 0x3da657, 0x2f74c4, 0x7c46a3, 0xe2352f, 0xf6d22e];
export function cart(g: Geo) {
  const tyre = (y: number, z: number, x: number, r: number) => { g.at(x, y, z, () => { g.paint(0x17191b, { r: 0.85 }).lathe(0, 0, 0, [[r * 0.72, -0.04], [r * 0.94, -0.045], [r, -0.02], [r, 0.02], [r * 0.94, 0.045], [r * 0.72, 0.04]], 16); g.paint(0xaab1b4, metal).lathe(0, 0, 0, [[0.03, -0.05], [0.05, -0.03], [r * 0.72, -0.025], [r * 0.72, 0.025], [0.05, 0.03], [0.03, 0.05]], 12); }, 0, 0, Math.PI / 2); };
  const X = -0.5; tyre(0.29, 0.62, X, 0.29); tyre(0.29, -0.62, X, 0.29); tyre(0.24, -0.1, 0.92, 0.24);
  g.paint(0x1f5fa5, { r: 0.28 }).loft([[X, 0.62, 0.32, 0.07, 0.1], [X, 0.5, 0.16, 0.1, 0.09], [X, 0.48, -0.1, 0.1, 0.1], [X, 0.6, -0.4, 0.11, 0.11], [X, 0.64, -0.78, 0.07, 0.05]], 2, 8); g.box(X, 0.66, 0.42, 0.36, 0.5, 0.05, 0.022).box(X, 0.5, 0.64, 0.12, 0.06, 0.4, 0.025); g.paint(0x232629, { r: 0.4, m: 0.4 }).box(X, 0.34, -0.02, 0.2, 0.2, 0.34, 0.03).tube([[X + 0.12, 0.26, 0.0], [X + 0.13, 0.24, -0.4], [X + 0.13, 0.3, -0.85]], 0.035, 7);
  g.paint(0x9aa1a4, metal); for (const s of [-0.07, 0.07]) g.tube([[X + s, 0.29, 0.62], [X + s, 0.7, 0.48], [X + s, 0.98, 0.38]], 0.018, 5); g.paint(0x1c1e20, { r: 0.55 }).box(X, 0.78, -0.3, 0.26, 0.09, 0.62, 0.035).tube([[X - 0.32, 1.04, 0.24], [X - 0.12, 1.02, 0.36], [X + 0.12, 1.02, 0.36], [X + 0.32, 1.04, 0.24]], 0.016, 5); g.paint(0x1f5fa5, { r: 0.28 }).ball(X, 0.94, 0.44, 0.11, 0.1, 0.09, 8, 5); g.at(X, 0.94, 0.528, () => { g.paint(0xfff2d0, { e: 2.5, r: 0.15 }).dial(null, 0, 0, 0, 0.066, 10); }); g.paint(0x9aa1a4, metal); for (const s of [-1, 1]) g.tube([[X + s * 0.2, 1.03, 0.33], [X + s * 0.27, 1.2, 0.33]], 0.006, 3).ball(X + s * 0.28, 1.23, 0.33, 0.05, 0.035, 0.012, 6, 4);
  // the cold box
  g.paint(0xf1efe8, { r: 0.32 }).box(0.36, 0.76, -0.08, 0.96, 0.8, 1.3, 0.035); g.paint(0xaab1b4, { r: 0.28, m: 0.7 }).box(0.36, 1.17, -0.08, 1.0, 0.035, 1.34, 0.012).box(0.36, 0.34, -0.08, 0.98, 0.05, 1.32, 0.01); for (const z of [-0.38, 0.22]) { g.paint(0xd5dadc, { r: 0.25, m: 0.6 }).box(0.36, 1.2, z, 0.52, 0.035, 0.46, 0.015); g.paint(0x25292b, painted).box(0.36, 1.23, z, 0.14, 0.03, 0.03, 0.01); }
  g.art('cart', 0.8425, 0.8, -0.08, 1.22, 0.43, Math.PI / 2, { r: 0.35 }); g.art('cart', 0.36, 0.8, 0.572, 0.86, 0.3, 0, { r: 0.35 }); g.art('cart', 0.36, 0.8, -0.732, 0.86, 0.3, Math.PI, { r: 0.35 });
  g.paint(0xd9a45a, { r: 0.7 }).box(0.7, 1.26, 0.42, 0.2, 0.14, 0.24, 0.01); for (let i = 0; i < 3; i++) g.paint([0xf3e2b8, 0xe9b7c6, 0xc7dba0][i], { r: 0.7 }).box(0.04 + i * 0.02, 1.225 + i * 0.05, -0.55, 0.3, 0.045, 0.15, 0.015); g.paint(0xd9a92c, { r: 0.2, m: 0.8 }).lathe(0.06, 1.19, 0.45, [[0.05, 0], [0.036, 0.03], [0.026, 0.07], [0, 0.08]], 10);
  // umbrella
  g.paint(0xb7bdc0, metal).cyl(0.36, 1.18, -0.08, 0.018, 0.018, 1.32, 6); const R = 1.3, C: V3 = [0.36, 2.62, -0.08], p = (i: number, r: number, y: number): V3 => { const a = (i / 8) * Math.PI * 2 + 0.2; return [C[0] + Math.sin(a) * r, y, C[2] + Math.cos(a) * r]; };
  for (let i = 0; i < 8; i++) { g.paint(RAIN[i], { r: 0.7 }); g.quad(p(i, 0.7, 2.47), p(i + 1, 0.7, 2.47), p(i + 1, 0.001, C[1]), p(i, 0.001, C[1])).quad(p(i, R, 2.2), p(i + 1, R, 2.2), p(i + 1, 0.7, 2.47), p(i, 0.7, 2.47)).quad(p(i, R + 0.02, 2.08), p(i + 1, R + 0.02, 2.08), p(i + 1, R, 2.2), p(i, R, 2.2)); g.quad(p(i + 1, R + 0.02, 2.08), p(i, R + 0.02, 2.08), p(i, 0.001, C[1] - 0.02), p(i + 1, 0.001, C[1] - 0.02)); g.paint(0x9aa1a4, metal).tube([[C[0], 2.32, C[2]], p(i, 0.75, 2.42)], 0.005, 3, { cap: false }); }
  g.paint(0xd9d6ca, painted).lathe(C[0], C[1] - 0.01, C[2], [[0.03, 0], [0.02, 0.05], [0, 0.07]], 6); g.paint(0xc42a2a, { r: 0.4 }).cyl(0.75, 0, -1.05, 0.13, 0.15, 0.4, 10, 2);
}
export function cartFar(g: Geo) { g.paint(0xf1efe8, painted).box(0.36, 0.76, -0.08, 0.96, 0.84, 1.3); g.paint(0x1f5fa5, painted).box(-0.5, 0.6, -0.1, 0.24, 0.4, 1.1); g.paint(DARK).box(-0.5, 0.29, 0, 0.1, 0.56, 1.7); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832 + 0.2, b = a + 0.7854; g.paint(RAIN[i], { r: 0.7 }).quad([0.36 + Math.sin(a) * 1.3, 2.15, -0.08 + Math.cos(a) * 1.3], [0.36 + Math.sin(b) * 1.3, 2.15, -0.08 + Math.cos(b) * 1.3], [0.361, 2.62, -0.08], [0.36, 2.62, -0.08]); } g.paint(0xb7bdc0, metal).box(0.36, 1.7, -0.08, 0.04, 1.1, 0.04, 0, 'xXzZ'); g.art('cart', 0.845, 0.8, -0.08, 1.22, 0.43, Math.PI / 2); }

// ---- ERP gantry. Built for a 10 m road; the shader moves the outer parts to the real width.
export function erp(g: Geo) {
  const wide = (x: number) => x / 5; g.paint(0x9a9c98, conc); for (const s of [-1, 1]) { g.stretch = s; const x = s * 5.7; g.paint(0x9a9c98, conc).box(x, 0.15, 0, 0.7, 0.3, 0.7, 0.03); g.paint(0xeef1f2, { r: 0.35 }).box(x, 3.25, 0, 0.3, 6.1, 0.34, 0.05); g.paint(0x1f59a8, { r: 0.35 }).box(x, 1.2, 0, 0.312, 1.4, 0.352, 0.05); g.paint(0xf2c21d, painted).box(x, 0.4, 0, 0.32, 0.2, 0.36, 0, 'xXzZ'); g.paint(0x8f979b, metal).box(x, 2.4, 0.19, 0.2, 0.42, 0.08, 0.015); }
  g.stretch = wide; g.paint(0xeef1f2, { r: 0.35 }).box(0, 6.1, 0, 11.7, 0.4, 0.4, 0.06); g.paint(0x1f59a8, { r: 0.35 }).box(0, 6.1, 0, 11.2, 0.1, 0.412, 0, 'zZ'); g.paint(0xdfe4e6, { r: 0.4 }).box(0, 6.62, -0.1, 11.4, 0.07, 0.07); for (let i = 0; i < 9; i++) g.box(-4.8 + i * 1.2, 6.44, -0.1, 0.05, 0.36, 0.05, 0, 'xXzZ');
  for (const x of [-3.4, 0, 3.4]) { g.stretch = x / 5; g.paint(0xc9d0d3, { r: 0.4 }).box(x, 5.78, 0.05, 0.62, 0.2, 0.42, 0.04); g.paint(0x2a2f33, { r: 0.35 }).box(x - 0.9 * Math.sign(x || 1), 5.8, 0.18, 0.16, 0.16, 0.34, 0.03); g.paint(0x0b0d0f, { r: 0.1 }).box(x - 0.9 * Math.sign(x || 1), 5.8, 0.352, 0.1, 0.1, 0.006, 0, 'Z'); }
  g.stretch = 0; g.paint(0x1b2024, painted).box(0, 7.12, 0.12, 3.5, 1.12, 0.16, 0.03); g.art('erp', 0, 7.12, 0.202, 3.34, 1.0, 0, { on: 1.3, r: 0.4 }); g.paint(0x8f979b, metal); for (const x of [-1.1, 1.1]) g.box(x, 6.6, 0, 0.1, 0.8, 0.1, 0, 'xXzZ');
}

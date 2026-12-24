// Models along the kerb: lamps, signals, signs, rails, bins.
import { K, type Geo, type V3 } from './kit';

export const STEEL = 0x9ba2a6, DARK = 0x3d4347, GREEN = 0x1c6b47, metal = { r: 0.42, m: 0.5 }, painted = { r: 0.5 };
const flange = (g: Geo, s: number, x = 0, z = 0) => g.paint(0x7f868a, metal).box(x, 0.02, z, s, 0.04, s, 0, 'xXYzZ');

// ---- lamps
function lampArm(g: Geo, back: boolean) {
  g.at(0, 0, 0, () => {
    g.paint(STEEL, metal).tube([[0, 8.7, 0], [0, 9.2, 0.22], [0, 9.44, 0.75], [0, 9.55, 1.95]], (t) => 0.052 - 0.014 * t, 5, { cap: false });
    g.paint(0x757d82, { r: 0.4, m: 0.4 }).box(0, 9.6, 2.3, 0.32, 0.085, 0.86, 0.035); g.paint(0x5c6367, painted).box(0, 9.66, 2.15, 0.16, 0.05, 0.36, 0, 'xXYzZ');
    g.paint(0xffe9c4, { e: 5, r: 0.3 }).box(0, 9.55, 2.36, 0.22, 0.02, 0.6, 0, 'y');
  }, back ? Math.PI : 0);
}
export function lamp(g: Geo, double = false) {
  flange(g, 0.42); g.paint(STEEL, metal).lathe(0, 0, 0, [[0.16, 0.03], [0.15, 0.5], [0.105, 0.58]], 8).cyl(0, 0.55, 0, 0.104, 0.052, 8.2, 8, 2);
  g.paint(0x858d91, metal).box(0, 0.98, 0.092, 0.12, 0.38, 0.03, 0, 'xXyYZ'); g.art('lampNo', 0, 1.85, 0.102, 0.2, 0.1);
  lampArm(g, false); if (double) lampArm(g, true);
}
export function lampFar(g: Geo, double = false) {
  g.paint(STEEL, metal).cyl(0, 0, 0, 0.12, 0.06, 9.3, 4, 0);
  for (const s of double ? [1, -1] : [1]) { g.box(0, 9.5, s * 1.1, 0.08, 0.08, 2, 0, 'xXyY'); g.paint(0x757d82, metal).box(0, 9.58, s * 2.3, 0.32, 0.1, 0.86); g.paint(0xffe9c4, { e: 5 }).box(0, 9.525, s * 2.36, 0.24, 0.02, 0.62, 0, 'y'); g.paint(STEEL, metal); }
}

// ---- traffic signals. The lamps look to +Z, towards the traffic they stop.
const RED = 0xff1a0a, AMBER = 0xff9400, GO = 0x00ff7c;
function hood(g: Geo, x: number, y: number, z: number, r: number, len: number) {
  g.paint(0x101214, { r: 0.6 }); const n = 6, p = (i: number, d: number): V3 => { const a = ((i / n) * 2 - 1) * 1.95; return [x + Math.sin(a) * r, y + Math.cos(a) * r, z + d * (0.45 + 0.55 * Math.cos(a * 0.75))]; };
  for (let i = 0; i < n; i++) { g.quad(p(i, len), p(i + 1, len), p(i + 1, 0), p(i, 0)); g.quad(p(i + 1, len), p(i, len), p(i, 0), p(i + 1, 0)); }
}
function lens(g: Geo, x: number, y: number, z: number, a: number, hex: number, pic = 'lens') { g.paint(hex, { k: K.LENS, a, on: 2.2, r: 0.35 }).dial(pic, x, y, z + 0.004, 0.112, 12); hood(g, x, y, z, 0.125, 0.2); }
function head(g: Geo, x: number, y: number, z: number, arrow: boolean) {
  g.paint(0x0e1012, { r: 0.7 }).box(x, y, z - 0.1, 0.68, 1.3, 0.016); g.paint(0xd8d9d2, { r: 0.6 }).box(x, y, z - 0.103, 0.72, 1.34, 0.012, 0, 'xXyYZ'); // pale rim so the board reads against trees; no back face, from behind the board is black
  g.paint(0x191c1f, { r: 0.5 }).box(x, y, z, 0.32, 1.02, 0.19, 0.03);
  lens(g, x, y + 0.32, z + 0.096, 1, RED); lens(g, x, y, z + 0.096, 2, AMBER); lens(g, x, y - 0.32, z + 0.096, 3, GO);
  if (arrow) { g.paint(0x0e1012, { r: 0.7 }).box(x + 0.49, y - 0.32, z - 0.1, 0.32, 0.46, 0.016); g.paint(0x191c1f, { r: 0.5 }).box(x + 0.4, y - 0.32, z, 0.3, 0.34, 0.19, 0.03); lens(g, x + 0.4, y - 0.32, z + 0.096, 4, GO, 'arrow'); }
}
export function signal(g: Geo) {
  flange(g, 0.36); g.paint(STEEL, metal).cyl(0, 0.03, 0, 0.062, 0.062, 3.72, 8, 2); g.paint(0x2a2e31, painted).box(0, 3.4, 0.09, 0.07, 0.05, 0.14).box(0, 2.72, 0.09, 0.07, 0.05, 0.14);
  g.paint(0xf2c81e, { r: 0.5 }).cyl(0, 1.5, 0, 0.066, 0.066, 0.18, 8, 0); head(g, 0, 3.06, 0.24, true);
}
export function signalArm(g: Geo) { // the arm runs to +X, over the road
  flange(g, 0.55); g.paint(STEEL, metal).cyl(0, 0.03, 0, 0.13, 0.09, 6.5, 8, 2); g.paint(0x858d91, metal).box(0, 1, 0.115, 0.14, 0.4, 0.03, 0, 'xXyYZ');
  g.paint(STEEL, metal); g.stretch = (x) => x / 5.5; g.tube([[0, 6.2, 0], [0.7, 6.34, 0], [5.6, 6.62, 0]], (t) => 0.075 - 0.03 * t, 6); g.stretch = 0;
  head(g, 0.02, 3.1, 0.3, false); g.paint(0x2a2e31, painted).box(0, 3.4, 0.14, 0.07, 0.05, 0.2).box(0, 2.8, 0.14, 0.07, 0.05, 0.2);
  g.stretch = 0.95; g.paint(STEEL, metal).box(5.2, 6.1, 0.05, 0.05, 1.1, 0.05); head(g, 5.2, 5.95, 0.2, true); g.stretch = 0;
}
export function signalPed(g: Geo) {
  flange(g, 0.32); g.paint(STEEL, metal).cyl(0, 0.03, 0, 0.055, 0.055, 2.95, 8, 2); g.paint(0x16191b, { r: 0.55 }).box(0, 2.58, 0.17, 0.34, 0.7, 0.2, 0.025).box(0, 2.07, 0.16, 0.34, 0.26, 0.17, 0.025);
  const pane = (y: number, a: number, hex: number, pic: string) => { g.art(pic, 0, y, 0.274, 0.27, 0.27, 0, { k: K.PED, a, on: 3, r: 0.35 }, hex); };
  pane(2.75, 1, RED, 'manR'); pane(2.42, 2, GO, 'manG');
  for (const [x, a] of [[-0.058, 3], [0.058, 4]]) g.text(K.PED, x, 2.07, 0.25, 0.115, 0.2, 0, { a, on: 3 }, GO);
  for (const y of [2.9, 2.57]) { g.paint(0x101214, { r: 0.6 }).box(0, y, 0.34, 0.32, 0.014, 0.15).box(-0.155, y - 0.05, 0.33, 0.012, 0.1, 0.12).box(0.155, y - 0.05, 0.33, 0.012, 0.1, 0.12); }
  // push button
  g.paint(0xb4babd, { r: 0.4, m: 0.3 }).box(0, 1.1, 0.1, 0.15, 0.34, 0.1, 0.02); g.art('button', 0, 1.175, 0.1515, 0.11, 0.155);
  g.at(0, 1.025, 0.15, () => { g.paint(0x15181a, painted).cyl(0, 0, 0, 0.036, 0.032, 0.012, 10); g.paint(0xff4a30, { on: 0.8, r: 0.3 }).cyl(0, 0.008, 0, 0.018, 0.016, 0.012, 8); }, 0, Math.PI / 2);
}
export function signalFar(g: Geo, kind: 0 | 1 | 2) {
  const three = (x: number, y: number, z: number) => { g.paint(0x0e1012, { r: 0.7 }).box(x, y, z - 0.05, 0.68, 1.3, 0.1, 0, 'xXyYzZ'); [RED, AMBER, GO].forEach((h, i) => { g.paint(h, { k: K.LENS, a: i + 1, on: 3.4 }).dial('lens', x, y + 0.32 - i * 0.32, z + 0.01, 0.125, 6); }); };
  g.paint(STEEL, metal).cyl(0, 0, 0, kind === 1 ? 0.12 : 0.062, 0.06, [3.7, 6.5, 2.95][kind], 4, 0);
  if (kind === 2) { g.paint(0x16191b).box(0, 2.45, 0.16, 0.34, 0.95, 0.2); g.art('manR', 0, 2.75, 0.265, 0.27, 0.27, 0, { k: K.PED, a: 1, on: 3 }, RED); g.art('manG', 0, 2.42, 0.265, 0.27, 0.27, 0, { k: K.PED, a: 2, on: 3 }, GO); return; }
  three(0, 3.08, 0.25); if (kind === 1) { g.paint(STEEL, metal); g.stretch = (x) => x / 5.5; g.box(2.8, 6.45, 0, 5.6, 0.1, 0.1, 0, 'yYzZ'); g.stretch = 0.95; three(5.2, 5.95, 0.2); g.stretch = 0; }
}

// ---- bus stop pole and other signs
export function stopPole(g: Geo) {
  g.paint(0x8d8f8c, { r: 0.9 }).lathe(0, 0, 0, [[0.2, 0], [0.19, 0.05], [0.06, 0.08]], 10); g.paint(0xb3b9bc, metal).cyl(0, 0.04, 0, 0.034, 0.034, 3.06, 8, 2);
  g.paint(0x0d4f57, painted).box(0, 2.42, 0, 0.52, 1.04, 0.084, 0.022);
  for (const s of [0, Math.PI]) g.at(0, 2.42, 0, () => { g.text(K.TALL, 0, 0, 0.0432, 0.476, 0.965, 0, { e: 1.1 }); }, s);
  g.at(0, 3.16, 0, () => { g.paint(0x0d4f57, painted).box(0, 0, 0, 0.3, 0.3, 0.084, 0.022); }); for (const s of [0, Math.PI]) g.at(0, 3.16, 0, () => { g.art('busSign', 0, 0, 0.0432, 0.26, 0.26, 0, { e: 1.1 }); }, s);
  g.paint(0x6c7478, metal).box(0, 1.36, 0.045, 0.24, 0.36, 0.03, 0.01); g.art('map', 0, 1.36, 0.0615, 0.21, 0.32);
}
export function streetSign(g: Geo) {
  flange(g, 0.22); g.paint(STEEL, metal).cyl(0, 0.03, 0, 0.034, 0.034, 2.52, 7, 2); g.paint(0x0a5c36, { r: 0.45 }).box(0, 2.34, 0.05, 1.24, 0.33, 0.026, 0.01); g.paint(0x7f868a, metal).box(0, 2.34, 0.02, 0.09, 0.24, 0.05);
  g.text(K.STRIP_A, 0, 2.34, 0.0645, 1.18, 0.295, 0, { e: 1.2, r: 0.35, a: 1 }); g.text(K.STRIP_A, 0, 2.34, 0.0355, 1.18, 0.295, Math.PI, { e: 1.2, r: 0.35, a: 1 });
}
export function dirSign(g: Geo) { // on a cantilever; the panel reaches to +X, over the road
  g.paint(0x9a9c98, { r: 0.9 }).box(0, 0.12, 0, 0.8, 0.24, 0.8, 0.03); g.paint(STEEL, metal).cyl(0, 0.2, 0, 0.17, 0.13, 7.4, 10, 2);
  for (const y of [5.75, 7.05]) g.box(2.55, y, -0.06, 5.1, 0.13, 0.13, 0, 'XyYzZ');
  g.paint(0x8a9195, metal).box(3, 6.4, 0.06, 4.3, 2.16, 0.05); g.text(K.WIDE, 3, 6.4, 0.0862, 4.2, 2.1, 0, { e: 1.3, r: 0.35 });
  for (const x of [1.3, 3, 4.7]) g.paint(0x747c80, metal).box(x, 6.4, 0.01, 0.07, 2, 0.06, 0, 'xXyYz'); g.paint(0x5f676b, metal).box(3, 5.18, 0.5, 4.1, 0.05, 0.5); // maintenance ledge with the lights
  for (const x of [1.7, 3, 4.3]) { g.paint(0x4c5357, painted).box(x, 5.25, 0.66, 0.4, 0.09, 0.12); g.paint(0xfff1d6, { e: 3 }).box(x, 5.297, 0.64, 0.34, 0.01, 0.08, 0, 'Y'); }
}

// ---- rails, bollards, bins
export function railing(g: Geo) {
  g.paint(0xa9b0b3, { r: 0.32, m: 0.65 }); for (const x of [-0.5, 0.5]) g.cyl(x, 0, 0, 0.026, 0.026, 1.06, 6, 0).cyl(x, 0, 0, 0.055, 0.05, 0.03, 6);
  g.tube([[-1, 1.08, 0], [1, 1.08, 0]], 0.03, 6, { cap: false }); for (const y of [0.24, 0.52, 0.8]) g.tube([[-1, y, 0], [1, y, 0]], 0.015, 4, { cap: false });
}
export function barrier(g: Geo) {
  g.paint(0x1f7a4f, { r: 0.42 }); for (const x of [-0.965, 0.965]) g.box(x, 0.55, 0, 0.05, 1.1, 0.05, 0, 'xXYzZ'); g.box(0, 1.07, 0, 1.9, 0.05, 0.045, 0, 'yYzZ').box(0, 0.86, 0, 1.9, 0.03, 0.025, 0, 'yYzZ').box(0, 0.16, 0, 1.9, 0.04, 0.035, 0, 'yYzZ');
  for (let i = 0; i < 9; i++) g.box(-0.76 + i * 0.19, 0.51, 0, 0.018, 0.68, 0.018, 0, 'xXzZ'); g.paint(0xf3f1e6, { r: 0.4, e: 0.6 }).box(-0.965, 0.93, 0, 0.054, 0.09, 0.054, 0, 'xXzZ');
}
export function railFar(g: Geo, green: boolean) {
  green ? g.paint(0x1f7a4f, { r: 0.45 }) : g.paint(0xa9b0b3, { r: 0.35, m: 0.6 });
  const ys = green ? [1.07, 0.16] : [1.08, 0.66, 0.24]; for (const y of ys) g.box(0, y, 0, 2, 0.045, 0.045, 0, 'YzZ'); for (const x of green ? [-0.965, -0.5, 0, 0.5] : [-0.5, 0.5]) g.box(x, 0.54, 0, 0.04, 1.06, 0.04, 0, 'xXzZ');
}
export function bollard(g: Geo, h = 0.95) {
  g.paint(0x8f979b, metal).lathe(0, 0, 0, [[0.085, 0], [0.085, 0.03], [0.058, 0.035], [0.058, h * 0.72]], 10); g.paint(0xf4c21d, { r: 0.4, e: 0.8 }).lathe(0, 0, 0, [[0.06, h * 0.72], [0.06, h * 0.86]], 10); g.paint(0x8f979b, metal).lathe(0, 0, 0, [[0.058, h * 0.86], [0.057, h * 0.95], [0.036, h * 0.99], [0, h]], 10);
}
export function bin(g: Geo) {
  g.paint(0x2a2d2f, { r: 0.7 }).cyl(0, 0, 0, 0.19, 0.19, 0.05, 14, 0); g.paint(GREEN, { r: 0.4 }).lathe(0, 0, 0, [[0.2, 0.05], [0.225, 0.08], [0.24, 0.74], [0.252, 0.75], [0.252, 0.79], [0.236, 0.8]], 14);
  g.paint(0x15181a, { r: 0.8 }).cyl(0, 0.79, 0, 0.18, 0.18, 0.17, 10, 0); g.paint(0xaab1b4, { r: 0.35, m: 0.5 }); for (let i = 0; i < 4; i++) { const a = 0.785 + i * 1.571; g.box(Math.sin(a) * 0.21, 0.88, Math.cos(a) * 0.21, 0.05, 0.18, 0.05, 0, 'xXzZ'); }
  g.lathe(0, 0, 0, [[0.2, 0.95], [0.25, 0.96], [0.25, 0.985], [0.2, 1.04], [0.11, 1.075], [0, 1.085]], 14); g.paint(0x33383b, { r: 0.5, m: 0.4 }).disc(0, 1.0865, 0, 0.075, 8);
  for (const s of [0, Math.PI]) g.label('bin', 0.42, 0.2375, 0.19, 0.355, s);
}
export function bench(g: Geo) {
  for (const x of [-0.68, 0.68]) { g.paint(0x3a4044, { r: 0.45, m: 0.4 }).box(x, 0.21, 0.02, 0.06, 0.42, 0.44, 0.012).box(x, 0.62, -0.23, 0.05, 0.46, 0.05, 0.01); }
  g.paint(0x3a4044, { r: 0.45, m: 0.4 }).tube([[0, 0.45, 0.2], [0, 0.64, 0.17], [0, 0.66, 0], [0, 0.64, -0.17]], 0.016, 5); // the bar that stops you lying down
  [0.17, 0.06, -0.05, -0.16].forEach((z, i) => g.paint([0x9b6a3f, 0x8f6038, 0xa37044, 0x94643c][i], { r: 0.62 }).box(0, 0.445, z, 1.7, 0.035, 0.095, 0.01)); [0.62, 0.76].forEach((y, i) => g.paint(i ? 0x9b6a3f : 0x8f6038, { r: 0.62 }).box(0, y, -0.2, 1.7, 0.1, 0.03, 0.01));
}
export function cone(g: Geo) {
  g.paint(0x222527, { r: 0.8 }).box(0, 0.02, 0, 0.4, 0.04, 0.4, 0.012); const r = (y: number) => 0.145 - y * 0.165, o = { r: 0.45, e: 0.25 }, ring = (h: number, a: number, b: number, e = 0.25) => g.paint(h, { ...o, e }).lathe(0, 0, 0, [[r(a), a], [r(b), b]], 12);
  ring(0xf0561a, 0.04, 0.26); ring(0xf4f2ea, 0.26, 0.4, 1); ring(0xf0561a, 0.4, 0.5); ring(0xf4f2ea, 0.5, 0.58, 1); g.paint(0xf0561a, o).lathe(0, 0, 0, [[r(0.58), 0.58], [r(0.72), 0.72], [0.012, 0.735], [0, 0.735]], 12);
}
export function worksBarrier(g: Geo) {
  for (const x of [-0.8, 0.8]) { g.paint(0x2b2f31, { r: 0.8 }).box(x, 0.05, 0, 0.24, 0.1, 0.62, 0.03); g.paint(0xd9d7cc, { r: 0.55 }).box(x, 0.6, 0, 0.07, 1.1, 0.06, 0.012); }
  for (const s of [0, Math.PI]) { g.art('works', 0, 0.93, s ? -0.047 : 0.047, 1.8, 0.3, s, { e: 0.8 }); g.art('works2', 0, 0.52, s ? -0.047 : 0.047, 1.8, 0.27, s, { e: 0.8 }); } g.paint(0xc9c6ba, { r: 0.6 }).box(0, 0.93, 0, 1.82, 0.32, 0.09, 0, 'xXyY').box(0, 0.52, 0, 1.82, 0.29, 0.09, 0, 'xXyY');
  g.paint(0x2b2f31, painted).box(0.8, 1.2, 0, 0.13, 0.1, 0.1, 0.015); g.at(0.8, 1.33, 0, () => { g.paint(0xffa21a, { k: K.BLINK, on: 3, r: 0.3 }).cyl(0, -0.03, 0, 0.075, 0.075, 0.06, 10, 3); }, 0, Math.PI / 2);
}
export function planter(g: Geo) {
  g.paint(0xb9b2a4, { r: 0.85 }).box(0, 0.26, 0, 1.8, 0.52, 0.66, 0.035); g.paint(0xa39b8c, { r: 0.9 }).box(0, 0.5, 0, 1.88, 0.09, 0.74, 0.025); g.paint(0x3a2a1d, { r: 1 }).box(0, 0.55, 0, 1.68, 0.02, 0.54, 0, 'Y');
  g.bush(-0.45, 0.68, 0, 0.44, 0.25, 0.3, 0x3f7d2e, 3).bush(0.4, 0.7, 0.02, 0.46, 0.3, 0.3, 0x4a8a34, 4).bush(0, 0.64, -0.03, 0.4, 0.2, 0.28, 0x386f29, 5);
  g.leaves(-0.45, 0.7, 0, 0.44, 0.25, 0.3, 22, 0.05, [0x3f7a2c, 0x55963a, 0x2f6426], 3).leaves(0.4, 0.72, 0.02, 0.46, 0.3, 0.3, 22, 0.05, [0x3f7a2c, 0x4b8a34, 0x2f6426], 9).leaves(-0.42, 0.7, 0, 0.44, 0.25, 0.3, 16, 0.035, [0xe8b52c, 0xf0702a, 0xd93b55], 7, { r: 0.55 }).leaves(0.4, 0.72, 0, 0.46, 0.3, 0.3, 18, 0.035, [0xe8b52c, 0xf0702a, 0xd93b55], 5, { r: 0.55 });
}
export function postbox(g: Geo) {
  g.paint(0x3a3e41, { r: 0.8 }).box(0, 0.06, 0, 0.5, 0.12, 0.42, 0.01); g.paint(0xc42430, { r: 0.32 }).box(0, 0.72, 0, 0.58, 1.22, 0.5, 0.045); g.paint(0xf4f1e8, { r: 0.35 }).box(0, 1.37, 0, 0.62, 0.12, 0.54, 0.05); g.paint(0xf4f1e8, { r: 0.4 }).box(0, 0.3, 0, 0.586, 0.05, 0.506, 0, 'xXzZ');
  for (const x of [-0.135, 0.135]) { g.paint(0xaa1c27, { r: 0.35 }).box(x, 1.16, 0.262, 0.23, 0.05, 0.05, 0.012); g.paint(0x0c0d0e, { r: 0.9 }).box(x, 1.115, 0.2515, 0.2, 0.035, 0.004, 0, 'Z'); } g.art('post', 0, 0.88, 0.253, 0.42, 0.28); g.paint(0xaab1b4, metal).box(0.2, 0.56, 0.255, 0.03, 0.05, 0.02);
}
export function vending(g: Geo) {
  g.paint(0x24272a, { r: 0.7 }).box(0, 0.05, 0, 0.92, 0.1, 0.72); g.paint(0xb21f26, { r: 0.34 }).box(0, 1, 0, 0.98, 1.82, 0.8, 0.03); g.art('vend', 0, 1, 0.402, 0.9, 1.76, 0, { on: 0.35, e: 1.6, r: 0.25 });
}

// ---- bicycles
function wheel(g: Geo, y: number, z: number, r: number, seg = 14) {
  const pts: V3[] = []; for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; pts.push([0, y + Math.cos(a) * r, z + Math.sin(a) * r]); } g.paint(0x191b1d, { r: 0.8 }).tube(pts, 0.021, 4, { cap: false });
  g.paint(0xaeb4b7, metal); for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI, s = Math.sin(a) * r, c = Math.cos(a) * r; g.tube([[0, y - c, z - s], [0, y + c, z + s]], 0.004, 3, { cap: false }); } g.at(0, y, z, () => { g.cyl(0, -0.03, 0, 0.022, 0.022, 0.06, 6, 3); }, 0, 0, Math.PI / 2);
}
export function bike(g: Geo) { // town bike, colour from the seed
  wheel(g, 0.33, 0.52, 0.31); wheel(g, 0.33, -0.52, 0.31); const c = () => g.paint(0xffffff, { k: K.TINT, r: 0.35 });
  c().tube([[0, 0.33, 0.52], [0, 0.86, 0.36], [0, 1.025, 0.31]], 0.02, 5).tube([[0, 0.76, 0.39], [0, 0.36, -0.06]], 0.024, 5, { cap: false }).tube([[0, 0.36, -0.06], [0, 0.8, -0.2]], 0.02, 5).tube([[0, 0.33, -0.52], [0, 0.36, -0.06]], 0.013, 4).tube([[0, 0.33, -0.52], [0, 0.62, -0.15]], 0.012, 4);
  c().box(0, 0.68, -0.52, 0.05, 0.012, 0.5); g.paint(0x3b4043, { r: 0.6, k: K.PERF }).box(0, 0.76, 0.62, 0.32, 0.2, 0.24, 0, 'xXzZy'); g.paint(0x17191b, { r: 0.6 }).box(0, 0.84, -0.22, 0.15, 0.06, 0.25, 0.025).tube([[-0.28, 1.0, 0.22], [-0.2, 1.02, 0.32], [0.2, 1.02, 0.32], [0.28, 1.0, 0.22]], 0.014, 5).box(0, 0.36, -0.06, 0.24, 0.03, 0.03);
}
export function bikeRack(g: Geo) { // hoops with two bikes left on it, one of them badly
  g.paint(0xe9c22e, { r: 0.75 }).box(0, 0.004, 0.95, 3, 0.008, 0.08, 0, 'Y').box(0, 0.004, -0.95, 3, 0.008, 0.08, 0, 'Y').box(-1.46, 0.004, 0, 0.08, 0.008, 1.9, 0, 'Y').box(1.46, 0.004, 0, 0.08, 0.008, 1.9, 0, 'Y');
  g.paint(0xa9b0b3, { r: 0.3, m: 0.65 }); for (const x of [-1.05, -0.35, 0.35, 1.05]) g.tube([[x, 0, -0.32], [x, 0.66, -0.32], [x, 0.8, -0.2], [x, 0.8, 0.2], [x, 0.66, 0.32], [x, 0, 0.32]], 0.024, 5, { cap: false });
  g.at(-0.88, 0, 0.08, () => bike(g), 0.05, 0, -0.1); g.at(0.55, 0, -0.1, () => bike(g), Math.PI - 0.12, 0, 0.12);
}

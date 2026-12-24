// Cats, otters, mynahs, and the things the player collects.
import { K, PART, type Geo, type V3 } from './kit';

// Fur colours come from the shader. The paint is a mask: red = white parts, green = where stripes may show, blue = shade.
const fur = (white = 0, stripes = 1, shade = 1) => (Math.round(white * 255) << 16) | (Math.round(stripes * 255) << 8) | Math.round(shade * 255);
const FUR = { k: K.CAT, r: 0.85 };

function catHead(g: Geo, x: number, y: number, z: number, pitch = 0) {
  g.at(x, y, z, () => {
    g.move(PART.HEAD, 0.85); g.paint(fur(0, 0.9), FUR).ball(0, 0, 0, 0.062, 0.052, 0.056, 12, 8); g.paint(fur(0, 0.5), FUR).ball(0.03, -0.016, 0.022, 0.034, 0.028, 0.034, 7, 5).ball(-0.03, -0.016, 0.022, 0.034, 0.028, 0.034, 7, 5);
    g.move(PART.HEAD, 1.05).paint(fur(0.9, 0), FUR).ball(0, -0.019, 0.046, 0.027, 0.018, 0.02, 8, 5); g.paint(fur(0.7, 0), FUR).ball(0, -0.034, 0.03, 0.022, 0.014, 0.02, 6, 4);
    g.paint(0xc9807a, { r: 0.4 }).ball(0, -0.009, 0.066, 0.0075, 0.005, 0.004, 6, 3); // nose
    for (const s of [-1, 1]) {
      g.at(s * 0.026, 0.008, 0.0475, () => { g.paint(0x101010, { r: 0.3 }).ball(0, 0, -0.002, 0.0165, 0.0135, 0.006, 8, 3); g.paint(0xc9c33a, { r: 0.08, e: 0.6 }).ball(0, 0, 0, 0.0138, 0.0118, 0.0065, 8, 4); g.paint(0x050505, { r: 0.05 }).ball(0, 0, 0.0035, 0.0048, 0.0098, 0.0045, 6, 3); }, s * 0.38, -0.1);
      // ears: the left one has its tip clipped flat, the sign of a sterilised community cat
      const h = s > 0 ? 0.031 : 0.05, top = s > 0 ? 0.011 : 0.001; g.at(s * 0.036, 0.034, -0.004, () => { const b = 0.024, a: V3 = [-b, 0, 0.012], c: V3 = [b, 0, 0.012], d: V3 = [0, 0, -0.016], ta: V3 = [-top, h, 0], tc: V3 = [top, h, 0], td: V3 = [0, h, -0.006];
        g.paint(fur(0, 0.2, 0.85), FUR).quad(c, d, td, tc).quad(d, a, ta, td); g.paint(fur(0, 0, 0.9), FUR).quad(a, c, tc, ta); g.paint(0xb98078, { r: 0.8 }).quad([-b * 0.62, 0.006, 0.0125], [b * 0.62, 0.006, 0.0125], [top * 0.5, h * 0.78, 0.0035], [-top * 0.5, h * 0.78, 0.0035]); if (s > 0) g.paint(fur(0, 0, 0.8), FUR).quad(ta, tc, td, td); }, s * 0.25, -0.12, -s * 0.22);
      g.paint(0xe8e4da, { r: 0.5 }); for (let i = 0; i < 3; i++) { const y0 = -0.017 - i * 0.004; g.quad([s * 0.02, y0, 0.06], [s * 0.021, y0 - 0.0012, 0.06], [s * 0.085, y0 + 0.014 - i * 0.013, 0.043], [s * 0.085, y0 + 0.0142 - i * 0.013, 0.043]).quad([s * 0.085, y0 + 0.0142 - i * 0.013, 0.043], [s * 0.085, y0 + 0.014 - i * 0.013, 0.043], [s * 0.021, y0 - 0.0012, 0.06], [s * 0.02, y0, 0.06]); }
    }
  }, 0, pitch);
}
const paw = (g: Geo, x: number, z: number, y = 0.014) => g.paint(fur(0.85, 0), FUR).ball(x, y, z, 0.022, 0.0155, 0.033, 7, 4);
export function catSit(g: Geo) {
  g.ground = false; g.move(PART.BREATH, 1).paint(fur(0, 1), FUR).loft([[0, 0.05, -0.165, 0.03, 0.03], [0, 0.085, -0.13, 0.088, 0.082], [0, 0.15, -0.075, 0.098, 0.098], [0, 0.23, -0.02, 0.078, 0.082], [0, 0.3, 0.024, 0.058, 0.062], [0, 0.36, 0.044, 0.046, 0.046], [0, 0.395, 0.052, 0.03, 0.03]], 2, 12);
  g.paint(fur(1, 0), FUR).ball(0, 0.262, 0.055, 0.036, 0.07, 0.034, 8, 6); // white bib
  for (const s of [-1, 1]) { g.paint(fur(0, 0.9, 0.95), FUR).ball(s * 0.078, 0.082, -0.05, 0.045, 0.078, 0.095, 9, 6); g.move(0).paint(fur(0.25, 0.7), FUR).tube([[s * 0.04, 0.24, 0.045], [s * 0.038, 0.12, 0.078], [s * 0.036, 0.018, 0.084]], (t) => 0.031 - 0.011 * t, 7); paw(g, s * 0.036, 0.1); paw(g, s * 0.092, 0.048); }
  g.move(PART.TAIL).paint(fur(0, 1), FUR).loft([[0, 0.045, -0.17, 0.022, 0.022], [0.07, 0.026, -0.2, 0.021, 0.021], [0.15, 0.022, -0.13, 0.02, 0.02], [0.175, 0.021, -0.02, 0.019, 0.019], [0.15, 0.02, 0.075, 0.017, 0.017], [0.115, 0.02, 0.12, 0.009, 0.009]], 2, 7, (t) => Math.max(0, t * 1.4 - 0.4));
  catHead(g, 0, 0.427, 0.075); g.move(0);
}
export function catLoaf(g: Geo) {
  g.ground = false; g.move(PART.BREATH, 1).paint(fur(0, 1), FUR).loft([[0, 0.075, -0.225, 0.02, 0.02], [0, 0.088, -0.205, 0.066, 0.06], [0, 0.097, -0.13, 0.098, 0.093], [0, 0.098, -0.03, 0.102, 0.097], [0, 0.1, 0.06, 0.09, 0.092], [0, 0.112, 0.125, 0.066, 0.075], [0, 0.135, 0.155, 0.04, 0.05]], 2, 12);
  g.paint(fur(1, 0), FUR).ball(0, 0.085, 0.125, 0.05, 0.055, 0.04, 8, 5); g.move(0); for (const s of [-1, 1]) { paw(g, s * 0.034, 0.142, 0.018); g.paint(fur(0, 0.9, 0.95), FUR).ball(s * 0.08, 0.052, -0.12, 0.036, 0.052, 0.075, 8, 5); }
  g.move(PART.TAIL).paint(fur(0, 1), FUR).loft([[0, 0.05, -0.215, 0.022, 0.022], [-0.075, 0.024, -0.215, 0.02, 0.02], [-0.13, 0.021, -0.12, 0.019, 0.019], [-0.135, 0.02, 0, 0.017, 0.017], [-0.11, 0.019, 0.07, 0.009, 0.009]], 2, 7, (t) => Math.max(0, t * 1.4 - 0.4) * 0.6);
  catHead(g, 0, 0.19, 0.172, 0.05); g.move(0);
}

export function otter(g: Geo) { // smooth-coated, 1.15 m nose to tail
  const coat = { k: K.OTTER, r: 0.38 }; g.ground = false; g.move(PART.BODY, 1).paint(0x5b4330, coat).loft([[0, 0.17, -0.36, 0.05, 0.045], [0, 0.185, -0.28, 0.088, 0.085], [0, 0.2, -0.14, 0.1, 0.095], [0, 0.198, 0.02, 0.092, 0.086], [0, 0.2, 0.17, 0.085, 0.082], [0, 0.225, 0.28, 0.066, 0.066], [0, 0.262, 0.36, 0.055, 0.053], [0, 0.29, 0.43, 0.04, 0.036]], 2, 11);
  g.paint(0xa08a6c, coat).loft([[0, 0.142, -0.02, 0.05, 0.03], [0, 0.142, 0.16, 0.062, 0.042], [0, 0.176, 0.28, 0.05, 0.04], [0, 0.222, 0.36, 0.044, 0.034], [0, 0.245, 0.42, 0.03, 0.02]], 1, 8); // pale throat
  g.move(PART.TAIL).paint(0x503a29, coat).loft([[0, 0.175, -0.31, 0.062, 0.055], [0, 0.145, -0.42, 0.045, 0.036], [0, 0.095, -0.56, 0.034, 0.022], [0, 0.06, -0.7, 0.024, 0.013], [0, 0.05, -0.82, 0.008, 0.006]], 2, 8, (t) => t);
  const leg = (x: number, z: number, part: number, hind: number) => { g.move(part).paint(0x523c2a, coat).tube([[x * 0.8, 0.19, z], [x, 0.1, z - 0.012 * hind], [x * 1.04, 0.022, z + 0.012]], (t) => (0.044 + 0.014 * hind) * (1 - 0.5 * t), 7, { w: (t) => t }); g.w = 1; g.paint(0x41301f, coat).ball(x * 1.04, 0.014, z + 0.038, 0.03, 0.013, 0.044, 7, 4); };
  leg(0.072, 0.18, PART.LEG_A, 0); leg(-0.072, 0.18, PART.LEG_B, 0); leg(0.078, -0.24, PART.LEG_B, 1); leg(-0.078, -0.24, PART.LEG_A, 1);
  g.move(PART.HEAD).paint(0x5b4330, coat).ball(0, 0.293, 0.42, 0.066, 0.053, 0.078, 11, 7); g.paint(0xb39d7e, coat).ball(0, 0.274, 0.482, 0.042, 0.029, 0.036, 9, 5); g.paint(0x6b5038, coat).ball(0, 0.296, 0.476, 0.034, 0.022, 0.034, 8, 4); g.paint(0x16100c, { r: 0.25 }).ball(0, 0.296, 0.512, 0.015, 0.011, 0.009, 7, 4);
  for (const s of [-1, 1]) { g.paint(0x0b0806, { r: 0.05 }).ball(s * 0.036, 0.312, 0.471, 0.0095, 0.0095, 0.007, 6, 4); g.paint(0x4a3525, coat).ball(s * 0.06, 0.308, 0.395, 0.011, 0.016, 0.01, 6, 4); g.paint(0xe5dcc8, { r: 0.5 }); for (let i = 0; i < 3; i++) g.quad([s * 0.035, 0.27 - i * 0.006, 0.498], [s * 0.035, 0.268 - i * 0.006, 0.498], [s * 0.1, 0.262 - i * 0.014, 0.505], [s * 0.1, 0.2625 - i * 0.014, 0.505]).quad([s * 0.1, 0.2625 - i * 0.014, 0.505], [s * 0.1, 0.262 - i * 0.014, 0.505], [s * 0.035, 0.268 - i * 0.006, 0.498], [s * 0.035, 0.27 - i * 0.006, 0.498]); } g.move(0);
}

export function mynah(g: Geo) { // Javan mynah: slate black, yellow bill and legs, white in wing and tail
  const f = { r: 0.55 }; g.ground = false; g.paint(0x2b2d31, f).loft([[0, 0.088, -0.085, 0.014, 0.012], [0, 0.092, -0.06, 0.028, 0.026], [0, 0.1, -0.01, 0.037, 0.037], [0, 0.118, 0.035, 0.032, 0.034], [0, 0.145, 0.058, 0.022, 0.023], [0, 0.16, 0.064, 0.012, 0.012]], 2, 9);
  g.paint(0x18191c, f).ball(0, 0.166, 0.068, 0.0225, 0.021, 0.025, 8, 6).ball(0, 0.182, 0.084, 0.005, 0.012, 0.009, 5, 3); g.paint(0xf0a81e, { r: 0.35 }).loft([[0, 0.163, 0.087, 0.009, 0.0085], [0, 0.161, 0.103, 0.006, 0.0055], [0, 0.157, 0.119, 0.001, 0.001]], 1, 6);
  for (const s of [-1, 1]) { g.paint(0xf0b428, { r: 0.2 }).ball(s * 0.0195, 0.17, 0.077, 0.0045, 0.0055, 0.0055, 6, 3); g.paint(0x090909, { r: 0.1 }).ball(s * 0.0225, 0.17, 0.0785, 0.0025, 0.003, 0.003, 5, 3); g.paint(0x232529, f).ball(s * 0.034, 0.104, -0.012, 0.011, 0.027, 0.062, 7, 5); g.paint(0xeceae2, f).ball(s * 0.0415, 0.094, -0.028, 0.006, 0.0085, 0.022, 6, 4); g.paint(0xe5a01c, { r: 0.5 }).tube([[s * 0.016, 0.07, 0.0], [s * 0.017, 0.035, -0.006], [s * 0.017, 0.003, 0.004]], 0.0034, 4); for (const t of [-0.35, 0, 0.35]) g.tube([[s * 0.017, 0.003, 0.004], [s * 0.017 + t * 0.026, 0.0025, 0.03]], 0.0025, 3); }
  g.paint(0x1b1c1f, f).box(0, 0.08, -0.125, 0.034, 0.006, 0.09, 0.002); g.paint(0xeceae2, f).box(0, 0.08, -0.174, 0.036, 0.005, 0.012); g.paint(0xe6e3da, f).ball(0, 0.077, -0.075, 0.018, 0.011, 0.024, 6, 3);
}

// ---- collectibles: larger than life so they read from the driving seat. Centre at the origin; the system floats and spins them.
const SH = PART.SHINE;
export function token(g: Geo) {
  g.ground = false; g.move(SH); const gold = { r: 0.24, m: 0.85, on: 0.22 }; g.at(0, 0, 0, () => { g.paint(0xf3b628, gold).lathe(0, 0, 0, [[0.27, -0.045], [0.315, -0.05], [0.34, -0.034], [0.34, 0.034], [0.315, 0.05], [0.27, 0.045]], 28); }, 0, Math.PI / 2);
  for (const s of [0, Math.PI]) g.at(0, 0, 0, () => { g.paint(0xffffff, { k: K.ART, r: 0.28, m: 0.55, on: 0.32 }).dial('coin', 0, 0, 0.036, 0.285, 28); }, s); g.paint(0xc98a14, gold); for (let i = 0; i < 28; i++) { const a = (i / 28) * 6.2832; g.at(Math.sin(a) * 0.3405, Math.cos(a) * 0.3405, 0, () => { g.box(0, 0, 0, 0.018, 0.012, 0.06, 0, 'xXY'); }, 0, 0, -a); } g.move(0);
}
export function tissue(g: Geo) {
  g.ground = false; g.move(SH); g.at(0, 0, 0, () => {
    const sh = (u: number, v: number): V3 => { const x = (u - 0.5) * 0.56, y = (v - 0.5) * 0.37, b = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u * 2 - 1), 5)), 0.6) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v * 2 - 1), 6)), 0.5); return [x, y, 0.008 + 0.065 * b]; }, N = 8, L = 5;
    for (const s of [0, Math.PI]) g.at(0, 0, 0, () => { for (let i = 0; i < N; i++) for (let j = 0; j < L; j++) { const u0 = i / N, u1 = (i + 1) / N, v0 = j / L, v1 = (j + 1) / L; g.sheet('tissue', sh, u0, v0, u1, v1, { r: 0.22, on: 0.28 }); } }, s);
    g.paint(0xffffff, { r: 0.8, on: 0.25 }); for (const [x, y, r] of [[-0.03, 0.2, 0.16], [0.03, 0.21, -0.22]]) g.at(x, y, 0.0, () => { g.quad([-0.1, -0.03, 0.012], [0.1, -0.03, 0.012], [0.05, 0.1, 0.02], [-0.06, 0.085, 0.005]).quad([0.1, -0.03, 0.01], [-0.1, -0.03, 0.01], [-0.06, 0.085, 0.003], [0.05, 0.1, 0.018]); }, r); // the pulled-up sheet
    g.paint(0xdff2fb, { r: 0.2, on: 0.2 }); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) g.box(s * 0.292, -0.16 + i * 0.053, 0, 0.026, 0.04, 0.012, 0, 'xXyYzZ');
  }, 0, -0.12, 0.1); g.move(0);
}
export function kopiBag(g: Geo) { // takeaway kopi: plastic bag, raffia string, straw
  g.ground = false; g.move(SH); g.paint(0x6b3413, { r: 0.12, on: 0.16 }).lathe(0, -0.3, 0, [[0, 0], [0.12, 0.012], [0.178, 0.07], [0.19, 0.16], [0.176, 0.27], [0.15, 0.33]], 18); g.paint(0xb9793e, { r: 0.2, on: 0.24 }).lathe(0, -0.3, 0, [[0.15, 0.33], [0.143, 0.345], [0.128, 0.352]], 18);
  g.paint(0xe9dcc7, { r: 0.12, on: 0.2 }).lathe(0, -0.3, 0, [[0.146, 0.338], [0.118, 0.4], [0.062, 0.47], [0.032, 0.5], [0.036, 0.52], [0.085, 0.575], [0.1, 0.6]], 14); g.paint(0xf6efe2, { r: 0.15, on: 0.25 }).lathe(0, -0.3, 0, [[0.1, 0.6], [0.06, 0.55], [0.02, 0.52]], 14); // the gathered neck
  g.paint(0xe8322b, { r: 0.4, on: 0.35 }).lathe(0, 0.2, 0, [[0.036, -0.016], [0.046, -0.008], [0.046, 0.008], [0.036, 0.016]], 10); const loop: V3[] = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * 2 - 1; loop.push([Math.sin(a * 1.45) * 0.115, 0.2 + Math.cos(a * 1.57) * 0.24, Math.sin(a * 6) * 0.008]); } g.tube(loop, 0.0095, 5);
  g.paint(0xf4f4f0, { r: 0.3, on: 0.3 }).tube([[0.0, -0.18, 0.02], [0.03, 0.18, 0.02], [0.055, 0.36, 0.035], [0.12, 0.42, 0.06]], 0.0135, 7); g.paint(0xe8322b, { r: 0.3, on: 0.3 }).tube([[0.031, 0.2, 0.021], [0.043, 0.28, 0.028]], 0.0142, 7, { cap: false }); g.paint(0xe9a768, { r: 0.15, on: 0.3 }); for (let i = 0; i < 9; i++) { const a = i * 0.7; g.ball(Math.sin(a) * 0.128, 0.052, Math.cos(a) * 0.128, 0.014, 0.008, 0.014, 5, 3); } g.move(0);
}
export function ticket(g: Geo) {
  g.ground = false; g.move(SH); const sh = (u: number, v: number): V3 => [(u - 0.5) * 0.36, (v - 0.5) * 0.72, 0.006 + 0.075 * Math.sin((v - 0.15) * 3.6)], N = 10;
  for (let j = 0; j < N; j++) { g.sheet('ticket', sh, 0, j / N, 1, (j + 1) / N, { r: 0.3, m: 0.35, on: 0.36 }); g.sheet('ticket', (u, v) => { const p = sh(1 - u, v); return [p[0], p[1], p[2] - 0.012]; }, 0, j / N, 1, (j + 1) / N, { r: 0.3, m: 0.35, on: 0.36 }); } g.move(0);
}

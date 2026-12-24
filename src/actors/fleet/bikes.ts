// Motorbike with rider, and the two delivery riders: MakanNow on a small motorbike, Tapao on an electric bicycle.
import type { Atlas, CellName } from './atlas';
import { discFace, face, person, plate, sideFace, wheel } from './bits';
import type { Look } from './bits';
import type * as THREE from 'three';
import { ID, M, Model, Part, mat } from './mesh';
import type { Mat, P3 } from './mesh';

const SKIN = mat(0x9a6a4a, 0.7), JEANS = mat(0x232b3a, 0.9), DARKPANTS = mat(0x17181a, 0.9), SHOE = mat(0x141414, 0.7), OFFWHITE = mat(0xe9e8e4, 0.3);
export function buildBike(a: Atlas, hi: boolean, kind: 'commuter' | 'makan' | 'tapao'): THREE.BufferGeometry {
  const model = new Model((p) => Math.min(1, 0.55 + p[1])), B = new Part(true, 60), e = kind === 'tapao', R = e ? 0.3 : 0.295, zf = e ? 0.56 : 0.64, zb = e ? -0.56 : -0.62, sg = hi ? 7 : 4, body: Mat = e ? mat(0x1c1d20, 0.4) : M.paint;
  B.sym = false;
  const bar: P3 = [0, e ? 0.98 : 1.0, e ? 0.36 : 0.4], S = new Part(true, 60), head: P3 = [0, e ? 0.8 : 0.84, e ? 0.42 : 0.52];
  if (e) { // step-through frame with a battery on the down tube
    B.tube([[0, 0.78, 0.42], [0, 0.36, 0.14], [0, 0.32, -0.12]], [0.034, 0.045, 0.04], sg, body); B.tube([[0, 0.32, -0.1], [0, 0.78, -0.24]], 0.024, sg, body); B.box(-0.05, 0.05, 0.36, 0.72, -0.24, -0.16, 0.02, mat(0x333a40, 0.5));
    B.sym = true; B.tube([[0.05, 0.32, -0.1], [0.06, 0.3, zb]], 0.014, 4, body); B.tube([[0.06, 0.3, zb], [0.06, 0.66, zb + 0.02], [0.04, 0.68, -0.28]], 0.012, 4, body); B.box(0.09, 0.17, 0.19, 0.21, -0.02, 0.08, 0, M.trim); B.sym = false;
    B.ball([0, 0.82, -0.26], [0.11, 0.04, 0.15], 8, 4, M.trim); B.box(-0.09, 0.09, 0.7, 0.72, -0.86, -0.4, 0, M.trim); B.box(-0.012, 0.012, 0.46, 0.7, -0.866, -0.85, 0, M.trim); B.box(-0.03, 0.03, 0.6, 0.64, -0.88, -0.86, 0, mat(0xc01818, 0.2, 0, ID.tail));
    face(B, [0, 0.5, -0.875], 0.1, 0.075, -1, mat(0xe46f1c, 0.5));
  } else {
    if (kind === 'commuter') B.ball([0, 0.83, 0.17], [0.135, 0.115, 0.27], hi ? 10 : 6, hi ? 7 : 4, M.paint, -0.12); else { B.tube([[0, 0.86, 0.46], [0, 0.5, 0.2], [0, 0.46, -0.05]], [0.07, 0.08, 0.09], sg, M.paint); B.sym = true; B.quad([0.13, 0.36, 0.36], [0.17, 0.34, 0.1], [0.17, 0.66, 0.2], [0.13, 0.86, 0.5], M.paint); B.quad([0.17, 0.34, 0.1], [0.13, 0.36, 0.36], [0.13, 0.86, 0.5], [0.17, 0.66, 0.2], M.trim); B.sym = false; }
    B.ball([0, 0.79, -0.3], [0.13, 0.06, 0.36], hi ? 9 : 5, 5, mat(0x17181a, 0.8), 0.05); B.ball([0, 0.67, -0.42], [0.115, 0.1, 0.34], hi ? 9 : 5, 5, M.paint, 0.22);
    B.box(-0.13, 0.13, 0.3, 0.6, -0.12, 0.22, 0.05, mat(0x55585c, 0.45, 0.6)); if (hi) for (let i = 0; i < 4; i++) B.box(-0.145, 0.145, 0.42 + i * 0.045, 0.44 + i * 0.045, 0.02, 0.2, 0, M.trim);
    B.tube([[-0.1, 0.32, 0.2], [-0.15, 0.24, 0], [-0.17, 0.3, -0.35], [-0.17, 0.38, -0.78]], [0.022, 0.022, 0.05, 0.045], sg, M.chrome); B.tube([[-0.18, 0.31, -0.3], [-0.18, 0.37, -0.66]], 0.052, sg, M.gloss);
    B.sym = true; B.tube([[0.09, 0.38, -0.02], [0.09, R, zb]], 0.022, 5, M.trim); B.tube([[0.11, 0.7, -0.4], [0.11, R + 0.02, zb]], hi ? 0.027 : 0.02, 6, mat(0xb52323, 0.4)); if (hi) { B.box(0.12, 0.26, 0.3, 0.325, 0.0, 0.05, 0, M.trim); B.tube([[0.08, 0.66, -0.72], [0.2, 0.67, -0.73]], 0.008, 4, M.trim); B.ball([0.22, 0.67, -0.73], [0.03, 0.025, 0.035], 6, 4, mat(0xe0913a, 0.2, 0, ID.left)); } B.sym = false;
    B.box(-0.08, 0.08, 0.62, 0.7, -0.8, -0.74, 0.015, mat(0xc21a18, 0.2, 0, ID.tail)); plate(B, -0.875, 0.5, -1, hi, { two: true, lean: 0.02 }); B.box(-0.05, 0.05, 0.42, 0.66, -0.85, -0.8, 0, M.trim);
  }
  model.add(B);
  // everything that turns with the handlebar
  const w = e ? 0.05 : 0.075; S.tube([[w, head[1], head[2]], [w, R, zf]], 0.021, 5, M.steel); S.tube([[0.02, head[1] + 0.02, head[2]], [0.03, bar[1] + 0.02, bar[2] + 0.03], [0.24, bar[1] + 0.04, bar[2]], [0.34, bar[1], bar[2] - 0.07]], 0.013, 5, M.trim); if (hi) S.tube([[0.25, bar[1] + 0.03, bar[2] - 0.01], [0.355, bar[1] - 0.005, bar[2] - 0.075]], 0.019, 6, M.rubber);
  if (hi && !e) { S.tube([[0.2, bar[1] + 0.03, bar[2]], [0.27, bar[1] + 0.19, bar[2] + 0.02]], 0.007, 4, M.trim); S.ball([0.29, bar[1] + 0.22, bar[2] + 0.02], [0.06, 0.04, 0.018], 8, 4, M.trim); S.ball([0.17, 0.8, head[2] + 0.12], [0.03, 0.025, 0.035], 6, 4, mat(0xe0913a, 0.2, 0, ID.left)); }
  S.sym = false; const ly = e ? 0.86 : 0.88, lz = head[2] + 0.13; if (e) S.ball([0, ly, lz], [0.035, 0.035, 0.05], 6, 4, mat(0xf2f4f5, 0.1, 0, ID.head)); else { const n = hi ? 14 : 6, lens = mat(0xffffff, 0.08, 0, ID.head); S.tube([[0, ly - 0.01, lz - 0.13], [0, ly, lz - 0.07], [0, ly, lz + 0.01]], [0.05, 0.095, 0.1], n, M.paint); S.tube([[0, ly, lz], [0, ly, lz + 0.018]], 0.104, n, M.chrome); discFace(S, [0, ly, lz + 0.021], 0.09, 1, lens, n, a.r.headC); }
  if (hi) { const fend: P3[] = [], n = 7; for (let i = 0; i <= n; i++) { const t = -0.9 + (i / n) * 1.9; fend.push([0, R + Math.cos(t) * (R + 0.03), zf - Math.sin(t) * (R + 0.03)]); } for (let i = 0; i < n; i++) { const p = fend[i], q = fend[i + 1], h = 0.055; S.quad([-h, p[1], p[2]], [h, p[1], p[2]], [h, q[1], q[2]], [-h, q[1], q[2]], body); S.quad([h, p[1], p[2]], [-h, p[1], p[2]], [-h, q[1], q[2]], [h, q[1], q[2]], M.trim); } }
  if (hi) S.box(-0.17, -0.1, bar[1] + 0.03, bar[1] + 0.1, bar[2], bar[2] + 0.03, 0.006, e ? M.gloss : mat(0xb9bdbf, 0.5)); // toll unit (or phone) on the bar
  model.add(S, [0, head[1], head[2], 4]);
  for (const [z, st] of [[zf, true], [zb, false]] as const) wheel(model, 0, z, R, e ? 0.055 : 0.1, 1, { hi, steer: st, style: 'moto', colour: M.alloy });
  // rider
  const brand = kind === 'makan' ? mat(0x9ad61a, 0.8) : kind === 'tapao' ? mat(0xe8502c, 0.8) : ({ ...M.paint2, r: 0.8 } as Mat), dark = kind === 'commuter' ? JEANS : DARKPANTS, P = new Part(false, 65);
  const look: Look = { skin: SKIN, top: brand, legs: dark, shoes: SHOE, helmet: kind === 'tapao' ? mat(0xeeeeee, 0.35) : kind === 'makan' ? mat(0x20262a, 0.25) : OFFWHITE, sleeve: kind === 'commuter' ? brand : mat(0x202326, 0.85) };
  const hy = e ? 0.9 : 0.87, hz = e ? -0.24 : -0.2, ch: P3 = [0, hy + 0.41, hz + 0.15];
  person(P, look, [0, hy, hz], ch, [0, hy + 0.7, hz + 0.23], [1, -1].map((s): [P3, P3] => [[s * 0.31, hy + 0.2, hz + 0.33], [s * 0.31, bar[1] + 0.025, bar[2] - 0.05]]), [1, -1].map((s): [P3, P3] => (e ? [[s * 0.14, 0.68 - s * 0.05, 0.16], [s * 0.13, 0.27 - s * 0.05, 0.02 + s * 0.05]] : [[s * 0.2, 0.75, 0.2], [s * 0.17, 0.38, 0.0]])), hi);
  model.add(P);
  if (kind !== 'commuter') {
    const K = new Part(false, 40), cell: CellName = kind, z0 = -0.92, z1 = z0 + 0.46, y0 = e ? 0.73 : 0.86, y1 = y0 + 0.47, c = kind === 'makan' ? mat(0x9ad61a, 0.6) : mat(0xe34a28, 0.6), art = mat(0xffffff, 0.55);
    K.box(-0.235, 0.235, y0, y1, z0, z1, hi ? 0.022 : 0, c); for (const s of [1, -1] as const) sideFace(K, s * 0.238, y0 + 0.03, y1 - 0.03, z0 + 0.025, z1 - 0.025, s, art, a.r[cell]); face(K, [0, (y0 + y1) / 2, z0 - 0.003], 0.41, 0.41, -1, art, a.r[cell]);
    if (hi) { K.box(-0.238, 0.238, y1 - 0.075, y1 - 0.066, z0 - 0.004, z1 + 0.004, 0, mat(0x222222, 0.8)); K.box(-0.15, 0.15, y0 - 0.04, y0, z0 + 0.04, z1 - 0.04, 0, M.trim); face(K, [0, y0 + 0.045, z0 - 0.006], 0.4, 0.022, -1, mat(0xf0f0ee, 0.15, 0.5)); }
    model.add(K);
  }
  return model.build();
}

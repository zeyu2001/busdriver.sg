// Upright vehicles: panel van, lorry with workers in the back, box truck, cement mixer and the two buses.
import { clamp, lerp } from '../../core/shared';
import type { Atlas } from './atlas';
import { discFace, face, person, plate, sideFace, wheel } from './bits';
import type { Look } from './bits';
import { carShade, pq } from './cars';
import type * as THREE from 'three';
import { ID, M, Model, Part, colZ, hem, line, mat, patch, shell, skin } from './mesh';
import type { Col, Lev, Mat, P3, Shell } from './mesh';

const ARC = (hi: boolean) => (hi ? [1, 0.98, 0.9, 0.74, 0.5, 0.18, -0.18, -0.5, -0.74, -0.9, -0.98, -1] : [1, 0.82, 0, -0.82, -1]);
const FR = (hi: boolean): Col[] => (hi ? [['F', 0], ['F', 0.35], ['F', 0.7], ['F', 1], ['C', 0.4], ['C', 0.75], ['C', 1]] : [['F', 0], ['F', 1], ['C', 1]]);
const RR = (hi: boolean): Col[] => (hi ? [['Q', 1], ['Q', 0.6], ['Q', 0.3], ['R', 1], ['R', 0.6], ['R', 0]] : [['Q', 1], ['R', 1], ['R', 0]]);
const tex = (id = 0, r = 0.4): Mat => mat(0xffffff, r, 0, id);
const L = (y: number, hw: number, zf: number, zr: number, t = 0, o: Partial<Lev> = {}): Lev => ({ y, hw, zf, zr, t, rx: 0.16, rz: 0.16, rrx: 0.08, rrz: 0.08, bow: 0.07, rbow: 0.02, ...o });

export function buildVan(a: Atlas, hi: boolean): THREE.BufferGeometry {
  const model = new Model(carShade), F = 2.35, W = 0.85, R = 0.32, zA = 1.37, zB = -1.2, Ra = 0.38, r2 = { rx: 0.26, rz: 0.24, bow: 0.12 };
  const levs = [L(0.2, W - 0.05, F - 0.09, -F + 0.08, 0, r2), L(0.3, W - 0.008, F - 0.015, -F + 0.02, 0, r2), L(0.54, W, F, -F, 0, r2), L(0.76, W, F - 0.035, -F + 0.005, 0, r2), L(0.98, W - 0.002, F - 0.1, -F + 0.012, 0, r2), L(1.07, W - 0.008, F - 0.17, -F + 0.02, 0.05, r2),
    L(1.42, W - 0.035, F - 0.4, -F + 0.045, 0.5, r2), L(1.75, W - 0.075, F - 0.645, -F + 0.08, 0.94, r2), L(1.82, W - 0.09, F - 0.71, -F + 0.09, 1, r2), L(1.92, W - 0.17, F - 0.88, -F + 0.17, 1, r2), L(1.965, W * 0.5, F - 1.02, -F + 0.28, 1, { rx: 0.1, rz: 0.1, bow: 0.05 }), L(1.98, 0, F - 1.08, -F + 0.32, 1, { rx: 0, rz: 0, rrx: 0, rrz: 0, bow: 0, rbow: 0 })];
  const keep = hi ? levs : levs.filter((_, i) => [0, 2, 5, 7, 9, 11].includes(i)), slide = (z: number) => 0.42 + (z - 0.42) * 0.62;
  const cols: Col[] = [...FR(hi), ...ARC(hi).map((d): Col => ['S', zA + d * Ra, slide(zA + d * Ra)]), ['S', 0.5, 0.47], ['S', 0.42, 0.42], ...(hi ? [['S', -0.2], ['S', -0.6]] as Col[] : []), ...ARC(hi).map((d): Col => ['S', zB + d * Ra]), ...RR(hi)];
  const s = shell(cols, keep, { arches: [{ z: zA, r: Ra, top: 0.7, sill: 0.2 }, { z: zB, r: Ra, top: 0.7, sill: 0.21 }], lip: 0.008 }), P = new Part(true, 34);
  const g0 = hi ? 5 : 2, g1 = hi ? 7 : 3, nF = FR(hi).length, last = cols.length - 1;
  skin(P, s, (c, l, z) => {
    if (l === 0) return M.trim; if (l < g0 || l >= g1) return hi && l === g1 && c < nF - 3 ? M.gloss : M.paint;
    if (c < (hi ? 4 : 1)) return M.glass; if (c < nF) return hi && c === 4 ? M.gloss : M.paint;
    if (z > 0.49 && z < 1.72) return M.glass; if (z > 0.42 && z < 0.5) return M.gloss; return c > last - (hi ? 3 : 1) ? M.glass : M.paint;
  });
  hem(P, s, 0.3, M.dark); model.add(P);
  const D = new Part(true, 34); vanFront(D, s, a, hi, [0.6, 0.83], [0.24, 0.4]);
  pq(D, s, -1, 0.9, 1.9, () => [0.72, 1.12], tex(ID.tail, 0.15), { off: 0.009, r: a.r.tailB });
  plate(D, F - 0.005, 0.47, 1, hi); plate(D, -F - 0.012, 0.62, -1, hi);
  for (const d of [1, -1] as const) patch(D, s, colZ(s, 0.22), colZ(s, -0.86), () => [0.86, 1.2], { ...M.paint, id: ID.variant }, { r: [a.r.van[0], a.r.van[1], a.r.van[2], a.r.van[1] + 87 / 1024], side: d });
  if (hi) {
    const gap = (p: [number, number][]) => line(D, s, p, 0.01, M.gap, 0.004); gap([[0.94, 0.3], [0.94, 0.62]]); gap([[0.44, 0.28], [0.44, 1.05]]); gap([[-0.78, 0.76], [-0.78, 1.8]]); gap([[0.4, 1.4], [0.4, 1.82]]);
    gap([[0.9, 0.29], [0.6, 0.29], [0.2, 0.29], [-0.2, 0.29], [-0.76, 0.29]]); gap([[0.38, 1.0], [-0.4, 1.0], [-1.2, 1.0], [-2.1, 1.0]]);
    patch(D, s, last - 0.03, last, () => [0.34, 1.86], M.gap); pq(D, s, -1, 0, 0.9, () => [0.42, 0.52], M.trim, { off: 0.02 });
    for (const z of [0.56, 0.3]) D.box(0.84, 0.868, 0.9, 0.925, z - 0.07, z + 0.07, 0.008, M.trim); bigMirror(model, 0.83, 1.12, 1.6, 0.17);
  }
  D.sym = false; D.box(-0.55, 0.55, 0.17, 0.75, -2.1, 2.05, 0, M.dark, [, , null]); model.add(D); four(model, a, hi, W, R, 0.195, [[zA, true], [zB, false]], 'cap'); return model.build();
}
/** Bumper, grille and lamps for flat faces. */
function vanFront(D: Part, s: Shell, a: Atlas, hi: boolean, lamp: [number, number], grille: [number, number]) {
  pq(D, s, 1, 0.68, 1.85, (u) => [lamp[0] + u * 0.02, lamp[1] + u * 0.03], tex(ID.head, 0.12), { off: 0.01, r: a.r.headB }); pq(D, s, 1, 0, 0.66, () => [lamp[0] + 0.05, lamp[1] - 0.03], tex(0, 0.5), { off: 0.008, r: a.r.bars });
  pq(D, s, 1, 0, 0.8, () => grille, tex(0, 0.8), { off: 0.008, r: a.r.mesh });
  if (hi) { pq(D, s, 1, 0, 1, () => [lamp[1] + 0.045, lamp[1] + 0.054], M.gap, { off: 0.004 }); const g = s.levs.findIndex((l) => (l.t ?? 0) > 0), y = s.levs[g].y as number; for (const [d, q0, q1] of [[1, 0.02, 0.75], [-1, 0.15, 0.9]] as const) pq(D, s, 1, q0, q1, (u) => { const k = y + 0.03 + (d > 0 ? u : 1 - u) * 0.04; return [k, k + 0.016]; }, M.gloss, { off: 0.014, side: d }); pq(D, s, 1, 0.66, 0.76, () => [y + 0.09, y + 0.14], mat(0xb9bdbf, 0.5), { off: 0.005, side: -1 }); }
}
function bigMirror(model: Model, x: number, y: number, z: number, h: number) { const V = new Part(true, 70); V.tube([[x - 0.05, y, z - 0.05], [x + 0.13, y + 0.02, z]], 0.013, 5, M.trim); V.box(x + 0.06, x + 0.2, y - 0.03, y + h * 1.7, z - 0.03, z + 0.04, 0.025, M.trim, [, , , , , mat(0xdfe6ea, 0.04, 1)]); model.add(V); }
function four(model: Model, a: Atlas, hi: boolean, hw: number, R: number, w: number, axles: [number, boolean][], style: 'truck' | 'cap', dual = false) {
  for (const [z, steer] of axles) for (const s of [1, -1] as const) { const ww = dual && !steer ? w * 2.1 : w; wheel(model, s * (hw - ww / 2 - 0.02), z, R, ww, s, { hi, steer, style: style === 'cap' ? 'ten' : 'truck', hub: a.r.hub, dual: dual && !steer, colour: style === 'cap' ? M.steel : undefined }); }
}

interface CabOpt { F: number; len: number; W: number; y0: number; belt: number; top: number; R: number; axle: number; plate: number; m?: Mat }
/** Cab-over truck front, from the bumper to the back wall. */
function cab(model: Model, D: Part, a: Atlas, hi: boolean, o: CabOpt) {
  const { F, W, y0, belt, top } = o, B = F - o.len, h = top - belt, Ra = o.R + 0.1, b2 = y0 + (belt - y0) * 0.36, P = new Part(true, 34), paint = o.m ?? M.paint;
  const levs = [L(y0, W - 0.03, F - 0.05, B), L(y0 + 0.07, W, F, B), L(b2, W, F, B), L(b2 + 0.03, W - 0.012, F - 0.05, B), L(belt - 0.06, W - 0.014, F - 0.09, B), L(belt, W - 0.018, F - 0.11, B, 0.04), L(belt + h * 0.38, W - 0.035, F - 0.17, B, 0.5), L(top - h * 0.24, W - 0.055, F - 0.25, B, 0.95), L(top - h * 0.17, W - 0.065, F - 0.28, B, 1), L(top - h * 0.05, W - 0.12, F - 0.38, B + 0.05, 1), L(top, W * 0.55, F - 0.52, B + 0.1, 1), L(top + 0.01, 0, F - 0.56, B + 0.12, 1, { rx: 0, rz: 0, rrx: 0, rrz: 0, bow: 0, rbow: 0 })];
  const keep = hi ? levs : levs.filter((_, i) => [0, 2, 5, 7, 9, 11].includes(i)), zw = F - 0.42, ze = B + 0.18, cl = (z: number) => clamp(z, B + 0.1, F - 0.3);
  const side: Col[] = [...ARC(hi).map((d) => cl(o.axle + d * Ra)), ze].filter((z, i, q) => i === 0 || z < q[i - 1] - 0.01).map((z) => ['S', z, ze + (z - ze) * 0.84]);
  const s = shell([...FR(hi), ...side, ...RR(hi)], keep, { arches: [{ z: o.axle, r: Ra, top: o.R * 2 + 0.1, sill: y0 }], lip: 0.012 }), g0 = hi ? 5 : 2, g1 = hi ? 7 : 3, nF = FR(hi).length;
  skin(P, s, (c, l, z) => (l < (hi ? 2 : 1) ? M.trim : l < g0 || l >= g1 ? (hi && l === g1 && c < 4 ? M.gloss : paint) : c < (hi ? 4 : 1) ? M.glass : c < nF - 1 ? paint : z > ze && z < zw + 0.1 ? M.glass : paint)); hem(P, s, 0.3, M.dark); model.add(P);
  const ly = (y0 + b2) / 2, lh = Math.min(0.1, (b2 - y0) / 2 - 0.02); pq(D, s, 1, 0.66, 1.4, () => [ly - lh, ly + lh], tex(ID.head, 0.12), { off: 0.012, r: a.r.headB }); pq(D, s, 1, 0, 0.72, () => [b2 + 0.09, b2 + 0.09 + (belt - b2) * 0.42], tex(0, 0.5), { off: 0.01, r: a.r.bars });
  plate(D, F + 0.012, o.plate, 1, hi);
  if (hi) {
    line(D, s, [[ze + 0.02, y0 + 0.16], [ze + 0.02, belt - 0.02]], 0.012, M.gap); line(D, s, [[zw + 0.05, o.R * 2 + 0.16], [zw + 0.05, belt - 0.02]], 0.012, M.gap); D.box(W - 0.02, W + 0.012, belt - 0.16, belt - 0.13, ze + 0.07, ze + 0.22, 0.008, M.trim);
    const w = s.levs[5].y as number; for (const [d, q0, q1] of [[1, 0.02, 0.75], [-1, 0.15, 0.9]] as const) pq(D, s, 1, q0, q1, (u) => { const k = w + 0.03 + (d > 0 ? u : 1 - u) * 0.05; return [k, k + 0.018]; }, M.gloss, { off: 0.014, side: d }); pq(D, s, 1, 0.66, 0.76, () => [w + 0.1, w + 0.15], mat(0xb9bdbf, 0.5), { off: 0.005, side: -1 });
    bigMirror(model, W - 0.02, belt + 0.08, F - 0.32, 0.22); D.tube([[W - 0.14, y0 - 0.02, F - 0.62], [W - 0.02, y0 + 0.02, F - 0.62]], 0.03, 5, M.trim);
    pq(D, s, 1, 1.45, 1.75, () => [ly - 0.05, ly + 0.05], mat(0xe08a2a, 0.2, 0, ID.left), { off: 0.012 });
  }
  D.sym = false; D.box(-W + 0.35, W - 0.35, y0 + 0.02, belt - 0.2, B + 0.05, F - 0.15, 0, M.dark, [, , null]); D.sym = true; return s;
}
/** Chassis rails, tank, mudguards and the lamp bar at the tail. */
function chassis(D: Part, a: Atlas, hi: boolean, z0: number, zr: number, y: number, hw: number, axles: number[], R: number, plateY: number) {
  D.box(0.3, 0.42, y - 0.24, y - 0.02, zr + 0.12, z0, 0, M.trim); D.box(hw * 0.42, hw - 0.04, y - 0.3, y - 0.18, zr + 0.02, zr + 0.1, 0, M.trim);
  face(D, [hw - 0.17, y - 0.24, zr + 0.012], 0.24, 0.13, -1, tex(ID.tail, 0.2), [a.r.tailC[0], a.r.tailC[1], a.r.tailC[2], a.r.tailC[3]]);
  if (hi) { D.box(hw - 0.36, hw - 0.04, y - 0.5, y - 0.12, z0 - 0.75, z0 - 0.15, 0.04, M.steel); D.tube([[hw * 0.98, y - 0.42, axles[0] + R + 0.2], [hw * 0.98, y - 0.42, z0 - 0.85]], 0.022, 5, mat(0xd9a520, 0.6)); D.box(hw * 0.4, hw - 0.02, y - 0.46, y - 0.12, axles[axles.length - 1] - R - 0.12, axles[axles.length - 1] - R - 0.1, 0, M.rubber); }
  D.sym = false; D.box(-0.3, 0.3, y - 0.2, y - 0.1, zr + 0.3, z0, 0, M.dark); plate(D, zr - 0.01, plateY, -1, hi, { two: true, x: -hw * 0.42 }); if (hi) { discFace(D, [hw * 0.42, plateY + 0.02, zr - 0.012], 0.095, -1, tex(0, 0.5), 14, a.r.disc); face(D, [0, y - 0.24, zr + 0.015], hw * 0.8, 0.085, -1, tex(0, 0.4), a.r.stripes); face(D, [0, y - 0.24, zr + 0.02], hw * 0.8 + 0.02, 0.11, -1, M.trim); } D.sym = true;
}

const SKIN = [0x6b4028, 0x7d4c30, 0x57321f, 0x8a5636].map((c) => mat(c, 0.7)), JEANS = mat(0x2c3546, 0.9), KHAKI = mat(0x4a453a, 0.9), BOOT = mat(0x2a1f17, 0.8);
export function buildLorry(a: Atlas, hi: boolean): THREE.BufferGeometry {
  const model = new Model(carShade), F = 2.95, W = 0.98, R = 0.38, D = new Part(true, 34), yd = 0.96, z0 = 1.18, z1 = -2.9, cloth: Mat = { ...M.paint2, r: 0.85 }, wood = mat(0x7d6748, 0.9);
  cab(model, D, a, hi, { F, len: 1.68, W: 0.94, y0: 0.36, belt: 1.24, top: 2.13, R, axle: 1.93, plate: 0.45 }); chassis(D, a, hi, 1.3, z1, yd - 0.08, W, [-1.35], R, 0.62);
  // deck with drop sides, canopy frame and tarpaulin
  D.sym = false; D.box(-W, W, yd - 0.09, yd, z1, z0, 0, M.steel, [, , wood]); D.box(-W, W, yd, yd + 0.4, z0 - 0.04, z0, 0, M.paint); D.box(-W, W, yd - 0.02, yd + 0.36, z1, z1 + 0.035, 0, M.paint); D.sym = true;
  D.box(W - 0.035, W, yd - 0.02, yd + 0.36, z1 + 0.04, z0 - 0.04, hi ? 0.01 : 0, M.paint); const posts = hi ? [z1 + 0.05, z1 + 1.4, z0 - 1.33, z0 - 0.03] : [z1 + 0.05, z0 - 0.03], ye = 2.48;
  for (const z of posts) D.tube([[W - 0.03, yd + 0.05, z], [W - 0.03, ye - 0.12, z]], 0.02, hi ? 6 : 3, M.steel); if (hi) { for (const y of [yd + 0.6, yd + 0.85]) D.tube([[W - 0.03, y, z1 + 0.05], [W - 0.03, y, z0 - 0.03]], 0.014, 5, M.steel); for (let i = 0; i < 7; i++) { const z = lerp(z1 + 0.3, z0 - 0.4, i / 6); D.box(W + 0.001, W + 0.012, yd + 0.01, yd + 0.33, z - 0.014, z + 0.014, 0, M.gap); } }
  const nx = hi ? 5 : 2, nz = hi ? 6 : 1, top = (i: number, j: number): P3 => { const u = i / nx, z = lerp(z0 + 0.05, z1 - 0.08, j / nz); return [W * (1 - u) + 0.03 * (u === 0 ? 1 : 0), i === 0 ? ye - 0.13 : ye + 0.24 * Math.sin(((u - 1 / nx) / (1 - 1 / nx)) * Math.PI / 2) - (j % 2 && hi ? 0.02 : 0), z]; };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { D.quad(top(i, j), top(i, j + 1), top(i + 1, j + 1), top(i + 1, j), cloth); if (hi) D.quad(top(i + 1, j), top(i + 1, j + 1), top(i, j + 1), top(i, j), { ...cloth, c: 0xe8e8e8 }); }
  D.sym = false;
  if (hi) { sideFace(D, 0.945, 0.88, 1.05, 1.4, 1.71, 1, M.paint, a.r.weights); sideFace(D, -0.945, 0.88, 1.05, 1.4, 1.71, -1, M.paint, a.r.weights); D.sym = true; D.box(W - 0.33, W - 0.05, yd + 0.3, yd + 0.34, z1 + 0.15, z0 - 0.15, 0, wood); D.sym = false; }
  model.add(D);
  // workers on the side benches, facing each other
  const tops = [0xd8e03a, 0xe8742a, 0x2f5f9e, 0xd8e03a, 0x8a2f35, 0xe8742a], crew = new Part(false, 65);
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1, z = 0.72 - Math.floor(i / 2) * 1.05 - (i % 2) * 0.35, x = s * (W - 0.24), k = (v: number) => x - s * v, y = yd + (hi ? 0.42 : 0.4), lean = [0.1, 0.02, 0.16, 0, 0.06, 0.12][i], sk = SKIN[i % 4], look: Look = { skin: sk, top: mat(tops[i], 0.85), legs: i % 3 ? JEANS : KHAKI, shoes: BOOT, sleeve: i % 2 ? undefined : sk };
    const h: P3 = [k(lean + 0.04), y + 0.73, z + (i % 3 - 1) * 0.03]; person(crew, look, [x, y, z], [k(lean * 0.7), y + 0.42, z], h, [[[k(0.12), y + 0.2, z + s * 0.24], [k(0.36), y + 0.12, z + s * 0.12]], [[k(0.12), y + 0.2, z - s * 0.24], [k(0.36), y + 0.12, z - s * 0.12]]], [[[k(0.42), y + 0.03, z + s * 0.1], [k(0.4), yd + 0.05, z + s * 0.11]], [[k(0.42), y + 0.03, z - s * 0.1], [k(0.44), yd + 0.05, z - s * 0.12]]].slice(0, hi ? 2 : 0) as [P3, P3][], hi, -s * Math.PI / 2);
    if (hi && i % 3 === 0) crew.ball([h[0], h[1] + 0.05, h[2]], [0.125, 0.1, 0.13], 9, 6, (v) => (v > 0.5 ? mat(0xf2d21f, 0.4) : null)); if (hi && i % 3 === 1) crew.ball([h[0], h[1] + 0.03, h[2]], [0.105, 0.105, 0.115], 8, 6, (v) => (v > 0.5 ? mat(0xcdb48a, 0.9) : null));
  }
  model.add(crew); four(model, a, hi, W, R, 0.2, [[1.93, true], [-1.35, false]], 'truck', true); return model.build();
}
export function buildTruck(a: Atlas, hi: boolean): THREE.BufferGeometry {
  const model = new Model(carShade), F = 3.7, W = 1.1, R = 0.41, D = new Part(true, 34), y = 0.98, z0 = 1.86, z1 = -3.68;
  cab(model, D, a, hi, { F, len: 1.72, W: 1.02, y0: 0.38, belt: 1.32, top: 2.28, R, axle: 2.62, plate: 0.48 }); chassis(D, a, hi, 1.95, z1, y - 0.04, W, [-1.95], R, 0.6);
  D.sym = false; D.box(-W, W, y, 3.2, z1, z0, hi ? 0.03 : 0, M.paint2, [, , , mat(0x55585b, 0.8)]); const [u0, v0, u1] = a.r.truck, r: [number, number, number, number] = [u0, v0, u1, v0 + 167 / 1024], art: Mat = { ...M.paint2, id: ID.variant };
  for (const s of [1, -1] as const) { sideFace(D, s * (W + 0.006), y + 0.24, y + 0.24 + 1.82, z1 + 0.33, z0 - 0.33, s, art, r); if (hi) for (const yy of [y + 0.02, 3.13]) D.box(s * W - 0.012, s * W + 0.012, yy, yy + 0.06, z1 + 0.02, z0 - 0.02, 0, M.steel); }
  if (hi) {
    for (const x of [-0.004, -W + 0.05, W - 0.06]) face(D, [x + 0.005, y + 1.1, z1 - 0.004], 0.012, 2.1, -1, M.trim); D.sym = true; D.tube([[0.18, y + 0.08, z1 - 0.03], [0.18, 3.1, z1 - 0.03]], 0.014, 5, M.steel); D.box(0.12, 0.42, y + 0.55, y + 0.59, z1 - 0.04, z1, 0, M.steel); for (const yy of [1.35, 2.1, 2.85]) D.box(W - 0.14, W + 0.01, yy, yy + 0.05, z1 - 0.015, z1, 0, M.steel); D.sym = false;
    D.box(-0.7, 0.7, 2.42, 2.98, z0, z0 + 0.42, 0.05, mat(0xe3e4e2, 0.5), [, , , , tex(0, 0.8)]); face(D, [0, 2.7, z0 + 0.425], 1.2, 0.42, 1, tex(0, 0.8), a.r.louvre); face(D, [0, y - 0.3, z1 + 0.012], 1.7, 0.1, -1, tex(0, 0.4), a.r.stripes);
    sideFace(D, 1.025, 0.95, 1.13, 2.05, 2.38, 1, M.paint, a.r.weights); sideFace(D, -1.025, 0.95, 1.13, 2.05, 2.38, -1, M.paint, a.r.weights);
  }
  model.add(D); four(model, a, hi, W, R, 0.22, [[2.62, true], [-1.95, false]], 'truck', true); return model.build();
}
export function buildCement(a: Atlas, hi: boolean): THREE.BufferGeometry {
  const model = new Model(carShade), F = 4.3, W = 1.24, R = 0.51, D = new Part(true, 34), y = 1.2, z1 = -4.0;
  cab(model, D, a, hi, { F, len: 1.95, W: 1.22, y0: 0.42, belt: 1.72, top: 2.92, R, axle: 2.95, plate: 0.55 }); chassis(D, a, hi, 2.4, z1, y - 0.05, W, [-1.5, -2.85], R, 0.75);
  D.box(0.28, 0.46, y - 0.05, y + 0.12, z1 + 0.2, 2.3, 0, M.trim); D.box(W - 0.6, W - 0.02, 1.1, 1.14, -3.55, -0.85, 0, M.trim); D.tube([[0.5, y, 1.55], [0.3, 2.1, 1.75]], 0.06, 5, M.paint2); D.tube([[0.55, y, -2.9], [0.42, 2.5, -2.75]], 0.07, 5, M.paint2); D.sym = false;
  D.box(-0.6, 0.6, y, 1.75, 1.25, 1.75, 0.03, M.paint2); D.tube([[-0.9, 1.5, 2.1], [0.9, 1.5, 2.1]], [0.26, 0.26], hi ? 12 : 6, mat(0xd8dadb, 0.4)); // drum motor housing, water tank
  // hopper and chute at the tail, ladder on the right
  const hop: P3[] = [[-0.55, 3.55, -3.3], [0.55, 3.55, -3.3], [0.55, 3.55, -4.0], [-0.55, 3.55, -4.0]], neck: P3[] = [[-0.25, 2.95, -3.35], [0.25, 2.95, -3.35], [0.25, 2.95, -3.75], [-0.25, 2.95, -3.75]]; for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; D.quad(neck[i], neck[n], hop[n], hop[i], M.paint2); D.quad(neck[n], neck[i], hop[i], hop[n], M.trim); }
  D.tube([[0, 3.0, -3.52], [0, 2.5, -3.6], [0, 2.3, -3.72], [0.02, 1.95, -3.98], [0.05, 1.55, -4.24]], [0.32, 0.2, 0.2, 0.17, 0.15], hi ? 8 : 4, M.steel); for (const x of [0.45, -0.45]) D.tube([[x, y, -3.55], [x * 0.9, 3.0, -3.45]], 0.035, 4, M.paint2); if (hi) { for (const x of [-0.62, -0.95]) D.tube([[x, 1.15, -3.7], [x, 3.3, -3.55]], 0.018, 5, M.steel); for (let i = 0; i < 7; i++) D.tube([[-0.62, 1.4 + i * 0.29, -3.68 + i * 0.02], [-0.95, 1.4 + i * 0.29, -3.68 + i * 0.02]], 0.014, 4, M.steel); }
  model.add(D);
  // spiral bands: each ring is turned a little further than the one before
  const drum = new Part(false, 40), seg = hi ? 24 : 9, prof: [number, number][] = hi ? [[0.001, 2.12], [0.45, 2.1], [0.62, 1.9], [1.0, 1.15], [1.13, 0.6], [1.15, 0.1], [1.05, -0.6], [0.84, -1.4], [0.6, -2.2], [0.56, -2.45], [0.42, -2.46], [0.36, -2.2], [0.001, -2.2]] : [[0.001, 2.1], [0.6, 1.9], [1.15, 0.5], [1.05, -0.6], [0.56, -2.45], [0.001, -2.3]];
  const o: P3 = [0, 2.5, -0.55], ct = Math.cos(0.2), st = Math.sin(0.2), at = (i: number, k: number): P3 => { const q = ((i + k * 0.9) / seg) * Math.PI * 2, yy = Math.cos(q) * prof[k][0], z = prof[k][1] * 0.98; return [Math.sin(q) * prof[k][0], o[1] + yy * ct - z * st, o[2] + z * ct + yy * st]; };
  for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < seg; i++) drum.quad(at(i, k + 1), at(i + 1, k + 1), at(i + 1, k), at(i, k), k > (hi ? 1 : 0) && i % (hi ? 12 : 9) < (hi ? 4 : 3) ? M.paint2 : mat(0xe9e7e0, 0.45));
  model.add(drum, [...o, 3]); four(model, a, hi, W, R, 0.29, [[2.95, true], [-1.5, false], [-2.85, false]], 'truck', true); return model.build();
}

export function buildBus(a: Atlas, hi: boolean, decks: 1 | 2): THREE.BufferGeometry {
  const model = new Model((p, n) => clamp(0.5 + p[1] * 0.9, 0, 1) * (n[1] < -0.35 ? 0.5 : 1)), F = 6, W = 1.25, R = 0.48, Ra = 0.57, zA = 3.3, zB = -2.6, two = decks === 2, H = two ? 4.4 : 3.05, r2 = { rx: 0.3, rz: 0.2, rrx: 0.14, rrz: 0.12, bow: 0.12, rbow: 0.03 };
  // [y, half width inset, front inset, what sits above this level on the side / on the front]
  const rows: [number, number, number, string, string][] = [[0.3, 0.04, 0.06, 'k', 'k'], [0.42, 0, 0, 's', 's'], [0.86, 0, 0, 'p', 'p'], [1.0, 0, 0.005, 'p', 'g'], [1.24, 0.002, 0.012, 'g', 'g'], [2.18, 0.012, 0.06, 'k', 'd']];
  if (two) rows.push([2.42, 0.016, 0.08, 'p', 'p'], [2.76, 0.02, 0.1, 'g', 'g'], [3.72, 0.045, 0.2, 'k', 'k'], [3.84, 0.05, 0.22, 'p', 'p']); else rows.push([2.52, 0.016, 0.08, 'p', 'p'], [2.72, 0.02, 0.1, 'p', 'p']);
  rows.push([H - 0.14, 0.09, two ? 0.27 : 0.15, 'p', 'p'], [H - 0.03, 0.26, two ? 0.42 : 0.3, 'p', 'p']); if (!hi) for (const i of [rows.length - 1, 3, 1]) rows.splice(i, 1); const levs = [...rows.map(([y, w, f]) => L(y, W - w, F - f, -F + f * 0.35, 0, r2)), L(H, 0, F - 0.6, -F + 0.4, 0, { rx: 0, rz: 0, rrx: 0, rrz: 0, bow: 0, rbow: 0 })];
  const win = hi ? [4.9, 3.88, 2.72, 2.66, 1.4, 1.34, 0.1, 0.04, -1.2, -1.26, -2.02, -3.18, -3.24, -4.3, -4.36, -5.4] : [4.9, -5.4];
  const cols: Col[] = [...FR(hi), ...[...new Set([...win, ...ARC(hi).map((d) => zA + d * Ra), ...ARC(hi).map((d) => zB + d * Ra), -3.7])].sort((x, y) => y - x).filter((z, i, q) => i === 0 || q[i - 1] - z > 0.025).map((z): Col => ['S', z]), ...RR(hi)];
  const s = shell(cols, levs, { arches: [{ z: zA, r: Ra, top: 1.06, sill: 0.3 }, { z: zB, r: Ra, top: 1.06, sill: 0.3 }], lip: 0.01 }), P = new Part(true, 30), nF = FR(hi).length, post = (z: number) => hi && [2.69, 1.37, 0.07, -1.23, -3.21, -4.33].some((q) => Math.abs(z - q) < 0.035);
  skin(P, s, (c, l, z) => {
    const row = rows[l]; if (!row) return M.paint; const front = c < nF - 2, t = front ? row[4] : row[3], rear = c >= cols.length - RR(hi).length + 1, swoosh = z < -3.7;
    if (t === 'g') return rear ? (row[0] === 1.24 || row[0] > 2.7 ? M.busGlass : M.paint2) : !front && (z > 5.35 || z < -5.4) ? M.gloss : post(z) ? M.gloss : M.busGlass; if (t === 'k') return rear ? M.paint2 : l === 0 ? M.trim : M.gloss; if (t === 'd') return M.gloss; return t === 's' || swoosh ? M.paint2 : M.paint;
  });
  hem(P, s, 0.3, M.dark); model.add(P); const D = new Part(true, 30), [u0, v0, u1] = a.r.blinds, led = mat(0xffffff, 0.3, 0, ID.led), blind: [number, number, number, number] = [u0, v0, u1, v0 + 35 / 1024];
  pq(D, s, 1, 0.74, 1.5, () => [0.56, 0.78], tex(ID.head, 0.12), { off: 0.012, r: a.r.headA }); pq(D, s, -1, 0.8, 1, () => [0.62, 1.12], tex(ID.tail, 0.2), { off: 0.012, r: a.r.tailC });
  D.sym = false; face(D, [0, two ? 2.31 : 2.35, F - 0.055], 1.72, 0.27, 1, led, blind); plate(D, F + 0.012, 0.52, 1, hi); plate(D, -F - 0.012, 0.5, -1, hi);
  // two doors on the kerb side
  for (const [z, w] of [[4.55, 1.25], [-0.35, 1.35]] as const) { const p = (z0: number, z1: number, y0: number, y1: number, m: Mat, off: number) => patch(D, s, colZ(s, z0), colZ(s, z1), () => [y0, y1], m, { off, side: 1 }); p(z + w / 2, z - w / 2, 0.34, 2.28, M.gloss, 0.01); for (const q of [0.25, -0.25]) p(z + w * q + w * 0.22, z + w * q - w * 0.22, 0.48, 2.18, M.busGlass, 0.02); }
  if (hi) {
    for (const d of [1, -1] as const) { patch(D, s, colZ(s, -4.0), colZ(s, -5.3), () => [0.93, 1.19], M.paint2, { off: 0.012, r: a.r.side, side: d }); if (two) patch(D, s, colZ(s, 2.4), colZ(s, 0.6), () => [2.44, 2.74], M.paint, { off: 0.01, r: a.r.side, side: d }); }
    sideFace(D, W, 1.92, 2.12, 3.0, 2.0, 1, led, blind); face(D, [0, 0.8, -F - 0.008], 1.5, 0.42, -1, tex(0, 0.8), a.r.louvre); face(D, [0.0, two ? 2.55 : 2.62, -F + 0.02], 0.62, 0.2, -1, led, [u0, v0, u0 + 76 / 1024, v0 + 35 / 1024]);
    D.sym = true; for (const z of [2.0, 0.3, -1.6]) D.box(W - 0.002, W + 0.008, 0.52, 0.56, z - 0.05, z + 0.05, 0, mat(0xd9862c, 0.3)); D.sym = false; if (!two) D.box(-0.85, 0.85, H - 0.03, H + 0.12, -3.6, -0.6, 0.06, M.white);
    for (const d of [1, -1]) { D.tube([[d * 1.05, 2.4, F - 0.3], [d * 1.25, 2.42, F + 0.12], [d * 1.27, 2.2, F + 0.2]], 0.02, 5, M.trim); D.box(d * 1.27 - 0.1, d * 1.27 + 0.1, 1.86, 2.22, F + 0.14, F + 0.24, 0.03, M.trim, [, , , , , mat(0xdfe6ea, 0.04, 1)]); }
    for (const d of [1, -1] as const) pq(D, s, 1, 0.06, 0.95, (u) => { const k = 1.03 + (d > 0 ? 1 - u : u) * 0.07; return [k, k + 0.022]; }, M.trim, { off: 0.016, side: d });
  }
  D.box(-0.85, 0.85, 0.28, 0.95, -5.7, 5.6, 0, M.dark, [, , null]); model.add(D); four(model, a, hi, W, R, 0.28, [[zA, true], [zB, false]], 'truck', true); return model.build();
}

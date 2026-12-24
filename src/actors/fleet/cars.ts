// Everything with a bonnet: sedan, hatch, MPV, SUV, the three taxis and the patrol car. One recipe, different numbers.
import type * as THREE from 'three';
import { clamp, lerp } from '../../core/shared';
import type { Atlas, CellName } from './atlas';
import { discFace, face, plate, wheel } from './bits';
import { ID, M, Model, Part, colZ, crv, hem, line, mat, onShell, patch, shell, skin } from './mesh';
import type { Col, Lev, Mat, P3, Rect, Shell } from './mesh';

export interface CarSpec {
  L: number; W: number; H: number; wb: number; axle: number; R: number; tw: number; sill: number;
  belt: [number, number][];                               // shoulder line [z, y]
  rake: number;                                           // how far the nose leans back
  cowl: number; hdr: number; rhdr: number; rbase: number; // windscreen foot and head, rear screen head and foot (centre line z)
  hwB: number; hwR: number; roofZ: number; notch: boolean; // notch = has a boot lid behind the rear screen
  side: [number, number, string][];                       // side window columns [z at belt, z at roof, tag of the cell behind it]
  doors: [number, number, number];                        // gaps: ahead of the front door, between, behind the rear door
  head: [CellName, number, number, number, number, number, number]; // cell, q0, q1, low y at both ends, high y at both ends
  tail: [CellName, number, number, number, number, number, number];
  grille: [CellName, number, number, number]; intake: [number, number, number];
  plateF: number; plateR: number; clad?: boolean; rails?: boolean; chrome?: boolean; tailTop?: boolean;
  cab: [number, number, number, number];
}

const TONE = { chromeTrim: mat(0xc4c8cb, 0.25, 0.9) };
const F_HI: Col[] = [['F', 0], ['F', 0.24], ['F', 0.48], ['F', 0.74], ['F', 1], ['C', 0.25], ['C', 0.5], ['C', 0.75], ['C', 1]], F_LO: Col[] = [['F', 0], ['F', 1], ['C', 0.5], ['C', 1]];
const flip = (c: Col[]): Col[] => [...c].reverse().map(([k, v]) => [k === 'F' ? 'R' : 'Q', v] as Col);
const ARC_HI = [1, 0.98, 0.89, 0.72, 0.48, 0.17, -0.17, -0.48, -0.72, -0.89, -0.98, -1], ARC_LO = [1, 0.82, 0, -0.82, -1];

/** Column number for q: 0..1 across the front, 1..2 round the corner. end = 1 front, -1 rear. */
export function colQ(s: Shell, q: number, end: 1 | -1): number {
  const n = s.cols.length, v = (i: number) => { const c = s.cols[end > 0 ? i : n - 1 - i]; return c[0] === 'S' ? 9 : c[0] === 'F' || c[0] === 'R' ? c[1] : 1 + c[1]; };
  let i = 0; while (i < n - 2 && v(i + 1) < q) i++;
  const f = i + clamp((q - v(i)) / (v(i + 1) - v(i)), 0, 1); return end > 0 ? f : n - 1 - f;
}
/** Patch given by q (see colQ) instead of columns; u runs outwards from the middle of the car. */
export function pq(part: Part, s: Shell, end: 1 | -1, q0: number, q1: number, y: (u: number) => [number, number], m: Mat, o: { off?: number; r?: Rect; side?: 0 | 1 | -1; n?: number } = {}) {
  const a = colQ(s, q0, end), b = colQ(s, q1, end); if (end > 0) patch(part, s, a, b, y, m, o); else patch(part, s, b, a, (u) => y(1 - u), m, { ...o, r: o.r && [o.r[2], o.r[1], o.r[0], o.r[3]] });
}
/** Darker towards the road and on faces that look down. */
export const carShade = (p: P3, n: P3) => clamp(0.42 + p[1] * 1.15, 0, 1) * (n[1] < -0.35 ? 0.55 : 1);

export function buildCar(sp: CarSpec, a: Atlas, hi: boolean, extra?: (k: { deco: Part; body: Shell; gh: Shell; roof: (z: number) => number; hi: boolean; model: Model }) => void): THREE.BufferGeometry {
  const model = new Model(carShade), F = sp.L / 2, hw = sp.W / 2, sh = crv(sp.belt), s0 = sp.sill, zA = sp.axle, zB = sp.axle - sp.wb, Ra = sp.R + 0.06;
  const front = hi ? F_HI : F_LO, arc = hi ? ARC_HI : ARC_LO;
  // lower body
  const low = crv([[F, s0 + 0.01], [zA + Ra, s0], [zB - Ra, s0 + 0.01], [-F, s0 + 0.07]]), waist = (z: number) => sh(z) - lerp(0.075, 0.17, clamp((F - z) / 0.9, 0, 1)), k = sp.rake, nb = sp.notch ? 1 : 0.4;
  const row = (y: Lev['y'], dw: number, f: number, r: number, t: Partial<Lev> = {}): Lev => ({ y, hw: hw - dw, zf: F - f, zr: r - F, rx: 0.36, rz: 0.4, rrx: 0.3, rrz: 0.3, bow: 0.11, rbow: 0.06, ...t });
  const all: (Lev & { lo?: boolean })[] = [
    { ...row(low, 0.055, 0.15, 0.12), lo: true }, row((z) => low(z) + 0.075, 0.014, 0.035, 0.035), { ...row((z) => low(z) + 0.24, 0.002, 0, 0), lo: true }, row((z) => Math.min(s0 + 0.41, waist(z) - 0.03), 0.017, 0.014, 0.012),
    row((z) => waist(z) - 0.012, 0.001, 0.045 * k, 0.012, { rx: 0.38 }), { ...row(waist, 0.003, 0.055 * k, 0.018, { rx: 0.38 }), lo: true }, { ...row(sh, 0.026, 0.15 * k, 0.05, { rx: 0.4, rz: 0.42 }), lo: true }, row((z) => sh(z) + 0.026, 0.066, 0.22 * k, 0.1 * nb + 0.03, { rx: 0.4, rz: 0.42 }),
    row((z) => sh(z) + 0.052, hw * 0.42, 0.3 * k, 0.17 * nb + 0.03, { rx: 0.2, rz: 0.2, rrx: 0.2, rrz: 0.2, bow: 0.05 }), { ...row((z) => sh(z) + 0.064, hw, 0.32 * k, 0.18 * nb + 0.03, { rx: 0, rz: 0, rrx: 0, rrz: 0, bow: 0, rbow: 0 }), lo: true },
  ];
  const foot = sp.side[0][0] - 0.05, mid = hi ? [0, 0.33, 0.66] : [0], at = (t: number) => lerp(foot, zB + Ra, t);
  const cols: Col[] = [...front, ...arc.map((d): Col => ['S', zA + d * Ra]), ...mid.map((t): Col => ['S', at(t)]), ...arc.map((d): Col => ['S', zB + d * Ra]), ...flip(front)];
  const arch = (z: number) => ({ z, r: Ra, top: sp.R * 2 + 0.05, sill: s0 });
  const body = shell(cols, hi ? all : all.filter((l) => l.lo), { taper: (z) => 1 - 0.035 * clamp((Math.abs(z) - 0.5) / (F - 0.5), 0, 1) ** 2, arches: [arch(zA), arch(zB)], lip: 0.009, step: sp.clad ? 0.026 : 0.016 });
  const nL = body.levs.length, inner = nL - (hi ? 3 : 2), clad = sp.clad ? M.trim : null, shut = sp.rbase + 0.12;
  const P = new Part(true, 34);
  skin(P, body, (_c, l, z, back) => (l >= inner && z < foot && back > shut ? null : l === 0 && (hi || clad) ? M.trim : clad && l <= 2 && hi ? (Math.abs(z - zA) < Ra + 0.01 || Math.abs(z - zB) < Ra + 0.01 ? clad : l === 1 ? clad : M.paint) : M.paint));
  hem(P, body, 0.28, M.dark); model.add(P);
  // glasshouse
  const railY = sp.H - 0.075, roof = (z: number) => sp.H - 0.055 * ((z - sp.roofZ) / 1.1) ** 2, wb = 0.17, gy = (t: number, up = 0) => (z: number) => lerp(sh(z) + 0.012, Math.min(railY, roof(z) - 0.06), t) + up;
  const g = (y: Lev['y'], w: number, t: number, zf: number, zr: number, bow = wb): Lev & { lo?: boolean } => ({ y, hw: w, zf, zr, t, bow, rbow: bow * 0.75 });
  const span = (t: number, bulge = 0): [number, number, number] => [lerp(sp.hwB, sp.hwR, t) + bulge, lerp(sp.cowl, sp.hdr, t), lerp(sp.rbase, sp.rhdr, t)];
  const ring = (t: number, lo: boolean, bulge = 0) => { const [w, f, r] = span(t, bulge); return { ...g(gy(t), w, t, f + bulge, r - bulge), lo }; };
  const gl = [ring(0, true), ring(0.07, false), ring(0.5, false, 0.022), ring(0.93, true, 0.004), ring(1, false),
    { ...g((z) => roof(z) - 0.022, sp.hwR - 0.08, 1, sp.hdr - 0.1, sp.rhdr + 0.09, 0.1), lo: true }, g((z) => roof(z) - 0.004, sp.hwR * 0.5, 1, sp.hdr - 0.2, sp.rhdr + 0.17, 0.05), { ...g(roof, 0, 1, sp.hdr - 0.24, sp.rhdr + 0.2, 0), lo: true }];
  const ghCols: Col[] = [...(hi ? [0, 0.32, 0.64, 0.94] : [0, 0.94]).map((f): Col => ['F', f]), ...sp.side.map(([b, t]): Col => ['S', b, t]), ...(hi ? [0.93, 0.6, 0.3, 0] : [0.93, 0]).map((f): Col => ['R', f])];
  const gh = shell(ghCols, hi ? gl : gl.filter((l) => l.lo)), nF = hi ? 4 : 2, nS = sp.side.length, trimTop = sp.chrome ? TONE.chromeTrim : M.gloss;
  const tag = (c: number) => (c < nF - 1 ? 'w' : c === nF - 1 ? 'A' : c < nF + nS ? sp.side[c - nF][2] : 'r');
  const G = new Part(true, 34);
  skin(G, gh, (c, l) => {
    const t = tag(c), glassRow = hi ? l === 1 || l === 2 : l === 0;
    if (l >= (hi ? 4 : 1)) return M.paint; if (t === 'A' || t === 'C') return M.paint; if (t === 'B') return M.gloss;
    return glassRow ? M.glass : hi && l === 0 && t !== 'w' && t !== 'r' ? trimTop : M.gloss;
  });
  model.add(G);
  // lamps, grille, gaps
  const D = new Part(true, 30), R = a.r, tex = (id: number) => mat(0xffffff, 0.12, 0, id);
  const slope = (y0: number, y1: number, h0: number, h1: number) => (u: number): [number, number] => [lerp(y0, y1, u), lerp(h0, h1, u)];
  const [hc, h0, h1, ...hy] = sp.head, [tc, t0, t1, ...ty] = sp.tail;
  if (hi) { pq(D, body, 1, h0 - 0.03, h1 + 0.03, (u) => { const [l, t] = slope(hy[0], hy[1], hy[2], hy[3])(u); return [l - 0.011, t + 0.011]; }, M.gloss, { off: 0.004 }); }
  pq(D, body, 1, h0, h1, slope(hy[0], hy[1], hy[2], hy[3]), tex(ID.head), { off: 0.009, r: R[hc] });
  pq(D, body, -1, t0, t1, slope(ty[0], ty[1], ty[2], ty[3]), tex(ID.tail), { off: 0.009, r: R[tc] });
  pq(D, body, 1, 0, sp.grille[1], () => [sp.grille[2], sp.grille[3]], mat(0xffffff, 0.4, 0.2), { off: 0.007, r: R[sp.grille[0]] });
  pq(D, body, 1, 0, sp.intake[0], (u) => [sp.intake[1], sp.intake[2] - 0.03 * u * u], mat(0xffffff, 0.8), { off: 0.007, r: R.mesh });
  const zf = body.P[0][hi ? 2 : 1][2];
  plate(D, onShell(body, 0, sp.plateF, 0)[2] + 0.012, sp.plateF, 1, hi);
  if (hi) {
    const gap = (pts: [number, number][]) => line(D, body, pts, 0.009, M.gap, 0.0035), [d0, d1, d2] = sp.doors, top = (z: number) => sh(z) + 0.008, rock = s0 + 0.095;
    pq(D, body, 1, 0, h0, (u) => { const y = Math.max(sp.grille[3], hy[2]) + 0.014 + u * 0.004; return [y, y + 0.009]; }, M.gap, { off: 0.005 }); // bonnet edge above the grille
    const curve = (z0: number, y0: number, z1: number, y1: number): [number, number][] => [0, 0.35, 0.7, 1].map((t) => [lerp(z0, z1, t) + Math.sin(t * Math.PI) * 0.05, lerp(y0, y1, t)]);
    gap([[d0 - 0.03, rock], [d0, s0 + 0.35], [d0, waist(d0)], [d0, top(d0)]]); gap([[d1, rock], [d1, s0 + 0.35], [d1, waist(d1)], [d1, top(d1)]]);
    const ez = zB + Ra * 0.94, ey = sp.R * 1.7; gap([...curve(Math.max(ez + 0.02, d2 + 0.1), rock, d2, Math.max(ey, waist(d2) - 0.08)), [d2, top(d2)]]);
    for (const [p, q] of [[d0 - 0.03, d1], [d1, Math.max(ez, d2 + 0.12)]]) gap([[p, rock], [(p + q) / 2, rock], [q, rock]]);
    const lid = (c0: number, c1: number) => { for (let c = c0; c < c1; c++) { const e = (i: number, w: number): P3 => { const p = body.P[i][7], q = body.P[i][8], l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1; return [p[0] + (q[0] - p[0]) / l * w, p[1] + 0.004, p[2] + (q[2] - p[2]) / l * w]; }; D.quad(e(c, 0), e(c + 1, 0), e(c + 1, 0.011), e(c, 0.011), M.gap); } };
    lid(8, Math.ceil(colZ(body, foot))); if (sp.notch) lid(Math.ceil(colZ(body, shut + 0.05)), body.cols.length - 1); // bonnet and boot edges
    pq(D, body, -1, 0, 1.7, () => [s0 + 0.325, s0 + 0.334], M.gap, { off: 0.005 }); pq(D, body, -1, sp.tail[1] + 0.1, sp.tail[1] + 0.113, () => [s0 + 0.33, sp.tail[3]], M.gap, { off: 0.005 }); // bumper top, boot sides
    pq(D, body, -1, 0, 0.86, (u) => [s0 + 0.02, s0 + 0.13 - 0.03 * u], M.trim, { off: 0.006 }); pq(D, body, -1, 0, 0.42, () => [sp.plateR + 0.085, sp.plateR + 0.108], sp.chrome ? TONE.chromeTrim : M.paint, { off: 0.02 });
    pq(D, body, -1, 0.98, 1.6, () => [s0 + 0.2, s0 + 0.225], mat(0xa01413, 0.25), { off: 0.006 }); // reflectors
    pq(D, body, 1, 1.0, 1.62, (u) => [sp.intake[1] + 0.015 + u * 0.03, sp.intake[2] - 0.02 - u * 0.05], M.trim, { off: 0.006 }); pq(D, body, 1, 1.08, 1.42, (u) => [sp.intake[1] + 0.05 + u * 0.015, sp.intake[1] + 0.078 + u * 0.01], mat(0xeef2f5, 0.1, 0, ID.drl), { off: 0.012 });
    const pz = colZ(body, (d0 + d1) / 2); for (const z of [d1 + 0.16, d2 + 0.15]) { // handles
      const y = waist(z) + 0.055; patch(D, body, colZ(body, z + 0.06), colZ(body, z - 0.06), () => [y - 0.024, y + 0.024], M.gap, { off: 0.003 });
      const x = body.P[Math.round(pz)][5][0]; D.box(x - 0.012, x + 0.026, y - 0.011, y + 0.013, z - 0.085, z + 0.085, 0, sp.chrome ? TONE.chromeTrim : M.paint); }
    // mirrors
    const mz = sp.side[0][0] - 0.12, my = sh(mz) + 0.1, mx = sp.hwB + 0.1;
    D.crease = 60; const V = new Part(true, 75); V.box(mx - 0.13, mx + 0.03, my - 0.075, my - 0.05, mz - 0.02, mz + 0.03, 0, M.gloss); V.box(mx - 0.02, mx + 0.17, my - 0.065, my + 0.075, mz - 0.045, mz + 0.075, 0.032, M.paint, [, , , , , mat(0xdfe6ea, 0.04, 1)]);
    V.box(mx + 0.06, mx + 0.175, my - 0.012, my + 0.002, mz + 0.045, mz + 0.079, 0, mat(0xe0913a, 0.2, 0, ID.left)); model.add(V);
    // high brake lamp, aerial, wipers, toll unit
    pq(D, gh, -1, 0, 0.2, () => [railY - 0.085, railY - 0.066], mat(0x7a1010, 0.2, 0, ID.brake), { off: 0.008 });
    { const z = sp.rhdr + 0.28, y = roof(z), f: P3 = [0, y - 0.003, z + 0.09], b: P3 = [0.024, y - 0.008, z - 0.07], t: P3 = [0, y + 0.045, z - 0.075]; D.tri(f, b, t, M.paint); D.tri(b, [0, b[1], b[2]], t, M.paint); }
    for (const [s, q0, q1] of [[1, 0.02, 0.62], [-1, 0.2, 0.86]] as const) pq(D, gh, 1, q0, q1, (u) => { const y = sh(sp.cowl) + 0.055 + (s > 0 ? u : 1 - u) * 0.035; return [y, y + 0.014]; }, M.gloss, { off: 0.012, side: s });
    pq(D, gh, 1, 0.7, 0.77, () => [sh(sp.cowl) + 0.09, sh(sp.cowl) + 0.125], mat(0x8f9497, 0.5), { off: 0.004, side: -1 });
    if (sp.rails) D.tube([[sp.hwR - 0.03, roof(sp.hdr - 0.25) - 0.03, sp.hdr - 0.2], [sp.hwR - 0.035, roof(sp.hdr - 0.4) + 0.03, sp.hdr - 0.4], [sp.hwR - 0.035, roof(sp.rhdr + 0.4) + 0.03, sp.rhdr + 0.4], [sp.hwR - 0.03, roof(sp.rhdr + 0.2) - 0.03, sp.rhdr + 0.18]], 0.016, 6, M.steel);
    if (sp.tailTop) { const z = sp.rhdr + 0.03, y = roof(z); D.box(0, sp.hwR - 0.07, y - 0.035, y - 0.005, z - 0.2, z + 0.02, 0.01, M.paint); }
    discFace(D, [0, (sp.grille[2] + sp.grille[3]) / 2 + 0.005, zf + 0.018 - 0.05 * k * (sp.grille[3] > s0 + 0.5 ? 0.6 : 0)], 0.043, 1, M.chrome, 12);
  }
  const zp = onShell(body, body.cols.length - 1, sp.plateR, 0)[2]; if (hi) pq(D, body, -1, 0, 0.42, () => [sp.plateR - 0.08, sp.plateR + 0.09], M.gloss, { off: 0.005 }); plate(D, zp - 0.013, sp.plateR, -1, hi); // rear plate in its dark recess
  D.sym = false; D.box(-hw + 0.32, hw - 0.32, s0 - 0.03, 0.72, -F + 0.3, F - 0.35, 0, M.dark, [, , null]);
  extra?.({ deco: D, body, gh, roof, hi, model }); model.add(D);
  for (const s of [1, -1] as const) { const x = s * (hw - sp.tw / 2 - 0.018); wheel(model, x, zA, sp.R, sp.tw, s, { steer: true, hi, style: sp.clad ? 'five' : 'ten' }); wheel(model, x, zB, sp.R, sp.tw, s, { hi, style: sp.clad ? 'five' : 'ten' }); }
  return model.build();
}

export const SPECS = {
  sedan: { L: 4.6, W: 1.79, H: 1.455, wb: 2.68, axle: 1.4, R: 0.325, tw: 0.205, sill: 0.19, rake: 1, belt: [[2.2, 0.715], [1.75, 0.8], [1.2, 0.878], [0.7, 0.922], [0, 0.945], [-1.0, 0.975], [-1.8, 1.0], [-2.25, 0.985]],
    cowl: 1.07, hdr: 0.2, rhdr: -0.98, rbase: -1.78, hwB: 0.795, hwR: 0.61, roofZ: -0.3, notch: true, side: [[0.83, 0.1, 'g'], [-0.16, -0.22, 'B'], [-0.25, -0.3, 'g'], [-1.1, -0.92, 'C'], [-1.48, -1.0, 'C']], doors: [0.82, -0.2, -1.06],
    head: ['headA', 0.7, 1.98, 0.585, 0.655, 0.672, 0.765], tail: ['tailA', 0.6, 1.98, 0.72, 0.76, 0.86, 0.91], grille: ['bars', 0.66, 0.56, 0.665], intake: [0.86, 0.225, 0.385], plateF: 0.475, plateR: 0.6, chrome: true, cab: [0.96, 1.4, -0.05, 0.7] },
  taxi: { L: 4.68, W: 1.8, H: 1.475, wb: 2.72, axle: 1.42, R: 0.325, tw: 0.205, sill: 0.195, rake: 0.85, belt: [[2.25, 0.735], [1.8, 0.82], [1.2, 0.895], [0.7, 0.93], [0, 0.945], [-1.0, 0.96], [-1.85, 0.975], [-2.3, 0.96]],
    cowl: 1.1, hdr: 0.26, rhdr: -1.0, rbase: -1.72, hwB: 0.8, hwR: 0.63, roofZ: -0.3, notch: true, side: [[0.86, 0.16, 'g'], [-0.12, -0.18, 'B'], [-0.21, -0.26, 'g'], [-1.06, -0.94, 'C'], [-1.44, -1.02, 'C']], doors: [0.85, -0.16, -1.04],
    head: ['headB', 0.68, 1.95, 0.6, 0.65, 0.7, 0.775], tail: ['tailA', 0.66, 1.9, 0.7, 0.72, 0.85, 0.88], grille: ['bars', 0.62, 0.565, 0.69], intake: [0.86, 0.23, 0.39], plateF: 0.475, plateR: 0.585, cab: [0.95, 1.42, 0, 0.7] },
  lift: { L: 4.56, W: 1.76, H: 1.49, wb: 2.7, axle: 1.38, R: 0.32, tw: 0.2, sill: 0.185, rake: 1.15, belt: [[2.15, 0.7], [1.7, 0.8], [1.2, 0.885], [0.7, 0.93], [0, 0.955], [-1.0, 1.0], [-1.8, 1.05], [-2.25, 1.06]],
    cowl: 1.22, hdr: 0.22, rhdr: -0.9, rbase: -2.02, hwB: 0.785, hwR: 0.595, roofZ: -0.05, notch: false, side: [[0.96, 0.12, 'g'], [-0.12, -0.18, 'B'], [-0.21, -0.26, 'g'], [-1.12, -0.86, 'C'], [-1.62, -1.0, 'C']], doors: [0.86, -0.16, -1.02],
    head: ['headA', 0.74, 1.98, 0.59, 0.67, 0.66, 0.79], tail: ['tailA', 0.72, 1.96, 0.76, 0.8, 0.9, 0.97], grille: ['mesh', 0.5, 0.6, 0.65], intake: [0.9, 0.225, 0.4], plateF: 0.47, plateR: 0.62, cab: [0.97, 1.43, 0.02, 0.69] },
  hatch: { L: 3.95, W: 1.7, H: 1.515, wb: 2.53, axle: 1.2, R: 0.305, tw: 0.19, sill: 0.185, rake: 0.95, belt: [[1.9, 0.76], [1.5, 0.85], [1.05, 0.925], [0.6, 0.955], [0, 0.975], [-0.9, 1.015], [-1.5, 1.05], [-1.95, 1.06]],
    cowl: 1.06, hdr: 0.3, rhdr: -1.42, rbase: -1.84, hwB: 0.76, hwR: 0.61, roofZ: -0.25, notch: false, side: [[0.82, 0.18, 'g'], [-0.12, -0.17, 'B'], [-0.21, -0.26, 'g'], [-1.0, -0.98, 'C'], [-1.5, -1.24, 'C']], doors: [0.74, -0.16, -0.98],
    head: ['headB', 0.72, 1.98, 0.6, 0.67, 0.74, 0.845], tail: ['tailB', 0.86, 1.86, 0.74, 0.74, 1.0, 1.02], grille: ['mesh', 0.66, 0.6, 0.68], intake: [0.86, 0.225, 0.42], plateF: 0.5, plateR: 0.66, tailTop: true, cab: [0.98, 1.46, 0.02, 0.67] },
  mpv: { L: 4.42, W: 1.73, H: 1.72, wb: 2.75, axle: 1.36, R: 0.315, tw: 0.195, sill: 0.19, rake: 0.75, belt: [[2.12, 0.86], [1.8, 0.94], [1.4, 1.0], [0.9, 1.025], [0, 1.035], [-1.0, 1.045], [-1.8, 1.06], [-2.18, 1.07]],
    cowl: 1.52, hdr: 0.72, rhdr: -1.86, rbase: -2.08, hwB: 0.79, hwR: 0.665, roofZ: -0.6, notch: false, side: [[1.26, 0.6, 'g'], [0.84, 0.42, 'B'], [0.77, 0.36, 'g'], [0.1, 0.05, 'B'], [0.0, -0.04, 'g'], [-0.98, -0.98, 'B'], [-1.07, -1.07, 'g'], [-1.78, -1.62, 'C']], doors: [0.8, 0.05, -1.02],
    head: ['headB', 0.74, 1.98, 0.68, 0.72, 0.83, 0.93], tail: ['tailB', 0.9, 1.9, 0.72, 0.72, 1.04, 1.06], grille: ['bars', 0.68, 0.64, 0.77], intake: [0.84, 0.24, 0.42], plateF: 0.53, plateR: 0.74, tailTop: true, cab: [1.03, 1.66, 0.42, 0.7] },
  suv: { L: 4.48, W: 1.84, H: 1.68, wb: 2.67, axle: 1.36, R: 0.36, tw: 0.225, sill: 0.25, rake: 0.6, belt: [[2.15, 0.92], [1.75, 0.985], [1.3, 1.035], [0.8, 1.06], [0, 1.075], [-1.0, 1.1], [-1.8, 1.125], [-2.2, 1.12]],
    cowl: 1.12, hdr: 0.3, rhdr: -1.66, rbase: -2.02, hwB: 0.82, hwR: 0.645, roofZ: -0.4, notch: false, side: [[0.88, 0.18, 'g'], [-0.12, -0.17, 'B'], [-0.22, -0.27, 'g'], [-1.06, -1.0, 'B'], [-1.14, -1.08, 'g'], [-1.56, -1.36, 'C'], [-1.74, -1.46, 'C']], doors: [0.8, -0.17, -1.02],
    head: ['headA', 0.74, 1.95, 0.775, 0.82, 0.875, 0.95], tail: ['tailA', 0.62, 1.95, 0.88, 0.9, 1.02, 1.06], grille: ['bars', 0.7, 0.66, 0.86], intake: [0.86, 0.32, 0.47], plateF: 0.58, plateR: 0.76, clad: true, rails: true, chrome: true, tailTop: true, cab: [1.09, 1.62, -0.02, 0.72] },
} satisfies Record<string, CarSpec>;

export function taxiExtra(a: Atlas, i: 0 | 1 | 2) {
  const cell = (['taxi_blue', 'taxi_yellow', 'taxi_red'] as const)[i];
  return ({ deco, body, roof, hi }: { deco: Part; body: Shell; roof: (z: number) => number; hi: boolean }) => {
    for (const s of [1, -1] as const) patch(deco, body, colZ(body, 0.72), colZ(body, -0.1), () => [0.5, 0.755], M.paint, { r: a.r[cell], side: s });
    const z = -0.05, y = roof(z) - 0.005, [u0, v0, u1, v1] = a.r.signs, h = (v1 - v0) / 3, r: Rect = [u0, v0 + h * i, u1, v0 + h * (i + 1)];
    deco.box(-0.22, 0.22, y, y + 0.03, z - 0.05, z + 0.05, 0, M.trim); deco.box(-0.29, 0.29, y + 0.03, y + 0.17, z - 0.07, z + 0.07, hi ? 0.02 : 0, mat(0xf6f4ea, 0.4, 0, ID.sign));
    for (const s of [1, -1] as const) face(deco, [0, y + 0.1, z + s * 0.073], 0.52, 0.13, s, mat(0xffffff, 0.4, 0, ID.sign), r);
  };
}
export function policeExtra(a: Atlas) {
  const blue = mat(0x173f92, 0.3), red = mat(0xc22026, 0.3);
  return ({ deco: D, body, roof, hi }: { deco: Part; body: Shell; roof: (z: number) => number; hi: boolean }) => {
    const bar = (z0: number, z1: number, y0: number, y1: number, m: Mat, off = 0.006, r?: Rect, side: 0 | 1 | -1 = 0) => patch(D, body, colZ(body, z0), colZ(body, z1), () => [y0, y1], m, { off, r, side });
    bar(0.96, -0.86, 0.46, 0.7, blue); bar(0.96, -0.86, 0.425, 0.452, red);
    if (hi) { bar(1.78, 0.96, 0.76, 0.785, blue); bar(-0.86, -1.9, 0.79, 0.815, blue); }
    for (const s of [1, -1] as const) { bar(0.72, -0.12, 0.475, 0.685, blue, 0.009, a.r.polis, s); if (hi) bar(1.0, 0.86, 0.5, 0.64, mat(0xffffff, 0.4), 0.012, a.r.crest, s); }
    const y = roof(0) - 0.01, z = -0.05; D.box(-0.56, 0.56, y + 0.02, y + 0.06, z - 0.13, z + 0.13, 0.015, M.trim); for (const s of [0.45, -0.45]) D.box(s - 0.03, s + 0.03, y - 0.03, y + 0.02, z - 0.06, z + 0.06, 0, M.trim);
    D.sym = true; D.box(0.16, 0.6, y + 0.06, y + 0.145, z - 0.12, z + 0.12, 0.028, mat(0x2a55c8, 0.12, 0, ID.siren)); D.sym = false;
    D.box(-0.16, 0.16, y + 0.06, y + 0.135, z - 0.11, z + 0.11, 0.02, mat(0xe8ebee, 0.3)); for (const s of [1, -1] as const) face(D, [0, y + 0.098, z + s * 0.114], 0.28, 0.062, s, mat(0x173f92, 0.4), a.r.polis);
  };
}

// The body as a function: a rounded loop in plan (left side, front, right side, back) carried up a height profile.
// Shell, glass, stickers, lamps and seals all sit on this one surface, so nothing floats or sinks.
import { BUS, DOORS, RETRO_DOORS } from '../specs';
import type { BusKind } from '../../core/types';
import { cross, unit, type V3 } from './geo';

/** L/R run along z (rear to front). F/B run along the curve in metres, + towards +X (the bus's left). */
export type Seg = 'L' | 'F' | 'R' | 'B';
/** Which way a viewer's right points along t, and the sign that turns dt x dv outwards. */
export const SGN: Record<Seg, 1 | -1> = { L: -1, F: 1, R: 1, B: -1 };

/** One cell of glass. Everything inside `O` is black band (or window frame), inside `P` it is clear; outside `O` the livery shows. Boxes are [ct, cv, half t, half v], radii [t+v+, t+v-, t-v+, t-v-]. */
export interface Pane { seg: Seg; t0: number; t1: number; v0: number; v1: number; O: number[]; Or: number[]; P: number[]; Pr: number[]; frame: number; rough: number; trim: number; under: 0 | 1 }
export interface Opening { seg: Seg; t0: number; t1: number; v0: number; v1: number }
export interface Form {
  kind: BusKind; H: number; knee: number /* where the roof starts to curve */; top: number; skirt: number;
  zF: number; zR: number; axles: number[]; axleF: number; R: number; arch: number;
  half: { F: number; B: number };                 // half length of the front / rear curve
  join: { F: number; B: number };                 // z where the straight sides end (at the skirt)
  pt(seg: Seg, t: number, v: number): V3; nrm(seg: Seg, t: number, v: number): V3; hw(v: number): number;
  archY(seg: Seg, t: number): number;             // lower edge of the side at t
  rows: number[]; panes: Pane[]; openings: Opening[];
  floor: number; doorTop: number; belt: number; bandTop: number; ceil: number; upFloor: number; upCeil: number; upBelt: number; upTop: number;
  doors: { front: { z: number; w: number }; rear: { z: number; w: number } };
  crown: number;
}

const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const NO = [0, 0, -1, -1], NR = [0, 0, 0, 0];

interface Shape { v1: number; RV: number; RH: number; RF: number; RB: number; nf: number; nr: number; hw(v: number): number; zf(v: number): number; zj(v: number): number; zr(v: number): number; dr: number }
const SHAPES: Record<BusKind, Shape> = {
  double: {
    v1: 4.07, RV: 0.29, RH: 0.34, RF: 0.42, RB: 0.24, nf: 2.7, nr: 3.6, dr: 0.3,
    hw: (v) => 1.25 - 0.05 * ss(1.2, 4.0, v) - 0.02 * ss(0.7, 0.25, v),
    zf: (v) => 5.65 - 0.5 * Math.pow(Math.max(0, (v - 0.95) / 3.1), 1.8) - 0.05 * ss(0.65, 0.2, v),
    zj: (v) => 5.18 - 0.46 * ss(2.45, 4.1, v), zr: (v) => -6.35 + 0.1 * ss(1.5, 4.2, v),
  },
  single: {
    v1: 2.7, RV: 0.18, RH: 0.32, RF: 0.36, RB: 0.24, nf: 2.7, nr: 3.6, dr: 0.3,
    hw: (v) => 1.25 - 0.035 * ss(1.0, 2.6, v) - 0.02 * ss(0.7, 0.25, v),
    zf: (v) => 5.65 - 0.27 * Math.pow(Math.max(0, (v - 0.9) / 1.8), 1.7) - 0.05 * ss(0.65, 0.2, v),
    zj: (v) => 5.18 - 0.2 * ss(2.45, 2.8, v), zr: (v) => -6.35 + 0.07 * ss(1.4, 2.7, v),
  },
  retro: {
    v1: 2.52, RV: 0.36, RH: 0.44, RF: 0.4, RB: 0.36, nf: 3.2, nr: 3.4, dr: 0.26,
    hw: (v) => 1.225 - 0.03 * ss(1.3, 2.6, v),
    zf: (v) => 5.0 - 0.1 * Math.pow(Math.max(0, (v - 1.1) / 1.5), 1.6), zj: (v) => 4.7 - 0.06 * ss(1.6, 2.6, v), zr: (v) => -5.6 + 0.06 * ss(1.3, 2.6, v),
  },
};

export function makeForm(kind: BusKind): Form {
  const S = BUS[kind], K = SHAPES[kind], dbl = kind === 'double', retro = kind === 'retro', doors = retro ? RETRO_DOORS : DOORS;
  const top = K.v1 + K.RV * Math.PI / 2, zj0 = K.zj(0.8), zk0 = K.zr(0.8) + K.dr;
  const roof = (v: number) => { const a = Math.max(0, (v - K.v1) / K.RV); return { y: v > K.v1 ? K.v1 + K.RV * Math.sin(a) : v, i: 1 - Math.cos(a) }; };
  const hwAt = (v: number) => K.hw(Math.min(v, K.v1)) - K.RH * roof(v).i;
  // superellipse by polar angle, tabulated by arc length
  const curve = (n: number, a: number, d: number) => {
    const N = 720, th: number[] = [], len = [0], at = (g: number): [number, number] => { const s = Math.abs(Math.sin(g)), c = Math.abs(Math.cos(g)), r = Math.pow(Math.pow(s, n) + Math.pow(c, n), -1 / n); return [Math.sign(g) * r * s, r * c]; };
    let p = at(0); for (let i = 0; i <= N; i++) { const g = (i / N) * Math.PI / 2; th.push(g); if (i) { const q = at(g); len.push(len[i - 1] + Math.hypot((q[0] - p[0]) * a, (q[1] - p[1]) * d)); p = q; } }
    const A = len[N];
    return { A, f: (u: number): [number, number] => { const s = Math.min(A, Math.abs(u)); let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= s) lo = m; else hi = m; } const g = th[lo] + (th[hi] - th[lo]) * ((s - len[lo]) / (len[hi] - len[lo])); return at(u < 0 ? -g : g); } };
  };
  const cf = curve(K.nf, K.hw(1), K.zf(0.8) - zj0), cb = curve(K.nr, K.hw(1), K.dr);
  const pt = (seg: Seg, t: number, v: number): V3 => {
    const vv = Math.min(v, K.v1), r = roof(v), hw = hwAt(v), zj = K.zj(vv) - K.RF * 0.7 * r.i, zf = K.zf(vv) - K.RF * r.i, zr = K.zr(vv) + K.RB * r.i, zk = K.zr(vv) + K.dr + K.RB * 0.7 * r.i;
    if (seg === 'L' || seg === 'R') {
      const a = 3.8, b = -4.7, z = t > a ? a + (t - a) * (zj - a) / (zj0 - a) : t < b ? b + (t - b) * (zk - b) / (zk0 - b) : t;
      return [seg === 'L' ? hw : -hw, r.y, z];
    }
    if (seg === 'F') { const [x, z] = cf.f(t); return [hw * x, r.y, zj + (zf - zj) * z]; }
    const [x, z] = cb.f(t); return [hw * x, r.y, zk - (zk - zr) * z];
  };
  const nrm = (seg: Seg, t: number, v: number): V3 => {
    const e = 0.004, lo = seg === 'F' ? -cf.A : seg === 'B' ? -cb.A : -99, hi = -lo;
    const a = pt(seg, Math.max(lo, t - e), v), b = pt(seg, Math.min(hi, t + e), v), c = pt(seg, t, Math.max(0.1, v - e)), d = pt(seg, t, Math.min(top, v + e));
    const n = unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]])), s = SGN[seg]; return [n[0] * s, n[1] * s, n[2] * s];
  };
  const axleF = S.wheelbase / 2, axles = dbl ? [axleF, -axleF, -axleF - 1.34] : [axleF, -axleF], arch = 0.585, skirt = retro ? 0.36 : 0.27;
  const archY = (seg: Seg, t: number) => { if (seg === 'F' || seg === 'B') return skirt; let y = skirt; for (const a of axles) { const d = arch * arch - (t - a) * (t - a); if (d > -1e-5) y = Math.max(y, S.wheelR + Math.sqrt(Math.max(0, d))); } return y; };

  // ---- windows and doors
  const panes: Pane[] = [], openings: Opening[] = [], rows = new Set<number>([skirt, K.v1, top]);
  const box = (a: number, b: number, c: number, d: number) => [(a + b) / 2, (c + d) / 2, (b - a) / 2, (d - c) / 2];
  /** Black band from a to b with clear panes between cuts. */
  const band = (seg: Seg, a: number, b: number, v0: number, v1: number, cuts: number[], r: number[], o: { solid?: number[]; trim?: number; under?: 0 | 1; post?: number; lip?: number } = {}) => {
    const e = [a, ...cuts, b], O = box(a, b, v0, v1), trim = o.trim ?? 0.022, post = o.post ?? 0.035, lip = o.lip ?? 0.05, m = trim ? 0.03 : 0;
    for (let i = 0; i + 1 < e.length; i++) {
      const clear = !o.solid?.includes(i), pa = e[i] + (i ? post : lip), pb = e[i + 1] - (i + 2 < e.length ? post : lip);
      const q = (k: number, lipCorner: boolean) => (lipCorner ? Math.max(0.05, r[k] - 0.04) : 0.05), F = i + 2 === e.length, L = i === 0;
      panes.push({ seg, t0: e[i], t1: e[i + 1], v0: v0 - m, v1, O, Or: r, P: clear ? box(pa, pb, v0 + lip, v1 - lip) : NO, Pr: clear ? [q(0, F), q(1, F), q(2, L), q(3, L)] : NR, frame: 0x060707, rough: 0.07, trim, under: o.under ?? 1 });
    }
    rows.add(v0 - m); rows.add(v1);
  };
  const open = (d: { z: number; w: number }, v0: number, v1: number) => { openings.push({ seg: 'L', t0: d.z - d.w / 2, t1: d.z + d.w / 2, v0, v1 }); rows.add(v0); rows.add(v1); };
  const even = (a: number, b: number, n: number) => Array.from({ length: n - 1 }, (_, i) => a + ((b - a) * (i + 1)) / n);
  const fd = doors.front, rd = doors.rear, fa = fd.z - fd.w / 2, fb = fd.z + fd.w / 2, ra = rd.z - rd.w / 2, rb = rd.z + rd.w / 2;
  let floor = 0.38, doorTop: number, belt: number, bandTop: number, ceil: number, upFloor = 0, upCeil = 0, upBelt = 0, upTop = 0;
  if (retro) {
    floor = 0.78; belt = 1.42; bandTop = 2.26; doorTop = 2.3; ceil = 2.66;
    const win = (seg: Seg, a: number, b: number) => { panes.push({ seg, t0: a, t1: b, v0: belt, v1: bandTop, O: box(a, b, belt, bandTop), Or: [0.1, 0.1, 0.1, 0.1], P: box(a + 0.045, b - 0.045, belt + 0.045, bandTop - 0.045), Pr: [0.06, 0.06, 0.06, 0.06], frame: 0xb4b8b8, rough: 0.35, trim: 0, under: 0 }); };
    const run = (seg: Seg, a: number, b: number, n: number) => { const w = (b - a) / n; for (let i = 0; i < n; i++) win(seg, a + i * w + 0.035, a + (i + 1) * w - 0.035); };
    run('L', -5.05, ra - 0.04, 4); run('L', rb + 0.04, fa - 0.04, 3); run('R', -5.05, 3.35, 8); win('R', 3.5, 4.6);
    rows.add(belt); rows.add(bandTop); open(fd, 0.42, doorTop); open(rd, 0.42, doorTop);
    // two flat windscreens with a centre post, black blind box over them
    for (const s of [-1, 1]) { const a = s < 0 ? -1.16 : 0.03, b = s < 0 ? -0.03 : 1.16; panes.push({ seg: 'F', t0: s < 0 ? -1.24 : 0, t1: s < 0 ? 0 : 1.24, v0: 1.16, v1: 2.31, O: box(a, b, 1.2, 2.29), Or: s < 0 ? [0.1, 0.1, 0.2, 0.2] : [0.2, 0.2, 0.1, 0.1], P: box(a + 0.045, b - 0.045, 1.245, 2.245), Pr: s < 0 ? [0.06, 0.06, 0.16, 0.16] : [0.16, 0.16, 0.06, 0.06], frame: 0x141414, rough: 0.55, trim: 0, under: 0 }); }
    panes.push({ seg: 'F', t0: -1.24, t1: 1.24, v0: 2.31, v1: 2.72, O: box(-0.86, 0.86, 2.36, 2.68), Or: [0.05, 0.05, 0.05, 0.05], P: NO, Pr: NR, frame: 0x0b0b0b, rough: 0.12, trim: 0, under: 0 });
    for (const s of [-1, 1]) { const a = s < 0 ? -1.0 : 0.03, b = s < 0 ? -0.03 : 1.0; panes.push({ seg: 'B', t0: s < 0 ? -1.08 : 0, t1: s < 0 ? 0 : 1.08, v0: 1.42, v1: 2.26, O: box(a, b, 1.46, 2.2), Or: [0.14, 0.14, 0.14, 0.14], P: box(a + 0.045, b - 0.045, 1.505, 2.155), Pr: [0.1, 0.1, 0.1, 0.1], frame: 0x141414, rough: 0.55, trim: 0, under: 0 }); }
    for (const v of [1.16, 2.31, 2.72]) rows.add(v);
  } else {
    belt = dbl ? 1.24 : 1.17; bandTop = dbl ? 2.42 : 2.48; doorTop = dbl ? 2.36 : 2.42; ceil = dbl ? 2.3 : 2.6;
    const tail = dbl ? -4.62 : -4.95;
    band('R', tail, 5.12, belt, bandTop, [...even(tail, 3.86, 6), 3.86], [0.1, 0.3, 0.12, 0.12]);
    band('L', tail, ra, belt, bandTop, even(tail, ra, 3), [0, 0, 0.12, 0.12]);
    band('L', rb, fa, belt, bandTop, even(rb, fa, 3), [0, 0, 0, 0]);
    for (const [a, b] of [[ra, rb], [fa, fb]]) panes.push({ seg: 'L', t0: a, t1: b, v0: doorTop, v1: bandTop, O: box(a - 1, b + 1, belt, bandTop), Or: NR, P: NO, Pr: NR, frame: 0x060707, rough: 0.07, trim: 0, under: 0 });
    open(fd, 0.31, doorTop); open(rd, 0.31, doorTop);
    if (dbl) {
      upFloor = 2.46; upCeil = 4.26; upBelt = 2.92; upTop = 3.93;
      for (const s of ['L', 'R'] as Seg[]) band(s, -5.85, 5.02, upBelt, upTop, even(-5.85, 5.02, 7), [0.14, 0.34, 0.12, 0.12]);
    }
    // black mask over the whole face: windscreen, blind and (double) upper windscreen under one silver line
    const g0 = dbl ? 0.84 : 0.8, g1 = dbl ? 4.2 : top - 0.05, mv0 = dbl ? 0.95 : 0.9, mv1 = dbl ? 4.09 : 2.86, mw = 1.24;
    const O = box(-mw, mw, mv0, mv1), Or = [0.36, 0.5, 0.36, 0.5], split = dbl ? 2.74 : 2.56;
    const front = (v0: number, v1: number, P: number[], Pr: number[]) => { panes.push({ seg: 'F', t0: -1.36, t1: 1.36, v0, v1, O, Or, P, Pr, frame: 0x060707, rough: 0.07, trim: 0.024, under: 0 }); rows.add(v0); rows.add(v1); };
    front(g0, split, box(-1.17, 1.17, mv0 + 0.09, dbl ? 2.5 : 2.47), [0.12, 0.42, 0.12, 0.42]);
    front(split, g1, dbl ? box(-1.17, 1.17, 3.0, 4.01) : NO, dbl ? [0.29, 0.1, 0.29, 0.1] : NR);
    // back window(s)
    const back = (a: number, v0: number, v1: number, R: number, clear: boolean, w: number) => { panes.push({ seg: 'B', t0: -a - 0.03, t1: a + 0.03, v0: v0 - 0.03, v1: v1 + 0.03, O: box(-a, a, v0, v1), Or: [R, R, R, R], P: clear ? box(-w, w, v0 + 0.06, v1 - 0.06) : NO, Pr: [R - 0.04, R - 0.04, R - 0.04, R - 0.04], frame: 0x060707, rough: 0.07, trim: 0, under: 0 }); rows.add(v0 - 0.03); rows.add(v1 + 0.03); };
    if (dbl) { back(0.98, 2.98, 3.86, 0.16, true, 0.91); back(0.46, 2.44, 2.84, 0.06, false, 0); } else back(1.0, 1.5, 2.56, 0.16, true, 0.93);
  }
  return {
    kind, H: S.height, knee: K.v1, top, skirt, zF: K.zf(0.8), zR: K.zr(0.8), axles, axleF, R: S.wheelR, arch, half: { F: cf.A, B: cb.A }, join: { F: zj0, B: zk0 }, crown: retro ? 0.07 : dbl ? 0.04 : 0.03,
    pt, nrm, hw: hwAt, archY, rows: [...rows].sort((a, b) => a - b), panes, openings, floor, doorTop, belt, bandTop, ceil, upFloor, upCeil, upBelt, upTop, doors,
  };
}

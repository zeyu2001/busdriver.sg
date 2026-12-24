// Bones, body proportions and the torso surface that clothes, straps and bags are laid on.
import { clamp } from '../../core/shared';

/** Bone numbers. Each arm has 8 bones, each leg 6. "Half" bones turn by half the joint angle: they keep elbows, knees, shoulders and hips round. */
export const PELV = 0, CHEST = 1, HEAD = 2, SWING = 3, ARM = 4, LEG = 20, GRIP = 32, CARRY = 34, BROLLY = 35, BONES = 36;
export const SHH = 0, UPP = 1, ELH = 2, FOR = 3, HND = 4, FG1 = 5, FG2 = 6, IDX = 7;
export const HPH = 0, THI = 1, KNH = 2, SHN = 3, FOT = 4, TOE = 5;
/** side 0 = left (+x), 1 = right (-x) */
export const armB = (side: number, b: number) => ARM + side * 8 + b;
export const legB = (side: number, b: number) => LEG + side * 6 + b;

export const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Joint positions in the rest pose: standing, arms hanging straight down, facing +z. */
export interface Skel {
  skirt?: boolean;                    // keeps the knees together when sitting or knocked over
  h: number; u: number;
  hipY: number; hipX: number; kneeY: number; ankY: number; waistY: number;
  shX: number; shY: number; elbY: number; wriY: number; neckY: number; chinY: number;
  HH: number;       // chin to crown
  footL: number;    // ankle to toe tip
  ballZ: number; heelZ: number;
  swing: [number, number, number]; swingHead: boolean;
}
export interface Shape {
  h: number; female?: boolean; head?: number; leg?: number; sh?: number;
  w?: number; d?: number;             // width and depth of the whole trunk
  belly?: number; bust?: number; hip?: number;
  arm?: number; thigh?: number;       // limb thickness
}
export function makeSkel(b: Shape): Skel {
  const u = b.h / 1.7, HH = 0.238 * (b.head ?? 1), hipY = 0.885 * u * (b.leg ?? 1), chinY = b.h - HH, shY = chinY - 0.112 * u;
  const arm = 0.285 * u;
  return {
    h: b.h, u, hipY, hipX: (b.female ? 0.088 : 0.09) * u, kneeY: hipY * 0.545, ankY: 0.078 * u, waistY: hipY + (shY - hipY) * 0.32,
    shX: (b.female ? 0.147 : 0.168) * u * (b.sh ?? 1), shY, elbY: shY - arm, wriY: shY - arm - 0.245 * u, neckY: chinY - 0.012 * u, chinY, HH,
    footL: 0.185 * u, ballZ: 0.115 * u, heelZ: 0.055 * u, swing: [0, chinY - 0.03, 0.05], swingHead: false,
  };
}

// t: 0 at the hip joint, 1 at the shoulder joint. half width, front depth, back depth in metres for a 1.7 m adult.
const MALE = [[-0.3, 0.15, 0.09, 0.1], [-0.12, 0.166, 0.104, 0.116], [0.05, 0.165, 0.105, 0.119], [0.22, 0.156, 0.103, 0.102], [0.39, 0.152, 0.103, 0.092], [0.6, 0.161, 0.11, 0.1], [0.82, 0.175, 0.112, 0.108], [0.97, 0.176, 0.098, 0.106], [1.06, 0.152, 0.08, 0.094], [1.14, 0.098, 0.062, 0.078], [1.21, 0.058, 0.054, 0.062], [1.3, 0.052, 0.05, 0.056]];
const FEMALE = [[-0.3, 0.16, 0.088, 0.105], [-0.12, 0.175, 0.099, 0.122], [0.05, 0.17, 0.097, 0.122], [0.22, 0.15, 0.092, 0.098], [0.39, 0.132, 0.087, 0.084], [0.6, 0.141, 0.1, 0.088], [0.8, 0.152, 0.106, 0.093], [0.97, 0.15, 0.084, 0.09], [1.06, 0.131, 0.068, 0.08], [1.14, 0.084, 0.052, 0.068], [1.21, 0.05, 0.046, 0.054], [1.3, 0.045, 0.044, 0.049]];

/** Smooth curve through a table sorted by its first column. */
export function curve(tab: readonly number[][], t: number, c: number): number {
  const n = tab.length; if (t <= tab[0][0]) return tab[0][c]; if (t >= tab[n - 1][0]) return tab[n - 1][c];
  let i = 0; while (tab[i + 1][0] < t) i++;
  const a = tab[i], b = tab[i + 1], w = b[0] - a[0], k = (t - a[0]) / w, p = tab[i - 1] ?? a, q = tab[i + 2] ?? b;
  const ma = p === a ? b[c] - a[c] : ((b[c] - p[c]) / (b[0] - p[0])) * w, mb = q === b ? b[c] - a[c] : ((q[c] - a[c]) / (q[0] - a[0])) * w;
  const k2 = k * k, k3 = k2 * k;
  return (2 * k3 - 3 * k2 + 1) * a[c] + (k3 - 2 * k2 + k) * ma + (3 * k2 - 2 * k3) * b[c] + (k3 - k2) * mb;
}

export class Torso {
  constructor(readonly sk: Skel, readonly b: Shape) {}
  t(y: number) { return (y - this.sk.hipY) / (this.sk.shY - this.sk.hipY); }
  y(t: number) { return this.sk.hipY + t * (this.sk.shY - this.sk.hipY); }
  /** half width, front depth, back depth at height y */
  at(y: number): [number, number, number] {
    const t = this.t(y), b = this.b, T = b.female ? FEMALE : MALE, u = this.sk.u;
    const g = (m: number, s: number) => Math.exp(-(((t - m) / s) ** 2));
    const trunk = 1 - ss(0.98, 1.16, t), bel = (b.belly ?? 0) * g(0.27, 0.26), w = 1 + ((b.w ?? 1) - 1) * trunk, d = 1 + ((b.d ?? 1) - 1) * trunk;
    return [
      (curve(T, t, 1) * w * (1 + ((b.sh ?? 1) - 1) * ss(0.4, 0.95, t) * trunk) + bel * 0.22 + (b.hip ?? 0) * g(0, 0.22)) * u,
      (curve(T, t, 2) * d + bel + (b.bust ?? 0) * g(0.7, 0.15)) * u,
      (curve(T, t, 3) * d + (b.hip ?? 0) * g(-0.02, 0.2) + bel * 0.12) * u,
    ];
  }
  /** Point on the skin at angle a (0 = back, quarter turn = left, half = front), pushed out by off. */
  pt(a: number, y: number, off: number): [number, number, number] {
    const [w, f, b] = this.at(y), s = Math.sin(a), c = Math.cos(a), e = 2 / 2.35;
    return [(w + off) * Math.sign(s) * Math.abs(s) ** e, y, -Math.sign(c) * Math.abs(c) ** e * ((c < 0 ? f : b) + off)];
  }
  /** Depth of the front (or back) surface under x. */
  z(x: number, y: number, front: boolean, off: number): number {
    const [w, f, b] = this.at(y), k = Math.min(0.999, Math.abs(x) / (w + off));
    return (front ? f + off : -(b + off)) * (1 - k ** 2.35) ** (1 / 2.35);
  }
}

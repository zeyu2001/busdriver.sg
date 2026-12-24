// Bodies and clothes, piece by piece. Everything is measured from the skeleton and laid on the torso surface, so one recipe fits every build.
import { armB, legB, CHEST, curve, ELH, FG1, FG2, FOR, FOT, HEAD, HND, HPH, IDX, KNH, PELV, SHH, SHN, ss, SWING, THI, TOE, Torso, UPP, makeSkel, type Shape, type Skel } from './skel';
import { type Lod, Mesh, type Look, type Skin, type V3, type W } from './mesh';
import { L } from './tex';

/** palette slots; cloth takes its slot and the next three */
export const P = { skin: 0, hair: 1, top: 2, bot: 6, shoe: 10, sole: 11, bag: 12, hat: 16, dark: 20, white: 21, metal: 22, lip: 23, inner: 24, x1: 25, x2: 26, x3: 27, carry: 28, umb: 32, phone: 36, N: 40 } as const;

export class Doll {
  sk: Skel; to: Torso; m: Mesh; hi: boolean; hs: number;
  constructor(public b: Shape, readonly lod: Lod) { this.sk = makeSkel(b); this.to = new Torso(this.sk, b); this.m = new Mesh(lod); this.hi = lod === 0; this.hs = this.sk.HH / 0.238; }
  pick<A>(...by: [A, A, A]) { return by[this.lod]; }
  /** height on the head, 0 chin .. 1 crown */
  hy(t: number) { return this.sk.chinY + t * this.sk.HH; }
}
const PI = Math.PI, sides = [0, 1] as const, sgn = (s: number) => (s ? -1 : 1);

// ---------------------------------------------------------------- skin weights
export const wTorso = (d: Doll): Skin => { const s = d.sk, r = 0.11 * s.u; return (x, y, z) => {
  const side = x >= 0 ? 0 : 1, c = ss(s.waistY - r, s.waistY + r, y), dd = Math.hypot(Math.abs(x) - s.shX, y - s.shY, z), a = 0.6 * (1 - ss(0.03 * s.u, 0.11 * s.u, dd));
  if (y > s.waistY) return [CHEST, c * (1 - a), PELV, 1 - c, armB(side, SHH), c * a];
  const h = (z > 0 ? 0.8 : 0.4) * (1 - ss(s.hipY - 0.09 * s.u, s.hipY + 0.06 * s.u, y)), l = ss(-0.07, 0.07, x);
  return [PELV, (1 - c) * (1 - h), CHEST, c, legB(0, HPH), h * l, legB(1, HPH), h * (1 - l)];
}; };
export const wArm = (d: Doll, side: number): Skin => { const s = d.sk, a = 0.055 * s.u, e = 0.05 * s.u, B = (b: number) => armB(side, b); return (_x, y) => {
  if (y > s.shY) { const k = ss(0, a, y - s.shY) * 0.3; return [B(SHH), 1 - k, CHEST, k]; }
  if (y > s.shY - a) { const k = (s.shY - y) / a; return [B(SHH), 1 - k, B(UPP), k]; }
  if (y > s.elbY + e) return [B(UPP), 1];
  if (y > s.elbY) { const k = (s.elbY + e - y) / e; return [B(UPP), 1 - k, B(ELH), k]; }
  if (y > s.elbY - e) { const k = (s.elbY - y) / e; return [B(ELH), 1 - k, B(FOR), k]; }
  const k = ss(s.wriY + 0.02 * s.u, s.wriY - 0.015 * s.u, y); return [B(FOR), 1 - k, B(HND), k];
}; };
export const wLeg = (d: Doll, side: number): Skin => { const s = d.sk, a = 0.09 * s.u, e = 0.065 * s.u, B = (b: number) => legB(side, b); return (_x, y) => {
  if (y > s.hipY) { const k = ss(0, a, y - s.hipY) * 0.5; return [B(HPH), 1 - k, PELV, k]; }
  if (y > s.hipY - a) { const k = (s.hipY - y) / a; return [B(HPH), 1 - k, B(THI), k]; }
  if (y > s.kneeY + e) return [B(THI), 1];
  if (y > s.kneeY) { const k = (s.kneeY + e - y) / e; return [B(THI), 1 - k, B(KNH), k]; }
  if (y > s.kneeY - e) { const k = (s.kneeY - y) / e; return [B(KNH), 1 - k, B(SHN), k]; }
  const k = ss(s.ankY + 0.03 * s.u, s.ankY - 0.01 * s.u, y); return [B(SHN), 1 - k, B(FOT), k];
}; };
/** Skirts hang between both legs: the middle takes the average, so a stride stretches the cloth instead of tearing it. */
export const wSkirt = (d: Doll): Skin => { const s = d.sk; return (x, y) => {
  const l = ss(-0.085 * s.u, 0.085 * s.u, x), r = 1 - l;
  if (y > s.hipY + 0.05 * s.u) return [PELV, 1];
  if (y > s.hipY - 0.12 * s.u) { const k = ss(s.hipY + 0.05 * s.u, s.hipY - 0.12 * s.u, y), h = ss(s.hipY - 0.03 * s.u, s.hipY - 0.12 * s.u, y); return h < 0.5 ? [PELV, 1 - k, legB(0, HPH), k * l, legB(1, HPH), k * r] : [legB(0, HPH), (1 - h) * l, legB(1, HPH), (1 - h) * r, legB(0, THI), h * l, legB(1, THI), h * r]; }
  const k = 0.78 * ss(s.kneeY + 0.07 * s.u, s.kneeY - 0.07 * s.u, y); return [legB(0, THI), (1 - k) * l, legB(1, THI), (1 - k) * r, legB(0, SHN), k * l, legB(1, SHN), k * r];
}; };
const wHead: W = [HEAD, 1], wNeck = (d: Doll): Skin => (_x, y) => { const k = ss(d.to.y(1.1), d.hy(0.1), y); return [CHEST, 1 - k, HEAD, k]; };

// ---------------------------------------------------------------- head
// t up the head, half width, front, back
const HEADT = [[0, 0.02, 0.07, 0.02], [0.03, 0.034, 0.083, 0.035], [0.08, 0.046, 0.09, 0.045], [0.15, 0.055, 0.0915, 0.055], [0.25, 0.0625, 0.0905, 0.068], [0.36, 0.0685, 0.0885, 0.081], [0.47, 0.0725, 0.0885, 0.091], [0.58, 0.0745, 0.0925, 0.097], [0.7, 0.0745, 0.0915, 0.099], [0.81, 0.069, 0.0815, 0.094], [0.9, 0.056, 0.063, 0.078], [0.965, 0.034, 0.037, 0.049], [1, 0, 0, 0]];
const G = (x: number, s: number) => Math.exp(-((x / s) ** 2));
export interface HeadOpt { jaw?: number; nose?: number; ear?: number; cheek?: number }
/** a: 0 back, half turn = front. t: 0 chin, 1 crown. */
export function headPt(d: Doll, a: number, t: number, o: HeadOpt = {}): V3 {
  const s = Math.sin(a), c = Math.cos(a), e = 2 / 2.2, jw = 1 + ((o.jaw ?? 1) - 1) * (1 - ss(0.2, 0.55, t));
  const w = curve(HEADT, t, 1) * jw + (o.cheek ?? 0) * G(t - 0.26, 0.13), x = w * Math.sign(s) * Math.abs(s) ** e; let z = -Math.sign(c) * Math.abs(c) ** e * curve(HEADT, t, c < 0 ? 2 : 3);
  if (c < 0) {
    const ax = Math.abs(x), n = o.nose ?? 1, tip = t < 0.36 ? ss(0.305, 0.35, t) : 1 - 0.86 * ss(0.36, 0.52, t);
    z += 0.019 * n * tip * G(x, 0.0085 + 0.004 * G(t - 0.345, 0.045)) + 0.006 * n * G(ax - 0.012, 0.006) * G(t - 0.338, 0.026);
    z -= 0.0062 * G(ax - 0.031, 0.017) * G(t - 0.472, 0.055); z += 0.003 * G(ax - 0.03, 0.022) * G(t - 0.57, 0.035);
    z += 0.0035 * G(x, 0.024) * G(t - 0.205, 0.05) - 0.003 * G(x, 0.02) * G(t - 0.135, 0.025) + 0.004 * G(x, 0.022) * G(t - 0.07, 0.04);
    z += (o.cheek ?? 0) * G(ax - 0.042, 0.02) * G(t - 0.29, 0.09);
  }
  return [x * d.hs, d.hy(t), (z + 0.012) * d.hs];
}
const OFF = [0, 0.085, 0.19, 0.31, 0.45, 0.64, 0.88, 1.18, 1.55, 2.02, 2.55, PI], OFF1 = [0, 0.19, 0.45, 0.88, 1.45, 2.2, PI], OFF2 = [0, 0.6, 1.5, PI];
export function head(d: Doll, o: HeadOpt = {}) {
  const m = d.m, off = d.pick(OFF, OFF1, OFF2), n = off.length - 1, rows = d.pick([0, 0.03, 0.09, 0.15, 0.2, 0.25, 0.3, 0.33, 0.355, 0.39, 0.43, 0.48, 0.53, 0.59, 0.68, 0.78, 0.88, 0.96, 1], [0, 0.09, 0.2, 0.3, 0.355, 0.43, 0.53, 0.72, 1], [0, 0.12, 0.5, 1]);
  m.grid(n * 2, rows.length, true, (j, i, q) => {
    const a = j <= n ? PI - off[n - j] : PI + off[j - n], t = rows[i], p = headPt(d, a, t, o), az = Math.abs(a - PI); q.x = p[0]; q.y = p[1]; q.z = p[2];
    q.u = az > 1.4 ? (a < PI ? 0.995 : 0.005) : 0.5 + (p[0] / d.hs) / 0.16; q.v = t; q.sh = 0.62 + 0.38 * ss(-0.02, 0.1, t);
  }, wHead, { s: P.skin, l: 0, k: 1 });
  if (d.lod < 2 && (o.ear ?? 1)) for (const s of sides) m.at([sgn(s) * 0.0735 * d.hs, d.hy(0.44), 0.004 * d.hs], [0, sgn(s) * -0.45, sgn(s) * -0.12], () => { m.ball([0, 0, 0], [0.009 * d.hs, 0.031 * d.hs, 0.018 * d.hs], 7, 5, wHead, { s: P.skin }, 0.8); });
  const y0 = d.to.y(1.02), r = (d.b.female ? 0.044 : 0.053) * d.sk.u * (0.6 + 0.4 * (d.b.w ?? 1));
  m.loft([[y0, 0, -0.012, r * 1.4, r * 1.2, r * 1.3, 0.8], [d.to.y(1.16), 0, -0.01, r * 1.04, r * 1.02, r * 1.12, 0.85], [d.hy(0.02), 0, -0.004, r * 0.96, r * 0.98, r * 1.1, 0.68], [d.hy(0.2), 0, -0.002, r * 0.98, r, r * 1.12, 0.6]], { seg: 12, w: wNeck(d), look: { s: P.skin } });
}

/** Hair, scarves: a shell over the skull that dives under the skin outside its outline. line: angle from the front -> lowest covered height. */
export function shell(d: Doll, line: number[][], vol: (az: number, t: number, a: number) => number, look: Look, o: { cols?: number; rows?: number[]; under?: number; top?: (az: number) => number; lip?: number; curl?: number } = {}) {
  const rows = o.rows ?? [0, 0.05, 0.13, 0.24, 0.36, 0.49, 0.62, 0.74, 0.85, 0.94, 1], R = d.pick(rows, [0, 0.07, 0.3, 0.55, 0.8, 0.94, 1], [0, 0.12, 0.6, 1]), cols = d.pick(o.cols ?? 22, 15, 7), n = R.length - 1;
  d.m.knit = !!o.curl; d.m.grid(cols, R.length, true, (j, i, q) => {
    const a0 = (j / cols) * PI * 2, a = a0 + 0.14 * Math.sin(2 * a0), az = Math.abs(a - PI), l = curve(line, az, 1), hi = Math.max(l, o.top ? o.top(az) : 1), t = l + (hi - l) * R[i], end = R[i] === 1; // columns crowd at the temples, where the outline turns
    let k = o.lip ?? 0.72; k = i === 0 ? 0 : i === 1 && d.lod < 2 ? k : 1; if (o.top && (R[i] > 0.9 || hi - l < 0.06)) k = 0;
    const p = headPt(d, a, t, { nose: 0 }), up = (i + j) % 2, cu = d.lod < 2 && o.curl && i && i < n ? o.curl : 0, v = (k * (end && !o.top ? vol(1.2, 1, 1.9) * 0.86 : vol(az, t, a)) + (up ? cu : -cu) - (k ? 0 : o.under ?? 0.005)) * d.hs, cy = d.hy(0.52), dx = p[0], dy = (p[1] - cy) * 0.9, dz = p[2] - 0.004, len = Math.hypot(dx, dy, dz) || 1;
    q.x = p[0] + (dx / len) * v; q.y = p[1] + (dy / len) * v; q.z = p[2] + (dz / len) * v; q.u = (j / cols) * 3; q.v = t * 2; q.sh = (0.72 + 0.28 * ss(0.1, 0.9, t)) * (cu && !up ? 0.72 : 1);
  }, wHead, look); d.m.knit = false;
}
/** Hair that hangs: a curtain from ear to ear round the back, with an inner side. */
export function curtain(d: Doll, az0: number, tTop: number, yBot: number, flare: number, look: Look = { s: P.hair, l: L.strand }, thick = 0.016) {
  const n = d.pick(13, 8, 5), rows = d.pick(6, 4, 2), yT = d.hy(tTop);
  for (const inner of d.lod < 2 ? [false, true] : [false]) d.m.grid(n, rows, false, (j, i, q) => {
    const a = -(PI - az0) + (j / (n - 1)) * 2 * (PI - az0), k = 1 - i / (rows - 1), y = yT + (yBot - yT) * k, h = headPt(d, a, tTop), e = Math.abs(a) / (PI - az0), out = thick * d.hs * (inner ? 0.2 : 1 - 0.8 * ss(0.8, 1, e)) * (1 - 0.5 * k ** 6), // the two sides meet at the front edge
      l = Math.hypot(h[0], h[2]);
    const tuck = 1 - 0.1 * Math.sin(k * PI) + flare * k * k; q.x = (h[0] + (h[0] / l) * out) * tuck; q.z = (h[2] + (h[2] / l) * out) * tuck - 0.012 * k; q.y = y + 0.03 * k * e * e; q.u = (j / n) * 2; q.v = k; q.sh = inner ? 0.35 : 0.98 - 0.3 * k + (j % 2) * 0.06;
  }, (_x, y) => { const k = ss(d.to.y(0.9), d.hy(0), y); return [HEAD, 0.35 + 0.65 * k, CHEST, 0.65 * (1 - k)]; }, look, inner);
}
const LINE = {
  short: [[0, 0.83], [0.5, 0.82], [0.95, 0.76], [1.2, 0.6], [1.38, 0.4], [1.6, 0.5], [1.9, 0.38], [2.4, 0.2], [PI, 0.14]],
  crew: [[0, 0.85], [0.6, 0.84], [1.0, 0.76], [1.3, 0.52], [1.6, 0.56], [2, 0.42], [2.5, 0.3], [PI, 0.27]],
  fem: [[0, 0.84], [0.4, 0.8], [0.8, 0.66], [1.1, 0.5], [1.4, 0.38], [1.8, 0.25], [2.4, 0.12], [PI, 0.05]],
  perm: [[0, 0.79], [0.6, 0.74], [1.0, 0.56], [1.3, 0.38], [1.6, 0.26], [2.2, 0.08], [PI, 0.02]],
};
export type Hair = 'tidy' | 'part' | 'crew' | 'bald' | 'thin' | 'mop' | 'perm' | 'bob' | 'long' | 'tail' | 'plait' | 'bun' | 'curly' | 'wavy';
export function hair(d: Doll, k: Hair, flat = false) {
  const lk: Look = { s: P.hair, l: L.strand }, ck: Look = { s: P.hair, l: L.curls }, m = d.m, f = flat ? 0.35 : 1; // flat: squashed by a hat
  if (k === 'tidy') shell(d, LINE.short, (az, t, a) => (0.007 + 0.013 * ss(0.45, 0.9, t) * f + 0.006 * f * G(az - 0.3, 0.5) * ss(0.8, 0.95, t) + 0.004 * Math.sin(a) * ss(0.7, 1, t) * f), lk, { cols: 22 });
  else if (k === 'part') shell(d, LINE.short, (az, t, a) => 0.009 + (0.02 * ss(0.5, 0.92, t) + 0.01 * G(az, 0.7) * ss(0.78, 0.95, t) - 0.012 * G(a - PI - 0.62, 0.16) * ss(0.78, 0.9, t)) * f, lk, { cols: 26 });
  else if (k === 'crew') shell(d, LINE.crew, (_az, t) => 0.0025 + 0.007 * ss(0.6, 0.95, t), lk, {});
  else if (k === 'bald') shell(d, [[0, 0.99], [1.1, 0.9], [1.25, 0.6], [1.4, 0.42], [1.65, 0.5], [2, 0.36], [PI, 0.18]], (_az, t) => 0.01 * (1 - 0.5 * ss(0.5, 0.75, t)), lk, { top: (az) => 0.62 + 0.1 * ss(1.4, PI, az) });
  else if (k === 'thin') { shell(d, [[0, 0.9], [0.6, 0.93], [0.9, 0.86], [1.2, 0.58], [1.4, 0.42], [1.65, 0.5], [2, 0.36], [PI, 0.16]], (_az, t) => 0.006 + 0.004 * ss(0.8, 1, t), lk, {}); }
  else if (k === 'mop') shell(d, [[0, 0.7], [0.5, 0.69], [0.9, 0.66], [1.2, 0.5], [1.5, 0.42], [1.9, 0.32], [2.4, 0.2], [PI, 0.14]], (az, t, a) => 0.012 + (0.02 * ss(0.5, 0.9, t) + 0.006 * Math.sin(a * 5) * ss(0.4, 0.8, t) * (1 - ss(0.9, 1, t)) + 0.006 * G(az, 0.8) * (1 - ss(0.8, 0.95, t))) * f, lk, { cols: 26 });
  else if (k === 'perm') shell(d, LINE.perm, (_az, t) => (0.034 * f + 0.013 * ss(0.2, 0.6, t)) * (1 - 0.3 * ss(0.92, 1, t) * f), ck, { cols: 26, curl: 0.0055, rows: [0, 0.05, 0.13, 0.22, 0.32, 0.42, 0.52, 0.62, 0.72, 0.82, 0.92, 1] });
  else if (k === 'curly') shell(d, LINE.short, (_az, t) => 0.012 + 0.018 * ss(0.4, 0.85, t) * f, ck, { cols: 26, curl: 0.0045 });
  else {
    const vol = k === 'bob' || k === 'long' || k === 'wavy' ? (flat ? 0.004 : 0.014) : 0.006;
    shell(d, k === 'bob' ? [[0, 0.7], [0.55, 0.69], [0.85, 0.6], [1.1, 0.35], [1.4, 0.2], [2, 0.05], [PI, 0.02]] : LINE.fem, (az, t, a) => vol + (0.014 * ss(0.5, 0.9, t) - (k === 'bob' ? 0 : 0.008 * G(a - PI + 0.12, 0.09) * ss(0.8, 0.9, t))) * f + (k === 'wavy' ? 0.004 * f * Math.sin(a * 6 + t * 9) : 0) + 0.004 * G(az - 1.2, 0.3), lk, { cols: 24 });
    if (k === 'bob') curtain(d, 1.0, 0.5, d.hy(-0.02), 0.06);
    if (k === 'long' || k === 'wavy') curtain(d, 1.12, 0.5, d.to.y(k === 'long' ? 0.72 : 0.86), k === 'long' ? 0.12 : 0.3);
    const back = headPt(d, 0, 0.62), H = d.hs;
    if (k === 'tail') { const b: V3 = [0, d.hy(0.72), back[2] - 0.012 * H]; d.sk.swing = b; d.sk.swingHead = true; m.tube([b, [0, b[1] + 0.012, b[2] - 0.035 * H], [0, b[1] - 0.035, b[2] - 0.062 * H], [0, b[1] - 0.11, b[2] - 0.055 * H], [0, b[1] - 0.2, b[2] - 0.035 * H], [0, b[1] - 0.25, b[2] - 0.03 * H]], [0.014, 0.022, 0.03, 0.03, 0.018, 0.003], 8, [SWING, 1], lk, { cap: 2 }); if (d.hi) m.ball([0, b[1] + 0.003, b[2] - 0.012 * H], [0.02, 0.02, 0.011], 8, 4, wHead, { s: P.x1 }); }
    if (k === 'plait') {
      const b: V3 = [0, d.hy(0.2), headPt(d, 0, 0.2)[2] - 0.016 * H], n = d.pick(15, 9, 4), len = b[1] - d.to.y(0.12), zs = (y: number) => Math.min(b[2] * 0.96, d.to.z(0, y, false, 0.03)); d.sk.swing = b; d.sk.swingHead = true;
      m.tube(Array.from({ length: n }, (_, i): V3 => { const y = b[1] - (len * i) / (n - 1); return [0, y, i ? zs(y) : b[2]]; }), Array.from({ length: n }, (_, i): [number, number] => { const w = (0.027 - 0.012 * (i / n)) * (d.lod < 2 ? (i % 2 ? 1.12 : 0.82) : 1); return i === n - 1 ? [0.003, 0.003] : [w, w * 0.72]; }), 7, [SWING, 1], lk, { cap: 3 });
      if (d.hi) { m.ball([0, b[1] - len * 0.93, zs(b[1] - len * 0.93)], [0.017, 0.012, 0.014], 7, 3, [SWING, 1], { s: P.x1 }); }
    }
    if (k === 'bun') m.ball([0, d.hy(0.5), back[2] - 0.03 * H], [0.042 * H, 0.04 * H, 0.034 * H], 12, 7, wHead, lk, 0.75);
  }
}
/** Jasmine strung in the hair: round the bun, or in a bow across the back of the head. */
export function jasmine(d: Doll, bun: boolean) {
  const n = d.pick(15, 9, 5), z = headPt(d, 0, 0.62)[2] - 0.008 * d.hs;
  const p = Array.from({ length: n }, (_, i): V3 => {
    if (bun) { const a = (i / n) * PI * 2; return [Math.cos(a) * 0.041 * d.hs, d.hy(0.5) + Math.sin(a) * 0.04 * d.hs, z - 0.006]; }
    const e = (i / (n - 1)) * 2 - 1, h = headPt(d, e * 0.95, 0.5 + 0.1 * e * e), l = Math.hypot(h[0], h[2]), o = 0.02 * d.hs; return [h[0] + (h[0] / l) * o, h[1], h[2] + (h[2] / l) * o];
  });
  d.m.tube(p, p.map((_, i) => (i % 2 ? 0.0145 : 0.009) * d.hs), 5, wHead, { s: P.white }, bun ? { close: true } : { cap: 3 });
}
export function moustache(d: Doll, big = 1) {
  const p = headPt(d, PI, 0.27), H = d.hs * big;
  d.m.tube([[0.038 * H, p[1] - 0.012 * H, p[2] - 0.016 * H], [0.02 * H, p[1] - 0.001, p[2] + 0.001], [0, p[1] + 0.004 * H, p[2] + 0.004], [-0.02 * H, p[1] - 0.001, p[2] + 0.001], [-0.038 * H, p[1] - 0.012 * H, p[2] - 0.016 * H]], [0.002, 0.0068, 0.006, 0.0068, 0.002].map((v): [number, number] => [v * H, v * H * 0.9]), 6, wHead, { s: P.hair }, { up: [0, 0, 1], cap: 3 });
}
export function goatee(d: Doll) { if (d.lod > 1) return; const p = headPt(d, PI, 0.05); d.m.ball([0, p[1] - 0.004, p[2] - 0.006], [0.018 * d.hs, 0.019 * d.hs, 0.011 * d.hs], 8, 5, wHead, { s: P.hair }); }
export function bindi(d: Doll) { if (!d.hi) return; const p = headPt(d, PI, 0.6); d.m.ball([p[0], p[1], p[2]], [0.0045, 0.0045, 0.0022], 7, 3, wHead, { s: P.x2 }); }
export function glasses(d: Doll, look: Look = { s: P.dark }, dark = false) {
  if (!d.hi) return; const H = d.hs, y = d.hy(0.47), z = headPt(d, PI, 0.47)[2] + 0.012 * H, m = d.m;
  for (const s of sides) {
    const cx = sgn(s) * 0.0325 * H, ring = (r: number): V3[] => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * PI * 2; return [cx + Math.cos(a) * 0.0245 * r * H, y + Math.sin(a) * 0.019 * r * H, z - Math.abs(cx + Math.cos(a) * 0.0245 * H) ** 2 * 3.4]; });
    m.tube(ring(1), 0.0021 * H, 4, wHead, look, { close: true });
    if (dark) { const r = ring(1); m.grid(10, 2, true, (j, i, q) => { const p = r[j % 10], k = i ? 0 : 1; q.x = cx + (p[0] - cx) * k; q.y = y + (p[1] - y) * k; q.z = k ? p[2] : z - cx * cx * 3.2 + 0.002; }, wHead, { s: P.dark }); }
    const e = sgn(s) * 0.0565 * H; m.tube([[e, y + 0.004, z - e * e * 3.4], [sgn(s) * 0.0655 * H, y + 0.004, z - 0.03 * H], [sgn(s) * 0.074 * H, y, 0.01]], 0.0019 * H, 4, wHead, look);
  }
  m.tube([[0.0085 * H, y + 0.004, z], [0, y + 0.007, z + 0.002], [-0.0085 * H, y + 0.004, z]], 0.0019 * H, 4, wHead, look);
}

// ---------------------------------------------------------------- hats
const ring = (d: Doll, t: number, off: number, y: number, sh = 1): number[] => { const h = d.hs, w = curve(HEADT, t, 1), f = curve(HEADT, t, 2), b = curve(HEADT, t, 3); return [y, 0, 0.012 * h, w * h + off, f * h + off, b * h + off, sh]; };
export function songkok(d: Doll, look: Look, tall = 0.088, white = false) {
  const y = d.hy(0.77), o = 0.013; d.m.at([0, y, 0], [-0.06, 0, 0], () => {
    const g = (r: number[], dy: number) => { r[0] = dy; return r; };
    d.m.loft([g(ring(d, 0.72, o * 0.6, 0), -0.004), g(ring(d, 0.72, o, 0), 0), g(ring(d, 0.72, o * 0.9, 0), tall * 0.55), g(ring(d, 0.74, o * 0.45, 0), tall * 0.95), g(ring(d, 0.74, white ? -0.012 : 0.0, 0), tall)], { seg: 22, n: 2.25, w: wHead, look, cap: 2, keep: true, uv: 'wrap' });
  });
}
export function bucketHat(d: Doll, look: Look) {
  const y = d.hy(0.72), g = (off: number, dy: number, sh = 1) => ring(d, 0.7, off, y + dy, sh);
  d.m.loft([g(0.015, 0.002), g(0.016, 0.05), g(0.01, 0.077), g(-0.012, 0.09)], { seg: 20, w: wHead, look, cap: 2, uv: [0.2, 0.2] });
  d.m.loft([g(0.006, 0.006, 0.4), g(0.072, -0.036, 0.5)], { seg: 20, w: wHead, look, keep: true }); // underside
  d.m.loft([g(0.075, -0.037), g(0.074, -0.033), g(0.045, -0.012), g(0.012, 0.008)], { seg: 20, w: wHead, look, uv: [0.2, 0.2], keep: true });
}
/** Peak or visor: a curved tongue at the front, both sides drawn. */
function peak(d: Doll, y: number, off: number, len: number, drop: number, spread: number, look: Look, shine = 1) {
  const h = d.hs, n = d.pick(11, 7, 4), rows = d.pick(3, 3, 2), w = curve(HEADT, 0.7, 1) * h + off, f = curve(HEADT, 0.7, 2) * h + off;
  for (const under of [false, true]) d.m.grid(n, rows, false, (j, i, q) => { const a = PI - spread + (j / (n - 1)) * spread * 2, k = 1 - i / (rows - 1), e = Math.cos(((j / (n - 1)) * 2 - 1) * PI * 0.5) ** 0.6; q.x = w * Math.sin(a) * (1 + 0.06 * k); q.z = 0.012 * h - f * Math.cos(a) + len * k * e; q.y = y - drop * k * e - 0.35 * q.x * q.x + (under ? -0.004 : 0); q.sh = under ? 0.4 : shine; }, wHead, look, under);
}
export function cap(d: Doll, look: Look) {
  const y = d.hy(0.73), g = (t: number, off: number, dy: number) => ring(d, t, off, y + dy);
  d.m.loft([g(0.7, 0.012, 0), g(0.7, 0.012, 0.02), g(0.78, 0.012, 0.05), g(0.87, 0.011, 0.072), g(0.94, 0.008, 0.083), g(0.99, 0, 0.088)], { seg: 18, w: wHead, look, cap: 2 }); peak(d, y + 0.008, 0.013, 0.07, 0.022, 1.0, look);
}
export function policeCap(d: Doll) {
  const y = d.hy(0.76), g = (off: number, dy: number, sh = 1) => ring(d, 0.7, off, y + dy, sh);
  d.m.loft([g(0.012, 0), g(0.012, 0.032)], { seg: 20, w: wHead, look: { s: P.hat + 1 }, keep: true });
  d.m.loft([g(0.012, 0.03), g(0.042, 0.062), g(0.044, 0.072), g(0.02, 0.084), g(-0.02, 0.088)], { seg: 20, w: wHead, look: { s: P.hat }, cap: 2, keep: true }); peak(d, y + 0.004, 0.012, 0.045, 0.026, 0.95, { s: P.dark });
  const z = d.hs * (0.0915 + 0.012); d.m.box([0, y + 0.033, z + 0.02], [0.013, 0.016, 0.004], 0.003, wHead, { s: P.metal });
}
export function visor(d: Doll, look: Look) {
  const y = d.hy(0.7), g = (off: number, dy: number) => ring(d, 0.7, off, y + dy); d.m.loft([g(0.037, 0), g(0.038, 0.026)], { seg: 20, w: wHead, look, hem: 3, keep: true }); peak(d, y + 0.012, 0.037, 0.088, 0.03, 1.25, { ...look, s: look.s + 1 });
}
export function hardHat(d: Doll) {
  const y = d.hy(0.68), lk = { s: P.hat }, g = (t: number, off: number, dy: number, sh = 1) => ring(d, t, off, y + dy, sh);
  d.m.loft([g(0.7, 0.034, 0), g(0.7, 0.03, 0.006), g(0.72, 0.022, 0.012), g(0.75, 0.024, 0.045), g(0.83, 0.024, 0.078), g(0.91, 0.022, 0.1), g(0.98, 0.012, 0.113)], { seg: 20, w: wHead, look: lk, cap: 2, hem: 1 }); peak(d, y + 0.004, 0.028, 0.035, 0.008, 0.9, lk);
  if (d.hi) for (const x of [-0.022, 0, 0.022]) d.m.tube([-0.09, -0.05, 0, 0.05, 0.085].map((z): V3 => [x * d.hs, y + 0.114 - z * z * 5.4 - x * x * 8, z * d.hs + 0.008]), [0.004, 0.007, 0.008, 0.007, 0.004], 4, wHead, lk);
  chinStrap(d);
}
function chinStrap(d: Doll) { if (d.hi) d.m.tube([[0.075, 0.6], [0.069, 0.3], [0.045, 0.02], [0, -0.03], [-0.045, 0.02], [-0.069, 0.3], [-0.075, 0.6]].map(([x, t]): V3 => [x * d.hs * 1.03, d.hy(t), (0.015 + (0.6 - t) * 0.05) * d.hs]), 0.0045, 4, wHead, { s: P.dark }); }
export function motoHelmet(d: Doll) {
  const v = (az: number, t: number) => 0.03 + 0.006 * ss(0.3, 0.7, t) + 0.004 * G(az, 0.8);
  shell(d, [[0, 0.74], [0.6, 0.72], [0.95, 0.55], [1.15, 0.2], [1.4, 0.08], [2, 0.03], [PI, 0.02]], v, { s: P.hat }, { cols: 24, under: 0.004, lip: 0.95 }); chinStrap(d);
  if (d.hi) { // racing stripe over the top
    const c = d.hy(0.52), q = [[PI, 0.76], [PI, 0.86], [PI, 0.95], [0, 0.985], [0, 0.9], [0, 0.75], [0, 0.5], [0, 0.25], [0, 0.06]].map(([a, t]): V3 => { const h = headPt(d, a, t, { nose: 0 }), k = 0.0425 * d.hs, y = (h[1] - c) * 0.9, l = Math.hypot(y, h[2]); return [0, h[1] + (y / l) * k, h[2] + (h[2] / l) * k]; });
    d.m.strap(q, q.map((e): V3 => [0, e[1] - c, e[2]]), 0.05, wHead, { s: P.hat + 1 }, 0.003);
  }
  // clear visor flipped up on the brow
  const n = d.pick(11, 7, 4); for (const u of d.lod < 2 ? [false, true] : [false]) d.m.grid(n, 3, false, (j, i, q) => { const a = PI - 1.25 + (j / (n - 1)) * 2.5, t = 0.8 + i * 0.075, p = headPt(d, a, Math.min(0.9, t), { nose: 0 }), k = (0.046 + i * 0.012 - 0.03 * ss(0.75, 1, Math.abs(a - PI) / 1.25)) * d.hs, l = Math.hypot(p[0], p[2]); q.x = p[0] * (1 + k / l); q.z = p[2] * (1 + k / l); q.y = d.hy(t) + 0.018 - 0.012 * i; }, wHead, { s: P.dark }, u);
}
/** Headscarf: a face-framing hood, then a cape that falls over the shoulders and chest. */
export function tudung(d: Doll, look: Look, len = 0.52) {
  const face = [[0, 0.8], [0.3, 0.785], [0.55, 0.72], [0.74, 0.55], [0.84, 0.3], [0.9, 0.06], [1.0, 0], [PI, 0]];
  shell(d, face, (az, t) => 0.012 + 0.012 * ss(0.3, 0.9, t) + 0.01 * G(az - 0.9, 0.35), look, { cols: 28, under: 0.006, lip: 0.9 });
  const { to, hs: H, sk } = d, u = sk.u, y1 = to.y(len), yS = to.y(0.95), yN = d.hy(0.24), S = to.at(yS), rows: number[][] = [], n = d.pick(12, 8, 6), wide = sk.shX + 0.066 * u, wt = wTorso(d) as (x: number, y: number, z: number) => W;
  for (let i = 0; i <= n; i++) {
    const k = i / n, y = y1 + (yN - y1) * k, a = to.at(Math.min(y, yS)), lo = 1 - ss(y1, yS, y), o = 0.024 + 0.02 * lo, e = Math.max(0, (y - yS) / (yN - yS)), f = Math.max(a[1], S[1]); // above the shoulders the cloth hangs straight from the jaw, so no neck shows
    rows.push([y, 0, 0.004 * e, (Math.max(a[0] + o, wide) + 0.012 * lo) * (1 - e ** 1.25) + 0.069 * H * e ** 1.25, (f + o) * (1 - e) + 0.084 * H * e, (a[2] + o) * (1 - e) + 0.083 * H * e, 0.84 + 0.16 * Math.min(1, k * 2)]);
  }
  d.m.loft(rows, { seg: 26, w: (x, y, z) => { const k = ss(yS, d.hy(0.12), y), s = 0.5 * ss(0.09 * u, 0.19 * u, Math.abs(x)) * (1 - ss(yS, yS + 0.07 * u, y)); return k > 0.98 ? wHead : k > 0.02 ? [HEAD, k, CHEST, 1 - k] : s > 0.02 ? [CHEST, 1 - s, armB(x > 0 ? 0 : 1, SHH), s] : wt(x, y, z); }, look, hem: 1, uv: [0.3, 0.3], n: 2.15, keep: true, sag: (a, k) => (0.075 * G(a - PI, 0.95) + 0.05 * G(Math.min(a, 2 * PI - a), 0.8)) * (1 - k) ** 2, fold: (a, k) => 1 + 0.024 * Math.sin(a * 8 + 1) * (1 - k) * ss(0, 0.3, k + 0.15) });
}

// ---------------------------------------------------------------- trunk
export interface TopOpt { look: Look; hem?: number; off?: number; flare?: number; sleeve?: number; loose?: number; top?: number; neck?: number; sleeveLook?: Look; tile?: number; noHem?: boolean; fold?: number }
/** Shirt, blouse, tunic. hem and top are torso heights (0 hip, 1 shoulder); sleeve 0..1 of the arm. */
export function top(d: Doll, o: TopOpt) {
  const { m, to } = d, hem = o.hem ?? -0.12, off = o.off ?? 0.009, up = o.top ?? 1.15, tuck = hem > 0.1 && hem < 0.4, ts = (tuck ? [hem, hem + 0.04, hem + 0.064, hem + 0.12, 0.45, 0.58, 0.72, 0.86, 0.96, 1.03, 1.08, 1.13, up] : [...(hem < -0.3 ? [hem, hem * 0.7, hem * 0.4, -0.05] : [hem, hem + (0.12 - hem) * 0.4]), 0.12, 0.25, 0.4, 0.58, 0.72, 0.86, 0.96, 1.03, 1.08, 1.13, up]).filter((t, i, a) => t >= hem && t <= up && (i === 0 || t > a[i - 1] + 0.015 || t === up));
  const low = d.sk.hipY - 0.03 * d.sk.u, ws = wSkirt(d) as (x: number, y: number, z: number) => W, wt = wTorso(d) as typeof ws, w0: Skin = hem < -0.25 ? (x, y, z) => (y > d.sk.hipY + 0.05 * d.sk.u ? wt(x, y, z) : ws(x, y, z)) : wt;
  const rows = ts.map((t) => { const y = to.y(t), a = to.at(Math.max(y, low)), k = tuck && t < hem + 0.05 ? 0.002 : off * (t > 1 ? 1 - 0.45 * ss(1, 1.12, t) : 1) + (o.flare ?? 0) * (1 - ss(hem, 0.45, t)) + (tuck ? 0.009 * G(t - hem - 0.12, 0.09) : 0.009 * (1 - ss(0.2, 0.5, t))), w = o.neck && t === up ? o.neck : 0; return [y, 0, 0, a[0] + k + w, a[1] + k + w, a[2] + k + w, 0.86 + 0.14 * ss(0.3, 0.7, t)]; });
  m.loft(rows, { seg: 20, n: 2.35, w: w0, look: o.look, uv: o.tile ? [o.tile, o.tile] : 'wrap', hem: tuck || o.noHem ? 0 : 1, fold: o.fold ? (a, k) => 1 + o.fold! * Math.sin(a * 10) * (1 - k) ** 2 : undefined });
  if (o.sleeve) for (const s of sides) sleeve(d, s, o.sleeve, o.loose ?? 0.006, o.sleeveLook ?? { s: o.look.s, l: o.tile ? o.look.l : L.plain }, o.tile);
}
const limbR = (d: Doll) => (d.b.arm ?? 1) * d.sk.u * (d.b.female ? 0.86 : 1);
export function sleeve(d: Doll, side: number, len: number, loose: number, look: Look, tile = 0) {
  const s = d.sk, r = limbR(d), x = sgn(side) * s.shX, u = s.u, end = s.shY + 0.0 - len * (s.shY - s.wriY), q = loose, R: number[][] = [];
  const add = (y: number, a: number, f = a, b = a, sh = 1) => R.push([y, x, 0, a, f, b, sh]);
  add(s.shY + 0.038 * u, 0.01); add(s.shY + 0.032 * u, 0.028 * r); add(s.shY + 0.012 * u, 0.047 * r + q * 0.5); add(s.shY - 0.022 * u, 0.053 * r + q * 0.7, 0.056 * r + q, 0.056 * r + q); add(s.shY - 0.08 * u, 0.049 * r + q, 0.053 * r + q);
  if (len < 0.62) { add((s.shY - 0.08 * u + end) / 2, 0.047 * r + q * 1.2); add(end, 0.046 * r + q * 1.7); }
  else { add(s.elbY + 0.09 * u, 0.044 * r + q); add(s.elbY + 0.03 * u, 0.041 * r + q); add(s.elbY, 0.041 * r + q, 0.039 * r + q, 0.044 * r + q); add(s.elbY - 0.035 * u, 0.042 * r + q, 0.044 * r + q); add(s.elbY - 0.1 * u, 0.039 * r + q); add(end + 0.03 * u, 0.03 * r + q * 1.2); add(end, 0.028 * r + q * 1.15); }
  const w = wArm(d, side) as (x: number, y: number, z: number) => W;
  d.m.loft(R, { seg: 11, w: (x, y, z) => w(x, Math.max(y, s.wriY + 0.05 * u), z), look, hem: 2, cap: 1, uv: tile ? [tile, tile] : undefined }); // a cuff stays with the forearm when the hand bends
}
/** Bare arm from the shoulder (bare = true) or from inside a sleeve down to the wrist. */
export function arm(d: Doll, side: number, from: number, look: Look = { s: P.skin }) {
  const s = d.sk, r = limbR(d), x = sgn(side) * s.shX, u = s.u, R: number[][] = [], y0 = s.shY - from * (s.shY - s.wriY), add = (y: number, a: number, f = a, b = a) => { if (from > 0 && y > y0 + 0.02) R.length = 0; R.push([y, x, 0, a, f, b, 1]); }; // starts a little way up inside the sleeve
  add(s.shY + 0.036 * u, 0.01); add(s.shY + 0.03 * u, 0.026 * r); add(s.shY + 0.012 * u, 0.044 * r); add(s.shY - 0.022 * u, 0.05 * r, 0.052 * r); add(s.shY - 0.08 * u, 0.045 * r, 0.048 * r);
  add(s.shY - 0.15 * u, 0.0415 * r, 0.045 * r); add(s.elbY + 0.05 * u, 0.0375 * r); add(s.elbY, 0.036 * r, 0.034 * r, 0.038 * r); add(s.elbY - 0.045 * u, 0.0385 * r, 0.04 * r); add(s.elbY - 0.1 * u, 0.036 * r, 0.037 * r); add(s.elbY - 0.17 * u, 0.028 * r, 0.03 * r); if (look.s === P.skin) { add(s.wriY + 0.02 * u, 0.0205 * r, 0.027 * r); add(s.wriY - 0.012 * u, 0.02 * r, 0.028 * r); } else add(s.wriY, 0.0235 * r, 0.032 * r); // an arm sleeve ends in a clean edge above the hand
  d.m.loft(R, { seg: 10, w: wArm(d, side), look, cap: from > 0 ? 0 : 1 });
}
/** Hand hanging down, palm to the thigh, thumb forward. */
export function hand(d: Doll, side: number, look: Look = { s: P.skin }, fine = false) {
  const s = d.sk, u = s.u * (d.b.female ? 0.92 : 1.02) * (d.b.h < 1.4 ? 1.12 : 1), x = sgn(side) * s.shX, y = s.wriY, m = d.m, B = (b: number) => armB(side, b), med = -sgn(side);
  m.loft([[y + 0.012 * u, x, 0, 0.0185 * u, 0.026 * u], [y - 0.02 * u, x, 0, 0.019 * u, 0.031 * u], [y - 0.05 * u, x, 0.001, 0.0185 * u, 0.0395 * u, 0.037 * u], [y - 0.078 * u, x, 0, 0.016 * u, 0.0405 * u, 0.038 * u], [y - 0.094 * u, x, 0, 0.0115 * u, 0.037 * u, 0.035 * u]], { seg: 10, n: 2.6, w: (_x, yy) => { const k = ss(y + 0.012 * u, y - 0.012 * u, yy); return [B(FOR), 1 - k, B(HND), k]; }, look, cap: 2, keep: true });
  const seg = fine ? 7 : 5;
  if (!d.hi) { // a mitten, with the pointing finger and the thumb apart until far off
    const far = d.lod > 1; m.loft([[y - 0.085 * u, x, far ? 0 : -0.01 * u, 0.012 * u, (far ? 0.036 : 0.027) * u], [y - 0.165 * u, x + med * 0.01 * u, far ? 0 : -0.01 * u, 0.007 * u, (far ? 0.026 : 0.022) * u]], { seg: 7, w: [B(FG1), 1], look, cap: 2 }); if (far) return;
    m.tube([[x, y - 0.082 * u, 0.0295 * u], [x + med * 0.013 * u, y - 0.159 * u, 0.028 * u]], [0.0095 * u, 0.006 * u], 5, [B(IDX), 1], look, { cap: 2 }); m.tube([[x + med * 0.004 * u, y - 0.018 * u, 0.018 * u], [x + med * 0.014 * u, y - 0.065 * u, 0.054 * u], [x + med * 0.016 * u, y - 0.094 * u, 0.055 * u]], [0.013 * u, 0.011 * u, 0.006 * u], 5, [B(HND), 1], look, { cap: 2 }); return;
  }
  for (const [z, len, r, b1, b2] of [[0.0295, 0.069, 0.0093, IDX, IDX], [0.0098, 0.078, 0.0096, FG1, FG2], [-0.0098, 0.072, 0.0092, FG1, FG2], [-0.0285, 0.056, 0.008, FG1, FG2]] as number[][]) {
    const z0 = z * u, pts: V3[] = [[x, y - 0.082 * u, z0], [x + med * 0.002, y - 0.1 * u, z0 * 1.02], [x + med * 0.005 * u, y - (0.09 + len * 0.52) * u, z0], [x + med * 0.012 * u, y - (0.09 + len * 0.86) * u, z0 * 0.94], [x + med * 0.017 * u, y - (0.09 + len) * u, z0 * 0.92]];
    m.tube(pts, [r, r, r * 0.95, r * 0.82, r * 0.42].map((v) => v * u), seg, (_x, yy) => { const k = ss(y - 0.112 * u, y - 0.14 * u, yy), h = ss(y - 0.098 * u, y - 0.082 * u, yy); return b1 === b2 ? [B(b1), 1 - h, B(HND), h] : [B(b1), (1 - k) * (1 - h), B(b2), k, B(HND), h]; }, look, { cap: 2 });
  }
  m.tube([[x + med * 0.004 * u, y - 0.018 * u, 0.018 * u], [x + med * 0.01 * u, y - 0.042 * u, 0.043 * u], [x + med * 0.014 * u, y - 0.069 * u, 0.055 * u], [x + med * 0.016 * u, y - 0.094 * u, 0.055 * u]], [0.013, 0.0125, 0.0105, 0.0055].map((v) => v * u), seg, [B(HND), 1], look, { cap: 2 });
}
export function arms(d: Doll, from: number, o: { glove?: Look; fine?: boolean; under?: Look } = {}) { for (const s of sides) { if (from < 0.94) arm(d, s, from, o.under); hand(d, s, o.glove, o.fine); } }
/** Folded collar, or a stand collar. open = gap at the throat (rad). */
export function collar(d: Doll, look: Look, o: { h?: number; open?: number; wide?: number; stand?: boolean } = {}) {
  const n = d.pick(17, 11, 6), u = d.sk.u, a0 = o.open ?? 0.22, y0 = d.to.y(1.13), hh = (o.h ?? 0.034) * u, r = (d.b.female ? 0.05 : 0.0585) * u * (0.6 + 0.4 * (d.b.w ?? 1)), wd = o.wide ?? 0.02;
  d.m.grid(n, o.stand ? 4 : 5, false, (j, i, q) => {
    const a = -(PI - a0) + (j / (n - 1)) * 2 * (PI - a0), e = Math.abs(a) / (PI - a0), fr = ss(0.55, 1, e), k = o.stand ? [-0.7, 1, 0.97, 0][i] : [0, 1, 1.05, 0.45, -0.6 + 0.55 * Math.sin(e * PI) ** 2][i] /* shorter over the shoulders, where straps run */, out = o.stand ? [0.012, 0.005, 0.001, 0.001][i] : [0.006, 0.003, 0.008, 0.017, wd + 0.008 + 0.014 * fr][i];
    q.x = (r + out) * Math.sin(a) * 1.04; q.z = -(r + out) * Math.cos(a) - 0.008 + 0.012 * e; q.y = y0 + 0.006 + hh * k + (0.016 - 0.03 * ss(0.3, 1, e)) * u; q.sh = o.stand ? (i > 1 ? 0.6 : 1) : [0.7, 0.9, 1, 1, 0.74][i];
    if (o.stand ? i < 2 : i > 2) { const [w, f, b] = d.to.at(q.y), m = 0.0215, c = (Math.abs(q.x) / (w + m)) ** 2.35 + (Math.abs(q.z) / ((q.z > 0 ? f : b) + m)) ** 2.35; if (c < 1) { const s = c ** (-1 / 2.35); q.x *= s; q.z *= s; } } // never inside the shirt
  }, (_x, y) => { const k = 0.35 * ss(d.to.y(1.12), d.hy(0.1), y); return [CHEST, 1 - k, HEAD, k]; }, look, !o.stand);
}
export function belt(d: Doll, t = 0.222, look: Look = { s: P.dark }, buckle = true) {
  const a = d.to.at(d.to.y(t)), h = 0.017 * d.sk.u, y = d.to.y(t), o = 0.0125; d.m.loft([[y - h, 0, 0, a[0] + o, a[1] + o, a[2] + o, 0.8], [y - h, 0, 0, a[0] + o + 0.002, a[1] + o + 0.002, a[2] + o + 0.002], [y + h, 0, 0, a[0] + o + 0.002, a[1] + o + 0.002, a[2] + o + 0.002], [y + h, 0, 0, a[0], a[1], a[2], 0.7]], { seg: 20, n: 2.35, w: wTorso(d), look, keep: true });
  if (buckle && d.hi) d.m.box([0, y, a[1] + o + 0.004], [0.021, 0.016, 0.004], 0.003, wTorso(d), { s: P.metal });
}

// ---------------------------------------------------------------- legs
export interface LegOpt { look: Look; waist?: number; to?: number; wide?: number; hem?: number; tile?: number; off?: number }
/** Trousers or shorts. to: height of the hem as a fraction of the leg (0 floor, 1 hip); wide: extra room at the hem. */
export function trousers(d: Doll, o: LegOpt) {
  const { sk: s, to, m } = d, u = s.u, th = d.b.thigh ?? 1, off = o.off ?? 0.005, wt = o.waist ?? 0.24, yE = s.hipY * (o.to ?? 0.075), wide = o.wide ?? 0.012, uv: [number, number] | undefined = o.tile ? [o.tile, o.tile] : undefined;
  const rows = [[-0.13, 0.72, 0.42, 0.55], [-0.06, 0.9, 0.72, 0.82], [0.02, 0.98, 0.93, 0.96], [0.09, 1, 1, 1], [0.16, 1, 1, 1], [wt, 1, 1, 1]].map(([t, kw, kf, kb]) => { const y = to.y(t), a = to.at(y); return [y, 0, 0, a[0] * kw + off, a[1] * kf + off, a[2] * kb + off, 1]; });
  const j = to.at(s.hipY + 0.02 * u), J = [j[0] - s.hipX, j[1] * 0.9, j[2] * 0.9]; // the thigh starts as wide and deep as the seat, and both are lit as one shape there
  const flow = (x: number, y: number, z: number, nx: number, nz: number): [number, number] => { const k = ss(s.hipY - 0.13 * u, s.hipY - 0.02 * u, y), D = z > 0 ? j[1] : j[2], ax = (Math.sign(x) * (Math.abs(x) / j[0]) ** 1.35) / j[0], az = (Math.sign(z) * (Math.abs(z) / D) ** 1.35) / D, l = Math.hypot(ax, az) || 1, m = Math.hypot(nx, nz) || 1; return [(nx / m) * (1 - k) + (ax / l) * k, (nz / m) * (1 - k) + (az / l) * k]; };
  m.loft([[s.hipY - 0.085 * u, 0, -0.012, 0.07 * u, 0.02 * u, 0.04 * u, 0.35], ...rows], { seg: 20, n: 2.35, w: wTorso(d), look: { ...o.look, l: o.tile ? o.look.l : L.plain }, cap: 1, uv, flow: (x, y, z, nx, nz) => (y < s.hipY - 0.07 * u ? null : flow(x, y, z, nx, nz)) });
  for (const side of sides) {
    const x = sgn(side) * s.hipX, R: number[][] = [], k = th * u * (d.b.female ? 1.02 : 1), add = (y: number, a: number, f: number, b: number, z = 0, sh = 1) => { if (y > yE + 0.02) R.push([y, x, z, a, f, b, sh]); };
    const w = (y: number) => wide * ss(s.hipY, yE, y);
    add(s.hipY + 0.085 * u, J[0] * 0.6, J[1] * 0.75, J[2] * 0.75); add(s.hipY + 0.05 * u, J[0] * 0.95, J[1] * 0.97, J[2] * 0.97); add(s.hipY, J[0] + off, J[1] + off * 0.6, J[2] + off * 0.6); add(s.hipY - 0.06 * u, (J[0] + off + 0.0835 * k) / 2, (J[1] + 0.096 * k) / 2, (J[2] + 0.106 * k) / 2);
    for (const [f, a, fr, b, z] of [[0.3, 0.078, 0.086, 0.092, 0], [0.62, 0.067, 0.071, 0.071, 0.004], [0.86, 0.059, 0.062, 0.059, 0.006]]) { const y = s.hipY + (s.kneeY - s.hipY) * f; add(y, a * k + w(y), fr * k + w(y), b * k + w(y), z); }
    add(s.kneeY, 0.056 * k + w(s.kneeY), 0.06 * k + w(s.kneeY), 0.056 * k + w(s.kneeY), 0.005);
    for (const [f, a, fr, b, z] of [[0.16, 0.054, 0.056, 0.058, 0], [0.4, 0.052, 0.052, 0.062, -0.006], [0.7, 0.046, 0.047, 0.052, -0.006]]) { const y = s.kneeY + (s.ankY - s.kneeY) * f; add(y, a * k + w(y), fr * k + w(y), b * k + w(y), z); }
    const lower = yE < s.kneeY - 0.05, eb = lower ? 0.044 : 0.066 - 0.012 * ss(s.hipY * 0.8, s.kneeY, yE); add(yE + 0.021, eb * k + wide, eb * k + wide + (lower ? 0.004 : 0), eb * k + wide + 0.002, lower ? -0.002 : 0); R.push([yE, x, lower ? 0.002 : 0, eb * k + wide, eb * k + wide + (lower ? 0.006 : 0), eb * k + wide, 0.95]);
    m.loft(R, { seg: 12, w: wLeg(d, side), look: o.look, hem: 2, uv: uv ?? 'wrap', flow });
  }
}
/** Bare or stockinged leg from `from` (fraction of hip height) to the ankle. */
export function shins(d: Doll, from: number, look: Look = { s: P.skin }, to = 0) {
  const s = d.sk, u = s.u, k = (0.45 + 0.55 * (d.b.thigh ?? 1)) * u * (d.b.female ? 0.95 : 1), y0 = s.hipY * from;
  for (const side of sides) {
    const x = sgn(side) * s.hipX, K = (f: number) => s.kneeY + (s.ankY - s.kneeY) * f, R = [[s.kneeY + 0.2 * u, 0.066, 0.069, 0.069, 0.002], [s.kneeY + 0.09 * u, 0.056, 0.06, 0.058, 0.005], [s.kneeY + 0.02 * u, 0.05, 0.055, 0.05, 0.006], [K(0.1), 0.048, 0.05, 0.051, 0.002], [K(0.32), 0.049, 0.046, 0.062, -0.006], [K(0.6), 0.04, 0.038, 0.05, -0.008], [K(0.85), 0.031, 0.031, 0.036, -0.008], [K(1), 0.031, 0.032, 0.036, -0.008], [s.ankY - 0.02 * u, 0.03, 0.036, 0.036, -0.004]].filter((r) => r[0] <= y0 + 0.05 * u && r[0] >= to);
    if (look.s !== P.skin) R.splice(-2, 2, [s.ankY + 0.035 * u, 0.037, 0.038, 0.042, -0.008]); // leggings end above the ankle
    d.m.loft(R.map((r) => [r[0], x, r[4], r[1] * k, r[2] * k, r[3] * k, r[0] > y0 - 0.02 ? 0.6 : 1]), { seg: 10, w: wLeg(d, side), look });
  }
}
export interface SkirtOpt { look: Look; from?: number; to: number; flare?: number; tile?: number; fold?: number; folds?: number; slim?: number }
/** Skirt, sarong, sari: one tube round both legs. to = hem height, fraction of hip height. */
/** A skirt, dhoti or sarong, closed underneath: nobody can look up it, whatever the pose. */
export function skirt(d: Doll, o: SkirtOpt) {
  d.sk.skirt = true;
  const { sk: s, to } = d, yE = s.hipY * o.to, yT = to.y(o.from ?? 0.24), n = d.pick(11, 7, 3), hipR = to.at(s.hipY - 0.03 * s.u), R: number[][] = [], fl = o.flare ?? 0.02, slim = o.slim ?? 0.02;
  for (let i = 0; i <= n; i++) { const y = yE + (yT - yE) * (i / n), a = to.at(Math.max(y, s.hipY - 0.03 * s.u)), k = y > s.hipY - 0.03 * s.u ? 0 : (s.hipY - 0.03 * s.u - y) / (s.hipY - 0.03 * s.u), e = 0.008 + fl * k; R.push([y, 0, 0.004, (k ? hipR[0] - slim * Math.sin(Math.min(1, k * 1.4) * PI * 0.5) : a[0]) + e, (k ? hipR[1] - slim * 0.25 * k : a[1]) + e, (k ? hipR[2] - (slim * 0.6 + 0.018) * ss(0, 0.5, k) : a[2]) + e, 0.82 + 0.18 * (i / n)]); }
  const f = o.fold ?? 0.02, c = o.folds ?? 9;
  d.m.loft(R, { seg: 24, n: 2.3, w: wSkirt(d), look: o.look, uv: o.tile ? [o.tile, o.tile] : 'wrap', hem: 1, keep: true, fold: f ? (a, k) => 1 + f * Math.sin(a * c) * (1 - k) ** 1.4 : undefined });
  const b = R[0]; d.m.loft([[b[0] + 0.01, 0, b[2], b[3] - 0.004, b[4] - 0.004, b[5] - 0.004]], { seg: 24, n: 2.3, w: wSkirt(d), look: { s: o.look.s, sh: 0.12 }, cap: 1, keep: true });
}

// ---------------------------------------------------------------- feet
const footW = (d: Doll, side: number): Skin => { const s = d.sk; return (_x, _y, z) => { const k = ss(s.ballZ - 0.012, s.ballZ + 0.022, z); return [legB(side, FOT), 1 - k, legB(side, TOE), k]; }; };
/** outline from heel round the outer side to the toes and back; grow in metres */
function outline(d: Doll, side: number, grow: number, toe = 1): [number, number][] {
  const s = d.sk, k = s.u * (d.b.female ? 0.9 : 1), x0 = sgn(side) * s.hipX, z = (v: number) => (v < 0 ? (v / 0.055) * s.heelZ : (v / 0.185) * s.footL), o: [number, number][] = [];
  const O = [[0.0, -0.055], [0.02, -0.048], [0.032, -0.025], [0.034, 0.02], [0.041, 0.07], [0.047, 0.108], [0.043, 0.14], [0.03, 0.166 * toe], [0.008, 0.183 * toe]], I = [[-0.02, 0.187 * toe], [-0.036, 0.17 * toe], [-0.041, 0.13], [-0.038, 0.1], [-0.028, 0.05], [-0.03, -0.02], [-0.02, -0.047]];
  for (const [a, b] of d.pick([...O, ...I], [O[0], O[2], O[4], O[5], O[7], O[8], I[1], I[2], I[4], I[5]], [O[0], O[5], O[8], I[2]])) o.push([a * k, z(b)]); // outer side is away from the other foot
  const g = o.map(([a, b]): [number, number] => { const l = Math.hypot(a, b - z(0.06)) || 1; return [x0 + sgn(side) * (a + (a / l) * grow), b + ((b - z(0.06)) / l) * grow]; });
  return side ? g.reverse() : g;
}
/** Shoe or bare foot above the sole: the outline rises and closes on the ankle at the back and on the centre line over the instep. */
function upper(d: Doll, side: number, y0: number, look: Look, o: { grow?: number; ankle?: number; toeH?: number; r?: number; toe?: number } = {}) {
  const s = d.sk, u = s.u, out = outline(d, side, o.grow ?? 0, o.toe), n = out.length, x0 = sgn(side) * s.hipX, top = (o.ankle ?? 1) * s.ankY, r = (o.r ?? 0.034) * u, th = (o.toeH ?? 0.026) * u, zf = s.footL, rows = d.pick(7, 5, 3);
  d.m.grid(n, rows + 1, true, (j, i, q) => {
    const k = Math.min(1, i / (rows - 1)), [px, pz] = out[j % n], f = ss(-0.01, zf, pz), full = th + (top - th) * (1 - ss(0.02, 0.8, f)), w = ss(0.12, 0.5, f), a = Math.atan2(px - x0, pz + 0.004), e = k ** 1.6;
    const cx = x0 + (px - x0) * 0.22, cz = Math.min(pz * 0.93, zf - 0.03 * u), tx = (x0 + Math.sin(a) * r) * (1 - w) + cx * w, tz = (-0.005 + Math.cos(a) * r * 1.08) * (1 - w) + cz * w, end = i === rows ? 0.0 : 1;
    q.x = x0 + (px + (tx - px) * e - x0) * end; q.z = pz + (tz - pz) * e; if (!end) q.z = q.z * w - 0.005 * (1 - w); q.y = y0 + (full - y0) * Math.sin(k * PI * 0.5) + (end ? 0 : 0.003); q.sh = 0.75 + 0.25 * k;
  }, footW(d, side), look);
}
export type Shoe = 'slipper' | 'sandal' | 'shoe' | 'sneaker' | 'boot' | 'flat';
export function feet(d: Doll, k: Shoe, o: { sock?: Look; upper?: Look } = {}) {
  const m = d.m, u = d.sk.u, s = d.sk;
  for (const side of sides) {
    const w = footW(d, side), x0 = sgn(side) * s.hipX, st = k === 'sneaker' ? 0.026 : k === 'boot' ? 0.028 : k === 'shoe' ? 0.02 : k === 'flat' ? 0.012 : 0.017;
    m.slab(outline(d, side, k === 'slipper' || k === 'sandal' ? 0.007 : 0.005), 0, st * u, w, { s: P.sole });
    if (k === 'slipper' || k === 'sandal') {
      upper(d, side, st * u, o.sock ?? { s: P.skin }, { ankle: 1.05, toeH: 0.034, r: 0.033, toe: 0.97 });
      const zt = s.ballZ + 0.024 * u, yy = (z: number) => 0.045 * u + (0.02 * u * (zt - z)) / 0.1, B = (p: V3[], r: number) => m.tube(p, [r * 0.6, r, r, r * 0.7].map((v): [number, number] => [v, v * 0.4]), 4, w, { s: P.shoe }, { up: [0, 1, 0] });
      if (k === 'slipper') for (const e of [-1, 1]) B([[x0 - sgn(side) * 0.01 * u, 0.042 * u, zt], [x0 + e * 0.022 * u, yy(zt - 0.025) + 0.012 * u, zt - 0.03 * u], [x0 + e * 0.04 * u, 0.042 * u, zt - 0.065 * u], [x0 + e * 0.041 * u, 0.012 * u, zt - 0.08 * u]], 0.008 * u);
      else for (const [z, h] of [[s.ballZ + 0.005, 0.048], [s.ballZ - 0.055 * u, 0.068]]) m.tube([-1, -0.75, -0.35, 0.05, 0.45, 0.8, 1].map((e): V3 => [x0 + sgn(side) * e * 0.046 * u, (0.012 + h * Math.cos(e * 1.45) ** 0.7) * u, z]), Array.from({ length: 7 }, (): [number, number] => [0.016 * u, 0.0035 * u]), 4, w, { s: P.shoe }, { up: [0, 1, 0] });
    } else if (k === 'flat') { if (d.lod < 2) upper(d, side, st * u, { s: P.skin }, { ankle: 1, toeH: 0.028 }); upper(d, side, st * u, { s: P.shoe }, { ankle: 0.5, toeH: 0.034, grow: 0.003, r: 0.052 }); }
    else { const b = k === 'boot'; upper(d, side, st * u, o.upper ?? { s: P.shoe }, { ankle: b ? 1.25 : k === 'sneaker' ? 1.0 : 0.95, toeH: b ? 0.05 : 0.042, grow: b ? 0.005 : 0.001, r: b ? 0.05 : 0.043 }); if (d.hi && k === 'sneaker') m.slab(outline(d, side, 0.0065), 0.008 * u, 0.018 * u, w, { s: P.x3 }); }
    if (k === 'boot') m.loft([[s.ankY * 0.85, x0, -0.004, 0.05 * u, 0.052 * u, 0.052 * u], [s.ankY * 1.3, x0, -0.005, 0.047 * u, 0.049 * u, 0.052 * u], [s.ankY * 2.6, x0, -0.007, 0.054 * u, 0.054 * u, 0.062 * u], [s.ankY * 3.1, x0, -0.007, 0.057 * u, 0.057 * u, 0.065 * u]], { seg: 11, w: wLeg(d, side), look: { s: P.shoe }, hem: 2 });
  }
}
export function socks(d: Doll, h: number, look: Look) { for (const side of sides) { const s = d.sk, x = sgn(side) * s.hipX, u = s.u, k = u * (0.5 + 0.5 * (d.b.thigh ?? 1)); d.m.loft([[s.ankY - 0.015, x, -0.005, 0.036 * k, 0.038 * k, 0.041 * k], [s.ankY + 0.03, x, -0.008, 0.0355 * k, 0.036 * k, 0.041 * k], [s.ankY + h, x, -0.008, 0.041 * k, 0.041 * k, 0.047 * k], [s.ankY + h + 0.004, x, -0.008, 0.034 * k, 0.034 * k, 0.04 * k, 0.6]], { seg: 9, w: wLeg(d, side), look }); } }

// ---------------------------------------------------------------- worn things
/** A path over one shoulder: up the front, over, down the back. Gives points and outward normals for strap(). */
export function over(d: Doll, x: (k: number) => number, yF: number, yB: number, off: number, n = 6): [V3[], V3[]] {
  const { to } = d, p: V3[] = [], q: V3[] = [], xt = x(0.5); let yt = to.y(1.2); while (to.at(yt)[0] + off * 0.5 < Math.abs(xt)) yt -= 0.004;
  for (let i = 0; i <= n; i++) { const k = i / n, xx = x(k * 0.5), y = yF + (yt - 0.02 - yF) * k; p.push([xx, y, to.z(xx, y, true, off)]); q.push([xx * 1.5, 0.25 * k * k * 3, 1]); }
  const zt = (to.z(xt, yt - 0.02, true, off) + to.z(xt, yt - 0.02, false, off)) / 2; p.push([xt, yt + off * 0.8 - 0.009, zt]); q.push([xt * 2, 1, 0]);
  for (let i = 0; i <= n; i++) { const k = i / n, xx = x(0.5 + k * 0.5), y = yt - 0.02 + (yB - yt + 0.02) * k; p.push([xx, y, to.z(xx, y, false, off)]); q.push([xx * 1.5, 0.25 * (1 - k) ** 2 * 3, -1]); }
  return [p, q];
}
export function sash(d: Doll, x: (k: number) => number, yF: number, yB: number, off: number, w: number, look: Look, n = 6, thick = 0.006) { const [p, q] = over(d, x, yF, yB, off, d.pick(n, Math.min(n, 4), 2)); d.m.strap(p, q, w, wTorso(d), look, thick); }
/** Backpack with two straps. h and w in metres; laju = big square delivery box. */
export function backpack(d: Doll, h: number, w: number, dp: number, look: Look, o: { y?: number; pocket?: boolean; face?: Look; straps?: Look; bev?: number } = {}) {
  const { m, to } = d, y = to.y(o.y ?? 0.66), z = to.z(0, y, false, 0.012) - dp, wt: W = [CHEST, 1];
  m.at([0, y, z], [0.03, PI, 0], () => { m.box([0, 0, 0], [w, h, dp], o.bev ?? 0.035, wt, look, o.face); if (o.pocket && d.lod < 2) { m.box([0, -h * 0.42, dp + 0.012], [w * 0.74, h * 0.4, 0.028], 0.018, wt, { ...look, sh: 0.88 }); m.tube([[-0.035, h - 0.004, -0.02], [-0.02, h + 0.03, -0.02], [0.02, h + 0.03, -0.02], [0.035, h - 0.004, -0.02]], 0.006, 4, wt, { s: P.dark }); for (const s of [-1, 1]) m.box([s * (w + 0.008), -h * 0.55, 0], [0.012, h * 0.3, dp * 0.6], 0.008, wt, { ...look, sh: 0.8 }); } });
  for (const s of sides) sash(d, (k) => sgn(s) * (0.68 - 0.06 * Math.sin(k * PI) + 0.06 * (1 - k)) * d.sk.shX, to.y(0.4), to.y(0.8), 0.027, 0.05 * d.sk.u, o.straps ?? { ...look, sh: 0.8 }, 6, 0.009); // over the collar, not through it
}
/** Strap across the body from one shoulder to the other hip, with a pouch or bag. */
export function crossbody(d: Doll, side: number, look: Look, size: V3, o: { t?: number; strap?: Look; z?: number; back?: boolean } = {}) {
  const { to, m } = d, g = sgn(side), t = o.t ?? 0.02, y = to.y(t), a = to.at(y), x = -g * (a[0] + size[2] * 0.6), X = (k: number) => g * d.sk.shX * 0.68 * Math.sin(k * PI) - g * a[0] * 0.96 * Math.abs(Math.cos(k * PI)) ** 1.1;
  sash(d, X, to.y(t + 0.22), to.y(t + 0.22), 0.016, 0.03, o.strap ?? look, 8, 0.004);
  m.at([x, y, o.z ?? 0.0], [0, -g * PI * 0.5, 0], () => { m.box([0, 0, 0], size, 0.018, [PELV, 1], look); if (d.hi) m.box([0, size[1] * 0.35, size[2]], [size[0] * 0.98, size[1] * 0.6, 0.008], 0.007, [PELV, 1], { ...look, sh: 0.86 }); });
}
export function lanyard(d: Doll, look: Look, low = 0.5, card = true) {
  const { to, m } = d, c: Skin = (_x, y) => { const k = ss(to.y(1.0), to.y(low + 0.15), y); return [CHEST, 1 - k, SWING, k]; }, y1 = to.y(low + 0.1), off = 0.017;
  const drop = Math.max(to.z(0, to.y(0.72), true, off), to.z(0, y1, true, off)); d.sk.swing = [0, to.y(1.02), to.z(0, to.y(1.0), true, off)]; d.sk.swingHead = false;
  for (const s of sides) { const p: V3[] = [], q: V3[] = []; for (const [x, t] of [[0.0, 1.17], [0.052, 1.18], [0.064, 1.09], [0.06, 1.0], [0.045, 0.87], [0.024, 0.73], [0.004, low + 0.1]].slice(d.pick(0, 1, 3))) { const y = to.y(t), xx = sgn(s) * x * d.sk.u; p.push(t > 1.12 ? [xx * 1.05, y + 0.006, x ? 0 : -to.at(y)[2] - 0.014] : [xx, y, t < 0.8 ? Math.max(drop, to.z(xx, y, true, off)) : to.z(xx, y, true, off)]); q.push(t > 1.15 ? [0, 0.2, -1] : t > 1.12 ? [xx * 6, 1, 0] : [xx * 2, 0.3, 1]); } m.strap(p, q, 0.014, c, look, 0.002); }
  if (card) m.at([0, y1 - 0.055, drop + 0.004], [0, 0, 0], () => m.box([0, 0, 0], [0.029, 0.045, 0.0025], 0.002, [SWING, 1], { s: P.white }, { s: P.x1, l: L.card }));
}
export function watch(d: Doll, side: number) { const s = d.sk, x = sgn(side) * s.shX, y = s.wriY + 0.022 * s.u, r = limbR(d), w = wArm(d, side); d.m.loft([[y - 0.01, x, 0, 0.0275 * r, 0.035 * r], [y + 0.01, x, 0, 0.0285 * r, 0.036 * r]], { seg: 10, w, look: { s: P.dark }, hem: 3, keep: true }); if (d.hi) d.m.at([x + sgn(side) * 0.0295 * r, y, 0], [0, sgn(side) * PI / 2, 0], () => d.m.box([0, 0, 0], [0.014, 0.015, 0.004], 0.003, w, { s: P.metal })); }
export function bangles(d: Doll, side: number, n = 3, look: Look = { s: P.metal }) { if (!d.hi) return; const s = d.sk, x = sgn(side) * s.shX, r = limbR(d); for (let i = 0; i < n; i++) { const y = s.wriY + (0.018 + i * 0.011) * s.u; d.m.tube(Array.from({ length: 9 }, (_, k): V3 => [x + Math.cos((k / 9) * PI * 2) * 0.027 * r, y, Math.sin((k / 9) * PI * 2) * 0.032 * r]), 0.0035, 4, [armB(side, FOR), 1], look, { close: true, up: [0, 1, 0] }); } }

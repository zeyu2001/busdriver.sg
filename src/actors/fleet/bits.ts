// Parts every vehicle shares: wheels, number plates, flat faces, people.
import { ID, M, Part, mat } from './mesh';
import type { Mat, Model, P3, Rect } from './mesh';

/** Upright rectangle facing forward (1) or back (-1), centre c. lean tips the top away from the viewer. */
export function face(p: Part, c: P3, w: number, h: number, dir: 1 | -1, m: Mat, r?: Rect, lean = 0) {
  const x = (w / 2) * dir, y = h / 2, z = -lean * dir;
  p.quad([c[0] - x, c[1] - y, c[2]], [c[0] + x, c[1] - y, c[2]], [c[0] + x, c[1] + y, c[2] + z], [c[0] - x, c[1] + y, c[2] + z], m, r);
}
/** Rectangle facing left (1) or right (-1); u reads left to right for the viewer. */
export function sideFace(p: Part, x: number, y0: number, y1: number, z0: number, z1: number, dir: 1 | -1, m: Mat, r?: Rect) {
  const a = dir > 0 ? Math.max(z0, z1) : Math.min(z0, z1), b = dir > 0 ? Math.min(z0, z1) : Math.max(z0, z1);
  p.quad([x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a], m, r);
}
export function discFace(p: Part, c: P3, r: number, dir: 1 | -1, m: Mat, seg: number, uv?: Rect) {
  for (let i = 0; i < seg; i++) {
    const q = (k: number): [P3, number, number] => { const a = (k / seg) * Math.PI * 2, s = Math.sin(a), e = Math.cos(a); return [[c[0] + s * r * dir, c[1] + e * r, c[2]], uv ? (uv[0] + uv[2]) / 2 + s * (uv[2] - uv[0]) / 2 : 0, uv ? (uv[1] + uv[3]) / 2 - e * (uv[3] - uv[1]) / 2 : 0]; };
    const a = q(i), b = q(i + 1); p.tri(c, b[0], a[0], m, uv ? (uv[0] + uv[2]) / 2 : 0, uv ? (uv[1] + uv[3]) / 2 : 0, b[1], b[2], a[1], a[2]);
  }
}
const PLATE = mat(0xffffff, 0.45, 0, ID.plate), PLATE2 = mat(0xffffff, 0.45, 0, ID.plate2);
export function plate(p: Part, z: number, y: number, dir: 1 | -1, hi: boolean, o: { two?: boolean; x?: number; lean?: number } = {}) {
  const was = p.sym, x = o.x ?? 0; p.sym = false; const [w, h] = o.two ? [0.23, 0.17] : [0.52, 0.112];
  if (hi) face(p, [x, y, z - dir * 0.003], w + 0.022, h + 0.022, dir, M.gloss, undefined, o.lean);
  face(p, [x, y, z + dir * 0.003], w, h, dir, o.two ? PLATE2 : PLATE, [0, 0, 1, 1], o.lean); p.sym = was;
}

const RIM = mat(0x2a2c2f, 0.6, 0.4);
export interface WheelOpt { steer?: boolean; hi: boolean; style?: 'ten' | 'five' | 'truck' | 'cap' | 'moto'; hub?: Rect; dual?: boolean; colour?: Mat }
/** Wheel at (x, R, z) looking to side s. Its vertices carry the pivot, so the shader can spin and steer it. */
export function wheel(model: Model, x: number, z: number, R: number, W: number, s: 1 | -1, o: WheelOpt) {
  const p = new Part(false, 42), h = W / 2, y = R, st = o.style ?? 'ten', piv: [number, number, number, number] = [x, R, z, o.steer ? 2 : 1], A = o.colour ?? M.alloy;
  const truck = st === 'truck', seg = o.hi ? 20 : 8, ri = R * (truck ? 0.6 : st === 'moto' ? 0.76 : 0.69);
  if (!o.hi) { p.turnX(x, y, z, [[R * 0.97, -h, M.rubber], [R, h * 0.8, M.rubber], [ri, h, truck ? M.steel : A], [0.001, h * 0.7]], seg, s); if (o.dual || st === 'moto') p.turnX(x, y, z, [[R * 0.97, h, M.rubber], [0.001, h]], seg, -s); model.add(p, piv); return; }
  p.turnX(x, y, z, [[R * 0.95, -h, M.rubber], [R, -h * 0.7, M.rubber], [R, h * 0.7, M.rubber], [R * 0.955, h * 0.96, M.rubber], [ri * 1.03, h, A], [ri * 0.96, h * 0.9, truck ? A : RIM], [ri * 0.93, truck ? h * 0.2 : h * 0.1, truck ? A : M.dark], [R * 0.2, truck ? h * (o.dual ? -0.5 : 0.35) : h * 0.05]], seg, s);
  if (truck) { const xx = x + s * h * (o.dual ? -0.45 : 0.4); for (let i = 0; i < seg; i++) { const q = (k: number): P3 => { const a = (k / seg) * Math.PI * 2; return [xx, y + Math.cos(a) * ri * 0.92, z + Math.sin(a) * ri * 0.92]; }, a = q(i), b = q(i + 1), r = o.hub!, cu = (r[0] + r[2]) / 2, cv = (r[1] + r[3]) / 2, k = (r[2] - r[0]) / 2 / ri / 0.92, U = (v: P3) => cu + (v[2] - z) * k, V = (v: P3) => cv - (v[1] - y) * k, c: P3 = [xx, y, z]; if (s > 0) p.tri(c, a, b, mat(0xffffff, 0.45, 0.5), cu, cv, U(a), V(a), U(b), V(b)); else p.tri(c, b, a, mat(0xffffff, 0.45, 0.5), cu, cv, U(b), V(b), U(a), V(a)); }
    p.turnX(x, y, z, [[R * 0.2, h * (o.dual ? -0.4 : 0.35), M.steel], [R * 0.17, h * (o.dual ? 0.3 : 0.75), M.steel], [0.001, h * (o.dual ? 0.36 : 0.82)]], 10, s);
  } else {
    const n = st === 'moto' ? 6 : st === 'five' ? 5 : 10, wo = st === 'five' ? 0.075 : 0.036, wi = st === 'five' ? 0.06 : 0.026, x0 = x + s * h * (st === 'moto' ? 0.3 : 0.62), x1 = x + s * h * (st === 'moto' ? 0.4 : 0.8);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (st === 'ten' ? (i % 2 ? -0.09 : 0.09) : 0), c = Math.cos(a), e = Math.sin(a), at = (r: number, w: number, xx: number): P3 => [xx, y + c * r - e * w, z + e * r + c * w];
      const r0 = R * 0.12, r1 = ri * 0.965, q = (l: P3, m: P3, n2: P3, k: P3) => (s < 0 ? p.quad(l, m, n2, k, A) : p.quad(k, n2, m, l, A));
      q(at(r0, -wi, x0), at(r0, wi, x0), at(r1, wo, x1), at(r1, -wo, x1)); const d = s * h * 0.35;
      q(at(r0, wi, x0), at(r0, wi, x0 - d), at(r1, wo, x1 - d), at(r1, wo, x1)); q(at(r0, -wi, x0 - d), at(r0, -wi, x0), at(r1, -wo, x1), at(r1, -wo, x1 - d));
    }
    p.turnX(x, y, z, [[R * 0.19, h * 0.5, A], [R * 0.17, h * 0.72, A], [0.001, h * 0.8]], 8, s);
  }
  if (o.dual || st === 'moto') p.turnX(x, y, z, [[ri, h, M.steel], [ri * 0.9, h * 0.4, M.dark], [0.001, h * 0.4]], seg, -s);
  model.add(p, piv);
}

// ---------------------------------------------------------------- people: low count, right silhouette
export interface Look { skin: Mat; top: Mat; legs: Mat; shoes: Mat; helmet?: Mat; hair?: Mat; vest?: Mat; sleeve?: Mat }
/** Seated or riding figure from joints. hip and chest on the centre line of the body, limbs as [shoulder->elbow->hand], [hip->knee->foot], left then right. */
export function person(p: Part, o: Look, hip: P3, chest: P3, head: P3, arms: [P3, P3][], legs: [P3, P3][], hi: boolean, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw), sg = hi ? 6 : 4, side = (q: P3, d: number): P3 => [q[0] + c * d, q[1], q[2] - s * d];
  const mid: P3 = [(hip[0] + chest[0]) / 2, (hip[1] + chest[1]) / 2, (hip[2] + chest[2]) / 2];
  torso(p, [hip, mid, chest, [chest[0] + (head[0] - chest[0]) * 0.35, chest[1] + (head[1] - chest[1]) * 0.35, chest[2] + (head[2] - chest[2]) * 0.35]], [[0.165, 0.125], [0.165, 0.115], [0.195, 0.12], [0.08, 0.07]], c, s, hi ? 8 : 5, o.vest ?? o.top);
  if (hi) p.tube([[chest[0], chest[1] + 0.05, chest[2]], [head[0], head[1] - 0.06, head[2]]], [0.062, 0.052], 6, o.skin);
  arms.forEach(([e, h], i) => { const a = side(chest, i ? -0.19 : 0.19), wrist: P3 = [e[0] + (h[0] - e[0]) * 0.8, e[1] + (h[1] - e[1]) * 0.8, e[2] + (h[2] - e[2]) * 0.8]; p.tube([[a[0], a[1] + 0.03, a[2]], e, wrist], [0.062, 0.048, 0.038], sg - 1, o.sleeve ?? o.top); if (hi) p.ball(h, [0.045, 0.045, 0.05], 5, 3, o.skin); });
  legs.forEach(([k, f], i) => { const a = side(hip, i ? -0.09 : 0.09), d: P3 = [f[0] + s * 0.06, f[1], f[2] + c * 0.06]; p.tube([a, k, f], [0.085, 0.066, 0.05], sg - 1, o.legs); if (hi) p.ball([d[0], d[1] - 0.02, d[2]], [0.05 + Math.abs(s) * 0.07, 0.045, 0.05 + Math.abs(c) * 0.07], 5, 3, o.shoes); });
  if (o.helmet) { p.ball(head, [0.126, 0.142, 0.15], hi ? 14 : 6, hi ? 9 : 4, (v, u) => (v > 0.4 && v < 0.7 && (u < 0.25 || u > 0.75) ? M.gloss : v < 0.2 ? M.trim : o.helmet!)); return; }
  p.ball(head, [0.088, 0.12, 0.1], hi ? 8 : 4, hi ? 6 : 3, (v, u) => (v > 0.72 || (Math.abs(((u - yaw / (Math.PI * 2) + 1.5) % 1) - 0.5) > (v > 0.45 ? 0.2 : v > 0.28 ? 0.32 : 1)) ? (o.hair ?? mat(0x15120f, 0.8)) : o.skin));
}
function torso(p: Part, pts: P3[], r: [number, number][], c: number, s: number, seg: number, m: Mat) {
  const ring = (i: number): P3[] => Array.from({ length: seg }, (_, k) => { const a = (k / seg) * Math.PI * 2, x = Math.sin(a) * r[i][0], z = Math.cos(a) * r[i][1]; return [pts[i][0] + x * c + z * s, pts[i][1], pts[i][2] - x * s + z * c]; });
  for (let i = 0; i + 1 < pts.length; i++) { const a = ring(i), b = ring(i + 1); for (let k = 0; k < seg; k++) { const n = (k + 1) % seg; p.quad(a[k], a[n], b[n], b[k], m); } }
}

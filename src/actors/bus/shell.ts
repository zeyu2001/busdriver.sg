// Outer body: painted panels, glass band, wheel arches, seals, stickers, lamps, blinds.
import * as THREE from 'three';
import { SGN, type Form, type Pane, type Seg } from './form';
import { Buf, Solid, cross, lin, unit, type V3 } from './geo';
import { LOGOS, blindUv, decalUv, wrapUv, type DecalName } from './livery';
import { CH } from './mats';

export interface Halo { p: V3; n: V3; ch: number; col: V3; size: number }
export class Skin {
  paint = new Buf({ uv: 2 }); glass = new Buf({ uv: 2, color: 3, aO: 4, aOr: 4, aP: 4, aPr: 4, aT: 3 });
  trim = new Solid(); decal = new Buf({ uv: 2 }); blind = new Buf({ uv: 2 }); light = new Buf({ color: 3, aCh: 1 }); halos: Halo[] = [];
  f: Form; hi: boolean;
  constructor(f: Form, hi: boolean) { this.f = f; this.hi = hi; }
  /** Point, outward normal, viewer's right and up on the body. */
  frame(seg: Seg, t: number, v: number) { const p = this.f.pt(seg, t, v), n = this.f.nrm(seg, t, v), r = unit(cross([0, 1, 0], n)); return { p, n, r, u: cross(n, r) }; }
  private sheet(b: Buf, seg: Seg, t: number, v: number, w: number, h: number, uv: [number, number, number, number], off: number) {
    const s = SGN[seg], bend = seg === 'F' || seg === 'B', nx = bend ? Math.max(2, Math.ceil(w / (this.hi ? 0.12 : 0.25))) : 1, ny = v + h / 2 > this.f.knee && seg !== 'L' && seg !== 'R' ? 5 : h > 0.5 ? 3 : 1, id: number[][] = [];
    for (let j = 0; j <= ny; j++) { id[j] = []; for (let i = 0; i <= nx; i++) { const a = i / nx, c = j / ny, tt = t + s * (a - 0.5) * w, vv = v + (c - 0.5) * h, p = this.f.pt(seg, tt, vv), n = this.f.nrm(seg, tt, vv); b.set('uv', uv[0] + (uv[2] - uv[0]) * a, uv[1] + (uv[3] - uv[1]) * c); id[j][i] = b.v(p[0] + n[0] * off, p[1] + n[1] * off, p[2] + n[2] * off, ...n); } }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) b.quad(id[j][i], id[j][i + 1], id[j + 1][i + 1], id[j + 1][i]);
  }
  sticker(seg: Seg, t: number, v: number, w: number, h: number, name: DecalName, off = 0.004) { this.sheet(this.decal, seg, t, v, w, h, decalUv(name), off); }
  sign(seg: Seg, t: number, v: number, w: number, h: number, name: 'front' | 'side' | 'rear', off = 0.005) { this.sheet(this.blind, seg, t, v, w, h, blindUv(name), off); }
  joint(seg: Seg, t: number, v0: number, v1: number) { this.sticker(seg, t, (v0 + v1) / 2, 0.009, v1 - v0, 'joint', 0.003); }
  jointH(seg: Seg, t0: number, t1: number, v: number) { this.sticker(seg, (t0 + t1) / 2, v, t1 - t0, 0.009, 'joint', 0.003); }
  /** Raised plate with any outline (t, v offsets, viewer's right = +), following the body curve. */
  plate(seg: Seg, t: number, v: number, pts: [number, number][], off: number) {
    const s = SGN[seg], K = 3, n = pts.length, ring: number[][] = [], b = this.trim;
    const P = (a: number, c: number, o: number) => { const tt = t + s * a, vv = v + c, p = this.f.pt(seg, tt, vv), m = this.f.nrm(seg, tt, vv); return { q: [p[0] + m[0] * o, p[1] + m[1] * o, p[2] + m[2] * o] as V3, m }; };
    let cx = 0, cy = 0; for (const q of pts) { cx += q[0] / n; cy += q[1] / n; }
    for (let k = 0; k < K; k++) ring.push(pts.map((q) => { const z = 1 - k / K, { q: p, m } = P(cx + (q[0] - cx) * z, cy + (q[1] - cy) * z, off); return b.v(...p, ...m); }));
    const { q: p, m } = P(cx, cy, off), c = b.v(...p, ...m), edge = pts.map((q) => { const { q: a, m: mm } = P(q[0], q[1], -0.004); return b.v(...a, ...mm); });
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; b.quad(edge[i], edge[j], ring[0][j], ring[0][i]); for (let k = 0; k + 1 < K; k++) b.quad(ring[k][i], ring[k][j], ring[k + 1][j], ring[k + 1][i]); b.tri(ring[K - 1][i], ring[K - 1][j], c); }
  }
  /** Round lamp: bezel ring and domed lens. */
  lamp(seg: Seg, t: number, v: number, r: number, ch: number, col: number, o: { bezel?: number; halo?: number; off?: number; dome?: number; pit?: boolean } = {}) {
    const { p, n, r: R, u } = this.frame(seg, t, v), N = this.hi ? 14 : 8, off = o.off ?? 0.006, dome = o.dome ?? 0.3;
    const at = (a: number, q: number, h: number): V3 => { const c = Math.cos(a) * q, s = Math.sin(a) * q; return [0, 1, 2].map((k) => p[k] + R[k] * c + u[k] * s + n[k] * (off + h)) as V3; };
    if (o.bezel !== undefined) {
      const b = this.trim.mat(o.bezel, 0.25, o.bezel > 0x808080 ? 0.9 : 0.1); let q0: number[] = [];
      for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, d = [0, 1, 2].map((k) => R[k] * Math.cos(a) + u[k] * Math.sin(a)) as V3, m = unit([d[0] + n[0], d[1] + n[1], d[2] + n[2]]); const q = [b.v(...at(a, r * 1.24, -off), ...d), b.v(...at(a, r * 1.16, r * 0.14), ...m), b.v(...at(a, r * 0.97, r * 0.06), ...n)]; if (i) for (let k = 0; k < 2; k++) b.quad(q0[k], q[k], q[k + 1], q0[k + 1]); q0 = q; }
    }
    if (o.pit) { // dark reflector bowl round a smaller lens
      const b = this.trim.mat(0x23282b, 0.22, 0.8); let a0: number[] = []; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, q = [b.v(...at(a, r * 0.62, r * 0.02), ...n), b.v(...at(a, r, r * 0.08), ...unit([0, 1, 2].map((k) => n[k] - (R[k] * Math.cos(a) + u[k] * Math.sin(a)) * 0.8) as V3))]; if (i) b.quad(a0[0], a0[1], q[1], q[0]); a0 = q; }
      r *= 0.7;
    }
    const b = this.light.set('color', ...lin(col)).set('aCh', ch), c = b.v(...at(0, 0, r * dome), ...n); let a0: number[] = [];
    for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, d = [0, 1, 2].map((k) => R[k] * Math.cos(a) + u[k] * Math.sin(a)) as V3; const q = [0.6, 1].map((z) => b.v(...at(a, r * z, r * dome * (1 - z * z)), ...unit([n[0] + d[0] * z * dome * 1.6, n[1] + d[1] * z * dome * 1.6, n[2] + d[2] * z * dome * 1.6]))); if (i) { b.tri(c, a0[0], q[0]); b.quad(a0[0], a0[1], q[1], q[0]); } a0 = q; }
    if (o.halo) this.halos.push({ p: at(0, 0, r * dome) , n, ch, col: lin(col), size: o.halo });
  }
  /** Rounded rail that follows the curve: bumpers. */
  rail(seg: Seg, t: number, v: number, w: number, h: number, out: number) {
    const b = this.trim, n = Math.ceil(w / 0.13), s = SGN[seg], prof: [number, number, number][] = [[-0.5, -0.004, -1], [-0.4, out * 0.8, -0.5], [0, out, 0], [0.4, out * 0.8, 0.5], [0.5, -0.004, 1]]; let q0: number[] = [];
    for (let i = 0; i <= n; i++) { const tt = t + s * (i / n - 0.5) * w, q = prof.map(([y, o, up]) => { const p = this.f.pt(seg, tt, v + y * h), m = this.f.nrm(seg, tt, v); return b.v(p[0] + m[0] * o, p[1], p[2] + m[2] * o, ...unit([m[0], up * 1.4, m[2]])); }); if (i) for (let k = 0; k < 4; k++) b.quad(q0[k], q[k], q[k + 1], q0[k + 1]); q0 = q; }
  }
  /** Flat bar lamp (light strips, markers). */
  bar(seg: Seg, t: number, v: number, w: number, h: number, ch: number, col: number, off = 0.012, halo = 0) {
    const b = this.light.set('color', ...lin(col)).set('aCh', ch), s = SGN[seg], n = seg === 'F' || seg === 'B' ? Math.max(1, Math.ceil(w / 0.12)) : 1; let q0: number[] = [];
    for (let i = 0; i <= n; i++) { const tt = t + s * (i / n - 0.5) * w; const q = [[-0.5, -0.003], [-0.36, off], [0.36, off], [0.5, -0.003]].map(([y, o]) => { const p = this.f.pt(seg, tt, v + y * h), m = this.f.nrm(seg, tt, v), k: V3 = unit([m[0], m[1] + (y > 0.4 ? 1 : y < -0.4 ? -1 : 0), m[2]]); return b.v(p[0] + m[0] * o, p[1] + m[1] * o, p[2] + m[2] * o, ...k); }); if (i) for (let k = 0; k < 3; k++) b.quad(q0[k], q[k], q[k + 1], q0[k + 1]); q0 = q; }
    if (halo) { const { p, n: m } = this.frame(seg, t, v); this.halos.push({ p: [p[0] + m[0] * off, p[1] + m[1] * off, p[2] + m[2] * off], n: m, ch, col: lin(col), size: halo }); }
  }
}

const uniq = (a: number[], e = 0.004) => a.sort((x, y) => x - y).filter((x, i, l) => !i || x - l[i - 1] > e);
/** Steps along a front/back curve: closer together where it bends. */
function bendSteps(f: Form, seg: 'F' | 'B', n: number): number[] {
  const A = f.half[seg], N = 200, acc = [0], v = 1.2; let p = f.nrm(seg, -A, v);
  for (let i = 1; i <= N; i++) { const q = f.nrm(seg, -A + (2 * A * i) / N, v), d = Math.acos(Math.min(1, p[0] * q[0] + p[1] * q[1] + p[2] * q[2])); acc.push(acc[i - 1] + (2 * A) / N * 0.55 + d); p = q; }
  return Array.from({ length: n + 1 }, (_, i) => { const w = (acc[N] * i) / n; let k = 0; while (k < N - 1 && acc[k + 1] < w) k++; return -A + (2 * A * (k + (w - acc[k]) / (acc[k + 1] - acc[k]))) / N; });
}

export function buildShell(s: Skin) {
  const { f, hi } = s, segs: Seg[] = ['L', 'F', 'R', 'B'], roofN = hi ? 6 : 3;
  const rs = f.rows.slice(), knee = f.knee;
  for (let i = 1; i < roofN; i++) rs.push(knee + ((f.top - knee) * i) / roofN);
  const rows = uniq(rs, 0.012); rows[rows.length - 1] = f.top;
  const lidX: { L: V3; R: V3; nL: V3; nR: V3 }[] = [];
  for (const seg of segs) {
    let ts: number[];
    if (seg === 'L' || seg === 'R') {
      ts = [f.join.B, f.join.F]; const na = hi ? 18 : 12;
      // an arch is a half circle on straight legs: two columns a hair apart make the leg
      for (const a of f.axles) { for (let i = 0; i <= na; i++) ts.push(a - Math.cos((i / na) * Math.PI) * f.arch); ts.push(a - f.arch - 0.003, a + f.arch + 0.003); }
    } else ts = bendSteps(f, seg, hi ? (seg === 'F' ? 26 : 20) : (seg === 'F' ? 14 : 10));
    const pn = f.panes.filter((p) => p.seg === seg), op = f.openings.filter((o) => o.seg === seg);
    const cuts = [...pn.flatMap((p) => [p.t0, p.t1]), ...op.flatMap((o) => [o.t0, o.t1])];
    ts = uniq([...ts.filter((t) => cuts.every((c) => Math.abs(c - t) > 0.02) || Math.abs(t - f.join.F) < 1e-6), ...cuts], 0.002);
    const lo = (t: number, v: number) => (v < 1.12 ? Math.max(v, f.archY(seg, t)) : v);
    const memo = new Map<string, number>();
    const vert = (i: number, j: number, flat: V3) => { // shared inside a panel, split where the wrap changes picture
      const pick = flat[1] > 0.75 ? 2 : Math.abs(flat[0]) > 0.72 ? 1 : 0, k = `${i},${j},${pick}`; let id = memo.get(k); if (id !== undefined) return id;
      const v = lo(ts[i], rows[j]), p = f.pt(seg, ts[i], v), n = f.nrm(seg, ts[i], Math.min(v, f.top - 0.002)), uv = wrapUv(f, seg, p, flat); s.paint.set('uv', ...uv); id = s.paint.v(...p, ...n); memo.set(k, id); return id;
    };
    const out = SGN[seg] > 0;
    for (let i = 0; i + 1 < ts.length; i++) for (let j = 0; j + 1 < rows.length; j++) {
      const t = (ts[i] + ts[i + 1]) / 2, v = (rows[j] + rows[j + 1]) / 2;
      if (op.some((o) => t > o.t0 && t < o.t1 && v > o.v0 && v < o.v1)) continue;
      const g = pn.find((p) => t > p.t0 && t < p.t1 && v > p.v0 && v < p.v1), mid = f.nrm(seg, t, v);
      if (g) { glassCell(s, g, seg, ts[i], ts[i + 1], rows[j], rows[j + 1], mid, out); continue; }
      const a = lo(ts[i], rows[j]), b = lo(ts[i + 1], rows[j]), c = lo(ts[i + 1], rows[j + 1]), d = lo(ts[i], rows[j + 1]); if (c - b < 1e-4 && d - a < 1e-4) continue;
      const k = [vert(i, j, mid), vert(i + 1, j, mid), vert(i + 1, j + 1, mid), vert(i, j + 1, mid)]; if (!out) k.reverse();
      if (c - b < 1e-4 || d - a < 1e-4) { // half cell at the end of an arch
        const [q0, q1, q2, q3] = [vert(i, j, mid), vert(i + 1, j, mid), vert(i + 1, j + 1, mid), vert(i, j + 1, mid)]; const tri = c - b < 1e-4 ? [q0, q1, q3] : [q0, q1, q2]; if (!out) tri.reverse(); s.paint.tri(tri[0], tri[1], tri[2]);
      } else s.paint.quad(k[0], k[1], k[2], k[3]);
    }
    // roof lid: strips from the left edge to the right edge over a slight crown
    const E = (t: number, q: Seg) => ({ p: f.pt(q, t, f.top) });
    if (seg === 'L') for (const t of uniq([f.join.B, f.join.F, -4.7, -2, 1, 3.8])) lidX.push({ L: E(t, 'L').p, R: E(t, 'R').p, nL: [0.12, 1, 0], nR: [-0.12, 1, 0] });
    if (seg === 'F' || seg === 'B') { const c = ts.filter((t) => t > 0.02).sort((a, b) => b - a), list = c.map((t) => ({ L: E(t, seg).p, R: E(-t, seg).p, nL: [0.1, 1, 0] as V3, nR: [-0.1, 1, 0] as V3 })); if (seg === 'F') lidX.push(...list); else lidX.unshift(...list.reverse()); }
  }
  lidX.sort((a, b) => a.L[2] - b.L[2]);
  let prev: number[] | null = null; const zEnd = lidX[lidX.length - 1].L[2], zBeg = lidX[0].L[2];
  for (const r of lidX) {
    const row: number[] = [], fall = Math.min(1, (zEnd - r.L[2]) / 0.5, (r.L[2] - zBeg) / 0.5), N = hi ? 6 : 2;
    for (let i = 0; i <= N; i++) { const a = i / N, x = r.L[0] + (r.R[0] - r.L[0]) * a, k = 1 - (1 - 2 * a) ** 2, p: V3 = [x, r.L[1] + f.crown * k * Math.max(0, fall), r.L[2]]; s.paint.set('uv', ...wrapUv(f, 'L', p, [0, 1, 0])); row.push(s.paint.v(...p, ...unit([(1 - 2 * a) * f.crown * 3.2 * fall, 1, 0]))); }
    if (prev) for (let i = 0; i < N; i++) s.paint.quad(prev[i], prev[i + 1], row[i + 1], row[i]); prev = row;
  }
  underside(s); seals(s);
}

function glassCell(s: Skin, g: Pane, seg: Seg, t0: number, t1: number, v0: number, v1: number, mid: V3, out: boolean) {
  const b = s.glass, f = s.f; b.set('color', ...lin(g.frame)); b.set('aOr', ...g.Or); b.set('aPr', ...g.Pr); b.set('aT', g.trim, g.under, g.rough);
  const id = [[t0, v0], [t1, v0], [t1, v1], [t0, v1]].map(([t, v]) => { const p = f.pt(seg, t, v), n = f.nrm(seg, t, Math.min(v, f.top - 0.002)); b.set('uv', ...wrapUv(f, seg, p, mid)); b.set('aO', t - g.O[0], v - g.O[1], g.O[2], g.O[3]); b.set('aP', t - g.P[0], v - g.P[1], g.P[2], g.P[3]); return b.v(...p, ...n); });
  if (!out) id.reverse(); b.quad(id[0], id[1], id[2], id[3]);
}

/** Floor plan with the wheel wells cut out: [x0, x1, z0, z1] pieces. */
export function deckPieces(f: Form, z0: number, z1: number, X: number): number[][] {
  const out = [[-0.55, 0.55, z0, z1]], cuts = f.axles.map((a) => [a - f.arch, a + f.arch]).sort((a, b) => a[0] - b[0]); let z = z0;
  for (const [a, b] of [...cuts, [z1, z1]]) { const e = Math.min(a, z1, f.join.F + 0.06); z = Math.max(z, f.join.B - 0.06); if (e - z > 0.02) out.push([0.55, X, z, e], [-X, -0.55, z, e]); z = Math.max(z, b); }
  return out;
}
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const RUBBER = 0x101112, DARK = 0x050505;
function underside(s: Skin) {
  const { f, hi } = s, b = s.trim, w = 1.2, y = f.skirt + 0.04;
  b.mat(DARK, 0.95); const belly = (x0: number, x1: number, z0: number, z1: number) => b.face([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]);
  for (const [x0, x1, z0, z1] of deckPieces(f, f.zR + 0.12, f.zF - 0.14, w)) belly(x0, x1, z0, z1);
  // wheel wells: liner over the tyre and a wall behind it
  const n = hi ? 14 : 8, R = f.arch + 0.004;
  for (const z of f.axles) for (const sd of [1, -1]) {
    const x0 = sd * 0.56, x1 = sd * (f.hw(0.8) - 0.004); let q0: number[] = []; const wall: V3[] = [];
    for (let i = 0; i <= n; i++) { const a = (Math.PI * clamp01((i - 1) / (n - 2))), c = Math.cos(a), d = Math.sin(a), py = i === 0 || i === n ? f.skirt : f.R + d * R, pz = z + c * R, q = [b.v(x0, py, pz, 0, -d, -c), b.v(x1, py, pz, 0, -d, -c)]; wall.push([x0, py, pz]); if (i) { if (sd > 0) b.quad(q0[1], q0[0], q[0], q[1]); else b.quad(q0[0], q0[1], q[1], q[0]); } q0 = q; }
    const c = wall.map((p) => b.v(...p, sd, 0, 0)); for (let i = 1; i + 1 < c.length; i++) if (sd > 0) b.tri(c[0], c[i + 1], c[i]); else b.tri(c[0], c[i], c[i + 1]);
  }
}

function seals(s: Skin) {
  const { f, hi } = s, b = s.trim, n = hi ? 20 : 14, sides = hi ? 5 : 3;
  for (const z of f.axles) for (const seg of ['L', 'R'] as Seg[]) { // rubber lip round each arch
    const path: V3[] = [];
    for (let i = 0; i <= n; i++) { const a = Math.PI * clamp01((i - 1) / (n - 2)), y = i === 0 || i === n ? f.skirt : f.R + Math.sin(a) * f.arch, t = z + Math.cos(a) * f.arch, p = f.pt(seg, t, Math.max(y, f.skirt)); path.push([p[0] + Math.sign(p[0]) * 0.004, y, p[2]]); }
    b.mat(RUBBER, 0.7).tube(path, 0.02, sides, false);
  }
  for (const o of f.openings) { // black frame inside each doorway
    const x = f.hw(1.2), d = 0.09; b.mat(0x141617, 0.5);
    for (const [z, k] of [[o.t0, 1], [o.t1, -1]]) b.box(x - d / 2 - 0.004, (o.v0 + o.v1) / 2, z + k * 0.012, d, o.v1 - o.v0, 0.024, 'y+y-');
    b.box(x - d / 2 - 0.004, o.v1 - 0.012, (o.t0 + o.t1) / 2, d, 0.024, o.t1 - o.t0, 'z+z-');
    b.mat(0xe9b90f, 0.6).box(x - 0.035, f.kind === 'retro' ? 0.425 : f.floor - 0.006, (o.t0 + o.t1) / 2, 0.07, 0.03, o.t1 - o.t0 - 0.05, 'z+z-');
    s.trim.mat(0x141617, 0.6).box(x - 0.02, (f.skirt + o.v0) / 2 + 0.005, (o.t0 + o.t1) / 2, 0.02, 0.01, o.t1 - o.t0);
  }
}

/** Smooth closed outline through a few points; k = -1 mirrors it. */
const blob = (p: [number, number][], k: number, n: number) => { const c = new THREE.CatmullRomCurve3(p.map(([x, y]) => new THREE.Vector3(x * k, y, 0)), true).getPoints(n).slice(0, -1).map((v) => [v.x, v.y] as [number, number]); return k < 0 ? c.reverse() : c; };

/** Lamps, stickers, joints, blinds, bumpers: whatever sits on the skin. */
export function dressShell(s: Skin) {
  const { f, hi } = s, dbl = f.kind === 'double', retro = f.kind === 'retro', b = s.trim, both: Seg[] = ['L', 'R'];
  const RED = 0xff0a04, AMBER = 0xff7a00, WHITE = 0xf4f8ff, WARM = 0xffe2b0;
  const back = f.axles[f.axles.length - 1];
  // ---- both sides
  for (const seg of both) {
    const y1 = f.belt - (retro ? 0.02 : 0.04);
    const free = (t: number) => f.axles.every((a) => Math.abs(a - t) > f.arch + 0.05) && (seg === 'R' || f.openings.every((o) => t < o.t0 - 0.04 || t > o.t1 + 0.04));
    for (const t of [4.72, 3.66, 2.2, 1.1, 0, -1.2, -2.2, back - 0.75, back - 1.5]) if (free(t) && t > f.join.B) s.joint(seg, t, f.skirt + 0.01, y1);
    if (dbl) { for (const t of [4.4, 1.7, -1.1, -3.9]) s.joint(seg, t, f.bandTop, f.upBelt - 0.03); s.jointH(seg, f.join.B, f.join.F, f.upTop + 0.035); } else if (!retro) s.jointH(seg, f.join.B, f.join.F, f.bandTop + 0.04);
    for (const t of [3.6, 0.95, -1.7, back - 0.72]) if (free(t)) { s.bar(seg, t, 0.98, 0.09, 0.035, CH.marker, AMBER, 0.012, 0.1); }
    s.lamp(seg, f.axleF + 0.78 > 3.9 && seg === 'L' ? 3.74 : f.axleF + 0.78, 1.06, 0.03, seg === 'L' ? CH.left : CH.right, AMBER, { bezel: 0x1a1a1a, halo: 0.3 });
    s.sticker(seg, -1.62, 0.72, 0.34, 0.3, 'flap'); if (seg === 'R') s.sticker(seg, 0.55, 0.72, 0.62, 0.52, 'hatch');
    if (!retro) {
      s.sticker(seg, back - 1.16, 0.8, 0.62, 0.62, 'louvre'); if (dbl) s.sticker(seg, f.join.B + 0.55, 1.86, 0.6, 1.0, 'louvre'); else s.sticker(seg, f.join.B + 0.5, 1.75, 0.55, 0.8, 'louvre');
      s.sticker(seg, 1.55, 0.42, 0.34, 0.11, 'fleet');
    } else { s.sticker(seg, -4.85, 0.78, 0.6, 0.42, 'louvre'); s.sticker(seg, -1.3, 0.98, 0.3, 0.1, 'fleet'); }
  }
  if (dbl) for (const seg of both) s.sticker(seg, 1.0, 2.655, 1.56, 0.39, 'logo');
  for (const [seg, t, v, w] of LOGOS[f.kind]) if (seg !== 'T') s.sticker(seg, t, v, w, w / 4, w > 1 ? 'logo' : 'small', 0.006);
  s.sticker('R', retro ? 0 : -0.35, 0.78, retro ? 3.2 : 3.6, retro ? 0.44 : 0.49, 'ad', 0.007);
  if (retro) for (const p of f.panes) if (p.seg !== 'F' && p.seg !== 'B') { // sliding panes: meeting rail and a finger catch
    const c = p.O[0] - 0.03, x = f.hw(1.8) + 0.002, k = p.seg === 'L' ? 1 : -1; b.mat(0xb4b8b8, 0.35, 0.6).box(k * x, p.O[1], c, 0.014, p.O[3] * 2 - 0.06, 0.028, 'y+y-').box(k * x, p.O[1], c + 0.05, 0.02, 0.07, 0.016, 'y+y-');
  }
  // signs beside the doors
  const fd = f.doors.front, rd = f.doors.rear;
  if (!retro) {
    s.sticker('L', fd.z - fd.w / 2 - 0.13, 0.98, 0.15, 0.15, 'wheel'); s.sticker('L', rd.z + rd.w / 2 + 0.16, f.belt - 0.14, 0.24, 0.066, 'out'); s.sticker('L', fd.z - fd.w / 2 - 0.16, 0.8, 0.22, 0.06, 'enter');
    s.sign('L', 3.4, f.bandTop - 0.2, 0.6, 0.25, 'side');
    s.sticker('R', -3.55, f.bandTop - 0.13, 0.28, 0.1, 'exit'); s.sticker('L', -3.4, f.bandTop - 0.13, 0.28, 0.1, 'exit'); s.sticker('L', 1.0, f.belt + 0.14, 0.13, 0.13, 'durian'); s.sticker('L', 0.8, f.belt + 0.14, 0.13, 0.15, 'tick');
  } else { s.sticker('L', fd.z - fd.w / 2 - 0.2, 1.05, 0.24, 0.066, 'enter'); s.sticker('L', rd.z + rd.w / 2 + 0.2, 1.05, 0.24, 0.066, 'out'); s.sign('L', 3.05, 1.24, 0.4, 0.167, 'side'); }
  // ---- front
  const g = f.skirt; b.hideInCab = true;
  if (!retro) {
    b.mat(0x0e1011, 0.6); s.rail('F', 0, g + 0.04, f.half.F * 2 - 0.02, 0.08, 0.012);
    s.sticker('F', 0, 0.38, 0.9, 0.1, 'grille'); s.sticker('F', 0, 0.535, 0.46, 0.115, 'plate', 0.012);
    for (const k of [-1, 1]) { // slanted black pod: two round LED lamps, day strip above, indicator at the outer end
      b.mat(0x07090a, 0.12); const c = k * 1.0;
      s.plate('F', c, 0.7, blob([[-0.27, -0.095], [0, -0.1], [0.2, -0.04], [0.285, 0.07], [0.2, 0.15], [0, 0.1], [-0.2, 0.045], [-0.31, -0.02]], k, hi ? 22 : 12), 0.012);
      s.lamp('F', c - k * 0.13, 0.67, 0.062, CH.head, WHITE, { bezel: 0xaeb4b6, off: 0.018, pit: true }); s.lamp('F', c + k * 0.03, 0.695, 0.062, CH.head, WHITE, { bezel: 0xaeb4b6, halo: 0.5, off: 0.018, pit: true });
      s.lamp('F', c + k * 0.18, 0.745, 0.046, k > 0 ? CH.left : CH.right, AMBER, { bezel: 0x2a2d2e, halo: 0.45, off: 0.018 });
      s.lamp('F', k * 0.86, 0.42, 0.045, CH.day, WHITE, { bezel: 0x2a2d2e, halo: 0.22 });
    }
    if (dbl) { for (const k of [-1, 1]) s.bar('F', k * 1.02, 4.2, 0.09, 0.03, CH.marker, WHITE, 0.012, 0.12); s.sign('F', 0, 2.735, 1.74, 0.305, 'front'); }
    else { for (const k of [-1, 1]) s.bar('F', k * 1.05, 2.9, 0.09, 0.03, CH.marker, WHITE, 0.012, 0.12); s.sign('F', 0, 2.635, 1.6, 0.28, 'front'); }
    s.sticker('F', 0.98, dbl ? 1.32 : 1.27, 0.13, 0.13, 'wheel', 0.005);
  } else {
    b.mat(0xb9bec0, 0.22, 0.95); s.rail('F', 0, 0.46, f.half.F * 2 - 0.05, 0.13, 0.05); s.sticker('F', 0, 0.76, 0.98, 0.235, 'old'); s.sticker('F', 0, 0.46, 0.38, 0.095, 'plate', 0.056);
    for (const k of [-1, 1]) { s.lamp('F', k * 0.98, 0.76, 0.092, CH.head, WARM, { bezel: 0xc4c9cb, halo: 0.55, dome: 0.35 }); s.lamp('F', k * 0.72, 0.76, 0.092, CH.head, WARM, { bezel: 0xc4c9cb, dome: 0.35 }); s.lamp('F', k * 1.17, 0.98, 0.045, k > 0 ? CH.left : CH.right, AMBER, { bezel: 0xc4c9cb, halo: 0.4, dome: 0.6 }); s.lamp('F', k * 1.02, 2.62, 0.028, CH.marker, WHITE, { bezel: 0xc4c9cb, halo: 0.12, dome: 0.7 }); }
    s.sign('F', 0, 2.52, 1.62, 0.27, 'front');
  }
  // ---- back
  b.hideInCab = false;
  if (retro) b.mat(0xb9bec0, 0.2, 0.95); else b.mat(0x121415, 0.6); s.rail('B', 0, g + 0.09, f.half.B * 2 - 0.02, retro ? 0.13 : 0.17, retro ? 0.045 : 0.03);
  const lx = retro ? 0.98 : 1.06, ly = retro ? 0.72 : 0.86, r = retro ? 0.062 : 0.058, step = retro ? 0.16 : 0.15;
  for (const k of [-1, 1]) {
    const kinds: [number, number][] = [[CH.tail, RED], [CH.brake, RED], [k > 0 ? CH.left : CH.right, AMBER], [CH.reverse, WHITE]]; if (!retro) kinds.push([CH.brake, RED]);
    if (!retro) { b.mat(0x0b0c0d, 0.25); const h = ((kinds.length - 1) * step) / 2 + 0.085, m = ly + ((kinds.length - 1) * step) / 2; s.plate('B', k * lx, m, blob([[-0.09, -h + 0.03], [0, -h], [0.09, -h + 0.03], [0.095, 0], [0.09, h - 0.03], [0, h], [-0.09, h - 0.03], [-0.095, 0]], 1, hi ? 24 : 12), 0.012); }
    kinds.forEach(([ch, col], i) => s.lamp('B', k * lx, ly + i * step, r, ch, col, { bezel: retro ? 0xc4c9cb : 0x25282a, halo: ch === CH.tail ? 0.3 : ch === CH.reverse ? 0.45 : 0.55, off: 0.016, dome: 0.35 }));
    s.bar('B', k * 0.92, dbl ? 4.14 : 2.68, 0.1, 0.035, CH.tail, RED, 0.012, 0.14); s.bar('B', k * 0.78, g + 0.09, 0.12, 0.05, CH.tail, 0xb01812, retro ? 0.052 : 0.038);
  }
  if (dbl) { s.sign('B', 0, 2.64, 0.82, 0.342, 'rear', 0.006); s.bar('B', 0, 4.02, 0.6, 0.035, CH.brake, RED, 0.012, 0.3); }
  else if (!retro) { s.sign('B', 0, 2.37, 0.72, 0.3, 'rear', 0.006); s.bar('B', 0, 2.63, 0.6, 0.03, CH.brake, RED, 0.012, 0.3); }
  else s.sign('B', 0, 2.42, 0.5, 0.208, 'rear', 0.006);
  if (!retro) { s.sticker('B', 0, dbl ? 1.98 : 1.22, 1.3, dbl ? 0.5 : 0.26, 'louvre'); for (const k of [-0.84, 0.84]) s.joint('B', k, 0.52, dbl ? 2.38 : 1.44); s.jointH('B', -0.84, 0.84, dbl ? 2.38 : 1.44); s.jointH('B', -0.84, 0.84, 1.04); }
  else s.sticker('B', 0, 1.02, 1.1, 0.4, 'louvre');
  s.sticker('B', 0, 0.66, 0.46, 0.115, 'plate', 0.01);
  s.sticker('B', retro ? 0.62 : 0.52, retro ? 0.74 : dbl ? 1.36 : 0.86, retro ? 0.36 : 0.52, retro ? 0.154 : 0.222, 'give', 0.006); s.sticker('B', -0.62, retro ? 0.76 : dbl ? 1.36 : 0.86, 0.2, 0.2, 'limit', 0.006);
  if (dbl) s.sticker('B', 0, 3.75, 0.36, 0.13, 'exit'); s.sticker('B', retro ? 0.66 : -0.55, retro ? 0.54 : 0.66, retro ? 0.4 : 0.44, retro ? 0.09 : 0.1, 'how', 0.006);
  // ---- roof kit
  roofKit(s);
}

function roofKit(s: Skin) {
  const { f, hi } = s, y = f.H - (f.kind === 'double' ? 0.03 : 0), b = s.paint;
  // rounded pod: rows step in and up like the body does
  const pod = (z0: number, z1: number, w: number, base: number, h: number) => {
    const N = hi ? 5 : 3, C = hi ? 5 : 3, loops: number[][] = [];
    for (let j = 0; j <= N; j++) {
      const a = (j / N) * Math.PI / 2, up = Math.sin(a) * h, ins = (1 - Math.cos(a)) * h * 0.9, loop: number[] = [], hw = w - ins, r = Math.max(0.05, 0.3 - ins * 0.4), ny = Math.sin(a), nh = Math.cos(a);
      for (const [sx, sz, g0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= C; i++) { const g = (g0 + i / C) * Math.PI / 2, cx = Math.cos(g), cz = Math.sin(g), px = sx * (hw - r) + cx * r, pz = (sz > 0 ? z1 - ins * 1.6 - r : z0 + ins * 1.6 + r) + cz * r, p: V3 = [px, base + up, pz]; b.set('uv', ...wrapUv(f, 'L', p, [0, 1, 0])); loop.push(b.v(...p, cx * nh, ny, cz * nh)); }
      loops.push(loop);
    }
    const n = loops[0].length; for (let j = 0; j < N; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; b.quad(loops[j][i], loops[j + 1][i], loops[j + 1][k], loops[j][k]); }
    const top = loops[N]; for (let i = 1; i + 1 < n; i++) b.tri(top[0], top[i + 1], top[i]);
  };
  const flat = (x: number, yy: number, z: number, w: number, l: number, name: DecalName) => { const [u0, v0, u1, v1] = decalUv(name), d = s.decal, q = [[-1, -1, u0, v0], [-1, 1, u1, v0], [1, 1, u1, v1], [1, -1, u0, v1]].map(([a, c, u, v]) => { d.set('uv', u, v); return d.v(x + (a * w) / 2, yy, z + (c * l) / 2, 0, 1, 0); }); d.quad(q[0], q[1], q[2], q[3]); };
  if (f.kind === 'double') { pod(-5.7, -3.5, 0.82, y, 0.13); flat(0, y + 0.137, -4.6, 1.0, 1.5, 'vent'); flat(0, y + 0.05, 2.6, 0.75, 0.75, 'hatch'); flat(0, y + 0.05, -1.2, 0.75, 0.75, 'hatch'); flat(0, y + 0.05, 0.7, 0.6, 1.5, 'fleet'); }
  else if (f.kind === 'single') { pod(-2.6, 2.9, 0.86, 2.86, 0.23); for (const z of [-1.7, 0.1, 1.9]) flat(0, 3.097, z, 1.05, 1.1, 'vent'); flat(0, 2.905, -4.2, 0.75, 0.75, 'hatch'); }
  else { pod(-1.1, 1.1, 0.66, 2.9, 0.12); flat(0, 3.026, 0, 0.8, 1.3, 'vent'); for (const z of [-3.2, 2.9]) flat(0, 2.955, z, 0.6, 0.6, 'hatch'); }
}

/** Mirrors on arms. Outer half only: the cab agent owns what the driver sees in the glass. */
export const mirrorSpots = (f: Form): { left: V3; right: V3 } => (f.kind === 'retro' ? { left: [1.46, 1.98, f.zF + 0.02], right: [-1.46, 1.98, f.zF - 0.12] } : { left: [1.3, 2.12, f.zF + 0.3], right: [-1.47, 2.12, f.zF - 0.06] });
export function mirrors(s: Skin) {
  const { f, hi } = s, b = s.trim, m = mirrorSpots(f), retro = f.kind === 'retro', sd = hi ? 7 : 4;
  b.hideInCab = true;
  for (const [q, k] of [[m.left, 1], [m.right, -1]] as [V3, number][]) {
    const root = f.pt('F', k * (f.half.F - 0.24), f.kind === 'double' ? 2.52 : retro ? 2.3 : 2.5), [x, y, z] = q, col = retro ? 0xb9bec0 : 0x121415, r = retro ? 0.014 : 0.024;
    b.mat(col, retro ? 0.25 : 0.45, retro ? 0.9 : 0); const arm = (p: V3[]) => { const c = new THREE.CatmullRomCurve3(p.map((v) => new THREE.Vector3(...v))); b.tube(c.getPoints(hi ? 9 : 4).map((v) => [v.x, v.y, v.z] as V3), r, sd); };
    arm([root, [root[0] + k * 0.12, root[1] + 0.06, root[2] + 0.12], [x - k * 0.02, y + 0.36, z + 0.02], [x, y + 0.16, z]]);
    if (retro) { b.mat(0x202324, 0.4).soft(x, y, z, 0.2, 0.32, 0.05, 0.02); } else { b.mat(0x101213, 0.4).soft(x, y, z, 0.25, 0.42, 0.11, 0.04); b.soft(x, y - 0.29, z + 0.005, 0.22, 0.14, 0.1, 0.035); }
    const back = z - (retro ? 0.027 : 0.057); b.mat(0xbfcbd2, 0.04, 1); const pane = (cy: number, w: number, h: number) => b.face([x + w / 2, cy - h / 2, back], [x - w / 2, cy - h / 2, back], [x - w / 2, cy + h / 2, back], [x + w / 2, cy + h / 2, back]); if (retro) pane(y, 0.17, 0.28); else { pane(y, 0.2, 0.36); pane(y - 0.29, 0.17, 0.09); }
  }
}


// A tiny modelling kit: grids, lofts, tubes, slabs and bevelled boxes, all with skin weights, a palette slot and a pattern layer per vertex.
import * as THREE from 'three';
import { clamp } from '../../core/shared';

export type V3 = [number, number, number];
export type W = readonly number[];                       // bone, weight, bone, weight... at most four pairs
export type Skin = W | ((x: number, y: number, z: number) => W);
/** s palette slot, l pattern layer, k 0 cloth / 1 face / 2 glowing tape, sh shade */
export interface Look { s: number; l?: number; k?: number; sh?: number }
export interface Vtx { x: number; y: number; z: number; u: number; v: number; sh: number }
export interface LoftOpt {
  seg: number; w: Skin; look: Look;
  n?: number;                                            // superellipse power, 2 = ellipse
  uv?: 'wrap' | [number, number];                        // whole layer once around, or tile size in metres
  cap?: number;                                          // 1 = close the start, 2 = close the end, 3 = both
  hem?: number;                                          // 1 = turn the start inwards, 2 = the end
  fold?: (a: number, k: number) => number;               // radius factor at angle a, k = 0..1 along the loft
  sag?: (a: number, k: number) => number;                // lowers the edge at angle a, in metres
  flow?: (x: number, y: number, z: number, nx: number, nz: number) => [number, number] | null; // level normals chosen by the caller (null = leave alone), so parts that run into each other show no seam
  keep?: boolean;                                        // do not thin this out in the far model
}
/** 0 = within arm's reach of the camera, 1 = across the road, 2 = far off */
export type Lod = 0 | 1 | 2;
const T = new THREE.Vector3();
const sp = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;

export class Mesh {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; bon: number[] = []; wgt: number[] = []; mat: number[] = []; idx: number[] = [];
  knit = false;                                          // alternate the diagonals, so every second vertex of a grid stands up as a bump
  private m: THREE.Matrix4 | null = null;
  constructor(readonly lod: Lod) {}
  /** Fewer sides further away. */
  private sides(n: number, least: number) { return Math.max(least, Math.round(n * [1, 0.68, 0.38][this.lod])); }
  get tris() { return this.idx.length / 3; }

  /** Everything made inside fn is moved by a rotation (x, y, z order) and an offset. */
  at(p: V3, r: V3, fn: () => void, s = 1) {
    const old = this.m, m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(s, s, s));
    this.m = old ? old.clone().multiply(m) : m; fn(); this.m = old;
  }
  private vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, sh: number, skin: Skin, k: Look): number {
    const w = typeof skin === 'function' ? skin(x, y, z) : skin; let sum = 0, big = 0; const q = [0, 0, 0, 0], b = [0, 0, 0, 0];
    for (let i = 0; i < 4 && i * 2 < w.length; i++) { b[i] = w[i * 2]; q[i] = Math.max(0, w[i * 2 + 1]); sum += q[i]; }
    let tot = 0; for (let i = 0; i < 4; i++) { q[i] = Math.round((q[i] / (sum || 1)) * 255); tot += q[i]; if (q[i] > q[big]) big = i; }
    q[big] += 255 - tot;
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); this.uv.push(u, v); this.bon.push(...b); this.wgt.push(...q);
    this.mat.push(k.s, k.l ?? 0, Math.round(clamp(sh * (k.sh ?? 1), 0, 1) * 255), k.k ?? 0);
    return this.pos.length / 3 - 1;
  }

  /** A sheet of nv rows by nu columns. Normals come from the neighbours; front = seen with rows going up and columns going anticlockwise from above. */
  grid(nu: number, nv: number, wrap: boolean, f: (j: number, i: number, o: Vtx) => void, skin: Skin, look: Look, flip = false) {
    const cols = wrap ? nu + 1 : nu, P = new Float64Array(cols * nv * 3), M = new Float64Array(cols * nv * 3), U: number[] = [], pole: boolean[] = [];
    const o: Vtx = { x: 0, y: 0, z: 0, u: 0, v: 0, sh: 1 };
    for (let i = 0; i < nv; i++) for (let j = 0; j < cols; j++) {
      o.sh = 1; f(j, i, o); T.set(o.x, o.y, o.z); if (this.m) T.applyMatrix4(this.m);
      T.toArray(P, (i * cols + j) * 3); U.push(o.u, o.v, o.sh);
    }
    const g = (i: number, j: number, c: number) => P[(i * cols + (wrap ? ((j % nu) + nu) % nu : clamp(j, 0, cols - 1))) * 3 + c];
    for (let i = 0; i < nv; i++) {
      let wide = 0; for (let j = 0; j < nu; j++) wide = Math.max(wide, Math.abs(g(i, j, 0) - g(i, 0, 0)) + Math.abs(g(i, j, 1) - g(i, 0, 1)) + Math.abs(g(i, j, 2) - g(i, 0, 2)));
      pole.push(wide < 1e-5);
    }
    const at = (i: number, j: number) => {
      const a = Math.min(nv - 1, i + 1), b = Math.max(0, i - 1), d = [0, 1, 2].map((c) => g(a, j, c) - g(b, j, c)), e = [0, 1, 2].map((c) => g(i, j + 1, c) - g(i, j - 1, c));
      T.set(d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]); if (flip) T.negate();
    };
    for (let i = 0; i < nv; i++) for (let j = 0; j < cols; j++) { if (pole[i]) continue; at(i, j); if (T.lengthSq() < 1e-14) T.set(0, 1, 0); T.normalize().toArray(M, (i * cols + j) * 3); }
    for (let i = 0; i < nv; i++) if (pole[i]) {
      const r = pole[i + 1] === false ? i + 1 : i - 1; let x = 0, y = 0, z = 0;
      for (let j = 0; j < nu; j++) { x += M[(r * cols + j) * 3]; y += M[(r * cols + j) * 3 + 1]; z += M[(r * cols + j) * 3 + 2]; }
      T.set(x, y, z).normalize(); for (let j = 0; j < cols; j++) T.toArray(M, (i * cols + j) * 3);
    }
    const base = this.pos.length / 3;
    for (let q = 0; q < cols * nv; q++) this.vert(P[q * 3], P[q * 3 + 1], P[q * 3 + 2], M[q * 3], M[q * 3 + 1], M[q * 3 + 2], U[q * 3], U[q * 3 + 1], U[q * 3 + 2], skin, look);
    for (let i = 0; i < nv - 1; i++) for (let j = 0; j < cols - 1; j++) {
      const a = base + i * cols + j, b = a + 1, c = a + cols, d = c + 1;
      if (this.knit && !((i + j) & 1)) { if (!pole[i + 1]) this.idx.push(a, c, d); if (!pole[i]) this.idx.push(a, d, b); continue; }
      if (!pole[i]) flip ? this.idx.push(a, b, c) : this.idx.push(a, c, b);
      if (!pole[i + 1]) flip ? this.idx.push(b, d, c) : this.idx.push(b, c, d);
    }
  }

  /** Stack of ovals. Row: y, centre x, centre z, half width, front depth, back depth, shade. */
  loft(rows: number[][], o: LoftOpt) {
    let R = rows.map((r) => [r[0], r[1], r[2], r[3], r[4], r[5] ?? r[4], r[6] ?? 1]);
    if (this.lod && !o.keep) R = thin(R, Math.max(this.lod > 1 ? 2 : 3, Math.ceil(R.length * (this.lod > 1 ? 0.34 : 0.62)))); else if (this.lod > 1) R = thin(R, Math.max(2, Math.ceil(R.length * 0.5)));
    if (o.hem && !this.lod) {
      const turn = (r: number[], s: number) => [[r[0] + 0.004 * s, r[1], r[2], r[3] - 0.005, r[4] - 0.005, r[5] - 0.005, 0.55], [r[0] + 0.03 * s, r[1], r[2], r[3] * 0.8, r[4] * 0.8, r[5] * 0.8, 0.25]];
      const up = Math.sign(R[R.length - 1][0] - R[0][0]);
      if (o.hem & 1) R = [...turn(R[0], up).reverse(), ...R]; if (o.hem & 2) R = [...R, ...turn(R[R.length - 1], -up)];
    }
    if (o.cap) {
      const end = (r: number[]) => [r[0], r[1], r[2], 0, 0, 0, r[6]];
      if (o.cap & 1) R = [end(R[0]), R[0].slice(), ...R]; if (o.cap & 2) R = [...R, R[R.length - 1].slice(), end(R[R.length - 1])];
    }
    const seg = this.sides(o.seg, 4), e = 2 / (o.n ?? 2), y0 = R[0][0], y1 = R[R.length - 1][0], span = y1 - y0 || 1;
    let circ = 0; for (const r of R) circ = Math.max(circ, Math.PI * (r[3] + (r[4] + r[5]) / 2));
    const rep = Array.isArray(o.uv) ? Math.max(1, Math.round(circ / o.uv[0])) : 1;
    const from = this.nor.length;
    this.grid(seg, R.length, true, (j, i, q) => {
      const r = R[i], a = (j / seg) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), k = (r[0] - y0) / span, f = o.fold ? o.fold(a, k) : 1;
      q.x = r[1] + r[3] * sp(s, e) * f; q.y = r[0] - (o.sag ? o.sag(a, k) : 0); q.z = r[2] - sp(c, e) * (c < 0 ? r[4] : r[5]) * f; q.sh = r[6];
      q.u = (j / seg) * rep; q.v = Array.isArray(o.uv) ? r[0] / o.uv[1] : y1 > y0 ? k : 1 - k;
    }, o.w, o.look, y1 < y0);
    if (o.flow) for (let i = from; i < this.nor.length; i += 3) { const [a, b] = o.flow(this.pos[i], this.pos[i + 1], this.pos[i + 2], this.nor[i], this.nor[i + 2]) ?? [0, 0], l = Math.hypot(a, b); if (l > 0.2) { this.nor[i] = a / l; this.nor[i + 1] = 0; this.nor[i + 2] = b / l; } }
  }

  /** Round pipe along a path. r = radius, or [side, up] with up measured along `up`. */
  tube(pts: V3[], r: (number | [number, number])[] | number, seg: number, skin: Skin, look: Look, o: { up?: V3; cap?: number; close?: boolean; uv?: [number, number] } = {}) {
    if (this.lod > 1 && pts.length > 3 && !o.close) { const few = (_: unknown, i: number) => i === pts.length - 1 || (i % 2 === 0 && i < pts.length - 2); if (Array.isArray(r)) r = r.filter(few); pts = pts.filter(few); }
    const n = pts.length, V = pts.map((p) => new THREE.Vector3(...p)), up0 = new THREE.Vector3(...(o.up ?? [0, 0, 1])), sg = this.sides(seg, 3);
    const dir = V.map((_, i) => (o.close ? V[(i + 1) % n].clone().sub(V[(i + n - 1) % n]) : V[Math.min(n - 1, i + 1)].clone().sub(V[Math.max(0, i - 1)])).normalize());
    let ref = up0.clone(); const len = [0]; for (let i = 1; i < n; i++) len.push(len[i - 1] + V[i].distanceTo(V[i - 1]));
    const F = dir.map((d) => { const s = new THREE.Vector3().crossVectors(ref, d); if (s.lengthSq() < 1e-6) s.crossVectors(new THREE.Vector3(1, 0, 0.01), d); s.normalize(); const v = new THREE.Vector3().crossVectors(d, s); ref = v.clone(); return [s, v]; });
    const rows: [number, number][] = V.map((_, i) => [i, 1]); if (o.cap && o.cap & 1) rows.unshift([0, 0]); if (o.cap && o.cap & 2) rows.push([n - 1, 0]); if (o.close) rows.push([0, 1]);
    this.grid(sg, rows.length, true, (j, i, q) => {
      const [p, on] = rows[i], rr = Array.isArray(r) ? r[p] : r, [ra, rb] = Array.isArray(rr) ? rr : [rr, rr], a = -(j / sg) * Math.PI * 2, [s, v] = F[p];
      T.copy(V[p]).addScaledVector(s, Math.cos(a) * ra * on).addScaledVector(v, Math.sin(a) * rb * on); q.x = T.x; q.y = T.y; q.z = T.z;
      q.u = o.uv ? j / sg / o.uv[0] : 0; q.v = o.uv ? len[p] / o.uv[1] : 0;
    }, skin, look);
  }

  /** Egg. */
  ball(c: V3, r: V3, nu: number, nv: number, skin: Skin, look: Look, shadeLow = 1) {
    const a = this.sides(nu, 4), b = this.sides(nv, 3);
    this.grid(a, b + 1, true, (j, i, q) => { const t = (i / b) * Math.PI, p = (j / a) * Math.PI * 2; q.x = c[0] + Math.sin(p) * Math.sin(t) * r[0]; q.y = c[1] - Math.cos(t) * r[1]; q.z = c[2] - Math.cos(p) * Math.sin(t) * r[2]; q.u = j / a; q.v = i / b; q.sh = shadeLow + (1 - shadeLow) * (i / b); }, skin, look);
  }

  /** Flat band lying on a surface: path points with their outward normals. */
  strap(pts: V3[], nrm: V3[], w: number, skin: Skin, look: Look, thick = 0.006) {
    const n = this.lod > 1 ? 2 : 3; // far away: no ridge down the middle
    this.grid(n, pts.length, false, (j, i, q) => {
      const p = new THREE.Vector3(...pts[i]), d = new THREE.Vector3(...pts[Math.min(pts.length - 1, i + 1)]).sub(new THREE.Vector3(...pts[Math.max(0, i - 1)])), nn = new THREE.Vector3(...nrm[i]).normalize();
      const s = new THREE.Vector3().crossVectors(nn, d).normalize(); p.addScaledVector(s, (j / (n - 1) - 0.5) * w).addScaledVector(nn, n > 2 && j !== 1 ? 0 : thick); q.x = p.x; q.y = p.y; q.z = p.z; q.u = 1 - j / (n - 1); q.v = i / (pts.length - 1);
    }, skin, look);
  }

  /** Bevelled box: 44 triangles, soft edges. face = pattern layer for the +z side only. */
  box(c: V3, h: V3, bev: number, skin: Skin, look: Look, face?: Look) {
    const v: number[][] = []; // [axis][sign][4 corners]
    const plain = this.lod > 1 || (this.lod > 0 && Math.max(...h) < 0.06); if (plain) bev = 0;
    const ax = [[1, 2], [2, 0], [0, 1]], p = new THREE.Vector3(), n = new THREE.Vector3(), id = (a: number, s: number, q: number) => v[a * 2 + s][q];
    const nm = this.m ? new THREE.Matrix3().getNormalMatrix(this.m) : null;
    for (let a = 0; a < 3; a++) for (let s = 0; s < 2; s++) {
      const row: number[] = [], [b, d] = ax[a];
      for (let q = 0; q < 4; q++) {
        const e = [0, 0, 0], sb = q === 1 || q === 2 ? 1 : -1, sd = q > 1 ? 1 : -1; e[a] = (s ? 1 : -1) * h[a]; e[b] = sb * (h[b] - bev); e[d] = sd * (h[d] - bev);
        p.set(c[0] + e[0], c[1] + e[1], c[2] + e[2]); n.set(0, 0, 0).setComponent(a, s ? 1 : -1); if (this.m) { p.applyMatrix4(this.m); n.applyMatrix3(nm!).normalize(); }
        const f = a === 2 && s === 1 && face; row.push(this.vert(p.x, p.y, p.z, n.x, n.y, n.z, (sb + 1) / 2, (sd + 1) / 2, a === 1 ? (s ? 1 : 0.6) : 1, skin, f || look));
      }
      v.push(row); s ? this.idx.push(row[0], row[1], row[2], row[0], row[2], row[3]) : this.idx.push(row[0], row[2], row[1], row[0], row[3], row[2]);
    }
    if (plain) return;
    const quad = (a: number, b: number, d: number, e: number) => { // orient by the box centre
      const g = (i: number, o: THREE.Vector3) => o.fromArray(this.pos, i * 3), A = g(a, new THREE.Vector3()), B = g(b, new THREE.Vector3()), D = g(d, new THREE.Vector3()), E = g(e, new THREE.Vector3());
      const m = A.clone().add(B).add(D).add(E).multiplyScalar(0.25), o = p.set(...c); if (this.m) o.applyMatrix4(this.m); const nn = B.sub(A).cross(D.clone().sub(A));
      nn.dot(m.sub(o)) > 0 ? this.idx.push(a, b, d, a, d, e) : this.idx.push(a, d, b, a, e, d);
    };
    // the corner q of face (axis a) is at signs (sb, sd) on axes b = a+1, d = a+2
    const cor = (sb: number, sd: number) => (sd < 0 ? (sb < 0 ? 0 : 1) : sb < 0 ? 3 : 2);
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3; for (const s of [-1, 1]) for (const t of [-1, 1]) quad(id(a, +(s > 0), cor(t, -1)), id(a, +(s > 0), cor(t, 1)), id(b, +(t > 0), cor(1, s)), id(b, +(t > 0), cor(-1, s))); }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      const a = id(0, +(x > 0), cor(y, z)), b = id(1, +(y > 0), cor(z, x)), d = id(2, +(z > 0), cor(x, y)); x * y * z > 0 ? this.idx.push(a, b, d) : this.idx.push(a, d, b);
    }
  }

  /** Upright slab with a drawn outline (x, z), anticlockwise from above: soles, trays, newspapers. */
  slab(out: [number, number][], y0: number, y1: number, skin: Skin, look: Look, grow = 0) {
    const n = out.length, cx = out.reduce((a, p) => a + p[0], 0) / n, cz = out.reduce((a, p) => a + p[1], 0) / n;
    const rows: [number, number, number][] = [[y0, 1, 0.55], [y1, 1 + grow, 1], [y1, 0.96 + grow, 1], [y1, 0, 1]]; if (this.lod > 1) rows.splice(2, 2); else rows.unshift([y0, 0, 0.4]);
    this.grid(n, rows.length, true, (j, i, q) => { const p = out[j % n], [y, k, s] = rows[i]; q.x = cx + (p[0] - cx) * k; q.z = cz + (p[1] - cz) * k; q.y = y; q.sh = s; q.u = p[0]; q.v = p[1]; }, skin, look);
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), n = this.pos.length / 3, N = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) N[i * 4 + c] = Math.round(clamp(this.nor[i * 3 + c], -1, 1) * 127);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('aBone', new THREE.BufferAttribute(new Uint8Array(this.bon), 4));
    g.setAttribute('aWgt', new THREE.BufferAttribute(new Uint8Array(this.wgt), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(this.mat), 4));
    g.setIndex(this.idx); return g;
  }
}

/** Drop the rows that matter least to the outline until `want` are left. */
function thin(R: number[][], want: number): number[][] {
  R = R.slice();
  while (R.length > want) {
    let best = 1, err = Infinity;
    for (let i = 1; i < R.length - 1; i++) {
      const a = R[i - 1], b = R[i], c = R[i + 1], k = (b[0] - a[0]) / (c[0] - a[0] || 1); let e = 0;
      for (let q = 1; q < 6; q++) e += Math.abs(b[q] - (a[q] + (c[q] - a[q]) * k)); e += Math.abs(c[0] - a[0]) * 0.02;
      if (e < err) { err = e; best = i; }
    }
    R.splice(best, 1);
  }
  return R;
}

// Small mesh writer: everything on the bus is appended to a handful of these and drawn in few calls.
import * as THREE from 'three';

export type V3 = [number, number, number];
const c0 = new THREE.Color();
export const lin = (hex: number): V3 => { c0.setHex(hex); return [c0.r, c0.g, c0.b]; };
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Buf {
  pos: number[] = []; nor: number[] = []; idx: number[] = [];
  at: Record<string, { n: number; d: number[]; cur: number[] }> = {};
  private m: THREE.Matrix4 | null = null; private nm = new THREE.Matrix3(); private flip = false;
  constructor(defs: Record<string, number>) { for (const k in defs) this.at[k] = { n: defs[k], d: [], cur: new Array(defs[k]).fill(0) }; }
  set(name: string, ...v: number[]) { this.at[name].cur = v; return this; }
  /** Run fn with every vertex moved by m. */
  put(m: THREE.Matrix4, fn: () => void) { this.m = m; this.nm.getNormalMatrix(m); this.flip = m.determinant() < 0; fn(); this.m = null; this.flip = false; }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number): number {
    if (this.m) {
      const e = this.m.elements, n = this.nm.elements;
      [x, y, z] = [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
      [nx, ny, nz] = unit([n[0] * nx + n[3] * ny + n[6] * nz, n[1] * nx + n[4] * ny + n[7] * nz, n[2] * nx + n[5] * ny + n[8] * nz]);
    }
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz);
    for (const k in this.at) this.at[k].d.push(...this.at[k].cur);
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) { if (this.flip) this.idx.push(a, c, b); else this.idx.push(a, b, c); }
  quad(a: number, b: number, c: number, d: number) { this.tri(a, b, c); this.tri(a, c, d); }
  /** Flat quad, corners counter-clockwise seen from outside. */
  face(a: V3, b: V3, c: V3, d: V3) {
    const n = unit(cross(sub(b, a), sub(d, a)));
    const i = [a, b, c, d].map((p) => this.v(p[0], p[1], p[2], n[0], n[1], n[2])); this.quad(i[0], i[1], i[2], i[3]);
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    for (const k in this.at) g.setAttribute(k, new THREE.Float32BufferAttribute(this.at[k].d, this.at[k].n));
    g.setIndex(this.idx);
    return g;
  }
}

/** Opaque parts: vertex colour plus aRM = roughness, metalness, own glow. Glow -1 marks parts to hide from the driver's eye. */
export class Solid extends Buf {
  hideInCab = false;
  constructor() { super({ color: 3, aRM: 3 }); }
  mat(hex: number, rough = 0.6, metal = 0, glow = 0) { this.set('color', ...lin(hex)); this.set('aRM', rough, metal, this.hideInCab ? -1 : glow); return this; }
  /** Plain box; skip = faces to leave out, e.g. 'y-' for the underside. */
  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, skip = '') {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    if (!skip.includes('x+')) this.face([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (!skip.includes('x-')) this.face([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (!skip.includes('y+')) this.face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    if (!skip.includes('y-')) this.face([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    if (!skip.includes('z+')) this.face([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    if (!skip.includes('z-')) this.face([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    return this;
  }
  /** Box with soft edges (44 triangles). */
  soft(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, b: number) {
    const h = [sx / 2, sy / 2, sz / 2], id: number[][] = [];
    for (let k = 0; k < 8; k++) {
      const s = [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1]; id[k] = [];
      for (let a = 0; a < 3; a++) { const p = [0, 1, 2].map((q) => s[q] * (q === a ? h[q] : h[q] - b)), n = [0, 0, 0]; n[a] = s[a]; id[k][a] = this.v(cx + p[0], cy + p[1], cz + p[2], n[0], n[1], n[2]); }
    }
    const P = (i: number) => [this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]] as V3, N = (i: number) => [this.nor[i * 3], this.nor[i * 3 + 1], this.nor[i * 3 + 2]] as V3;
    // wind each piece by its own vertex normals instead of keeping a table
    const add = (q: number[]) => { const n = cross(sub(P(q[1]), P(q[0])), sub(P(q[2]), P(q[0]))); let m = 0; for (const i of q) { const v = N(i); m += n[0] * v[0] + n[1] * v[1] + n[2] * v[2]; } if (m < 0) q.reverse(); this.idx.push(q[0], q[1], q[2]); if (q.length > 3) this.idx.push(q[0], q[2], q[3]); };
    for (let a = 0; a < 3; a++) {
      const u = 1 << ((a + 1) % 3), w = 1 << ((a + 2) % 3), bit = 1 << a;
      for (const o of [0, bit]) add([o, o | u, o | u | w, o | w].map((k) => id[k][a]));
      for (const o of [0, u, w, u | w]) { const a1 = (a + 1) % 3, a2 = (a + 2) % 3; add([id[o][a1], id[o | bit][a1], id[o | bit][a2], id[o][a2]]); }
    }
    for (let k = 0; k < 8; k++) add([id[k][0], id[k][1], id[k][2]]);
    return this;
  }
  /** Outline in (z, y) pushed from x0 to x1. */
  prism(pts: [number, number][], x0: number, x1: number, caps = true) {
    let area = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += p[0] * q[1] - q[0] * p[1]; });
    const p = area > 0 ? pts : [...pts].reverse(), n = p.length;
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; this.face([x1, a[1], a[0]], [x0, a[1], a[0]], [x0, b[1], b[0]], [x1, b[1], b[0]]); }
    if (caps) {
      const t = THREE.ShapeUtils.triangulateShape(p.map((q) => new THREE.Vector2(q[0], q[1])), []);
      const L = p.map((q) => this.v(x1, q[1], q[0], 1, 0, 0)), R = p.map((q) => this.v(x0, q[1], q[0], -1, 0, 0));
      for (const [a, b, c] of t) { this.tri(L[a], L[c], L[b]); this.tri(R[a], R[b], R[c]); }
    }
    return this;
  }
  tube(path: V3[], r: number, sides = 6, caps = true) {
    let up: V3 = [0.13, 0.98, 0.21]; const rings: number[][] = [];
    path.forEach((p, i) => {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], t = unit(sub(b, a));
      if (Math.abs(t[0] * up[0] + t[1] * up[1] + t[2] * up[2]) > 0.95) up = [0.98, 0.1, 0.17];
      const s = unit(cross(up, t)); up = cross(t, s); const ring: number[] = [];
      for (let k = 0; k < sides; k++) { const g = (k / sides) * Math.PI * 2, c = Math.cos(g), d = Math.sin(g), n: V3 = [s[0] * c + up[0] * d, s[1] * c + up[1] * d, s[2] * c + up[2] * d]; ring.push(this.v(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r, ...n)); }
      rings.push(ring);
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) { const l = (k + 1) % sides; this.quad(rings[i][k], rings[i][l], rings[i + 1][l], rings[i + 1][k]); }
    if (caps) { const e = rings[rings.length - 1], f = rings[0]; for (let k = 1; k + 1 < sides; k++) { this.tri(e[0], e[k], e[k + 1]); this.tri(f[0], f[k + 1], f[k]); } }
    return this;
  }
  /** Turned part about the X axis. prof = [radius, x, colour?]; each step is its own flat band unless soft. */
  turn(prof: [number, number, number?][], segs: number, soft = false) {
    const nrm = (i: number): [number, number] => { const a = prof[i], b = prof[i + 1], dr = b[0] - a[0], dx = b[1] - a[1], l = Math.hypot(dr, dx) || 1; return [dx / l, -dr / l]; };
    for (let i = 0; i + 1 < prof.length; i++) {
      const a = prof[i], b = prof[i + 1], n = nrm(i); let na = n, nb = n;
      if (soft) { const mix = (q: [number, number]): [number, number] => { const x = n[0] + q[0], y = n[1] + q[1], l = Math.hypot(x, y); return n[0] * q[0] + n[1] * q[1] > 0.4 ? [x / l, y / l] : n; }; if (i > 0) na = mix(nrm(i - 1)); if (i + 2 < prof.length) nb = mix(nrm(i + 1)); }
      if (a[2] !== undefined) this.set('color', ...lin(a[2]));
      let p0 = -1, p1 = -1;
      for (let k = 0; k <= segs; k++) {
        const g = (k / segs) * Math.PI * 2, c = Math.cos(g), s = Math.sin(g);
        const q0 = this.v(a[1], a[0] * c, a[0] * s, na[1], na[0] * c, na[0] * s), q1 = this.v(b[1], b[0] * c, b[0] * s, nb[1], nb[0] * c, nb[0] * s);
        if (k) { if (b[0] > 1e-4) this.tri(p0, q1, p1); if (a[0] > 1e-4) this.tri(p0, q0, q1); }
        p0 = q0; p1 = q1;
      }
    }
    return this;
  }
}

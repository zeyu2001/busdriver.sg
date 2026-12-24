// Geometry kit for the driver's cab: collects many small parts into one buffer, so the whole cab is a handful of draw calls.
// Every vertex carries its own colour, roughness, metalness, edge wear, grain, lamp number and baked daylight.
import * as THREE from 'three';

export type V3 = [number, number, number];
/** Rectangle in the atlas, 0..1, v up. */
export interface Rect { u0: number; v0: number; u1: number; v1: number }
export interface Style {
  c: number;            // sRGB hex
  r?: number;           // roughness, default 0.85
  m?: number;           // metalness
  wear?: number;        // 0..1 rubbed paint on bevels
  grain?: number;       // 0..1 dust and mottling
  lamp?: number;        // index into uLamp, 0 = never lit
  lift?: number;        // least daylight this part gets, for thin cloth and paper that light shines through
}
const colours = new Map<number, THREE.Color>();
const rgb = (c: number) => { let v = colours.get(c); if (!v) colours.set(c, (v = new THREE.Color(c))); return v; };
const v = new THREE.Vector3(), n3 = new THREE.Matrix3(), q = new THREE.Quaternion(), e = new THREE.Euler();

export class Kit {
  pos: number[] = []; nor: number[] = []; col: number[] = []; surf: number[] = []; lamp: number[] = []; uv: number[] = []; idx: number[] = [];
  skinI: number[] = []; skinW: number[] = [];
  /** Bone for what follows; [a, b, w] blends towards b. */
  bone: number | [number, number, number] = 0;
  private m = new THREE.Matrix4(); private flip = false; private nm = new THREE.Matrix3();
  /** coarse: phones. Small and thin parts lose their chamfers and round corners get fewer steps. */
  constructor(private white: [number, number], private coarse = false) {}

  get count() { return this.pos.length / 3; }

  /** Run fn with a nested transform: move, then rotate (XYZ, radians). */
  at(p: V3, r: V3 | null, fn: () => void) {
    const o = new THREE.Matrix4(); if (r) o.makeRotationFromQuaternion(q.setFromEuler(e.set(r[0], r[1], r[2]))); o.setPosition(p[0], p[1], p[2]);
    this.mat(o, fn);
  }
  mat(o: THREE.Matrix4, fn: () => void) {
    const save = this.m, f = this.flip; this.m = save.clone().multiply(o); this.nm = n3.getNormalMatrix(this.m).clone(); this.flip = this.m.determinant() < 0;
    fn();
    this.m = save; this.flip = f; this.nm = n3.getNormalMatrix(save).clone();
  }
  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, s: Style, wear = 0, u?: number, w?: number): number {
    v.set(x, y, z).applyMatrix4(this.m); this.pos.push(v.x, v.y, v.z);
    v.set(nx, ny, nz).applyMatrix3(this.nm).normalize(); this.nor.push(v.x, v.y, v.z);
    const c = rgb(s.c); this.col.push(c.r, c.g, c.b);
    this.surf.push(s.r ?? 0.85, s.m ?? 0, wear * (s.wear ?? 0.35), s.grain ?? 0.5);
    this.lamp.push(s.lamp ?? 0, s.lift ?? 0);
    this.uv.push(u ?? this.white[0], w ?? this.white[1]);
    const b = this.bone; if (typeof b === 'number') { this.skinI.push(b, 0, 0, 0); this.skinW.push(1, 0, 0, 0); } else { this.skinI.push(b[0], b[1], 0, 0); this.skinW.push(1 - b[2], b[2], 0, 0); }
    return this.count - 1;
  }
  tri(a: number, b: number, c: number) { if (this.flip) this.idx.push(a, c, b); else this.idx.push(a, b, c); }
  quad(a: number, b: number, c: number, d: number) { this.tri(a, b, c); this.tri(a, c, d); }

  /** Box with chamfered edges; shading runs smoothly over the chamfer, which also takes the wear. */
  box(w: number, h: number, d: number, s: Style, b = 0.004) {
    const X = w / 2, Y = h / 2, Z = d / 2; b = this.coarse && (Math.max(w, h, d) < 0.12 || w + h + d - Math.max(w, h, d) < 0.12) ? 0 : Math.min(b, X * 0.9, Y * 0.9, Z * 0.9);
    const id = (ax: number, sg: number, i: number, j: number, wear: number) => { // corner i,j (±1) of the face on axis ax
      const p = [0, 0, 0], n = [0, 0, 0], a1 = (ax + 1) % 3, a2 = (ax + 2) % 3, H = [X, Y, Z];
      p[ax] = sg * H[ax]; p[a1] = i * (H[a1] - b); p[a2] = j * (H[a2] - b); n[ax] = sg;
      return this.vert(p[0], p[1], p[2], n[0], n[1], n[2], s, wear);
    };
    for (let ax = 0; ax < 3; ax++) for (const sg of [1, -1]) {
      const f = [id(ax, sg, -1, -1, 0), id(ax, sg, 1, -1, 0), id(ax, sg, 1, 1, 0), id(ax, sg, -1, 1, 0)];
      if (sg > 0) this.quad(f[0], f[1], f[2], f[3]); else this.quad(f[0], f[3], f[2], f[1]);
    }
    if (b <= 0) return;
    // edges: between face (ax,+/-) and face (a1,+/-)
    for (let ax = 0; ax < 3; ax++) { const a1 = (ax + 1) % 3;
      for (const s0 of [1, -1]) for (const s1 of [1, -1]) {
        // on face ax, coords are (a1, a2); on face a1, coords are (a2, ax)
        const p = [id(ax, s0, s1, -1, 1), id(ax, s0, s1, 1, 1), id(a1, s1, 1, s0, 1), id(a1, s1, -1, s0, 1)];
        if (s0 * s1 > 0) this.quad(p[0], p[3], p[2], p[1]); else this.quad(p[0], p[1], p[2], p[3]);
      }
    }
    for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) {
      const a = id(0, x, y, z, 1), c = id(1, y, z, x, 1), d2 = id(2, z, x, y, 1);
      if (x * y * z > 0) this.tri(a, c, d2); else this.tri(a, d2, c);
    }
  }

  /** Rounded-rectangle plate facing +Z, back at z = 0, front at z = d. Optional atlas picture on the front (its own style). */
  plate(w: number, h: number, d: number, r: number, s: Style, o: { bevel?: number; face?: Style; uv?: Rect; seg?: number; back?: boolean } = {}) {
    const small = this.coarse && w * h < 0.004, b = small ? 0 : Math.min(o.bevel ?? 0.002, d * 0.9), seg = this.coarse ? (r > 0.3 * Math.min(w, h) ? 4 : small ? 1 : 2) : (o.seg ?? 4), ring = (inset: number) => {
      const out: [number, number, number, number][] = [], X = w / 2 - r, Y = h / 2 - r, R = Math.max(0.0001, r - inset);
      for (const [cx, cy, a0] of [[X, Y, 0], [-X, Y, 1], [-X, -Y, 2], [X, -Y, 3]]) for (let i = 0; i <= seg; i++) { const a = (a0 + i / seg) * Math.PI / 2, c = Math.cos(a), t = Math.sin(a); out.push([cx + c * R, cy + t * R, c, t]); }
      return out;
    };
    const outer = ring(0), inner = ring(b), N = outer.length, F = o.face ?? s;
    const band = (A: number[], B: number[]) => { for (let i = 0; i < N; i++) { const j = (i + 1) % N; this.quad(A[i], A[j], B[j], B[i]); } };
    if (d > 0.0005) band(outer.map((p) => this.vert(p[0], p[1], 0, p[2], p[3], 0, s)), outer.map((p) => this.vert(p[0], p[1], d - b, p[2], p[3], 0, s)));
    if (b > 0.0002) band(outer.map((p) => this.vert(p[0], p[1], d - b, p[2], p[3], 0.05, s, 1)), inner.map((p) => this.vert(p[0], p[1], d, p[2] * 0.2, p[3] * 0.2, 1, s, 1)));
    const cap = (rg: typeof inner, z: number, nz: number, st: Style, uv?: Rect) => {
      const at = (x: number, y: number) => (uv ? [uv.u0 + (x / w + 0.5) * (uv.u1 - uv.u0), uv.v0 + (y / h + 0.5) * (uv.v1 - uv.v0)] : [undefined, undefined]);
      const c = this.vert(0, 0, z, 0, 0, nz, st, 0, ...(at(0, 0) as [number, number])), k = rg.map((p) => this.vert(p[0], p[1], z, 0, 0, nz, st, 0, ...(at(p[0], p[1]) as [number, number])));
      for (let i = 0; i < N; i++) { const j = (i + 1) % N; if (nz > 0) this.tri(c, k[i], k[j]); else this.tri(c, k[j], k[i]); }
    };
    cap(inner, d, 1, F, o.uv); if (o.back) cap(outer, 0, -1, s);
  }

  /** Turned shape around Y from [radius, y] pairs, bottom to top. Corners sharper than ~40 degrees stay crisp. */
  lathe(prof: [number, number][], seg: number, s: Style, arc = Math.PI * 2, sx = 1) {
    if (this.coarse) seg = Math.max(6, Math.round(seg * 0.8));
    const dir = (i: number): [number, number] => { const [r0, y0] = prof[i], [r1, y1] = prof[i + 1], l = Math.hypot(r1 - r0, y1 - y0) || 1; return [(y1 - y0) / l, -(r1 - r0) / l]; };
    const soft = (a: [number, number], b: [number, number]): [number, number] => (a[0] * b[0] + a[1] * b[1] > 0.76 ? [a[0] + b[0], a[1] + b[1]] : a);
    const row = (i: number, n: [number, number]) => { const out: number[] = []; for (let k = 0; k <= seg; k++) { const a = (k / seg) * arc, c = Math.cos(a), t = Math.sin(a); out.push(this.vert(prof[i][0] * c * sx, prof[i][1], prof[i][0] * t, n[0] * c, n[1], n[0] * t, s)); } return out; };
    for (let i = 0; i < prof.length - 1; i++) {
      const d = dir(i), A = row(i, i ? soft(d, dir(i - 1)) : d), B = row(i + 1, i < prof.length - 2 ? soft(d, dir(i + 1)) : d);
      for (let k = 0; k < seg; k++) this.quad(A[k], B[k], B[k + 1], A[k + 1]);
    }
  }
  cyl(r0: number, r1: number, h: number, seg: number, s: Style, b = 0) {
    this.lathe(b > 0 ? [[0, 0], [r0 - b, 0], [r0, b], [r1, h - b], [r1 - b, h], [0, h]] : [[0, 0], [r0, 0], [r1, h], [0, h]], seg, s);
  }

  /** Pipe through points (Catmull-Rom), radius fixed or by position 0..1, optionally flattened: rad returns [across, thickness]. */
  tube(pts: V3[], rad: number | ((t: number) => number | [number, number]), seg: number, rings: number, s: Style, o: { closed?: boolean; caps?: boolean; up?: V3; boneAt?: (t: number) => number | [number, number, number]; straight?: boolean } = {}) {
    const P = pts.map((p) => new THREE.Vector3(...p));
    const cv = o.straight ? null : new THREE.CatmullRomCurve3(P, !!o.closed, 'centripetal'), line = new THREE.CurvePath<THREE.Vector3>();
    if (o.straight) for (let i = 0; i < P.length - 1; i++) line.add(new THREE.LineCurve3(P[i], P[i + 1]));
    const curve = cv ?? line, T = new THREE.Vector3(), N = new THREE.Vector3(...(o.up ?? [0.13, 0.98, 0.11])), B = new THREE.Vector3(), rows: number[][] = [], keep = this.bone;
    for (let i = 0; i <= rings; i++) { const t = i / rings, p = curve.getPointAt(t); curve.getTangentAt(Math.min(0.9999, t), T); B.crossVectors(T, N).normalize(); N.crossVectors(B, T).normalize();
      const R = typeof rad === 'number' ? rad : rad(t), a = Array.isArray(R) ? R[0] : R, b = Array.isArray(R) ? R[1] : R; if (o.boneAt) this.bone = o.boneAt(t);
      const ring = (n: number, nor: (c: number, z: number) => V3) => { const out: number[] = []; for (let k = 0; k <= n; k++) { const g = (k / seg) * Math.PI * 2, c = Math.cos(g), z = Math.sin(g), m = nor(c, z); out.push(this.vert(p.x + B.x * a * c + N.x * b * z, p.y + B.y * a * c + N.y * b * z, p.z + B.z * a * c + N.z * b * z, m[0], m[1], m[2], s)); } return out; };
      const row = ring(seg, (c, z) => [B.x * c * b + N.x * z * a, B.y * c * b + N.y * z * a, B.z * c * b + N.z * z * a]);
      if (i) for (let k = 0; k < seg; k++) this.quad(rows[i - 1][k], row[k], row[k + 1], rows[i - 1][k + 1]);
      rows.push(row);
      if (o.caps !== false && !o.closed && (i === 0 || i === rings)) { const sg = i ? 1 : -1, end = (): V3 => [T.x * sg, T.y * sg, T.z * sg], c0 = this.vert(p.x, p.y, p.z, ...end(), s), rim = ring(seg - 1, end); for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; if (sg > 0) this.tri(c0, rim[j], rim[k]); else this.tri(c0, rim[k], rim[j]); } }
    }
    this.bone = keep;
  }

  /** Surface from f(u,v), normal = du x dv unless flipped. */
  grid(nu: number, nv: number, f: (u: number, v: number) => V3, s: Style | ((u: number, v: number) => Style), o: { flip?: boolean; wear?: (u: number, v: number) => number; uv?: Rect } = {}) {
    const h = 1e-3, a = new THREE.Vector3(), b = new THREE.Vector3(), id: number[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, w = j / nv, p = f(u, w), u1 = Math.min(1, u + h), u0 = Math.max(0, u - h), v1 = Math.min(1, w + h), v0 = Math.max(0, w - h), A = f(u0, w), B = f(u1, w), C = f(u, v0), D = f(u, v1);
      a.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]).normalize(); b.set(D[0] - C[0], D[1] - C[1], D[2] - C[2]).normalize(); a.cross(b).normalize(); if (o.flip) a.negate();
      id.push(this.vert(p[0], p[1], p[2], a.x, a.y, a.z, typeof s === 'function' ? s(u, w) : s, o.wear ? o.wear(u, w) : 0, o.uv ? o.uv.u0 + u * (o.uv.u1 - o.uv.u0) : undefined, o.uv ? o.uv.v0 + w * (o.uv.v1 - o.uv.v0) : undefined));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; if (o.flip) this.quad(id[k], id[k + nu + 1], id[k + nu + 2], id[k + 1]); else this.quad(id[k], id[k + 1], id[k + nu + 2], id[k + nu + 1]); }
  }
  ball(rx: number, ry: number, rz: number, seg: number, s: Style) {
    if (this.coarse) seg = Math.max(5, Math.round(seg * 0.7));
    this.grid(seg, Math.max(3, seg >> 1), (u, w) => { const a = -u * Math.PI * 2, t = (w - 0.5) * Math.PI * 0.9999; return [Math.cos(a) * Math.cos(t) * rx, Math.sin(t) * ry, Math.sin(a) * Math.cos(t) * rz]; }, s);
  }

  /** Append an indexed blob (see sdf.ts), already coloured. */
  blob(g: { pos: Float32Array; nor: Float32Array; col: Float32Array; idx: Uint32Array }, s: Style) {
    const base = this.count; for (let i = 0; i < g.pos.length; i += 3) { const k = this.vert(g.pos[i], g.pos[i + 1], g.pos[i + 2], g.nor[i], g.nor[i + 1], g.nor[i + 2], s); this.col[k * 3] = g.col[i]; this.col[k * 3 + 1] = g.col[i + 1]; this.col[k * 3 + 2] = g.col[i + 2]; }
    for (let i = 0; i < g.idx.length; i += 3) this.tri(base + g.idx[i], base + g.idx[i + 1], base + g.idx[i + 2]);
  }

  geometry(skinned: boolean): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), F = (a: number[], k: number) => new THREE.BufferAttribute(new Float32Array(a), k);
    g.setAttribute('position', F(this.pos, 3)); g.setAttribute('normal', F(this.nor, 3)); g.setAttribute('color', F(this.col, 3)); g.setAttribute('uv', F(this.uv, 2)); g.setAttribute('aLamp', F(this.lamp, 2));
    g.setAttribute('aSurf', new THREE.BufferAttribute(new Uint8Array(this.surf.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255))), 4, true));
    if (skinned) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(this.skinI), 4)); g.setAttribute('skinWeight', F(this.skinW, 4)); }
    g.setIndex(this.count > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.idx), 1) : new THREE.BufferAttribute(new Uint16Array(this.idx), 1));
    return g;
  }
}

// One geometry builder and one material for all Marina Bay landmarks, so each landmark is a single draw call.
// Surface detail (windows, balconies, joints, scales) is drawn by the shader from uv, with exact pixel coverage: no textures, no shimmer far away.
import * as THREE from 'three';
import { G } from '../../../core/shared';

export type V = [number, number, number];
export type P2 = [number, number];
/** Level of detail: 0 far (< 400 triangles), 1 phones, 2 near on good machines. */
export type Lod = 0 | 1 | 2;

/** What the shader draws. uv unit in brackets; a and b are 0..1 unless noted. */
export const PLAIN = 0;     // a: how much the night glow breathes
export const PANEL = 1;     // [m] cladding joints, a = joint spacing across / 25.5 m, b = spacing up / 25.5 m
export const GLASS = 2;     // [bay, floor] curtain wall, a = spandrel share, b = mullion share, glow colour = frame, glow strength = share of lit rooms
export const BALCONY = 3;   // [bay, floor] planted balconies, a = slab share, b = partition share
export const DIAMOND = 4;   // [m] diagonal metal shingles, a = size / 25.5 m
export const STONE = 5;     // [bay, floor] punched windows, a = window width, b = window height
export const LEAF = 6;      // [m] foliage
export const LATTICE = 7;   // [cell] triangulated glass, a = bar share, b = strength of diagonal bars (0.04 = none, and green-white light inside), glow colour = bars, glow strength = inner light
export const WATER = 8;     // [m] pool or fountain water
export const STRIPE = 9;    // [m] horizontal bands, a = period / 25.5 m, b = share of the second colour (= glow colour); gk floodlights both
export const SCALE = 10;    // [scale] fish scales, a = strength

export interface Paint { rough?: number; metal?: number; pat?: number; a?: number; b?: number; glow?: number; gk?: number }

const B = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const mix3 = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mix2 = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V): V => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Point at t (0..1) along a polyline, by length. */
export function along(line: P2[], t: number): P2 {
  let L = 0; for (let i = 1; i < line.length; i++) L += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  let d = Math.max(0, Math.min(1, t)) * L;
  for (let i = 1; i < line.length; i++) { const s = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]); if (d <= s || i === line.length - 1) return mix2(line[i - 1], line[i], s ? Math.min(1, d / s) : 0); d -= s; }
  return line[0];
}
/** Signed: positive = the order in which walls() faces out. */
const area = (r: P2[]) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
export const ccw = (r: P2[]): P2[] => (area(r) < 0 ? r.slice().reverse() : r);
/** Moves every edge of a ring inwards by d (outwards if negative). */
export function inset(ring: P2[], d: number): P2[] {
  const r = ccw(ring), n = r.length;
  return r.map((p, i) => {
    const a = r[(i + n - 1) % n], b = r[(i + 1) % n];
    const u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(u[0], u[1]) || 1, lv = Math.hypot(v[0], v[1]) || 1;
    const n1: P2 = [-u[1] / lu, u[0] / lu], n2: P2 = [-v[1] / lv, v[0] / lv], k = Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] + ((n1[0] + n2[0]) / k) * d, p[1] + ((n1[1] + n2[1]) / k) * d];
  });
}

export class Geo {
  private p: number[] = []; private n: number[] = []; private t: number[] = []; private c: number[] = []; private g: number[] = []; private m: number[] = []; private i: number[] = []; private h: number[] = [];
  /** Set before adding parts that turn: pivot x y z, then 1 to turn with the wheel or 0 to stay upright. */
  hub: [number, number, number, number] | null = null;
  private C = [255, 255, 255, 0]; private W = [0, 0, 0, 0]; private M = [180, 0, 0, 0];
  get tris() { return this.i.length / 3; }

  /** Sets the paint for everything added after it. gk 0..1 is the night glow (1 = very bright). */
  paint(hex: number, o: Paint = {}): this {
    const g = o.glow ?? 0;
    this.C = [hex >> 16, (hex >> 8) & 255, hex & 255, o.pat ?? 0];
    this.W = [g >> 16, (g >> 8) & 255, g & 255, B(o.gk ?? 0)];
    this.M = [B(o.rough ?? 0.75), B(o.metal ?? 0), B(o.a ?? 0), B(o.b ?? 0)];
    return this;
  }
  vert(x: V, n: V, u = 0, v = 0): number {
    this.p.push(x[0], x[1], x[2]); this.n.push(n[0], n[1], n[2]); this.t.push(u, v);
    this.c.push(...this.C); this.g.push(...this.W); this.m.push(...this.M); if (this.hub) this.h.push(...this.hub);
    return this.p.length / 3 - 1;
  }
  /** a b c counter-clockwise seen from the side that shows. */
  tri(a: V, b: V, c: V, uv?: [P2, P2, P2]): this {
    const n = unit(cross(sub(b, a), sub(c, a))), q = uv ?? [[0, 0], [1, 0], [0, 1]];
    this.i.push(this.vert(a, n, q[0][0], q[0][1]), this.vert(b, n, q[1][0], q[1][1]), this.vert(c, n, q[2][0], q[2][1]));
    return this;
  }
  /** a b c d counter-clockwise seen from the side that shows; uv runs a->b (u) and a->d (v). */
  quad(a: V, b: V, c: V, d: V, u0 = 0, v0 = 0, u1 = 1, v1 = 1): this {
    let n = cross(sub(c, a), sub(d, b)); if (Math.hypot(...n) < 1e-9) return this; n = unit(n);
    const i = this.vert(a, n, u0, v0); this.vert(b, n, u1, v0); this.vert(c, n, u1, v1); this.vert(d, n, u0, v1);
    this.i.push(i, i + 1, i + 2, i, i + 2, i + 3);
    return this;
  }
  /** Curved sheet with smooth normals. It shows on the side where du x dv points (or the other with flip). */
  grid(nu: number, nv: number, f: (u: number, v: number) => V, uv: (u: number, v: number) => P2 = (u, v) => [u, v], flip = false, wrap = false): this {
    const q: V[] = [], N: V[] = [], w = nu + 1;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { q.push(f(i / nu, j / nv)); N.push([0, 0, 0]); }
    const acc = (a: number, b: number, c: number) => { const n = cross(sub(q[b], q[a]), sub(q[c], q[a])); for (const k of [a, b, c]) for (let e = 0; e < 3; e++) N[k][e] += n[e]; };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; acc(a, a + 1, a + w + 1); acc(a, a + w + 1, a + w); }
    if (wrap) for (let j = 0; j <= nv; j++) { const a = j * w, b = a + nu; for (let e = 0; e < 3; e++) N[a][e] = N[b][e] = N[a][e] + N[b][e]; }
    const s = flip ? -1 : 1, o = this.p.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * w + i, n = unit(N[k]), t = uv(i / nu, j / nv); this.vert(q[k], [n[0] * s, n[1] * s, n[2] * s], t[0], t[1]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * w + i; if (flip) this.i.push(a, a + w + 1, a + 1, a, a + w, a + w + 1); else this.i.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); }
    return this;
  }
  /** Box standing on y, turned by ry. uv in metres. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, bottom = false): this {
    const c = Math.cos(ry), s = Math.sin(ry), P = (a: number, b: number, e: number): V => [x + a * c + e * s, y + b, z - a * s + e * c];
    const X = w / 2, Z = d / 2;
    this.quad(P(-X, 0, Z), P(X, 0, Z), P(X, h, Z), P(-X, h, Z), 0, y, w, y + h).quad(P(X, 0, -Z), P(-X, 0, -Z), P(-X, h, -Z), P(X, h, -Z), 0, y, w, y + h)
      .quad(P(X, 0, Z), P(X, 0, -Z), P(X, h, -Z), P(X, h, Z), 0, y, d, y + h).quad(P(-X, 0, -Z), P(-X, 0, Z), P(-X, h, Z), P(-X, h, -Z), 0, y, d, y + h)
      .quad(P(-X, h, Z), P(X, h, Z), P(X, h, -Z), P(-X, h, -Z), 0, 0, w, d);
    if (bottom) this.quad(P(-X, 0, -Z), P(X, 0, -Z), P(X, 0, Z), P(-X, 0, Z), 0, 0, w, d);
    return this;
  }
  /** Round bar through points. r may change along it (t 0..1). */
  tube(pts: V[], r: number | ((t: number) => number), k = 6, closed = false): this {
    const n = pts.length, R = typeof r === 'number' ? () => r : r, o = this.p.length / 3; let up: V = [0, 1, 0];
    for (let i = 0; i < n; i++) {
      const a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], d = unit(sub(b, a));
      if (i === 0 && Math.abs(d[1]) > 0.95) up = [1, 0, 0];
      const x = unit(cross(up, d)), y = unit(cross(d, x)); up = y;
      for (let j = 0; j <= k; j++) { const q = (j / k) * Math.PI * 2, e: V = [x[0] * Math.cos(q) + y[0] * Math.sin(q), x[1] * Math.cos(q) + y[1] * Math.sin(q), x[2] * Math.cos(q) + y[2] * Math.sin(q)]; this.vert(add(pts[i], e, R(n > 1 ? i / (n - 1) : 0)), e, j / k, i); }
    }
    for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < k; j++) { const a = o + i * (k + 1) + j, b = o + ((i + 1) % n) * (k + 1) + j; this.i.push(a, a + 1, b + 1, a, b + 1, b); }
    return this;
  }
  /** Flat polygon at height y, facing up (or down). uv in metres. */
  flat(ring: P2[], y: number | ((p: P2) => number), down = false, holes: P2[][] = []): this {
    const lamp = this.W[3]; if (!down && [PLAIN, PANEL, STONE].includes(this.C[3])) this.W[3] = lamp >> 3;   // floodlights wash walls and soffits, not roofs
    const Y = typeof y === 'number' ? () => y : y, all = [ring, ...holes].flat(), T = THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(p[0], p[1])), holes.map((h) => h.map((p) => new THREE.Vector2(p[0], p[1]))));
    for (const t of T) {
      let q = t.map((k) => all[k]), v = q.map((p): V => [p[0], Y(p), p[1]]);
      if ((cross(sub(v[1], v[0]), sub(v[2], v[0]))[1] > 0) === down) { q = [q[0], q[2], q[1]]; v = [v[0], v[2], v[1]]; }
      this.tri(v[0], v[1], v[2], q as [P2, P2, P2]);
    }
    this.W[3] = lamp; return this;
  }
  /** Upright walls round a ring. bay and floor are the uv units in metres (1 = metres); whole bays per wall. r1 = ring at the top if it differs. */
  walls(ring: P2[], y0: number, y1: number, bay = 1, floor = 1, r1?: P2[], skip?: (i: number) => boolean): this {
    const r = ccw(ring), t = r1 ? ccw(r1) : r; let u = 0;
    for (let i = 0; i < r.length; i++) {
      const j = (i + 1) % r.length, a = r[i], b = r[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.02) continue;
      const n = bay === 1 ? L : Math.max(1, Math.round(L / bay));
      if (!skip?.(i)) this.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [t[i][0], y1, t[i][1]], [t[j][0], y1, t[j][1]], u + n, y0 / floor, u, y1 / floor);
      u += n;
    }
    return this;
  }
  /** Turned shape round a vertical axis: profile = [radius, height] from bottom to top. */
  lathe(x: number, z: number, prof: P2[], k: number, uv: P2 = [1, 1], sx = 1, sz = 1): this {
    return this.grid(k, prof.length - 1, (u, v) => { const q = prof[Math.round(v * (prof.length - 1))], a = u * Math.PI * 2; return [x + Math.cos(a) * q[0] * sx, q[1], z - Math.sin(a) * q[0] * sz]; },
      (u, v) => [u * uv[0], prof[Math.round(v * (prof.length - 1))][1] * uv[1]], false, true);
  }
  /** Lumpy ball for tree crowns and bushes. */
  blob(x: number, y: number, z: number, rx: number, ry: number, k: number, seed: number): this {
    const h = (a: number, b: number) => 0.86 + 0.28 * Math.abs(Math.sin(a * 2.7 + seed) * Math.cos(b * 3.1 + seed * 1.7));
    return this.grid(k, Math.max(3, k >> 1), (u, v) => { const a = u * Math.PI * 2, b = v * Math.PI, s = Math.sin(b) * h(Math.round(u * k) % k, v * 4) * rx; return [x + Math.cos(a) * s, y - Math.cos(b) * ry, z - Math.sin(a) * s]; }, (u, v) => [u * 6 * rx, v * 3 * ry], false, true);
  }
  /** Indexed shell made elsewhere (the Merlion). */
  shell(pos: ArrayLike<number>, nor: ArrayLike<number>, idx: ArrayLike<number>, each: (i: number, x: number, y: number, z: number) => P2): this {
    const o = this.p.length / 3; for (let i = 0; i < pos.length; i += 3) { const t = each(i / 3, pos[i], pos[i + 1], pos[i + 2]); this.vert([pos[i], pos[i + 1], pos[i + 2]], [nor[i], nor[i + 1], nor[i + 2]], t[0], t[1]); }
    for (let i = 0; i < idx.length; i++) this.i.push(o + idx[i]);
    return this;
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), nn = new Int8Array((this.n.length / 3) * 4);
    for (let i = 0; i < this.n.length / 3; i++) for (let e = 0; e < 3; e++) nn[i * 4 + e] = Math.round(this.n[i * 3 + e] * 127);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.t), 2));
    g.setAttribute('aCol', new THREE.BufferAttribute(new Uint8Array(this.c), 4, true));
    g.setAttribute('aGlow', new THREE.BufferAttribute(new Uint8Array(this.g), 4, true));
    g.setAttribute('aMat', new THREE.BufferAttribute(new Uint8Array(this.m), 4, true));
    if (this.h.length) g.setAttribute('aHub', new THREE.BufferAttribute(new Float32Array(this.h), 4));
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    return g;
  }
  mesh(mat: THREE.Material = LM(), shadow = true): THREE.Mesh {
    const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = shadow; m.receiveShadow = true;
    return m;
  }
}

const VERT_HEAD = /* glsl */`
attribute vec4 aCol, aGlow, aMat; varying vec2 vU; varying vec4 vCol, vGlow, vMt; varying vec3 vWp;
#ifdef SPIN
attribute vec4 aHub; uniform float uTime; uniform vec3 uAxis;
vec3 spin(vec3 p){ float a = uTime * SPIN, c = cos(a), s = sin(a); return p * c + cross(uAxis, p) * s + uAxis * dot(uAxis, p) * (1. - c); }
#endif
`;
const FRAG_HEAD = /* glsl */`
varying vec2 vU; varying vec4 vCol, vGlow, vMt; varying vec3 vWp; uniform float uNight, uTime, uWet;
float lh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// Share of this pixel covered by a bar of width w centred on every whole number. Exact, so thin bars fade to their average instead of shimmering.
float bar(float x, float w){ x += w * .5; float f = max(fwidth(x), 1e-4), a = x - .5 * f, b = x + .5 * f; return clamp((floor(b) * w + min(fract(b), w) - floor(a) * w - min(fract(a), w)) / f, 0., 1.); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 k = vec2(0., 1.); float z0 = i.z * 57.3, z1 = z0 + 57.3;
  return mix(mix(mix(lh(i.xy + z0), lh(i.xy + k.yx + z0), f.x), mix(lh(i.xy + k.xy + z0), lh(i.xy + k.yy + z0), f.x), f.y), mix(mix(lh(i.xy + z1), lh(i.xy + k.yx + z1), f.x), mix(lh(i.xy + k.xy + z1), lh(i.xy + k.yy + z1), f.x), f.y), f.z); }
vec3 lampCol(float r){ return mix(vec3(1., .43, .11), vec3(1., .74, .42), r * r); }
// A room behind the pane: follow the eye ray to the back wall, sides, ceiling or floor. Returns shade; x = light, y = furniture mask.
vec2 room(vec2 f, float r, float deep){
  vec3 px = dFdx(vWp), py = dFdy(vWp); vec2 ux = dFdx(vU), uy = dFdy(vU); float det = ux.x * uy.y - ux.y * uy.x; if (abs(det) < 1e-12) return vec2(.6, 0.);
  vec3 T = (px * uy.y - py * ux.y) / det, B = (py * ux.x - px * uy.x) / det, N = normalize(cross(T, B)), d = -normalize((vec4(vViewPosition, 0.) * viewMatrix).xyz);
  vec2 q = vec2(dot(d, T) / dot(T, T), dot(d, B) / dot(B, B)); float n = max(abs(dot(d, N)), .02) / deep; q += step(abs(q), vec2(1e-4)) * 1e-4;
  vec2 t2 = (step(0., q) - f) / q; float tn = 1. / n, t = min(tn, min(t2.x, t2.y)); vec2 h = f + q * t; float z = t * n;
  if (t == tn) { float sh = step(.22, fract(h.y * 3.3)) * step(h.y, .62) * step(.35, lh(floor(h * vec2(7., 3.3)) + r * 40.)); return vec2(.62 + .3 * h.y, sh); }
  if (t == t2.x) return vec2(.4 + .25 * h.y, 0.);
  return q.y > 0. ? vec2(.75 + .9 * step(abs(h.x - .5), .22) * step(abs(fract(z * 2.) - .5), .3), 0.) : vec2(.28, 0.);
}
`;
const FRAG_MAIN = /* glsl */`
#include <metalnessmap_fragment>
vec2 tilt = vec2(0.); float wash = 0.;   // wash = 1 where the night glow is floodlight on a surface, which then shows its shape
{
  int pat = int(vCol.a * 255. + .5); vec3 col = vCol.rgb, g = vGlow.rgb, em = vec3(0.); float gk = vGlow.a, ro = vMt.x, me = vMt.y, a = vMt.z, b = vMt.w;
  vec2 fw = fwidth(vU); float far = smoothstep(.3, 1., max(fw.x, fw.y));       // 1 = cells smaller than a pixel
  if (pat == ${GLASS} || pat == ${BALCONY} || pat == ${STONE}) {
    vec2 id = floor(vU), f = fract(vU); float r = lh(id + 7.3), r2 = lh(id * 1.7 + 41.), lit;
    if (pat == ${GLASS}) {
      float fr = max(bar(vU.x, b), bar(vU.y - a * .5, a)), tone = mix(.88 + .24 * r, 1., far);
      float cur = mix(step(r2 * .5, .07) * step(.5 + .35 * r, f.y), .06, far);   // drawn blinds here and there
      lit = mix(step(1. - gk, r2), gk, far) * (1. - fr);
      vec2 rm = far < .98 ? mix(room(f, r, 5.), vec2(.55, .1), far) : vec2(.55, .1);
      vec3 inside = mix(vec3(.5, .46, .4), mix(vec3(.3, .16, .08), vec3(.1, .2, .24), r2), rm.y) * rm.x;
      float open = (1. - smoothstep(.35, .75, me)) * (1. - far) * (1. - cur) * gk;                                  // clear shop glass shows its inside by day too
      col = mix(mix(mix(col * tone, inside * .55, open * .6), vec3(.55, .55, .51), cur * .32), g, fr); me *= 1. - fr * .6 - cur * .5; ro = mix(ro, .5, fr); tilt = (vec2(r, r2) - .5) * .03 * (1. - fr);
      em = lampCol(r) * inside * lit * (gk > .85 ? 1.5 + .6 * r : .35 + 2.6 * r * r) * (1. - cur * .5);
    } else if (pat == ${BALCONY}) {
      float slab = bar(vU.y - a * .5, a), part = bar(vU.x, b), leaf = vn(vec3(vU * vec2(5., 7.), 3.));
      float pl = mix(smoothstep(.07, -.05, f.y - a - .1 - .17 * leaf) , .3, far) * .85;   // planters along the parapet
      float dep = mix(.35 + .5 * smoothstep(1., a, f.y), .55, far);
      vec3 room = mix(vec3(.07, .085, .09) * (1. + r), vec3(.32, .30, .26), .25 * r2) * dep;
      lit = mix(step(1. - gk, r2), gk, far);
      em = lampCol(r) * lit * (1. - max(slab, part)) * (1. - pl) * (.25 + 1.3 * r * r) * mix(.5 + .7 * f.y, .9, far);
      col = mix(mix(room, mix(vec3(.05, .11, .03), vec3(.13, .22, .05), leaf), pl), col, max(slab, part * .9)); ro = .8; me = 0.;
    } else {
      vec2 w = vec2(a, b); float win = bar(vU.x - .5, w.x) * bar(vU.y - .5, w.y), sill = bar(vU.x - .5, w.x + .12) * bar(vU.y - .5, w.y + .1) - win;
      float sash = bar((vU.x - .5) * 2. / w.x + .5, .1) * .7 + bar((vU.y - .5) * 3. / w.y + .5, .1) * .6;
      lit = mix(step(.5, r2), .5, far) * win;
      col *= .93 + .14 * vn(vec3(vWp * .35)); col = mix(col * (1. - .08 * bar(vU.y * 6., .1)), mix(vec3(.045, .06, .07), vec3(.7), clamp(sash, 0., 1.) * .8), win); col = mix(col, col * 1.18, clamp(sill, 0., 1.));
      ro = mix(.85, .15, win); em = lampCol(r) * lit * .8 * (.4 + r) * (1. - .5 * sash) + g * gk * 1.5 * (1. - win) * smoothstep(1.25, .0, fract(vWp.y * .07));
    }
    em *= 2.;
  } else {
    float pulse = 1.;
    if (pat == ${PLAIN}) { pulse = 1. - a * .55 * (.5 + .5 * sin(uTime * 1.3 + vWp.y * .13 + vWp.x * .09)); col *= .96 + .08 * vn(vWp * .4); }
    else if (pat == ${PANEL}) { vec2 s = vU / (vec2(a, b) * 25.5); float j = max(bar(s.x, .02), bar(s.y, .025)); col *= mix(.965 + .07 * lh(floor(s)), 1., smoothstep(.3, 1., max(fwidth(s.x), fwidth(s.y)))) * (1. - .3 * j); col *= .95 + .09 * vn(vWp * vec3(.5, .08, .5)); pulse = .3 + .9 * exp(-vWp.y * .035) + .55 * smoothstep(90., 190., vWp.y); }
    else if (pat == ${DIAMOND}) { vec2 s = vec2(vU.x + vU.y, vU.x - vU.y) / (a * 25.5); float j = max(bar(s.x, .05), bar(s.y, .05)); float r = lh(floor(s)), fs = smoothstep(.3, 1., max(fwidth(s.x), fwidth(s.y))); col *= mix(.92 + .16 * r, 1., fs) * (1. - .28 * j); tilt = (vec2(r, lh(floor(s) + 9.)) - .5) * .06 * (1. - fs); }
    else if (pat == ${LEAF}) { float n = vn(vWp * 1.7) * .6 + vn(vWp * 5.3) * .4, fl = step(.93, vn(vWp * 3.1 + 40.)); col *= .45 + 1.15 * n; col = mix(col, vCol.rgb * vec3(1.5, 1.25, .6), smoothstep(.55, .9, n) * .4); col = mix(col, vec3(.55, .12, .35), fl * a); tilt = vec2(n - .5, vn(vWp * 4.1 + 9.) - .5) * 1.2; ro = .9; }
    else if (pat == ${LATTICE}) { float j = max(max(bar(vU.x, a), bar(vU.y, a)), bar(vU.x + vU.y, a) * b), r = lh(floor(vU)); col = mix(col * mix(.85 + .3 * r, 1., far), g, j); me *= 1. - .7 * j; ro = mix(ro, .45, j); tilt = (vec2(r, lh(floor(vU) + 3.)) - .5) * .05 * (1. - far); em = mix(lampCol(.3 + .3 * r), vec3(.42, .72, .5), step(.005, b) * step(b, .1)) * gk * (1. - j) * (.7 + .25 * r * (1. - far)) * (.45 + .75 * exp(-vWp.y * .05)); g = vec3(0.); }
    else if (pat == ${WATER}) { vec2 q = vU * .55; float t = uTime * .9; tilt = vec2(vn(vec3(q + t * .3, t * .5)) - .5, vn(vec3(q.yx - t * .25, t * .45 + 9.)) - .5) * .28; col *= .9 + tilt.x; }
    else if (pat == ${STRIPE}) { float j = bar(vU.y / (a * 25.5) - b * .5, b); col = mix(col, g, j); g = col; }
    else if (pat == ${SCALE}) { float R = floor(vU.y) + 1., dx = fract(vU.x + .5 * mod(R, 2.)) - .5, dy = R - vU.y, q = length(vec2(dx, max(0., dy - .5))), lip = smoothstep(.2, .46, q), under = smoothstep(.49, .52, q);   // each scale hangs over the row below and shades it
      col *= mix(1., mix(mix(.93 + .1 * lip, .5 + .5 * smoothstep(.5, .72, q), under), .9, far), a); tilt = vec2(dx, .3 - lip) * .55 * a * (1. - under) * (1. - far); }
    em += g * gk * 2.6 * pulse; wash = pat == ${LATTICE} || pat == ${WATER} || pat == ${LEAF} ? 0. : 1.;
  }
  #ifndef SPIN
  col *= mix(.7, 1., smoothstep(-.2, 3.2, vWp.y));                                                              // dirt and shade where walls meet the ground
  #endif
  diffuseColor.rgb = col; roughnessFactor = mix(ro, ro * .55, uWet * .6); metalnessFactor = clamp(me, 0., 1.); totalEmissiveRadiance += em * uNight;
}
`;
const cache = new Map<string, THREE.MeshStandardMaterial>();
/** The shared material. With spin (turns per second and axis) it turns round its own origin; aHub.w = 0 keeps a part upright, like a wheel's capsules. */
export function LM(spin?: { rate: number; axis: THREE.Vector3 }): THREE.MeshStandardMaterial {
  const key = 'marina' + (spin ? 'spin' + spin.rate : ''); let m = cache.get(key); if (m) return m;
  m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1 });
  if (spin) m.defines = { ...m.defines, SPIN: (spin.rate * Math.PI * 2).toFixed(6) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: G.uTime, uNight: G.uNight, uWet: G.uWet }, spin ? { uAxis: { value: spin.axis } } : {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT_HEAD)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vU = uv; vCol = vec4(pow(aCol.rgb, vec3(2.2)), aCol.a); vGlow = vec4(pow(aGlow.rgb, vec3(2.2)), aGlow.a); vMt = aMat; vWp = position;
        #ifdef SPIN
        transformed = spin(aHub.xyz) + (aHub.w > .5 ? spin(position - aHub.xyz) : position - aHub.xyz);
        #endif`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        #ifdef SPIN
        if (aHub.w > .5) objectNormal = spin(objectNormal);
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + FRAG_HEAD).replace('#include <metalnessmap_fragment>', FRAG_MAIN)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(tilt.x, tilt.y, tilt.x - tilt.y, 0.)).xyz);\ntotalEmissiveRadiance *= mix(1., .74 + .46 * dot(inverseTransformDirection(normal, viewMatrix), vec3(-.36, -.6, .72)), wash);');
  };
  m.customProgramCacheKey = () => key;
  cache.set(key, m); return m;
}

// Tools for growing plants: a vertex collector, branch tubes, leaf cards, a skeleton that branches the way trees do, and baked sky light.
import * as THREE from 'three';
import { clamp, lerp } from '../../core/shared';

export type V = [number, number, number];
export const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const polar = (az: number, el: number): V => [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)];

/** A clump of foliage: flat ellipsoid. sway 0..1 = how far the wind moves it. */
export interface Pad { c: V; r: number; h: number; sway: number }
export interface CardOpt {
  layer: number; tint?: V; uv?: [number, number, number, number]; sway?: number; tip?: number; flutter?: number; fold?: number; segs?: number; droop?: number;
  /** width at the stalk as a share of W: sprays are empty there, and empty card still costs fill */
  base?: number;
  /** soft shading normal at a point; without it the card's own face is used */
  shade?: (p: V) => V; ao?: number;
}

export class Geo {
  p: number[] = []; n: number[] = []; uv: number[] = []; d: number[] = []; c: number[] = []; i: number[] = [];
  /** sky light is worked out only for vertices from here on (see light) */
  private lit = 0;
  get tris() { return this.i.length / 3; }
  get count() { return this.p.length / 3; }
  vert(p: V, n: V, u: number, v: number, layer: number, sway: number, flutter: number, tint: V, leaf: number, ao = 1) {
    this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.uv.push(u, v);
    this.d.push(layer, ao, clamp(sway, 0, 1), clamp(flutter, 0, 1)); this.c.push(tint[0], tint[1], tint[2], leaf); return this.count - 1;
  }
  /** Round tube along a path. sway per point; vm = metres of bark per picture height, um = per picture width (seam: on a thin limb the picture need not close, its seam lies on top). */
  tube(path: V[], rad: number[], sides: number, layer: number, sway: number[], o: { tint?: V; vm?: number; um?: number; flute?: (k: number, a: number) => number; tintAt?: (k: number) => V } = {}) {
    const n = path.length; let side: V = Math.abs(norm(sub(path[1], path[0]))[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], v = 0;
    const round = (Math.max(...rad) * 6.28) / (o.um ?? 1.8), um = round > 0.75 ? Math.max(1, Math.round(round)) : Math.max(0.15, round), base = this.count;
    for (let k = 0; k < n; k++) {
      const t = norm(sub(path[Math.min(n - 1, k + 1)], path[Math.max(0, k - 1)])); side = norm(sub(side, t.map((q) => q * dot(side, t)) as V)); const up = cross(t, side);
      if (k) v += len(sub(path[k], path[k - 1])) / (o.vm ?? 1.8);
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * Math.PI * 2, nn: V = add([side[0] * Math.cos(a), side[1] * Math.cos(a), side[2] * Math.cos(a)], up, Math.sin(a)), r = rad[k] * (o.flute ? o.flute(k, a) : 1);
        this.vert(add(path[k], nn, r), nn, (s / sides) * um, v, layer, sway[k], r, o.tintAt ? o.tintAt(k) : o.tint ?? [1, 1, 1], 0);
      }
    }
    for (let k = 0; k < n - 1; k++) for (let s = 0; s < sides; s++) { const a = base + k * (sides + 1) + s, b = a + sides + 1; this.i.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  /** Leaf card growing from o along dir, face towards nrm. fold lowers both edges (a roof shape), droop bends it down. */
  card(o: V, dir: V, nrm: V, L: number, W: number, q: CardOpt) {
    const segs = q.segs ?? 1, fold = q.fold ?? 0, [u0, v0, u1, v1] = q.uv ?? [0, 0, 1, 1], cols = fold ? 3 : 2, base = this.count, tint = q.tint ?? [1, 1, 1], s0 = q.sway ?? 1;
    let d = norm(dir), c = o; const side = norm(cross(d, nrm));
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, up = norm(cross(side, d)), full = (q.base ?? 1) + (1 - (q.base ?? 1)) * t, w = W * 0.5 * full;
      for (let j = 0; j < cols; j++) {
        const x = (j / (cols - 1)) * 2 - 1, p = add(add(c, side, x * w), up, -fold * w * Math.abs(x));
        const face: V = fold ? norm(add(up, side, x * fold)) : up;
        this.vert(p, q.shade ? q.shade(p) : face, lerp(u0, u1, (x * full + 1) / 2), lerp(v0, v1, t), q.layer, lerp(s0, q.tip ?? s0, t), (q.flutter ?? 1) * (0.25 + 0.75 * t), tint, 1, q.ao ?? 1);
      }
      const step = L / segs; c = add(c, d, step); d = norm(add(d, [0, -1, 0], ((q.droop ?? 0) * step) / L));
    }
    for (let k = 0; k < segs; k++) for (let j = 0; j < cols - 1; j++) { const a = base + k * cols + j, b = a + cols; this.i.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  /** Bake how much sky each vertex sees through the pads; k = leaf density per metre. Keeps what was baked before. */
  light(pads: Pad[], k: number, floor = 0.08) {
    for (let i = this.lit; i < this.count; i++) {
      const x = this.p[i * 3], y = this.p[i * 3 + 1], z = this.p[i * 3 + 2]; let sum = 0;
      for (const [dx, dy, dz, w] of SKY) {
        let path = 0;
        for (const p of pads) {
          const ox = (x - p.c[0]) / p.r, oy = (y - p.c[1]) / p.h, oz = (z - p.c[2]) / p.r, ex = dx / p.r, ey = dy / p.h, ez = dz / p.r;
          const a = ex * ex + ey * ey + ez * ez, b = ox * ex + oy * ey + oz * ez, cc = ox * ox + oy * oy + oz * oz - 1, h = b * b - a * cc; if (h <= 0) continue;
          const s = Math.sqrt(h), t1 = (-b + s) / a; if (t1 > 0) path += t1 - Math.max(0, (-b - s) / a);
        }
        sum += w * Math.exp(-k * path);
      }
      this.d[i * 4 + 1] *= Math.max(floor, sum);
    }
    this.lit = this.count;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(), n8 = Int8Array.from({ length: this.count * 4 }, (_, i) => (i % 4 === 3 ? 0 : clamp(Math.round(this.n[Math.floor(i / 4) * 3 + (i % 4)] * 127), -127, 127)));
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(n8, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    // layer | sky light | sway | flutter
    g.setAttribute('aData', new THREE.BufferAttribute(Uint8Array.from(this.d, (v, i) => (i % 4 ? Math.round(v * 255) : v)), 4, true));
    // tint is stored halved so that it can also brighten; w = leaf flag
    g.setAttribute('aTint', new THREE.BufferAttribute(Uint8Array.from(this.c, (v, i) => clamp(Math.round(v * (i % 4 === 3 ? 255 : 127.5)), 0, 255)), 4, true));
    g.setIndex(this.count > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1));
    return g;
  }
}
const SKY: [number, number, number, number][] = [[0, 1, 0, 0.2]];
for (let i = 0; i < 6; i++) SKY.push([...polar(i * 1.047, 0.95), 0.085] as [number, number, number, number], [...polar(i * 1.047 + 0.5, 0.38), 0.048] as [number, number, number, number]);

interface Node { p: V; par: number; dir: V; path: number; r: number; join: boolean }
export interface Wood { sides: (r: number) => number; minR: number; /** nothing is drawn thinner: limbs must not vanish from a distance and leave the crown floating */ thin?: number; skip: number; /** double the rings of limbs thicker than this, and of all that turn */ smooth?: number; layer: number; tint?: V; flute?: (y: number, a: number) => number }

/** Branch skeleton. Limbs are laid by hand, then every foliage pad is joined by the cheapest path, which is how real crowns end up looking. */
export class Skel {
  nodes: Node[] = []; private reach = 1;
  constructor(private rnd: () => number) {}
  node(par: number, p: V, join = true) {
    const q = par < 0 ? null : this.nodes[par], d: V = q ? sub(p, q.p) : [0, 1, 0]; this.nodes.push({ p, par, dir: norm(d), path: q ? q.path + len(d) : 0, r: 0, join }); return this.nodes.length - 1;
  }
  /** Bezier limb from a node; returns the last node's index. */
  limb(par: number, b: V, c: V, d: V, n: number, wob: number, joinFrom = 0) {
    const a = this.nodes[par].p; let k = par;
    for (let i = 1; i <= n; i++) {
      const t = i / n, s = 1 - t, j = i < n ? wob : 0, f = (q: 0 | 1 | 2) => s * s * s * a[q] + 3 * s * s * t * b[q] + 3 * s * t * t * c[q] + t * t * t * d[q] + (this.rnd() - 0.5) * 2 * j;
      k = this.node(k, [f(0), f(1), f(2)], t >= joinFrom);
    }
    return k;
  }
  join(target: V, bal: number, step: number, rise: number) {
    let best = -1, cost = 1e9;
    this.nodes.forEach((q, i) => {
      if (!q.join) return; const d = sub(target, q.p), l = len(d); if (l < 0.05) return;
      const c = (l + bal * q.path) * (1 + 0.5 * (1 - dot(norm(d), q.dir))) + (q.p[1] > target[1] + 0.4 ? 3 : 0); if (c < cost) { cost = c; best = i; }
    });
    const q = this.nodes[best], d = sub(target, q.p), l = len(d), n = clamp(Math.round(l / step), 1, 5), t = norm(d), out = norm([target[0], 0, target[2]]);
    return this.limb(best, add(q.p, norm(add(q.dir, t, 1.1)), l * 0.34), add(target, norm([out[0] + t[0], rise + t[1] * 0.4, out[2] + t[2]]), -l * 0.3), target, n, 0.05 * l / n);
  }
  /** Pipe rule: a limb is as thick as everything it feeds. The power is solved so that the trunk comes out right. */
  thicken(trunkR: number, tipR: number) {
    const N = this.nodes, tips = new Array<number>(N.length).fill(0), kids = new Array<number>(N.length).fill(0); N.forEach((q) => { if (q.par >= 0) kids[q.par]++; });
    for (let i = N.length - 1; i >= 0; i--) { if (!kids[i]) tips[i] = 1; if (N[i].par >= 0) tips[N[i].par] += tips[i]; }
    const e = Math.log(trunkR / tipR) / Math.log(Math.max(2, tips[0])); N.forEach((q, i) => (q.r = tipR * Math.pow(tips[i], e)));
    this.reach = Math.max(...N.map((q) => q.path));
  }
  /** The thickest child of each node: the limb goes on there, the others leave it. */
  private heirs() { const N = this.nodes, main = new Array<number>(N.length).fill(-1); N.forEach((q, i) => { if (q.par >= 0 && (main[q.par] < 0 || N[main[q.par]].r < q.r)) main[q.par] = i; }); return main; }
  /** Wood grows without elbows: draw every node towards the middle of its neighbours. Tips and the lowest `foot` metres stay. */
  relax(times: number, foot: number) {
    const N = this.nodes, main = this.heirs();
    for (let t = 0; t < times; t++) { const next = N.map((q, i) => (q.par < 0 || main[i] < 0 || q.p[1] < foot ? q.p : mix(q.p, mix(N[q.par].p, N[main[i]].p, 0.5), 0.5))); N.forEach((q, i) => (q.p = next[i])); }
  }
  sway(i: number, still: number) { return clamp((this.nodes[i].path - still) / (this.reach - still), 0, 1); }
  draw(g: Geo, w: Wood, still: number) {
    const N = this.nodes, main = this.heirs();
    N.forEach((q, i) => {
      if (q.par >= 0 && main[q.par] === i) return; // part of a chain that is already drawn
      const ids = q.par >= 0 ? [q.par, i] : [i]; let k = main[i]; while (k >= 0) { ids.push(k); k = main[k]; }
      let keep = ids.filter((id, j) => j === 0 || j === 1 || N[id].r >= w.minR); if (N[ids[1]].r < w.minR) return;
      if (w.skip > 1) keep = keep.filter((_, j) => j === 0 || j === keep.length - 1 || j % w.skip === 0);
      const side = q.par >= 0, start = N[ids[1]].r, rad = keep.map((id, j) => (j === 0 && side ? Math.min(start * 1.5, N[id].r * 0.95) : N[id].r)); rad[rad.length - 1] *= keep.length === ids.length ? 0.55 : 0.3; // cut or not, a limb ends thin
      for (let pass = 0; pass < 2; pass++) for (let j = 1; j < rad.length - 1; j++) rad[j] = (rad[j - 1] + 2 * rad[j] + rad[j + 1]) / 4; // no shoulder where a limb leaves
      if (w.thin) for (let j = 0; j < rad.length; j++) rad[j] = Math.max(rad[j], w.thin);
      let path = keep.map((id) => N[id].p), sway = keep.map((id) => this.sway(id, still)), rr = rad;
      if (w.smooth !== undefined) {
        // a side limb first runs with the one it leaves, then swings out: that is what a fork looks like
        const P: V[] = [], S: number[] = [], Q: number[] = [], from = side && N[ids[0]].par >= 0 ? N[N[ids[0]].par].p : path[0], n = path.length, at = (j: number) => (j < 0 ? from : path[Math.min(j, n - 1)]);
        for (let j = 0; j < n; j++) {
          P.push(path[j]); S.push(sway[j]); Q.push(rad[j]); if (j === n - 1) break;
          const a = norm(sub(path[j + 1], path[j])), turn = Math.max(j || side ? 1 - dot(a, norm(sub(path[j], at(j - 1)))) : 0, j < n - 2 ? 1 - dot(a, norm(sub(path[j + 2], path[j + 1]))) : 0), more = turn > (start > w.smooth ? 0.012 : 0.05) && start > w.smooth * 0.3 ? 2 : 1;
          for (let m = 1; m < more; m++) { P.push([0, 1, 2].map((x) => (9 * (at(j)[x] + at(j + 1)[x]) - at(j - 1)[x] - at(j + 2)[x]) / 16) as V); S.push((sway[j] + sway[j + 1]) / 2); Q.push((rad[j] + rad[j + 1]) / 2 * (side && !j ? 0.9 : 1)); }
        }
        path = P; sway = S; rr = Q;
      }
      const own = i * 1.7, knots = (j: number, a: number) => 1 + 0.07 * Math.sin(a * 2 + j * 1.9 + own) + 0.06 * Math.sin(a * 3 - j * 2.7 + own); // nothing that grows is a pipe
      g.tube(path, rr, w.sides(q.par < 0 ? 99 : start), w.layer, sway, { tint: w.tint, flute: q.par < 0 && w.flute ? (j, a) => w.flute!(path[j][1], a) : start > 0.05 ? knots : undefined });
    });
  }
}

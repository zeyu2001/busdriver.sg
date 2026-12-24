// The plain bodies of every building in a chunk: walls, roofs, five-foot ways, void decks. One draw call.
import type { BuildingDef } from '../../core/types';
import { Buf, type P2, boxRing, hash, offset, pick, sphere, triangulate } from './geom';
import { type Edge, type Site, survey } from './site';
import { SUITS } from './atlas';
import { GLYPHS, PAINT, ST, type StyleName } from './styles';
import type { GeoArrays } from './index';

/** Shop types behind a five-foot way, shared with the detail layer. */
const SHOPS = ['shopGlass', 'shopOpen', 'shopKopi', 'shopFold', 'shopRoll'] as const;
export const ARCADE = { deep: 2.3, head: 3.05, step: 0.24, pier: 0.27, pierD: 0.46 };

class Writer {
  pos = new Buf(new Float32Array(48000)); nor = new Buf(new Int8Array(64000)); uv = new Buf(new Float32Array(32000)); idx = new Buf(new Uint32Array(32000));
  c1 = new Buf(new Uint8Array(64000)); c2 = new Buf(new Uint8Array(64000)); dim = new Buf(new Uint8Array(64000)); ext = new Buf(new Uint8Array(64000));
  n = 0; private s = new Uint8Array(16);
  /** What the next faces look like: style, wall paint, second paint, dice, bays x storeys, bay and storey size, first storey's number, paint pattern, second paint above the last storey, lamp light at night. */
  look(style: StyleName, c1: number, c2 = c1, seed = 0, N = 1, M = 1, bw = 1, sh = 1, row = 0, pat = 0, crown = 0, lamp = 0): this {
    const s = this.s; s[0] = c1 >> 16; s[1] = c1 >> 8; s[2] = c1; s[3] = ST[style]; s[4] = c2 >> 16; s[5] = c2 >> 8; s[6] = c2; s[7] = seed * 255;
    s[8] = Math.min(255, N); s[9] = Math.min(255, M); s[10] = Math.min(255, Math.round(bw * 20)); s[11] = Math.min(255, Math.round(sh * 32)); s[12] = row; s[13] = pat; s[14] = crown; s[15] = lamp * 255; return this;
  }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, w: number): number {
    for (const b of [this.pos, this.nor, this.uv, this.c1, this.c2, this.dim, this.ext]) b.need(4);
    const p = this.pos, n = this.nor, t = this.uv; p.a[p.n] = x; p.a[p.n + 1] = y; p.a[p.n + 2] = z; p.n += 3;
    n.a[n.n] = nx * 127; n.a[n.n + 1] = ny * 127; n.a[n.n + 2] = nz * 127; n.a[n.n + 3] = 0; n.n += 4; t.a[t.n] = u; t.a[t.n + 1] = w; t.n += 2;
    [this.c1, this.c2, this.dim, this.ext].forEach((b, i) => { for (let k = 0; k < 4; k++) b.a[b.n + k] = this.s[i * 4 + k]; b.n += 4; });
    return this.n++;
  }
  tri(a: number, b: number, c: number): void { const i = this.idx; i.need(3); i.a[i.n++] = a; i.a[i.n++] = b; i.a[i.n++] = c; }
  /** Upright wall from a to b as seen from outside (a on the left). */
  wall(ax: number, az: number, bx: number, bz: number, y0: number, y1: number, u0 = 0, u1 = 1, v0 = 0, v1 = 1): void {
    const l = Math.hypot(bx - ax, bz - az); if (l < 0.02 || y1 - y0 < 0.02) return; const nx = -(bz - az) / l, nz = (bx - ax) / l;
    const a = this.v(ax, y0, az, nx, 0, nz, u0, v0), b = this.v(bx, y0, bz, nx, 0, nz, u1, v0), c = this.v(bx, y1, bz, nx, 0, nz, u1, v1), d = this.v(ax, y1, az, nx, 0, nz, u0, v1);
    this.tri(a, b, c); this.tri(a, c, d);
  }
  /** Four corners in order (counter-clockwise from the side it is seen from); uv in cells of `cell` metres: u along the first side. */
  quad(p: number[][], cell = 1, v0 = 0): void {
    const [a, b, c, d] = p, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = d[0] - a[0], wy = d[1] - a[1], wz = d[2] - a[2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz); if (l < 1e-4) return; nx /= l; ny /= l; nz /= l;
    const lu = Math.hypot(ux, uy, uz) || 1, tx = ux / lu, ty = uy / lu, tz = uz / lu, bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    const i = p.map((q) => { const x = q[0] - a[0], y = q[1] - a[1], z = q[2] - a[2]; return this.v(q[0], q[1], q[2], nx, ny, nz, (x * tx + y * ty + z * tz) / cell, v0 + (x * bx + y * by + z * bz) / cell); });
    this.tri(i[0], i[1], i[2]); if (c !== d) this.tri(i[0], i[2], i[3]);
  }
  /** Flat polygon with holes, facing up or down. */
  flat(ring: P2[], holes: P2[][], y: number, up: boolean, cell = 1): void {
    const t = triangulate(ring, holes), at = this.n; if (!t.length) return;
    for (const r of [ring, ...holes]) for (const p of r) this.v(p[0], y, p[1], 0, up ? 1 : -1, 0, p[0] / cell, p[1] / cell);
    for (let i = 0; i < t.length; i += 3) up ? this.tri(at + t[i], at + t[i + 1], at + t[i + 2]) : this.tri(at + t[i], at + t[i + 2], at + t[i + 1]);
  }
  /** Upright box on a ring of points; walls and lid. */
  prism(r: P2[], y0: number, y1: number, lid = true, cell = 3): void { for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.wall(a[0], a[1], b[0], b[1], y0, y1, 0, l / cell, 0, (y1 - y0) / cell); } if (lid) this.flat(r, [], y1, true, cell); }
  out(): GeoArrays { const position = this.pos.done(); return { position, normal: this.nor.done(), index: this.idx.done(), uv: this.uv.done(), aC1: this.c1.done(), aC2: this.c2.done(), aDim: this.dim.done(), aExt: this.ext.done(), sphere: sphere(position) }; }
}
export const rect = (cx: number, cz: number, ux: number, uz: number, hu: number, hv: number): P2[] => boxRing({ cx, cz, ux, uz, hl: hu, hs: hv, fill: 1 });
const mix = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** How many whole bays fit a wall, and the plain strip left at both ends. */
function bays(len: number, want: number, margin: number): [number, number] { const n = Math.floor((len - 2 * margin) / want + 0.35); return n < 1 ? [0, 0] : [n, (len - 2 * margin) / n]; }

// ------------------------------------------------------------------ shophouses
export interface Unit { a: P2; b: P2; c: P2; d: P2; w: number; depth: number; main: number; n: P2; t: P2; eave: number; ridge: number; seed: number; paint: number; wash: number; shutter: number; style: 'shA' | 'shB' | 'shC'; bays: number; bw: number; shop: (typeof SHOPS)[number]; lit: boolean; first: boolean; last: boolean; floors: number; gh: number; sh: number; s: Site; side: [Edge, Edge]; rear: Edge }
/** Cut a shophouse footprint into 5-6 m wide units: a front-left, b front-right, c back-right, d back-left. [] when the shape is too odd. */
export function units(s: Site): Unit[] {
  let r = s.ring, e = s.edges, f = s.front;
  if (r.length !== 4) {
    if (s.box.fill < 0.84) return [];
    r = boxRing(s.box); const F = e[f]; let best = -2;
    e = r.map((p, i) => { const q = r[(i + 1) % 4], len = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / len, tz = (q[1] - p[1]) / len; const like = s.edges.reduce((m, o) => (o.tx * tx + o.tz * tz > 0.9 && o.len > m.len ? o : m), { len: 0, cover: 0, most: 0, street: Infinity } as Edge); return { ax: p[0], az: p[1], bx: q[0], bz: q[1], len, tx, tz, nx: -tz, nz: tx, cover: like.cover, most: like.most, street: like.street }; });
    e.forEach((o, i) => { const v = o.nx * F.nx + o.nz * F.nz; if (v > best) { best = v; f = i; } });
  }
  // a long terrace whose short end is nearest the road still fronts the long way; a deep single plot between neighbours does not
  const alt = [(f + 1) % 4, (f + 3) % 4].filter((i) => e[i].street < Infinity && e[i].cover < 1.5).sort((i, j) => e[i].street - e[j].street)[0]; if (alt !== undefined && e[f].len < 12 && e[alt].len > 24) f = alt;
  const A = r[f], B = r[(f + 1) % 4], C = r[(f + 2) % 4], D = r[(f + 3) % 4], E = e[f], n = E.len > 8.2 ? Math.max(1, Math.round(E.len / 5.4)) : 1;
  const floors = Math.max(1, Math.min(s.levels, 5)), rise = Math.min(2.6, s.h * 0.2), eave = floors === 1 ? Math.max(3.4, s.h - rise) : s.h - rise, gh = floors === 1 ? eave : Math.min(3.9, eave / floors + 0.2), sh = floors > 1 ? (eave - gh) / (floors - 1) : 3.4;
  const st = s.hood(1), out: Unit[] = [];
  for (let i = 0; i < n; i++) {
    const a = mix(A, B, i / n), b = mix(A, B, (i + 1) / n), c = mix(D, C, (i + 1) / n), d = mix(D, C, i / n), w = Math.hypot(b[0] - a[0], b[1] - a[1]), depth = Math.hypot((c[0] + d[0] - a[0] - b[0]) / 2, (c[1] + d[1] - a[1] - b[1]) / 2);
    const seed = hash(s.d.seed, i, 7), k = (j: number) => hash(s.d.seed, i, j), paint = pick(PAINT.shop, k(1)), m = Math.min(0.36, w * 0.07), nb = Math.max(1, Math.min(6, Math.round((w - 2 * m) / 1.72)));
    const q = k(3), shop = q < 0.36 ? 'shopGlass' : q < 0.62 ? 'shopOpen' : q < 0.74 ? 'shopKopi' : q < 0.88 ? 'shopFold' : 'shopRoll';
    out.push({ a, b, c, d, w, depth, main: depth > 17 ? Math.min(13, depth * 0.62) : depth, n: [E.nx, E.nz], t: [E.tx, E.tz], eave: eave + (k(4) - 0.5) * 0.3, ridge: s.h, seed, paint, wash: hash(seed * 1e6, 3) < 0.5 ? 0xe9e4d8 : paint, shutter: pick(PAINT.shutter, k(2)), style: st < 0.5 ? (k(5) < 0.72 ? 'shA' : 'shB') : st < 0.86 ? (k(5) < 0.75 ? 'shB' : 'shA') : 'shC', bays: nb, bw: (w - 2 * m) / nb, shop, lit: k(6) < 0.7, first: i === 0, last: i === n - 1, floors, gh, sh, s, side: [e[(f + 3) % 4], e[(f + 1) % 4]], rear: e[(f + 2) % 4] });
  }
  return out;
}
export function signFor(shop: string, x: number, z: number, step: number, r2: number): number { // `step` counts along the street, so neighbours differ
  const near = (cx: number, cz: number, R: number) => Math.hypot(x - cx, z - cz) < R, own = near(40, -1490, 400) ? 'indian' : near(790, -1000, 280) ? 'malay' : near(-880, 1100, 560) ? 'chinese' : '';
  const l = SUITS[own && r2 < 0.5 ? own : shop]; return l[(step + Math.floor(hash(Math.floor(x / 60), Math.floor(z / 60), 3) * 40)) % l.length];
}
/** Which sign hangs over this shop. The detail layer paints it, the shell shows an interior to go with it. */
export const signOf = ({ shop, a, t, n, seed }: Unit, ox: number, oz: number): number => signFor(shop, a[0] + ox, a[1] + oz, Math.floor(((a[0] + ox) * t[0] + (a[1] + oz) * t[1]) / 3.4 + (n[0] + n[1] > 0 ? 5000 : 5005)), hash(seed * 1e6, 2, 31));
/** Interior for each sign, counted from r_shop0: 0 goods on shelves, 1 clothes, 2 food counters, 3 mirrors and bottles, 4 small boxes, 5 desks, 7 lobby, 8 a living room. */
const INSIDE = [2, 0, 4, 0, 2, 5, 5, 5, 4, 4, 2, 2, 1, 4, 3, 4, 3, 2, 2, 1, 3, 0, 2, 0, 4, 4, 1, 0, 8, 2, 7, 5, 3, 4, 0, 2, 2, 2, 4, 4, 5, 5, 5, 0, 2, 4, 2, 1];
/** The signs over a row of shops in a block, and so what stands in the windows below: two bays share one room, so their signs sell the same kind of thing. */
export function shopRow(s: Site, e: Edge, gn: number, ox: number, oz: number): { at: number; n: number; id: number }[] {
  const ei = s.edges.indexOf(e), h = (i: number, j = 0) => hash(s.d.seed, ei * 131 + i, j + 400), out: { at: number; n: number; id: number }[] = [];
  for (let i = 0; i < gn; i += 2) {
    const kind = pick(['shopGlass', 'shopGlass', 'shopOpen', 'shopKopi'], h(i, 1)), sign = (k: number) => signFor(kind, e.ax + ox, e.az + oz, i * 5 + ei * 3 + Math.floor(s.r(14) * 40) + k, h(i, 3)), id = sign(0);
    let two = -1; if (i + 1 < gn && h(i) > 0.3) for (let k = 3; k < 20 && two < 0; k++) { const c = sign(k); if (c !== id && INSIDE[c] === INSIDE[id]) two = c; }
    if (i + 1 < gn && two < 0) out.push({ at: i, n: 2, id }); else { out.push({ at: i, n: 1, id }); if (two >= 0) out.push({ at: i + 1, n: 1, id: two }); }
  }
  return out;
}
function shophouse(w: Writer, U: Unit, ox: number, oz: number): void {
  const { a, b, c, d, paint, seed, floors, gh, sh, eave } = U, [nx, nz] = U.n, [tx, tz] = U.t, A = ARCADE, m = (U.w - U.bays * U.bw) / 2, deep = Math.min(A.deep, U.depth * 0.3), head = Math.min(A.head, gh - 0.35);
  const at = (k: number, along: number): P2 => { const p = mix(a, d, k), q = mix(b, c, k); return mix(p, q, along); }, kf = deep / U.depth, trim = 0xf3eee2, clay = pick(PAINT.roofClay, hash(U.seed * 1e6, 1));
  const y3 = (p: P2, y: number, dx = 0, dz = 0): number[] => [p[0] + dx, y, p[1] + dz];
  // upper front
  if (floors > 1) w.look(U.style, paint, U.shutter, seed, U.bays, floors - 1, U.bw, sh, 1).wall(a[0], a[1], b[0], b[1], gh, eave, -m / U.bw, U.bays + m / U.bw, 0, floors - 1);
  w.look('trim', paint, trim, seed, 1, 1, U.w, 1).wall(a[0], a[1], b[0], b[1], head, floors > 1 ? gh : eave, 0, U.w / 2, 0, 1);
  // five-foot way: tiled floor, shop wall, half a pier at each end (its ceiling, step and other undersides come with the near layer)
  const fa = at(kf, 0), fb = at(kf, 1), tile = pick([0xb5553f, 0x9a8a6a, 0x6f8f86, 0xa9a398], hash(U.seed * 1e6, 2));
  w.look('tiles', tile, tile, 0, 1, 1, 1, 1, 0, 0, 0, 1).quad([y3(a, A.step), y3(b, A.step), y3(fb, A.step), y3(fa, A.step)], 1.2);
  const sb = Math.max(1, Math.round(U.w / 2.7)); w.look(U.shop, pick(PAINT.white, seed), U.shutter, seed, sb, 1, U.w / sb, head - A.step, 0, U.shop === 'shopGlass' || U.shop === 'shopOpen' ? 8 + INSIDE[signOf(U, ox, oz)] : 0).wall(fa[0], fa[1], fb[0], fb[1], A.step, head, 0, sb);
  w.look('plain', paint, paint, seed, 1, 1, 3, 3);
  { const i0 = at(Math.min(0.9, kf + 0.35 / U.depth), 0), i1 = at(Math.min(0.9, kf + 0.35 / U.depth), 1); w.wall(i0[0], i0[1], i1[0], i1[1], -0.3, A.step + 1.1); } // never seen: keeps the morning sun from leaking under the shop wall
  for (const e of [0, 1]) {
    const o0 = e ? b : a, o: P2 = [o0[0] + nx * 0.04, o0[1] + nz * 0.04], k = e ? -1 : 1, p1: P2 = [o[0] + tx * A.pier * k, o[1] + tz * A.pier * k], q1: P2 = [p1[0] - nx * A.pierD, p1[1] - nz * A.pierD];
    if (e) { w.wall(p1[0], p1[1], o[0], o[1], -0.4, head); w.wall(q1[0], q1[1], p1[0], p1[1], -0.4, head); } else { w.wall(o[0], o[1], p1[0], p1[1], -0.4, head); w.wall(p1[0], p1[1], q1[0], q1[1], -0.4, head); }
  }
  // back: lower service wing on deep plots
  const km = U.main / U.depth, wing = km < 0.99, back = wing ? Math.max(3, eave - (floors > 1 ? sh * 0.75 : 0.5)) : eave, ma = at(km, 0), mb = at(km, 1), bn = Math.max(1, Math.round(U.w / 2.4)), wash = U.wash;
  if (U.rear.cover < back - 0.5) {
    if (floors > 1) { const n = Math.max(1, Math.round((back - gh) / sh)), h = (back - gh) / n; w.look('shBack', wash, U.shutter, seed, bn, n, U.w / bn, h, 1).wall(c[0], c[1], d[0], d[1], -0.4, back, 0, bn, -(gh + 0.4) / h, n); }
    else w.look('plain', wash, wash, seed, 1, 1, 3, 3).wall(c[0], c[1], d[0], d[1], -0.4, back, 0, U.w / 3, 0, 1.2);
  }
  if (wing) w.look('plain', wash, wash, seed, 1, 1, 3, 3).wall(mb[0], mb[1], ma[0], ma[1], back - 0.5, eave, 0, U.w / 3);
  // sides, only where the neighbour does not hide them; the arcade stays open at the ends of a row
  const side = (e: Edge, p: P2, pf: P2, pm: P2, q: P2, left: boolean) => {
    const y = e.cover > 1 ? Math.max(-0.4, e.cover * 0.72) : -0.4, open = y < 0, mid = mix(p, pm, 0.5), W = (g: P2, h: P2, lo: number, hi: number) => { if (hi - lo > 0.05) { const l = Math.hypot(g[0] - h[0], g[1] - h[1]); left ? w.wall(g[0], g[1], h[0], h[1], lo, hi, 0, l / 3, lo / 3, hi / 3) : w.wall(h[0], h[1], g[0], g[1], lo, hi, 0, l / 3, lo / 3, hi / 3); } };
    if (y < U.ridge) {
      w.look('plain', paint, paint, seed, 1, 1, 3, 3);
      const win = open && floors > 1 && (e.street < 30 || hash(U.seed * 1e6, 5) < 0.7) && U.main > 7; // corner house: windows down the side street too
      if (win) {
        W(pm, pf, y, gh); const l = Math.hypot(p[0] - pm[0], p[1] - pm[1]), nb = Math.max(1, Math.round((l - 1) / 2.3)), mg = 0.5, bw = (l - 1) / nb, [g, h] = left ? [pm, p] : [p, pm];
        w.look(U.style, paint, U.shutter, seed, nb, floors - 1, bw, sh, 1).wall(g[0], g[1], h[0], h[1], gh, eave, -mg / bw, nb + mg / bw, 0, floors - 1); w.look('plain', paint, paint, seed, 1, 1, 3, 3); W(pf, p, head, gh);
      } else if (open) { W(pm, pf, y, eave); W(pf, p, head, eave); } else W(pm, p, y, eave);
      if (wing) W(q, pm, y, back);
      w.quad(left ? [y3(pm, eave), y3(p, eave), y3(mid, U.ridge), y3(mid, U.ridge)] : [y3(p, eave), y3(pm, eave), y3(mid, U.ridge), y3(mid, U.ridge)], 3);
    }
  };
  if (U.first) side(U.side[0], a, fa, ma, d, true); if (U.last) side(U.side[1], b, fb, mb, c, false);
  // tiled roof, eaves over the street, sometimes a jack roof on the ridge
  const ra = mix(a, ma, 0.5), rb = mix(b, mb, 0.5), o = 0.4, dy = ((U.ridge - eave) / (U.main / 2)) * o;
  w.look('clay', clay, clay, seed);
  w.quad([y3(a, eave - dy, nx * o, nz * o), y3(b, eave - dy, nx * o, nz * o), y3(rb, U.ridge), y3(ra, U.ridge)], 1.6);
  w.quad([y3(mb, eave - (wing ? 0 : dy), wing ? 0 : -nx * o, wing ? 0 : -nz * o), y3(ma, eave - (wing ? 0 : dy), wing ? 0 : -nx * o, wing ? 0 : -nz * o), y3(ra, U.ridge), y3(rb, U.ridge)], 1.6);
  if (wing) w.quad([y3(c, back - 0.1), y3(d, back - 0.1), y3(ma, back + 0.9), y3(mb, back + 0.9)], 1.6);
  if (hash(U.seed * 1e6, 4) < 0.3 && U.main > 8) {
    const hw = U.w * 0.3, y = U.ridge + 0.75, j0 = U.ridge - 0.5, mx = (ra[0] + rb[0]) / 2, mz = (ra[1] + rb[1]) / 2, p = (u: number, v: number, h: number) => [mx + tx * u + nx * v, h, mz + tz * u + nz * v];
    w.look('shBack', wash, U.shutter, seed, 2, 1, hw, 1.25, 9); for (const k of [1, -1]) { const g = p(-hw * k, 1.1 * k, 0), h = p(hw * k, 1.1 * k, 0); w.wall(g[0], g[2], h[0], h[2], j0, y - 0.25, 0, 2); }
    w.look('clay', clay, clay, seed); for (const k of [1, -1]) w.quad([p(-(hw + 0.2) * k, 1.5 * k, y - 0.4), p((hw + 0.2) * k, 1.5 * k, y - 0.4), p((hw + 0.2) * k, 0, y + 0.3), p(-(hw + 0.2) * k, 0, y + 0.3)], 1.6);
    w.look('plain', wash); for (const k of [1, -1]) w.quad([p(hw * k, 1.1 * k, y - 0.35), p(hw * k, -1.1 * k, y - 0.35), p(hw * k, 0, y + 0.25), p(hw * k, 0, y + 0.25)], 3);
  }
}

// ------------------------------------------------------------------ everything with a flat run of storeys
interface Kit { ground: StyleName; up: StyleName; back?: StyleName; bw: number; margin: number; c1: number; c2: number; pat?: number; roof: 'flat' | 'metal' | 'green' | 'clay'; roofC: number; blank?: StyleName; hip?: number }
function kit(s: Site): Kit {
  const r = s.r, P = PAINT, flat = { roof: 'flat' as const, roofC: pick(P.roofFlat, r(20)) }, clay = { roof: 'clay' as const, roofC: pick(P.roofClay, r(21)) };
  switch (s.cls) {
    case 'hdb': { const pat = 1 + Math.floor(s.hood(3) * 5); return { ground: 'plain', up: 'hdbWin', back: 'hdbWin2', bw: 3, margin: 0.5, c1: pick(P.hdbBase, s.hood(4)), c2: pick(P.hdbAccent, s.hood(5)), pat, blank: 'end', ...flat }; }
    case 'condo': return { ground: r(1) < 0.6 ? 'lobby' : 'base', up: r(2) < 0.7 ? 'balc' : 'balcRail', back: 'condoWin', bw: 3.5, margin: 0.4, c1: pick(P.condo, r(3)), c2: pick(P.condoAccent, r(4)), pat: r(5) < 0.5 ? 1 : 0, ...flat };
    case 'office': {
      const k = r(1), tall = s.levels > 16;
      if (k < (tall ? 0.36 : 0.18)) return { ground: 'lobby', up: 'curtA', bw: 1.6, margin: 0, c1: pick(P.glass, r(2)), c2: 0xd8dcdc, ...flat };
      if (k < (tall ? 0.6 : 0.3)) return { ground: 'lobby', up: 'curtB', bw: 1.5, margin: 0, c1: pick(P.glass, r(2)), c2: 0xb8c0c4, ...flat };
      if (k < (tall ? 0.8 : 0.52)) return { ground: 'lobby', up: 'stone', bw: 2.6, margin: 0.6, c1: pick(P.stone, r(2)), c2: 0x4c555a, ...flat };
      if (k < (tall ? 0.9 : 0.78)) return { ground: 'mallShop', up: 'brise', bw: 2.9, margin: 0.5, c1: pick(P.conc, r(2)), c2: 0x5a5f60, ...flat };
      return { ground: 'mallShop', up: 'ribbon', bw: 3.2, margin: 0, c1: pick(P.conc, r(2)), c2: 0x6a7376, ...flat };
    }
    case 'mall': return { ground: 'mallShop', up: 'mall', bw: 4, margin: 0.3, c1: pick(P.mall, r(2)), c2: pick([0x8d9698, 0xa58a68, 0x6f8a90, 0xb5a78e, 0x7d6a5c], r(3)), pat: pick([1, 3, 4, 5, 6], r(5)), ...flat, blank: 'mall' };
    case 'hotel': return r(1) < 0.45 ? { ground: 'lobby', up: 'stone', bw: 3, margin: 0.8, c1: pick(P.stone, r(2)), c2: 0x5a4a3c, ...flat } : { ground: 'lobby', up: r(1) < 0.75 ? 'condoWin' : 'balc', bw: 3.6, margin: 0.8, c1: pick(P.condo, r(2)), c2: 0x9b7a55, ...flat };
    case 'civic': return { ground: 'civGr', up: 'civUp', bw: 3.3, margin: 0.8, c1: pick(P.white, r(2)), c2: 0x5a6f63, ...clay, hip: 0.32 };
    case 'house': return { ground: 'house', up: 'house', bw: 3.1, margin: 0.5, c1: pick(P.walkup, r(2)), c2: 0x5b5148, ...clay, hip: 0.42 };
    case 'industrial': return { ground: 'indusGr', up: 'indus', bw: 4.2, margin: 0.4, c1: pick(P.conc, r(2)), c2: pick([0x5f86a0, 0x6f8f78, 0xb07a4a, 0x7f8a8e], r(3)), pat: 2, ...flat };
    case 'school': return { ground: 'hdbCorr', up: 'hdbCorr', back: 'hdbWin', bw: 3.2, margin: 0.3, c1: 0xf4f0e6, c2: pick([0x5a92c6, 0x74ae72, 0xdfa736, 0x3d94a5], r(3)), pat: 4, ...clay, hip: 0.25 };
    case 'temple': return { ground: 'temple', up: 'temple', bw: 3.2, margin: 0.4, c1: 0xc0392b, c2: 0x7a2a1e, roof: 'clay', roofC: pick([0xc9702c, 0x3f7a55, 0xb8522f], r(4)), hip: 0.5 };
    case 'mosque': return { ground: 'mosque', up: 'mosque', bw: 3, margin: 0.5, c1: 0xf4f2ea, c2: 0x2f7a62, ...flat };
    case 'church': return { ground: 'church', up: 'church', bw: 3.4, margin: 0.6, c1: pick(P.white, r(2)), c2: 0x6a7a86, ...clay, hip: 0.7 };
    case 'station': return { ground: 'lobby', up: 'mall', bw: 3.2, margin: 0, c1: 0xdfe3e4, c2: 0x8a9498, roof: 'metal', roofC: 0xc5cbce };
    default: { const low = s.levels <= 6, k = r(1); return { ground: r(7) < 0.75 ? 'mallShop' : 'house', up: low ? (k < 0.4 ? 'hdbWin2' : k < 0.7 ? 'house' : k < 0.85 ? 'ribbon' : 'brise') : k < 0.4 ? 'condoWin' : k < 0.7 ? 'ribbon' : 'brise', bw: 3.1, margin: 0.45, c1: pick(P.walkup, r(2)), c2: pick(P.condoAccent, r(3)), pat: r(5) < 0.25 ? 4 : 0, ...flat }; }
  }
}
/** Long HDB walls on one side of the block carry the common corridor; the other side has the kitchens and the washing. */
export function corridor(s: Site, e: Edge): boolean { const c = s.r(12) < 0.5 ? 1 : -1, b = s.box; return s.cls === 'hdb' && e.len > 15 && s.hood(6) < 0.8 && (e.nx * (b.ux * 0.55 - b.uz * 0.84) + e.nz * (b.uz * 0.55 + b.ux * 0.84)) * c > 0.3; }
export interface Plan { K: Kit; seed: number; base: number; deck: boolean; hip: boolean; rise: number; top: number; gh: number; band: number; n: number; sh: number; y1: number; y2: number }
/** Heights every layer has to agree on. */
export function plan(s: Site): Plan {
  const K = kit(s), deck = s.cls === 'hdb' && s.levels > 5 && !s.y0, hip = !!K.hip && s.box.fill > 0.8 && s.ring.length < 14 && !s.holes.length && s.area < 2600 && !s.y0, rise = hip ? Math.min(s.box.hs * K.hip!, s.h * 0.4, 9) : 0, top = hip ? Math.max(s.y0 + 2.4, s.h - rise) : s.h;
  const gh = Math.min(s.gh, top - s.y0), upH = top - s.y0 - gh, band = hip ? 0 : Math.min(BAND[s.cls] ?? 0.6, upH * 0.3), n = upH > 2 ? Math.max(1, Math.round((upH - band) / s.sh)) : 0, sh = n ? (upH - band) / n : 0, y1 = s.y0 + gh;
  return { K, seed: s.r(9), base: s.y0 || -0.4, deck, hip, rise, top, gh, band, n, sh, y1, y2: y1 + n * sh };
}
const BAND: Partial<Record<Site['cls'], number>> = { hdb: 0.5, condo: 0.8, office: 1.2, mall: 1, hotel: 1, civic: 1, industrial: 0.9 };
/** What stands at street level behind this wall. */
export function groundStyle(s: Site, e: Edge, K: Kit): StyleName {
  const street = e.street < 40, g = K.ground;
  if (s.hut) return e === s.edges[s.front] ? (s.r(7) < 0.6 ? 'shopOpen' : 'shopRoll') : 'base';
  if (s.cls === 'hdb') return street && s.r(13) < 0.5 ? 'mallShop' : 'house';
  return !street && (g === 'mallShop' || g === 'lobby') ? (s.cls === 'generic' ? 'house' : s.cls === 'mall' ? 'mall' : K.up.startsWith('curt') ? 'lobby' : 'base') : g;
}
function block(w: Writer, s: Site, ox: number, oz: number): void {
  const { K, seed, base, deck, hip, rise, top, gh, n, sh, y1, y2 } = plan(s), hdb = s.cls === 'hdb', slab = s.box.hl > s.box.hs * 2.3 && s.box.hl > 16;
  const vx = -s.box.uz, vz = s.box.ux, longest = Math.max(...s.edges.map((e) => e.len)); const blk = hdb ? s.d.blk.toUpperCase().replace(/[^0-9A-F]/g, '').slice(0, 4) : ''; let blkLeft = blk ? 2 : 0;
  const digits = (e: Edge, x0: number, y: number, gw: number, out: number) => [...blk].forEach((ch, i) => {
    const q = GLYPHS.indexOf(ch), xa = x0 + i * gw, X = (x: number) => e.ax + e.tx * x + e.nx * out, Z = (x: number) => e.az + e.tz * x + e.nz * out;
    w.look('glyph', K.c1, K.c2, seed, 1, 1, gw, gw * 1.45, 1, 0); w.wall(X(xa), Z(xa), X(xa + gw), Z(xa + gw), y, y + gw * 1.45, (q % 4 + 0.15) / 4, (q % 4 + 0.85) / 4, 1 - (Math.floor(q / 4) + 1) / 4, 1 - Math.floor(q / 4) / 4);
  });
  const ring = (es: Edge[]) => es.forEach((e) => {
    const lo = e.cover > 1.5 ? Math.max(base, e.cover * 0.9 - 0.6) : base; if (lo >= top - 0.2) return;
    const across = Math.abs(e.nx * vx + e.nz * vz), endw = hdb ? longest > 24 && e.len < 15 && e.len > 5 : slab && across < 0.5, [N, bw] = bays(e.len, K.bw, K.margin), hidden = lo > base, m = K.margin / (bw || 1);
    let up: StyleName = K.up, N1 = N, b1 = bw, m1 = m;
    if (s.cls === 'condo' || s.cls === 'hotel') { if (e.len < 8 || Math.floor(s.r(30) * 3 + (e.nx > 0 ? 1 : 0) + (e.nz > 0 ? 1 : 0)) % 3 === 0) up = K.back ?? up; }
    if (hdb) up = corridor(s, e) ? 'hdbCorr' : hash(s.d.seed, Math.round(e.ax * 3), 5) < 0.5 ? 'hdbWin' : 'hdbWin2';
    if (up === 'hdbCorr') { N1 = Math.max(1, Math.round(e.len / 3.2)); b1 = e.len / N1; m1 = 0; }
    const blank = (N < 1 && !(s.hut && e.len > 1.6)) || (endw && (hdb || s.cls === 'school' || s.cls === 'generic') && e.len < 15);
    const pat = K.pat ?? 0, crown = hdb || pat ? 1 : 0;
    if (blank) {
      const st = K.blank ?? (s.cls === 'office' && K.up.startsWith('curt') ? K.up : 'plain'), g = deck && !hidden ? y1 : Math.max(lo, base), k = Math.max(1, Math.round((top - g) / (sh || 3)));
      if (st.startsWith('curt')) w.look(st, K.c1, K.c2, seed, 1, n || 1, e.len, sh || 3, 1).wall(e.ax, e.az, e.bx, e.bz, lo, top, 0, 1, (lo - y1) / (sh || 3), (top - y1) / (sh || 3));
      else {
        const num = blkLeft > 0 && !hidden && e.len > 5.5 && top - g > 6 ? blk : '';
        w.look(st, K.c1, K.c2, seed, Math.max(1, Math.round(e.len / 3)), k, 3, (top - g) / k, 1, hdb ? (pat === 1 || pat === 3 ? 6 : pat) : 0);
        const W = (x0: number, x1: number, lo2: number, hi: number) => w.wall(e.ax + e.tx * x0, e.az + e.tz * x0, e.ax + e.tx * x1, e.az + e.tz * x1, lo2, hi, x0 / 3, x1 / 3, ((lo2 - g) / (top - g)) * k, ((hi - g) / (top - g)) * k);
        if (num) { // the number is cut into the wall, not laid over it, so it never flickers
          blkLeft--; const gw = Math.min(2.1, (e.len - 1.6) / num.length), gH = gw * 1.45, yb = Math.max(g + 0.6, top - 1.6 - gH - (s.levels > 9 ? 2.6 : 0)), x0 = (e.len - gw * num.length) / 2, x1 = x0 + gw * num.length;
          W(0, e.len, g, yb); W(0, x0, yb, yb + gH); W(x1, e.len, yb, yb + gH); W(0, e.len, yb + gH, top);
          digits(e, x0, yb, gw, 0);
        } else W(0, e.len, g, top);
      }
      return;
    }
    if (!deck && !hidden) {
      const gs = s.y0 ? (up === 'mall' ? 'mall' : up) : groundStyle(s, e, K);
      const gw = gs === 'mallShop' ? 3.6 : gs === 'lobby' || gs === 'base' ? 3 : K.bw, hn = Math.max(1, Math.round((e.len - 2 * K.margin) / gw)), [gn, gb] = s.hut ? [hn, (e.len - 2 * K.margin) / hn] : bays(e.len, gw, K.margin); if (gn && gs === 'mallShop') for (const { at, id } of shopRow(s, e, gn, ox, oz)) { // one piece of wall to a room, with the goods that its sign promises
        if (at % 2) continue; const u0 = at ? at : -K.margin / gb, u1 = at + 2 < gn ? at + 2 : gn + K.margin / gb, x0 = K.margin + u0 * gb, x1 = K.margin + u1 * gb;
        w.look(gs, K.c1, K.c2, seed, gn, 1, gb, gh, 0, 8 + INSIDE[id]).wall(e.ax + e.tx * x0, e.az + e.tz * x0, e.ax + e.tx * x1, e.az + e.tz * x1, lo, y1, u0, u1, (lo - s.y0) / gh, 1);
      } else if (gn) w.look(gs, K.c1, K.c2, seed, gn, 1, gb, gh, 0, 0).wall(e.ax, e.az, e.bx, e.bz, lo, y1, -K.margin / gb, gn + K.margin / gb, (lo - s.y0) / gh, 1);
      else w.look('plain', K.c1, K.c2, seed, 1, 1, 3, 3).wall(e.ax, e.az, e.bx, e.bz, lo, y1, 0, e.len / 3, 0, 1);
    }
    if (n) { const y = Math.max(y1, lo); if (y < y2 - 0.2) w.look(up, K.c1, K.c2, seed, N1, n, b1, sh, 1, pat, crown).wall(e.ax, e.az, e.bx, e.bz, y, top, -m1, N1 + m1, (y - y1) / sh, (top - y1) / sh); }
    else if (top - Math.max(y1, lo) > 0.05) w.look('trim', crown ? K.c2 : K.c1, K.c2, seed, 1, 1, 3, 1).wall(e.ax, e.az, e.bx, e.bz, Math.max(y1, lo), top, 0, e.len / 2);
  });
  ring(s.edges);
  if (blkLeft === 2) { // no blank end wall: the number goes on a board between two storeys of the widest window wall
    const e = s.edges.reduce((m, o) => (o.cover < 2 && !corridor(s, o) && o.len > m.len ? o : m), { len: 5 } as Edge), gw = 1.25, L = gw * blk.length; if (e.nx !== undefined && L + 1 < e.len) digits(e, Math.min(1.2, (e.len - L) / 2), Math.max(y1 + 0.3, y2 - gw * 1.45 - 0.2), gw, 0.16);
  }
  for (const h of s.holes) ring(h.map((p, i): Edge => { const q = h[(i + 1) % h.length], len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tx = (q[0] - p[0]) / len, tz = (q[1] - p[1]) / len; return { ax: p[0], az: p[1], bx: q[0], bz: q[1], len, tx, tz, nx: -tz, nz: tx, cover: 0, most: 0, street: Infinity }; }));
  if (s.y0 > 1 || deck) w.look('conc', 0xb9b5ab, 0xb9b5ab, 0, 1, 1, 1, 1, 0, 0, 0, deck ? 0.9 : 0).flat(s.ring, s.holes, deck ? y1 : s.y0, false, 2.5);
  if (deck) voidDeck(w, s, K, y1);
  roof(w, s, K, top, rise, hip, seed);
}

/** Posts along an outline, never two close together. */
function posts(ring: P2[], step: number): P2[] {
  const o: P2[] = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / step)); for (let k = 0; k < n; k++) { const m = mix(p, q, k / n); if (!o.some((v) => Math.hypot(v[0] - m[0], v[1] - m[1]) < step * 0.55)) o.push(m); } }); return o;
}
/** Where the void deck's pillars and lift cores stand; the detail layer furnishes round them. */
export function deckPlan(s: Site): { pillars: P2[]; cores: P2[][] } {
  const b = s.box, cores: P2[][] = [], pillars = posts(offset(s.ring, -0.35) ?? s.ring, 7.4);
  const n = b.hl > 26 ? 2 : 1; for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : (i ? 0.55 : -0.55) * b.hl; cores.push(rect(b.cx + b.ux * u, b.cz + b.uz * u, b.ux, b.uz, Math.min(3.4, b.hl * 0.3), Math.min(2.6, b.hs * 0.45))); }
  return { pillars, cores };
}
function voidDeck(w: Writer, s: Site, K: Kit, y: number): void {
  const { pillars, cores } = deckPlan(s), b = s.box;
  w.look('conc', K.c1, K.c1, 0.5, 1, 1, 1, 1, 0, 0, 0, 0.5); for (const p of pillars) w.prism(rect(p[0], p[1], b.ux, b.uz, 0.42, 0.2), -0.4, y, false, 2);
  w.look('end', 0xd9d3c4, K.c2, 0.4, 2, 1, 3, y, 0, 0, 0, 0.8); for (const c of cores) w.prism(c, -0.4, y, false, 3);
  w.look('flat', 0x8f8b82, 0x8f8b82, 0.3, 1, 1, 1, 1, 0, 0, 0, 0.9).flat(s.ring, s.holes, 0.14, true, 6); w.look('conc', 0xa9a498); for (const e of s.edges) w.wall(e.ax, e.az, e.bx, e.bz, -0.4, 0.14, 0, e.len / 2, 0, 0.3);
}
function roof(w: Writer, s: Site, K: Kit, y: number, rise: number, hip: boolean, seed: number): void {
  const b = s.box;
  if (hip) {
    const o = s.cls === 'church' ? 0.3 : 0.7, [p0, p1, p2, p3] = boxRing(b, o), gable = s.cls === 'church', in1 = gable ? 0 : Math.min(b.hs + o, b.hl + o - 0.05), hl = b.hl + o - in1, r0: P2 = [b.cx - b.ux * hl, b.cz - b.uz * hl], r1: P2 = [b.cx + b.ux * hl, b.cz + b.uz * hl], ye = y - 0.12, yr = y + rise, q = (p: P2, h: number) => [p[0], h, p[1]];
    w.look('conc', 0xd9cfbd).quad([q(p3, ye), q(p2, ye), q(p1, ye), q(p0, ye)], 2);
    w.look('clay', K.roofC, K.roofC, seed).quad([q(p0, ye), q(p1, ye), q(r1, yr), q(r0, yr)], 1.6); w.quad([q(p2, ye), q(p3, ye), q(r0, yr), q(r1, yr)], 1.6);
    if (gable) w.look('plain', K.c1, K.c1, seed, 1, 1, 3, 3);
    w.quad([q(p1, ye), q(p2, ye), q(r1, yr), q(r1, yr)], 1.6); w.quad([q(p3, ye), q(p0, ye), q(r0, yr), q(r0, yr)], 1.6);
    if (s.cls === 'church') { // bell tower with a cross
      const c: P2 = [b.cx + b.ux * (b.hl - 2), b.cz + b.uz * (b.hl - 2)], t = rect(c[0], c[1], b.ux, b.uz, 2.1, 2.1), yt = yr + 4.5; w.look('church', K.c1, K.c2, seed, 1, 3, 4.2, yt / 3); for (let i = 0; i < 4; i++) w.wall(t[i][0], t[i][1], t[(i + 1) % 4][0], t[(i + 1) % 4][1], 0, yt, 0, 1, 0, 3);
      w.look('metal', 0x7f8a90); for (let i = 0; i < 4; i++) w.quad([q(t[i], yt), q(t[(i + 1) % 4], yt), [c[0], yt + 6, c[1]], [c[0], yt + 6, c[1]]], 2);
      w.look('trim', 0xf2efe8); w.prism(rect(c[0], c[1], b.ux, b.uz, 0.09, 0.09), yt + 5.6, yt + 8, true); w.prism(rect(c[0], c[1], b.ux, b.uz, 0.09, 0.6), yt + 7, yt + 7.2, true);
    }
    return;
  }
  // odd shapes with tiles: a sloping skirt and a flat top
  const skirt = K.roof === 'clay' && !s.holes.length ? [2.6, 1.5, 0.8].map((d) => [d, offset(s.ring, -d)] as const).find((q) => q[1]) : undefined;
  if (skirt) { const [d, r] = skirt, yr = y + d * 0.5; w.look('clay', K.roofC, K.roofC, seed); s.ring.forEach((p, i) => { const j = (i + 1) % s.ring.length; w.quad([[p[0], y, p[1]], [s.ring[j][0], y, s.ring[j][1]], [r![j][0], yr, r![j][1]], [r![i][0], yr, r![i][1]]], 1.6); }); w.flat(r!, [], yr, true, 1.6); return; }
  const g = K.roof === 'flat' && (s.cls === 'condo' || s.cls === 'mall' || s.cls === 'hotel') && s.r(22) < 0.4 && s.h < 40;
  w.look(g ? 'green' : K.roof === 'metal' ? 'metal' : 'flat', g ? 0xffffff : K.roofC, K.roofC, seed).flat(s.ring, s.holes, y, true, 6);
  if (s.cls === 'mosque') { dome(w, b.cx, b.cz, y, Math.min(b.hs * 0.62, 7), 0xd9a93a); const m = boxRing(b, -1.6)[1]; w.look('trim', 0xf4f2ea).prism(rect(m[0], m[1], b.ux, b.uz, 1.1, 1.1), y - 1, y + 13, true, 2); dome(w, m[0], m[1], y + 13, 1.5, 0xd9a93a); return; }
  // plant rooms, lift motor rooms and water tanks break the skyline
  for (const p of plant(s)) w.look(p.tank ? 'metal' : K.up.startsWith('curt') ? 'mall' : 'plain', p.tank ? 0xc9ccc9 : K.c1, K.c2, seed, 1, 1, 3, 3).prism(p.r, y - 0.1, y + p.h);
}
export function plant(s: Site): { r: P2[]; h: number; tank: boolean }[] {
  const b = s.box, o: { r: P2[]; h: number; tank: boolean }[] = []; if (s.levels < 4 || b.hs < 4 || b.fill < 0.45 || s.cls === 'station') return o;
  const add = (u: number, v: number, hu: number, hv: number, h: number, tank = false) => o.push({ r: rect(b.cx + b.ux * u - b.uz * v, b.cz + b.uz * u + b.ux * v, b.ux, b.uz, hu, hv), h, tank });
  if (s.cls === 'hdb') { const n = b.hl > 26 ? 2 : 1; for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : (i ? 0.55 : -0.55) * b.hl; add(u, 0, Math.min(3.4, b.hl * 0.3), Math.min(2.6, b.hs * 0.45), 3.6); if (s.levels > 7) add(u + (i ? -1 : 1) * 7, 0, 2.4, 1.6, 2.3, true); } return o; }
  add((s.r(40) - 0.5) * b.hl * 0.5, (s.r(41) - 0.5) * b.hs * 0.4, b.hl * (0.2 + 0.2 * s.r(42)), b.hs * (0.25 + 0.2 * s.r(43)), Math.min(6, 2.6 + s.levels * 0.12)); return o;
}
function dome(w: Writer, x: number, z: number, y: number, r: number, c: number): void {
  w.look('metal', c, c, 0.5); const at: number[][] = [];
  for (let j = 0; j <= 4; j++) { const f = (j / 4) * Math.PI * 0.5, row: number[] = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 2, cx = Math.cos(a) * Math.cos(f), cz = -Math.sin(a) * Math.cos(f), k = Math.sin(f); row.push(w.v(x + cx * r, y + k * r * 1.15, z + cz * r, cx, k, cz, i / 2, j / 2)); } at.push(row); }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 12; i++) { w.tri(at[j][i], at[j][i + 1], at[j + 1][i + 1]); w.tri(at[j][i], at[j + 1][i + 1], at[j + 1][i]); }
}
/** Free-standing canopy: a slab on posts. */
function canopy(w: Writer, s: Site): void {
  const lo = Math.max(2.4, s.y0 || s.h - 0.4), hi = Math.max(lo + 0.3, s.h), slab = Math.max(lo, hi - 0.45);
  w.look('trim', 0xe4e2dc, 0xe4e2dc, 0.4, 1, 1, 3, 1); for (const e of s.edges) w.wall(e.ax, e.az, e.bx, e.bz, slab, hi, 0, e.len / 2);
  w.look('metal', 0xcfd3d2).flat(s.ring, s.holes, hi, true, 4); w.look('conc', 0xe2dfd7).flat(s.ring, s.holes, slab, false, 2.5);
  w.look('trim', 0xb9bdbb, 0xb9bdbb, 0.4); for (const m of posts(offset(s.ring, -0.6) ?? s.ring, 8)) w.prism(rect(m[0], m[1], s.box.ux, s.box.uz, 0.14, 0.14), -0.4, slab, false, 1);
}
/** Screens and giant posters on malls. */
function screens(s: Site): { e: Edge; x: number; w: number; y: number; h: number; k: number }[] {
  if (s.cls !== 'mall' || s.h < 9) return []; const o: ReturnType<typeof screens> = [];
  s.edges.forEach((e, i) => { if (e.street > 45 || e.len < 11 || e.cover) return; const n = Math.min(3, Math.floor(e.len / 16) + 1); for (let k = 0; k < n; k++) { const r = hash(s.d.seed, i * 7 + k, 50); if (r < 0.3) continue; const room = s.h - s.gh - 4.5, h = Math.min(room, 6 + r * 9), w = Math.min(e.len / n - 2, h * (r < 0.6 ? 0.8 : 1.6)); if (h > 2.5 && w > 2.5) o.push({ e, x: ((k + 0.5) / n) * e.len, w, y: s.gh + 1 + (room - h) * 0.6 * hash(s.d.seed, i, k + 9), h, k: Math.floor(hash(s.d.seed, i, k) * 4) }); } });
  return o;
}

export function buildShells(defs: BuildingDef[], ox: number, oz: number, roads?: Float32Array): GeoArrays {
  const w = new Writer();
  for (const s of survey(defs, ox, oz, roads)) {
    if (s.cls === 'roof') { canopy(w, s); continue; }
    const U = s.cls === 'shophouse' && !s.y0 ? units(s) : [];
    if (U.length) { U.forEach((u) => shophouse(w, u, ox, oz)); continue; }
    block(w, s, ox, oz);
    for (const q of screens(s)) { const { e } = q, o = 0.3, x0 = q.x - q.w / 2, x1 = q.x + q.w / 2, p = (x: number, d: number): P2 => [e.ax + e.tx * x + e.nx * d, e.az + e.tz * x + e.nz * d], r = [p(x0, o), p(x1, o), p(x1, 0), p(x0, 0)]; w.look('trim', 0x2a2d30).prism(r, q.y, q.y + q.h); w.look('screen', 0xffffff, 0xffffff, q.k / 4 + 0.05); const f = [p(x0 + 0.15, o + 0.04), p(x1 - 0.15, o + 0.04)]; w.wall(f[0][0], f[0][1], f[1][0], f[1][1], q.y + 0.15, q.y + q.h - 0.15); }
  }
  return w.out();
}

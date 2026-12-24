// The lanes as lines a car can follow: one smooth line per lane between two junction mouths, and one curve for every way through a node.
// Made when a car first needs them, dropped when the player is far away.
import type { BusStop, PedLink, RoadEdge } from '../../core/types';
import type { CityWorld } from '../../world/world';
import { wrap } from '../../core/shared';
import type { Auto } from './auto';

/** Where two curves come too close: a0..a1 along this one, b0..b1 along the other. merge = both end in the same lane. */
export interface Conf { a0: number; a1: number; b0: number; b1: number; merge: boolean }
export interface Seg {
  lane: boolean; edge: RoadEdge; dir: 1 | -1; li: number; n: number; lw: number; inner: boolean;
  /** Points, unit direction at each point, distance, and the speed that gives 1 m/s² sideways. */
  x: Float32Array; y: Float32Array; z: Float32Array; tx: Float32Array; tz: Float32Array; cum: Float32Array; bend: Float32Array; len: number;
  limit: number; node: number; stop: number; stopH: number;
  cross: { s: number; link: PedLink }[]; halts: { s: number; stop: BusStop }[];
  outs: Seg[] | null; from: Seg | null; to: Seg | null; turn: number; conf: Map<Seg, Conf>; users: Auto[];
}
export interface Net {
  lane(edge: number, dir: 1 | -1, li: number): Seg; outs(s: Seg): Seg[]; lanes(edge: number, dir: 1 | -1): number;
  /** No way on from here: a cul-de-sac or the edge of the map. */
  dead(edge: number, dir: 1 | -1): boolean; purge(x: number, z: number): void;
  /** Edges with their middle near a point. */
  around(x: number, z: number, r: number, out: number[]): number[]; onRoute(edge: number): boolean;
  /** Metres to drive from the start of each lane direction (edge * 2, + 1 against its points) to the start of this one, as far as `max`. */
  towards(edge: number, dir: 1 | -1, max: number, out: Map<number, number>): void;
}
const CELL = 100, NEAR = 2.35;

export function createNet(w: CityWorld): Net {
  const E = w.edges, N = w.nodes, dirs = [1, -1] as const, lanes = new Map<number, Seg>(), conns = new Map<number, Seg[]>(), p = { x: 0, y: 0, z: 0 }, q = { x: 0, y: 0, z: 0 };
  const count = (e: RoadEdge, d: 1 | -1) => (d === 1 ? e.lanesF : e.lanesB), id = (e: number, d: 1 | -1) => e * 2 + (d === 1 ? 0 : 1), ends = (e: RoadEdge, d: 1 | -1) => (d === 1 ? [e.a, e.b] : [e.b, e.a]);
  const leaving = (n: number): [number, 1 | -1][] => { const o: [number, 1 | -1][] = []; for (const i of N[n].edges) { if (E[i].a === n && E[i].lanesF) o.push([i, 1]); if (E[i].b === n && E[i].lanesB) o.push([i, -1]); } return o; };

  // ---- which directions lead nowhere: strip dead ends until nothing changes
  const dead = new Uint8Array(E.length * 2), ways = new Int16Array(E.length * 2), into: number[][] = N.map(() => []), todo: number[] = [];
  for (const e of E) for (const d of dirs) if (count(e, d)) { const n = ends(e, d)[1]; into[n].push(id(e.id, d)); ways[id(e.id, d)] = leaving(n).filter(([i]) => i !== e.id).length; if (!ways[id(e.id, d)]) { dead[id(e.id, d)] = 1; todo.push(id(e.id, d)); } }
  while (todo.length) { const k = todo.pop()!, e = E[k >> 1], n = ends(e, k & 1 ? -1 : 1)[0]; for (const j of into[n]) if (j >> 1 !== e.id && !dead[j] && --ways[j] <= 0) { dead[j] = 1; todo.push(j); } }
  const routed = new Set<number>(); for (const r of w.routes) for (const i of r.pathEdges) routed.add(i);
  const cells = new Map<number, number[]>(), ck = (x: number, z: number) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
  const mids = E.map((e) => { centre(e, e.len / 2, p); const k = ck(p.x, p.z), l = cells.get(k); if (l) l.push(e.id); else cells.set(k, [e.id]); return [p.x, p.z]; });

  function centre(e: RoadEdge, s: number, o: { x: number; y: number; z: number }) {
    const c = e.cum; let lo = 0, hi = c.length - 1; s = Math.min(e.len, Math.max(0, s)); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
    const k = lo * 3, t = (s - c[lo]) / (c[lo + 1] - c[lo] || 1), a = e.pts; o.x = a[k] + (a[k + 3] - a[k]) * t; o.y = a[k + 1] + (a[k + 4] - a[k + 1]) * t; o.z = a[k + 2] + (a[k + 5] - a[k + 2]) * t;
  }
  /** Heading of travel near distance d from the start of travel, over a few metres so that a kink does not count. */
  const headingAt = (e: RoadEdge, dir: 1 | -1, d: number) => { const s = dir === 1 ? d : e.len - d; centre(e, s - 3 * dir, p); centre(e, s + 3 * dir, q); return Math.atan2(q.x - p.x, q.z - p.z); };

  /** Metres cut off the start and the end of a lane, where the curves through the nodes take over. */
  const trims = (e: RoadEdge, d: 1 | -1): [number, number] => {
    const [a, b] = ends(e, d), L = e.len, cut = (n: number, m: number) => (N[n].edges.length < 2 ? 0 : N[n].edges.length === 2 ? Math.min(7, L * 0.3) : Math.max(m, Math.min(4, L * 0.25)));
    let t0 = cut(a, d === 1 ? e.ma : e.mb), t1 = cut(b, d === 1 ? e.mb : e.ma); const sl = d === 1 ? e.sb : e.sa; if (sl >= 0) t1 = Math.min(t1, sl);
    const keep = Math.min(1, L * 0.3); if (t0 + t1 > L - keep) { const k = (L - keep) / (t0 + t1); t0 *= k; t1 *= k; } return [t0, t1];
  };
  function finish(s: Seg) { // directions, distances, how fast the bends can be taken
    const n = s.x.length; for (let i = 1; i < n; i++) s.cum[i] = s.cum[i - 1] + Math.hypot(s.x[i] - s.x[i - 1], s.z[i] - s.z[i - 1]); s.len = s.cum[n - 1];
    if (s.lane) for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = s.x[b] - s.x[a], dz = s.z[b] - s.z[a], l = Math.hypot(dx, dz); if (l > 1e-4) { s.tx[i] = dx / l; s.tz[i] = dz / l; } }
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), t = Math.abs(s.tx[a] * s.tz[b] - s.tz[a] * s.tx[b]) / Math.max(0.5, s.cum[b] - s.cum[a]); s.bend[i] = t < 1e-3 ? 40 : Math.min(40, 1 / Math.sqrt(t)); }
    const x0 = Math.min(...s.x) - 1, x1 = Math.max(...s.x) + 1, z0 = Math.min(...s.z) - 1, z1 = Math.max(...s.z) + 1;
    for (const l of w.links) { if (Math.max(l.ax, l.bx) < x0 || Math.min(l.ax, l.bx) > x1 || Math.max(l.az, l.bz) < z0 || Math.min(l.az, l.bz) > z1) continue; const ux = l.bx - l.ax, uz = l.bz - l.az;
      for (let i = 0; i < n - 1; i++) { const vx = s.x[i + 1] - s.x[i], vz = s.z[i + 1] - s.z[i], den = vx * uz - vz * ux; if (Math.abs(den) < 1e-6) continue; const t = ((l.ax - s.x[i]) * uz - (l.az - s.z[i]) * ux) / den, k = ((l.ax - s.x[i]) * vz - (l.az - s.z[i]) * vx) / den; if (t >= 0 && t <= 1 && k >= 0 && k <= 1 && s.y[i] < 1.5) { s.cross.push({ s: s.cum[i] + (s.cum[i + 1] - s.cum[i]) * t, link: l }); break; } } }
    return s;
  }
  const blank = (n: number, o: Partial<Seg>): Seg => ({ x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), tx: new Float32Array(n), tz: new Float32Array(n), cum: new Float32Array(n), bend: new Float32Array(n), len: 0, stop: -1, stopH: 0, cross: [], halts: [], outs: null, from: null, to: null, turn: 0, conf: new Map(), users: [], inner: false, ...o } as Seg);

  const lane = (ei: number, dir: 1 | -1, li: number): Seg => {
    const key = id(ei, dir) * 8 + li, had = lanes.get(key); if (had) return had;
    const e = E[ei], [t0, t1] = trims(e, dir), L = e.len - t0 - t1, n = Math.max(2, Math.ceil(L / 5) + 1), lw = (e.width - 0.7) / (e.lanesF + e.lanesB), off = e.width / 2 - 0.35 - lw * (li + 0.5), [na, nb] = ends(e, dir);
    const s = blank(n, { lane: true, edge: e, dir, li, n: count(e, dir), lw, limit: e.speed / 3.6, node: nb });
    for (let i = 0; i < n; i++) { const d = t0 + (L * i) / (n - 1), u = dir === 1 ? d : e.len - d; centre(e, u - 2.5 * dir, p); centre(e, u + 2.5 * dir, q); const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1, mx = p.x + q.x, my = p.y + q.y, mz = p.z + q.z, edgeOf = Math.min(u, e.len - u); s.tx[i] = dx / l; s.tz[i] = dz / l; centre(e, u, p); const k = edgeOf > 2.5 ? 0.25 : 0; // rounds a kink a little
      s.x[i] = p.x * (1 - k * 2) + mx * k + (dz / l) * off; s.y[i] = p.y * (1 - k * 2) + my * k; s.z[i] = p.z * (1 - k * 2) + mz * k - (dx / l) * off; }
    finish(s); const sl = dir === 1 ? e.sb : e.sa; if (sl >= 0) { s.stop = Math.min(s.len, Math.max(Math.min(0.5, s.len), e.len - sl - t0)); s.stopH = headingAt(e, dir, e.len - sl); }
    s.inner = (N[na].junc >= 0 && N[na].junc === N[nb].junc) || (s.len < 9 && N[na].edges.length > 2 && N[nb].edges.length > 2);
    if (li === 0) for (const b of w.stops) if (b.edge === ei && b.dir === dir) { const d = (dir === 1 ? b.s : e.len - b.s) - t0; if (d > 0 && d < s.len) s.halts.push({ s: d, stop: b }); }
    lanes.set(key, s); return s;
  };

  /** Curve from the end of one lane to the start of another: handles reach towards the point where both directions meet. */
  const curve = (a: Seg, b: Seg, turn: number): Seg => {
    const i = a.x.length - 1, ax = a.x[i], az = a.z[i], bx = b.x[0], bz = b.z[0], ux = a.tx[i], uz = a.tz[i], vx = b.tx[0], vz = b.tz[0], dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), den = ux * vz - uz * vx; let ha = d * 0.38, hb = ha;
    if (Math.abs(den) > 0.12) { const m = (dx * vz - dz * vx) / den, k = (dz * ux - dx * uz) / -den, f = (4 / 3) * Math.tan(Math.abs(turn) / 4) / Math.tan(Math.min(1.45, Math.abs(turn) / 2)); if (m > 0.5 && k > 0.5) { ha = Math.min(m * f, d); hb = Math.min(k * f, d); } }
    const n = Math.min(24, Math.max(3, Math.ceil(d / 1.6) + 1)), s = blank(n, { lane: false, edge: b.edge, dir: b.dir, li: b.li, n: b.n, lw: b.lw, limit: Math.min(a.limit, b.limit), node: a.node, from: a, to: b, turn });
    for (let k = 0; k < n; k++) { const t = k / (n - 1), o = 1 - t, c0 = o * o * o, c1 = 3 * o * o * t, c2 = 3 * o * t * t, c3 = t * t * t; s.x[k] = c0 * ax + c1 * (ax + ux * ha) + c2 * (bx - vx * hb) + c3 * bx; s.z[k] = c0 * az + c1 * (az + uz * ha) + c2 * (bz - vz * hb) + c3 * bz; s.y[k] = a.y[i] + (b.y[0] - a.y[i]) * t;
      const d0 = 3 * o * o, d1 = 6 * o * t, d2 = 3 * t * t, gx = d0 * ux * ha + d1 * (bx - vx * hb - ax - ux * ha) + d2 * vx * hb, gz = d0 * uz * ha + d1 * (bz - vz * hb - az - uz * ha) + d2 * vz * hb, l = Math.hypot(gx, gz); s.tx[k] = l > 1e-3 ? gx / l : ux; s.tz[k] = l > 1e-3 ? gz / l : uz; }
    finish(s); const at = conns.get(a.node) ?? []; for (const o of at) if (o.from !== a) meet(s, o); at.push(s); conns.set(a.node, at); return s;
  };
  function meet(a: Seg, b: Seg) { // do two curves share ground?
    const merge = a.to === b.to; let a0 = 1e9, a1 = -1, b0 = 1e9, b1 = -1;
    for (let i = 0; i < a.x.length; i++) for (let k = 0; k < b.x.length - 1; k++) { const x0 = b.x[k], z0 = b.z[k], vx = b.x[k + 1] - x0, vz = b.z[k + 1] - z0, l2 = vx * vx + vz * vz || 1e-6, t = Math.min(1, Math.max(0, ((a.x[i] - x0) * vx + (a.z[i] - z0) * vz) / l2)); if (Math.hypot(x0 + vx * t - a.x[i], z0 + vz * t - a.z[i]) > NEAR) continue; const u = b.cum[k] + Math.sqrt(l2) * t; a0 = Math.min(a0, a.cum[i]); a1 = Math.max(a1, a.cum[i]); b0 = Math.min(b0, u); b1 = Math.max(b1, u); }
    if (merge) { a1 = a.len; b1 = b.len; a0 = Math.min(a0, a.len); b0 = Math.min(b0, b.len); } else if (a1 < 0) return;
    a.conf.set(b, { a0, a1, b0, b1, merge }); b.conf.set(a, { a0: b0, a1: b1, b0: a0, b1: a1, merge });
  }

  const outs = (s: Seg): Seg[] => {
    if (s.outs) return s.outs; s.outs = []; const e = s.edge, n = s.n, i = s.li, h0 = headingAt(e, s.dir, Math.max(0, e.len - 4)), link = (t: Seg, a: number) => { if (!s.outs!.some((o) => o.to === t)) s.outs!.push(curve(s, t, a)); };
    let ways = leaving(s.node).filter(([k]) => k !== e.id).map(([k, d]) => ({ k, d, a: wrap(headingAt(E[k], d, 4) - h0), m: count(E[k], d) })); if (!ways.length) return s.outs;
    const live = ways.filter((o) => !dead[id(o.k, o.d)]); if (live.length) ways = live; const easy = ways.filter((o) => Math.abs(o.a) < 2.5); if (easy.length) ways = easy; ways.sort((a, b) => b.a - a.a);
    const ahead = ways.filter((o) => Math.abs(o.a) < 0.7), left = ways.filter((o) => o.a >= 0.7), right = ways.filter((o) => o.a <= -0.7);
    if (ahead.length) { // straight on and forks: every lane takes the one that lines up with it
      const me = lane(e.id, s.dir, i), all: { t: Seg; a: number; own: number; best: number; run: number }[] = [];
      const miss = (f: Seg, t: Seg, a: number) => { const k = f.x.length - 1, dx = t.x[0] - f.x[k], dz = t.z[0] - f.z[k]; return Math.abs(dx * f.tz[k] - dz * f.tx[k] - (dx * f.tx[k] + dz * f.tz[k]) * Math.tan(a / 2)); };
      for (const o of ahead) for (let j = 0; j < o.m; j++) { const t = lane(o.k, o.d, j); let best = 1e9; for (let u = 0; u < n; u++) best = Math.min(best, miss(lane(e.id, s.dir, u), t, o.a)); const k = me.x.length - 1; all.push({ t, a: o.a, own: miss(me, t, o.a), best, run: Math.hypot(t.x[0] - me.x[k], t.z[0] - me.z[k]) }); }
      all.sort((a, b) => a.own - b.own); link(all[0].t, all[0].a); for (const o of all) if (o.own <= o.best + 0.05 && o.own < s.lw * 1.4 && o.own < o.run * 0.3) link(o.t, o.a);
    }
    const only = !ahead.length, both = left.length > 0 && right.length > 0;
    for (const o of left) { const from = only ? (both ? Math.ceil(n / 2) : n) : n > 2 && o.m > 1 ? 2 : 1; if (i < from) link(lane(o.k, o.d, Math.min(o.m - 1, only && !both && n > o.m ? Math.floor((i * o.m) / n) : i)), o.a); }
    for (const o of right) { const r = n - 1 - i, from = only ? (both ? Math.max(1, Math.floor(n / 2)) : n) : n > 3 && o.m > 1 ? 2 : 1; if (r < from) link(lane(o.k, o.d, Math.max(0, o.m - 1 - (only && !both && n > o.m ? Math.floor((r * o.m) / n) : r))), o.a); }
    if (!s.outs.length) { const o = ways[i < n / 2 ? 0 : ways.length - 1]; link(lane(o.k, o.d, Math.min(o.m - 1, i)), o.a); }
    return s.outs;
  };

  return {
    lane, outs, lanes: (e, d) => count(E[e], d), dead: (e, d) => !!dead[id(e, d)], onRoute: (e) => routed.has(e),
    around(x, z, r, out) { out.length = 0; const k = Math.ceil(r / CELL); for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) { const l = cells.get(ck(x + i * CELL, z + j * CELL)); if (l) for (const e of l) if (Math.hypot(mids[e][0] - x, mids[e][1] - z) < r) out.push(e); } return out; },
    towards(edge, dir, max, out) {
      out.clear(); const open: [number, number][] = [[id(edge, dir), 0]];
      while (open.length) { let b = 0; for (let i = 1; i < open.length; i++) if (open[i][1] < open[b][1]) b = i; const [k, d] = open[b]; open[b] = open[open.length - 1]; open.pop(); if (out.has(k)) continue; out.set(k, d); for (const j of into[ends(E[k >> 1], k & 1 ? -1 : 1)[0]]) if (j >> 1 !== k >> 1 && !out.has(j) && d + E[j >> 1].len < max) open.push([j, d + E[j >> 1].len]); }
    },
    purge(x, z) { conns.forEach((_, n) => { if (Math.hypot(N[n].x - x, N[n].z - z) > 700) conns.delete(n); }); lanes.forEach((s, k) => { const e = s.x.length - 1; if (Math.min(Math.hypot(s.x[0] - x, s.z[0] - z), Math.hypot(s.x[e] - x, s.z[e] - z)) > 900) lanes.delete(k); else if (!conns.has(s.node)) s.outs = null; }); },
  };
}

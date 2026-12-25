// The city as data: roads, signals, stops, routes, what is solid, what is underfoot. No drawing here.
import type { BusStop, NearestEdge, PedLink, PedRing, Place, RoadEdge, RoadNode, RouteDef, SolidKind, Surface, World } from '../core/types';
import { wrap } from '../core/shared';

/* eslint-disable @typescript-eslint/no-explicit-any */
export { loadGz } from './load';

const S = 0.01;
export const SURF: Surface[] = ['grass', 'road', 'walk', 'plaza', 'water'];
export const SURF_Y = [0.12, 0, 0.15, 0.15, -1.8];
const CELL = 40, SCELL = 12;

export interface CityWorld extends World {
  chunkSize: number;
  tick(dt: number): void;
  /** Called by the streamer when a chunk arrives or leaves. grid: one byte per half metre, index into SURF. */
  setChunk(key: string, c: { ox: number; oz: number; n: number; res: number; grid: Uint8Array; solids: Float32Array; posts: Float32Array } | null): void;
  /** Extra round obstacles placed at run time (lamp posts, shelters). */
  addPosts(key: string, posts: Float32Array): void;
  clock: number;
  /** Seconds each junction's lights run ahead of the clock: flow.ts lets them hurry for a bus that has waited long enough. */ shift: Float32Array;
  /** Parks and water of the whole city for the maps: 0 land, 1 green, 2 water. */
  cover: { x0: number; z0: number; step: number; w: number; h: number; data: Uint8Array };
  raised: { x0: number; z0: number; y0: number; x1: number; z1: number; y1: number; hw: number; edge: number }[];
}

export function createWorld(c: any): CityWorld {
  const names: string[] = c.names;
  const nodes: RoadNode[] = c.nodes.map((n: number[]) => ({ x: n[0] * S, z: n[1] * S, y: n[2] * S, signal: n[3] >= 0, junc: n[3], edges: [] }));
  const dec3 = (a: number[]) => { const o = new Float32Array(a.length); let x = 0, z = 0, y = 0; for (let i = 0; i < a.length; i += 3) { x += a[i]; z += a[i + 1]; y += a[i + 2]; o[i] = x * S; o[i + 1] = y * S; o[i + 2] = z * S; } return o; };
  const edges: RoadEdge[] = c.edges.map((e: any[], id: number) => {
    const pts = dec3(e[14]), n = pts.length / 3, cum = new Float32Array(n);
    for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i * 3] - pts[i * 3 - 3], pts[i * 3 + 2] - pts[i * 3 - 1]);
    nodes[e[0]].edges.push(id); if (e[1] !== e[0]) nodes[e[1]].edges.push(id);
    return { id, a: e[0], b: e[1], pts, cum, len: cum[n - 1], cls: e[2], lanesF: e[3], lanesB: e[4], width: e[5] * S, speed: e[6], name: names[e[7]], busLane: !!e[8], bridge: !!e[9], ma: e[10] * S, mb: e[11] * S, sa: e[12] < 0 ? -1 : e[12] * S, sb: e[13] < 0 ? -1 : e[13] * S };
  });
  const juncs = c.juncs.map((j: number[]) => ({ x: j[0] * S, z: j[1] * S, axis: j[2], ped: !!j[3], r: j[4] * S }));
  const stops: BusStop[] = c.stops.map((s: any[], id: number) => ({ id, code: s[0], name: s[1], x: s[2] * S, z: s[3] * S, y: s[4] * S + 0.15, heading: s[5], bx: s[6] * S, bz: s[7] * S, bay: false, services: s[8], road: s[9], edge: s[10], s: s[11] * S, dir: s[12] }));
  const routes: RouteDef[] = c.routes.map((r: any) => { const path = dec3(r.path), stopS = r.sS.map((v: number) => v * S); let L = 0; for (let i = 3; i < path.length; i += 3) L += Math.hypot(path[i] - path[i - 3], path[i + 2] - path[i - 1]); return { id: r.id, service: r.id, name: r.name, from: stops[r.stops[0]].name, to: stops[r.stops[r.stops.length - 1]].name, blurb: r.blurb, colour: r.col, stops: r.stops, path, pathEdges: r.sq.map((a: number[]) => a[0]), pathDirs: Int8Array.from(r.sq.map((a: number[]) => a[1])), stopS, length: L }; });
  const rings: PedRing[] = c.rings.map((a: number[]) => { const pts = new Float32Array(a.length); let x = 0, z = 0, len = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; pts[i] = x * S; pts[i + 1] = z * S; if (i) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]); } const n = pts.length; return { pts, len, closed: Math.hypot(pts[0] - pts[n - 2], pts[1] - pts[n - 1]) < 0.05 }; });
  const places: Place[] = c.places.map((p: any[]) => ({ id: p[0], kind: p[1], name: p[2], x: p[3] * S, z: p[4] * S, heading: p[5] }));
  const spots = c.spots.map((p: number[]) => ({ x: p[0] * S, z: p[1] * S, h: p[2], kind: p[3] }));
  const districts = c.districts.map((d: any[]) => ({ name: d[0] as string, x: d[1] * S, z: d[2] * S }));
  const [minX, maxX, minZ, maxZ] = c.bounds; const CH = c.chunk;

  // ring lookup, only needed to tie crossings to rings
  const ringCell = new Map<number, number[]>(); const rk = (x: number, z: number) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
  rings.forEach((r, i) => { for (let k = 0; k < r.pts.length - 2; k += 2) { const x0 = r.pts[k], z0 = r.pts[k + 1], x1 = r.pts[k + 2], z1 = r.pts[k + 3], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 20)); for (let q = 0; q <= n; q++) { const key = rk(x0 + (x1 - x0) * q / n, z0 + (z1 - z0) * q / n); let a = ringCell.get(key); if (!a) ringCell.set(key, (a = [])); if (a[a.length - 2] !== i || a[a.length - 1] !== k) a.push(i, k); } } });
  const onRing = (x: number, z: number): [number, number] => {
    let bd = 1e9, bi = -1, bs = 0;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = ringCell.get(rk(x + a * CELL, z + b * CELL)); if (!l) continue;
      for (let q = 0; q < l.length; q += 2) { const p = rings[l[q]].pts, k = l[q + 1], dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], L2 = dx * dx + dz * dz || 1e-6, t = Math.min(1, Math.max(0, ((x - p[k]) * dx + (z - p[k + 1]) * dz) / L2)), d = Math.hypot(p[k] + dx * t - x, p[k + 1] + dz * t - z);
        if (d < bd) { bd = d; bi = l[q]; let s = 0; for (let m = 0; m < k; m += 2) s += Math.hypot(p[m + 2] - p[m], p[m + 3] - p[m + 1]); bs = s + Math.sqrt(L2) * t; } } }
    return [bi, bs];
  };
  const links: PedLink[] = c.links.map((l: number[]) => { const ax = l[0] * S, az = l[1] * S, bx = l[2] * S, bz = l[3] * S, [ringA, sA] = onRing(ax, az), [ringB, sB] = onRing(bx, bz); return { ax, az, bx, bz, kind: l[4], node: l[5], heading: l[6], ringA, sA, ringB, sB }; });

  // edge segments in a hash grid
  const grid = new Map<number, number[]>(); const gk = (i: number, j: number) => (i + 500) * 1000 + (j + 500);
  const raised: CityWorld['raised'] = [], rgrid = new Map<number, number[]>();
  for (const e of edges) for (let k = 0; k < e.cum.length - 1; k++) {
    const p = e.pts, x0 = p[k * 3], y0 = p[k * 3 + 1], z0 = p[k * 3 + 2], x1 = p[k * 3 + 3], y1 = p[k * 3 + 4], z1 = p[k * 3 + 5], up = Math.max(y0, y1) > 0.26;
    if (up) raised.push({ x0, z0, y0, x1, z1, y1, hw: e.width / 2, edge: e.id });
    const i0 = Math.floor((Math.min(x0, x1) - 2) / CELL), i1 = Math.floor((Math.max(x0, x1) + 2) / CELL), j0 = Math.floor((Math.min(z0, z1) - 2) / CELL), j1 = Math.floor((Math.max(z0, z1) + 2) / CELL);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const key = gk(i, j); let a = grid.get(key); if (!a) grid.set(key, (a = [])); a.push(e.id, k); if (up) { for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const q = gk(i + u, j + v); let r = rgrid.get(q); if (!r) rgrid.set(q, (r = [])); if (r[r.length - 1] !== raised.length - 1) r.push(raised.length - 1); } } }
  }
  const deckY = (x: number, z: number, refY: number): number => { // highest raised road under (or just above) refY, or -1e9
    const l = rgrid.get(gk(Math.floor(x / CELL), Math.floor(z / CELL))); if (!l) return -1e9; let best = -1e9;
    for (const i of l) { const r = raised[i], dx = r.x1 - r.x0, dz = r.z1 - r.z0, L2 = dx * dx + dz * dz || 1e-6, t = ((x - r.x0) * dx + (z - r.z0) * dz) / L2; if (t < -0.02 || t > 1.02) continue; const d = Math.abs((x - r.x0) * dz - (z - r.z0) * dx) / Math.sqrt(L2); if (d > r.hw + 0.1) continue; const y = r.y0 + (r.y1 - r.y0) * Math.min(1, Math.max(0, t)); if (y <= refY + 1.4 && y > best) best = y; }
    return best;
  };

  /** The lowest raised road over y at this place (its surface), or Infinity. */
  const roofY = (x: number, z: number, y: number): number => {
    const l = rgrid.get(gk(Math.floor(x / CELL), Math.floor(z / CELL))); if (!l) return Infinity; let best = Infinity;
    for (const i of l) { const r = raised[i], dx = r.x1 - r.x0, dz = r.z1 - r.z0, L2 = dx * dx + dz * dz || 1e-6, t = ((x - r.x0) * dx + (z - r.z0) * dz) / L2; if (t < -0.05 || t > 1.05) continue; if (Math.abs((x - r.x0) * dz - (z - r.z0) * dx) / Math.sqrt(L2) > r.hw + 1) continue; const h = r.y0 + (r.y1 - r.y0) * Math.min(1, Math.max(0, t)); if (h > y && h < best) best = h; }
    return best;
  };

  const cv = c.cover ?? { w: 1, h: 1, rle: [0, 1] }, data = new Uint8Array(cv.w * cv.h); for (let i = 0, k = 0; i < cv.rle.length; i += 2) { data.fill(cv.rle[i], k, k + cv.rle[i + 1]); k += cv.rle[i + 1]; }
  interface Chunk { ox: number; oz: number; n: number; res: number; grid: Uint8Array; solids: Float32Array; posts: Float32Array }
  const chunks = new Map<string, Chunk>(), extra = new Map<string, Float32Array>();
  const sgrid = new Map<number, { c: Float32Array; i: number }[]>(), pgrid = new Map<number, { c: Float32Array; i: number }[]>();
  const sk = (x: number, z: number) => (Math.floor(x / SCELL) + 2000) * 5000 + Math.floor(z / SCELL) + 2000;
  const addSeg = (a: Float32Array, add: boolean) => { for (let i = 0; i < a.length; i += 6) { const n = Math.max(1, Math.ceil(Math.hypot(a[i + 2] - a[i], a[i + 3] - a[i + 1]) / (SCELL * 0.5))); let last = -1; for (let q = 0; q <= n; q++) { const k = sk(a[i] + (a[i + 2] - a[i]) * q / n, a[i + 1] + (a[i + 3] - a[i + 1]) * q / n); if (k === last) continue; last = k; const l = sgrid.get(k); if (add) { if (l) l.push({ c: a, i }); else sgrid.set(k, [{ c: a, i }]); } else if (l) { const f = l.filter((s) => s.c !== a); if (f.length) sgrid.set(k, f); else sgrid.delete(k); } } } };
  const addPost = (a: Float32Array, add: boolean) => { for (let i = 0; i < a.length; i += 4) { const k = sk(a[i], a[i + 1]), l = pgrid.get(k); if (add) { if (l) l.push({ c: a, i }); else pgrid.set(k, [{ c: a, i }]); } else if (l) { const f = l.filter((s) => s.c !== a); if (f.length) pgrid.set(k, f); else pgrid.delete(k); } } };
  const chunkAt = (x: number, z: number) => chunks.get(Math.floor((x - minX) / CH) + '_' + Math.floor((z - minZ) / CH));
  const rawSurf = (x: number, z: number): number => { const h = chunkAt(x, z); if (h) { const i = Math.min(h.n - 1, Math.max(0, Math.floor((x - h.ox) / h.res))), j = Math.min(h.n - 1, Math.max(0, Math.floor((z - h.oz) / h.res))); return h.grid[j * h.n + i]; } const e = w.nearestEdge(x, z, 30); return e && e.dist < e.edge.width / 2 ? 1 : 0; };

  const w: CityWorld = {
    bounds: { minX, maxX, minZ, maxZ }, chunkSize: CH, nodes, edges, stops, routes, rings, links, places, spots, juncs, raised, clock: 0, shift: new Float32Array(juncs.length), cover: { x0: minX, z0: minZ, step: 10, w: cv.w, h: cv.h, data },
    tick(dt) { w.clock += dt; },
    groundY(x, z, refY = 0) { const d = refY > 0.2 || rgrid.size ? deckY(x, z, refY) : -1e9; if (d > 0.05) return d; return SURF_Y[rawSurf(x, z)]; },
    roofY,
    surface(x, z, refY = 0) { if (deckY(x, z, refY) > 0.05) return 'road'; return SURF[rawSurf(x, z)]; },
    nearestEdge(x, z, maxDist = 30, heading, y) {
      let bd = maxDist, be = -1, bk = 0, bt = 0; const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL), R = Math.ceil(maxDist / CELL);
      for (let i = ci - R; i <= ci + R; i++) for (let j = cj - R; j <= cj + R; j++) { const l = grid.get(gk(i, j)); if (!l) continue;
        for (let q = 0; q < l.length; q += 2) { const e = edges[l[q]], k = l[q + 1], p = e.pts, x0 = p[k * 3], z0 = p[k * 3 + 2], dx = p[k * 3 + 3] - x0, dz = p[k * 3 + 5] - z0, L2 = dx * dx + dz * dz || 1e-6, t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / L2)); if (y !== undefined && Math.abs(p[k * 3 + 1] + (p[k * 3 + 4] - p[k * 3 + 1]) * t - y) > 3) continue; let d = Math.hypot(x0 + dx * t - x, z0 + dz * t - z);
          if (heading !== undefined) { const h = Math.atan2(dx, dz); let off = Math.abs(wrap(h - heading)); if (e.lanesB > 0) off = Math.min(off, Math.PI - off); d += off * 6; }
          if (d < bd) { bd = d; be = e.id; bk = k; bt = t; } } }
      if (be < 0) return null;
      const e = edges[be], p = e.pts, k = bk * 3, dx = p[k + 3] - p[k], dz = p[k + 5] - p[k + 2], px = p[k] + dx * bt, pz = p[k + 2] + dz * bt, L = Math.hypot(dx, dz) || 1, side = ((x - px) * dz - (z - pz) * dx) / L; // + = left of a->b
      return { edge: e, s: e.cum[bk] + L * bt, dist: Math.hypot(px - x, pz - z), side, x: px, y: p[k + 1] + (p[k + 4] - p[k + 1]) * bt, z: pz, heading: Math.atan2(dx, dz) };
    },
    lanePoint(e, s, lane, dir, out) {
      const c = e.cum, n = c.length; s = Math.min(e.len, Math.max(0, s)); let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
      const p = e.pts, k = lo * 3, L = c[lo + 1] - c[lo] || 1, t = (s - c[lo]) / L, dx = (p[k + 3] - p[k]) / L, dz = (p[k + 5] - p[k + 2]) / L, lw = (e.width - 0.7) / (e.lanesF + e.lanesB), off = (e.width / 2 - 0.35 - lw * (lane + 0.5)) * dir;
      out.x = p[k] + dx * L * t + dz * off; out.z = p[k + 2] + dz * L * t - dx * off; out.y = p[k + 1] + (p[k + 4] - p[k + 1]) * t; out.heading = dir === 1 ? Math.atan2(dx, dz) : Math.atan2(-dx, -dz);
    },
    pushOut(x, z, y, r, out, firm) {
      let hit: SolidKind | null = null, nx = 0, nz = 0, tall = false; const R = Math.ceil(r / SCELL);
      for (let pass = 0; pass < 2; pass++) { let any = false;
        for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { const key = sk(x + a * SCELL, z + b * SCELL);
          const l = sgrid.get(key); if (l) for (const { c, i } of l) { // x0 z0 x1 z1 y0 y1, outside on the right-hand side
            if (y > c[i + 5] || y + 2.5 < c[i + 4]) continue; const x0 = c[i], z0 = c[i + 1], dx = c[i + 2] - x0, dz = c[i + 3] - z0, L2 = dx * dx + dz * dz || 1e-6, t = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / L2)), ex = x - x0 - dx * t, ez = z - z0 - dz * t, d = Math.hypot(ex, ez); if (d >= r) continue; const L = Math.sqrt(L2), ox = -dz / L, oz = dx / L, sgn = ex * ox + ez * oz;
            if (sgn >= 0) { if (d < 1e-5) { x += ox * r; z += oz * r; nx = ox; nz = oz; } else { const k = (r - d) / d; x += ex * k; z += ez * k; nx = ex / d; nz = ez / d; } }
            else if (t > 0 && t < 1 && d < Math.min(r, 1.2)) { x += ox * (r + d); z += oz * (r + d); nx = ox; nz = oz; } else continue;
            hit = 'building'; any = true; }
          const q = pgrid.get(key); if (q) for (const { c, i } of q) { if (y > 1.6 /* pillars under a ramp, trees beside it */ || (firm && c[i + 3] === 2)) continue; const ex = x - c[i], ez = z - c[i + 1], rr = r + c[i + 2], d = Math.hypot(ex, ez); if (d >= rr) continue; const k = d > 1e-5 ? (rr - d) / d : 0; x += ex * k; z += ez * k; if (d > 1e-5) { nx = ex / d; nz = ez / d; } hit = c[i + 3] ? 'prop' : 'tree'; tall ||= c[i + 3] === 4 || (!c[i + 3] && c[i + 2] >= 0.3); any = true; }
        }
        if (!any) break; }
      out.x = x; out.z = z; out.nx = nx; out.nz = nz; out.hit = hit; out.tall = tall; return hit !== null;
    },
    clear(x0, z0, x1, z1) {
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / (SCELL * 0.5))); let last = -1;
      for (let q = 0; q <= n; q++) { const k = sk(x0 + (x1 - x0) * q / n, z0 + (z1 - z0) * q / n); if (k === last) continue; last = k; const l = sgrid.get(k); if (!l) continue;
        for (const { c, i } of l) { const ax = c[i], az = c[i + 1], bx = c[i + 2] - ax, bz = c[i + 3] - az, dx = x1 - x0, dz = z1 - z0, den = dx * bz - dz * bx; if (Math.abs(den) < 1e-9) continue; const t = ((ax - x0) * bz - (az - z0) * bx) / den, u = ((ax - x0) * dz - (az - z0) * dx) / den; if (t > 0 && t < 1 && u >= 0 && u <= 1) return false; } }
      return true;
    },
    signalState(node, heading) {
      const j = nodes[node]?.junc ?? -1; if (j < 0) return 'green'; const J = juncs[j];
      if (J.ped) { const t = (w.clock + w.shift[j] + j * 7.3) % 44; return t < 28 ? 'green' : t < 31 ? 'amber' : 'red'; }
      const t = (w.clock + w.shift[j] + j * 5.7) % 42, main = Math.abs(Math.sin(heading - J.axis)) < 0.7072;
      return main ? (t < 18 ? 'green' : t < 21 ? 'amber' : 'red') : t < 22.5 ? 'red' : t < 37.5 ? 'green' : t < 40.5 ? 'amber' : 'red';
    },
    walkState(l) {
      if (l.kind !== 0 || l.node < 0) return 'walk'; const j = nodes[l.node].junc; if (j < 0) return 'walk'; const J = juncs[j];
      if (J.ped) { const t = (w.clock + w.shift[j] + j * 7.3) % 44; return t > 32 && t < 39 ? 'walk' : t >= 39 && t < 43 ? 'flash' : 'stop'; }
      const t = (w.clock + w.shift[j] + j * 5.7) % 42, main = Math.abs(Math.sin(l.heading - J.axis)) < 0.7072; // the road being crossed
      return main ? (t > 22.5 && t < 32 ? 'walk' : t >= 32 && t < 39.5 ? 'flash' : 'stop') : t > 0 && t < 11 ? 'walk' : t >= 11 && t < 20 ? 'flash' : 'stop';
    },
    district(x, z) { let b = 1e12, n = ''; for (const d of districts) { const q = (d.x - x) ** 2 + (d.z - z) ** 2; if (q < b) { b = q; n = d.name; } } return n; },
    setChunk(key, c) {
      const o = chunks.get(key); if (o) { addSeg(o.solids, false); addPost(o.posts, false); chunks.delete(key); const x = extra.get(key); if (x) { addPost(x, false); extra.delete(key); } }
      if (c) { chunks.set(key, c); addSeg(c.solids, true); addPost(c.posts, true); }
    },
    addPosts(key, posts) { const o = extra.get(key); if (o) addPost(o, false); extra.set(key, posts); addPost(posts, true); },
  };
  return w;
}

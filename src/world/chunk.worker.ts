// Turns the compact chunk records into geometry, away from the main thread.
import earcut from 'three/src/extras/lib/earcut.js';
import type { BClass, BuildingDef, Tier } from '../core/types';
import { buildDetail } from './buildings/detail';
import { buildShells } from './buildings/shell';
import { Mesh, box, line, stamp, strip } from './marks';
import { owner, parseRecord, readChunks } from './load';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Rec = any; type Buf = { position: Float32Array; index: Uint32Array; [k: string]: ArrayBufferView };
const S = 0.01; let tier: Tier = 'high', skip = new Set<number>(), bounds: { minX: number; maxX: number; minZ: number; maxZ: number } | null = null;
const post = (m: unknown, t: Transferable[] = []) => (self as unknown as Worker).postMessage(m, t);
const dec = (a: number[]) => { const o = new Float32Array(a.length); let x = 0, z = 0; for (let i = 0; i < a.length; i += 2) { x += a[i]; z += a[i + 1]; o[i] = x * S; o[i + 1] = z * S; } return o; };
/** Records of this worker, packed; the first worker reads the file and passes the others theirs. A record is unpacked when it is asked for and kept for a while: ground, walls and details of a chunk are asked for one after the other. */
const packed = new Map<string, Uint8Array<ArrayBuffer>>(), waiting = new Map<string, () => void>(), open = new Map<string, Promise<Rec>>();
const arrived = (key: string, b: Uint8Array<ArrayBuffer>) => { packed.set(key, b); waiting.get(key)?.(); waiting.delete(key); };
async function unpack(key: string): Promise<Rec> { if (!packed.has(key)) await new Promise<void>((r) => waiting.set(key, r)); return parseRecord(packed.get(key)!); }
function record(key: string): Promise<Rec> { let r = open.get(key); if (r) open.delete(key); else r = unpack(key); open.set(key, r); if (open.size > 16) { const old = open.keys().next().value!; open.delete(old); defs.delete(old); } return r; }
const defs = new Map<string, BuildingDef[]>();
/** Every road edge, sent once by the main thread: [a mouth, b mouth, width, lanes a->b, lanes b->a, class, name hash, points x,y,z...] */
let roads: { ma: number; mb: number; w: number; lf: number; lb: number; cls: number; tone: number; p: Float32Array; len: number }[] = [], roadCell = new Map<string, number[]>(), gotRoads: () => void; const roadsReady = new Promise<void>((r) => (gotRoads = r));
/** Streets near a square, for the buildings: walls look for the street they face. */
function streets(x0: number, z0: number, size: number): Float32Array { const o: number[] = [], seen = new Set<number>(); for (let i = Math.floor((x0 - 45) / 200); i <= Math.floor((x0 + size + 45) / 200); i++) for (let j = Math.floor((z0 - 45) / 200); j <= Math.floor((z0 + size + 45) / 200); j++) for (const e of roadCell.get(i + '_' + j) ?? []) { if (seen.has(e) || roads[e].cls === 7 || roads[e].cls === 0) continue; seen.add(e); const p = roads[e].p; for (let k = 0; k + 5 < p.length; k += 3) o.push(p[k], p[k + 2], p[k + 3], p[k + 5]); } return Float32Array.from(o); }
/** Trees that would grow through a ramp, or so close to the kerb that a bus hangs on the trunk. rad = of the trunk, 0 for shrubs. */
function inTheWay(x0: number, z0: number): (x: number, z: number, rad: number) => boolean {
  const seg: number[] = [], seen = new Set<number>(); for (let i = -1; i < 3; i++) for (let j = -1; j < 3; j++) for (const e of roadCell.get(Math.floor(x0 / 200) + i + '_' + (Math.floor(z0 / 200) + j)) ?? []) { if (seen.has(e)) continue; seen.add(e); const p = roads[e].p; for (let k = 0; k + 5 < p.length; k += 3) seg.push(p[k], p[k + 1], p[k + 2], p[k + 3] - p[k], p[k + 4] - p[k + 1], p[k + 5] - p[k + 2], roads[e].w / 2); }
  return (x, z, rad) => { for (let i = 0; i < seg.length; i += 7) { const dx = seg[i + 3], dz = seg[i + 5], ex = x - seg[i], ez = z - seg[i + 2], t = Math.max(0, Math.min(1, (ex * dx + ez * dz) / (dx * dx + dz * dz || 1e-6))), d = Math.hypot(ex - dx * t, ez - dz * t), y = seg[i + 1] + seg[i + 4] * t; if (y < 6.5 && d < seg[i + 6] + (rad ? rad + 0.35 : y > 0.25 ? 0 : -9)) return true; } return false; };
}
/** Behind the hoarding at the end of the map (edge.ts) stands a wood, or one would look over it into nothing. wet(x, z): is there water at this place of the square? */
function wood(ox: number, oz: number, D: number, wet: (x: number, z: number) => boolean, street: (x: number, z: number) => boolean): Record<string, number[]> {
  const o: Record<string, number[]> = {}; if (!bounds) return o; const B = bounds, rnd = (a: number, b: number) => { const h = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return h - Math.floor(h); };
  for (const [line, vert, out] of [[B.minX, true, -1], [B.maxX, true, 1], [B.minZ, false, -1], [B.maxZ, false, 1]] as const) {
    const at = line - (vert ? ox : oz); if (at < -0.5 || at > D + 0.5) continue; const lo = (vert ? B.minZ - oz : B.minX - ox), hi = (vert ? B.maxZ - oz : B.maxX - ox), inn = Math.min(D - 1, Math.max(0, at - out * 12));
    for (let s = 3; s < D; s += 6.5) { if (s < lo || s > hi || (vert ? wet(inn, s) : wet(s, inn))) continue; for (let row = 0; row < (tier === 'low' ? 2 : 3); row++) { const a = rnd(s + ox, row + oz + at), b = rnd(row + ox + at, s + oz), u = at + out * (6 + row * 8 + a * 4), v = s + (row % 2) * 3.2 + (b - 0.5) * 3, k = a < 0.35 ? 'angsana' : a < 0.6 ? 'tembusu' : a < 0.85 ? 'rain' : 'flame'; if (!street((vert ? u : v) + ox, (vert ? v : u) + oz)) (o[k] ??= []).push((vert ? u : v) + ox, 0.1, (vert ? v : u) + oz, 0.75 + b * 0.35, a * 6.283); } }
  }
  return o;
}
/** Asphalt that knows its lanes, laid over the plain road polygon between junctions: gives tyre tracks and fresher or older stretches. */
function laneSkin(m: Mesh, x0: number, z0: number) {
  for (const e of new Set([...Array(3).keys()].flatMap((i) => [...Array(3).keys()].flatMap((j) => roadCell.get(Math.floor(x0 / 200) + i + '_' + (Math.floor(z0 / 200) + j)) ?? [])))) {
    const r = roads[e], p = r.p, n = p.length / 3, hw = r.w / 2, N = r.lf + r.lb, fade = 7; let s = 0; if (r.len - r.ma - r.mb < 4) continue;
    for (let k = 0; k < n - 1; k++) { const ax = p[k * 3], ay = p[k * 3 + 1], az = p[k * 3 + 2], dx = p[k * 3 + 3] - ax, dy = p[k * 3 + 4] - ay, dz = p[k * 3 + 5] - az, L = Math.hypot(dx, dz); if (L < 0.01) continue; const mx = ax + dx / 2, mz = az + dz / 2;
      if (mx >= x0 && mx < x0 + 400 && mz >= z0 && mz < z0 + 400) { const a = Math.max(0, r.ma - s), b = Math.min(L, r.len - r.mb - s); if (b > a) { const cuts = [a, r.ma + fade - s, r.len - r.mb - fade - s, b].filter((v) => v >= a && v <= b).sort((u, v) => u - v), lx = dz / L, lz = -dx / L;
          const jn = (i: number) => { const u = Math.max(0, i - 1), v = Math.min(n - 1, i + 1), qx = p[v * 3] - p[u * 3], qz = p[v * 3 + 2] - p[u * 3 + 2], l = Math.hypot(qx, qz) || 1; return [qz / l, -qx / l]; }, J0 = jn(k), J1 = jn(k + 1);
          let prev: number[] | null = null; for (const c of cuts) { const g = Math.max(0, Math.min(1, (s + c - r.ma) / fade, (r.len - r.mb - s - c) / fade)) * 255, x = ax + (dx * c) / L - x0, y = ay + (dy * c) / L + (ay > 0.02 || dy > 0.02 ? 0.006 : 0.002), z = az + (dz * c) / L - z0, nx = c < 0.01 ? J0[0] : c > L - 0.01 ? J1[0] : lx, nz = c < 0.01 ? J0[1] : c > L - 0.01 ? J1[1] : lz;
            const V = (o: number, lane: number) => m.v(x + nx * o, y, z + nz * o, [(lane / 16) * 255, g, r.tone * 250]), row = r.lb ? [V(hw, 0), V(hw - (r.w * r.lf) / N, r.lf), V(hw - (r.w * r.lf) / N, r.lb), V(-hw, 0)] : [V(hw, 0), V(-hw, r.lf)];
            if (prev) for (let q = 0; q < row.length; q += 2) m.quad(prev[q], prev[q + 1], row[q + 1], row[q]); prev = row; } } }
      s += L; } }
}
/** Points on the decks of flyovers near a square: x, z, height. */
function decks(x0: number, z0: number): number[] {
  const o: number[] = [], seen = new Set<number>(); for (let i = -1; i < 3; i++) for (let j = -1; j < 3; j++) for (const id of roadCell.get(Math.floor(x0 / 200) + i + '_' + (Math.floor(z0 / 200) + j)) ?? []) { if (seen.has(id)) continue; seen.add(id); const { p, w } = roads[id];
    for (let k = 0; k + 5 < p.length; k += 3) { if (Math.max(p[k + 1], p[k + 4]) < 3) continue; const dx = p[k + 3] - p[k], dz = p[k + 5] - p[k + 2], L = Math.hypot(dx, dz) || 1, n = Math.ceil(L / 4); for (let q = 0; q <= n; q++) for (const l of [-w / 2, 0, w / 2]) o.push(p[k] + (dx * q) / n + (dz / L) * l, p[k + 2] + (dz * q) / n - (dx / L) * l, p[k + 1] + ((p[k + 4] - p[k + 1]) * q) / n); } }
  return o;
}
/** The map has houses under some flyovers without their height, and a guess would put them across the road up there: they end below the deck. */
function under(l: BuildingDef[], x0: number, z0: number): BuildingDef[] {
  const D = decks(x0, z0); if (!D.length) return l;
  return l.filter((b) => { const R = b.ring; let a = 1e9, c = -1e9, e = 1e9, f = -1e9; for (let i = 0; i < R.length; i += 2) { a = Math.min(a, R[i]); c = Math.max(c, R[i]); e = Math.min(e, R[i + 1]); f = Math.max(f, R[i + 1]); }
    for (let i = 0; i < D.length; i += 3) { const x = D[i], z = D[i + 1], y = D[i + 2]; if (y < 3 || x < a || x > c || z < e || z > f || b.minH > y + 3.5 || b.h < y - 1.5) continue; let inside = false; for (let k = 0, j = R.length - 2; k < R.length; j = k, k += 2) if (R[k + 1] > z !== R[j + 1] > z && x < ((R[j] - R[k]) * (z - R[k + 1])) / (R[j + 1] - R[k + 1]) + R[k]) inside = !inside; if (inside) { b.h = y - 1.6; b.levels = 1; } }
    return b.h - b.minH > 1.2; });
}
function buildings(key: string, r: Rec): BuildingDef[] {
  let d = defs.get(key); if (d) return d; const [ox, oz] = r.o;
  d = (r.b as any[]).filter((b) => !skip.has(b[0]) && !skip.has(b[8])).map((b) => { const rings = (b[7] as number[][]).map((q) => { const f = dec(q); for (let i = 0; i < f.length; i += 2) { f[i] += ox; f[i + 1] += oz; } return f; }); return { id: b[0], cls: b[1] as BClass, name: b[2], blk: b[1] === 'hdb' ? b[3] : '', h: b[4] * S, minH: b[5] * S, levels: b[6], seed: (b[0] * 2654435761) >>> 0, ring: rings[0], holes: rings.slice(1) }; }).filter((b) => b.ring && b.ring.length >= 6);
  d = under(d, ox, oz); defs.set(key, d); return d;
}
function flat(m: Mesh, polys: number[][][], y: number) {
  for (const rs of polys) { const v: number[] = [], holes: number[] = []; rs.forEach((r, i) => { const f = dec(r); if (i) holes.push(v.length / 2); for (const q of f) v.push(q); }); const t = earcut(v, holes.length ? holes : undefined), base = m.p.length / 3; for (let i = 0; i < v.length; i += 2) m.v(v[i], y, v[i + 1]);
    for (let i = 0; i < t.length; i += 3) { const a = t[i], b = t[i + 1], c = t[i + 2], cr = (v[b * 2] - v[a * 2]) * (v[c * 2 + 1] - v[a * 2 + 1]) - (v[b * 2 + 1] - v[a * 2 + 1]) * (v[c * 2] - v[a * 2]); if (cr < 0) m.i.push(base + a, base + b, base + c); else m.i.push(base + a, base + c, base + b); } }
}
function fill(g: Uint8Array, n: number, res: number, polys: number[][][], val: number) { // even-odd scan fill
  for (const rs of polys) { const f = rs.map(dec); let lo = 1e9, hi = -1e9; for (const r of f) for (let i = 1; i < r.length; i += 2) { lo = Math.min(lo, r[i]); hi = Math.max(hi, r[i]); }
    for (let j = Math.max(0, Math.floor(lo / res)); j <= Math.min(n - 1, Math.floor(hi / res)); j++) { const z = (j + 0.5) * res, xs: number[] = []; for (const r of f) { const k = r.length; for (let i = 0; i < k; i += 2) { const z0 = r[i + 1], z1 = r[(i + 3) % k]; if (z0 <= z === z1 <= z) continue; xs.push(r[i] + ((z - z0) / (z1 - z0)) * (r[(i + 2) % k] - r[i])); } } xs.sort((a, b) => a - b);
      for (let q = 0; q + 1 < xs.length; q += 2) { const a = Math.max(0, Math.ceil(xs[q] / res - 0.5)), b = Math.min(n - 1, Math.floor(xs[q + 1] / res - 0.5)); if (b >= a) g.fill(val, j * n + a, j * n + b + 1); } } }
}
/** Extruded edge along a polyline: vertical face from y0 to y1 on the line plus a top strip reaching top metres to the outer side. side = +1 left. */
function ledge(m: Mesh, p: Float32Array, y0: number, y1: number, top: number, side: number, twoFaced = false) {
  const n = p.length / 2; if (n < 2) return; const closed = Math.hypot(p[0] - p[n * 2 - 2], p[1] - p[n * 2 - 1]) < 0.02; const N: number[] = [];
  for (let i = 0; i < n; i++) { const a = i ? i - 1 : closed ? n - 2 : 0, b = i < n - 1 ? i + 1 : closed ? 1 : n - 1; let ax = p[i * 2] - p[a * 2], az = p[i * 2 + 1] - p[a * 2 + 1], bx = p[b * 2] - p[i * 2], bz = p[b * 2 + 1] - p[i * 2 + 1]; const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz); if (la < 1e-6) { ax = bx; az = bz; } else { ax /= la; az /= la; } if (lb < 1e-6) { bx = ax; bz = az; } else if (la >= 1e-6 || lb) { bx /= lb || 1; bz /= lb || 1; } if (la < 1e-6) { ax = bx; az = bz; } let nx = (az + bz) * side, nz = -(ax + bx) * side; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; const c = Math.max(0.5, nx * az * side - nz * ax * side); N.push(nx / c, nz / c); }
  for (let i = 0; i < n - 1; i++) { const x0 = p[i * 2], z0 = p[i * 2 + 1], x1 = p[i * 2 + 2], z1 = p[i * 2 + 3], L = Math.hypot(x1 - x0, z1 - z0); if (L < 1e-3) continue; const fx = -((z1 - z0) / L) * side, fz = ((x1 - x0) / L) * side; // the face looks away from the ledge
    const a = m.v(x0, y0, z0, undefined, fx, 0, fz), b = m.v(x1, y0, z1, undefined, fx, 0, fz), c = m.v(x1, y1, z1, undefined, fx, 0.3, fz), d = m.v(x0, y1, z0, undefined, fx, 0.3, fz); if (side > 0) m.quad(a, b, c, d); else m.quad(b, a, d, c); if (twoFaced) { if (side > 0) m.quad(b, a, d, c); else m.quad(a, b, c, d); }
    if (top > 0) { const e = m.v(x0, y1, z0), f = m.v(x1, y1, z1), g = m.v(x1 + N[i * 2 + 2] * top, y1, z1 + N[i * 2 + 3] * top), h = m.v(x0 + N[i * 2] * top, y1, z0 + N[i * 2 + 1] * top); if (side > 0) m.quad(e, f, g, h); else m.quad(f, e, h, g); } }
}
function build(key: string, r: Rec) {
  const [ox, oz] = r.o, D = 400, res = tier === 'low' ? 1 : 0.5, n = D / res, out: Record<string, Buf> = {}; const tr: Transferable[] = [];
  const grid = new Uint8Array(n * n); fill(grid, n, res, r.p, 3); fill(grid, n, res, r.a, 4); fill(grid, n, res, r.w, 2); fill(grid, n, res, r.r, 1);
  const surf = (x: number, z: number) => (x < 0 || z < 0 || x >= D || z >= D ? -1 : grid[Math.floor(z / res) * n + Math.floor(x / res)]);
  const add = (name: string, m: Mesh) => { if (m.i.length) { out[name] = m.out() as Buf; } };
  const road = new Mesh(), walk = new Mesh(), plaza = new Mesh(), grass = new Mesh(), water = new Mesh(), kerb = new Mesh(), con = new Mesh(), paint = new Mesh(true), lanes = new Mesh(true);
  flat(road, r.r, 0); flat(walk, r.w, 0.15); flat(plaza, r.p, 0.146); flat(grass, r.g, 0.12); flat(grass, r.m, 0.16); flat(water, r.a, -1.8);
  // The pieces of ground were simplified one by one, so hair-thin cracks are left between them. A narrow strip lies under every seam that is not a kerb or a quay.
  for (const rs of [...r.w, ...r.p] as number[][][]) for (const l of rs) { const p = dec(l), k = p.length; for (let i = 0; i < k; i += 2) { const x0 = p[i], z0 = p[i + 1], x1 = p[(i + 2) % k], z1 = p[(i + 3) % k], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.05) continue; const ex = (x1 - x0) / L, ez = (z1 - z0) / L, nx = ez * 0.09, nz = -ex * 0.09;
    let hard = false; for (const u of [0.1, 0.5, 0.9]) for (const s of [-6, 6]) { const v = surf(x0 + (x1 - x0) * u + nx * s, z0 + (z1 - z0) * u + nz * s); if (v === 1 || v === 4) hard = true; } if (hard) continue;
    const X0 = x0 - ex * 0.05, Z0 = z0 - ez * 0.05, X1 = x1 + ex * 0.05, Z1 = z1 + ez * 0.05, a = walk.v(X0 + nx, 0.112, Z0 + nz), b = walk.v(X1 + nx, 0.112, Z1 + nz), c = walk.v(X1 - nx, 0.112, Z1 - nz), d = walk.v(X0 - nx, 0.112, Z0 - nz); walk.quad(b, a, d, c); } }
  for (const l of r.kb as number[][]) { const p = dec(l); let vote = 0; for (let i = 0; i + 3 < p.length && i < 24; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = Math.hypot(dx, dz); if (L < 0.4) continue; const mx = (p[i] + p[i + 2]) / 2, mz = (p[i + 1] + p[i + 3]) / 2, k = 0.8 / L, a = surf(mx + dz * k, mz - dx * k), b = surf(mx - dz * k, mz + dx * k); vote += (b === 1 ? L : 0) - (a === 1 ? L : 0); } ledge(kerb, p, 0, 0.158, 0.2, vote >= 0 ? 1 : -1); }
  for (const l of r.bk as number[][]) ledge(con, dec(l), -2.6, 0.15, 0, 1, true);
  for (const l of r.ds as number[][]) ledge(con, dec(l), -0.95, 0.15, 0, 1, true);
  for (const [w, cls, pts] of r.dk as [number, number, number[]][]) { // raised roads
    const q: number[] = []; let x = 0, z = 0, y = 0; for (let i = 0; i < pts.length; i += 3) { x += pts[i]; z += pts[i + 1]; y += pts[i + 2]; q.push(x * S - ox, z * S - oz, y * S); } const hw = (w * S) / 2, k = q.length / 3;
    const L: number[] = [], T: number[] = []; for (let i = 0; i < k; i++) { const a = Math.max(0, i - 1), b = Math.min(k - 1, i + 1), dx = q[b * 3] - q[a * 3], dz = q[b * 3 + 1] - q[a * 3 + 1], l = Math.hypot(dx, dz) || 1; L.push(dz / l, -dx / l); T.push(dx / l, dz / l); }
    for (let i = 0; i < k - 1; i++) { const P = (m: Mesh, j: number, o: number, dy: number, nx = 0, ny = 1, nz = 0) => m.v(q[j * 3] + L[j * 2] * o, q[j * 3 + 2] + dy, q[j * 3 + 1] + L[j * 2 + 1] * o, undefined, nx, ny, nz); road.quad(P(road, i, hw, 0.004), P(road, i, -hw, 0.004), P(road, i + 1, -hw, 0.004), P(road, i + 1, hw, 0.004));
      for (const s of [1, -1]) { const o = hw + 0.05, e = hw + 0.35, nx = L[i * 2] * s, nz = L[i * 2 + 1] * s; const face = (a0: number, y0: number, a1: number, y1: number, X: number, Y: number, Zz: number, flip: boolean) => { const a = P(con, i, a0 * s, y0, X, Y, Zz), b = P(con, i + 1, a0 * s, y0, X, Y, Zz), c = P(con, i + 1, a1 * s, y1, X, Y, Zz), d = P(con, i, a1 * s, y1, X, Y, Zz); if (flip !== s < 0) con.quad(a, b, c, d); else con.quad(b, a, d, c); };
        const hi = q[i * 3 + 2] > 0.8 || q[i * 3 + 5] > 0.8, ph = hi ? 0.95 : 0.16; face(o, 0, o, ph, -nx, 0, -nz, false); face(o, ph, e, ph, 0, 1, 0, false); face(e, ph, e, -Math.min(1.3, 3), nx, 0, nz, false); }
      const a = P(con, i, hw + 0.35, -1.3, 0, -1, 0), b = P(con, i, -hw - 0.35, -1.3, 0, -1, 0), c = P(con, i + 1, -hw - 0.35, -1.3, 0, -1, 0), d = P(con, i + 1, hw + 0.35, -1.3, 0, -1, 0); con.quad(b, a, d, c); }
    if (cls <= 1 || w > 700) { strip(paint, q, 0.13, hw - 0.3, [214, 214, 208]); strip(paint, q, 0.13, -hw + 0.3, [214, 214, 208]); } }
  for (const [px, pz, h, o] of (r.pr.pillar ?? []) as [number, number, number, { sy: number; sx: number }][]) { const x = px * S - ox, z = pz * S - oz, top = o.sy - 1.3, fx = Math.sin(h), fz = Math.cos(h), lx = fz, lz = -fx; const slab = (hu: number, hv: number, y0: number, y1: number, hu1 = hu) => { const c = [[1, 1], [-1, 1], [-1, -1], [1, -1]]; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4], nu = (a[0] + b[0]) / 2, nv = (a[1] + b[1]) / 2, nx = lx * nu + fx * nv, nz = lz * nu + fz * nv; const V = (e: number[], y: number, w: number) => con.v(x + lx * e[0] * w + fx * e[1] * hv, y, z + lz * e[0] * w + fz * e[1] * hv, undefined, nx, 0, nz); con.quad(V(a, y0, hu), V(b, y0, hu), V(b, y1, hu1), V(a, y1, hu1)); } }; slab(0.8, 0.6, 0, top - 1.2); slab(0.8, 0.7, top - 1.2, top, Math.max(0.9, o.sx * 0.36)); }
  for (const l of r.ln as number[][]) { const q: number[] = []; let x = 0, z = 0, y = 0; for (let i = 1; i < l.length; i += 3) { x += l[i]; z += l[i + 1]; y += l[i + 2]; q.push(x * S - ox, z * S - oz, y * S); } line(paint, l[0], q); }
  for (const s of r.st as any[]) { if (s[0] === 'box') { const p = dec(s[1]), q: number[] = []; for (let i = 0; i < p.length; i += 2) q.push(p[i] - ox, p[i + 1] - oz); box(paint, q); } else stamp(paint, s[0], s[1] * S - ox, s[2] * S - oz, s[3], s[4] * S, s[5] * S, s[6] * S); }
  laneSkin(lanes, ox, oz); add('lanes', lanes); add('road', road); add('walk', walk); add('plaza', plaza); add('grass', grass); add('water', water); add('kerb', kerb); add('concrete', con); add('paint', paint);
  // what is solid: building outlines that reach the ground
  const seg: number[] = []; for (const b of buildings(key, r).concat(blocked(r))) { if (b.minH > 2.4 || b.cls === 'roof') continue; for (const ring of [b.ring, ...b.holes]) for (let i = 0; i < ring.length; i += 2) { const j = (i + 2) % ring.length; seg.push(ring[i], ring[i + 1], ring[j], ring[j + 1], b.minH, b.h); } }
  const solids = Float32Array.from(seg), trees: Record<string, Float32Array> = {}, posts: number[] = [];
  const TR: Record<string, number> = { rain: 0.75, angsana: 0.45, tembusu: 0.4, palm: 0.22, royalpalm: 0.3, traveller: 0.35, frangipani: 0.25, flame: 0.4, banana: 0.3 };
  const bad = inTheWay(ox, oz);
  for (const [k, all] of Object.entries(r.tr as Record<string, number[]>)) { const a: number[] = []; for (let i = 0; i < all.length; i += 4) if (!bad(all[i] * S, all[i + 1] * S, (TR[k] ?? 0) * all[i + 2] * S)) a.push(all[i], all[i + 1], all[i + 2], all[i + 3]); const f = new Float32Array((a.length / 4) * 5); for (let i = 0, o = 0; i < a.length; i += 4, o += 5) { f[o] = a[i] * S; f[o + 1] = 0.1; f[o + 2] = a[i + 1] * S; f[o + 3] = a[i + 2] * S; f[o + 4] = a[i + 3] * S; if (TR[k]) posts.push(f[o], f[o + 2], TR[k] * f[o + 3], 0); } trees[k] = f; }
  for (const [k, l] of Object.entries(wood(ox, oz, D, (x, z) => surf(x, z) === 4, (x, z) => bad(x, z, 1.2)))) { const had = trees[k], f = new Float32Array((had?.length ?? 0) + l.length); if (had) f.set(had); f.set(l, had?.length ?? 0); trees[k] = f; }
  for (const [px, pz, , o] of (r.pr.pillar ?? []) as any[]) if (o) posts.push(px * S, pz * S, 1, 0);
  const hd: number[] = []; for (const l of r.hd as number[][]) { const p = dec(l); for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = Math.hypot(dx, dz), h = Math.atan2(dx, dz); for (let s = 0.5; s < L; s += 1) hd.push(p[i] + (dx * s) / L, 0.14, p[i + 1] + (dz * s) / L, 1, h + Math.PI / 2); } } if (hd.length) trees.hedge = Float32Array.from(hd);
  const props: Record<string, any[]> = {}; for (const [k, a] of Object.entries(r.pr as Record<string, any[]>)) if (k !== 'pillar') props[k] = a.map((p) => ({ x: p[0] * S, y: 0.15, z: p[1] * S, h: p[2], ...(p[3] ?? {}) }));
  const po = Float32Array.from(posts);
  for (const g of Object.values(out)) for (const a of Object.values(g)) tr.push(a.buffer as ArrayBuffer); tr.push(grid.buffer, solids.buffer as ArrayBuffer, po.buffer as ArrayBuffer); for (const a of Object.values(trees)) tr.push(a.buffer as ArrayBuffer);
  post({ type: 'ground', key, ox, oz, n, res, grid, solids, posts: po, geo: out, trees, props }, tr);
}
/** Footprints whose plain building is replaced by a landmark still block the way. */
function blocked(r: Rec): BuildingDef[] { const [ox, oz] = r.o; return (r.b as any[]).filter((b) => (skip.has(b[0]) || skip.has(b[8])) && b[1] !== 'roof' && b[5] < 240).map((b) => ({ id: b[0], cls: 'generic' as BClass, name: '', blk: '', h: b[4] * S, minH: b[5] * S, levels: 1, seed: 0, ring: dec(b[7][0]).map((v, i) => v + (i % 2 ? oz : ox)), holes: [] })); }
const send = (type: string, key: string, g: Record<string, ArrayBufferView>, more = {}) => post({ type, key, geo: g, ...more }, [...new Set(Object.values(g).map((a) => a.buffer as ArrayBuffer))]);
self.onmessage = async (e: MessageEvent) => {
  const m = e.data;
  if (m.type === 'open') { // one of `n` workers; ports lead to the others (first worker) or are empty
    const { url, n, ports } = m as { url: string; n: number; ports: MessagePort[] };
    if (m.port) (m.port as MessagePort).onmessage = (p) => arrived(p.data.key, p.data.b);
    if (url) fetch(url).then((r) => { if (!r.ok || !r.body) throw new Error(`${url}: ${r.status}`); return readChunks(r.body, (keys) => post({ type: 'ready', keys }), (key, b) => { const w = owner(key, n); if (w) ports[w - 1].postMessage({ key, b }, [b.buffer]); else arrived(key, b); }); }).catch((err) => post({ type: 'error', message: String(err) }));
    return;
  }
  if (m.type === 'init') { tier = m.tier; skip = new Set(m.skip); bounds = m.bounds ?? null; return; }
  if (m.type === 'roads') { const a = m.data as Float32Array; for (let i = 0; i < a.length;) { const n = a[i + 7], p = a.slice(i + 8, i + 8 + n), id = roads.length; let len = 0; for (let k = 3; k < n; k += 3) len += Math.hypot(p[k] - p[k - 3], p[k + 2] - p[k - 1]);
      roads.push({ ma: a[i], mb: a[i + 1], w: a[i + 2], lf: a[i + 3], lb: a[i + 4], cls: a[i + 5], tone: a[i + 6], p, len }); const cells = new Set<string>(); for (let k = 0; k + 5 < n; k += 3) { const c = Math.max(1, Math.ceil(Math.hypot(p[k + 3] - p[k], p[k + 5] - p[k + 2]) / 90)); for (let q = 0; q <= c; q++) cells.add(Math.floor((p[k] + ((p[k + 3] - p[k]) * q) / c) / 200) + '_' + Math.floor((p[k + 2] + ((p[k + 5] - p[k + 2]) * q) / c) / 200)); }
      for (const c of cells) { const l = roadCell.get(c); if (l) l.push(id); else roadCell.set(c, [id]); } i += 8 + n; } gotRoads(); return; }
  try {
    await roadsReady; const r = await record(m.key);
    if (m.type === 'ground') build(m.key, r);
    else if (m.type === 'shell') { const d = buildings(m.key, r).filter((b) => !m.tall || b.h > m.tall); if (!d.length) post({ type: 'shell', key: m.key, geo: null, tall: m.tall }); else send('shell', m.key, buildShells(d, r.o[0], r.o[1], streets(r.o[0], r.o[1], 400)) as never, { ox: r.o[0], oz: r.o[1], tall: m.tall }); }
    else if (m.type === 'detail') { const x0 = r.o[0] + m.qx * 200, z0 = r.o[1] + m.qz * 200, all = buildings(m.key, r), mine = new Set(all.filter((b) => { let x = 0, z = 0; const n = b.ring.length / 2; for (let i = 0; i < n; i++) { x += b.ring[i * 2]; z += b.ring[i * 2 + 1]; } x /= n; z /= n; return x >= x0 && x < x0 + 200 && z >= z0 && z < z0 + 200; })); if (!mine.size) post({ type: 'detail', key: m.key, qx: m.qx, qz: m.qz, geo: null }); else send('detail', m.key, buildDetail(all, x0, z0, tier, streets(r.o[0], r.o[1], 400), (b) => mine.has(b)) as never, { ox: x0, oz: z0, qx: m.qx, qz: m.qz }); }
  } catch (err) { console.error('chunk worker', m.type, m.key, err); post({ type: m.type, key: m.key, qx: m.qx, qz: m.qz, geo: null, failed: true }); }
};

// The pavement as a place to walk: for every metre and a half of a pavement line, which of fourteen lanes across it are free of walls, trees, lamps and road.
// Worked out the first time somebody comes by and kept, so a walker only looks up a few bits instead of asking the world what is solid.
import type { PedLink } from '../../core/types';
import type { Game } from '../api';

export const CELL = 1.5, LANES = 14, LANE0 = -1, LANEW = 0.45;      // lane 0 is 0.75 m from the kerb, the last one 6.6 m
export const laneAt = (i: number) => LANE0 + i * LANEW;
export const laneOf = (lat: number) => Math.max(0, Math.min(LANES - 1, Math.round((lat - LANE0) / LANEW)));
const ALL = (1 << LANES) - 1, ROADWAY = 1 << 14, KNOWN = 1 << 15, NODE = 8, NC = 40;
/** A point of a pavement line. n points away from the road, t along the line; k is the piece of the line it is on. */
export interface At { x: number; z: number; tx: number; tz: number; nx: number; nz: number; k: number }
export interface End { s: number; link: PedLink; id: number; end: 0 | 1 }
export interface Pave {
  at(ring: number, s: number, k: number, out: At): At;
  /** Bits of the free lanes in the cell at s; 0 = not known yet or nothing free. */
  lanes(ring: number, s: number): number;
  /** Free lane nearest to the kerb at s, metres from the line. */
  kerbside(ring: number, s: number): number;
  /** The line crosses a side road or driveway here: walk on, do not stand. */
  mouth(ring: number, s: number): boolean;
  /** Outermost free lane if a wall comes right after it (a place to shelter or lean), else -1. */
  wall(ring: number, s: number): number;
  wrap(ring: number, s: number): number;
  /** Distance along the line of a point near piece k. Writes the new piece into out.k. */
  project(ring: number, x: number, z: number, k: number, out: At): number;
  nearest(x: number, z: number, max: number): { ring: number; s: number; d: number } | null;
  /** Crossings that start on this line. */
  ends: End[][];
  /** A strip between two carriageways: somewhere to pause, not to stroll. */
  thin(ring: number): boolean;
  /** Line points every 8 m within r of x, z. */
  nodes(x: number, z: number, r: number, fn: (i: number) => void): void;
  nodeRing: Uint16Array; nodeS: Float32Array; nodeX: Float32Array; nodeZ: Float32Array; nodeHot: Float32Array;
}

export function createPave(g: Game): Pave {
  const W = g.world, rings = W.rings, cum: Float32Array[] = [], side = new Int8Array(rings.length), slim = new Uint8Array(rings.length), bits: Uint16Array[] = [], walls: Int8Array[] = [], out = { x: 0, z: 0, nx: 0, nz: 0, hit: null as string | null };
  // ---- a node every 8 m, in a grid
  let total = 0; for (const r of rings) total += Math.floor(r.len / NODE) + 1;
  const nodeRing = new Uint16Array(total), nodeS = new Float32Array(total), nodeX = new Float32Array(total), nodeZ = new Float32Array(total), nodeHot = new Float32Array(total).fill(1), cells = new Map<number, number[]>(), ck = (i: number, j: number) => (i + 500) * 1000 + j + 500; let n = 0;
  rings.forEach((r, i) => {
    const p = r.pts, m = p.length / 2, c = new Float32Array(m); let next = 0; for (let k = 1; k < m; k++) {
      const dx = p[k * 2] - p[k * 2 - 2], dz = p[k * 2 + 1] - p[k * 2 - 1], L = Math.hypot(dx, dz); c[k] = c[k - 1] + L;
      while (next <= c[k] && n < total) { const u = L ? (next - c[k - 1]) / L : 0; nodeRing[n] = i; nodeS[n] = next; const x = nodeX[n] = p[k * 2 - 2] + dx * u, z = nodeZ[n] = p[k * 2 - 1] + dz * u, key = ck(Math.floor(x / NC), Math.floor(z / NC)), l = cells.get(key); if (l) l.push(n); else cells.set(key, [n]); n++; next += NODE; }
    }
    cum.push(c);
    if (r.closed) { let a = 0; for (let k = 0; k < m - 1; k++) a += p[k * 2] * p[k * 2 + 3] - p[k * 2 + 2] * p[k * 2 + 1]; if (Math.abs(a) / r.len < 9) slim[i] = 1; } // twice the area over the length = how wide the island is
  });
  const near = (x: number, z: number, r: number, fn: (i: number) => void) => { for (let i = Math.floor((x - r) / NC); i <= Math.floor((x + r) / NC); i++) for (let j = Math.floor((z - r) / NC); j <= Math.floor((z + r) / NC); j++) { const l = cells.get(ck(i, j)); if (l) for (const q of l) if ((nodeX[q] - x) ** 2 + (nodeZ[q] - z) ** 2 < r * r) fn(q); } };
  for (const p of W.places) { const [r, w] = p.kind === 'mrt' ? [38, 1.5] : p.kind === 'landmark' ? [90, 0.8] : [50, 2]; near(p.x, p.z, r, (i) => { nodeHot[i] += w * (1 - Math.hypot(nodeX[i] - p.x, nodeZ[i] - p.z) / r); }); }
  for (const s of W.stops) near(s.x, s.z, 22, (i) => { nodeHot[i] += 0.6; });
  for (const l of W.links) if (l.kind < 2) { near(l.ax, l.az, 24, (i) => { nodeHot[i] += 0.9; }); near(l.bx, l.bz, 24, (i) => { nodeHot[i] += 0.9; }); }
  const ends: End[][] = rings.map(() => []); W.links.forEach((l, id) => { if (l.ringA >= 0) ends[l.ringA].push({ s: l.sA, link: l, id, end: 0 }); if (l.ringB >= 0) ends[l.ringB].push({ s: l.sB, link: l, id, end: 1 }); });

  const wrap = (r: number, s: number) => { const L = rings[r].len; return rings[r].closed ? ((s % L) + L) % L : s < 0 ? 0 : s > L ? L : s; };
  const raw = (r: number, s: number, k: number, o: At): At => {
    const c = cum[r], p = rings[r].pts, last = c.length - 2; if (k < 0 || k > last) k = 0;
    if (Math.abs(c[k] - s) > 30) { let lo = 0, hi = c.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; } k = lo; }
    while (k < last && s > c[k + 1]) k++; while (k > 0 && s < c[k]) k--;
    const L = c[k + 1] - c[k] || 1, u = (s - c[k]) / L, dx = p[k * 2 + 2] - p[k * 2], dz = p[k * 2 + 3] - p[k * 2 + 1]; o.x = p[k * 2] + dx * u; o.z = p[k * 2 + 1] + dz * u; o.tx = dx / L; o.tz = dz / L; o.k = k; return o;
  };
  const T: At = { x: 0, z: 0, tx: 0, tz: 0, nx: 0, nz: 0, k: 0 };
  /** Which side of the line the road is on: ask at a few places, the majority wins. */
  const findSide = (r: number, s: number) => { let v = 0; const L = rings[r].len; for (let i = -6; i <= 6; i++) { const q = s + i * 9; if (q < 0 || q > L) continue; raw(r, q, 0, T); const a = W.surface(T.x + T.tz * 2.4, T.z - T.tx * 2.4, 0.15) === 'road', b = W.surface(T.x - T.tz * 2.4, T.z + T.tx * 2.4, 0.15) === 'road'; v += (b ? 1 : 0) - (a ? 1 : 0); } side[r] = v >= 0 ? 1 : -1; };
  const at = (r: number, s: number, k: number, o: At): At => { s = wrap(r, s); if (!side[r]) findSide(r, s); raw(r, s, k, o); o.nx = o.tz * side[r]; o.nz = -o.tx * side[r]; return o; };

  // people waiting for a bus stand between shelter and kerb: walkers go round the back where there is room
  const halts: { s: number; x: number; z: number }[][] = [];
  for (const st of W.stops) { const q = nearest(st.x, st.z, 14); if (q) (halts[q.ring] ??= []).push({ s: q.s, x: st.x, z: st.z }); }

  const wet = (x: number, z: number) => W.surface(x, z, 0.15) === 'water';
  function lookAt(r: number, i: number): number {
    const s = Math.min(rings[r].len, (i + 0.5) * CELL), o = at(r, s, 0, C), y = 0.15, mid = laneOf(0), here = W.surface(o.x, o.z, y); if (here === 'grass' || here === 'water') return 0; // the ground is not loaded yet, or there is none
    // tarmac under the line: either the mouth of a side road, or a service lane beside the main one with the real pavement behind it
    const kerb = (q: number) => { at(r, q, 0, D); for (let j = 3; j < LANES; j++) { const l = laneAt(j), f = W.surface(D.x + D.nx * l, D.z + D.nz * l, y); if (f === 'walk' || f === 'plaza') return j; } return -9; };
    let from = 0, road = here === 'road'; if (road) { const k = kerb(s); if (k > 0 && Math.abs(kerb(s - 5) - k) < 2 && Math.abs(kerb(s + 5) - k) < 2) { from = k; road = false; } }
    let m = 0, wall = -1;
    for (const dir of [1, -1]) for (let j = dir > 0 ? mid : mid - 1, px = o.x, pz = o.z; j >= 0 && j < LANES; j += dir) {
      const l = laneAt(j), x = o.x + o.nx * l, z = o.z + o.nz * l, f = W.surface(x, z, y); if (!W.clear(px, pz, x, z)) { if (dir > 0) wall = j - 1; break; }
      if (f === 'water') break; const ok = (j >= from && (f === 'walk' || f === 'plaza')) || (road && f === 'road' && j >= 2 && j <= 7);
      if (W.pushOut(x, z, y, 0.3, out as never)) { if (out.hit === 'building') { if (dir > 0) wall = j - 1; break; } } else if (ok && !(wet(x + o.nx * 0.4, z + o.nz * 0.4) || wet(x - o.nx * 0.4, z - o.nz * 0.4) || wet(x + o.tx * 0.75, z + o.tz * 0.75) || wet(x - o.tx * 0.75, z - o.tz * 0.75))) m |= 1 << j;
      px = x; pz = z;
    }
    for (const h of halts[r] ?? []) if (Math.abs(h.s - s) < 6.5) { let back = 0; const lat = (h.x - o.x) * o.nx + (h.z - o.z) * o.nz; for (let j = laneOf(lat + 1.6); j < LANES; j++) back |= m & (1 << j); if (back) m = back; }
    walls[r][i] = wall >= 0 && m & (1 << wall) ? wall : -1; return m | KNOWN | (road ? ROADWAY : 0);
  }
  const D: At = { x: 0, z: 0, tx: 0, tz: 0, nx: 0, nz: 0, k: 0 }, C: At = { x: 0, z: 0, tx: 0, tz: 0, nx: 0, nz: 0, k: 0 };
  const cell = (r: number, s: number): number => { let b = bits[r]; if (!b) { const k = Math.ceil(rings[r].len / CELL) + 1; b = bits[r] = new Uint16Array(k); walls[r] = new Int8Array(k).fill(-1); } const i = Math.floor(wrap(r, s) / CELL); return b[i] || (b[i] = lookAt(r, i)); };

  function project(r: number, x: number, z: number, k: number, o: At): number {
    const c = cum[r], p = rings[r].pts, last = c.length - 2, loop = rings[r].closed; let moved = 0, t = 0, L = 1; if (k < 0 || k > last) k = 0;
    for (let q = 0; q < 6; q++) {
      const dx = p[k * 2 + 2] - p[k * 2], dz = p[k * 2 + 3] - p[k * 2 + 1]; L = c[k + 1] - c[k] || 1e-3; t = ((x - p[k * 2]) * dx + (z - p[k * 2 + 1]) * dz) / L;
      if (t > L && moved >= 0 && (k < last || loop)) { k = k < last ? k + 1 : 0; moved = 1; continue; } if (t < 0 && moved <= 0 && (k > 0 || loop)) { k = k > 0 ? k - 1 : last; moved = -1; continue; } break;
    }
    o.k = k; return c[k] + (t < 0 ? 0 : t > L ? L : t);
  }
  function nearest(x: number, z: number, max: number) {
    let bi = -1, bd = (max + NODE) ** 2; near(x, z, max + NODE, (i) => { const d = (nodeX[i] - x) ** 2 + (nodeZ[i] - z) ** 2; if (d < bd) { bd = d; bi = i; } }); if (bi < 0) return null;
    const r = nodeRing[bi], L = rings[r].len; let s = nodeS[bi], d = Math.sqrt(bd); for (let q = -NODE; q <= NODE; q += 0.5) { const u = nodeS[bi] + q; if (u < 0 || u > L) continue; raw(r, u, 0, T); const e = Math.hypot(T.x - x, T.z - z); if (e < d) { d = e; s = u; } } return d <= max ? { ring: r, s, d } : null;
  }
  return {
    at, project, nearest, wrap, ends, nodes: near, nodeRing, nodeS, nodeX, nodeZ, nodeHot, thin: (r) => slim[r] === 1,
    lanes: (r, s) => cell(r, s) & ALL, kerbside: (r, s) => { const m = cell(r, s) & ALL; for (let j = 2; j < LANES; j++) if (m & (1 << j)) return laneAt(j); return 0; }, mouth: (r, s) => (cell(r, s) & ROADWAY) !== 0, wall: (r, s) => { cell(r, s); return walls[r][Math.floor(wrap(r, s) / CELL)]; },
  };
}

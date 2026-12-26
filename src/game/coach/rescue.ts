// Puts the bus back on the road when nothing else helps: kerb lane, facing the right way, away from junctions, on the route if there is one.
import type { Game } from '../api';
import type { RoadEdge } from '../../core/types';

export function rescue(g: Game): boolean {
  const b = g.bus, w = g.world, q = { x: 0, y: 0, z: 0, heading: 0 }, out = { x: 0, z: 0, nx: 0, nz: 0, hit: null as never }; let edge: RoadEdge | null = null, s = 0, dir: 1 | -1 = 1;
  const r = g.shift.route;
  if (r) { // the piece of the route right behind us, so that no stop is skipped and none has to be done twice
    let bd = 70; r.pathEdges.forEach((id, k) => { const e = w.edges[id], n = e.pts.length / 3; for (let i = 0; i < n - 1; i++) { const x0 = e.pts[i * 3], z0 = e.pts[i * 3 + 2], dx = e.pts[i * 3 + 3] - x0, dz = e.pts[i * 3 + 5] - z0, L = Math.hypot(dx, dz) || 1, t = Math.min(1, Math.max(0, ((b.x - x0) * dx + (b.z - z0) * dz) / L / L)), d = Math.hypot(b.x - x0 - dx * t, b.z - z0 - dz * t); if (d < bd) { bd = d; edge = e; s = e.cum[i] + L * t; dir = r.pathDirs[k] as 1 | -1; } } });
  }
  const B = w.bounds, sh = Math.sin(b.heading), ch = Math.cos(b.heading), inside = (x: number, z: number, m: number) => x > B.minX + m && x < B.maxX - m && z > B.minZ + m && z < B.maxZ - m;
  const fits = () => { const half = b.spec.length / 2; for (const k of [-half + 1.2, 0, half - 1.2]) { const x = q.x + Math.sin(q.heading) * k, z = q.z + Math.cos(q.heading) * k; if (!inside(x, z, 5) || w.pushOut(x, z, q.y, 1.2, out)) return false; } return true; };
  const put = () => { g.traffic.clear(q.x, q.z, 14); g.peds.clear(q.x, q.z, 7); b.place(q.x, q.z, q.heading, q.y); b.stuck = 0; b.indicator = 0; return true; };
  if (!edge && b.rim < 30) { // at the end of the map: the nearest lane that leads back into town. Where the road is one way out, that can be a street or two away
    const l: { e: RoadEdge; m: number; d: 1 | -1; k: number }[] = [], ix = b.x - B.minX < 40 ? 1 : B.maxX - b.x < 40 ? -1 : 0, iz = b.z - B.minZ < 40 ? 1 : B.maxZ - b.z < 40 ? -1 : 0;
    for (const e of w.edges) { if (e.cls === 7 || e.cls === 0 || e.len < b.spec.length + 6 || Math.hypot(e.pts[0] - b.x, e.pts[2] - b.z) > 420 + e.len) continue; for (const d of [1, -1] as const) { if (!(d === 1 ? e.lanesF : e.lanesB)) continue; for (let m = 9; m < e.len - 9; m += 6) { w.lanePoint(e, m, 0, d, q); const k = Math.hypot(q.x - b.x, q.z - b.z), x = Math.sin(q.heading), z = Math.cos(q.heading); if (k > 420 || q.y > Math.max(3, b.y + 3) || !inside(q.x, q.z, 14) || (ix || iz ? x * ix + z * iz < 0.35 : x * sh + z * ch > -0.4)) continue; l.push({ e, m, d, k }); } } }
    l.sort((a, c) => a.k - c.k); for (const c of l) { w.lanePoint(c.e, c.m, 0, c.d, q); if (fits()) return put(); }
  }
  if (!edge) { const n = w.nearestEdge(b.x, b.z, 60, undefined, b.y) ?? w.nearestEdge(b.x, b.z, 60) ?? w.nearestEdge(b.x, b.z, 400) ?? w.nearestEdge(b.x, b.z, 3000); if (n) { edge = n.edge; s = n.s; dir = edge.lanesB > 0 && Math.cos(n.heading - b.heading) < 0 ? -1 : 1; }
    else { // far out at sea: the nearest bus stop
      let bd = Infinity; for (const t of w.stops) { const d = Math.hypot(t.x - b.x, t.z - b.z); if (d < bd && w.edges[t.edge]) { bd = d; edge = w.edges[t.edge]; s = t.s; dir = t.dir; } } if (!edge) return false; } }
  const e = edge as RoadEdge, lo = Math.min(e.len / 2, e.ma + 7), hi = Math.max(e.len / 2, e.len - e.mb - 8); s = Math.min(hi, Math.max(lo, s));
  // a stretch where the whole bus fits, looking further and further away from the spot
  let ok = false; for (let d = 0; d <= e.len && !ok; d += 4) for (const m of [s - d * dir, s + d * dir]) { if (m < lo - 0.1 || m > hi + 0.1) continue; w.lanePoint(e, m, 0, dir, q); if (fits()) { ok = true; break; } }
  if (!ok) w.lanePoint(e, s, 0, dir, q);
  return put();
}

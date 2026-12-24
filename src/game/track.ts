// A route as a line you can measure along: where am I on it, how far off, where are its lights, stops and corners.
import type { RouteDef, World } from '../core/types';
export interface Light { s: number; node: number; heading: number }
export interface Track {
  route: RouteDef; length: number; cum: Float32Array;
  /** Nearest point of the line. Pass the last `along` as hint: the search stays near it, so loops and there-and-back roads do not confuse it. */
  project(x: number, z: number, hint?: number): { along: number; off: number /* + = left of the line */ };
  at(s: number, out: { x: number; y: number; z: number; heading: number }): void;
  /** Tightest curve in [s0, s1], 1/metres. */
  bend(s0: number, s1: number): number;
  lights: Light[];
}
export function createTrack(world: World, route: RouteDef): Track {
  const p = route.path, n = p.length / 3, cum = new Float32Array(n); for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 2] - p[i * 3 - 1]);
  const idx = (s: number) => { let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; } return lo; };
  const curve = new Float32Array(n); for (let i = 3; i < n - 3; i++) { const h0 = Math.atan2(p[i * 3] - p[i * 3 - 9], p[i * 3 + 2] - p[i * 3 - 7]), h1 = Math.atan2(p[i * 3 + 9] - p[i * 3], p[i * 3 + 11] - p[i * 3 + 2]); curve[i] = Math.abs(Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0))) / Math.max(1, (cum[i + 3] - cum[i - 3]) / 2); }
  const t: Track = {
    route, length: cum[n - 1], cum, lights: [],
    project(x, z, hint) {
      const a = hint === undefined ? 0 : idx(Math.max(0, hint - 60)), b = hint === undefined ? n - 1 : Math.min(n - 1, idx(Math.min(cum[n - 1], hint + 90)) + 1); let bd = 1e12, along = 0, off = 0;
      for (let i = a; i < b; i++) { const x0 = p[i * 3], z0 = p[i * 3 + 2], dx = p[i * 3 + 3] - x0, dz = p[i * 3 + 5] - z0, L2 = dx * dx + dz * dz || 1e-6, u = Math.min(1, Math.max(0, ((x - x0) * dx + (z - z0) * dz) / L2)), ex = x - x0 - dx * u, ez = z - z0 - dz * u, d = ex * ex + ez * ez; if (d < bd) { bd = d; along = cum[i] + Math.sqrt(L2) * u; off = (ex * dz - ez * dx) / Math.sqrt(L2); if (Math.abs(off) < 1e-6) off = Math.sqrt(d); else off = Math.sign(off) * Math.sqrt(d); } }
      return { along, off };
    },
    at(s, o) { s = Math.min(cum[n - 1], Math.max(0, s)); const i = idx(s), L = cum[i + 1] - cum[i] || 1, u = (s - cum[i]) / L, k = i * 3; o.x = p[k] + (p[k + 3] - p[k]) * u; o.y = p[k + 1] + (p[k + 4] - p[k + 1]) * u; o.z = p[k + 2] + (p[k + 5] - p[k + 2]) * u; o.heading = Math.atan2(p[k + 3] - p[k], p[k + 5] - p[k + 2]); },
    bend(s0, s1) { let m = 0; for (let i = idx(Math.max(0, s0)), e = idx(Math.min(cum[n - 1], s1)) + 1; i <= e && i < n; i++) m = Math.max(m, curve[i]); return m; },
  };
  const q = { x: 0, y: 0, z: 0, heading: 0 }; let hint = 0;
  route.pathEdges.forEach((id, k) => { const e = world.edges[id], d = route.pathDirs[k] as 1 | -1, back = d === 1 ? e.sb : e.sa, h = hint + e.len * 0.5; hint += e.len; world.lanePoint(e, d === 1 ? e.len - Math.max(0, back) : Math.max(0, back), 0, d, q); const r = t.project(q.x, q.z, h); if (Math.abs(r.off) < 14) hint = r.along + Math.max(0, back); if (back < 0) return; if (Math.abs(r.off) < 14 && r.along > 5) t.lights.push({ s: r.along, node: d === 1 ? e.b : e.a, heading: q.heading }); });
  t.lights.sort((a, b) => a.s - b.s); t.lights = t.lights.filter((l, i, a) => !i || l.s - a[i - 1].s > 3);
  return t;
}

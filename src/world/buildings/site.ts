// Looks at a chunk's footprints together: which walls are shared, which face a street, how storeys divide the height.
import type { BClass, BuildingDef } from '../../core/types';
import { type Box, type P2, box, clean, hash, inside } from './geom';

export interface Edge {
  ax: number; az: number; bx: number; bz: number; len: number;
  tx: number; tz: number; nx: number; nz: number;    // along (left to right seen from outside) and outward
  most: number;                                      // the same at its worst point: 0 = nothing leans on this wall anywhere
  cover: number;                                     // height up to which a neighbour hides this wall, 0 = open
  street: number;                                    // metres to the street it faces, Infinity = none
}
export interface Site {
  d: BuildingDef; cls: BClass; ring: P2[]; holes: P2[][]; edges: Edge[]; box: Box; area: number;
  y0: number; h: number; levels: number; gh: number; sh: number;   // floor of the building, top, storeys, ground storey height, upper storey height
  hut: boolean;                                      // kiosk, substation or guard post: one low storey, a few steps across
  front: number;                                     // index of the main street wall
  r: (k: number) => number;                          // this building's dice, by purpose
  hood: (k: number) => number;                       // dice shared by the ~70 m around it, so terraces match
}
/** [ground storey, upper storey, top band] in metres */
const SIZE: Record<BClass, [number, number, number]> = {
  hdb: [3.4, 2.8, 0.5], shophouse: [3.75, 3.5, 0], condo: [4.2, 3.1, 0.8], office: [5.4, 3.9, 1.2], mall: [5.4, 5.2, 1], hotel: [5.2, 3.3, 1], civic: [4.6, 4.3, 1], house: [3.2, 3.1, 0.3],
  industrial: [5, 4.4, 0.9], school: [3.6, 3.5, 0.6], temple: [4.6, 3.8, 0.4], mosque: [4.6, 3.8, 0.6], church: [4.4, 4, 0.3], station: [4.6, 4.2, 0.8], roof: [3, 3, 0], generic: [4, 3.4, 0.7],
};

/** The map leaves many blocks untyped. Around Marina Bay and Raffles Place those are malls and offices, not walk-ups over a row of shops. */
const typed = (d: BuildingDef, x: number, z: number, area: number): BClass => (d.cls === 'generic' && area > 150 && d.h > 8 && x > -330 && x < 1500 && z > 700 && z < 1950 ? (x > 700 ? 'mall' : 'office') : d.cls);

/** `roads` = x0,z0,x1,z1 per stretch of street, world metres (leave out service lanes: they run behind the shops). Without it the wider gap wins.
 *  `only` picks the buildings to work out; the rest still count as neighbours. */
export function survey(defs: BuildingDef[], ox: number, oz: number, roads?: Float32Array, only?: (d: BuildingDef) => boolean): Site[] {
  const S: Site[] = [], bb: number[][] = [], grid = new Map<number, number[]>(), cell = (v: number) => Math.floor(v / 16);
  for (const d of defs) {
    const ring = clean(d.ring, ox, oz, 1, d.cls === 'shophouse' ? 0.09 : 0.2); if (ring.length < 3) continue;
    const b = box(ring), a = b.fill * b.hl * b.hs * 4; if (!(a > 3)) continue; const cls = typed(d, b.cx + ox, b.cz + oz, a);
    const y0 = d.minH > 0.8 ? d.minH : 0, [gh0, sh0, top] = SIZE[cls] ?? SIZE.generic, h = Math.max(d.h || 0, y0 + (d.cls === 'roof' ? 0.35 : 2.6)), H = h - y0 - top;
    let levels = Math.max(1, Math.round(d.levels || H / sh0)), gh = y0 ? Math.min(sh0, H) : Math.min(gh0, H);
    if (levels === 1 && H > gh0 * 1.6) levels = 2;
    let sh = levels > 1 ? (H - gh) / (levels - 1) : sh0;
    if (levels > 1 && !(sh > sh0 * 0.8 && sh < sh0 * 1.4)) { levels = Math.max(1, Math.round((H - gh) / sh0) + 1); sh = levels > 1 ? (H - gh) / (levels - 1) : sh0; }
    if (levels === 1) gh = H;
    else if (cls === 'office' && !y0) { gh = Math.min(sh * 1.35, H * 0.5); sh = (H - gh) / (levels - 1); }
    const seed = d.seed | 0, hx = Math.floor((b.cx + ox) / 70), hz = Math.floor((b.cz + oz) / 70);
    const edges = ring.map((p, i): Edge => { const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / l, tz = (q[1] - p[1]) / l; return { ax: p[0], az: p[1], bx: q[0], bz: q[1], len: l, tx, tz, nx: -tz, nz: tx, cover: 0, most: 0, street: Infinity }; });
    S.push({ d, cls, ring, holes: d.holes.map((q) => clean(q, ox, oz, -1)).filter((q) => q.length > 2), edges, box: b, area: a, y0, h, levels, gh, sh, hut: cls === 'generic' && levels === 1 && !y0 && h < 5 && a < 90, front: 0, r: (k) => hash(seed, k), hood: (k) => hash(hx, hz, k) });
    const xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]), q = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; bb.push(q);
    if (!y0 && d.cls !== 'roof') for (let i = cell(q[0]); i <= cell(q[2]); i++) for (let j = cell(q[1]); j <= cell(q[3]); j++) { const k = i * 4096 + j, g = grid.get(k); if (g) g.push(S.length - 1); else grid.set(k, [S.length - 1]); }
  }
  /** the tallest building standing on x,z that reaches the ground; not `me` */
  const over = (x: number, z: number, me: number) => { let h = 0; const g = grid.get(cell(x) * 4096 + cell(z)); if (g) for (const i of g) { const q = bb[i]; if (i !== me && x > q[0] && x < q[2] && z > q[1] && z < q[3] && S[i].h > h && inside(x, z, S[i].ring)) h = S[i].h; } return h; };
  S.forEach((s, me) => {
    if (only && !only(s.d)) return; let best = Infinity; const open: number[] = [];
    s.edges.forEach((e, k) => {
      let c = Infinity, m = 0;
      for (const f of e.len < 2 ? [0.5] : [0.08, 0.5, 0.92]) { const o = over(e.ax + e.tx * e.len * f + e.nx * 0.35, e.az + e.tz * e.len * f + e.nz * 0.35, me); c = Math.min(c, o); m = Math.max(m, o); }
      e.cover = c; e.most = m; if (c >= s.h - 1.5 || e.len < 1.2) return;
      const mx = (e.ax + e.bx) / 2, mz = (e.az + e.bz) / 2; let gap = 0; for (const t of [1.2, 2.2, 3.5, 5, 7.5, 10, 13, 17, 22]) { if (over(mx + e.nx * t, mz + e.nz * t, me)) break; gap = t; }
      const free = (x: number, z: number) => { const n = Math.ceil(Math.hypot(x - mx, z - mz) / 3); for (let i = 1; i < n; i++) if (over(mx + ((x - mx) * i) / n + e.nx * 0.4, mz + ((z - mz) * i) / n + e.nz * 0.4, me)) return false; return true; };
      if (gap < 2.2 && s.cls === 'shophouse') return; // a slit between two party walls is no frontage
      open[k] = gap;
      if (roads?.length) {
        const near: number[][] = [];
        for (let i = 0; i + 3 < roads.length; i += 4) {
          const x0 = roads[i] - ox, z0 = roads[i + 1] - oz, dx = roads[i + 2] - ox - x0, dz = roads[i + 3] - oz - z0, t = Math.min(1, Math.max(0, ((mx - x0) * dx + (mz - z0) * dz) / (dx * dx + dz * dz || 1)));
          const vx = x0 + dx * t - mx, vz = z0 + dz * t - mz, v = Math.hypot(vx, vz), f = (vx * e.nx + vz * e.nz) / (v || 1);
          if (v < 48 && f > 0.55) near.push([v / f, x0 + dx * t, z0 + dz * t]);
        }
        near.sort((p, q) => p[0] - q[0]);
        for (const q of near.slice(0, 3)) if (free(q[1], q[2])) { e.street = q[0]; break; }
      } else if (gap >= 7.5) e.street = 45 - gap;
      const score = e.street - Math.min(e.len, 12) * 0.25; if (score < best) { best = score; s.front = k; }
    });
    if (best === Infinity) s.edges.forEach((e, k) => { const v = (e.cover ? 1000 : 0) - (open[k] ?? -100) * 3 - (s.cls === 'shophouse' ? -e.len : e.len); if (v < best) { best = v; s.front = k; } });
  });
  return only ? S.filter((s) => only(s.d)) : S;
}

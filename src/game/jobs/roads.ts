// Where can a bus go from here, and how far is it by road? One search over the streets, outwards from the bus; the jobs choose their places from what it finds.
import type { BusStop, Place, RouteDef } from '../../core/types';
import { wrap } from '../../core/shared';
import { createTrack, type Track } from '../track';
import type { Game } from '../api';

/** A bus stop that suits a job. d = metres by road from where the search began. view = the famous place or hawker centre beside it. */
export interface Stand { stop: BusStop; d: number; view: Place | null }
/** A famous place, and the point of the road from which people see it. near = metres between the two. */
export interface Sight { place: Place; x: number; y: number; z: number; way: number; along: number; near: number; d: number }
/** A place on the road network: way = edge * 2 + (1 against the drawing direction), along = metres from its start. */
export interface At { way: number; along: number }

const q = { x: 0, y: 0, z: 0, heading: 0 }, r = { x: 0, y: 0, z: 0, heading: 0 };
export type Roads = ReturnType<typeof createRoads>;
export function createRoads(g: Game) {
  const W = g.world, E = W.edges, N = E.length * 2, dirOf = (w: number): 1 | -1 => (w & 1 ? -1 : 1), wayOf = (edge: number, dir: 1 | -1) => edge * 2 + (dir === 1 ? 0 : 1);
  // Which way leads into which: once, behind the loading screen. No motorways and car parks, no U-turns, no corner a bus cannot take, and nothing that ends in a dead end.
  const into = new Float32Array(N), away = new Float32Array(N), next: number[][] = [], live = new Uint8Array(N), back = new Uint8Array(N);
  const heading = (e: (typeof E)[number], d: number, dir: 1 | -1) => { W.lanePoint(e, Math.min(e.len, Math.max(0, d - 3 * dir)), 0, dir, q); const x = q.x, z = q.z; W.lanePoint(e, Math.min(e.len, Math.max(0, d + 3 * dir)), 0, dir, q); return Math.hypot(q.x - x, q.z - z) > 0.4 ? Math.atan2(q.x - x, q.z - z) : q.heading; };
  /** A bus cannot go closer than 30 m to the end of the map, so no way leads there; but whoever is there finds the way back. */
  const B = W.bounds, EDGE = 36, outside = (e: (typeof E)[number]) => { for (let i = 0; i < e.pts.length; i += 3) if (e.pts[i] < B.minX + EDGE || e.pts[i] > B.maxX - EDGE || e.pts[i + 2] < B.minZ + EDGE || e.pts[i + 2] > B.maxZ - EDGE) return true; return false; };
  for (const e of E) for (const dir of [1, -1] as const) { const w = wayOf(e.id, dir); if (!(dir === 1 ? e.lanesF : e.lanesB) || e.cls === 0 || e.cls === 7 || e.a === e.b || !e.len) continue; if (outside(e)) back[w] = 1; else live[w] = 1; into[w] = heading(e, dir === 1 ? 4 : e.len - 4, dir); away[w] = heading(e, dir === 1 ? e.len - 4 : 4, dir); }
  for (let w = 0; w < N; w++) { const o: number[] = []; next.push(o); if (!live[w] && !back[w]) continue; const e = E[w >> 1], n = w & 1 ? e.a : e.b; for (const id of W.nodes[n].edges) { if (id === e.id) continue; const k = wayOf(id, E[id].a === n ? 1 : -1); if ((live[k] || (back[w] && back[k])) && Math.abs(wrap(into[k] - away[w])) < 2.1) o.push(k); } }
  for (let gone = true; gone; ) { gone = false; for (let w = 0; w < N; w++) if (live[w] && !next[w].some((k) => live[k])) { live[w] = 0; gone = true; } }

  // Famous places and hawker centres: the stop beside them, and the road they are seen from
  const famous = W.places.filter((p) => p.kind === 'landmark' || p.kind === 'hawker'), beside = new Map<BusStop, Place>(), sights: Sight[] = [];
  for (const p of famous) {
    let best: BusStop | null = null, bd = 170; for (const s of W.stops) { const d = Math.hypot(s.x - p.x, s.z - p.z); if (d < bd && !beside.has(s)) { bd = d; best = s; } } if (best) beside.set(best, p);
    const near: [number, number][] = []; for (const e of E) { const k = Math.floor(e.pts.length / 6) * 3, d = Math.hypot(e.pts[k] - p.x, e.pts[k + 2] - p.z); if (d < 130 + e.len / 2 && e.cls < 6 && (live[e.id * 2] || live[e.id * 2 + 1])) near.push([e.id, d]); }
    for (const [id] of near) for (const dir of [1, -1] as const) { const w = wayOf(id, dir); if (!live[w]) continue; const e = E[id]; let b = 130, at = -1; for (let s = 0; s <= e.len; s += 8) { W.lanePoint(e, dir === 1 ? s : e.len - s, 0, dir, q); const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < b && q.y < 3) { b = d; at = s; r.x = q.x; r.y = q.y; r.z = q.z; } } if (at >= 0) sights.push({ place: p, x: r.x, y: r.y, z: r.z, way: w, along: at, near: b, d: 0 }); }
  }
  const fits = W.stops.filter((s) => { const e = E[s.edge]; return live[wayOf(s.edge, s.dir)] && !e.bridge && e.cls > 0 && e.cls < 6 && Math.abs(s.y) < 0.6; });

  // The search: metres to the start of every way in reach, and from which way it was entered
  const dist = new Float32Array(N), cost = new Float32Array(N), from = new Int32Array(N), seen = new Int32Array(N), scrapes = new Uint8Array(N) /* corners on the way that a bus hardly gets round */, alley = new Uint8Array(N) /* still in the narrow streets where the search began: the corner out of them has to be taken anyway */; let run = 0, start: At = { way: 0, along: 0 }; const heap: number[] = [];
  const push = (w: number) => { let i = heap.push(w) - 1; while (i > 0) { const p = (i - 1) >> 1; if (cost[heap[p]] <= cost[heap[i]]) break; const t = heap[p]; heap[p] = heap[i]; heap[i] = t; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && cost[heap[k + 1]] < cost[heap[k]]) k++; if (cost[heap[i]] <= cost[heap[k]]) break; const t = heap[k]; heap[k] = heap[i]; heap[i] = t; i = k; } } return top; };
  const straight = (a: At) => a.way === start.way && a.along > start.along, metres = (a: At) => (straight(a) ? a.along - start.along : seen[a.way] === run ? dist[a.way] + a.along : -1);
  const at = (s: BusStop): At => ({ way: wayOf(s.edge, s.dir), along: s.dir === 1 ? s.s : E[s.edge].len - s.s });

  return {
    /** The way the bus is on, or the street beside the grass it stands on; null: middle of a park, out at sea. */
    here(): At | null { const b = g.bus; let n = W.nearestEdge(b.x, b.z, 16, b.heading, b.y); const beside = !n; n ??= W.nearestEdge(b.x, b.z, 60, undefined, b.y); if (!n) return null; let dir: 1 | -1 = Math.cos(n.heading - b.heading) >= 0 ? 1 : -1; if (beside) { if (!(dir === 1 ? n.edge.lanesF : n.edge.lanesB)) dir = -dir as 1 | -1; if (!live[wayOf(n.edge.id, dir)]) return null; } if (!live[wayOf(n.edge.id, dir)] && !back[wayOf(n.edge.id, dir)] && live[wayOf(n.edge.id, -dir as 1 | -1)]) dir = -dir as 1 | -1; /* into a dead end: whatever comes next begins with turning round */ const way = wayOf(n.edge.id, dir); return (dir === 1 ? n.edge.lanesF : n.edge.lanesB) ? { way, along: dir === 1 ? n.s : n.edge.len - n.s } : null; },
    at,
    /** Places on the road network beside a point, both directions of its street. */
    beside(x: number, z: number): At[] { const n = W.nearestEdge(x, z, 30, undefined, 0); return n ? ([1, -1] as const).filter((d) => live[wayOf(n.edge.id, d)]).map((d) => ({ way: wayOf(n.edge.id, d), along: d === 1 ? n.s : n.edge.len - n.s })) : []; },
    /** Metres by road from the start of the last search, -1 = not found. */ metres,
    /** Look at every street within so many metres of a. Small streets count longer: a bus takes the big one if it can. */
    search(a: At, max: number) {
      run++; start = a; heap.length = 0; const go = (w: number, d: number, c: number, f: number, tight: boolean) => { if (seen[w] === run && cost[w] <= c) return; seen[w] = run; dist[w] = d; cost[w] = c; from[w] = f; scrapes[w] = (f === a.way ? 0 : scrapes[f]) + (tight && !alley[f] ? 1 : 0); alley[w] = alley[f] && E[w >> 1].width < 6 ? 1 : 0; push(w); }; alley[a.way] = E[a.way >> 1].width < 6 ? 1 : 0;
      const leave = (w: number, d: number, c: number) => { if (d > max) return; for (const k of next[w]) if (live[k] || back[k]) { const t = Math.abs(wrap(into[k] - away[w])), cls = E[k >> 1].cls, tight = t > 0.8 && Math.min(E[k >> 1].width, E[w >> 1].width) < 6; go(k, d, c + (t > 0.6 ? 15 : 0) + (tight ? 160 : 0) /* a bus scrapes the wall there: only when there is no other way */ + E[k >> 1].len * (cls === 5 ? 0.6 : cls === 4 ? 0.1 : 0), w, tight); } };
      const e0 = E[a.way >> 1].len - a.along; leave(a.way, e0, e0); const done = new Set<number>(); while (heap.length) { const w = pop(); if (done.has(w)) continue; done.add(w); const L = E[w >> 1].len; leave(w, dist[w] + L, cost[w] + L); }
    },
    /** Bus stops of the last search, min to max metres away, that a bus reaches without scraping round a corner. */
    stands(min: number, max: number): Stand[] { const l: Stand[] = []; for (const s of fits) { const p = at(s), d = metres(p); if (d >= min && d <= max && (straight(p) || !scrapes[p.way])) l.push({ stop: s, d, view: beside.get(s) ?? null }); } return l; },
    /** Famous places and hawker centres along the streets of the last search, each once, by the shortest way. */
    sights(min: number, max: number): Sight[] { const l = new Map<string, Sight>(); for (const s of sights) { const d = metres(s); if (d < min || d > max) continue; const o = l.get(s.place.name); if (!o || d < o.d) l.set(s.place.name, { ...s, d }); } return [...l.values()]; },
    /** How much of the way to b has two lanes or more, 0..1: room to overtake. */
    wide(b: At): number { let w = b.way, all = 0, two = 0; for (let k = 0; k < 400; k++) { const e = E[w >> 1]; all += e.len; if ((w & 1 ? e.lanesB : e.lanesF) > 1) two += e.len; if (w === start.way || seen[w] !== run) break; w = from[w]; } return all ? two / all : 0; },
    /** The road from the start of the last search to b, as a line in the left lane. */
    line(b: At): Track | null {
      const ways: number[] = []; if (metres(b) < 0) return null; if (straight(b)) ways.push(b.way); else { for (let w = b.way, k = 0; k < 400; k++) { ways.push(w); if (from[w] === start.way) break; w = from[w]; } ways.push(start.way); ways.reverse(); }
      const p: number[] = [], add = (x: number, y: number, z: number) => { const n = p.length; if (n && Math.hypot(p[n - 3] - x, p[n - 1] - z) < 0.5) return; p.push(x, y, z); };
      ways.forEach((w, i) => {
        const e = E[w >> 1], dir = dirOf(w), m0 = dir === 1 ? e.ma : e.mb, m1 = dir === 1 ? e.mb : e.ma, a = i ? Math.min(m0, e.len / 2) : start.along, z = i === ways.length - 1 ? b.along : Math.max(e.len - m1, e.len / 2), n = Math.max(1, Math.ceil((z - a) / 6)), pt = (d: number) => W.lanePoint(e, dir === 1 ? d : e.len - d, 0, dir, q);
        if (i) { pt(a); const k = p.length, d = Math.hypot(q.x - p[k - 3], q.z - p[k - 1]); if (d > 3) { const h = r.heading, x0 = p[k - 3], y0 = p[k - 2], z0 = p[k - 1], c = d * 0.45, bend = wrap(q.heading - h), out = bend > 0.6 ? 0.9 : 0, sx = Math.cos(h + bend / 2) * out, sz = Math.sin(h + bend / 2) * out; for (let t = 1; t < 6; t++) { const u = t / 6, o = 1 - u, w = Math.sin(u * Math.PI), A = o * o * o, B = 3 * o * o * u, C = 3 * o * u * u, D = u * u * u; add(A * x0 + B * (x0 + Math.sin(h) * c) + C * (q.x - Math.sin(q.heading) * c) + D * q.x - sx * w, y0 + (q.y - y0) * u, A * z0 + B * (z0 + Math.cos(h) * c) + C * (q.z - Math.cos(q.heading) * c) + D * q.z + sz * w); } } } // round the corner, wide to the left: the back wheels cut in
        for (let k = 0; k <= n; k++) { pt(a + ((z - a) * k) / n); add(q.x, q.y, q.z); } r.heading = q.heading;
      });
      if (p.length < 12) return null; const route: RouteDef = { id: 'job', service: '', name: '', from: '', to: '', blurb: '', colour: '', stops: [], length: 0, path: new Float32Array(p), pathEdges: ways.map((w) => w >> 1), pathDirs: Int8Array.from(ways, dirOf), stopS: [] }; return createTrack(W, route);
    },
    /** Every way of a line, for a driver who must follow it: see `way` in traffic/auto.ts. */
    ways: (t: Track): number[] => t.route.pathEdges.map((e, i) => wayOf(e, t.route.pathDirs[i] as 1 | -1)),
    /** Which way the road turns from one of these to the next: + = left. */
    turn: (a: number, b: number) => wrap(into[b] - away[a]),
  };
}

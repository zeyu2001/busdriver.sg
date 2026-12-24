// Where can somebody on foot get to? Runs in Node with the game's own map code, no browser: see tools/reach.mjs.
import type { PropKind } from '../world/props/defs';
import { loadGz } from '../world/load';
import { createWorld, type CityWorld } from '../world/world';
import { RADIUS as BODY } from '../game/foot/util';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const CELL = 0.5;
export interface Pocket { x: number; z: number; m2: number; road: number; walk: number; /** metres to ground that is joined to the rest of the city */ gap: number }
/** The city with all its walls, trees and furniture in place. `skip`: buildings replaced by landmarks. */
export async function wholeCity(url: string, radius: Partial<Record<PropKind, number>>, skip: number[]): Promise<{ world: CityWorld; keys: string[] }> {
  const world = createWorld(await loadGz(url + 'city.bin')), G = globalThis as any, got: any[] = []; let keys: string[] = [], done!: () => void; const all = new Promise<void>((r) => (done = r));
  G.self = { postMessage: (m: any) => { if (m.type === 'ready') { keys = m.keys; next(); } else if (m.type === 'ground') { m.geo = null; got.push(m); place(m); if (got.length === keys.length) done(); else next(); } } };
  let n = 0; const next = () => { const k = keys[n++]; if (k) void G.self.onmessage({ data: { type: 'ground', key: k } }); };
  const place = (m: any) => { world.setChunk(m.key, m); const o: number[] = []; for (const [k, items] of Object.entries(m.props as Record<string, any[]>)) { const r = radius[k as PropKind] ?? 0; if (!r || k === 'linkway' || k.startsWith('bridge')) continue; for (const p of items) { const w = k === 'shelter' ? 3.6 : k === 'mrt' ? 2.6 : k === 'stall' ? 0.9 : k === 'erp' ? (p.sx ?? 10) / 2 : k === 'railing' || k === 'barrier' ? 0.8 : 0, c = k === 'shelter' ? 7 : w ? 3 : 1, q = k === 'shelter' ? 0.3 : k === 'mrt' ? 0.4 : k === 'stall' ? 0.9 : Math.max(r, 0.12); for (let i = 0; i < c; i++) { const u = c === 1 ? 0 : -w + (2 * w * i) / (c - 1); o.push(p.x + Math.cos(p.h) * u, p.z - Math.sin(p.h) * u, q, 1); } } } world.addPosts(m.key, Float32Array.from(o)); };
  await import('../world/chunk.worker'); const recs: number[] = []; for (const e of world.edges) recs.push(e.ma, e.mb, e.width, e.lanesF, e.lanesB, e.cls, 0.2, e.pts.length, ...e.pts);
  await G.self.onmessage({ data: { type: 'init', tier: 'high', skip } }); await G.self.onmessage({ data: { type: 'roads', data: Float32Array.from(recs) } }); void G.self.onmessage({ data: { type: 'open', url: url + 'blocks.bin', n: 1, ports: [] } }); await all; return { world, keys };
}
/** Fill the ground from place to place. Everything that is not joined to the biggest area is a pocket. */
export function pockets(w: CityWorld, box = w.bounds): { list: Pocket[]; free: number; at(x: number, z: number): number; main: number } {
  const B = box, W = Math.floor((B.maxX - B.minX) / CELL), H = Math.floor((B.maxZ - B.minZ) / CELL), own = new Int32Array(W * H), hit = { x: 0, z: 0, nx: 0, nz: 0, hit: null } as any, size: number[] = [0], road: number[] = [0], walk: number[] = [0], first: number[] = [0];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = B.minX + i * CELL, z = B.minZ + j * CELL, y = w.groundY(x, z, 0.7); own[j * W + i] = y < -0.5 || y > 0.6 || w.pushOut(x, z, y, BODY, hit) ? -1 : 0; }
  const todo = new Int32Array(W * H); let free = 0, main = 0;
  for (let s = 0; s < own.length; s++) { if (own[s]) continue; const id = size.length; let n = 0, m = 0, r = 0, p = 0; todo[m++] = s; own[s] = id;
    while (n < m) { const c = todo[n++], i = c % W, x = B.minX + i * CELL, z = B.minZ + ((c - i) / W) * CELL, f = w.surface(x, z); if (f === 'road') r++; else if (f === 'walk') p++; for (const [d, ok] of [[1, i < W - 1], [-1, i > 0], [W, true], [-W, true]] as [number, boolean][]) { const q = c + d; if (ok && q >= 0 && q < own.length && !own[q]) { own[q] = id; todo[m++] = q; } } }
    size.push(m); road.push(r); walk.push(p); first.push(todo[m >> 1]); free += m; if (m > size[main]) main = id; }
  const list: Pocket[] = [], a = CELL * CELL, best = new Map<number, number>();
  for (let c = 0; c < own.length; c++) { const id = own[c]; if (id < 1 || id === main || size[id] * a < 4) continue; const i = c % W, j = (c - i) / W; let g = best.get(id) ?? 99; const R = Math.min(12, Math.ceil(g / CELL)); for (let q = 1; q <= R; q++) if ((i + q < W && own[c + q] === main) || (i >= q && own[c - q] === main) || (j + q < H && own[c + q * W] === main) || (j >= q && own[c - q * W] === main)) { g = Math.min(g, q * CELL); break; } best.set(id, g); }
  for (const [id, g] of best) { const c = first[id], i = c % W; list.push({ x: B.minX + i * CELL, z: B.minZ + ((c - i) / W) * CELL, m2: Math.round(size[id] * a), road: Math.round(road[id] * a), walk: Math.round(walk[id] * a), gap: g }); }
  return { list, free: free * a, main, at: (x, z) => own[Math.round((z - B.minZ) / CELL) * W + Math.round((x - B.minX) / CELL)] };
}

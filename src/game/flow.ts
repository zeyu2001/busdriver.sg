// Red lights are real, long waits are not fun. When the bus has stood in front of the same junction for a while, the crossing road's green runs out faster, and once ours is green it stays until the bus is through.
import type { Game } from './api';

const PATIENCE = 8, HASTE = 2 /* extra seconds a second */, HOLD = 16, SIGHT = 120; // seconds standing before the lights help; longest extra green; metres ahead

export interface Flow { update(dt: number): void; /** For tests: seconds stood here, the lights in front (node, heading, junction). */ readonly now: number[] }
export function createFlow(g: Game): Flow {
  const W = g.world, o = { x: 0, y: 0, z: 0, heading: 0 }; let stood = 0, held = 0, green = 0, lookT = 0, junc = -1, node = -1, way = 0;
  /** The next junction with lights, straight on from here. */
  function ahead(): number {
    const b = g.bus, n = W.nearestEdge(b.x, b.z, 14, b.heading, b.y); if (!n) return -1; let e = n.edge, dir: 1 | -1 = Math.cos(n.heading - b.heading) < 0 ? -1 : 1, left = dir === 1 ? e.len - n.s : n.s;
    for (let k = 0; k < 6 && left < SIGHT; k++) {
      const at = dir === 1 ? e.b : e.a, line = dir === 1 ? e.sb : e.sa; if (line >= 0 && W.nodes[at].junc >= 0) { W.lanePoint(e, dir === 1 ? e.len - line : line, 0, dir, o); node = at; way = o.heading; return W.nodes[at].junc; } // the heading at the stop line decides which lamp is ours: roads bend before a crossing
      W.lanePoint(e, dir === 1 ? Math.max(0, e.len - 1) : Math.min(1, e.len), 0, dir, o); const h = o.heading; if (W.nodes[at].junc >= 0) return -1;
      let best = 0.5, to = e, d: 1 | -1 = 1; for (const id of W.nodes[at].edges) { const q = W.edges[id]; if (q === e) continue; for (const s of [1, -1] as const) { if ((s === 1 ? q.a : q.b) !== at || (s === -1 && !q.lanesB)) continue; W.lanePoint(q, s === 1 ? Math.min(1, q.len) : Math.max(0, q.len - 1), 0, s, o); const c = Math.cos(o.heading - h); if (c > best) { best = c; to = q; d = s; } } }
      if (best === 0.5) return -1; e = to; dir = d; left += e.len;
    }
    return -1;
  }
  return {
    get now() { return [stood, node, way, junc, held]; },
    update(dt) {
      const b = g.bus; if (g.mode !== 'drive' || b.hold || b.doorsWant || b.doorF > 0.05) { stood = 0; return; }
      if ((lookT -= dt) <= 0) { lookT = 0.3; const j = ahead(); if (j !== junc) { junc = j; stood = held = green = 0; } }
      if (Math.abs(b.speed) < 0.6) stood += dt; if (junc < 0 || stood < PATIENCE) return;
      const mine = W.signalState(node, way); if (mine === 'red') { held = green = 0; if (W.signalState(node, way + Math.PI / 2) === 'green') W.shift[junc] += dt * HASTE; } else if (mine === 'green' && (green += dt) > 3 /* never on the edge of red */ && held < HOLD) { held += dt; W.shift[junc] -= dt; }
    },
  };
}

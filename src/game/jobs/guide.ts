// The way to where a job sends the player: a line on both maps, and an arrow that follows the streets instead of pointing through the houses.
import type { RouteDef } from '../../core/types';
import type { Track } from '../track';
import type { Game } from '../api';
import type { Desk } from './kit';
import type { Roads } from './roads';

const COLOUR = '#b2378f', FAR = 3200 /* metres of street to look at */, LOST = 20 /* metres beside the line */;
export interface Guide { /** For the maps. */ readonly line: RouteDef | null; /** Where the arrow points now, and how far it is by road. */ readonly lead: { x: number; z: number; dist: number } | null; update(d: Desk | null, dt: number): void }
export function createGuide(g: Game, R: Roads): Guide {
  let way: Track | null = null, tx = NaN, tz = NaN, along = 0, t = 0, off = 0, wait = 0; const lead = { x: 0, z: 0, dist: 0 }, q = { x: 0, y: 0, z: 0, heading: 0 }; let on = false;
  const drop = () => { way = null; on = false; tx = tz = NaN; off = wait = 0; };
  function find(d: Desk) {
    way = null; on = false; const h = R.here(); if (!h || !d.at) return; R.search(h, FAR); const l = d.to ? [R.at(d.to)] : R.beside(d.at.x, d.at.z); let best = -1, bd = 1e9; l.forEach((a, i) => { const m = R.metres(a); if (m >= 0 && m < bd) { bd = m; best = i; } }); if (best < 0) return;
    const T = R.line(l[best]); if (!T) return; T.route.colour = COLOUR; way = T; along = 0; off = 0;
  }
  return {
    get line() { return way?.route ?? null; }, get lead() { return on ? lead : null; },
    update(d, dt) {
      if (!d?.at) { if (way || on) drop(); return; } const b = g.bus, moved = d.at.x !== tx || d.at.z !== tz; if ((t -= dt) > 0 && !moved) return; t = 0.15; wait -= 0.15;
      if (moved || (!way && wait <= 0) || off > 1.2) { tx = d.at.x; tz = d.at.z; wait = 1.5; find(d); } if (!way) { on = false; return; }
      const p = way.project(b.x, b.z, along); if (Math.abs(p.off) > LOST) off += 0.15; else { off = 0; along = p.along; }
      const left = way.length - along; on = left > 45; if (!on) return; way.at(Math.min(way.length, along + 42 + Math.abs(b.speed) * 1.6), q); lead.x = q.x; lead.z = q.z; lead.dist = left;
    },
  };
}

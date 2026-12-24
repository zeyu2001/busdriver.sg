// Postcards: a landmark counts when it is really in the picture. Close by, a second of looking is enough; the photo key reaches further.
import * as THREE from 'three';
import type { Game } from '../api';
import { POSTCARDS, type Postcard } from './things';
export interface Cards { /** Four times a second. */ look(): void; /** What the photo shows: a new landmark, one already in the album, or nothing. */ snap(): Postcard | 'old' | null }

export function createCards(g: Game, known: (id: string) => boolean, found: (p: Postcard) => void): Cards {
  const dir = new THREE.Vector3(), hit = { x: 0, z: 0, nx: 0, nz: 0, hit: null as null | 'building' | 'prop' | 'tree' }; let on: Postcard | null = null, held = 0;
  /** Walks along the line of sight from the camera to the upper part of the building and looks for walls in between. */
  function open(p: Postcard) {
    const c = g.camera.position, dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), stop = d - p.r - 6; if (stop < 4) return true; if (g.world.clear(c.x, c.z, c.x + (dx / d) * stop, c.z + (dz / d) * stop)) return true;
    for (let s = 3; s < stop; s += 2.4) { const k = s / d, y = c.y + (p.h * 0.72 - c.y) * k; if (g.world.pushOut(c.x + dx * k, c.z + dz * k, Math.max(0.2, y), 1.2, hit) && hit.hit === 'building') return false; } return true;
  }
  function test(p: Postcard, far: boolean) {
    const c = g.camera.position, dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz); if (d > (far ? p.far : p.near)) return false;
    g.camera.getWorldDirection(dir); const flat = Math.hypot(dir.x, dir.z) || 1, off = Math.acos(Math.min(1, (dir.x * dx + dir.z * dz) / (flat * d || 1))); return off < (far ? 0.42 : 0.3) + Math.min(0.5, Math.atan2(p.r * 0.6, d)) && open(p);
  }
  return {
    look() {
      if (on && !test(on, false)) on = null; if (!on) { held = 0; for (const p of POSTCARDS) if (!known(p.id) && Math.hypot(p.x - g.px, p.z - g.pz) < p.near + 20 && test(p, false)) { on = p; break; } } else if (++held >= 4) { found(on); on = null; }
    },
    snap() { let old = false, best: Postcard | null = null, bd = 1e9; for (const p of POSTCARDS) { const d = Math.hypot(p.x - g.px, p.z - g.pz) / p.far; if (d > 1.1 || d > bd || !test(p, true)) continue; if (known(p.id)) old = true; else { best = p; bd = d; } } return best ?? (old ? 'old' : null); },
  };
}

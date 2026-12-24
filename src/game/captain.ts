// The captain, seen through the windscreen while you drive.
import { Vector3 } from 'three';
import type { Game } from './api';
export function createCaptain(g: Game) {
  let h: ReturnType<Game['crowd']['spawn']> = null; const p = new Vector3();
  return {
    update() {
      const want = g.view !== 'walk' && g.view !== 'cockpit'; if (!want) { if (h) { g.crowd.free(h); h = null; } return; }
      if (!h) { h = g.crowd.spawn('captain', 7); if (!h) return; h.anim = 'sit'; h.speed = 0; }
      const e = g.bus.spec.eye; g.bus.toWorld(e[0], e[1] - 1.3, e[2] - 0.12, p); h.x = p.x; h.y = p.y; h.z = p.z; h.heading = g.bus.heading;
    },
  };
}

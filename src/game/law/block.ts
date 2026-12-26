// A road block: police cars across the road ahead, with one gap that a bus gets through if the captain aims well. Stopping in front of it counts as pulling over.
import type { PersonHandle } from '../../core/types';
import type { Car, Game } from '../api';
import type { HappenPlus } from '../happen';

const SPAN = 5.1, GAP = 4.1; // metres of road that a car across it closes; what is left open
export interface Block { /** Put one on the road ahead. False = no good place just now. */ set(): boolean; /** Every step. through = the bus has just squeezed past without touching anything. */ step(dt: number, chase: boolean): '' | 'through' | 'rammed'; clear(): void; readonly on: boolean }
export function createBlock(g: Game): Block {
  const cars: Car[] = [], cops: PersonHandle[] = [], o = { x: 0, y: 0, z: 0, heading: 0 }, at = { x: 0, z: 0, h: 0 }; let on = false, passed = false, hit = false;
  g.events.on('bus:bump', (e) => { if (on && e.what === 'car' && cars.some((c) => Math.hypot(c.x - g.bus.x, c.z - g.bus.z) < 11)) hit = true; });
  const self: Block = {
    get on() { return on; },
    clear() { for (const c of cars) if (g.traffic.cars.includes(c)) g.traffic.dismiss(c); for (const p of cops) g.crowd.free(p); cars.length = cops.length = 0; on = false; },
    set() {
      const road = (g.happen as Partial<HappenPlus>).road; if (on || !road || g.happen.current) return false; const s = road.find({ min: 135, max: 240, before: 18, after: 16, stops: 14 }); if (!s) return false;
      const w = s.edge.width, n = Math.min(3, Math.floor((w - GAP) / SPAN)); at.x = s.x; at.z = s.z; at.h = s.heading; passed = hit = false;
      for (let i = 0; i < Math.max(1, n); i++) { road.pt(s, i % 2 ? 1.2 : -0.6, -s.far + (n ? SPAN * (i + 0.5) : 1.7), o); const c = g.traffic.lead('police', o.x, o.z, o.heading + (n ? (i % 2 ? 1.95 : 1.2) : 0.35)); if (c) { c.h.siren = true; cars.push(c); } }
      if (!cars.length) return false; for (const [a, l] of [[-2, s.kerb + 1.1], [3, s.kerb + 1.5]] as const) { road.pt(s, a, l, o); const p = g.crowd.spawn('police', 60 + cops.length); if (p) { p.x = o.x; p.z = o.z; p.y = road.y(s, o.x, o.z); p.heading = o.heading + Math.PI; p.speed = 0; p.anim = 'wave'; cops.push(p); } }
      return (on = true);
    },
    step(dt, chase) {
      if (!on) return ''; const b = g.bus, dx = at.x - b.x, dz = at.z - b.z, d = Math.hypot(dx, dz), f = dx * Math.sin(at.h) + dz * Math.cos(at.h);
      for (const c of cars) if (c.hitX || c.hitZ || c.spin) { c.x += c.hitX * dt; c.z += c.hitZ * dt; c.heading += c.spin * dt; const k = Math.exp(-2.6 * dt); c.hitX *= k; c.hitZ *= k; c.spin *= k; if (Math.hypot(c.hitX, c.hitZ) < 0.1) c.hitX = c.hitZ = c.spin = 0; }
      for (const p of cops) p.heading = Math.atan2(b.x - p.x, b.z - p.z); if (!chase) for (const c of cars) c.h.siren = false;
      if (d > 300 || (passed && d > 85) || (!chase && d > 70)) { self.clear(); return ''; }
      if (!passed && f < -7 && d < 40) { passed = true; for (const p of cops) p.anim = 'angry'; return hit ? 'rammed' : 'through'; } return '';
    },
  };
  return self;
}

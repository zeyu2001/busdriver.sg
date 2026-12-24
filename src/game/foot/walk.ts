// The captain's body: walking, running, jumping, kerbs, walls, water, the bus and other people's cars.
import { clamp, damp, wrap } from '../../core/shared';
import type { Surface } from '../../core/types';
import type { Car, Game } from '../api';
import { RADIUS, STEP, floor, newHit, push } from './util';

/** m/s: a stick pushed a little, the normal pace, and flat out. */
export const WALK = 1.6, JOG = 3.5, SPRINT = 8.5;
export interface Walk {
  /** One step. wx, wz = wanted direction in the world, length 0..1. */
  step(dt: number, wx: number, wz: number, run: boolean, jump: boolean): void;
  /** Stand here now. */
  put(x: number, z: number, y: number, h: number): void;
  /** Move without collisions, for doors and seats. */
  glide(dt: number, x: number, z: number, y: number, h: number, v: number): boolean;
  fall(): void; readonly down: boolean;
  /** Seconds of pushing without getting anywhere. */
  stuck: number; /** what stopped the last step */ why: '' | 'water' | 'edge' | 'wall';
}
export function createWalk(g: Game, onCar: (c: Car) => void): Walk {
  const me = g.me, a = newHit(), l = { x: 0, z: 0 }; let vx = 0, vz = 0, vy = 0, last = 0, stride = 0, down = 0, shown = 0, px = 0, pz = 0;
  /** Out of the bus and out of cars. Returns true when it moved the point. */
  const boxes = (p: { x: number; z: number }, y: number, tell: boolean): boolean => {
    let any = false; const b = g.bus, S = b.spec;
    if (Math.abs(b.y - y) < 3) { b.toLocal(p.x, p.z, l); const hw = S.width / 2 + RADIUS + 0.02, z1 = S.wheelbase / 2 + S.frontOverhang + RADIUS, z0 = -S.wheelbase / 2 - S.rearOverhang - RADIUS;
      if (Math.abs(l.x) < hw && l.z < z1 && l.z > z0) { any = true; const dx = hw - Math.abs(l.x), df = z1 - l.z, dr = l.z - z0; if (dx < df && dx < dr) l.x = Math.sign(l.x || 1) * hw; else l.z = df < dr ? z1 : z0; const s = Math.sin(b.heading), c = Math.cos(b.heading); p.x = b.x + c * l.x + s * l.z; p.z = b.z - s * l.x + c * l.z; } }
    for (const c of g.traffic.cars) { const dx = p.x - c.x, dz = p.z - c.z; if (dx * dx + dz * dz > 60 || Math.abs(c.h.y - y) > 2.5) continue; const s = Math.sin(c.heading), k = Math.cos(c.heading), lx = k * dx - s * dz, lz = s * dx + k * dz, hw = c.h.width / 2 + RADIUS, hl = c.h.length / 2 + RADIUS; if (Math.abs(lx) >= hw || Math.abs(lz) >= hl) continue;
      any = true; const side = hw - Math.abs(lx) < hl - Math.abs(lz), nx = side ? Math.sign(lx || 1) * hw : lx, nz = side ? lz : Math.sign(lz || 1) * hl; p.x = c.x + k * nx + s * nz; p.z = c.z - s * nx + k * nz;
      if (tell && (Math.abs(c.speed) > 1.4 && Math.sign(lz) === Math.sign(c.speed) || Math.hypot(c.hitX, c.hitZ) > 1.5)) onCar(c); }
    return any;
  };
  /** Where a step to x, z really ends; false = not possible. */
  const p = { x: 0, z: 0 };
  const reach = (x: number, z: number, y: number): boolean => {
    p.x = x; p.z = z; self.why = '';
    if (push(g, p.x, p.z, y, RADIUS, a)) { p.x = a.x; p.z = a.z; }
    if (boxes(p, y, true) && push(g, p.x, p.z, y, RADIUS, a)) { if (Math.hypot(a.x - p.x, a.z - p.z) > 0.03) { p.x = a.x; p.z = a.z; if (boxes(p, y, false)) { self.why = 'wall'; return false; } } }
    const B = g.world.bounds, f = floor(g, p.x, p.z, y); if (p.x < B.minX + 25 || p.x > B.maxX - 25 || p.z < B.minZ + 25 || p.z > B.maxZ - 25) { self.why = 'edge'; return false; }
    if (f < -0.5) { self.why = 'water'; return false; } if (f > y + STEP) { self.why = 'wall'; return false; } if (f < last - 1.1) { self.why = 'edge'; return false; } // a railing, drawn or not
    return Math.hypot(p.x - x, p.z - z) < 1.2;
  };
  const self: Walk = {
    stuck: 0, why: '', get down() { return down > 0; },
    put(x, z, y, h) { me.x = px = x; me.z = pz = z; me.y = last = floor(g, x, z, y); me.heading = h; vx = vz = vy = shown = 0; down = 0; me.speed = 0; me.onGround = true; self.stuck = 0; },
    glide(dt, x, z, y, h, v) { const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz), k = Math.min(1, (v * dt) / (d || 1)); me.x += dx * k; me.z += dz * k; me.y = damp(me.y, y, 14, dt); me.heading = wrap(me.heading + wrap((d > 0.25 ? Math.atan2(dx, dz) : h) - me.heading) * (1 - Math.exp(-11 * dt))); me.speed = d > 0.03 ? v : 0; px = me.x; pz = me.z; last = me.y; vx = vz = 0; return d < 0.03 && Math.abs(wrap(h - me.heading)) < 0.15; },
    fall() { if (down <= 0) { down = 2.3; vx = vz = 0; } },
    step(dt, wx, wz, run, jump) {
      if (down > 0) { down -= dt; wx = wz = 0; jump = false; }
      const w = Math.hypot(wx, wz), top = w < 0.05 ? 0 : run ? SPRINT : WALK + (JOG - WALK) * clamp((w - 0.4) / 0.5, 0, 1), k = me.onGround ? (w > 0.05 ? 9 : 13) : 2.2; if (w > 0.05) { wx /= w; wz /= w; }
      vx = damp(vx, wx * top, k, dt); vz = damp(vz, wz * top, k, dt); if (w < 0.05 && Math.hypot(vx, vz) < 0.06) vx = vz = 0;
      // the feet: try straight on, then along whatever is in the way
      const y = me.y, v = Math.hypot(vx, vz); let ok = false;
      if (v > 0 || g.traffic.cars.length || w > 0) { ok = reach(me.x + vx * dt, me.z + vz * dt, y); if (!ok && v > 0) { const first = self.why, h = Math.atan2(vx, vz); for (const t of [0.45, -0.45, 0.9, -0.9, 1.35, -1.35]) if ((ok = reach(me.x + Math.sin(h + t) * v * Math.cos(t) * dt, me.z + Math.cos(h + t) * v * Math.cos(t) * dt, y))) break; self.why = first; } }
      if (ok) { me.x = p.x; me.z = p.z; }
      // other people give a little, and so do we
      if (v > 0.3) { const o = g.peds.near(me.x, me.z, 0.5); if (o) { const dx = me.x - o.x, dz = me.z - o.z, d = Math.hypot(dx, dz) || 1, q = Math.max(0, 0.5 - d) * Math.min(1, dt * 9); if (reach(me.x + (dx / d) * q, me.z + (dz / d) * q, y)) { me.x = p.x; me.z = p.z; } } }
      // up and down
      const f = floor(g, me.x, me.z, me.y); if (jump && me.onGround && down <= 0) { vy = 4.1; me.onGround = false; }
      if (me.onGround) { if (f < me.y - 0.5) { me.onGround = false; vy = 0; } else { me.y = damp(me.y, f, 20, dt); last = f; } }
      else { vy -= 12 * dt; me.y += vy * dt; if (vy < 0 && me.y <= f) { me.y = last = f; me.onGround = true; vy = 0; stride = 0; g.events.emit('foot:step', { surface: at(), run: true }); } }
      // how fast it really went, for the legs
      const real = Math.min(10, Math.hypot(me.x - px, me.z - pz) / Math.max(dt, 1e-3)); px = me.x; pz = me.z; shown = damp(shown, real, 14, dt); me.speed = shown < 0.08 ? 0 : shown; if (real < v * 0.4) { vx *= 0.7; vz *= 0.7; }
      if (w > 0.3 && real < 0.12) self.stuck += dt; else if (real > 0.6) self.stuck = 0;
      if (w > 0.05 && v > 0.15) { const d = wrap(Math.atan2(vx, vz) - me.heading); me.heading = wrap(me.heading + clamp(d * 11, -11, 11) * dt); }
      if (me.onGround && real > 0.2) { const cycle = real > 2.6 ? 1.85 * Math.pow(real / 3, 0.65) : 1.28 * Math.sqrt(real / 1.3); stride += (real * dt) / (cycle / 2); if (stride >= 1) { stride %= 1; g.save.stats.steps++; g.events.emit('foot:step', { surface: at(), run: real > 2.6 }); } } else stride = 0.6;
    },
  };
  const at = (): Surface => (g.env.wet > 0.6 && g.world.surface(me.x, me.z, me.y) === 'road' ? 'water' : g.world.surface(me.x, me.z, me.y));
  return self;
}

// The chase on foot: an officer gets out of the nearest police car and runs after the captain. Faster than a jog, slower than a sprint, and he had a big lunch.
import { clamp } from '../../core/shared';
import type { PersonHandle } from '../../core/types';
import type { Game } from '../api';
import { RADIUS, STEP, bubble, face, floor, newHit, push, speak } from '../foot/util';

const RUN = 5.6, TIRED = 2.6, BREATH = 24, REACH = 1.3, OUT = 32, FAR = 48; // m/s, m/s, seconds, metres
const START = ['Oi! Captain! Stop there!', 'Sir! Your bus is that side!', 'Eh! Don\'t run! I just eat already!'], PANT = ['Wait… wait… cannot…', 'Aiyo, my knee…', 'You… wait… there…'];
export interface Runner {
  /** One step while the captain walks and the police want him. got = a hand on his shoulder, lost = the officer gives up. */ step(dt: number): '' | 'got' | 'lost';
  /** The officer goes away: at once, or when nobody looks any more. */ clear(now?: boolean): void;
  /** After the catch: writes, then waves. */ after(dt: number): void; readonly on: boolean; readonly who: PersonHandle | null;
}
export function createRunner(g: Game): Runner {
  const me = g.me, h = newHit(); let p: PersonHandle | null = null, breath = 0, wait = 0, away = 0, turn = 0, turnT = 0, lost = 0, done = -1, seed = 40;
  const spawn = () => {
    let best = OUT, car = null as (typeof g.traffic.cars)[number] | null; for (const c of g.traffic.cars) if (c.police && c.h.siren && Math.abs(c.speed) < 4 && Math.abs(c.h.y - me.y) < 3) { const d = Math.hypot(c.x - me.x, c.z - me.z); if (d < best) { best = d; car = c; } }
    if (!car) return; for (const side of [-1, 1]) { const x = car.x + Math.cos(car.heading) * 1.5 * side, z = car.z - Math.sin(car.heading) * 1.5 * side, y = floor(g, x, z, me.y); if (y < -0.5 || push(g, x, z, y, RADIUS, h)) continue; const q = g.crowd.spawn('police', seed++); if (!q) return; Object.assign(q, { x, y, z, heading: car.heading }); p = q; breath = BREATH; away = lost = turn = turnT = 0; done = -1; speak(g, 'police', START[seed % START.length], q); return; }
  };
  const self: Runner = {
    get on() { return !!p && done < 0; }, get who() { return p; },
    clear(now = false) { if (p && (now || Math.hypot(p.x - g.px, p.z - g.pz) > 45)) { g.crowd.free(p); p = null; } if (now) { wait = 1.5; done = -1; } },
    after(dt) { if (!p) return; if (done < 0) done = 0; done += dt; p.speed = 0; p.anim = done < 2.6 ? 'phone' : done < 5 ? 'wave' : 'idle'; if (done < 5) face(p, me.x, me.z, dt); if (done > 30) self.clear(true); else self.clear(); },
    step(dt) {
      if (!p || done >= 0) { if (p) self.clear(true); if ((wait -= dt) <= 0) { wait = 0.4; spawn(); } return ''; }
      const dx = me.x - p.x, dz = me.z - p.z, d = Math.hypot(dx, dz); if (d < REACH && Math.abs(me.y - p.y) < 1.4) { p.speed = 0; return 'got'; }
      const was = breath; breath -= dt; if (was > 0 && breath <= 0) speak(g, 'police', PANT[seed % PANT.length], p); if (breath <= 0) bubble(g, 'cop', p, 'Hah… hah…');
      const v = breath > 0 ? RUN * clamp(0.75 + (BREATH - breath) * 0.2, 0.75, 1) : TIRED; if ((turnT -= dt) <= 0) turn = 0;
      // straight at him; a wall in between: along it, whichever side brings him closer
      const go = (a: number) => { const t = Math.atan2(dx, dz) + a, x = p!.x + Math.sin(t) * v * dt, z = p!.z + Math.cos(t) * v * dt; if (push(g, x, z, p!.y, RADIUS, h)) {} else { h.x = x; h.z = z; } const y = floor(g, h.x, h.z, p!.y), ok = y > -0.5 && y < p!.y + STEP && y > p!.y - 1.1; return ok ? Math.hypot(h.x - p!.x, h.z - p!.z) : 0; };
      if (go(turn) < v * dt * 0.45) { let best = 0, pick = turn; for (const a of [0, 0.7, -0.7, 1.3, -1.3, 1.9, -1.9]) { const m = go(a) * (1.2 + 0.4 * Math.cos(a)); if (m > best) { best = m; pick = a; } } turn = pick; turnT = 0.7; if (!go(turn)) { h.x = p.x; h.z = p.z; } }
      const mx = h.x - p.x, mz = h.z - p.z, m = Math.hypot(mx, mz); p.x = h.x; p.z = h.z; p.y = floor(g, p.x, p.z, p.y); p.speed = m / Math.max(dt, 1e-3); p.anim = p.speed > 3 ? 'run' : p.speed > 0.3 ? 'walk' : 'idle'; if (m > 1e-4) face(p, p.x + mx * 40, p.z + mz * 40, dt);
      away = d > FAR ? away + dt : 0; lost = breath <= 0 && d > 14 ? lost + dt : 0; return away > 3 || lost > 4 ? 'lost' : '';
    },
  };
  return self;
}

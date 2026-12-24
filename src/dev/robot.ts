// The robot captain: drives a route like a careful player, through the same pedals and wheel. Used by the testers (window.robot).
import { clamp } from '../core/shared';
import type { Game } from '../game/api';
import { createTrack, type Track } from '../game/track';

export interface RobotReport { route: string; time: number; along: number; length: number; stops: { name: string; along: number; across: number; angle: number; grade: string; wait: number }[]; bumps: { what: string; speed: number; x: number; z: number; along: number }[]; stuck: { x: number; z: number; along: number; seconds: number; why: string }[]; /** Standing still between two stops for more than 12 s: what a player calls boring. */ waits: { along: number; seconds: number; why: string }[]; offMax: number; offAt: number; reds: number; finished: boolean }
export interface Robot { on: boolean; report: RobotReport; start(id: string): Promise<void>; stop(): void; drive(dt: number): void; /** Run the game as fast as it goes for so many game seconds, without drawing. */ sim(seconds: number, each?: (t: number) => void | boolean): number; track: Track | null; topSpeed: number }
export function createRobot(g: Game, step: (dt: number) => void, begin: (r: unknown, fly: boolean) => Promise<void>): Robot {
  const q = { x: 0, y: 0, z: 0, heading: 0 }, loc = { x: 0, z: 0 }; let along = 0, wait = 0, idle = 0, idleWhy = '', still = 0, rev = 0, t = 0, served = -1, blocked = '';
  const fresh = (id: string, L: number): RobotReport => ({ route: id, time: 0, along: 0, length: Math.round(L), stops: [], bumps: [], stuck: [], waits: [], offMax: 0, offAt: 0, reds: 0, finished: false });
  const r: Robot = {
    on: false, track: null, topSpeed: 46, report: fresh('', 0),
    async start(id) { const route = g.world.routes.find((x) => x.id === id)!; r.track = createTrack(g.world, route); await begin(route, false); along = r.track.project(g.bus.x, g.bus.z).along; wait = still = rev = t = 0; served = -1; r.report = fresh(id, r.track.length); r.on = true; },
    stop() { r.on = false; },
    drive(dt) {
      const T = r.track; if (!r.on || !T) return; const b = g.bus, i = g.input as { steer: number; throttle: number; brake: number; handbrake: boolean }, R = r.report; t += dt; R.time = Math.round(t); const pr = T.project(b.x, b.z, along); along = pr.along; R.along = Math.round(along); if (Math.abs(pr.off) > R.offMax) { R.offMax = +Math.abs(pr.off).toFixed(1); R.offAt = Math.round(along); }
      const S = T.route.stopS, next = served + 1, v = b.speed, look = 6.5 + Math.max(0, v) * 0.55, L = b.spec.wheelbase; blocked = '';
      // wheel: aim the rear axle at a point ahead
      const rx = b.x - Math.sin(b.heading) * L / 2, rz = b.z - Math.cos(b.heading) * L / 2; T.at(along + look, q); const dx = q.x - rx, dz = q.z - rz, s = Math.sin(b.heading), c = Math.cos(b.heading), lx = c * dx - s * dz, lz = s * dx + c * dz, want = Math.atan2(2 * L * lx, lx * lx + lz * lz), maxA = Math.min(0.74, Math.atan((L * 3.4) / Math.max(1, v * v))); i.steer = clamp(-want / maxA, -1, 1);
      // speed: limit, corners, stop, lights, anything in the way
      let vt = r.topSpeed / 3.6; const near = T.bend(along, along + 9), far = T.bend(along + 9, along + 32); if (near > 0.012) vt = Math.min(vt, Math.sqrt(1.9 / near)); if (far > 0.012) vt = Math.min(vt, Math.sqrt(1.9 / far) + 3);
      const brakeTo = (d: number, why: string) => { const w = d < 0.4 ? 0 : Math.sqrt(2 * 1.5 * Math.max(0, d - 0.3)); if (w < vt) { vt = w; blocked = why; } };
      if (next < S.length) brakeTo(S[next] - along, 'stop'); for (const l of T.lights) { const d = l.s - (along + L / 2 + b.spec.frontOverhang); if (d < -1.5 || d > 70) continue; const st = g.world.signalState(l.node, l.heading); if (st === 'red' || (st === 'amber' && d > v * 1.6)) brakeTo(d - 0.8, 'light'); }
      const nose = L / 2 + b.spec.frontOverhang; for (const o of g.traffic.cars) { b.toLocal(o.x, o.z, loc); if (loc.z < nose - 1 || loc.z > nose + 45) continue; T.at(along + loc.z, q); const side = Math.hypot(o.x - q.x, o.z - q.z); if (side < b.spec.width / 2 + o.h.width / 2 + 0.25 || (loc.z < nose + 7 && Math.abs(loc.x) < 2.1)) brakeTo(loc.z - nose - o.h.length / 2 - 2.2 + Math.max(0, o.speed) * 0.8, 'car'); }
      for (const [a, wide] of [[2, 1.4], [5, 1.5], [9, 1.6], [14, 1.6]] as const) { T.at(along + nose + a, q); if (g.peds.near(q.x, q.z, wide)) brakeTo(a - 1.6, 'person'); }
      i.handbrake = false; if (v < vt - 0.4) { i.throttle = clamp((vt - v) * 0.6, 0.15, 1); i.brake = 0; } else if (v > vt + 0.25) { i.brake = clamp((v - vt) * 0.35, 0.06, 1); i.throttle = 0; } else { i.throttle = 0.12; i.brake = 0; } if (vt < 0.05) { i.handbrake = Math.abs(v) < 0.4; i.throttle = 0; i.brake = Math.max(i.brake, 0.4); }
      // at the stop: doors, wait, go
      if (next < S.length && Math.abs(S[next] - along) < 2.2 && Math.abs(v) < 0.25) { i.throttle = 0; i.brake = 1; if (!b.doorsWant && wait === 0) { b.doorsWant = true; const st = g.world.stops[T.route.stops[next]], ddx = b.x - st.bx, ddz = b.z - st.bz, sh = Math.sin(st.heading), ch = Math.cos(st.heading); R.stops.push({ name: st.name, along: +(ddx * sh + ddz * ch).toFixed(2), across: +(ddx * ch - ddz * sh).toFixed(2), angle: +Math.atan2(Math.sin(b.heading - st.heading), Math.cos(b.heading - st.heading)).toFixed(2), grade: '', wait: 0 }); }
        wait += dt; if (wait > 2.5 && (g.pax.done || wait > 45)) { b.doorsWant = false; const e = R.stops[R.stops.length - 1]; e.wait = Math.round(wait); e.grade = g.shift.done[next] ?? ''; served = next; wait = 0; if (served === S.length - 1) { R.finished = true; r.on = false; i.throttle = 0; i.brake = 1; } } still = 0; return; }
      if (b.doorsWant) b.doorsWant = false;
      if (Math.abs(v) < 0.4) { idle += dt; if (blocked) idleWhy = blocked; } else if (idle > 0 && Math.abs(v) > 2) { if (idle > 12) R.waits.push({ along: Math.round(along), seconds: Math.round(idle), why: idleWhy + (g.happen.current ? ' ' + g.happen.current : '') }); idle = 0; idleWhy = ''; }
      // stuck?
      if (Math.abs(v) < 0.3 && blocked !== 'light') still += dt; else if (Math.abs(v) > 1) still = Math.max(0, still - dt * 4); if (still > (blocked ? 25 : 5)) { const e = R.stuck[R.stuck.length - 1]; if (e && Math.abs(e.along - along) < 25) e.seconds += Math.round(still); else R.stuck.push({ x: +b.x.toFixed(1), z: +b.z.toFixed(1), along: Math.round(along), seconds: Math.round(still), why: blocked || `wall: hold ${b.hold}, doors ${b.doorF.toFixed(1)}/${b.doorsWant}, happen ${g.happen.current}, police ${g.traffic.chasing < 200}, gas ${g.input.throttle?.toFixed?.(1)}` }); still = 0; rev = blocked === 'car' || blocked === 'person' ? 0 : 2.2; } if (rev > 0) { rev -= dt; i.throttle = 0; i.brake = 0.8; i.steer = -i.steer; }
    },
    sim(seconds, each) { const loop = (window as unknown as { __loop: () => void }).__loop, dt = 1 / 30; g.renderer.setAnimationLoop(null); let n = 0; const t0 = performance.now(); for (let k = 0; k < seconds / dt; k++) { r.drive(dt); if (each?.(k * dt) === true) break; step(dt); n++; if (!r.on && !each) break; } g.renderer.setAnimationLoop(loop); return Math.round(performance.now() - t0) / Math.max(1, n); },
  };
  g.events.on('bus:bump', (e) => { if (r.on && r.report.bumps.length < 80) r.report.bumps.push({ what: e.what, speed: +e.speed.toFixed(1), x: Math.round(e.x), z: Math.round(e.z), along: Math.round(along) }); }); g.events.on('offence', (e) => { if (r.on && e.kind === 'redlight') r.report.reds++; });
  return r;
}

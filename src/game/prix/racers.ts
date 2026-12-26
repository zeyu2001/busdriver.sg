// The other five. They drive the quick line, brake for the corners, go round whoever is slower and leave room beside them. They live on the lap (metres along, metres to the left), and the traffic knows them as solid cars.
import type { CarKind, SpeakerKind } from '../../core/types';
import { clamp, damp, wrap } from '../../core/shared';
import type { Car, Game } from '../api';
import { face, type Auto } from '../traffic/auto';
import type { Course, Spot } from './course';

export interface Who { name: string; kind: CarKind; seed: number; voice: SpeakerKind; colour: string; /** Share of the speed the corner allows; top speed in m/s; how hard he pulls away. */ skill: number; top: number; pull: number; by: string[] /* he goes past the player */; gone: string[] /* the player goes past him */ }
export const WHO: Who[] = [
  { name: 'Uncle Seng', kind: 'bus_double', seed: 11, voice: 'uncle', colour: '#c8102e', skill: 0.978, top: 31.6, pull: 3.05, by: ['Bye bye! I wait for you at the kopitiam!', 'Eh, you parking is it?'], gone: ['Eh! EH! Who teach you drive like that?', 'Never mind! I let you one time!'] },
  { name: 'Kak Yati', kind: 'bus_single', seed: 4, voice: 'makcik', colour: '#6a2f8f', skill: 0.97, top: 31.2, pull: 3.1, by: ['Excuse me dik, auntie coming through!', 'Slowly slowly also can win, you know!'], gone: ['Amboi! So fast! Got licence or not?', 'Wah, this one never learn to give way!'] },
  { name: 'Ah Huat', kind: 'lorry', seed: 21, voice: 'uncle', colour: '#4f8a1f', skill: 0.95, top: 32, pull: 3.3, by: ['Siam! Durian coming!', 'Can smell me or not? Good!'], gone: ['Careful ah, my durian got thorns!', 'Wah lau, you never smell me coming meh?'] },
  { name: 'Mr Kumar', kind: 'cement', seed: 8, voice: 'anneh', colour: '#c26a12', skill: 0.955, top: 30.2, pull: 2.75, by: ['The cement is getting hard already, cannot stop!', 'Heavy things also can fly!'], gone: ['Never mind! Slow and steady, then overtake!', 'You go first. I got twenty tons, no hurry!'] },
  { name: 'Jason', kind: 'truck', seed: 3, voice: 'ahboy', colour: '#1d6fa5', skill: 0.935, top: 31, pull: 2.95, by: ['Got somebody\'s piano inside. Don\'t ask!', 'Express delivery!'], gone: ['Alamak, the fridge fall over already!', 'Eh wait, my customer sofa how?'] },
];
/** Anything on the lap the racers see. */
export interface Body { s: number; lat: number; v: number; half: number; wide: number }
export interface Racer extends Body { who: Who; car: Car | null; /** Metres since the start line, all laps. */ dist: number; latV: number; hold: number /* seconds of sleep after the lights */; mood: number; /** Seconds of the race when he was through, or 0. */ time: number; side: number; sideT: number; yaw: number; x: number; z: number; form: number; /** Metres he may run ahead of the player before he takes it easier: everybody a different number, so that they come one by one and not as a wall. */ leash: number }

export interface Field { racers: Racer[]; /** ease = how much slower than their best they drive today. */ line(slots: number[], ease: number): void; step(dt: number, go: boolean, me: Body & { dist: number }, end: number, clock: number): void; clear(): void }
export function createField(g: Game, C: Course): Field {
  const L = C.length, racers: Racer[] = [], q: Spot = { x: 0, z: 0, heading: 0 }, gap = (a: number, b: number) => { let d = (a - b) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; };
  function show(r: Racer, dt: number) {
    const c = r.car as Auto | null; C.at(r.s, r.lat, q); const h = q.heading + Math.atan2(r.latV, Math.max(6, r.v)) + r.yaw; if (c) { const was = c.heading; c.x = r.x = q.x; c.z = r.z = q.z; face(c, h); c.speed = r.v; c.h.x = c.x; c.h.z = c.z; c.h.heading = c.heading; c.h.roll += r.v * dt; if (dt > 0) c.h.steer = damp(c.h.steer, clamp((wrap(h - was) / dt) * 5.8 / Math.max(4, r.v), -0.5, 0.5), 8, dt); } else { r.x = q.x; r.z = q.z; }
  }
  return {
    racers,
    line(slots, ease) {
      this.clear(); WHO.forEach((who, i) => { const s = slots[i], lat = i % 2 ? -3 : 3; C.at(s, lat, q); const car = g.traffic.lead(who.kind, q.x, q.z, q.heading), H = car?.h; racers.push({ who, car, s: (s + L) % L, dist: s, lat, latV: 0, v: 0, half: (H?.length ?? 10) / 2, wide: (H?.width ?? 2.5) / 2, hold: 0.12 + g.random() * 0.5, mood: g.random() * 6, time: 0, side: 0, sideT: 0, yaw: 0, x: q.x, z: q.z, form: (0.972 + g.random() * 0.042) * (1 - ease), leash: 0 }); show(racers[i], 0); }); [...racers].sort((a, b) => a.who.skill * a.form - b.who.skill * b.form).forEach((r, i) => { r.leash = 12 + i * 34; });
    },
    step(dt, go, me, end, clock) {
      for (const r of racers) {
        const c = r.car as Auto | null, w = r.who;
        if (c) { // what the bus has done to him since: moved him, hit him
          const dx = c.x - r.x, dz = c.z - r.z; C.at(r.s, 0, q); const hs = Math.sin(q.heading), hc = Math.cos(q.heading); if (Math.abs(dx) + Math.abs(dz) > 1e-4) { const a = clamp(dx * hs + dz * hc, -2, 2); r.s += a; r.dist += a; r.lat += clamp(dx * hc - dz * hs, -2, 2); }
          if (c.hitX || c.hitZ) { r.v = Math.max(0, r.v + clamp(c.hitX * hs + c.hitZ * hc, -9, 7)); r.latV = clamp(r.latV + c.hitX * hc - c.hitZ * hs, -6, 6); r.yaw = clamp(r.yaw + c.spin * 0.12, -0.35, 0.35); c.hitX = c.hitZ = c.spin = 0; }
        }
        if (!go || (r.hold -= dt) > 0) { r.v = 0; show(r, dt); if (c) c.h.brake = !go; continue; }
        // how fast: what the corner allows, a little more for whoever is behind the player, a good deal less for whoever runs away: the last bend should decide it
        const done = r.time > 0, lead = r.dist - me.dist, free = r.leash * (1 - clamp(me.dist / end, 0, 1)), band = done ? 0 : lead > free ? -clamp((lead - free) / 380, 0, 0.2) : clamp(-lead / 900, 0, 0.04) * (1 - clamp(me.dist / end, 0, 1)), ahead = r.v * 0.12; r.mood += dt * 0.23; let vt = Math.min(w.top * (1 + band) * (0.5 + r.form * 0.5), C.pace(r.s + ahead) * w.skill * r.form * (1 + band) * (1 + 0.012 * Math.sin(r.mood))); if (done) vt = Math.min(vt, 17);
        // who is in the way, who is beside
        const want0 = C.line(r.s + 6 + r.v * 0.7); let want = want0, lo = -(C.right(r.s + 4) + 1.2 - r.wide), hi = C.left(r.s + 4) + 1.2 - r.wide; r.sideT -= dt; let near: Body | null = null, nd = 1e9;
        const look = (o: Body) => { const d = gap(o.s, r.s), touch = r.half + o.half; if (Math.abs(d) < touch + 1.2) { const room = r.wide + o.wide + 0.4; if (o.lat > r.lat) hi = Math.min(hi, o.lat - room); else lo = Math.max(lo, o.lat + room); } else if (d > 0 && d < nd && d < touch + 10 + r.v * 1.1 && Math.abs(o.lat - r.lat) < r.wide + o.wide + 0.6) { nd = d; near = o; } };
        for (const o of racers) if (o !== r) look(o); look(me);
        const n = near as Body | null; if (n) {
          const room = r.wide + n.wide + 0.75, l = n.lat + room, rr = n.lat - room, okL = l < C.left(n.s) + 1.2 - r.wide, okR = rr > -(C.right(n.s) + 1.2 - r.wide), free = nd - r.half - n.half; if (r.sideT <= 0 || (r.side > 0 && !okL) || (r.side < 0 && !okR)) { r.side = okL && okR ? (Math.abs(l - want0) < Math.abs(rr - want0) ? 1 : -1) : okL ? 1 : okR ? -1 : 0; r.sideT = 2.2; }
          if (r.side) want = r.side > 0 ? Math.max(want0, l) : Math.min(want0, rr); if (vt > n.v || free < 4) { const clearNow = Math.abs(n.lat - r.lat) > r.wide + n.wide + 0.15; if (!clearNow) vt = Math.min(vt, Math.max(0, n.v + (free - 3) * 0.55)); }
        } else if (r.sideT < 0) r.side = 0;
        const a = vt > r.v ? w.pull * Math.max(0.05, 1 - Math.pow(r.v / (w.top * 1.12), 1.9)) : -Math.min(6.4, (r.v - vt) * 2.4); r.v = Math.max(0, r.v + Math.max(a, vt > r.v ? 0 : a) * dt); if (vt > r.v) r.v = Math.min(r.v, vt + 0.2); if (c) c.h.brake = a < -0.9;
        if (lo > hi) lo = hi = (lo + hi) / 2; want = clamp(want, lo, hi); const most = Math.min(3.2, 0.13 * r.v + 0.15), wv = clamp((want - r.lat) * 0.9, -most, most); r.latV = damp(r.latV, wv, Math.abs(r.latV) > 3.3 ? 2 : 4.5, dt); r.lat += r.latV * dt; r.yaw = damp(r.yaw, 0, 2.2, dt);
        const wl = C.left(r.s) + 1.28 - r.wide /* the wall */, wr = -(C.right(r.s) + 1.28 - r.wide); if (r.lat > wl) { r.lat = wl; if (r.latV > 1) r.v *= 0.97; r.latV = Math.min(0, r.latV * -0.3); } else if (r.lat < wr) { r.lat = wr; if (r.latV < -1) r.v *= 0.97; r.latV = Math.max(0, r.latV * -0.3); }
        const k = 1 / Math.max(0.6, 1 - C.bend(r.s) * r.lat); r.s = (r.s + r.v * k * dt + L) % L; r.dist += r.v * k * dt; if (!done && r.dist >= end) r.time = clock - (r.dist - end) / Math.max(1, r.v); show(r, dt);
      }
    },
    clear() { for (const r of racers) if (r.car) g.traffic.dismiss(r.car); racers.length = 0; },
  };
}

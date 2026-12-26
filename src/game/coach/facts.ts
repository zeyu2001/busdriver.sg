// What is going on, looked at ten times a second: the lessons ask these instead of poking around in the game themselves.
import type { BusStop } from '../../core/types';
import type { Game } from '../api';

export interface Facts {
  T: number;                 // seconds of play: menus and results do not count
  drive: boolean; walk: boolean;
  /** The first shift is running. */ tut: boolean;
  /** Has finished a route before, or did just now. */ old: boolean;
  v: number; moved: number;  // m/s; metres since this drive began
  stop: BusStop | null; togo: number /* metres to the mark, - = past it */; wide: number /* metres too far from the kerb */; near: boolean /* on this stop's road */; good: boolean /* a stop to be proud of, as the parking panel sees it */; ready: boolean; reach: boolean /* doors would count here */;
  open: number;              // seconds the doors have been open at this stop
  served: boolean;           // this stop's doors were opened and shut again
  passed: number;            // stops behind us this shift
  left: number;              // seconds since the last stop was left
  still: number;             // seconds standing
  calm: number;              // seconds of easy driving in a row
  calmSum: number;           // ... in all
  safe: number;              // seconds since something rough happened
  red: number;               // metres to a red light ahead, or Infinity
  tail: number;              // seconds behind somebody slow on the move
  block: number;             // seconds something has been standing in front of a slow bus
  pavement: number; wild: number /* no road anywhere near */; reverse: number; steered: number; walked: number; ran: number; // seconds
  jam: number;               // seconds of pushing without getting anywhere
  busLane: boolean;
}

export function createFacts(g: Game): Facts & { tick(dt: number): void; begin(first: boolean): void } {
  const loc = { x: 0, z: 0 }, w = g.world; let slow = 0, odo0 = g.bus.odo, ax = 0, az = 0, doorStop = -1, nextWas = 0;
  const f = {
    T: 0, drive: false, walk: false, tut: false, old: finished(), v: 0, moved: 0, stop: null as BusStop | null, togo: Infinity, wide: 0, near: false, good: false, ready: false, reach: false, open: 0, served: false, passed: 0, left: Infinity,
    still: 0, calm: 0, calmSum: 0, safe: 99, red: Infinity, tail: 0, block: 0, pavement: 0, wild: 0, reverse: 0, steered: 0, walked: 0, ran: 0, jam: 0, busLane: false,
    begin(first: boolean) { Object.assign(f, { tut: first, moved: 0, passed: 0, left: Infinity, open: 0, served: false, still: 0, calm: 0, calmSum: 0, safe: 99, block: 0, pavement: 0, wild: 0, reverse: 0, jam: 0, red: Infinity, steered: 0, walked: 0, ran: 0 }); odo0 = g.bus.odo; doorStop = -1; nextWas = g.shift.next; },
    tick(dt: number) {
      const b = g.bus, r = g.shift.route; f.drive = g.mode === 'drive'; f.walk = g.mode === 'walk'; if (!f.drive && !f.walk) return;
      f.T += dt; f.safe += dt; f.old = finished();
      if (f.walk) { const v = g.me.speed; if (v > 0.6) f.walked += dt; if (v > 5) f.ran += dt; f.calm = 0; f.jam = 0; return; }
      const v = Math.abs(b.speed), inp = g.input; f.v = v; f.moved = b.odo - odo0; f.still = v < 0.3 ? f.still + dt : 0; f.reverse = b.speed < -0.5 ? f.reverse + dt : 0; if (v > 1.5 && Math.abs(inp.steer) > 0.12) f.steered += dt;
      if (Math.abs(b.acc) > 4.2 || Math.abs(b.lat) > 2.2 || (Math.abs(b.yaw) > 0.14 && v > 2.5) || Math.abs(b.slide) > 0.8) f.safe = 0;
      // pushing against something: the bus stays within a few metres of where the pushing began
      const push = b.doorF < 0.05 && !b.hold && (inp.throttle > 0.4 || inp.brake > 0.4); if (Math.hypot(b.x - ax, b.z - az) > 5) { ax = b.x; az = b.z; f.jam = 0; } else if (push) f.jam += dt; else if (v < 0.1 && inp.throttle < 0.05) f.jam = Math.max(0, f.jam - dt * 0.4);
      if (r && r.stops.length) {
        if (g.shift.next !== nextWas) { f.passed += Math.max(0, g.shift.next - nextWas); nextWas = g.shift.next; f.left = 0; f.open = 0; f.served = false; } else f.left += dt;
        const s = (f.stop = w.stops[r.stops[Math.min(g.shift.next, r.stops.length - 1)]]), dx = b.x - s.bx, dz = b.z - s.bz, sn = Math.sin(s.heading), cs = Math.cos(s.heading), a = b.heading - s.heading, ang = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
        f.togo = -(dx * sn + dz * cs); f.wide = dz * sn - dx * cs; f.near = Math.abs(f.wide) < 14 && ang < 0.9 && Math.abs(f.togo) < 400; f.good = Math.abs(f.togo) < 2.2 && Math.abs(f.wide) < 0.85 && ang < 0.14; f.ready = Math.abs(f.togo) < 4.5 && Math.abs(f.wide) < 1.6 && ang < 0.3; f.reach = Math.abs(f.togo) < 9 && Math.abs(f.wide) < 3.2 && ang < 0.7;
        if (f.reach && b.doorF > 0.5) { f.open += dt; doorStop = s.id; } else if (doorStop === s.id && b.doorF < 0.05 && f.open > 0) f.served = true;
      } else { f.stop = null; f.togo = Infinity; f.near = f.good = f.ready = f.reach = f.served = false; }
      if ((slow -= dt) <= 0) { slow = 0.3; around(0.3); }
      const easy = v > 5 && f.safe > 3 && f.block === 0 && f.pavement === 0 && f.red > 60 && (f.togo > 110 || f.togo < -20) && b.doorF < 0.05; f.calm = easy ? f.calm + dt : 0; if (easy) f.calmSum += dt;
    },
  };
  function finished() { for (const k in g.save.routes) if (g.save.routes[k].stars > 0) return true; return false; }
  /** The dearer looks: road, lights, what is in front. */
  function around(dt: number) {
    const b = g.bus, v = f.v, nose = b.spec.wheelbase / 2 + b.spec.frontOverhang, e = w.nearestEdge(b.x, b.z, 12, b.heading, b.y); f.red = Infinity; f.busLane = false; f.wild = e ? 0 : f.wild + dt;
    if (e) {
      const back = Math.cos(e.heading - b.heading) < 0, d = back ? -1 : 1, line = back ? e.edge.sa : e.edge.sb; f.busLane = e.edge.busLane && !back && e.side > e.edge.width / 2 - 4.6;
      if (line >= 0) { const m = (back ? e.s - line : e.edge.len - line - e.s) - nose; if (m > -2 && w.signalState(back ? e.edge.a : e.edge.b, d === 1 ? e.heading : e.heading + Math.PI) !== 'green') f.red = Math.max(0, m); }
    }
    f.pavement = w.surface(b.x, b.z, b.y) !== 'road' ? f.pavement + dt : 0;
    let hit = false; if (v < 4 && f.red > 40 && b.doorF < 0.05 && !(f.reach && v < 1)) {
      for (const c of g.traffic.cars) { b.toLocal(c.x, c.z, loc); if (loc.z > nose && loc.z < nose + 9 && Math.abs(loc.x) < 1.7 && Math.abs(c.speed) < 0.5) { hit = true; break; } }
      if (!hit) for (const d of [2.5, 5.5]) { const s = Math.sin(b.heading), c = Math.cos(b.heading); if (g.peds.near(b.x + s * (nose + d), b.z + c * (nose + d), 1.5)) { hit = true; break; } }
    }
    f.block = hit ? f.block + dt : 0; const cap = e ? e.edge.speed / 3.6 : 14; let slow = false; if (v > 1 && v < cap * 0.72 && f.red > 70 && f.togo > 90) for (const c of g.traffic.cars) { if (c.police || c.speed < 0.8 || c.speed > cap * 0.7 || Math.cos(c.heading - b.heading) < 0.8) continue; b.toLocal(c.x, c.z, loc); if (loc.z > nose && loc.z < nose + 22 && Math.abs(loc.x) < 1.8) { slow = true; break; } } f.tail = slow ? f.tail + dt : Math.max(0, f.tail - dt * 1.5);
  }
  const E = g.events; E.on('bus:brake', (e) => { if (e.hard > 0.4) f.safe = 0; }); E.on('bus:bump', () => { f.safe = 0; }); E.on('offence', () => { f.safe = Math.min(f.safe, 1); });
  return f;
}

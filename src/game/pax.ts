// The passengers of the player's bus: waiting, flagging, queueing, tapping, riding, ringing, stepping off, and the one who comes running.
import * as THREE from 'three';
import type { BusStop, RouteDef } from '../core/types';
import { clamp, damp, lerp } from '../core/shared';
import type { Game, Pax } from './api';
import { arrived, left, newFolk, pickKind, walk, type Folk } from './pax/folk';
import { createInside } from './pax/inside';
import { KERB, gate, hash, hasShelter, local, makePlans, pavement, places, slot, world, type Plan } from './pax/stop';
import { createShock } from './pax/shock';
import { createTalk } from './pax/talk';

/** One stop with the doors open, until the bus rolls away. */
interface Exchange { plan: Plan; t: number; total: number; hid: Folk[] /* counted riders who get off */; offT: number; hidT: number; inT: number; ahead: Folk | null; ran: boolean; fin: boolean; full: boolean; pace: number; edgeF: number; edgeR: number }

export function createPax(g: Game): Pax {
  const low = g.quality.tier === 'low', MAX = low ? 20 : 30, RIDE = low ? 10 : 22, SEE = low ? 110 : 170, W = g.world;
  let plans: Plan[] = [], route: RouteDef | null = null, inside = createInside(g.bus.model), X: Exchange | null = null, slowT = 0, bumpT = -9, served = -1, lx = 0, lz = 0, vx = 0, vz = 0;
  const on: Folk[] = [], street: Folk[] = [], leaving: Folk[] = [], talk = createTalk(g, () => shock.hit(1, on, 'sharp_turn')), shock = createShock(g, talk), B = new THREE.Matrix4(), v3 = new THREE.Vector3(), uv = { u: 0, l: 0 }, pt = { x: 0, z: 0 }, spot = { x: 0, y: 0, z: 0, hd: 0 }, push = { x: 0, z: 0, nx: 0, nz: 0, hit: null as never }, view = new THREE.Vector3();
  if (W.stops.length) pavement(W, W.stops[0]); // measures all pavements once, while the game still loads
  const drop = <T>(a: T[], x: T) => { const i = a.indexOf(x); if (i >= 0) a.splice(i, 1); }, free = (p: Folk) => { if (p.h) { g.crowd.free(p.h); p.h = null; } }, rain = () => g.env.rain > 0.12;
  const drawn = () => { let n = 0; for (const p of on) if (p.h) n++; for (const p of street) if (p.h) n++; return n; }, draw = (p: Folk) => { if (!p.h && drawn() < MAX) p.h = g.crowd.spawn(p.kind, p.seed); };
  const cap = () => g.bus.spec.seats + g.bus.spec.stand;

  // ---- frames
  function frame() { const m = g.bus.model.group, body = m.children[0]; body.updateMatrix(); B.multiplyMatrices(m.matrixWorld, body.matrix); }
  const boardY = (x: number, wy: number, z: number) => { const e = B.elements; return wy - e[1] * x - e[9] * z - e[13]; };
  function toBus(p: Folk) { g.bus.toLocal(p.x, p.z, pt); p.y = boardY(pt.x, p.y, pt.z); p.x = pt.x; p.z = pt.z; p.hd -= g.bus.heading; p.aboard = true; }
  function toStreet(p: Folk) { v3.set(p.x, p.y, p.z).applyMatrix4(B); p.x = v3.x; p.z = v3.z; p.y = v3.y; p.hd += g.bus.heading; p.aboard = false; p.turn = p.hd; }
  const ground = (x: number, z: number, ref: number) => W.groundY(x, z, ref + 0.3);
  /** Where the pavement begins beside a door, in metres from the middle of the bus; 0 = nothing but road. */
  function edge(z: number) { for (let x = 1.35; x < 4; x += 0.08) { g.bus.toWorld(x, 0, z, v3); if (ground(v3.x, v3.z, g.bus.y) > g.bus.y + 0.08) return x; } return 0; }
  /** The step between street and floor. dir -1 = climbing in. */
  function step(e: number, z: number, dir: 1 | -1, out: number[]) {
    const retro = inside.model.kind === 'retro', road = g.bus.y, walkY = road + 0.15, f = inside.floor(z), a: [number, number][] = [[retro ? 0.74 : 0.98, f]]; if (retro) a.push([1.02, 0.6]);
    if (e && e < 1.7) a.push([Math.max(1.4, e + 0.02), boardY(1.5, walkY, z)]); else { a.push([1.18, retro ? 0.5 : f], [1.42, boardY(1.45, road, z)]); if (e) a.push([e - 0.1, boardY(e, road, z)], [e + 0.1, boardY(e, walkY, z)]); }
    if (dir > 0) for (const [x, y] of a) out.push(x, y, z); else for (let i = a.length - 1; i >= 0; i--) out.push(a[i][0], a[i][1], z);
  }

  // ---- the stop
  function setUp(p: Plan, now = false) { // people appear when the bus is still far away, a few at a time so that no frame stumbles
    const s = p.stop, wet = rain(), seed = hash(s.id, p.n, Math.floor(g.env.hour)); p.shelter = hasShelter(W, s); p.line = pavement(W, s); p.phase = 'wait'; const where = places(W, s, p.shelter, p.n, seed, wet); p.here = [];
    trim(Math.max(low ? 5 : 8, MAX - p.n - p.runners - street.length));
    for (let k = 0; k < p.n; k++) {
      const r = hash(seed, k, 5) / 4294967296, f = newFolk(pickKind(g.env.hour, r), hash(seed, k, 9) & 0xfffff), q = where[k]; if (q) { world(s, q.u, q.l, pt); f.hd = q.hd; f.y = s.y + q.y; f.rest = q.sit ? 'sit' : f.r < 0.45 ? 'phone' : f.r < 0.62 ? 'queue' : 'idle'; } else { world(s, 6 + (k % 5) * 0.9, 5.6 + (k % 3) * 0.8, pt); f.hd = s.heading - 1.57; f.y = s.y; }
      f.x = pt.x; f.z = pt.z; f.turn = f.hd; if (!q?.dry) f.y = ground(f.x, f.z, s.y); street.push(f); p.here.push(f); if (now) draw(f);
    }
  }
  function take(p: Plan) { for (const f of p.here ?? []) { free(f); drop(street, f); } p.here = null; }
  function flag(p: Plan) { // two or three step to the kerb and put an arm out
    p.phase = 'flag'; const H = p.stop.heading - 1.57, at = [gate(4.5), gate(2.9), 5.6], n = Math.min(p.here!.length, p.here!.length > 5 ? 3 : 2), order = p.here!.slice().sort((a, b) => reach(p, a) - reach(p, b));
    for (let k = 0; k < n; k++) { const f = order[k]; f.st = 'flag'; f.turn = H - 0.4; way(p, f, at[k], KERB); } talk.say('flag_bus', order.slice(0, n), true);
  }
  const reach = (p: Plan, f: Folk) => { local(p.stop, f.x, f.z, uv); return Math.hypot(uv.u - gate(p.doorU), (uv.l - KERB) * 0.8) + (f.st === 'flag' ? -4 : f.rest === 'sit' ? 1.5 : 0); };
  /** Walk to a point of the stop without going through the bench or a bollard. */
  function way(p: Plan, f: Folk, u: number, l: number) {
    local(p.stop, f.x, f.z, uv); const u0 = uv.u, l0 = uv.l; f.path.length = 0; f.at = 0; const to = (a: number, b: number) => { world(p.stop, a, b, pt); f.path.push(pt.x, 0, pt.z); };
    if (l0 > 4.6 && l < 4.6 && Math.abs(u - u0) > 0.5) to(lerp(u0, u, 0.12), 4.3); if (l0 < 2.9 && l > 2.95) to(gate(u0), 3.1); if (l < 2.9 && l0 > 3) to(u, 3.12); to(u, l); f.gx = u; f.gz = l;
  }
  function form(p: Plan) { p.phase = 'form'; p.here!.sort((a, b) => reach(p, a) - reach(p, b)); p.here!.forEach((f, k) => { f.st = 'line'; f.col = (k & 1) as 0 | 1; f.gx = 1e9; }); }
  /** Keep everybody walking to the place that is theirs now. */
  function settle(p: Plan) {
    const ranks = [0, 0]; p.here!.forEach((f, k) => { if (f.st !== 'line') return; slot(p.doorU, k, k < 2 ? 0 : ranks[f.col]++, f.col, uv); const u = uv.u + (k > 1 ? (f.r - 0.5) * 0.22 : 0), l = uv.l; if (Math.abs(u - f.gx) + Math.abs(l - f.gz) > 0.05) way(p, f, u, l); });
  }
  function stopped(p: Plan) { // the bus stands: the queue moves to where the door really is
    const b = g.bus; b.toWorld(1.25, 0, inside.fz, v3); local(p.stop, v3.x, v3.z, uv); const u = clamp(uv.u, -9, 16); if (Math.abs(u - p.doorU) < 0.12) return; const far = Math.abs(u - 4.55) > 2.5 && Math.abs(u - p.doorU) > 2; p.doorU = u;
    if (far) { const some = p.here!.filter((f) => u > 4.55 || f.kind === 'student_f' || f.kind === 'office_m'); some.forEach((f) => { if (f.r < 0.3) f.cross = 0.9; }); talk.say('overshoot', some, true, true); }
  }
  function giveUp(p: Plan, quiet = false) { // it drove past
    p.phase = 'gone'; const all = p.here!; p.here = null; p.n = 0; for (const f of all) if (f.st === 'fall') f.gz = 0; else { f.st = 'away'; f.cross = 2.2 + f.r * 2.5; f.path.length = f.at = 0; f.t = 0; f.turn = Math.atan2(g.bus.x - f.x, g.bus.z - f.z); } if (!quiet) talk.say('missed_bus', all, true, true);
  }
  /** Off along the pavement, mostly back the way the bus came: the queue stands on the other side. */
  function sendOff(p: Plan, f: Folk) {
    f.st = 'away'; f.t = 0; const dir = f.r < 0.7 ? -1 : 1, s = p.stop, off = (f.r * 7 % 1 - 0.5) * 0.9; local(s, f.x, f.z, uv); const u0 = uv.u; f.path.length = f.at = 0; const to = (u: number, l: number) => { world(s, u, l, pt); f.path.push(pt.x, 0, pt.z); };
    if (dir < 0) { to(u0 - 0.25, 3.05); if (u0 > -4.6) to(-4.9, 3.3); } else { to(gate(u0), 3.15); const l = p.shelter ? 4.52 : 5.7; to(u0 + 0.9, l); if (u0 < 4.8) to(4.9, l); }
    const P = p.line ?? pavement(W, s), from = Math.max(8, Math.abs(u0) + 3); for (let d = from; d < 64; d += 4) { if (!P.at(d * dir, pt)) break; const x = pt.x + Math.cos(s.heading) * off, z = pt.z - Math.sin(s.heading) * off; if (W.pushOut(x, z, s.y, 0.3, push as never) && (push.hit as unknown) === 'building') break; f.path.push(push.x, 0, push.z); }
  }
  function runners(p: Plan) { // from behind, along the pavement, timed to arrive a little after the last one tapped
    X!.ran = true; const s = p.stop, eta = p.here!.length * X!.pace + 5;
    for (let k = 0; k < p.runners; k++) {
      const f = newFolk(pickKind(g.env.hour, hash(s.id, k, 77) / 4294967296), hash(s.id, k, 78) & 0xfffff); f.ran = true; f.st = 'run'; f.pace = 3.5 * (f.pace / 1.3); let D = Math.min(35, f.pace * eta) + k * 1.8 - 5; const u1 = p.doorU - 1.2;
      while (D > 8 && !clearTo(p, -D)) D -= 3; f.path.length = f.at = 0; for (let d = D; d > 7; d -= 3) { p.line!.at(-d, pt); W.pushOut(pt.x, pt.z, s.y, 0.3, push as never); f.path.push(push.x, 0, push.z); }
      const to = (u: number, l: number) => { world(s, u, l, pt); f.path.push(pt.x, 0, pt.z); }; if (u1 > -4) to(-5, 3.35); to(u1 - k * 0.8, 3.2); f.x = f.path[0]; f.z = f.path[2]; f.y = s.y; f.hd = f.turn = s.heading; f.v = f.pace; if (drawn() >= MAX) trim(shownRiders() - 1); street.push(f); draw(f);
    }
  }
  const clearTo = (p: Plan, d: number) => { if (!p.line!.at(d, pt)) return false; const x = pt.x, z = pt.z; if (W.surface(x, z, p.stop.y) === 'water') return false; world(p.stop, -5, 3.4, pt); return W.clear(x, z, pt.x, pt.z); };

  // ---- riders
  const shownRiders = () => { let n = 0; for (const p of on) if (p.h) n++; return n; };
  /** Small = easy to see from outside, or about to walk through the picture. */
  const rank = (p: Folk) => p.st !== 'ride' ? -90 : (p.dest <= upcoming() ? -40 : 0) + (p.seat >= 0 ? p.seat : p.stand >= 0 ? 14 + p.stand : 200);
  function trim(n: number) { let k = shownRiders(); while (k-- > n) { let w: Folk | null = null, r = -50; for (const p of on) if (p.h && rank(p) > r) { r = rank(p); w = p; } if (!w) return; free(w); } }
  function fill(n: number) { if (shownRiders() >= n) return; let w: Folk | null = null, r = 190; for (const p of on) if (!p.h && p.st === 'ride' && rank(p) < r) { r = rank(p); w = p; } if (w) draw(w); }
  const taken = (k: 'seat' | 'stand', i: number) => on.some((p) => p[k] === i);
  function findPlace(p: Folk) { // window seats first, old people downstairs, some like to stand for one stop. Aunties not at the left window: the market trolley at their side would go through the wall
    p.seat = p.stand = -1; const S = inside.seats, old = p.card === 'senior' || p.kind === 'kid'; let n = 0, pick = -1; const want = 1 + Math.floor(p.r * 5);
    if (old || p.dest > upcoming() + 1 || p.r > 0.4) for (const down of old ? [true, false] : [false]) { if (n) break; for (let i = 0; i < S.length && n < want; i++) if ((!down || S[i].y < 2) && !(p.kind === 'auntie' && S[i].x > 0.6) && !inside.wheel[i] && !taken('seat', i)) { pick = i; n++; } }
    if (pick >= 0) p.seat = pick; else for (let i = 0; i < inside.stands.length; i++) if (!taken('stand', i)) { p.stand = i; break; } p.rest = p.seat >= 0 ? 'sit' : p.r > 0.62 ? 'phone' : 'hold';
  }
  const placeOf = (p: Folk) => (p.seat >= 0 ? inside.seats[p.seat] : p.stand >= 0 ? inside.stands[p.stand] : null);
  function toPlace(p: Folk) { const s = placeOf(p); p.st = 'in'; p.path.length = p.at = 0; p.pace = 1.25; inside.way(p.x, p.y, p.z, s ?? { x: 0.05, y: inside.floor(-3), z: -3, hd: 1.4 }, p.path); }
  function toExit(p: Folk) { p.st = 'exit'; p.side = p.z > inside.rz || p.y > 2 ? 1 : -1; p.gx = 1e9; p.pace = 1.35; if (p.seat < 0 && p.stand < 0) p.y = inside.floor(p.z); if (!leaving.includes(p)) leaving.push(p); }
  const far = (p: Folk) => Math.abs(p.z - inside.rz) + Math.abs(p.x) + (p.y > 2 ? 9 : 0) + (p.seat >= 0 ? 0.6 : 0);
  function chooseStop(i: number, r: number) { // three or four stops on average, never too many for one door
    const end = route ? route.stops.length - 1 : i; let j = i + 1; while (j < end && r > 0.24) { r = (r - 0.24) / 0.76; j++; } while (j < end && on.reduce((n, p) => n + +(p.dest === j), 0) >= 9) j++; return Math.min(end, Math.max(j, i + 1));
  }
  function tapped(p: Folk) {
    drop(street, p); on.push(p); self.aboard++; g.bus.cab.tap?.(); g.events.emit('pax:tap', { kind: p.card, ok: true }); g.events.emit('pax:board', { count: 1, total: self.aboard }); p.dest = chooseStop(X!.plan.i, (p.seed % 997) / 997); findPlace(p); toPlace(p);
    if (p.ran) { talk.say('thank_you', p, false, true); p.ran = false; } // the shift gives the points
    else if (p.r < 0.4) talk.say(g.shift.late > 75 ? 'board_complain_late' : 'board_greet', p); else if (self.aboard > cap() * 0.9) talk.say('full_bus', on);
  }
  function swap() { // another bus: same people, new seats
    inside = createInside(g.bus.model); for (const p of street.slice()) if (p.aboard) { free(p); drop(street, p); } leaving.length = 0; for (const p of on) p.seat = p.stand = -1; for (const p of on) { findPlace(p); sitDown(p); if (!placeOf(p)) free(p); }
  }
  function sitDown(p: Folk) { p.st = 'ride'; p.v = 0; p.path.length = p.at = 0; const s = placeOf(p); if (s) { p.x = s.x; p.y = s.y; p.z = s.z; p.hd = p.turn = s.hd; } }

  // ---- doors open
  const upcoming = () => Math.max(Math.min(g.shift.next, plans.length - 1), served + 1);
  function begin(stop: BusStop, last: boolean) {
    let i = -1; plans.forEach((p, k) => { if (p.stop === stop && (i < 0 || Math.abs(k - g.shift.next) < Math.abs(i - g.shift.next))) i = k; });
    const p = plans[i] ?? { i, stop, n: 0, runners: 0, bell: 0, here: [], line: null, shelter: false, phase: 'wait', doorU: 4.55, rung: true, served: false }; if (!p.here) setUp(p, true); if (last) p.n = 0;
    if (p.phase !== 'form') form(p); stopped(p); p.rung = true; for (const f of on) if ((last || f.dest <= i) && f.st !== 'exit' && f.h) { f.dest = i; toExit(f); }
    const hid = on.filter((f) => !f.h && f.st !== 'exit' && (last || f.dest <= i)), z = inside, grade = Math.abs(p.doorU - 4.55);
    X = { plan: p, t: 0, total: leaving.length + hid.length + p.here!.length, hid, offT: 0.1, hidT: 0.6, inT: leaving.length ? 0.7 : 0.1, ahead: null, ran: p.runners === 0, fin: false, full: false, pace: grade < 1 ? 0.52 : grade < 3 ? 0.58 : 0.68, edgeF: edge(z.fz), edgeR: edge(z.rz) };
  }
  function alighted(p: Folk) { drop(on, p); self.aboard--; g.events.emit('pax:alight', { count: 1, total: self.aboard }); }
  function exchange(dt: number) {
    const x = X!, b = g.bus, p = x.plan, line = p.here!; if (Math.abs(b.speed) > 1.2) { rollAway(); return; }
    if (!b.doorsWant) { shut(x); return; } x.t += dt; x.offT -= dt; x.hidT -= dt; x.inT -= dt;
    // off through the back
    const h = leaving[0], many = leaving.length + x.hid.length;
    if (h && b.doorR > 0.55 && x.offT <= 0 && h.st === 'exit' && Math.abs(h.x - 0.84) < 0.2 && Math.abs(h.z - inside.rz) < 0.25) { leaving.shift(); x.offT = many > 14 ? 0.42 : 0.6; h.st = 'out'; h.path.length = h.at = 0; step(x.edgeR, inside.rz + (h.r - 0.5) * 0.3, 1, h.path); h.path.push(Math.max(x.edgeR, 1.8) + 0.45, boardY(2.4, x.edgeR ? b.y + 0.15 : b.y, inside.rz), inside.rz + (h.r - 0.5) * 0.4); alighted(h); street.push(h); if (h.r < 0.35) talk.say('thank_you', h); }
    if (x.hid.length && b.doorR > 0.55 && x.hidT <= 0) { x.hidT = clamp(6 / x.hid.length, 0.14, 0.5); alighted(x.hid.pop()!); }
    // on through the front
    const f = line[0], a = x.ahead; x.full = self.aboard >= cap();
    if (f && !x.full && b.doorF > 0.6 && x.inT <= 0 && f.st === 'line' && f.cross <= 0 && (arrived(f) || left(f) < 0.6) && !(a && (a.st === 'door' || a.st === 'tap') && (a.x > 1.75 || a.t > 0.4))) {
      line.shift(); f.after = a; x.ahead = f; x.inT = x.pace; toBus(f); f.st = 'door'; f.pace = 1.45; f.path.length = f.at = 0; const z = inside.fz + (f.r - 0.5) * 0.16; step(x.edgeF, z, -1, f.path); f.path.push(inside.tap.x, inside.tap.y, inside.tap.z);
    }
    if (!x.ran && line.length <= 4 && x.t > 1.5) runners(p);
    if (!x.fin) { const busy = leaving.length + x.hid.length + (x.full ? 0 : line.length) + street.reduce((n, s) => n + +(s.aboard), 0) + (a && a.st === 'in' && a.z > inside.fz - 0.8 ? 1 : 0); self.progress = x.total ? clamp(1 - (busy - 0.4) / (x.total + 0.6), 0.02, 1) : 1; if (busy === 0 && x.t > 0.9) { x.fin = true; self.progress = 1; if (x.full && line.length) talk.say('full_bus', on); } }
  }
  /** Doors closing in somebody's face: inside goes in, outside steps back. */
  function shut(x: Exchange) {
    for (const f of street.slice()) if (f.aboard && f.st === 'door' && f.x > 1.4) { toStreet(f); f.st = 'line'; f.cross = 1.4; f.after = null; f.gx = 1e9; x.plan.here!.unshift(f); if (x.ahead === f) x.ahead = null; talk.say('long_wait_door', f, true); }
  }
  function rollAway() {
    const p = X!.plan; let said = false; X = null; self.progress = 0; p.served = true; served = Math.max(served, p.i);
    for (const f of street) if (f.st === 'run') { f.st = 'away'; f.cross = 3 + f.r; f.path.length = f.at = 0; f.turn = g.bus.heading; said ||= talk.say('missed_bus', f, true, true); }
    if (p.here!.length) giveUp(p, said); p.here = null; for (const f of on) if (f.dest <= p.i) f.dest = p.i + 1; self.wantOff = 0;
  }

  // ---- a few times a second
  function look() {
    const b = g.bus, cam = g.camera, t = upcoming(); cam.getWorldDirection(view);
    for (let k = served; k < plans.length; k++) { const p = plans[k]; if (!p || p === X?.plan) continue; const d = Math.hypot(b.x - p.stop.bx, b.z - p.stop.bz);
      if (!p.here) { if (k >= t && k < t + 3 && !p.served && p.phase !== 'gone' && d < SEE && (d < 60 || g.stream.ready(p.stop.x, p.stop.z, 20))) setUp(p); continue; }
      let few = 3; for (const f of p.here) if (!f.h && few-- > 0) draw(f);
      if (d > SEE + 40) { take(p); p.phase = 'wait'; continue; } if (!p.here.length) continue;
      local(p.stop, b.x, b.z, uv); const u = uv.u, l = uv.l, v = Math.abs(b.speed), coming = u < 3 && Math.abs(l) < 14 && Math.cos(b.heading - p.stop.heading) > 0.3;
      if (p.phase === 'wait' && coming && u > -50 && v > 0.4) flag(p); if (p.phase !== 'form' && Math.abs(l) < 7 && (u > -17 || (u > -24 && v < 1)) && u < 12) form(p);
      if (p.phase === 'form') { if (v < 0.3 && Math.hypot(u, l) < 14) stopped(p); else if (u > 34 || (u > 14 && k < t)) giveUp(p); }
    }
    const next = plans[t]; let n = 0; if (next && next !== X?.plan) {
      for (const p of on) { if (p.dest < t) p.dest = t; if (p.dest === t) n++; } const d = g.shift.along > 0 ? route!.stopS[t] - g.shift.along : Math.hypot(b.x - next.stop.bx, b.z - next.stop.bz);
      if (n && !next.rung && !X && d < next.bell && d > 4 && b.speed > 2) { next.rung = true; g.events.emit('pax:bell', {}); if (next.bell > 225) talk.say('bell', on); }
      self.wantOff = next.rung ? n : 0; if (next.rung && !X) for (const p of on) if (p.dest === t && p.st === 'ride' && p.h && d < (p.y > 2 ? 150 : 40 + p.r * 45) && leaving.length < 9) toExit(p);
    } else self.wantOff = X ? leaving.length + X.hid.length : 0;
    for (let i = 1; i < leaving.length; i++) if (far(leaving[i]) < far(leaving[i - 1]) - 0.9) { const p = leaving[i]; leaving[i] = leaving[i - 1]; leaving[i - 1] = p; } // clearly nearer goes first; no pushing at the door
    // who is drawn
    if (!X && b.doorF < 0.05 && Math.abs(b.speed) > 3) { const room = Math.min(RIDE, MAX - street.length); trim(room); fill(room); const s = on.find((p) => p.st === 'ride' && p.seat < 0 && p.r > 0.3 && p.dest > t); if (s) { const was = s.stand; s.stand = -1; findPlace(s); if (s.seat < 0) s.stand = was; else if (s.h) toPlace(s); else sitDown(s); } }
    for (const p of street.slice()) if (p.st === 'away' && p.cross <= 0) { const dx = p.x - cam.position.x, dz = p.z - cam.position.z, d = Math.hypot(dx, dz), behind = dx * view.x + dz * view.z < 0; p.t += 0.2; if (d > 75 || (behind && d > 6 && p.t > 3) || (arrived(p) && (d > 45 || p.t > 60)) || !p.h) { free(p); drop(street, p); } }
  }
  /** The bus on the pavement: people jump clear, land on their backside, and have an opinion. */
  function dodge(p: Folk) {
    const b = g.bus, f = b.spec.wheelbase / 2 + b.spec.frontOverhang, r = b.spec.wheelbase / 2 + b.spec.rearOverhang; b.toLocal(p.x, p.z, pt); if (Math.abs(pt.x) > 1.55 || pt.z > f + 0.35 || pt.z < -r - 0.3) return; const v = Math.abs(b.speed), side = pt.x >= 0 ? 1 : -1;
    b.toWorld(side * (v > 1.5 ? 2.3 : 1.6), 0, pt.z, v3); W.pushOut(v3.x, v3.z, p.y, 0.3, push as never); p.x = push.x; p.z = push.z; p.path.length = p.at = 0; p.gx = 1e9; if (p.st === 'away') p.cross = Math.max(p.cross, 0.4); else if (v > 1) p.cross = Math.max(p.cross, 1.2); if (v < 2.8 /* as in peds.ts */ || p.st === 'fall') return;
    p.t = 2.4; p.ran = false; p.hd = p.turn = Math.atan2(b.x - p.x, b.z - p.z); p.v = 0; p.gz = p.st === 'line' || p.st === 'flag' || p.st === 'spot' ? 1 : 0; /* goes back to the queue */ p.st = 'fall'; if (g.time - bumpT < 2) return; // one accident, however many jumped
    bumpT = g.time; g.events.emit('bus:bump', { speed: v, what: 'person', x: p.x, z: p.z }); talk.say('crash_person_near', p, true, true);
  }

  // ---- everybody, every step
  function moveRider(p: Folk, dt: number) {
    if (p.st === 'ride') { const s = placeOf(p); if (s) { p.x = damp(p.x, s.x, 7, dt); p.z = damp(p.z, s.z, 7, dt); p.y = s.y; p.turn = s.hd; } walk(p, dt, 0); return; }
    if (p.st === 'in') { walk(p, dt, p.pace); if (arrived(p)) { p.st = 'ride'; if (!placeOf(p)) free(p); } return; }
    const i = leaving.indexOf(p); if (i < 0) return; let q = 0; for (let j = 2; j < i; j++) if (leaving[j].side === p.side) q++; inside.exit(i, p.side, q, spot);
    const stairs = p.y > inside.floor(p.z) + 0.12 && (p.y < 2.3 || !arrived(p)), seated = p.seat >= 0 || Math.abs(p.x) > 0.5 && Math.abs(p.z - inside.rz) > 0.5;
    if ((Math.abs(spot.x - p.gx) + Math.abs(spot.z - p.gz) > 0.05) && (p.gx > 1e8 || arrived(p) || (!stairs && !seated))) { p.gx = spot.x; p.gz = spot.z; p.path.length = p.at = 0; if (Math.abs(p.z - inside.rz) < 0.3 && p.y < 2 && i < 2) p.path.push(spot.x, spot.y, spot.z); else inside.way(p.x, p.y, p.z, spot, p.path); p.seat = p.stand = -1; }
    p.turn = spot.hd; walk(p, dt, p.pace);
  }
  function movePerson(p: Folk, dt: number) {
    if (p.st === 'door') { const a = p.after, near = a && (a.st === 'tap' || a.st === 'door' || a.st === 'in') && Math.hypot(a.x - p.x, a.z - p.z) < 0.52 && (a.x < p.x || a.st === 'in'); walk(p, dt, near ? 0 : p.pace); if (arrived(p)) { p.st = 'tap'; p.after = null; const cab = g.view === 'cockpit'; p.turn = cab ? 0.35 : inside.tap.hd; p.t = cab ? 0.36 : 0.16; // the driver sees another card reader than the street does
      if (p.bad) { p.t = 1; g.events.emit('pax:tap', { kind: p.card, ok: false }); g.bus.cab.tap?.(); } } return; }
    if (p.st === 'tap') { walk(p, dt, 0); if ((p.t -= dt) <= 0) tapped(p); return; }
    if (p.st === 'out') { walk(p, dt, 1.35); if (arrived(p)) { toStreet(p); p.pace = 1.25 + p.r * 0.2; sendOff(X?.plan ?? plans[Math.max(0, served)], p); } return; }
    if (p.st === 'fall') { if ((p.t -= dt) <= 0) { p.cross = 2; p.st = p.gz ? 'line' : 'away'; p.gx = 1e9; } return; }
    if (p.cross > 0) { p.cross -= dt; walk(p, dt, 0); if (p.cross <= 0 && p.st === 'away') { sendOff(nearPlan(p), p); p.pace = 1.2; } return; }
    const y = p.y, was = p.v, hurry = p.st === 'line' ? (left(p) > 2 ? 1.75 : 1.3) : p.st === 'flag' ? 1.5 : p.pace; walk(p, dt, p.st === 'line' ? hurry * (0.85 + 0.15 * (p.pace / 1.3)) : hurry); if (p.v > 0 || was > 0) { const to = ground(p.x, p.z, y); p.y = p.v > 0 ? damp(y, to, 16, dt) : to; } // paths in the street carry no height
    if (p.st === 'run' && arrived(p) && X) { p.st = 'line'; p.pace = 1.3; p.gx = 1e9; p.col = 0; X.plan.here!.push(p); }
  }
  const nearPlan = (p: Folk) => { let b = plans[0], d = 1e9; for (const q of plans) { const e = Math.hypot(q.stop.x - p.x, q.stop.z - p.z); if (e < d) { d = e; b = q; } } return b; };
  function show(p: Folk) {
    const h = p.h; if (!h) return; const moving = p.v > 0.12;
    if (p.aboard) {
      const stand = p.st === 'ride' ? (p.seat >= 0 ? 0 : 1) : p.st === 'in' || p.st === 'exit' ? 0.6 : 0, k = stand * (0.75 + p.r * 0.5), s = Math.sin(g.time * 1.9 + p.r * 9) * 0.012 * Math.min(1, Math.abs(g.bus.speed) / 5) * stand;
      v3.set(p.x + lx * k + s, p.y, p.z + lz * k).applyMatrix4(B); h.x = v3.x; h.y = v3.y; h.z = v3.z; h.heading = g.bus.heading + p.hd; h.umbrella = false;
      const stagger = stand === 1 ? Math.hypot(vx, vz) * k : 0; h.speed = moving ? p.v : stagger > 0.3 ? stagger : 0; const cab = g.view === 'cockpit';
      h.anim = p.st === 'ride' ? (p.seat >= 0 ? 'sit' : shock.down(p) ? 'fall' : stagger > 0.3 ? 'hold' : p.rest) : (cab ? p.st === 'tap' && p.hd > -0.9 : p.st === 'tap' || (p.st === 'door' && p.x < 1.25)) ? 'tap' : moving ? 'walk' : 'idle'; return;
    }
    h.x = p.x; h.y = p.y; h.z = p.z; h.heading = p.hd; h.speed = p.v; h.umbrella = rain() && p.brolly && !(p.rest === 'sit' && p.st === 'spot') && !roof(p);
    h.anim = p.st === 'fall' ? 'fall' : p.cross > 0 && !moving ? 'angry' : p.st === 'run' ? ((g.time * 0.7 + p.r) % 1 < 0.6 ? 'wave' : 'run') : moving ? 'walk' : p.st === 'flag' ? 'flag' : p.st === 'line' ? (p.r < 0.25 ? 'phone' : 'queue') : p.st === 'spot' ? p.rest : 'idle';
  }
  const roof = (p: Folk) => { for (const q of plans) if (q.shelter && Math.abs(q.stop.x - p.x) < 9 && Math.abs(q.stop.z - p.z) < 9) { local(q.stop, p.x, p.z, uv); return Math.abs(uv.u) < 4.6 && uv.l > 3.2 && uv.l < 6.2; } return false; };
  function lurch(dt: number) { // standing people hang on: thrown the other way, then back with a little too much
    const b = g.bus, k = 42, c = 7.5; vx += ((clamp(-b.lat * 0.055, -0.2, 0.2) - lx) * k - vx * c) * dt; vz += ((clamp(-b.acc * 0.058, -0.32, 0.32) - lz) * k - vz * c) * dt; lx += vx * dt; lz += vz * dt;
  }

  g.events.on('bus:bump', (e) => { if (e.what !== 'person' && e.what !== 'kerb' && e.speed > 3) shock.hit(2, on); });
  g.events.on('stop:missed', ({ stop }) => { for (const p of plans) if (p.stop === stop && p.here?.length && p !== X?.plan) giveUp(p); });

  function clear() { for (const p of on) free(p); for (const p of street) free(p); on.length = street.length = leaving.length = 0; plans = []; X = null; served = -1; self.aboard = self.wantOff = 0; self.progress = 0; talk.reset(); shock.clear(); lx = lz = vx = vz = 0; }
  const self = {
    aboard: 0, wantOff: 0, progress: 0,
    get done() { return !X || X.fin; },
    get runner() { let t = 0; for (const p of street) if (p.st === 'run') { const s = left(p) / p.pace + 0.6; if (!t || s < t) t = s; } return t; },
    waiting(stop: BusStop) { let n = 0; for (const p of plans) if (p.stop === stop && !p.served) n += p.here ? p.here.length : p.n; return n; },
    exchange(stop: BusStop, last: boolean) { if (X?.plan.stop === stop) return; if (X) rollAway(); if (!route) return; frame(); begin(stop, last); },
    near(x: number, z: number, r: number) { for (const p of street) if (!p.aboard && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) return true; return false; },
    reset() { clear(); route = null; },
    seatPos(i: number) { const s = inside.seats[i]; if (!s) return null; frame(); return new THREE.Vector3(s.x, s.y, s.z).applyMatrix4(B); },
    update(dt: number) {
      if (g.bus.model !== inside.model) swap(); if (g.shift.route !== route) { clear(); route = g.shift.route; if (route) plans = makePlans(W, route, g.env.hour); } if (!route) return;
      frame(); if ((slowT -= dt) <= 0) { slowT = 0.2; look(); talk.ride(0.2, on, self.aboard / cap(), on.reduce((n, p) => n + +(p.st === 'ride' && p.seat < 0 && p.z > -0.5), 0) > 4); }
      if (X) exchange(dt); lurch(dt); shock.update(dt, on, inside, B); for (const p of plans) if (p.here && p.phase === 'form') settle(p);
      const b = g.bus, risk = Math.abs(b.speed) > 0.05; for (let i = on.length - 1; i >= 0; i--) { const p = on[i]; moveRider(p, dt); show(p); }
      for (let i = street.length - 1; i >= 0; i--) { const p = street[i]; if (risk && !p.aboard && Math.abs(p.x - b.x) < 8 && Math.abs(p.z - b.z) < 8) dodge(p); if (p.st === 'line') { b.toWorld(1.3, 0, inside.fz, v3); p.turn = Math.atan2(v3.x - p.x, v3.z - p.z); } movePerson(p, dt); show(p); }
    },
  };
  return self;
}

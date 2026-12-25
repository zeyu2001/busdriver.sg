// A shift: one route from the first stop to the last. Timetable, how well you park, comfort (the kopi cup), points, and the ticket at the end.
import type { BusStop, RouteDef, ShiftResult } from '../core/types';
import { clamp } from '../core/shared';
import { stopName } from '../ui/dom';
import { perk } from './foot/perks';
import type { PropRef } from '../world/props';
import type { Car, Game, Objective, Shift } from './api';
import { SUMMONS } from './law';
import { createTrack, type Track } from './track';
import { blankTally, shiftNotes } from './shift/notes';

type Grade = 'zai' | 'steady' | 'can' | 'anyhow';
const POINTS: Record<Grade, number> = { zai: 100, steady: 70, can: 40, anyhow: 10 }, WORD: Record<Grade, string> = { zai: 'Zai stop', steady: 'Steady stop', can: 'Can lah', anyhow: 'Anyhow park' };
const FARE = { adult: 1.4, senior: 0.7, student: 0.6, nsf: 1 };
const REACH = { along: 9, across: 3.2, angle: 0.7 }, EARLY = 30, LATE = 30 /* the sign in the HUD uses the same numbers */, STEP = 10; // timetable points every 10 m
const bonus = (combo: number) => 1 + 0.25 * clamp(combo - 1, 0, 4);

/** Seconds from the start of the line to each 10 m of it, for a careful captain: about 30 km/h with lights and stops. Boarding is not in it: the clock waits for passengers. */
function timetable(t: Track): Float32Array {
  const n = Math.ceil(t.length / STEP) + 2, p = new Float32Array(n), at = (s: number, sec: number) => { p[clamp(Math.floor(s / STEP) + 1, 1, n - 1)] += sec; };
  for (const s of t.route.stopS) { at(s - STEP, 4); at(s + STEP, 3); } // braking, pulling out
  for (const l of t.lights) at(l.s, 3.5); // slowing and pulling off again; the wait itself is not counted
  for (let i = 1; i < n; i++) { const b = t.bend((i - 1) * STEP, i * STEP); p[i] += p[i - 1] + STEP / Math.min(12, b > 0.012 ? Math.sqrt(1.7 / b) : 99); }
  return p;
}

interface Kept { next: number; first: number; done: Shift['done']; score: number; combo: number; comfort: number; along: number; tally: ReturnType<typeof blankTally>; n: number[] }

export function createShift(g: Game): Shift {
  let track: Track | null = null, plan: Float32Array = new Float32Array(1), phase: 'off' | 'drive' | 'serve' | 'end' = 'off', first = 0, clock = 0, real = 0, moving = false, origin = 0;
  let light = 0, near = -1, scanT = 0, lostT = 0, lost = false, endT = 0, doneT = 0, openT = 0, hintT = 0, shut = false, part = 0, partT = 0, boarded = 0, sx = 0, sz = 0, runT = 0, odo0 = 0, beam: PropRef | null = null, jamT = 0;
  let slosh = 0, smooth = 0, sum = 0, sumT = 0, chain = 0, chainT = 0, closeT = 0, touchT = 0, shaves = 0, fares = 0, onTime = 0, pace = 0 /* speed when the braking began */, lateSaid = 0, ripple = { brake: 0, turn: 0 };
  let tally = blankTally(), before: Kept | null = null; const close = new Map<Car, number>(), loc = { x: 0, z: 0 }, q = { x: 0, y: 0, z: 0, heading: 0 }, rel = { along: 0, across: 0, angle: 0 }, ahead = { x: 0, z: 0, dist: 0 };

  const stopAt = (i: number): BusStop => g.world.stops[self.route!.stops[i]], count = () => self.route!.stops.length, here = () => stopName(stopAt(Math.min(self.next, count() - 1)).name);
  const planAt = (s: number) => { const k = clamp(s / STEP, 0, plan.length - 1.001), i = Math.floor(k); return plan[i] + (plan[i + 1] - plan[i]) * (k - i); };
  /** Where the bus is against the box: + = too far forward, + = too far from the kerb, + = nose turned to the kerb. */
  function measure(s: BusStop) { const b = g.bus, dx = b.x - s.bx, dz = b.z - s.bz, sn = Math.sin(s.heading), cs = Math.cos(s.heading), a = b.heading - s.heading; rel.along = dx * sn + dz * cs; rel.across = dz * sn - dx * cs; rel.angle = Math.atan2(Math.sin(a), Math.cos(a)); return rel; }
  const inReach = (s: BusStop) => { const r = measure(s); return Math.abs(r.along) < REACH.along && Math.abs(r.across) < REACH.across && Math.abs(r.angle) < REACH.angle && Math.abs(g.bus.y - s.y) < 3; };
  function grade(s: BusStop): Grade { const r = measure(s), a = Math.abs(r.along), c = Math.abs(r.across), t = Math.abs(r.angle); return a < 0.9 && c < 0.45 && t < 0.07 ? 'zai' : a < 2.2 && c < 0.85 && t < 0.14 ? 'steady' : a < 4.5 && c < 1.6 && t < 0.3 ? 'can' : 'anyhow'; }

  /** The one thing that was most off, in words. */
  function fault(s: BusStop): string { const r = measure(s), a = Math.abs(r.along), c = Math.abs(r.across), t = Math.abs(r.angle) / 0.14, m = Math.max(a / 2.2, c / 0.85, t); return m === t ? 'Not straight' : m === c / 0.85 ? `${c.toFixed(1)} m too ${r.across > 0 ? 'far from' : 'close to'} the kerb` : `${a.toFixed(1)} m ${r.along > 0 ? 'past' : 'before'} the line`; }
  function objective(o: Objective | null) { const w = g.objective; if (w?.text === o?.text && w?.sub === o?.sub && w?.x === o?.x && w?.z === o?.z) return; g.objective = o; g.events.emit('objective', o ?? { text: '' }); }
  function toStop(i: number) { const s = stopAt(i), last = i === count() - 1; objective({ text: `Drive to ${stopName(s.name)}`, sub: last ? 'Last stop' : tally.zai + tally.steady < 2 ? 'Park inside the bus stop box' : undefined, x: s.bx, z: s.bz }); }
  function marker(on: boolean) {
    const P = g.stream.props; P.dropChunk('shift:zone'); P.dropChunk('shift:beacon'); beam = null; if (!on) return;
    const s = stopAt(self.next), y = g.world.groundY(s.bx, s.bz, s.y); P.setChunk('shift:zone', 'zone', [{ x: s.bx, y, z: s.bz, h: s.heading, sx: 2.95, sy: 1.7, sz: 15 }]); beam = P.setChunk('shift:beacon', 'beacon', [{ x: s.bx, y, z: s.bz, h: 0 }])[0];
  }

  // ---- comfort. What people feel is collected and leaves the cup in splashes, so the player sees which moment cost it
  const load = () => 0.65 + 0.65 * clamp((g.pax.aboard - g.bus.spec.seats) / Math.max(1, g.bus.spec.stand * 0.6), 0, 1) + 0.15 * clamp(g.pax.aboard / g.bus.spec.seats, 0, 1);
  function spill(n: number) { slosh += n * load() * perk.comfort; smooth = 0; }
  function comfort(dt: number) {
    const b = g.bus, v = Math.abs(b.speed), brake = -b.acc * Math.sign(b.speed || 1), lat = Math.abs(b.lat); if (brake < 1.5) pace = v;
    // Pedals on keys and phones are all or nothing: a full stop from 45 km/h is normal driving here, so it is free. From faster, or with the handbrake as well, it is not.
    const hard = 0.026 * Math.max(0, brake - 3.2) * clamp((pace - 12.8) / 3, 0, 1.3) + 0.09 * Math.max(0, brake - 7.4), turn = 0.05 * Math.max(0, lat - 2.5) * clamp((v - 4) / 6, 0, 1.4), go = 0.03 * Math.max(0, b.acc - 4), n = hard + turn + go;
    if (n > 0) { spill(n * dt); ripple.brake += hard * dt; ripple.turn += turn * dt; } else { if (ripple.brake > tally.brakeBy) { tally.brakeBy = ripple.brake; tally.brakeAt = here(); } if (ripple.turn > tally.turnBy) { tally.turnBy = ripple.turn; tally.turnAt = here(); } ripple.brake *= 1 - dt * 2; ripple.turn *= 1 - dt * 2; }
    if (slosh > 0.035 || (slosh > 0.004 && n === 0)) { self.comfort = Math.max(0, self.comfort - slosh); slosh = 0; }
    const top = 1 - 0.15 * clamp((self.late - LATE) / 240, 0, 1); // nobody is at ease on a late bus, but it costs little
    if (n === 0) { if (self.comfort < top) self.comfort = Math.min(top, self.comfort + dt * (v > 2 ? 0.0027 : 0.0015)); else self.comfort = Math.max(top, self.comfort - dt * 0.002); }
    if (v > 2) { sum += self.comfort * dt; sumT += dt; }
    if (v > 4 && n === 0) { smooth += dt; if (smooth > 30) { smooth = 0; g.points(20, 'Smooth driving'); } }
  }

  // ---- squeezing past cars at speed without touching them
  function shave(dt: number) {
    const b = g.bus, S = b.spec, f = S.wheelbase / 2 + S.frontOverhang, r = -S.wheelbase / 2 - S.rearOverhang; closeT -= dt; touchT -= dt; if ((chainT -= dt) < 0) chain = 0; if (Math.abs(b.speed) < 7 && !close.size) return; if (close.size > 20) close.clear();
    for (const c of g.traffic.cars) {
      const dx = c.x - b.x, dz = c.z - b.z, was = close.get(c); if (dx * dx + dz * dz > 170 || Math.abs(c.h.y - b.y) > 3) { if (was !== undefined) close.delete(c); continue; }
      let gap = 9; const w = c.h.width / 2, reach = Math.max(0, c.h.length / 2 - w); for (const t of [reach, 0, -reach]) { b.toLocal(c.x + Math.sin(c.heading) * t, c.z + Math.cos(c.heading) * t, loc); gap = Math.min(gap, Math.hypot(loc.x - clamp(loc.x, -S.width / 2, S.width / 2), loc.z - clamp(loc.z, r, f)) - w); }
      const speed = Math.hypot(Math.sin(b.heading) * b.speed - Math.sin(c.heading) * c.speed, Math.cos(b.heading) * b.speed - Math.cos(c.heading) * c.speed);
      if (gap < 0.5 && speed > 6 && b.speed > 7) close.set(c, Math.min(was ?? 9, gap));
      else if (was !== undefined && gap > 1.1) { close.delete(c); if (was > 0.02 && touchT < 0 && closeT < 0 && shaves < 15) { closeT = 1.2; shaves++; chain = Math.min(5, chain + 1); chainT = 7; g.points(10 * chain, chain > 1 ? `Close one x${chain}` : 'Close one', { x: c.x, y: 2.5, z: c.z }); } }
    }
  }

  // ---- where am I on the line
  function follow(dt: number) {
    const b = g.bus, T = track!, S = T.route.stopS; let p = T.project(b.x, b.z, self.along); scanT -= dt;
    if (Math.abs(p.off) > 18 && scanT <= 0) { // off the line: look for a better place on it, from here to the stop after next
      scanT = 0.5; const to = S[Math.min(self.next + 2, S.length - 1)] + 120; for (let s = Math.max(0, self.along - 120); s < to; s += 140) { const c = T.project(b.x, b.z, s); if (Math.abs(c.off) > Math.abs(p.off) - 4) continue; T.at(c.along, q); if (Math.cos(q.heading - b.heading) > 0.5) p = c; }
      const s = stopAt(self.next); if (Math.hypot(s.bx - b.x, s.bz - b.z) < 40) { const c = T.project(b.x, b.z, S[self.next]); if (Math.abs(c.off) <= Math.abs(p.off)) p = c; }
    }
    self.along = p.along; self.off = Math.abs(p.off); while (light < T.lights.length && T.lights[light].s < self.along) light++; while (light > 0 && T.lights[light - 1].s > self.along) light--;
    const s = stopAt(self.next), away = Math.hypot(s.bx - b.x, s.bz - b.z); lostT = self.off > 60 && away > 80 ? lostT + dt : self.off < 25 || away < 80 ? 0 : lostT;
    if (!lost && lostT > 6) { lost = true; g.say('boss_lost', 'boss'); } else if (lost && lostT === 0) { lost = false; toStop(self.next); }
    if (lost && scanT > 0.46) { let bd = 1e9, bs = self.along; for (let k = self.along; k <= S[self.next]; k += 25) { T.at(k, q); const d = Math.hypot(q.x - b.x, q.z - b.z); if (d < bd) { bd = d; bs = k; } } T.at(Math.min(S[self.next], bs + 20), q); const o = g.objective; if (!o || o.text !== 'Get back to the route' || Math.hypot((o.x ?? 0) - q.x, (o.z ?? 0) - q.z) > 60) objective({ text: 'Get back to the route', sub: 'Follow the arrow. Any road is okay', x: q.x, z: q.z }); }
  }
  /** Standing at a red light on the line, or in the queue for it? */
  const atRed = () => { const l = track!.lights[light]; return !!l && Math.abs(g.bus.speed) < 0.8 && l.s - self.along < 45 && self.off < 8 && g.world.signalState(l.node, l.heading) !== 'green'; };

  /** Standing behind a car that does not move. Nobody can blame the captain for a jam, but after 90 s it is time to go around. */
  function inJam(dt: number) {
    const b = g.bus, reach = b.spec.length / 2 + 10; let on = false;
    if (Math.abs(b.speed) < 0.8) for (const c of g.traffic.cars) { const dx = c.x - b.x, dz = c.z - b.z; if (dx * dx + dz * dz > 400 || c.parked || Math.abs(c.speed) > 1) continue; b.toLocal(c.x, c.z, loc); if (loc.z > 0 && loc.z < reach && Math.abs(loc.x) < 2) { on = true; break; } }
    jamT = on ? jamT + dt : 0; return on && jamT < 90;
  }

  function miss(i: number, say: boolean) { const s = stopAt(i); self.done[i] = 'missed'; self.combo = 0; tally.missed.push(stopName(s.name)); g.events.emit('stop:missed', { stop: s }); if (say) g.say('boss_missed_stop', 'boss'); }
  function goOn(i: number) { self.next = Math.min(i, count() - 1); phase = 'drive'; near = -1; if (i < count()) { toStop(i); marker(true); } else finish(2.2); }

  const kept = (): Kept => ({ next: self.next, first, done: [...self.done], score: self.score, combo: self.combo, comfort: self.comfort, along: self.along, tally: structuredClone(tally), n: [origin, clock, real, sum, sumT, shaves, fares, onTime, lateSaid] });
  function openAt(i: number) {
    before = kept(); // whoever leaves in the middle of a stop does that stop again
    const b = g.bus, s = stopAt(i), k = grade(s), r = measure(s), last = i === count() - 1; while (self.next < i) { miss(self.next, self.next === i - 1); self.next++; }
    self.next = i; phase = 'serve'; openT = doneT = runT = partT = boarded = 0; shut = false; sx = b.x; sz = b.z; self.done[i] = k; tally.stops++; tally.late = self.late; if (k === 'zai') tally.zai++; if (k === 'steady') tally.steady++;
    g.events.emit('stop:arrive', { stop: s, grade: k, offset: Math.hypot(r.along, r.across), why: k === 'zai' ? '' : fault(s) }); self.combo = k === 'zai' || k === 'steady' ? self.combo + 1 : 0;
    const m = bonus(self.combo), at = { x: s.x, y: s.y + 2.6, z: s.z }; g.points(Math.round(POINTS[k] * m), m > 1 ? `${WORD[k]} x${m}` : WORD[k], at);
    marker(false); objective({ text: last ? 'Last stop. Let everybody off' : 'Let everybody get on and off' }); g.pax.exchange(s, last);
  }

  function serve(dt: number) {
    const b = g.bus, i = self.next, last = i === count() - 1, s = stopAt(i), closed = b.doorF < 0.05 && b.doorR < 0.05; openT += dt; if (g.pax.progress !== part) { part = g.pax.progress; partT = 0; } else if (!closed) partT += dt;
    if (openT > 1 && openT - dt <= 1 && self.late <= LATE && self.late >= -EARLY) g.points(30, 'On time', { x: s.x, y: s.y + 2.6, z: s.z }); // a second later, or the two pop-ups cover each other
    const all = g.pax.done || partT > 15; doneT = all && openT > 1.2 ? doneT + dt : 0; if (doneT > 0) thank(s); // somebody who cannot find the door must not hold up the bus for good
    if (last) { if (doneT > 0) { depart(s, false); finish(2.2); } return; }
    if (g.pax.runner > 0) runT += dt; else if (runT > 1.2 && !closed) { runT = 0; tally.waited = stopName(s.name); }
    if (closed && !b.doorsWant && openT > 1.5) { shut = true; if (all) toStop(i + 1); else objective({ text: 'Not everybody is done', sub: 'Open the doors again, or just go' }); } else { shut = false; if (doneT > 0) { if (self.late < -EARLY) objective({ text: 'You are early. Hold here', sub: 'Wait until the timetable catches up' }); else objective({ text: 'Close the doors and go' }); } }
    if (closed && (Math.abs(b.speed) > 1 || Math.hypot(b.x - sx, b.z - sz) > 3)) depart(s, true);
  }
  const thank = (s: BusStop) => { if (boarded) g.points(3 * boarded, boarded > 1 ? `Picked up ${boarded}` : 'Picked up one', { x: s.x, y: s.y + 2.6, z: s.z }); boarded = 0; };
  function depart(s: BusStop, roll: boolean) {
    thank(s);
    const early = roll && self.late < -EARLY, ok = !early && self.late <= LATE; if (ok) onTime++; if (early) { tally.leftEarly = stopName(s.name); g.points(-20, 'Left early'); }
    if (roll && !g.pax.done && partT < 15) { tally.left = stopName(s.name); g.law.add(0.3, 'Left people behind'); } else if (roll && runT > 0.5) tally.left = stopName(s.name);
    g.events.emit('stop:depart', { stop: s, early, late: self.late }); if (roll) goOn(self.next + 1);
  }

  function doorsAway() { // doors open and no stop of ours in reach: say what is wrong, once in a while
    if (hintT > 0 || g.view === 'walk') return; hintT = 14; const s = stopAt(self.next), r = measure(s), m = Math.max(1, Math.round(Math.abs(r.along))), by = Math.hypot(g.bus.x - s.bx, g.bus.z - s.bz) < 45 && Math.abs(r.angle) < 1;
    g.coach.hint('shift:doors', !by ? `No passengers here. The next stop is ${stopName(s.name)}.` : Math.abs(r.along) >= REACH.along ? (r.along < 0 ? `Not yet. The bus stop box is ${m} m ahead.` : `Too far. Reverse ${m} m to the bus stop box.`) : 'Too far from the kerb. They cannot jump so far.', undefined, undefined, true);
  }

  function finish(wait: number) { phase = 'end'; endT = wait; marker(false); objective(null); }
  function result() {
    const r = self.route!, n = count() - first, sv = g.save, late = onTime / n, comfy = sumT > 5 ? sum / sumT : self.comfort, grief = tally.grief, sacked = tally.sacked;
    let par = n * 30 + (planAt(r.stopS[count() - 1]) - origin) / 30 * 20; for (let i = 1; i <= n; i++) par += 100 * bonus(i); // what a perfect captain gets without extras
    const share = clamp(self.score / par, 0, 1), rate = 0.42 * share + 0.2 * late + 0.38 * clamp((comfy - 0.35) / 0.55, 0, 1) - Math.min(0.5, grief * 0.12), stars = sacked ? 0 : rate >= 0.77 && !tally.missed.length && grief < 1.5 ? 3 : rate >= 0.42 ? 2 : 1;
    const tips = fares * 0.25 * clamp((comfy - 0.5) * 2, 0, 1), gross = sacked ? 0 : Math.round((n + fares * 0.2 + tips) * 10) / 10, fines = Math.min(gross, tally.fines), pay = Math.round((gross - fines) * 10) / 10, old = sv.routes[r.id], score = Math.round(self.score), best = !sacked && score > (old?.best ?? 0);
    tally.comfort = comfy; tally.onTime = late; tally.shaves = shaves; tally.to = stopName(r.to); if (pay) g.money(pay, 'Shift pay');
    sv.routes[r.id] = { stars: Math.max(stars, old?.stars ?? 0), best: best ? score : old?.best ?? 0, plays: (old?.plays ?? 0) + 1 }; sv.stats.pax += tally.pax; sv.stats.zai += tally.zai; sv.xp += score; g.persist();
    self.result = { stars, score, money: gross, fines, onTime: late, comfort: comfy, zai: tally.zai, stops: n, pax: tally.pax, time: real, best, notes: shiftNotes(tally, g.random) }; g.events.emit('shift:end', { route: r, result: self.result });
  }

  const self: Shift = {
    route: null, next: 0, done: [], late: 0, comfort: 1, score: 0, combo: 0, result: null, along: 0, off: 0,
    keep() {
      if (!moving || !self.route || phase === 'off' || phase === 'end') return null; if (phase === 'drive') return kept();
      if (!(doneT > 0) || self.next >= count() - 1) return before; const k = kept(); k.next++; if (self.late <= LATE) k.n[7]++; return k; // everybody is on board: this stop is done
    },
    get signal() { const l = phase === 'drive' ? track?.lights[light] : null; return l && l.s - self.along < 32 && self.off < 8 && Math.abs(g.bus.speed) < 4 ? g.world.signalState(l.node, l.heading) : null; },
    get lead() { const S = track?.route.stopS, left = S && phase === 'drive' && !lost && self.off < 25 ? S[self.next] - self.along : 0; if (left < 45) return null; track!.at(Math.min(S![self.next], self.along + 42 + Math.abs(g.bus.speed) * 1.6), q); ahead.x = q.x; ahead.z = q.z; ahead.dist = left; return ahead; },
    dock(n, why) { if (phase === 'off' || phase === 'end') { g.money(-n, why); return; } tally.fines += n; g.events.emit('money', { delta: -n, total: g.save.money, why: `${why}, from your pay` }); },
    past() { if (phase !== 'drive' || !self.route) return 0; const r = measure(stopAt(self.next)); return r.along > 2.2 && r.along < 26 && Math.abs(r.across) < 6 && Math.abs(r.angle) < 0.8 ? r.along : 0; },
    start(route: RouteDef, from = 0, again?: unknown) {
      const k = again as Kept | undefined; if (k) from = k.next;
      self.stop(); track = createTrack(g.world, route); plan = timetable(track); first = clamp(from, 0, route.stops.length - 1); self.route = route; self.next = first; self.done = route.stops.map(() => ''); self.result = null; self.late = 0; self.comfort = 1; self.score = 0; self.combo = 0;
      const p = track.project(g.bus.x, g.bus.z, route.stopS[first] - 30); self.along = p.along; self.off = Math.abs(p.off); origin = planAt(Math.min(self.along, route.stopS[first])) - 4; tally = blankTally(); odo0 = g.bus.odo;
      clock = real = light = scanT = lostT = hintT = slosh = smooth = sum = sumT = chain = chainT = closeT = touchT = shaves = fares = onTime = pace = lateSaid = 0; ripple = { brake: 0, turn: 0 }; moving = lost = false; close.clear();
      if (k) { const at = track.project(g.bus.x, g.bus.z, k.along); self.along = at.along; self.off = Math.abs(at.off); first = k.first; self.done = [...k.done]; self.score = k.score; self.combo = k.combo; self.comfort = k.comfort; tally = structuredClone(k.tally); [origin, clock, real, sum, sumT, shaves, fares, onTime, lateSaid] = k.n; moving = true; }
      g.bus.model.setBlind(route.service, stopName(route.to)); g.events.emit('shift:start', { route }); goOn(self.next);
    },
    stop() {
      if (phase !== 'off') { g.save.stats.km += (g.bus.odo - odo0) / 1000; marker(false); objective(null); g.persist(); }
      phase = 'off'; self.route = null; self.done = []; track = null; g.bus.model.setBlind('', 'Off service'); close.clear();
    },
    update(dt) {
      if (phase === 'off' || !track) return;
      if (phase === 'end') { if (endT > 0 && (endT -= dt) <= 0) result(); return; }
      if (g.law.level >= 4.99) { tally.sacked = true; finish(1.2); return; }
      const b = g.bus, v = Math.abs(b.speed); hintT -= dt; follow(dt); if (b.odo - odo0 > 1) moving = true;
      // The clock starts with the first metre. It stands still while people get on, at red lights, and while something is going on in the road: none of it is the captain's fault. Holding at a stop makes it run double, so nobody sits there for a minute.
      const jam = inJam(dt), held = phase === 'drive' && (jam || atRed() || v < 3 && !!g.happen.current || g.view === 'walk' && !!(g.foot as { errands?: { active: string | null } }).errands?.active);
      if (moving) { real += dt; const wait = phase === 'serve' && (doneT < 4 || shut && v < 0.5 && doneT < 8), hold = phase === 'serve' && !shut && doneT > 0 && self.late < -EARLY; if (hold) clock += dt * 2; else if (!wait && !held) clock += dt; }
      const due = planAt(phase === 'serve' ? track.route.stopS[self.next] : self.along) - origin; if (g.coach.tutorial && tally.stops + tally.missed.length < 2) clock = due; self.late = clock - due; // no timetable while somebody learns to drive
      if (v < 0.3 && phase === 'drive' && moving && !held) tally.idle += dt; if (self.late > 90 && clock > lateSaid) { lateSaid = clock + 150; g.say('boss_late', 'boss'); }
      comfort(dt); shave(dt); if (phase === 'serve') { serve(dt); return; }
      const S = track.route.stopS, i = self.next, s = stopAt(i), left = S[i] - self.along, away = Math.hypot(s.bx - b.x, s.bz - b.z);
      if (beam) { if (away < 32) beam.hide(); else beam.show(); } // from far a pillar of light; close up the box itself says enough
      if (near !== i && left < 60 && away < 70) { near = i; if (!lost) objective({ text: 'Park inside the bus stop box', x: g.objective?.x, z: g.objective?.z }); g.events.emit('stop:near', { stop: s, dist: Math.max(0, left) }); } // the strip already has the name
      if (b.doorsWant && v < 0.6 && b.doorF > 0.02) { let k = i; while (k < Math.min(count(), i + 3) && !inReach(stopAt(k))) k++; if (k < Math.min(count(), i + 3)) { openAt(k); return; } if (b.doorF > 0.9) doorsAway(); }
      if (left < -30 && away > 28 && self.off < 30) { miss(i, true); goOn(i + 1); }
    },
  };
  // ---- what happens around the bus
  const on = () => phase === 'drive' || phase === 'serve', E = g.events;
  E.on('score', (e) => { if (on()) self.score = Math.max(0, self.score + e.points); });
  E.on('complaint', (e) => { if (on() && e.delta > 0) tally.grief += e.delta; });
  E.on('offence', (e) => { if (!on()) return; if (e.kind === 'redlight') tally.reds++; if (e.kind === 'pavement') tally.pavement = g.world.nearestEdge(g.bus.x, g.bus.z, 60, undefined, g.bus.y)?.edge.name || here(); if (e.kind === 'knockperson') tally.people++; });
  E.on('bus:bump', (e) => {
    if (!on()) return; touchT = 1.5; close.clear(); if (e.what === 'car' && e.speed > 1.5) tally.cars++; if (e.what === 'building' && e.speed > 1.5) tally.walls++; if (e.what === 'prop') tally.props++;
    spill(e.what === 'kerb' ? 0.02 + 0.006 * e.speed : e.what === 'prop' ? 0.03 : 0.04 + 0.016 * Math.min(10, e.speed));
  });
  E.on('money', (e) => { if (on() && e.why === SUMMONS) tally.police = true; });
  E.on('pax:tap', (e) => { if (on() && e.ok) fares += FARE[e.kind]; });
  E.on('pax:board', (e) => { if (!on()) return; tally.pax += e.count; boarded += e.count; });
  self.stop(); return self;
}

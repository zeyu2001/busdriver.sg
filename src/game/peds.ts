// Everybody on the pavements who is not a passenger: they stroll, cross, wait, queue, hold hands up while jaywalking, and jump out of the way of the bus.
import type { PedAnim, PedKind, PedLink } from '../core/types';
import { clamp, damp, wrap } from '../core/shared';
import type { Game, Peds } from './api';
import type { Situation } from './lines';
import { CELL, createPave, laneAt, laneOf, LANES, type At } from './peds/pave';
import type { Ped, Spot, Street } from './peds/ped';
import { createScenes } from './peds/scenes';
import { busy, company, pace, phoneOdds, pickKind, quarterOf, rainOdds, sunOdds, voice, type Quarter } from './peds/who';

const R = 0.26, GRID = 4, HASH = 1024, COLS = [0, -0.65, 0.65, -1.3, 1.3], GREEN = [11, 17]; // body radius; look-up cells in metres; places at the kerb; seconds of green and flashing man at a crossing in mid-road / at a big junction
const never = -1e9, hash = (x: number, z: number) => (Math.imul(x, 73856093) ^ Math.imul(z, 19349663)) & (HASH - 1);

export function createPeds(g: Game): Peds & { readonly busy: number; readonly people: readonly Ped[] } {
  const W = g.world, low = g.quality.tier === 'low', REACH = low ? 105 : g.quality.tier === 'mid' ? 135 : 150, PLAIN = low ? 82 : 112 /* metres from the camera where somebody may appear in plain sight */, pave = createPave(g), rnd = () => g.random();
  const peds: Ped[] = [], A: At = { x: 0, z: 0, tx: 0, tz: 0, nx: 0, nz: 0, k: 0 }, B: At = { ...A }, C: At = { ...A }, T = { x: 0, z: 0 }, out = { x: 0, z: 0, nx: 0, nz: 0, hit: null as string | null }, cost = new Float32Array(LANES), slots = new Uint16Array(W.links.length * 2), red = new Float32Array(W.links.length).fill(never);
  let quarter: Quarter = 'heart', full = 0.5, fill = 3, lx = 1e9, lz = 1e9, slow = 0, seed = 1, raining = false, hot = false, stepN = 0, showT = 18, hornT = 0, sayT = 0, fineT = 0, bumpT = 0, yieldT = 0, blockT = 0, greetT = 0, hornWas = false;
  const bus = { s: 0, c: 1, F: 6, B: 6, H: 1.25 };

  // ---- who is where: a small hash grid, rebuilt every step
  const head = new Int16Array(HASH).fill(-1), next = new Int16Array(400), cellX = new Int16Array(400), cellZ = new Int16Array(400), Q: Ped[] = [];
  function index() { head.fill(-1); for (let i = 0; i < peds.length; i++) { const h = peds[i].h, a = cellX[i] = Math.floor(h.x / GRID), b = cellZ[i] = Math.floor(h.z / GRID), k = hash(a, b); next[i] = head[k]; head[k] = i; } }
  /** Fills Q with the people within r of a point and returns how many. */
  function find(x: number, z: number, r: number): number {
    let n = 0; const r2 = r * r, a1 = Math.floor((x + r + 0.2) / GRID), b0 = Math.floor((z - r - 0.2) / GRID), b1 = Math.floor((z + r + 0.2) / GRID);
    for (let a = Math.floor((x - r - 0.2) / GRID); a <= a1; a++) for (let b = b0; b <= b1; b++) for (let i = head[hash(a, b)]; i >= 0; i = next[i]) { if (cellX[i] !== a || cellZ[i] !== b) continue; const p = peds[i]; if (p && (p.h.x - x) ** 2 + (p.h.z - z) ** 2 < r2) Q[n++] = p; } return n;
  }

  // ---- coming and going
  const camX = () => g.camera.position.x, camZ = () => g.camera.position.z, dir = { x: 0, z: 1, cos: 0.6 };
  function lens() { const e = g.camera.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1; dir.x = -e[8] / l; dir.z = -e[10] / l; dir.cos = Math.cos(Math.min(1.5, Math.atan(Math.tan((g.camera.fov * Math.PI) / 360) * g.camera.aspect) + 0.12)); }
  const hidden = (x: number, z: number) => { const dx = x - camX(), dz = z - camZ(), d = Math.hypot(dx, dz); return d > PLAIN || (dx * dir.x + dz * dir.z) / d < dir.cos || !W.clear(camX(), camZ(), x, z); };
  function make(kind: PedKind, x: number, y: number, z: number, heading: number): Ped | null {
    if (peds.length >= g.quality.maxPeds) return null; const h = g.crowd.spawn(kind, seed++); if (!h) return null; h.x = x; h.y = y; h.z = z; h.heading = heading; const r = rnd(), v = pace(kind, r); if (kind === 'kid') h.scale = 0.92 + r * 0.16;
    const p: Ped = { h, kind, dead: false, mode: 'ring', ring: 0, s: 0, k: 0, dir: 1, lat: 0, pref: 0, cell: -1, v, cur: 0, want: v, t: 0, tick: rnd() * 0.3, hurry: 0, phone: rnd() < phoneOdds(kind) ? (rnd() - 0.5) * 24 : never, brolly: rnd() < rainOdds(kind), shade: rnd() < sunOdds(kind), grp: null, side: 0, back: 0, x1: x, z1: z, vx: 0, vz: 0, then: null, link: null, id: -1, end: 0, slot: -1, due: 0, last: -1, along: 0, spot: null, path: null, leg: 0, face: heading, mood: 'walk', line: null, after: null, cool: 0, block: 0, rnd: rnd(), floor: y };
    h.umbrella = (raining && p.brolly) || (hot && p.shade); peds.push(p); return p;
  }
  function drop(p: Ped) { if (p.dead) return; p.dead = true; leaveKerb(p); if (p.spot) { p.spot.ped = null; p.spot = null; } g.crowd.free(p.h); const i = peds.indexOf(p); if (i >= 0) { peds[i] = peds[peds.length - 1]; peds.pop(); } }

  // ---- changing what somebody does
  const leaveKerb = (p: Ped) => { if (p.slot >= 0) { slots[p.id * 2 + p.end] &= ~(1 << p.slot); p.slot = -1; } };
  function go(p: Ped, x: number, z: number, v: number, then: (p: Ped) => void) { p.mode = 'go'; p.x1 = x; p.z1 = z; p.want = v; p.then = then; p.t = Math.hypot(x - p.h.x, z - p.h.z) / v * 1.6 + 2.5; }
  function attach(p: Ped) { p.s = pave.project(p.ring, p.h.x, p.h.z, p.k, A); p.k = A.k; pave.at(p.ring, p.s, p.k, A); p.lat = laneAt(laneOf((p.h.x - A.x) * A.nx + (p.h.z - A.z) * A.nz)); p.mode = 'ring'; p.link = null; p.cell = -1; p.tick = 0; p.block = 0; p.want = p.v; }
  function stroll(p: Ped) {
    leaveKerb(p); p.link = null; const n = pave.nearest(p.h.x, p.h.z, 40); if (!n) { p.mode = 'ring'; if (!hidden(p.h.x, p.h.z)) p.t = 0; else drop(p); return; }
    p.ring = n.ring; p.s = n.s; p.k = -1; pave.at(n.ring, n.s, -1, A); p.k = A.k; if (rnd() < 0.5) p.dir = p.dir === 1 ? -1 : 1; const road = W.surface(p.h.x, p.h.z, p.h.y) === 'road' && !pave.mouth(n.ring, n.s);
    const l = pave.kerbside(n.ring, n.s); if (n.d < 3 && !road) attach(p); else go(p, A.x + A.nx * l, A.z + A.nz * l, road ? Math.max(2.2, p.v * 1.5) : p.v, attach);
  }
  function settle(p: Ped, s: Spot) { p.mode = 'stay'; p.spot = s; s.ped = p; p.h.x = s.x; p.h.y = s.y; p.h.z = s.z; p.face = s.h; if (s.seat) p.h.heading = s.h; p.h.anim = s.anim; p.mood = s.anim; p.cur = p.h.speed = 0; p.t = 3 + rnd() * 9; }
  /** Stop and turn to the bus (or whatever is at x, z) with this expression for a while. */
  /** m/s: slower than this nobody falls over, they step back and scold. */ const PUSH = 2.8;
  function react(p: Ped, anim: PedAnim, secs: number, x = g.bus.x, z = g.bus.z) { leaveKerb(p); p.mode = 'react'; p.t = secs; p.face = Math.atan2(x - p.h.x, z - p.h.z); p.mood = anim; p.cool = secs + 5; p.phone = Math.min(p.phone, -4); }
  function resume(p: Ped) {
    if (p.link && p.along > 0.4 && W.surface(p.h.x, p.h.z, p.h.y) === 'road') { p.mode = 'cross'; p.mood = 'walk'; p.hurry = 2.5; const L = Math.hypot(p.link.bx - p.link.ax, p.link.bz - p.link.az); if (p.along < L * 0.4) { p.end = p.end ? 0 : 1; aim(p, L); } return; }
    if (p.spot) { const s = p.spot; if (Math.hypot(s.x - p.h.x, s.z - p.h.z) < 0.5) settle(p, s); else go(p, s.x, s.z, p.v, (q) => (q.spot ? settle(q, q.spot) : stroll(q))); return; }
    stroll(p);
  }
  const say = (p: Ped, sit: Situation) => { const v = voice(p.kind, sit); if (v && sayT <= 0) { sayT = 1.2; g.say(sit, v, { x: p.h.x, y: p.h.y + p.h.height, z: p.h.z }); } };

  // ---- crossing the road
  const endX = (l: PedLink, e: number) => (e ? l.bx : l.ax), endZ = (l: PedLink, e: number) => (e ? l.bz : l.az);
  /** Take a place at the kerb and walk there. */
  function approach(p: Ped, l: PedLink, id: number, end: 0 | 1): boolean {
    const L = Math.hypot(l.bx - l.ax, l.bz - l.az), ux = ((l.bx - l.ax) / L) * (end ? -1 : 1), uz = ((l.bz - l.az) / L) * (end ? -1 : 1), used = slots[id * 2 + end], x0 = endX(l, end), z0 = endZ(l, end);
    let edge = 0.85; while (edge > -5 && W.surface(x0 + ux * edge, z0 + uz * edge, 0.15) === 'road') edge -= 0.4;
    for (let i = 0; i < 15; i++) {
      if (used & (1 << i)) continue; const f = edge - Math.floor(i / 5) * 0.75, c = COLS[i % 5] + (p.rnd - 0.5) * 0.2, x = x0 + ux * f + uz * c, z = z0 + uz * f - ux * c; if (W.surface(x, z, 0.15) === 'road' || W.pushOut(x, z, 0.15, 0.2, out as never)) continue;
      slots[id * 2 + end] |= 1 << i; p.slot = i; p.link = l; p.id = id; p.end = end; p.along = 0; p.face = Math.atan2(ux, uz); go(p, x, z, p.v, atKerb); return true;
    } return false;
  }
  const atKerb = (p: Ped) => { p.mode = 'wait'; p.t = 0; p.tick = rnd() * 0.25; p.due = 14 + rnd() * 16; };
  /** Set off across, or turn round halfway: keep left on the crossing so the two streams pass. */
  function aim(p: Ped, L: number) { const l = p.link!, e = p.end, x0 = endX(l, e), z0 = endZ(l, e), ux = (endX(l, 1 - e) - x0) / L, uz = (endZ(l, 1 - e) - z0) / L, off = 0.25 + p.rnd * 1.1; p.x1 = endX(l, 1 - e) + uz * off; p.z1 = endZ(l, 1 - e) - ux * off; p.along = (p.h.x - x0) * ux + (p.h.z - z0) * uz; }
  function setOff(p: Ped, mood: PedAnim, due: number) { leaveKerb(p); const l = p.link!, L = Math.hypot(l.bx - l.ax, l.bz - l.az); p.mode = 'cross'; p.mood = mood; p.due = due; p.t = L / p.v + 12; p.last = p.id; aim(p, L); }
  /** Will anything on wheels be here within T seconds? At a zebra only what can no longer stop counts. */
  function wheels(y: number, ax: number, az: number, bx: number, bz: number, T: number, zebra: boolean, bold = false): boolean {
    const L = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let i = -1; i < g.traffic.cars.length; i++) {
      const c = i < 0 ? g.bus : g.traffic.cars[i], rx = c.x - ax, rz = c.z - az; if (rx * rx + rz * rz > 8100 || (i >= 0 && Math.abs(g.traffic.cars[i].h.y - y) > 3 /* on a bridge overhead */)) continue; const along = rx * ux + rz * uz; if (along < -2.5 || along > L + 2.5) continue;
      const half = i < 0 ? bus.F : g.traffic.cars[i].h.length / 2, across = rx * uz - rz * ux, w = c.speed * (Math.sin(c.heading) * uz - Math.cos(c.heading) * ux), d = Math.abs(across) - half, v = Math.abs(w); if (d < 1.4) return v > 0.4 || !zebra; if (across * w >= 0 || v < 0.4) continue;
      if (bold) { const t0 = d / v, t1 = (d + half * 2) / v, w0 = (L / T) * t0, w1 = (L / T) * t1; if (i < 0 ? w0 < along + 3.2 : w0 < along + 2 && w1 > along - 2) return true; continue; } // the bold ones only ask who is where when
      if (zebra ? d < (v * v) / (i < 0 ? 4 : 6) + 3 : d / v < T + (i < 0 ? 1.6 : 0.8)) return true;
    } return false;
  }
  function look4gap(p: Ped, dt: number) { // standing at the kerb
    const l = p.link!, L = Math.hypot(l.bx - l.ax, l.bz - l.az), T = L / (p.v * 1.1); p.due -= dt;
    if (l.kind === 0) {
      const s = W.walkState(l); if (s !== 'walk') { red[p.id] = g.time; if (s === 'stop' && L < 16 && p.kind !== 'kid' && p.kind !== 'police' && !p.grp && rnd() < 0.004 && !wheels(p.h.y, l.ax, l.az, l.bx, l.bz, T, false)) setOff(p, 'walk', T + 2); return; } // hardly anybody goes on red, and only when it is empty
      const gone = g.time - red[p.id], left = GREEN[W.juncs[W.nodes[l.node]?.junc]?.ped ? 0 : 1] - (gone > 10 ? 6 : gone); if (gone > 0.25 + p.rnd * 0.9 && L / 2.1 < left && !wheels(p.h.y, l.ax, l.az, l.bx, l.bz, 1, true)) setOff(p, 'walk', left);
    } else if (yieldT <= 0 && !wheels(p.h.y, l.ax, l.az, l.bx, l.bz, T, l.kind === 1)) setOff(p, 'walk', T + 3); else if (l.kind === 2 && p.due < 0) { p.last = p.id; stroll(p); }
  }
  function arrive(p: Ped) {
    const l = p.link!, far = p.end ? 0 : 1; p.ring = far ? l.ringB : l.ringA; p.s = far ? l.sB : l.sA; p.k = -1; pave.at(p.ring, p.s, -1, A); p.k = A.k; if (!p.grp || p.grp.lead === p) p.dir = rnd() < 0.5 ? 1 : -1; p.hurry = 0; if (p.id < 0 && l.kind === 2 && p.mood === 'wave' && Math.hypot(g.bus.x - p.h.x, g.bus.z - p.h.z) < 45 && rnd() < 0.8) { attach(p); react(p, 'wave', 1.4); say(p, 'jaywalk_excuse'); return; }
    if (pave.thin(p.ring)) for (const e of pave.ends[p.ring]) if (e.id !== p.id && Math.hypot(endX(e.link, e.end) - p.h.x, endZ(e.link, e.end) - p.h.z) < 16 && approach(p, e.link, e.id, e.end)) return; // on an island: carry on over the other half
    attach(p);
  }
  /** Straight over from here: the far pavement as a crossing nobody painted. */
  function over(p: Ped): PedLink | null {
    pave.at(p.ring, p.s, p.k, A); let seen = false; for (let t = 1; t < 25; t += 0.5) { const x = A.x - A.nx * t, z = A.z - A.nz * t, road = W.surface(x, z, 0.15) === 'road'; if (road) { if (t < 4 || seen) seen = true; else return null; } else if (seen) { const q = pave.nearest(x - A.nx * 2.2, z - A.nz * 2.2, 4.5); if (!q || q.ring === p.ring) return null; pave.at(q.ring, q.s, 0, B); return { ax: A.x, az: A.z, bx: B.x, bz: B.z, kind: 2, node: -1, heading: 0, ringA: p.ring, sA: p.s, ringB: q.ring, sB: q.s }; } else if (t > 3) return null; } return null;
  }
  function jaywalk(p: Ped, bold: number): boolean {
    if (p.link || p.kind === 'kid' || p.kind === 'police' || (p.grp && bold <= 0)) return false; const l = over(p); if (!l) return false; const L = Math.hypot(l.bx - l.ax, l.bz - l.az), v = Math.max(2, p.v * 1.4); if (bold > 0 && (bus.c * (l.ax - g.bus.x) - bus.s * (l.az - g.bus.z)) * (bus.c * (l.bx - g.bus.x) - bus.s * (l.bz - g.bus.z)) > 0) return false; /* only across the captain's own road */ if (wheels(p.h.y, l.ax, l.az, l.bx, l.bz, L / v, false, bold > 0)) return false;
    p.link = l; p.id = -1; p.end = 0; setOff(p, bold > 0 ? 'wave' : 'walk', L / v); p.hurry = 20; return true;
  }

  // ---- walking
  /** If the straight way to T goes through this box, put T at the corner to go round first. */
  function round(bx: number, bz: number, sn: number, cs: number, F: number, K: number, H: number, x: number, z: number) {
    const ax = cs * (x - bx) - sn * (z - bz), az = sn * (x - bx) + cs * (z - bz), tx = cs * (T.x - bx) - sn * (T.z - bz), tz = sn * (T.x - bx) + cs * (T.z - bz), dx = tx - ax || 1e-6, dz = tz - az || 1e-6; let a = (-H - ax) / dx, b = (H - ax) / dx, t0 = Math.max(0, Math.min(a, b)), t1 = Math.min(1, Math.max(a, b)); a = (-K - az) / dz; b = (F - az) / dz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t0 >= t1) return;
    let best = 1e9, cx = 0, cz = 0; for (const sx of [1, -1]) for (const sz of [1, -1]) { const qx = sx * (H + 0.25), qz = sz > 0 ? F + 0.25 : -K - 0.25, sees = sx * ax >= H - 0.05 || (sz > 0 ? az >= F - 0.05 : az <= -K + 0.05), d = Math.hypot(qx - ax, qz - az) + Math.hypot(qx - tx, qz - tz) + (sees ? 0 : 50); if (d < best) { best = d; cx = qx; cz = qz; } }
    T.x = bx + cs * cx + sn * cz; T.z = bz - sn * cx + cs * cz;
  }
  function step(p: Ped, x: number, z: number, v: number, dt: number) {
    const h = p.h, d2 = (h.x - g.bus.x) ** 2 + (h.z - g.bus.z) ** 2; T.x = x; T.z = z; if (d2 < 170) round(g.bus.x, g.bus.z, bus.s, bus.c, bus.F + 0.5, bus.B + 0.5, bus.H + 0.5, h.x, h.z);
    if (p.mode === 'cross') for (const c of g.traffic.cars) if ((c.x - h.x) ** 2 + (c.z - h.z) ** 2 < 60) round(c.x, c.z, Math.sin(c.heading), Math.cos(c.heading), c.h.length / 2 + 0.4, c.h.length / 2 + 0.4, c.h.width / 2 + 0.4, h.x, h.z);
    const e = wrap(Math.atan2(T.x - h.x, T.z - h.z) - h.heading), m = (4.5 + v) * dt; h.heading = wrap(h.heading + clamp(e, -m, m)); if (Math.abs(e) > 1.1) v *= 0.3; p.cur += clamp(v - p.cur, -5 * dt, (v > 2 ? 6 : 2.5) * dt); h.x += Math.sin(h.heading) * p.cur * dt; h.z += Math.cos(h.heading) * p.cur * dt; h.speed = p.cur;
  }
  const solid = (p: Ped) => { if (W.pushOut(p.h.x, p.h.z, p.h.y, R - 0.04, out as never)) { p.h.x = out.x; p.h.z = out.z; return true; } return false; };
  const stand = (p: Ped, dt: number) => { const h = p.h, e = wrap(p.face - h.heading); h.heading = wrap(h.heading + clamp(e, -4.5 * dt, 4.5 * dt)); p.cur = damp(p.cur, 0, 9, dt); h.speed = p.cur < 0.05 ? 0 : p.cur; if (h.speed) { h.x += Math.sin(h.heading) * p.cur * dt; h.z += Math.cos(h.heading) * p.cur * dt; } };

  /** The pavement lanes that the standing bus covers at s. */
  function under(r: number, s: number, k: number): number { pave.at(r, s, k, B); let m = 0; for (let j = 0; j < LANES; j++) { const l = laneAt(j), dx = B.x + B.nx * l - g.bus.x, dz = B.z + B.nz * l - g.bus.z, x = bus.c * dx - bus.s * dz, z = bus.s * dx + bus.c * dz; if (Math.abs(x) < bus.H + 0.45 && z < bus.F + 0.45 && z > -bus.B - 0.45) m |= 1 << j; } return m; }
  /** Every quarter second: which lane next, whom to follow, whether to cross. */
  function look(p: Ped) {
    const h = p.h, r = p.ring, d = p.dir, phone = p.phone > 0; pave.at(r, p.s, p.k, A); const lat = (h.x - A.x) * A.nx + (h.z - A.z) * A.nz, shut = Math.abs(g.bus.speed) < 0.6 && (h.x - g.bus.x) ** 2 + (h.z - g.bus.z) ** 2 < 200 && Math.abs(h.y - g.bus.y) < 2, free = (t: number) => pave.lanes(r, p.s + d * t) & (shut ? ~under(r, p.s + d * t, p.k) : -1), a = free(1.2), b = free(2.7), c = free(4.2); let m = a & b & c || a & b || a, want = p.v, lead = p.grp && p.grp.lead !== p ? p.grp.lead : null;
    const ring = W.rings[r]; if (!m || (!ring.closed && (d > 0 ? ring.len - p.s : p.s) < 2)) { p.dir = d === 1 ? -1 : 1; if (++p.block > 5 && hidden(h.x, h.z)) { p.t = -99; return; } m = pave.lanes(r, p.s) || 4; } else if (p.block > 0) p.block -= 0.1; p.floor = W.groundY(h.x, h.z, h.y); if (p.floor < -0.5) { p.floor = h.y = 0.15; h.x = A.x; h.z = A.z; } // the edge of a canal: back onto the path
    // with the leader
    if (lead) { const l = lead; if (l.dead || (l.spot && !p.spot)) { p.grp = null; lead = null; } else if (l.mode === 'ring' && l.ring === r) { p.dir = l.dir; let e = l.s - p.back * l.dir - p.s; if (ring.closed) e -= Math.round(e / ring.len) * ring.len; e *= l.dir; p.pref = l.lat + p.side; want = clamp(l.cur + e * 0.9, 0.35, l.v * 1.6); if (Math.abs(e) > 14) p.grp = null; } else if (l.link && !p.link && (l.mode === 'go' || l.mode === 'wait') && l.id >= 0) { if (approach(p, l.link, l.id, l.end)) return; } else if (l.link && l.mode === 'cross') { p.link = l.link; p.id = l.id; p.end = l.end; if (Math.hypot(l.h.x - h.x, l.h.z - h.z) < 7) { setOff(p, 'walk', l.due); p.hurry = l.hurry; return; } p.link = null; p.grp = null; } else if (l.mode === 'react' || l.mode === 'flee' || l.mode === 'down') { react(p, 'idle', 1, l.h.x, l.h.z); p.cool = 0; return; } else p.grp = null; }
    // other people: the nearer and the more head-on, the wider the berth
    cost.fill(0); const n = find(h.x, h.z, 3.4), me = g.view === 'walk' ? 1 : 0; let ahead = 9, their = 0;
    for (let i = 0; i < n + me; i++) {
      const o = i < n ? Q[i] : null; if (o === p) continue; const q = o ? o.h : g.me, dx = q.x - h.x, dz = q.z - h.z, f = (dx * A.tx + dz * A.tz) * p.dir; if (f < 0.05 || f > 3.4) continue; const l = lat + dx * A.nx + dz * A.nz, ov = q.speed * (Math.sin(q.heading) * A.tx + Math.cos(q.heading) * A.tz) * p.dir; if (o && o.grp && o.grp === p.grp) continue;
      if (Math.abs(l - lat) < 0.5 && f < ahead) { ahead = f; their = ov; } if (p.cur - ov < 0.08 && f > 0.9) continue; const w = (3.6 - f) * (o ? 1.3 : 2); for (let j = 0; j < LANES; j++) { const e = Math.abs(laneAt(j) - l); if (e < 0.8) cost[j] += w * (1 - e / 0.8); }
    }
    let best = 1e9, pick = laneOf(lat); const pref = p.pref + (phone ? Math.sin(g.time * 0.7 + p.rnd * 9) * 0.7 : 0); for (let j = 0; j < LANES; j++) if (m & (1 << j)) { const l = laneAt(j), e = Math.abs(l - pref) * 0.5 + Math.abs(l - lat) * 0.6 + cost[j]; if (e < best) { best = e; pick = j; } } p.lat = laneAt(pick);
    if (raining && !h.umbrella) want = Math.max(want, 2.3 + p.rnd * 0.8); if (phone) want *= 0.78; if (p.hurry > 0) want = Math.max(want * 1.5, 2.2); if (ahead < 1.05 && their < want) want = Math.max(ahead < 0.55 ? 0.15 : 0.4, their); p.want = want;
    // a new stretch of pavement: a crossing here? shelter from the rain? over the road without one?
    const at = Math.floor(p.s / CELL); if (at === p.cell) return; p.cell = at; if (lead || p.kind === 'police') return;
    for (const e of pave.ends[r]) if (Math.abs(e.s - p.s) < CELL && e.id !== p.last) { p.last = e.id; if (rnd() < (e.link.kind < 2 ? (bus.s * (h.x - g.px) + bus.c * (h.z - g.pz) > 12 ? 0.75 : 0.4) /* the driver should see somebody cross */ : quarter === 'india' ? 0.3 : 0.14) && Math.hypot(e.link.ax - e.link.bx, e.link.az - e.link.bz) < 36 && approach(p, e.link, e.id, e.end)) return; }
    if (raining && !h.umbrella && !p.grp && rnd() < 0.3) { const w = pave.wall(r, p.s); if (w >= 0 && !pave.mouth(r, p.s)) { const l = laneAt(w), x = A.x + A.nx * l, z = A.z + A.nz * l; if (!find(x, z, 0.6)) { go(p, x, z, 2.4, shelter); return; } } }
    if (rnd() < (quarter === 'india' ? 0.012 : 0.0025) && !raining && !g.coach.tutorial) jaywalk(p, 0);
  }
  const shelter = (p: Ped) => { pave.at(p.ring, p.s, p.k, B); p.mode = 'react'; p.t = 25 + rnd() * 50; p.face = Math.atan2(-B.nx, -B.nz) + (rnd() - 0.5) * 0.6; p.mood = p.phone > never ? 'phone' : 'idle'; p.after = 'idle'; };

  function move(p: Ped, dt: number) {
    const h = p.h; if (p.cool > 0) p.cool -= dt; if (p.hurry > 0) p.hurry -= dt;
    switch (p.mode) {
      case 'ring': {
        if ((p.tick -= dt) <= 0) { p.tick = p.phone > 0 ? 0.6 : 0.2 + p.rnd * 0.1; look(p); if (p.mode !== 'ring') return; }
        if (p.phone > never) { const was = p.phone > 0; p.phone += was ? -dt : dt; if (was !== p.phone > 0) p.phone = was ? -(8 + rnd() * 22) : 6 + rnd() * 14; }
        pave.at(p.ring, p.s + p.dir * 1.3, p.k, A); step(p, A.x + A.nx * p.lat, A.z + A.nz * p.lat, p.want, dt); p.s = pave.project(p.ring, h.x, h.z, p.k, A); p.k = A.k; h.anim = p.cur > 2.05 ? 'run' : p.phone > 0 && !raining ? 'phone' : 'walk'; break;
      }
      case 'go': { const d = Math.hypot(p.x1 - h.x, p.z1 - h.z); if (d < 0.18 || (p.t -= dt) < 0) { const f = p.then; p.then = null; if (p.t < 0 && d > 1.5) { if (p.spot) { p.spot.ped = null; p.spot = null; } stroll(p); } else if (f) f(p); else stroll(p); return; } step(p, p.x1, p.z1, Math.min(p.want, 0.35 + d * 1.8), dt); if (d > 1.4) solid(p); h.anim = p.cur > 2.05 ? 'run' : 'walk'; break; }
      case 'wait': stand(p, dt); h.anim = p.phone > never && p.rnd > 0.4 ? 'phone' : 'idle'; if ((p.tick -= dt) <= 0) { p.tick = 0.25; if (p.grp && p.grp.lead !== p && p.grp.lead.dead) p.grp = null; if (W.surface(h.x, h.z, h.y) === 'road') stroll(p); else look4gap(p, 0.25); } break;
      case 'cross': {
        const l = p.link!, e = p.end, x0 = endX(l, e), z0 = endZ(l, e), L = Math.hypot(l.bx - l.ax, l.bz - l.az), ux = (endX(l, 1 - e) - x0) / L, uz = (endZ(l, 1 - e) - z0) / L; p.along = (h.x - x0) * ux + (h.z - z0) * uz; p.due -= dt; const left = L - p.along; if (left < 0.5 || (p.t -= dt) < 0) { if (left < 3) arrive(p); else { p.link = null; stroll(p); } return; }
        let v = p.v * 1.1; if (l.kind === 0) v = clamp(left / Math.max(0.4, p.due - 0.7), v, 2.7); if (p.hurry > 0) v = Math.max(v, 2.3); if (p.block > 0) { p.block -= dt; v = 0; } step(p, p.x1, p.z1, v, dt); solid(p); h.anim = p.mood === 'wave' ? 'wave' : p.cur > 2.05 ? 'run' : 'walk'; break;
      }
      case 'stay': { stand(p, dt); if ((p.t -= dt) < 0) { const o = p.spot; if (!o) { stroll(p); return; } const alt = o.other && h.anim === o.anim && rnd() < 0.6; h.anim = alt ? o.other! : o.anim; p.t = alt ? 2 + rnd() * 4 : 4 + rnd() * 10; } break; }
      case 'flee': h.x += p.vx * dt; h.z += p.vz * dt; h.heading = wrap(h.heading + clamp(wrap(Math.atan2(p.vx, p.vz) - h.heading), -14 * dt, 14 * dt)); h.speed = p.cur = Math.hypot(p.vx, p.vz); h.anim = 'run'; solid(p); if ((p.t -= dt) < 0) calm(p); break;
      case 'down': h.x += p.vx * dt; h.z += p.vz * dt; p.vx = damp(p.vx, 0, 3.2, dt); p.vz = damp(p.vz, 0, 3.2, dt); h.speed = p.cur = 0; solid(p); h.anim = p.t > 1.2 ? 'fall' : 'idle'; if ((p.t -= dt) < 0) { p.after = 'angry'; p.line = 'crash_person_near'; calm(p); } break;
      case 'react': stand(p, dt); h.anim = p.mood; if ((p.t -= dt) < 0 || (p.after === 'idle' && !raining)) { p.after = null; resume(p); } break;
      case 'stairs': { const w = p.path!, i = p.leg * 3, dx = w[i] - h.x, dy = w[i + 1] - h.y, dz = w[i + 2] - h.z, d = Math.hypot(dx, dz), m = 1.15 * dt; h.anim = 'walk'; h.speed = p.cur = 1.15; if (d <= m) { h.x = w[i]; h.y = w[i + 1]; h.z = w[i + 2]; if (++p.leg * 3 >= w.length) { const f = p.then; p.then = null; p.path = null; if (f) f(p); else stroll(p); } return; } h.heading = wrap(h.heading + clamp(wrap(Math.atan2(dx, dz) - h.heading), -6 * dt, 6 * dt)); h.x += (dx / d) * m; h.z += (dz / d) * m; h.y += (dy / d) * m; return; }
    }
    if (p.mode === 'stay') return; if (p.mode !== 'ring' && p.mode !== 'wait') p.floor = W.groundY(h.x, h.z, h.y); if (p.floor > -0.5 && Math.abs(p.floor - h.y) > 1e-3) h.y = damp(h.y, p.floor, 14, dt); // strollers feel for the ground when they look around
  }
  /** After a scare: off the road first, then say what there is to say. */
  function calm(p: Ped) {
    if (p.link && p.mode === 'flee' && W.surface(p.h.x, p.h.z, p.h.y) === 'road') { const a = p.after, l = p.line; resume(p); if ((p.mode as string) === 'cross') { p.after = a; p.line = l; return; } } p.link = null; const mood = p.after ?? 'idle';
    if (W.surface(p.h.x, p.h.z, p.h.y) === 'road') { const n = pave.nearest(p.h.x, p.h.z, 40); if (n) { pave.at(n.ring, n.s, 0, A); const l = pave.kerbside(n.ring, n.s); go(p, A.x + A.nx * l, A.z + A.nz * l, 2.6, (q) => { scold(q, mood); }); return; } } scold(p, mood);
  }
  function scold(p: Ped, mood: PedAnim) { react(p, mood, mood === 'idle' ? 0.8 : 1.8 + rnd() * 1.4); p.after = null; if (p.line) { say(p, p.line); p.line = null; } }

  // ---- the bus
  /** Out of its way: to the side that is nearer and free. e = metres left of the middle of its path, t = seconds until it is here. */
  function dodge(p: Ped, e: number, t: number, v: number) {
    const h = p.h, need = bus.H + 0.75; let best = 1e9, sx = 0; for (const s of [1, -1]) { const d = need - s * e, x = h.x + bus.c * s * d, z = h.z - bus.s * s * d, f = W.surface(x, z, h.y); if (!W.clear(h.x, h.z, x, z) || f === 'water' || W.pushOut(x, z, h.y, 0.24, out as never)) continue; const k = d + (f === 'road' ? 0.8 : 0); if (k < best) { best = k; sx = s * d; } }
    if (!sx) sx = (e >= 0 ? 1 : -1) * (need - Math.abs(e)); const sp = clamp(Math.abs(sx) / Math.max(0.12, t - 0.25), v < 3 ? 1.8 : 2.8, 6), run = Math.abs(sx) / sp; leaveKerb(p); if (p.mode === 'stairs') return; const s = Math.sign(sx), f = v > 0 ? 0.12 : -0.12; p.vx = (bus.c * s + bus.s * f) * sp; p.vz = (-bus.s * s + bus.c * f) * sp; p.mode = 'flee'; p.t = run + 0.08; p.then = null;
    const cross = p.link && p.link.kind === 2, path = W.surface(g.bus.x, g.bus.z, g.bus.y) !== 'road'; if (Math.abs(v) < 2.2) { p.after = 'idle'; p.line = null; } else { p.after = rnd() < (cross ? 0.35 : 0.8) ? 'angry' : 'wave'; p.line = path ? 'pavement_drive' : cross ? 'jaywalk_excuse' : 'crash_person_near'; }
  }
  function knock(p: Ped, vx: number, vz: number, speed: number) {
    leaveKerb(p); p.mode = 'down'; p.t = 4.2; p.vx = vx; p.vz = vz; p.link = null; p.then = null; p.h.heading = Math.atan2(-vx, -vz); p.h.anim = 'fall';
    if (bumpT <= 0) { bumpT = 1.2; g.events.emit('bus:bump', { speed, what: 'person', x: p.h.x, z: p.h.z }); g.shake(0.2); } if (fineT <= 0) { fineT = 2.5; g.law.fine('knockperson'); }
  }
  function mind(dt: number) {
    const b = g.bus, v = b.speed, av = Math.abs(v), k = av > 1 ? clamp(b.yaw / v, -0.12, 0.12) : 0, far = bus.F + 3 + av * 1.7, far2 = far * far; let inWay = false;
    for (let i = peds.length - 1; i >= 0; i--) {
      const p = peds[i], h = p.h, dx = h.x - b.x, dz = h.z - b.z, d2 = dx * dx + dz * dz; if (d2 > far2 || p.mode === 'stairs') continue; const x = bus.c * dx - bus.s * dz, z = bus.s * dx + bus.c * dz, H = bus.H + R, F = bus.F + R, K = bus.B + R;
      if (Math.abs(x) < H && z < F && z > -K) { // touching: whatever happens, never under the bus
        const px = H - Math.abs(x), pf = F - z, pr = K + z, side = x >= 0 ? 1 : -1, lead = (v >= 0 ? pf : pr) < px + 0.35 && av > 0.2, vn = lead ? av : px < Math.min(pf, pr) ? (b.yaw * z + b.slide) * side : 0; let nx = x, nz = z;
        if (lead) { nz = v >= 0 ? F : -K; nx = x + side * (av > 1.5 ? 5 : 1.8) * dt; } else if (px <= Math.min(pf, pr)) nx = side * H; else nz = pf < pr ? F : -K; h.x = b.x + bus.c * nx + bus.s * nz; h.z = b.z - bus.s * nx + bus.c * nz; solid(p);
        if (vn > 0.7 && vn <= PUSH && p.mode !== 'down') { if (p.mode !== 'react' && p.cool <= 0) { react(p, 'angry', 1.5); say(p, 'crash_person_near'); } }
        else if (vn > PUSH && p.mode !== 'down') { const s = lead ? 2.6 + av * 0.12 : vn + 1.5, f = lead ? v * 0.75 : 0; knock(p, (bus.c * side * s + bus.s * f), (-bus.s * side * s + bus.c * f), vn); if (lead) p.vx += bus.c * side; } else if (p.mode === 'stay' || p.mode === 'wait') { if (p.spot) { p.spot.ped = null; p.spot = null; } react(p, 'idle', 0.6); } continue;
      }
      if (p.mode === 'down' || p.mode === 'flee' || av < 0.35) continue; const ahead = v > 0 ? z - bus.F : -bus.B - z;
      if (ahead > -0.6) { const e = x - k * z * z * 0.5, t = ahead / av; if (Math.abs(e) < bus.H + 0.42 && t < 1.25 && ahead < 22) { dodge(p, e, t, v); continue; }
        if (p.mode === 'cross') { const side = (Math.sin(h.heading) * bus.c - Math.cos(h.heading) * bus.s) * p.cur; if (Math.abs(e) < 4.5 && ahead < 14) inWay = true; if (av > 2 && t < 1.7 && Math.abs(e) < 4 && e * side < 0 && Math.abs(e) > bus.H + 0.42 && Math.abs(e + side * (t + 0.3)) < bus.H + 0.5) p.block = 0.35; } } // stops short and lets it pass
      else if (Math.abs(x) < bus.H + 0.6 && av > 0.5) { const s = (x >= 0 ? 1 : -1) * 1.3 * dt; h.x += bus.c * s; h.z -= bus.s * s; if (p.mode !== 'ring' && p.mode !== 'cross') solid(p); }
    }
    // everybody has stood aside for the queue at the zebra long enough: let the bus go first
    if (av < 0.5 && inWay) { blockT += dt; if (blockT > 7) { blockT = 0; yieldT = 5; const n = find(b.x + bus.s * (bus.F + 3), b.z + bus.c * (bus.F + 3), 7); for (let i = 0; i < n; i++) if (Q[i].mode === 'wait') { react(Q[i], 'wave', 2.2); break; } } } else if (!inWay) blockT = Math.max(0, blockT - dt);
  }
  function honk() {
    const b = g.bus; let loud: Ped | null = null, bd = 1e9; for (const p of peds) {
      const dx = p.h.x - b.x, dz = p.h.z - b.z, x = bus.c * dx - bus.s * dz, z = bus.s * dx + bus.c * dz - bus.F, d = Math.hypot(x, z); if (z < -3 || d > 26 || Math.abs(x) > 4 + z * 0.6) continue; if (p.mode === 'cross') { p.hurry = 3; p.block = 0; if (p.mood !== 'wave' && rnd() < 0.3) p.mood = 'wave'; if (d < bd) { bd = d; loud = p; } }
      else if (d < 15 && p.cool <= 0 && (p.mode === 'ring' || p.mode === 'stay') && !p.spot?.seat) { react(p, 'idle', 0.7 + rnd() * 0.8); if (d < bd) { bd = d; loud = p; } }
    }
    if (loud && hornT <= 0) { hornT = 7; if (loud.mode === 'react') { loud.mood = rnd() < 0.6 ? 'angry' : 'wave'; loud.t = 2.2; } say(loud, 'honked_at'); }
  }
  g.events.on('bus:horn', (e) => { if (e.on && !hornWas) honk(); hornWas = e.on; });

  // ---- a few times a second
  /** People keep half a metre apart. A third of them each step is enough. */
  function apart() {
    for (let i = stepN % 3; i < peds.length; i += 3) { const p = peds[i]; if (p.mode === 'stay' || p.mode === 'stairs') continue; const n = find(p.h.x, p.h.z, 0.46); for (let j = 0; j < n; j++) { const q = Q[j]; if (q === p) continue; let dx = p.h.x - q.h.x, dz = p.h.z - q.h.z, d = Math.hypot(dx, dz); if (d < 1e-3) { dx = Math.sin(i * 2.4); dz = Math.cos(i * 2.4); d = 1; } const m = ((0.46 - Math.min(d, 0.46)) / d) * 0.3; p.h.x += dx * m; p.h.z += dz * m; if (q.mode !== 'stay' && q.mode !== 'stairs') { q.h.x -= dx * m; q.h.z -= dz * m; } } }
    if (g.view !== 'walk') return; const me = g.me, n = find(me.x, me.z, 2.6);
    for (let j = 0; j < n; j++) { const p = Q[j], dx = p.h.x - me.x, dz = p.h.z - me.z, d = Math.hypot(dx, dz) || 1e-3; if (d < 0.56 && p.mode !== 'stairs' && !p.spot?.seat) { p.h.x += (dx / d) * (0.56 - d); p.h.z += (dz / d) * (0.56 - d); if (p.cool <= 0 && (p.mode === 'ring' || p.mode === 'wait' || p.mode === 'stay')) { react(p, me.speed > 2.6 ? 'angry' : 'idle', me.speed > 2.6 ? 2 : 0.9, me.x, me.z); if (me.speed > 2.6) say(p, 'crash_person_near'); } }
      else if (p.mode === 'ring' && p.cool <= 0 && greetT <= 0 && p.phone <= 0 && !p.grp && me.speed < 3 && (-dx * Math.sin(p.h.heading) - dz * Math.cos(p.h.heading)) / d > 0.6 && rnd() < 0.05) { greetT = 16 + rnd() * 20; react(p, 'wave', 1.6, me.x, me.z); if (p.kind === 'pakcik' || p.kind === 'anneh' || (g.env.hour < 11.5 && (p.kind === 'uncle' || p.kind === 'nsf' || p.kind === 'auntie'))) say(p, 'board_greet'); } }
  }
  /** One person near the bus who thinks there is time enough: across, hand up, sorry ah. Not in front of somebody's very first bus. */
  function show() {
    const b = g.bus; if (g.view === 'walk' || b.speed < 4 || b.speed > 14.5 || raining || g.coach.tutorial) { showT = 3; return; } const from = Math.floor(rnd() * peds.length); showT = 1.2;
    for (let i = 0, tries = 0; i < peds.length && tries < 5; i++) { const p = peds[(from + i) % peds.length]; if (p.mode !== 'ring' || p.grp || p.kind === 'kid' || p.kind === 'police') continue; const dx = p.h.x - b.x, dz = p.h.z - b.z, x = bus.c * dx - bus.s * dz, z = bus.s * dx + bus.c * dz; if (Math.abs(x) > 18 || z < 22 + b.speed * 1.2 || z > 65) continue; let near = 99; for (const e of pave.ends[p.ring]) if (e.link.kind < 2) near = Math.min(near, Math.abs(e.s - p.s)); if (near < 9) continue; tries++; if (jaywalk(p, 0.7)) { showT = (quarter === 'india' ? 14 : 28) + rnd() * 25; return; } }
  }
  let cand = new Int32Array(0), sums = new Float32Array(0), candN = 0, candT = 0, cx = 1e9, cz = 1e9;
  function streets() { const l: number[] = []; pave.nodes(g.px, g.pz, REACH, (i) => { if (!pave.thin(pave.nodeRing[i])) l.push(i); }); if (l.length > cand.length) { cand = new Int32Array(l.length * 2); sums = new Float32Array(l.length * 2); } let t = 0; candN = l.length; for (let i = 0; i < candN; i++) { cand[i] = l[i]; t += pave.nodeHot[l[i]]; sums[i] = t; } cx = g.px; cz = g.pz; candT = 1.5; }
  function appear(): boolean {
    if (!candN) return false; const u = rnd() * sums[candN - 1]; let lo = 0, hi = candN - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sums[m] < u) lo = m + 1; else hi = m; } const i = cand[lo], r = pave.nodeRing[i], s = pave.wrap(r, pave.nodeS[i] + rnd() * 8), x = pave.nodeX[i], z = pave.nodeZ[i];
    const d = Math.hypot(x - g.px, z - g.pz); if (d < (fill > 0 ? 5 : 16) || (fill <= 0 && !hidden(x, z)) || (!W.clear(g.px, g.pz, x, z) && rnd() > 0.1)) return false; const m = pave.lanes(r, s); if (!m || pave.mouth(r, s)) return false;
    const hour = g.env.hour, jog = (quarter === 'park' || quarter === 'bay') && ((hour > 5.5 && hour < 9) || (hour > 17.5 && hour < 21)) && !raining && rnd() < 0.3, kind = jog ? (rnd() < 0.7 ? 'tourist' : rnd() < 0.5 ? 'student_m' : 'student_f') : pickKind(quarter, hour, rnd()), way = rnd() < 0.5 ? 1 : -1, more = jog ? [] : company(kind, hour, quarter, rnd), n = more.length + 1, abreast = n < 4 || kind.startsWith('office') ? n : 2; let lead: Ped | null = null; const base = -0.4 + rnd() * rnd() * 4.4;
    for (let q = 0; q < n && peds.length < g.quality.maxPeds; q++) {
      const side = (q % abreast) * 0.72, back = Math.floor(q / abreast) * 0.9 + (q % 2) * 0.15, s1 = pave.wrap(r, s - way * back), f = pave.lanes(r, s1); let best = -1, bd = 9; for (let j = 0; j < LANES; j++) if (f & (1 << j)) { const e = Math.abs(laneAt(j) - base - side); if (e < bd) { bd = e; best = j; } } if (best < 0) continue; pave.at(r, s1, -1, C); const l = laneAt(best), px = C.x + C.nx * l, pz = C.z + C.nz * l; if (find(px, pz, 0.5)) continue;
      const p = make(q ? more[q - 1] : kind, px, W.groundY(px, pz, 0.15), pz, Math.atan2(C.tx * way, C.tz * way)); if (!p) return lead !== null; p.ring = r; p.s = s1; p.k = C.k; p.dir = way; p.lat = l; p.pref = base + side; if (jog) { p.v = p.want = 2.5 + rnd() * 0.6; p.phone = never; } p.cur = p.v; if (!lead) lead = p; else { p.v = lead.v; p.phone = Math.min(p.phone, -5); } if (n > 1) { p.grp = lead.grp ?? { lead }; p.side = side; p.back = back; }
    } index(); return lead !== null;
  }
  const S: Street = { g, pave, rnd, peds, limit: 0, get filling() { return fill > 0; }, hidden, make, drop, go, stroll, settle, say, passer(x, z, r) { const n = find(x, z, r); for (let i = 0; i < n; i++) if (Q[i].mode === 'ring' && !Q[i].grp && Q[i].kind !== 'police' && Q[i].kind !== 'kid') return Q[i]; return null; } }, scenes = createScenes(S);

  function manage(dt: number) {
    lens(); const px = g.px, pz = g.pz, hour = g.env.hour; if (Math.hypot(px - lx, pz - lz) > 45) { for (let i = peds.length - 1; i >= 0; i--) if (Math.hypot(peds[i].h.x - px, peds[i].h.z - pz) > 60) drop(peds[i]); fill = 3; candT = 0; } lx = px; lz = pz; if (peds.length > 4 || candN === 0) fill -= dt;
    quarter = quarterOf(W.district(px, pz)); const rain = g.env.rain > 0.08; full = busy(quarter, hour) * (rain ? 0.65 : 1);
    if (rain !== raining) { raining = rain; let who: Ped | null = null, bd = 25; for (const p of peds) { if (p.mode === 'react' && p.after === 'idle') p.t = Math.min(p.t, 1 + rnd() * 3); const d = Math.hypot(p.h.x - px, p.h.z - pz); if (rain && d < bd && voice(p.kind, 'rain_start')) { bd = d; who = p; } } if (who) say(who, 'rain_start'); }
    hot = !rain && g.env.night < 0.02 && hour > 10.3 && hour < 16.5; for (const p of peds) { const want = (raining && p.brolly) || (hot && p.shade); if (p.h.umbrella !== want && rnd() < 0.12) p.h.umbrella = want; }
    const most = Math.round(g.quality.maxPeds * Math.min(1, Math.max(0, api.density))), goal = Math.round(most * full); S.limit = Math.min(most, goal + 6); if ((candT -= dt) <= 0 || Math.hypot(px - cx, pz - cz) > 20) streets(); const fast = g.view !== 'walk' && g.bus.speed > 5;
    for (let i = peds.length - 1; i >= 0; i--) { const p = peds[i], dx = p.h.x - px, dz = p.h.z - pz, d = Math.hypot(dx, dz); if (d > REACH + 18 || p.t < -90 || (d > 62 && fast && (p.h.x - camX()) * dir.x + (p.h.z - camZ()) * dir.z < 0)) drop(p); }
    if (peds.length > goal * 0.9) { const p = peds[Math.floor(rnd() * peds.length)]; if (p && !p.spot && Math.hypot(p.h.x - px, p.h.z - pz) > 40 && (peds.length > goal + 4 || rnd() < 0.3) && hidden(p.h.x, p.h.z) && !W.clear(px, pz, p.h.x, p.h.z)) drop(p); } // nobody can see this one: use the place for a street somebody looks at
    const room = goal - Math.min(goal * 0.45, scenes.wanted()); let walkers = 0; for (const p of peds) if (!p.spot) walkers++; for (let k = fill > 0 ? 40 : 6, got = fill > 0 ? 99 : 2; k > 0 && got > 0 && walkers < room && peds.length < goal; k--) { const was = peds.length; if (appear()) { walkers += peds.length - was; got--; } }
    // a child sees a bus
    if (g.view !== 'walk' && Math.abs(g.bus.speed) < 9) for (const p of peds) if (p.kind === 'kid' && p.cool <= 0 && (p.mode === 'wait' || (p.mode === 'ring' && !pave.mouth(p.ring, p.s))) && Math.hypot(p.h.x - g.bus.x, p.h.z - g.bus.z) < 13 && rnd() < 0.1) { react(p, 'wave', 2.4); p.cool = 40; }
    if ((showT -= dt) <= 0) show();
  }

  function flee(x: number, z: number, r: number) { index(); const n = find(x, z, r), l = Q.slice(0, n); for (const p of l) { if (p.mode === 'down' || p.mode === 'stairs') continue; leaveKerb(p); const dx = p.h.x - x, dz = p.h.z - z, d = Math.hypot(dx, dz) || 1, v = 2.4 + rnd(); p.mode = 'flee'; p.vx = (dx / d) * v; p.vz = (dz / d) * v; p.t = 0.35 + rnd() * 0.25; p.then = null; p.line = null; p.after = rnd() < 0.3 ? 'angry' : 'idle'; } }
  const api: Peds & { readonly busy: number; readonly people: readonly Ped[] } = {
    density: 1, people: peds, get busy() { return full; },
    near(x, z, r) { const a1 = Math.floor((x + r + 0.2) / GRID), b0 = Math.floor((z - r - 0.2) / GRID), b1 = Math.floor((z + r + 0.2) / GRID), r2 = r * r; for (let a = Math.floor((x - r - 0.2) / GRID); a <= a1; a++) for (let b = b0; b <= b1; b++) for (let i = head[hash(a, b)]; i >= 0; i = next[i]) { const p = peds[i]; if (p && (p.h.x - x) ** 2 + (p.h.z - z) ** 2 < r2) return p.h; } return null; },
    scare: flee,
    clear(x, z, r) { for (let i = peds.length - 1; i >= 0; i--) if (Math.hypot(peds[i].h.x - x, peds[i].h.z - z) < r) drop(peds[i]); index(); if (r > 20) fill = 3; },
    update(dt) {
      stepN++; const b = g.bus, sp = b.spec; bus.s = Math.sin(b.heading); bus.c = Math.cos(b.heading); bus.F = sp.wheelbase / 2 + sp.frontOverhang; bus.B = sp.wheelbase / 2 + sp.rearOverhang; bus.H = sp.width / 2; hornT -= dt; sayT -= dt; fineT -= dt; bumpT -= dt; yieldT -= dt; greetT -= dt;
      if ((slow -= dt) <= 0) { manage(0.1 - slow); slow = 0.1; } scenes.update(dt); index(); for (let i = peds.length - 1; i >= 0; i--) { const p = peds[i]; if (p) move(p, dt); } apart(); mind(dt); index();
    },
    dispose() { while (peds.length) drop(peds[peds.length - 1]); scenes.reset(); },
  };
  return api;
}

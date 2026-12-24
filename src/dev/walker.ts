// The robot walker: gets off the bus and walks about like a player, through the same stick and the same use key. Used by the testers (window.walker).
// Every scenario is a generator: one `yield` is one step of the game. It is moved on from inside input.read, so it runs the same live and in fast mode.
import { clamp, wrap } from '../core/shared';
import type { Game } from '../game/api';
import type { FootMore } from '../game/foot';
import type { ErrandId } from '../game/foot/errands';
import { DRINKS } from '../game/foot/town';
import { perk } from '../game/foot/perks';
import { RADIUS, floor, freeNear, newHit, onRing, push, ringAt, type P2 } from '../game/foot/util';

/** stuck = no direction works; blocked = the way that looked free was not; the rest: went through something, or something the player wanted did not work. */
export interface Trouble { kind: 'stuck' | 'blocked' | 'wall' | 'bus' | 'car' | 'water' | 'drop' | 'fall' | 'noexit' | 'noenter' | 'noway' | 'failed'; x: number; z: number; seconds: number; why: string; at: string }
export interface WalkReport { time: number; metres: number; done: Record<string, unknown>[]; troubles: Trouble[]; /** share of the time the camera was squeezed against the captain, or had a car or the bus around it */ tight: number; inside: number }
export interface Walker {
  on: boolean; /** as fast as it goes, a picture now and then */ fast: boolean; /** game steps per look at the keys: 2 or 3 is a slow phone */ frame: number; report: WalkReport;
  /** Each bus stop used by a route, by number: park, get off, 60 m away, round the block, back, get on. */ stops(from?: number, to?: number): Promise<WalkReport>;
  /** Walk about for so many seconds, half of the time without looking where. */ wander(seconds: number): Promise<WalkReport>;
  /** A hawker centre, by name or number: every drink, both ways of standing up, the cat. */ visit(place?: string | number): Promise<WalkReport>;
  errands(ids?: ErrandId[]): Promise<WalkReport>; /** Where a drinks stall can stand so that somebody from the bus gets there: the list SITES in foot/town.ts. */ survey(from?: number, to?: number): Promise<WalkReport>; stop(): void; /** Any of these by hand: `walker.play(function* () {...})`. */ play(s: () => Script): Promise<WalkReport>;
  go(x: number, z: number, o?: Go): Script; tap(match: RegExp, wait?: number): Script; off(): Script; back(): Script; wait(s: number, until?: () => boolean): Script; routeStops: number[];
}
interface Go { run?: boolean; near?: number; /** straight on, whatever is in the way */ blind?: boolean; max?: number; until?: () => boolean; quiet?: boolean }
type Script = Generator<Promise<unknown> | void, boolean, void>;
const CELL = 0.5, IDS: ErrandId[] = ['card', 'trolley', 'tourist', 'photo', 'chope', 'kopi', 'lion', 'umbrella'];

export function createWalker(g: Game, foot: FootMore): Walker {
  const I = g.input as { moveX: number; moveY: number; run: boolean; lookX: number; lookY: number }, me = g.me, W = window as unknown as { step(dt: number): void; cam: { yaw: number; update(dt: number): void } }, hit = newHit(), l = { x: 0, z: 0 }, V = g.camera.position.clone(), read = g.input.read;
  const routeStops = [...new Set(g.world.routes.flatMap((r) => r.stops))], r1 = (n: number) => +n.toFixed(1);
  let script: Script | null = null, held = false, loading = false, sx = 0, sz = 0, run = false, DT = 1 / 30, at = '', carT = 0, wasDown = false, lx = 0, lz = 0, ly = 0, lastState = 'bus', steps = 0, tight = 0, inside = 0, toast = '', end: (() => void) | null = null, seed = 7;
  const fresh = (): WalkReport => ({ time: 0, metres: 0, done: [], troubles: [], tight: 0, inside: 0 }), rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bad = (kind: Trouble['kind'], why: string, seconds = 0) => { const L = w.report.troubles, e = L[L.length - 1]; if (e && e.kind === kind && e.at === at && Math.hypot(e.x - me.x, e.z - me.z) < 3) { e.seconds = r1(e.seconds + seconds); return; } if (L.length < 200) L.push({ kind, x: r1(foot.state === 'bus' ? g.bus.x : me.x), z: r1(foot.state === 'bus' ? g.bus.z : me.z), seconds: r1(seconds), why, at }); };

  // ---------------------------------------------------------------- what must never happen
  const inBus = (x: number, z: number, m: number) => { const S = g.bus.spec; g.bus.toLocal(x, z, l); return Math.abs(l.x) < S.width / 2 + m && l.z < S.wheelbase / 2 + S.frontOverhang + m && l.z > -S.wheelbase / 2 - S.rearOverhang - m; };
  const inCar = (x: number, z: number, m: number, still = false) => g.traffic.cars.some((c) => { if (still && Math.abs(c.speed) > 0.5) return false; const dx = x - c.x, dz = z - c.z, s = Math.sin(c.heading), k = Math.cos(c.heading); return Math.abs(c.h.y - me.y) < 2 && Math.abs(k * dx - s * dz) < c.h.width / 2 + m && Math.abs(s * dx + k * dz) < c.h.length / 2 + m; });
  function watch(dt: number) {
    const st = foot.state, R = w.report; R.time += dt; const d = Math.hypot(me.x - lx, me.z - lz);
    if (st === 'walk' && lastState === 'walk') {
      R.metres += d; if (d > 0.01 && !g.world.clear(lx, lz, me.x, me.z) && g.world.pushOut((lx + me.x) / 2, (lz + me.z) / 2, me.y, 0.3, hit) && hit.hit === 'building') bad('wall', `jumped ${d.toFixed(2)} m through a wall`);
      if (inBus(me.x, me.z, -0.1)) bad('bus', 'inside the bus', dt); carT = inCar(me.x, me.z, -0.1) ? carT + dt : 0; if (carT > 0.3) bad('car', 'inside a car', dt);
      if (floor(g, me.x, me.z, me.y) < -0.5) bad('water', 'standing on water', dt); if (ly - me.y > 1.1) bad('drop', `fell ${(ly - me.y).toFixed(1)} m`); if (me.onGround) ly = me.y;
      const down = me.handle?.anim === 'fall'; if (down && !wasDown) bad('fall', 'knocked over'); wasDown = down;
      const c = g.camera.position; steps++; if (Math.hypot(c.x - me.x, c.z - me.z) < 1.4) tight++; if (c.y < g.bus.y + 3 && inBus(c.x, c.z, 0) || c.y < me.y + 1.5 && inCar(c.x, c.z, 0)) inside++; R.tight = +(tight / steps).toFixed(3); R.inside = +(inside / steps).toFixed(3);
    } else { ly = me.y; carT = 0; }
    lx = me.x; lz = me.z; lastState = st;
  }

  // ---------------------------------------------------------------- the hands: stick, camera, use key
  g.input.read = (dt) => {
    read(dt); if (!script || held || loading) return; DT = dt; watch(dt); sx = sz = 0; run = false; let r: IteratorResult<Promise<unknown> | void, boolean>;
    try { r = script.next(); } catch (e) { bad('failed', String(e)); finish(); throw e; }
    if (r.done) { finish(); return; } if (r.value) { held = true; void Promise.race([r.value, new Promise((q) => setTimeout(q, 25000))]).then(() => { held = false; lx = me.x; lz = me.z; }); return; }
    const n = Math.hypot(sx, sz); if (n > 0.01 && foot.state !== 'bus') { const y = W.cam.yaw, s = Math.sin(y), c = Math.cos(y); I.moveX = -c * sx + s * sz; I.moveY = s * sx + c * sz; I.run = run; if (n > 0.3) I.lookX = clamp(wrap(y - Math.atan2(sx, sz)), -2.6 * dt, 2.6 * dt); } else { I.moveX = rawX; I.moveY = 0; }
  };
  let rawX = 0;
  const finish = () => { script = null; rawX = 0; w.on = false; end?.(); end = null; };
  const toastWas = g.hud.toast; g.hud.toast = (...a: Parameters<typeof toastWas>) => { toast = a[0]; toastWas(...a); };

  function* wait(s: number, until?: () => boolean): Script { for (let t = 0; t < s; t += DT) { if (until?.()) return true; yield; } return !until || until(); }
  function* tap(match: RegExp, s = 2): Script { if (!(yield* wait(s, () => !!g.foot.near && match.test(g.foot.near.text)))) return false; g.input.tap('use'); yield; yield; return true; }

  // ---------------------------------------------------------------- the eyes: a way round what stands there
  const key = (i: number, j: number) => (i + 20000) * 50000 + j + 20000;
  /** Cheapest way over open ground; roads cost more, so it keeps to the pavement. `all`: every place it can get to, instead. */
  function way(x: number, z: number, tx: number, tz: number, max: number, near = 0.7, all?: (x: number, z: number, cost: number) => void): P2[] | null {
    const i0 = Math.round(x / CELL), j0 = Math.round(z / CELL), i1 = Math.round(tx / CELL), j1 = Math.round(tz / CELL), cost = new Map<number, number>(), from = new Map<number, number>(), y = new Map<number, number>(), shut = new Set<number>(), ok = new Map<number, number>(), heap: [number, number, number][] = [];
    const put = (f: number, i: number, j: number) => { let k = heap.length; heap.push([f, i, j]); while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } };
    const get = () => { const a = heap[0], b = heap.pop()!; if (heap.length) { heap[0] = b; let k = 0; for (;;) { const c = k * 2 + 1; if (c >= heap.length) break; const m = c + 1 < heap.length && heap[c + 1][0] < heap[c][0] ? c + 1 : c; if (heap[k][0] <= heap[m][0]) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m; } } return a; };
    const h = (i: number, j: number) => (all ? 0 : Math.hypot(i - i1, j - j1) * CELL), k0 = key(i0, j0); cost.set(k0, 0); y.set(k0, me.y); put(h(i0, j0), i0, j0);
    /** 0 = no, else the price of a metre here */ const price = (i: number, j: number, k: number, y0: number) => { let v = ok.get(k); if (v !== undefined) return v; const X = i * CELL, Z = j * CELL, f = floor(g, X, Z, y0); v = f < -0.5 || f > y0 + 0.4 || f < y0 - 0.9 || push(g, X, Z, f, RADIUS + 0.04, hit) || inBus(X, Z, 0.42) || inCar(X, Z, 0.42, true) ? 0 : g.world.surface(X, Z, f) === 'road' ? 4 : 1; ok.set(k, v); if (v) y.set(k, f); return v; };
    while (heap.length) { const [, i, j] = get(), k = key(i, j); if (shut.has(k)) continue; shut.add(k); const c = cost.get(k)!; if (all) all(i * CELL, j * CELL, c);
      if (!all && Math.hypot(i * CELL - tx, j * CELL - tz) <= near) { const p: P2[] = near > 0.7 ? [{ x: i * CELL, z: j * CELL }] : [{ x: tx, z: tz }]; for (let q: number | undefined = k; q !== undefined && q !== k0; q = from.get(q)) p.push({ x: (Math.floor(q / 50000) - 20000) * CELL, z: ((q % 50000) - 20000) * CELL }); return p.reverse(); }
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const ii = i + a, jj = j + b, kk = key(ii, jj); if (shut.has(kk) || Math.hypot(ii - i0, jj - j0) * CELL > max) continue; const v = price(ii, jj, kk, y.get(k)!); if (!v) continue; const n = c + v * CELL * (a && b ? 1.414 : 1); if (n >= (cost.get(kk) ?? 1e9) || (all && n > max)) continue; if (!g.world.clear(i * CELL, j * CELL, ii * CELL, jj * CELL)) continue; cost.set(kk, n); from.set(kk, k); put(n + h(ii, jj), ii, jj); } }
    return null;
  }
  /** Shoved for three seconds and got nowhere: does any direction work? */
  function* wriggle(): Script { const x = me.x, z = me.z; let t = 0; for (let k = 0; k < 8; k++) { const a = (k * 5 % 8) * 0.785; for (let q = 0; q < 0.6; q += DT) { sx = Math.sin(a); sz = Math.cos(a); t += DT; yield; if (Math.hypot(me.x - x, me.z - z) > 0.5) { if (t > 3) bad('stuck', foot.why || 'slow to get out', t); return true; } } } bad('stuck', foot.why || 'nothing works', t + 3); return false; }
  function* go(x: number, z: number, o: Go = {}): Script {
    let path: P2[] | null = null, n = 0, still = 0, tries = 0, px = me.x, pz = me.z, t = 0; const near = o.near ?? 0.45, far = Math.hypot(x - me.x, z - me.z), max = o.max ?? 20 + far * 1.6;
    while (Math.hypot(x - me.x, z - me.z) > near) {
      if (o.until?.()) return true; if (foot.state === 'bus') return false; if ((t += DT) > max) { if (!o.quiet && !o.blind) bad('blocked', `never got to ${r1(x)}, ${r1(z)}`, t); return false; }
      if (!o.blind && !path) { path = way(me.x, me.z, x, z, Math.max(70, far * 1.5), Math.max(0.7, near * 0.85)) ?? (o.quiet ? null : way(me.x, me.z, x, z, far * 2 + 350, Math.max(0.7, near * 0.85))); /* the river: the bridge can be far */ n = 0; if (!path) { if (!o.quiet) bad('noway', `to ${r1(x)}, ${r1(z)}`); return false; } }
      let ax = x, az = z; if (path) { while (n < path.length - 1 && Math.hypot(path[n].x - me.x, path[n].z - me.z) < 0.75) n++; ax = path[n].x; az = path[n].z; } const dx = ax - me.x, dz = az - me.z, d = Math.hypot(dx, dz) || 1, k = me.handle?.anim === 'fall' ? 0 : 1; sx = (dx / d) * k; sz = (dz / d) * k; run = !!o.run && Math.hypot(x - me.x, z - me.z) > 2.5;
      if (k && Math.hypot(me.x - px, me.z - pz) < 0.5) still += DT; else if (k) { still = 0; px = me.x; pz = me.z; }
      if (still > (o.blind ? 1.2 : 3)) { still = 0; if (o.blind) { const x0 = me.x, z0 = me.z, a = Math.atan2(dx, dz) + (rnd() < 0.5 ? 1 : -1) * (0.9 + rnd() * 1.4); for (let q = 0; q < 1.6; q += DT) { sx = Math.sin(a); sz = Math.cos(a); yield; } if (Math.hypot(me.x - x0, me.z - z0) < 0.3) yield* wriggle(); if (++tries > 5) return false; } else { if (!o.quiet) bad('blocked', foot.why || 'something in the way', 3); if (!(yield* wriggle()) || ++tries > 4) return false; path = null; } px = me.x; pz = me.z; }
      yield;
    }
    return true;
  }

  // ---------------------------------------------------------------- off and on
  const park = (x: number, z: number, h: number) => (async () => { if (g.view === 'walk') { g.view = 'chase'; (window as unknown as { setMode(m: string): void }).setMode('drive'); g.input.setMode('drive', 'chase'); } await g.teleport(x, z, h); })();
  function* off(): Script { if (foot.state !== 'bus') return true; toast = ''; if (!(yield* tap(/Get off/, 5)) || !(yield* wait(6, () => foot.state === 'walk'))) { bad('noexit', toast || g.foot.near?.text || 'no prompt'); return false; } return true; }
  const door = () => { const b = g.bus; return b.toWorld(b.spec.width / 2 + 0.7, 0, b.model.doorOut.front.z, V); };
  function* home(): Script {
    let d = door(); const x = d.x, z = d.z, q = freeNear(g, x, z, g.bus.y + 0.15, 0.36, 4, true, (a, b) => !inBus(a, b, 0.42)) ?? { x, z }; const can = () => /Drive/.test(g.foot.near?.text ?? '');
    if (Math.hypot(me.x - q.x, me.z - q.z) > 9) yield* go(q.x, q.z, { run: true, near: 6 }); if (!(yield* go(q.x, q.z, { until: can }))) { d = door(); yield* go(d.x, d.z, { blind: true, max: 12, until: can }); }
    if (!(yield* tap(/Drive/, 1.5)) || !(yield* wait(7, () => foot.state === 'bus'))) { bad('noenter', g.foot.near?.text ?? 'no prompt at the door'); return false; } return true;
  }

  // ---------------------------------------------------------------- the scenarios
  function* stopRound(i: number): Script {
    const s = g.world.stops[routeStops[i]], c = Math.cos(s.heading), n = Math.sin(s.heading), k = ((i * 7) % 5) / 5 - 0.4, o = ((i * 3) % 4) * 0.2; at = `${i} ${s.name}`; yield park(s.bx + n * k * 3 - c * o, s.bz + c * k * 3 + n * o, s.heading); yield* wait(1); // never parked quite the same
    const t0 = w.report.time, m0 = w.report.metres, n0 = w.report.troubles.length; if (!(yield* off())) return false;
    const r = onRing(g, me.x, me.z), R = r && r.d < 12 ? g.world.rings[r.ring] : null; let goals: P2[] = [], area = 0;
    if (r && R?.closed && R.len > 100 && R.len < 700) for (let a = 20; a < R.len - 10; a += 20) goals.push(ringAt(g, r.ring, r.s + a, { x: 0, z: 0 }));
    const reach: [number, number, number][] = []; way(me.x, me.z, 0, 0, 95, 0, (x, z, v) => { area++; if (v > 55 && v < 75 && g.world.surface(x, z) !== 'road') reach.push([x, z, v]); });
    if (!goals.length && reach.length) { const a = reach[Math.floor(rnd() * reach.length)]; let b = a, bd = -1; for (const q of reach) { const d = Math.hypot(q[0] - a[0], q[1] - a[1]); if (d > bd) { bd = d; b = q; } } goals = [{ x: a[0], z: a[1] }, { x: b[0], z: b[1] }]; } if (area < 400) bad('noway', `shut in: only ${Math.round(area * CELL * CELL)} m² to walk on`);
    let got = 0; for (const p of goals) { const q = freeNear(g, p.x, p.z, 0.15, RADIUS + 0.05, 2.5, true); if (q && (yield* go(q.x, q.z, { run: true, near: 1.2, quiet: goals.length > 2 }))) got++; }
    const ok = yield* home(); w.report.done.push({ stop: at, goals: `${got}/${goals.length}`, back: ok, seconds: Math.round(w.report.time - t0), metres: Math.round(w.report.metres - m0), troubles: w.report.troubles.length - n0 }); return ok;
  }
  /** Park on the road nearest to a place, on the side nearer to it. */
  function* parkAt(x: number, z: number): Script { const e = g.world.nearestEdge(x, z, 160); if (!e) { bad('failed', 'no road near'); return false; } const E = e.edge, p = { x: 0, y: 0, z: 0, heading: 0 }, q = { ...p }, s = clamp(e.s, Math.min(E.len / 2, E.ma + 8), Math.max(E.len / 2, E.len - E.mb - 8)); g.world.lanePoint(E, s, 0, 1, p); if (E.lanesB > 0) { g.world.lanePoint(E, s, 0, -1, q); if (Math.hypot(q.x - x, q.z - z) < Math.hypot(p.x - x, p.z - z)) Object.assign(p, q); } yield park(p.x, p.z, p.heading); yield* wait(1); return true; }
  function* hawker(which: string | number): Script {
    const T = foot.town, s = typeof which === 'number' ? T.spots[which] : T.spots.find((q) => q.place.name.toLowerCase().includes(which.toLowerCase())); if (!s) { bad('failed', 'no such place'); return false; } at = s.place.name;
    if (foot.state === 'bus') { if (!(yield* parkAt(s.at.x, s.at.z)) || !(yield* off())) return false; } g.save.money = Math.max(g.save.money, 60); const t0 = w.report.time, n0 = w.report.troubles.length, out = { place: at, stall: false, drinks: 0, tables: 0, sat: 0, cat: '-', back: false, seconds: 0, troubles: 0 };
    const come = yield* go(s.at.x, s.at.z, { run: true, near: 9, quiet: true, max: 90, until: () => !!s.keeper && Math.hypot(me.x - s.x, me.z - s.z) < 14 }); yield* wait(3, () => !!s.keeper); out.stall = s.stall; out.tables = s.tables.length;
    if (!s.keeper) bad('failed', come ? 'nobody behind the counter' : 'could not walk there');
    else if (yield* go(s.use.x, s.use.z, { near: 0.8, run: true })) for (let i = 0; i < DRINKS.length; i++) {
      if (!(yield* tap(/Order a drink/, 3))) { bad('failed', `no order prompt, but "${g.foot.near?.text}"`); break; } yield* wait(0.2); const o = T.order; if (!o) { bad('failed', 'the order did not open, or was bought at once'); break; }
      for (let k = 0; k < DRINKS.length && T.order && T.order.i !== i; k++) { rawX = 1; yield* wait(0.1); rawX = 0; yield* wait(0.1); } const D = DRINKS[i], m = g.save.money; if (!(yield* tap(/‹/, 1)) || perk.id !== D.id || m - g.save.money < D.price - 0.51) bad('failed', `did not get ${D.id}: ${perk.id}`); else out.drinks++; yield* wait(0.7); }
    for (let i = 0; i < Math.min(2, s.tables.length); i++) for (const stick of [false, true]) { const t = s.tables[i]; if (!(yield* go(t.x, t.z, { near: 1.15, until: () => /Sit/.test(g.foot.near?.text ?? '') }))) break; if (!(yield* tap(/Sit/, 1)) || !(yield* wait(4, () => /Stand/.test(g.foot.near?.text ?? '')))) { bad('failed', `cannot sit at table ${i}: ${foot.state}, prompt "${g.foot.near?.text}", ${Math.hypot(me.x - t.x, me.z - t.z).toFixed(1)} m away`); break; } yield* wait(2); if (stick) { for (let q = 0; q < 1 && foot.state === 'sit'; q += DT) { sx = Math.sin(me.heading); sz = Math.cos(me.heading); yield; } } else yield* tap(/Stand/); if (!(yield* wait(2, () => foot.state === 'walk'))) { bad('failed', 'cannot stand up'); break; } out.sat++; yield* wait(0.3); }
    if (s.cat) { const c = s.cat; out.cat = 'no'; if ((yield* go(c.x, c.z, { near: 1, until: () => /cat/.test(g.foot.near?.text ?? '') })) && (yield* tap(/cat/, 1.5)) && (yield* wait(1, () => foot.state === 'pat')) && (yield* wait(5, () => foot.state === 'walk'))) out.cat = 'yes'; else bad('failed', `cat: ${g.foot.near?.text}`); }
    out.back = yield* home(); out.seconds = Math.round(w.report.time - t0); out.troubles = w.report.troubles.length - n0; w.report.done.push(out); return out.back;
  }
  function* site(i: number): Script {
    const T = foot.town, s = T.spots[i], p = s.place; at = p.name; if (!(yield* parkAt(p.x, p.z)) || !(yield* off())) return false; let best = 1e9, x = 0, z = 0, h = 0, walk = 0; const all: { a: number; b: number; v: number; q: number }[] = [];
    way(me.x, me.z, 0, 0, 150, 0, (a, b, v) => { const d = Math.hypot(a - p.x, b - p.z); if (d > 75 || a % 1 || b % 1) return; const f = g.world.surface(a, b); if (f !== 'road') all.push({ a, b, v, q: d * 0.7 + v * 0.45 + (f === 'grass' ? 14 : 0) }); }); all.sort((A, B) => A.q - B.q); let n = 0;
    for (const { a, b, v, q: base } of all) { if (base - 18 > best) break; if (++n % 60 === 0) yield; if (!T.fits(a, b, 0) && !T.fits(a, b, 1.571)) continue; const r = onRing(g, a, b); if (r && r.d < 2.4) continue; const e = g.world.nearestEdge(a, b, 80);
      for (let k = 0; k < 8; k++) { const H = k * 0.7854 + p.heading, sn = Math.sin(H), cs = Math.cos(H), road = e ? Math.cos(Math.atan2(e.x - a, e.z - b) - H) : 0, wall = !g.world.clear(a, b, a - sn * 2.6, b - cs * 2.6), view = g.world.clear(a + sn, b + cs, a + sn * 9, b + cs * 9), q = base - road * 5 - (wall ? 7 : 0) - (view ? 6 : 0); if (q < best && T.fits(a, b, H)) { best = q; x = a; z = b; h = H; walk = v; } } }
    if (best > 1e8) bad('failed', `no room for a stall, ${all.length} places looked at`); else w.report.done.push({ id: p.id, name: p.name, site: [r1(x), r1(z), +wrap(h).toFixed(2)], place: Math.round(Math.hypot(x - p.x, z - p.z)), walk: Math.round(walk), surface: g.world.surface(x, z) }); return true;
  }
  function* errand(id: ErrandId): Script {
    const E = foot.errands; at = id; if (id === 'umbrella') { g.sky.setWeather('storm', true); yield* wait(1); } let o = E.force(id);
    if (!o) { const l = id === 'chope' ? foot.town.spots.map((s) => s.place) : routeStops.map((i) => g.world.stops[i]); for (let k = 0; k < 8 && !o; k++) { const p = l[Math.floor(rnd() * l.length)] as P2 & { bx?: number; bz?: number; heading: number }; if (p.bx !== undefined) yield park(p.bx, p.bz!, p.heading); else yield* parkAt(p.x, p.z); yield* wait(2); o = E.force(id); } } if (!o) { bad('failed', 'no place found for it'); return false; }
    if (!(yield* off())) return false; if (!(yield* go(o.x, o.z, { near: 1.7, run: true })) || !(yield* tap(/Talk/, 2))) { bad('failed', `cannot talk: ${g.foot.near?.text ?? 'no prompt'}`); return false; }
    const t0 = w.report.time, m0 = g.save.money, d0 = w.report.metres, slow = id === 'kopi' || id === 'umbrella' || id === 'tourist', used = new Set<string>(); let line = E.goal?.text ?? '', lost = 0;
    while (E.active && w.report.time - t0 < 240) { const q = E.goal; if (q && !line.includes(q.text)) line += ' > ' + q.text; const n = g.foot.near; if (n && !/^(Drive|Order|Sit|Pat|Talk|Stand|‹)/.test(n.text)) { used.add(n.text); g.input.tap('use'); yield* wait(0.5); continue; }
      if (q?.x === undefined) { yield; continue; } const x = q.x, z = q.z!; const late = () => slow && id !== 'kopi' && Math.hypot(o!.p ? o!.p.x - me.x : 0, o!.p ? o!.p.z - me.z : 0) > (id === 'umbrella' ? 2 : 5); if (late()) { yield; continue; }
      const got = yield* go(x, z, { near: id === 'photo' ? 0.3 : id === 'chope' ? 1.3 : 0.6, run: !slow, quiet: true, max: 60, until: () => { const t = g.foot.near?.text ?? '', e = E.goal; return !E.active || late() || !e || Math.hypot((e.x ?? 0) - x, (e.z ?? 0) - z) > 1 || (!!t && !/^(Drive|Order|Sit|Pat|Talk|Stand|‹)/.test(t)); } }); if (!got) { if (++lost > 6) break; yield* go(x, z, { blind: true, max: 3 }); } yield; }
    const ok = !E.active && g.save.money > m0; if (!ok) { bad('failed', E.active ? `not finished: ${E.goal?.text}` : 'no pay'); E.drop(true); } w.report.done.push({ errand: id, ok, seconds: Math.round(w.report.time - t0), metres: Math.round(w.report.metres - d0), pay: +(g.save.money - m0).toFixed(2), line, keys: [...used].join(', ') }); yield* wait(3); if (id === 'umbrella') g.sky.setWeather('clear', true); return ok;
  }
  function* roam(seconds: number): Script {
    at = 'wander'; if (!(yield* off())) return false; const t0 = w.report.time, hx = me.x, hz = me.z; let blind = 0, looked = 0, jumps = 0; const used: Record<string, number> = {};
    while (w.report.time - t0 < seconds) {
      const a = rnd() * 6.283, d = 8 + rnd() * 55, far = Math.hypot(me.x - hx, me.z - hz) > 160, x = far ? hx : me.x + Math.sin(a) * d, z = far ? hz : me.z + Math.cos(a) * d, straight = !far && rnd() < 0.5; at = `wander ${Math.round(me.x)},${Math.round(me.z)}`;
      if (straight) { blind++; yield* go(x, z, { blind: true, run: rnd() < 0.5, max: 25 }); } else { looked++; const q = freeNear(g, x, z, me.y, RADIUS + 0.05, 6, true); if (q) yield* go(q.x, q.z, { run: rnd() < 0.7, near: 1, quiet: true }); }
      if (rnd() < 0.3) { jumps++; g.input.tap('jump'); for (let q = 0; q < 0.8; q += DT) { sx = Math.sin(a); sz = Math.cos(a); yield; } } const n = g.foot.near?.text; if (n && !/Drive/.test(n)) { used[n] = (used[n] ?? 0) + 1; g.input.tap('use'); yield* wait(2.5); if (foot.town.order) { g.input.tap('use'); yield* wait(0.5); } if (foot.state === 'sit') yield* tap(/Stand/); yield* wait(4, () => foot.state === 'walk'); } if (rnd() < 0.15) yield* wait(4);
    }
    foot.errands.drop(true); const ok = yield* home(); w.report.done.push({ wander: Math.round(w.report.time - t0), blind, looked, jumps, used, back: ok }); return ok;
  }

  // ---------------------------------------------------------------- the engine
  const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
  async function play(s: () => Script): Promise<WalkReport> {
    if (script) throw new Error('the walker is busy'); w.report = fresh(); tight = inside = steps = 0; at = ''; held = false; lx = me.x; lz = me.z; w.on = true; const ended = new Promise<void>((r) => { end = r; }); script = s();
    while (script && w.fast) { // a slice without drawing, then let the page draw once and the streets load
      if (!held && g.stream.ready(g.px, g.pz, 95)) for (let k = 0; k < 75 && script && !held; k++) { g.input.read(w.frame / 30); for (let q = 0; q < w.frame; q++) W.step(1 / 30); W.cam.update(w.frame / 30); } await nap(held ? 30 : 0);
      if (!g.stream.ready(g.px, g.pz, 95)) { loading = true; for (let q = 0; q < 200 && !g.stream.ready(g.px, g.pz, 110); q++) await nap(40); loading = false; }
    }
    await ended; w.report.time = Math.round(w.report.time); w.report.metres = Math.round(w.report.metres); return w.report;
  }
  const w: Walker = {
    on: false, fast: true, frame: 1, report: fresh(), routeStops, go, tap, off, back: home, wait, play, stop: () => finish(),
    stops: (from = 0, to = routeStops.length - 1) => play(function* () { for (let i = from; i <= Math.min(to, routeStops.length - 1); i++) yield* stopRound(i); return true; }),
    wander: (seconds) => play(() => roam(seconds)),
    visit: (place) => play(function* () { if (place !== undefined) return yield* hawker(place); for (let i = 0; i < foot.town.spots.length; i++) { if (foot.state !== 'bus') yield* home(); yield* hawker(i); } return true; }),
    survey: (from = 0, to = foot.town.spots.length - 1) => play(function* () { for (let i = from; i <= to; i++) yield* site(i); return true; }),
    errands: (ids = IDS) => play(function* () { for (const id of ids) { yield* errand(id); if (foot.state !== 'bus') yield* home(); } return true; }),
  };
  return w;
}

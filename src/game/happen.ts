// The surprises. Keeps the clock and the weather going, and now and then lets one thing happen on the road ahead: never two at once, never while people board, never the same twice running.
// The things themselves are in happen/: animals, road, people, party. Each one puts everything it needs into a Cast, and the Cast takes all of it away again.
import * as THREE from 'three';
import type { Game, Happen } from './api';
import { animals } from './happen/animals';
import { createClock, peak } from './happen/clock';
import { createCrash } from './happen/crash';
import { fun } from './happen/fun';
import { createFx, type Fx } from './happen/fx';
import { Cast, Road, riders, tell, type Act, type Show, type Tools } from './happen/kit';
import { createModels } from './happen/models';
import { party } from './happen/party';
import { people } from './happen/people';
import { roads } from './happen/road';
import { createSounds, type Sounds } from './happen/sound';
import { street } from './happen/street';

const ACTS: Act[] = [...animals, ...roads, ...people, ...party, ...street, ...fun], VIEWS = ACTS.filter((a) => a.scenic), FIRST = 34, GAP = [30, 65] as const, LONGEST = 150, AWAY = 190 /* metres: the bus went another way */;
const REST = [60 * 60e3, 15 * 60e3] /* no surprise twice in an hour while there are others for this place, and never twice in a quarter of an hour: a joke is best the first time */;
/** All that somebody meets while still learning where the brake is. */ const EASY = new Set(['otters', 'mynahs', 'icecream', 'directions', 'cat', 'durian', 'tourist', 'lizard']);
interface Live { id: string; show: Show; cast: Cast; age: number; over: number; /** Seconds the bus, or the queue it is in, has stood behind this. */ held: number }
/** Waiting is funny for some seconds only: then the surprise hurries, then the lane is open, whatever happens. The horn is worth a few seconds. */ const HURRY = 5.5, OPEN = 9.5, HORN = 3;

export interface HappenPlus extends Happen { readonly road: Road; readonly fx: Fx; readonly sound: Sounds; /** Everything force() knows. */ readonly ids: string[]; /** For tests: only force() starts something. */ quiet: boolean; /** For tests: surprises that are over but still in view. */ readonly left: number; /** Metres from the front bumper to the running surprise. */ ahead(): number; readonly clock: ReturnType<typeof createClock> }
export function createHappen(g: Game): HappenPlus {
  const road = new Road(g), fx = createFx(g), models = createModels(), sound = createSounds(g), crash = createCrash(g, fx, sound), clock = createClock(g), E = g.events; let warm = 3, warming = true, near: typeof g.peds.near | null = null;
  const t: Tools = { g, road, fx, models, sound, cast: null as unknown as Cast, horn: 0, toot: false, honk: 0, stood: 0, forced: false, hurry: false, tell, riders };
  let live: Live | null = null, resting: Live[] = [], wait = 60, lookT = 0, last = '', before = '', wish = '', wishT = 0, played = 0, rested = 0, treat = false, px = g.bus.x, pz = g.bus.z, erpT = 0, erpSaid = -999, first = true; /** This shift / since the page was opened: a joke is best the first time. */ const today = new Set<string>(), met = (g.save.met ??= {}); const passed = new Map<object, number>();
  const newbie = () => !Object.values(g.save.routes).some((r) => r.plays > 0), pause = () => (GAP[0] + g.random() * (GAP[1] - GAP[0])) * (g.shift.route ? 1 : 0.5) /* no stops to keep anybody busy in free roam */;

  function drop(l: Live) { try { l.show.end?.(); } catch (e) { console.error('happen', l.id, e); } l.cast.clear(); }
  /** Everything away at once: a teleport, a new shift, the title. */
  function sweep() { if (live) drop(live); live = null; resting.forEach(drop); resting = []; }
  function begin(a: Act, forced: boolean): boolean {
    for (let i = resting.length - 1; i >= 0; i--) if (resting[i].id === a.id) { drop(resting[i]); resting.splice(i, 1); } // there is only one lion
    const cast = new Cast(g, a.id); t.cast = cast; t.forced = forced; road.found.x = NaN; let show: Show | null = null; try { show = a.start(t); } catch (e) { console.error('happen', a.id, e); } t.forced = false; if (!show) { cast.clear(); return false; }
    live = { id: a.id, show, cast, age: 0, over: 0, held: 0 }; before = last; last = a.id; today.add(a.id); met[a.id] = [(met[a.id]?.[0] ?? 0) + 1, Date.now()]; return true;
  }
  /** One step of a running surprise. A broken one is taken away, it must not take the game with it. */
  function run(l: Live, dt: number, rest: boolean): boolean {
    t.cast = l.cast; if (l.cast.blocks()) l.held += t.toot && t.stood > 0 ? l.show.horn ?? HORN : dt; else l.held = Math.max(0, l.held - dt * 0.3); t.hurry = l.held > HURRY; if (l.held > OPEN) l.cast.yield();
    try { l.cast.step(dt); return rest ? (l.show.rest?.(dt), false) : l.show.step(dt); } catch (e) { console.error('happen', l.id, e); return true; }
  }
  /** Pick by weight among what fits this place, hour and weather. */
  function choose(): boolean { const few = Math.min(...ACTS.map((a) => met[a.id]?.[0] ?? 0)), of = (rest: number) => ACTS.map((a) => ({ a, w: a.id === last || Date.now() - (met[a.id]?.[1] ?? 0) < rest || (g.coach.tutorial && !g.shift.done[1] && !EASY.has(a.id)) ? 0 : a.weight(t) * (a.id === before ? 0.4 : 1) / (1 + 1.5 * ((met[a.id]?.[0] ?? 0) - few)) * (0.85 + 0.3 * g.random()) })).filter((x) => x.w > 0), no = new Set<string>(); for (const rest of REST) { const l = of(rest).filter((x) => !no.has(x.a.id)); for (let k = 0; k < 4 && l.length; k++) { let r = g.random() * l.reduce((s, x) => s + x.w, 0), i = 0; while (i < l.length - 1 && (r -= l[i].w) > 0) i++; if (begin(l[i].a, false)) return true; no.add(l[i].a.id); l.splice(i, 1); } } return false; }
  /** People at the doors, or the stop so close that the driver has enough to do. */
  function busy(): boolean { const b = g.bus, r = g.shift.route; if (b.doorsWant || b.doorF > 0.05 || b.hold || g.pax.runner > 0) return true; if (!r) return false; const s = g.world.stops[r.stops[Math.min(g.shift.next, r.stops.length - 1)]]; return Math.hypot(s.bx - b.x, s.bz - b.z) < 60; }

  /** ERP gantries beep at peak hours. The company pays. */
  function erp(dt: number) {
    if ((erpT -= dt) > 0) return; erpT = 0.1; const b = g.bus, h = g.env.hour, on = peak(h); for (const l of road.erp.values()) for (const p of l) { const dx = b.x - p.x, dz = b.z - p.z; if (dx * dx + dz * dz > 900) { if (passed.size) passed.delete(p); continue; } const s = Math.sin(p.h), c = Math.cos(p.h), a = dx * s + dz * c, was = passed.get(p); passed.set(p, a); if (was === undefined || was * a > 0 || Math.abs(dx * c - dz * s) > (p.sx ?? 10) / 2 || Math.abs(b.speed) < 0.5) continue;
      if (!on || (g.coach.tutorial && !g.shift.done[0])) continue; g.audio?.at('erp', b.x, b.y + 2, b.z); if (g.time - erpSaid > 90) { erpSaid = g.time; g.hud.toast('ERP $2.00', 'The company pays, not you', 'info'); if (g.pax.aboard) g.say('erp'); else tell(g, 'boss', 'ERP two dollar. Company pay. You just drive.'); } }
  }

  E.on('shift:start', ({ route }) => { sweep(); today.clear(); road.route(route); wait = newbie() ? FIRST : 18 + g.random() * 25; played = 0; treat = !newbie() && g.random() < 0.55; passed.clear(); });
  E.on('shift:end', () => { road.route(null); wait = pause(); }); E.on('mode', ({ mode }) => { if (mode === 'title') { sweep(); road.route(null); wait = 60; } });
  E.on('bus:horn', ({ on }) => { if (on) t.toot = true; else t.honk = t.horn; });

  const self: HappenPlus = {
    quiet: false, road, fx, sound, clock, ahead: () => (live && road.found.x === road.found.x ? road.ahead(road.found.x, road.found.z) : Infinity), ids: ACTS.map((a) => a.id), get current() { return live?.id ?? null; }, get left() { return resting.length; }, get spot() { const f = road.found; return live && f.x === f.x && !live.over && !busy() && road.ahead(f.x, f.z) > 6 && Math.hypot(f.x - g.bus.x, f.z - g.bus.z) < 46 ? f : null; },
    force(id) { if (!ACTS.some((a) => a.id === id)) return; if (live) { drop(live); live = null; } wish = id; wishT = 25; lookT = 0; },
    update(dt) {
      if (dt <= 0) return; const b = g.bus; fx.update(dt); crash.update(dt);
      if (warming && (warm -= dt) <= 0) { warm = 0.05; const o = models.prepare(3); if (o === true) warming = false; else if (o) { warm = 0.3; o.position.y = -500; g.scene.add(o); void g.renderer.compileAsync(o, g.camera, g.scene).catch(() => {}).then(() => { if (o.position.y === -500) o.removeFromParent(); }); } } // shapes and shaders ready before the first surprise, a few milliseconds at a time
      if (!near) { const real = g.peds.near.bind(g.peds); near = (x, z, r) => { const p = real(x, z, r); if (p) return p; const q = live?.cast.near(x, z, r); if (q) return q; for (const l of resting) { const s = l.cast.near(x, z, r); if (s) return s; } return null; }; g.peds.near = near; } // cars and walkers must see our people and animals too
      if (Math.abs(b.x - px) + Math.abs(b.z - pz) > 30) sweep(); px = b.x; pz = b.z; const playing = g.mode === 'drive' || g.mode === 'walk'; if (!playing) return;
      if (b.horn) t.horn += dt; clock.update(dt, newbie()); played += dt; t.stood = Math.abs(b.speed) < 0.3 && !b.doorsWant && !b.hold && g.view !== 'walk' ? t.stood + dt : 0; if (g.mode === 'drive' && !g.jobs.closed) erp(dt);

      for (let i = resting.length - 1; i >= 0; i--) { const l = resting[i]; l.age += dt; run(l, dt, true); if (l.age - l.over > 1.5 && (l.cast.out || l.age - l.over > 240)) { drop(l); resting.splice(i, 1); } }
      if (first && g.shift.done[1] && g.coach.tutorial) { first = false; wait = Math.min(wait, 6); } // two stops done: now the city shows what it can do
      if (live) { live.age += dt; const f = road.found; if (run(live, dt, false) || live.age > LONGEST || Math.hypot(f.x - b.x, f.z - b.z) > AWAY) { live.over = live.age; resting.push(live); live = null; wait = pause(); rested = 0; if (resting.length > 3) drop(resting.shift()!); } }
      else if (wish) { wishT -= dt; if ((lookT -= dt) <= 0) { lookT = 0.4; const a = ACTS.find((x) => x.id === wish)!; if (begin(a, true) || wishT <= 0) wish = ''; } }
      else if (!self.quiet && g.mode === 'drive' && !g.jobs.closed) {
        wait -= dt; rested += dt; if ((lookT -= dt) <= 0) { lookT = treat ? 0.2 : 1; if ((treat || wait <= 0) && !busy() && !(newbie() && (played < FIRST || !g.shift.done[0])) && g.law.level < 4) { if (treat && rested > 12 && VIEWS.some((a) => !today.has(a.id) && a.weight(t) > 0 && begin(a, false))) { treat = false; wait = pause(); } else if (wait <= 0 && choose()) wait = pause(); } }
      }
      t.toot = false; t.honk = 0; if (!b.horn) t.horn = 0;
    },
  };
  return self;
}

// Everything on foot: getting off and on, walking, and the one thing to do right here (`near`).
import * as THREE from 'three';
import { clamp, wrap } from '../core/shared';
import type { Car, Foot, Game } from './api';
import { CH } from '../actors/bus/mats';
import { createErrands, type Errands } from './foot/errands';
import { createLine } from './foot/line';
import { DRINKS, createTown, type Seat, type Town } from './foot/town';
import { endPerk, perk } from './foot/perks';
import { bubble, floor, free, freeNear, newHit, push, recorded, speak, type Use } from './foot/util';
import { createWalk } from './foot/walk';

export { perk, onDrink, onPat, onErrand } from './foot/perks';
/** On foot things beyond the lead's interface: people to help (for the maps), and handles for tests. */
export interface FootMore extends Foot { blips: Errands['blips']; town: Town; errands: Errands; readonly state: State; readonly stuck: number; readonly why: string }
type State = 'bus' | 'opening' | 'out' | 'walk' | 'boarding' | 'sit' | 'pat';

const CALLS = ['Your bus sleeping in the middle of the road!', 'Captain! Kopi break, park properly first!', 'Eh, this one road, not your porch!', 'Whose bus is this? Hello?'];
const WET = ['Cannot swim here. The otters got the booking.', 'Water got nothing. The bus stop is behind you.', 'Uniform just washed. Better not.'];
const DOOR: Use = { x: 0, y: 0, z: 0, r: 2.6, text: 'Drive the bus', act() {}, first: 0.4 };

export function createFoot(g: Game): FootMore {
  const me = g.me, bus = g.bus, v = new THREE.Vector3(), a = newHit(), loc = { x: 0, z: 0 }, uses: Use[] = [], prompt = { key: 'E', text: '', act: () => once(todo) };
  let state: State = 'bus', back: 'chase' | 'cockpit' = 'chase', t = 0, still = 0, lookT = 0, pickT = 0, best: Use | null = null, blocking = 0, calls = 0, said = -99, sat = 0, seat: Seat | null = null, outX = 0, outZ = 0, outY = 0, moveWas = 0, foundIn = '', kneel = 0, tries = 0, hazard = false, idle = 0, served = 0, scan = 0, held = false, usedAt = -9, leave = false;
  const walk = createWalk(g, (c: Car) => { if (walk.down) return; walk.fall(); errands.jolt(35); g.shake(0.25); g.events.emit('bus:bump', { speed: 0, what: 'person', x: me.x, z: me.z }); recorded(g, 'honked_at', 'uncle', { x: c.x, y: me.y, z: c.z }) || speak(g, 'uncle', 'Eh, walk see road can?', me); });
  const line = createLine(g), town = createTown(g, sitDown, patCat), errands = createErrands(g, town, line);

  // ---------------------------------------------------------------- lamps of the parked bus
  // The model has no hazard mode, so both sides are lit here, after the bus has set its own lamps for this step.
  let lamps: ArrayLike<number> & { [i: number]: number } | null = null, lampsOf: unknown = null;
  function hazards() {
    if (lampsOf !== bus.model) { lampsOf = bus.model; lamps = null; bus.model.group.traverse((o) => { const u = ((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms?.uL; if (u) lamps = u.value; }); }
    if (lamps) { const on = (g.time * 1.45) % 1 < 0.55 ? 1 : 0; lamps[CH.left] = lamps[CH.right] = on; lamps[CH.brake] = 0; }
  }

  // ---------------------------------------------------------------- off and on
  const setMode = (m: 'walk' | 'drive') => { g.mode = m; g.input.setMode(m, g.view); g.hud.setVisible(true); g.events.emit('mode', { mode: m }); };
  /** Free ground beside the front door; else along the bus, in front, behind, the other side. */
  function outside(): boolean {
    const S = bus.spec, d = bus.model.doorOut.front.z, hw = S.width / 2, zf = S.wheelbase / 2 + S.frontOverhang, zr = -S.wheelbase / 2 - S.rearOverhang, spots: number[] = [];
    for (const z of [d, d - 0.7, d + 0.5, d - 2, d - 4, 0, -3, zr + 1]) for (const x of [0.75, 1.15, 0.5]) spots.push(hw + x, z); for (const x of [0, 0.8, -0.8]) spots.push(x, zf + 0.9, x, zr - 0.9); for (const z of [d, d - 2, d - 4, 0, -3, zr + 1]) for (const x of [0.75, 0.5]) spots.push(-hw - x, z);
    for (let i = 0; i < spots.length; i += 2) { bus.toWorld(spots[i], 0, spots[i + 1], v); if (!free(g, v.x, v.z, bus.y + 0.1, 0.34)) continue; if (g.traffic.cars.some((c) => { const dx = v.x - c.x, dz = v.z - c.z, s = Math.sin(c.heading), k = Math.cos(c.heading); return Math.abs(k * dx - s * dz) < c.h.width / 2 + 0.45 && Math.abs(s * dx + k * dz) < c.h.length / 2 + 0.45; })) continue; outX = v.x; outZ = v.z; outY = floor(g, v.x, v.z, bus.y + 0.1); return true; }
    const q = freeNear(g, bus.x, bus.z, bus.y + 0.1, 0.34, 16, true, (x, z) => { bus.toLocal(x, z, loc); return Math.abs(loc.x) > hw + 0.4 || loc.z > zf + 0.4 || loc.z < zr - 0.4; }); if (!q) return false; outX = q.x; outZ = q.z; outY = floor(g, q.x, q.z, bus.y + 0.1); return true;
  }
  let vest = false, serving = false;
  function avatar() { if (me.handle) return; const h = g.crowd.spawn('captain', vest ? 8 : 7); if (h) { me.handle = h; h.visible = true; } }
  function exit() {
    if (state !== 'bus' || g.mode !== 'drive' || bus.hold || Math.abs(bus.speed) > 0.8) return; if (!outside()) { g.hud.toast('No space to get off', 'Move the bus a little', 'info'); return; }
    state = 'opening'; t = 0; bus.doorsWant = true; bus.indicator = 0;
  }
  function serve(): boolean { if (state !== 'bus' || !outside() || !errands.room({ x: outX, z: outZ })) return false; exit(); return (vest = serving = (state as State) === 'opening'); }
  function stepOut() {
    back = g.view === 'cockpit' ? 'cockpit' : 'chase'; bus.toWorld(bus.spec.width / 2 - 0.15, 0, bus.model.doorOut.front.z, v); me.x = v.x; me.z = v.z; me.y = bus.y + 0.22; me.heading = wrap(bus.heading - 0.35); me.speed = 0; me.onGround = true; avatar(); state = 'out'; t = 0; tries = 0; blocking = calls = 0;
    g.view = 'walk'; setMode('walk'); g.events.emit('bus:exit', {}); if (!g.save.stats.walked) { g.save.stats.walked = 1; g.say('boss_walk', 'boss'); } hazard = true;
  }
  function enter() { if (state !== 'walk' || walk.down) return; state = 'boarding'; t = 0; town.order = null; bus.doorsWant = true; }
  function aboard() {
    vest = serving = false; if (me.handle) { g.crowd.free(me.handle); me.handle = null; } me.speed = 0; state = 'bus'; still = 0; hazard = false; if (g.pax.done) bus.doorsWant = false; g.view = back; setMode('drive'); g.events.emit('bus:enter', {}); drop();
  }
  /** The menus can put the player back in the bus at any time (new route, title screen). */
  function leftBehind() { vest = serving = false; if (me.handle) { g.crowd.free(me.handle); me.handle = null; } state = 'bus'; hazard = false; still = 0; seat = null; town.order = null; errands.drop(true); endPerk(); drop(); }
  const drop = () => { best = null; api.near = null; };

  // ---------------------------------------------------------------- sitting, patting
  function sitDown(s: Seat) { if (state !== 'walk') return; seat = s; state = 'sit'; sat = 0; t = 0; moveWas = 1; }
  function patCat(x: number, z: number) { if (state !== 'walk') return; state = 'pat'; t = 0; outX = x; outZ = z; g.audio?.at('ui_tick', x, me.y, z); if (!recorded(g, 'cat_lady', 'auntie', { x, y: me.y, z }, /Ginger|fish/)) speak(g, 'auntie', 'This one Ah Ginger. The boss here.', me); }
  const stand = () => { if (!seat) return; t = 0; state = 'walk'; walk.put(seat.ox, seat.oz, me.y, me.heading); seat = null; };
  const STAND: Use = { x: 0, y: 0, z: 0, r: 9, text: 'Stand up', act: () => { if (sat > 0.8) stand(); } };
  function sitting(dt: number) {
    const s = seat!; if (sat === 0) { if (walk.glide(dt, s.x, s.z, s.y, s.h, 1.5) || (t += dt) > 1.6) { me.x = s.x; me.z = s.z; me.heading = s.h; sat = 0.01; me.speed = 0; } return; }
    me.y = s.y; me.speed = 0; const was = sat; sat += dt; g.sky.setHour((g.env.hour + dt * 0.125) % 24); const m = Math.hypot(g.input.moveX, g.input.moveY); if (m < 0.3) moveWas = 0; if (sat > 0.9 && m > 0.6 && !moveWas) { stand(); return; }
    const at = (n: number) => was < n && sat >= n; if (at(4) && foundIn !== s.key && g.random() < 0.4) { foundIn = s.key; g.money(0.5, 'Under the seat'); g.hud.toast('Fifty cents', 'Somebody dropped it here', 'good'); }
    if (at(7) || at(31)) recorded(g, 'uncle_philosophy', 'uncle', { x: me.x + 1.5, y: me.y, z: me.z + 1 }); if (at(20) && g.shift.route) g.say('boss_kopi', 'boss');
  }

  // ---------------------------------------------------------------- what is near
  function choose() {
    uses.length = 0; bus.toWorld(bus.spec.width / 2 + 0.7, 0, bus.model.doorOut.front.z, v); DOOR.x = v.x; DOOR.z = v.z; DOOR.y = bus.y; DOOR.act = enter; DOOR.text = errands.active === 'order' ? 'Run away in the bus' : 'Drive the bus'; DOOR.r = errands.active === 'order' ? 1.1 : 2.6; if (Math.abs(bus.y - me.y) < 2 && !(errands.active === 'order' && g.time - usedAt < 1.6 /* two quick presses are for the sponge */)) uses.push(DOOR); town.uses(uses); errands.uses(uses);
    let b: Use | null = null, bd = 1e9; for (const u of uses) { const d = Math.hypot(u.x - me.x, u.z - me.z), keep = u === best ? 0.4 : 0; if (d > u.r + keep || Math.abs(u.y - me.y) > 2.2) continue; const w = d - Math.min(keep, 0.12) - (u.first ?? 0); if (w < bd) { bd = w; b = u; } }
    // round the back of a parked bus the door is far: any side of the bus will do
    if (!b && errands.active !== 'order') { bus.toLocal(me.x, me.z, loc); const S = bus.spec, hw = S.width / 2, zf = S.wheelbase / 2 + S.frontOverhang; if (Math.abs(bus.y - me.y) < 2 && loc.x > 0 && loc.x < hw + 1.2 && loc.z < zf && loc.z > 0) b = DOOR; }
    best = b;
  }
  /** One press does one thing: on a slow phone the game takes several steps while the key counts as pressed, and the next thing may be on offer already. */
  const once = (f: () => void) => { if (g.time - usedAt < 0.12) return; usedAt = g.time; f(); }; let todo = () => {};
  const label = (u: Use | null) => { if (!u) { api.near = null; return; } prompt.text = u.text; todo = u.act; api.near = prompt; };
  const ORDER: Use = { x: 0, y: 0, z: 0, r: 9, text: '', act: () => { town.buy(); best = null; pickT = 0.6; api.near = null; } }, OFF: Use = { x: 0, y: 0, z: 0, r: 0, text: 'Get off the bus', act: exit };

  // On a shift getting off is only offered when it makes sense: after boarding, or after standing a while for no reason.
  const atStop = () => g.world.stops.some((s) => Math.abs(s.bx - bus.x) < 12 && Math.abs(s.bz - bus.z) < 12);
  const atLight = () => { const e = g.world.nearestEdge(bus.x, bus.z, 12, bus.heading, bus.y); if (!e) return false; const on = Math.cos(e.heading - bus.heading) > 0, line = on ? e.edge.sb : e.edge.sa; if (line < 0) return false; const left = (on ? e.edge.len - e.s : e.s) - line; return left > -3 && left < 60 && g.world.signalState(on ? e.edge.b : e.edge.a, on ? e.heading : e.heading + Math.PI) !== 'green'; };
  const behindCar = () => { const nose = bus.spec.wheelbase / 2 + bus.spec.frontOverhang; return g.traffic.cars.some((c) => { bus.toLocal(c.x, c.z, loc); return Math.abs(loc.x) < 2.2 && loc.z > 0 && loc.z < nose + 12; }); };
  let moved: typeof g.shift.route = null;
  function driving(dt: number) {
    if (perk.left > 0 && g.mode === 'drive' && !g.paused) { perk.left -= dt; if (perk.left <= 0) { g.hud.toast(`${perk.name} finished`, 'Time for another one', 'info'); endPerk(); } }
    if (state === 'opening') { t += dt; bus.doorsWant = true; if (bus.doorF > 0.6 || t > 2.5) stepOut(); return; }
    still = Math.abs(bus.speed) < 0.15 && bus.throttle < 0.05 ? still + dt : 0; const can = g.mode === 'drive' && !bus.hold;
    if (g.shift.route) { if ((scan -= dt) <= 0) { scan = 0.25; held = still > 0 && (atLight() || behindCar()); } if (moved !== g.shift.route && bus.speed > 2) moved = g.shift.route; /* not while somebody is still learning which pedal is which */ idle = held || moved !== g.shift.route || !g.pax.done || bus.doorF > 0.1 ? 0 : Math.min(still, idle + dt); served = still > 0 && bus.doorF > 0.6 && g.pax.done && atStop() ? served + dt : 0; } else { idle = served = 0; moved = null; }
    label(can && (g.shift.route ? served > 2 || idle > 6 : still > 0.8) ? OFF : null);
    // the key works whenever the bus stands, offered or not
    if (can && !(g.coach as { prompt?: Foot['near'] }).prompt && g.input.pressed('use')) once(exit);
  }
  function onFoot(dt: number) {
    if (g.mode !== 'walk') { api.near = null; if (g.mode === 'title') leftBehind(); return; } if (!me.handle && (tries += dt) > 0.5) { tries = 0; avatar(); }
    let still = true;
    if (state === 'out') { t += dt; if (walk.glide(dt, outX, outZ, outY, wrap(bus.heading - 0.35), 1.9) || t > 1.8) { walk.put(outX, outZ, outY, me.heading); state = 'walk'; } api.near = null; }
    else if (state === 'boarding') { t += dt; bus.toWorld(bus.spec.width / 2 - 0.2, 0, bus.model.doorOut.front.z, v); if (t < 2 && bus.doorF < 0.55 && Math.hypot(me.x - v.x, me.z - v.z) < 1.4) me.speed = 0; else if (walk.glide(dt, v.x, v.z, bus.y + 0.22, wrap(bus.heading + Math.PI / 2 * -1), 2.3) || t > 4) { aboard(); return; } api.near = null; }
    else if (state === 'sit') { sitting(dt); label(state === 'sit' && sat > 0.8 ? STAND : null); }
    else if (state === 'pat') { t += dt; const h = Math.atan2(outX - me.x, outZ - me.z); me.heading = wrap(me.heading + wrap(h - me.heading) * (1 - Math.exp(-9 * dt))); me.speed = 0; kneel = clamp(Math.min(t * 3, (3.2 - t) * 3), 0, 1); if (t > 1 && t - dt <= 1) g.points(5, 'Meow', { x: outX, y: me.y + 0.8, z: outZ }); if (t > 3.2) { state = 'walk'; kneel = 0; } api.near = null; }
    else {
      if (serving) { serving = false; errands.order(); }
      still = false; const I = g.input, o = town.order; let mx = I.moveX, my = I.moveY;
      if (o) { const side = Math.abs(mx) > 0.55 ? Math.sign(mx) : 0; if (side && !moveWas) town.turn(side); moveWas = side; const d = DRINKS[o.i]; ORDER.text = `‹ ${d.name}, $${d.price.toFixed(2)} ›`; label(ORDER); if (Math.abs(my) < 0.3) leave = true; if ((leave && Math.abs(my) > 0.55 && !side) || Math.hypot(me.x - o.spot.use.x, me.z - o.spot.use.z) > 2.4) { town.order = null; pickT = 0.5; api.near = null; } } else leave = false; if (o) {  mx = my = 0; me.heading = wrap(me.heading + wrap(o.spot.h + Math.PI - me.heading) * (1 - Math.exp(-8 * dt))); }
      const yaw = camYaw(), s = Math.sin(yaw), c = Math.cos(yaw); walk.step(dt, s * my - c * mx, c * my + s * mx, I.run, !o && I.pressed('jump')); if (!me.onGround) errands.jolt(dt * 4);
      if (walk.why === 'water' && Math.hypot(mx, my) > 0.3 && g.time - said > 25) { said = g.time; speak(g, 'uncle', WET[Math.floor(g.random() * WET.length)], me); }
      if (walk.stuck > 2.5) unstick();
      if (!o && !walk.down) { pickT -= dt; if (pickT <= 0) { pickT = 0.12; choose(); } label(best); } else if (!o) label(null);
    }
    const h = me.handle; if (h) { h.x = me.x; h.z = me.z; h.y = me.y - kneel * 0.2; h.heading = me.heading; h.speed = me.speed; h.visible = true; h.anim = walk.down ? (fallT(dt) > 1.35 ? 'idle' : 'fall') : state === 'pat' && kneel > 0.4 ? 'sit' : state === 'sit' && sat > 0 ? 'sit' : me.speed > 2.6 ? 'run' : me.speed > 0.12 ? 'walk' : 'idle'; h.umbrella = g.env.rain > 0.15 && state === 'walk' && errands.active !== 'lion' && !walk.down; }
    if (!walk.down) fell = 0; void still;
  }
  let fell = 0; const fallT = (dt: number) => (fell += dt);
  /** The walking camera looks where the picture looks, so read it from there. */
  function camYaw() { g.camera.getWorldDirection(v); return Math.hypot(v.x, v.z) > 0.05 ? Math.atan2(v.x, v.z) : me.heading; }
  /** Wedged between things nobody planned: step to the nearest free ground. */
  function unstick() { const q = freeNear(g, me.x, me.z, me.y, 0.36, 5, true, (x, z) => { const d = Math.hypot(x - me.x, z - me.z); if (d < 0.5) return false; bus.toLocal(x, z, loc); return Math.abs(loc.x) > bus.spec.width / 2 + 0.4 || Math.abs(loc.z) > 7.4; }); walk.stuck = 0; if (q && push(g, me.x, me.z, me.y, 0.3, a)) walk.put(q.x, q.z, me.y, me.heading); }

  /** A bus left on the road: people are patient for forty seconds. */
  function parked(dt: number) {
    bus.toWorld(0, 0, 0, v); if (g.world.surface(v.x, v.z, bus.y) !== 'road' || errands.active === 'order' || g.world.stops.some((s) => Math.abs(s.bx - bus.x) < 9 && Math.abs(s.bz - bus.z) < 9)) { blocking = 0; return; }
    blocking += dt; if (calls >= 3 || blocking < [40, 150, 330][calls]) return; bus.toWorld(1.6, 0, -9, v); v.y = me.y; g.audio?.at('car_horn', v.x, bus.y + 1, v.z); speak(g, 'uncle', CALLS[calls % CALLS.length], Math.hypot(v.x - me.x, v.z - me.z) < 60 ? v : undefined); g.law.add(0.15 + 0.05 * calls, 'Bus left on the road'); calls++;
  }

  const api: FootMore = {
    near: null, exit, enter, serve, blips: errands.blips, town, errands, get state() { return state; }, get stuck() { return walk.stuck; }, get why() { return walk.why; },
    update(dt) {
      if (g.view !== 'walk' && state !== 'bus' && state !== 'opening') leftBehind();
      if (g.view === 'walk') onFoot(dt); else driving(dt); if (hazard) { hazards(); if (g.view === 'walk') parked(dt); }
      lookT -= dt; if (lookT <= 0) { lookT = 0.25; town.look(); errands.look(); } town.update(dt); errands.update(dt); line.update(g.view === 'walk' || !g.shift.route);
    },
  };
  if (import.meta.env.DEV) void import('../dev/walker').then((m) => { (window as unknown as { walker: unknown }).walker = m.createWalker(g, api); });
  return api;
}
void bubble;

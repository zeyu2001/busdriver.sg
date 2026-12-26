// The traffic around the player: taxis, cars, vans, lorries, riders, other buses, now and then the police.
// net = lanes as lines, mind = decisions, move = motion and knocks, life = who comes and goes, police = the chase.
import { clamp, wrap } from '../core/shared';
import type { CarKind } from '../core/types';
import type { Car, Game, Traffic } from './api';
import type { Auto, Thing } from './traffic/auto';
import { face } from './traffic/auto';
import { createLife } from './traffic/life';
import { createMind } from './traffic/mind';
import { createMover } from './traffic/move';
import { createNet } from './traffic/net';
import { createPolice } from './traffic/police';
import type { Sim } from './traffic/sim';
import { AHEAD_DT } from './traffic/sim';

const SHOO = ['Okay, okay! Bus is boss!', 'Horn for what? I see you already!', 'Ya lah, ya lah, you go first.', 'Wah, whole road also hear you.'];
export function createTraffic(g: Game): Traffic {
  const cars: Auto[] = [], thing = (who: Thing['who'], hl: number, hw: number): Thing => ({ x: 0, y: 0, z: 0, sn: 0, cs: 1, hl, hw, hr: Math.hypot(hl, hw), speed: 0, who }); let honkAll = 0, first = true;
  const S: Sim = {
    g, net: createNet(g.world), cars, bus: thing('bus', 6, 1.25), soon: thing('bus', 6, 1.25), me: thing('me', 0.4, 0.4), walking: false, busStill: 0, busServing: false, ahead: new Float32Array(28), aheadN: 0, sirens: [], toBus: new Map(), time: 0, hour: 8, easy: false, rnd: Math.random,
    honk(c, k = 1) { if (S.time < honkAll) return; honkAll = S.time + 0.45; g.audio?.at('car_horn', c.x, c.y + 0.8, c.z, (c.bike ? 0.55 : 1) * k); },
    flash(c) { c.flashT = 0.75; },
    remove(c) { const i = cars.indexOf(c); if (i < 0) return; cars.splice(i, 1); mind.release(c); g.fleet.free(c.h); for (const o of cars) { if (o.blk === c) o.blk = null; if (o.dodge === c) { o.dodge = null; o.latT = o.home; } } const k = S.sirens.indexOf(c); if (k >= 0) S.sirens.splice(k, 1); },
    seen: (x, y, z) => life.seen(x, y, z),
  };
  const mind = createMind(S), mover = createMover(S, mind), life = createLife(S, mind, mover), police = createPolice(S, mind, mover, life);

  function watchBus(dt: number) { // the player's bus as the others see it
    const b = g.bus, p = b.spec, back = p.wheelbase / 2 + p.rearOverhang, nose = p.wheelbase / 2 + p.frontOverhang, sn = Math.sin(b.heading), cs = Math.cos(b.heading), mid = (nose - back) / 2, B = S.bus;
    B.x = b.x + sn * mid; B.z = b.z + cs * mid; B.y = b.y; B.sn = sn; B.cs = cs; B.hl = (nose + back) / 2; B.hw = p.width / 2; B.hr = Math.hypot(B.hl, B.hw); B.speed = b.speed; S.busStill = Math.abs(b.speed) < 0.4 ? S.busStill + dt : 0; S.busServing = b.doorsWant || b.doorF > 0.05 || g.view === 'walk';
    const q = S.soon, t = 0.7, h = b.heading + b.yaw * t; q.sn = Math.sin(h); q.cs = Math.cos(h); q.x = B.x + ((sn + q.sn) / 2) * b.speed * t; q.z = B.z + ((cs + q.cs) / 2) * b.speed * t; q.y = b.y; q.hl = B.hl; q.hw = B.hw; q.hr = B.hr; q.speed = b.speed;
    S.aheadN = 0; if (b.speed > 1.6) { let x = b.x + sn * nose * 0.6, z = b.z + cs * nose * 0.6, a = b.heading; for (let i = 0; i < 7; i++) { a += clamp(b.yaw, -0.5, 0.5) * AHEAD_DT; x += Math.sin(a) * b.speed * AHEAD_DT; z += Math.cos(a) * b.speed * AHEAD_DT; S.ahead[i * 4] = x; S.ahead[i * 4 + 1] = z; S.ahead[i * 4 + 2] = Math.sin(a); S.ahead[i * 4 + 3] = Math.cos(a); } S.aheadN = 7; }
    S.walking = g.view === 'walk'; const m = S.me; m.x = g.me.x; m.y = g.me.y; m.z = g.me.z; m.sn = Math.sin(g.me.heading); m.cs = Math.cos(g.me.heading); m.speed = g.me.speed;
  }
  /** A surprise (happen) holds a car with an endless wait. Once that surprise is over nobody lets it go while the player still sees it: so it leaves when somebody waits behind it. */
  const heldBy = new WeakMap<Auto, string | null>();
  function letGo(c: Auto) {
    const now = g.happen.current; if (!heldBy.has(c)) heldBy.set(c, now); if (now !== null && heldBy.get(c) === now) return; const b = S.bus, dx = c.x - b.x, dz = c.z - b.z, f = dx * b.sn + dz * b.cs;
    if ((S.busStill > 6 && !S.busServing && f > 0 && f < 32 && Math.abs(dx * b.cs - dz * b.sn) < 3) || cars.some((o) => o.blk === c && o.still > 15)) { c.waitT = 0; c.parked = false; heldBy.delete(c); }
  }
  const asked = new WeakMap<Auto, number>(); let spoke = -99;
  /** The horn behind somebody slow on the move. */
  function shoo() {
    const B = S.bus; for (const c of cars) { if (c.doing !== 'drive' || c.police || c.speed < 0.5 || c.speed > 14 || S.time - (asked.get(c) ?? -99) < 14) continue; const dx = c.x - B.x, dz = c.z - B.z, f = dx * B.sn + dz * B.cs; if (f < B.hl || f > B.hl + 30 || Math.abs(dx * B.cs - dz * B.sn) > 2.3 || c.sn * B.sn + c.cs * B.cs < 0.7) continue;
      asked.set(c, S.time); c.pace = Math.min(1.25, c.pace + 0.25); const s = c.plan[c.at]; if (s?.lane && s.n > 1 && !c.want) { c.want = s.li < s.n - 1 ? 1 : -1; c.wantT = 1; c.coolT = 16; }
      if (S.time - spoke > 45 && !c.bike && S.rnd() < 0.6) { spoke = S.time; g.events.emit('say', { who: S.rnd() < 0.5 ? 'uncle' : 'anneh', line: SHOO[Math.floor(S.rnd() * SHOO.length)], x: c.x, y: c.y + 1.5, z: c.z, from: 'world' }); } return; }
  }
  const lamps = (c: Auto, dt: number) => {
    const h = c.h, dark = g.env.night > 0.25 || g.env.rain > 0.3; if (c.flashT > 0) c.flashT -= dt; h.headlights = c.doing === 'parked' ? false : c.flashT > 0 ? Math.floor(c.flashT * 7) % 2 === 0 || (dark && c.flashT < 0.1) : dark || c.bike;
    h.indicator = c.doing === 'hit' || c.doing === 'dazed' || (c.pauseT > 0.05 && c.angry > 0.5) ? 2 : c.doing === 'drive' ? c.sign : 0; // 2 = hazard lights
  };

  const T: Traffic = {
    cars, density: 1,
    get chasing() { return police.on || S.sirens.length ? police.distance() : Infinity; },
    chase(on) { police.on = on; if (!on) police.update(0); },
    shove(car, vx, vz, spin) { const c = car as Auto; if (c.doing === 'parked' && Math.hypot(vx, vz) < 0.5) return; mover.knock(c, vx, vz, spin); },
    clear(x, z, r) { life.clear(x, z, r); },
    spawnAt(kind: CarKind, x, z, heading): Car | null {
      if (!life.room()) return null; const c = life.make(kind); if (!c) return null; c.x = x; c.z = z; face(c, heading); c.y = g.world.groundY(x, z, 0); if (mover.hits(c, x, z, c.sn, c.cs, 0.2)) { g.fleet.free(c.h); return null; }
      const e = g.world.nearestEdge(x, z, 14); if (e && e.dist < e.edge.width / 2 + 2 && Math.min(Math.abs(wrap(e.heading - heading)), e.edge.lanesB ? Math.abs(wrap(e.heading + Math.PI - heading)) : 9) < 0.9 && mover.settle(c)) mover.pose(c); else { c.doing = 'parked'; c.parked = true; mover.pose(c); } cars.push(c); return c;
    },
    lead(kind, x, z, heading) { const c = life.room() ? life.make(kind) : null; if (!c) return null; c.x = x; c.z = z; face(c, heading); c.y = g.world.groundY(x, z, 0); c.doing = 'led'; mover.pose(c); cars.push(c); return c; },
    dismiss(c) { S.remove(c as Auto); },
    update(dt) {
      if (dt <= 0) return; S.time += dt; S.hour = g.env.hour; S.easy = g.coach.tutorial && !g.shift.done[0]; if (first) { first = false; g.camera.updateMatrixWorld(); } watchBus(dt); S.sirens.length = 0; for (const c of cars) if (c.police && c.h.siren) S.sirens.push(c); if (police.on || S.sirens.length) police.update(dt);
      life.update(dt, clamp(T.density, 0, 1.5) * (g.coach.tutorial ? 0.6 : 1));
      if ((g.bus.horn || (S.busStill > 13 && !S.busServing && Math.floor(S.time) % 3 === 0 /* somebody else loses patience */)) && g.mode === 'drive') { const B = S.bus; for (const c of cars) { const dx = c.x - B.x, dz = c.z - B.z, f = dx * B.sn + dz * B.cs; if (f < 0 || f > B.hl + 20 || Math.abs(dx * B.cs - dz * B.sn) > 4) continue; c.pauseT = 0; if (c.doing === 'dazed' && c.waitT < 60) c.waitT = Math.min(c.waitT, 0.4); if (c.speed < 0.2 && c.why !== 'light') c.still += dt * 3; } } // the horn wakes up whoever stands in front
      if (g.bus.horn && g.mode === 'drive' && !g.jobs.closed) shoo();
      let budget = 4 + cars.length / 4; // decisions are spread over the steps
      for (let i = cars.length - 1; i >= 0; i--) {
        const c = cars[i]; if (!c) continue;
        if (c.doing === 'drive') {
          c.tick -= dt; if (c.tick <= 0 && (budget-- > 0 || c.tick < -0.1)) { const d = Math.abs(c.x - g.px) + Math.abs(c.z - g.pz), t = d < 110 ? 0.1 : 0.2; mind.think(c, t); c.tick = t * (0.85 + S.rnd() * 0.3); }
          if (c.speed < 0.2 && !c.halt?.begun) { const was = c.still; c.still += dt; if (c.still > 5 && Math.floor(c.still / 1.5) !== Math.floor(was / 1.5) && c.why !== 'light') mind.unjam(c); } else if (c.speed > 0.8) c.still = Math.max(0, c.still - dt * 6);
        }
        if (c.doing === 'dazed' && c.waitT > 60) letGo(c); if (c.doing === 'free') police.steer(c, dt); mover.step(c, dt); lamps(c, dt);
      }
    },
  };
  return T;
}

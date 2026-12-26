// Who is on the road: which vehicle for this street and hour, where it may appear, when it goes.
import * as THREE from 'three';
import { rng } from '../../core/shared';
import type { CarKind } from '../../core/types';
import type { Auto } from './auto';
import { face } from './auto';
import type { Mind } from './mind';
import type { Mover } from './move';
import type { Seg } from './net';
import type { Sim } from './sim';

/** How busy the streets are through the day, 0..24 h. */
const DAY = [0.28, 0.2, 0.16, 0.15, 0.17, 0.3, 0.6, 0.92, 1, 0.92, 0.8, 0.82, 0.88, 0.85, 0.8, 0.82, 0.9, 1, 1, 0.95, 0.82, 0.72, 0.58, 0.42, 0.28];
export const dayFactor = (h: number) => { const i = Math.floor(h) % 24, t = h - Math.floor(h); return DAY[i] + (DAY[i + 1] - DAY[i]) * t; };
/** Metres of lane per vehicle at the busiest hour, by road class. */
const SPACE = [48, 40, 34, 38, 52, 150, 80];
const between = (h: number, a: number, b: number) => (h >= a && h < b ? 1 : 0);

export interface Life {
  update(dt: number, density: number): void; make(kind: CarKind): Auto | null; put(c: Auto, s: Seg, at: number, speed: number): boolean;
  /** Free a place for somebody important. */
  room(): boolean; clear(x: number, z: number, r: number): void; seen(x: number, y: number, z: number): boolean; reach: number;
}
export function createLife(S: Sim, mind: Mind, mover: Mover): Life {
  const { g, net, cars } = S, q = g.quality, E = g.world.edges, near: number[] = [], pool: { e: number; d: 1 | -1; w: number }[] = [], fr = new THREE.Frustum(), pm = new THREE.Matrix4(), box = new THREE.Sphere(); let serial = 1, poolT = 0, sum = 0, want = 0, lastX = 1e9, lastZ = 1e9, purgeT = 20, quiet = { x: 0, z: 0, r: 0, t: 0 }, parkT = 0, sweep = 0;
  const reach = q.tier === 'low' ? 185 : q.tier === 'mid' ? 225 : 260;

  const mix = (cls: number, h: number): CarKind => {
    const day = between(h, 7, 18), food = between(h, 11, 14) + between(h, 17.5, 22), late = h < 6 || h > 22 ? 1 : 0, big = cls < 3 ? 1 : cls < 5 ? 0.6 : 0.15;
    const w: [CarKind, number][] = [['sedan', 22], ['hatch', 10], ['mpv', 12], ['suv', 14], ['taxi_blue', 8 + late * 6], ['taxi_yellow', 4 + late * 3], ['taxi_red', 4 + late * 2], ['van', 3 + day * 7], ['lorry', 1 + day * 7 * (0.5 + big)], ['truck', day * 3 * big], ['cement', between(h, 8, 17) * 1.6 * big], ['motorbike', 8], ['delivery', cls < 1 ? 1 : 3 + food * 6], ['bus_single', !S.easy && cls > 0 && cls < 5 && h > 5.5 ? 2.4 : 0], ['bus_double', !S.easy && cls > 0 && cls < 5 && h > 5.5 ? 3 : 0]];
    let t = 0; for (const k of w) t += k[1]; let r = S.rnd() * t; for (const k of w) if ((r -= k[1]) <= 0) return k[0]; return 'sedan';
  };
  function make(kind: CarKind): Auto | null {
    if (cars.length >= q.maxCars) return null; const seed = serial++, h = g.fleet.spawn(kind, seed); if (!h) return null; const r = rng(seed * 101 + 7), bus = kind.startsWith('bus'), bike = kind === 'motorbike' || kind === 'delivery', heavy = kind === 'lorry' || kind === 'truck' || kind === 'cement', L = h.length, hot = r();
    const fo = bus ? 2.7 : bike ? L * 0.16 : L * 0.19, ro = bus ? 3.4 : bike ? L * 0.16 : L * 0.21, calm = bus || heavy;
    return { h, id: seed, kind, who: 'car', doing: 'drive', x: 0, y: 0, z: 0, heading: 0, sn: 0, cs: 1, hl: L / 2, hw: h.width / 2, hr: Math.hypot(L, h.width) / 2, speed: 0, hitX: 0, hitZ: 0, spin: 0, angry: 0, parked: false, police: kind === 'police',
      zf: L / 2 - fo, zr: L / 2 - ro, nose: fo, heavy, bike, bus, pace: calm ? 0.78 + 0.1 * hot : 0.84 + 0.24 * hot, gapT: calm ? 1.5 : 1.45 - 0.55 * hot, acc: bus ? 1.15 : heavy ? 1 : bike ? 2.6 : 1.5 + 0.8 * hot, brk: calm ? 1.8 : 2.1 + 0.6 * hot, gapS: bike ? 1 : 1.6 + 0.9 * r(), silent: !bus && kind !== 'police' && r() < 0.18, kind70: r() < 0.7, home: bike ? (r() - 0.5) * 1.5 : (r() - 0.5) * 0.3,
      plan: [], at: 0, s: 0, lat: 0, latV: 0, latT: 0, ox: 0, oz: 0, swerve: 0, wx: 0, wz: 0, slope: 0, tick: 0, gap: Infinity, gapV: 0, gap0: 2, line: Infinity, cap: 10, why: '', blk: null, near: [], held: Infinity, sure: [], dodge: null, want: 0, wantT: 0, coolT: r() * 6, halt: null, lastStop: -1, leave: 0, stuck: 0, still: 0, yieldT: 0, greenT: 0, honkT: 0, flashT: 0, waitT: 0, pauseT: 0, room: 0, tries: 0, back: 0, force: 0, gaveT: 0, hardT: 0, filter: 0, doneT: 0, sign: 0, mate: 15 + r() * 90 };
  }
  function put(c: Auto, s: Seg, at: number, speed: number): boolean {
    mind.place(c, s, at); c.lat = c.latT = c.home; c.ox = c.oz = 0; let k = 0; while (k < s.cum.length - 2 && s.cum[k + 1] < at) k++; const t = (at - s.cum[k]) / (s.cum[k + 1] - s.cum[k] || 1), tx = s.tx[k], tz = s.tz[k];
    face(c, Math.atan2(tx, tz)); c.x = s.x[k] + (s.x[k + 1] - s.x[k]) * t + tz * c.lat - c.sn * c.zf; c.z = s.z[k] + (s.z[k + 1] - s.z[k]) * t - tx * c.lat - c.cs * c.zf; c.y = s.y[k];
    if (mover.hits(c, c.x, c.z, c.sn, c.cs, 1.5)) { mind.release(c); return false; } mover.pose(c); c.speed = Math.min(speed, Math.max(0, Math.sqrt(2 * 1.8 * Math.max(0, mind.probe(c, c.lat, 45) - 3)))); return true;
  }
  const seen = (x: number, y: number, z: number) => { const cam = g.camera, d = Math.hypot(cam.position.x - x, cam.position.z - z); if (d > reach) return false; box.center.set(x, y + 1.5, z); box.radius = 7; if (!fr.intersectsSphere(box)) return false; return cam.position.y > 25 || g.world.clear(cam.position.x, cam.position.z, x, z); };

  const refill = () => { // streets near the player, the ones he can see first
    const x = g.px, z = g.pz, here = g.world.nearestEdge(x, z, 40, undefined, g.bus.y)?.edge.name; net.around(x, z, reach + 25, near); pool.length = 0; sum = 0; want = 0; const f = dayFactor(S.hour);
    for (const i of near) { const e = E[i]; for (const d of [1, -1] as const) { const n = net.lanes(i, d); if (!n || net.dead(i, d)) continue; const m = (e.len * n) / SPACE[e.cls]; want += m * f; const k = Math.floor(e.pts.length / 6) * 3, D = Math.hypot(e.pts[k] - x, e.pts[k + 2] - z), w = m * (e.name && e.name === here ? 3.5 : 1) * (D < 120 ? 1.5 : 1); sum += w; pool.push({ e: i, d, w }); } }
  };
  function spawnOne(anywhere: boolean): boolean {
    if (!pool.length) return false;
    for (let k = 0; k < 7; k++) {
      let r = S.rnd() * sum, o = pool[0]; for (const p of pool) { o = p; if ((r -= p.w) <= 0) break; } const e = E[o.e], n = net.lanes(o.e, o.d), kind = mix(e.cls, S.hour), bus = kind.startsWith('bus'), li = bus ? 0 : (S.rnd() * n) | 0, s = net.lane(o.e, o.d, li); if (s.inner || s.len < 10) continue; if (li === 0 && e.busLane && !bus && S.rnd() < 0.7) continue;
      const at = 5 + S.rnd() * (s.len - 6), i = Math.min(s.x.length - 1, Math.round((at / s.len) * (s.x.length - 1))), x = s.x[i], z = s.z[i], D = Math.hypot(x - g.px, z - g.pz); if (D > reach + 15 || D < (anywhere ? 26 : 66) || (quiet.t > 0 && Math.hypot(x - quiet.x, z - quiet.z) < quiet.r)) continue; if (!anywhere && seen(x, s.y[i], z)) continue;
      const c = make(kind); if (!c) return false; if (!put(c, s, Math.max(at, Math.min(s.len, c.zf + c.zr)), s.limit * 0.8)) { g.fleet.free(c.h); continue; } cars.push(c); return true;
    }
    return false;
  }
  function park() { // vans and cars at the kerb of streets nobody drives through
    let n = 0; for (const c of cars) if (c.doing === 'parked') n++; if (n >= Math.round(q.maxCars * 0.12)) return;
    for (let k = 0; k < 5; k++) { const i = near[(S.rnd() * near.length) | 0]; if (i === undefined) return; const e = E[i]; if (e.cls !== 5 || net.onRoute(i) || e.len < 28 || e.width < 6.2 /* a bus must get past */ || e.bridge) continue; const d = net.dead(i, 1) ? 1 : e.lanesB && net.dead(i, -1) ? -1 : e.lanesF > 1 && !e.lanesB ? 1 : 0; if (!d || !net.lanes(i, d)) continue;
      const s = net.lane(i, d, 0), at = 8 + S.rnd() * Math.max(0, s.len - 16), j = Math.min(s.x.length - 1, Math.round((at / s.len) * (s.x.length - 1))); if (s.len < 18 || Math.hypot(s.x[j] - g.px, s.z[j] - g.pz) < 45 || seen(s.x[j], s.y[j], s.z[j]) || s.halts.length || s.cross.some((o) => Math.abs(o.s - at) < 9)) continue;
      const c = make(S.rnd() < 0.45 ? 'van' : S.rnd() < 0.3 ? 'lorry' : 'mpv'); if (!c) return; c.home = s.lw / 2 - c.hw - 0.02; if (!put(c, s, at, 0)) { g.fleet.free(c.h); return; } mind.release(c); c.doing = 'parked'; c.parked = true; cars.push(c); return; }
  }
  const drop = (c: Auto) => S.remove(c);

  return {
    make, put, reach, seen,
    room() { if (cars.length < q.maxCars) return true; let best: Auto | null = null, bd = 0; for (const c of cars) if (!(c.police && c.h.siren) && c.doing !== 'led' && !seen(c.x, c.y, c.z)) { const d = Math.hypot(c.x - g.px, c.z - g.pz); if (d > bd) { bd = d; best = c; } } if (!best) return false; drop(best); return true; },
    clear(x, z, r) { for (let i = cars.length - 1; i >= 0; i--) if (Math.hypot(cars[i].x - x, cars[i].z - z) < r) drop(cars[i]); quiet = { x, z, r: Math.min(r, 45), t: 4 }; },
    update(dt, density) {
      const x = g.px, z = g.pz, jump = Math.hypot(x - lastX, z - lastZ) > 60; lastX = x; lastZ = z; quiet.t -= dt; poolT -= dt; purgeT -= dt; parkT -= dt; fr.setFromProjectionMatrix(pm.multiplyMatrices(g.camera.projectionMatrix, g.camera.matrixWorldInverse));
      if (jump) { for (let i = cars.length - 1; i >= 0; i--) if (cars[i].doing !== 'led' && Math.hypot(cars[i].x - x, cars[i].z - z) > reach + 20) drop(cars[i]); poolT = 0; } if (poolT <= 0) { poolT = 0.8; refill(); }
      const cap = q.maxCars - (S.sirens.length ? 0 : q.tier === 'low' ? 1 : 2), goal = Math.min(cap, Math.round(Math.min(want, cap * 1.02 * Math.min(1, dayFactor(S.hour) + 0.12)) * density)); let n = cars.length;
      if (jump) { for (let i = 0; i < 6 && n < goal; i++) park(); for (let i = 0; i < goal * 3 && cars.length < goal; i++) spawnOne(true); } else { if (parkT <= 0) { parkT = 1.5; if (n < goal) park(); } n = cars.length; if (n < goal) spawnOne(false); }
      // far away, or no longer needed: gone. A few checks each step are enough
      for (let k = 0; k < 4 && cars.length; k++) { sweep = (sweep + 1) % cars.length; const c = cars[sweep], d = Math.hypot(c.x - x, c.z - z), far = d > reach + 30; if ((c.police && c.h.siren) || c.doing === 'led') continue; if (far || (d > 66 && c.doing !== 'parked' && (c.still > 30 && c.why !== 'light' || (n > goal + 1 && d > 90) || (d > reach * 0.62 && n >= goal && E[c.plan[c.at]?.edge.id ?? 0].cls > 4 && S.rnd() < 0.05)) && !seen(c.x, c.y, c.z))) drop(c); }
      if (purgeT <= 0) { purgeT = 20; net.purge(x, z); }
    },
  };
}

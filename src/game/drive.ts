// The player's bus: how it moves, leans, bumps into things. Heavy but forgiving.
import * as THREE from 'three';
import type { BusKind, Quality } from '../core/types';
import { BUS } from '../actors/specs';
import { createBusModel, type LiveryId } from '../actors/busModel';
import { createCockpit } from '../actors/cockpit';
import type { OrnamentId } from '../actors/cockpit';
import { clamp, damp, wrap } from '../core/shared';
import type { Bus, Game } from './api';

/** Where the engine has nothing left, m/s. With the wind against her she tops out near 118 km/h, and is at 50 in 4 s: no real city bus, much more fun. */
const TOP = 160 / 3.6;
/** km/h at which each gear begins. */
const GEARS = [0, 13, 26, 40, 57, 78, 104, 135], gearAt = (kmh: number) => Math.min(6, GEARS.findLastIndex((x) => kmh >= x));
export type Driven = Bus & { update(dt: number): void; glide(x: number, z: number, h: number, v: number, dt: number): void };
const RIM = 3; // metres between the front of the bus and the end of the map
export function createBus(g: Game, q: Quality, kind: BusKind): Driven {
  const out = { x: 0, z: 0, nx: 0, nz: 0, hit: null as null | string }, v3 = new THREE.Vector3(), loc = { x: 0, z: 0 };
  let steerIn = 0, pitchV = 0, rollV = 0, heave = 0, heaveV = 0, bodyP = 0, bodyR = 0, accWas = 0, revHold = 0, still = 0, revOk = true, bumpCool = 0, kerbCool = 0, wasL = 0, wasR = 0, shiftT = 0, gearWas = 0, wheelSpin = 0, wiper = 0, blink = 0, wasDark = false, hardWas = 0, slopeP = 0, slopeR = 0, sent = '' as string, airV = 0;
  const load = (k: BusKind) => { const model = createBusModel(k, q), cab = createCockpit(k, q); model.group.add(cab.group); cab.group.visible = false; model.setLivery(g.save.equip.livery as LiveryId); cab.setOrnament(g.save.equip.ornament as OrnamentId); g.scene.add(model.group); return { model, cab }; };
  const first = load(kind);
  const b: Driven = {
    kind, spec: BUS[kind], model: first.model, cab: first.cab, x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, speed: 0, slide: 0, yaw: 0, acc: 0, lat: 0, jerk: 0, steer: 0, throttle: 0, brake: 0,
    doorsWant: false, doorF: 0, doorR: 0, indicator: 0, head: false, kneel: 0, horn: false, hold: false, odo: 0, stuck: 0, rim: Infinity, push: 0,
    toWorld(lx, ly, lz, o) { const s = Math.sin(b.heading), c = Math.cos(b.heading); return o.set(b.x + c * lx + s * lz, b.y + ly, b.z - s * lx + c * lz); },
    toLocal(x, z, o) { const s = Math.sin(b.heading), c = Math.cos(b.heading), dx = x - b.x, dz = z - b.z; o.x = c * dx - s * dz; o.z = s * dx + c * dz; return o; },
    place(x, z, h, y = 0) { b.x = x; b.z = z; b.heading = h; b.y = g.world.groundY(x, z, y); b.speed = b.slide = b.yaw = b.acc = b.lat = 0; b.steer = steerIn = 0; b.doorsWant = false; b.doorF = b.doorR = 0; b.stuck = 0; airV = 0; sync(0); },
    /** Pulled along by a film: here, this fast. Wheels, lamps and the ground go by themselves. */
    glide(x, z, h, v, dt) { const turn = dt > 0 ? wrap(h - b.heading) / dt : 0; b.x = x; b.z = z; b.heading = h; b.speed = v; b.yaw = damp(b.yaw, clamp(turn, -0.5, 0.5), 5, dt); b.steer = clamp(Math.atan2(b.yaw * b.spec.wheelbase, Math.max(3, v)), -0.6, 0.6); b.y = damp(b.y, g.world.groundY(x, z, b.y), 10, dt); wheelSpin += v * dt; bodyR = damp(bodyR, clamp(v * b.yaw * 0.012, -0.03, 0.03), 3, dt); sync(dt); },
    setKind(k) { if (k !== b.kind) { g.scene.remove(b.model.group); b.model.dispose(); b.cab.dispose(); const n = load(k); b.kind = k; b.spec = BUS[k]; b.model = n.model; b.cab = n.cab; } b.model.setLivery(g.save.equip.livery as LiveryId); b.cab.setOrnament(g.save.equip.ornament as OrnamentId); },
    update,
  };
  function update(dt: number) {
    const S = b.spec, inp = g.input, driving = g.mode === 'drive' && !b.hold, L = S.wheelbase, doorsShut = b.doorF < 0.05 && b.doorR < 0.05; bumpCool -= dt; kerbCool -= dt;
    // ---- controls
    let thr = driving ? inp.throttle : 0, brk = driving ? inp.brake : 1; if (!doorsShut) { if (thr > 0.3 && b.speed < 0.3) b.stuck = 0; thr = 0; brk = Math.max(brk, 0.6); }
    const v = b.speed, av = Math.abs(v), kmh = av * 3.6;
    let a = 0; const gn = gearAt(kmh), gr = b.kind === 'double' || v < 0 ? 0 : gn < gearWas && gearAt(kmh + 6) >= gearWas ? gearWas /* not down again at once: it hunted up and down at 78 km/h and never got past it */ : gn; if (gr > gearWas && thr > 0.3) { shiftT = 0.26; pitchV -= 0.05; } gearWas = gr; shiftT -= dt; // the gearbox lets go for a moment; the electric double-decker has none
    if (v > 1) { revOk = false; still = 0; } else if (v < 0.35 && brk < 0.1) revOk = true; else if (!revOk && Math.abs(v) < 0.35 && brk > 0.5 && doorsShut && (still += dt) > 1.1 && g.shift.past?.()) revOk = true; // past the box: keep holding and it comes back by itself. // the pedal that stopped the bus holds it; press again to reverse
    if (driving && revOk && brk > 0.1 && v < 0.35 && thr < 0.1 && doorsShut) { revHold += dt; if (revHold > 0.28 || v < -0.1) { a = v > -3.2 ? -1.6 * brk : 0; brk = 0; } } else revHold = 0;
    if (thr > 0) { if (v < -0.2) a += 5 * thr; else { a += thr * 3.15 * (shiftT > 0 ? 0.2 : 1) * Math.max(0, 1 - Math.pow(Math.max(0, v) / TOP, 1.7)) * (S.mass > 15000 ? 0.9 : 1) + b.push * thr; } }
    if (brk > 0) a -= Math.sign(v) * brk * (5.6 + clamp((av - 14) * 0.09, 0, 1.3)) * (g.env.wet > 0.5 ? 0.85 : 1); if (inp.handbrake && driving) a -= Math.sign(v) * 6.5;
    a -= Math.sign(v) * (0.22 + 0.0012 * v * v + (thr < 0.05 && av > 1 ? 0.45 : 0)); a -= Math.sin(slopeP) * 7;
    const surf = g.world.surface(b.x, b.z, b.y); if (surf === 'grass') a -= Math.sign(v) * Math.min(av, 3) * 0.32;
    { const B = g.world.bounds, sh = Math.sin(b.heading), ch = Math.cos(b.heading), n = S.wheelbase / 2 + S.frontOverhang; b.rim = Math.max(0, Math.min(Math.abs(sh) < 0.15 ? 1e9 : (sh > 0 ? B.maxX - b.x : b.x - B.minX) / Math.abs(sh), Math.abs(ch) < 0.15 ? 1e9 : (ch > 0 ? B.maxZ - b.z : b.z - B.minZ) / Math.abs(ch)) - n - RIM - 0.4); if (v > 0.3 && b.rim < 70) { const need = (v * v) / (2 * Math.max(0.25, b.rim - 0.5)); if (need > 2.4 || b.rim < 0.8) a = Math.min(a, -Math.max(3.5, Math.min(9, need * 1.05))); } } // she stops by herself before the gate
    let nv = v + a * dt; if (brk > 0 || inp.handbrake || thr < 0.05) if (v !== 0 && Math.sign(nv) !== Math.sign(v) && revHold === 0) nv = 0; if (av < 0.05 && thr < 0.05 && revHold < 0.28) nv = 0; b.speed = nv;
    // ---- steering: quick at walking pace, calm at speed
    const maxA = Math.min(0.74, Math.atan((L * 3.4) / Math.max(1, nv * nv))), want = (driving ? -inp.steer : 0) * maxA; // input: + = right; wheels: + = left
    const rate = Math.abs(want) < Math.abs(steerIn) ? 1.9 : 0.95; steerIn += clamp(want - steerIn, -rate * dt, rate * dt); b.steer = clamp(steerIn, -maxA - 0.05, maxA + 0.05);
    const yaw = (nv * Math.tan(b.steer)) / L; b.yaw = damp(b.yaw, yaw, 9, dt); b.slide = damp(b.slide, 0, 2.6, dt);
    // rear axle follows the heading, the middle swings
    const h0 = b.heading, h1 = h0 + b.yaw * dt, hm = (h0 + h1) / 2; let rx = b.x - (Math.sin(h0) * L) / 2, rz = b.z - (Math.cos(h0) * L) / 2;
    rx += Math.sin(hm) * nv * dt + Math.cos(hm) * b.slide * dt; rz += Math.cos(hm) * nv * dt - Math.sin(hm) * b.slide * dt; let nx = rx + (Math.sin(h1) * L) / 2, nz = rz + (Math.cos(h1) * L) / 2; b.heading = wrap(h1);
    // ---- solid things: a row of circles along the body
    const half = S.width / 2 - 0.08, n = 6, z0 = -S.wheelbase / 2 - S.rearOverhang + half, z1 = S.wheelbase / 2 + S.frontOverhang - half; let px = 0, pz = 0, tq = 0, hits = 0, hard = 0, what = '' as string, hx = 0, hz = 0; const s = Math.sin(b.heading), c = Math.cos(b.heading);
    for (let i = 0; i < n; i++) { const lz = z0 + ((z1 - z0) * i) / (n - 1), cx = nx + s * lz, cz = nz + c * lz; let touched = g.world.pushOut(cx, cz, b.y, half, out as never, true), ox = out.x - cx, oz = out.z - cz, kindHit = out.hit as string;
      if (!touched && ((b.y < 0.6 && g.world.surface(cx, cz, b.y) === 'water') || cx < g.world.bounds.minX + RIM || cx > g.world.bounds.maxX - RIM || cz < g.world.bounds.minZ + RIM || cz > g.world.bounds.maxZ - RIM)) { touched = true; const bx = b.x + s * lz - cx, bz = b.z + c * lz - cz, l = Math.hypot(bx, bz) || 1; const p = Math.max(l, 0.1); ox = (bx / l) * p; oz = (bz / l) * p; kindHit = 'barrier'; out.nx = bx / l; out.nz = bz / l; }
      if (!touched) continue; hits++; px += ox; pz += oz; tq += (lz * (ox * c - oz * s)); const vx = s * nv + c * (b.slide + b.yaw * lz), vz = c * nv - s * (b.slide + b.yaw * lz), into = -(vx * out.nx + vz * out.nz); if (into > hard) { hard = into; what = kindHit; hx = cx - out.nx * half; hz = cz - out.nz * half; } }
    if (hits) { nx += px / hits; nz += pz / hits; b.heading = wrap(b.heading + clamp(tq / hits / 18, -0.03, 0.03)); const along = Math.abs(nv) > 0.1 ? clamp(hard / Math.abs(nv), 0, 1) : 0; b.speed *= 1 - along * 0.92; b.speed *= Math.exp(-dt * 1.2); if (hard > 2 && along > 0.75) b.speed = -Math.sign(nv) * Math.min(1.2, hard * 0.12);
      if (hard > 1.1 && bumpCool <= 0) { bumpCool = 0.7; g.events.emit('bus:bump', { speed: hard, what: what as never, x: hx, z: hz }); g.shake(clamp(hard / 9, 0.12, 0.9)); pitchV += hard * 0.02; } }
    b.x = nx; b.z = nz;
    // ---- cars
    for (const car of g.traffic.cars) { const dx = car.x - b.x, dz = car.z - b.z; if (dx * dx + dz * dz > 160 || Math.abs(car.h.y - b.y) > 3 /* on the viaduct overhead */) continue; const r = car.h.width / 2, cs = Math.sin(car.heading), cc = Math.cos(car.heading), reach = Math.max(0, car.h.length / 2 - r);
      for (const t of [reach, 0, -reach]) { b.toLocal(car.x + cs * t, car.z + cc * t, loc); const qx = clamp(loc.x, -S.width / 2, S.width / 2), qz = clamp(loc.z, -L / 2 - S.rearOverhang, L / 2 + S.frontOverhang); let ex = loc.x - qx, ez = loc.z - qz, d = Math.hypot(ex, ez); if (d >= r) continue; if (d < 1e-3) { ex = loc.x > 0 ? 1 : -1; ez = 0; d = 1; }
        const inv = 1 / d, ux = ex * inv, uz = ez * inv, wx = c * ux + s * uz, wz = -s * ux + c * uz, pen = r - (d === 1 ? 0 : d), rel = (s * b.speed - cs * car.speed - car.hitX) * wx + (c * b.speed - cc * car.speed - car.hitZ) * wz, m = car.h.length > 7 ? 0.5 : 0.82; car.x += wx * pen * m; car.z += wz * pen * m; b.x -= wx * pen * (1 - m); b.z -= wz * pen * (1 - m);
        if (rel > 0.4) { g.traffic.shove(car, wx * rel * (0.75 + 0.35 * m), wz * rel * (0.75 + 0.35 * m), (t / (car.h.length || 4)) * rel * (wx * cc - wz * cs) * 0.5); b.speed -= Math.sign(b.speed || 1) * Math.min(Math.abs(b.speed) * 0.55, rel * (1 - m) * 1.6 * Math.abs(uz)); b.slide -= ux * rel * 0.12; if (rel > 1.2 && bumpCool <= 0) { bumpCool = 0.7; g.events.emit('bus:bump', { speed: rel, what: 'car', x: car.x, z: car.z }); g.shake(clamp(rel / 10, 0.12, 0.8)); } } break; } }
    // ---- things that give way
    g.stream.soft(b.x, b.z, 9, (p) => { b.toLocal(p.x, p.z, loc); if (Math.abs(loc.x) < S.width / 2 + p.r && loc.z > -L / 2 - S.rearOverhang - p.r && loc.z < L / 2 + S.frontOverhang + p.r && b.y < 1) { p.down = true; const k = 0.7 + g.random() * 0.5; p.ref.kick(s * b.speed * k + c * loc.x * 0.8, c * b.speed * k - s * loc.x * 0.8); const post = /^(lamp|signal)/.test(p.kind) && p.kind !== 'signal_ped'; b.speed *= g.jobs.closed ? 1 : post ? 0.62 : p.kind === 'bench' || p.kind === 'vending' || p.kind === 'planter' ? 0.8 : 0.96; if (av > 0.8 && !g.jobs.closed) { g.events.emit('bus:bump', { speed: Math.max(1.2, av * (post ? 0.6 : 0.4)), what: 'prop', x: p.x, z: p.z, prop: p.kind }); g.shake(post ? 0.4 : 0.12); } } });
    // ---- wheels on the ground
    const W = g.world, f = L / 2, w = S.width / 2 - 0.2, gy = (lx: number, lz: number) => { b.toWorld(lx, 0, lz, v3); const y = W.groundY(v3.x, v3.z, b.y); return y < -0.5 ? 0 : y; }; const fl = gy(w, f), fr = gy(-w, f), rl = gy(w, -f), rr = gy(-w, -f), ty = (fl + fr + rl + rr) / 4, tp = Math.atan2(fl + fr - rl - rr, 2 * L), tr = Math.atan2(fl + rl - fr - rr, 4 * w);
    // a kerb is a step between one moment and the next; a ramp only climbs
    const k0 = Math.max(Math.abs(fl - wasL), Math.abs(fr - wasR)) - av * dt * 0.2; wasL = fl; wasR = fr; if (k0 > 0.06 && av > 1.5) { heaveV += clamp(av * 0.035, 0, 0.3); rollV += (fl > fr ? 1 : -1) * clamp(av * 0.012, 0, 0.09); if (kerbCool <= 0) { kerbCool = 0.8; g.events.emit('bus:bump', { speed: av * 0.35, what: 'kerb', x: b.x, z: b.z }); g.shake(clamp(av / 40, 0.05, 0.3)); } }
    if (b.y - ty > 0.35) { airV -= 9.8 * dt; b.y = Math.max(ty, b.y + airV * dt); if (b.y === ty) { heaveV -= Math.min(1, -airV * 0.12); g.shake(clamp(-airV / 12, 0, 0.8)); airV = 0; } } else { airV = 0; b.y = damp(b.y, ty, 14, dt); } slopeP = damp(slopeP, tp, 12, dt); slopeR = damp(slopeR, tr, 12, dt); b.pitch = slopeP; b.roll = slopeR;
    // ---- what the body and the passengers feel
    const rawA = (b.speed - v) / Math.max(dt, 1e-3), rawL = b.speed * b.yaw; b.acc = damp(b.acc, clamp(rawA, -12, 12), 7, dt); b.lat = damp(b.lat, rawL, 7, dt); b.jerk = damp(b.jerk, clamp(Math.abs(b.acc - accWas) / Math.max(dt, 1e-3) / 40, 0, 1), 4, dt); accWas = b.acc;
    const tall = S.decks === 2 ? 1.35 : 1; pitchV += (-b.acc * 0.55 - bodyP * 34 - pitchV * 6.5) * dt * 0.55; rollV += (-b.lat * 0.30 * tall * -1 - bodyR * 30 - rollV * 5.5) * dt * 0.55; heaveV += (-heave * 60 - heaveV * 7) * dt; bodyP = clamp(bodyP + pitchV * dt, -0.07, 0.07); bodyR = clamp(bodyR + rollV * dt, -0.075, 0.075); heave = clamp(heave + heaveV * dt, -0.12, 0.12);
    const hardB = clamp((-b.acc - 3) / 3.5, 0, 1); if (hardB > 0.15 && hardWas <= 0.15 && v > 2) g.events.emit('bus:brake', { hard: hardB }); hardWas = hardB;
    // ---- doors
    if (b.doorsWant && av > 0.4) b.doorsWant = false; const dr = dt / 0.95; for (const d of ['doorF', 'doorR'] as const) { const was = b[d]; b[d] = clamp(was + (b.doorsWant ? dr : -dr) * (d === 'doorR' ? 0.92 : 1), 0, 1); } if (b.doorsWant !== (sent === 'open')) { sent = b.doorsWant ? 'open' : 'shut'; g.events.emit('bus:door', { door: 'front', open: b.doorsWant }); g.events.emit('bus:door', { door: 'rear', open: b.doorsWant }); }
    b.kneel = damp(b.kneel, b.doorsWant ? 1 : 0, 2.5, dt);
    b.throttle = thr; b.brake = brk; b.odo += Math.abs(b.speed) * dt; wheelSpin += b.speed * dt; if (g.mode === 'drive') b.stuck = thr > 0.4 && doorsShut && Math.abs(b.speed) < 0.6 /* also creeping along against a car */ ? b.stuck + dt : damp(b.stuck, 0, 3, dt);
    void kmh; sync(dt);
  }
  function sync(dt: number) {
    const m = b.model, inside = g.view === 'cockpit' && (g.mode === 'drive' || g.mode === 'menu'); m.group.position.set(b.x, b.y, b.z); m.group.rotation.set(-slopeP, b.heading, slopeR, 'YXZ'); m.group.updateMatrixWorld();
    const dark = g.env.night > (wasDark ? 0.25 : 0.4) || g.env.rain > (wasDark ? 0.3 : 0.55); if (dark !== wasDark) { wasDark = dark; b.head = dark; } // the lamps look after themselves; L still overrides
    blink = (blink + dt * 1.5) % 1; const on = blink < 0.55; m.setDoors(b.doorF, b.doorR); m.setSteer(b.steer); m.setRoll(wheelSpin); m.setBody(bodyP, bodyR + b.kneel * -0.035, heave - b.kneel * 0.05); m.setLights({ head: b.head, brake: b.brake > 0.05 || (g.mode !== 'drive' && b.speed < 0.6), indicator: b.indicator, blink: on, reverse: b.speed < -0.1, saloon: g.env.night > 0.3 || g.env.rain > 0.5 });
    if (g.env.rain > 0.04) wiper = (wiper + dt * (0.55 + g.env.rain * 0.7)) % 1; else if (wiper > 0) wiper = wiper + dt * 0.8 >= 1 ? 0 : wiper + dt * 0.8; const w01 = 0.5 - 0.5 * Math.cos(wiper * Math.PI * 2); m.setWiper(w01); m.setView(inside ? 'cab' : 'outside'); b.cab.group.visible = inside;
    if (inside) { const r = g.shift.route, kmh = Math.abs(b.speed) * 3.6, gear = b.speed < -0.1 ? 'R' : kmh < 0.5 ? 'N' : 'D' + (1 + gearAt(kmh)), e = g.world.nearestEdge(b.x, b.z, 20, undefined, b.y); b.cab.setWheel(b.steer * 9.5); b.cab.jolt(b.lat, 0, b.acc);
      b.cab.setState({ speed: kmh, limit: e?.edge.speed ?? 50, rpm: rpm(), gear, airBar: 8.2 - b.brake * 0.6, doorF: b.doorF > 0.05, doorR: b.doorR > 0.05, indicator: b.indicator, blink: on, head: b.head, wiper01: w01, rain: g.env.rain, night: g.env.night, clock: clock(g.env.hour), service: r?.service ?? 'OFF', nextStop: r ? g.world.stops[r.stops[Math.min(g.shift.next, r.stops.length - 1)]].name : 'Not in service', late: g.shift.late, pax: g.pax.aboard, bell: g.pax.wantOff > 0, horn: b.horn }); b.cab.update(dt, g.time); }
  }
  const clock = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
  const rpm = () => { const k = Math.abs(b.speed) * 3.6, gear = gearAt(k), t = (k - GEARS[gear]) / (GEARS[gear + 1] - GEARS[gear]); return clamp(0.12 + (gear ? 0.25 + 0.45 * t : 0.5 * t) * (0.6 + 0.4 * b.throttle) + b.throttle * 0.12, 0.1, 1); };
  Object.assign(b, { rpm });
  return b;
}

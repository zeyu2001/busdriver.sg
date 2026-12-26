// Moves the cars: along their line with a front axle that leads and a rear axle that trails; or sliding after a knock.
// Nothing here ever lets one car into another: a step that would overlap is not taken.
import { clamp, damp, wrap } from '../../core/shared';
import type { Auto, Thing } from './auto';
import { face, follow, overlap, push } from './auto';
import type { Mind } from './mind';
import type { Seg } from './net';
import type { Sim } from './sim';

export interface Mover {
  step(c: Auto, dt: number): void; knock(c: Auto, vx: number, vz: number, spin: number): void;
  /** Find the lane under a car and put it on it. False when there is no road here. */
  settle(c: Auto): boolean; pose(c: Auto): void; hits(c: Auto, x: number, z: number, sn: number, cs: number, pad: number, list?: Auto[]): Thing | null;
  deeper(c: Auto, x: number, z: number, sn: number, cs: number, pad: number, list: Auto[]): Thing | null;
}
export function createMover(S: Sim, mind: Mind): Mover {
  const { g, net, cars } = S, W = g.world, out = { x: 0, z: 0, nx: 0, nz: 0, hit: null as never }, P = { x: 0, y: 0, z: 0, tx: 0, tz: 0, slope: 0 };

  const at = (s: Seg, u: number, lat: number) => { const m = s.cum; let k = 0; while (k < m.length - 2 && m[k + 1] < u) k++; const t = (u - m[k]) / (m[k + 1] - m[k] || 1), t1 = clamp(t, 0, 1), tx = s.tx[k] + (s.tx[k + 1] - s.tx[k]) * t1, tz = s.tz[k] + (s.tz[k + 1] - s.tz[k]) * t1; P.x = s.x[k] + (s.x[k + 1] - s.x[k]) * t + tz * lat; P.z = s.z[k] + (s.z[k + 1] - s.z[k]) * t - tx * lat; P.y = s.y[k] + (s.y[k + 1] - s.y[k]) * t1; P.tx = tx; P.tz = tz; P.slope = (s.y[k + 1] - s.y[k]) / (m[k + 1] - m[k] || 1); };
  /** Deepest overlap a car would have at a pose, with what. */
  let depth = 0, hitT: Thing | null = null;
  const test = (c: Auto, t: Thing, x: number, z: number, sn: number, cs: number, pad: number) => { const dx = t.x - x, dz = t.z - z, R = t.hr + c.hr + pad; if (dx * dx + dz * dz > R * R || Math.abs(t.y - c.y) > 2.6) return; const p = overlap(x, z, sn, cs, c.hl + pad, c.hw + pad * 0.5, t.x, t.z, t.sn, t.cs, t.hl, t.hw); if (p > depth) { depth = p; hitT = t; px = push.x; pz = push.z; } };
  let px = 0, pz = 0;
  const hits = (c: Auto, x: number, z: number, sn: number, cs: number, pad: number, list: Auto[] = cars): Thing | null => { depth = 0; hitT = null; for (let i = 0; i < list.length; i++) if (list[i] !== c) test(c, list[i], x, z, sn, cs, pad); test(c, S.bus, x, z, sn, cs, pad); if (S.walking) test(c, S.me, x, z, sn, cs, pad); return hitT; };
  /** The first thing this step would bring the car deeper into. Each one counts by itself: touching one is no pass for another. */
  const deeper = (c: Auto, x: number, z: number, sn: number, cs: number, pad: number, list: Auto[]): Thing | null => {
    for (let i = -2; i < list.length; i++) { const t = i === -2 ? S.bus : i === -1 ? S.me : list[i]; if (t === c || (i === -1 && !S.walking)) continue; depth = 0; test(c, t, x, z, sn, cs, pad); if (!depth) continue; const d = depth, ax = px, az = pz; depth = 0; test(c, t, c.x, c.z, c.sn, c.cs, pad); if (d > depth + 1e-5) { px = ax; pz = az; return t; } }
    return null;
  };
  const written = (c: Auto) => { c.wx = c.x; c.wz = c.z; const h = c.h; h.x = c.x; h.y = c.y; h.z = c.z; h.heading = c.heading; h.pitch = Math.atan(c.slope); };
  const pose = (c: Auto) => { face(c, c.heading); if (c.plan.length) { at(c.plan[c.at], c.s, c.lat); c.ox = c.x + c.sn * c.zf - P.x; c.oz = c.z + c.cs * c.zf - P.z; c.y = P.y - c.zf * P.slope; c.slope = P.slope; } else c.y = Math.max(-0.2, W.groundY(c.x, c.z, c.y)); written(c); };

  function settle(c: Auto): boolean {
    const fx = c.x + c.sn * c.zf, fz = c.z + c.cs * c.zf, e = W.nearestEdge(fx, fz, 26, c.heading) ?? W.nearestEdge(fx, fz, 26); if (!e) return false; const E = e.edge, f = Math.cos(e.heading - c.heading) >= 0, dir = E.lanesB && !f ? -1 : 1, n = dir === 1 ? E.lanesF : E.lanesB, lw = (E.width - 0.7) / (E.lanesF + E.lanesB), left = e.side * dir, li = clamp(Math.floor((E.width / 2 - 0.35 - left) / lw), 0, n - 1);
    const s = net.lane(E.id, dir, li); let bd = 1e9, bs = 0, bl = 0; for (let k = 0; k < s.cum.length - 1; k++) { const vx = s.x[k + 1] - s.x[k], vz = s.z[k + 1] - s.z[k], L2 = vx * vx + vz * vz || 1e-6, t = clamp(((fx - s.x[k]) * vx + (fz - s.z[k]) * vz) / L2, 0, 1), ex = fx - s.x[k] - vx * t, ez = fz - s.z[k] - vz * t, d = ex * ex + ez * ez; if (d < bd) { bd = d; bs = s.cum[k] + Math.sqrt(L2) * t; bl = (ex * vz - ez * vx) / Math.sqrt(L2); } }
    mind.place(c, s, bs); c.lat = clamp(bl, -4, 4); c.latV = 0; c.latT = c.home; at(s, bs, c.lat); c.ox = fx - P.x; c.oz = fz - P.z; return true;
  }

  // ---- a knock: from now on friction, walls and other cars decide
  function knock(c: Auto, vx: number, vz: number, spin: number) {
    const k = c.heavy || c.bus ? 0.5 : c.bike ? 1.15 : 1, was = c.doing; if (was === 'led') { c.hitX += vx * k; c.hitZ += vz * k; c.spin += spin * k; return; } if (was === 'drive' || was === 'turn' || was === 'free') { c.hitX = c.sn * c.speed; c.hitZ = c.cs * c.speed; }
    const f = Math.hypot(vx, vz) * k; if (was !== 'hit' && f < 0.9 && was !== 'parked') { // only a kiss: he stops, horn, and carries on
      c.speed *= 0.3; c.hitX = c.hitZ = 0; c.waitT = 0; if (c.back <= 0 && was === 'drive') { c.leave = 0; c.hardT = 1; c.angry = Math.min(1, c.angry + 0.2); if (c.honkT <= 0) { S.honk(c); c.honkT = 4; } c.pauseT = 1.2; } return; }
    mind.release(c); c.doing = 'hit'; c.speed = 0; c.hitX += vx * k; c.hitZ += vz * k; const l = Math.hypot(c.hitX, c.hitZ), top = 16; if (l > top) { c.hitX *= top / l; c.hitZ *= top / l; } c.spin = clamp(c.spin + spin * k * 1.4, -2.6, 2.6); c.halt = null; c.dodge = null; c.doneT = 0; c.angry = 1; c.blk = null; c.why = '';
  }
  function slide(c: Auto, dt: number) {
    let along = c.hitX * c.sn + c.hitZ * c.cs, left = c.hitX * c.cs - c.hitZ * c.sn; const drop = (v: number, a: number) => Math.sign(v) * Math.max(0, Math.abs(v) - a * dt), wet = g.env.wet > 0.4 ? 0.75 : 1; along = drop(along, 4.2 * wet); left = drop(left, 6.5 * wet); c.spin = drop(c.spin, 2.6); c.hitX = c.sn * along + c.cs * left; c.hitZ = c.cs * along - c.sn * left;
    let x = c.x + c.hitX * dt, z = c.z + c.hitZ * dt; const h = c.heading + c.spin * dt, sn = Math.sin(h), cs = Math.cos(h);
    for (let pass = 0; pass < 3; pass++) { // cars it slides into are pushed in turn
      const t = hits(c, x, z, sn, cs, 0.02); if (!t) break; const into = -(c.hitX * px + c.hitZ * pz) + (t.who === 'car' ? (t as Auto).hitX * px + (t as Auto).hitZ * pz + t.speed * (t.sn * px + t.cs * pz) : 0);
      x += px * (depth + 0.01); z += pz * (depth + 0.01); if (into > 0) { c.hitX += px * into * 0.7; c.hitZ += pz * into * 0.7; c.spin *= 0.6; if (t.who === 'car' && into > 1) knock(t as Auto, -px * into * 0.55, -pz * into * 0.55, (S.rnd() - 0.5) * into * 0.12); } }
    const r = c.hw, reach = Math.max(0, c.hl - r); for (const q of [reach, -reach]) if (W.pushOut(x + sn * q, z + cs * q, c.y, r, out)) { x += out.x - x - sn * q; z += out.z - z - cs * q; const into = c.hitX * out.nx + c.hitZ * out.nz; if (into < 0) { c.hitX -= out.nx * into * 1.2; c.hitZ -= out.nz * into * 1.2; c.spin = clamp(c.spin * -0.4 + (out.nx * cs - out.nz * sn) * q * 0.05, -2, 2); } }
    if (deeper(c, x, z, sn, cs, 0, cars)) { c.hitX *= 0.2; c.hitZ *= 0.2; c.spin = 0; } else { c.x = x; c.z = z; face(c, h); c.h.roll += along * dt; }
    c.y = damp(c.y, Math.max(-0.1, W.groundY(c.x, c.z, c.y)), 12, dt); c.slope = damp(c.slope, 0, 4, dt); if (Math.hypot(c.hitX, c.hitZ) < 0.12 && Math.abs(c.spin) < 0.06) { c.hitX = c.hitZ = c.spin = 0; c.doing = 'dazed'; c.waitT = 3 + S.rnd() * 4; c.still = 0; } c.h.brake = true;
  }
  /** After the shock: back up and swing round until the nose points down the road again. */
  function straighten(c: Auto, dt: number) {
    const e = W.nearestEdge(c.x, c.z, 26, c.heading) ?? W.nearestEdge(c.x, c.z, 26); if (!e) return; let want = e.heading; if (e.edge.lanesB && (Math.abs(wrap(want - c.heading)) > Math.PI / 2 || (e.side < 0 && Math.abs(wrap(want - c.heading)) > 1))) want += Math.PI; const err = wrap(want - c.heading);
    if (Math.abs(err) < 0.75) { if (settle(c)) { c.doing = 'drive'; c.speed = 0; c.still = 0; } return; }
    const go = c.back > 0 ? 1 : -1, v = 1.5 * go, h = c.heading + Math.sign(err) * 0.42 * dt, sn = Math.sin(h), cs = Math.cos(h), x = c.x + sn * v * dt, z = c.z + cs * v * dt, t = deeper(c, x, z, sn, cs, 0.1, cars), wall = W.pushOut(x + sn * (c.hl - c.hw) * go, z + cs * (c.hl - c.hw) * go, c.y, c.hw, out);
    c.h.steer = damp(c.h.steer, Math.sign(err) * go * 0.55, 6, dt); c.h.brake = false; c.stuck += dt; if (t || wall || c.stuck > 3.4) { c.back = c.back > 0 ? 0 : 1; c.stuck = 0; if (t || wall) return; } c.x = x; c.z = z; face(c, h); c.speed = 0; c.h.roll += v * dt; c.y = damp(c.y, Math.max(-0.1, W.groundY(c.x, c.z, c.y)), 12, dt);
  }

  // ---- on the lane
  function drive(c: Auto, dt: number) {
    let s = c.plan[c.at]; const h = c.h;
    if (Math.abs(c.x - c.wx) + Math.abs(c.z - c.wz) > 1e-4) { at(s, c.s, 0); const dx = c.x - c.wx, dz = c.z - c.wz; c.s = Math.max(-5, c.s + dx * P.tx + dz * P.tz); c.lat += dx * P.tz - dz * P.tx; } // the bus has pushed it
    // pedals
    if (c.pauseT > 0) c.pauseT -= dt; if (c.room > 0) c.room -= dt; if (c.leave > 0) c.leave -= dt; if (c.force > 0) c.force -= dt; let a = follow(c.speed, Math.max(0.5, c.cap), c.gap, c.gapV, c.gap0, c.gapT, c.acc, c.brk); if (c.line < 1e5) a = Math.min(a, follow(c.speed, Math.max(0.5, c.cap), Math.max(0.02, c.line + 0.35), 0, 0.3, 0.55, c.acc, c.brk)); if (c.speed > c.cap + 0.3) a = Math.min(a, -Math.min(3.4, (c.speed - c.cap) * 1.6)); if (c.pauseT > 0 || c.room > 0) a = -5;
    if (c.speed < 0.15 && a > 0 && (c.gap < c.gap0 + 0.35 || c.line < 0.25)) a = 0; const hold = c.speed < 0.15 && a <= 0; a = Math.max(-8.5, a);
    if (c.halt) { const H = c.halt; if (!H.begun) { if (c.speed < 0.25 && c.line < 1.4 && c.why !== 'light') { H.begun = true; c.speed = 0; } else if (!c.plan.includes(H.seg) || (H.seg === s && c.s > H.s + 3)) c.halt = null; } else { a = 0; c.speed = 0; H.t -= dt; const push = H.stop >= 0 && H.t > 3 && S.busStill >= 1 && (S.bus.x - c.x) * c.sn + (S.bus.z - c.z) * c.cs < 0 && Math.hypot(S.bus.x - c.x, S.bus.z - c.z) < 30; if (push) H.t = 3; if (H.t <= 0) { c.halt = null; c.leave = 2.2; c.line = Infinity; } } }
    const v = hold ? 0 : Math.max(0, c.speed + a * dt); c.hardT = a < -4.2 ? c.hardT + dt : Math.max(0, c.hardT - dt * 2); h.brake = v < 0.1 ? !c.bike || a < 0 : a < -0.55; let ds = (c.speed + v) * 0.5 * dt; c.speed = v;
    if (c.back > 0) { // a short way back, straight
      if (c.s < 0 && c.at > 0) { c.at--; s = c.plan[c.at]; c.s += s.len; at(s, c.s, 0); c.lat = (c.x + c.sn * c.zf - P.x) * P.tz - (c.z + c.cs * c.zf - P.z) * P.tx; c.ox = c.oz = 0; }
      c.back -= dt; const w = S.bus.speed < -0.2 ? 2 : c.room > 0 ? 1.7 : 1.1; const x = c.x - c.sn * w * dt, z = c.z - c.cs * w * dt, hit = c.s < -5 || deeper(c, x, z, c.sn, c.cs, 0.25, cars) || (c.room > 0 && W.pushOut(x - c.sn * (c.hl - c.hw), z - c.cs * (c.hl - c.hw), c.y, c.hw, out)); if (hit) { c.back = 0; return; }
      at(s, c.s, 0); const bx = x - c.x, bz = z - c.z; c.s += bx * P.tx + bz * P.tz; c.lat += bx * P.tz - bz * P.tx; c.x = x; c.z = z; h.roll -= w * dt; c.speed = 0; c.gap += w * dt; c.line += w * dt; h.brake = false; return; }
    c.gap -= (v - c.gapV) * dt; c.line -= v * dt; c.held -= v * dt;
    // sideways: only while rolling, like a real car
    const most = Math.min(c.bike ? 1.8 : 1.3, v * (c.dodge ? 0.4 + 0.45 * clamp(1 - v / 5, 0, 1) : 0.34)), wantV = clamp((c.latT - c.lat) * 1.3, -most, most); c.latV = v < 0.05 ? 0 : clamp(damp(c.latV, wantV, 5, dt), -most, most); const lat = c.lat + c.latV * dt; let u = c.s + ds, i = c.at; while (u > c.plan[i].len && i + 1 < c.plan.length) { u -= c.plan[i].len; i++; }
    if (ds < 1e-5) return; s = c.plan[i]; at(s, u, lat); const os = Math.hypot(c.ox, c.oz), ok = os > 0.02 ? Math.max(0, 1 - (0.6 * ds) / os) : 0; P.x += c.ox * ok; P.z += c.oz * ok; const rx = c.x - c.sn * c.zr, rz = c.z - c.cs * c.zr; let nh = Math.atan2(P.x - rx, P.z - rz); const dh = wrap(nh - c.heading), lim = Math.min((ds / (c.zf + c.zr)) * 0.95, (6.5 / Math.max(v, 1.5)) * dt) + 0.0005; nh = c.heading + clamp(dh, -lim, lim); const sn = Math.sin(nh), cs = Math.cos(nh), x = P.x - sn * c.zf, z = P.z - cs * c.zf;
    const t = deeper(c, x, z, sn, cs, 0.1, c.near);
    if (t && !(t === S.bus && c.still > 5 && (S.bus.x - c.x) * c.sn + (S.bus.z - c.z) * c.cs < c.hl)) { c.speed = 0; c.latV = 0; if (c.gap > 0.4) { c.blk = t; c.why = t.who; } if (c.still > 3 && Math.abs(px * c.cs - pz * c.sn) > 0.8 && Math.hypot(c.ox, c.oz) < 0.8) { c.ox += px * 0.012; c.oz += pz * 0.012; } else c.gap = Math.min(c.gap, 0.2); c.gapV = 0; return; } // side against side: edge away from it
    if (i !== c.at) { c.at = i; c.sure = c.sure.filter((k) => c.plan.indexOf(k) >= c.at); tidy(c, u); } c.s = u; c.lat = lat; c.ox *= ok; c.oz *= ok;
    h.steer = damp(h.steer, clamp(Math.atan(((c.zf + c.zr) * wrap(nh - c.heading)) / Math.max(ds, 1e-3)), -0.6, 0.6), 9, dt); h.roll += ds; c.x = x; c.z = z; face(c, nh); c.slope = damp(c.slope, P.slope, 6, dt); c.y = P.y - c.zf * c.slope;
  }
  /** Forget the pieces of the plan the tail has left. */
  const tidy = (c: Auto, u: number) => { let d = u; for (let k = c.at - 1; k >= 0; k--) { d += c.plan[k].len; if (d > c.hl * 2 + 3 + c.plan[k].len) { for (let j = 0; j <= k; j++) { const U = c.plan[j].users, q = U.indexOf(c); if (q >= 0) { U[q] = U[U.length - 1]; U.pop(); } } c.plan.splice(0, k + 1); c.at -= k + 1; break; } } };

  /** The bus, or a car it pushes, has moved this one: hand the push on to whoever it now touches. */
  function shift(c: Auto) { for (const o of cars) { if (o === c) continue; depth = 0; test(c, o, c.x, c.z, c.sn, c.cs, 0); if (depth > 0.01) { o.x -= px * (depth + 0.01); o.z -= pz * (depth + 0.01); } } }

  function step(c: Auto, dt: number) {
    if (Math.abs(c.x - c.wx) + Math.abs(c.z - c.wz) > 1e-4) shift(c);
    if (c.doing === 'drive') drive(c, dt); else if (c.doing === 'hit') slide(c, dt);
    else if (c.doing === 'dazed') { c.h.brake = true; c.waitT -= dt; if (c.waitT <= 0) { c.doing = 'turn'; c.stuck = 0; c.back = 0; } } else if (c.doing === 'turn') straighten(c, dt); else if (c.doing === 'parked') { c.h.brake = false; } else if (c.doing === 'led') c.y = damp(c.y, Math.max(-0.1, W.groundY(c.x, c.z, c.y)), 12, dt);
    written(c);
  }
  return { step, knock, settle, pose, hits, deeper };
}

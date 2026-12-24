// The chase: up to two police cars. Along the lanes until the bus is close, then by hand: one gets in front and slows it down, one stays behind.
import { clamp, damp, wrap } from '../../core/shared';
import type { Auto } from './auto';
import { face } from './auto';
import type { Life } from './life';
import type { Mind } from './mind';
import type { Mover } from './move';
import type { Seg } from './net';
import type { Sim } from './sim';

export interface Police { on: boolean; update(dt: number): void; /** Steer one by hand. */ steer(c: Auto, dt: number): void; distance(): number }
export function createPolice(S: Sim, mind: Mind, mover: Mover, life: Life): Police {
  const { g, net, cars } = S, W = g.world, T = { x: 0, y: 0, z: 0 }, loc = { x: 0, z: 0 }, near: number[] = [], out = { x: 0, z: 0, nx: 0, nz: 0, hit: null as never }, list: Auto[] = [], TURNS = [0, 0.18, -0.18, 0.38, -0.38, 0.65, -0.65, 1, -1], LOOK = [[3.5, 12], [4, 6], [4.5, 3]] as const; let callT = 0, wayT = 0;
  const local = (x: number, z: number) => { const b = S.bus, dx = x - b.x, dz = z - b.z; loc.x = dx * b.cs - dz * b.sn; loc.z = dx * b.sn + dz * b.cs; return loc; }, world = (l: number, f: number) => { const b = S.bus; T.x = b.x + b.cs * l + b.sn * f; T.z = b.z - b.sn * l + b.cs * f; };
  const call = () => { // out of sight, and the shortest way to the bus from there
    net.around(g.px, g.pz, life.reach, near); let best = 1e9, seg = null as Seg | null;
    for (const i of near) for (const d of [1, -1] as const) {
      const n = net.lanes(i, d), way = S.toBus.get(i * 2 + (d === 1 ? 0 : 1)); if (!n || way === undefined || way >= best || net.dead(i, d) || W.edges[i].len < 22) continue;
      const s = net.lane(i, d, n - 1), m = s.x.length >> 1, D = Math.hypot(s.x[m] - g.px, s.z[m] - g.pz); if (s.inner || s.len < 14 || D < 75 || life.seen(s.x[m], s.y[m], s.z[m])) continue;
      let v = way; for (const o of cars) if (o.speed < 2 && Math.hypot(o.x - s.x[m], o.z - s.z[m]) < 30) v += 40; for (const o of S.sirens) if (Math.hypot(o.x - s.x[m], o.z - s.z[m]) < 60) v += 200; if (v < best) { best = v; seg = s; } // not into a queue, not both from the same place
    }
    if (!seg || !life.room()) return; const c = life.make('police'); if (!c) return; if (!life.put(c, seg, seg.len / 2, 14)) { g.fleet.free(c.h); return; } c.h.siren = true; c.pace = 1.2; c.acc = 3.2; c.brk = 3.5; c.gapT = 0.7; c.silent = false; cars.push(c); S.sirens.push(c);
  };
  /** Which way round what is in front: the smallest turn off the aim that stays free and on the road. */
  const swerve = (c: Auto, err: number) => {
    list.length = 0; for (const o of cars) if (o !== c && Math.abs(o.x - c.x) + Math.abs(o.z - c.z) < 32) list.push(o); let best = 1e9, free = 11;
    for (const e of TURNS) { let h = c.heading, x = c.x, z = c.z, cost = Math.abs(e - c.swerve) * 0.6 + Math.abs(e) * 2.2, open = 11; const to = c.heading + clamp(err + e, -1, 1);
      for (const [step, bad] of LOOK) { h += clamp(wrap(to - h), -0.1 * step, 0.1 * step); x += Math.sin(h) * step; z += Math.cos(h) * step; if (mover.hits(c, x, z, Math.sin(h), Math.cos(h), 0.3, list)) { cost += bad; open = Math.min(open, step === 3.5 ? 0 : bad === 6 ? 4 : 8); } if (W.surface(x + Math.sin(h) * c.hl, z + Math.cos(h) * c.hl, c.y) !== 'road') cost += bad * 0.6; }
      if (cost < best) { best = cost; c.swerve = e; free = open; } }
    c.gap = free;
  };
  const P: Police = {
    on: false,
    distance() { let d = Infinity; for (const c of S.sirens) d = Math.min(d, Math.hypot(c.x - g.px, c.z - g.pz)); return d; },
    update(dt) {
      if (!P.on) { for (const c of S.sirens) { c.h.siren = false; c.pace = 0.95; c.acc = 1.8; c.brk = 2.3; c.gapT = 1.2; c.mate = 0; if (c.doing === 'free') { c.doing = 'turn'; c.stuck = 0; c.back = 1; } } return; }
      callT -= dt; if ((wayT -= dt) <= 0) { wayT = 0.8; const e = W.nearestEdge(g.px, g.pz, 30, g.bus.heading, g.bus.y); if (e) net.towards(e.edge.id, e.edge.lanesB && (!e.edge.lanesF || Math.cos(e.heading - g.bus.heading) < 0) ? -1 : 1, 900, S.toBus); }
      const lead = S.sirens.find((c) => c.doing === 'free' && !c.mate) ?? S.sirens.find((c) => c.doing === 'free') ?? S.sirens[0];
      for (const c of S.sirens) { c.mate = c === lead ? 0 : 1; g.audio?.hum('siren' + c.mate, 'siren', c.x, c.y + 1.5, c.z); const d = Math.hypot(c.x - g.px, c.z - g.pz);
        if (d > life.reach + 60 && !life.seen(c.x, c.y, c.z)) { S.remove(c); break; }
        if (c.doing === 'drive' && d < 55 && Math.abs(c.y - S.bus.y) < 2 && W.clear(c.x, c.z, S.bus.x, S.bus.z)) { mind.release(c); c.doing = 'free'; c.stuck = 0; c.back = 0; c.tick = 0; c.swerve = 0; } else if (c.doing === 'free' && d > 80 && mover.settle(c)) c.doing = 'drive'; }
      if (S.sirens.length < 2 && callT <= 0) { callT = S.sirens.length ? 5 : 1; call(); }
    },
    steer(c, dt) {
      const b = S.bus, bv = g.bus.speed, l = local(c.x, c.z), lz = l.z, lx = l.x, L = 6 + c.hl; let v0: number;
      if (c.mate === 1 || g.view === 'walk') { world(0, -L - 2.6); v0 = lz < -L - 3.2 ? bv + clamp((-lz - L - 2.4) * 0.6, 0, 9) : bv - 2; } // the second one sits behind
      else if (lz < L + 3) { let side = lx <= 0.5 ? -1 : 1; world(side * 3.5, L + 6); if (W.surface(T.x, T.z, c.y) !== 'road') { side = -side; world(side * 3.5, L + 6); } if (lz < -L - 1) world(side * 3.5, -3); v0 = Math.max(bv + 6, 7); } // past on the right
      else { const g0 = 2.4 + Math.max(0, bv) * 0.9; world(clamp(-lx * 0.1, -0.4, 0.4), lz + 9); v0 = lz > L + g0 + 14 ? Math.max(0, bv - 5) : lz > L + g0 ? Math.max(0, bv * 0.72 - 0.8) : bv + 1.2; } // in front, a little slower than the bus
      const dx = T.x - c.x, dz = T.z - c.z, d = Math.hypot(dx, dz); let err = d > 1.5 ? wrap(Math.atan2(dx, dz) - c.heading) : wrap(Math.atan2(b.sn, b.cs) - c.heading); if (Math.abs(err) > 0.9) v0 = Math.min(v0, 5.5);
      if ((c.tick -= dt) <= 0) { c.tick = 0.1; swerve(c, err); } err += c.swerve; v0 = Math.min(v0, 2.5 + c.gap * (c.gap > 10 ? 9 : 1));
      if (c.back > 0) { c.back -= dt; v0 = -2.2; err = -err; } v0 = clamp(v0, -3, 27); const a = clamp((v0 - c.speed) * 2.2, -7.5, 3.8), v = c.speed + a * dt, wb = c.zf + c.zr, st = clamp(err * 1.6, -0.6, 0.6) * clamp(9 / Math.max(6, Math.abs(v)), 0.25, 1), h = c.heading + ((v * Math.tan(st)) / wb) * dt, sn = Math.sin(h), cs = Math.cos(h); let x = c.x + sn * v * dt, z = c.z + cs * v * dt;
      const r = c.hw + 0.05, q = c.hl - c.hw; for (const e of [q, -q]) if (W.pushOut(x + sn * e, z + cs * e, c.y, r, out)) { x = out.x - sn * e; z = out.z - cs * e; c.speed *= 0.9; c.stuck += dt; }
      c.h.steer = damp(c.h.steer, st, 9, dt); c.h.brake = a < -0.8 || Math.abs(v) < 0.1;
      if (mover.deeper(c, x, z, sn, cs, 0.12, cars)) { c.speed = Math.min(0, v) * 0.5; c.stuck += dt; } else { c.x = x; c.z = z; face(c, h); c.h.roll += v * dt; c.speed = v; if (Math.abs(v) > 2) c.stuck = 0; }
      if (c.stuck > 1.4 && c.back <= 0 && Math.abs(bv) + v0 > 2) { c.back = 1.1; c.stuck = 0; } c.y = damp(c.y, Math.max(-0.1, W.groundY(c.x, c.z, c.y)), 14, dt); c.slope = damp(c.slope, 0, 4, dt); c.angry = 0;
    },
  };
  return P;
}

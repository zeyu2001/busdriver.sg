// What a driver sees and decides, some ten times a second: who is in front, lights, whose turn it is at a junction, people, lanes, passing.
import { clamp } from '../../core/shared';
import type { Auto, Thing } from './auto';
import { follow } from './auto';
import type { Seg } from './net';
import type { Sim } from './sim';
import { AHEAD_DT } from './sim';

const NQ = 26, LX = new Float32Array(NQ), LY = new Float32Array(NQ), LZ = new Float32Array(NQ), TX = new Float32Array(NQ), TZ = new Float32Array(NQ);
/** Box around the looked-at line in the driver's own frame: farthest ahead, rightmost, leftmost. */
let farF = 0, minL = 0, maxL = 0, stepQ = 1;

/** Seconds to cover d metres from speed v when picking up to vm. */
const eta = (d: number, v: number, vm: number) => { if (d <= 0) return 0; if (v >= vm) return d / Math.max(v, 0.5); const a = 1.7, da = (vm * vm - v * v) / (2 * a); return d < da ? (Math.sqrt(v * v + 2 * a * d) - v) / a : (vm - v) / a + (d - da) / vm; };

export interface Mind {
  think(c: Auto, dt: number): void; extend(c: Auto, need: number): void;
  /** Take a car off its lanes. */
  release(c: Auto): void; place(c: Auto, s: Seg, at: number): void; unjam(c: Auto): void;
  /** Free metres in front when driving `lat` to the left of the lane's middle. */
  probe(c: Auto, lat: number, dist: number, skip?: Thing | null): number;
}
export function createMind(S: Sim): Mind {
  const { g, net, cars } = S, nodes = g.world.nodes;

  // ---- the way ahead
  const weigh = (c: Auto, o: Seg) => {
    const e = o.edge, a = Math.abs(o.turn), big = [0.5, 0.9, 1.2, 1.1, 0.9, 0.3, 0.7][e.cls] ?? 0.3; let w = big * (a < 0.35 ? 1 : a < 0.8 ? 0.55 : o.turn > 0 ? 0.42 : 0.32) * (0.6 + 0.2 * o.to!.n);
    if (c.bus) w *= e.cls < 5 && e.cls > 0 ? (a < 0.6 ? 3 : 1) : 0.04; if (c.heavy && e.cls === 5) w *= 0.3; if (e.speed >= 70 && (c.kind === 'delivery' || c.bus)) w *= 0.05;
    if (o.edge.a === o.edge.b) w *= 0.05; return w;
  };
  const choose = (c: Auto, s: Seg): Seg | null => {
    const o = net.outs(s); if (!o.length) return null; if (o.length === 1) return o[0];
    if (c.police && c.h.siren) { let best = o[0], bd = 1e9; for (const k of o) { const t = k.to!, n = t.x.length - 1, d = (S.toBus.get(t.edge.id * 2 + (t.dir === 1 ? 0 : 1)) ?? 5000 + Math.hypot(t.x[n] - S.bus.x, t.z[n] - S.bus.z)) + Math.abs(k.turn) * 6; if (d < bd) { bd = d; best = k; } } return best; }
    if (c.way) for (const k of o) if (c.way.has(k.to!.edge.id * 2 + (k.to!.dir === 1 ? 0 : 1))) return k;
    let sum = 0; for (const k of o) sum += weigh(c, k); let r = S.rnd() * sum; for (const k of o) if ((r -= weigh(c, k)) <= 0) return k; return o[0];
  };
  const extend = (c: Auto, need: number) => { let d = -c.s; for (let i = c.at; i < c.plan.length; i++) d += c.plan[i].len; while (d < need && c.plan.length < 40) { const last = c.plan[c.plan.length - 1], k = choose(c, last); if (!k) return; c.plan.push(k, k.to!); k.users.push(c); d += k.len + k.to!.len; } };
  const cut = (c: Auto, from: number) => { for (let i = from; i < c.plan.length; i++) { const u = c.plan[i].users, k = u.indexOf(c); if (k >= 0) { u[k] = u[u.length - 1]; u.pop(); } } c.plan.length = from; };
  const release = (c: Auto) => { cut(c, 0); c.at = 0; c.sure.length = 0; };
  const place = (c: Auto, s: Seg, at: number) => { release(c); c.plan.push(s); c.s = at; c.held = Infinity; c.dodge = null; extend(c, 40); };
  /** Metres from the front axle to the start of a piece of the plan, negative when behind. */
  const ahead = (c: Auto, s: Seg): number => { const k = c.plan.indexOf(s); if (k < 0) return 1e9; let d = -c.s; if (k >= c.at) for (let i = c.at; i < k; i++) d += c.plan[i].len; else for (let i = k; i < c.at; i++) d -= c.plan[i].len; return d; };

  /** Fill the look-ahead points: where the middle of the nose will be, every `step` metres. */
  const look = (c: Auto, latT: number, n: number, step: number, w: number, reach: number) => {
    let i = c.at, s = c.plan[i], u = c.s + c.nose - w, k = 0; farF = 0; minL = 1e9; maxL = -1e9; stepQ = step; const off = c.lat - latT, os = Math.hypot(c.ox, c.oz);
    for (let q = 0; q < n; q++, u += step) {
      while (u > s.len && i + 1 < c.plan.length) { u -= s.len; s = c.plan[++i]; k = 0; }
      const m = s.cum; while (k < m.length - 2 && m[k + 1] < u) k++; const t = (u - m[k]) / (m[k + 1] - m[k] || 1), t1 = clamp(t, 0, 1), tx = s.tx[k] + (s.tx[k + 1] - s.tx[k]) * t1, tz = s.tz[k] + (s.tz[k + 1] - s.tz[k]) * t1, lat = latT + (off ? off * Math.exp(-(q * step) / reach) : 0);
      const os1 = os > 0.01 ? Math.max(0, 1 - (0.6 * q * step) / os) : 0, x = s.x[k] + (s.x[k + 1] - s.x[k]) * t + tz * lat + c.ox * os1, z = s.z[k] + (s.z[k + 1] - s.z[k]) * t - tx * lat + c.oz * os1; LX[q] = x; LZ[q] = z; LY[q] = s.y[k] + (s.y[k + 1] - s.y[k]) * t1; TX[q] = tx; TZ[q] = tz;
      const dx = x - c.x, dz = z - c.z, f = dx * c.sn + dz * c.cs, l = dx * c.cs - dz * c.sn; if (f > farF) farF = f; if (l < minL) minL = l; if (l > maxL) maxL = l;
    }
  };
  const touches = (t: Thing, x: number, z: number, w2: number) => { const dx = x - t.x, dz = z - t.z, a = Math.abs(t.cs * dx - t.sn * dz) - t.hw, b = Math.abs(t.sn * dx + t.cs * dz) - t.hl; return (a > 0 ? a * a : 0) + (b > 0 ? b * b : 0) < w2; };
  let hitQ = 0;
  /** Metres the nose can still go before it reaches t, Infinity when t is not in the way. */
  const scan = (c: Auto, t: Thing, n: number, w: number): number => {
    const dx = t.x - c.x, dz = t.z - c.z, f = dx * c.sn + dz * c.cs, l = dx * c.cs - dz * c.sn, R = t.hr + w; if (f > farF + R || f < -R - 1 || l > maxL + R || l < minL - R) return Infinity; const R2 = R * R, w2 = w * w;
    for (let q = 0; q < n; q++) { const ex = LX[q] - t.x, ez = LZ[q] - t.z; if (ex * ex + ez * ez > R2 || Math.abs(LY[q] - t.y) > 2.6 || !touches(t, LX[q], LZ[q], w2)) continue; hitQ = q; if (!q) return 0; let a = 0, b = 1; for (let k = 0; k < 4; k++) { const m = (a + b) / 2; if (touches(t, LX[q - 1] + (LX[q] - LX[q - 1]) * m, LZ[q - 1] + (LZ[q] - LZ[q - 1]) * m, w2)) b = m; else a = m; } return (q - 1 + a) * stepQ; }
    return Infinity;
  };
  /** How far the front of t is ahead of my own nose, seen along my heading. */
  const lead = (c: Auto, t: Thing) => (t.x - c.x) * c.sn + (t.z - c.z) * c.cs + t.hl * Math.abs(t.sn * c.sn + t.cs * c.cs) + t.hw * Math.abs(t.sn * c.cs - t.cs * c.sn) - c.hl;
  const parked = (t: Thing) => t.who === 'bus' ? S.busStill > 1.5 : t.who === 'car' && ((t as Auto).doing !== 'drive' && (t as Auto).doing !== 'free' || !!(t as Auto).halt?.begun);

  const probe = (c: Auto, lat: number, dist: number, skip: Thing | null = null) => {
    const w = c.hw + (c.bike ? 0.1 : 0.16), n = NQ, step = Math.max(0.9, dist / (n - 1)); extend(c, dist + 12); look(c, lat, n, step, w, 2.5 + c.speed * 0.6); let best = Infinity;
    for (const o of cars) if (o !== c && o !== skip) { const d = scan(c, o, n, w); if (d < best && !(d === 0 && lead(c, o) < 0.3)) best = d; }
    if (S.bus !== skip) best = Math.min(best, scan(c, S.bus, n, w)); if (S.walking) best = Math.min(best, scan(c, S.me, n, w)); return best;
  };

  // ---- junctions
  const rank = (c: Auto, k: Seg) => { if (c.police && c.h.siren) return 200; const f = k.from!, a = Math.abs(k.turn), t = a < 0.5 ? 4 : k.turn > 0 ? 3 : 0; return (f.stop >= 0 ? 60 : nodes[k.node].signal ? 40 : 40 - Math.min(5, f.edge.cls) * 4) + t + clamp((c.yieldT - 9) * 2, 0, 45); };
  let mergeA = 0, mergeO: Auto | null = null, mergeG = 0;
  /** Whose turn is it at the curve k, which starts d metres ahead of the nose? Returns the one to wait for. */
  const judge = (c: Auto, k: Seg, d: number, v0: number): Auto | null => {
    const v = c.speed, rk = rank(c, k), vm = Math.min(v0, Math.abs(k.turn) > 0.6 ? 6 : 14), own = c.sure.includes(k); let wait: Auto | null = null;
    for (const [q, f] of k.conf) for (const o of q.users) {
      if (o === c || o.doing !== 'drive') continue; const od = ahead(o, q) - o.nose, oin = od + f.b0, oout = od + f.b1 + o.hl * 2, cin = d + f.a0, cout = d + f.a1 + c.hl * 2; if (oout < 0 || cout < 0 || oin > 70) continue;
      const inside = oin <= 0, sure = inside || o.sure.includes(q); if (!sure && (o.held < oin + 0.5 || (o.speed < 0.4 && o.gap < oin))) continue;
      const cEnd = d + k.len, oEnd = od + q.len, soft = f.merge && Math.abs(k.turn) < 0.6 && Math.abs(q.turn) < 0.6;
      if (f.merge && (soft || sure || own)) { // zip: the nearer one goes first, the other falls in behind
        if (oEnd < cEnd - 0.05 || (Math.abs(oEnd - cEnd) <= 0.05 && o.id < c.id)) { const gap = cEnd - oEnd - o.hl * 2, lim = cEnd > 14 ? -2 : cEnd > 6 ? -4 : -9, a = Math.max(lim, follow(v, v0, Math.max(0.1, gap), o.speed, c.gapS, c.gapT, c.acc, c.brk)); if (a < mergeA) { mergeA = a; mergeO = o; mergeG = Math.max(0.1, gap); } }
        continue;
      }
      if (own) continue;
      const vo = Math.min(o.plan[o.at].limit * o.pace, Math.abs(q.turn) > 0.6 ? 6 : 14), ti = eta(cin, v, vm), to = f.merge ? ti + 2.6 : eta(cout, v, vm), oi = eta(oin, o.speed, vo), oo = eta(oout, o.speed, vo);
      if (sure) { if (!f.merge && oo + 0.3 < ti && o.speed > 1) continue; if (!inside && to + 1 < oi) continue; wait = o; continue; }
      const ro = rank(o, q), first = ro > rk + 0.5 || (Math.abs(ro - rk) <= 0.5 && (oi < ti - 0.15 || (oi <= ti + 0.15 && o.id < c.id))); if (first && oi < to + 1.1 && oo > ti - 0.5) wait = o;
    }
    return wait;
  };
  /** Is the player's bus about to cross this curve at the same moment? */
  const busCrosses = (k: Seg, d: number, v: number, vm: number) => {
    if (!S.aheadN) return false; const A = S.ahead;
    for (let i = 0; i < k.x.length; i += 2) { const s = d + k.cum[i]; if (s < 0) continue; for (let j = 0; j < S.aheadN; j++) { const dx = A[j * 4] - k.x[i], dz = A[j * 4 + 1] - k.z[i]; if (dx * dx + dz * dz > 9 || Math.abs(k.tx[i] * A[j * 4 + 2] + k.tz[i] * A[j * 4 + 3]) > 0.94) continue; if (Math.abs(eta(s, v, vm) - (j + 1) * AHEAD_DT) < 1.5) return true; } }
    return false;
  };

  // ---- lanes
  /** Room beside: could the car be on lane s at distance at, without troubling anybody? */
  const roomOn = (c: Auto, s: Seg, at: number, front: number) => {
    let k = 0; while (k < s.cum.length - 2 && s.cum[k + 1] < at) k++; const t = (at - s.cum[k]) / (s.cum[k + 1] - s.cum[k] || 1), x = s.x[k] + (s.x[k + 1] - s.x[k]) * t, z = s.z[k] + (s.z[k + 1] - s.z[k]) * t, tx = s.tx[k], tz = s.tz[k], v = c.speed;
    const free = (o: Thing) => { const dx = o.x - x, dz = o.z - z, f = dx * tx + dz * tz; if (Math.abs(f) > 60 || Math.abs(o.y - c.y) > 2.6) return true; const l = Math.abs(dx * tz - dz * tx); if (l > o.hw + c.hw + 0.45 && !(o.who === 'car' && (o as Auto).plan[(o as Auto).at] === s)) return true; if (l > 6) return true;
      const u = o.speed * (o.sn * tx + o.cs * tz), gf = f - o.hl - c.nose, gr = -f - o.hl - (c.hl * 2 - c.nose); return f > 0 ? gf > front + Math.max(0, v - u) * 1.5 : gr > 1.8 + Math.max(0, u - v) * 1.9; };
    for (const o of cars) if (o !== c && !free(o)) return false; return free(S.bus) && !(S.walking && !free(S.me));
  };
  const change = (c: Auto, side: -1 | 1, must: boolean): boolean => { // unless he must, only with enough road left to come straight again
    const s = c.plan[c.at], li = s.li + side; if (!s.lane || li < 0 || li >= s.n) return false; if (s.len - c.s < Math.max(must ? 6 : 14, c.speed * (must ? 1 : 2.5)) || c.s < 1 || (!must && c.gap < 5)) return false; const t = net.lane(s.edge.id, s.dir, li), fx = c.x + c.sn * c.zf, fz = c.z + c.cs * c.zf; let at = 0, bd = 1e9, off = 0;
    for (let k = 0; k < t.cum.length - 1; k++) { const vx = t.x[k + 1] - t.x[k], vz = t.z[k + 1] - t.z[k], L = Math.hypot(vx, vz) || 1e-3, u = clamp(((fx - t.x[k]) * vx + (fz - t.z[k]) * vz) / L, 0, L), ex = fx - t.x[k] - (vx * u) / L, ez = fz - t.z[k] - (vz * u) / L, d = ex * ex + ez * ez; if (d < bd) { bd = d; at = t.cum[k] + u; off = (ex * vz - ez * vx) / L; } }
    if (Math.abs(off) > s.lw * 1.6 || !roomOn(c, t, at, must ? 1.6 : 6)) return false;
    release(c); c.plan.push(t); c.s = at; c.lat = off; c.ox = c.oz = 0; c.latT = c.home; c.want = 0; c.doneT = 1.4; c.sign = side; c.coolT = 6 + S.rnd() * 9; c.dodge = null; extend(c, 50); return true;
  };
  /** Drive around something that stands in the lane, if there is a gap beside it. */
  const around = (c: Auto, t: Thing, gap: number, q: number): boolean => {
    const s = c.plan[c.at], px = LX[q], pz = LZ[q], lx = TZ[q], lz = -TX[q], cur = (c.lat - c.latT) * Math.exp(-(q * stepQ) / (3 + c.speed * 0.8)) + c.latT; let lo = 1e9, hi = -1e9;
    for (let i = 0; i < 4; i++) { const a = i & 1 ? t.hl : -t.hl, b = i & 2 ? t.hw : -t.hw, l = (t.x + t.sn * a + t.cs * b - px) * lx + (t.z + t.cs * a - t.sn * b - pz) * lz + cur; if (l < lo) lo = l; if (l > hi) hi = l; }
    const e = s.edge, back = s.dir === 1 ? e.lanesB : e.lanesF, left = s.li * s.lw + s.lw / 2 - c.hw - 0.05, right = -((s.n - 1 - s.li) * s.lw + s.lw / 2 - c.hw), over = right - back * s.lw, a = lo - c.hw - 0.4, b = hi + c.hw + 0.4, len = gap + t.hl * 2 + c.hl * 2 + 3;
    const fits = (l: number) => { if (l > left + 0.3 || l < over) return false; if (l < right) { for (const o of [...cars, S.bus]) if (o !== c && o !== t) { const dx = o.x - c.x, dz = o.z - c.z, f = dx * c.sn + dz * c.cs; if (f > -4 && f < 75 && o.sn * c.sn + o.cs * c.cs < -0.5 && Math.abs(dx * c.cs - dz * c.sn) < 9) return false; } } return probe(c, l, len) >= len - 0.5; };
    const go = Math.abs(a - c.lat) < Math.abs(b - c.lat) || t.who === 'bus' ? [a, b] : [b, a]; for (const l of go) if (fits(l)) { c.latT = l; c.dodge = t; return true; } return false;
  };

  // ---- one look around
  function think(c: Auto, dt: number) {
    const v = c.speed, w = c.hw + (c.bike ? 0.12 : 0.2), H = clamp((v * v) / 3.4 + v * 1.4 + 12, 16, 72), n = NQ, step = H / (NQ - 1), here = c.plan[c.at], siren = c.police && c.h.siren; extend(c, H + 25);
    let v0 = here.limit * c.pace; if (siren) v0 = Math.max(20, v0 * 1.35); else for (const p of S.sirens) { const dx = p.x - c.x, dz = p.z - c.z, f = dx * c.sn + dz * c.cs; if (f < 0 && f > -45 && Math.abs(dx * c.cs - dz * c.sn) < 5) { v0 *= 0.55; if (!c.dodge) c.latT = 0.55; c.filter = 1; } }
    if (c.dodge || c.filter > 0 && c.bike) v0 = Math.min(v0, siren ? 11 : 6.5);
    look(c, c.latT, n, step, w, 3 + v * 0.8);

    // who is in front?
    let worst = Infinity, gap = Infinity, gapV = 0, gap0 = c.gapS, blk: Thing | null = null, bq = 0, soonHit = false;
    const heed = (t: Thing) => {
      let d = scan(c, t, n, t.who === 'bus' && t.speed > 0.5 ? w + 0.28 : w); if (d === Infinity) return; const q = hitQ, dot = t.sn * TX[q] + t.cs * TZ[q]; let u = t.speed * dot, s0 = c.gapS;
      const moving = t.who === 'bus' || (t.who === 'car' && ((t as Auto).doing === 'drive' || (t as Auto).doing === 'free')); if (moving && (dot > 0.5 || !q) && lead(c, t) < (t.who === 'bus' && t.speed > 0.5 ? -c.hl * 2 : 0.25)) return; // whoever is a nose ahead goes first; the player always does
      if (Math.abs(dot) < 0.75 && Math.abs(t.speed) > 1.5) { if (d / Math.max(v, 2) > (t.hl * 2 + w * 2) / Math.abs(t.speed) + 0.6) return; u = Math.max(0, u); } else if (dot < -0.5 && t.speed > 1) { d *= 0.5; u = 0; }
      if (u < 0.5 && !c.bike && parked(t)) s0 = c.bus || c.heavy ? 8 : 6.2; if (t.who === 'me') s0 = 1.5;
      const a = follow(v, v0, d, Math.max(0, u), s0, c.gapT, c.acc, c.brk); if (a < worst) { worst = a; gap = d; gapV = Math.max(0, u); gap0 = s0; blk = t; bq = q; soonHit = t === S.soon; }
    };
    c.near.length = 0; for (const o of cars) if (o !== c) { const dx = Math.abs(o.x - c.x), dz = Math.abs(o.z - c.z); if (dx > 90 || dz > 90) continue; if (dx + dz < o.hl + c.hl + 14) c.near.push(o); heed(o); }
    heed(S.bus); if (S.bus.speed > 1 && (S.bus.x - c.x) * c.sn + (S.bus.z - c.z) * c.cs > -2) heed(S.soon); if (S.walking) heed(S.me);
    if (soonHit) blk = S.bus; const front = blk as Thing | null;

    // a bus that signals right wants to leave its stop: most let it out
    const b = g.bus; if (b.indicator === 1 && Math.abs(b.speed) < 7 && g.view !== 'walk' && !siren) { const t = S.bus, dx = t.x - c.x, dz = t.z - c.z, f = dx * c.sn + dz * c.cs, l = dx * c.cs - dz * c.sn, room = f - t.hl - c.hl;
      if (room > 0.8 && room < 36 && l > 1.1 && l < 4.8 && t.sn * c.sn + t.cs * c.cs > 0.8) { if (c.kind70 && c.gaveT < 9 && (v * v) / (2 * Math.max(1, room - 2.5)) < 3.6) { if (!c.gaveT) S.flash(c); c.gaveT += dt; if (room < gap) { gap = room; gapV = Math.max(0, b.speed); gap0 = 2.6; blk = t; } } } else c.gaveT = Math.max(0, c.gaveT - dt * 0.4); } else c.gaveT = 0;

    // along the plan: bends, lights, crossings, stops, junctions
    let line = Infinity, why: Auto['why'] = '', held = Infinity, cap = 60, d = -c.s - c.nose, waitFor: Thing | null = null, redIn = Infinity, greenIn = Infinity, sharp: Seg | null = null, sharpD = 0; mergeA = 0; mergeO = null;
    const side = Math.sqrt(c.bus || c.heavy ? 1.5 : siren ? 4 : 2.5), stopAt = (x: number, y: Auto['why'], who: Thing | null = null) => { if (x < line) { line = x; why = y; waitFor = who; } if (x < held) held = x; }, sight = (v * v) / 4 + v * 0.7 + 9;
    for (let i = c.at; i < c.plan.length && d < H; i++) {
      const s = c.plan[i]; for (let k = 0; k < s.cum.length; k++) { const x = d + s.cum[k] + c.nose; if (x < -3 || x > H) continue; const r = Math.max(2.6, s.bend[k] * side), a = x > 0 ? Math.sqrt(r * r + 3.2 * x) : r; if (a < cap) cap = a; }
      if (s.limit < here.limit) cap = Math.min(cap, Math.sqrt(s.limit * s.limit * c.pace * c.pace + 2.6 * Math.max(0, d)));
      if (s.lane) {
        if (s.stop >= 0 && d + s.stop > -1.2 && !siren) { const x = d + s.stop, st = g.world.signalState(s.node, s.stopH); if (st === 'red' || (st === 'amber' && x > (v * v) / 6.2)) { stopAt(x - (c.bike ? 0.25 : 0.9), 'light'); redIn = Math.min(redIn, x); } else if (st === 'green') greenIn = Math.min(greenIn, x); }
        for (const h of s.halts) if (c.bus && !c.halt && h.stop.id !== c.lastStop && c.s < (i === c.at ? h.s - 6 : 1e9) && d + h.s < 60 && h.stop.services.length) { c.lastStop = h.stop.id; const r = g.shift.route, mine = r && r.stops[g.shift.next] === h.stop.id && Math.hypot(S.bus.x - h.stop.bx, S.bus.z - h.stop.bz) < 170; if (!mine && S.rnd() < 0.75) c.halt = { seg: s, s: h.s + c.zf, t: 7 + S.rnd() * 9, stop: h.stop.id, begun: false }; }
        if (c.halt?.seg === s && !c.halt.begun && c.still > 14) c.halt = null; else if (c.halt?.seg === s && !c.halt.begun) stopAt(d + c.halt.s + c.nose, 'halt');
      } else {
        if (Math.abs(s.turn) > 0.5 && !sharp && d > -c.nose) { sharp = s; sharpD = d; }
        if (d < sight && !siren && c.force <= 0) {
          let zone = Infinity, cross = false; for (const f of s.conf.values()) { if (f.merge && Math.abs(s.turn) < 0.6) continue; if (d + f.a1 < 0) continue; if (!f.merge) cross = true; if (d + f.a0 > -0.4) zone = Math.min(zone, f.a0); }
          const own = c.sure.includes(s), who = judge(c, s, d, v0), from = s.from!, at = d + Math.min(zone, s.len) - 0.4, x = from.stop >= 0 && d - from.len + from.stop > -0.5 && Math.abs(from.len - from.stop) < 30 ? Math.min(at, d - from.len + from.stop - 0.5) : at;
          if (!own) {
            if (who) stopAt(x, 'yield', who); else if ((cross || nodes[s.node].signal) && busCrosses(s, d, v, Math.min(v0, 12))) stopAt(x, 'bus', S.bus);
            else { // do not stand in the box: go only when there is space behind it
              let need = d + s.len, k = i + 1; while (k < c.plan.length && (!c.plan[k].lane || c.plan[k].inner)) need += c.plan[k++].len; need += c.hl * 2 + 1.2;
              if ((cross || from.stop >= 0) && gapV < 2 && gap < need && gap > d - 1 && (!from.inner || from.len > c.hl * 2 + 2)) stopAt(x, 'room', front); else if (d < (v * v) / 4.8 + 2 && !(held < d)) c.sure.push(s);
            }
          }
        }
      }
      for (const k of s.cross) { const x = d + k.s; if (x < -0.3 || x > sight) continue; if (someone(c, s, k.s, k.link.kind === 1 ? k.link : null)) stopAt(x - (c.bike ? 1 : 2.1), 'person'); }
      d += s.len;
    }
    if (d < 6 && d < line) stopAt(d, 'halt'); // the road ends here
    if (v > 0.3 || c.why === 'person') { // somebody on the road, anywhere: as far as he needs to stop, without holes
      const far = (v * v) / 6 + v * 0.6 + 4, wide = c.still > 5 ? c.hw + 0.15 : w + 0.25, hop = Math.max(1, Math.floor(1.6 / step));
      for (let q = 0; q < n && q * step < far; q += hop) { const p = g.peds.near(LX[q], LZ[q], wide + 0.45); if (!p) continue; const dx = p.x - LX[q], dz = p.z - LZ[q], f = q * step + dx * TX[q] + dz * TZ[q]; if (f < -0.2 || Math.abs(dx * TZ[q] - dz * TX[q]) > wide) continue; stopAt(f - 1.6, 'person'); break; }
    }
    if (mergeO && mergeA < worst) { gap = mergeG; gapV = (mergeO as Auto).speed; gap0 = c.gapS; blk = mergeO; }
    const wasBus = c.blk === S.bus; c.gap = gap; c.gapV = gapV; c.gap0 = gap0; c.line = line; c.held = held; c.cap = Math.min(cap, v0); c.blk = blk;
    c.why = line < gap && line < 4 + v * 2 ? why : blk ? ((blk as Thing).who as Auto['why']) : ''; if (c.why === 'yield' || c.why === 'room' || (c.why === 'bus' && line < gap)) { if (waitFor) c.blk = waitFor; if (v < 1) c.yieldT += dt; } else if (v > 3) c.yieldT = 0;

    manners(c, dt, front, gap, gapV, bq, redIn, greenIn, wasBus, sharp, sharpD);
  }

  /** Anybody on the crossing in my way or walking into it? Who only stands at the kerb counts at a zebra, and there not for ever. */
  const someone = (c: Auto, s: Seg, at: number, zebra: { ax: number; az: number; bx: number; bz: number } | null) => {
    let k = 0; while (k < s.cum.length - 2 && s.cum[k + 1] < at) k++; const x = s.x[k] + (s.x[k + 1] - s.x[k]) * ((at - s.cum[k]) / (s.cum[k + 1] - s.cum[k] || 1)), z = s.z[k] + (s.z[k + 1] - s.z[k]) * ((at - s.cum[k]) / (s.cum[k + 1] - s.cum[k] || 1)), lx = s.tz[k], lz = -s.tx[k], P = g.peds;
    if (Math.abs(x - g.px) + Math.abs(z - g.pz) > 200) return false;
    for (let i = -3; i <= 3; i++) { // from the right across to the left
      const h = P.near(x + lx * i * 1.3, z + lz * i * 1.3, 0.95); if (!h) continue; const l = (h.x - x) * lx + (h.z - z) * lz, w = h.speed * (Math.sin(h.heading) * lx + Math.cos(h.heading) * lz), side = c.dodge ? c.latT : 0;
      if (Math.abs(l - side) < c.hw + 0.4 || (Math.abs(w) > 0.35 && l * w < 0 && Math.abs(l) - c.hw < Math.abs(w) * 3)) return true;
    }
    if (S.walking && S.me.y < 2 && Math.abs((S.me.x - x) * lx + (S.me.z - z) * lz) < 4 && Math.abs((S.me.x - x) * lz - (S.me.z - z) * lx) < 2.2) return true;
    return !!zebra && c.waitT < 5 && (!!P.near(zebra.ax, zebra.az, 1.1) || !!P.near(zebra.bx, zebra.bz, 1.1)) && ((c.waitT += 0.1), true);
  };

  // ---- lanes, passing, signals, the horn
  function manners(c: Auto, dt: number, front: Thing | null, gap: number, gapV: number, q: number, red: number, green: number, wasBus: boolean, turn: Seg | null, turnD: number) {
    const s = c.plan[c.at], v = c.speed, bus = S.bus, queue = red < gap + 45 && red < 90, slow = front && gap < 14 + v * 2.2 && gapV < c.cap * 0.65, siren = c.police && c.h.siren, stands = !!front && (siren ? gapV < 6 && front !== bus : gapV < 0.5 && parked(front)) && !(front.who === 'bus' && queue && !S.busServing);
    if (c.why !== 'person') c.waitT = Math.max(0, c.waitT - dt * 0.5); c.coolT -= dt;
    // around: back to the middle of the lane once it is clear
    if (c.dodge) { const t = c.dodge, f = (t.x - c.x) * c.sn + (t.z - c.z) * c.cs; if (f < -t.hl - c.hl - 0.6 || !siren && !parked(t) && Math.abs(t.speed) > 1) { c.dodge = null; c.latT = c.home; } }
    else if (c.bike) { // riders squeeze through to the front
      if (front && gapV < 3 && gap < 16 && c.filter <= 0) { const h = s.lw / 2, opts = s.li < s.n - 1 ? [-h, h - (s.li ? 0 : 0.55)] : [h - (s.li ? 0 : 0.55), -h + 0.5]; for (const l of opts) if (probe(c, l, gap + 9) > gap + 5) { c.latT = l; c.filter = 2.5; break; } if (c.filter <= 0) c.filter = -0.6; }
      else if (c.filter > 0 || c.filter < -0.05) { c.filter += c.filter > 0 ? -dt : dt; if (c.filter > 0 && c.filter < 0.4) c.filter = red < 60 || probe(c, c.home, 18) < 14 ? 1.2 : 0; }
      else if (c.latT !== c.home && probe(c, c.home, 14) > 10) c.latT = c.home;
    } else { if (c.filter > 0) c.filter -= dt; else c.latT = c.halt && c.halt.stop < 0 ? 0.55 : c.home; }
    if (!c.dodge && !c.halt && s.lane && v > -0.1) {
      if (stands && gap < 40 && !c.bike) { if (s.li < s.n - 1) c.want = 1; else if (s.li > 0 && front!.who !== 'bus') c.want = -1; if ((!c.want || c.wantT > (siren ? 0.8 : 4)) && gap > 1.8) { if (around(c, front!, gap, q)) c.want = 0; } }
      else if (c.coolT <= 0 && !c.want && !queue && s.n > 1) {
        const bl = s.edge.busLane && ((S.hour > 7.5 && S.hour < 9.5) || (S.hour > 17 && S.hour < 20)), leftSoon = turn && turn.turn > 0 && turnD < 90;
        if (c.bus) { if (s.li > 0) c.want = -1; } else if (s.li === 0 && bl && !leftSoon && !c.bike) c.want = 1; else if (slow && v > 3 && s.li < s.n - 1) c.want = 1; else if (slow && v > 3 && s.li > (bl ? 1 : 0)) c.want = -1; else if (c.heavy && s.li > (bl ? 1 : 0)) c.want = -1;
        c.coolT = c.want ? 0 : 1 + S.rnd() * 2;
      }
    }
    if (c.want) { c.wantT += dt; if (c.wantT > (stands ? 0.5 : c.silent ? 0.4 : 1.3)) { if (change(c, c.want, stands)) c.wantT = 0; else if (c.wantT > (stands ? 9 : 5)) { c.want = 0; c.wantT = 0; c.coolT = 2; } } } else c.wantT = 0;
    // indicators: -1 left. The curve counts left as positive
    if (c.doneT > 0) c.doneT -= dt; const near = turn && turnD < 34 ? (turn.turn > 0 ? -1 : 1) : 0;
    c.sign = c.silent ? 0 : c.halt ? -1 : c.leave > 0 ? 1 : c.want ? c.want : c.doneT > 0 ? c.sign : c.dodge ? (c.latT < c.lat - 0.3 ? 1 : c.latT > c.lat + 0.3 ? -1 : 0) : (near as -1 | 0 | 1);
    // patience
    if (c.room > 0 && front !== bus && c.blk !== bus) { c.room = 0; c.tries = 0; } // the bus is through
    if (front === bus && bus.speed < -0.2 && gap < 5 && v < 1.5 && c.back < 0.5 && bus.sn * c.sn + bus.cs * c.cs > 0.5) backUp(c, 1.4); // the bus backs out of something: make room
    c.honkT -= dt; const onBus = front === bus || c.blk === bus;
    if (onBus && v < 0.6 && S.busStill > 1 && !(S.busServing && S.busStill < 40) && red > 60 && (green < 60 || c.why === 'bus' || !s.lane || S.busStill > 8)) { c.greenT += dt; if (c.greenT > 4 && c.honkT <= 0) { S.honk(c); S.flash(c); c.honkT = 4 + S.rnd() * 6; c.angry = Math.min(1, c.angry + 0.25); } } else c.greenT = Math.max(0, c.greenT - dt * 2);
    if (front === bus && !wasBus && c.hardT > 0.15 && gap < 14 && v > 4 && bus.speed > 1) { S.flash(c); if (c.honkT <= 0) { S.honk(c); c.honkT = 5; } c.angry = Math.min(1, c.angry + 0.4); } // cut in
    c.angry = Math.max(0, c.angry - dt * 0.03);
    // a taxi sees a passenger
    if (c.kind.startsWith('taxi') && !c.halt && c.mate <= 0 && s.lane && s.li === 0 && !s.inner && s.edge.cls > 1 && s.edge.cls < 6 && v > 6 && !s.halts.length && s.stop < 0 && s.len - c.s > 32 && gap > 25) { c.mate = 45 + S.rnd() * 140; if (S.rnd() < 0.5 && !S.easy && !(s.edge.busLane) && !cars.some((o) => o.halt && o.halt.stop < 0)) c.halt = { seg: s, s: c.s + (v * v) / 7 + 5, t: 5 + S.rnd() * 5, stop: -1, begun: false }; } else c.mate -= dt;
  }

  /** Is o close behind b, in the way when b backs up? */
  const behind = (b: Auto, o: Auto) => { const dx = o.x - b.x, dz = o.z - b.z, f = dx * b.sn + dz * b.cs, l = Math.abs(dx * b.cs - dz * b.sn); return f < 0 && -f < b.hl + o.hl + 5 && l < b.hw + o.hw + 0.3; };
  /** A short way back, and those close behind go too. */
  const backUp = (c: Auto, t: number) => { let b = c; for (let i = 0; i < 6; i++) { b.back = Math.max(b.back, t); t += 0.7; const w = b.near.find((o) => o.doing === 'drive' && o.speed < 1 && behind(b, o)); if (!w) break; b = w; } };
  /** Has stood too long: find out whether there is a good reason, and if not, make a way. */
  function unjam(c: Auto) {
    if (c.why === 'person') { // someone stands in front of the bonnet and does not go: back a little, then round them; or only make room
      if (c.still < 9 || c.dodge || c.back > 0) return; look(c, c.latT, NQ, 0.5, c.hw + 0.2, 3);
      for (let q = 0; q < NQ; q++) { const p = g.peds.near(LX[q], LZ[q], c.hw + 0.4); if (!p) continue; if (p.speed < 0.3 && around(c, { x: p.x, y: p.y, z: p.z, sn: c.sn, cs: c.cs, hl: 0.35, hw: 0.35, hr: 0.5, speed: 0, who: 'me' }, q * 0.5, q)) backUp(c, 3.4); else if (Math.floor(c.still / 1.5) % 5 === 1) backUp(c, 1.8); return; } return;
    }
    let o: Auto = c, loop = false; for (let i = 0; i < 16; i++) { if (o.why === 'light' || o.why === 'halt' || o.why === 'person' || o.why === 'me' || (o !== c && Math.abs(o.speed) > 0.6)) return; if (o.why === 'bus' && S.busStill < 5) return; const t: Thing | null = o.blk; if (!t || t.who !== 'car') break; o = t as Auto; if (o.doing !== 'drive') break; if (o === c) { loop = true; break; } }
    if (!loop && o !== c && o.doing === 'drive' && o.why !== '' && c.still < 25) return; // the one at the head sorts it out
    c.force = 3.5; if (c.still < 9) return;
    const t = c.blk; if (t && c.gap > 1.2 && c.gap < 12) { look(c, c.latT, NQ, 1, c.hw + 0.2, 3); hitQ = 0; if (scan(c, t, NQ, c.hw + 0.2) < Infinity && around(c, t, c.gap, hitQ)) return; }
    // nose to nose with the bus: back out, a bit more each time, and stay there until it has gone through
    if (t === S.bus && c.gap < 12 && !S.busServing && c.sn * t.sn + c.cs * t.cs < 0.35) { if (c.room > 0 || c.back > 0) return; c.tries = (c.tries % 4) + 1; const k = 1.4 + 1.3 * c.tries; backUp(c, k); c.room = k + 11; return; }
    if (c.back <= 0 && c.still > 11) { backUp(c, 1.6 + S.rnd() * 1.6); const i = c.plan.findIndex((k, j) => j > c.at && !k.lane); if (c.plan[c.at].lane && i > 0 && S.rnd() < 0.5) { cut(c, i); extend(c, 40); } }
  }
  return { think, extend, release, place, unjam, probe };
}

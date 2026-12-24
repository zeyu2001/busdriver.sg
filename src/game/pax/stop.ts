// One bus stop as the passengers see it. Its own frame: u metres forward along the road from the middle of the bus box, l metres to the left (kerb about 2.1, shelter 3.2 to 6.2).
import type { BusStop, PedRing, RouteDef, World } from '../../core/types';
import { rng } from '../../core/shared';
import type { Folk } from './folk';

export type Phase = 'wait' | 'flag' | 'form' | 'gone';
export interface Place { u: number; l: number; hd: number; sit: boolean; dry: boolean; y: number }
export interface Plan {
  i: number; stop: BusStop; n: number /* how many wait here */; runners: number; bell: number /* metres before the stop */;
  here: Folk[] | null /* those waiting, first in the queue first; null = not drawn yet */; line: Pavement | null; shelter: boolean; phase: Phase; doorU: number; rung: boolean; served: boolean;
}
export const KERB = 2.42; // where the first one stands: between the bollards and the edge
const POSTS = [-3.9, -3.2, -2.3, -1.6, -0.7, 0, 0.9, 1.6, 2.5, 3.2, 4.1]; // bollards along the kerb, at l 2.7

export const hash = (a: number, b: number, c = 0) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35) ^ Math.imul(c + 0x165667b1, 0x27d4eb2f); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ (h >>> 13)) >>> 0; };

export function world(s: BusStop, u: number, l: number, o: { x: number; z: number }) { const a = Math.sin(s.heading), b = Math.cos(s.heading); o.x = s.bx + a * u + b * l; o.z = s.bz + b * u - a * l; return o; }
export function local(s: BusStop, x: number, z: number, o: { u: number; l: number }) { const a = Math.sin(s.heading), b = Math.cos(s.heading), dx = x - s.bx, dz = z - s.bz; o.u = a * dx + b * dz; o.l = b * dx - a * dz; return o; }
/** The gap between two bollards nearest to u. */
export function gate(u: number): number { if (u < -4.3 || u > 4.5) return u; let best = u, bd = 9; for (let i = 0; i <= POSTS.length; i++) { const a = i ? POSTS[i - 1] : -9, b = i < POSTS.length ? POSTS[i] : 9, c = i === 0 ? Math.min(u, b - 0.36) : i === POSTS.length ? Math.max(u, a + 0.36) : Math.min(b - 0.33, Math.max(a + 0.33, u)), d = Math.abs(c - u); if (d < bd) { bd = d; best = c; } } return best; }

/** Same route, same hour, same crowd: 3 to 14 people, most in the rush and at stations, few near the end of the line. */
export function makePlans(w: World, route: RouteDef, hour: number): Plan[] {
  const rid = [...route.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7), last = route.stops.length - 1, rush = (hour > 7 && hour < 9.6) || (hour > 17.3 && hour < 19.4) ? 1.3 : hour > 23 || hour < 6 ? 0.5 : hour > 21.5 ? 0.75 : 1, odd = hash(rid, 3) % 3;
  return route.stops.map((id, i) => {
    const q = rng(hash(rid, id, Math.floor(hour))), stop = w.stops[id], busy = /mrt|station|stn|interchange|int$|ter$|plaza|market/i.test(stop.name) ? 1.25 : 1, a = q(), b = q(), left = last - i;
    const n = left === 0 ? 0 : Math.round(Math.min(left < 2 ? 4 : left < 3 ? 7 : 14, Math.max(3, 3 + (0.25 + 0.75 * a) * 7.5 * rush * busy)));
    return { i, stop, n, runners: left > 0 && i > 0 && (i + odd) % 3 === 1 ? (b < 0.3 ? 2 : 1) : 0, bell: 150 + q() * 100, here: null, line: null, shelter: false, phase: 'wait' as Phase, doorU: 4.55, rung: false, served: false };
  });
}

/** The pavement past the stop as a line to walk along, 1.75 m from the kerb: at(d), d metres forward of the stop. */
export interface Pavement { at(d: number, o: { x: number; z: number }): boolean }
const boxes = new WeakMap<PedRing, Float32Array>();
export function pavement(w: World, s: BusStop): Pavement {
  let bd = 1e9, br: PedRing | null = null, bs = 0, bh = 0;
  for (const r of w.rings) {
    const p = r.pts; let b = boxes.get(r); if (!b) { b = new Float32Array([1e9, 1e9, -1e9, -1e9]); for (let i = 0; i < p.length; i += 2) { b[0] = Math.min(b[0], p[i]); b[1] = Math.min(b[1], p[i + 1]); b[2] = Math.max(b[2], p[i]); b[3] = Math.max(b[3], p[i + 1]); } boxes.set(r, b); }
    if (s.x < b[0] - 8 || s.z < b[1] - 8 || s.x > b[2] + 8 || s.z > b[3] + 8) continue; let len = 0;
    for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = Math.hypot(dx, dz) || 1e-6, t = Math.min(1, Math.max(0, ((s.x - p[i]) * dx + (s.z - p[i + 1]) * dz) / (L * L))), d = Math.hypot(p[i] + dx * t - s.x, p[i + 1] + dz * t - s.z); if (d < bd) { bd = d; br = r; bs = len + L * t; bh = Math.atan2(dx, dz); } len += L; }
  }
  const dir = Math.cos(bh - s.heading) >= 0 ? 1 : -1;
  if (!br || bd > 6 || Math.abs(Math.cos(bh - s.heading)) < 0.7) return { at(d, o) { world(s, d, 3.85, o); return Math.abs(d) < 25; } }; // no mapped pavement here: straight on
  const ring = br, p = ring.pts;
  return { at(d, o) {
    let t = bs + d * dir, ok = true; if (ring.closed) t = ((t % ring.len) + ring.len) % ring.len; else if (t < 0 || t > ring.len) { ok = false; t = Math.min(ring.len, Math.max(0, t)); }
    for (let i = 0; i + 3 < p.length; i += 2) { const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (t <= L || i + 5 >= p.length) { const k = L ? Math.min(1, t / L) : 0; o.x = p[i] + (p[i + 2] - p[i]) * k; o.z = p[i + 1] + (p[i + 3] - p[i + 1]) * k; break; } t -= L; } return ok;
  } };
}

const out = { x: 0, z: 0, nx: 0, nz: 0, hit: null as never }, pt = { x: 0, z: 0 };
const PI2 = Math.PI / 2;
// [u, l, heading off "facing the road", sits]
const UNDER: [number, number, number, boolean][] = [[-2.35, 5.25, 0, true], [-0.2, 3.95, -0.4, false], [-3.35, 5.25, 0, true], [2.15, 4.7, Math.PI, false], [3.55, 3.75, -0.7, false], [-1.4, 5.25, 0, true], [1.05, 4.4, -0.2, false], [-2.2, 4.05, -0.55, false], [2.75, 4.05, 0.5, false], [4.2, 4.5, -1.1, false], [0.35, 4.75, 0.25, false], [-3.35, 3.9, -0.3, false]];
const OPEN: [number, number][] = [[5.65, 3.55], [7.1, 3.75], [-5.5, 3.5], [5.5, 4.75], [6.6, 5.1], [-6.2, 5.4], [8.2, 3.2], [-7.7, 3.7]];
const BARE: [number, number][] = [[4.9, 3.5], [1.8, 3.7], [5.7, 4.5], [3.2, 4.4], [-0.6, 3.6], [7.2, 3.6], [-2.4, 4.1], [2.4, 5.1], [0.5, 4.7], [-1.4, 5], [6.6, 5.2], [-4.2, 3.6], [4.3, 5.4], [-3.4, 5.2], [8.3, 4.4], [-5.2, 4.7]];

export function hasShelter(w: World, s: BusStop): boolean { let n = 0; for (const u of [-3.6, -1.2, 1.2, 3.6]) { world(s, u, 4.73, pt); if (w.pushOut(pt.x, pt.z, 0.3, 0.05, out as never) && (out.hit as string) === 'prop') n++; } return n >= 3; }
/** Where n people hang around: bench and roof first, a third in the open unless it rains. Never inside a wall, a tree or each other. */
export function places(w: World, s: BusStop, shelter: boolean, n: number, seed: number, rain: boolean): Place[] {
  const q = rng(seed), res: Place[] = [], H = s.heading - PI2, add = (u: number, l: number, turn: number, sit: boolean, dry: boolean) => {
    if (!sit) { u += (q() - 0.5) * 0.35; l += (q() - 0.5) * 0.3; world(s, u, l, pt); if (!dry && w.pushOut(pt.x, pt.z, 0.3, 0.5, out as never)) { if ((out.hit as string) === 'building' || Math.hypot(out.x - pt.x, out.z - pt.z) > 0.5) return; } for (const r of res) if (Math.hypot(r.u - u, r.l - l) < 0.62) return; }
    res.push({ u, l, hd: H + turn + (sit ? 0 : (q() - 0.5) * 0.7), sit, dry, y: dry ? 0.03 : 0 });
  };
  const wet = rain ? 0.12 : 0.34; let a = Math.floor(q() * 3), b = 0; // start at different spots, so not every stop looks the same
  for (let k = 0; k < 60 && res.length < n; k++) {
    if (!shelter) { if (b >= BARE.length) break; const [u, l] = BARE[(b++ * 5 + a) % BARE.length]; add(u, l, -0.5 * q(), false, false); }
    else if ((q() < wet && b < OPEN.length) || a >= UNDER.length + 3) { if (b >= OPEN.length) break; const [u, l] = OPEN[b++]; add(u, l, u > 0 ? 0.6 - q() * 1.6 : -0.6 * q(), false, false); }
    else { const [u, l, t, sit] = UNDER[a++ % UNDER.length]; if (!res.some((r) => Math.hypot(r.u - u, r.l - l) < 0.5)) add(u, l, t, sit, true); }
  }
  return res;
}
/** Everyone's place in the queue: one at the kerb, one behind, then two files along the shelter. rank counts within a file. */
export function slot(doorU: number, k: number, rank: number, col: 0 | 1, o: { u: number; l: number }) { const g = gate(doorU); if (k === 0) { o.u = g; o.l = KERB; } else if (k === 1) { o.u = g - 0.08; o.l = 3.12; } else { o.u = g - 0.55 - rank * 0.62 - col * 0.28; o.l = 3.3 + col * 0.66; } return o; }

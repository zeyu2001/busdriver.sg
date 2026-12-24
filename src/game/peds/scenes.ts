// Places where people do something together: queue and eat at hawker centres, photograph landmarks, chat under an awning, dance in the park, come out of the station.
import type { PedAnim, PedKind, Place } from '../../core/types';
import { rng } from '../../core/shared';
import type { SoftProp } from '../../world/stream';
import type { At } from './pave';
import { laneAt, LANES } from './pave';
import type { Ped, Spot, Street } from './ped';
import { busy, pickFrom, quarterOf, type Quarter } from './who';

interface Line { spots: Spot[]; t: number }
interface Scene { key: string; x: number; z: number; spots: Spot[]; lines: Line[]; t: number; share(hour: number, q: Quarter): number; tables: { p: SoftProp; spots: Spot[] }[] }
interface Exit { x: number; z: number; out: number[]; in: number[]; t: number }
const FOLK: Record<Quarter, Partial<Record<PedKind, number>>> = {
  mall: { student_f: 3, student_m: 3, office_f: 2, tourist: 3, auntie: 1 }, cbd: { office_m: 4, office_f: 4, rider: 1, uncle: 1 }, india: { anneh: 5, akka: 3, worker: 2, uncle: 1 }, china: { uncle: 5, auntie: 3 }, malay: { pakcik: 3, makcik: 3, tourist: 1 },
  heart: { uncle: 5, auntie: 2, pakcik: 2, anneh: 1 }, quay: { office_m: 3, office_f: 3, tourist: 3 }, bay: { tourist: 4, student_f: 1, student_m: 1 }, park: { uncle: 3, auntie: 3, pakcik: 1 }, edu: { student_m: 4, student_f: 4 },
};
const EATERS: Partial<Record<PedKind, number>> = { uncle: 6, auntie: 5, office_m: 4, office_f: 4, pakcik: 3, makcik: 3, anneh: 3, akka: 2, student_m: 3, student_f: 3, tourist: 2, nsf: 2, worker: 2 };
const STOOLS = [0.5, 1.95, 3.6, 5.2]; // where the kopi table model has them, 0.68 m out
const meal = (h: number) => (h >= 7 && h < 9.5 ? 0.65 : h >= 11.5 && h < 14 ? 1 : h >= 17.5 && h < 21.5 ? 0.95 : h >= 9.5 && h < 23 ? 0.45 : 0.08);
const hash = (i: number) => { let x = Math.imul(i + 11, 0x9e3779b1); x ^= x >>> 15; x = Math.imul(x, 0x85ebca6b); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };

export function createScenes(S: Street) {
  const { g, pave } = S, W = g.world, live = new Map<string, Scene>(), exits = new Map<string, Exit>(), duds = new Set<string>() /* places that turned out to have no room */, out = { x: 0, z: 0, nx: 0, nz: 0, hit: null as string | null }, A: At = { x: 0, z: 0, tx: 0, tz: 0, nx: 0, nz: 0, k: 0 }; let scan = 0, beat = 0;
  const NEAR = 128, open = (x: number, z: number, r = 0.28) => { const f = W.surface(x, z, 0.15); return f !== 'road' && f !== 'water' && !W.pushOut(x, z, 0.15, r, out as never); };
  const spot = (x: number, z: number, h: number, anim: PedAnim, kinds: Spot['kinds'], more: Partial<Spot> = {}): Spot => ({ x, y: W.groundY(x, z, 0.15), z, h, anim, kinds, ped: null, ...more });
  const scene = (key: string, x: number, z: number, spots: Spot[], share: Scene['share'], more: Partial<Scene> = {}): Scene => ({ key, x, z, spots, lines: [], t: 0, share, tables: [], ...more });

  function hawker(p: Place): Scene | null {
    const fx = Math.sin(p.heading), fz = Math.cos(p.heading), lx = fz, lz = -fx, at = (l: number, f: number): [number, number] => [p.x + lx * l + fx * f, p.z + lz * l + fz * f], s = scene(p.id, p.x, p.z, [], meal), low = g.quality.tier === 'low', r = rng(Math.round(p.x));
    // three stalls side by side; the middle queue runs out between the tables, the outer ones turn sideways along the counters
    for (const k of [0, -1, 1]) {
      const [cx, cz] = at(3 * k, -0.4); if (!W.pushOut(cx, cz, 0.15, 0.1, out as never) || (low && k > 0)) continue; const spots: Spot[] = [];
      for (let i = 0; i < (low ? 3 : k ? 4 : 5); i++) { const [x, z] = k ? at(k * (3 + (i ? 0.25 + i * 0.72 : 0)), 1.35 + (i ? 0.12 : 0)) : at((r() - 0.5) * 0.2, 1.35 + i * 0.74); if (!open(x, z, 0.2)) break; spots.push(spot(x, z, i === 0 || !k ? p.heading + Math.PI : p.heading - (k * Math.PI) / 2, 'queue', EATERS, { other: 'phone' })); }
      if (spots.length) { s.lines.push({ spots, t: 6 + r() * 8 }); s.spots.push(...spots); }
    }
    g.stream.soft(p.x, p.z, 11, (t) => {
      if (t.kind !== 'kopi_table' || (low && s.tables.length > 2)) return; const h = r() * 6.28, mine: Spot[] = []; t.ref.set(t.x, 0.15, t.z, h); // nobody tells how a table is turned, so turn it to where the stools are known
      for (const a of STOOLS) { const x = t.x + Math.sin(a + h) * 0.68, z = t.z + Math.cos(a + h) * 0.68; mine.push(spot(x, z, a + h + Math.PI, 'sit', EATERS, { seat: true, y: 0.15 })); } s.tables.push({ p: t, spots: mine }); s.spots.push(...mine);
    });
    for (let i = 0; i < (low ? 1 : 3); i++) { const [x, z] = at(5.2 + i * 1.1, 2.2 + (i % 2) * 0.5); if (open(x, z)) s.spots.push(spot(x, z, p.heading + Math.PI + 0.5 - i * 0.4, 'idle', { rider: 1 }, { other: 'phone' })); }
    return s.spots.length ? s : null;
  }
  /** The tables the town put up around the drinks stall. */
  const diners = (key: string, l: { x: number; z: number; h: number }[]): Scene => scene(key, l[0].x, l[0].z, l.flatMap((t) => STOOLS.map((a) => spot(t.x + Math.sin(a + t.h) * 0.68, t.z + Math.cos(a + t.h) * 0.68, a + t.h + Math.PI, 'sit', EATERS, { seat: true, y: 0.15 }))), meal);
  /** Tourists with a phone up, and somebody posing in front of the sight. */
  function photo(p: Place, node: number): Scene | null {
    const r = pave.nodeRing[node], s = pave.nodeS[node], m = pave.lanes(r, s); if (!m || pave.mouth(r, s)) return null; let j = LANES - 1; while (j > 5 || !(m & (1 << j))) if (--j < 0) return null;
    const o = pave.at(r, s, 0, A), x = o.x + o.nx * laneAt(j), z = o.z + o.nz * laneAt(j), h = Math.atan2(p.x - x, p.z - z), px = x + Math.sin(h) * 2.4, pz = z + Math.cos(h) * 2.4, spots = [spot(x, z, h, 'phone', { tourist: 1 }, { other: 'idle' })];
    if (open(px, pz)) spots.push(spot(px, pz, h + Math.PI, 'wave', { tourist: 5, student_f: 1 }, { other: 'idle' })); return scene('photo' + node, x, z, spots, (hr) => (hr > 8 && hr < 22.5 ? 1 : 0));
  }
  /** Two or three people talking, out of the way. */
  function chat(node: number, q: Quarter): Scene | null {
    const r = pave.nodeRing[node], s = pave.nodeS[node], m = pave.lanes(r, s) & pave.lanes(r, s + 1.5) & pave.lanes(r, s - 1.5); let j = LANES - 1; while (j >= 5 && !(m & (1 << j))) j--; if (j < 5 || pave.mouth(r, s)) return null;
    const o = pave.at(r, s, 0, A), l = laneAt(j) - 0.35, x = o.x + o.nx * l, z = o.z + o.nz * l, n = 2 + Math.floor(hash(node * 3) * 2), turn = hash(node * 7) * 6.28, spots: Spot[] = [];
    for (let i = 0; i < n; i++) { const a = turn + (i * 6.283) / n, sx = x + Math.sin(a) * 0.52, sz = z + Math.cos(a) * 0.52; if (!open(sx, sz)) return null; spots.push(spot(sx, sz, a + Math.PI, 'idle', FOLK[q], { other: i ? 'phone' : 'wave' })); } return scene('chat' + node, x, z, spots, (hr, qq) => (busy(qq, hr) > 0.3 ? 1 : 0));
  }
  function dance(i: number): Scene | null {
    const p = W.spots[i], spots: Spot[] = [], c = Math.cos(p.h), s = Math.sin(p.h), who = { auntie: 6, makcik: 2, akka: 2, uncle: 1 };
    for (let a = 0; a < 2; a++) for (let b = 0; b < 4; b++) { const l = (b - 1.5) * 1.5, f = -a * 1.6, x = p.x + c * l + s * f, z = p.z - s * l + c * f; if (open(x, z, 0.4)) spots.push(spot(x, z, p.h, 'dance', who)); }
    const x = p.x + s * 2.4, z = p.z + c * 2.4; if (spots.length < 5 || !open(x, z)) return null; spots.unshift(spot(x, z, p.h + Math.PI, 'dance', { auntie: 1 })); return scene('dance' + i, p.x, p.z, spots, (hr) => ((hr > 6.4 && hr < 9) || (hr > 18.4 && hr < 21) ? 1 : 0));
  }
  function station(p: Place): Exit | null {
    if (!p.heading || !g.stream.ready(p.x, p.z, 12)) return null; const c = Math.cos(p.heading), s = Math.sin(p.heading), at = (l: number, y: number, f: number) => [p.x + c * l + s * f, 0.15 + y, p.z - s * l + c * f];
    const path = (l: number) => [...at(l, -1.6, -2.6), ...at(l, 0.47, 1.4), ...at(l, 0.46, 4), ...at(l, 0, 5.5)], o = path(1.45), n = pave.nearest(o[9], o[11], 14); if (!n) return null; pave.at(n.ring, n.s, 0, A); if (!W.clear(o[9], o[11], A.x, A.z)) return null;
    const i = path(-1.45), back: number[] = []; for (let k = 9; k >= 0; k -= 3) back.push(i[k], i[k + 1], i[k + 2]); return { x: o[9], z: o[11], out: o, in: back, t: S.rnd() * 5 };
  }

  function look() {
    const px = g.px, pz = g.pz, hour = g.env.hour, q = quarterOf(W.district(px, pz));
    for (const [k, s] of live) if (Math.hypot(s.x - px, s.z - pz) > NEAR + 40) { for (const t of s.spots) if (t.ped) { t.ped.spot = null; t.ped = null; } live.delete(k); } for (const [k, e] of exits) if (Math.hypot(e.x - px, e.z - pz) > NEAR + 40) exits.delete(k);
    if (duds.size > 500) duds.clear(); const add = (key: string, make: () => Scene | null) => { if (live.has(key) || duds.has(key)) return false; const s = make(); if (s) live.set(key, s); else duds.add(key); return !!s; }, food = g.quality.tier === 'low' ? 1 : 2; let views = 0;
    for (const p of W.places) {
      const d = Math.hypot(p.x - px, p.z - pz); if (d > NEAR + 60) continue;
      if ((p.kind === 'hawker' || p.kind === 'kopitiam') && d < NEAR && g.stream.ready(p.x, p.z, 12)) { add(p.id, () => hawker(p)); const more = (g.foot as { town?: { taken(id: string): { x: number; z: number; h: number }[] } }).town?.taken(p.id); if (more?.length) add(p.id + ':t', () => diners(p.id + ':t', more)); } else if (p.kind === 'mrt' && d < NEAR && !exits.has(p.id)) { const e = station(p); if (e) exits.set(p.id, e); }
      else if (p.kind === 'landmark' && views < 2 * food) pave.nodes(p.x, p.z, 105, (i) => { if (views < 2 * food && hash(i * 5) < 0.12 && !live.has('photo' + i) && Math.hypot(pave.nodeX[i] - px, pave.nodeZ[i] - pz) < NEAR && !pave.thin(pave.nodeRing[i])) { if (add('photo' + i, () => photo(p, i))) views++; } else if (live.has('photo' + i)) views++; });
    }
    const often = q === 'heart' || q === 'china' || q === 'india' ? 0.05 : 0.025; let chats = 0; for (const k of live.keys()) if (k.startsWith('chat')) chats++;
    pave.nodes(px, pz, 110, (i) => { if (chats < 5 * food && hash(i) < often && !live.has('chat' + i) && !pave.thin(pave.nodeRing[i]) && add('chat' + i, () => chat(i, q))) chats++; });
    if ((hour > 6.4 && hour < 9) || (hour > 18.4 && hour < 21)) for (let i = 0; i < W.spots.length; i++) { const p = W.spots[i]; if (p.kind === 1 && hash(i * 9) < 0.12 && Math.abs(p.x - px) < NEAR && Math.abs(p.z - pz) < NEAR) add('dance' + i, () => dance(i)); }
  }

  const leave = (t: Spot) => { const p = t.ped; if (!p) return null; t.ped = null; p.spot = null; return p; };
  function run(s: Scene, dt: number, q: Quarter) {
    const hour = g.env.hour, wet = g.env.rain > 0.1 && !s.tables.length ? 0 : 1, share = s.share(hour, q) * wet, r = S.rnd; let have = 0; for (const t of s.spots) if (t.ped) have++;
    for (const t of s.tables) if (t.p.down) { for (const x of t.spots) { const p = leave(x); if (p && p.mode === 'stay') S.stroll(p); } s.spots = s.spots.filter((x) => !t.spots.includes(x)); t.spots = []; }
    // somebody is served: eats at a free stool or walks off with it, the rest move up
    for (const l of s.lines) if ((l.t -= dt) <= 0) {
      l.t = 7 + r() * 9; const first = l.spots[0]; if (first.ped && first.ped.mode === 'stay') { const p = leave(first)!, seat = s.spots.find((t) => t.seat && !t.ped && r() < 0.4); if (seat && share > 0.3) { seat.ped = p; p.spot = seat; S.go(p, seat.x, seat.z, 0.95, sit); } else S.stroll(p); }
      for (let i = 1; i < l.spots.length; i++) { const a = l.spots[i], b = l.spots[i - 1]; if (a.ped && !b.ped && a.ped.mode === 'stay') { const p = leave(a)!; b.ped = p; p.spot = b; S.go(p, b.x, b.z, 0.75, sit); } }
      const last = l.spots.find((t) => !t.ped), p = last && r() < share ? S.passer(s.x, s.z, 14) : null; if (p && last) { last.ped = p; p.spot = last; S.go(p, last.x, last.z, p.v, sit); }
    }
    if ((s.t -= dt) > 0) return; s.t = S.filling ? 0 : 0.6 + r() * 0.8; const want = Math.round(s.spots.length * share * (s.lines.length ? 0.72 : 1));
    if (have < want && S.peds.length < S.limit) for (let k = S.filling ? 30 : 3; k > 0 && have < want; k--) {
      const t = s.spots[Math.floor(r() * s.spots.length)]; if (t.ped || (!S.filling && !S.hidden(t.x, t.z))) continue; const line = s.lines.find((l) => l.spots.includes(t)), to = line ? line.spots.find((x) => !x.ped)! : t, p = S.make(pickFrom(to.kinds, r()), to.x, to.y, to.z, to.h); if (!p) break; to.ped = p; S.settle(p, to); have++;
    } else if (have > want + 1 || share === 0) { const t = s.spots.find((x) => x.ped && x.ped.mode === 'stay' && !s.lines.some((l) => l.spots.includes(x))); if (t && r() < 0.5) S.stroll(leave(t)!); }
    else if (have && r() < 0.03) { const t = s.spots[Math.floor(r() * s.spots.length)]; if (t.seat && t.ped?.mode === 'stay') S.stroll(leave(t)!); }
  }
  const sit = (p: Ped) => { if (p.spot) S.settle(p, p.spot); else S.stroll(p); };
  const surface = (p: Ped) => { S.stroll(p); }, vanish = (p: Ped) => S.drop(p);
  function flow(e: Exit, dt: number, q: Quarter) {
    if ((e.t -= dt) > 0) return; const b = busy(q, g.env.hour); e.t = (2.5 + S.rnd() * 6) / Math.max(0.12, b); if (S.peds.length < S.limit) { const k = S.rnd() < 0.2 ? 'nsf' : pickFrom(FOLK[q], S.rnd()), p = S.make(k, e.out[0], e.out[1], e.out[2], 0); if (p) { p.mode = 'stairs'; p.path = e.out; p.leg = 1; p.then = surface; } }
    if (S.rnd() < 0.6) { const p = S.passer(e.x, e.z, 11); if (p) S.go(p, e.in[0], e.in[2], p.v, down(e)); }
  }
  const downs = new WeakMap<Exit, (p: Ped) => void>(), down = (e: Exit) => { let f = downs.get(e); if (!f) downs.set(e, (f = (p) => { p.mode = 'stairs'; p.path = e.in; p.leg = 1; p.then = vanish; })); return f; };

  return {
    update(dt: number) {
      if ((scan -= dt) <= 0) { scan = S.filling ? 0.25 : 1.1; look(); } if ((beat += dt) < 0.1) return; const d = beat; beat = 0; const q = quarterOf(W.district(g.px, g.pz)); for (const s of live.values()) run(s, d, q); for (const e of exits.values()) flow(e, d, q);
    },
    /** People spots nearby would hold, so strollers leave room for them. */
    wanted() { const q = quarterOf(W.district(g.px, g.pz)); let n = 0; for (const s of live.values()) n += s.spots.length * s.share(g.env.hour, q) * 0.8; return n; },
    get count() { return live.size; }, reset() { for (const s of live.values()) for (const t of s.spots) leave(t); live.clear(); exits.clear(); duds.clear(); scan = 0; },
  };
}

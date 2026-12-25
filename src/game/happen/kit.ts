// What every surprise needs: a good place ahead on the road, people who jump clear, and one list of everything put into the street so that all of it goes away again.
import type * as THREE from 'three';
import type { CarHandle, CarKind, PedAnim, PedKind, PersonHandle, RoadEdge, RouteDef, SpeakerKind } from '../../core/types';
import type { PropItem, PropKind, PropRef } from '../../world/props';
import { wrap } from '../../core/shared';
import { FLORA } from '../../world/flora';
import type { Car, Game } from '../api';
import type { Situation } from '../lines';
import { createTrack, type Track } from '../track';
import type { Fx } from './fx';
import type { Models } from './models';
import type { Sounds } from './sound';

export interface Pt { x: number; y: number; z: number; heading: number }
/** A place on the road, in the bus's own direction of travel. Lateral distances count from the middle of the kerb-side lane, + = towards the kerb. */
export interface Spot extends Pt { edge: RoadEdge; s: number; dir: 1 | -1; lanes: number; lw: number; kerb: number /* lane middle to kerb */; far: number /* lane middle to the other edge of the road */; dist: number /* metres ahead of the bus */ }
export interface Want { min?: number; max?: number; before?: number; after?: number; lanes?: number; stops?: number; maxW?: number; walk?: boolean; ok?(s: Spot): boolean }
export interface Tools { g: Game; road: Road; fx: Fx; models: Models; sound: Sounds; cast: Cast; /** Seconds the horn has been down, 0 = quiet. */ horn: number; /** True in the step the horn goes down. */ toot: boolean; /** In the step the horn is let go: how long it was, otherwise 0. */ honk: number; /** Seconds the bus has stood in traffic, away from its stop. */ stood: number; /** Asked for by force(): do not be picky. */ forced: boolean; /** The bus has waited long enough behind this one: finish up, clear the lane. */ hurry: boolean; tell: typeof tell; riders: typeof riders }
/** One running surprise. step returns true when its story is over; what it left in the street then stays until the player is gone, and rest keeps it alive. */
export interface Show { /** What one toot is worth, in seconds of waiting; three if not given. */ horn?: number; step(dt: number): boolean; rest?(dt: number): void; end?(): void }

/** weight: 0 = not here, not now; 1 = normal. start gives null when no good place is ahead. */
export interface Act { id: string; /** Needs a view that few places have: once in some shifts, wherever that view opens. */ scenic?: boolean; weight(t: Tools): number; start(t: Tools): Show | null }

const PEDVOICE: Partial<Record<PedKind, SpeakerKind>> = { kid: 'ahboy', worker: 'anneh', captain: 'uncle' };
export const voiceOf = (k: PedKind): SpeakerKind => PEDVOICE[k] ?? (k as SpeakerKind);
/** Something big on the pavement: whoever walks there steps back instead of standing in the middle of it. */
export const room = (g: Game, x: number, z: number, r: number, dt: number) => { if (Math.random() < dt * 9 && Math.abs(x - g.px) + Math.abs(z - g.pz) < 110) g.peds.scare(x, z, r); };
/** A written line without a clip. at = who says it, in the street; without it a passenger, or the radio for Auntie Mei. */
const heard = new Map<string, number>(); let hearing = 0;
/** Of several wordings the one that was used longest ago, or never. */
export const least = (lines: string[]): string => { const l = lines.map((t) => ({ t, k: heard.has(t) ? heard.get(t)! : -Math.random() })).sort((a, b) => a.k - b.k)[0].t; heard.set(l, ++hearing); return l; };
export function tell(g: Game, who: SpeakerKind, say: string | string[], at?: { x: number; y: number; z: number } | null) { const line = typeof say === 'string' ? say : least(say); g.events.emit('say', { who, line, x: at?.x, y: at?.y, z: at?.z, from: who === 'boss' ? 'radio' : at ? 'world' : 'bus' }); }
/** A remark on what is going on outside: from a passenger, or from somebody in the street when the bus is empty, or else from Auntie Mei. */
export function aside(g: Game, who: SpeakerKind, say: string[], h?: PersonHandle | null) { if (g.pax.aboard > 0 && g.view !== 'walk') tell(g, who, say); else if (h) tell(g, voiceOf(h.kind), say, h); else tell(g, 'boss', say); }
/** A recorded line from the passengers, or from somebody in the street when the bus is empty. */
export function riders(g: Game, sit: Situation, p?: PersonHandle | null, who?: SpeakerKind) { if (p) g.say(sit, voiceOf(p.kind), p); else if (g.pax.aboard > 0 && g.view !== 'walk') g.say(sit, who); }

export class Road {
  /** Where the latest surprise takes place. */ readonly found = { x: 0, z: 0 };
  track: Track | null = null; private along = 0; private q: Pt = { x: 0, y: 0, z: 0, heading: 0 }; private q2: Pt = { x: 0, y: 0, z: 0, heading: 0 }; private loc = { x: 0, z: 0 };
  /** ERP gantries and traffic lights, noted as the streamer brings their chunks. */
  readonly erp = new Map<string, PropItem[]>(); readonly lamps = new Map<string, (PropItem & { arm: boolean })[]>(); private decks = new Map<string, PropItem[]>(); private trees = new Map<string, { a: Float32Array; h: number; r: number }>();
  constructor(private g: Game) {
    const P = g.stream.props, set = P.setChunk.bind(P), drop = P.dropChunk.bind(P);
    P.setChunk = (key, kind, items) => { if (kind === 'erp') this.erp.set(key, items); else if (kind === 'signal' || kind === 'signal_arm') this.lamps.set(key + kind, items.map((i) => ({ ...i, arm: kind === 'signal_arm' }))); else if (kind === 'bridge_span') this.decks.set(key, items); return set(key, kind, items); };
    P.dropChunk = (key) => { this.erp.delete(key); this.decks.delete(key); this.lamps.delete(key + 'signal'); this.lamps.delete(key + 'signal_arm'); drop(key); };
    const F = g.stream.flora, plant = F.setChunk.bind(F), fell = F.dropChunk.bind(F); F.setChunk = (key, kind, a) => { const f = FLORA[kind]; if (f.height > 6) this.trees.set(key, { a, h: f.height, r: f.crown * 0.42 }); plant(key, kind, a); }; F.dropChunk = (key) => { this.trees.delete(key); fell(key); };
  }
  /** Can a point in the sky (b) be seen from a? Trees and foot bridges first, that is quick; then the houses along the first 300 metres. */
  sees(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const l = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / l, dz = (bz - az) / l, up = (by - ay) / l;
    for (const c of this.trees.values()) for (let i = 0, A = c.a; i < A.length; i += 5) { const x = A[i] - ax, z = A[i + 2] - az, s = x * dx + z * dz, k = A[i + 3]; if (s < 1 || s > 340 || s > l || Math.abs(x * dz - z * dx) > c.r * k) continue; const y = ay + up * s - A[i + 1]; if (y > c.h * k * 0.32 && y < c.h * k) return false; }
    for (const D of this.decks.values()) for (const p of D) { const n = Math.ceil((p.sz ?? 4) / 4); for (let i = 0; i <= n; i++) { const o = (i / n - 0.5) * (p.sz ?? 4), x = p.x + Math.sin(p.h) * o - ax, z = p.z + Math.cos(p.h) * o - az, s = x * dx + z * dz; if (s > 1 && s < l && Math.abs(x * dz - z * dx) < 2.4 && Math.abs(ay + up * s - 6.6) < 2) return false; } }
    for (let s = 6; s < Math.min(l, 300); s += 1.5) if (this.g.world.pushOut(ax + dx * s, az + dz * s, ay + up * s, 0.8, OUT) && (OUT.hit as unknown) === 'building') return false; return true;
  }
  route(r: RouteDef | null) { this.track = r ? createTrack(this.g.world, r) : null; this.along = this.track ? this.track.project(this.g.bus.x, this.g.bus.z).along : 0; }
  /** Metres along the route, or -1 when the bus is not on it. */
  here(): number {
    const T = this.track, b = this.g.bus; if (!T) return -1; let p = T.project(b.x, b.z, this.along); if (Math.abs(p.off) > 25) p = T.project(b.x, b.z); if (Math.abs(p.off) > 12) return -1; this.along = p.along; T.at(p.along, this.q); return Math.abs(wrap(this.q.heading - b.heading)) < 1.2 ? p.along : -1;
  }
  /** Metres from the front bumper to a point, along the bus. Negative = the front has passed it. */
  ahead(x: number, z: number): number { const b = this.g.bus; return b.toLocal(x, z, this.loc).z - b.spec.wheelbase / 2 - b.spec.frontOverhang; }
  /** The same for a place on a road with heading h. While the bus still points somewhere else the place is round a corner: then it is the plain distance, so that nothing counts as passed before it was reached. */
  to(x: number, z: number, h: number): number { const b = this.g.bus, dx = x - b.x, dz = z - b.z, k = Math.cos(h - b.heading); return k < 0.5 ? Math.hypot(dx, dz) : dx * Math.sin(h) + dz * Math.cos(h) - (b.spec.wheelbase / 2 + b.spec.frontOverhang) * k; }
  /** Metres between a point and the side of the bus, 0 = touching or inside. */
  gap(x: number, z: number): number { const b = this.g.bus, S = b.spec, l = b.toLocal(x, z, this.loc); return Math.hypot(Math.max(0, Math.abs(l.x) - S.width / 2), Math.max(0, l.z - S.wheelbase / 2 - S.frontOverhang, -S.wheelbase / 2 - S.rearOverhang - l.z)); }
  /** Is the bus about to drive over something of radius r here? Passing beside it does not count, and neither does a bus that is braking and will stop in time. */
  threat(x: number, z: number, r: number): boolean { const b = this.g.bus, S = b.spec, v = b.speed, l = b.toLocal(x, z, this.loc), a = v > 0 ? l.z - S.wheelbase / 2 - S.frontOverhang : -S.wheelbase / 2 - S.rearOverhang - l.z, w = Math.abs(v), dec = -b.acc * Math.sign(v); if (w < 1.2 || Math.abs(l.x) > S.width / 2 + r || a > r + 0.4 + w * 0.42 || a < -S.length) return false; return a < r + 0.15 + w * 0.16 || dec < 0.8 || (w * w) / (2 * dec) > a - r - 0.1; }
  /** Is a moving car about to drive over this point? */
  car(x: number, z: number, reach: number): boolean { for (const c of this.g.traffic.cars) { if (Math.abs(c.speed) < 0.8 || Math.abs(c.h.y - this.g.bus.y) > 3) continue; const dx = x - c.x, dz = z - c.z, s = Math.sin(c.heading), k = Math.cos(c.heading), a = dx * s + dz * k; if (Math.abs(dx * k - dz * s) < c.h.width / 2 + 0.35 && a > -c.h.length / 2 && a < c.h.length / 2 + reach) return true; } return false; }
  /** Which side of the bus a point is on, metres to the left. */
  side(x: number, z: number): number { return this.g.bus.toLocal(x, z, this.loc).x; }
  pt(s: Spot, along: number, left: number, o: Pt): Pt { this.g.world.lanePoint(s.edge, s.s + s.dir * along, 0, s.dir, o); o.x += Math.cos(o.heading) * left; o.z -= Math.sin(o.heading) * left; return o; }
  /** Height of the ground beside or on the road at this spot. */
  y(s: Pt, x: number, z: number): number { const y = this.g.world.groundY(x, z, s.y + 0.3); return y < -0.5 ? s.y : y; }

  private spot(edge: RoadEdge, s: number, dir: 1 | -1, dist: number, w: Want): Spot | null {
    const W = this.g.world, before = w.before ?? 12, after = w.after ?? 12, lanes = dir === 1 ? edge.lanesF : edge.lanesB; if (lanes < (w.lanes ?? 1) || edge.cls === 0 || edge.cls === 6 || edge.cls === 7 || edge.bridge || edge.width > (w.maxW ?? 99)) return null;
    const [near, end] = dir === 1 ? [edge.ma, edge.len - Math.max(edge.mb, edge.sb)] : [edge.len - edge.mb, Math.max(edge.ma, edge.sa)], room = (end - s) * dir, back = (s - near) * dir; if (back < before || room < after + 3) return null;
    const o = { edge, s, dir, dist, lanes, x: 0, y: 0, z: 0, heading: 0 } as Spot; W.lanePoint(edge, s, 0, dir, o); if (Math.abs(o.y) > 0.3) return null; o.lw = (edge.width - 0.7) / (edge.lanesF + edge.lanesB); o.kerb = o.lw / 2 + 0.35; o.far = edge.width - o.kerb;
    for (const d of [-before, after]) { this.pt(o, d, 0, this.q2); if (Math.abs(wrap(this.q2.heading - o.heading)) > 0.3) return null; }
    const free = w.stops ?? 26; for (const st of W.stops) { const dx = st.bx - o.x, dz = st.bz - o.z; if (Math.abs(dx) > 90 || Math.abs(dz) > 90) continue; const a = dx * Math.sin(o.heading) + dz * Math.cos(o.heading); if (Math.abs(dx * Math.cos(o.heading) - dz * Math.sin(o.heading)) < 9 && a > -before - free && a < after + free) return null; }
    if (w.walk) { this.pt(o, 0, o.kerb + 1.6, this.q2); if (W.surface(this.q2.x, this.q2.z, o.y) === 'road' || W.surface(this.q2.x, this.q2.z, o.y) === 'water' || W.pushOut(this.q2.x, this.q2.z, o.y, 0.4, OUT)) return null; }
    if (w.ok && !w.ok(o)) return null; this.found.x = o.x; this.found.z = o.z; return o;
  }
  /** A straight, open stretch ahead of the bus, away from junctions and bus stops. On a shift it lies on the route, otherwise on the road the bus is heading down. */
  find(w: Want): Spot | null {
    const g = this.g, min = w.min ?? 75, max = w.max ?? 120, T = this.track, W = g.world, s0 = this.here(), nose = g.bus.spec.wheelbase / 2 + g.bus.spec.frontOverhang;
    // not behind the next traffic light, unless the bus is nearly there: a red light in between spoils every joke
    if (T && s0 >= 0) { let far = max; for (const l of T.lights) { const d = l.s - s0 - nose; if (d > 35 && d < max) far = Math.min(far, d - 8); } for (let d = min; d <= far; d += 7) { const s = s0 + nose + d; if (s > T.length - 30) return null; T.at(s, this.q); const e = W.nearestEdge(this.q.x, this.q.z, 14, this.q.heading); if (!e) continue; const dir = Math.cos(e.heading - this.q.heading) > 0 ? 1 : -1, r = this.spot(e.edge, e.s, dir, d, w); if (r) return r; } return null; }
    const b = g.bus, n = W.nearestEdge(b.x, b.z, 14, b.heading, b.y); if (!n) return null; let edge = n.edge, dir: 1 | -1 = Math.cos(n.heading - b.heading) > 0 ? 1 : -1, s = n.s, gone = 0; if (dir === -1 && !edge.lanesB) return null;
    for (let hop = 0; hop < 7; hop++) {
      const left = dir === 1 ? edge.len - s : s; for (let d = Math.max(0, min + nose - gone); d < left && gone + d <= max + nose; d += 7) { const r = this.spot(edge, s + dir * d, dir, gone + d - nose, w); if (r) return r; }
      gone += left; if (gone > max + nose) return null; const node = dir === 1 ? edge.b : edge.a; W.lanePoint(edge, dir === 1 ? edge.len : 0, 0, dir, this.q); let best = 0.8, next: RoadEdge | null = null, nd: 1 | -1 = 1;
      for (const id of W.nodes[node].edges) { const e = W.edges[id]; if (e === edge) continue; for (const k of [1, -1] as const) { if ((k === 1 ? e.a : e.b) !== node || (k === -1 && !e.lanesB)) continue; W.lanePoint(e, k === 1 ? Math.min(6, e.len) : Math.max(0, e.len - 6), 0, k, this.q2); const t = Math.abs(wrap(this.q2.heading - this.q.heading)) + e.cls * 0.02; if (t < best) { best = t; next = e; nd = k; } } }
      if (!next) return null; edge = next; dir = nd; s = nd === 1 ? 0 : next.len;
    }
    return null;
  }
  /** Is there open water within r metres? Looks at the coarse city map, so it works before the chunk is loaded. */
  water(x: number, z: number, r: number, what = 2): boolean { const c = this.g.world.cover, n = Math.ceil(r / c.step), i0 = Math.floor((x - c.x0) / c.step), j0 = Math.floor((z - c.z0) / c.step); for (let j = Math.max(0, j0 - n); j <= Math.min(c.h - 1, j0 + n); j += 2) for (let i = Math.max(0, i0 - n); i <= Math.min(c.w - 1, i0 + n); i += 2) if (c.data[j * c.w + i] === what) return true; return false; }
  /** The same for a park or other green. */
  park(x: number, z: number, r: number): boolean { return this.water(x, z, r, 1); }
}
const OUT = { x: 0, z: 0, nx: 0, nz: 0, hit: null as never };

/** Somebody in the street. goal = where they are walking to. */
interface Soul { h: PersonHandle; gx: number; gz: number; v: number; rest: PedAnim; face: number; fled: number /* seconds since they had to jump, -1 = calm */; sx: number; down: boolean; /** False: stands beside the traffic, nobody needs to stop for them. */ solid: boolean; /** True: sits on something that moves, or carries it. The surprise puts them where they belong, nobody else does. */ rides?: boolean }

let serial = 0; const NONE = new Float32Array(0);
/** Everything one surprise put into the world. */
export class Cast {
  readonly souls: Soul[] = []; readonly cars: Car[] = []; readonly bikes: CarHandle[] = []; private keys: string[] = []; private things: { o: THREE.Object3D; off?: () => void }[] = []; private loc = { x: 0, z: 0 }; private solids: string[] = []; private lump = { x: 0, y: 0, z: 0 } as PersonHandle;
  /** Small things on the road that cars must stop for (otters, cats): x, z pairs. */
  readonly block: number[] = []; /** How often somebody had to jump out of the way. */ scares = 0;
  /** Nobody stops for these any more. */ private free = false;
  constructor(private g: Game, private id: string) {}
  /** Is something of this in the way of the bus, or of the cars queueing in front of it? */
  blocks(): boolean {
    if (this.free) return false; const b = this.g.bus, nose = b.spec.wheelbase / 2 + b.spec.frontOverhang, stands = Math.abs(b.speed) < 0.3;
    const hit = (x: number, z: number) => { const l = b.toLocal(x, z, this.loc), a = l.z - nose, w = Math.abs(l.x); if (a < -2 || a > 90) return false; if (stands && a < 60 && w < 2.4 + a * 0.12) return true; if (w > 4 + a * 0.3) return false; for (const c of this.g.traffic.cars) if (Math.abs(c.speed) < 0.4 && !this.cars.includes(c) && (c.x - x) ** 2 + (c.z - z) ** 2 < 196) return true; return false; };
    for (const s of this.souls) if (s.solid && !s.rides && s.h.visible && s.h.y < 0.6 && hit(s.h.x, s.h.z)) return true; for (let i = 0; i < this.block.length; i += 2) if (hit(this.block[i], this.block[i + 1])) return true; for (const c of this.cars) if (Math.abs(c.speed) < 0.4 && hit(c.x, c.z)) return true; return false;
  }
  /** Waited more than enough: cars drive on, whoever is still on the road runs to the kerb, and the traffic no longer stops for them. */
  yield() {
    if (this.free) return; this.free = true; for (const c of this.cars) this.drive(c); const h = this.g.bus.heading, sx = Math.cos(h), sz = -Math.sin(h), W = this.g.world;
    for (const s of this.souls) { if (!s.h.visible || s.rides || s.h.y > 0.6 || W.surface(s.h.x, s.h.z, s.h.y) !== 'road') continue; for (let k = 1; k < 12; k++) if (W.surface(s.h.x + sx * k, s.h.z + sz * k, s.h.y) !== 'road') { this.go(s, s.h.x + sx * (k + 0.9), s.h.z + sz * (k + 0.9), 3.2, s.rest); break; } }
  }
  person(kind: PedKind, x: number, z: number, heading: number, anim: PedAnim = 'idle', seed = Math.floor(this.g.random() * 9999), y?: number): Soul | null {
    const h = this.g.crowd.spawn(kind, seed); if (!h) return null; h.x = x; h.z = z; h.heading = heading; h.anim = anim; h.y = y ?? this.g.world.groundY(x, z, 0.3); h.umbrella = this.g.env.rain > 0.15; const s: Soul = { h, gx: NaN, gz: NaN, v: 1.3, rest: anim, face: heading, fled: -1, sx: 1, down: false, solid: true }; this.souls.push(s); return s;
  }
  props(kind: PropKind, items: PropItem[]): PropRef[] { const key = `happen:${this.id}:${serial++}`; this.keys.push(key); return this.g.stream.props.setChunk(key, kind, items); }
  add<T extends THREE.Object3D>(o: T, off?: () => void): T { this.g.scene.add(o); this.things.push({ o, off }); return o; }
  car(kind: CarKind, x: number, z: number, heading: number): Car | null { const c = this.g.traffic.spawnAt(kind, x, z, heading); if (c) this.cars.push(c); return c; }
  bike(kind: CarKind, x: number, z: number, heading: number): CarHandle | null { const c = this.g.fleet.spawn(kind, Math.floor(this.g.random() * 9999)); if (c) { c.x = x; c.z = z; c.y = this.g.world.groundY(x, z, 0.3); c.heading = heading; this.bikes.push(c); } return c; }
  dismiss(c: CarHandle) { const i = this.bikes.indexOf(c); if (i >= 0) { this.bikes.splice(i, 1); this.g.fleet.free(c); } }
  go(s: Soul | null | undefined, x: number, z: number, v = 1.3, rest: PedAnim = 'idle', face = NaN) { if (!s) return; s.gx = x; s.gz = z; s.v = v; s.rest = rest; s.face = face; }
  do(s: Soul | null | undefined, anim: PedAnim, face = NaN) { if (!s) return; s.gx = s.gz = NaN; s.rest = anim; if (face === face) s.face = face; if (s.fled < 0) { s.h.anim = anim; s.h.speed = 0; } }
  there(s: Soul | null | undefined): boolean { return !s || s.gx !== s.gx; }

  /** Moves the people, lets them jump away from the bus, and holds the traffic back. */
  step(dt: number) {
    const g = this.g, b = g.bus, S = b.spec, v = b.speed, front = S.wheelbase / 2 + S.frontOverhang, rear = -S.wheelbase / 2 - S.rearOverhang, half = S.width / 2, sn = Math.sin(b.heading), cs = Math.cos(b.heading), W = g.world;
    for (const s of this.souls) {
      const h = s.h; if (!h.visible || s.rides || h.y > 0.6) continue; let moving = false; const l = b.toLocal(h.x, h.z, this.loc), way = Math.sign(v) || 1, reach = Math.abs(v) * 0.42 + 0.5;
      if (Math.abs(l.x) < half + 0.5 && l.z > rear - (way < 0 ? reach : 0) && l.z < front + (way > 0 ? reach : 0) && (Math.abs(v) > 0.7 || (Math.abs(l.x) < half && l.z < front && l.z > rear))) { // the bus is coming: out of the way, now
        const inside = Math.abs(l.x) < half && l.z < front + 0.1 && l.z > rear; if (s.fled < 0) { s.sx = l.x === 0 ? 1 : Math.sign(l.x); s.down = Math.abs(v) > 4 || (inside && Math.abs(v) > 2); this.scares++; if (Math.abs(v) > 2.4) { g.say('crash_person_near', voiceOf(h.kind), h); if (inside) { g.events.emit('bus:bump', { speed: Math.min(4, Math.abs(v)), what: 'person', x: h.x, z: h.z }); g.law.fine('knockperson'); } else g.law.add(0.35, 'People jumped for their lives'); } }
        s.fled = 0; const step = inside ? half + 0.55 - Math.abs(l.x) : Math.min(half + 0.95 - Math.abs(l.x), 5.5 * dt); h.x += cs * s.sx * step; h.z -= sn * s.sx * step; h.heading = Math.atan2(cs * s.sx, -sn * s.sx); h.anim = 'run'; h.speed = 5; moving = true;
      } else if (s.fled >= 0) { // sits down hard, gets up, scolds, carries on
        s.fled += dt; h.speed = 0; if (s.down && s.fled < 1.5) h.anim = 'fall'; else if (s.down && s.fled < 4.2) { h.anim = 'angry'; h.heading = Math.atan2(b.x - h.x, b.z - h.z); } else { s.fled = -1; h.anim = s.rest; }
      } else if (s.gx === s.gx) {
        const dx = s.gx - h.x, dz = s.gz - h.z, d = Math.hypot(dx, dz), st = s.v * dt; if (d <= st + 0.02) { h.x = s.gx; h.z = s.gz; s.gx = s.gz = NaN; h.anim = s.rest; h.speed = 0; } else { h.x += (dx / d) * st; h.z += (dz / d) * st; h.heading += wrap(Math.atan2(dx, dz) - h.heading) * Math.min(1, dt * 9); h.anim = s.v > 2.1 ? 'run' : 'walk'; h.speed = s.v; moving = true; }
      } else if (s.face === s.face) h.heading += wrap(s.face - h.heading) * Math.min(1, dt * 6);
      if (moving) { const y = W.groundY(h.x, h.z, h.y + 0.3); h.y = y < -0.5 ? h.y : y; }
    }
  }
  /** Who or what of this surprise is in the way inside this circle? */
  near(x: number, z: number, r: number): PersonHandle | null { if (this.free) return null; for (const s of this.souls) if (s.solid && !s.rides && s.h.visible && s.h.y < 0.6 && (s.h.x - x) ** 2 + (s.h.z - z) ** 2 < r * r) return s.h; const B = this.block; for (let i = 0; i < B.length; i += 2) if ((B[i] - x) ** 2 + (B[i + 1] - z) ** 2 < r * r) { this.lump.x = B[i]; this.lump.z = B[i + 1]; return this.lump; } return null; }
  /** Something round and solid that nobody can walk or drive through. */
  posts(xzr: number[]) { const key = `happen:${this.id}:${serial++}`, a = new Float32Array((xzr.length / 3) * 4); for (let i = 0; i < xzr.length / 3; i++) a.set([xzr[i * 3], xzr[i * 3 + 1], xzr[i * 3 + 2], 1], i * 4); this.solids.push(key); this.g.world.addPosts(key, a); }
  /** A car that stays where it is with hazard lights; the others go round it. */
  stop(c: Car) { const a = c as Car & { doing?: string; waitT?: number }; c.parked = true; c.speed = 0; if (a.doing) { a.doing = 'dazed'; a.waitT = 1e9; } }
  drive(c: Car) { const a = c as Car & { doing?: string; waitT?: number }; c.parked = false; if (a.doing === 'dazed') a.waitT = 0; }
  /** Is everything out of the player's sight, or far enough not to be missed? */
  get out(): boolean { const g = this.g, c = g.camera, m = c.matrixWorldInverse.elements; const seen = (x: number, z: number) => { const d = Math.hypot(x - g.px, z - g.pz); if (d > 95) return false; if (d < 22) return true; return m[2] * x + m[6] * 1 + m[10] * z + m[14] < 0; }; return !this.souls.some((s) => seen(s.h.x, s.h.z)) && !this.things.some((t) => t.o.visible && seen(t.o.position.x, t.o.position.z)) && !this.bikes.some((b) => seen(b.x, b.z)); }
  clear() {
    for (const s of this.souls) this.g.crowd.free(s.h); this.souls.length = 0; for (const k of this.keys) this.g.stream.props.dropChunk(k); this.keys.length = 0; for (const k of this.solids) this.g.world.addPosts(k, NONE); this.solids.length = 0; for (const b of this.bikes) this.g.fleet.free(b); this.bikes.length = 0;
    for (const c of this.cars) { this.drive(c); if (this.g.traffic.cars.includes(c) && Math.hypot(c.x - this.g.px, c.z - this.g.pz) > 70) this.g.traffic.clear(c.x, c.z, 0.4); } this.cars.length = 0; for (const t of this.things) { t.o.removeFromParent(); t.off?.(); } this.things.length = 0; this.block.length = 0;
  }
}
export type { Soul };

// Small comforts around town: Ah Huat's drinks stalls at the hawker centres, tables, benches and bus stop seats, and the cats.
// Each spot is worked out once its streets are loaded, built when the captain is near and taken down again further away.
import * as THREE from 'three';
import type { PersonHandle, Place } from '../../core/types';
import type { Game } from '../api';
import { CATS } from '../finds/things';
import { givePerk, onDrink, onPat, tell, PERK_SECONDS } from './perks';
import { drinksStall } from './things';
import { face, floor, free, freeNear, newHit, recorded, speak, type P2, type Use } from './util';

export interface Drink { id: string; name: string; price: number; /** what the name means */ what: string; says: string; perk: { comfort?: number; points?: number; cool?: number } }
const ROUGH = 'Passengers forgive rough driving', SCORE = 'Everything scores more', CALM = 'Complaints fade faster';
export const DRINKS: Drink[] = [
  { id: 'kopi', name: 'Kopi', price: 1.4, what: 'Condensed milk. The usual.', says: 'Kopi! Thick one, spoon can stand.', perk: { comfort: 0.6 } },
  { id: 'kopi_o', name: 'Kopi-O', price: 1.3, what: 'Black, with sugar.', says: 'Kopi-O! Black like my shirt.', perk: { cool: 1.7 } },
  { id: 'kopi_c', name: 'Kopi-C', price: 1.5, what: 'Evaporated milk. Smooth.', says: 'Kopi-C! Smooth smooth, like new road.', perk: { comfort: 0.65 } },
  { id: 'kopi_kosong', name: 'Kopi-O kosong', price: 1.3, what: 'Black, no sugar. Kosong is empty.', says: 'Kosong! No sugar, no nonsense.', perk: { cool: 1.8 } },
  { id: 'kopi_gah_dai', name: 'Kopi gah dai', price: 1.5, what: 'More sweet.', says: 'Gah dai! Don\'t tell your dentist.', perk: { points: 1.1 } },
  { id: 'kopi_gao', name: 'Kopi gao', price: 1.6, what: 'Thick and strong.', says: 'Gao! Tonight no need to sleep.', perk: { points: 1.2 } },
  { id: 'kopi_po', name: 'Kopi po', price: 1.4, what: 'Thin and light.', says: 'Kopi po. Light light, second cup is it?', perk: { cool: 1.6 } },
  { id: 'kopi_siew_dai', name: 'Kopi siew dai', price: 1.5, what: 'Less sweet.', says: 'Siew dai ah. Doctor say, right?', perk: { comfort: 0.6 } },
  { id: 'kopi_peng', name: 'Kopi peng', price: 1.9, what: 'With ice.', says: 'Kopi peng! Drink before the ice win.', perk: { points: 1.15 } },
  { id: 'teh_tarik', name: 'Teh tarik', price: 1.8, what: 'Pulled tea, with foam.', says: 'Teh tarik! See, one metre, never spill.', perk: { comfort: 0.5 } },
  { id: 'teh_c_peng', name: 'Teh-C peng', price: 1.9, what: 'Iced tea, evaporated milk.', says: 'Teh-C peng! Shake first, hor.', perk: { points: 1.15 } },
  { id: 'yuan_yang', name: 'Yuan yang', price: 2, what: 'Coffee and tea together.', says: 'Yuan yang! Cannot decide, take both.', perk: { comfort: 0.75, points: 1.1 } },
  { id: 'barley', name: 'Barley, less sweet', price: 1.6, what: 'Cooling. Good for heaty people.', says: 'Barley! Very cooling. You look heaty.', perk: { cool: 2 } },
  { id: 'bandung', name: 'Bandung', price: 2.2, what: 'Rose syrup and milk.', says: 'Bandung! Pink one, no need shy.', perk: { cool: 1.7, comfort: 0.8 } },
  { id: 'milo_dinosaur', name: 'Milo dinosaur', price: 3.5, what: 'Iced Milo, extra powder on top.', says: 'Dinosaur! Extra powder, because you drive bus.', perk: { points: 1.25 } },
];
const effect = (d: Drink) => (d.perk.points ? SCORE : (d.perk.comfort ?? 1) < 0.8 ? ROUGH : CALM);

export interface Seat extends P2 { y: number; h: number; /** where to stand up again */ ox: number; oz: number; kind: 'table' | 'bench' | 'shelter'; key: string }
interface Table extends P2 { h: number }
interface Spot { place: Place; /** where to look for it: the stall, before it is built */ at: P2; key: string; tries: number; x: number; z: number; h: number; stall: boolean; tables: Table[]; cat: (P2 & { h: number }) | null; group: THREE.Group | null; keeper: PersonHandle | null; use: Use; more: Use[]; pats: number }
interface Rest { key: string; place: Place; done: boolean; up: boolean; seats: Table[]; uses: Use[] }
export interface Order { spot: Spot; i: number }

export interface Town {
  /** Adds everything usable near the captain. */
  uses(out: Use[]): void;
  /** Four times a second. */
  look(): void; update(dt: number): void;
  order: Order | null; buy(): void; turn(d: number): void;
  /** Tables of the nearest hawker centre that is set up, for errands. */
  tables(x: number, z: number, r: number): { x: number; z: number; h: number; key: string }[];
  /** The other tables there: they belong to the crowd. */ taken(place: string): Table[];
  stallNear(x: number, z: number, r: number): P2 | null;
  /** The free stool nearest to somebody, at the table that stands at (x, z). */ stool(x: number, z: number, from: P2): (P2 & { h: number }) | null;
  /** People who are not the player and sit there. */ seated: P2[];
  /** For tests. */ spots: Spot[]; /** Room for a stall here, with people in front of it? */ fits(x: number, z: number, h: number): boolean;
}
/** Where Ah Huat stands: x, z, heading. Found by `walker.survey()`: every one can be reached on foot from the nearest road, with a wall behind and the street in front where there is one. */
const SITES: Record<string, [number, number, number]> = {
  hawk47298639: [-824, 1357, -2.17], hawk1829443947: [-579, 1518, 1.24], hawk5267205321: [-988, 835, 2.46], hawk3800198755: [-113, 1406, -2.13], hawk1373756932: [-106, -1393, 0.24], hawk410462653: [-1309, -2106, 2.74], hawk2015359262: [1341, -1087, 0.58],
  hawk610864835: [259, -901, 1.64], hawk125836967: [-660, 873, 1.86], hawk1840705993: [-2331, 56, -2.57], hawk3800199660: [-2201, 860, -3.11], hawk191009978: [521, -1567, -0.59], hawk171981658: [1839, 1198, -0.45], hawk703206182: [544, 379, -1.85],
  hawk190944925: [1342, -1362, -2.45], hawk172363351: [-2741, 422, 2.72], hawk481534992: [-2499, 587, 0.17], hawk7013126185: [-186, 916, 1.5], hawk410468400: [-197, -2598, 2.29], hawk1829738413: [-1364, 537, -1.4], hawk1830473353: [-3372, 818, -2.31],
  hawk9491384773: [-1457, 1739, -2.91], hawk603563141: [-3664, 2927, -0.61], hawk123315659: [1685, -2549, 1.98], "hawkPeople'": [-1091, 884, 1.66],
};
const STOOL = [0.5, 1.95, 3.6, 5.2], NEAR = 95, FAR = 130, hit = newHit();

export function createTown(g: Game, sit: (s: Seat) => void, pat: (x: number, z: number, key: string) => void): Town {
  const blank = (): Use => ({ x: 0, y: 0, z: 0, r: 1.5, text: '', act() {} });
  const spots: Spot[] = g.world.places.filter((p) => p.kind === 'hawker' || p.kind === 'kopitiam').map((place) => ({ place, at: SITES[place.id] ? { x: SITES[place.id][0], z: SITES[place.id][1] } : place, key: 'foot:' + place.id, tries: 0, x: 0, z: 0, h: 0, stall: false, tables: [], cat: null, group: null, keeper: null, use: blank(), more: [], pats: 0 }));
  const rests: Rest[] = g.world.places.filter((p) => p.kind === 'landmark').map((place) => ({ key: 'foot:rest:' + place.id, place, done: false, up: false, seats: [], uses: [] }));
  const ready = (p: P2, r = 45) => g.stream.ready(p.x, p.z, r);
  let shelter: Seat | null = null; const shelterUse: Use = { x: 0, y: 0, z: 0, r: 1.5, text: 'Sit down', act() { if (shelter) sit(shelter); } };

  // ---- where things can stand
  const fits = (x: number, z: number, h: number) => { const s = Math.sin(h), c = Math.cos(h); for (const [lx, lz, r] of [[-1.05, -0.5, 0.5], [0, -0.5, 0.5], [1.05, -0.5, 0.5], [-1.05, 0.3, 0.5], [1.05, 0.3, 0.5], [0, 1.3, 0.5], [-0.8, 2.2, 0.4], [0.8, 2.2, 0.4]] as const) if (!free(g, x + c * lx + s * lz, z - s * lx + c * lz, 0.15, r, false)) return false; return g.world.clear(x, z, x + s * 2.4, z + c * 2.4); };
  function layout(s: Spot) {
    const p = s.place, ch = Math.cos(p.heading), sh = Math.sin(p.heading); s.tries++; const S = SITES[p.id]; let at: (P2 & { h: number }) | null = S && fits(S[0], S[1], S[2]) ? { x: S[0], z: S[1], h: S[2] } : null;
    if (!at) for (const k of [6, -6, 9, -9, 12, -12]) { const x = p.x + ch * k - sh * 0.4, z = p.z - sh * k - ch * 0.4; if (fits(x, z, p.heading)) { at = { x, z, h: p.heading }; break; } }
    if (!at) for (let i = 0; i < 4 && !at; i++) { const h = p.heading + [0, 1.571, -1.571, 3.1416][i], q = freeNear(g, p.x, p.z, 0.15, 0.6, 26, false, (x, z) => fits(x, z, h)); if (q) at = { ...q, h }; }
    if (at) { s.x = at.x; s.z = at.z; s.h = at.h; s.stall = true; }
    else for (const k of [0, 1, -1]) { const x = p.x + ch * 3 * k - sh * 0.4, z = p.z - sh * 3 * k - ch * 0.4; if (g.world.pushOut(x, z, 0.15, 0.1, hit) && hit.hit === 'prop') { s.x = x; s.z = z; s.h = p.heading; break; } }
    if (!s.x) { if (s.tries < 3) return; s.x = p.x; s.z = p.z; s.h = p.heading; }
    const fx = Math.sin(s.h), fz = Math.cos(s.h), front = { x: s.x + fx * 1.5, z: s.z + fz * 1.5 }, far = (x: number, z: number, d: number) => Math.hypot(x - front.x, z - front.z) > d && s.tables.every((t) => Math.hypot(t.x - x, t.z - z) > 2.6);
    for (const side of [1, -1]) { const q = freeNear(g, s.x + fx * 4 + fz * side * 2.2, s.z + fz * 4 - fx * side * 2.2, 0.15, 1.1, 9, false, (x, z) => far(x, z, 2.5) && g.world.clear(front.x, front.z, x, z)); if (q) s.tables.push({ ...q, h: side + s.h }); }
    // a food centre is mostly tables: as many as there is room for, never in the way of the counter
    if (p.kind === 'hawker' && g.quality.tier !== 'low') for (const [l, f] of [[-5.2, 4], [5.2, 4], [0, 7], [-3.4, 7.4], [3.4, 7.4], [-6.6, 7], [6.6, 7]]) { if (s.tables.length > 5) break; const q = freeNear(g, s.x + fx * f + fz * l, s.z + fz * f - fx * l, 0.15, 1.1, 3, false, (x, z) => far(x, z, 2.5) && g.world.clear(front.x, front.z, x, z)); if (q) s.tables.push({ ...q, h: l + s.h }); }
    const c = freeNear(g, s.x + fx * 1.2 + fz * 3, s.z + fz * 1.2 - fx * 3, 0.15, 0.45, 8, false, (x, z) => far(x, z, 2) && g.world.clear(front.x, front.z, x, z)); if (c && CATS.every((k) => Math.hypot(k.x - c.x, k.z - c.z) > 60)) s.cat = { ...c, h: s.h + 0.8 };
    Object.assign(s.use, { x: front.x, y: 0.15, z: front.z, r: 1.5, text: 'Order a drink', act: () => { town.order = { spot: s, i: Math.floor(g.env.hour * 3 + s.x) % DRINKS.length }; town.order.i = Math.abs(town.order.i); g.audio?.play('objective'); recorded(g, 'hawker_order', 'uncle', s.keeper ?? { x: s.x, y: 0.15, z: s.z }); } });
    s.more = s.tables.slice(0, 2).map((t, i): Use => ({ x: t.x, y: 0.15, z: t.z, r: 1.7, text: 'Sit down', act() { const best = nearest(t, g.me); sit({ ...stool(t, best), y: 0.15, kind: 'table', key: s.key + i, ...outOf(t, best) }); } }));
    if (s.cat) s.more.push({ x: s.cat.x, y: 0.15, z: s.cat.z, r: 1.2, text: 'Pat the cat', act() { s.pats++; pat(s.cat!.x, s.cat!.z, s.key); tell(onPat, s.place.id, `The cat at ${s.place.name}`); } });
  }
  const stool = (t: Table, k: number, r = 0.68) => { const a = t.h + STOOL[k], x = t.x + Math.sin(a) * r, z = t.z + Math.cos(a) * r; return { x, z, h: Math.atan2(t.x - x, t.z - z) }; };
  const nearest = (t: Table, from: P2) => { let best = 0, bd = 99; STOOL.forEach((_, k) => { const q = stool(t, k), d = Math.hypot(q.x - from.x, q.z - from.z); if (d < bd && !town.seated.some((s) => Math.hypot(s.x - q.x, s.z - q.z) < 0.4)) { bd = d; best = k; } }); return best; };
  const outOf = (t: Table, k: number) => { const q = stool(t, k, 1.25); const f = free(g, q.x, q.z, 0.15) ? q : freeNear(g, q.x, q.z, 0.15, 0.32, 3, true) ?? q; return { ox: f.x, oz: f.z }; };

  // ---- building up and taking down
  function up(s: Spot) {
    if (s.group) return; const g3 = (s.group = s.stall ? drinksStall(['kopi', 'teh_tarik', 'bandung', 'milo_dinosaur'].map((id) => DRINKS.find((d) => d.id === id)!).map((d) => [d.name, '$' + d.price.toFixed(2)])) : new THREE.Group());
    g3.position.set(s.x, floor(g, s.x, s.z, 0.15), s.z); g3.rotation.y = s.h; g3.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); }); g.scene.add(g3); g3.updateMatrixWorld(true);
    const item = (q: P2 & { h: number }) => ({ x: q.x, y: floor(g, q.x, q.z, 0.15), z: q.z, h: q.h, seed: Math.abs(Math.sin(q.x + q.z)) }); if (s.tables.length) g.stream.props.setChunk(s.key + ':t', 'kopi_table', s.tables.map(item)); if (s.cat) g.stream.props.setChunk(s.key + ':c', 'cat', [item(s.cat)]);
    const posts: number[] = [], c = Math.cos(s.h), n = Math.sin(s.h); if (s.stall) for (const lx of [-0.85, 0, 0.85]) posts.push(s.x + c * lx, s.z - n * lx, 0.62, 4); for (const t of s.tables) posts.push(t.x, t.z, 0.5, 1); g.world.addPosts(s.key, new Float32Array(posts));
  }
  function down(s: Spot) { if (!s.group) return; g.scene.remove(s.group); s.group.userData.dispose?.(); s.group = null; g.stream.props.dropChunk(s.key + ':t'); g.stream.props.dropChunk(s.key + ':c'); g.world.addPosts(s.key, new Float32Array(0)); if (s.keeper) { g.crowd.free(s.keeper); s.keeper = null; } }
  function rest(r: Rest) {
    r.done = true; const p = r.place; for (let i = 0; i < 2; i++) { const a = p.heading + i * 2.2, q = freeNear(g, p.x + Math.sin(a) * 26, p.z + Math.cos(a) * 26, 0.15, 1.05, 22, false, (x, z) => r.seats.every((s) => Math.hypot(s.x - x, s.z - z) > 4)); if (q) r.seats.push({ ...q, h: Math.atan2(p.x - q.x, p.z - q.z) }); }
    r.uses = r.seats.map((s, i): Use => ({ x: s.x, y: 0.15, z: s.z, r: 1.5, text: 'Sit down', act() { const f = { x: s.x + Math.sin(s.h) * 0.85, z: s.z + Math.cos(s.h) * 0.85 }; sit({ x: s.x, z: s.z, y: floor(g, s.x, s.z, 0.15), h: s.h, ox: f.x, oz: f.z, kind: 'bench', key: r.key + i }); } }));
  }

  const town: Town = {
    order: null, spots, fits, seated: [],
    stool(x, z, from) { for (const s of spots) for (const t of s.tables) if (Math.hypot(t.x - x, t.z - z) < 0.3) return stool(t, nearest(t, from)); return null; },
    uses(out) {
      for (const s of spots) if (s.group) { if (s.keeper) out.push(s.use); for (const u of s.more) out.push(u); } for (const r of rests) if (r.up) for (const u of r.uses) out.push(u); if (shelter) out.push(shelterUse);
    },
    look() {
      const { px, pz } = g; let work = true; // at most one new layout per look: it tests many points
      for (const s of spots) { const d = Math.hypot(s.at.x - px, s.at.z - pz); if (d > FAR) { down(s); continue; } if (d > NEAR) continue;
        if (!s.x) { if (work && s.tries < 3 && ready(s.at)) { work = false; layout(s); } continue; } if (!s.group && work && ready(s)) { work = false; up(s); }
        if (d < 60 && s.group && !s.keeper) { s.keeper = g.crowd.spawn('uncle', 41 + Math.round(Math.abs(s.x)) % 50); if (s.keeper) { const k = s.keeper, b = s.stall ? 0.32 : 0.1; k.x = s.x - Math.sin(s.h) * b; k.z = s.z - Math.cos(s.h) * b; k.y = floor(g, s.x, s.z, 0.15) + (s.stall ? 0.04 : 0); k.heading = s.h; k.anim = 'idle'; k.speed = 0; } } else if (d > 75 && s.keeper && town.order?.spot !== s) { g.crowd.free(s.keeper); s.keeper = null; } }
      for (const r of rests) { const d = Math.hypot(r.place.x - px, r.place.z - pz); if (d < NEAR + 30 && !r.up) { if (!r.done) { if (work && ready(r.place, 60)) { work = false; rest(r); } } else if (r.seats.length) { r.up = true; g.stream.props.setChunk(r.key, 'bench', r.seats.map((q) => ({ x: q.x, y: floor(g, q.x, q.z, 0.15), z: q.z, h: q.h, seed: 0.3 }))); g.world.addPosts(r.key, new Float32Array(r.seats.flatMap((q) => [-0.55, 0, 0.55].flatMap((k) => [q.x + Math.cos(q.h) * k, q.z - Math.sin(q.h) * k, 0.3, 1])))); } } else if (d > FAR + 40 && r.up) { r.up = false; g.stream.props.dropChunk(r.key); g.world.addPosts(r.key, new Float32Array(0)); } }
      // the long seat of a bus shelter: three places between the arm rests
      shelter = null; if (g.view !== 'walk') return; let bd = 1.7;
      for (const s of g.world.stops) { const dx = s.x - px, dz = s.z - pz; if (dx * dx + dz * dz > 64) continue; const lx = Math.cos(s.heading), lz = -Math.sin(s.heading), cx = s.x + lx * 0.6, cz = s.z + lz * 0.6, H = Math.atan2(-lx, -lz), sn = Math.sin(H), cs = Math.cos(H); if (!g.world.pushOut(cx, cz, 0.15, 0.05, hit) || hit.hit !== 'prop') continue;
        for (const x of [-3.3, -2.35, -1.4]) { const wx = cx + cs * x - sn * 0.52, wz = cz - sn * x - cs * 0.52, ox = cx + cs * x + sn * 0.8, oz = cz - sn * x + cs * 0.8, d = Math.hypot(ox - px, oz - pz); if (d < bd) { bd = d; const y = floor(g, ox, oz, 0.15); shelter = { x: wx, z: wz, y: y + 0.03, h: H, ox, oz, kind: 'shelter', key: 'stop' + s.id }; Object.assign(shelterUse, { x: ox, y, z: oz }); } } }
    },
    update(dt) { for (const s of spots) if (s.keeper) { const d = Math.hypot(g.px - s.x, g.pz - s.z); if (d < 7) face(s.keeper, g.px, g.pz, dt); else face(s.keeper, s.x + Math.sin(s.h) * 5, s.z + Math.cos(s.h) * 5, dt); } },
    turn(d) { const o = town.order; if (o) { o.i = (o.i + d + DRINKS.length) % DRINKS.length; g.audio?.play('spoon'); } },
    buy() {
      const o = town.order; if (!o) return; const d = DRINKS[o.i], k = o.spot.keeper ?? { x: o.spot.x, y: 0.15, z: o.spot.z }; town.order = null;
      if (g.save.money < d.price) speak(g, 'uncle', 'No money? Drink first. Next time pay.', k); else { g.money(-d.price, d.name); if (g.random() < 0.35) recorded(g, 'hawker_uncle_replies', 'uncle', k, /kosong/.test(d.id) ? /two hands|bitter|here or/ : /two hands|here or/); else speak(g, 'uncle', d.says, k); }
      givePerk(d.id, d.name, d.perk); g.hud.toast(d.name, `${effect(d)} for ${PERK_SECONDS / 60} minutes of driving`, 'good'); tell(onDrink, d.id, d.name);
    },
    taken: (id) => spots.find((s) => s.place.id === id && s.group)?.tables.slice(2) ?? [],
    tables(x, z, r) { const l: { x: number; z: number; h: number; key: string }[] = []; for (const s of spots) if (s.group) for (const t of s.tables.slice(0, 2)) if (Math.hypot(t.x - x, t.z - z) < r) l.push({ ...t, key: s.key }); return l; },
    stallNear(x, z, r) { for (const s of spots) if (s.group && s.keeper && Math.hypot(s.x - x, s.z - z) < r) return { x: s.use.x, z: s.use.z }; return null; },
  };
  return town;
}

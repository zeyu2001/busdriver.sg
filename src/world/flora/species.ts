// One grower per kind. Each makes the same plant at three finenesses, so near and middle versions share limbs and foliage pads.
import { clamp, lerp, rng } from '../../core/shared';
import { Geo, Skel, add, mix, norm, polar, sub, type CardOpt, type Pad, type V, type Wood } from './geo';
import { L } from './tex';

export type FloraKind = 'rain' | 'angsana' | 'tembusu' | 'palm' | 'royalpalm' | 'traveller' | 'frangipani' | 'flame' | 'banana' | 'shrub' | 'bougainvillea' | 'hedge';
/** 0 near, 1 the only mesh on phones, 2 middle distance, 3 what casts the shadow. */
export type Fine = 0 | 1 | 2 | 3;
/** Kinds with a crown of boughs: only these have a shadow shape of their own. */
export const CROWNED: FloraKind[] = ['rain', 'angsana', 'tembusu', 'flame'];
type R = () => number;
const { PI } = Math, GOLD = 2.39996;

interface Leaves { n: number; len: number; wid: number; layer: number; /** a second picture of the same leaves, taken in turn */ other?: number; el: number; spread: number; tilt: number; mid: V; crown?: number; fold?: number; whole?: boolean; base?: number; tint: (p: Pad, r: R) => V; flutter?: number }
/** Sprays that radiate from the hub of each pad. Shading normals follow the pad and the crown, not the card, so the crown reads as soft volume. */
function foliage(g: Geo, pads: Pad[], o: Leaves, r: R) {
  const kc = o.crown ?? 0.5;
  for (const p of [...pads].sort((a, b) => a.c[1] - b.c[1])) { // low boughs first: seen from the road they hide the ones above
    const spin = r() * 7, shade = (q: V): V => { const d = sub(q, p.c); return norm(add(norm([d[0] / p.r, d[1] / p.h * 0.8 + 0.3, d[2] / p.r]), norm(sub(q, o.mid)), kc)); };
    for (let j = 0; j < o.n; j++) {
      const az = spin + (j + r() * 0.7) / o.n * PI * 2, dir = polar(az, o.el + (r() - 0.5) * o.spread), l = o.len * (0.78 + r() * 0.44) * lerp(1, p.r / 1.8, 0.5);
      let at = add(p.c, [(r() - 0.5) * p.r * 0.7, (r() - 0.5) * p.h * 1.3, (r() - 0.5) * p.r * 0.7]); if (o.whole) at = add(at, dir, -l * 0.4);
      g.card(at, dir, norm(add([0, 1, 0], polar(r() * 7, 0), o.tilt * r())), l, l * o.wid * (0.85 + r() * 0.3), { layer: o.other && j % 2 ? o.other : o.layer, uv: r() < 0.5 ? [0, 0, 1, 1] : [1, 0, 0, 1], fold: o.fold, base: o.base, sway: p.sway, flutter: o.flutter ?? 0.8, tint: o.tint(p, r), shade });
    }
  }
}
/** Bare light of the leaves is in the pictures; this is how it differs from spray to spray: fresh and yellow on some boughs, old and bluish on others. */
const green = (v: number, warm = 0) => { let last: Pad | null = null, bough = 0; return (p: Pad, r: R): V => { if (p !== last) { last = p; bough = r(); } const k = v * (0.8 + 0.22 * bough + r() * 0.2), y = warm * (0.75 * bough * bough + 0.5 * r() - 0.2); return [k * (1 + y * 0.55), k * (1 + y * 0.28), k * (1 - y * 0.2)]; }; };

/** Bird's-nest fern: a funnel of strap leaves with a skirt of dead brown ones. */
function nest(g: Geo, at: V, s: number, sway: number, r: R) {
  const n = 13, spin = r() * 7;
  for (let i = 0; i < n + 4; i++) {
    const old = i >= n, az = spin + i * GOLD, el = old ? -0.5 - r() * 0.5 : lerp(1.4, 0.6, i / n), k = 0.85 + r() * 0.3;
    g.card(at, polar(az, el), polar(az + PI, 1.2), s * k * (old ? 0.75 : 1), s * 0.25, { layer: L.fern, uv: [0.03, 0, 0.47, 1], segs: old ? 1 : 2, droop: old ? 0.4 : 1.2, fold: old ? 0 : 0.22, sway, tip: sway, flutter: 0.3, tint: old ? [0.85, 0.5, 0.36] : [0.56 * k, 0.64 * k, 0.55 * k] });
  }
}
/** Small ferns and orchids that fur the upper side of old limbs. */
function fur(g: Geo, sk: Skel, still: number, rMin: number, per: number, r: R) {
  sk.nodes.forEach((q, i) => {
    if (q.path < still + 0.4 || q.r < rMin) return; const a = sk.nodes[q.par].p;
    for (let j = 0; j < per; j++) { const az = r() * 7, l = 0.34 + r() * 0.3, d = polar(az, 0.75), at = add(mix(a, q.p, r()), d, q.r * 0.8), k = 0.62 + r() * 0.25; const hang = r() < 0.6; g.card(at, d, polar(az + PI, 0.8), l * (hang ? 1.15 : 1), l * (hang ? 0.36 : 1.1), { layer: hang ? L.fern : L.rain, uv: hang ? [0.52, 0, 0.98, 1] : undefined, segs: 2, droop: 1.7, sway: sk.sway(i, still), flutter: 0.35, tint: [k, k * 1.04, k * 0.8] }); }
  });
}
const sides = (f: Fine) => (r: number) => (f === 0 ? (r > 9 ? 16 : r > 0.2 ? 8 : r > 0.12 ? 6 : r > 0.06 ? 4 : 3) : f === 1 ? (r > 9 ? 8 : r > 0.2 ? 5 : r > 0.08 ? 4 : 3) : r > 9 ? 5 : r > 0.2 ? 4 : 3);
/** A trunk is not round: it flares into ridges that run down into the roots, and is lumpy above. */
const roots = (n: number, amp: number) => (y: number, a: number) => { const h = Math.max(0, y), ridge = Math.pow(0.5 + 0.5 * Math.sin(a * n + 1 + 0.5 * Math.sin(a * 2 + n)), 1.6); return 1 + amp * (Math.exp(-h * 2.6) * (0.35 + 0.95 * ridge) + 0.22 * Math.exp(-h * 0.7) * ridge) + 0.05 * Math.sin(a * 3 + y * 1.4) + 0.035 * Math.sin(a * 5 - y * 2.3); };
/** Roots that lie half bare on the ground. */
function bare(g: Geo, n: number, R: number, len: number, layer: number, tint: V, r: R) {
  for (let i = 0; i < n; i++) {
    const az = i / n * PI * 2 + r() * 0.7, l = len * (0.6 + r() * 0.6), turn = (r() - 0.5) * 1.1, at = (t: number, y: number): V => add([0, y, 0], polar(az + turn * t * t, 0), R * 0.75 + l * t), k = R * (0.2 + r() * 0.08);
    g.tube([at(0, 0.24), at(0.25, 0.06), at(0.6, 0), at(1, -k * 0.5)], [k * 1.35, k, k * 0.75, k * 0.3], 5, layer, [0, 0, 0, 0], { tint, flute: (j, a) => 1 + 0.15 * Math.sin(a * 2 + j * 2 + i) });
  }
}

/** One flat bough per pad, with sky between: crowns overlap over a road and sun flecks must still reach it. */
const shade = (g: Geo, pads: Pad[], len: number, layer: number, r: R) => foliage(g, pads, { n: 1, len, wid: 1, layer, el: 0, spread: 0.3, tilt: 0.3, whole: true, mid: [0, 0, 0], tint: () => [1, 1, 1], flutter: 0.4 }, r);

/** Points spread over a disc with a minimum spacing. */
function scatter(R: number, gap: number, edge: (az: number) => number, r: R) {
  const out: [number, number][] = [];
  for (let t = 0; t < 2600; t++) { const az = r() * PI * 2, q = Math.sqrt(r()) * R * edge(az), x = Math.sin(az) * q, z = Math.cos(az) * q; if (out.every(([a, b]) => Math.hypot(a - x, b - z) > gap)) out.push([x, z]); }
  return out;
}

interface Umbrella { H: number; rim: number; R: number; gap: number; padR: number; padH: number; trunkR: number; fork: number; limbs: number; steep: number; seed: number }
/** Rain tree and flame tree: low fork, long arching limbs, a thin flat shell of foliage with nothing under it but limbs. */
function umbrella(o: Umbrella) {
  const r = rng(o.seed), sk = new Skel(r), ph = r() * 7, edge = (az: number) => 1 + 0.1 * Math.sin(az * 2 + ph) + 0.07 * Math.sin(az * 5 + ph * 2);
  const top = (q: number) => o.rim + (o.H - o.rim) * (1 - Math.pow(clamp(q / o.R, 0, 1.1), 2.6)), f = o.fork;
  let k = sk.node(-1, [0, -0.4, 0], false); for (const [x, y, z] of [[0, 0.02, 0], [0.01, 0.22, 0], [0.02, 0.62, 0], [0.05, f * 0.45, 0.03], [0.1, f * 0.78, 0.02], [0.05, f, 0]] as V[]) k = sk.node(k, [x, y, z], false);
  const pads: Pad[] = scatter(o.R - o.padR * 0.6, o.gap, edge, r).map(([x, z]) => { const q = Math.hypot(x, z), s = 0.8 + r() * 0.45; return { c: [x, top(q) - o.padH + (r() - 0.6) * 1.1, z], r: o.padR * s, h: o.padH * s, sway: 0 }; });
  for (let i = 0; i < o.limbs; i++) {
    const az = (i + (r() - 0.5) * 0.5) / o.limbs * PI * 2 + 0.6, reach = o.R * (0.64 + r() * 0.16), end: V = [Math.sin(az) * reach, top(reach) - 2.1 * o.padH - 0.4, Math.cos(az) * reach], el = o.steep + (r() - 0.5) * 0.4, turn = (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.35);
    sk.limb(k, add([0.05, f, 0], norm(add(polar(az + turn, el), [0, 0.45, 0])), (end[1] - f) * 0.62), add(end, polar(az - turn * 0.8, 0.06), -reach * 0.62), end, 9, 0.24, 0.2);
  }
  pads.sort((a, b) => Math.hypot(a.c[0], a.c[2]) - Math.hypot(b.c[0], b.c[2]));
  const ends = pads.map((p) => sk.join([p.c[0], p.c[1] - p.h * 0.3, p.c[2]], 0.32, 1.25, 0.35));
  sk.thicken(o.trunkR, 0.024); sk.relax(3, f * 0.9); const still = f; pads.forEach((p, i) => (p.sway = sk.sway(ends[i], still)));
  return { sk, pads, still, r };
}
const RAIN: Umbrella = { H: 20, rim: 11.8, R: 13, gap: 2.3, padR: 2, padH: 0.95, trunkR: 0.72, fork: 3, limbs: 5, steep: 0.8, seed: 11 };
function rain(f: Fine) {
  const g = new Geo(), { sk, pads, still, r } = umbrella(RAIN);
  const w: Wood = { sides: sides(f), minR: [0, 0.05, 0.062, 0.1][f], thin: f === 2 ? 0.065 : 0, skip: f < 2 ? 1 : 2, smooth: f ? undefined : 0.12, layer: L.barkRain, tint: [0.96, 0.92, 0.86], flute: roots(5, 0.75) }; sk.draw(g, w, still); if (f === 3) { shade(g, pads, 2.85, L.massFine, r); return g; }
  if (f === 0) bare(g, 7, 0.95, 1.1, L.barkRain, w.tint!, r);
  if (f === 0) {
    const spots = sk.nodes.map((q, i) => ({ q, i })).filter(({ q }) => q.r > 0.13 && q.r < 0.42 && q.path > still + 0.8); // forks and limbs where litter gathers
    for (let i = 0; i < 4; i++) { const { q, i: id } = spots[Math.floor(((i + r() * 0.8) / 4) * spots.length)]; nest(g, add(q.p, [0, q.r * 0.8, 0]), 0.62 + r() * 0.4, sk.sway(id, still), r); }
    fur(g, sk, still, 0.1, 3, r);
  }
  const base = { mid: [0, 4, 0] as V, crown: 0.45, tint: green(1, 0.5) };
  if (f < 2) foliage(g, pads, { ...base, n: f ? 5 : 7, len: f ? 2.6 : 2.3, wid: 1, base: 0.5, layer: L.rain, other: L.rain2, el: 0.12, spread: 1.2, tilt: 0.9, fold: f ? 0 : 0.2 }, r);
  else foliage(g, pads, { ...base, n: 4, len: 2.9, wid: 1, layer: L.massFine, el: 0.1, spread: 1.6, tilt: 2, whole: true, flutter: 0.4 }, r);
  g.light(pads, 0.5); return g;
}
function flameTree(f: Fine) {
  const g = new Geo(), { sk, pads, still, r } = umbrella({ H: 10.5, rim: 6.6, R: 7.6, gap: 1.75, padR: 1.4, padH: 0.45, trunkR: 0.36, fork: 2.3, limbs: 4, steep: 0.85, seed: 29 });
  sk.draw(g, { sides: sides(f), minR: [0, 0.045, 0.08, 0.08][f], thin: f === 2 ? 0.095 : 0, skip: f < 2 ? 1 : 2, smooth: f ? undefined : 0.08, layer: L.barkPale, tint: [0.95, 0.9, 0.84], flute: roots(4, 0.7) }, still); if (f === 3) { shade(g, pads, 2, L.massFine, r); return g; }
  const base = { mid: [0, 1, 0] as V, crown: 0.45, tint: green(1.12, 0.5) };
  if (f < 2) foliage(g, pads, { ...base, n: f ? 5 : 6, len: f ? 1.9 : 1.7, wid: 1, base: 0.5, layer: L.rain, other: L.rain2, el: 0.1, spread: 0.8, tilt: 0.7, fold: f ? 0 : 0.2 }, r);
  else foliage(g, pads, { ...base, n: 2, len: 2.4, wid: 1, layer: L.massFine, el: 0.05, spread: 1, tilt: 1.3, whole: true, flutter: 0.4 }, r);
  const top = pads.filter(() => r() < 0.9).map((p) => ({ ...p, c: add(p.c, [0, p.h * 0.5, 0]) }));
  foliage(g, top, { mid: [0, 1, 0], crown: 0.45, n: f === 0 ? 4 : 2, len: f === 0 ? 1 : 1.35, wid: 1, layer: L.flame, el: 0.3, spread: 0.7, tilt: 0.7, whole: true, tint: () => [1.12, 0.78, 0.6], flutter: 0.5 }, r);
  g.light(pads, 0.5); return g;
}
/** Angsana: a tall billowing dome whose outer boughs weep. */
function angsana(f: Fine) {
  const g = new Geo(), r = rng(47), sk = new Skel(r), pads: Pad[] = [], N = 92, ph = 2.1;
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N, phi = Math.acos(1 - t * 1.28), az = i * GOLD + (r() - 0.5) * 0.5, lob = 1 + 0.13 * Math.sin(az * 3 + ph + phi * 2) + 0.1 * Math.sin(az * 2 - phi * 5) + (r() - 0.5) * 0.1, q = Math.pow(Math.sin(Math.min(phi, 1.75)), 0.85) * 7.2 * lob, s = 0.85 + r() * 0.4;
    pads.push({ c: [Math.sin(az) * q, 11.2 + Math.cos(phi) * (phi < 1.57 ? 8 : 15) * (0.94 + lob * 0.06) - (r() * 0.7), Math.cos(az) * q], r: 1.65 * s, h: 1.15 * s, sway: 0 });
  }
  let k = sk.node(-1, [0, -0.4, 0], false); for (const p of [[0, 0.02, 0], [0, 0.22, 0], [0.02, 0.7, 0], [0.08, 1.9, 0.05], [0.05, 3.1, 0.1], [0, 4, 0.05]] as V[]) k = sk.node(k, p, false);
  for (let i = 0; i < 6; i++) { const az = i * 1.05 + r() * 0.4, el = i % 2 ? 1.15 : 0.75, R = i % 2 ? 2.6 : 4.6, end: V = [Math.sin(az) * R, i % 2 ? 14.5 + r() : 11 + r() * 1.5, Math.cos(az) * R]; sk.limb(k, add([0, 4, 0], polar(az, el), 3), add(end, polar(az, 0.9), -2.6), end, 6, 0.16, 0.25); }
  const near = [...pads].sort((a, b) => Math.hypot(...sub(a.c, [0, 9, 0])) - Math.hypot(...sub(b.c, [0, 9, 0]))); near.forEach((p) => { const e = sk.join(p.c, 0.3, 1.5, 0.05); p.sway = e; });
  sk.thicken(0.55, 0.022); sk.relax(3, 3.8); pads.forEach((p) => (p.sway = sk.sway(p.sway, 4)));
  sk.draw(g, { sides: sides(f), minR: [0, 0.055, 0.12, 0.12][f], skip: f < 2 ? 1 : 2, smooth: f ? undefined : 0.12, layer: L.barkPale, tint: [0.82, 0.78, 0.74], flute: roots(4, 0.6) }, 4); if (f === 3) { shade(g, pads, 2.6, L.massBroad, r); return g; }
  if (f === 0) bare(g, 5, 0.7, 0.8, L.barkPale, [0.82, 0.78, 0.74], r);
  if (f === 0) for (const i of [16, 24, 33]) { const q = sk.nodes[i]; nest(g, add(q.p, [0, q.r, 0]), 0.6, sk.sway(i, 4), r); }
  const base = { mid: [0, 9, 0] as V, crown: 0.7, tint: green(1.05, 0.55) };
  if (f < 2) foliage(g, pads, { ...base, n: f ? 6 : 8, len: f ? 2.4 : 2.1, wid: 1, base: 0.5, layer: L.broad, other: L.broad2, el: -0.35, spread: 1.3, tilt: 0.9, fold: f ? 0 : 0.22 }, r);
  else foliage(g, pads, { ...base, n: 4, len: 2.7, wid: 1, layer: L.massBroad, el: -0.2, spread: 1.8, tilt: 2, whole: true, flutter: 0.4 }, r);
  g.light(pads, 0.4); return g;
}
/** Tembusu: one leader; limbs run out level, then turn straight up like a candelabra. */
function tembusu(f: Fine) {
  const g = new Geo(), r = rng(5), sk = new Skel(r), pads: Pad[] = [], tips: number[] = [], leader = [sk.node(-1, [0, -0.4, 0], false)];
  for (let y = 0.02, i = 0; y < 16.6; y += [0.22, 0.5, 0.9][i++] ?? 1.15) leader.push(sk.node(leader[leader.length - 1], [Math.sin(y * 0.5) * 0.16, y, Math.cos(y * 0.6) * 0.14 - 0.14]));
  // each limb leaves at a wide angle, sags a little under its own weight and sweeps up at the end; side shoots leave its upper half and stand up as well
  const side: { c: V; s: number }[] = [];
  for (let i = 0; i < 17; i++) {
    const t = i / 16, y = 5 + t * 10.4, az = i * GOLD + (r() - 0.5) * 0.5, out = lerp(5, 1.6, Math.pow(t, 1.3)) * (0.78 + r() * 0.4), up = lerp(2.9, 2.2, t) * (0.8 + r() * 0.4), from = leader.reduce((b, id) => (Math.abs(sk.nodes[id].p[1] - y) < Math.abs(sk.nodes[b].p[1] - y) ? id : b));
    const o = sk.nodes[from].p, across = polar(az + PI / 2, 0), bow = (r() - 0.5) * 1.6, at = (q: number, h: number, s = 0): V => add(add([o[0], o[1] + h, o[2]], polar(az, 0), out * q), across, s + bow * q * q), end = at(1, up);
    tips.push(sk.limb(from, at(0.3, 0.55 + up * 0.16), at(0.78, up * (0.36 + r() * 0.2)), end, 7, 0.09, 0.3)); pads.push({ c: add(end, [0, 0.35, 0]), r: 1.4, h: 1.1, sway: 0 });
    for (const [q, s, k] of [[0.5, 0.95, 1.1], [0.78, -1.05, 1.15], [0.92, 0.8, 1.0]] as V[]) if (t < 0.6 || q === 0.78) side.push({ c: at(q + (r() - 0.5) * 0.12, up * (0.7 + q * 0.2) + (r() - 0.5) * 0.4, s * (0.8 + r() * 0.5)), s: k });
  }
  for (const { c, s } of side) { tips.push(sk.join(c, 0.3, 0.7, 0.6)); pads.push({ c: add(c, [0, 0.35 * s, 0]), r: 1.25 * s, h: s, sway: 0 }); }
  tips.push(sk.node(leader[leader.length - 1], [0.1, 17.8, 0])); pads.push({ c: [0.1, 18.2, 0], r: 1.4, h: 1.1, sway: 0 });
  sk.thicken(0.44, 0.03); sk.relax(2, 4); const still = 4; pads.forEach((p, i) => (p.sway = sk.sway(tips[i], still) * 0.7));
  sk.draw(g, { sides: sides(f), minR: [0, 0.045, 0.075, 0.075][f], skip: f < 2 ? 1 : 2, smooth: f ? undefined : 0.1, layer: L.barkRain, tint: [0.98, 0.9, 0.8], flute: roots(6, 0.4) }, still); if (f === 3) { shade(g, pads, 2.1, L.massBroad, r); return g; }
  const base = { mid: [0, 8, 0] as V, crown: 0.5, tint: green(1.24, 0.42), el: 0.45, spread: 1.35 };
  if (f < 2) foliage(g, pads, { ...base, n: f ? 7 : 11, len: f ? 1.8 : 1.5, wid: 0.95, base: 0.4, layer: L.temb, other: L.temb2, tilt: 1.7, fold: f ? 0 : 0.2 }, r);
  else foliage(g, pads, { ...base, n: 4, len: 2.2, wid: 1, layer: L.massBroad, tilt: 2, whole: true, flutter: 0.4 }, r);
  g.light(pads, 0.38); return g;
}

/** One feather leaf: a strip folded along its rib. */
function frond(g: Geo, at: V, az: number, el: number, l: number, w: number, o: { segs: number; droop: number; fold: number; tint: V; sway: number; layer?: number; roll?: number }) {
  const d = polar(az, el), nrm = norm(add(polar(az + PI, PI / 2 - Math.max(0, el)), polar(az + PI / 2, 0), o.roll ?? 0));
  g.card(at, d, nrm, l, w, { layer: o.layer ?? L.frond, segs: o.segs, droop: o.droop, fold: o.fold, tint: o.tint, sway: o.sway * 0.4, tip: o.sway, flutter: 0.6 } as CardOpt);
}
function coconut(f: Fine) {
  const g = new Geo(), r = rng(3), H = 10.6, n = [9, 6, 4][f], path: V[] = [], rad: number[] = [], sw: number[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n; path.push([1.5 * Math.pow(t, 1.8), i ? H * t : -0.3, 0.25 * Math.sin(t * 3)]); rad.push(lerp(0.17, f === 2 ? 0.15 : 0.11, t) + 0.13 * Math.exp(-t * 14)); sw.push(t * t * 0.45); }
  g.tube(path, rad, [9, 6, 5][f], L.barkPalm, sw, { vm: 1.9, um: 1, tint: [1, 0.96, 0.9] });
  const top = add(path[n], [0, 0.1, 0]), N = [26, 20, 15][f];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), old = t > 0.94, k = 0.86 + r() * 0.25, el = lerp(1.35, -0.75, Math.pow(t, 0.85)) + (r() - 0.5) * 0.15;
    frond(g, add(top, polar(i * GOLD, 0.3), 0.12), i * GOLD, el, 4.5 * k * lerp(0.86, 1, Math.min(1, t * 3)), 1.25, { segs: [7, 5, 3][f], droop: lerp(0.9, 1.7, t) * (0.8 + r() * 0.4), fold: lerp(0.6, 1.5, t), tint: old ? [2, 1, 0.75] : [0.95 * k + 0.12 * (1 - t), 1.04 * k, 0.9 * k], sway: 0.9, roll: (r() - 0.5) * 0.9 });
  }
  if (f < 2) for (let i = 0; i < 8; i++) { const a = i * 0.8, c = add(top, [Math.sin(a) * 0.28, -0.32 - (i % 3) * 0.13, Math.cos(a) * 0.28]); ball(g, c, 0.14, i % 3 ? [0.34, 0.46, 0.14] : [0.62, 0.38, 0.13], 0.45); }
  g.light([{ c: add(top, [0, 0.6, 0]), r: 3.2, h: 1.1, sway: 0 }], 0.32); return g;
}
function ball(g: Geo, c: V, rad: number, tint: V, sway: number) {
  const b = g.count; for (const d of [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1.15, 0]] as V[]) g.vert(add(c, d, rad), d, 0.5, 0.5, L.smooth, sway, 0, tint, 0);
  for (const [i, j] of [[1, 2], [2, 3], [3, 4], [4, 1]]) g.i.push(b, b + i, b + j, b + 5, b + j, b + i);
}
/** Royal palm: concrete-smooth grey column, bright green shaft, plumed fronds. */
function royal(f: Fine) {
  const g = new Geo(), r = rng(8), H = 13.2, n = [10, 7, 4][f], path: V[] = [], rad: number[] = [], sw: number[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n; path.push([0, i ? H * t : -0.3, 0]); rad.push(0.23 + 0.055 * Math.sin(PI * clamp(t * 1.15, 0, 1)) + 0.16 * Math.exp(-t * 26) - 0.05 * t); sw.push(t * t * 0.12); }
  g.tube(path, rad, [12, 8, 5][f], L.smooth, sw, { vm: 1.4, um: 1.4, tint: [0.98, 0.98, 0.97] });
  g.tube([[0, H - 0.02, 0], [0, H + 0.25, 0], [0, H + 1.1, 0], [0, H + 1.9, 0]].slice(0, 4) as V[], [0.19, 0.225, 0.18, 0.09], [10, 7, 4][f], L.smooth, [0.12, 0.13, 0.15, 0.17], { vm: 6, tint: [0.32, 0.46, 0.13] });
  const N = [16, 14, 11][f], top: V = [0, H + 1.75, 0];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), k = 0.9 + r() * 0.2, el = lerp(1.35, -0.05, Math.pow(t, 0.8)), tint: V = [0.92 * k, 1.02 * k, 0.86 * k], o = { segs: [7, 5, 3][f], droop: lerp(0.9, 1.6, t), fold: 0.75, tint, sway: 0.55 };
    frond(g, top, i * GOLD, el, 3.9 * k, 1.15, o); if (f === 0) frond(g, top, i * GOLD, el, 3.85 * k, 0.95, { ...o, fold: 0.2, roll: i % 2 ? 1.5 : -1.5 }); // leaflets stand out all round the rib
  }
  if (f < 1) for (let i = 0; i < 6; i++) g.card([0, H + 0.1, 0], polar(i * 1.05, -0.35), [0, 1, 0], 0.9, 0.5, { layer: L.fern, uv: [0.52, 0, 0.98, 1], segs: 2, droop: 1.2, tint: [1.5, 1.25, 0.8], sway: 0.15 });
  g.light([{ c: add(top, [0, 0.5, 0]), r: 2.8, h: 1.1, sway: 0 }], 0.3); return g;
}
/** Traveller's palm: every leaf stands in one plane, like an open hand fan facing +Z. */
function traveller(f: Fine) {
  const g = new Geo(), r = rng(14), hub: V = [0, 2.5, 0], N = [21, 17, 13][f];
  g.tube([[0, -0.2, 0], [0, 0.5, 0], [0, 1.6, 0], [0, 2.9, 0]], [0.24, 0.17, 0.15, 0.17], [9, 6, 5][f], L.barkPalm, [0, 0, 0, 0.02], { tint: [0.86, 0.8, 0.68] });
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1), a = lerp(-1.42, 1.42, t) + (r() - 0.5) * 0.04, d: V = [Math.sin(a), Math.cos(a), 0], edge = Math.abs(t - 0.5) * 2, l = lerp(2.9, 2.3, edge) * (0.94 + r() * 0.12), z = (i % 2 ? 1 : -1) * 0.05, a0 = add(hub, [Math.sin(a) * 0.12, (1 - edge) * 0.7, z]), a1 = add(a0, d, l), old = edge > 0.93;
    g.tube([a0, mix(a0, a1, 0.35), a1], f === 2 ? [0.11, 0.09, 0.07] : [0.075, 0.05, 0.028], [5, 4, 3][f], L.smooth, [0.02, 0.1, 0.3], { vm: 3, tint: old ? [0.5, 0.36, 0.2] : [0.34, 0.46, 0.17] });
    g.card(a1, d, norm([Math.cos(a) * 1.5 * (r() - 0.5), -Math.sin(a) * 1.5 * (r() - 0.5) + 0.1, 1]), 2.35 * (0.8 + r() * 0.34), 0.74 * (0.85 + r() * 0.3), { layer: L.blade, segs: [4, 3, 2][f], fold: 0.35 * (r() < 0.5 ? 1 : 0.7), droop: 0.25 + r() * 0.35, sway: 0.3, tip: 0.8, flutter: 0.8, tint: old ? [1.4, 0.95, 0.6] : [0.8 + r() * 0.4, 0.82 + r() * 0.32, 0.8] });
  }
  g.light([{ c: [0, 6, 0], r: 2.8, h: 2.2, sway: 0 }], 0.12); return g;
}
function banana(f: Fine) {
  const g = new Geo(), r = rng(21), stems = f === 2 ? 4 : 5;
  for (let s = 0; s < stems; s++) {
    const az = s * GOLD, q = s ? 0.55 + r() * 0.35 : 0, h = s ? 1.5 + r() * 0.9 : 2.5, b: V = [Math.sin(az) * q, 0, Math.cos(az) * q], t: V = [b[0] * 1.35, h, b[2] * 1.35], N = [8, 6, 5][f];
    g.tube([add(b, [0, -0.15, 0]), mix(b, t, 0.5), t], [0.15, 0.12, 0.07], [8, 5, 4][f], L.smooth, [0, 0.03, 0.1], { vm: 2, tint: [0.4, 0.46, 0.2] });
    for (let i = 0; i < N; i++) { const k = i / (N - 1), a = i * GOLD + s, old = k > 0.92 && s % 2 === 0, l = (1.75 + r() * 0.45) * (s ? 0.85 : 1.05); g.card(add(t, polar(a, 0.6), 0.06), polar(a, lerp(1.35, 0.25, k)), polar(a + PI, PI / 2 - lerp(1.3, 0.25, k)), l, 0.56, { layer: L.blade, segs: [5, 4, 2][f], droop: lerp(0.7, 2.1, k), fold: 0.3, sway: 0.15, tip: 0.75, tint: old ? [1.35, 0.9, 0.5] : [0.96 + 0.22 * (1 - k), 1.04, 0.84] }); }
  }
  g.light([{ c: [0, 2.3, 0], r: 1.4, h: 1.1, sway: 0 }], 0.35); return g;
}
/** Frangipani: stubby grey limbs that fork in threes, a rosette of long leaves and pale flowers on every tip. */
function frangipani(f: Fine) {
  const g = new Geo(), r = rng(33), sk = new Skel(r), tips: { i: number; d: V }[] = [];
  const base = sk.node(sk.node(sk.node(-1, [0, -0.25, 0]), [0, 0.15, 0]), [0.06, 0.95, 0.03]);
  const fork = (from: number, d: V, l: number, depth: number) => {
    const a = sk.nodes[from].p, m = sk.node(from, add(a, d, l * 0.5)), up = norm(add(d, [0, 0.35, 0])), e = sk.node(m, add(sk.nodes[m].p, up, l * 0.5)); if (!depth) { tips.push({ i: e, d: up }); return; }
    const n = depth === 2 ? 3 : r() < 0.55 ? 3 : 2, sp = r() * 7; for (let i = 0; i < n; i++) fork(e, norm(add(norm(add(up, polar(sp + i / n * PI * 2, 0), 0.82)), [0, 0.12, 0])), l * (0.72 + r() * 0.14), depth - 1);
  };
  for (let i = 0; i < 3; i++) fork(base, norm(add([0, 0.85, 0], polar(i * 2.1 + 0.4, 0), 0.9)), 1.25, 2);
  sk.thicken(0.15, 0.034);
  sk.draw(g, { sides: (q) => (f === 0 ? (q > 0.09 ? 6 : 4) : f === 1 ? 4 : 3), minR: 0, thin: f === 2 ? 0.045 : 0, skip: f === 0 ? 1 : 2, smooth: f ? undefined : 0.075, layer: L.smooth, tint: [0.78, 0.77, 0.74] }, 1.5);
  const pads: Pad[] = tips.map((t) => ({ c: add(sk.nodes[t.i].p, t.d, 0.1), r: 0.42, h: 0.3, sway: sk.sway(t.i, 1.5) * 0.35 })), mid: V = [0, 1.6, 0];
  pads.forEach((p, k) => {
    const shade = (q: V) => norm(add(norm(add(sub(q, p.c), [0, 0.25, 0])), norm(sub(q, mid)), 0.7)), n = [12, 7, 3][f], v = 0.88 + r() * 0.26;
    for (let i = 0; i < n; i++) { const a = i * GOLD + k, el = lerp(1.0, -0.15, i / n), big = [1, 1.25, 1.7][f]; g.card(p.c, polar(a, el), polar(a + PI, PI / 2 - Math.max(el, 0)), 0.5 * big, 0.2 * big, { layer: L.frangi, uv: [0.02, 0, 0.48, 1], segs: f === 0 ? 2 : 1, droop: 0.6, fold: f === 0 ? 0.25 : 0, sway: p.sway, flutter: 0.5, tint: [v, v * 1.04, v * 0.9], shade }); }
    if (k % 5 < 3) for (let i = 0; i < (f === 2 ? 1 : 2); i++) g.card(add(p.c, [0, 0.05, 0]), polar(k + i * 2.4, 0.9), polar(k + i * 2.4 + PI, 0.7), 0.44, 0.3, { layer: L.frangi, uv: [0.54, 0, 0.98, 1], sway: p.sway, flutter: 0.5, tint: [1.12, 1.1, 1.05], shade });
  });
  g.light(pads, 0.9, 0.2); return g;
}
/** The skin of a low bush: sprays that lie on a lumpy dome like shingles and lift their tips off it. way 1 = they grow up over it, -1 = they nod down and out. */
function mound(g: Geo, r: R, f: Fine, o: { n: number; R: number; H: number; y: number; at?: number; len: number; wid: number; layer: number; way: number; lift: number; droop?: number; segs?: number; ao?: number; tint: () => V }) {
  const seed = r() * 7;
  for (let i = 0; i < o.n; i++) {
    const az = i * GOLD + (r() - 0.5) * 0.7, th = Math.acos(1 - (i + 0.5) / o.n * 1.12), lump = (o.at ?? 1) * (1 + 0.13 * Math.sin(az * 3 + seed) + 0.09 * Math.sin(az * 5 - th * 4 + seed) + (r() - 0.5) * 0.16), out: V = [Math.sin(th) * Math.sin(az), Math.cos(th), Math.sin(th) * Math.cos(az)];
    const p: V = [out[0] * o.R * lump, o.y + out[1] * o.H * lump, out[2] * o.R * lump], along = polar(az + (o.way > 0 ? PI : 0) + (r() - 0.5) * 1.8, o.way * th), d = norm(add([along[0], along[1], along[2]], out, o.lift * (0.6 + r() * 0.8))), l = o.len * (0.75 + r() * 0.5);
    g.card(add(p, d, -l * 0.5), d, norm(add(out, polar(r() * 7, r() - 0.5), 0.45)), l, o.wid * (0.8 + r() * 0.4), { layer: o.layer, segs: o.segs ?? 1, fold: f ? 0 : 0.2, droop: o.droop ?? 0, sway: 0.03, flutter: 0.35, ao: o.ao ?? 1, tint: o.tint(), shade: (q) => norm(add([q[0] / o.R, (q[1] - o.y) / o.H + 0.25, q[2] / o.R], out, 0.5)) });
  }
}
const lie = (g: Geo) => { for (let i = g.count - 1; i >= 0; i--) if (g.p[i * 3 + 1] < 0.02) g.p[i * 3 + 1] = 0.02; }; // nothing under the grass
const leafy = (r: R, k: number) => (): V => { const v = k * (0.78 + r() * 0.44), y = r() * 0.24; return [v * (0.94 + y), v, v * (0.95 - y * 0.6)]; };
/** Shrub: a rounded clump, some red flower heads (ixora). */
function shrub(f: Fine) {
  const g = new Geo(), r = rng(61), base = { R: 0.72, H: 0.66, y: 0.36, way: 1, layer: L.shrub, len: [0.46, 0.54, 0.7][f], wid: [0.44, 0.52, 0.68][f] };
  mound(g, r, f, { ...base, n: [16, 12, 7][f], at: 0.66, lift: 0.3, ao: 0.45, tint: leafy(r, 0.75) }); mound(g, r, f, { ...base, n: [60, 42, 24][f], lift: 0.55, tint: leafy(r, 1.05) });
  if (f < 2) mound(g, r, f, { ...base, n: 11, at: 1.12, len: 0.17, wid: 0.17, layer: L.flame, lift: 1, tint: () => [1.05, 0.62, 0.7] });
  lie(g); g.light([{ c: [0, 0.42, 0], r: 0.62, h: 0.5, sway: 0 }], 1.5, 0.2); return g;
}
/** Bougainvillea on a grass verge: a leafy mound, its skin of flowering canes that nod outwards, green showing between them. */
function bougainvillea(f: Fine) {
  const g = new Geo(), r = rng(71), base = { R: 0.78, H: 0.58, y: 0.3 }, pink = (): V => { const v = 0.6 + r() * 0.5; return [v, v * (0.8 + r() * 0.6), v * (0.85 + r() * 0.3)]; };
  mound(g, r, f, { ...base, n: [34, 24, 14][f], at: 0.8, way: 1, layer: L.shrub, len: [0.46, 0.55, 0.7][f], wid: [0.44, 0.52, 0.66][f], lift: 0.7, ao: 0.7, tint: leafy(r, 1) });
  mound(g, r, f, { ...base, n: [52, 34, 22][f], way: -1, layer: L.bougain, len: [0.5, 0.58, 0.7][f], wid: [0.36, 0.44, 0.58][f], lift: 0.55, droop: 0.7, segs: [3, 2, 2][f], tint: pink });
  mound(g, r, f, { ...base, n: [12, 8, 5][f], at: 1.02, way: 1, layer: L.bougain, len: 0.5, wid: 0.26, lift: 1.1, droop: 1.3, segs: [3, 2, 2][f], tint: pink }); // long shoots that break the outline
  lie(g); g.light([{ c: [0, 0.36, 0], r: 0.66, h: 0.44, sway: 0 }], 1.4, 0.24); return g;
}
/** Hedge: 1 m of clipped hedge running along X, 0.95 high, 0.62 deep. A solid leafy block with loose leaves so that its edges are not ruled. */
function hedge(f: Fine) {
  const g = new Geo(), r = rng(83), H = 0.92, D = 0.29, b = 0.06, ring: [number, number, number, number][] = [[D * 1.02, 0, 1, 0.05], [D, H - b, 1, 0.25], [D - b, H, 0.4, 1], [-D + b, H, -0.4, 1], [-D, H - b, -1, 0.25], [-D * 1.02, 0, -1, 0.05]];
  for (let k = 0; k < 5; k++) {
    const [z0, y0, n0, m0] = ring[k], [z1, y1, n1, m1] = ring[k + 1], l = Math.hypot(z1 - z0, y1 - y0), a = g.count, v0 = k * 0.37;
    for (const [x, z, y, nz, ny, v] of [[-0.5, z0, y0, n0, m0, v0], [0.5, z0, y0, n0, m0, v0], [-0.5, z1, y1, n1, m1, v0 + l], [0.5, z1, y1, n1, m1, v0 + l]]) g.vert([x, y, z], norm([0, ny, nz]), x, v, L.hedge, 0, 0, [1, 1, 1], 1, y < 0.1 ? 0.35 : k === 2 ? 1 : 0.8);
    g.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  for (const s of [-1, 1]) { const a = g.count; for (const [z, y] of [[-D, 0], [D, 0], [D, H - b], [D - b, H], [-D + b, H], [-D, H - b]]) g.vert([s * 0.49, y, z], [s, 0.1, 0], z, y, L.hedge, 0, 0, [0.9, 0.9, 0.9], 1, y < 0.1 ? 0.35 : 0.8); g.i.push(a, a + 1, a + 2, a, a + 2, a + 5, a + 5, a + 2, a + 3, a + 5, a + 3, a + 4); }
  for (let i = 0; i < [70, 30, 0][f]; i++) {
    const side = i % 5, x = (r() - 0.5) * 0.96, top = side < 2, z = top ? (r() - 0.5) * 2 * D : side % 2 ? D : -D, y = top ? H : 0.06 + r() * (H - 0.06), out: V = top ? [0, 1, 0] : [0, 0.15, Math.sign(z)], d = norm(add(out, polar(r() * 7, (r() - 0.5) * 2), 0.9)), k = 0.9 + r() * 0.25;
    g.card(add([x, y, z], out, -0.05), d, norm(add(out, polar(r() * 7, r()), 0.8)), 0.16, 0.16, { layer: L.shrub, tint: [k, k, k], sway: 0, flutter: 0.12, shade: () => norm(add(out, d, 0.35)), ao: top ? 1 : lerp(0.5, 0.95, y / H) });
  }
  return g;
}

export const GROW: Record<FloraKind, (f: Fine) => Geo> = { rain, angsana, tembusu, palm: coconut, royalpalm: royal, traveller, frangipani, flame: flameTree, banana, shrub, bougainvillea, hedge };

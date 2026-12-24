// Street furniture and small props. Items come in per map chunk; every frame the visible ones are written into a few instanced draws.
// Heading of signals: the lamps look along h, so they speak to traffic driving along h + 180 degrees. signal_arm reaches to +X (sx = arm length, metres).
import * as THREE from 'three';
import { G, clamp, wrap } from '../core/shared';
import type { Ctx, Quality, System } from '../core/types';
import { picture, unflat } from './flat';
import { part } from './parts';
import { TextSlots } from './props/art';
import { DEFS, POOLS, type Def, type PropKind } from './props/defs';
import { makeProps } from './props/make';
import { FX, fxMaterial, glassMaterial, shadowMaterial, solidMaterial, uCut } from './props/material';
export type { PropKind } from './props/defs';

export interface PropItem { x: number; y: number; z: number; h: number; sx?: number; sy?: number; sz?: number; seed?: number; text?: string; node?: number /* RoadNode index for signals */; link?: number /* index in world.links for signal_ped */ }
export interface PropRef { hide(): void; show(): void; set(x: number, y: number, z: number, h: number): void; kick(vx: number, vz: number): void /* knocked over: flies, tumbles, fades after 6 s, returns when its chunk reloads */ }
export interface Props extends System {
  group: THREE.Group;
  setChunk(key: string, kind: PropKind, items: PropItem[]): PropRef[]; dropChunk(key: string): void;
  radius: Partial<Record<PropKind, number>>;  // collision radius in metres for solid ones
  soft: Set<PropKind>;                        // ones a bus can knock over
}

// Long things are solid across their whole length; these radii are half their depth.
const RADIUS: Partial<Record<PropKind, number>> = { lamp: 0.2, lamp_double: 0.2, signal: 0.15, signal_arm: 0.22, signal_ped: 0.14, shelter: 1.1, stop_pole: 0.12, bin: 0.26, railing: 0.1, bollard: 0.1, barrier: 0.1, erp: 0.35, bench: 0.35, street_sign: 0.1, dir_sign: 0.4, bridge_span: 0.42, bridge_stairs: 1.1, linkway: 0.12, mrt: 3.2, taxi_stand: 0.9, stall: 1.3, kopi_table: 0.75, cart: 0.9, vending: 0.5, postbox: 0.35, bike_rack: 0.8, planter: 0.45, cone: 0.2, works_barrier: 0.3 };
const SOFT: PropKind[] = ['bin', 'cone', 'bollard', 'street_sign', 'railing', 'barrier', 'stop_pole', 'kopi_table', 'works_barrier', 'bench', 'postbox', 'bike_rack', 'planter', 'vending', 'signal_ped', 'signal', 'signal_arm', 'lamp', 'lamp_double'];
const FINDS = new Set<PropKind>(['token', 'tissue', 'kopi_bag', 'ticket']), ANIMALS = new Set<PropKind>(['cat', 'otter', 'mynah']), SIGNALS = new Set<PropKind>(['signal', 'signal_arm']);
const SIZED = new Set<PropKind>(['erp', 'signal_arm', 'zone']); // sx, sz are metres here, not a scale
const ONE_SIZE = new Set<PropKind>(['dir_sign', 'signal', 'barrier', 'bridge_span', 'bridge_stairs']); // the data carries metres (road width, rail length, deck width and height); these models have that size already
/** Things built from equal modules along Z: module length, and an extra model near both ends. */
const MODULE: Partial<Record<PropKind, { len: number; end?: string }>> = { bridge_span: { len: 4, end: 'bridgeColumn' }, linkway: { len: 3 } };

/** Where each model lives, with its bounds. */
interface ModelRef { pool: Pool; v: number; cy: number; r: number; top: number; thin: number }
interface Flight { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; w: THREE.Vector3; t: number; hit: number }
class Item {
  m = new Float32Array(16); hidden = false; fly: Flight | null = null; phase = -1; still = 0; stretch = 0;
  constructor(readonly kind: PropKind, readonly src: PropItem, public x: number, public y: number, public z: number, public h: number, readonly sx: number, readonly sy: number, readonly sz: number, readonly seed: number, readonly near: ModelRef | null, readonly far: ModelRef | null, readonly keys: string[]) { this.place(); }
  place() { const c = Math.cos(this.h), s = Math.sin(this.h), m = this.m, a = SIZED.has(this.kind) ? 1 : this.sx, b = SIZED.has(this.kind) ? 1 : this.sz; m[0] = c * a; m[2] = -s * a; m[5] = this.sy; m[8] = s * b; m[10] = c * b; m[12] = this.x; m[13] = this.y; m[14] = this.z; m[15] = 1; }
}
interface Group { kind: PropKind; def: Def; items: Item[]; x: number; y: number; z: number; r: number; loose: boolean; footed?: boolean }

/** Growing instanced attributes: writes go to plain arrays, one upload per frame of just the used part. */
class Lanes {
  n = 0; cap = 0; arr: Float32Array[] = []; private at: THREE.InstancedBufferAttribute[] = [];
  constructor(private sizes: number[], private attach: (a: THREE.InstancedBufferAttribute[], cap: number) => void, cap: number) { this.grow(cap); }
  private grow(cap: number) {
    const old = this.arr; this.cap = cap; this.arr = this.sizes.map((s, i) => { const a = new Float32Array(cap * s); if (old[i]) a.set(old[i]); return a; });
    this.at = this.arr.map((a, i) => { const b = new THREE.InstancedBufferAttribute(a, this.sizes[i]); b.setUsage(THREE.DynamicDrawUsage); return b; }); this.attach(this.at, cap);
  }
  next(): number { if (this.n >= this.cap) this.grow(this.cap * 2); return this.n++; }
  flush() { this.at.forEach((b, i) => { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * this.sizes[i]); b.needsUpdate = true; }); }
}
class Pool {
  mesh: THREE.InstancedMesh; lanes: Lanes;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, depth: THREE.Material | null) {
    const mesh = this.mesh = new THREE.InstancedMesh(geo, mat, 1); mesh.frustumCulled = false; mesh.boundingSphere = new THREE.Sphere(); mesh.receiveShadow = true;
    if (depth) { mesh.castShadow = true; mesh.customDepthMaterial = depth; }
    this.lanes = new Lanes([16, 4, 4], ([m, p, s]) => { mesh.dispose(); geo.dispose(); mesh.instanceMatrix = m; geo.setAttribute('iP', p); geo.setAttribute('iS', s); }, 16);
  }
  flush() { const n = this.lanes.n; this.mesh.count = n; this.mesh.visible = n > 0; if (n) this.lanes.flush(); this.lanes.n = 0; }
}
/** Unit quads placed by three vec4 lanes: glass and glows. */
class Quads {
  mesh: THREE.Mesh; lanes: Lanes; private geo = new THREE.InstancedBufferGeometry();
  constructor(mat: THREE.Material, order: number) {
    const q = new THREE.PlaneGeometry(1, 1); this.geo.setIndex(q.index); for (const k of ['position', 'normal', 'uv']) this.geo.setAttribute(k, q.getAttribute(k)); this.geo.boundingSphere = new THREE.Sphere();
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
    this.lanes = new Lanes([4, 4, 4], (a) => { this.geo.dispose(); a.forEach((b, i) => this.geo.setAttribute('i' + 'ABC'[i], b)); }, 64);
  }
  add(a0: number, a1: number, a2: number, a3: number, b0: number, b1: number, b2: number, b3: number, c0: number, c1: number, c2: number, c3: number) {
    const i = this.lanes.next() * 4, [A, B, C] = this.lanes.arr; A[i] = a0; A[i + 1] = a1; A[i + 2] = a2; A[i + 3] = a3; B[i] = b0; B[i + 1] = b1; B[i + 2] = b2; B[i + 3] = b3; C[i] = c0; C[i + 1] = c1; C[i + 2] = c2; C[i + 3] = c3;
  }
  flush() { const n = this.lanes.n; this.geo.instanceCount = n; this.mesh.visible = n > 0; if (n) this.lanes.flush(); this.lanes.n = 0; }
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), E = new THREE.Euler(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), C = new THREE.Color();
const noise = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const STATE_COL: Record<number, [number, number, number]> = { 1: [1, 0.1, 0.05], 2: [1, 0.55, 0.05], 3: [0.1, 1, 0.55] };

export function createProps(q: Quality): Props {
  const low = q.tier === 'low', nearDist = low ? 26 : q.tier === 'mid' ? 42 : 65, always = low ? 14 : 38, R = q.detailRadius, group = new THREE.Group(); group.name = 'props'; group.matrixAutoUpdate = false;
  const made = part('props', makeProps), art = picture(made.art, false), text = new TextSlots(low ? 2 : 8), solid = solidMaterial(low, art, text.tex), over = solidMaterial(low, art, text.tex, true), depth = shadowMaterial(); art.anisotropy = low ? 2 : 8;
  const pools: Pool[] = [], models = new Map<string, ModelRef>();
  for (const [name, def] of Object.entries(POOLS)) {
    const { geo, models: list } = made.pools[name], pool = new Pool(unflat(geo), def.over ? over : solid, def.shadow && q.shadowSize ? depth : null); pool.mesh.name = 'props:' + name; pools.push(pool); group.add(pool.mesh);
    list.forEach(({ name: n, ...size }, i) => models.set(n, { pool, v: i, ...size }));
  }
  const glass = new Quads(glassMaterial(), 2), glow = new Quads(fxMaterial(), 3); glass.mesh.name = 'props:glass'; glow.mesh.name = 'props:glow'; group.add(glass.mesh, glow.mesh);

  const chunks = new Map<string, Map<PropKind, Group>>(); let groups: Group[] = [], stale = false; const flying = new Set<Item>();
  const frustum = new THREE.Frustum(), ball = new THREE.Sphere(); let time = 0, night = 0, minute = 0, frame = 0, camX = 0, camY = 0, camZ = 0;

  // The world only says walk / flash / stop. The countdown is the length of the last flash seen on that crossing.
  const walks = new Map<number, { st: string; from: number; len: number; saw: boolean; frame: number }>();
  function walk(ctx: Ctx, link: number): number {
    const l = ctx.world.links[link]; if (!l) return 0; let w = walks.get(link); const first = !w; if (!w) walks.set(link, (w = { st: '', from: 0, len: 9, saw: false, frame: -1 }));
    if (w.frame !== frame) { w.frame = frame; const st = ctx.world.walkState(l); if (st !== w.st) { if (w.st === 'flash' && w.saw && time - w.from > 2) w.len = time - w.from; if (st === 'flash') { w.from = time; w.saw = !first; } w.st = st; } }
    return w.st === 'walk' ? 1 : w.st === 'flash' ? 2 + clamp(Math.ceil(w.len - (time - w.from)), 0, 99) : 0;
  }

  function put(it: Item, ref: ModelRef, m: ArrayLike<number>, state: number, s0 = -1, s1 = -1, s2 = -1, s3 = -1) {
    const L = ref.pool.lanes, i = L.next(), [A, P, S] = L.arr; A.set(m, i * 16); const k = i * 4; P[k] = it.seed; P[k + 1] = state; P[k + 2] = ref.v; P[k + 3] = it.stretch; S[k] = s0; S[k + 1] = s1; S[k + 2] = s2; S[k + 3] = s3;
  }
  const tilted = (x: number, y: number, z: number, h: number, pitch: number, s: number) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set(pitch, h, 0, 'YXZ')), SC.setScalar(s)).elements;

  function draw(it: Item, def: Def, ctx: Ctx) {
    if (it.hidden) return;
    const dx = it.x - camX, dy = it.y - camY, dz = it.z - camZ, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > def.max * R && !it.fly) return;
    const ref = it.near; if (ref && d > always) { ball.center.set(it.x, it.y + ref.cy * it.sy, it.z); ball.radius = (ref.r + it.stretch) * Math.max(it.sx > 3 ? 1 : it.sx, it.sy, 1) + 1.5; if (!frustum.intersectsSphere(ball)) return; }
    const { kind, h, seed } = it, cs = Math.cos(h), sn = Math.sin(h); const grow = FINDS.has(kind) ? 1 + clamp((d - 10) / 50, 0, 1) * 1.6 : 1; // things to find swell and shine more with distance, to be seen from 60 m
    let state = 0, col: [number, number, number] | null = null, x = it.x, y = it.y, z = it.z, turn = h;
    if (it.fly) { const f = it.fly, s = f.t > 6 ? Math.max(0.001, 1 - (f.t - 6) / 0.6) : 1; V2.set(0, -ref!.top / 2, 0).applyQuaternion(f.q).multiplyScalar(s).add(f.p); put(it, ref!, M.compose(V2, f.q, SC.setScalar(s)).elements, kind === 'signal_ped' ? 0 : 1); if (f.t - f.hit < 0.9) puff(f.p.x, f.p.y, f.p.z, f.t - f.hit, seed); return; }
    if (kind === 'zone') { zone(it, sn, cs); return; }
    if (ref) {
      const far = it.far && d > def.lod * nearDist ? it.far : null; let m: ArrayLike<number> = it.m, a = -1, b = -1, c = -1, w = -1;
      if (SIGNALS.has(kind)) { const s = ctx.world.signalState(it.src.node ?? 0, wrap(h + Math.PI)); state = s === 'red' ? 1 : s === 'amber' ? 2 : 3; col = STATE_COL[state]; }
      else if (kind === 'signal_ped') { state = walk(ctx, it.src.link ?? -1); col = STATE_COL[state === 0 ? 1 : 3]; }
      else if (FINDS.has(kind)) { turn = time * 1.25 + seed * 6; y += (0.98 + 0.09 * Math.sin(time * 1.9 + seed * 6)) * it.sy * grow; m = tilted(x, y, z, turn, 0, it.sy * grow); }
      else if (kind === 'mynah') { const T = time / 1.7 + seed * 50, k = Math.floor(T), f = T - k, spot = (n: number, o: number) => (noise(n * 3.1 + seed * 91 + o) - 0.5) * 1.5, u = Math.min(1, f / 0.42), x0 = spot(k, 0), z0 = spot(k, 7), x1 = spot(k + 1, 0), z1 = spot(k + 1, 7); // two hops to a new spot, then a peck
        x += x0 + (x1 - x0) * u; z += z0 + (z1 - z0) * u; turn = Math.atan2(x1 - x0, z1 - z0); m = tilted(x, y + 0.055 * Math.abs(Math.sin(u * Math.PI * 2)), z, turn, f > 0.55 && f < 0.85 && noise(k + seed * 9) > 0.35 ? 0.75 * Math.abs(Math.sin((f - 0.55) * 20.9)) : 0, it.sy); }
      else if (kind === 'otter') { it.still += 1; if (it.still > 8) it.phase = -1; state = it.phase; }
      if (it.keys.length && !far) { if (it.keys[0] && d < 55) a = text.get('tall', it.keys[0], d); if (it.keys[1] && d < 75) b = text.get('strip', it.keys[1], d); if (it.keys[2] && d < 24) c = text.get('strip', it.keys[2] + '|' + minute, d); if (it.keys[3] && d < 170) w = text.get('wide', it.keys[3], d); }
      put(it, far ?? ref, m, state, a, b, c, w);
      if (def.shade && d < (low ? 30 : 60)) { const sh = def.shade, o = sh[2] ?? 0, lift = kind === 'mynah' || kind === 'otter' || kind === 'cat' ? 0.008 : 0.012; glow.add(x + sn * o, it.y + lift, z + cs * o, FX.SHADE, turn, sh[0] * it.sx, sh[1] * it.sx, 0, 0, 0, 0, 0.42); }
      if (def.panes && !far) for (const p of def.panes) { C.setHex(p[8]); glass.add(x + p[0] * cs + p[2] * sn, y + p[1], z - p[0] * sn + p[2] * cs, p[7], h + p[5], p[3], p[4], p[6], C.r, C.g, C.b, p[9]); }
      if (col) lampHalo(it, state, col, sn, cs, d);
      if (kind === 'works_barrier' && (time * 0.9 + seed) % 1 < 0.45) glow.add(x + 0.8 * cs, y + 1.33, z - 0.8 * sn, FX.HALO, 0, 1.3, 1.3, 0, 1, 0.6, 0.1, 0.25 + 0.6 * night);
    }
    if (def.glow) for (const g of def.glow) {
      const I = (g.day + (g.night - g.day) * night) * (1 + (grow - 1) * 1.6); if (I < 0.01 || (g.near && d > g.near) || (d > R * (low ? 0.6 : 1.2) && (g.t === FX.POOL || g.t === FX.RECT))) continue;
      const big = g.t === FX.HALO ? 1 + d / 140 : grow; // far lamps stay visible as points of light
      glow.add(it.x + (g.x * cs + g.z * sn) * it.sx, it.y + g.y * it.sy * grow, it.z + (-g.x * sn + g.z * cs) * it.sz, g.t, h, g.w * big, g.h * big, seed, g.col[0], g.col[1], g.col[2], I);
    }
  }
  function lampHalo(it: Item, state: number, col: [number, number, number], sn: number, cs: number, d: number) {
    const I = 0.12 + 0.75 * night, w = (it.kind === 'signal_ped' ? 0.8 : 1.6) * (1 + d / 60), at = (lx: number, ly: number, lz: number) => glow.add(it.x + lx * cs + lz * sn, it.y + ly, it.z - lx * sn + lz * cs, FX.HALO, 0, w, w, 0, col[0], col[1], col[2], I);
    if ((camX - it.x) * sn + (camZ - it.z) * cs < 0) return; // seen from behind: no light
    if (it.kind === 'signal_ped') at(0, state ? 2.42 : 2.75, 0.3); else { const o = 0.32 - (state - 1) * 0.32; at(0, 3.08 + o, 0.36); if (it.kind === 'signal_arm') at(5.2 + it.stretch * 0.95, 5.95 + o, 0.32); }
  }
  function puff(x: number, y: number, z: number, age: number, seed: number) { const s = 0.8 + age * 2.2; glow.add(x, y, z, FX.PUFF, 0, s, s, seed * 9, 0.62, 0.58, 0.52, 0.5 * (1 - age / 0.9)); }
  function zone(it: Item, sn: number, cs: number) {
    const w = it.sx, l = it.sz, I = 0.95 - 0.35 * night, hi = 0.75 * it.sy, side = (lx: number, lz: number, ry: number, len: number) => glow.add(it.x + lx * cs + lz * sn, it.y + 0.03, it.z - lx * sn + lz * cs, FX.WALL, it.h + ry, len, hi, it.seed, 1, 0.62, 0.05, I * 0.55);
    glow.add(it.x, it.y + 0.05, it.z, FX.ZONE, it.h, w, l, it.seed, 1, 0.62, 0.03, I); side(0, l / 2, 0, w); side(0, -l / 2, 0, w); side(w / 2, 0, Math.PI / 2, l); side(-w / 2, 0, Math.PI / 2, l);
  }

  function fly(it: Item, dt: number, ctx: Ctx) {
    const f = it.fly!, ref = it.near!; f.t += dt; if (f.t > 6.6) { it.fly = null; it.hidden = true; flying.delete(it); return; }
    f.v.y -= 9.8 * dt; f.p.addScaledVector(f.v, dt); const sp = f.w.length(); if (sp > 1e-3) f.q.premultiply(Q.setFromAxisAngle(V.copy(f.w).divideScalar(sp), sp * dt)).normalize();
    const up = V2.copy(UP).applyQuaternion(f.q), lean = Math.abs(up.y), rest = Math.max(0.03, ref.thin * (1 - lean) + (ref.top / 2) * lean), floor = (f.p.y - it.y < 3 ? ctx.world.groundY(f.p.x, f.p.z, f.p.y) : it.y) + rest;
    if (f.p.y < floor) { f.p.y = floor; if (f.v.y < -1.2) { f.hit = f.t; f.v.y *= -0.34; } else f.v.y = 0; const k = Math.exp(-2.6 * dt - (f.v.y > 0 ? 0.25 : 0)); f.v.x *= k; f.v.z *= k; f.w.multiplyScalar(Math.exp(-4 * dt)); // settle onto its side
      V.set(up.x, 0, up.z); if (V.lengthSq() > 1e-4) f.q.premultiply(Q.identity().slerp(Q2.setFromUnitVectors(up, V.normalize()), Math.min(1, dt * 5))); }
  }
  function flee(it: Item, vx: number, vz: number) { // animals are never hit: they dart off
    const a = Math.atan2(vx, vz) + (noise(it.seed * 77) > 0.5 ? 1.2 : -1.2); run.set(it, { a, t: 0 });
  }
  const run = new Map<Item, { a: number; t: number }>();

  /** The map gives bridge decks, not their columns: none may stand on a lane (medians are fine), nor two in one spot where decks meet. */
  function foot(g: Group, ctx: Ctx) {
    g.footed = true; const column = models.get('bridgeColumn')!, stood: Item[] = [];
    for (const it of g.items) { if (it.near !== column) continue; const e = ctx.world.nearestEdge(it.x, it.z, 20); it.hidden = (!!e && e.dist < e.edge.width / 2 + 0.4) || stood.some((o) => Math.hypot(o.x - it.x, o.z - it.z) < 4); if (!it.hidden) stood.push(it); }
  }
  function rebuild() { groups = []; for (const c of chunks.values()) for (const g of c.values()) groups.push(g); stale = false; }

  const api: Props = {
    group, radius: RADIUS, soft: new Set(SOFT),
    setChunk(key, kind, items) {
      let c = chunks.get(key); if (!c) chunks.set(key, (c = new Map())); const def = DEFS[kind], out: PropRef[] = [], all: Item[] = [], mod = MODULE[kind];
      const pick = (n: string | undefined) => (n ? models.get(n)! : null); const g: Group = { kind, def, items: all, x: 0, y: 0, z: 0, r: 0, loose: false };
      for (const [n, src] of items.entries()) {
        const seed = src.seed === undefined ? noise(src.x * 1.7 + src.z * 3.1 + n) : src.seed > 1 || src.seed < 0 ? noise(src.seed) : src.seed, one = ONE_SIZE.has(kind), sx = one ? 1 : src.sx ?? (kind === 'erp' ? 10 : kind === 'signal_arm' ? 5.5 : kind === 'zone' ? 3 : 1), sy = one ? 1 : src.sy ?? 1, sz = src.sz ?? (kind === 'zone' ? 12 : 1), t = src.text ?? '';
        const keys = !t ? [] : kind === 'stop_pole' ? ['T' + t] : kind === 'shelter' ? ['T' + t, 'N' + t.split('|').slice(0, 2).join('|'), t.split('|')[2] ? 'A' + t.split('|')[2] : ''] : kind === 'street_sign' ? ['', 'S' + t] : kind === 'mrt' ? ['', 'M' + t] : kind === 'dir_sign' ? ['', '', '', 'W' + t] : [];
        const near = pick(typeof def.near === 'string' ? def.near : def.near[seed < 0.5 ? 0 : 1]), mine: Item[] = [], make = (x: number, z: number, model: ModelRef | null, farRef: ModelRef | null, len: number) => { const it = new Item(kind, src, x, src.y, z, src.h, sx, sy, len, mod ? noise(seed * 99 + mine.length) : seed, model, farRef, keys); if (kind === 'erp') it.stretch = (sx - 10) / 2; if (kind === 'signal_arm') it.stretch = sx - 5.5; mine.push(it); };
        if (mod) {
          const len = src.sz ?? mod.len, k = Math.max(1, Math.round(len / mod.len)), each = len / k, sn = Math.sin(src.h), cs = Math.cos(src.h);
          for (let i = 0; i < k; i++) { const o = (i + 0.5) * each - len / 2; make(src.x + sn * o, src.z + cs * o, near, pick(def.far), each / mod.len); }
          if (mod.end) for (const s of [-1, 1]) { const o = s * Math.max(0, len / 2 - 0.6); make(src.x + sn * o, src.z + cs * o, pick(mod.end), null, 1); }
        } else make(src.x, src.z, near, pick(def.far), sz);
        all.push(...mine);
        out.push({
          hide() { for (const it of mine) it.hidden = true; }, show() { for (const it of mine) it.hidden = false; g.footed = false; },
          set(x, y, z, h) { g.loose = true; const it = mine[0], step = Math.hypot(x - it.x, z - it.z), ox = x - it.x, oy = y - it.y, oz = z - it.z; if (step > 1e-4) { it.phase = Math.max(0, it.phase) + step * 9; it.still = 0; } for (const p of mine) { p.x += ox; p.y += oy; p.z += oz; p.h = h; p.place(); } },
          kick(vx, vz) {
            const it = mine[0]; if (it.hidden || it.fly || !it.near) return; if (ANIMALS.has(kind)) { g.loose = true; flee(it, vx, vz); return; }
            const v = Math.hypot(vx, vz), k = v > 14 ? 14 / v : 1, s = Math.max(1, v * k); g.loose = true; flying.add(it);
            it.fly = { p: new THREE.Vector3(it.x, it.y + it.near.top / 2, it.z), v: new THREE.Vector3(vx * k * 1.05 + (noise(seed) - 0.5) * 2, 1.6 + s * 0.28, vz * k * 1.05 + (noise(seed + 5) - 0.5) * 2), q: new THREE.Quaternion().setFromAxisAngle(UP, it.h), w: new THREE.Vector3(vz, (noise(seed + 9) - 0.5) * 6, -vx).multiplyScalar((k * 0.9) / Math.max(0.5, it.near.top * 0.7)), t: 0, hit: 0 };
          },
        });
      }
      const n = all.length || 1; for (const it of all) { g.x += it.x / n; g.y += it.y / n; g.z += it.z / n; } for (const it of all) g.r = Math.max(g.r, Math.hypot(it.x - g.x, it.y - g.y, it.z - g.z) + (it.near ? it.near.r + it.near.cy : Math.max(it.sx, it.sz)) + Math.max(0, it.stretch) + 2);
      if (def.max > 4) g.r += 40; // the beacon's shaft is tall
      for (const it of c.get(kind)?.items ?? []) { flying.delete(it); run.delete(it); } c.set(kind, g); stale = true; return out;
    },
    dropChunk(key) { for (const g of chunks.get(key)?.values() ?? []) for (const it of g.items) { flying.delete(it); run.delete(it); } chunks.delete(key); stale = true; },
    update(dt, ctx) {
      if (stale) rebuild(); const cam = ctx.camera; cam.updateMatrixWorld(); frustum.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); V.setFromMatrixPosition(cam.matrixWorld); camX = V.x; camY = V.y; camZ = V.z; uCut.value = clamp(camY - ctx.world.groundY(camX, camZ, camY) - 3.8, 0, 1);
      time = ctx.time; night = G.uNight.value; minute = Math.floor(time / 20); frame++;
      for (const it of flying) fly(it, dt, ctx);
      for (const [it, r] of run) { r.t += dt; const v = Math.min(5.5, r.t * 14); it.x += Math.sin(r.a) * v * dt; it.z += Math.cos(r.a) * v * dt; it.y = it.kind === 'mynah' ? it.y + 3.2 * dt : ctx.world.groundY(it.x, it.z, it.y) + (it.kind === 'cat' ? 0.16 * Math.abs(Math.sin(r.t * 11)) : 0); it.h = r.a; it.phase = Math.max(0, it.phase) + v * dt * 9; it.still = 0; it.place(); if (r.t > 4) { it.hidden = true; run.delete(it); } }
      for (const g of groups) {
        if (g.kind === 'bridge_span' && !g.footed) foot(g, ctx);
        if (!g.loose) { const d = Math.hypot(g.x - camX, g.y - camY, g.z - camZ) - g.r; if (d > g.def.max * R) continue; if (d > always) { ball.center.set(g.x, g.y, g.z); ball.radius = g.r; if (!frustum.intersectsSphere(ball)) continue; } }
        for (const it of g.items) draw(it, g.def, ctx);
      }
      for (const p of pools) p.flush(); glass.flush(); glow.flush(); text.flush(ctx.renderer, low ? 1 : 2);
    },
    dispose() { for (const p of pools) { p.mesh.geometry.dispose(); p.mesh.dispose(); } for (const s of [glass, glow]) { s.mesh.geometry.dispose(); (s.mesh.material as THREE.Material).dispose(); } solid.dispose(); over.dispose(); depth.dispose(); art.dispose(); text.dispose(); group.removeFromParent(); },
  };
  return api;
}

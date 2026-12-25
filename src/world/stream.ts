// Keeps the city around the player loaded: asks the workers for chunks, puts the answers in the scene a little at a time, throws far ones away.
import * as THREE from 'three';
import type { Ctx, LandmarkDef, Quality, RoadEdge, Tier } from '../core/types';
import { link, linked } from './warm';
import { createBuildingMaterials, toGeometry, type GeoArrays } from './buildings/index';
import { FLORA, createFlora, type Flora, type FloraKind } from './flora';
import { createDress } from './ground/dress';
import { createGround } from './groundMaterials';
import { createProps, type PropItem, type PropKind, type PropRef, type Props } from './props';
import { FAR_SHADOW_LAYER } from './sky';
import { createWater } from './water';
import { createEdge } from './edge';
import type { CityWorld } from './world';
import type { Chunks } from './chunks';
import { owner } from './load';

const CH = 400;
export interface SoftProp { x: number; z: number; r: number; kind: PropKind; ref: PropRef; down: boolean }
export interface Stream {
  group: THREE.Group; readonly flora: Flora; readonly props: Props;
  /** One small mesh per material of the streets, to link the shaders before there are streets. */
  samples: THREE.Object3D;
  /** Ask the workers for the first chunks. */
  ask(x: number, z: number, heading: number): void;
  /** Build one landmark that is close enough for its full model; false = none left. */
  landmark(x: number, z: number): boolean;
  /** Trees and street furniture: once their parts are made. Until then the answers of the workers wait. */
  plant(): void;
  update(dt: number, ctx: Ctx, x: number, z: number, heading: number): void;
  /** Ground, solids and shells within `r` metres are in place. */
  ready(x: number, z: number, r?: number): boolean;
  /** 0..1 over the chunks wanted near the player */
  progress(x: number, z: number): number;
  soft(x: number, z: number, r: number, fn: (p: SoftProp) => void): void;
  onChange(fn: () => void): void;
  eager: boolean;                           // loading screen up: work as fast as possible
  live: boolean;                            // the picture is on the screen: small steps, and new models show once their shaders are linked
  stats: { ground: number; shells: number; far: number; detail: number; landmarks: number; queue: number; inflight: number };
}
type Msg = { type: string; key: string; ox: number; oz: number; n: number; res: number; grid: Uint8Array; solids: Float32Array; posts: Float32Array; geo: Record<string, GeoArrays> | GeoArrays | null; trees: Record<string, Float32Array>; props: Record<string, PropItem[]>; qx?: number; qz?: number; none?: boolean; failed?: boolean; tall?: number; message?: string };
type State = 'asked' | THREE.Mesh | THREE.Group | null;
/** Metres beyond which a ground layer is not worth drawing. */
const REACH: Record<string, Record<Tier, number>> = { paint: { low: 260, mid: 520, high: 800 }, kerb: { low: 180, mid: 380, high: 560 }, lanes: { low: 160, mid: 420, high: 700 }, iron: { low: 0, mid: 60, high: 110 } };

export function createStream(q: Quality, r: THREE.WebGLRenderer, world: CityWorld, landmarks: LandmarkDef[], { workers, keys: names }: Chunks, onReady: () => void): Stream {
  const group = new THREE.Group(); group.name = 'city'; const { plan: seen, ...ground } = createGround(q, r), dress = createDress(q, { plan: seen, ...ground }, world), mats: Record<string, THREE.Material> = { ...ground, water: createWater(q) }, bm = createBuildingMaterials(q, r); let flora: Flora | null = null, props!: Props; group.add(dress.group, createEdge(world, mats.water));
  const skip = landmarks.flatMap((l) => l.replaces), busy = workers.map(() => 0); let keys = new Set<string>();
  const recs: number[] = []; for (const e of world.edges as RoadEdge[]) { let h = 0; for (const c of e.name) h = (h * 31 + c.charCodeAt(0)) | 0; recs.push(e.ma, e.mb, e.width, e.lanesF, e.lanesB, e.cls, ((h >>> 5) % 100) / 130, e.pts.length, ...e.pts); }
  const { minX, minZ } = world.bounds, inbox: Msg[] = [], listeners: (() => void)[] = [];
  workers.forEach((w, i) => { const data = Float32Array.from(recs); w.postMessage({ type: 'init', tier: q.tier, skip, bounds: world.bounds }); w.postMessage({ type: 'roads', data }, [data.buffer]); w.onmessage = (e: MessageEvent<Msg>) => { const m = e.data; if (m.key) { busy[i]--; inbox.push(m); } }; w.onerror = (e) => console.error('chunk worker', e.message); });
  void names.then((k) => { keys = new Set(k); onReady(); });
  const G = new Map<string, { g: THREE.Group; x: number; z: number } | 'asked'>(), SH = new Map<string, State>(), FAR = new Map<string, State>(), DT = new Map<string, State>(), softs = new Map<string, SoftProp[]>();
  const marks = landmarks.map((d) => ({ d, near: null as THREE.Object3D | null, far: null as THREE.Object3D | null }));
  const RG = q.tier === 'low' ? 700 : q.tier === 'mid' ? 1000 : 1400, RS = q.drawDistance, RF = q.tier === 'low' ? 2600 : 5200, TALL = q.tier === 'low' ? 60 : 34, RL = q.tier === 'low' ? 650 : 1100;
  const near = (key: string, x: number, z: number) => { const [i, j] = key.split('_').map(Number), x0 = minX + i * CH, z0 = minZ + j * CH; return Math.hypot(Math.max(x0 - x, 0, x - x0 - CH), Math.max(z0 - z, 0, z - z0 - CH)); };
  const ask = (type: string, key: string, more = {}) => { const w = owner(key, workers.length); busy[w]++; workers[w].postMessage({ type, key, ...more }); };
  const free = (o: State) => { if (o && o !== 'asked') { group.remove(o); (o as THREE.Mesh).geometry?.dispose(); } };
  const mesh = (g: GeoArrays, m: THREE.Material, ox: number, oz: number, cast: boolean) => { const o = new THREE.Mesh(toGeometry(g), m); o.position.set(ox, 0, oz); o.castShadow = cast; o.receiveShadow = true; o.matrixAutoUpdate = false; o.updateMatrix(); if (cast) o.layers.enable(FAR_SHADOW_LAYER); group.add(o); return o; };
  const colours = (g: GeoArrays) => { const t = toGeometry({ position: g.position, normal: g.normal, index: g.index }); if (g.color) t.setAttribute('color', new THREE.BufferAttribute(g.color as Uint8Array, 3, true)); return t; };

  /** Solid outline of long things as a row of posts. */
  const along = (p: PropItem, half: number, r0: number, n: number, out: number[], kind: number) => { const c = Math.cos(p.h), s = Math.sin(p.h); for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : -half + (2 * half * i) / (n - 1); out.push(p.x + c * u, p.z - s * u, r0, kind); } };
  function addProps(key: string, all: Record<string, PropItem[]>) {
    const posts: number[] = [], soft: SoftProp[] = [];
    for (const [k, items] of Object.entries(all) as [PropKind, PropItem[]][]) {
      for (const p of items) { const e = world.nearestEdge(p.x, p.z, 1); void e; if (k === 'erp') { p.y = p.sy ?? 0; p.sy = undefined; } else if (k === 'bridge_span' || k === 'bridge_stairs') p.y = 0; }
      const refs = props.setChunk(key, k, items), rad = props.radius[k] ?? 0; if (!rad) continue;
      items.forEach((p, i) => {
        if (props.soft.has(k)) { soft.push({ x: p.x, z: p.z, r: Math.max(rad, 0.25), kind: k, ref: refs[i], down: false }); along(p, k === 'barrier' || k === 'railing' ? 0.8 : 0, Math.max(rad, 0.12), k === 'barrier' || k === 'railing' ? 3 : 1, posts, 2); }
        else if (k === 'shelter') { along(p, 3.6, 0.3, 7, posts, 4); } else if (k === 'mrt') along(p, 2.6, 0.4, 2, posts, 4);
        else if (k === 'erp') along(p, (p.sx ?? 10) / 2, rad, 2, posts, 1); else if (k === 'linkway' || k === 'bridge_stairs' || k === 'bridge_span') { /* walk through; the columns are thin */ } else if (k === 'stall') along(p, 0.9, 0.9, 2, posts, 4); else posts.push(p.x, p.z, rad, 1);
      });
    }
    softs.set(key, soft); world.addPosts(key, Float32Array.from(posts));
  }
  function dropGround(key: string) { dress.drop(key); const o = G.get(key); if (o && o !== 'asked') { group.remove(o.g); o.g.children.forEach((m) => (m as THREE.Mesh).geometry.dispose()); } G.delete(key); for (const k in FLORA) flora!.dropChunk(key + k); props.dropChunk(key); softs.delete(key); world.setChunk(key, null); }
  function take(m: Msg) {
    if (m.type === 'ground') {
      if (G.get(m.key) !== 'asked') return; const g = new THREE.Group(); g.name = 'ground ' + m.key; if (!m.geo) { G.set(m.key, { g, x: 0, z: 0 }); return; }
      for (const [k, a] of Object.entries(m.geo as Record<string, GeoArrays>)) { const mat = k === 'lanes' ? (mats.lanes ?? mats.road) : mats[k], o = new THREE.Mesh(colours(a), mat); o.name = k; o.receiveShadow = k !== 'water'; o.castShadow = k === 'concrete'; if (o.castShadow) o.layers.enable(FAR_SHADOW_LAYER); o.position.set(m.ox, 0, m.oz); o.matrixAutoUpdate = false; o.updateMatrix(); if (k === 'lanes') o.renderOrder = 1; if (k === 'paint') o.renderOrder = 2; g.add(o); }
      group.add(g); G.set(m.key, { g, x: m.ox + CH / 2, z: m.oz + CH / 2 }); world.setChunk(m.key, { ox: m.ox, oz: m.oz, n: m.n, res: m.res, grid: m.grid, solids: m.solids, posts: m.posts }); dress.add(m.key, g, m.solids, m.ox, m.oz, CH);
      for (const [k, a] of Object.entries(m.trees)) flora!.setChunk(m.key + k, k as FloraKind, a); // one kind per key
      addProps(m.key, m.props);
    } else if (m.type === 'shell') { const far = m.tall, map = far ? FAR : SH; if (map.get(m.key) !== 'asked') return; map.set(m.key, m.geo ? mesh(m.geo as GeoArrays, bm.shell, m.ox, m.oz, !far) : null); if (!far) { free(FAR.get(m.key) ?? null); FAR.delete(m.key); } }
    else if (m.type === 'detail') { const k = `${m.key}/${m.qx}${m.qz}`; if (DT.get(k) !== 'asked') return; if (!m.geo) { DT.set(k, null); return; } const o = mesh(m.geo as GeoArrays, bm.detail, m.ox, m.oz, true); if (bm.detailDepth) o.customDepthMaterial = bm.detailDepth; DT.set(k, o); }
    listeners.forEach((f) => f());
  }
  let tick = 0; const stats: Stream['stats'] = { ground: 0, shells: 0, far: 0, detail: 0, landmarks: 0, queue: 0, inflight: 0 };
  const plan = (x: number, z: number, heading: number, eager: boolean) => {
    const fx = Math.sin(heading), fz = Math.cos(heading), want: { d: number; go(): void }[] = [], qr = q.detailRadius;
    for (const key of keys) {
      const d = near(key, x, z), [i, j] = key.split('_').map(Number), cx = minX + (i + 0.5) * CH - x, cz = minZ + (j + 0.5) * CH - z, ahead = (cx * fx + cz * fz) / (Math.hypot(cx, cz) || 1), pr = d * (1.25 - 0.35 * ahead);
      const g = G.get(key); if (d < RG && !g) want.push({ d: pr, go: () => { G.set(key, 'asked'); ask('ground', key); } }); else if (d > RG + 250 && g) dropGround(key);
      const s = SH.get(key); if (d < RS && s === undefined) want.push({ d: pr + 60, go: () => { SH.set(key, 'asked'); ask('shell', key); } }); else if (d > RS + 300 && s !== undefined && s !== 'asked') { free(s); SH.delete(key); }
      if (d >= RS && d < RF && !FAR.has(key) && SH.get(key) === undefined) want.push({ d: pr + 900, go: () => { FAR.set(key, 'asked'); ask('shell', key, { tall: TALL }); } });
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const x0 = minX + i * CH + a * 200, z0 = minZ + j * CH + b * 200, e = Math.hypot(Math.max(x0 - x, 0, x - x0 - 200), Math.max(z0 - z, 0, z - z0 - 200)), k = `${key}/${a}${b}`, c = DT.get(k); if (e < qr && c === undefined) want.push({ d: e + 120, go: () => { DT.set(k, 'asked'); ask('detail', key, { qx: a, qz: b }); } }); else if (e > qr + 120 && c !== undefined && c !== 'asked') { free(c); DT.delete(k); } }
    }
    want.sort((a, b) => a.d - b.d); stats.queue = want.length; const room = workers.length * (eager ? 6 : 3); let fly = busy.reduce((a, b) => a + b, 0); for (const w of want) { if (fly >= room) break; w.go(); fly++; } stats.inflight = fly;
    for (const [, o] of G) if (o !== 'asked') for (const c of o.g.children) { const R = REACH[c.name]; if (R) c.visible = Math.hypot(Math.max(Math.abs(o.x - x) - 200, 0), Math.max(Math.abs(o.z - z) - 200, 0)) < R[q.tier]; }
  };
  const soon = new Set<THREE.Object3D>(); // built, but their shaders are still with the driver
  const landmarkStep = (x: number, z: number, far = true, live?: Ctx) => { // at most one new model per call
    let best: (typeof marks)[number] | null = null, bd = 1e9; for (const m of marks) { const d = Math.hypot(m.d.x - x, m.d.z - z) - m.d.radius, close = d < RL; if (m.near) m.near.visible = close && !soon.has(m.near); if (m.far) m.far.visible = (!close || !m.near || soon.has(m.near)) && !soon.has(m.far); if ((close && !m.near) || (!m.far && !m.near && m.d.far && d < RF)) { const p = close ? d : d + 2000; if (p < bd) { bd = p; best = m; } } }
    const close = bd < RL; if (!best || !(close || far)) return false; try { const o = close ? best.d.build(q) : best.d.far!(); o.position.x += best.d.x; o.position.z += best.d.z; o.traverse((c) => { c.updateMatrix(); c.matrixAutoUpdate = false; if (close && c.castShadow) c.layers.enable(FAR_SHADOW_LAYER); }); group.add(o); o.updateMatrixWorld(true); if (live) { soon.add(o); o.visible = false; link(live.renderer, o, live.camera, live.scene); void linked().then(() => soon.delete(o)); } if (close) { best.near = o; if (best.far && !live) best.far.visible = false; } else best.far = o; stats.landmarks++; listeners.forEach((f) => f()); } catch (e) { console.error('landmark', best.d.id, e); if (close) best.near = new THREE.Group(); else best.far = new THREE.Group(); } return true;
  };
  const samples = new THREE.Group(); { const g = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['color', 3]] as const) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(9), n));
    for (const m of [...Object.values(mats), bm.shell, bm.detail]) { const o = new THREE.Mesh(g, m); o.castShadow = m === mats.concrete || m === bm.shell || m === bm.detail; if (m === bm.detail) o.customDepthMaterial = bm.detailDepth; samples.add(o); } }
  return {
    group, stats, samples, eager: true, live: false, get flora() { return flora!; }, get props() { return props; }, landmark: (x, z) => landmarkStep(x, z, false),
    ask(x, z, heading) { plan(x, z, heading, true); },
    plant() { flora = createFlora(q); props = createProps(q); group.add(flora.group, props.group); },
    onChange(fn) { listeners.push(fn); },
    update(dt, ctx, x, z, heading) {
      tick -= dt; if (tick <= 0 || this.eager) { tick = 0.2; plan(x, z, heading, this.eager); }
      const t0 = performance.now(); let n = 0; inbox.sort((a, b) => (a.type === 'ground' ? 0 : 1) - (b.type === 'ground' ? 0 : 1)); while (flora && inbox.length && (n === 0 || performance.now() - t0 < (this.eager && !this.live ? 30 : 3))) { take(inbox.shift()!); n++; }
      if (n === 0 || this.eager) while (landmarkStep(x, z, true, this.live ? ctx : undefined) && this.eager && !this.live && performance.now() - t0 < 30);
      stats.ground = G.size; stats.shells = SH.size; stats.far = FAR.size; stats.detail = DT.size; flora?.update(dt, ctx); props?.update(dt, ctx); dress.update(dt, ctx);
    },
    ready(x, z, r = 250) { if (!keys.size) return false; for (const k of keys) if (near(k, x, z) < r) { const g = G.get(k), s = SH.get(k); if (!g || g === 'asked' || s === undefined || s === 'asked') return false; } return true; },
    progress(x, z) { if (!keys.size) return 0; let a = 0, b = 0; for (const k of keys) if (near(k, x, z) < 500) { a += 2; const g = G.get(k), s = SH.get(k); if (g && g !== 'asked') b++; if (s !== undefined && s !== 'asked') b++; } return a ? b / a : 1; },
    soft(x, z, r, fn) { const i = Math.floor((x - minX) / CH), j = Math.floor((z - minZ) / CH); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = softs.get(i + a + '_' + (j + b)); if (l) for (const p of l) if (!p.down && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) fn(p); } },
  };
}

// Trees and planting. Every plant is an instance; per plant the CPU picks near mesh, middle mesh or far picture a few times a second,
// and the shaders cross-fade between them by distance every frame, so a change of level never shows as a jump.
import * as THREE from 'three';
import type { Ctx, Quality, System } from '../core/types';
import { unflat } from './flat';
import { grow } from './flora/grow';
import { bakeFar, planFar, type FarSet } from './flora/impostor';
import { depthPass, farMaterial, litterMaterial, proxyShadowMaterial, shadowMaterial, treeMaterial, uAA, uEye, uScan } from './flora/material';
import { CROWNED, type FloraKind } from './flora/species';
import { makeLeafTexture } from './flora/tex';
import { part } from './parts';
import { scans } from './scans';

export type { FloraKind };
/** Metres at scale 1. crown = width across, trunk = radius for collision (0 = nothing to hit). */
export const FLORA: Record<FloraKind, { height: number; crown: number; trunk: number }> = {
  rain: { height: 20, crown: 26, trunk: 0.8 }, angsana: { height: 20, crown: 18, trunk: 0.65 }, tembusu: { height: 19, crown: 12, trunk: 0.5 },
  palm: { height: 12.5, crown: 8.4, trunk: 0.2 }, royalpalm: { height: 18, crown: 7, trunk: 0.3 }, traveller: { height: 8, crown: 8.5, trunk: 0.3 },
  frangipani: { height: 4.8, crown: 5.2, trunk: 0.18 }, flame: { height: 10.5, crown: 15, trunk: 0.42 }, banana: { height: 4.2, crown: 4, trunk: 0.4 },
  shrub: { height: 1.15, crown: 1.5, trunk: 0 }, bougainvillea: { height: 1.1, crown: 2, trunk: 0 }, hedge: { height: 0.95, crown: 1, trunk: 0.32 },
};
export interface Flora extends System {
  group: THREE.Group;
  /** items: x, y, z, scale, yaw repeated. Chunks come and go as the player moves. */
  setChunk(key: string, kind: FloraKind, items: Float32Array): void;
  dropChunk(key: string): void;
}

const KINDS = Object.keys(FLORA) as FloraKind[];
/** Metres at which near gives way to middle, middle to the far picture, and the picture to nothing. */
const reach = (k: FloraKind): [number, number, number] => (k === 'shrub' || k === 'hedge' || k === 'bougainvillea' ? [22, 75, 320] : k === 'frangipani' || k === 'banana' || k === 'traveller' ? [40, 130, 900] : [60, 190, 1400]);
const BIG = KINDS.map((k) => !['frangipani', 'banana', 'shrub', 'bougainvillea', 'hedge'].includes(k));
const NEAR_BUDGET = 300000; // triangles; in a dense park the near level draws in rather than cost more

/** The game may draw to the canvas or to a target of its own; only the draw itself knows. */
const noteAA = (r: THREE.WebGLRenderer) => { const t = r.getRenderTarget(); uAA.value = t ? +(t.samples > 0) : +!!r.getContextAttributes()?.antialias; };

/** One instanced draw with its own list: x y z scale | yaw seed fade-in fade-out. */
class Batch {
  n = 0; readonly geo = new THREE.InstancedBufferGeometry(); readonly mesh: THREE.Mesh; private buf: THREE.InstancedInterleavedBuffer; private a: Float32Array;
  constructor(src: THREE.BufferGeometry, mat: THREE.Material, private cap: number, readonly tris: number, private stride = 8) {
    for (const n in src.attributes) this.geo.setAttribute(n, src.attributes[n]); this.geo.setIndex(src.index);
    this.a = new Float32Array(cap * stride); this.buf = new THREE.InstancedInterleavedBuffer(this.a, stride); this.buf.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('iA', new THREE.InterleavedBufferAttribute(this.buf, 4, 0)); this.geo.setAttribute('iB', new THREE.InterleavedBufferAttribute(this.buf, 4, 4)); if (stride > 8) this.geo.setAttribute('iK', new THREE.InterleavedBufferAttribute(this.buf, 1, 8));
    this.geo.instanceCount = 0; this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.matrixAutoUpdate = false; this.mesh.onBeforeRender = noteAA;
  }
  push(s: Float32Array, o: number, yaw: number, seed: number, fin: number, fout: number, kind = 0) {
    if (this.n >= this.cap) return; const a = this.a, i = this.n++ * this.stride; a[i] = s[o]; a[i + 1] = s[o + 1]; a[i + 2] = s[o + 2]; a[i + 3] = s[o + 3]; a[i + 4] = yaw; a[i + 5] = seed; a[i + 6] = fin; a[i + 7] = fout; if (this.stride > 8) a[i + 8] = kind;
  }
  /** Draw the same instances once more, just before, with another material. */
  before(mat: THREE.Material) { const m = new THREE.Mesh(this.geo, mat); m.frustumCulled = false; m.renderOrder = -1; m.onBeforeRender = noteAA; this.mesh.add(m); }
  flush() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.buf.clearUpdateRanges(); this.buf.addUpdateRange(0, this.n * this.stride); this.buf.needsUpdate = true; } }
}
/** A mesh that only the shadow pass draws: it has no instances left when the camera's turn comes. */
function shadowOnly(b: Batch, mat: THREE.Material) {
  b.mesh.castShadow = true; b.mesh.customDepthMaterial = mat; b.mesh.onBeforeShadow = () => { b.geo.instanceCount = b.n; }; b.mesh.onBeforeRender = () => { b.geo.instanceCount = 0; }; return b;
}

interface Chunk { kind: number; items: Float32Array; seeds: Float32Array; x: number; z: number; r: number }

export function createFlora(q: Quality): Flora {
  const low = q.tier === 'low', high = !low, far = q.tier === 'high' ? 1 : q.tier === 'mid' ? 0.8 : 0.6, group = new THREE.Group(); group.name = 'flora';
  const tex = makeLeafTexture(low), mat = treeMaterial(tex, high, 'one'), lit = treeMaterial(tex, high, 'lit'), pre = depthPass(tex, high), depth = shadowMaterial(tex.colour), shadows = q.shadowSize > 0, castR = q.tier === 'high' ? 115 : 90;
  const dist = KINDS.map((k) => { const [a, b, c] = reach(k); return low ? [0, b * 0.42, c * far] : [a * far, b * far, c * far]; });
  const all = { ...part('bigtrees', () => grow(low, true)), ...part('trees', () => grow(low, false)) }, grown = KINDS.map((k) => all[k]!);
  const fine = grown.map((g) => (g.near ? { tris: g.near.tris, geo: unflat(g.near.geo) } : null)), coarse = grown.map((g) => ({ tris: g.mid.tris, geo: unflat(g.mid.geo) }));
  const crowned = (i: number) => CROWNED.includes(KINDS[i]), near = high ? fine.map((g, i) => new Batch(g!.geo, crowned(i) ? lit : mat, 256, g!.tris)) : [], mid = coarse.map((g, i) => new Batch(g.geo, crowned(i) ? lit : mat, 1024, g.tris));
  [near, mid].forEach((l) => l.forEach((b, i) => { if (crowned(i)) b.before(pre); }));
  const cast = !shadows || low ? [] : coarse.map((g, i) => { const own = grown[i].cast; return shadowOnly(new Batch(own ? unflat(own.geo) : g.geo, mat, 1024, own ? own.tris : g.tris), depth); });
  for (const b of [...near, ...mid]) b.mesh.receiveShadow = shadows;
  let proxy: Batch | null = null;
  if (shadows && low) { const g = proxyGeometry(); proxy = shadowOnly(new Batch(g, mat, 512, 8), proxyShadowMaterial(tex.colour)); }
  const litter = new Batch(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), litterMaterial(), 256, 2); litter.mesh.receiveShadow = shadows; litter.mesh.renderOrder = 1;
  const plan = planFar(grown.map((g) => g.mid.size), BIG, KINDS.map((k) => k === 'traveller'), low); let farSet: FarSet | null = null, farB: Batch | null = null;
  for (const b of [...near, ...mid, ...cast, litter, ...(proxy ? [proxy] : [])]) group.add(b.mesh);

  const chunks = new Map<string, Chunk>(), eye = uEye.value, last = new THREE.Vector3(1e9, 0, 0), dir = new THREE.Vector3(0, 0, 1), lastDir = new THREE.Vector3();
  let dirty = true, wait = 0, pull = 1, cap = 4096;
  let dd = new Float32Array(cap), who = new Uint32Array(cap), seen = new Uint8Array(cap), order = new Uint32Array(cap), from: Chunk[] = [];

  /** Sort every plant in reach by distance and hand it to its level: front to back, which also saves the GPU hidden leaves. */
  function sortOut(cam: THREE.PerspectiveCamera) {
    const all = [...near, ...mid, ...cast, litter]; for (const b of all) b.n = 0; if (farB) farB.n = 0; if (proxy) proxy.n = 0;
    const half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.hypot(1, cam.aspect)) + 0.16, ch = Math.cos(half), shh = Math.sin(half); let n = 0; from.length = 0;
    for (const c of chunks.values()) {
      const D = dist[c.kind][2]; if (Math.hypot(c.x - eye.x, c.z - eye.z) - c.r > D) continue;
      const id = from.push(c) - 1, H = FLORA[KINDS[c.kind]], R = Math.hypot(H.height, H.crown) * 0.5, s = c.items;
      for (let i = 0, o = 0; o < s.length; i++, o += 5) {
        const x = s[o] - eye.x, y = s[o + 1] - eye.y, z = s[o + 2] - eye.z, d = Math.sqrt(x * x + y * y + z * z); if (d > D) continue;
        if (n === cap) { cap *= 2; const g = <T extends Float32Array | Uint32Array | Uint8Array>(a: T, b: T) => (b.set(a as never), b); dd = g(dd, new Float32Array(cap)); who = g(who, new Uint32Array(cap)); seen = g(seen, new Uint8Array(cap)); order = new Uint32Array(cap); }
        const yc = y + H.height * 0.5 * s[o + 3], along = x * dir.x + yc * dir.y + z * dir.z, across = Math.sqrt(Math.max(0, x * x + yc * yc + z * z - along * along));
        dd[n] = d; who[n] = id * 65536 + i; seen[n++] = across * ch - along * shh < R * s[o + 3] * 1.15 ? 1 : 0;
      }
    }
    const list = order.subarray(0, n); for (let i = 0; i < n; i++) list[i] = i; list.sort((a, b) => dd[a] - dd[b]);
    let spent = 0, full = 1; const slack = 4; // metres the camera may move before lists are made again
    for (let j = 0; j < n; j++) {
      const i = list[j], c = from[who[i] >>> 16], o = (who[i] & 65535) * 5, k = c.kind, s = c.items, seed = c.seeds[o / 5], yaw = s[o + 4], d = dd[i], [d0, d1, d2] = dist[k], a = d0 * pull, inView = seen[i] === 1;
      const wantsNear = d0 > 0 && inView && d < d0; if (wantsNear) { spent += near[k].tris; if (spent > NEAR_BUDGET && full === 1) full = Math.max(0.25, d / d0); }
      const isNear = d0 > 0 && inView && d < a + slack;
      if (isNear) near[k].push(s, o, yaw, seed, 0, a);
      if (d < d1 + slack && (!isNear || d > a * 0.82 - slack) && (inView || d < 60)) mid[k].push(s, o, yaw, seed, d0 > 0 && inView ? a : 0, d1);
      if (farB && d > d1 * 0.82 - slack && (inView || !low)) farB.push(s, o, yaw, seed, d1, d2, k);
      const foot = FLORA[KINDS[k]].trunk; if (foot && d < 75 + slack && inView && KINDS[k] !== 'hedge') litter.push(s, o, yaw, seed, foot * s[o + 3] * 0.9, foot * 1.5 + 0.75);
      const R = BIG[k] ? castR : castR * 0.4;
      if (d < R + slack) { if (cast.length) cast[k].push(s, o, yaw, seed, 0, R); else if (proxy && d < 60) { const f = FLORA[KINDS[k]], palm = k === KINDS.indexOf('palm') || k === KINDS.indexOf('royalpalm'); proxy.push(s, o, yaw, seed, f.crown * (palm ? -0.5 : 0.47), f.height * (palm ? 0.95 : 0.8)); } }
    }
    pull += (full - pull) * 0.4;
    for (const b of all) b.flush(); farB?.flush(); proxy?.flush();
  }

  return {
    group,
    setChunk(key, kind, items) {
      const n = items.length / 5, seeds = new Float32Array(n); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let i = 0; i < n; i++) { const x = items[i * 5], z = items[i * 5 + 2]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; seeds[i] = kind === 'hedge' ? 0.75 : h - Math.floor(h); } // hedge modules must match their neighbours
      chunks.set(key, { kind: KINDS.indexOf(kind), items, seeds, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, z1 - z0) / 2 }); dirty = true;
    },
    dropChunk(key) { if (chunks.delete(key)) dirty = true; },
    update(dt: number, ctx: Ctx) {
      if (!farSet) {
        const bark = scans(ctx.renderer, q); uScan.tScanC.value = bark.uniforms.tScanC.value; uScan.tScanD.value = bark.uniforms.tScanD.value;
        farSet = bakeFar(ctx.renderer, coarse.map((g) => g.geo), tex.colour, plan, q.tier === 'high' ? 1536 : 1024); const p = new THREE.PlaneGeometry(2, 2);
        farB = new Batch(p, farMaterial(farSet.colour, farSet.normals, farSet.ka, farSet.kb, farSet.tilt, farSet.size, high), 8192, 2, 9); group.add(farB.mesh);
      }
      ctx.camera.getWorldPosition(eye); ctx.camera.getWorldDirection(dir); wait -= dt;
      if (dirty || (wait <= 0 && (eye.distanceToSquared(last) > 4 || dir.dot(lastDir) < 0.9985 || pull !== 1))) { sortOut(ctx.camera); last.copy(eye); lastDir.copy(dir); dirty = false; wait = 0.08; }
    },
    dispose() {
      for (const b of [...near, ...mid, ...cast, litter, proxy, farB]) if (b) { b.geo.dispose(); (b.mesh.material as THREE.Material).dispose(); (b.mesh.customDepthMaterial as THREE.Material | undefined)?.dispose(); }
      pre.dispose(); tex.colour.dispose(); tex.field.dispose(); farSet?.dispose(); group.removeFromParent();
    },
  };
}
/** Two crossed discs and a trunk, in units of crown radius and height. uv.x = 1 on the discs. */
function proxyGeometry() {
  const g = new THREE.BufferGeometry(), p: number[] = [], u: number[] = [], ix: number[] = [];
  const quad = (a: number[][], w: number) => { const b = p.length / 3; for (const q of a) { p.push(...q); u.push(w, 0); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  quad([[-1, 0.98, -1], [1, 1.06, -1], [1, 0.98, 1], [-1, 0.9, 1]], 1); quad([[-0.8, 0.82, -0.8], [0.8, 0.74, -0.8], [0.8, 0.82, 0.8], [-0.8, 0.9, 0.8]], 1);
  quad([[-1, 0, 0], [1, 0, 0], [0.6, 0.95, 0], [-0.6, 0.95, 0]], 0); quad([[0, 0, -1], [0, 0, 1], [0, 0.95, 0.6], [0, 0.95, -0.6]], 0);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
  g.computeVertexNormals(); return g; // unused, but without normals three would compile the shared tree material flat-shaded
}

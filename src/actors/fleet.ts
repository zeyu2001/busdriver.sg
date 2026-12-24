// The other road users. The traffic AI writes plain handles; this file turns them into two draw calls:
// one BatchedMesh with every model in two detail levels, and one flat layer (contact shade, light pools, lamp halos).
// Signs on the handle: steer > 0 turns left (heading grows), pitch > 0 lifts the nose, roll = metres driven, indicator -1 = left.
import * as THREE from 'three';
import { G, clamp, damp, rng } from '../core/shared';
import type { CarHandle, CarKind, Ctx, Fleet, Quality } from '../core/types';
import { picture, unflat } from '../world/flat';
import { part } from '../world/parts';
import { GLYPHS } from './fleet/atlas';
import { INFO, makeFleet, type Shape } from './fleet/models';
import { TEXELS, fleetMaterial, layerGeometry, layerMaterial } from './fleet/shader';

type Paint = [weight: number, colour: number, metal: number];
const PRIVATE: Paint[] = [[27, 0xf0f0ec, 0], [15, 0xb4b8bb, 0.55], [18, 0x101113, 0.15], [15, 0x5c6165, 0.5], [6, 0x8c1518, 0.2], [6, 0x24508f, 0.35], [4, 0x182943, 0.4], [3, 0x6b5a48, 0.5], [3, 0xc9bda4, 0.45], [2, 0x2f5a52, 0.35], [1, 0xd8641c, 0.2]];
const WORK: Paint[] = [[7, 0xefeeea, 0], [2, 0xb9bdc0, 0.4], [1, 0x2456a0, 0]], CABS: Paint[] = [[6, 0xf0efea, 0], [2, 0x1f5fae, 0], [1, 0x2f7a4a, 0]], TARP = [0x2c62a8, 0x2f7350, 0x6f7477, 0x2c62a8], MIXER = [0xe2761b, 0x1f7a4c, 0x2257a5, 0xc2272d];
const BUSES: [number, number][] = [[0x5fae2c, 0x2c7a2f], [0xf1efe9, 0xc01a22], [0xf0eef4, 0x5c2a8c]], SHIRTS = [0x39424d, 0x8f2f2c, 0x2f5d8c, 0x6b7a52, 0xd8d3c6];
const pick = (list: Paint[], v: number): Paint => { let t = v * list.reduce((s, p) => s + p[0], 0); for (const p of list) if ((t -= p[0]) <= 0) return p; return list[0]; };

/** Singapore plate with its real check letter, packed six bits a letter for the shader. */
function plateOf(kind: CarKind, r: () => number): { a: number; b: number; pre: number; style: number } {
  const L = () => 'ABCDEGHJKLMPRSTUXYZ'[(r() * 19) | 0], one = (s: string) => s[(r() * s.length) | 0];
  const pre = kind.startsWith('taxi') ? 'SH' + one('ABCDX') : kind === 'motorbike' || kind === 'delivery' ? 'F' + one('BCD') + L() : kind === 'van' || kind === 'lorry' ? 'G' + one('BC') + L() : kind === 'truck' || kind === 'cement' ? 'X' + one('DE') : kind.startsWith('bus') ? 'PD' : kind === 'police' ? 'QX' : 'S' + one('JKLMNP') + L();
  const num = String(100 + ((r() * 9899) | 0)).padStart(4, '0'), v = [...pre.slice(-2)].map((c) => c.charCodeAt(0) - 64), w = [9, 4, 5, 4, 3, 2], sum = [...v, ...[...num].map(Number)].reduce((s, d, i) => s + d * w[i], 0);
  const code = [...(pre + num + 'AZYXUTSRPMLKJHGEDCB'[sum % 19])].map((c) => GLYPHS.indexOf(c)); while (code.length < 8) code.push(36);
  const pack = (o: number) => code[o] + code[o + 1] * 64 + code[o + 2] * 4096 + code[o + 3] * 262144; return { a: pack(0), b: pack(4), pre: pre.length, style: r() < 0.22 ? 1 : 0 };
}

interface Slot { h: CarHandle; shape: Shape; id: number; near: boolean; dive: number; phase: number; cool: number }
export function createFleet(q: Quality): Fleet {
  const cap = q.maxCars, low = q.tier === 'low', made = part('fleet', makeFleet), shapes = Object.keys(INFO) as Shape[], art = picture(made.art, false), atlas = { ...made.atlas, tex: art }; art.anisotropy = low ? 2 : 8; art.name = 'fleet';
  const built = made.geos.map((l) => l.map(unflat)), all = built.flat();
  const data = new Float32Array(cap * TEXELS * 4), tex = new THREE.DataTexture(data, TEXELS, cap, THREE.RGBAFormat, THREE.FloatType);
  const batch = new THREE.BatchedMesh(cap, all.reduce((n, g) => n + g.attributes.position.count, 0), all.reduce((n, g) => n + g.index!.count, 0), fleetMaterial(q.tier, atlas, tex));
  const geo = Object.fromEntries(shapes.map((s, i) => [s, built[i].map((g) => batch.addGeometry(g))])) as Record<Shape, number[]>; all.forEach((g) => g.dispose());
  batch.name = 'fleet'; batch.castShadow = batch.receiveShadow = true; batch.frustumCulled = false; // it culls car by car itself
  const lg = layerGeometry(cap), layer = new THREE.Mesh(lg, layerMaterial()); layer.name = 'fleet-layer'; layer.frustumCulled = false; layer.renderOrder = -1;
  const [iPos, iBox, iLamp, iOn] = ['iPos', 'iBox', 'iLamp', 'iOn'].map((n) => lg.attributes[n] as THREE.InstancedBufferAttribute);
  const root = new THREE.Group(); root.name = 'fleet'; root.add(batch, layer);
  const slots: Slot[] = [], m = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ'), c = new THREE.Color(), far = low ? 25 : 60;
  const put = (id: number, k: number, x: number, y: number, z: number, w: number) => { const o = (id * TEXELS + k) * 4; data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = w; };

  return {
    mesh: root,
    get count() { return slots.length; },
    spawn(kind, seed) {
      if (slots.length >= cap) return null;
      const r = rng(seed * 7919 + kind.length * 31), shape: Shape = kind === 'delivery' ? (r() < 0.62 ? 'makan' : 'tapao') : kind, info = INFO[shape], id = batch.addInstance(geo[shape][1]), s = r();
      let paint: Paint = pick(PRIVATE, r()), second = 0xffffff, cell = 0, variant = (r() * 4) | 0, special = 0;
      if (kind === 'taxi_blue') paint = [1, 0x1d55b4, 0.3]; else if (kind === 'taxi_yellow') paint = [1, 0xf0ac00, 0]; else if (kind === 'taxi_red') paint = [1, 0xa81318, 0.25]; else if (kind === 'police') paint = [1, 0xf3f3f0, 0];
      else if (kind === 'van') { paint = pick(WORK.slice(0, 2), r()); cell = 88 / 1024; }
      else if (kind === 'lorry') { paint = pick(CABS, r()); second = TARP[variant]; }
      else if (kind === 'truck') { paint = pick(CABS, r()); variant %= 3; cell = 168 / 1024; second = variant === 1 ? 0x0f5fa8 : 0xf0efea; }
      else if (kind === 'cement') { paint = [1, 0xefeeea, 0]; second = MIXER[variant]; }
      else if (kind === 'bus_single' || kind === 'bus_double') { const b = BUSES[(r() * 3) | 0]; paint = [1, b[0], 0]; second = b[1]; cell = 36 / 1024; }
      else if (kind === 'motorbike') second = SHIRTS[(r() * 5) | 0]; else if (shape === 'makan') paint = [1, [0x17181a, 0xb5181c, 0x2a4f96][variant % 3], 0.1];
      if (kind.startsWith('taxi')) special = r() < 0.65 ? 1 : 0.04; // roof sign lit = for hire
      const p = plateOf(kind, r);
      c.setHex(paint[1]); put(id, 0, c.r, c.g, c.b, paint[2]); put(id, 1, 0, 0, 0, s); put(id, 3, p.a, p.b, p.style + p.pre * 4, variant * cell); put(id, 4, ...info.cab); c.setHex(second); put(id, 5, c.r, c.g, c.b, special);
      const h: CarHandle = { kind, seed, x: 0, y: 0, z: 0, heading: 0, pitch: 0, steer: 0, roll: 0, brake: false, indicator: 0, headlights: false, siren: false, visible: true, length: info.size[0], width: info.size[1], height: info.size[2] };
      batch.setVisibleAt(id, false); // until the first update has placed it
      slots.push({ h, shape, id, near: false, dive: 0, phase: r(), cool: r() }); return h;
    },
    free(h) { const i = slots.findIndex((s) => s.h === h); if (i < 0) return; batch.deleteInstance(slots[i].id); slots[i] = slots[slots.length - 1]; slots.pop(); },
    update(dt, ctx: Ctx) {
      const cam = ctx.camera.position, t = G.uTime.value; let n = 0;
      for (const s of slots) {
        const h = s.h, info = INFO[s.shape]; batch.setVisibleAt(s.id, h.visible); if (!h.visible) continue;
        const d = Math.hypot(h.x - cam.x, h.y - cam.y, h.z - cam.z) - h.length * 0.4, near = d < (s.near ? far + 3 : far);
        if (near !== s.near) { s.near = near; batch.setGeometryIdAt(s.id, geo[s.shape][near ? 0 : 1]); }
        e.set(-h.pitch, h.heading, info.bike ? clamp(h.steer * -1.1, -0.5, 0.5) : 0); m.makeRotationFromEuler(e).setPosition(h.x, h.y, h.z); batch.setMatrixAt(s.id, m);
        s.dive = damp(s.dive, h.brake ? -info.dive : 0, 6, dt); const on = (t * 1.45 + s.phase) % 1 < 0.5, L = on && (h.indicator < 0 || h.indicator === 2) ? 1 : 0, R = on && h.indicator > 0 ? 1 : 0;
        const o = (s.id * TEXELS + 1) * 4; data[o] = h.steer; data[o + 1] = h.roll; data[o + 2] = s.dive; data[o + 4] = h.brake ? 1 : 0; data[o + 5] = L; data[o + 6] = R; data[o + 7] = h.headlights ? 1 : 0;
        if (h.kind === 'police') data[o + 19] = h.siren ? 1 : 0;
        const l = info.lamp; iPos.setXYZW(n, h.x, h.y, h.z, h.heading); iBox.setXYZW(n, l[0], l[1], info.bike ? 0.16 : h.width / 2 - 0.1, h.pitch); iLamp.setXYZW(n, l[2], l[3], l[4], l[5]);
        iOn.setXYZW(n, h.headlights ? 1 : 0, (h.headlights ? 0.45 : 0) + (h.brake ? 0.9 : 0), (info.bike ? 1 : 0) + 4 * (1 + R - L), s.cool); n++;
      }
      tex.needsUpdate = true; lg.instanceCount = n; layer.visible = n > 0; for (const a of [iPos, iBox, iLamp, iOn]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    },
    dispose() { batch.dispose(); (batch.material as THREE.Material).dispose(); lg.dispose(); layer.material.dispose(); atlas.tex.dispose(); tex.dispose(); root.removeFromParent(); },
  };
}

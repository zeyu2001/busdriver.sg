// The player's bus from outside, and its saloon through the windows. Shapes: bus/form.ts. Skin and lamps: bus/shell.ts. Inside: bus/saloon.ts.
import * as THREE from 'three';
import type { BusKind, Quality } from '../core/types';
import { clamp } from '../core/shared';
import { makeForm } from './bus/form';
import { BLIND, LIVERIES as WRAPS, canvas, decalUv, paintBlind, paintDecals, paintLivery, tex2, type LiveryId } from './bus/livery';
import { CH, makeMats } from './bus/mats';
import { doorLeaf, wheel, wiperArm } from './bus/parts';
import { buildSaloon } from './bus/saloon';
import { Skin, buildShell, dressShell, mirrorSpots, mirrors } from './bus/shell';

export type { LiveryId };
export const LIVERIES: Record<LiveryId, { name: string; note: string; kinds: BusKind[] }> = WRAPS;
export interface BusModel {
  kind: BusKind; group: THREE.Group;
  /** 0 shut .. 1 open */
  setDoors(front: number, rear: number): void;
  /** + rad steers towards +X (left). */
  setSteer(rad: number): void;
  /** metres driven, forwards + */
  setRoll(metres: number): void;
  /** Suspension: + pitch dips the nose, + roll lifts the left side, heave in metres. Wheels stay on the road. */
  setBody(pitch: number, roll: number, heave: number): void;
  setLights(s: { head: boolean; brake: boolean; indicator: -1 | 0 | 1; blink: boolean; reverse: boolean; saloon: boolean }): void;
  setBlind(service: string, dest: string): void;
  setLivery(id: LiveryId): void;
  /** 0 parked .. 1 far end of the sweep. The cab module draws its own in cab view. */
  setWiper(angle01: number): void;
  /** 'cab' hides everything ahead of z 3.2 that cockpit.ts draws itself: mirrors, wipers, lamps, dash, upper-deck nose. */
  setView(v: 'outside' | 'cab'): void;
  /** Floor point under each 0.45 m high cushion (what the crowd's 'sit' wants), facing +Z, best-seen windows first. */
  seats: THREE.Vector3[];
  /** Floor points. */
  standing: THREE.Vector3[];
  doorOut: { front: THREE.Vector3; rear: THREE.Vector3 };
  /** Centres of the outside mirrors, body-local. */
  mirrors: { left: THREE.Vector3; right: THREE.Vector3 };
  dispose(): void;
}

export function createBusModel(kind: BusKind, q: Quality): BusModel {
  const hi = q.tier !== 'low', f = makeForm(kind), retro = kind === 'retro', group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const px = hi ? 1024 : 512, wx = q.tier === 'high' ? 2048 : px, cvWrap = canvas(wx, wx), cvDecal = canvas(px, px), cvBlind = canvas(BLIND.w * (retro ? 4 : 1), BLIND.h * (retro ? 4 : 1));
  const tWrap = tex2(cvWrap), tDecal = tex2(cvDecal), tBlind = tex2(cvBlind); if (!retro) tBlind.magFilter = THREE.NearestFilter;
  const M = makeMats({ livery: tWrap, decal: tDecal, blind: tBlind }, !retro, [BLIND.w, BLIND.h], hi, f);

  const skin = new Skin(f, hi); buildShell(skin); dressShell(skin); mirrors(skin); const inside = buildSaloon(f, hi), geos: THREE.BufferGeometry[] = [];
  // One shared sphere for every part: see-through parts then sort as equals and draw in the order they were added.
  const ball = new THREE.Sphere(new THREE.Vector3(0, f.H / 2, 0), 7.2);
  const keep = (g: THREE.BufferGeometry) => { g.boundingSphere = ball.clone(); geos.push(g); return g; };
  const add = (g: THREE.BufferGeometry, m: THREE.Material, cast = false, get = true) => { const o = new THREE.Mesh(keep(g), m); o.castShadow = cast; o.receiveShadow = get; body.add(o); return o; };
  const many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, cast: boolean, to: THREE.Object3D) => { const o = new THREE.InstancedMesh(keep(g), m, n); o.boundingSphere = ball.clone(); o.castShadow = cast; o.receiveShadow = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); to.add(o); return o; };

  const cab = add(inside.cab.build(), M.saloon); add(inside.body.build(), M.saloon, hi);
  add(skin.paint.build(), M.paint, true); add(skin.trim.build(), M.trim, hi); const lamps = add(skin.light.build(), M.light, false, false), blinds = add(skin.blind.build(), M.blind, false, false);
  const doors = many(doorLeaf(f, f.doors.front.w / 2, f.doorTop - f.openings[0].v0 - 0.02, hi), M.glass, 4, false, body);
  add(skin.glass.build(), M.glass); add(skin.decal.build(), M.decal);

  // ---- wheels: [x, z, steers]. Right-hand ones are the same wheel turned round.
  const front: [number, number, boolean][] = [], twin: [number, number, boolean][] = [];
  f.axles.forEach((z, i) => { for (const s of [1, -1]) (i === 1 ? twin : front).push([s * 1.06, z, i === 0]); });
  const wheelsA = many(wheel(f.R, false, hi, retro), M.trim, front.length, hi, group), wheelsB = many(wheel(f.R, true, hi, retro), M.trim, twin.length, hi, group);
  let steer = 0, roll = 0; const m4 = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ'), qt = new THREE.Quaternion(), pos = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const spin = () => {
    for (const [mesh, list] of [[wheelsA, front], [wheelsB, twin]] as const) {
      list.forEach(([x, z, st], i) => { const s = Math.sign(x), a = (roll / f.R) % (Math.PI * 2); e.set(s * a, (st ? steer : 0) + (s < 0 ? Math.PI : 0), 0); mesh.setMatrixAt(i, m4.compose(pos.set(x, f.R, z), qt.setFromEuler(e), one)); }); mesh.instanceMatrix.needsUpdate = true;
    }
  };

  // ---- soft dark patch on the road, so the bus sits on it in any light
  const [u0, v0, u1, v1] = decalUv('shade'), shadeGeo = new THREE.PlaneGeometry(3.7, f.zF - f.zR + 1.5).rotateX(-Math.PI / 2); shadeGeo.setAttribute('uv', new THREE.Float32BufferAttribute([u0, v0, u0, v1, u1, v0, u1, v1], 2)); shadeGeo.translate(0, 0.02, (f.zF + f.zR) / 2);
  const shade = new THREE.Mesh(keep(shadeGeo), M.decal); shade.renderOrder = -1; group.add(shade);

  // ---- lamp glow
  const hg = new THREE.BufferGeometry(), n = skin.halos.length, P: number[] = [], N: number[] = [], C: number[] = [], H: number[] = [], Q: number[] = [], I: number[] = [];
  skin.halos.forEach((h, i) => { for (const c of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(...h.p); N.push(...h.n); C.push(...h.col); H.push(h.ch, h.size, 0, 0); Q.push(...c); } const k = i * 4; I.push(k, k + 1, k + 2, k, k + 2, k + 3); });
  hg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); hg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); hg.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); hg.setAttribute('aH', new THREE.Float32BufferAttribute(H, 4)); hg.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 2)); hg.setIndex(I);
  const halo = add(hg, M.halo, false, false); halo.visible = n > 0;

  // ---- doors: the front pair swings in on its posts, the rear pair pushes out and slides along the side
  const doorX = f.hw(1.2) - 0.012, y0 = f.openings[0].v0 + 0.01, nominal = f.doors.front.w / 2;
  let dA = 0, dB = 0, inCab = false;
  const setDoors = (a: number, b: number) => {
    let i = 0; dA = a; dB = b; // from the driver's seat the cab draws its own front doors
    for (const [d, t0, plug] of [[f.doors.front, a, false], [f.doors.rear, b, !retro]] as const) for (const s of [1, -1]) {
      const t = clamp(t0, 0, 1), k = t * t * (3 - 2 * t), hw = d.w / 4; let x = doorX, z = d.z + s * hw, yaw = 0;
      if (plug) { const out = Math.min(1, t * 2.6), sl = clamp((t - 0.12) / 0.88, 0, 1), g = sl * sl * (3 - 2 * sl); x += out * 0.075 + Math.sin(g * Math.PI) * 0.16; z += s * g * (d.w / 2 + 0.01); yaw = -s * Math.sin(g * Math.PI) * 0.35; }
      else { yaw = s * k * 1.54; const hx = doorX - 0.03 * k, hz = d.z + s * (d.w / 2 - 0.035 * k); x = hx - Math.sin(k * 1.54) * hw; z = hz - s * Math.cos(k * 1.54) * hw; }
      doors.setMatrixAt(i++, m4.compose(pos.set(x, y0, z), qt.setFromAxisAngle(up, yaw), sc.set(1, 1, d.w / 2 / nominal).multiplyScalar(inCab && i < 3 ? 1e-4 : 1)));
    }
    doors.instanceMatrix.needsUpdate = true;
  };
  const up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3();

  // ---- wipers, each in the plane of the glass at its pivot
  const wl = retro ? 0.62 : 0.86, wv = retro ? 1.2 : f.kind === 'double' ? 0.99 : 0.94, wipers = many(wiperArm(wl), M.trim, 2, false, body);
  const base = (retro ? [-0.98, 0.14] : [-0.8, 0.02]).map((t) => { const { p } = skin.frame('F', t, wv), { n: nn, r, u } = skin.frame('F', t + (retro ? 0 : t < 0 ? 0.42 : 0.3), wv + 0.2); return new THREE.Matrix4().makeBasis(new THREE.Vector3(...r), new THREE.Vector3(...u), new THREE.Vector3(...nn)).setPosition(p[0] + nn[0] * 0.012, p[1] + nn[1] * 0.012, p[2] + nn[2] * 0.012); }), rot = new THREE.Matrix4();
  const setWiper = (a: number) => { base.forEach((b, i) => wipers.setMatrixAt(i, m4.multiplyMatrices(b, rot.makeRotationZ(0.05 + clamp(a, 0, 1) * 1.75)))); wipers.instanceMatrix.needsUpdate = true; };

  const mir = mirrorSpots(f), setBlind = (s: string, d: string) => { paintBlind(cvBlind, !retro, s, d); tBlind.needsUpdate = true; };
  const setLivery = (id: LiveryId) => { paintLivery(cvWrap, id, f); paintDecals(cvDecal, id, f); tWrap.needsUpdate = tDecal.needsUpdate = true; M.uLine.value.setHex(WRAPS[id].line); };
  const L = M.uL.value, setLights: BusModel['setLights'] = (s) => {
    L[CH.head] = s.head ? 1 : 0; L[CH.tail] = s.head ? 0.5 : 0; L[CH.brake] = s.brake ? 1 : s.head ? 0.12 : 0; L[CH.left] = s.indicator === -1 && s.blink ? 1 : 0; L[CH.right] = s.indicator === 1 && s.blink ? 1 : 0;
    L[CH.reverse] = s.reverse ? 0.8 : 0; L[CH.marker] = s.head ? 0.45 : 0; L[CH.day] = retro ? 0 : 0.35; M.uSaloon.value = s.saloon ? 1 : 0;
  };
  setDoors(0, 0); setWiper(0); spin(); setBlind('106', 'Bukit Batok'); setLivery(retro ? 'retro_red' : 'lush'); setLights({ head: false, brake: false, indicator: 0, blink: false, reverse: false, saloon: false });

  return {
    kind, group, setDoors, setWiper, setBlind, setLivery, setLights,
    setSteer(r) { steer = r; spin(); }, setRoll(m) { roll = m; M.uOdo.value = m % 96; spin(); },
    setBody(p, r, h) { body.rotation.set(p, 0, r); body.position.set(0.6 * Math.sin(r), h + 0.6 * (1 - Math.cos(p)), -0.6 * Math.sin(p)); },
    setView(v) { const out = v === 'outside'; if (inCab === out) { inCab = !out; setDoors(dA, dB); } cab.visible = lamps.visible = blinds.visible = halo.visible = wipers.visible = out; M.uCab.value = out ? 0 : 1; },
    seats: inside.seats, standing: inside.standing,
    doorOut: { front: new THREE.Vector3(1.95, 0, f.doors.front.z), rear: new THREE.Vector3(1.95, 0, f.doors.rear.z) },
    mirrors: { left: new THREE.Vector3(...mir.left), right: new THREE.Vector3(...mir.right) },
    dispose() { group.removeFromParent(); geos.forEach((g) => g.dispose()); M.all.forEach((m) => m.dispose()); [tWrap, tDecal, tBlind].forEach((t) => t.dispose()); [wheelsA, wheelsB, doors, wipers].forEach((m) => m.dispose()); },
  };
}

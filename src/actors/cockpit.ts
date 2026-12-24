// The driver's cab, seen from the driver's eye. Lives inside the bus group (same origin, faces +Z) and is shown only in cockpit view.
import * as THREE from 'three';
import type { BusKind, Quality } from '../core/types';
import { clamp, damp } from '../core/shared';
import { makeCanvas } from '../world/canvas';
import { picture, unflat } from '../world/flat';
import { part } from '../world/parts';
import { Screen, WHITE } from './cockpit/atlas';
import { cabFor } from './cockpit/cab';
import { makeCab } from './cockpit/make';
import { cabUniforms, glassMaterial, LAMP, solidMaterial, type GlassUniforms } from './cockpit/material';
import { Ornament, type OrnamentId } from './cockpit/ornaments';
import { Rig } from './cockpit/rig';

export type { OrnamentId };
export interface CockpitState {
  speed: number; limit: number; rpm: number; gear: string; airBar: number; doorF: boolean; doorR: boolean; indicator: -1 | 0 | 1; blink: boolean; head: boolean;
  /** Blade position, 0 = parked at the foot of the glass, 1 = far end of the sweep. */
  wiper01: number; rain: number; night: number; clock: string; service: string; nextStop: string;
  /** Seconds, + = late, as in HudState. */
  late: number; pax: number; bell: boolean; horn: boolean;
}
export interface Cockpit {
  group: THREE.Group;
  /** Wheel angle in radians; + is anticlockwise for the driver, which turns the bus left (heading grows). */
  setWheel(rad: number): void;
  setState(s: CockpitState): void;
  setOrnament(id: OrnamentId): void;
  /** Accelerations of the bus this frame, m/s², bus axes. */
  jolt(x: number, y: number, z: number): void;
  /** Flash the fare readers. A rise in `pax` does the same. */
  tap(): void;
  /** Glass only, uv 0..1 with u growing to the driver's right. Put a texture in `material.map`; a true mirror image needs u flipped by the texture or the camera. */
  mirrors: { left: THREE.Mesh; right: THREE.Mesh; centre: THREE.Mesh };
  update(dt: number, t: number): void;
  dispose(): void;
}
/** Look a little down from level: the wheel rim then sits on the lower third and the dials show through it. */
export const COCKPIT_PITCH = -0.1;

const WIPE_N = 64;

export function createCockpit(kind: BusKind, q: Quality): Cockpit {
  const hi = q.tier !== 'low', c = cabFor(kind), group = new THREE.Group(), cab = new THREE.Group(); cab.position.set(...c.eye); group.add(cab);
  const early = part('cab', () => makeCab(kind, hi)), built = early.kind === kind ? early : makeCab(kind, hi), atlas = picture(built.art), u = cabUniforms(c), solid = solidMaterial(atlas, u, hi); atlas.anisotropy = 8;
  u.uTapPos.value.set(...c.tap);
  const fixed = new THREE.Mesh(unflat(built.solid), solid); fixed.receiveShadow = true; fixed.frustumCulled = false; cab.add(fixed);
  const rig = new Rig(c, solid, WHITE, hi, built.hand); cab.add(rig.mesh);
  const orn = new Ornament(c, solid, WHITE, hi); cab.add(orn.mesh);

  // live screens: the console and the gear display share one texture and one draw call
  const screen = new Screen(), screenMat = new THREE.MeshBasicMaterial({ map: screen.tex, fog: false }), sg = new THREE.BufferGeometry();
  { const p: number[] = [], t: number[] = [], ix: number[] = [], v = new THREE.Vector3(), m = new THREE.Matrix4(); for (const s of built.screens) { const b = p.length / 3; m.fromArray(s.m); for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { v.set((x - 0.5) * s.w, (y - 0.5) * s.h, 0).applyMatrix4(m); p.push(v.x, v.y, v.z); t.push(x ? s.uv.u1 : s.uv.u0, y ? s.uv.v1 : s.uv.v0); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); sg.setIndex(ix); }
  const screens = new THREE.Mesh(sg, screenMat); screens.frustumCulled = false; cab.add(screens);

  // mirrors: a plain sky-over-road gradient until someone hangs a live picture in them
  const grad = makeCanvas(64, 128); { const g = grad.getContext('2d')!, f = g.createLinearGradient(0, 0, 0, 128); f.addColorStop(0, '#9fc0de'); f.addColorStop(0.42, '#dfe8ec'); f.addColorStop(0.47, '#5d7a58'); f.addColorStop(0.56, '#6d7173'); f.addColorStop(1, '#4f5254'); g.fillStyle = f; g.fillRect(0, 0, 64, 128); }
  const gradT = new THREE.CanvasTexture(grad); gradT.colorSpace = THREE.SRGBColorSpace;
  const mirror = (m: number[], w: number, h: number, r: number) => {
    const s = new THREE.Shape(), X = w / 2, Y = h / 2; s.moveTo(-X + r, -Y).lineTo(X - r, -Y).absarc(X - r, -Y + r, r, -Math.PI / 2, 0, false).lineTo(X, Y - r).absarc(X - r, Y - r, r, 0, Math.PI / 2, false).lineTo(-X + r, Y).absarc(-X + r, Y - r, r, Math.PI / 2, Math.PI, false).lineTo(-X, -Y + r).absarc(-X + r, -Y + r, r, Math.PI, Math.PI * 1.5, false);
    const g = new THREE.ShapeGeometry(s, 5), p = g.getAttribute('position'), t = g.getAttribute('uv'); for (let i = 0; i < p.count; i++) t.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
    const e = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: gradT, fog: false })); e.matrixAutoUpdate = false; e.matrix.fromArray(m); e.updateMatrixWorld(); cab.add(e); return e;
  };
  const mirrors = { left: mirror(built.mirrors.left, 0.212, 0.388, 0.028), right: mirror(built.mirrors.right, 0.212, 0.388, 0.028), centre: mirror(built.mirrors.centre, 0.192, 0.075, 0.015) };

  // Glass. Water on the swept arc is kept per angle, so the glass behind the blade is clean and fills up again at its own pace.
  const wiped = new Float32Array(WIPE_N), wipeTex = new THREE.DataTexture(wiped, WIPE_N, 1, THREE.RedFormat, THREE.FloatType); wipeTex.minFilter = wipeTex.magFilter = THREE.NearestFilter;
  const gu: GlassUniforms = { uWater: { value: 0 }, uWiped: { value: wipeTex }, uWipe: { value: c.wipers.map((w) => new THREE.Vector4(w.x, w.y, w.r0, w.r1)) }, uArc: { value: new THREE.Vector2(...c.arc) }, uBand: { value: 0.3 }, uSlip: { value: 0 } };
  const glassMat = glassMaterial(gu, hi), glass = new THREE.SkinnedMesh(unflat(built.glass), glassMat); glass.bindMode = THREE.DetachedBindMode; glass.bind(rig.skeleton, new THREE.Matrix4()); glass.frustumCulled = false; glass.renderOrder = 50; cab.add(glass);

  let st: CockpitState = { speed: 0, limit: 50, rpm: 0, gear: 'N', airBar: 8, doorF: false, doorR: false, indicator: 0, blink: false, head: false, wiper01: 0, rain: 0, night: 0, clock: '--:--', service: '', nextStop: '', late: 0, pax: 0, bell: false, horn: false };
  let wheel = 0, flash = 0, lastWipe = 0, street = 0; const L = u.uLamp.value;
  const water = (dt: number) => {
    const fill = dt * (0.12 + st.rain * 1.0) * Math.min(1, st.rain * 8), dry = st.rain > 0.02 ? 0 : dt * 0.05, a = Math.min(lastWipe, st.wiper01) * (WIPE_N - 1), b = Math.max(lastWipe, st.wiper01) * (WIPE_N - 1), moved = Math.abs(st.wiper01 - lastWipe) > 1e-4, top = 0.35 + 0.65 * st.rain;
    gu.uWater.value = clamp(gu.uWater.value + fill * 0.5 - dry, 0, top);
    for (let i = 0; i < WIPE_N; i++) wiped[i] = moved && i >= Math.floor(a) && i <= Math.ceil(b) ? 0 : clamp(wiped[i] + fill * 0.55 - dry, 0, Math.max(top, 0));
    lastWipe = st.wiper01; wipeTex.needsUpdate = true;
  };
  return {
    group, mirrors,
    setWheel(rad) { wheel = rad; },
    setState(s) { if (s.pax > st.pax) flash = 1; st = { ...s }; screen.draw(s); },
    setOrnament(id) { orn.set(id); },
    jolt(x, y, z) { orn.jolt(x, y, z); },
    tap() { flash = 1; },
    update(dt, t) {
      const n = st.night, on = st.blink ? 1 : 0; flash = Math.max(0, flash - dt * 1.6);
      L[LAMP.back] = n * 0.62; L[LAMP.needle] = 0.25 + n * 0.75; L[LAMP.left] = st.indicator < 0 ? on * 6 : 0; L[LAMP.right] = st.indicator > 0 ? on * 6 : 0;
      L[LAMP.frontOpen] = st.doorF ? 2.6 : n * 0.05; L[LAMP.frontShut] = st.doorF ? n * 0.05 : 0.7 + n * 0.4; L[LAMP.rearOpen] = st.doorR ? 2.6 : n * 0.05; L[LAMP.rearShut] = st.doorR ? n * 0.05 : 0.7 + n * 0.4;
      L[LAMP.beam] = st.head ? 3 : 0; L[LAMP.bell] = st.bell ? 5 : 0; L[LAMP.tap] = flash > 0 ? 9 * Math.min(1, flash * 2.5) : 0.5; L[LAMP.reader] = 0.12 + n * 0.45; L[LAMP.brake] = st.speed < 0.5 && (st.doorF || st.doorR || st.gear === 'N') ? 5 : 0; L[LAMP.air] = st.airBar < 5 ? 5 : 0;
      L[LAMP.saloon] = damp(L[LAMP.saloon], st.doorF ? 1 : 0.12, 6, dt);
      // Street lamps slide over the dash about every 30 m.
      street = (street + (st.speed / 3.6) * dt) % 30; u.uSweep.value.set(3.2 - (street / 30) * 6.4, n * 0.16);
      const w = wheel; u.uWheelS.value.set(-Math.cos(w), Math.sin(w) * c.wheel.u.y, Math.sin(w) * c.wheel.u.z, c.wheel.r);
      screenMat.color.setScalar(1.25 - n * 0.55); for (const m of Object.values(mirrors)) { const k = m.material as THREE.MeshBasicMaterial; if (k.map === gradT) k.color.setScalar(0.9 - n * 0.84); }
      gu.uSlip.value = clamp(st.speed / 60, 0, 1.5); water(dt);
      rig.setWheel(w); rig.setNeedles({ speed: st.speed, limit: st.limit, rpm: st.rpm, air: st.airBar }); rig.doorsOpen = st.doorF; rig.indicator = st.indicator; rig.wipe = st.wiper01; rig.update(dt, t); orn.update(dt, t);
    },
    dispose() { fixed.geometry.dispose(); rig.dispose(); orn.dispose(); sg.dispose(); glass.geometry.dispose(); for (const m of Object.values(mirrors)) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } solid.dispose(); glassMat.dispose(); screenMat.dispose(); atlas.dispose(); screen.tex.dispose(); gradT.dispose(); wipeTex.dispose(); group.removeFromParent(); },
  };
}

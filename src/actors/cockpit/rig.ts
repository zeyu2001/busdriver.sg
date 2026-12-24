// Everything in the cab that moves, drawn as one skinned mesh in cab space: wheel, needles, wipers, door leaves, the captain's arms and hands.
import * as THREE from 'three';
import { clamp, damp, lerp } from '../../core/shared';
import type { Cab } from './cab';
import { facing } from './cab';
import { pic, SWEEP } from './atlas';
import { Kit, type Style, type V3 } from './kit';
import { LAMP, SKIN_GRAIN } from './material';
import { blob, type Solid } from './sdf';

export const BONE = { root: 0, wheel: 1, speed: 2, limit: 3, rpm: 4, airA: 5, airB: 6, temp: 7, stalk: 8, wipe: 9 /* arm R, blade R, arm L, blade L */, doorA: 13, doorB: 14, handL: 15, fingL: 16, foreL: 17, upL: 18, handR: 19, fingR: 20, foreR: 21, upR: 22, fan: 23, count: 24 } as const;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const FORE = 0.265, UPPER = 0.3;                                   // elbow to wrist, shoulder to elbow
const SKIN = 0xa9714c, SKIN2 = 0x9a6040, PALM = 0xc18a68, NAIL = 0xd6a68c;

/**
 * A right hand closed round a pipe that runs along local z through the origin. x points from the pipe to the palm, y is the way the fingers
 * leave the palm before they curl round, +z is the thumb side. The left hand is the same shape mirrored in z.
 */
const FINGERS = [ // z on the pipe, radius, how far forward the knuckle sits, reach round the pipe
  { z: 0.0315, r: 0.0089, f: 0.005, k: 1 }, { z: 0.0105, r: 0.0092, f: 0.006, k: 1.05 }, { z: -0.0105, r: 0.0088, f: 0.002, k: 1 }, { z: -0.0305, r: 0.0078, f: -0.006, k: 0.86 },
];
const WRIST: V3 = [0.044, -0.064, -0.03];
export function hand(hi: boolean) {
  const cell = hi ? 0.006 : 0.0098;
  const palm: Solid[] = [], fing: Solid[] = [], paint: Solid[] = [];
  const ring = (a: number, r: number, z: number): V3 => [Math.cos(a) * r, Math.sin(a) * r, z];
  for (const [i, F] of FINGERS.entries()) {
    const M: V3 = [0.0275, 0.0245 + F.f, F.z], a0 = Math.atan2(M[1], M[0]), z = F.z, P = ring(a0 + 1.24 * F.k, 0.0315, z + 0.001), D = ring(a0 + 2.12 * F.k, 0.0275, z + 0.0015), E = ring(a0 + 2.86 * F.k, 0.0262, z + 0.002);
    const base: V3 = [0.0415, -0.047, -0.03 + (F.z + 0.03) * 0.42];
    palm.push({ a: base, b: M, r: 0.0128, r2: 0.0108, c: SKIN, k: 0.011 }, { a: M, r: 0.0118, c: SKIN2, k: 0.006 });
    fing.push({ a: M, b: P, r: F.r * 1.06, r2: F.r * 0.98, c: SKIN, k: 0.0035 }, { a: P, b: D, r: F.r * 1.0, r2: F.r * 0.9, c: SKIN, k: 0.0025 }, { a: D, b: E, r: F.r * 0.9, r2: F.r * 0.8, c: PALM, k: 0.0025 }, { a: P, r: F.r * 1.03, c: SKIN2, k: 0.003 });
    const o = 1 + (F.r * 0.8) / 0.0262, n = ring(a0 + 2.8 * F.k, 0.0262 * o, z + 0.002); paint.push({ a: n, r: [0.0042, 0.0062, 0.0048], rot: [0, 0, a0 + 2.8 * F.k], c: NAIL, paint: true });
  }
  palm.push({ a: [0.035, -0.03, 0.0], r: [0.0125, 0.03, 0.03], rot: [0, 0, 0.12], c: SKIN, k: 0.012 });
  palm.push({ a: [0.0435, -0.066, -0.036], b: [0.0415, -0.04, -0.022], r: 0.0165, r2: 0.0165, c: SKIN, k: 0.016 }, { a: [0.0435, -0.064, -0.022], b: [0.036, -0.028, 0.026], r: 0.0155, r2: 0.0145, c: SKIN, k: 0.014 });
  palm.push({ a: WRIST, b: [0.0466, -0.081, -0.036], r: 0.0172, r2: 0.0085, c: SKIN, k: 0.014 }); // runs on inside the forearm so the join is a soft crease
  // thumb lies along the pipe on the driver's side
  const t0: V3 = [0.030, -0.026, 0.030], t1: V3 = [0.0175, -0.0255, 0.0505], t2: V3 = [0.0085, -0.0268, 0.0705], t3: V3 = [0.003, -0.0258, 0.0845];
  palm.push({ a: t0, b: t1, r: 0.0148, r2: 0.0114, c: SKIN, k: 0.01 }, { a: t1, b: t2, r: 0.0112, r2: 0.0104, c: SKIN, k: 0.004 }, { a: t2, b: t3, r: 0.0106, r2: 0.0092, c: SKIN, k: 0.004 }, { a: t2, r: 0.011, c: SKIN2, k: 0.004 });
  paint.push({ a: [0.0062, -0.0358, 0.0835], r: [0.0062, 0.004, 0.0078], rot: [0.05, 0.2, 0.25], c: NAIL, paint: true });
  // the web between thumb and index finger
  palm.push({ a: [0.034, -0.004, 0.030], b: [0.024, -0.016, 0.046], r: 0.0085, r2: 0.007, c: SKIN, k: 0.014 });
  const g = blob([...palm, ...fing, ...paint], cell), near = (S: Solid[], x: number, y: number, z: number) => { let d = 9; for (const s of S) { if (!s.b || Array.isArray(s.r)) continue; const e = [s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]], t = clamp(((x - s.a[0]) * e[0] + (y - s.a[1]) * e[1] + (z - s.a[2]) * e[2]) / (e[0] ** 2 + e[1] ** 2 + e[2] ** 2), 0, 1); d = Math.min(d, Math.hypot(x - s.a[0] - e[0] * t, y - s.a[1] - e[1] * t, z - s.a[2] - e[2] * t) - lerp(s.r, s.r2 ?? s.r, t)); } return d; };
  const w = new Float32Array(g.pos.length / 3); for (let i = 0; i < w.length; i++) { const [x, y, z] = [g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]]; w[i] = clamp(0.5 + (near(palm, x, y, z) - near(fing, x, y, z)) / 0.012, 0, 1); }
  return { g, w };
}

interface Arm { side: 1 | -1; hand: number; phi: number; grip: number; from: number; to: number; t: number; rest: THREE.Matrix4 }

export class Rig {
  readonly mesh: THREE.SkinnedMesh; readonly bones: THREE.Bone[] = []; readonly skeleton: THREE.Skeleton;
  private rest = new Map<number, THREE.Matrix4>(); private arms: Arm[]; private turn = 0; private turnRate = 0; private still = 0;
  private needle = { speed: 0, limit: 60, rpm: 0, airA: 8, airB: 8 }; private door = [0, 0]; private stalk = 0; private fan = 0;
  constructor(private c: Cab, mat: THREE.Material, white: [number, number], private hi: boolean, private grip: ReturnType<typeof hand>) {
    for (let i = 0; i < BONE.count; i++) { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; this.bones.push(b); }
    const k = new Kit(white, !hi); this.arms = [{ side: 1, hand: BONE.handL, phi: 0, grip: 0, from: 0, to: 0, t: 1, rest: new THREE.Matrix4() }, { side: -1, hand: BONE.handR, phi: 0, grip: 0, from: 0, to: 0, t: 1, rest: new THREE.Matrix4() }];
    for (const a of this.arms) a.phi = a.grip = this.home(a);
    this.wheel(k); this.needles(k); this.wipers(k); this.doors(k); this.armsGeo(k); this.legs(k); if (c.retro) this.fanGeo(k);
    this.skeleton = new THREE.Skeleton(this.bones, this.bones.map((_, i) => (this.rest.get(i) ?? new THREE.Matrix4()).clone().invert()));
    this.mesh = new THREE.SkinnedMesh(k.geometry(true), mat); this.mesh.bindMode = THREE.DetachedBindMode; this.mesh.bind(this.skeleton, new THREE.Matrix4()); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
  }
  private home(a: Arm) { return -a.side * (this.c.retro ? 1.12 : 1.2); }          // ten to two, measured from twelve o'clock, clockwise positive

  // ---- shapes
  private wheel(k: Kit) {
    const P = this.c.pal, R = this.c.wheel.r, hi = this.hi, retro = this.c.retro, seg = hi ? 54 : 30, rim: Style = { c: 0x1e1f21, r: 0.72, grain: 0.7, wear: 0.4 }, pts: V3[] = []; k.bone = BONE.wheel;
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; pts.push([Math.cos(a) * R, Math.sin(a) * R, 0]); }
    k.tube(pts, () => (retro ? [0.0125, 0.0125] : [0.0155, 0.0168]), hi ? 10 : 6, seg, rim, { closed: true, up: [0, 0, 1] });
    for (const s of [1, -1]) { const a = -0.2, dx = Math.cos(a) * s, dy = Math.sin(a), at = (r: number, z: number): V3 => [dx * r, dy * r, z];
      if (retro) k.tube([at(0.03, -0.028), at(R * 0.5, -0.022), at(R, 0)], () => [0.0085, 0.006], 8, 10, P.metal, { up: [0, 0, 1] });
      else { k.tube([at(0.045, -0.024), at(R * 0.42, -0.026), at(R * 0.8, -0.014), at(R - 0.004, -0.001)], (t) => [lerp(0.033, 0.019, Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5)), 0.0085], hi ? 12 : 8, hi ? 12 : 6, { c: 0x2b2d30, r: 0.82, grain: 0.7, wear: 0.4 }, { up: [0, 0, 1] });
        for (let i = 0; i < 2; i++) k.at([dx * (R * 0.5), dy * (R * 0.5) + (i ? -0.009 : 0.009), -0.0135], [0, 0, a * s], () => k.box(0.03, 0.011, 0.006, { c: 0x4b4d50, r: 0.75, wear: 0.8 }, 0.002)); } }
    k.at([0, 0, -0.036], [Math.PI / 2, 0, 0], () => k.lathe(retro ? [[0.04, 0], [0.043, 0.012], [0.036, 0.022], [0.02, 0.028], [0, 0.03]] : [[0.05, 0], [0.066, 0.004], [0.069, 0.013], [0.062, 0.022], [0.04, 0.0275], [0, 0.029]], hi ? 32 : 18, { c: retro ? 0x1a1b1c : 0x2f3134, r: 0.84, grain: 0.8, wear: 0.4 }, Math.PI * 2, retro ? 1 : 1.16));
    k.at([0, 0, -0.0068], null, () => k.plate(0.036, 0.036, 0.0008, 0.018, P.key, { bevel: 0.0002, uv: pic('horn'), face: { c: 0x8d9093, r: 0.85, grain: 0.3 } }));
    // indicator stalk, on the left of the column
    k.bone = BONE.stalk; k.tube([[0, 0, 0], [-0.07, 0.004, 0.004], [-0.15, 0.018, 0.012]], (t) => (t > 0.62 ? 0.0085 : 0.0055), hi ? 10 : 6, 8, P.key); k.at([-0.15, 0.018, 0.012], null, () => k.ball(0.009, 0.009, 0.009, 8, P.key));
  }
  private needles(k: Kit) {
    const D = this.c.dials.at, tip = (b: number, len: number, w: number, col: number, z: number, cap: number) => { k.bone = b; const s: Style = { c: col, r: 0.6, grain: 0, lamp: LAMP.needle }; const a = [k.vert(-w, -len * 0.22, z, 0, 0, 1, s), k.vert(w, -len * 0.22, z, 0, 0, 1, s), k.vert(w * 0.35, len, z, 0, 0, 1, s), k.vert(-w * 0.35, len, z, 0, 0, 1, s)]; k.quad(a[0], a[1], a[2], a[3]); if (cap) k.at([0, 0, z - 0.001], [Math.PI / 2, 0, 0], () => k.lathe([[cap, 0], [cap, 0.003], [cap * 0.7, 0.0045], [0, 0.0045]], this.hi ? 16 : 10, { c: 0x141517, r: 0.7, grain: 0.1 })); };
    tip(BONE.speed, D.speed[2] * 0.82, 0.0019, 0xff5a2a, 0.0034, 0.0085); tip(BONE.airA, D.air[2] * 0.8, 0.0017, 0xff5a2a, 0.0036, 0.008); tip(BONE.airB, D.air[2] * 0.66, 0.0022, 0xf2efe4, 0.0026, 0); tip(BONE.rpm, D.rpm[2] * 0.8, 0.0014, 0xff5a2a, 0.0032, 0.006); tip(BONE.temp, D.temp[2] * 0.8, 0.0014, 0xff5a2a, 0.0032, 0.006);
    // speed-limit bug: a small red wedge riding the edge of the speedometer
    k.bone = BONE.limit; const r = D.speed[2], s: Style = { c: 0xff2d1c, r: 0.6, grain: 0, lamp: LAMP.needle }; k.tri(k.vert(-0.0036, r * 1.0, 0.0022, 0, 0, 1, s), k.vert(0, r * 0.8, 0.0022, 0, 0, 1, s), k.vert(0.0036, r * 1.0, 0.0022, 0, 0, 1, s));
  }
  private wipers(k: Kit) {
    const s: Style = { c: 0x141516, r: 0.7, grain: 0.3, wear: 0.4 }, from = k.count;
    this.c.wipers.forEach((w, i) => { const len = w.r1 - w.r0; k.bone = BONE.wipe + i * 2; k.at([0, 0, 0], [Math.PI / 2, 0, 0], () => k.cyl(0.022, 0.018, 0.03, 10, s)); k.at([(w.r0 + w.r1) / 4, 0, 0.018], null, () => k.box((w.r0 + w.r1) / 2, 0.015, 0.009, s, 0.003));
      k.bone = BONE.wipe + i * 2 + 1; k.box(len, 0.007, 0.012, { ...s, c: 0x0c0c0d }, 0.001); k.at([0, 0, 0.011], null, () => k.box(len * 0.62, 0.012, 0.007, s, 0.002)); k.at([0, 0, 0.016], null, () => k.box(0.05, 0.02, 0.012, s, 0.003)); });
    for (let i = from; i < k.count; i++) k.lamp[i * 2 + 1] = 2;                                                   // outside parts
  }
  private doors(k: Kit) {
    const { door: d, pal: P } = this.c, w = (d.z1 - d.z0) / 2 - 0.008, h = d.y1 - d.y0, s: Style = { c: this.c.retro ? 0x9c9b94 : 0x2a2c2f, r: 0.6, m: this.c.retro ? 0.6 : 0.1, grain: 0.5, wear: 0.6 };
    for (const sg of [-1, 1]) { k.bone = sg < 0 ? BONE.doorA : BONE.doorB; const box = (z: number, y: number, W: number, H: number, st = s, x = 0, t = 0.034) => k.at([x, y, sg * z], null, () => k.box(t, H, W, st, 0.006));
      box(0.025, h / 2, 0.05, h); box(w - 0.02, h / 2, 0.04, h); box(w / 2, h - 0.035, w, 0.07); box(w / 2, 0.075, w, 0.15); box(w - 0.004, h / 2, 0.012, h, P.rubber, 0, 0.026);
      if (this.c.retro) box(w / 2, h * 0.42, w, 0.05);
      k.tube([[-0.015, 0.62, sg * (w - 0.075)], [-0.06, 0.635, sg * (w - 0.075)], [-0.068, 0.7, sg * (w - 0.075)], [-0.068, 1.5, sg * (w - 0.075)], [-0.06, 1.565, sg * (w - 0.075)], [-0.015, 1.58, sg * (w - 0.075)]], 0.013, this.hi ? 7 : 5, this.hi ? 12 : 8, P.pole); }
  }
  private fanGeo(k: Kit) {
    const at: V3 = [-0.4, 0.2, this.c.glassZ(-0.4, 0.2) - 0.16], P = this.c.pal, m = facing(at, [0.5, -0.25, -0.9]); this.rest.set(BONE.fan, new THREE.Matrix4()); k.bone = BONE.root;
    k.mat(m, () => { for (const r of [0.018, 0.04, 0.062]) k.at([0, 0, 0.018 - r * 0.12], [Math.PI / 2, 0, 0], () => k.lathe([[r, -0.001], [r + 0.0012, 0], [r, 0.001], [r - 0.0012, 0], [r, -0.001]], 26, P.metal)); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.tube([[Math.cos(a) * 0.016, Math.sin(a) * 0.016, 0.017], [Math.cos(a) * 0.063, Math.sin(a) * 0.063, 0.01], [Math.cos(a) * 0.066, Math.sin(a) * 0.066, -0.016]], 0.001, 4, 5, P.metal, { caps: false }); }
      k.at([0, 0, -0.05], [Math.PI / 2, 0, 0], () => k.cyl(0.022, 0.018, 0.034, 14, P.trim, 0.004)); k.tube([[0, 0, -0.035], [0, 0.07, -0.035], [0, 0.16, 0.0]], 0.006, 6, 8, P.metal); });
    k.bone = BONE.fan; for (let i = 0; i < 3; i++) k.at([0, 0, 0], [0, 0, (i * Math.PI * 2) / 3], () => k.grid(3, 3, (u, v) => { const r = 0.008 + v * 0.048, a = (u - 0.5) * (0.7 + v * 0.5); return [Math.sin(a) * r, Math.cos(a) * r, a * 0.011]; }, { c: 0x7ba7a0, r: 0.5, grain: 0.2 }));
    this.fanAt = m;
  }
  private fanAt: THREE.Matrix4 | null = null;

  private armsGeo(k: Kit) {
    const { g, w } = this.grip, hi = this.hi, st: Style = { c: SKIN, r: 0.62, grain: SKIN_GRAIN, wear: 0 };
    for (const a of this.arms) {
      const mz = a.side; // left hand: mirrored in z
      const M = new THREE.Matrix4().makeScale(1, 1, -mz);
      k.mat(M, () => { const base = k.count; k.bone = a.hand; k.blob(g, st); for (let i = 0; i < w.length; i++) { const o = (base + i) * 4; k.skinI[o] = a.hand; k.skinI[o + 1] = a.hand + 1; k.skinW[o] = 1 - w[i]; k.skinW[o + 1] = w[i]; } });
      // forearm rest frame in hand space: y from wrist to elbow, x on the back of the arm
      const W = V(WRIST[0], WRIST[1], WRIST[2] * -mz), y = V(0.14, -0.93, -0.33 * -mz).normalize(), x = V(1, 0, 0).addScaledVector(y, -y.x).normalize(), z = V(0, 0, 0).crossVectors(x, y), F = new THREE.Matrix4().makeBasis(x, y, z).setPosition(W);
      a.rest = F; this.rest.set(a.hand + 2, F); this.rest.set(a.hand + 3, F.clone().multiply(new THREE.Matrix4().makeTranslation(0, FORE, 0)));
      const total = FORE + UPPER * 0.55, sm = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
      const at = (yy: number): [number, number, number] => (yy < 0.05 ? [a.hand, a.hand + 2, sm((yy + 0.02) / 0.06)] : [a.hand + 2, a.hand + 3, sm((yy - FORE + 0.05) / 0.1)]);
      const prof: [number, number, number][] = [[-0.036, 0.015, 0.0085], [-0.004, 0.0252, 0.0188], [0.014, 0.0268, 0.0203], [0.035, 0.0272, 0.0208], [0.09, 0.0325, 0.0275], [0.155, 0.039, 0.035], [0.215, 0.041, 0.038], [FORE, 0.039, 0.041], [0.33, 0.044, 0.045], [0.5, 0.05, 0.05]];
      const wid = (yy: number): [number, number] => { let i = 0; while (i < prof.length - 2 && prof[i + 1][0] < yy) i++; const t = sm((yy - prof[i][0]) / (prof[i + 1][0] - prof[i][0])); return [lerp(prof[i][1], prof[i + 1][1], t), lerp(prof[i][2], prof[i + 1][2], t)]; };
      k.mat(F, () => {
        const len = total + 0.036; k.tube([[0, -0.036, 0], [0, total / 2, 0], [0, total, 0]], (t) => wid(-0.036 + t * len), hi ? 13 : 8, hi ? 16 : 10, st, { up: [1, 0, 0], caps: false, boneAt: (t) => at(-0.036 + t * len) });
        // short sleeve: pale blue shirt with a darker cuff band
        k.bone = a.hand + 3; const y0 = FORE + 0.1, shirt: Style = { c: 0xa9c0d4, r: 0.92, grain: 0.7 }, r = (t: number): [number, number] => [0.066 + t * 0.012, 0.064 + t * 0.012];
        k.tube([[0, y0 + 0.004, 0], [0, y0 + 0.2, 0]], (t) => r(t), hi ? 18 : 10, hi ? 3 : 2, shirt, { up: [1, 0, 0], caps: false }); k.tube([[0, y0 + 0.022, 0], [0, y0, 0]], () => [0.0672, 0.0652], hi ? 18 : 10, 1, { c: 0x2d4a72, r: 0.92, grain: 0.6 }, { up: [1, 0, 0], caps: false }); k.tube([[0, y0, 0], [0, y0 + 0.05, 0]], () => [-0.0645, 0.0625], hi ? 18 : 10, 1, { c: 0x5b6b7a, r: 0.95 }, { up: [1, 0, 0], caps: false });
        if (a.side === 1) { // watch on the left wrist
          k.bone = a.hand + 2; const wy = 0.036, [ww, wt] = wid(wy), n = 24, pts: V3[] = []; for (let i = 0; i < n; i++) { const g2 = (i / n) * Math.PI * 2; pts.push([Math.cos(g2) * (wt + 0.0018), wy, Math.sin(g2) * (ww + 0.0018)]); }
          k.tube(pts, () => [0.0014, 0.009], 4, hi ? 22 : 14, { c: 0x2a211b, r: 0.8, grain: 0.6, wear: 0.4 }, { closed: true, up: [0, 1, 0] });
          k.at([wt + 0.001, wy, 0], [0, 0, -Math.PI / 2], () => { k.lathe([[0.0165, -0.002], [0.0185, 0.001], [0.0185, 0.0055], [0.0165, 0.0078], [0.0152, 0.0078], [0.0152, 0.0068], [0, 0.0068]], hi ? 24 : 14, { c: 0xb9babb, r: 0.32, m: 0.85, grain: 0.1 }); });
          k.mat(new THREE.Matrix4().makeBasis(V(0, 0, 1), V(0, -1, 0), V(1, 0, 0)).setPosition(wt + 0.0082, wy, 0), () => k.plate(0.03, 0.03, 0.0002, 0.015, st, { bevel: 0, seg: hi ? 6 : 3, uv: pic('watch'), face: { c: 0xffffff, r: 0.4, grain: 0 } }));
        }
      });
    }
  }

  /** Lap, shins and shoes, so looking down shows somebody driving. The right foot rests on the accelerator. */
  private legs(k: Kit) {
    const cloth: Style = { c: 0x22262f, r: 0.95, grain: 0.8 }, shoe: Style = { c: 0x17171a, r: 0.55, grain: 0.3, wear: 0.4 }, f = this.c.plat, hi = this.hi; k.bone = BONE.root;
    for (const s of [1, -1]) { const x = s > 0 ? 0.19 : -0.06, z = s > 0 ? 0.42 : 0.5; // left foot flat, right foot forward
      k.tube([[s * 0.1, -0.74, -0.16], [s * 0.115 + (x - s * 0.1) * 0.4, -0.7, 0.12], [x + s * 0.03, -0.715, 0.335], [x + s * 0.025, -0.79, 0.41], [x + s * 0.01, f + 0.28, z - 0.03], [x, f + 0.1, z]], (t) => (t < 0.5 ? [0.088 - t * 0.04, 0.082 - t * 0.036] : [0.068 - (t - 0.5) * 0.03, 0.064 - (t - 0.5) * 0.024]), hi ? 14 : 9, hi ? 16 : 10, cloth, { up: [0, 1, 0.1] });
      k.at([x, f + (s > 0 ? 0.045 : 0.085), z + 0.075], [s > 0 ? 0 : -0.45, s * 0.12, 0], () => k.ball(0.044, 0.04, 0.135, hi ? 14 : 9, shoe)); }
  }

  // ---- motion
  /** rad: + is anticlockwise as the driver sees it, so the bus turns left. */
  setWheel(rad: number) { this.target = rad; }
  private target = 0;
  setNeedles(v: { speed: number; limit: number; rpm: number; air: number }) { this.want = v; }
  private want = { speed: 0, limit: 50, rpm: 0, air: 8 };
  doorsOpen = false; indicator = 0; wipe = 0; night = 0;

  update(dt: number, t: number) {
    const { wheel, dials, wipers, arc, door } = this.c, b = this.bones, m = new THREE.Matrix4(), r = new THREE.Matrix4();
    const last = this.turn; this.turn = this.target; this.turnRate = dt > 0 ? (this.turn - last) / dt : 0;
    b[BONE.wheel].matrixWorld.copy(wheel.m).multiply(r.makeRotationZ(this.turn));
    const n = this.needle, w = this.want; n.speed = damp(n.speed, w.speed, 9, dt); n.limit = damp(n.limit, w.limit, 6, dt); n.rpm = damp(n.rpm, w.rpm, 10, dt); n.airA = damp(n.airA, w.air, 3, dt); n.airB = damp(n.airB, Math.max(0, w.air - 0.35 + Math.sin(t * 0.21) * 0.12), 2.2, dt);
    const dial = (i: number, d: readonly number[], f: number) => { b[i].matrixWorld.copy(dials.m).multiply(m.makeTranslation(d[0], d[1], 0)).multiply(r.makeRotationZ(SWEEP / 2 - clamp(f, -0.01, 1.02) * SWEEP)); };
    const shake = Math.sin(t * 61) * 0.0016 * (0.3 + n.rpm); // engine tremble
    dial(BONE.speed, dials.at.speed, n.speed / 120 + shake * 0.5); dial(BONE.limit, dials.at.speed, n.limit / 120); dial(BONE.rpm, dials.at.rpm, n.rpm * 0.93 + shake); dial(BONE.airA, dials.at.air, n.airA / 12); dial(BONE.airB, dials.at.air, n.airB / 12); dial(BONE.temp, dials.at.temp, 0.5);
    this.stalk = damp(this.stalk, this.indicator, 18, dt); b[BONE.stalk].matrixWorld.copy(wheel.m).multiply(m.makeTranslation(-0.05, 0.012, -0.085)).multiply(r.makeRotationZ(-this.stalk * 0.17));
    // wipers: lay each blade on the glass by its two ends
    const ang = lerp(arc[0], arc[1], clamp(this.wipe, 0, 1)), at = (q: Cab['wipers'][0], rr: number, off: number) => { const x = q.x + Math.cos(ang) * rr, y = q.y + Math.sin(ang) * rr; return V(x, y, this.c.glassZ(x, y) + off); };
    wipers.forEach((q, i) => { const A = at(q, q.r0, 0.012), B = at(q, q.r1, 0.012), P = at(q, 0, 0.03), mid = A.clone().add(B).multiplyScalar(0.5), lay = (o: THREE.Vector3, d: THREE.Vector3, bone: THREE.Bone) => { const X = d.normalize(), Z = V(0, 0.08, 1).addScaledVector(X, -(X.z + X.y * 0.08)).normalize(), Y = V(0, 0, 0).crossVectors(Z, X); bone.matrixWorld.makeBasis(X, Y, Z).setPosition(o); }; mid.z += 0.012; lay(P, mid.clone().sub(P), b[BONE.wipe + i * 2]); lay(A.clone().add(B).multiplyScalar(0.5), B.sub(A), b[BONE.wipe + i * 2 + 1]); });
    // doors swing in and fold flat against the posts
    for (const i of [0, 1]) { const go = this.doorsOpen ? 1 : 0; this.door[i] += clamp(go - this.door[i], -dt / 1.25, dt / 1.05); const e = this.door[i], s = e * e * (3 - 2 * e), sg = i ? -1 : 1; b[BONE.doorA + i].matrixWorld.makeRotationY(sg * s * 1.5).setPosition(this.c.xl + 0.012, door.y0, i ? door.z0 + 0.004 : door.z1 - 0.004); }
    if (this.fanAt) { this.fan += dt * 26; b[BONE.fan].matrixWorld.copy(this.fanAt).multiply(r.makeRotationZ(this.fan)); }
    this.hands(dt);
    this.skeleton.update();
  }

  /** Hands hold the rim and travel with it; when one runs out of reach it lets go and takes a fresh grip while the other holds. */
  private hands(dt: number) {
    const turn = -this.turn, [L, R] = this.arms, cw = Math.sign(-this.turnRate) || 0, fast = Math.abs(this.turnRate); this.still = fast < 0.25 ? this.still + dt : 0;
    for (const a of this.arms) { if (a.t >= 1) a.phi = a.grip + turn; }
    for (const a of this.arms) {
      if (a.t < 1) continue; const o = a === L ? R : L, home = this.home(a), lim = a.side > 0 ? [-2.45, 0.62] : [-0.62, 2.45], out = a.phi < lim[0] || a.phi > lim[1];
      if (!out && !(this.still > 0.5 && Math.abs(a.phi - home) > 0.6 && o.t >= 1)) continue;
      if (o.t < 1 && !(Math.abs(a.phi) > 2.9)) continue;                                                      // keep one hand on the wheel
      let to = home; if (out && this.still < 0.3) to = cw > 0 ? (a.side > 0 ? -1.75 : 0.5) : (a.side > 0 ? -0.5 : 1.75);
      const ref = o.phi; if (a.side > 0) to = Math.min(to, ref - 0.62); else to = Math.max(to, ref + 0.62);     // never on top of each other
      to = clamp(to, lim[0] + 0.1, lim[1] - 0.1); a.from = a.phi; a.to = to - turn; a.t = 0;
    }
    for (const a of this.arms) {
      let lift = 0; if (a.t < 1) { a.t = Math.min(1, a.t + dt / clamp(0.34 - fast * 0.03, 0.17, 0.34)); const e = a.t * a.t * (3 - 2 * a.t); a.phi = lerp(a.from, a.to + turn, e); lift = Math.sin(Math.PI * a.t); if (a.t >= 1) { a.grip = a.to; a.phi = a.grip + turn; } }
      this.pose(a, lift);
    }
  }
  private pose(a: Arm, lift: number) {
    const { wheel } = this.c, b = this.bones, s = Math.sin(a.phi), c = Math.cos(a.phi), Rn = V(-s, 0, 0).addScaledVector(wheel.u, c), roll = 0.62 + 0.5 * c;
    const x = Rn.clone().multiplyScalar(Math.cos(roll)).addScaledVector(wheel.n, Math.sin(roll)), y = Rn.clone().multiplyScalar(Math.sin(roll)).addScaledVector(wheel.n, -Math.cos(roll)), z = V(0, 0, 0).crossVectors(x, y);
    const H = new THREE.Matrix4().makeBasis(x, y, z).setPosition(wheel.c.clone().addScaledVector(Rn, wheel.r).addScaledVector(x, lift * 0.045)); b[a.hand].matrixWorld.copy(H);
    b[a.hand + 1].matrixWorld.copy(H).multiply(new THREE.Matrix4().makeTranslation(0.0275, 0.0245, 0)).multiply(new THREE.Matrix4().makeRotationZ(-lift * 0.75)).multiply(new THREE.Matrix4().makeTranslation(-0.0275, -0.0245, 0));
    // two-bone arm; the shoulder gives a little when the reach is long
    const W = V(WRIST[0], WRIST[1], -WRIST[2] * a.side).applyMatrix4(H), S = V(a.side * 0.195, -0.29, -0.06), d = W.clone().sub(S), max = (FORE + UPPER) * 0.97; if (d.length() > max) { S.addScaledVector(d.clone().normalize(), d.length() - max); d.copy(W).sub(S); }
    const l = d.length(), ca = (UPPER * UPPER + l * l - FORE * FORE) / (2 * l), h = Math.sqrt(Math.max(0, UPPER * UPPER - ca * ca)), dir = d.clone().normalize(), pole = V(a.side * 0.4, -1, -0.1); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const E = S.clone().addScaledVector(dir, ca).addScaledVector(pole, h), bone = (o: THREE.Vector3, to: THREE.Vector3, up: THREE.Vector3, i: number) => { const Y = to.clone().sub(o).normalize(), X = up.clone().addScaledVector(Y, -up.dot(Y)).normalize(), Z = V(0, 0, 0).crossVectors(X, Y); b[i].matrixWorld.makeBasis(X, Y, Z).setPosition(o); return X; };
    const back = bone(W, E, x, a.hand + 2); bone(E, S, back, a.hand + 3);
  }
  dispose() { this.mesh.geometry.dispose(); this.skeleton.dispose(); }
}

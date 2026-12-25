// From "what is this person doing" to joint angles. A pose is 61 numbers, so any two poses can be blended; feet are placed first and the legs solved to reach them, which is why nobody skates.
import type { PedAnim } from '../../core/types';
import { clamp, damp, lerp, wrap } from '../../core/shared';
import type { Carry, Style } from './kinds';
import { CART } from './props';
import { BROLLY, CARRY, CHEST, ELH, FG1, FG2, FOR, FOT, GRIP, HEAD, HND, HPH, IDX, KNH, PELV, SHH, SHN, ss, SWING, THI, TOE, UPP, armB, legB, type Skel } from './skel';

// layout: root offset 3, root turn 4, chest 4, head 4, then per arm: upper 4, fore 4, hand 4, curl, index curl; per leg: ankle 3, pitch, yaw, toe bend, knee direction 3
const QR = 3, QC = 7, QH = 11, AR = 15, LG = 43; export const NP = 61;
type Q = [number, number, number, number]; type V = [number, number, number];
const PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos;

const mul = (a: ArrayLike<number>, b: ArrayLike<number>, i = 0, j = 0): Q => {
  const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3];
  return [ax * bw + aw * bx + ay * bz - az * by, ay * bw + aw * by + az * bx - ax * bz, az * bw + aw * bz + ax * by - ay * bx, aw * bw - ax * bx - ay * by - az * bz];
};
const conj = (a: Q): Q => [-a[0], -a[1], -a[2], a[3]];
const rx = (a: number): Q => [sin(a / 2), 0, 0, cos(a / 2)], ry = (a: number): Q => [0, sin(a / 2), 0, cos(a / 2)], rz = (a: number): Q => [0, 0, sin(a / 2), cos(a / 2)];
/** turn about y, then x, then z, applied to the body in the order z, x, y */
const eul = (x: number, y: number, z: number): Q => mul(mul(ry(y), rx(x)), rz(z));
const rot = (q: ArrayLike<number>, x: number, y: number, z: number, i = 0): V => {
  const a = q[i], b = q[i + 1], c = q[i + 2], w = q[i + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  return [x + w * tx + b * tz - c * ty, y + w * ty + c * tx - a * tz, z + w * tz + a * ty - b * tx];
};
const norm = (v: V): V => { const l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; // Math.hypot is several times slower
  return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** rotation whose columns are the three axes */
const basis = (x: V, y: V, z: V): Q => {
  const t = x[0] + y[1] + z[2]; let s: number;
  if (t > 0) { s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  if (x[0] > y[1] && x[0] > z[2]) { s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  if (y[1] > z[2]) { s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
};
const mid = (a: ArrayLike<number>, b: ArrayLike<number>, k = 0.5): Q => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -k : k, x = a[0] * (1 - k) + b[0] * s, y = a[1] * (1 - k) + b[1] * s, z = a[2] * (1 - k) + b[2] * s, w = a[3] * (1 - k) + b[3] * s, l = Math.sqrt(x * x + y * y + z * z + w * w) || 1; return [x / l, y / l, z / l, w / l]; };
/** Two bones from S to T bending towards `pole`. Returns unit directions and how far T can really be reached. */
function twoBone(S: V, T: V, l1: number, l2: number, pole: V): [V, V, V] {
  const d: V = [T[0] - S[0], T[1] - S[1], T[2] - S[2]], len = clamp(Math.sqrt(dot(d, d)), Math.abs(l1 - l2) + 0.01, (l1 + l2) * 0.9995), n = norm(d), a = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const k = dot(pole, n); let p: V = [pole[0] - n[0] * k, pole[1] - n[1] * k, pole[2] - n[2] * k]; if (dot(p, p) < 1e-6) p = [0.01, 0, 1]; p = norm(p);
  const e: V = [n[0] * a + p[0] * h, n[1] * a + p[1] * h, n[2] * a + p[2] * h];
  return [norm(e), norm([n[0] * len - e[0], n[1] * len - e[1], n[2] * len - e[2]]), p];
}

/** Everything the crowd remembers about one person between frames. */
export interface Mind {
  sk: Skel; st: Style; carry: Carry; r: Float32Array;       // r: eight fixed random numbers
  g: number;                                                // girth factor
  anim: PedAnim | 'getup'; t: number;                       // time in this animation
  from: Float32Array; cur: Float32Array; bt: number; bd: number;
  phase: number; mv: number; run: number; turn: number; head: number; spd: number;
  brolly: number; lag: V; lagV: V; clock: number; scale: number; belly: number;
}
export const newMind = (sk: Skel, st: Style, carry: Carry, r: Float32Array, g: number, scale: number, belly: number): Mind => ({ sk, st, carry, r, g, scale, belly, anim: 'idle', t: 9, from: new Float32Array(NP), cur: new Float32Array(NP), bt: 1, bd: 1, phase: r[0], mv: 0, run: 0, turn: 0, head: NaN, spd: 0, brolly: 0, lag: [0, 0, 0], lagV: [0, 0, 0], clock: r[1] * 60 });

const STRAP = 1.8, READER = 1.15; // metres over the bus floor: strap loops and rail, card readers (1.4 to 1.5 over the road)
const T = new Float32Array(NP), ALT = new Float32Array(NP);
const set = (p: Float32Array, i: number, q: Q) => { p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; p[i + 3] = q[3]; };

// ---------------------------------------------------------------- arms
/** Swing the arm from the shoulder: fwd up in front, abd out to the side, flex = elbow, tw turns the palm (+ = palm to the back), wr bends the wrist. */
function armFK(p: Float32Array, s: number, fwd: number, abd: number, flex: number, tw = 0, wr = 0, curl = 0.35, idx = curl * 0.8) {
  const g = s ? -1 : 1, o = AR + s * 14; set(p, o, mul(rz(g * abd), rx(-fwd))); set(p, o + 4, mul(rx(-flex), ry(-g * tw))); set(p, o + 8, rz(-g * wr)); p[o + 12] = curl; p[o + 13] = idx;
}
/** Put the hand at T (rest-pose coordinates of the trunk). palm and fing are the directions the palm and fingers should face. */
function reach(p: Float32Array, m: Mind, s: number, t: V, pole: V, palm?: V, fing?: V, curl = 0.35, idx = curl * 0.8) {
  const k = m.sk, g = s ? -1 : 1, o = AR + s * 14, S: V = [g * k.shX * m.g, k.shY, 0], [a, b, h] = twoBone(S, t, k.shY - k.elbY, k.elbY - k.wriY, pole);
  const y1: V = [-a[0], -a[1], -a[2]], z1: V = [-h[0], -h[1], -h[2]], zz = norm([z1[0] - y1[0] * dot(z1, y1), z1[1] - y1[1] * dot(z1, y1), z1[2] - y1[2] * dot(z1, y1)]), x = cross(y1, zz), up = basis(x, y1, zz);
  const y2: V = [-b[0], -b[1], -b[2]]; let fo = basis(x, y2, cross(x, y2)), ha: Q = [0, 0, 0, 1];
  if (palm) {
    const f = norm(fing ?? b), yh: V = [-f[0], -f[1], -f[2]], d = dot(palm, yh), n = norm([palm[0] - yh[0] * d, palm[1] - yh[1] * d, palm[2] - yh[2] * d]), xh: V = [-g * n[0], -g * n[1], -g * n[2]], hw = basis(xh, yh, cross(xh, yh));
    let l = mul(conj(fo), hw); if (l[3] < 0) l = [-l[0], -l[1], -l[2], -l[3]];
    fo = mul(fo, ry(2 * Math.atan2(l[1], l[3]) * 0.72)); ha = mul(conj(fo), hw); // the forearm takes most of the twist
  }
  set(p, o, up); set(p, o + 4, mul(conj(up), fo)); set(p, o + 8, ha); p[o + 12] = curl; p[o + 13] = idx;
}
const leg = (p: Float32Array, s: number, x: number, y: number, z: number, pitch: number, yaw: number, toe: number, kx: number, ky: number, kz: number) => { const o = LG + s * 9; p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = pitch; p[o + 4] = yaw; p[o + 5] = toe; p[o + 6] = kx; p[o + 7] = ky; p[o + 8] = kz; };
/** Foot from its flat position on the floor: raised heel turns about the ball, raised toes about the heel. */
function foot(p: Float32Array, k: Skel, s: number, x: number, lift: number, z: number, pitch: number, yaw: number, toe: number, kn = 0.12) {
  const g = s ? -1 : 1, a = k.ankY, c = cos(pitch), n = sin(pitch); let y = a, d = 0;
  if (pitch > 0) { y = 0.01 + (a - 0.01) * c + k.ballZ * n; d = k.ballZ + (a - 0.01) * n - k.ballZ * c; } else if (pitch < 0) { y = a * c - k.heelZ * n; d = -k.heelZ + a * n + k.heelZ * c; }
  const w = g * yaw; leg(p, s, x + d * sin(w), y + lift, z + d * cos(w), pitch, w, toe, g * kn + sin(w), 0, 1);
}

// ---------------------------------------------------------------- standing and walking
function stand(p: Float32Array, m: Mind, shift: number, breathe: number) {
  const k = m.sk, st = m.st, fx = (k.hipX * m.g + 0.012 + st.wide), sw = shift * 0.04 * k.u, a = Math.abs(shift), free = shift > 0 ? 1 : 0; // weight on the left when shift > 0
  p[0] = sw; p[1] = -0.008 * k.u - 0.01 * a; p[2] = -0.012 * k.u; set(p, QR, eul(0, 0.08 * shift, 0.075 * shift));
  set(p, QC, eul(st.lean + breathe * 0.012, -0.09 * shift, -0.105 * shift)); set(p, QH, eul(st.nod - st.lean * 0.7, 0, 0.02 * shift));
  for (const s of [0, 1]) { const f = s === free ? a : 0, g = s ? -1 : 1; foot(p, k, s, g * (fx + 0.03 * f), 0, 0.075 * f * k.u, 0, st.toe + 0.24 * f, 0, 0.12 + 0.2 * f); }
}
const herm = (a: number, b: number, ma: number, mb: number, t: number) => { const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * ma + (3 * t2 - 2 * t3) * b + (t3 - t2) * mb; };
/** Metres covered by one full cycle (two steps) at this speed: longer and quicker steps as people speed up. */
export const cycleLen = (m: Mind, v: number) => { const L = m.sk.hipY / 0.885; return lerp(1.28 * Math.sqrt(Math.max(v, 0.05) / (1.3 * Math.sqrt(L))), 1.85 * Math.pow(Math.max(v, 0.05) / 3, 0.65), m.run) * L * lerp(m.st.stride, 0.5 + 0.5 * m.st.stride, m.run); };
function walk(p: Float32Array, m: Mind, v: number) {
  const k = m.sk, st = m.st, r = m.run, dash = r * clamp((v - 4) / 4, 0, 1), u = k.u, C = v < 0.05 ? 0 : cycleLen(m, v), beta = lerp(0.62, 0.38 - 0.1 * dash, r), pace = clamp(v / 1.3, 0.25, 1.3), half = (C * beta) / 2, zc = lerp(-0.035, -0.05, r) * u, a = m.phase * TAU;
  const strike = lerp(0.26, 0.05, r) * Math.min(1, pace), off = lerp(0.72, 0.85, r) * Math.min(1, pace), lift = lerp(0.03 + 0.012 * st.bounce, 0.15 + 0.13 * dash, r) * u * (0.5 + 0.5 * Math.min(1, pace)), fx = k.hipX * m.g * lerp(0.72, 0.5, r) + st.wide;
  p[0] = 0.02 * u * st.sway * sin(a) * (1 - r * 0.6); p[2] = 0;
  p[1] = lerp(-0.026 * pace - 0.014 * st.bounce * cos(2 * a - 0.75), -0.045 + 0.028 * cos(2 * a - 0.75 - PI * 0.75), r) * u;
  set(p, QR, eul(0.05 * r, -0.12 * pace * cos(a), 0.045 * st.sway * sin(a) * (1 - 0.5 * r)));
  for (const s of [0, 1]) {
    const f = (m.phase + s * 0.5) % 1, g = s ? -1 : 1; let z: number, y = 0, pit: number, toe = 0;
    if (f < beta) { const t = f / beta; z = half * (1 - 2 * t); pit = t < 0.16 ? -strike * (1 - ss(0, 0.16, t)) : off * ss(0.5, 1.12, t) * 1.12; if (pit > 0) toe = -pit * 0.85; }
    else { const t = (f - beta) / (1 - beta), sl = -C * (1 - beta); z = herm(-half, half, sl, sl, t); y = lift * sin(PI * t) ** 1.3 * (1 + 0.3 * (1 - t)); pit = lerp(off, -strike, ss(0, 0.82, t)); toe = pit > 0 ? -pit * 0.85 * (1 - ss(0, 0.45, t)) : 0; }
    foot(p, k, s, g * fx, y, z + zc, pit, st.toe * lerp(0.8, 0.3, r), toe, 0.1);
    if (f < beta * 0.98) reachDown(p, k, m.g, s);
  }
  const tw = 0.17 * pace * st.swing * (1 + 0.5 * r) * cos(a), lean = st.lean + lerp(0.03 * pace, 0.2 + 0.1 * dash, r);
  set(p, QC, eul(lean + 0.012 * cos(2 * a), tw, -0.05 * st.sway * sin(a) * (1 - r))); set(p, QH, eul(st.nod - lean * 0.75, -tw * 0.55, 0.02 * st.sway * sin(a)));
  for (const s of [0, 1]) { const c = -cos(a + s * PI), sw = 0.42 * pace * st.swing; armFK(p, s, lerp(0.02 + sw * c, 0.15 + (0.7 + 0.25 * dash) * c, r), lerp(0.13, 0.2, r) + st.out, lerp(0.2 + 0.16 * pace * (1 + c) * st.swing, 1.55 + 0.25 * c, r), 0.25, 0, lerp(0.4, 1.0, r)); }
}
/** Drop the hips when a planted foot would otherwise be out of reach. */
function reachDown(p: Float32Array, k: Skel, g: number, s: number) {
  const o = LG + s * 9, h = rot(p, (s ? -1 : 1) * k.hipX * g, 0, 0, QR), dx = p[o] - p[0] - h[0], dz = p[o + 2] - p[2] - h[2], L = (k.hipY - k.ankY) * 0.998, v = Math.sqrt(Math.max(0.01, L * L - dx * dx - dz * dz));
  p[1] = Math.min(p[1], p[o + 1] + v - k.hipY - h[1]);
}

// ---------------------------------------------------------------- what the arms do at rest, by habit
function habit(p: Float32Array, m: Mind, moving: number) {
  const k = m.sk, st = m.st, u = k.u, t = m.clock, hip = (k.hipX + 0.085 * u) * m.g, belly = m.belly, slow = sin(t * 0.7 + m.r[2] * 6), idle = 1 - moving;
  if (m.run > 0.4 || (moving > 0.6 && !['back', 'straps', 'belt', 'camera', 'thumb', 'front'].includes(st.idle))) return;
  if (moving > 0.6 && (st.idle === 'thumb' || st.idle === 'front' || st.idle === 'belt') && m.r[3] > 0.35) return;
  const w = k.waistY, back = -0.135 * u * m.g;
  switch (st.idle) {
    case 'back': reach(p, m, 0, [0.035 * u, w - 0.045 * u, back - 0.028], [0.9, 0, -0.8], [0, 0.1, -1], [-1, -0.35, 0], 0.7); reach(p, m, 1, [-0.05 * u, w - 0.075 * u, back - 0.012], [-0.9, 0, -0.8], [0, 0.1, -1], [1, -0.2, 0], 0.55); break;
    case 'front': { const z = (0.15 + belly) * u * m.g; reach(p, m, 0, [0.075 * u, w - 0.09 * u, z], [0.9, 0, -0.5], [-0.25, 0.1, -1], [-1, -0.45, 0.1], 0.35); reach(p, m, 1, [-0.07 * u, w - 0.075 * u, z + 0.022], [-0.9, 0, -0.5], [0.25, 0.1, -1], [1, -0.45, 0.1], 0.35); break; }
    case 'straps': for (const s of [0, 1]) { const g = s ? -1 : 1; reach(p, m, s, [g * 0.125 * u, k.shY - 0.13 * u, 0.13 * u * m.g], [g * 0.75, -0.6, -0.3], [-g * 0.5, 0, -1], [-g * 0.5, 0.75, 0.05], 0.85); } break;
    case 'hips': for (const s of [0, 1]) { const g = s ? -1 : 1; reach(p, m, s, [g * (hip + 0.022), k.hipY + 0.115 * u, 0.02], [g, 0, -0.35], [-g, -0.1, 0], [-g * 0.15, -0.55, 0.8], 0.5); } break;
    case 'belt': for (const s of [0, 1]) { const g = s ? -1 : 1; reach(p, m, s, [g * (hip - 0.035), k.hipY + 0.12 * u, 0.115 * u + belly * 0.6], [g, 0, -0.5], [-g * 0.35, 0, -1], [-g * 0.55, -0.8, 0.1], 0.75); } break;
    case 'fold': { const z = (0.145 + belly * 0.7) * u * m.g, y = k.shY - 0.215 * u; reach(p, m, 0, [-0.055 * u, y, z + 0.032], [0.9, -0.5, 0.25], [0.1, -0.3, -1], [-1, 0.12, -0.12], 0.3); reach(p, m, 1, [0.05 * u, y - 0.035 * u, z], [-0.9, -0.5, 0.25], [-0.1, 0.1, -1], [1, 0.22, 0.05], 0.5); break; }
    case 'camera': { const z = (0.215 + belly) * u, y = lerp(k.hipY + 0.17 * u, k.hipY + 0.2 * u, 0.5 + 0.5 * slow); for (const s of [0, 1]) { const g = s ? -1 : 1; reach(p, m, s, [g * 0.095 * u, y, z - 0.02], [g, -0.4, -0.5], [-g, 0.15, 0], [-g * 0.2, 0.25, 1], 0.75); } break; }
    case 'fan': if (idle > 0.5) { const f = sin(t * 9) * 0.3; armFK(p, 0, 0.05, 0.14 + st.out, 0.25, 0.2); reach(p, m, 1, [-0.13 * u, k.shY - 0.02 * u, 0.22 * u], [-0.7, -0.8, 0], [0.55, 0.1, -1], [0.45 + f, 0.9, 0.1 + f], 0.12); } break; // too hot
    case 'fidget': { const f = sin(t * 2.6 + m.r[4] * 6); for (const s of [0, 1]) armFK(p, s, 0.12 + 0.3 * f * (s ? -1 : 1), 0.25 + 0.1 * sin(t * 1.7), 0.35, 0.3); set(p, QC, eul(st.lean, 0.28 * f, 0.03 * f)); break; }
    case 'drink': case 'thumb': case 'relax': default: {
      for (const s of [0, 1]) armFK(p, s, 0.03 + 0.02 * slow, 0.13 + m.r[5] * 0.05 + st.out, 0.22, 0.3);
      if (st.idle === 'thumb') { const s = m.r[6] > 0.5 || m.carry !== 'none' ? 1 : 0, g = s ? -1 : 1; reach(p, m, s, [g * (hip + 0.005), k.hipY + 0.055 * u, 0.062 * u], [g * 0.9, 0, -0.8], [-g, 0, -0.2], [-g * 0.1, -1, 0.35], 0.3, 0.1); } // hand in the pocket
      if (st.idle === 'drink' && idle > 0.5) { const sip = ss(0.86, 0.95, sin(t * 0.45 + m.r[2] * 6)); if (sip > 0) { const h: V = [0.05 * u, lerp(k.elbY - 0.02, k.chinY - 0.03, sip), lerp(0.2, 0.19, sip) * u]; ALT.set(p); reach(ALT, m, 0, h, [0.9, -0.6, 0], [-1, 0, -0.2], [-0.3, 0.2, 1], 0.95); mixArm(p, ALT, 0, sip); } }
    }
  }
}
function mixArm(p: Float32Array, q: Float32Array, s: number, w: number) { const o = AR + s * 14; for (let i = 0; i < 12; i += 4) { const n = mid(p.subarray(o + i, o + i + 4), q.subarray(o + i, o + i + 4), w); set(p, o + i, n); } p[o + 12] = lerp(p[o + 12], q[o + 12], w); p[o + 13] = lerp(p[o + 13], q[o + 13], w); }

const addQ = (p: Float32Array, i: number, x: number, y: number, z: number) => set(p, i, mul(p.subarray(i, i + 4), eul(x, y, z)));

/** Fill T with the pose wanted right now. */
function target(m: Mind): Float32Array {
  const p = T, k = m.sk, u = k.u, r = m.r, t = m.t, c = m.clock, a = m.anim, sit = a === 'sit' || a === 'peek' || a === 'ride' || a === 'thumb', down = a === 'fall' || a === 'getup' || a === 'pushup' || a === 'lace';
  // legs: a standing pose and a walking pose, mixed by how fast the person goes
  const sh = a === 'dance' || a === 'flag' || a === 'hold' || a === 'tap' ? 0 : clamp(sin(c * 0.42 + r[2] * 6) * 1.9, -1, 1) * (0.55 + 0.45 * r[4]);
  stand(p, m, sh, sin(c * 1.7 + r[5] * 6));
  for (const s of [0, 1]) armFK(p, s, 0.03, 0.14 + m.st.out, 0.22, 0.3);
  if (!sit && !down) {
    const w = ss(0, 1, m.mv);
    if (w < 1) habit(p, m, m.mv);
    if (w > 0) { ALT.set(p); walk(p, m, m.spd); if (w > 0.6) habit(p, m, m.mv); if (w < 1) mixPose(p, ALT, p, w); }
  }
  // glance about now and then
  const look = (ss(0.55, 0.8, sin(c * 0.31 + r[6] * 6)) - ss(0.6, 0.85, sin(c * 0.23 + r[7] * 6 + 2))) * 0.75; if (!down && a !== 'phone' && a !== 'angry' && a !== 'tap') addQ(p, QH, 0, look * (1 - 0.5 * m.mv), 0);
  const umbrellaR = m.carry === 'cart', arm = umbrellaR && m.brolly > 0.5 ? 0 : 1, ag = arm ? -1 : 1; // the free arm does the talking
  switch (a) {
    case 'run': if (m.st.sway > 1.25) { const f = sin(c * 13); reach(p, m, 1, [-(k.shX + 0.05), k.shY + (0.44 + 0.02 * f) * u, 0.13 * u], [-1, 0.2, 0.3], [0, 0, 1], [0.05 + 0.28 * f, 1, 0.1], 0.06); addQ(p, QH, -0.1, 0, 0); } break; // eh wait wait!
    case 'flag': { // arm out over the kerb, palm down, patting the air
      const pat = Math.max(0, sin(c * 6.2)) * ss(-0.2, 0.3, sin(c * 1.1 + r[3] * 6)); set(p, QC, eul(m.st.lean + 0.05, ag * 0.24, ag * -0.05)); addQ(p, QH, 0, ag * 0.34, 0); addQ(p, QR, 0, 0, ag * -0.02);
      const e = (0.505 - 0.02 * pat) * u; reach(p, m, arm, [ag * (k.shX + e * 0.66), k.shY + (0.03 - 0.06 * pat) * u, e * 0.75], [ag * 0.3, -1, -0.1], [0, -1, 0.05], [ag * 0.66, -0.12 - 0.6 * pat, 0.75], 0.04, 0.02); break;
    }
    case 'phone': { const b = sin(c * 1.3) * 0.004; addQ(p, QC, 0.1, 0, 0); addQ(p, QH, 0.5, 0.06, 0); reach(p, m, 1, [-0.055 * u, k.shY - (0.17 + b) * u, (0.265 + m.belly * 0.4) * u], [-0.8, -0.8, 0], [0.12, 0.62, -0.8], [0.12, 0.8, 0.6], 0.42, 0.3); if (m.carry === 'none' && m.brolly < 0.5 && r[3] > 0.45) { const j = sin(c * 5) * 0.008; reach(p, m, 0, [0.05 * u, k.shY - (0.165 + j) * u, (0.275 + m.belly * 0.4) * u], [0.8, -0.8, 0], [-0.3, 0.1, -1], [-0.6, 0.55, 0.45], 0.9, 0.25 + j * 20); } break; }
    case 'wave': { const f = sin(c * 9); reach(p, m, arm, [ag * (k.shX + (0.11 + 0.05 * f) * u), k.shY + 0.33 * u, 0.09 * u], [ag, -0.3, 0], [0, 0.05, 1], [ag * (0.05 + 0.4 * f), 1, 0.05], 0.05); addQ(p, QC, 0, 0, ag * 0.05); addQ(p, QH, -0.06, 0, ag * -0.06); break; }
    case 'angry': {
      const w = ss(0.0, 0.35, sin(c * 1.05 + r[2] * 6)), f = sin(c * 11) * w; // hips, then point
      for (const s of [0, 1]) { const g = s ? -1 : 1; reach(p, m, s, [g * ((k.hipX + 0.107 * u) * m.g), k.hipY + 0.115 * u, 0.02], [g, 0, -0.35], [-g, -0.1, 0], [-g * 0.15, -0.55, 0.8], 0.55); }
      if (w > 0) { ALT.set(p); reach(ALT, m, arm, [ag * 0.1 * u, k.shY + (-0.03 + 0.025 * f) * u, 0.44 * u], [ag * 0.6, -1, 0], [-ag, -0.1, 0], [-ag * 0.1, 0.08 + 0.3 * f, 1], 1.45, 0.02); mixArm(p, ALT, arm, w); }
      addQ(p, QC, 0.07 + 0.09 * w, 0, 0); addQ(p, QH, -0.05 + 0.05 * f, sin(c * 5.3) * 0.12 * (1 - w), 0.05 * sin(c * 2.1)); if (m.mv < 0.1) { const tap = Math.max(0, sin(c * 8)) * 0.3; foot(p, k, 1 - arm, -ag * (k.hipX + 0.05), 0, 0.07 * u, -tap, m.st.toe + 0.15, 0); } break;
    }
    case 'queue': { const pk = ss(0.72, 0.9, sin(c * 0.5 + r[3] * 6)), g = r[4] > 0.5 ? 1 : -1; addQ(p, QC, 0.03 * pk, 0.1 * g * pk, -0.24 * g * pk); addQ(p, QH, 0, -0.12 * g * pk, 0.16 * g * pk); p[0] += 0.05 * g * pk * u; // lean out to see what is taking so long
      const wt = ss(0.8, 0.92, sin(c * 0.37 + r[5] * 6)); if (wt > 0 && m.carry === 'none' && m.brolly < 0.5) { ALT.set(p); reach(ALT, m, 0, [0.03 * u, k.shY - 0.2 * u, 0.25 * u], [0.9, -0.5, 0], [0, 0.3, -1], [-1, 0.1, 0.05], 0.5); mixArm(p, ALT, 0, wt); addQ(p, QH, 0.34 * wt, 0.1 * wt, 0); } break; }
    case 'hold': { // riding along: feet apart, one hand on the strap, the body gives with the bus
      const s = m.carry === 'none' && r[4] > 0.5 ? 0 : 1, g = s ? -1 : 1, w = sin(c * 1.25 + r[2] * 6) + 0.4 * sin(c * 2.9 + r[3] * 6), calm = 1 - m.mv;
      p[0] += 0.014 * w * u * calm; addQ(p, QR, 0.012 * w, 0, -0.012 * w); addQ(p, QC, 0.02 * sin(c * 0.9 + r[5] * 6), 0, -0.022 * w + g * 0.035); addQ(p, QH, 0, 0, 0.025 * w);
      if (m.mv < 0.1) for (const f of [0, 1]) foot(p, k, f, (f ? -1 : 1) * (k.hipX * m.g + 0.045 + m.st.wide), 0, (f ? 0.03 : -0.03) * u, 0, m.st.toe + 0.06, 0);
      if (['fold', 'front', 'back', 'camera', 'fan'].includes(m.st.idle)) armFK(p, 1 - s, 0.03, 0.13 + m.st.out, 0.22, 0.3); // those habits need both hands
      if ((2 * k.shY - k.wriY + 0.08) * m.scale < STRAP - 0.1) reach(p, m, s, still(p, k, g * 0.1, k.shY - 0.02, 0.27 * u), [g * 0.8, -1, 0], [-g, 0, 0.15], [0, 0.5, 1], 1.2); // too short for the strap: a pole will do
      else reach(p, m, s, still(p, k, g * (0.07 + 0.008 * w), STRAP / m.scale - 0.075, 0.17), [g * 0.9, -0.5, 0.2], [0, 0.1, 1], [0, 1, 0.12], 1.25); break;
    }
    case 'tap': { // card out to the reader, eyes on it until it beeps
      addQ(p, QC, 0.13, 0.2, 0); addQ(p, QH, 0.17, -0.45, 0); reach(p, m, 1, still(p, k, -0.27 * u, READER / m.scale, 0.56 * u), [-0.7, -1, -0.1], [0.35, -1, 0.1], [-0.3, 0.05, 1], 0.16, 0.08); break;
    }
    case 'dance': dance(p, m, c); break;
    case 'sit': sitting(p, m, c); break;
    case 'peek': sitting(p, m, c); addQ(p, QH, -0.3, 0, 0); break;
    case 'ride': case 'thumb': { // left hand on the bar, the right one is for the public
      sitting(p, m, c); reach(p, m, 0, still(p, k, 0.17, 0.78 / m.scale, 0.42), [0.9, -0.7, -0.2], [0, -1, 0.1], [-0.2, 0, 1], 1.1); const f = sin(c * 3.1) * 0.9;
      if (a === 'ride') reach(p, m, 1, [-(k.shX + 0.14 * u), k.shY + 0.24 * u, 0.12 * u], [-1, -0.5, 0], [sin(f), 0.05, cos(f)], [-0.08, 1, 0.05], 0.12); else reach(p, m, 1, [-(k.shX + 0.24 * u), k.shY + 0.17 * u, 0.1 * u], [-0.5, -1, 0], [0, 0, 1], [-1, 0.1, 0.1], 1.5); addQ(p, QH, 0, -0.12, 0.04 * f); break;
    }
    case 'lift': addQ(p, QC, -0.06, 0, 0); for (const s of [0, 1]) { const g = s ? -1 : 1; reach(p, m, s, [g * 0.2 * u, k.hipY + 0.1 * u, 0.34 * u], [g * 0.8, -0.3, -1], [0, 1, 0.1], [-g * 0.15, 0.05, 1], 0.9); } break;
    case 'pushup': plank(p, m, c); break;
    case 'lace': knot(p, m, c); break;
    case 'fall': fallen(p, m, t); break;
    case 'getup': rise(p, m, t); break;
  }
  carrying(p, m);
  if (m.brolly > 0 && !down) { const s = umbrellaR ? 1 : 0, g = s ? -1 : 1; ALT.set(p); reach(ALT, m, s, [g * 0.12 * u, k.shY - 0.2 * u, 0.2 * u], [g * 0.7, -1, -0.2], [-g, 0, -0.1], [-g * 0.15, 0.12, 1], 1.35); mixArm(p, ALT, s, ss(0, 1, m.brolly)); }
  return p;
}
/** Both hands are taken: whatever this person carries is put away meanwhile. */ export const BUSY = new Set<string>(['pushup', 'lace', 'lift', 'ride', 'thumb'] satisfies PedAnim[]);
function carrying(p: Float32Array, m: Mind) {
  const k = m.sk, u = k.u, a = m.anim, busy = m.brolly > 0.5; if (a === 'fall' || a === 'getup' || a === 'dance' || a === 'peek' || BUSY.has(a)) return;
  switch (m.carry) {
    case 'drink': case 'plastic': case 'tote': case 'bottle': { if (busy || (m.st.idle === 'drink' && m.mv < 0.3 && a === 'idle')) return; if (a === 'sit') { reach(p, m, 0, [0.13 * u, k.hipY + 0.1 * u, 0.26 * u], [1, 0, -0.3], [-1, 0, 0], [0, -0.3, 1], 1.3); return; } const sw = m.mv * 0.2 * cos(m.phase * TAU); armFK(p, 0, 0.02 - sw, 0.17 + m.st.out * 1.4, 0.16 + 0.35 * m.run, 0.15, 0, 1.35); break; }
    case 'news': if (a === 'sit') return; reach(p, m, 0, [(k.shX + 0.0) * m.g, k.elbY + 0.02 * u, 0.24 * u], [0.6, -1, -0.4], [-1, 0.1, 0], [-0.2, 0.05, 1], 0.8); break;
    case 'handbag': if (busy || a === 'sit') return; reach(p, m, 0, [0.06 * u, k.elbY + 0.05 * u, (0.2 + m.belly) * u], [1, -0.6, -0.3], [-0.2, 0, -1], [-1, 0.1, 0.1], 0.6); break;
    case 'cart': if (a === 'flag' || a === 'angry' || a === 'wave' || a === 'sit') { if (busy) return; } if (m.mv > 0.3) armFK(p, 0, -0.42 + 0.03 * sin(m.phase * TAU * 2), 0.2, 0.1, 0.9, 0, 1.4); else reach(p, m, 0, [(k.shX + 0.11) * m.g, CART - 0.0 + 0.03, 0.2 * u], [1, -0.2, -0.6], [0, -1, 0], [-0.2, -0.35, 1], 1.2); break;
  }
}
function dance(p: Float32Array, m: Mind, c: number) {
  const k = m.sk, u = k.u, b = c * 2.05, v = Math.floor(m.r[2] * 3), s4 = sin(b * PI), s2 = sin(b * TAU), hop = Math.abs(s4); // about 123 beats a minute
  const side = sin((b * PI) / 2), fx = k.hipX * m.g + 0.035; p[0] = 0.075 * side * u; p[1] = (-0.075 + 0.045 * hop) * u; p[2] = 0;
  set(p, QR, eul(0.04, 0.22 * side, 0.09 * s4)); set(p, QC, eul(0.05 + 0.04 * s2, -0.2 * side, -0.1 * s4)); set(p, QH, eul(-0.05 + 0.1 * hop, 0.1 * side, 0.08 * s4));
  for (const s of [0, 1]) { const g = s ? -1 : 1, up = Math.max(0, -g * side) ** 2; foot(p, k, s, g * fx + 0.03 * g * up, 0.075 * up * hop * u, 0.05 * up, 0.35 * up, 0.25, -0.25 * up, 0.35); }
  if (v === 0) for (const s of [0, 1]) { const g = s ? -1 : 1, q = 0.5 + 0.5 * sin(b * PI + s * PI); reach(p, m, s, [g * (0.1 + 0.05 * q) * u, k.shY + (-0.12 + 0.34 * q) * u, 0.27 * u], [g, -0.7, 0], [-g * 0.3, 0, 1], [0, 1, 0.2], 0.12); } // hands up in turn
  else if (v === 1) { const cl = ss(0.6, 1, Math.abs(s4)); for (const s of [0, 1]) { const g = s ? -1 : 1; reach(p, m, s, [g * lerp(0.2, 0.035, cl) * u, k.shY - 0.1 * u, 0.27 * u], [g, -0.7, 0], [-g, 0, 0], [0, 0.75, 0.7], 0.08); } } // clap
  else for (const s of [0, 1]) { const g = s ? -1 : 1; reach(p, m, s, [g * 0.17 * u + 0.06 * side * u, k.shY - (0.2 - 0.05 * s2) * u, 0.24 * u], [g, -0.4, -0.3], [-g, 0, 0], [-g * 0.4, 0.25, 0.9], 1.4); } // the uncle shuffle
}
function sitting(p: Float32Array, m: Mind, c: number) {
  const k = m.sk, u = k.u, seat = Math.min(0.45, k.kneeY * 0.98) + 0.085 * u, lean = 0.02 + 0.02 * sin(c * 0.9), kn = 0.42 * u;
  p[0] = 0; p[1] = seat - k.hipY; p[2] = -0.02; set(p, QR, eul(-0.12, 0, 0)); set(p, QC, eul(0.13 + lean + m.st.lean, 0, 0));
  const dang = k.kneeY < 0.42 ? 0.1 : 0; // short legs dangle and swing
  for (const s of [0, 1]) { const g = s ? -1 : 1, sw = dang ? 0.25 * sin(c * 3 + s * PI) : 0; if (dang) leg(p, s, g * 0.075 * u, seat - 0.09 * u - (k.kneeY - k.ankY) * cos(sw), kn * 0.92 + 0.1 * sw, sw * 0.5, g * 0.1, 0, g * 0.1, 0.8, 1); else foot(p, k, s, g * (k.skirt ? 0.062 * u : k.hipX + 0.02 + m.st.wide), 0, kn + 0.02, 0, k.skirt ? 0.03 : 0.12, 0, k.skirt ? 0 : 0.1); p[LG + s * 9 + 7] = 0.9; }
  if (m.carry === 'news' && m.anim === 'peek') for (const s of [0, 1]) { const g = s ? -1 : 1; reach(p, m, s, [g * 0.245 * u, k.elbY + 0.01 * u, 0.34 * u], [g, -1, -0.2], [-g * 0.6, 0.6, 0], [-g * 0.1, 0.1, 1], 1.0); }
  else if (m.carry === 'news') { const f = sin(c * 0.6) * 0.01; for (const s of [0, 1]) { const g = s ? -1 : 1; reach(p, m, s, [g * 0.245 * u, k.shY - (0.2 + f) * u, 0.3 * u], [g, -1, -0.2], [-g * 0.8, 0, -0.4], [-g * 0.1, 0.5, 0.85], 1.0); } addQ(p, QH, 0.22, 0.12 * sin(c * 0.5), 0); }
  else for (const s of [0, 1]) { const g = s ? -1 : 1; reach(p, m, s, [g * 0.105 * u, k.hipY + 0.105 * u, 0.27 * u], [g, 0, -0.5], [0, -1, 0], [-g * 0.2, -0.12, 1], 0.2); }
}
/** Push-ups: toes and hands stay where they are, the body between them straight as a plank. A little out of time with the next man, and slower at the top. */
function plank(p: Float32Array, m: Mind, c: number) {
  const k = m.sk, u = k.u, up = ss(-0.9, 0.7, sin(c * 4.2 + m.r[2] * 1.3)), ya = 0.13 * u, za = -0.8 * u, L = k.shY - k.ankY, hip = k.hipY - k.ankY, at = (h: number) => Math.asin((h * u - ya) / L), a = lerp(at(0.21), at(0.56), up), zh = za + L * cos(at(0.5)) + 0.02 * u;
  p[0] = 0; p[1] = ya + hip * sin(a) - k.hipY; p[2] = za + hip * cos(a); set(p, QR, eul(PI / 2 - a, 0, 0)); set(p, QC, eul(-0.03, 0, 0)); set(p, QH, eul(-0.62 + 0.25 * up, 0.08 * sin(c * 1.3), 0));
  for (const s of [0, 1]) { const g = s ? -1 : 1; leg(p, s, g * 0.075 * u, ya, za, 1.42, 0, -1.15, g * 0.05, -1, 0.2); reach(p, m, s, still(p, k, g * 0.27 * u, 0.045 * u, zh), [g, -0.5, -0.25], [0, 0, 1], [g * 0.1, 1, 0], 0.08); }
}
/** Down on the right knee, both hands at the left shoe, in no hurry at all. */
function knot(p: Float32Array, m: Mind, c: number) {
  const k = m.sk, u = k.u, f = sin(c * 5.2) * 0.022, y = 0.47 * u; p[0] = 0; p[1] = y - k.hipY; p[2] = -0.02 * u; set(p, QR, eul(0.28, 0, 0)); set(p, QC, eul(0.62, 0.06, 0)); set(p, QH, eul(0.22, 0, 0.03 * sin(c * 0.9)));
  foot(p, k, 0, 0.1 * u, 0, 0.3 * u, 0, 0.08, 0, 0.15); p[LG + 7] = 1; leg(p, 1, -0.1 * u, 0.1 * u, -0.41 * u, 1.25, 0, -1.0, -0.05, -1, 0.4);
  for (const s of [0, 1]) { const g = s ? -1 : 1; reach(p, m, s, still(p, k, (0.1 + g * (0.055 + f)) * u, (0.15 + g * f) * u, 0.36 * u), [g, 0.1, -0.6], [-g, 0, -0.3], [-g * 0.3, -0.8, 0.5], 0.7); }
}
/** Knocked over: flung back, a bounce, then sits up on the road rubbing the head until something else is asked for. */
function fallen(p: Float32Array, m: Mind, t: number) {
  const k = m.sk, u = k.u, a = ss(0, 0.42, t), b = ss(0.75, 1.5, t), bounce = Math.max(0, sin((t - 0.42) * 9)) * Math.exp(-Math.max(0, t - 0.42) * 6) * 0.07 * +(t > 0.42), wob = sin(t * 1.9), lie = a * (1 - b);
  p[0] = 0; p[1] = lerp(0, 0.115 * u - k.hipY, a) + bounce + sin(a * PI) * 0.1; p[2] = -0.28 * a * u;
  set(p, QR, eul(-1.45 * lie - 0.22 * b * a, 0, 0.03 * wob * b)); set(p, QC, eul(0.2 * lie + 0.34 * b, 0, 0.05 * wob * b)); set(p, QH, eul(0.45 * lie + 0.12 * b, 0.12 * sin(t * 1.3) * b, 0.16 * wob * b));
  const kick = sin(PI * ss(0.15, 1.05, t)) * (k.skirt ? 0.2 : 0.55), open = k.skirt ? 0 : 1;
  for (const s of [0, 1]) { const g = s ? -1 : 1, w = 0.05 * sin(t * 2.3 + s * 2) * b; leg(p, s, g * lerp(k.hipX, (0.055 + 0.145 * open) * u, a), lerp(k.ankY, 0.062 * u, a) + kick * u * (s ? 1 : 0.8), lerp(0, (0.55 - 0.05 * open - (s ? 0.03 + 0.09 * open : 0)) * u, a), -1.15 * a, g * (0.12 + (0.3 * open - 0.08) * a + w * (0.3 + 0.7 * open)), 0, g * lerp(0.12, 0.5 * open, a), a * (0.5 + 0.7 * open), 1); }
  for (const s of [0, 1]) armFK(p, s, 1.3 * a * (1 - b), 1.0 * a, 0.5 * a, 0, 0, 0.1);
  if (b > 0) { ALT.set(p); reach(ALT, m, 0, [(k.shX + 0.1) * m.g, k.hipY - 0.02, -0.2 * u], [0.5, 0, -1], [0, -1, 0], [0.5, -0.1, -0.9], 0.1); const c = t * 5; reach(ALT, m, 1, [-(0.1 + 0.012 * cos(c)) * u, k.chinY + 0.17 * u, (0.03 + 0.02 * sin(c)) * u], [-1, 0.1, 0.1], [0.75, -0.6, 0], [0.45, 0.75, -0.35], 0.3); mixArm(p, ALT, 0, b); mixArm(p, ALT, 1, b); }
}
function rise(p: Float32Array, m: Mind, t: number) {
  const k = m.sk, u = k.u, a = ss(0, 0.45, t), b = ss(0.4, 1.15, t), low = 0.36 * u - k.hipY;
  p[1] = lerp(lerp(0.115 * u - k.hipY, low, a), p[1], b); p[2] = lerp(lerp(-0.28, -0.06, a) * u, p[2], b); set(p, QR, eul(lerp(lerp(-0.2, 0.35, a), 0, b), 0, 0)); set(p, QC, eul(lerp(0.75, m.st.lean, b), 0, 0)); set(p, QH, eul(lerp(-0.4, 0, b), 0, 0));
  for (const s of [0, 1]) { const g = s ? -1 : 1, o = LG + s * 9, y = p[o + 1]; foot(p, k, s, g * (k.skirt ? 0.07 * u : k.hipX + 0.03), 0.08 * sin(PI * a) * u * (1 - b), 0.02 * u, 0, 0.15, 0, 0.3); p[o + 1] = Math.max(y, p[o + 1]); ALT.set(p); reach(ALT, m, s, [g * 0.12 * u, k.hipY + 0.16 * u, 0.3 * u], [g, 0, -0.5], [0, -1, 0], [0, -0.4, 1], 0.2); mixArm(p, ALT, s, 1 - b); }
}

/** A point given in the person's own space, in the trunk's rest-pose coordinates that reach() wants: the hand stays put while the body sways. */
function still(p: Float32Array, k: Skel, x: number, y: number, z: number): V {
  const R: Q = [p[QR], p[QR + 1], p[QR + 2], p[QR + 3]], w = rot(R, 0, k.waistY - k.hipY, 0), v = rot(conj(mul(R, p, 0, QC)), x - p[0] - w[0], y - k.hipY - p[1] - w[1], z - p[2] - w[2]); return [v[0], v[1] + k.waistY, v[2]];
}
const mixPose = (o: Float32Array, a: Float32Array, b: Float32Array, w: number) => {
  for (let i = 0; i < NP; i++) ONE[i] = a[i] + (b[i] - a[i]) * w;
  for (const i of QUATS) { const d = a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3] < 0 ? -1 : 1; let l = 0; for (let j = 0; j < 4; j++) { const v = a[i + j] * (1 - w) + b[i + j] * d * w; ONE[i + j] = v; l += v * v; } l = 1 / (Math.sqrt(l) || 1); for (let j = 0; j < 4; j++) ONE[i + j] *= l; }
  o.set(ONE);
};
const ONE = new Float32Array(NP), QUATS = [QR, QC, QH, AR, AR + 4, AR + 8, AR + 14, AR + 18, AR + 22];

/** Move time on and update m.cur. heading in radians, speed in m/s. fresh: nobody was looking until now, so no blending into the pose. */
export function think(m: Mind, dt: number, want: PedAnim, speed: number, heading: number, umbrella: boolean, fresh = false) {
  m.clock += dt; m.t += dt; speed = Math.max(0, speed) / m.scale;
  if (fresh) { if (want !== m.anim) { m.anim = want; m.t = 9; } m.bt = 9; m.turn = 0; m.head = NaN; m.brolly = umbrella ? 1 : 0; }
  if (m.anim === 'getup' ? m.t > 1.2 || want === 'fall' : want !== m.anim) {
    const next = m.anim === 'fall' && want !== 'fall' && m.t > 0.3 ? 'getup' : want; m.from.set(m.cur); m.bt = 0; m.bd = next === 'fall' || next === 'tap' /* the driver sees it for a fifth of a second */ ? 0.12 : next === 'getup' ? 0.35 : want === 'pushup' || want === 'lace' || m.anim === 'pushup' || m.anim === 'lace' ? 0.6 : want === 'sit' || m.anim === 'sit' ? 0.5 : 0.3; m.anim = next; m.t = 0;
  }
  if (Number.isNaN(m.head)) { m.head = heading; m.spd = speed; m.mv = speed > 0.05 ? 1 : 0; m.run = want === 'run' ? 1 : 0; }
  const dh = dt > 0 ? Math.abs(wrap(heading - m.head)) / dt : 0; m.head = heading; m.turn = damp(m.turn, dh, 8, dt);
  m.spd = damp(m.spd, speed, 12, dt); m.run = damp(m.run, (want === 'run' && speed > 1) || speed > 2.5 ? 1 : 0, 6, dt);
  // small steps on the spot while turning
  const on = m.spd > 0.05 ? Math.min(1, m.spd / 0.35) : Math.min(0.55, m.turn * 0.3); m.mv += clamp(on - m.mv, -dt * 5, dt * 5);
  if (m.mv > 0.01) m.phase = (m.phase + dt * (m.spd > 0.05 ? m.spd / cycleLen(m, m.spd) : 1.2)) % 1;
  m.brolly = clamp(m.brolly + (umbrella ? dt : -dt) * 3.5, 0, 1);
  const p = target(m); m.bt += dt; const w = m.bt >= m.bd ? 1 : ss(0, 1, m.bt / m.bd); w >= 1 ? m.cur.set(p) : mixPose(m.cur, m.from, p, w);
}

// ---------------------------------------------------------------- pose to bones
/** Write the bone table (three texels per bone) for m.cur. Returns the hip position, for shadows. */
export function bones(m: Mind, out: Float32Array, at: number): V {
  const p = m.cur, k = m.sk, g = m.g, u = k.u;
  const put = (b: number, q: ArrayLike<number>, P: V, rx0: number, ry0: number, rz0: number, sx = g, sy = 1, sz = sx) => {
    const x = q[0], y = q[1], z = q[2], w = q[3], o = at + b * 12, a = (1 - 2 * (y * y + z * z)) * sx, b1 = 2 * (x * y - w * z) * sy, c = 2 * (x * z + w * y) * sz, d = 2 * (x * y + w * z) * sx, e = (1 - 2 * (x * x + z * z)) * sy, f = 2 * (y * z - w * x) * sz, h = 2 * (x * z - w * y) * sx, i = 2 * (y * z + w * x) * sy, j = (1 - 2 * (x * x + y * y)) * sz;
    out[o] = a; out[o + 1] = b1; out[o + 2] = c; out[o + 3] = P[0] - a * rx0 - b1 * ry0 - c * rz0; out[o + 4] = d; out[o + 5] = e; out[o + 6] = f; out[o + 7] = P[1] - d * rx0 - e * ry0 - f * rz0; out[o + 8] = h; out[o + 9] = i; out[o + 10] = j; out[o + 11] = P[2] - h * rx0 - i * ry0 - j * rz0;
  };
  const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const R: Q = [p[QR], p[QR + 1], p[QR + 2], p[QR + 3]], H: V = [p[0], k.hipY + p[1], p[2]]; put(PELV, R, H, 0, k.hipY, 0);
  const C = mul(R, p, 0, QC), W = add(H, rot(R, 0, k.waistY - k.hipY, 0)); put(CHEST, C, W, 0, k.waistY, 0);
  const D = mul(C, p, 0, QH), N = add(W, rot(C, 0, k.neckY - k.waistY, -0.008)); put(HEAD, D, N, 0, k.neckY, -0.008, 1);
  // plait, lanyard, camera: hangs from its pivot and lags behind
  const par = k.swingHead ? D : C, S = k.swingHead ? add(N, rot(D, k.swing[0], k.swing[1] - k.neckY, k.swing[2] + 0.008)) : add(W, rot(C, k.swing[0], k.swing[1] - k.waistY, k.swing[2] * g)), upv = rot(par, 0, 1, 0), pitch = Math.atan2(upv[2], upv[1]);
  const free = k.swingHead ? clamp(-pitch, -0.5, 0.9) : clamp(-pitch * 0.9, -0.9, 0.0), step = m.mv * (0.05 + 0.12 * m.run); // never into the body
  put(SWING, mul(par, eul(free + step * cos(m.phase * TAU * 2) * (k.swingHead ? 1 : -0.6) - (k.swingHead ? 0 : step), 0, step * 1.6 * sin(m.phase * TAU))), S, k.swing[0], k.swing[1], k.swing[2], 1);
  const grips: V[] = [], gq: Q[] = [];
  for (const s of [0, 1]) {
    const o = AR + s * 14, e = s ? -1 : 1, sx = e * k.shX, L1 = k.shY - k.elbY, L2 = k.elbY - k.wriY, P1 = add(W, rot(C, sx * g, k.shY - k.waistY, 0)), U = mul(C, p, 0, o), ag = 1 + (g - 1) * 0.7;
    put(armB(s, SHH), mid(C, U), P1, sx, k.shY, 0, ag); put(armB(s, UPP), U, P1, sx, k.shY, 0, ag);
    const P2 = add(P1, rot(U, 0, -L1, 0)), F = mul(U, p, 0, o + 4); put(armB(s, ELH), mid(U, F), P2, sx, k.elbY, 0, ag); put(armB(s, FOR), F, P2, sx, k.elbY, 0, ag);
    const P3 = add(P2, rot(F, 0, -L2, 0)), Ha = mul(F, p, 0, o + 8), cu = p[o + 12], ix = p[o + 13]; put(armB(s, HND), Ha, P3, sx, k.wriY, 0, 1);
    const hu = u * 1.0, ky = 0.086 * hu, P4 = add(P3, rot(Ha, 0, -ky, 0)), f1 = mul(Ha, rz(-e * cu)); put(armB(s, FG1), f1, P4, sx, k.wriY - ky, 0, 1); // fingers close towards the palm
    const P5 = add(P4, rot(f1, 0, -0.042 * hu, 0)); put(armB(s, FG2), mul(f1, rz(-e * cu * 1.1)), P5, sx, k.wriY - ky - 0.042 * hu, 0, 1); put(armB(s, IDX), mul(Ha, rz(-e * ix * (1.2 + 0.8 * ix))), P4, sx, k.wriY - ky, 0, 1);
    const G = add(P3, rot(Ha, -e * 0.022 * hu, -0.082 * hu, 0.004)); put(GRIP + s, Ha, G, 0, 0, 0, 1); grips.push(G); gq.push(Ha);
  }
  for (const s of [0, 1]) {
    const o = LG + s * 9, e = s ? -1 : 1, hx = e * k.hipX, L1 = k.hipY - k.kneeY, L2 = k.kneeY - k.ankY, P1 = add(H, rot(R, hx * g, 0, 0)), [a, b, h] = twoBone(P1, [p[o], p[o + 1], p[o + 2]], L1, L2, norm([p[o + 6], p[o + 7], p[o + 8]]));
    const y1: V = [-a[0], -a[1], -a[2]], x = norm(cross(y1, h)), Th = basis(x, y1, cross(x, y1)), y2: V = [-b[0], -b[1], -b[2]], Sh = basis(x, y2, cross(x, y2));
    put(legB(s, HPH), mid(R, Th), P1, hx, k.hipY, 0); put(legB(s, THI), Th, P1, hx, k.hipY, 0); const P2 = add(P1, rot(Th, 0, -L1, 0)); put(legB(s, KNH), mid(Th, Sh), P2, hx, k.kneeY, 0); put(legB(s, SHN), Sh, P2, hx, k.kneeY, 0);
    const P3 = add(P2, rot(Sh, 0, -L2, 0)), Ft = mul(ry(p[o + 4]), rx(p[o + 3])); put(legB(s, FOT), Ft, P3, hx, k.ankY, 0, 1); put(legB(s, TOE), mul(Ft, rx(p[o + 5])), add(P3, rot(Ft, 0, 0.012 - k.ankY, k.ballZ)), hx, 0.012, k.ballZ, 1);
  }
  // carried things hang plumb from the hand, the trolley leans to where its wheels touch the ground
  const G = grips[0], sway = eul(m.mv * 0.12 * sin(m.phase * TAU * 2), 0, m.mv * 0.1 * sin(m.phase * TAU)), a = m.anim;
  if (m.carry === 'cart') {
    const stood = 1 - ss(0.1, 0.6, m.mv), hold = stood < 1 ? 1 : 0, y = hold ? G[1] : CART, t = Math.acos(clamp(y / CART, 0.3, 1)), x0 = (k.shX + 0.12) * g, z0 = 0.2 * u;
    const q = rx(t * (1 - stood)), z: V = [lerp(hold ? G[0] : x0, x0, stood), lerp(Math.min(y, CART), CART, stood), lerp(hold ? G[2] : z0, z0, stood)]; put(CARRY, q, z, 0, 0, 0, 1);
  } else if (m.carry === 'news') { if (a === 'peek') put(CARRY, mul(C, eul(0.95, 0, 0)), add(W, rot(C, 0, k.elbY + 0.02 * u - k.waistY, 0.4 * u)), 0, 0, 0, 1); else if (a === 'sit') put(CARRY, mul(C, eul(-0.25, 0, 0)), add(W, rot(C, 0, k.shY - 0.16 * u - k.waistY, 0.37 * u)), 0, 0, 0, 1); else put(CARRY, mul(C, eul(0.12, 0, 0.06)), add(W, rot(C, (k.shX + 0.0) * g - 0.028 * u, k.elbY + 0.045 * u - k.waistY, 0.1 * u)), 0, 0, 0, 1); }
  else if (m.carry === 'handbag' && m.brolly < 0.5 && a !== 'sit' && a !== 'fall') { const e = armPoint(out, at, armB(0, FOR), [k.shX, k.elbY - 0.085 * u, 0]); put(CARRY, mul(sway, ry(PI / 2 * 0.6)), [e[0], e[1] + 0.012, e[2]], 0, 0, 0, 1); }
  else put(CARRY, sway, G, 0, 0, 0, 1);
  // the umbrella stays upright whatever the hand does
  const b = grips[m.carry === 'cart' ? 1 : 0]; put(BROLLY, eul(-0.1 + 0.02 * sin(m.clock * 1.3), 0, (m.carry === 'cart' ? 0.12 : -0.12) + 0.02 * sin(m.phase * TAU)), b, 0, 0, 0, Math.max(0.05, ss(0, 1, m.brolly)), 1);
  return H;
}
const armPoint = (o: Float32Array, at: number, b: number, v: V): V => { const i = at + b * 12; return [0, 4, 8].map((r) => o[i + r] * v[0] + o[i + r + 1] * v[1] + o[i + r + 2] * v[2] + o[i + r + 3]) as V; };

// One passenger, and how they get from A to B. In the street x,y,z are world metres, on board they are in the bus's frame.
import type { PedAnim, PedKind, PersonHandle, SpeakerKind } from '../../core/types';
import { clamp, rng, wrap } from '../../core/shared';

/** spot: waiting around | flag: at the kerb, arm out | line: queue | door: climbing in | tap | in: walking to a place | ride | exit: going to the rear door | out: stepping off | away | run | fall */
export type State = 'spot' | 'flag' | 'line' | 'door' | 'tap' | 'in' | 'ride' | 'exit' | 'out' | 'away' | 'run' | 'fall';
export interface Folk {
  kind: PedKind; seed: number; who: SpeakerKind | null; card: 'adult' | 'senior' | 'student' | 'nsf'; brolly: boolean /* owns one */;
  h: PersonHandle | null; st: State; aboard: boolean /* x,y,z in the bus's frame */;
  x: number; y: number; z: number; hd: number; v: number; pace: number; turn: number /* heading wanted when standing */; rest: PedAnim;
  path: number[]; at: number; gx: number; gz: number /* where the path was made for */; t: number; ran: boolean /* came running */; after: Folk | null /* who climbs in just before */; cross: number /* seconds of scolding left */;
  dest: number; seat: number; stand: number; col: 0 | 1; side: 1 | -1; r: number /* 0..1, a number of their own */; bad: boolean /* card fails once */;
}

const POOL: [PedKind, number, number, number, number][] = [ // weight in the rush, by day, in the evening, late
  ['uncle', 2, 4, 3, 3], ['auntie', 2, 5, 3, 1], ['makcik', 1.5, 3, 2, 1], ['pakcik', 1.5, 3, 2, 2], ['anneh', 2, 2.5, 2.5, 2.5], ['akka', 1.5, 2.5, 2, 1],
  ['student_m', 3, 2.5, 3, 2], ['student_f', 3, 2.5, 3, 2], ['nsf', 1.5, 1, 2, 3], ['office_m', 5, 1.5, 4, 2], ['office_f', 5, 1.5, 4, 2], ['tourist', 1, 3, 2.5, 2], ['worker', 1.5, 1, 1.5, 1.5], ['kid', 0.8, 1, 1, 0.1],
];
const SLOW: Partial<Record<PedKind, number>> = { uncle: 0.88, auntie: 0.92, makcik: 0.86, pakcik: 0.85, kid: 0.95, student_m: 1.08, office_f: 1.05, office_m: 1.08 };

export function pickKind(hour: number, r: number): PedKind {
  const c = (hour > 7 && hour < 9.6) || (hour > 17.3 && hour < 19.4) ? 1 : hour >= 9.6 && hour <= 17.3 ? 2 : hour < 22 && hour >= 19.4 ? 3 : 4; let sum = 0; for (const p of POOL) sum += p[c]; r *= sum;
  for (const p of POOL) if ((r -= p[c]) < 0) return p[0]; return 'uncle';
}
export function newFolk(kind: PedKind, seed: number): Folk {
  const q = rng(seed ^ 0x51ab), old = kind === 'uncle' || kind === 'auntie' || kind === 'makcik' || kind === 'pakcik';
  return {
    kind, seed, who: kind === 'kid' ? 'ahboy' : kind === 'worker' || kind === 'police' || kind === 'captain' ? null : kind, card: old && q() < 0.7 ? 'senior' : kind === 'student_m' || kind === 'student_f' || kind === 'kid' ? 'student' : kind === 'nsf' ? 'nsf' : 'adult', brolly: q() < 0.8,
    h: null, st: 'spot', aboard: false, x: 0, y: 0, z: 0, hd: 0, v: 0, pace: 1.3 * (SLOW[kind] ?? 1), turn: 0, rest: 'idle', path: [], at: 0, gx: 1e9, gz: 0, t: 0, ran: false, after: null, cross: 0, dest: -1, seat: -1, stand: -1, col: 0, side: 1, r: q(), bad: q() < 1 / 14,
  };
}
export const arrived = (p: Folk) => p.at >= p.path.length;
/** Metres still to walk. */
export function left(p: Folk): number { let x = p.x, z = p.z, d = 0; for (let i = p.at; i < p.path.length; i += 3) { d += Math.hypot(p.path[i] - x, p.path[i + 2] - z); x = p.path[i]; z = p.path[i + 2]; } return d; }

/** Walk along the path: quick to start, slows into the last point, turns before stepping sideways. */
export function walk(p: Folk, dt: number, pace: number) {
  if (dt <= 0) return;
  let want = 0, dir = p.turn;
  if (p.at < p.path.length) {
    const dx = p.path[p.at] - p.x, dz = p.path[p.at + 2] - p.z, d = Math.hypot(dx, dz), last = p.at + 3 >= p.path.length;
    if (d > 0.05) dir = Math.atan2(dx, dz); want = last ? Math.min(pace, 0.35 + Math.sqrt(5 * d)) : pace; if (d > 0.12 && Math.abs(wrap(dir - p.hd)) > 1.3) want *= 0.45;
  }
  const v = p.v < want ? Math.min(want, p.v + 5 * dt) : Math.max(want, p.v - 9 * dt); let go = v * dt, gone = 0;
  while (go > 1e-6 && p.at < p.path.length) {
    const i = p.at, dx = p.path[i] - p.x, dy = p.path[i + 1] - p.y, dz = p.path[i + 2] - p.z, d = Math.hypot(dx, dz);
    if (d <= go) { p.x += dx; p.z += dz; p.y += dy; p.at += 3; go -= d; gone += d; } else { const k = go / d; p.x += dx * k; p.y += dy * k; p.z += dz * k; gone += go; go = 0; }
  }
  p.v = p.at < p.path.length ? v : gone / dt; const da = wrap(dir - p.hd), step = clamp(da, -7 * dt, 7 * dt); p.hd = wrap(p.hd + (Math.abs(da) < 0.6 ? da * (1 - Math.exp(-9 * dt)) : step));
}

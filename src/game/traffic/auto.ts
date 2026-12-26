// One road user of the traffic, and the plain geometry all parts share.
import type { CarHandle, CarKind } from '../../core/types';
import type { Car } from '../api';
import type { Seg } from './net';

/** Anything with a size that stands or moves on the road: cars, the player's bus, the player on foot. */
export interface Thing { x: number; y: number; z: number; sn: number; cs: number; hl: number; hw: number; hr: number; speed: number; who: 'car' | 'bus' | 'me' }
/** drive: on its lane. hit: sliding. dazed: hazard lights, collecting himself. turn: getting straight again. free: police steering by hand. led: a racer of prix/, moved from there. */
export type Doing = 'drive' | 'hit' | 'dazed' | 'turn' | 'free' | 'parked' | 'led';
export type Why = '' | 'light' | 'car' | 'bus' | 'me' | 'yield' | 'person' | 'halt' | 'room';
export interface Halt { seg: Seg; s: number; t: number; stop: number /* BusStop id, or -1: a taxi and its passenger */; begun: boolean }

export interface Auto extends Car, Thing {
  h: CarHandle; id: number; kind: CarKind; who: 'car'; doing: Doing;
  // shape: front axle and rear axle from the middle, nose from the front axle
  zf: number; zr: number; nose: number; heavy: boolean; bike: boolean; bus: boolean;
  /** Must follow these ways (edge * 2 + direction) wherever they lead on: a racing driver of a job. */ way?: Set<number>;
  // temper
  pace: number; gapT: number; acc: number; brk: number; gapS: number; silent: boolean; kind70: boolean; home: number;
  // where it is on the lanes
  plan: Seg[]; at: number; s: number; lat: number; latV: number; latT: number; /** Metres beside the line after being pushed off it; fades while driving. */ ox: number; oz: number; /** Police by hand: how far it turns off its aim to get round things. */ swerve: number; wx: number; wz: number; slope: number;
  // what it has decided, refreshed some ten times a second
  tick: number; gap: number; gapV: number; gap0: number; line: number; cap: number; why: Why; blk: Thing | null; near: Auto[]; held: number; sure: Seg[]; dodge: Thing | null;
  want: -1 | 0 | 1; wantT: number; coolT: number; halt: Halt | null; lastStop: number; leave: number; stuck: number; still: number; yieldT: number; greenT: number; honkT: number; flashT: number; waitT: number; pauseT: number; back: number; /** seconds it still leaves the bus the room it backed out of */ room: number; tries: number; force: number; gaveT: number; hardT: number; filter: number; doneT: number; sign: -1 | 0 | 1; mate: number;
}

const TAU = Math.PI * 2;
/** Turn a thing's cached sine and cosine after its heading changed. */
export const face = (c: Auto, h: number) => { c.heading = h > Math.PI ? h - TAU : h < -Math.PI ? h + TAU : h; c.sn = Math.sin(h); c.cs = Math.cos(h); };

/** How deep two boxes overlap, 0 = apart. push = the way out for the first, unit length. */
export const push = { x: 0, z: 0 };
export function overlap(ax: number, az: number, as: number, ac: number, al: number, aw: number, bx: number, bz: number, bs: number, bc: number, bl: number, bw: number): number {
  const dx = ax - bx, dz = az - bz, c = Math.abs(as * bs + ac * bc), s = Math.abs(as * bc - ac * bs); let best = 1e9;
  let d = dx * as + dz * ac, p = al + bl * c + bw * s - Math.abs(d); if (p <= 0) return 0; best = p; push.x = d < 0 ? -as : as; push.z = d < 0 ? -ac : ac;
  d = dx * ac - dz * as; p = aw + bl * s + bw * c - Math.abs(d); if (p <= 0) return 0; if (p < best) { best = p; push.x = d < 0 ? -ac : ac; push.z = d < 0 ? as : -as; }
  d = dx * bs + dz * bc; p = bl + al * c + aw * s - Math.abs(d); if (p <= 0) return 0; if (p < best) { best = p; push.x = d < 0 ? -bs : bs; push.z = d < 0 ? -bc : bc; }
  d = dx * bc - dz * bs; p = bw + al * s + aw * c - Math.abs(d); if (p <= 0) return 0; if (p < best) { best = p; push.x = d < 0 ? -bc : bc; push.z = d < 0 ? bs : -bs; }
  return best;
}
/** Intelligent driver model: acceleration for speed v, wished speed v0, a gap to something that moves with u. */
export function follow(v: number, v0: number, gap: number, u: number, s0: number, T: number, a: number, b: number): number {
  const free = v0 > 0.1 ? 1 - Math.pow(v / v0, 4) : -4; if (gap > 1e5) return a * Math.max(-2, free);
  const s = s0 + Math.max(0, v * T + (v * (v - u)) / (2 * Math.sqrt(a * b))), g = Math.max(0.05, gap); return a * Math.max(-9, Math.min(free, 1 - (s / g) * (s / g)));
}

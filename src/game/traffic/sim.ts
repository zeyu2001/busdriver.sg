// What the parts of the traffic share during a step.
import type { Game } from '../api';
import type { Auto, Thing } from './auto';
import type { Net } from './net';

export interface Sim {
  g: Game; net: Net; cars: Auto[];
  /** The player's bus now, where it will be in a moment, and the player on foot. */
  bus: Thing; soon: Thing; me: Thing; walking: boolean;
  /** Seconds the bus has stood still; it is serving a stop; where its nose will be over the next 2.8 s (x, z, sin, cos). */
  busStill: number; busServing: boolean; ahead: Float32Array; aheadN: number;
  sirens: Auto[]; /** During a chase: metres to drive to the bus from the start of each lane direction, see Net.towards. */ toBus: Map<number, number>; time: number; hour: number; /** Somebody's very first shift, before the first stop is done: nobody stands in the bus lane. */ easy: boolean; rnd(): number;
  honk(c: Auto, gain?: number): void; flash(c: Auto): void; remove(c: Auto): void;
  /** Could the player see something appear or vanish here? */
  seen(x: number, y: number, z: number): boolean;
}
/** Predicted bus nose: one point every so many seconds. */
export const AHEAD_DT = 0.4;

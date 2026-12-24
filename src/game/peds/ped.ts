// What the street knows about one person, and what the scenes may ask of it.
import type { PedAnim, PedKind, PedLink, PersonHandle } from '../../core/types';
import type { Situation } from '../lines';
import type { Game } from '../api';
import type { Pave } from './pave';

/** ring: strolling along a pavement line | go: straight to a point | wait: at the kerb | cross: on the road | stay: at a spot of a scene | flee: jumping clear | down: on their backside | react: stopped to look, wave or scold | stairs: in or out of a station */
export type Mode = 'ring' | 'go' | 'wait' | 'cross' | 'stay' | 'flee' | 'down' | 'react' | 'stairs';
export interface Group { lead: Ped }
export interface Spot { x: number; y: number; z: number; h: number; anim: PedAnim; other?: PedAnim /* now and then instead */; kinds: Partial<Record<PedKind, number>>; ped: Ped | null; seat?: boolean }
export interface Ped {
  h: PersonHandle; kind: PedKind; dead: boolean; mode: Mode;
  ring: number; s: number; k: number; dir: 1 | -1; lat: number /* lane now, metres from the line */; pref: number; cell: number;
  v: number; cur: number; want: number;     // own pace, speed now, speed wanted
  t: number; tick: number;                  // seconds left in this mode; until the next look around
  hurry: number; phone: number;             // seconds left; phone < 0: seconds until the next look at it, -1e9 never
  brolly: boolean; shade: boolean;          // owns one for rain, for sun
  grp: Group | null; side: number; back: number; // place beside and behind the leader
  x1: number; z1: number; vx: number; vz: number; then: ((p: Ped) => void) | null;
  link: PedLink | null; id: number; end: 0 | 1; slot: number; due: number; last: number; along: number;
  spot: Spot | null; path: number[] | null; leg: number;
  face: number; mood: PedAnim; line: Situation | null; after: PedAnim | null; cool: number; block: number; rnd: number; floor: number;
}
export interface Street {
  g: Game; pave: Pave; rnd(): number;
  peds: Ped[]; limit: number;
  /** The first seconds after a jump: people may appear in plain sight. */
  readonly filling: boolean;
  /** Nobody would see somebody appear here. */
  hidden(x: number, z: number): boolean;
  make(kind: PedKind, x: number, y: number, z: number, heading: number): Ped | null;
  drop(p: Ped): void;
  go(p: Ped, x: number, z: number, v: number, then: (p: Ped) => void): void;
  /** Back to strolling, from wherever the person is. */
  stroll(p: Ped): void;
  settle(p: Ped, s: Spot): void;
  /** Somebody strolling within r metres who is free to join in. */
  passer(x: number, z: number, r: number): Ped | null;
  say(p: Ped, sit: Situation): void;
}

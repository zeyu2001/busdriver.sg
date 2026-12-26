// What the game systems share. Owned by the lead. Each system is one file: `create(g: Game)` returns the interface below.
import type * as THREE from 'three';
import type { Roll } from './finds/roll';
import type { BusKind, BusSpec, BusStop, CarHandle, CarKind, Crowd, Ctx, Fleet, Mode, PersonHandle, Place, RouteDef, SaveData, ShiftResult, SpeakerKind, System } from '../core/types';
import type { Input } from '../core/input';
import type { BusModel } from '../actors/busModel';
import type { Cockpit } from '../actors/cockpit';
import type { Audio } from '../audio/audio';
import type { VoicePlayer } from '../audio/voices';
import type { Hud, Blip } from '../ui/hud';
import type { AlbumSet, Menus, ShopItem } from '../ui/menus';
import type { CityWorld } from '../world/world';
import type { Stream } from '../world/stream';
import type { Sky } from '../world/sky';
import type { Situation } from './lines';

/** The player's bus. Written by drive.ts; others read it, and may set `hold`, `doorsWant`, `indicator`. */
export interface Bus {
  kind: BusKind; spec: BusSpec; model: BusModel; cab: Cockpit;
  x: number; y: number; z: number; heading: number; pitch: number; roll: number;
  speed: number;            // m/s along the heading, + forward
  slide: number;            // m/s to the left, only after a knock
  yaw: number;              // rad/s
  acc: number; lat: number; // m/s², smoothed: what passengers feel
  jerk: number;             // 0..1 how rough the last second was
  steer: number;            // front wheels, rad, + left
  throttle: number; brake: number;
  doorsWant: boolean; doorF: number; doorR: number;   // 0 shut .. 1 open
  indicator: -1 | 0 | 1; head: boolean; kneel: number; horn: boolean;
  push: number;             // m/s² on top of the engine: a race, and only while the pedal is down
  hold: boolean;            // true = the game keeps it still (cutscenes, results)
  odo: number;              // metres driven
  stuck: number;            // seconds the player has been pushing without moving
  rim: number;              // metres the front has left to the end of the map, straight ahead
  /** Point in the bus's own frame (x left, z forward) to world. */
  toWorld(lx: number, ly: number, lz: number, out: THREE.Vector3): THREE.Vector3;
  /** World to bus frame. */
  toLocal(x: number, z: number, out: { x: number; z: number }): { x: number; z: number };
  place(x: number, z: number, heading: number, y?: number): void;
  setKind(k: BusKind): void;
}
/** The captain on foot. Written by foot.ts */
export interface Me { x: number; y: number; z: number; heading: number; speed: number; handle: PersonHandle | null; onGround: boolean }

export interface Car {
  h: CarHandle; x: number; z: number; heading: number; speed: number;
  /** Knocked: slides with this velocity until it settles, then drives on or stays put with hazard lights. */
  hitX: number; hitZ: number; spin: number; angry: number;
  parked: boolean; police: boolean;
}
export interface Traffic extends System {
  cars: Car[];
  /** Give a car a shove (m/s). */
  shove(c: Car, vx: number, vz: number, spin: number): void;
  /** Send police after the bus, or call them off. */
  chase(on: boolean): void; readonly chasing: number /* distance of the nearest police car, Infinity = none */;
  /** Remove cars within r metres (before the player is put somewhere). */
  clear(x: number, z: number, r: number): void;
  spawnAt(kind: CarKind, x: number, z: number, heading: number): Car | null;
  /** A car that the caller moves by hand (x, z, heading, speed) until he dismisses it. A knock is added to its hitX, hitZ and spin and does nothing else. */
  lead(kind: CarKind, x: number, z: number, heading: number): Car | null; dismiss(c: Car): void;
  density: number;          // 0..1.5, set by time of day and events
}
export interface Peds extends System {
  /** Is anybody (not a passenger) inside this circle? */
  near(x: number, z: number, r: number): PersonHandle | null;
  /** Everyone around jumps back and looks. */
  scare(x: number, z: number, r: number): void;
  clear(x: number, z: number, r: number): void;
  density: number;
}
/** Waiting, boarding, riding and alighting passengers of the player's bus. */
export interface Pax extends System {
  aboard: number; waiting(stop: BusStop): number; wantOff: number /* how many get off at the next stop */;
  /** Doors are open at a stop: run the exchange. done = nobody left to get on or off. */
  exchange(stop: BusStop, last: boolean): void; readonly done: boolean; readonly progress: number;
  /** People running for the bus right now: seconds until the first one is at the door, or 0. */
  readonly runner: number;
  /** Is somebody waiting or queueing within r of this place? */
  near?(x: number, z: number, r: number): boolean;
  reset(): void; seatPos(i: number): THREE.Vector3 | null;
}
export interface Shift extends System {
  route: RouteDef | null; next: number; done: ('' | 'zai' | 'steady' | 'can' | 'anyhow' | 'missed')[];
  late: number; comfort: number; score: number; combo: number;
  start(route: RouteDef, from?: number, kept?: unknown): void; stop(): void; result: ShiftResult | null;
  /** What start() needs to go on from here later. Null when there is nothing to go on with. */
  keep(): unknown;
  /** Colour of the light the bus is waiting at, or was a moment ago. */ readonly signal?: 'red' | 'amber' | 'green' | null;
  /** A fine: from the pay of this shift, or from the purse when there is no shift. */ dock?(amount: number, why: string): void;
  /** Rolled past the next bus stop box: metres, else 0. */ past?(): number;
  /** The road a little ahead, for the arrow; null near the stop and away from the route. */ readonly lead: { x: number; z: number; dist: number } | null;
  /** distance along the route path, and metres off it */
  along: number; off: number;
}
export interface Law extends System { level: number /* 0..5 */; add(amount: number, why: string): void; fine(kind: 'redlight' | 'speeding' | 'crash' | 'wrongway' | 'pavement' | 'knockperson' | 'ran-stop'): void; reset(): void }
export interface Foot extends System { exit(): void; enter(): void; /** Get off and pick up litter for the police. False when there is no place for it. */ serve(): boolean; near: null | { key: string; text: string; act(): void } }
export interface Finds extends System { sets: AlbumSet[]; blips: Blip[]; readonly roll: Roll | null }
/** Hints, tutorial, Auntie Mei. */
export interface Coach extends System { tutorial: boolean; /** Show a hint once ever (or again when `again`). */ hint(id: string, text: string, keys?: string, touch?: string, again?: boolean): void }
/** Random things that happen. */
export interface Happen extends System { force(id: string): void; readonly current: string | null; /** Where a surprise is going on close ahead of the bus: worth a look. */ readonly spot?: { x: number; z: number } | null }
/** Paid jobs in free roam. */
export interface Jobs extends System { /** One is on offer or running: nobody else should suggest anything. */ readonly busy: boolean; /** One is under way: somebody waits for the bus. */ readonly taken: boolean; /** The night race is on: the roads are closed, no rules but its own. */ readonly closed: boolean; readonly prix: Prix; /** The kopi cup counts now, without a shift. */ readonly cup: boolean; /** People of the job who sit in the bus now. */ readonly riders: number; blips: Blip[]; /** The way there, for the maps. */ readonly way: RouteDef | null; /** The next piece of it, for the arrow. */ readonly lead: { x: number; z: number; dist: number } | null }
/** The night race round Marina Bay. */
export interface Prix { /** Has the player earned it yet? */ readonly open: boolean; readonly on: boolean; /** Go there and race. */ start(): void; stop(): void; readonly stage: string; readonly place: number }
export interface Objective { text: string; sub?: string; x?: number; z?: number }

export interface Game extends Ctx {
  dt: number; mode: Mode; paused: boolean;
  view: 'chase' | 'cockpit' | 'walk';
  world: CityWorld; stream: Stream; sky: Sky;
  input: Input; hud: Hud; menus: Menus; audio: Audio | null; voices: VoicePlayer | null;
  save: SaveData; persist(): void;
  bus: Bus; me: Me; fleet: Fleet; crowd: Crowd;
  traffic: Traffic; peds: Peds; pax: Pax; shift: Shift; law: Law; foot: Foot; finds: Finds; coach: Coach; happen: Happen; jobs: Jobs;
  shop: ShopItem[]; places: Place[];
  /** Where the player is, driving or walking. */
  px: number; pz: number;
  /** Camera shake, 0..1. */
  shake(k: number): void;
  /** Look at this for a moment (door boarding, otters, new unlock). Ends by itself. */
  glance(x: number, y: number, z: number, seconds: number): void;
  /** On foot: turn the view there while the player does not look around. Call every frame. */
  face(x: number, z: number): void;
  /** One of the lines for a situation; falls back silently when nobody has one or it was just used. pos = in the street. */
  /** false = nobody had anything to say. */ say(sit: Situation, who?: SpeakerKind, pos?: { x: number; y: number; z: number }): boolean;
  money(delta: number, why: string): void;
  points(n: number, why: string, at?: { x: number; y: number; z: number }): void;
  objective: Objective | null;
  /** Put bus and player at a stop, facing the right way, traffic cleared. Fades to black while the city loads. */
  teleport(x: number, z: number, heading: number): Promise<void>;
  random(): number;
}

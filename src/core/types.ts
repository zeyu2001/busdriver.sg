// Shared contract. Owned by the lead. Read docs/CONTRACT.md before changing anything that imports from here.
import type * as THREE from 'three';

/** Quality tier: low = phones, mid = ordinary laptops, high = good GPUs. */
export type Tier = 'low' | 'mid' | 'high';
export interface Quality {
  tier: Tier;
  mobile: boolean;
  pixelRatio: number;
  shadowSize: number;       // 0 = no shadows
  maxPeds: number;
  maxCars: number;
  treeDensity: number;      // 0..1
  detailRadius: number;     // metres: street furniture and shop detail
  drawDistance: number;     // metres: full buildings
}

// ---------------------------------------------------------------- world
export interface RoadNode { x: number; y: number; z: number; signal: boolean; junc: number /* signal junction index or -1; nodes of one big crossroads share it */; edges: number[] }
/** One stretch of road between two junctions. Travel a->b always allowed; b->a only if lanesB > 0. Traffic keeps LEFT. */
export interface RoadEdge {
  id: number; a: number; b: number;
  pts: Float32Array;        // x,y,z triples along the centre line of the carriageway, a -> b
  len: number;
  cls: number;              // 0 motorway 1 trunk 2 primary 3 secondary 4 tertiary 5 residential/unclassified 6 link 7 service
  lanesF: number; lanesB: number;
  width: number;            // kerb to kerb, metres
  speed: number;            // limit, km/h
  name: string;
  busLane: boolean;         // left-most lane is a bus lane
  bridge: boolean;
  cum: Float32Array;        // distance at each point of pts
  ma: number; mb: number;   // how far the junction mouth reaches in from the a end / b end, metres
  sa: number; sb: number;   // stop line distance from the a end (for b->a traffic) / from the b end (for a->b traffic); -1 = no lights there
}
export interface BusStop {
  id: number; code: string; name: string; edge: number; s: number; dir: 1 | -1;
  x: number; y: number; z: number;      // the pole / shelter centre, on the pavement
  heading: number;                      // travel direction of buses here
  bx: number; bz: number;               // centre of the bus box on the road (left lane, beside the shelter)
  bay: boolean;                         // recessed bay
  services: string[];
  road: string;
}
export interface RouteDef {
  id: string;               // '106'
  service: string;          // number on the blind
  name: string;             // 'The Orchard Run'
  from: string; to: string;
  blurb: string;
  colour: string;           // css
  stops: number[];          // BusStop ids in order
  path: Float32Array;       // x,y,z triples: the line to drive, already offset into the left lane
  pathEdges: number[];      // RoadEdge ids in order (sign carried in pathDirs)
  pathDirs: Int8Array;      // 1 = a->b, -1 = b->a
  stopS: number[];          // distance along path of each stop
  length: number;
}
export type Surface = 'road' | 'walk' | 'grass' | 'plaza' | 'water';
export interface NearestEdge { edge: RoadEdge; s: number; dist: number; side: number; x: number; y: number; z: number; heading: number }

export interface PedLink { ax: number; az: number; bx: number; bz: number; kind: 0 | 1 | 2; node: number; heading: number /* of the road being crossed */; ringA: number; sA: number; ringB: number; sB: number /* ring index and distance along it at both ends */ } // kind 0 signal crossing, 1 zebra, 2 informal
export interface PedRing { pts: Float32Array; len: number; closed: boolean }   // x,z line along the pavement, 1.75 m from the kerb. Closed loops repeat their first point at the end

export interface World {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  nodes: RoadNode[]; edges: RoadEdge[];
  stops: BusStop[]; routes: RouteDef[];
  rings: PedRing[]; links: PedLink[];
  places: Place[];
  /** Open ground a walker can reach, for things to find. kind 0 pavement, 1 park */
  spots: { x: number; z: number; h: number; kind: number }[];
  juncs: { x: number; z: number; axis: number; ped: boolean; r: number }[];
  /** Height of the driveable/walkable top at x,z. refY picks between a flyover and the road beneath it. */
  groundY(x: number, z: number, refY?: number): number;
  surface(x: number, z: number, refY?: number): Surface;
  /** With y: only roads at about that height, not the viaduct overhead. */
  nearestEdge(x: number, z: number, maxDist?: number, heading?: number, y?: number): NearestEdge | null;
  /** The lowest raised road over y at this place (its surface), or Infinity. */
  roofY(x: number, z: number, y: number): number;
  /** Point + heading at distance s along an edge. lane 0 = kerb-side (left) lane, dir 1 = a->b. */
  lanePoint(edge: RoadEdge, s: number, lane: number, dir: 1 | -1, out: { x: number; y: number; z: number; heading: number }): void;
  /** Push a circle out of solid things. Returns true if it touched something and writes the push into out. */
  pushOut(x: number, z: number, y: number, r: number, out: { x: number; z: number; nx: number; nz: number; hit: SolidKind | null; /** something the walking camera should not go behind */ tall?: boolean }, /** true: ignore light things a bus knocks over (bins, cones, railings) */ firm?: boolean): boolean;
  /** Is the straight line free of buildings? */
  clear(x0: number, z0: number, x1: number, z1: number): boolean;
  signalState(node: number, heading: number): 'green' | 'amber' | 'red';
  /** Green man showing for people who cross at this link? */
  walkState(link: PedLink): 'walk' | 'flash' | 'stop';
  /** District name for the HUD, e.g. 'Chinatown' */
  district(x: number, z: number): string;
}
export type SolidKind = 'building' | 'tree' | 'prop' | 'barrier' | 'water';
/** Named spots: hawker centres, MRT exits, landmarks, parks. */
export interface Place { id: string; kind: string; name: string; x: number; z: number; heading: number }

// ---------------------------------------------------------------- per-frame context
export interface Ctx {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  world: World;
  events: EventBus;
  quality: Quality;
  time: number;             // seconds since start, stops in pause
  env: EnvState;
}
export interface EnvState {
  hour: number;             // 0..24
  night: number;            // 0..1
  rain: number;             // 0..1 falling now
  wet: number;              // 0..1 ground wetness, lags behind rain
  sunDir: THREE.Vector3;    // towards the sun
}
export interface System { update(dt: number, ctx: Ctx): void; dispose?(): void }

// ---------------------------------------------------------------- events
export interface GameEvents {
  'bus:horn': { on: boolean };
  'bus:door': { door: 'front' | 'rear'; open: boolean };
  'bus:brake': { hard: number };                 // 0..1, fired once when braking gets harsh
  'bus:bump': { speed: number; what: 'car' | 'building' | 'prop' | 'tree' | 'kerb' | 'barrier' | 'person'; x: number; z: number; /** Which street furniture went down. */ prop?: string };
  'bus:indicator': { side: -1 | 0 | 1 };         // -1 left
  'bus:enter': {}; 'bus:exit': {};
  'stop:near': { stop: BusStop; dist: number };
  'stop:arrive': { stop: BusStop; grade: 'zai' | 'steady' | 'can' | 'anyhow'; offset: number; /** What was most off, for people to read. */ why?: string };
  'stop:depart': { stop: BusStop; early: boolean; late: number };
  'stop:missed': { stop: BusStop };
  'pax:tap': { kind: 'adult' | 'senior' | 'student' | 'nsf'; ok: boolean };
  'pax:board': { count: number; total: number }; 'pax:alight': { count: number; total: number };
  'pax:bell': {};                                // someone pressed the bell
  'say': { who: SpeakerKind; line: string; x?: number; y?: number; z?: number; from?: 'world' | 'bus' | 'radio' | 'announce'; clip?: string };
  'score': { points: number; why: string; x?: number; y?: number; z?: number };
  'money': { delta: number; total: number; why: string };
  'complaint': { level: number; delta: number; why: string };
  'offence': { kind: 'redlight' | 'speeding' | 'crash' | 'wrongway' | 'pavement' | 'knockperson' | 'ran-stop'; fine: number };
  'collect': { set: string; id: string; name: string; have: number; of: number };
  'hint': { id: string; text: string; keys?: string; touch?: string; sticky?: boolean } ;
  'hint:clear': { id: string };
  'objective': { text: string; sub?: string; x?: number; z?: number; quiet?: boolean /* only the small line changed, a clock for example */ } | { text: '' };
  'shift:start': { route: RouteDef }; 'shift:end': { route: RouteDef; result: ShiftResult };
  'weather': { rain: number; what: 'clear' | 'cloudy' | 'drizzle' | 'storm' };
  'thunder': { dist: number };
  'mode': { mode: Mode };
  'district': { name: string; road: string };
  'foot:step': { surface: Surface; run: boolean };
  'ui:click': {}; 'ui:open': { panel: string }; 'ui:close': { panel: string };
}
export type Mode = 'title' | 'drive' | 'walk' | 'menu' | 'results';
export interface ShiftResult { stars: number; score: number; money: number; fines?: number; onTime: number; comfort: number; zai: number; stops: number; pax: number; time: number; best: boolean; notes: string[] }
export type SpeakerKind =
  | 'uncle' | 'auntie' | 'pakcik' | 'makcik' | 'anneh' | 'akka' | 'student_m' | 'student_f' | 'nsf'
  | 'office_m' | 'office_f' | 'tourist' | 'rider' | 'boss' | 'announcer' | 'police' | 'dj' | 'ahboy';
export interface EventBus {
  on<K extends keyof GameEvents>(k: K, fn: (e: GameEvents[K]) => void): () => void;
  emit<K extends keyof GameEvents>(k: K, e: GameEvents[K]): void;
}

// ---------------------------------------------------------------- actors
/** Dimensions every bus module agrees on. Model origin: ground, middle of the rear axle... see CONTRACT. */
export interface BusSpec { id: BusKind; label: string; length: number; width: number; height: number; wheelbase: number; frontOverhang: number; rearOverhang: number; wheelR: number; decks: 1 | 2; seats: number; stand: number; mass: number; eye: [number, number, number] }
export type BusKind = 'single' | 'double' | 'retro';

export type PedKind =
  | 'uncle' | 'auntie' | 'pakcik' | 'makcik' | 'anneh' | 'akka' | 'student_m' | 'student_f' | 'nsf' | 'office_m' | 'office_f'
  | 'tourist' | 'rider' | 'worker' | 'kid' | 'police' | 'captain'; // captain = the player's avatar, a bus captain
export type PedAnim = 'idle' | 'walk' | 'run' | 'flag' | 'phone' | 'wave' | 'sit' | 'angry' | 'fall' | 'queue' | 'dance' | 'hold' | 'tap'
  | 'pushup' | 'lace' /* down on one knee, tying a shoelace */ | 'lift' /* both hands under something heavy */ | 'peek' /* sitting, looks over the newspaper */ | 'ride' | 'thumb'; /* on a mobility scooter: waves like a king, thumb up */
/** Handle for one instanced person. Set the fields, the crowd uploads them. */
export interface PersonHandle {
  kind: PedKind; seed: number;
  x: number; y: number; z: number; heading: number;
  anim: PedAnim; speed: number;     // m/s, drives the walk cycle
  umbrella: boolean; scale: number; visible: boolean;
  height: number;                   // for name tags and speech bubbles
}
export interface Crowd extends System { spawn(kind: PedKind, seed: number): PersonHandle | null; free(p: PersonHandle): void; readonly count: number; readonly mesh: THREE.Object3D }

export type CarKind = 'sedan' | 'hatch' | 'mpv' | 'suv' | 'taxi_blue' | 'taxi_yellow' | 'taxi_red' | 'van' | 'lorry' | 'truck' | 'cement' | 'motorbike' | 'delivery' | 'bus_single' | 'bus_double' | 'police';
export interface CarHandle {
  kind: CarKind; seed: number;
  x: number; y: number; z: number; heading: number; pitch: number;
  steer: number; roll: number;      // front wheel angle rad, wheel spin distance in metres
  brake: boolean; indicator: -1 | 0 | 1 | 2 /* 2 = hazard lights */; headlights: boolean; siren: boolean; visible: boolean;
  length: number; width: number; height: number;
}
export interface Fleet extends System { spawn(kind: CarKind, seed: number): CarHandle | null; free(c: CarHandle): void; readonly count: number; readonly mesh: THREE.Object3D }

// ---------------------------------------------------------------- buildings, landmarks, props
export type BClass = 'hdb' | 'shophouse' | 'condo' | 'office' | 'mall' | 'hotel' | 'civic' | 'house' | 'industrial' | 'school' | 'temple' | 'mosque' | 'church' | 'station' | 'roof' | 'generic';
/** One footprint. ring = x,z pairs in WORLD metres, counter-clockwise seen from above in (x, -z), not repeated at the end. */
export interface BuildingDef { id: number; name: string; cls: BClass; h: number; minH: number; levels: number; seed: number; ring: Float32Array; holes: Float32Array[]; blk: string /* HDB block number or '' */ }
/** Geometry is modelled in world orientation (x east, z south), as offsets from (x, z). Ground is y=0. */
export interface LandmarkDef { id: string; name: string; x: number; z: number; radius: number; replaces: number[] /* OSM ids whose plain building must not be drawn */; build(q: Quality): THREE.Object3D; far?(): THREE.Object3D /* < 400 tris, seen beyond ~900 m */ }

// ---------------------------------------------------------------- what the screen shows
export interface HudState {
  mode: Mode; cameraMode: 'chase' | 'cockpit' | 'walk';
  speed: number; limit: number; heading: number; x: number; z: number; /** the light the bus waits at */ signal?: 'red' | 'amber' | 'green' | null;
  hour: number; rain: number;
  money: number; score: number; complaint: number;      // complaint 0..5, fractional
  comfort: number;                                       // 0..1
  pax: number; cap: number; doorsOpen: boolean; indicator: -1 | 0 | 1; bell: boolean;
  road: string; district: string;
  route: null | {
    def: RouteDef; next: number; done: ('' | 'zai' | 'steady' | 'can' | 'anyhow' | 'missed')[];
    distToNext: number; late: number;                    // seconds, + = late, - = early
    zone: null | { along: number; across: number; angle: number; ready: boolean; hold: number }; // metres from perfect; hold 0..1 = boarding progress
  };
  way: RouteDef | null;                                  // the road to where a job sends us
  prompt: null | { key: string; touch: string; text: string };   // the one contextual action, e.g. E / Get off the bus
  reveal: { minimap: boolean; route: boolean; comfort: boolean; complaint: boolean; money: boolean; radio: boolean; collect: boolean }; // progressive disclosure: hide what is false
  radio: { on: boolean; station: string; track: string };
  arrow: null | { angle: number; dist: number; label: string };  // off-screen objective, angle relative to camera, 0 = ahead
}
/** A shift put away half way: the phone closed the page, or the player went home. s belongs to shift.ts. */
export interface Going { id: string; t: number; x: number; z: number; h: number; next: string; s: unknown }
export interface SaveData {
  going?: Going;
  v: 1; money: number; xp: number; hints: Record<string, 1>; routes: Record<string, { stars: number; best: number; plays: number }>;
  /** The night race: best time, best place, starts, wins. */ prix?: { time: number; place: number; runs: number; wins: number };
  /** Fines not paid yet: the next money earned goes there. */ owed?: number;
  /** Races against Uncle Seng: won, lost. */ seng?: [number, number];
  collected: Record<string, string[]>; /** Most stars for a photo of each thing. */ photos?: Record<string, number>; /** Surprises met so far: how often, and when last (Date.now). */ met?: Record<string, [number, number]>; buses: string[]; liveries: string[]; horns: string[]; ornaments: string[];
  equip: { bus: BusKind; livery: string; horn: string; ornament: string };
  settings: { quality: 'auto' | Tier; sound: number; music: number; voice: number; subtitles: boolean; steer: 'wheel' | 'buttons' | 'tilt'; invertY: boolean; units: 'kmh' };
  stats: { km: number; pax: number; zai: number; steps: number; fines: number; walked?: number };
}

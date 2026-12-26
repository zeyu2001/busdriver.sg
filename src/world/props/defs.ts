// What each kind is made of: models grouped into pools (one draw call each), glass, glows, distances.
import type { Geo } from './kit';
import { FX } from './material';
import * as S from './street';
import * as B from './places';
import * as L from './life';

export type PropKind = 'lamp' | 'lamp_double' | 'signal' | 'signal_arm' | 'signal_ped' | 'shelter' | 'stop_pole' | 'bin' | 'railing' /* 2 m module */ | 'bollard' | 'barrier' /* green pedestrian guard rail 2 m */
  | 'erp' /* gantry, sx = road width */ | 'bench' | 'street_sign' | 'dir_sign' /* green overhead direction sign */ | 'bridge_span' /* pedestrian overhead bridge deck, sz = length */ | 'bridge_stairs'
  | 'linkway' /* covered walkway, sz = length */ | 'mrt' /* station entrance canopy with totem */ | 'taxi_stand' | 'stall' /* hawker stall */ | 'kopi_table' /* round table with stools */ | 'cart' /* ice-cream motorcycle cart with umbrella */
  | 'vending' | 'postbox' | 'bike_rack' | 'planter' | 'cone' | 'works_barrier' | 'cat' | 'otter' | 'mynah' | 'token' /* floating collectible coin */ | 'tissue' /* packet of tissue, the chope kind */
  | 'kopi_bag' /* takeaway kopi in a plastic bag with string */ | 'ticket' /* golden old bus ticket */ | 'zone' /* glowing yellow bus-stop box marker, sx width sz length */ | 'beacon' /* soft vertical light shaft over an objective */;

type Model = (g: Geo) => void;
/** Pool -> models. All models of a pool sit in one geometry; the shader folds away the ones an item is not. Pool only small or rare things together. */
export const POOLS: Record<string, { shadow?: boolean; over?: boolean /* hangs over the road */; models: Record<string, Model> }> = {
  lamps: { models: { lamp: (g) => S.lamp(g), lamp2: (g) => S.lamp(g, true) } }, lampsFar: { models: { lampF: (g) => S.lampFar(g), lamp2F: (g) => S.lampFar(g, true) } },
  signals: { over: true, models: { signal: S.signal, signalArm: S.signalArm, signalPed: S.signalPed } }, signalsFar: { models: { signalF: (g) => S.signalFar(g, 0), signalArmF: (g) => S.signalFar(g, 1), signalPedF: (g) => S.signalFar(g, 2) } },
  shelter: { shadow: true, models: { shelter: B.shelter } }, pole: { models: { stopPole: S.stopPole, streetSign: S.streetSign } }, bin: { models: { bin: S.bin, cone: S.cone } }, bollard: { models: { bollard: (g) => S.bollard(g) } },
  railing: { models: { railing: S.railing } }, barrier: { models: { barrier: S.barrier } }, railsFar: { models: { railingF: (g) => S.railFar(g, false), barrierF: (g) => S.railFar(g, true) } },
  erp: { shadow: true, over: true, models: { erp: B.erp, dirSign: S.dirSign } }, bench: { models: { bench: S.bench, worksBarrier: S.worksBarrier } },
  bridge: { shadow: true, over: true, models: { bridgeSpan: B.bridgeSpan, bridgeColumn: B.bridgeColumn } }, stairs: { shadow: true, models: { bridgeStairs: B.bridgeStairs } }, linkway: { shadow: true, models: { linkway: B.linkway } },
  mrt: { shadow: true, models: { mrt: B.mrt } }, taxi: { shadow: true, models: { taxiStand: B.taxiStand, vending: S.vending, postbox: S.postbox } }, stall: { shadow: true, models: { stallRoast: (g) => B.stall(g, true), stallMixed: (g) => B.stall(g, false) } },
  table: { models: { kopiTable: B.kopiTable } }, cart: { shadow: true, models: { cart: B.cart } }, bikes: { models: { bikeRack: S.bikeRack } }, planter: { models: { planter: S.planter } },
  bigFar: { models: { shelterF: B.shelterFar, mrtF: B.mrtFar, stallF: B.stallFar, cartF: B.cartFar, tableF: B.tableFar } }, deckFar: { models: { bridgeF: B.bridgeSpanFar, linkwayF: B.linkwayFar } },
  animals: { models: { catSit: L.catSit, catLoaf: L.catLoaf, otter: L.otter, mynah: L.mynah } }, finds: { models: { token: L.token, tissue: L.tissue, kopiBag: L.kopiBag, ticket: L.ticket } },
};

/** x, y, z, width, height, turn, tilt, opacity, tint, frosted band */
export type Pane = [number, number, number, number, number, number, number, number, number, 0 | 1];
/** One soft quad. day/night = strength; near = only within so many metres. */
export interface Glow { t: number; x: number; y: number; z: number; w: number; h: number; col: [number, number, number]; day: number; night: number; ry?: number; near?: number }
export interface Def {
  near: string | [string, string];      // a pair = chosen by seed
  far?: string;
  lod: number;                          // times the near distance of the tier
  max: number;                          // times q.detailRadius
  shade?: [number, number, number?];    // contact shade: width, depth, z offset
  panes?: Pane[]; glow?: Glow[];
}
const WARM: [number, number, number] = [1, 0.6, 0.26], COOL: [number, number, number] = [0.72, 0.86, 1], GOLD: [number, number, number] = [1, 0.6, 0.07], TEA = 0x9fc4bd, H = Math.PI / 2;
const lampGlow = (s: number): Glow[] => [{ t: FX.POOL, x: 0, y: 0.05, z: 2.5 * s, w: 19, h: 15, col: WARM, day: 0, night: 0.42 }, { t: FX.HALO, x: 0, y: 9.5, z: 2.36 * s, w: 3, h: 3, col: WARM, day: 0, night: 0.8 }];
const find = (extra: Glow[] = []): Glow[] => [{ t: FX.GLINT, x: 0, y: 1, z: 0, w: 2.3, h: 2.3, col: GOLD, day: 0.2, night: 0.2 }, { t: FX.RING, x: 0, y: 0.05, z: 0, w: 1.7, h: 1.7, col: GOLD, day: 0.3, night: 0.25 }, { t: FX.SHAFT, x: 0, y: 0, z: 0, w: 1, h: 6, col: GOLD, day: 0.1, night: 0.07 }, ...extra];
const floor = (w: number, h: number, night: number, col = COOL, z = 0): Glow => ({ t: FX.RECT, x: 0, y: 0.06, z, w, h, col, day: 0, night });

export const DEFS: Record<PropKind, Def> = {
  lamp: { near: 'lamp', far: 'lampF', lod: 0.8, max: 2.2, shade: [0.9, 0.9], glow: lampGlow(1) }, lamp_double: { near: 'lamp2', far: 'lamp2F', lod: 0.8, max: 2.2, shade: [0.9, 0.9], glow: [...lampGlow(1), ...lampGlow(-1)] },
  signal: { near: 'signal', far: 'signalF', lod: 0.9, max: 1.3, shade: [0.7, 0.7] }, signal_arm: { near: 'signalArm', far: 'signalArmF', lod: 1, max: 1.5, shade: [1, 1] }, signal_ped: { near: 'signalPed', far: 'signalPedF', lod: 0.7, max: 0.8, shade: [0.6, 0.6] },
  shelter: { near: 'shelter', far: 'shelterF', lod: 0.9, max: 1.6, shade: [10.4, 4, 0.1], panes: [[-2.8, 1.24, -0.95, 2.7, 1.7, 0, 0, 0.2, TEA, 1], [0, 1.24, -0.95, 2.7, 1.7, 0, 0, 0.2, TEA, 1]], glow: [floor(10.5, 4.4, 0.42, COOL, 0.2), { t: FX.POOL, x: -5.6, y: 0.06, z: 0.1, w: 3, h: 3, col: COOL, day: 0, night: 0.25 }] },
  stop_pole: { near: 'stopPole', lod: 1, max: 0.6, shade: [0.7, 0.7] }, bin: { near: 'bin', lod: 1, max: 0.45, shade: [0.8, 0.8] },
  railing: { near: 'railing', far: 'railingF', lod: 0.55, max: 0.8 }, barrier: { near: 'barrier', far: 'barrierF', lod: 0.55, max: 0.8, shade: [2.1, 0.3] }, bollard: { near: 'bollard', lod: 1, max: 0.45, shade: [0.34, 0.34] },
  erp: { near: 'erp', lod: 1, max: 2 }, bench: { near: 'bench', lod: 1, max: 0.45, shade: [2, 0.9] }, street_sign: { near: 'streetSign', lod: 1, max: 0.55, shade: [0.45, 0.45] }, dir_sign: { near: 'dirSign', lod: 1, max: 1.6, shade: [1.4, 1.4] },
  bridge_span: { near: 'bridgeSpan', far: 'bridgeF', lod: 1.1, max: 2 }, bridge_stairs: { near: 'bridgeStairs', lod: 1, max: 2, shade: [2.8, 1.6, 10.6] },
  linkway: { near: 'linkway', far: 'linkwayF', lod: 0.8, max: 1.2, glow: [floor(3.4, 3.6, 0.3)] },
  mrt: { near: 'mrt', far: 'mrtF', lod: 1.2, max: 2, shade: [8, 11], glow: [floor(9, 6, 0.4, COOL, 6.6), { ...floor(5.4, 4.5, 0.35, COOL, 2.6), y: 0.5 }],
    panes: [...[-3.3, -1.3, 0.7, 2.7].flatMap((z): Pane[] => [[-2.9, 1.55, z, 1.9, 2.05, H, 0, 0.17, TEA, 1], [2.9, 1.55, z, 1.9, 2.05, H, 0, 0.17, TEA, 1]]), ...[-2.17, -0.72, 0.72, 2.17].map((x): Pane => [x, 1.8, -4.3, 1.38, 2.5, 0, 0, 0.17, TEA, 1])] },
  taxi_stand: { near: 'taxiStand', lod: 1, max: 0.8, shade: [4.6, 2.2], glow: [floor(5, 3, 0.4)] },
  stall: { near: ['stallRoast', 'stallMixed'], far: 'stallF', lod: 0.8, max: 0.8, shade: [3.6, 3.1], panes: [[-0.72, 1.31, 0.955, 1.14, 0.72, 0, 0, 0.1, TEA, 0], [-1.3, 1.31, 0.72, 0.42, 0.72, H, 0, 0.1, TEA, 0], [-0.14, 1.31, 0.72, 0.42, 0.72, H, 0, 0.1, TEA, 0]], glow: [floor(4.4, 3.6, 0.55, WARM, 1.6), { t: FX.STEAM, x: 0.65, y: 1.16, z: -0.7, w: 0.75, h: 1.1, col: [0.9, 0.92, 0.95], day: 0.55, night: 0.3, near: 40 }] },
  kopi_table: { near: 'kopiTable', far: 'tableF', lod: 0.5, max: 0.5, shade: [2.1, 2.1], glow: [{ t: FX.STEAM, x: 0.17, y: 0.79, z: 0.12, w: 0.1, h: 0.24, col: [0.95, 0.95, 0.95], day: 0.45, night: 0.25, near: 9 }] },
  cart: { near: 'cart', far: 'cartF', lod: 0.8, max: 0.8, shade: [2.4, 2.6] }, vending: { near: 'vending', lod: 1, max: 0.6, shade: [1.5, 1.3], glow: [floor(1.8, 1.7, 0.4, [1, 0.72, 0.68], 1.1)] },
  postbox: { near: 'postbox', lod: 1, max: 0.5, shade: [1, 0.9] }, bike_rack: { near: 'bikeRack', lod: 1, max: 0.4, shade: [3, 2] }, planter: { near: 'planter', lod: 1, max: 0.6, shade: [2.3, 1.1] }, cone: { near: 'cone', lod: 1, max: 0.45, shade: [0.6, 0.6] }, works_barrier: { near: 'worksBarrier', lod: 1, max: 0.55, shade: [2.2, 0.9] },
  cat: { near: ['catSit', 'catLoaf'], lod: 1, max: 0.28, shade: [0.44, 0.56] }, otter: { near: 'otter', lod: 1, max: 0.45, shade: [0.4, 1.0] }, mynah: { near: 'mynah', lod: 1, max: 0.22, shade: [0.13, 0.24] },
  token: { near: 'token', lod: 1, max: 1.4, glow: [{ t: FX.GLINT, x: 0, y: 1, z: 0, w: 1.7, h: 1.7, col: GOLD, day: 0.08, night: 0.1 }, { t: FX.RING, x: 0, y: 0.05, z: 0, w: 1.7, h: 1.7, col: GOLD, day: 0.22, night: 0.2 }] } /* no shaft: six in a line would look like a fire */, tissue: { near: 'tissue', lod: 1, max: 1.4, glow: find() }, kopi_bag: { near: 'kopiBag', lod: 1, max: 1.4, glow: find() }, ticket: { near: 'ticket', lod: 1, max: 1.4, glow: find() },
  zone: { near: '', lod: 1, max: 2.2 },
  beacon: { near: '', lod: 1, max: 8, glow: [{ t: FX.SHAFT, x: 0, y: 0, z: 0, w: 5, h: 42, col: GOLD, day: 0.32, night: 0.2 }, { t: FX.RING, x: 0, y: 0.06, z: 0, w: 5, h: 5, col: GOLD, day: 0.5, night: 0.35 }] },
};

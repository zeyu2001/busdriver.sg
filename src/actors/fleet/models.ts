// Every vehicle: its sizes, and its shape near and far as plain arrays (pure work, fit for a worker).
import type * as THREE from 'three';
import type { CarKind } from '../../core/types';
import { flat, pixels, type Flat, type Pixels } from '../../world/flat';
import { paintAtlas, type Atlas } from './atlas';
import { buildBike } from './bikes';
import { SPECS, buildCar, policeExtra, taxiExtra } from './cars';
import { buildBus, buildCement, buildLorry, buildTruck, buildVan } from './heavy';

export type Shape = Exclude<CarKind, 'delivery'> | 'makan' | 'tapao';
export interface Info {
  size: [number, number, number]; build(a: Atlas, hi: boolean): THREE.BufferGeometry;
  cab: [number, number, number, number];                  // see cabin() in shader.ts
  lamp: [number, number, number, number, number, number]; // front z, rear z, head x y, tail x y
  dive: number; bike?: boolean;
}
const car = (s: keyof typeof SPECS, extra?: (a: Atlas) => Parameters<typeof buildCar>[3], h = 0): Info => {
  const p = SPECS[s]; return { size: [p.L, p.W + 0.2, p.H + h], build: (a, hi) => buildCar(p, a, hi, extra?.(a)), cab: p.cab as Info['cab'], dive: 0.011, lamp: [p.L / 2 - 0.12, p.L / 2 - 0.06, p.W / 2 - 0.22, (p.head[3] + p.head[5]) / 2, p.W / 2 - 0.2, (p.tail[3] + p.tail[5]) / 2] as Info['lamp'] };
};
export const INFO: Record<Shape, Info> = {
  sedan: car('sedan'), hatch: car('hatch'), mpv: car('mpv'), suv: car('suv'),
  taxi_blue: car('taxi', (a) => taxiExtra(a, 0), 0.16), taxi_yellow: car('lift', (a) => taxiExtra(a, 1), 0.16), taxi_red: car('taxi', (a) => taxiExtra(a, 2), 0.16), police: car('sedan', policeExtra, 0.13),
  van: { size: [4.7, 1.9, 1.98], build: buildVan, cab: [1.05, 1.86, 0.85, 0.78], lamp: [2.32, 2.34, 0.66, 0.73, 0.76, 0.92], dive: 0.012 },
  lorry: { size: [5.9, 2.1, 2.75], build: buildLorry, cab: [1.22, 2.05, 1.85, 0.86], lamp: [2.95, 2.9, 0.72, 0.55, 0.8, 0.65], dive: 0.007 },
  truck: { size: [7.4, 2.25, 3.24], build: buildTruck, cab: [1.3, 2.2, 2.6, 0.94], lamp: [3.7, 3.68, 0.78, 0.6, 0.93, 0.7], dive: 0.007 },
  cement: { size: [8.6, 2.5, 3.75], build: buildCement, cab: [1.7, 2.8, 3.05, 1.1], lamp: [4.3, 4.0, 0.95, 0.75, 1.06, 0.92], dive: 0.005 },
  bus_single: { size: [12, 2.5, 3.05], build: (a, hi) => buildBus(a, hi, 1), cab: [0.92, 9, 0, 1.2], lamp: [5.98, 5.98, 0.95, 0.67, 1.05, 0.87], dive: 0.004 },
  bus_double: { size: [12, 2.5, 4.4], build: (a, hi) => buildBus(a, hi, 2), cab: [0.92, 1.72, 0, 1.2], lamp: [5.98, 5.98, 0.95, 0.67, 1.05, 0.87], dive: 0.004 },
  motorbike: { size: [2.0, 0.78, 1.72], build: (a, hi) => buildBike(a, hi, 'commuter'), cab: [0, 0, 0, 0], lamp: [0.72, 0.8, 0, 0.88, 0, 0.66], dive: 0, bike: true },
  makan: { size: [2.0, 0.78, 1.72], build: (a, hi) => buildBike(a, hi, 'makan'), cab: [0, 0, 0, 0], lamp: [0.72, 0.8, 0, 0.88, 0, 0.66], dive: 0, bike: true },
  tapao: { size: [1.8, 0.7, 1.75], build: (a, hi) => buildBike(a, hi, 'tapao'), cab: [0, 0, 0, 0], lamp: [0.6, 0.88, 0, 0.86, 0, 0.6], dive: 0, bike: true },
};

export interface FleetParts { atlas: Atlas; art: Pixels; /** near, far */ geos: [Flat, Flat][] }
export function makeFleet(): FleetParts {
  const { cv, ...atlas } = paintAtlas(); return { atlas, art: pixels(cv), geos: (Object.keys(INFO) as Shape[]).map((s) => [flat(INFO[s].build(atlas, true)), flat(INFO[s].build(atlas, false))]) };
}

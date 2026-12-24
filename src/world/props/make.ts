// All street furniture models and their pictures as plain arrays: pure work, fit for a worker.
import * as THREE from 'three';
import { flat, pixels, type Flat, type Pixels } from '../flat';
import { paintArt } from './art';
import { POOLS } from './defs';
import { Geo } from './kit';

/** One buffer per pool; its models in order, each with the middle of its height, its reach, its top and half its thinner side. */
export interface PropParts { art: Pixels; pools: Record<string, { geo: Flat; models: { name: string; cy: number; r: number; top: number; thin: number }[] }> }
export function makeProps(): PropParts {
  const V = new THREE.Vector3(), pools: PropParts['pools'] = {};
  for (const [name, def] of Object.entries(POOLS)) {
    const g = new Geo(), names = Object.keys(def.models), from: number[] = []; names.forEach((n, i) => { from.push(g.count); g.variant = i; g.stretch = 0; g.ground = true; g.move(0); def.models[n](g); }); from.push(g.count);
    const geo = g.build(), pos = geo.getAttribute('position');
    pools[name] = { geo: flat(geo), models: names.map((n, i) => { const b = new THREE.Box3(); for (let k = from[i]; k < from[i + 1]; k++) b.expandByPoint(V.fromBufferAttribute(pos, k)); const cy = (b.min.y + b.max.y) / 2; return { name: n, cy, r: Math.hypot(Math.max(-b.min.x, b.max.x), b.max.y - cy, Math.max(-b.min.z, b.max.z)), top: b.max.y, thin: Math.min(b.max.x - b.min.x, b.max.z - b.min.z) / 2 }; }) };
  }
  return { art: pixels(paintArt()), pools };
}

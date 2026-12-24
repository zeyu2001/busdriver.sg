// Every person and carried thing at three distances, as plain arrays: pure work, fit for a worker.
import type { PedKind } from '../../core/types';
import { flat, type Flat } from '../../world/flat';
import { KINDS } from './kinds';
import { Doll } from './parts';
import { buildProp, PROPS } from './props';
import type { Skel } from './skel';

/** Numbers point into geos: close, middling, far. */
export interface Dressed { geos: Flat[]; models: Record<PedKind, { sk: Skel; geo: number[] }[]>; props: Record<string, number[]> }
const LODS = [0, 1, 2] as const;
export function dress(low: boolean): Dressed {
  const geos: Flat[] = [], models = {} as Dressed['models'], keep = (g: Flat) => geos.push(g) - 1;
  for (const kind of Object.keys(KINDS) as PedKind[]) models[kind] = (low && kind !== 'captain' ? KINDS[kind].slice(0, 2) : KINDS[kind]).map((v) => {
    const d = LODS.map((lod) => { const x = new Doll(v.shape, lod); v.build(x); return x; }); return { sk: d[0].sk, geo: d.map((x) => keep(flat(x.m.geometry()))) };
  });
  return { geos, models, props: Object.fromEntries(PROPS.map((id) => [id, LODS.map((lod) => keep(flat(buildProp(id, lod).geometry())))])) };
}

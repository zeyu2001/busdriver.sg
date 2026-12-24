// The still parts of the cab as plain arrays: pure work, fit for a worker.
import type { BusKind } from '../../core/types';
import { flat, pixels, type Flat, type Pixels } from '../../world/flat';
import { paintAtlas, WHITE } from './atlas';
import { buildCab, cabFor, type Built } from './cab';
import { glassGeometry } from './glass';
import { hand } from './rig';

export interface CabParts { kind: BusKind; art: Pixels; solid: Flat; glass: Flat; hand: ReturnType<typeof hand>; /** matrices as 16 numbers */ mirrors: Record<keyof Built['mirrors'], number[]>; screens: (Omit<Built['screens'][number], 'm'> & { m: number[] })[] }
export function makeCab(kind: BusKind, hi: boolean): CabParts {
  const c = cabFor(kind), b = buildCab(c, WHITE, hi), M = b.mirrors;
  return { kind, art: pixels(paintAtlas()), solid: flat(b.solid.geometry(false)), glass: flat(glassGeometry(c, hi)), hand: hand(hi), mirrors: { left: M.left.toArray(), right: M.right.toArray(), centre: M.centre.toArray() }, screens: b.screens.map((s) => ({ ...s, m: s.m.toArray() })) };
}

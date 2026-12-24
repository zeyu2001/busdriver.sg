// All the plant shapes a quality level needs, as plain arrays: pure work, fit for a worker.
import { flat, type Flat } from '../flat';
import { CROWNED, GROW, type Fine, type FloraKind } from './species';

export interface Shape { tris: number; geo: Flat; /** widest reach from the trunk, lowest and highest point */ size: [number, number, number] }
/** near = close by, mid = further off, cast = only throws the shadow (none: use mid) */
export type Grown = Partial<Record<FloraKind, { near: Shape | null; mid: Shape; cast: Shape | null }>>;

function shape(k: FloraKind, f: Fine): Shape {
  const g = GROW[k](f), geo = flat(g.build()), p = geo.a.position[0]; let r = 0, a = 1e9, b = -1e9;
  for (let i = 0; i < p.length; i += 3) { r = Math.max(r, Math.hypot(p[i], p[i + 2])); a = Math.min(a, p[i + 1]); b = Math.max(b, p[i + 1]); }
  return { tris: g.tris, geo, size: [r, a, b] };
}
export function grow(low: boolean, crowned: boolean): Grown {
  const out: Grown = {}; for (const k of Object.keys(GROW) as FloraKind[]) if (CROWNED.includes(k) === crowned) out[k] = low ? { near: null, mid: shape(k, 1), cast: null } : { near: shape(k, 0), mid: shape(k, 2), cast: crowned ? shape(k, 3) : null };
  return out;
}

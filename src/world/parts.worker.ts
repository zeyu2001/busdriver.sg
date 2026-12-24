// Makes one part after another for parts.ts.
import type { BusKind, Tier } from '../core/types';
import { makeCab } from '../actors/cockpit/make';
import { dress } from '../actors/crowd/dress';
import { paintCloth, paintFaces } from '../actors/crowd/tex';
import { makeFleet } from '../actors/fleet/models';
import { paintLayers } from './buildings/paint';
import { paintSigns } from './buildings/signs';
import { grow } from './flora/grow';
import { loadFields, loadLeaves } from './flora/tex';
import { paintAtlas } from './landmarks/heartland/atlas';
import type { PartName } from './parts';
import { makeProps } from './props/make';

// sizes and arguments are the same as where part() is called; files = what the page fetched for the leaves
const MAKE: Record<PartName, (low: boolean, tier: Tier, bus: BusKind, files: (Blob | null)[]) => unknown> = {
  leaves: (low, _, __, files) => loadLeaves(files, low), bark: (low, _, __, files) => loadFields(files, low), trees: (low) => grow(low, false), bigtrees: (low) => grow(low, true),
  walls: (low) => paintLayers(low ? 128 : 256), signs: (low) => paintSigns(low ? 512 : 1024), props: () => makeProps(), heartland: (low) => paintAtlas(low),
  people: (low) => dress(low), cloth: (_, tier) => paintCloth(tier === 'high' ? 512 : 256), faces: (low) => paintFaces(low ? 128 : 256), fleet: () => makeFleet(), cab: (low, _, bus) => makeCab(bus, !low),
};
/** Every buffer inside, to hand over instead of copy. */
function buffers(x: unknown, out = new Set<ArrayBuffer>()): Set<ArrayBuffer> {
  if (ArrayBuffer.isView(x)) out.add(x.buffer as ArrayBuffer); else if (Array.isArray(x)) { if (typeof x[0] === 'object') for (const v of x) buffers(v, out); } else if (x && typeof x === 'object') for (const v of Object.values(x)) buffers(v, out);
  return out;
}
self.onmessage = async (e: MessageEvent<{ name: PartName; tier: Tier; bus: BusKind; files?: (Blob | null)[] }>) => {
  const { name, tier, bus, files = [] } = e.data; let data: unknown; try { data = await MAKE[name](tier === 'low', tier, bus, files); } catch (err) { console.error('part', name, err); } // the page will make it itself
  (self as unknown as Worker).postMessage({ data }, [...buffers(data)]);
};

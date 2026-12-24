// Slow shapes and pictures, made side by side in workers while the page starts. The maker of a thing asks for its part by name and gets
// the finished one, or makes it on the spot when no worker did (the galleries, a second bus from the depot).
import type { BusKind, Tier } from '../core/types';
import PartsWorker from './parts.worker?worker';

/** Longest first: that packs best. The last two only unpack files; 'bark' is the second half of the leaf pictures (lean, light let through), under the name main.ts waits for. */
const JOBS = ['people', 'trees', 'signs', 'walls', 'fleet', 'cab', 'cloth', 'bigtrees', 'props', 'faces', 'heartland', 'leaves', 'bark'] as const;
export type PartName = (typeof JOBS)[number];
const made = new Map<string, unknown>(), due = new Map<string, { p: Promise<void>; done(): void }>();
for (const n of JOBS) { let done = () => {}; const p = new Promise<void>((r) => (done = r)); due.set(n, { p, done }); }

/** The packed leaf pictures (tools/leaves.py). One that does not come in time is null: then the worker paints. */
const leafFiles = (low: boolean) => Promise.all(['leaves', 'leaves.a', 'leaves.d'].map(async (f) => {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 9000);
  try { const r = await fetch(new URL(`scan/${low ? 'lo' : 'hi'}/${f}.webp`, document.baseURI), { signal: stop.signal }); return r.ok ? await r.blob() : null; } catch { return null; } finally { clearTimeout(t); }
}));

let started = false;
/** Workers start loading now; the tier may follow later. */
export function startParts(tier: Promise<Tier>, bus: BusKind): void {
  started = true;
  let here = false; const files = tier.then((t) => leafFiles(t === 'low')); void files.then(() => (here = true)); // no worker waits for them while there is other work
  const left = [...JOBS] as PartName[], leafy = (j?: PartName) => j === 'leaves' || j === 'bark', take = () => { const i = here ? left.findIndex(leafy) : -1; return i < 0 ? left.shift() : left.splice(i, 1)[0]; }, n = Math.max(2, Math.min(6, (navigator.hardwareConcurrency || 4) - 2));
  for (let i = 0; i < n; i++) {
    const w = new PartsWorker(); let job: PartName | undefined;
    const next = async () => { job = take(); if (job) w.postMessage({ name: job, tier: await tier, bus, files: leafy(job) ? await files : undefined }); else w.terminate(); };
    w.onmessage = (e: MessageEvent<{ data: unknown }>) => { if (e.data.data !== undefined) made.set(job!, e.data.data); due.get(job!)!.done(); void next(); };
    w.onerror = (e) => { console.error('parts worker', job, e.message); w.terminate(); if (job) due.get(job)!.done(); if (i === n - 1) for (const j of left.splice(0)) due.get(j)!.done(); }; // then the page makes them itself
    void next();
  }
}
/** Resolves when these are made (or never will be). */
export const partsDone = (...names: PartName[]) => Promise.all(names.map((n) => due.get(n)!.p));
/** The part if a worker made it, once; else `make` runs here. */
export function part<T>(name: PartName, make: () => T): T { const m = made.get(name); if (m === undefined) return make(); made.delete(name); return m as T; }
/** For things that can exist before their part does, such as a texture without its picture: `use` runs now or as soon as the part is there. */
export function whenMade<T>(name: PartName, make: () => T, use: (t: T) => void): void { if (!started || made.has(name)) use(part(name, make)); else void due.get(name)!.p.then(() => use(part(name, make))); }

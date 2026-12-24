// Reads the two city files.
//
// city.bin is one gzipped JSON. blocks.bin is a row of small gzipped JSON records, nearest to the first bus stop first, so that the streets
// around the start can be built while the rest is still on its way: 'SGC1', length of the index (u32), index [["i_j", bytes], ...], records.
const MAGIC = 0x31434753;
const gunzip = (b: Uint8Array<ArrayBuffer>) => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip')));
/* eslint-disable @typescript-eslint/no-explicit-any */
export const parseRecord = (b: Uint8Array<ArrayBuffer>): Promise<any> => gunzip(b).json();

/** Which of n workers has a chunk: neighbours go to different ones. */
export const owner = (key: string, n: number) => { const [i, j] = key.split('_').map(Number); return (i + 2 * j) % n; };

/** Hands out the records of a chunk file as they arrive, still packed. */
export async function readChunks(body: ReadableStream<Uint8Array<ArrayBuffer>>, onIndex: (keys: string[]) => void, onRecord: (key: string, b: Uint8Array<ArrayBuffer>) => void): Promise<void> {
  const rd = body.getReader(), parts: Uint8Array[] = []; let have = 0, at = 0;
  /** The next n bytes, in a buffer of their own. */
  const take = async (n: number) => {
    while (have < n) { const { done, value } = await rd.read(); if (done) throw new Error('city data is cut short'); parts.push(value); have += value.length; }
    const out = new Uint8Array(n); let o = 0; while (o < n) { const p = parts[0], k = Math.min(n - o, p.length - at); out.set(p.subarray(at, at + k), o); o += k; at += k; if (at === p.length) { parts.shift(); at = 0; } } have -= n; return out;
  };
  const [magic, len] = new Uint32Array((await take(8)).buffer); if (magic !== MAGIC) throw new Error('not a chunk file');
  const index = JSON.parse(new TextDecoder().decode(await take(len))) as [string, number][]; onIndex(index.map(([k]) => k)); for (const [k, n] of index) onRecord(k, await take(n));
}

export async function loadGz(url: string): Promise<any> {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); const buf = new Uint8Array(await r.arrayBuffer());
  if (new DataView(buf.buffer).getUint32(0, true) === MAGIC) { const all: Promise<any>[] = []; await readChunks(new Blob([buf]).stream(), () => {}, (_, b) => all.push(parseRecord(b))); return Promise.all(all); }
  // Some hosts unpack .gz-looking files on their own: look at the first bytes instead of trusting the name.
  return buf[0] === 0x1f && buf[1] === 0x8b ? parseRecord(buf) : JSON.parse(new TextDecoder().decode(buf));
}

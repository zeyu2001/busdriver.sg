// The workers that turn chunk records into streets and houses.
import ChunkWorker from './chunk.worker?worker';

export interface Chunks { workers: Worker[]; /** names of all chunks, known as soon as the first bytes are here */ keys: Promise<string[]> }
/** Starts the workers, and at `go` the download: 4 MB that would otherwise slow down the script and the roads. They answer requests once they know the roads (stream.ts sends them). */
export function startChunks(url: string, go: Promise<unknown>): Chunks {
  const n = Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) >> 2)), workers = Array.from({ length: n }, () => new ChunkWorker()), lines = workers.slice(1).map(() => new MessageChannel()), ports = lines.map((l) => l.port1);
  const keys = new Promise<string[]>((r) => workers[0].addEventListener('message', (e) => { if (e.data.type === 'ready') r(e.data.keys); else if (e.data.type === 'error') console.error('city data', e.data.message); }));
  void go.then(() => workers[0].postMessage({ type: 'open', url, n, ports }, ports)); lines.forEach((l, i) => workers[i + 1].postMessage({ type: 'open', port: l.port2 }, [l.port2])); return { workers, keys };
}

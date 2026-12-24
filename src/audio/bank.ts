// Holds the finished AudioBuffers and talks to the worker that makes them.
import type { Pcm } from './dsp.ts';
import { host, type InMsg, type OutMsg } from './host.ts';

export class Bank {
  bufs = new Map<string, AudioBuffer>(); loopAt = new Map<string, number>(); onChunk: ((m: Extract<OutMsg, { t: 'chunk' }>) => void) | null = null;
  ready: Promise<void>; private done!: () => void; private send!: (m: InMsg) => void; private stopped = false;
  constructor() { this.ready = new Promise((r) => (this.done = r)); }
  start() {
    const local = () => { const h = host((m) => this.take(m)); this.send = (m) => setTimeout(() => !this.stopped && h(m), 0); };
    try {
      const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); let alive = false;
      w.onmessage = (e: MessageEvent<OutMsg>) => { alive = true; this.take(e.data); }; w.onerror = () => { if (alive) return; w.terminate(); local(); this.send({ t: 'make' }); };
      this.send = (m) => w.postMessage(m);
    } catch { local(); }
    this.send({ t: 'make' });
  }
  ask(m: InMsg) { this.send(m); }
  put(key: string, p: Pcm) {
    const b = new AudioBuffer({ length: p.ch[0].length, numberOfChannels: p.ch.length, sampleRate: p.sr }); p.ch.forEach((c, i) => b.copyToChannel(c as Float32Array<ArrayBuffer>, i));
    this.bufs.set(key, b); if (p.loopStart !== undefined) this.loopAt.set(key, p.loopStart);
  }
  private take(m: OutMsg) { if (m.t === 'pcm') this.put(m.key, m.pcm); else if (m.t === 'done') this.done(); else this.onChunk?.(m); }
}

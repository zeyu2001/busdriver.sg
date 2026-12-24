// The kitchen: cooks one-shots, loops and radio music on request. Runs inside worker.ts, or on the main thread if workers are not available.
import { lerp, type Pcm } from './dsp.ts';
import { LOOPS, type LoopName } from './loops.ts';
import { Player } from './music/player.ts';
import { STYLES } from './music/stations.ts';
import { HORNS, SFX, def, type HornId, type SfxName } from './sfx.ts';

export type InMsg = { t: 'make' } | { t: 'tune'; gen: number; style: number; seed: number; sr: number; sec: number; first?: number } | { t: 'more'; gen: number };
export type OutMsg = { t: 'pcm'; key: string; pcm: Pcm } | { t: 'done' } | { t: 'chunk'; gen: number; title: string; L: Float32Array; R: Float32Array };

const sfxKeys = (Object.keys(SFX) as SfxName[]).flatMap((n) => { const v = def(n).v; return v ? Array.from({ length: v }, (_, i) => `${n}.${i}`) : [n]; });
const first = (k: string) => (k.startsWith('ui_') || k === 'starter' ? 0 : k.startsWith('loop/eng') || k === 'loop/tyres' ? 1 : /^(door|air|bell|tap|horn_standard|tick|tock|kerb|crash_small)/.test(k) ? 2 : k.startsWith('step') || k.startsWith('loop/') ? 3 : 4);
/** Everything there is to make, most urgent first. */
export const KEYS = [...sfxKeys, ...Object.keys(HORNS).map((h) => 'horn_' + h), ...Object.keys(LOOPS).map((l) => 'loop/' + l)].sort((a, b) => first(a) - first(b));
export function make(key: string): Pcm {
  if (key.startsWith('loop/')) return LOOPS[key.slice(5) as LoopName].f();
  if (key.startsWith('horn_')) return HORNS[key.slice(5) as HornId].f();
  const [n, v] = key.split('.'); return def(n as SfxName).f(+(v ?? 0));
}

/** Radio pieces overlap by this many samples and cross-fade, so rounding of start times can never click. */
export const LAP = 128;
export class Tuner {
  p: Player; tail = [new Float32Array(LAP), new Float32Array(LAP)]; n: number;
  constructor(style: number, sr: number, seed: number, sec: number, only?: number) { this.p = new Player(STYLES[style], sr, seed, sec, only); this.n = Math.round(sr / 100) * 200; }
  next() {
    const title = this.p.title, out = this.p.render(this.n).map((x, c) => { const y = new Float32Array(this.n + LAP); y.set(this.tail[c]); y.set(x, LAP); this.tail[c] = x.slice(this.n - LAP); for (let i = 0; i < LAP; i++) { const f = lerp(0, 1, (i + 0.5) / LAP); y[i] *= f; y[this.n + i] *= 1 - f; } return y; });
    return { title, L: out[0], R: out[1] };
  }
}

export function host(post: (m: OutMsg, transfer: Transferable[]) => void) {
  let tuner: Tuner | null = null, gen = -1, todo: string[] = [];
  const pump = () => { const k = todo.shift(); if (!k) { post({ t: 'done' }, []); return; } const pcm = make(k); post({ t: 'pcm', key: k, pcm }, pcm.ch.map((c) => c.buffer as ArrayBuffer)); setTimeout(pump, 0); };
  return (m: InMsg) => {
    if (m.t === 'make') { todo = KEYS.slice(); pump(); }
    else if (m.t === 'tune') { tuner = new Tuner(m.style, m.sr, m.seed, m.sec, m.first); gen = m.gen; }
    else if (tuner && m.gen === gen) { const c = tuner.next(); post({ t: 'chunk', gen, ...c }, [c.L.buffer as ArrayBuffer, c.R.buffer as ArrayBuffer]); }
  };
}

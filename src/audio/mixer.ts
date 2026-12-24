// The desk: busses, ducking, limiter, and the players for one-shots and loops. Works on a live or an offline context.
import type { Bank } from './bank.ts';
import { def, type SfxName } from './sfx.ts';

/** An AudioParam that is only touched when the value really moves, so a call every frame costs next to nothing. */
export class Knob {
  private p: AudioParam; private v: number; private eps: number;
  constructor(p: AudioParam, v: number, eps = 0.004) { this.p = p; this.v = v; this.eps = eps; p.value = v; }
  to(v: number, now: number, tau = 0.05) { const d = v - this.v; if (d < this.eps && d > -this.eps && !(v === 0 && this.v !== 0)) return; this.v = v; this.p.setTargetAtTime(v, now, tau); }
  get last() { return this.v; }
}

export interface Loop { src: AudioBufferSourceNode; g: GainNode; vol: Knob; rate: Knob }
const MAX_SHOTS = 14;
/** Rest level of the radio: about -24 LUFS, under the engine's shoulder and well under a voice. */
export const RADIO = 0.5;
export class Mixer {
  ctx: BaseAudioContext; bank: Bank; master: GainNode; voice: GainNode; sfx: GainNode; music: GainNode; world: GainNode; ui: GainNode; duckM: GainNode; duckW: GainNode; live = 0; private lastAt = new Map<string, number>(); private lastV = new Map<string, number>(); private duckTill = 0;
  constructor(ctx: BaseAudioContext, bank: Bank) {
    this.ctx = ctx; this.bank = bank; const g = (to: AudioNode, v = 1) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 9; lim.ratio.value = 14; lim.attack.value = 0.002; lim.release.value = 0.16; lim.connect(ctx.destination);
    this.master = g(lim, 0.695); this.voice = g(this.master); this.sfx = g(this.master); this.music = g(this.master); // the limiter adds make-up gain of its own; 0.695 takes it back
    this.duckM = g(this.music, RADIO); this.duckW = g(this.sfx); this.world = g(this.duckW); this.ui = g(this.sfx);
  }
  /** Radio well down, street a little down, for as long as somebody talks. */
  duck(sec: number, now: number) {
    const end = now + sec; if (end < this.duckTill) return; this.duckTill = end;
    for (const [n, lo, hi, up] of [[this.duckM, RADIO * 0.3, RADIO, 0.45], [this.duckW, 0.72, 1, 0.3]] as const) { n.gain.cancelScheduledValues(now); n.gain.setTargetAtTime(lo, now, 0.07); n.gain.setTargetAtTime(hi, end, up); }
  }
  /** One-shot. Variants are picked at random but never the same twice running. Returns false when dropped. */
  shot(name: SfxName, gain = 1, rate = 1, pan = 0, when = 0, to: AudioNode = this.world): boolean {
    const d = def(name), t = Math.max(when, this.ctx.currentTime), vol = d.g * gain; if (vol < 0.003 || (this.live >= MAX_SHOTS && vol < 0.5)) return false;
    const prev = this.lastAt.get(name); if (prev !== undefined && t - prev < (d.gap ?? 0.03) && t >= prev) return false;
    let key: string = name; if (d.v) { const l = this.lastV.get(name) ?? -1; let v = Math.floor(Math.random() * (l < 0 ? d.v : d.v - 1)); if (l >= 0 && v >= l) v++; this.lastV.set(name, v); key = `${name}.${v}`; }
    const buf = this.bank.bufs.get(key); if (!buf) return false; this.lastAt.set(name, t);
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); let end: AudioNode = g;
    if (pan) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); end = p; } end.connect(to);
    this.live++; s.onended = () => { this.live--; end.disconnect(); }; s.start(t); return true;
  }
  /** A running loop, silent until its vol knob is turned. Null while the buffer is still being made. */
  loop(key: string, to: AudioNode, when = 0, rate = 1, offset = 0): Loop | null {
    const buf = this.bank.bufs.get(key); if (!buf) return null; const src = this.ctx.createBufferSource(), g = this.ctx.createGain(); src.buffer = buf; src.loop = true; const at = this.bank.loopAt.get(key) ?? 0; if (at) { src.loopStart = at; src.loopEnd = buf.duration; }
    src.connect(g); g.connect(to); src.start(Math.max(when, this.ctx.currentTime), offset); return { src, g, vol: new Knob(g.gain, 0), rate: new Knob(src.playbackRate, rate, 0.003) };
  }
  end(l: Loop, now: number, rel = 0.1) { l.vol.to(0, now, rel / 3); l.src.stop(now + rel * 1.6); l.src.onended = () => l.g.disconnect(); }
}

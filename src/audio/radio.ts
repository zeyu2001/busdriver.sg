// The bus radio: keeps a few seconds of music queued ahead of the clock. The music itself is written and mixed in music/, in the worker.
import type { Bank } from './bank.ts';
import { LAP } from './host.ts';
import type { Mixer } from './mixer.ts';
import type { StationInfo } from './music/player.ts';
import { STATIONS } from './music/stations.ts';

export interface Radio { stations: StationInfo[]; index: number; on: boolean; next(): void; toggle(): void; nowPlaying: string; onChange(fn: () => void): void }
const AHEAD = 4; // seconds of music queued, in pieces of two; covers a long stall of the page

export class BusRadio implements Radio {
  stations = STATIONS; index = 0; on = false; nowPlaying = ''; private m: Mixer; private bank: Bank; private subs: (() => void)[] = []; private inBus = false; private held = false; private gen = 0; private out: GainNode | null = null; private at = 0; private asked = 0; private titles: { t: number; s: string }[] = []; private sr: number; private live: AudioBufferSourceNode[] = []; private unlocked = false; private heard = new Set<number>();
  constructor(m: Mixer, bank: Bank) {
    this.m = m; this.bank = bank; const r = m.ctx.sampleRate; // phones mix at 32 kHz, about FM quality, for a third less work
    this.sr = matchMedia('(pointer: coarse)').matches ? 32000 : r > 50000 ? r / 2 : r; bank.onChunk = (c) => this.take(c.gen, c.title, c.L, c.R); this.index = Math.floor(Math.random() * (STATIONS.length - 1));
  }
  next() { this.index = (this.index + 1) % this.stations.length; this.on = true; this.restart(); }
  toggle() { this.on = !this.on; this.restart(); }
  onChange(fn: () => void) { this.subs.push(fn); }
  /** In the bus or not. The radio lives on the dashboard: step out and it is gone. */
  setInBus(v: boolean) { if (v === this.inBus) return; this.inBus = v; this.restart(false); }
  setUnlocked() { if (!this.unlocked) { this.unlocked = true; this.restart(false); } }
  /** Hold while the game is paused. The song waits and goes on from the same bar. */
  hold(v: boolean) { if (v === this.held) return; this.held = v; if (v) this.cut(0.25); else { this.at = 0; this.asked = 0; this.pump(); } }
  private get playing() { return this.on && this.inBus && this.unlocked; }
  private cut(rel: number) { const now = this.m.ctx.currentTime, o = this.out; if (!o) return; o.gain.cancelScheduledValues(now); o.gain.setTargetAtTime(0, now, rel / 4); this.live.forEach((s) => s.stop(now + rel * 1.5)); this.live = []; this.titles = []; this.out = null; setTimeout(() => o.disconnect(), rel * 2000 + 200); }
  private restart(dial = true) {
    this.cut(0.12); this.gen++; this.at = 0; this.asked = 0; this.nowPlaying = '';
    if (this.playing) {
      if (dial) this.m.shot('tune', 1, 0.9 + 0.2 * Math.random(), 0, 0, this.m.duckM);
      // A station you tune into is already in the middle of something; the first time, give it a proper start.
      const sec = this.heard.has(this.index) ? 1 + Math.floor(Math.random() * 6) : 0; this.heard.add(this.index);
      this.bank.ask({ t: 'tune', gen: this.gen, style: this.index, seed: (Math.random() * 1e9) | 0, sr: this.sr, sec }); this.pump();
    }
    this.subs.forEach((f) => f());
  }
  /** Look-ahead: call often. Orders the next pieces and updates the title when a new song is really heard. */
  pump() {
    if (!this.playing || this.held) return; const now = this.m.ctx.currentTime; while (this.titles.length && this.titles[0].t <= now) { const s = this.titles.shift()!.s; if (s !== this.nowPlaying) { this.nowPlaying = s; this.subs.forEach((f) => f()); } }
    while (this.asked < 2 && (this.at ? this.at - now : 0) + this.asked * 2 < AHEAD) { this.asked++; this.bank.ask({ t: 'more', gen: this.gen }); }
  }
  private take(gen: number, title: string, L: Float32Array, R: Float32Array) {
    if (gen !== this.gen || !this.playing || this.held) return; this.asked = Math.max(0, this.asked - 1); const ctx = this.m.ctx, now = ctx.currentTime;
    if (!this.out) { this.out = ctx.createGain(); this.out.gain.value = 0; this.out.gain.setTargetAtTime(1, now, 0.12); this.out.connect(this.m.duckM); }
    if (!this.at || this.at < now) this.at = now + 0.06; // first piece, or the queue ran dry
    this.live = this.live.filter((s) => !(s as AudioBufferSourceNode & { over?: boolean }).over); const s = chunk(ctx, L, R, this.sr, this.at, this.out) as AudioBufferSourceNode & { over?: boolean }; s.onended = () => { s.over = true; s.disconnect(); }; this.live.push(s);
    this.titles.push({ t: this.at, s: title }); this.at += (L.length - LAP) / this.sr; this.pump();
  }
}
export function chunk(ctx: BaseAudioContext, L: Float32Array, R: Float32Array, sr: number, at: number, to: AudioNode) {
  const b = ctx.createBuffer(2, L.length, sr), s = ctx.createBufferSource(); b.copyToChannel(L as Float32Array<ArrayBuffer>, 0); b.copyToChannel(R as Float32Array<ArrayBuffer>, 1); s.buffer = b; s.connect(to); s.start(at); return s;
}

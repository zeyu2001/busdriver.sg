// Runs one station: picks a track, walks through its sections and asks the station to write each bar just before it is due.
import { rand, type Rnd } from '../dsp.ts';
import { SCALES, chordAt, inKey, low, prog, tune, vary, voicing, type Chord, type N, type Prog, type TuneOpt } from './compose.ts';
import { Desk, Dip, Samp, kit, type Chan, type Kit, type Voice } from './synth.ts';

export interface Track { title: string; key: number; bpm: number; a: string; b: string; c?: string; fl?: string }
export interface Sec { k: string; bars: number; e: number /* 0 bare .. 3 full */; p: string; tune?: string /* which tune */; up?: number /* semitones */ }
export interface StationInfo { id: string; name: string; freq: string; dj: string }
export interface Style extends StationInfo {
  tracks: Track[]; kit: string[]; desk: { t60: number; damp: number; gain: number; top?: number }; swing: (t: Track) => number; scale: (t: Track) => number[]; tonic: (t: Track) => number;
  setup(p: Player): void; form(t: Track, r: Rnd): Sec[]; tuneFor(id: string, t: Track): Pick<TuneOpt, 'cells' | 'ends' | 'lo' | 'hi' | 'arc'> & { leap?: number }; bar(p: Player, b: Bar): void;
}
export interface Bar { i: number; n: number; e: number; k: string; last: boolean; pass: number; lead: N[]; prog: Prog; scale: number[]; tonic: number; up: number; t0: number /* bar number inside the section, in beats */ }

const VEL: Record<string, number> = { X: 1, x: 0.8, o: 0.55, g: 0.28 };
export class Player {
  desk: Desk; kit: Kit; st: Style; r: Rnd; tr!: Track; ti: number; secs: Sec[] = []; si = 0; bi = 0; at = 0; next = 0; spb = 1; sw = 0.5; hold: Record<string, number[]> = {}; pass: Record<string, number> = {}; lead: N[] = []; title = ''; sr: number; order: number[];
  constructor(st: Style, sr: number, seed: number, startSec = 0, first?: number) {
    this.st = st; this.sr = sr; this.r = rand(seed); this.desk = new Desk(sr, { ...st.desk, echo: 0.4 }); this.kit = kit(sr, st.kit); st.setup(this);
    this.order = st.tracks.map((_, i) => i); for (let i = this.order.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [this.order[i], this.order[j]] = [this.order[j], this.order[i]]; }
    if (first !== undefined) this.order.unshift(...this.order.splice(this.order.indexOf(first), 1)); this.ti = -1; this.load(); this.si = Math.min(startSec, this.secs.length - 1); for (let i = 0; i < this.si; i++) this.pass[this.secs[i].k] = (this.pass[this.secs[i].k] ?? 0) + 1; this.enter();
  }
  load() {
    if (this.tr) this.next += this.spb * 2; // a breath between songs, while the last one rings out
    this.ti = (this.ti + 1) % this.order.length; const t = (this.tr = this.st.tracks[this.order[this.ti]]); this.title = t.title; this.spb = (60 / t.bpm) * this.sr; this.sw = this.st.swing(t); this.secs = this.st.form(t, this.r); this.si = 0; this.bi = 0; this.pass = {}; this.hold = {}; this.desk.setEcho((60 / t.bpm) * 0.75);
  }
  /** Start of a section: fetch its tune. The tune depends only on the track, so a chorus is the same chorus every time; later passes get small changes. */
  enter() {
    const s = this.secs[this.si], t = this.tr; this.lead = []; if (!s.tune) return; const no = this.order[this.ti], solo = s.tune === 'solo';
    const r = solo ? this.r : rand(no * 131 + s.tune.charCodeAt(0) * 17 + this.st.id.length * 7), o = this.st.tuneFor(s.tune, t);
    this.lead = tune({ ...o, bars: s.bars, prog: prog(s.p, t.key), scale: this.st.scale(t), tonic: this.st.tonic(t), r }); const again = this.pass[s.k] ?? 0; if (again && !solo) this.lead = vary(this.lead, this.r, this.st.scale(t), 0.5);
    if (s.up) this.lead.forEach((n) => (n.m += s.up!));
  }
  /** Samples from now to `beat` of this bar, with swing on the sixteenths and a hair of human looseness. */
  time(beat: number, loose = 0) { const x = beat * 4, i = Math.floor(x / 2 + 1e-6) * 2, f = (x - i) / 2, w = f < 0.5 ? f * 2 * this.sw : this.sw + (f - 0.5) * 2 * (1 - this.sw); return Math.max(0, Math.round(((i + 2 * w) / 4) * this.spb + this.next - this.at + (loose ? (this.r() - 0.4) * loose * this.sr : 0))); }
  secsOf(beats: number) { return (beats * this.spb) / this.sr; }
  add(ch: string, v: Voice) { this.desk.ch[ch].add(v); }
  /** Drum pattern of sixteenths; longer than 16 = more than one bar. */
  drum(ch: string, name: string, pat: string, bar: number, g = 1, rate = 1, loose = 0.004, dip = 0) {
    const o = (bar * 16) % pat.length; for (let i = 0; i < 16; i++) { const v = VEL[pat[o + i]]; if (!v) continue; const w = this.time(i / 4, loose); this.add(ch, new Samp(w, this.kit[name], v * g * (0.92 + 0.16 * this.r()), rate * (0.99 + 0.02 * this.r()))); if (dip) this.desk.side.add(new Dip(this.sr, w, dip * v)); }
  }
  /** Bass line from letters: r root, o octave, f fifth, t third, a a step into the next chord, - hold, . rest. */
  bass(b: Bar, pat: string, lo: number, play: (w: number, midi: number, len: number, v: number, c: string) => void) {
    for (let i = 0; i < 16; i++) {
      const ch = pat[i]; if (ch === '.' || ch === '-') continue; let k = i + 1; while (pat[k] === '-') k++; const c = this.chord(b, i / 4), root = low((c.bass + b.up) % 12, lo); let m = root;
      if (ch === 'o') m = root + 12; else if (ch === 'f') m = root + (c.pcs.includes((c.bass + 7) % 12) ? 7 : 12); else if (ch === 't') m = low((c.pcs[1] + b.up) % 12, root); else if (ch === 'a') { const n = low((this.after(b).bass + b.up) % 12, lo), s = b.scale.map((x) => (x + b.up) % 12); m = n === root ? root + 7 : n > root ? n - 1 : n + 1; if (!s.includes(m % 12) && this.r() < 0.5) m += n > root ? -1 : 1; }
      play(this.time(i / 4, 0.003), m, this.secsOf((k - i) / 4) * 0.94, i % 4 === 0 ? 1 : 0.8, ch);
    }
  }
  chord(b: Bar, beat: number) { return chordAt(b.prog, b.i * 4 + beat); }
  after(b: Bar): Chord { if (!b.last) return chordAt(b.prog, (b.i + 1) * 4); const n = this.secs[this.si + 1]; return n ? prog(n.p, this.tr.key)[0][0] : chordAt(b.prog, 0); }
  /** Voicing for a part, close to what that part last held. */
  hand(id: string, b: Bar, beat: number, n: number, lo: number, hi: number, rootless = true) { const c = this.chord(b, beat), key = c.name + c.root + n; if (this.hold[id + '#']?.[0] !== hash(key)) { this.hold[id] = voicing(c, this.hold[id] ?? [], n, lo, hi, rootless); this.hold[id + '#'] = [hash(key)]; } return b.up ? this.hold[id].map((m) => m + b.up) : this.hold[id]; }
  writeBar() {
    const s = this.secs[this.si], t = this.tr, i = this.bi, beat = i * 4;
    this.st.bar(this, { i, n: s.bars, e: s.e, k: s.k, last: i === s.bars - 1, pass: this.pass[s.k] ?? 0, prog: prog(s.p, t.key), scale: this.st.scale(t), tonic: this.st.tonic(t), up: s.up ?? 0, t0: beat, lead: this.lead.filter((n) => n.t >= beat && n.t < beat + 4).map((n) => ({ ...n, t: n.t - beat })) });
    this.next += this.spb * 4; if (++this.bi < s.bars) return; this.bi = 0; this.pass[s.k] = (this.pass[s.k] ?? 0) + 1; if (++this.si >= this.secs.length) this.load(); this.enter();
  }
  render(n: number): [Float32Array, Float32Array] {
    const L = new Float32Array(n), R = new Float32Array(n);
    for (let o = 0; o < n; ) { while (this.next - this.at < 1) this.writeBar(); const m = Math.min(n - o, Math.max(1, Math.floor(this.next - this.at))); this.desk.render(L, R, o, m); o += m; this.at += m; }
    return [L, R];
  }
}
const hash = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; };
export const keyOf = (scale: keyof typeof SCALES, tonic: number) => inKey(SCALES[scale], tonic);
export type { Chan };

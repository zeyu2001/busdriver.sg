// The radio's band: instruments, drum kits and a small mixing desk, all plain maths. Rendered in the worker, a second at a time.
import { Svf, Tape, Verb, clamp, finish, hz, rand, sin1, type Rnd } from '../dsp.ts';

/** One sounding note. wait = samples until it starts, so a whole bar can be written down at once. run() adds to b and returns false when done. */
export interface Voice { wait: number; run(b: Float32Array, i: number, n: number): boolean }

export class Samp implements Voice {
  wait: number; d: Float32Array; g: number; rate: number; p = 0;
  constructor(wait: number, d: Float32Array, g: number, rate = 1) { this.wait = wait; this.d = d; this.g = g; this.rate = rate; }
  run(b: Float32Array, i: number, n: number) {
    const { d, g, rate } = this, end = d.length - 1; let p = this.p;
    for (; i < n; i++) { const k = p | 0; if (k >= end) return false; b[i] += (d[k] + (d[k + 1] - d[k]) * (p - k)) * g; p += rate; }
    this.p = p; return true;
  }
}

export interface PluckOpt { bright?: number; t60?: number; pick?: number; len?: number; from?: number; slide?: number; vib?: number; vibHz?: number; vibAt?: number; buzz?: number }
/** Plucked string (a noise-filled delay line that dulls as it goes round). `from` semitones slides into the note, `vib` shakes it: the veena's gamaka. */
export class Pluck implements Voice {
  wait: number; b = new Float32Array(2048); w = 0; t = 0; st = 0; f: number; fb: number; damp: number; d = 0; o: PluckOpt; sr: number; g: number; last = 0;
  constructor(sr: number, wait: number, midi: number, vel: number, r: Rnd, o: PluckOpt = {}) {
    this.wait = wait; this.sr = sr; this.f = hz(midi); this.o = o; this.g = vel;
    const bright = clamp((o.bright ?? 0.5) * (0.6 + 0.5 * vel), 0.05, 0.98), P = Math.round(sr / this.f), pk = Math.max(1, Math.round(P * (o.pick ?? 0.18))), x = new Float32Array(P);
    let s = 0; for (let i = 0; i < P * 2; i++) { s += (r() * 2 - 1 - s) * bright; if (i >= P) x[i - P] = s; }
    let m = 0; for (let i = 0; i < P; i++) { const v = x[i] - x[(i + P - pk) % P]; this.b[i] = v; m += v * v; }
    const k = 0.5 / (Math.sqrt(m / P) || 1); let dc = 0; for (let i = 0; i < P; i++) dc += this.b[i]; dc /= P; for (let i = 0; i < P; i++) this.b[i] = (this.b[i] - dc) * k;
    this.w = P; this.damp = clamp(0.62 - bright * 0.6, 0.02, 0.6); this.fb = Math.pow(10, -3 / (this.f * (o.t60 ?? 2.5)));
  }
  run(out: Float32Array, i: number, n: number) {
    const { b, o, sr, damp, g } = this, lag = damp / (1 - damp), len = (o.len ?? 9) * sr;
    for (; i < n; i++, this.t++) {
      if ((this.t & 31) === 0) {
        const s = this.t / sr; let semi = 0; if (o.from) semi += o.from * Math.exp(-s / (o.slide ?? 0.05)); if (o.vib) semi += o.vib * clamp((s - (o.vibAt ?? 0.15)) * 5, 0, 1) * sin1(s * (o.vibHz ?? 5));
        this.d = sr / (this.f * Math.pow(2, semi / 12)) - lag; if (this.t > len) this.fb *= 0.9; if (this.t > 2000 && this.last < 2e-4) return false; this.last *= 0.9;
      }
      let p = this.w - this.d; if (p < 0) p += 2048; const k = p | 0, x = b[k] + (b[(k + 1) & 2047] - b[k]) * (p - k);
      this.st += (x - this.st) * (1 - damp); let y = this.st * this.fb; if (o.buzz && y > o.buzz) y = o.buzz + (y - o.buzz) * 0.3; // string slapping a flat bridge
      b[this.w] = y; this.w = (this.w + 1) & 2047; const v = y * g; out[i] += v * Math.min(1, this.t / 24); const a = v < 0 ? -v : v; if (a > this.last) this.last = a;
    }
    return true;
  }
}

/** Two-operator FM: electric piano, bells, marimba, by ratio and index. */
export class Fm implements Voice {
  wait: number; p = 0; t = 0; inc: number; g: number; o: Required<FmOpt>; sr: number; e = 1; ie: number; te: number; rel = 1;
  constructor(sr: number, wait: number, midi: number, vel: number, len: number, o: FmOpt) {
    this.wait = wait; this.sr = sr; this.inc = hz(midi) / sr; this.g = vel; const dark = Math.pow(2, (60 - midi) / 26);
    this.o = { ratio: 1, index: 1, idec: 0.5, tine: 0, tratio: 14, dec: 1.4, rel: 0.12, ...o, len: Math.round(len * sr) } as Required<FmOpt>; this.o.dec *= dark; this.ie = this.o.index * (0.35 + 0.75 * vel); this.te = this.o.tine * vel;
  }
  run(b: Float32Array, i: number, n: number) {
    const o = this.o, sr = this.sr, de = Math.exp(-1 / (o.dec * sr)), di = Math.exp(-1 / (o.idec * sr)), dt = Math.exp(-1 / (0.035 * sr)), dr = Math.exp(-1 / (o.rel * sr)), floor = o.index * 0.12;
    for (; i < n; i++, this.t++) {
      this.p += this.inc; const p = this.p; if (this.t > (o.len as number)) this.rel *= dr;
      const m = (this.ie + floor) * sin1(p * o.ratio) + (this.te > 1e-3 ? this.te * sin1(p * o.tratio) : 0), e = this.e * this.rel;
      b[i] += sin1(p + 4 + m * 0.159) * e * this.g * Math.min(1, this.t / 60); this.e *= de; this.ie *= di; this.te *= dt; if (e < 2e-4) return false;
    }
    return true;
  }
}
export interface FmOpt { ratio?: number; index?: number; idec?: number; tine?: number; tratio?: number; dec?: number; rel?: number; len?: number }

const blep = (p: number, d: number) => { if (p < d) { p /= d; return p + p - p * p - 1; } if (p > 1 - d) { p = (p - 1) / d; return p * p + p + p + 1; } return 0; };
export interface SawOpt { det?: number[]; cut: (t: number, vel: number) => number; q?: number; a?: number; d?: number; s?: number; r?: number; sub?: number; sq?: number; bend?: number }
/** Detuned saws (or squares) through a moving low-pass: pads, brass, strings, synth bass. */
export class Saws implements Voice {
  wait: number; ph: number[]; inc: number[]; f = new Svf(); t = 0; g: number; o: SawOpt; sr: number; len: number; env = 0; sp = 0; si: number; vel: number; cur = 1;
  constructor(sr: number, wait: number, midi: number, vel: number, len: number, r: Rnd, o: SawOpt) {
    this.wait = wait; this.sr = sr; this.o = o; this.len = Math.round(len * sr); this.vel = vel; const det = o.det ?? [0]; this.g = vel / Math.sqrt(det.length);
    this.ph = det.map(() => r()); this.inc = det.map((c) => (hz(midi) * Math.pow(2, c / 1200)) / sr); this.si = hz(midi) / sr;
  }
  run(b: Float32Array, i: number, n: number) {
    const { o, sr, ph, inc, f, g } = this, m = ph.length, a = (o.a ?? 0.01) * sr, d = Math.exp(-1 / ((o.d ?? 0.3) * sr)), s = o.s ?? 0.7, r = Math.exp(-1 / ((o.r ?? 0.1) * 0.4 * sr)), sq = o.sq ?? 0, sub = o.sub ?? 0;
    for (; i < n; i++, this.t++) {
      if ((this.t & 31) === 0) { f.set(sr, o.cut(this.t / sr, this.vel), o.q ?? 0.8); this.cur = o.bend ? Math.pow(2, (o.bend * Math.exp((-this.t / sr) * 28)) / 12) : 1; }
      if (this.t > this.len) { this.env *= r; if (this.env < 3e-4) return false; } else if (this.t < a) this.env = this.t / a; else this.env = s + (this.env - s) * d;
      let x = 0; for (let k = 0; k < m; k++) { const dp = inc[k] * this.cur; let p = (ph[k] += dp); if (p >= 1) p = ph[k] -= 1; x += 2 * p - 1 - blep(p, dp); if (sq) { let q = p + 0.5; if (q >= 1) q -= 1; x -= sq * (2 * q - 1 - blep(q, dp)); } }
      if (sub) { this.sp += this.si * this.cur; if (this.sp >= 1) this.sp -= 1; x += sub * 2 * sin1(this.sp); }
      f.tick(x); b[i] += f.lp * this.env * g * 0.5;
    }
    return true;
  }
}

export interface SoloOpt { wave: 'bow' | 'pipe' | 'synth' | 'horn'; glide: number; vib: number; vibHz: number; vibAt: number; att: number; rel: number; breath: number }
interface SoloNote { on: number; off: number; inc: number; v: number; from: number }
/** A player with one line: notes slide into each other, long notes gain vibrato. Bow = erhu-like, pipe = bamboo flute. */
export class Solo implements Voice {
  wait = 0; notes: SoloNote[] = []; t = 0; p = 0; cur = 0; amp = 0; tgt = 0; inc = 0; since = 0; o: SoloOpt; sr: number; r: Rnd; f1: Svf; f2: Svf; f3: Svf; lp: Svf; bn: Svf; vp = 0; hold = 0; slope = 0;
  constructor(sr: number, r: Rnd, o: SoloOpt) {
    this.sr = sr; this.r = r; this.o = o; const F = o.wave === 'bow' ? [[520, 2.2], [1180, 3], [2550, 3.2], 4200] : o.wave === 'horn' ? [[480, 1.4], [1050, 1.6], [2100, 2], 3600] : [[700, 1], [1500, 1], [2600, 1], 5200];
    const [a, b, c, l] = F as [number[], number[], number[], number]; this.f1 = new Svf(sr, a[0], a[1]); this.f2 = new Svf(sr, b[0], b[1]); this.f3 = new Svf(sr, c[0], c[1]); this.lp = new Svf(sr, l, 0.6); this.bn = new Svf(sr, 2000, 1.2);
  }
  /** at/len in samples from now; from = semitones to slide in from. */
  play(at: number, len: number, midi: number, v: number, from = 0) { this.notes.push({ on: this.t + at, off: this.t + at + len, inc: hz(midi) / this.sr, v, from }); }
  run(b: Float32Array, i: number, n: number) {
    const { o, sr, r } = this, ka = 1 - Math.exp(-1 / (o.att * sr)), kr = 1 - Math.exp(-1 / (o.rel * sr)); let kg = 1 - Math.exp(-1 / (o.glide * sr));
    for (; i < n; i++, this.t++) {
      while (this.notes.length && this.notes[0].on <= this.t) { const q = this.notes.shift()!; const rested = this.amp < 0.03; this.inc = q.inc; if (rested || !this.cur) this.cur = q.inc * Math.pow(2, q.from / 12); else if (q.from) this.cur = this.inc * Math.pow(2, q.from / 12); this.tgt = q.v; this.hold = q.off; this.since = 0; }
      if (this.t > this.hold) this.tgt = 0;
      this.amp += (this.tgt - this.amp) * (this.tgt > this.amp ? ka : kr); if (this.amp < 1e-4 && !this.tgt) { this.amp = 0; continue; }
      this.cur += (this.inc - this.cur) * kg; this.since++; const s = this.since / sr; this.vp += o.vibHz / sr;
      const vb = sin1(this.vp) * clamp((s - o.vibAt) * 4, 0, 1), dp = this.cur * (1 + o.vib * vb); this.p += dp; if (this.p >= 1) this.p -= 1; const p = this.p; let x: number;
      if (o.wave === 'pipe') { this.bn.tick(r() * 2 - 1); const chiff = 1 + 3 * Math.exp(-s * 45); x = sin1(p) + 0.24 * sin1(p * 2) + 0.1 * sin1(p * 3) + this.bn.bp * o.breath * chiff; x *= 0.62 * (1 + 0.12 * vb); }
      else {
        const saw = 2 * p - 1 - blep(p, dp); let y = saw;
        if (o.wave === 'synth') { let q = p + 0.5; if (q >= 1) q -= 1; y = saw * 0.7 - 0.55 * (2 * q - 1 - blep(q, dp)); }
        if (o.breath) y += (r() * 2 - 1) * o.breath * (0.4 + 0.6 * Math.abs(saw));
        this.f1.tick(y); this.f2.tick(y); this.f3.tick(y); x = y * 0.16 + this.f1.bp * 0.75 + this.f2.bp * 0.6 + this.f3.bp * (0.2 + 0.35 * this.amp); this.lp.tick(x); x = this.lp.lp * (1 + 0.1 * vb);
      }
      b[i] += x * this.amp;
    }
    return true;
  }
}

/** Ducking envelope drawn on the side-chain strip at each kick. */
export class Dip implements Voice { wait: number; e: number; k: number; t = 0; constructor(sr: number, wait: number, g: number, tail = 0.12) { this.wait = wait; this.e = g; this.k = Math.exp(-1 / (tail * sr)); } run(b: Float32Array, i: number, n: number) { for (; i < n; i++) { b[i] += this.e * Math.min(1, this.t++ / 90); this.e *= this.k; } return this.e > 1e-3; } }

const B = 128;
export interface ChanOpt { g: number; pan?: number; rev?: number; dly?: number; duck?: number; hp?: number; lp?: number; form?: number[][]; trem?: number; tremHz?: number; chorus?: number; drive?: number }
/** One strip on the desk. */
export class Chan {
  b = new Float32Array(B); v: Voice[] = []; o: ChanOpt; hp?: Svf; lp?: Svf; form?: [Svf, number][]; ch?: Float32Array; cw = 0; cp = 0; r = new Float32Array(B); stereo: boolean; mute = false; idle = 0;
  constructor(sr: number, o: ChanOpt) { this.o = o; if (o.hp) this.hp = new Svf(sr, o.hp, 0.7); if (o.lp) this.lp = new Svf(sr, o.lp, 0.7); if (o.form) this.form = o.form.map(([f, q, g]) => [new Svf(sr, f, q), g]); if (o.chorus) this.ch = new Float32Array(4096); this.stereo = !!(o.chorus || o.trem); }
  add(v: Voice) { this.v.push(v); }
  /** Fill b (and r when stereo) with n samples. */
  run(n: number, t: number, sr: number) {
    const { b, r, o, v } = this; b.fill(0, 0, n);
    for (let k = 0; k < v.length; k++) { const q = v[k]; if (q.wait >= n) { q.wait -= n; continue; } const i = q.wait > 0 ? q.wait | 0 : 0; q.wait = 0; if (!q.run(b, i, n)) { v[k] = v[v.length - 1]; v.pop(); k--; } }
    if (o.drive) for (let i = 0; i < n; i++) b[i] = Math.tanh(b[i] * o.drive) / o.drive;
    if (this.form) for (let i = 0; i < n; i++) { const x = b[i]; let y = 0; for (const [f, g] of this.form) { f.tick(x); y += f.bp * g; } b[i] = y; }
    if (this.hp) for (let i = 0; i < n; i++) { this.hp.tick(b[i]); b[i] = this.hp.hp; } if (this.lp) for (let i = 0; i < n; i++) { this.lp.tick(b[i]); b[i] = this.lp.lp; }
    if (!this.stereo) return;
    if (this.ch) { const c = this.ch, k = o.chorus!; for (let i = 0; i < n; i++) { this.cp += 0.55 / sr; c[this.cw] = b[i]; const q = (ph: number) => { let p = this.cw - sr * (0.011 + 0.0035 * sin1(this.cp + ph)); if (p < 0) p += 4096; const j = p | 0; return c[j] + (c[(j + 1) & 4095] - c[j]) * (p - j); }; const x = b[i]; b[i] = x * (1 - k * 0.4) + q(0) * k; r[i] = x * (1 - k * 0.4) + q(0.45) * k; this.cw = (this.cw + 1) & 4095; } }
    else r.set(b.subarray(0, n));
    if (o.trem) for (let i = 0; i < n; i++) { const m = o.trem * sin1(((t + i) / sr) * (o.tremHz ?? 4.6)); b[i] *= 1 + m; r[i] *= 1 - m; }
  }
}

export class Desk {
  sr: number; t = 0; ch: Record<string, Chan> = {}; list: Chan[] = []; side: Chan; verb: Verb; el: Float32Array; er: Float32Array; ew = 0; ed: number; elp = 0; erp = 0; lvl = 0; cg = 1; gain: number; bl = new Float32Array(B); br = new Float32Array(B); vl = new Float32Array(B); vr = new Float32Array(B); es = new Float32Array(B); hl: Svf; hr: Svf; tl: Svf; tr: Svf;
  constructor(sr: number, o: { t60: number; damp: number; echo: number /* seconds */; gain: number; top?: number }) {
    this.sr = sr; this.side = new Chan(sr, { g: 1 }); this.verb = new Verb(sr, o.t60, o.damp, 1.15); this.ed = Math.round(o.echo * sr); this.el = new Float32Array(this.ed); this.er = new Float32Array(this.ed); this.gain = o.gain;
    this.hl = new Svf(sr, 34); this.hr = new Svf(sr, 34); this.tl = new Svf(sr, o.top ?? 14000); this.tr = new Svf(sr, o.top ?? 14000);
  }
  strip(name: string, o: ChanOpt) { const c = new Chan(this.sr, o); this.ch[name] = c; this.list.push(c); return c; }
  setEcho(sec: number) { this.ed = Math.round(sec * this.sr); this.el = new Float32Array(this.ed); this.er = new Float32Array(this.ed); this.ew = 0; }
  /** Strip by strip rather than sample by sample: the busses are plain arrays, which keeps the phone's processor happy. */
  render(L: Float32Array, R: Float32Array, at: number, count: number) {
    const { sr, list, side, verb, bl, br, vl, vr, es } = this;
    for (let done = 0; done < count; ) {
      const n = Math.min(B, count - done), o = at + done; side.run(n, this.t, sr); bl.fill(0); br.fill(0); vl.fill(0); vr.fill(0); es.fill(0); const sb = side.b, dip = side.v.length > 0;
      for (const c of list) {
        if (!c.v.length && c.idle > sr * 0.2) continue; c.idle = c.v.length ? 0 : c.idle + n; c.run(n, this.t, sr); if (c.mute) continue;
        const q = c.o, x = c.b, y = c.stereo ? c.r : c.b, pan = q.pan ?? 0, gl = q.g * (1 - Math.max(0, pan)), gr = q.g * (1 + Math.min(0, pan)), rev = q.rev ?? 0, dly = (q.dly ?? 0) * 0.5, duck = q.duck ?? 0;
        if (dip && duck) for (let i = 0; i < n; i++) { const s = 1 - duck * (sb[i] > 1 ? 1 : sb[i]); x[i] *= s; if (y !== x) y[i] *= s; }
        for (let i = 0; i < n; i++) { bl[i] += x[i] * gl; br[i] += y[i] * gr; }
        if (rev) { const a = gl * rev, b = gr * rev; for (let i = 0; i < n; i++) { vl[i] += x[i] * a; vr[i] += y[i] * b; } }
        if (dly) { const a = q.g * dly; for (let i = 0; i < n; i++) es[i] += (x[i] + y[i]) * a; }
      }
      for (let i = 0; i < n; i++) {
        // Ping-pong echo, duller each time round.
        const w = this.ew, dl = this.el[w], dr = this.er[w]; this.elp += (dr - this.elp) * 0.42; this.erp += (dl - this.erp) * 0.42; this.el[w] = es[i] + this.elp * 0.42; this.er[w] = this.erp * 0.85; this.ew = w + 1 === this.ed ? 0 : w + 1;
        verb.tick(vl[i] + dl * 0.2, vr[i] + dr * 0.2);
        this.hl.tick(bl[i] + verb.l + dl); this.hr.tick(br[i] + verb.r + dr); this.tl.tick(this.hl.hp); this.tr.tick(this.hr.hp); let l = this.tl.lp * this.gain, r = this.tr.lp * this.gain;
        // Gentle bus compression, then a soft ceiling.
        const al = l < 0 ? -l : l, ar = r < 0 ? -r : r, pk = al > ar ? al : ar; this.lvl += (pk - this.lvl) * (pk > this.lvl ? 0.004 : 0.00009); if ((i & 15) === 0) this.cg = this.lvl > 0.3 ? Math.pow(0.3 / this.lvl, 0.45) : 1; const c = this.cg; l *= c; r *= c;
        L[o + i] = l > 0.6 || l < -0.6 ? soft(l) : l; R[o + i] = r > 0.6 || r < -0.6 ? soft(r) : r;
      }
      this.t += n; done += n;
    }
  }
}
const soft = (x: number) => Math.sign(x) * (0.6 + 0.35 * Math.tanh((Math.abs(x) - 0.6) / 0.35));

// ---------------------------------------------------------------- drums, struck once and kept
type Hit = (t: Tape, r: Rnd) => void;
const metal = (r: Rnd, n: number, lo: number, span: number, len: number, g: number) => Array.from({ length: n }, () => [lo * Math.pow(span, r()), g * (0.5 + 0.5 * r()), len * (0.4 + 0.6 * r())]);
const dayan = (f: number, l: number) => [[f, 0.55, 0.55 * l], [f * 2.002, 0.75, 0.5 * l], [f * 3.01, 0.6, 0.38 * l], [f * 4.03, 0.3, 0.22 * l], [f * 5.1, 0.16, 0.12 * l]];
const D: Record<string, [number, Hit]> = {
  kick_soft: [0.4, (t, r) => t.tone(0, 0.38, (s) => 47 + 78 * Math.exp(-s * 34), 1, { h: [1, 0.12], dec: 0.12, att: 0.003 }).burst(0, 0.02, r, 'lp', 1300, 0.7, 0.25, 0.0008, 0.004)],
  kick: [0.36, (t, r) => t.tone(0, 0.34, (s) => 50 + 115 * Math.exp(-s * 42), 1, { h: [1, 0.15], dec: 0.1, att: 0.002 }).burst(0, 0.02, r, 'bp', 2800, 0.8, 0.45, 0.0005, 0.003)],
  snare_soft: [0.3, (t, r) => t.tone(0, 0.12, (s) => 176 + 40 * Math.exp(-s * 50), 0.55, { h: [1, 0.3], dec: 0.035 }).burst(0, 0.28, r, 'bp', 2100, 0.5, 0.95, 0.0015, 0.055).filt('lp', 5200, 0.6)],
  snare: [0.32, (t, r) => t.tone(0, 0.13, (s) => 196 + 60 * Math.exp(-s * 60), 0.65, { h: [1, 0.45], dec: 0.035 }).burst(0, 0.3, r, 'hp', 1500, 0.6, 0.75, 0.001, 0.06)],
  rim: [0.09, (t) => t.modes(0, [[1720, 0.9, 0.035], [2630, 0.5, 0.025], [540, 0.4, 0.04]])],
  hat: [0.07, (t, r) => t.burst(0, 0.065, r, 'hp', 7200, 0.8, 0.9, 0.0006, 0.013).modes(0, metal(r, 6, 6200, 1.9, 0.04, 0.09))],
  hat_soft: [0.07, (t, r) => t.burst(0, 0.065, r, 'bp', 6800, 0.9, 1, 0.002, 0.014)],
  hat_open: [0.34, (t, r) => t.burst(0, 0.33, r, 'hp', 6800, 0.8, 0.8, 0.001, 0.09).modes(0, metal(r, 9, 5600, 2, 0.3, 0.05))],
  shaker: [0.1, (t, r) => t.burst(0, 0.095, r, 'bp', 6200, 1.1, 1, 0.028, 0.024)],
  tamb: [0.17, (t, r) => t.burst(0, 0.05, r, 'hp', 6500, 0.8, 0.5, 0.001, 0.012).modes(0, metal(r, 12, 5400, 2.2, 0.16, 0.09))],
  clap: [0.26, (t, r) => { for (const s of [0, 0.011, 0.021]) t.burst(s, 0.02, r, 'bp', 1500, 0.9, 0.8, 0.0005, 0.005); t.burst(0.03, 0.22, r, 'bp', 1400, 0.7, 0.8, 0.001, 0.05); }],
  crash: [1.9, (t, r) => t.burst(0, 1.8, r, 'hp', 4200, 0.6, 0.6, 0.002, 0.42).modes(0, metal(r, 30, 2200, 5, 1.6, 0.04))],
  ride: [0.6, (t, r) => t.modes(0, metal(r, 14, 3400, 2.6, 0.55, 0.06)).burst(0, 0.05, r, 'hp', 6500, 0.8, 0.25, 0.0006, 0.01)],
  tom: [0.42, (t, r) => t.tone(0, 0.4, (s) => 108 + 60 * Math.exp(-s * 22), 1, { h: [1, 0.25], dec: 0.11 }).burst(0, 0.03, r, 'bp', 1800, 0.8, 0.3, 0.0008, 0.006)],
  timp: [1.3, (t, r) => t.modes(0, [[98, 1, 1.2], [147, 0.6, 0.9], [196, 0.4, 0.6], [245, 0.2, 0.4]]).burst(0, 0.05, r, 'lp', 700, 0.7, 0.5, 0.001, 0.012)],
  // tabla: right-hand drum rings on a harmonic series, tuned to C; the left one swoops
  na: [0.5, (t, r) => t.modes(0, dayan(261.6, 0.8)).burst(0, 0.012, r, 'bp', 3400, 0.8, 0.8, 0.0004, 0.003)],
  tin: [0.6, (t, r) => t.modes(0, [[261.6, 0.9, 0.62], [523, 0.5, 0.4], [786, 0.2, 0.2]]).burst(0, 0.012, r, 'bp', 2000, 0.8, 0.35, 0.0006, 0.003)],
  te: [0.09, (t, r) => t.burst(0, 0.07, r, 'bp', 1500, 0.9, 1, 0.0005, 0.009).modes(0, [[610, 0.4, 0.035], [1240, 0.3, 0.025]])],
  ke: [0.12, (t, r) => t.burst(0, 0.08, r, 'lp', 900, 0.8, 1, 0.0006, 0.013).modes(0, [[168, 0.5, 0.05]])],
  ge: [0.6, (t, r) => t.tone(0, 0.58, (s) => 74 + 46 * (1 - Math.exp(-s * 13)) - 20 * Math.min(1, s * 2.2), 1, { h: [1, 0.22, 0.06], dec: 0.17, att: 0.003 }).burst(0, 0.03, r, 'lp', 700, 0.8, 0.5, 0.0008, 0.006)],
  // kendang, the dangdut drum: 'dut' bends up like a drip, 'tak' cracks
  dut: [0.42, (t, r) => t.tone(0, 0.4, (s) => 66 + 92 * Math.min(1, s * 6.5) ** 1.5, 1, { h: [1, 0.3, 0.08], dec: 0.13, att: 0.003 }).burst(0, 0.03, r, 'lp', 900, 0.8, 0.4, 0.0006, 0.007)],
  dang: [0.34, (t, r) => t.tone(0, 0.32, (s) => 196 + 28 * Math.min(1, s * 9), 0.9, { h: [1, 0.35, 0.15], dec: 0.085, att: 0.002 }).burst(0, 0.02, r, 'bp', 1700, 0.8, 0.5, 0.0005, 0.004)],
  tak: [0.13, (t, r) => t.modes(0, [[830, 0.8, 0.05], [1460, 0.6, 0.04], [2380, 0.4, 0.03]]).burst(0, 0.05, r, 'bp', 2600, 0.8, 1, 0.0004, 0.007)],
};
export type Kit = Record<string, Float32Array>;
export const kit = (sr: number, names: string[]): Kit => Object.fromEntries(names.map((n, i) => { const [d, f] = D[n], t = new Tape(d, false, sr); f(t, rand(300 + i)); return [n, finish([t], 0.9).ch[0]]; }));

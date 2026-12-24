// Plain-maths sound making. Runs in a worker, on the main thread and in Node; knows nothing of WebAudio.
export type Rnd = () => number;
export interface Pcm { sr: number; ch: Float32Array[]; loopStart?: number } // loopStart in seconds; the loop then runs to the end
export const TAU = Math.PI * 2;
/** 32 kHz keeps everything up to 16 kHz and saves a quarter of the memory. */
export const SR = 32000;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Seeded random 0..1. Not taken from core/shared.ts because that file pulls three.js into the worker. */
export function rand(seed: number): Rnd {
  let a = (seed | 0) ^ 0x51ed270b;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const SN = 4096;
const SINE = Float32Array.from({ length: SN + 1 }, (_, i) => Math.sin((i / SN) * TAU));
/** Table sine; p in turns (cycles), p >= 0. */
export const sin1 = (p: number) => { const x = (p - (p | 0)) * SN, i = x | 0; return SINE[i] + (SINE[i + 1] - SINE[i]) * (x - i); };

/** Trapezoidal state-variable filter. Read .lp .bp .hp after tick(). bp has unit gain at the centre. */
export class Svf {
  lp = 0; bp = 0; hp = 0; a = 0; b = 0; g = 0; k = 1; d = 1;
  constructor(sr?: number, f?: number, q = 0.7) { if (sr && f) this.set(sr, f, q); }
  set(sr: number, f: number, q = 0.7) { this.g = Math.tan(Math.PI * Math.min(f / sr, 0.49)); this.k = 1 / q; this.d = 1 / (1 + this.g * (this.g + this.k)); return this; }
  tick(x: number) {
    const v3 = x - this.b, v1 = this.d * (this.a + this.g * v3), v2 = this.b + this.g * v1;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b;
    this.bp = v1 * this.k; this.lp = v2; this.hp = x - this.bp - v2;
  }
}

export interface ToneOpt { h?: number[]; att?: number; rel?: number; dec?: number; vib?: number; vibHz?: number }
export type Num = number | ((t: number) => number);
const val = (n: Num, t: number) => (typeof n === 'number' ? n : n(t));

/** A strip of mono sound to draw on. With loop = true everything wraps round the end, so the result repeats without a seam. */
export class Tape {
  sr: number; n: number; x: Float32Array; loop: boolean;
  constructor(dur: number, loop = false, sr = SR) { this.sr = sr; this.n = Math.round(dur * sr); this.x = new Float32Array(this.n); this.loop = loop; }
  get dur() { return this.n / this.sr; }
  /** Add fn(t) for dur seconds from t0. */
  add(t0: number, dur: number, fn: (t: number) => number) {
    const { x, n, sr, loop } = this; let i = Math.round(t0 * sr); const m = Math.round(dur * sr);
    for (let k = 0; k < m; k++, i++) { if (i >= n) { if (!loop) break; i -= n; } if (i >= 0) x[i] += fn(k / sr); }
    return this;
  }
  tone(t0: number, dur: number, f: Num, g: number, o: ToneOpt = {}) {
    const h = o.h ?? [1], att = o.att ?? 0.004, rel = o.rel ?? 0.02, dec = o.dec ?? 0, sr = this.sr; let p = 0;
    return this.add(t0, dur, (t) => {
      let v = 0; for (let k = 0; k < h.length; k++) if (h[k]) v += h[k] * sin1(p * (k + 1));
      p += (val(f, t) * (o.vib ? 1 + o.vib * sin1(t * (o.vibHz ?? 5.5)) : 1)) / sr;
      return v * g * Math.min(1, t / att) * Math.min(1, (dur - t) / rel) * (dec ? Math.exp(-t / dec) : 1);
    });
  }
  /** Struck-object ring: [Hz, level, time to -60 dB] each. Starts at zero, so no click. */
  modes(t0: number, list: readonly (readonly number[])[], g = 1) {
    const { x, n, sr, loop } = this, s = Math.round(t0 * sr);
    for (const [f, a, t60] of list) {
      if (f > sr * 0.46) continue;
      const r = Math.pow(10, -3 / (t60 * sr)), w = (TAU * f) / sr, c = 2 * r * Math.cos(w), r2 = r * r, m = Math.round(t60 * sr * 1.1);
      let y1 = a * g * r * Math.sin(w), y2 = 0;
      for (let k = 1, i = s + 1; k < m; k++, i++) { if (i >= n) { if (!loop) break; i %= n; } x[i] += y1; const y = c * y1 - r2 * y2; y2 = y1; y1 = y; }
    }
    return this;
  }
  /** Filtered noise with an attack and an exponential fall. */
  burst(t0: number, dur: number, rnd: Rnd, kind: 'lp' | 'bp' | 'hp', f: Num, q: number, g: number, att = 0.001, dec = dur / 4) {
    const s = new Svf(this.sr, val(f, 0), q), moving = typeof f !== 'number'; let k = 0;
    return this.add(t0, dur, (t) => { if (moving && (k++ & 15) === 0) s.set(this.sr, val(f, t), q); s.tick(rnd() * 2 - 1); return s[kind] * g * Math.min(1, t / att) * Math.exp(-t / dec) * Math.min(1, (dur - t) * 200); });
  }
  noise(rnd: Rnd, g = 1) { for (let i = 0; i < this.n; i++) this.x[i] += (rnd() * 2 - 1) * g; return this; }
  /** Filter in place. A looping tape is run round once first so the filter is already settled at the seam. */
  filt(kind: 'lp' | 'bp' | 'hp', f: Num, q = 0.7) {
    const { x, n, sr } = this, s = new Svf(sr, val(f, 0), q), moving = typeof f !== 'number';
    for (let pass = this.loop ? 0 : 1; pass < 2; pass++) for (let i = 0; i < n; i++) { if (moving && (i & 15) === 0) s.set(sr, val(f, i / sr), q); s.tick(x[i]); if (pass) x[i] = s[kind]; }
    return this;
  }
  /** Boost or cut a band by adding a band-passed copy. */
  peak(f: number, q: number, g: number) { const c = this.copy().filt('bp', f, q); return this.mix(c, g); }
  gain(g: Num) { const { x, n, sr } = this; if (typeof g === 'number') for (let i = 0; i < n; i++) x[i] *= g; else for (let i = 0; i < n; i++) x[i] *= g(i / sr); return this; }
  drive(g: number) { const { x, n } = this, k = 1 / Math.tanh(g); for (let i = 0; i < n; i++) x[i] = Math.tanh(x[i] * g) * k; return this; }
  mix(o: Tape, g = 1, t0 = 0) { const { x, n, loop } = this; let i = Math.round(t0 * this.sr); for (let k = 0; k < o.n; k++, i++) { if (i >= n) { if (!loop) break; i -= n; } x[i] += o.x[k] * g; } return this; }
  copy() { const c = new Tape(0, this.loop, this.sr); c.n = this.n; c.x = this.x.slice(); return c; }
  rms() { let s = 0; for (const v of this.x) s += v * v; return Math.sqrt(s / this.n); }
  level(rms: number) { return this.gain(rms / (this.rms() || 1)); }
}

const VB = 13, VM = (1 << VB) - 1;
/** Eight-line feedback delay reverb with damped taps, two of them slowly moving. Used by the radio and to give one-shots a place. */
export class Verb {
  l = 0; r = 0; b = new Float32Array(8 << VB); len: Int32Array; st = new Float64Array(8); fb: Float64Array; k: number; w = 0; ph = 0; dph: number; d0 = 0; d1 = 0; f0 = 0; f1 = 0;
  constructor(sr: number, t60: number, damp = 0.35, size = 1) {
    this.k = 1 - damp; this.dph = (0.37 * 16) / sr;
    this.len = Int32Array.from([0.0297, 0.0371, 0.0411, 0.0437, 0.0533, 0.0617, 0.0683, 0.0797], (s) => Math.min(VM - 40, Math.round(s * size * sr))); this.fb = Float64Array.from(this.len, (n) => Math.pow(10, (-3 * n) / (t60 * sr)));
  }
  tick(inL: number, inR: number) {
    const { b, len, st, fb, k } = this, w = this.w;
    if ((w & 15) === 0) { this.ph += this.dph; if (this.ph > 1) this.ph -= 1; const a = 14 + 14 * sin1(this.ph), c = 14 + 14 * sin1(this.ph + 0.5); this.d0 = a | 0; this.f0 = a - this.d0; this.d1 = c | 0; this.f1 = c - this.d1; }
    let i = w - len[0] - this.d0; let x = b[i & VM]; x += (b[(i - 1) & VM] - x) * this.f0; const v0 = (st[0] += (x - st[0]) * k) * fb[0];
    i = w - len[1] - this.d1; x = b[(1 << VB) | (i & VM)]; x += (b[(1 << VB) | ((i - 1) & VM)] - x) * this.f1; const v1 = (st[1] += (x - st[1]) * k) * fb[1];
    const v2 = (st[2] += (b[(2 << VB) | ((w - len[2]) & VM)] - st[2]) * k) * fb[2], v3 = (st[3] += (b[(3 << VB) | ((w - len[3]) & VM)] - st[3]) * k) * fb[3], v4 = (st[4] += (b[(4 << VB) | ((w - len[4]) & VM)] - st[4]) * k) * fb[4];
    const v5 = (st[5] += (b[(5 << VB) | ((w - len[5]) & VM)] - st[5]) * k) * fb[5], v6 = (st[6] += (b[(6 << VB) | ((w - len[6]) & VM)] - st[6]) * k) * fb[6], v7 = (st[7] += (b[(7 << VB) | ((w - len[7]) & VM)] - st[7]) * k) * fb[7];
    const s = (v0 + v1 + v2 + v3 + v4 + v5 + v6 + v7) * 0.25, a = inL * 0.5 - s, c = inR * 0.5 - s;
    b[w] = a + v0; b[(1 << VB) | w] = c + v1; b[(2 << VB) | w] = a + v2; b[(3 << VB) | w] = c + v3; b[(4 << VB) | w] = a + v4; b[(5 << VB) | w] = c + v5; b[(6 << VB) | w] = a + v6; b[(7 << VB) | w] = c + v7; this.w = (w + 1) & VM;
    this.l = v0 - v2 + v4 - v6; this.r = v1 - v3 + v5 - v7;
  }
}

/** Put a dry strip in a space; returns left and right. tail = extra seconds (ignored for loops, which wrap). */
export function room(t: Tape, t60: number, wet: number, tail = t60 * 0.8, damp = 0.35, size = 1): Tape[] {
  const v = new Verb(t.sr, t60, damp, size), L = new Tape(t.dur + (t.loop ? 0 : tail), t.loop, t.sr), R = new Tape(L.dur, t.loop, t.sr); R.n = L.n; if (R.x.length !== L.n) R.x = new Float32Array(L.n); if (t.loop) v.dph = 0; // a moving tap would not come back to where it began
  for (let pass = t.loop ? 0 : 1; pass < 2; pass++) for (let i = 0; i < L.n; i++) { const d = i < t.n ? t.x[i] : 0; v.tick(d, d); if (pass) { L.x[i] = d + v.l * wet; R.x[i] = d + v.r * wet; } }
  return [L, R];
}

/** Same, folded to one channel: for sounds that get placed in the world by a panner. */
export function room1(t: Tape, t60: number, wet: number, tail = t60 * 0.8, damp = 0.35, size = 1): Tape[] { const [l, r] = room(t, t60, wet, tail, damp, size); return [l.gain(0.5).mix(r, 0.5)]; }

/** Common finish: take out DC, scale the loudest channel to `peak`, fade the ends of anything that does not loop. */
export function finish(ch: Tape[], peak = 0.9, loopStart?: number): Pcm {
  let m = 0;
  for (const t of ch) {
    const { x, n, sr, loop } = t;
    if (loop) { let s = 0; for (const v of x) s += v; s /= n; for (let i = 0; i < n; i++) x[i] -= s; }
    else { let y = 0, p = 0; const k = Math.exp((-TAU * 18) / sr); for (let i = 0; i < n; i++) { y = x[i] - p + k * y; p = x[i]; x[i] = y; } }
    if (!loop && loopStart === undefined) { const e = Math.min(n >> 2, Math.round(sr * 0.012)); for (let i = 0; i < e; i++) x[n - 1 - i] *= i / e; }
    for (const v of x) { const a = v < 0 ? -v : v; if (a > m) m = a; }
  }
  const g = m ? peak / m : 0; for (const t of ch) t.gain(g);
  return { sr: ch[0].sr, ch: ch.map((t) => t.x), loopStart: loopStart ?? (ch[0].loop ? 0 : undefined) };
}

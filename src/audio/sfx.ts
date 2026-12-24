// Every short sound in the game, as maths. Each recipe returns finished PCM; bank.ts turns them into AudioBuffers.
import { SR, Tape, clamp, finish, hz, rand, room, room1, sin1, type Pcm, type Rnd } from './dsp.ts';

export type HornId = 'standard' | 'aircon' | 'icecream' | 'retro' | 'huat' | 'otter';
/** f makes variant v. g = level in the mix. ref/max = metres of full level / cut-off for at(). gap = least seconds between two plays. */
export interface Def { f: (v: number) => Pcm; v?: number; g: number; ref?: number; max?: number; gap?: number }

const bell = (f: number, a: number, t60: number) => [[f, a, t60], [f * 2.756, a * 0.32, t60 * 0.45], [f * 5.404, a * 0.13, t60 * 0.22], [f * 8.93, a * 0.05, t60 * 0.12]];
const wet = (t: Tape, t60 = 0.9, mix = 0.28, tail = t60 * 0.7) => finish(room(t, t60, mix, tail));
const mono = (t: Tape, peak = 0.9) => finish([t], peak);
/** A row of notes on a glockenspiel-like bell: [start, midi, level]. */
function chime(notes: number[][], t60 = 0.8, mix = 0.3) {
  const end = notes[notes.length - 1][0], t = new Tape(end + t60 * 0.9);
  for (const [s, m, a] of notes) t.modes(s, bell(hz(m), a, t60)).tone(s, t60 * 0.7, hz(m), a * 0.35, { h: [1, 0.25], dec: t60 * 0.18, att: 0.002 });
  return wet(t, 1.1, mix);
}
const cardBeep = (f: number, n: number, len: number, gap: number, h: number[]) => { const t = new Tape(n * (len + gap) + 0.02); for (let i = 0; i < n; i++) t.tone(i * (len + gap), len, f, 1, { h, att: 0.002, rel: 0.006 }); return mono(t, 0.8); };

/** Scatter of small hits whose density falls away: crumpling metal, falling glass, gravel. */
function scatter(t: Tape, t0: number, dur: number, count: number, r: Rnd, hit: (at: number, level: number) => void) {
  for (let i = 0; i < count; i++) { const u = r(), at = dur * u * u; hit(t0 + at, (0.25 + 0.75 * r()) * (1 - at / dur) ** 1.5); }
}
const shards = (t: Tape, t0: number, dur: number, count: number, r: Rnd, g: number) => scatter(t, t0, dur, count, r, (at, a) => { const f = 2600 + 6800 * r() ** 1.4; t.modes(at, [[f, a * g, 0.05 + 0.22 * r()], [f * 1.51, a * g * 0.5, 0.04 + 0.1 * r()]]); });

function crash(sev: number) {
  const r = rand(31 + sev), big = sev / 2, t = new Tape(0.9 + sev * 0.75);
  t.tone(0, 0.35 + 0.3 * big, (s) => 46 + 90 * Math.exp(-s * 14), 0.75, { h: [1, 0.35, 0.15], dec: 0.08 + 0.06 * big, att: 0.002 });
  t.burst(0, 0.5 + big * 0.4, r, 'lp', (s) => 500 + 3600 * (0.5 + big) * Math.exp(-s * 16), 0.6, 1.9, 0.001, 0.06 + 0.08 * big);
  const m: number[][] = []; for (let i = 0; i < 9 + sev * 7; i++) m.push([170 * Math.pow(18, r()), 0.09 + 0.1 * r(), 0.12 + 0.35 * r() * (0.4 + big)]);
  t.modes(0.002, m, 0.7 + 0.5 * big); t.drive(1.6 + sev);
  // Sheet metal keeps folding for a moment after the first blow.
  scatter(t, 0.03, 0.35 + 0.6 * big, 12 + sev * 26, r, (at, a) => { t.burst(at, 0.05, r, 'bp', 500 + 2600 * r(), 1.6, a * 0.7, 0.0008, 0.009); if (r() < 0.4) t.modes(at, [[380 + 1900 * r(), a * 0.12, 0.09 + 0.12 * r()]]); });
  if (sev) shards(t, 0.05, 0.5 + sev * 0.4, 14 + sev * 34, r, 0.05 + 0.05 * big);
  return finish(room1(t, 0.7, 0.16, 0.4));
}

const STEP: Record<string, (t: Tape, r: Rnd) => void> = {
  road: (t, r) => { t.tone(0, 0.07, (s) => 95 + 60 * Math.exp(-s * 60), 0.5, { dec: 0.018 }).burst(0, 0.09, r, 'bp', 900 + 300 * r(), 0.8, 0.9, 0.001, 0.014); for (let i = 0; i < 7; i++) t.burst(0.012 + 0.07 * r(), 0.02, r, 'hp', 3200, 0.7, 0.16 * r(), 0.0005, 0.004); },
  walk: (t, r) => { t.tone(0, 0.06, (s) => 130 + 90 * Math.exp(-s * 80), 0.45, { dec: 0.014 }).burst(0, 0.06, r, 'bp', 1500 + 500 * r(), 0.9, 1, 0.0008, 0.009).burst(0.075, 0.05, r, 'bp', 1100, 0.8, 0.35, 0.003, 0.012); },
  plaza: (t, r) => { const f = 1250 + 350 * r(); t.modes(0, [[f, 0.35, 0.05], [f * 1.9, 0.2, 0.035], [230, 0.6, 0.06]]).burst(0, 0.03, r, 'bp', 3000, 0.8, 0.55, 0.0005, 0.005).burst(0.085, 0.03, r, 'bp', 2200, 0.8, 0.3, 0.001, 0.006); },
  grass: (t, r) => { t.tone(0, 0.08, 80, 0.3, { dec: 0.025 }).burst(0, 0.17, r, 'bp', (s) => 2600 + 1800 * s / 0.17, 0.6, 0.6, 0.02, 0.05); for (let i = 0; i < 9; i++) t.burst(0.02 + 0.12 * r(), 0.015, r, 'hp', 4200, 0.7, 0.2 * r(), 0.001, 0.004); },
  water: (t, r) => { t.burst(0, 0.2, r, 'bp', (s) => 1400 - 2500 * s, 0.7, 0.8, 0.006, 0.045); for (let i = 0; i < 6; i++) { const f = 500 + 900 * r(); t.tone(0.03 + 0.15 * r(), 0.05, (s) => f * (1 + 6 * s), 0.35 * r(), { dec: 0.014, att: 0.002 }); } },
};
const step = (s: string): Def => ({ v: 4, g: 0.2, ref: 3, max: 26, gap: 0.05, f: (v) => { const t = new Tape(0.24); STEP[s](t, rand(v * 77 + s.length)); return mono(t); } });

/** Pneumatic hiss: a jet of filtered noise that opens fast and sighs down. */
const hiss = (t: Tape, t0: number, dur: number, g: number, r: Rnd, hi = 5200, lo = 2400) => t.burst(t0, dur, r, 'bp', (s) => lo + (hi - lo) * Math.exp(-s * 5 / dur), 0.55, g, 0.012, dur * 0.36).burst(t0, dur, r, 'hp', 6000, 0.7, g * 0.35, 0.01, dur * 0.25);
const doorMotor = (t: Tape, t0: number, dur: number, up: boolean, r: Rnd) => {
  const f = (s: number) => { const u = s / dur; return 118 * (0.45 + 0.55 * Math.min(1, u * 7)) * (up ? 1 : 1.06) * (1 - 0.35 * Math.max(0, (u - 0.8) / 0.2)); };
  t.tone(t0, dur, f, 0.13, { h: [0.6, 1, 0.5, 0.75, 0.25, 0.4, 0.12, 0.22], att: 0.06, rel: 0.09, vib: 0.012, vibHz: 13 });
  t.add(t0, dur, (s) => (r() * 2 - 1) * 0.03 * Math.sin((Math.PI * s) / dur));
};
const thunk = (t: Tape, t0: number, g: number, r: Rnd) => t.tone(t0, 0.2, (s) => 62 + 70 * Math.exp(-s * 45), g, { dec: 0.045, att: 0.002 }).burst(t0, 0.1, r, 'lp', 900, 0.8, g * 0.9, 0.001, 0.02).modes(t0 + 0.004, [[310, 0.16 * g, 0.12], [745, 0.1 * g, 0.08], [1480, 0.05 * g, 0.05]]);

/** Reed horn: harmonics under a fixed "throat" shape. Whole-number Hz keeps the one-second loop seamless. */
function reed(freqs: number[], throat: (f: number) => number, att: number, breath: number, nh = 40, droop = 0) {
  const sr = SR, t = new Tape(1 + att + 0.05), r = rand(9), at = att + 0.05;
  for (const f0 of freqs) for (let k = 1; k <= nh && f0 * k < 9000; k++) { const a = throat(f0 * k) / freqs.length, ph = r(); if (a < 0.002) continue; t.add(0, t.dur, (s) => a * sin1(ph + (f0 * k) * s + (droop ? k * droop * Math.exp(-s / (att * 0.4)) : 0)) * Math.min(1, s / att)); }
  if (breath) { const b = new Tape(1, true).noise(rand(4), breath).filt('bp', 2600, 0.5); for (let i = 0; i < t.n; i++) t.x[i] += b.x[(i + b.n * 2 - Math.round(at * sr)) % b.n] * Math.min(1, i / sr / att); }
  return finish([t], 0.9, at);
}
const bump = (f: number, c: number, w: number) => Math.exp(-(((f - c) / w) ** 2));

/** Sung/blown bird notes: [start, length, from Hz, to Hz, level, bend] */
const whistle = (t: Tape, notes: number[][], h: number[]) => { for (const [s, d, a, b, g, k = 1] of notes) t.tone(s, d, (u) => a + (b - a) * Math.pow(u / d, k), g, { h, att: Math.min(0.03, d * 0.25), rel: Math.min(0.05, d * 0.35) }); return t; };

function mynah(v: number) {
  const r = rand(400 + v), t = new Tape(1.7); let s = 0.02;
  for (let i = 0, n = 4 + ((r() * 4) | 0); i < n && s < 1.3; i++) {
    const kind = r(), f = 1500 + 1500 * r();
    if (kind < 0.4) { whistle(t, [[s, 0.09 + 0.08 * r(), f, f * (1.2 + 0.5 * r()), 0.8, 0.6]], [1, 0.35, 0.12]); s += 0.16; }
    else if (kind < 0.75) { const d = 0.14 + 0.12 * r(), m = 45 + 60 * r(); t.tone(s, d, (u) => f * (0.8 + 0.12 * Math.sin((Math.PI * u) / d)), 0.4, { h: [0.5, 1, 0.7, 0.4, 0.2], att: 0.008, rel: 0.03, vib: 0.09, vibHz: m }); s += d + 0.05; } // rasping creak
    else { for (let k = 0; k < 3; k++) whistle(t, [[s + k * 0.075, 0.045, f * 1.5, f * 1.1, 0.7]], [1, 0.2]); s += 0.27; }
  }
  return finish(room1(t, 0.8, 0.2, 0.5));
}
const clank = (r: Rnd, f: number, len: number) => [[f, 0.7, len], [f * 1.47, 0.5, len * 0.8], [f * 2.09, 0.45, len * 0.6], [f * 2.76 + 40 * r(), 0.3, len * 0.5], [f * 3.9, 0.2, len * 0.3], [f * 5.2, 0.12, len * 0.2]];

function thunder(near: boolean) {
  const r = rand(near ? 12 : 13), dur = near ? 5.5 : 7, t = new Tape(dur), swell = [0, 1, 2, 3, 4].map((i) => [0.35 + i * (near ? 0.85 : 1.1) + 0.45 * r(), 0.16 + 0.3 * r(), 0.3 + 0.7 * r()]);
  t.noise(r, 1).filt('lp', near ? (s) => 130 + 900 * Math.exp(-s * 1.6) : 120, 0.6).filt('lp', near ? 700 : 170, 0.6);
  t.gain((s) => (near ? 1.5 * Math.exp(-s * 2.2) : 0.08) + 0.12 * Math.exp(-s * 0.4) + swell.reduce((a, [c, w, g]) => a + g * bump(s, c, w), 0)); t.level(0.25).gain((s) => Math.min(1, s / (near ? 0.004 : 0.5)) * Math.min(1, (dur - s) / 1.5));
  if (near) { t.burst(0, 0.7, r, 'lp', (s) => 700 + 6500 * Math.exp(-s * 7), 0.6, 1.6, 0.001, 0.12); for (let i = 0; i < 26; i++) t.burst(0.5 * r() ** 1.5, 0.06, r, 'bp', 700 + 2800 * r(), 0.9, 0.9 * r(), 0.0008, 0.014); t.drive(1.5); }
  return finish(room(t, 2.2, 0.3, 1, 0.6));
}

function lionDrum(t: Tape, s: number, g: number, r: Rnd) { t.tone(s, 0.3, (u) => 92 + 60 * Math.exp(-u * 30), g, { h: [1, 0.35, 0.12], dec: 0.08, att: 0.002 }).burst(s, 0.05, r, 'bp', 1200, 0.8, g * 0.5, 0.0008, 0.01); }
const cymbal = (t: Tape, s: number, dur: number, g: number, r: Rnd) => { const m: number[][] = []; for (let i = 0; i < 26; i++) m.push([1400 * Math.pow(7, r()), 0.05 + 0.05 * r(), dur * (0.4 + 0.6 * r())]); t.modes(s, m, g).burst(s, dur, r, 'hp', 4200, 0.7, g * 0.55, 0.002, dur * 0.2); };

export const HORNS: Record<HornId, { f: () => Pcm; g: number; hold: boolean; rel: number; min: number }> = {
  // hold = sounds for as long as the button is down; the others play their tune through once per press, repeating while held.
  standard: { g: 1, hold: true, rel: 0.09, min: 0.14, f: () => reed([233, 294], (f) => 0.9 * Math.pow(233 / Math.max(f, 233), 0.55) * (0.35 + 1.1 * bump(f, 850, 420) + 0.9 * bump(f, 2300, 800)), 0.022, 0.05, 40, 0.12) },
  aircon: { g: 0.7, hold: true, rel: 0.75, min: 0.5, f: () => reed([349, 440, 523], (f) => Math.pow(349 / Math.max(f, 349), 1.35) * (0.8 + 0.5 * bump(f, 1300, 600)), 0.13, 0.1, 14) },
  retro: { g: 0.52, hold: true, rel: 0.05, min: 0.12, f: () => reed([415], (f) => 0.18 + 1.2 * bump(f, 1650, 420) + 0.7 * bump(f, 2900, 500), 0.03, 0.03, 24, 0.35) },
  icecream: { g: 0.7, hold: false, rel: 0.5, min: 1.3, f: () => {
    const t = new Tape(2.4, true), r = rand(5);
    // Hand-bell tune in D: long-short-short skips, ends on the fifth so that it wants to go round again.
    for (const [b, m, a] of [[0, 81, 1], [1.5, 78, 0.7], [2, 83, 0.9], [3, 81, 0.8], [4, 86, 1], [5, 83, 0.8], [5.5, 81, 0.7], [6, 78, 0.8], [7, 76, 0.9]]) t.modes(b * 0.3 + 0.01, [...bell(hz(m), a, 1), [hz(m) * 2.01, a * 0.4, 0.7]]).burst(b * 0.3 + 0.01, 0.012, r, 'hp', 5000, 0.7, 0.12 * a, 0.0005, 0.003);
    return finish(room(t, 0.8, 0.2)); } },
  huat: { g: 0.9, hold: false, rel: 0.35, min: 2, f: () => {
    const t = new Tape(2.5), r = rand(88), brass = (s: number, d: number, m: number, g: number) => t.tone(s, d, (u) => hz(m) * (1 - 0.03 * Math.exp(-u * 40)), g, { h: [0.7, 1, 0.9, 0.75, 0.55, 0.42, 0.3, 0.22, 0.15, 0.1, 0.07, 0.05], att: 0.03, rel: 0.09, vib: d > 0.4 ? 0.006 : 0, vibHz: 5.6 });
    [[0, 0.11, 67], [0.14, 0.11, 67], [0.28, 0.16, 69], [0.49, 0.16, 74], [0.7, 0.95, 79]].forEach(([s, d, m], i) => { brass(s, d, m, 0.16); brass(s, d, m - (i === 4 ? 5 : 7), 0.1); if (i === 4) brass(s, d, m - 8, 0.1); lionDrum(t, s, 0.55, r); });
    for (let i = 0; i < 6; i++) lionDrum(t, 0.9 + i * 0.1, 0.18 + 0.05 * i, r);
    cymbal(t, 0.7, 1.1, 0.5, r); lionDrum(t, 1.55, 0.7, r); cymbal(t, 1.55, 0.7, 0.35, r);
    return finish(room(t, 0.9, 0.18, 0.4)); } },
  otter: { g: 0.45, hold: false, rel: 0.12, min: 0.5, f: () => {
    const t = new Tape(0.95), sq = (s: number, d: number, lo: number, hi: number) => t.tone(s, d, (u) => lo + (hi - lo) * Math.sin(Math.PI * Math.pow(u / d, 0.7)), 0.6, { h: [1, 0.55, 0.3, 0.12], att: 0.012, rel: 0.03, vib: 0.02, vibHz: 34 });
    sq(0, 0.12, 1250, 2350); sq(0.17, 0.1, 1400, 2650); sq(0.32, 0.2, 1300, 2950); sq(0.6, 0.09, 1500, 2500); sq(0.72, 0.13, 1350, 2800);
    return finish(room(t, 0.5, 0.12, 0.2)); } },
};

export const SFX = {
  // ---- the bus
  door_open: { g: 0.42, ref: 6, max: 45, f: () => { const t = new Tape(1.75), r = rand(1); hiss(t, 0, 0.28, 0.5, r); thunk(t, 0.05, 0.35, r); doorMotor(t, 0.1, 1.15, true, r); thunk(t, 1.27, 0.75, r); return mono(t); } },
  door_close: { g: 0.45, ref: 6, max: 45, f: () => { const t = new Tape(2.3), r = rand(2); for (let i = 0; i < 4; i++) t.tone(i * 0.26, 0.13, 1960, 0.34, { h: [1, 0, 0.22], att: 0.003, rel: 0.008 }); doorMotor(t, 0.45, 1.2, false, r); t.burst(1.6, 0.12, r, 'lp', 420, 0.7, 0.7, 0.01, 0.03); thunk(t, 1.68, 1, r); hiss(t, 1.74, 0.3, 0.3, r); return mono(t); } },
  air_brake: { g: 0.42, ref: 8, max: 60, gap: 1.2, f: () => { const t = new Tape(1.15), r = rand(3); t.burst(0, 0.03, r, 'bp', 1500, 1, 0.8, 0.0005, 0.005); hiss(t, 0.005, 1.1, 1, r, 6200, 2100); return mono(t); } },
  air_puff: { g: 0.2, ref: 6, max: 40, gap: 0.6, f: () => { const t = new Tape(0.3); hiss(t, 0, 0.28, 1, rand(4), 4800, 2600); return mono(t); } },
  shift: { g: 0.16, gap: 0.4, f: () => { const t = new Tape(0.28), r = rand(5); t.tone(0, 0.25, (s) => 48 + 26 * Math.exp(-s * 30), 0.9, { dec: 0.06 }).burst(0, 0.12, r, 'lp', 500, 0.8, 0.5, 0.003, 0.03); return mono(t); } },
  starter: { g: 0.4, gap: 1, f: () => { const t = new Tape(1.5), r = rand(6), f = (s: number) => 9.5 + 1.8 * s; let p = 0;
    t.add(0, 0.95, (s) => { p += f(s) / SR; const c = 0.5 + 0.5 * sin1(p); return (sin1(p * 26) * 0.5 + sin1(p * 39) * 0.3 + (r() - 0.5) * 0.7) * (0.35 + 0.65 * c * c) * Math.min(1, s * 60) * Math.min(1, (0.95 - s) * 14); });
    t.filt('lp', 2600, 0.8); for (let i = 0; i < 11; i++) t.tone(0.82 + i * 0.055 * (1 - i * 0.012), 0.09, (s) => 55 + 60 * Math.exp(-s * 40), 0.7 * (0.5 + 0.5 * r()), { h: [1, 0.6, 0.4, 0.2], dec: 0.03 }); return mono(t); } },
  brake_squeal: { g: 0.3, ref: 10, max: 80, gap: 0.8, f: () => { const t = new Tape(0.95), r = rand(7); let j = 0; t.tone(0, 0.9, (s) => 2150 - 420 * s + (j = j * 0.995 + (r() - 0.5) * 9), 0.45, { h: [1, 0.5, 0.22], att: 0.08, rel: 0.3 }).tone(0.04, 0.8, (s) => 1330 - 200 * s, 0.22, { h: [1, 0.3], att: 0.1, rel: 0.3 }).burst(0, 0.9, r, 'bp', 900, 0.6, 0.5, 0.06, 0.4); return mono(t); } },
  bell: { g: 0.42, gap: 0.12, f: () => { const t = new Tape(1.3), r = rand(8); t.modes(0, [[1319, 1, 1.1], [1322.5, 0.5, 1.2], [2640, 0.3, 0.6], [3640, 0.25, 0.4], [7100, 0.1, 0.12]]).burst(0, 0.008, r, 'hp', 3000, 0.7, 0.4, 0.0004, 0.002); return wet(t, 0.35, 0.12, 0.1); } },
  tap_adult: { g: 0.22, f: () => cardBeep(2090, 1, 0.13, 0, [1, 0.12, 0.2]) },
  tap_double: { g: 0.22, f: () => cardBeep(2090, 2, 0.075, 0.06, [1, 0.12, 0.2]) },
  tap_error: { g: 0.3, f: () => cardBeep(466, 3, 0.11, 0.065, [1, 0.1, 0.45, 0, 0.25, 0, 0.12]) },
  tick: { g: 0.2, f: () => { const t = new Tape(0.06), r = rand(9); t.modes(0, [[1750, 0.6, 0.018], [3150, 0.7, 0.012], [420, 0.5, 0.03]]).burst(0, 0.006, r, 'hp', 2500, 0.7, 0.5, 0.0003, 0.001); return mono(t); } },
  tock: { g: 0.17, f: () => { const t = new Tape(0.06), r = rand(10); t.modes(0, [[1280, 0.7, 0.02], [2450, 0.5, 0.012], [360, 0.6, 0.03]]).burst(0, 0.006, r, 'hp', 2200, 0.7, 0.35, 0.0003, 0.001); return mono(t); } },
  // ---- hits
  crash_small: { g: 0.75, ref: 10, max: 120, gap: 0.12, f: () => crash(0) },
  crash_medium: { g: 0.9, ref: 14, max: 160, gap: 0.15, f: () => crash(1) },
  crash_big: { g: 1, ref: 20, max: 220, gap: 0.2, f: () => crash(2) },
  glass: { g: 0.55, ref: 8, max: 80, gap: 0.2, f: () => { const t = new Tape(1.2), r = rand(41); t.burst(0, 0.12, r, 'hp', 2800, 0.7, 0.8, 0.0005, 0.02); shards(t, 0, 1, 110, r, 0.24); return finish(room1(t, 0.5, 0.14, 0.2)); } },
  cone: { g: 0.5, ref: 7, max: 60, gap: 0.08, v: 2, f: (v) => { const t = new Tape(0.6), r = rand(42 + v), f = 185 + 30 * v; const hit = (s: number, g: number) => t.modes(s, [[f, 1 * g, 0.1], [f * 1.72, 0.7 * g, 0.08], [f * 3.1, 0.4 * g, 0.05], [f * 5.3, 0.2 * g, 0.03]]).burst(s, 0.03, r, 'bp', 1300, 0.8, 0.6 * g, 0.0006, 0.006); hit(0, 1); hit(0.17 + 0.04 * v, 0.45); hit(0.31, 0.25); hit(0.4, 0.13); return mono(t); } },
  prop: { g: 0.6, ref: 8, max: 80, gap: 0.08, v: 2, f: (v) => { const t = new Tape(0.95), r = rand(44 + v); t.tone(0, 0.16, (s) => 70 + 90 * Math.exp(-s * 40), 0.8, { dec: 0.035 }).modes(0, clank(r, 262 + 90 * v, 0.7), 0.4).burst(0, 0.05, r, 'bp', 1800, 0.8, 0.8, 0.0006, 0.01).modes(0.2, clank(r, 340 + 70 * v, 0.35), 0.12); return finish(room1(t, 0.5, 0.12, 0.2)); } },
  kerb: { g: 0.6, ref: 8, max: 50, gap: 0.18, f: () => { const t = new Tape(0.7), r = rand(46); for (const [s, g] of [[0, 1], [0.13, 0.5], [0.24, 0.22]]) t.tone(s, 0.25, (u) => 50 + 65 * Math.exp(-u * 32), g, { h: [1, 0.4, 0.15], dec: 0.055, att: 0.002 }).burst(s, 0.08, r, 'lp', 750, 0.8, g * 0.8, 0.001, 0.016).modes(s, [[190, 0.5 * g, 0.12], [410, 0.35 * g, 0.08], [860, 0.18 * g, 0.05]]); for (let i = 0; i < 9; i++) t.modes(0.02 + 0.3 * r(), [[700 + 2200 * r(), 0.09 * r(), 0.06]]); return mono(t); } },
  tree: { g: 0.7, ref: 10, max: 90, gap: 0.15, f: () => { const t = new Tape(1.5), r = rand(47); t.tone(0, 0.3, (s) => 58 + 80 * Math.exp(-s * 26), 1, { h: [1, 0.4], dec: 0.07 }).modes(0, [[215, 0.7, 0.13], [520, 0.4, 0.08], [980, 0.2, 0.05]]).burst(0, 0.08, r, 'bp', 900, 0.8, 0.8, 0.0008, 0.016); for (let i = 0; i < 80; i++) t.burst(0.06 + 1.1 * r() ** 1.4, 0.03, r, 'hp', 3000 + 2500 * r(), 0.7, 0.13 * r(), 0.003, 0.008); return mono(t); } },
  person: { g: 0.55, ref: 8, max: 50, gap: 0.3, f: () => { const t = new Tape(0.5), r = rand(48); t.tone(0, 0.18, (s) => 72 + 55 * Math.exp(-s * 30), 1, { dec: 0.045 }).burst(0, 0.14, r, 'lp', 650, 0.7, 0.8, 0.002, 0.03).burst(0.17, 0.2, r, 'bp', 1200, 0.6, 0.25, 0.02, 0.05).tone(0.2, 0.14, 88, 0.45, { dec: 0.035 }); return mono(t); } },
  // ---- rewards and scoldings
  coins: { g: 0.32, gap: 0.09, v: 2, f: (v) => { const t = new Tape(0.75), r = rand(50 + v); [0, 0.055, 0.1, 0.175, 0.23].forEach((s, i) => { const f = 3100 + 2400 * r(); t.modes(s, [[f, 0.8, 0.28], [f * 1.63, 0.5, 0.2], [f * 2.31, 0.25, 0.1], [f * 0.52, 0.2, 0.05]], 1 - i * 0.12); }); return mono(t, 0.8); } },
  points: { g: 0.12, gap: 0.1, f: () => chime([[0, 86, 0.8]], 0.3, 0.15) },
  // collect and star are played at rising rates, see PENTA in audio.ts
  collect: { g: 0.34, f: () => chime([[0, 76, 0.6], [0.075, 78, 0.7], [0.15, 80, 0.8], [0.225, 83, 1]], 0.9, 0.35) },
  collect_set: { g: 0.42, f: () => chime([[0, 72, 0.7], [0.09, 76, 0.7], [0.18, 79, 0.7], [0.27, 81, 0.8], [0.36, 84, 0.9], [0.45, 88, 1], [0.45, 84, 0.6], [0.72, 91, 0.7], [0.8, 93, 0.6], [0.88, 96, 0.8]], 1.3, 0.4) },
  star: { g: 0.45, f: () => chime([[0, 74, 0.9], [0.06, 81, 0.6], [0.12, 86, 0.9]], 1.2, 0.35) },
  zai: { g: 0.45, f: () => chime([[0, 74, 0.7], [0.085, 78, 0.75], [0.17, 81, 0.8], [0.255, 86, 1], [0.255, 78, 0.5], [0.42, 93, 0.35], [0.47, 98, 0.25]], 1.4, 0.35) },
  steady: { g: 0.36, f: () => chime([[0, 78, 0.8], [0.12, 81, 0.9]], 0.9, 0.3) },
  can: { g: 0.3, f: () => chime([[0, 74, 0.8]], 0.7, 0.25) },
  anyhow: { g: 0.3, f: () => { const t = new Tape(0.62); t.tone(0, 0.2, 392, 0.7, { h: [1, 0.35, 0.3, 0.1, 0.1], dec: 0.13 }).tone(0.2, 0.4, (s) => 370 - 60 * s, 0.7, { h: [1, 0.35, 0.3, 0.1, 0.1], dec: 0.16, vib: 0.02, vibHz: 7 }); return wet(t, 0.5, 0.15); } },
  missed: { g: 0.34, f: () => { const t = new Tape(1.15); [[0, 64], [0.22, 63], [0.44, 59]].forEach(([s, m], i) => t.tone(s, i === 2 ? 0.65 : 0.22, (u) => hz(m) * (i === 2 ? 1 - 0.06 * u : 1), 0.6, { h: [1, 0.5, 0.42, 0.2, 0.14], att: 0.015, rel: 0.08, dec: i === 2 ? 0.3 : 0.25, vib: 0.012, vibHz: 6 })); return wet(t, 0.8, 0.2); } },
  complaint: { g: 0.36, gap: 0.4, f: () => { const t = new Tape(0.9), wah = (s: number, d: number, m: number, g: number) => { for (let k = 1; k < 13; k++) t.add(s, d, (u) => (g / k ** 0.6) * sin1(hz(m) * k * u) * bump(hz(m) * k, 420 + 900 * Math.sin((Math.PI * u) / d), 420) * Math.min(1, u * 60) * Math.min(1, (d - u) * 25)); }; wah(0, 0.24, 57, 0.7); wah(0, 0.24, 63, 0.5); wah(0.27, 0.5, 55, 0.8); wah(0.27, 0.5, 61, 0.55); return wet(t, 0.6, 0.18); } },
  summons: { g: 0.5, gap: 0.4, f: () => { const t = new Tape(1.35), r = rand(60); // camera shutter, ticket printer, rubber stamp
    t.burst(0, 0.025, r, 'bp', 3400, 0.8, 0.9, 0.0004, 0.005).burst(0.055, 0.03, r, 'bp', 2300, 0.8, 0.7, 0.0005, 0.006); for (let i = 0; i < 15; i++) t.burst(0.16 + i * 0.036, 0.026, r, 'bp', 1900 + (i % 3) * 260, 2.2, 0.42, 0.002, 0.007).tone(0.16 + i * 0.036, 0.024, 620 + (i % 2) * 70, 0.09, { h: [1, 0, 0.4] });
    t.tone(0.83, 0.2, (s) => 66 + 90 * Math.exp(-s * 40), 1, { h: [1, 0.3], dec: 0.05 }).burst(0.83, 0.06, r, 'lp', 1500, 0.8, 0.9, 0.0006, 0.012); return wet(t, 0.4, 0.12); } },
  shift_start: { g: 0.4, f: () => chime([[0, 67, 0.7], [0.12, 74, 0.7], [0.24, 71, 0.6], [0.36, 79, 0.9], [0.36, 74, 0.5]], 1.2, 0.35) },
  shift_end: { g: 0.42, f: () => chime([[0, 79, 0.8], [0.14, 76, 0.7], [0.28, 74, 0.7], [0.42, 72, 0.9], [0.42, 67, 0.6], [0.42, 64, 0.5]], 1.5, 0.35) },
  objective: { g: 0.22, gap: 0.3, f: () => chime([[0, 81, 0.6], [0.1, 86, 0.8]], 0.6, 0.3) },
  // ---- street
  step_road: step('road'), step_walk: step('walk'), step_plaza: step('plaza'), step_grass: step('grass'), step_water: step('water'),
  cross_wait: { g: 0.3, ref: 4, max: 32, f: () => { const t = new Tape(1.0, true); t.modes(0.02, [[980, 0.9, 0.055], [1960, 0.25, 0.03]]); return finish([t], 0.8); } },
  cross_walk: { g: 0.2, ref: 5, max: 40, f: () => { const t = new Tape(0.5, true); for (let i = 0; i < 4; i++) t.tone(i * 0.125, 0.045, 1480, 0.8, { h: [1, 0.2, 0.15], att: 0.002, rel: 0.012 }); return finish([t], 0.8); } },
  erp: { g: 0.17, f: () => cardBeep(2730, 1, 0.3, 0, [1, 0.08, 0.12]) },
  siren: { g: 0.6, ref: 18, max: 320, f: () => { const t = new Tape(1.2, true), h = [1, 0.75, 0.6, 0.38, 0.26, 0.16, 0.1]; t.tone(0, 0.6, 615, 0.5, { h, att: 0.02, rel: 0.02 }).tone(0.6, 0.6, 820, 0.5, { h, att: 0.02, rel: 0.02 }); return finish(room1(t, 1, 0.14)); } },
  reverse: { g: 0.15, ref: 8, max: 60, f: () => { const t = new Tape(1, true); t.tone(0, 0.48, 1120, 0.8, { h: [1, 0.1, 0.3, 0, 0.12], att: 0.004, rel: 0.012 }); return finish([t], 0.8); } },
  car_horn: { g: 0.5, ref: 10, max: 130, gap: 0.2, v: 3, f: (v) => { const [a, b] = [[415, 494], [370, 466], [523, 523]][v], t = new Tape(0.2 + 0.18 * v), h = [0.7, 0.9, 1, 0.8, 0.65, 0.45, 0.35, 0.2, 0.14, 0.1]; t.tone(0, t.dur - 0.01, a, 0.3, { h, att: 0.01, rel: 0.03 }).tone(0, t.dur - 0.01, b, 0.3, { h, att: 0.01, rel: 0.03 }); return finish(room1(t, 0.7, 0.16, 0.4)); } },
  bike_bell: { g: 0.3, ref: 5, max: 40, gap: 0.2, f: () => { const t = new Tape(0.95); for (let i = 0; i < 9; i++) t.modes(i * 0.032, bell(2350, i < 6 ? 0.5 : 0.25, 0.5)); t.modes(0.42, bell(2350, 0.9, 0.55)); return mono(t, 0.8); } },
  umbrella: { g: 0.4, ref: 3, max: 20, gap: 0.2, f: () => { const t = new Tape(0.42), r = rand(70); t.modes(0, [[2900, 0.4, 0.05], [4700, 0.3, 0.04]]).burst(0, 0.012, r, 'hp', 2500, 0.7, 0.5, 0.0005, 0.003).burst(0.035, 0.2, r, 'bp', (s) => 320 + 900 * Math.exp(-s * 24), 0.7, 1.2, 0.006, 0.035).tone(0.04, 0.12, (s) => 90 + 90 * Math.exp(-s * 40), 0.8, { dec: 0.03 }); for (let i = 0; i < 5; i++) t.burst(0.09 + i * 0.035, 0.03, r, 'bp', 1600, 0.7, 0.22 * (1 - i * 0.18), 0.004, 0.008); return mono(t); } },
  // ---- far things the ambience calls for
  thunder_near: { g: 0.85, gap: 1, f: () => thunder(true) }, thunder_far: { g: 0.5, gap: 1, f: () => thunder(false) },
  koel: { g: 0.2, gap: 3, f: () => { const t = new Tape(6.4); for (let i = 0; i < 6; i++) { const s = i * 0.98, u = 1 + i * 0.055, g = 0.35 + i * 0.11; whistle(t, [[s, 0.2, 860 * u, 930 * u, g * 0.7], [s + 0.23, 0.42, 1060 * u, 1420 * u, g, 0.55]], [1, 0.16, 0.05]); } return finish(room1(t, 1.5, 0.3, 0.9)); } },
  mynah: { g: 0.16, gap: 0.4, v: 5, f: mynah },
  bulbul: { g: 0.12, gap: 0.4, v: 2, f: (v) => { const t = new Tape(1.2), k = 1 + v * 0.12; whistle(t, [[0, 0.1, 2300 * k, 2650 * k, 0.6], [0.13, 0.08, 2900 * k, 2500 * k, 0.7], [0.24, 0.14, 2350 * k, 3050 * k, 0.8, 0.5], [0.42, 0.18, 2750 * k, 2200 * k, 0.7]], [1, 0.12]); return finish(room1(t, 1, 0.25, 0.6)); } },
  temple_bell: { g: 0.36, gap: 4, f: () => { const t = new Tape(5.5), f = 196; t.modes(0, [[f * 0.5, 0.35, 5], [f, 1, 5.4], [f * 1.004, 0.6, 5], [f * 1.19, 0.5, 3.4], [f * 1.5, 0.3, 2.6], [f * 2, 0.5, 2.4], [f * 2.52, 0.3, 1.5], [f * 3.01, 0.22, 1.1], [f * 4.1, 0.14, 0.6]]).filt('lp', 1500, 0.6); return finish(room1(t, 2, 0.35, 1)); } },
  build_clank: { g: 0.14, gap: 0.3, v: 3, f: (v) => { const t = new Tape(1.6), r = rand(80 + v); for (let i = 0; i < 1 + v; i++) t.modes(i * (0.31 + 0.05 * r()), clank(r, 410 + 160 * v + 30 * r(), 0.6), 0.6); t.filt('lp', 2400, 0.6); return finish(room1(t, 1.6, 0.6, 1)); } },
  build_pile: { g: 0.2, gap: 0.5, f: () => { const t = new Tape(0.8), r = rand(84); t.tone(0, 0.3, (s) => 70 + 60 * Math.exp(-s * 30), 0.8, { dec: 0.05 }).modes(0, clank(r, 330, 0.5), 0.4).filt('lp', 1700, 0.6); return finish(room1(t, 1.8, 0.55, 1.1)); } },
  wok: { g: 0.2, ref: 5, max: 40, gap: 0.1, v: 3, f: (v) => { const t = new Tape(1.1), r = rand(90 + v); for (let i = 0, s = 0; i < 3 + v; i++, s += 0.12 + 0.1 * r()) t.modes(s, clank(r, 640 + 70 * r(), 0.3 + 0.2 * r()), 0.4 + 0.4 * r()).burst(s, 0.06, r, 'bp', 3000, 0.7, 0.4, 0.003, 0.014); return finish(room1(t, 0.6, 0.2, 0.3)); } },
  spoon: { g: 0.15, ref: 4, max: 25, gap: 0.1, v: 3, f: (v) => { const t = new Tape(1.4), r = rand(95 + v), f = 2650 + 260 * v; for (let i = 0; i < 6 + v; i++) t.modes(i * 0.155 + 0.012 * r(), [[f * (1 + 0.02 * r()), 0.6, 0.12], [f * 1.94, 0.45, 0.08], [f * 2.87, 0.3, 0.05]], 0.5 + 0.5 * r()); return finish(room1(t, 0.5, 0.18, 0.2)); } },
  plates: { g: 0.16, ref: 5, max: 30, gap: 0.1, v: 3, f: (v) => { const t = new Tape(0.8), r = rand(99 + v); for (let i = 0; i < 5; i++) { const f = 1700 + 1500 * r(); t.modes(0.4 * r() ** 1.5, [[f, 0.7, 0.09], [f * 1.62, 0.5, 0.07], [f * 2.4, 0.4, 0.05], [f * 3.3, 0.25, 0.03]], 0.4 + 0.6 * r()); } return finish(room1(t, 0.5, 0.2, 0.2)); } },
  // ---- screens and the radio dial
  ui_tick: { g: 0.13, f: () => { const t = new Tape(0.05); t.modes(0, [[2100, 0.8, 0.028], [3300, 0.35, 0.016]]); return mono(t, 0.8); } },
  shutter: { g: 0.45, f: () => { const t = new Tape(0.22); t.modes(0, [[2600, 0.7, 0.012], [4100, 0.5, 0.01], [900, 0.4, 0.02]]).modes(0.085, [[2100, 0.8, 0.016], [3500, 0.5, 0.012], [700, 0.5, 0.03]]); return mono(t, 0.8); } },
  ui_click: { g: 0.2, f: () => { const t = new Tape(0.09); t.modes(0, [[1250, 0.8, 0.05], [2500, 0.4, 0.03]]).tone(0, 0.05, 420, 0.35, { dec: 0.012 }); return mono(t, 0.8); } },
  ui_open: { g: 0.2, f: () => { const t = new Tape(0.22); t.tone(0, 0.1, (s) => 520 + 2200 * s, 0.6, { h: [1, 0.15], att: 0.008, rel: 0.04 }).tone(0.07, 0.13, 880, 0.6, { h: [1, 0.15], att: 0.006, dec: 0.035 }); return mono(t, 0.8); } },
  ui_close: { g: 0.18, f: () => { const t = new Tape(0.2); t.tone(0, 0.09, 760, 0.6, { h: [1, 0.15], att: 0.006, dec: 0.035 }).tone(0.06, 0.13, (s) => 600 - 1400 * s, 0.6, { h: [1, 0.15], att: 0.01, rel: 0.06 }); return mono(t, 0.8); } },
  hint: { g: 0.18, gap: 0.3, f: () => chime([[0, 84, 0.5], [0.08, 88, 0.6]], 0.4, 0.25) },
  tune: { g: 0.2, f: () => { const t = new Tape(0.75), r = rand(110); t.noise(r, 0.35).filt('bp', (s) => 1500 + 1300 * Math.sin(s * 11), 0.7); t.tone(0.05, 0.6, (s) => 900 + 1500 * Math.sin(s * 9) ** 2, 0.12, { att: 0.03, rel: 0.1 }); t.gain((s) => (0.6 + 0.4 * sin1(s * 7)) * Math.min(1, s * 40) * Math.min(1, (0.74 - s) * 8)); return mono(t, 0.7); } },
} satisfies Record<string, Def>;
export type SfxName = keyof typeof SFX;
export const def = (n: SfxName): Def => SFX[n];

/** Same sounds under friendlier names, so callers need not know which variants exist. */
export const crashFor = (speed: number): SfxName => (speed < 3 ? 'crash_small' : speed < 8 ? 'crash_medium' : 'crash_big');
export const loudness = (speed: number) => clamp(0.25 + speed / 9, 0.25, 1);

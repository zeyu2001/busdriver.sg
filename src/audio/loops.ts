// Sounds that run without end: engine at four speeds, tyres, rain, insects. All made on looping tapes, so there is no seam.
import { Tape, TAU, finish, rand, room, room1, sin1, type Pcm, type Rnd } from './dsp.ts';

/** Crankshaft speeds the diesel loops are made at. engine.ts blends neighbours and bends their pitch in between. */
export const RPMS = [600, 880, 1290, 1890] as const;
const FIRE = [1, 0.8, 1.1, 0.88, 1.05, 0.84]; // six cylinders, no two quite alike: this is what makes the idle lope

/** One four-stroke cycle = two turns = six firings. Whole cycles per loop, so all speeds stay in step with each other. */
function diesel(rpm: number, power: boolean): Pcm {
  const cyc = 120 / rpm, cycles = Math.round(4.2 / cyc), r = rand(rpm + (power ? 1 : 0)), idle = Math.max(0, 1 - (rpm - 600) / 700);
  const push = new Tape(cyc * cycles, true), knock = new Tape(cyc * cycles, true); push.n = knock.n = push.x.length;
  const gap = cyc / 6, width = Math.min(0.0046, gap * 0.26) * (power ? 0.8 : 1), wobble = 0.05 + 0.17 * idle;
  for (let c = 0; c < cycles; c++) for (let k = 0; k < 6; k++) {
    const at = ((c + k / 6) * cyc + (r() - 0.5) * gap * 0.06 * (0.4 + idle) + push.dur) % push.dur, a = FIRE[k] * (1 + (r() - 0.5) * 2 * wobble);
    push.add(at, width * 7, (t) => a * (t / width) * Math.exp(1 - t / width));
    knock.burst(at + 0.0008, 0.016, r, 'hp', 300, 0.7, a * (power ? 1 : 0.62), 0.0003, power ? 0.0032 : 0.0022);
    knock.modes(at + gap * 0.42, [[2700 + 300 * r(), 0.1, 0.006]]); // injector tick
  }
  // Exhaust: pressure pulses shaped by the pipe and the silencer, pushed harder under power.
  // Little is left below 50 Hz on purpose: laptops and phones cannot play it, and it would only eat headroom.
  push.filt('hp', 60, 0.8).level(0.3).drive(power ? 2.6 : 1.5); const ex = push;
  ex.peak(130, 1.2, 0.8).peak(250, 1.6, 2.6).peak(450, 1.8, 3.2).peak(780, 2, power ? 3 : 1.6).filt('lp', power ? 1500 : 950, 0.6).filt('hp', 62, 0.7);
  // Block and cab panels ring with each bang: the diesel clatter.
  const block = knock.copy().filt('bp', 520, 1.8).mix(knock.copy().filt('bp', 1050, 2.4), 0.75).mix(knock.copy().filt('bp', 1750, 3), 0.42).mix(knock.copy().filt('bp', 2900, 2.4), 0.13).filt('lp', 3600, 0.6);
  const turn = rpm / 60, gears = new Tape(push.dur, true); gears.n = push.n;
  for (const [order, g] of [[1, 0.5], [6.5, 0.12], [13, 0.1], [21, 0.06]]) { const w = Math.round(turn * order * push.dur) / push.dur; gears.add(0, gears.dur, (t) => g * sin1(w * t)); }
  const air = new Tape(push.dur, true); air.n = push.n; air.noise(r, 1).filt('bp', power ? 420 + rpm * 0.28 : 340 + rpm * 0.18, 0.8).filt('lp', 2600, 0.6);
  { const f = 6 / cyc; air.gain((t) => 0.72 + 0.28 * sin1(t * f)); } // breath of the intake follows the firing
  const out = ex.level(1).mix(block.level(1), power ? 0.34 + 0.1 * idle : 0.24 + 0.2 * idle).mix(gears.level(1), 0.08).mix(air.level(1), (power ? 0.26 : 0.12) * (rpm / 1300));
  return finish([out.level(0.2).drive(1.2).level(0.2)], Math.min(0.95, 0.2 * peakOver(out)));
}
const peakOver = (t: Tape) => { let m = 0; for (const v of t.x) m = Math.max(m, Math.abs(v)); return m / (t.rms() || 1); };
/** Finish at a fixed loudness instead of a fixed peak, so that beds and engine layers balance by their gains alone. */
const even = (ch: Tape[], rms: number): Pcm => { const r = Math.max(...ch.map((t) => t.rms())); ch.forEach((t) => t.gain(rms / r)); let m = 0; for (const t of ch) m = Math.max(m, peakOver(t) * t.rms()); return finish(ch, Math.min(0.97, m)); };

const pair = (dur: number, f: (t: Tape, r: Rnd, side: number) => void, seed: number, sr?: number) => [0, 1].map((s) => { const t = new Tape(dur, true, sr); f(t, rand(seed + s * 977), s); return t; });
/** Slow periodic wander, never negative: k swells per loop. */
const drift = (dur: number, k: number, ph: number, depth: number) => (t: number) => 1 - depth + depth * (0.5 + 0.32 * Math.sin((TAU * k * t) / dur + ph) + 0.18 * Math.sin((TAU * (k * 2 + 1) * t) / dur + ph * 2.3));

const insects = (dur: number, list: { f: number; rate: number; pulses: number; gap: number; g: number; pan: number; from: number }[], seed: number) => {
  const [L, R] = pair(dur, () => {}, seed), r = rand(seed);
  for (const c of list) { const n = Math.round(dur * c.rate); for (let i = 0; i < n; i++) { if (r() < 0.12) continue; const at = (c.from + i / c.rate + 0.02 * r()) % dur; for (let p = 0; p < c.pulses; p++) for (const [t, g] of [[L, 1 - c.pan], [R, c.pan]] as const) t.tone((at + p * c.gap) % dur, c.gap * 0.72, c.f * (1 - 0.012 * p), c.g * g, { h: [1, 0.12], att: 0.004, rel: c.gap * 0.4 }); } }
  return [L, R];
};

export interface LoopDef { f: () => Pcm }
export const LOOPS = {
  ...(Object.fromEntries(RPMS.flatMap((rpm, i) => [[`eng${i}c`, { f: () => diesel(rpm, false) }], [`eng${i}p`, { f: () => diesel(rpm, true) }]])) as Record<`eng${0 | 1 | 2 | 3}${'c' | 'p'}`, LoopDef>),
  // Made at a middle speed; engine.ts changes the playback rate.
  turbo: { f: () => { const t = new Tape(2, true), r = rand(21); t.noise(r).filt('bp', 3100, 26).level(0.7); t.tone(0, 2, 3100, 0.5, { att: 1e-6, rel: 1e-6 }); const a = new Tape(2, true).noise(r).filt('bp', 4200, 0.8).level(0.22); return even([t.mix(a)], 0.2); } },
  retarder: { f: () => { const t = new Tape(2, true), r = rand(22); t.tone(0, 2, 310, 0.5, { h: [1, 0.55, 0.7, 0.2, 0.28, 0.1], att: 1e-6, rel: 1e-6 }).tone(0, 2, 325, 0.25, { h: [1, 0.3, 0.3], att: 1e-6, rel: 1e-6 }); t.mix(new Tape(2, true).noise(r).filt('bp', 620, 1.6).level(0.35)); return even([t], 0.2); } },
  tyres: { f: () => { const t = new Tape(5, true), r = rand(23); t.noise(r).filt('lp', 900, 0.6); const hum = new Tape(5, true).noise(rand(24)).filt('bp', 185, 5).level(0.7), hi = new Tape(5, true).noise(rand(25)).filt('bp', 1700, 0.7).level(0.3); t.filt('hp', 70, 0.7).level(1).mix(hum).mix(hi).gain(drift(5, 2, 1, 0.3)); return even([t], 0.2); } },
  wetroad: { f: () => { const t = new Tape(4, true).noise(rand(26)).filt('hp', 1700, 0.6).filt('lp', 8200, 0.6), r = rand(27); t.gain(drift(4, 3, 2, 0.35)).level(1); const s = new Tape(4, true); for (let i = 0; i < 220; i++) s.burst(4 * r(), 0.025, r, 'bp', 1800 + 3500 * r(), 1.2, r() ** 2, 0.002, 0.007); return even([t.mix(s.level(0.35))], 0.2); } },
  rattle: { f: () => { const t = new Tape(4.3, true), r = rand(28); for (let i = 0; i < 74; i++) { const s = 4.3 * r(), a = r() ** 2; if (r() < 0.6) t.modes(s, [[1300 + 2400 * r(), a, 0.03], [900 + 900 * r(), a * 0.6, 0.04]]); else for (let k = 0; k < 4; k++) t.modes((s + k * 0.021) % 4.3, [[2100 + 500 * r(), a * 0.5, 0.018]]); } for (let i = 0; i < 7; i++) { const f = 240 + 160 * r(); t.tone(4.3 * r(), 0.25, (u) => f * (1 + 0.5 * u), 0.12, { h: [0.4, 1, 0.6, 0.5, 0.3], att: 0.05, rel: 0.12, vib: 0.05, vibHz: 31 }); } t.mix(new Tape(4.3, true).noise(r).filt('bp', 240, 1).level(0.05)); return even([t], 0.1); } },
  ev_motor: { f: () => { const t = new Tape(1, true); t.tone(0, 1, 420, 0.5, { h: [1, 0.3, 0.12, 0.2, 0, 0.12], att: 1e-6, rel: 1e-6 }).tone(0, 1, 1470, 0.16, { h: [1, 0.2], att: 1e-6, rel: 1e-6 }).tone(0, 1, 427, 0.2, { att: 1e-6, rel: 1e-6 }); t.mix(new Tape(1, true).noise(rand(29)).filt('bp', 900, 1).level(0.05)); return even([t], 0.2); } },
  ev_hum: { f: () => { const t = new Tape(4, true); t.tone(0, 4, 50, 0.5, { h: [0.6, 1, 0.3, 0.6, 0, 0.3, 0, 0.12], att: 1e-6, rel: 1e-6 }).tone(0, 4, 99.5, 0.15, { att: 1e-6, rel: 1e-6 }); t.level(1).mix(new Tape(4, true).noise(rand(30)).filt('bp', 520, 0.6).level(0.75)); return even([t], 0.2); } },
  // ---- places
  city: { f: () => even(pair(10, (t, r, s) => { t.noise(r).filt('lp', 210, 0.6).level(1); const m = new Tape(10, true, t.sr).noise(r).filt('bp', 480, 0.5).level(0.3).gain(drift(10, 1, s * 2, 0.5)); t.mix(m).tone(0, 10, 99, 0.12, { h: [1, 0.6, 0.2], att: 1e-6, rel: 1e-6 }).gain(drift(10, 1, 1 + s, 0.25)); }, 40, 16000), 0.12) },
  traffic: { f: () => even(pair(12, (t, r, s) => { t.noise(r).filt('bp', (u) => 620 + 260 * Math.sin((TAU * u) / 6 + s), 0.55).filt('lp', 2600, 0.6).gain((u) => { let g = 0.35; for (const [c, w, a, p] of [[1.6, 1, 0.9, 0], [4.4, 1.3, 0.7, 1], [7.5, 0.9, 1, 0], [10, 1.2, 0.8, 1]]) { const d = Math.abs(u - c - (p === s ? 0.35 : -0.35)); g += a * Math.exp(-((Math.min(d, 12 - d) / w) ** 2)); } return g; }); }, 42, 16000), 0.12) },
  cicadas: { f: () => { const dur = 9; return even(pair(dur, (t, r, s) => {
    for (const [f, buzz, k, ph, g] of [[4650, 121, 2, 0.4, 1], [5900, 168, 3, 2.1 + s, 0.7], [3700, 92, 1, 4 - s, 0.55]]) { const c = new Tape(dur, true).noise(r).filt('bp', f, 9).level(1), sw = drift(dur, k, ph + s * 0.6, 0.85); c.gain((u) => { const b = 0.5 + 0.5 * sin1(u * buzz); return b * b * sw(u); }); t.mix(c, g); } }, 44), 0.1); } },
  crickets: { f: () => even(insects(8, [
    { f: 4350, rate: 2.5, pulses: 3, gap: 0.032, g: 0.6, pan: 0.25, from: 0 }, { f: 4820, rate: 1.875, pulses: 4, gap: 0.028, g: 0.5, pan: 0.8, from: 0.21 }, { f: 3650, rate: 1.25, pulses: 2, gap: 0.05, g: 0.35, pan: 0.55, from: 0.4 },
    { f: 5450, rate: 3.5, pulses: 2, gap: 0.03, g: 0.22, pan: 0.1, from: 0.1 }, { f: 2350, rate: 0.5, pulses: 5, gap: 0.075, g: 0.2, pan: 0.68, from: 0.9 }], 46), 0.05) },
  water: { f: () => { const dur = 9; return even(pair(dur, (t, r, s) => {
    t.noise(r).filt('bp', 520, 0.6).gain((u) => { let g = 0.12; for (const c of [0.6, 2.5, 4.1, 6.2, 7.6]) { const d = (u - c - s * 0.18 + dur) % dur; g += d < 1.8 ? Math.min(1, d * 5) * Math.exp(-d * 2.6) : 0; } return g; }).level(0.5);
    for (let i = 0; i < 150; i++) { const f = 380 + 900 * r() ** 1.6, at = dur * r(); t.tone(at, 0.09, (u) => f * (1 + 3.2 * u), 0.7 * r() ** 2, { att: 0.003, dec: 0.02 }); } }, 48), 0.09); } },
  rain: { f: () => even(pair(8, (t, r) => { // on leaves and pavement
    t.noise(r).filt('hp', 900, 0.5).filt('lp', 7600, 0.5).gain(drift(8, 2, r() * 6, 0.18)).level(1); const d = new Tape(8, true); for (let i = 0; i < 1500; i++) { const f = 1300 + 3800 * r(); d.modes(8 * r(), [[f, r() ** 3, 0.012 + 0.02 * r()]]); } t.mix(d.level(0.55)); }, 50), 0.13) },
  rainroof: { f: () => even(pair(8, (t, r) => { // on sheet metal overhead, heard from inside the bus
    t.noise(r).filt('bp', 330, 0.6).level(1); const d = new Tape(8, true); for (let i = 0; i < 950; i++) { const a = r() ** 2.4, s = 8 * r(); d.modes(s, [[185 + 90 * r(), a, 0.05], [420 + 260 * r(), a * 0.7, 0.035], [1050 + 700 * r(), a * 0.3, 0.015]]); } t.mix(d.level(0.9)).mix(new Tape(8, true).noise(r).filt('bp', 2400, 0.6).level(0.12)); }, 52), 0.13) },
  crowd: { f: () => { const dur = 9; return even(pair(dur, (t, r, s) => { // a dozen mutterers, no words: wandering vowels under a slow syllable beat
    for (let v = 0; v < 7; v++) { const c = new Tape(dur, true, 16000), f0 = v % 2 ? 175 + 60 * r() : 98 + 35 * r(); let on = 0;
      for (let at = r(); at < dur - 0.3; ) { const d = 0.09 + 0.13 * r(), k = f0 * (0.92 + 0.22 * r()); if (on > 0) { c.tone(at, d, (u) => k * (1 - 0.3 * u), 0.5 + 0.5 * r(), { h: [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.45, 0.4, 0.3, 0.25, 0.2, 0.15], att: 0.02, rel: 0.05 }); at += d + 0.02 + 0.05 * r(); on--; } else { on = 4 + ((8 * r()) | 0); at += 0.35 + 1.1 * r(); } }
      const p1 = 6 * r(), p2 = 6 * r(), a = c.copy().filt('bp', (u) => 520 + 190 * Math.sin((TAU * 23 * u) / dur + p1), 3.5), b = c.filt('bp', (u) => 1350 + 420 * Math.sin((TAU * 17 * u) / dur + p2), 5); t.mix(a.mix(b, 0.6).level(1), 0.5 + 0.5 * r()); }
    t.filt('lp', 2300, 0.6); }, 54, 16000).map((t, i) => room(t, 1.1, 0.6)[i]), 0.1); } },
  kitchen: { f: () => even(pair(7, (t, r) => { // extractor fan, a gas burner and something frying
    t.noise(r).filt('bp', 260, 0.7).level(1).tone(0, 7, 148, 0.25, { h: [1, 0.5, 0.3], att: 1e-6, rel: 1e-6 }); const f = new Tape(7, true).noise(r).filt('hp', 3300, 0.6).level(0.4).gain(drift(7, 2, 1, 0.6)); for (let i = 0; i < 420; i++) f.burst(7 * r(), 0.008, r, 'hp', 3800, 0.7, 1.6 * r() ** 4, 0.0005, 0.0018); t.mix(f); }, 56), 0.09) },
  hush: { f: () => even(pair(6, (t, r) => { t.noise(r).filt('bp', 430, 0.5).gain(drift(6, 1, r() * 6, 0.35)); }, 58, 16000), 0.08) }, // air-con blowers inside the bus
} satisfies Record<string, LoopDef>;
export type LoopName = keyof typeof LOOPS;

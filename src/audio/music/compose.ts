// Harmony and tune writing for the radio. Tunes are worked out from rhythm cells and rules, never copied from anything.
import type { Rnd } from '../dsp.ts';

export interface Chord { root: number; bass: number; pcs: number[]; name: string } // pitch classes 0..11, pcs in order of importance after the root
export type Prog = Chord[][]; // per bar, chords share the bar evenly
export interface N { t: number; d: number; m: number; v: number } // beats from the start of the section, midi note, level

const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const Q: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 10, 7], maj7: [0, 4, 11, 7], m7: [0, 3, 10, 7], '9': [0, 4, 10, 2, 7], m9: [0, 3, 10, 2, 7], maj9: [0, 4, 11, 2, 7], '13': [0, 4, 10, 9, 2], '7b9': [0, 4, 10, 1, 7],
  m7b5: [0, 3, 10, 6], dim: [0, 3, 6, 9], sus4: [0, 5, 7], '7sus': [0, 5, 10, 7], '9sus': [0, 5, 10, 2, 7], sus2: [0, 2, 7], add9: [0, 4, 2, 7], '6': [0, 4, 9, 7], m6: [0, 3, 9, 7], '69': [0, 4, 9, 2, 7], '5': [0, 7],
};
const cache = new Map<string, Prog>();
/** 'Dm9 G13 | Cmaj9' -> chords, moved up by key semitones. Slash = other bass note. */
export function prog(s: string, key: number): Prog {
  const id = key + s; let p = cache.get(id);
  if (!p) cache.set(id, (p = s.split('|').map((bar) => bar.trim().split(/\s+/).map((c) => {
    const m = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(c)!, acc = (x: string) => (x === '#' ? 1 : x === 'b' ? -1 : 0), root = (PC[m[1]] + acc(m[2]) + key + 24) % 12, q = Q[m[3]];
    if (!q) throw new Error('chord ' + c);
    return { root, bass: m[4] ? (PC[m[4]] + acc(m[5]) + key + 24) % 12 : root, pcs: q.map((i) => (root + i) % 12), name: c };
  }))));
  return p;
}
export const chordAt = (p: Prog, beat: number) => { const bar = p[Math.floor(beat / 4) % p.length], i = Math.floor(((beat % 4) / 4) * bar.length + 1e-6); return bar[Math.min(i, bar.length - 1)]; };

/** How a pitch class sits on a chord: 0 chord tone, 1 colour, 2 rubs a semitone above a chord tone, 9 not available. */
function fit(pc: number, c: Chord, scale: number[]) {
  if (c.pcs.includes(pc)) return 0; if (!scale.includes(pc)) return 9;
  if (c.pcs.some((q) => !scale.includes(q) && (Math.abs(q - pc) === 1 || Math.abs(q - pc) === 11))) return 9; // the chord has bent this scale note
  return c.pcs.some((q) => (q + 1) % 12 === pc) ? 2 : 1;
}

export interface TuneOpt { bars: number; cells: string[]; ends: string[]; scale: number[]; prog: Prog; tonic: number; lo: number; hi: number; arc: number; r: Rnd; leap?: number }
const SHAPES = [[0, 0.7, 1, 0.3], [0.9, 0.5, 0.2, 0.5], [0.2, 0.9, 0.6, 0], [0.4, 0.1, 0.6, 1], [1, 0.8, 0.3, 0], [0.1, 0.3, 0.9, 0.7]];
/**
 * Write a tune: two-bar ideas laid out as a b a c. For each idea the cheapest path through the scale is found
 * (steps before leaps, chord notes on strong beats, follow the arc), and a returning idea is asked to keep its shape.
 */
export function tune(o: TuneOpt): N[] {
  const { r, scale, lo, hi } = o, units = o.bars / 2, pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)], out: N[] = [];
  const a = pick(o.cells), rest = o.cells.filter((c) => c !== a), b = pick(rest), d = pick(rest.filter((c) => c !== b)), ends = o.ends.slice(), e1 = pick(ends), e2 = pick(ends.filter((e) => e !== e1).concat(ends.length < 2 ? ends : []));
  const plan = units === 1 ? [e1] : units === 2 ? [a, e1] : units === 4 ? [a, b, a, e1] : Array.from({ length: units }, (_, i) => (i === units - 1 ? e2 : i === 3 ? e1 : i % 4 === 0 || i % 4 === 2 ? (i >= 4 && i % 4 === 2 ? d : a) : b));
  const shapeOf = new Map<string, number[]>(), memory = new Map<string, number[]>(), pitches: number[] = []; for (let m = lo; m <= hi; m++) pitches.push(m);
  let last = Math.round(lo + (hi - lo) * o.arc);
  plan.forEach((cell, u) => {
    const step = 8 / cell.length, notes: N[] = [];
    for (let i = 0; i < cell.length; i++) if (cell[i] === 'x' || cell[i] === 'X') { let k = i + 1; while (cell[k] === '-') k++; notes.push({ t: u * 8 + i * step, d: (k - i) * step, m: 0, v: cell[i] === 'X' ? 1 : 0.78 }); }
    if (!shapeOf.has(cell)) shapeOf.set(cell, pick(SHAPES)); const shape = shapeOf.get(cell)!, old = memory.get(cell), final = u === plan.length - 1, close = cell === e1 || cell === e2;
    let cost = pitches.map((m) => (m === last ? 0.4 : Math.abs(m - last) * 0.12)); const back: number[][] = [];
    notes.forEach((q, i) => {
      const c = chordAt(o.prog, q.t), beat = q.t % 4, strong = beat % 2 === 0 || q.d >= 1.5, u01 = ((q.t - u * 8) / 8) * 3, s0 = Math.floor(u01), lift = shape[s0] + ((shape[s0 + 1] ?? shape[3]) - shape[s0]) * (u01 - s0);
      const aim = lo + (hi - lo) * (o.arc + (lift - 0.5) * 0.55), end = i === notes.length - 1;
      const own = pitches.map((m) => {
        const k = fit(m % 12, c, scale); if (k === 9) return 1e3;
        let x = k === 0 ? 0 : k === 1 ? (strong ? 0.75 : 0.12) : strong || q.d >= 1 ? 3 : 0.5; x += 0.13 * Math.abs(m - aim) + r() * 0.55;
        if (end && close) x += k ? 4 : final ? (m % 12 === o.tonic ? 0 : 1.5) : m % 12 === o.tonic ? 0.8 : 0; return x;
      });
      if (i === 0) { cost = cost.map((x, j) => x + own[j]); return; }
      const want = old && i < old.length ? old[i] - old[i - 1] : null, from: number[] = [];
      cost = pitches.map((m, j) => {
        if (own[j] >= 1e3) { from.push(0); return 1e6; } let best = 1e9, bi = 0;
        for (let p = 0; p < pitches.length; p++) {
          const di = m - pitches[p], ad = Math.abs(di); let x = cost[p] + (ad === 0 ? (notes[i - 1].d <= 0.5 ? 0.42 : 0.75) : ad <= 2 ? 0 : ad <= 4 ? 0.3 : ad === 5 ? 0.65 : ad === 6 ? 3 : ad === 7 ? 1 : ad <= 9 ? 1.9 : ad === 12 ? 2 : 4) * (o.leap ?? 1);
          if (ad > 4 && notes[i - 1].d < 0.5) x += 0.8; if (want !== null) x += 0.42 * Math.abs(di - want); if (x < best) { best = x; bi = p; }
        }
        from.push(bi); return best + own[j];
      });
      back.push(from);
    });
    let j = cost.indexOf(Math.min(...cost)); for (let i = notes.length - 1; i >= 0; i--) { notes[i].m = pitches[j]; if (i) j = back[i - 1][j]; }
    if (!old) memory.set(cell, notes.map((q) => q.m)); if (notes.length) last = notes[notes.length - 1].m; out.push(...notes);
  });
  return out;
}

/** A tune the second time round: a few passing notes, a few held back. Keeps the first note of every two bars. */
export function vary(t: N[], r: Rnd, scale: number[], amount: number): N[] {
  const out: N[] = [];
  t.forEach((q, i) => {
    const nx = t[i + 1]; if (q.t % 8 !== 0 && r() < amount * 0.12 && q.d < 1) return;
    if (nx && q.d >= 1 && r() < amount * 0.5) { const up = nx.m >= q.m ? 1 : -1; let m = nx.m - up; for (let k = 0; k < 3 && !scale.includes(((m % 12) + 12) % 12); k++) m -= up; if (Math.abs(m - q.m) < 9) { out.push({ ...q, d: q.d - 0.5 }, { t: q.t + q.d - 0.5, d: 0.5, m, v: q.v * 0.75 }); return; } }
    out.push({ ...q });
  });
  return out;
}

/** Lay a chord out near the last one, so that the hands move as little as possible. */
export function voicing(c: Chord, prev: number[], n: number, lo: number, hi: number, rootless = true): number[] {
  let pcs = c.pcs.slice(); if (rootless && pcs.length > 3) pcs = pcs.slice(1); while (pcs.length > n) pcs.pop(); for (let i = 0; pcs.length < n; i++) pcs.push(pcs[i]);
  const mid = (lo + hi) / 2; let best: number[] = [], bc = 1e9; const order = (a: number[]): number[][] => (a.length < 2 ? [a] : a.flatMap((x, i) => order(a.filter((_, k) => k !== i)).map((q) => [x, ...q])));
  for (const p of order(pcs)) {
    let m = lo + ((p[0] - lo) % 12 + 12) % 12; const v = [m]; for (let i = 1; i < p.length; i++) { m += ((p[i] - m) % 12 + 12) % 12 || 12; v.push(m); } if (m > hi) continue;
    let x = 0; v.forEach((q, i) => { x += prev.length ? Math.abs(q - (prev[i] ?? prev[prev.length - 1])) : 0; x += Math.abs(q - mid) * 0.06; if (i) { const g = q - v[i - 1]; if (g === 1) x += i === v.length - 1 ? 9 : 2; if (g < 3 && v[i - 1] < 55) x += 4; if (g > 9) x += 2; } });
    if (x < bc) { bc = x; best = v; }
  }
  return best.length ? best : pcs.map((q) => lo + ((q - lo) % 12 + 12) % 12).sort((a, b) => a - b);
}
/** The chord's bass note inside an octave from lo. */
export const low = (pc: number, lo: number) => lo + ((pc - lo) % 12 + 12) % 12;
export const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], penta: [0, 2, 4, 7, 9], minor: [0, 2, 3, 5, 7, 8, 10], harm: [0, 2, 3, 5, 7, 8, 11], dorian: [0, 2, 3, 5, 7, 9, 10], mixo: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], charu: [0, 2, 4, 5, 7, 8, 10], hamsa: [0, 2, 4, 7, 11], bhim: [0, 3, 5, 7, 10] } as const;
export const inKey = (s: readonly number[], key: number) => s.map((x) => (x + key) % 12);

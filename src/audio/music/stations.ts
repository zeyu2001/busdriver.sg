// The five stations: who plays, which songs, and what each player does in a bar.
import { Tape, rand, type Rnd } from '../dsp.ts';
import { low } from './compose.ts';
import { keyOf, type Player, type Sec, type StationInfo, type Style, type Track } from './player.ts';
import { Fm, Pluck, Samp, Saws, Solo } from './synth.ts';

const pick = <T,>(r: Rnd, a: readonly T[]) => a[Math.floor(r() * a.length)];
/** Same choice every bar of a section kind, so that a groove stays put. */
const steady = <T,>(p: Player, k: string, a: readonly T[]) => a[Math.abs((p.tr.title.length * 7 + k.charCodeAt(0) * 3 + p.tr.bpm) | 0) % a.length];
const S = (k: string, bars: number, e: number, p: string, tune?: string, up?: number): Sec => ({ k, bars, e, p, tune, up });
const solos = new WeakMap<Player, Record<string, Solo>>();
const solo = (p: Player, name: string, s: Solo) => { const m = solos.get(p) ?? {}; m[name] = s; solos.set(p, m); p.add(name, s); };
const sing = (p: Player, name: string, w: number, len: number, m: number, v: number, from = 0) => solos.get(p)![name].play(w, Math.round(len * p.sr), m, v, from);
const strum = (p: Player, ch: string, ms: number[], beat: number, v: number, gap: number, o: ConstructorParameters<typeof Pluck>[5], up = false) => { const w = p.time(beat, 0.004); (up ? ms.slice().reverse() : ms).forEach((m, i) => p.add(ch, new Pluck(p.sr, w + Math.round(i * gap * p.sr), m, v * (0.85 + 0.25 * p.r()), p.r, o))); };

// ================================================================ Kopi 98.7: slow, dusty, an erhu that has seen things
const KOPI_BASS = ['r-----r.f---..a-', 'r---....r-o-..a-', 'r-------..r-f-a-', 'r--r----f---r-a-'];
const kopi: Style = {
  id: 'kopi', name: 'Kopi 98.7', freq: '98.7', dj: 'Uncle Boon',
  tracks: [
    { title: 'Kopi Siew Dai at 3am', key: 0, bpm: 76, a: 'Dm9 | G13 | Cmaj9 | Am9', b: 'Fmaj9 | Em7 A7b9 | Dm9 | G13', c: 'Fmaj9 | Fm6 | Em7 | Am9' },
    { title: 'Void Deck Slow Dance', key: 5, bpm: 72, a: 'Cmaj9 | Am9 | Dm9 | G13', b: 'Fmaj9 | Fm6 | Em7 | A7b9', c: 'Dm9 | Em7 | Fmaj9 | G9sus' },
    { title: 'Last Bus Home, Auntie', key: 10, bpm: 80, a: 'Fmaj9 | Em7 | Dm9 | Cmaj9', b: 'Am9 | D9 | Dm9 | G13', c: 'Fmaj9 | G6 | Am9 | Am9' },
    { title: 'Lift Not Working (Walk-Up Mix)', key: 3, bpm: 84, a: 'Am9 | Dm9 | G13 | Cmaj9', b: 'Fmaj9 | Bb9 | Am9 | Am9', c: 'Dm9 | Dm9 | Em7 | E7b9' },
    { title: 'Teh Peng Tears', key: 7, bpm: 74, a: 'Fmaj9 Fm6 | Em7 A7b9 | Dm9 G13 | Cmaj9', b: 'Dm9 | Em7 | Fmaj9 | G9sus', c: 'Am9 | Em7 | Fmaj9 | Cmaj9' },
    { title: 'You Chope My Heart With Tissue', key: 2, bpm: 78, a: 'Cmaj9 | E7b9 | Am9 | Gm7 C9', b: 'Fmaj9 | G13 | Em7 | Am9', c: 'Fmaj9 | Fm6 | Cmaj9 | A7b9' },
    { title: 'Raining but Laundry Outside', key: 8, bpm: 70, a: 'Am9 | Fmaj9 | Dm9 | E7b9', b: 'Fmaj9 | G13 | Cmaj9 | Am9', c: 'Dm9 | Am9 | Bm7b5 | E7b9' },
    { title: 'Block 12, Seventh Floor, Light Still On', key: 1, bpm: 82, a: 'Dm9 | Em7 | Fmaj9 | Em7', b: 'Dm9 | G13 | Em7 | A7b9', c: 'Fmaj9 | Em7 | Dm9 | Cmaj9' },
  ],
  kit: ['kick_soft', 'snare_soft', 'rim', 'hat_soft', 'hat', 'shaker'], desk: { t60: 1.9, damp: 0.5, gain: 1.1, top: 9500 },
  swing: () => 0.585, scale: (t) => keyOf('major', t.key), tonic: (t) => t.key % 12,
  setup(p) {
    const d = p.desk, sr = p.sr;
    d.strip('dust', { g: 0.0978, hp: 500, lp: 6000 }); d.strip('kick', { g: 0.288 }); d.strip('sn', { g: 0.405, rev: 0.16, pan: 0.05 }); d.strip('hat', { g: 0.251, pan: -0.25, rev: 0.05 });
    d.strip('bass', { g: 0.18, lp: 700, duck: 0.25 }); d.strip('keys', { g: 0.118, rev: 0.16, chorus: 0.45, lp: 3200, duck: 0.35, drive: 1.2 }); d.strip('zheng', { g: 0.291, rev: 0.3, dly: 0.35, pan: 0.35, hp: 250 }); d.strip('erhu', { g: 0.238, rev: 0.4, dly: 0.16, pan: -0.12, hp: 220 }); d.strip('air', { g: 0.05, rev: 0.4, lp: 1400, duck: 0.4, chorus: 0.6 });
    solo(p, 'erhu', new Solo(sr, p.r, { wave: 'bow', glide: 0.035, vib: 0.011, vibHz: 5.4, vibAt: 0.22, att: 0.055, rel: 0.09, breath: 0.05 }));
    // Vinyl dust: one seamless strip that never stops.
    const dust = new Tape(6, true, sr), r = rand(3); dust.noise(r, 0.035); for (let i = 0; i < 120; i++) dust.burst(6 * r(), 0.004, r, 'bp', 1500 + 3500 * r(), 0.8, r() ** 3, 0.0002, 0.0007); let k = 0;
    p.add('dust', { wait: 0, run(b, i, n) { for (; i < n; i++) { b[i] += dust.x[k]; if (++k === dust.n) k = 0; } return true; } });
  },
  form: (t, r) => [S('i', 4, 0, t.a), S('A', 8, 1, t.a, 'a'), S('B', 8, 2, t.b, 'b'), S('A', 8, 2, t.a, 'a'), S('C', 8, 0, t.c!, r() < 0.5 ? 'c' : 'solo'), S('B', 8, 3, t.b, 'b'), S('A', 8, 2, t.a, 'solo'), S('B', 8, 3, t.b, 'b'), S('o', 4, 0, t.a)],
  tuneFor: (id) => id === 'a' ? { cells: ['x--xx-x-....xxx-', '.xx-x-x---..x-x-', 'x-xxx---..xxx---', '....x-xxx---x-..'], ends: ['x-xxx-------....', 'xx--x---x-----..'], lo: 60, hi: 77, arc: 0.45 }
    : { cells: ['x---.xxxx-x-x---', 'x-----xxx---....', 'X--xx-x-xxx-----', '.xx-x---xx--x-x-'], ends: ['xxx-x---x-------', 'x--xx-x-x-------'], lo: 64, hi: 81, arc: id === 'c' ? 0.4 : 0.55 },
  bar(p, b) {
    const { sr, r } = p, e = b.e, drums = b.k !== 'i' || b.i >= 2;
    if (drums && !(b.k === 'C' && b.i < 6) && b.k !== 'o') {
      const fill = b.last && r() < 0.7;
      p.drum('kick', 'kick_soft', steady(p, b.k, ['X......x..X.....', 'X.....x...x.....', 'X..x......X...o.', 'X......xX.......']), b.i, 1, 1, 0.004, 0.8);
      p.drum('sn', b.k === 'A' && e < 2 ? 'rim' : 'snare_soft', fill ? '....X..g.g..X.og' : '....X.......X..g', b.i, 1, 1, 0.009); p.drum('hat', e > 2 ? 'hat' : 'hat_soft', steady(p, b.k, ['x.o.x.o.x.o.x.oo', 'x.oox.o.x.o.xgo.', 'xgo.x.ogx.o.x.o.']), b.i, 1, 1, 0.006); if (e > 1) p.drum('hat', 'shaker', 'g.o.g.o.g.o.g.o.', b.i, 0.7);
    }
    if (b.k !== 'i') p.bass(b, b.k === 'C' || b.k === 'o' ? 'r-----------....' : steady(p, b.k + 'b', KOPI_BASS), 33, (w, m, len, v) => p.add('bass', new Fm(sr, w, m, 0.8 * v, len, { ratio: 1, index: 0.9, idec: 0.12, dec: 0.9, rel: 0.05 })));
    // Electric piano: a held chord, then a lazy answer.
    const comp = b.last && b.k === 'o' ? [[0, 4]] : steady(p, b.k + 'k', [[[0, 1.6], [2.5, 1.2]], [[0, 2.4], [2.75, 1]], [[0, 1], [1.5, 2]], [[0.25, 1.5], [2, 1.8]]]);
    for (const [at, len] of comp) p.hand('keys', b, at, 4, 52, 72).forEach((m, i) => p.add('keys', new Fm(sr, p.time(at, 0.004) + Math.round(i * 0.011 * sr), m, 0.62 + 0.16 * r(), p.secsOf(len), { ratio: 1, index: 1.1, idec: 0.45, tine: 0.32, dec: 1.7, rel: 0.12 })));
    if (e >= 2) for (const m of p.hand('air', b, 0, 3, 55, 70)) if (b.i % 2 === 0) p.add('air', new Saws(sr, p.time(0), m, 0.7, p.secsOf(7.4), r, { det: [-9, 8], cut: () => 900, a: 0.9, s: 1, r: 0.9 }));
    // Guzheng: tune of the verses, falling runs elsewhere.
    const zo = { bright: 0.62, t60: 2.6, pick: 0.12, from: 0, vib: 0.12, vibHz: 5, vibAt: 0.3 };
    if (b.k === 'A' && b.lead.length && b.pass === 0) for (const q of b.lead) p.add('zheng', new Pluck(sr, p.time(q.t, 0.006), q.m, 1.9 * q.v, r, { ...zo, from: q.d >= 1 && r() < 0.4 ? -2 : 0 }));
    else if ((b.i % 4 === 3 || b.k === 'i' || b.k === 'o') && b.k !== 'C') { const s = keyOf('penta', p.tr.key), run: number[] = []; for (let m = b.k === 'i' ? 84 : 86; run.length < 6; m--) if (s.includes(m % 12)) run.push(m); (b.k === 'i' ? run.reverse() : run).forEach((m, i) => p.add('zheng', new Pluck(sr, p.time((b.last ? 2 : 2.5) + i * 0.25, 0.008), m, 0.5 + 0.06 * i, r, zo))); }
    if (b.k !== 'A' || b.pass > 0) for (const q of b.lead) sing(p, 'erhu', p.time(q.t, 0.012), p.secsOf(q.d * 0.96), q.m, 0.75 * q.v, q.d >= 1 && r() < 0.5 ? -2 : r() < 0.2 ? 1 : 0);
  },
};

// ================================================================ Rasa FM: dangdut for the hips, keroncong for the heart
const slow = (t: Track) => t.fl === 'keroncong';
const rasa: Style = {
  id: 'rasa', name: 'Rasa FM', freq: '91.6', dj: 'Kak Rosie',
  tracks: [
    { title: 'Goyang Sampai Depot', key: 0, bpm: 126, a: 'Am | Am | Dm | Am | Dm | Am | E7 | Am', b: 'F | G | C | Am | Dm | E7 | Am | E7' },
    { title: 'Cinta Di Perhentian 17', key: 0, bpm: 92, fl: 'keroncong', a: 'C | C | D7 | D7 | G7 | G7 | C | C7', b: 'F | Fm6 | C | A7 | D7 | G7 | C F | C G7' },
    { title: 'Jangan Lupa Tap Keluar', key: 3, bpm: 132, a: 'Am | G | F | E7 | Am | G | F E7 | Am', b: 'Dm | G7 | C | F | Dm | E7 | Am | Am' },
    { title: 'Hujan Di Tingkat Atas', key: 5, bpm: 86, fl: 'keroncong', a: 'C | Am | Dm | G7 | C | A7 | D7 G7 | C', b: 'F | G7 | Em | Am | D7 | D7 | G7 | G7' },
    { title: 'Nasi Padang Extra Sambal', key: 10, bpm: 128, a: 'Am | Am | G | G | F | E7 | Am | Am', b: 'C | G | Dm | Am | F | C | E7 | E7' },
    { title: 'Kerusi Kosong Sebelah Aku', key: 7, bpm: 90, fl: 'keroncong', a: 'C | F | C | G7 | C | F | D7 G7 | C', b: 'Am | E7 | Am | A7 | Dm | D7 | G7 | G7' },
    { title: 'Abang Bas, Tunggu Dulu!', key: 2, bpm: 136, a: 'Am | Dm | G7 | C | F | Dm | E7 | Am', b: 'F | F | C | C | Dm | Am | E7 | E7' },
  ],
  kit: ['dut', 'dang', 'tak', 'tamb', 'te', 'shaker', 'kick', 'crash'], desk: { t60: 1.5, damp: 0.4, gain: 0.97, top: 12500 },
  swing: (t) => (slow(t) ? 0.53 : 0.515), scale: (t) => (slow(t) ? keyOf('major', t.key) : keyOf('minor', t.key + 9)), tonic: (t) => (slow(t) ? t.key : t.key + 9) % 12,
  setup(p) {
    const d = p.desk; d.strip('drum', { g: 0.286, rev: 0.1 }); d.strip('tak', { g: 0.536, rev: 0.14, pan: 0.18 }); d.strip('tamb', { g: 0.422, pan: -0.4, rev: 0.08 }); d.strip('bass', { g: 0.153, lp: 900 }); d.strip('cak', { g: 0.398, pan: 0.42, rev: 0.12, hp: 300 }); d.strip('cuk', { g: 0.469, pan: -0.38, rev: 0.12, hp: 220 });
    d.strip('gtr', { g: 0.319, pan: 0.3, rev: 0.14, chorus: 0.4, hp: 260 }); d.strip('str', { g: 0.105, rev: 0.3, chorus: 0.5, hp: 250, lp: 4200 }); d.strip('suling', { g: 0.248, rev: 0.34, dly: 0.16, pan: -0.08 }); d.strip('biola', { g: 0.19, rev: 0.36, dly: 0.1, pan: 0.15, hp: 220 }); d.strip('mando', { g: 0.291, rev: 0.22, dly: 0.2, pan: 0.2, hp: 250 });
    solo(p, 'suling', new Solo(p.sr, p.r, { wave: 'pipe', glide: 0.018, vib: 0.013, vibHz: 5.8, vibAt: 0.16, att: 0.022, rel: 0.05, breath: 0.16 })); solo(p, 'biola', new Solo(p.sr, p.r, { wave: 'bow', glide: 0.028, vib: 0.01, vibHz: 6, vibAt: 0.14, att: 0.05, rel: 0.08, breath: 0.03 }));
  },
  form: (t) => slow(t) ? [S('i', 4, 1, t.b.split('|').slice(4).join('|'), 'c'), S('A', 8, 1, t.a, 'a'), S('A', 8, 2, t.a, 'a'), S('B', 8, 2, t.b, 'b'), S('A', 8, 2, t.a, 'a'), S('C', 8, 1, t.a, 'solo'), S('B', 8, 3, t.b, 'b'), S('A', 8, 3, t.a, 'a'), S('o', 4, 0, 'C F | C G7 | C | C')]
    : [S('i', 8, 2, t.a, 'c'), S('A', 8, 1, t.a, 'a'), S('A', 8, 2, t.a, 'a'), S('B', 8, 3, t.b, 'b'), S('I', 8, 2, t.a, 'c'), S('A', 8, 2, t.a, 'a'), S('B', 8, 3, t.b, 'b'), S('C', 8, 2, t.a, 'solo'), S('B', 8, 3, t.b, 'b'), S('A', 8, 2, t.a, 'a'), S('o', 4, 1, 'Am | Dm | E7 | Am')],
  tuneFor: (id, t) => slow(t) ? { cells: ['x--xx-x-x-xxx---', 'x---xxx-x---x-xx', '.xxxx-x-x---xxx-', 'x-x-x--xxxx-x---'], ends: ['xxx-x-x-x-------', 'x--xx-x-x-------'], lo: 64, hi: 83, arc: id === 'b' ? 0.62 : 0.45 }
    : id === 'c' ? { cells: ['x-xxx-x-x-x-xxx-x-x-x-x-x---x-x-', 'xxx-xxx-x-x-x---xxx-x-x-x-x-x---', 'x-x-x-xxx-x-x-x-xxxxx-x-x---....'], ends: ['xxx-xxx-x-x-x---x-------x---....', 'x-x-xxx-x-x-x---x-----------....'], lo: 69, hi: 86, arc: 0.55 }
    : { cells: ['..x-x-x-x--xx---..x-x-x-x-------', 'x-x-x---x-x-xxx-x-------..x-x-x-', '..x-xxx-x-x-x---x---x-x-x-------', 'x---x-x-x-xxx---..x-x-x-x---x---'], ends: ['..x-x-x-x-x-x---x---------------', 'x-x-xxx-x---x---x-----------....'], lo: 62, hi: 79, arc: id === 'b' ? 0.65 : 0.42 },
  bar(p, b) {
    const { sr, r } = p, e = b.e, end = b.k === 'o' && b.last;
    /** Cengkok: flick to the note above and back before settling. */
    const flick = (who: string, q: { t: number; d: number; m: number; v: number }, chance: number) => { const w = p.time(q.t, 0.006), len = p.secsOf(q.d * 0.93), s = b.scale; if (q.d >= 1 && r() < chance) { let u = q.m + 1; while (!s.includes(u % 12)) u++; const g = 0.055; sing(p, who, w, g, q.m, q.v * 0.8, -1); sing(p, who, w + g * sr, g, u, q.v * 0.8); sing(p, who, w + 2 * g * sr, len - 2 * g, q.m, q.v * 0.8); } else sing(p, who, w, len, q.m, q.v * 0.8, r() < 0.25 ? -1 : 0); };
    if (slow(p.tr)) {
      if (end) { strum(p, 'cuk', p.hand('cuk', b, 0, 4, 60, 76, false), 0, 0.9, 0.05, { bright: 0.55, t60: 1.8 }); p.add('bass', new Fm(sr, p.time(0), low(p.tr.key % 12, 33), 0.8, 3, { index: 0.7, dec: 1.5 })); return; }
      const cuk = p.hand('cuk', b, 0, 3, 60, 76, false);
      '0.2.1.2.0.2.1.2.'.split('').forEach((c, i) => { if (c === '.') return; const ms = p.hand('cuk', b, i / 4, 3, 60, 76, false); p.add('cuk', new Pluck(sr, p.time(i / 4, 0.005), ms[+c] ?? cuk[0], i % 4 ? 0.62 : 0.85, r, { bright: 0.42, t60: 0.7, pick: 0.25 })); });
      '..x.xx.x..x.xxox'.split('').forEach((c, i) => { if (c !== '.' && e > 0) strum(p, 'cak', p.hand('cak', b, i / 4, 3, 67, 82, false), i / 4, c === 'x' ? 0.55 : 0.35, 0.006, { bright: 0.8, t60: 0.28, len: 0.12 }, i % 2 === 1); });
      p.bass(b, 'r-------f-----a-', 33, (w, m, len, v) => p.add('bass', new Fm(sr, w, m, v, len, { index: 0.8, idec: 0.1, dec: 1, rel: 0.08 })));
      if (e > 1) p.bass(b, steady(p, 'cel', ['r..r.o.f..r.f.oa', 'r.or..f.r.rf..o.']), 45, (w, m, _l, v) => p.add('drum', new Pluck(sr, w, m, 1.15 * v, r, { bright: 0.2, t60: 0.32, pick: 0.3 }))); // plucked cello, played like a drum
      if (e > 1) p.drum('tamb', 'shaker', 'g.o.g.o.g.o.g.o.', b.i);
      const lead = b.k === 'B' || b.k === 'C' ? 'biola' : 'suling'; for (const q of b.lead) flick(lead, q, 0.45);
      if (e > 2) for (const m of p.hand('str', b, 0, 3, 60, 76)) p.add('str', new Saws(sr, p.time(0), m, 0.6, p.secsOf(3.9), r, { det: [-7, 7], cut: () => 2000, a: 0.25, s: 1, r: 0.3 }));
      return;
    }
    if (end) { p.drum('drum', 'dut', 'X...............', 0); p.drum('tamb', 'crash', 'x...............', 0); strum(p, 'gtr', p.hand('gtr', b, 0, 4, 57, 74, false), 0, 0.9, 0.02, { bright: 0.7, t60: 2 }); p.add('bass', new Fm(sr, p.time(0), low((p.tr.key + 9) % 12, 33), 1, 2, { index: 1 })); return; }
    const fill = b.last || (b.i % 4 === 3 && r() < 0.4);
    // "Dang" on four, "dut" on one: the drum that names the music.
    p.drum('drum', 'dut', fill ? 'X.....x...x.x.xx' : steady(p, 'd', ['X.......x......x', 'X.....x.......x.', 'X.......x.x.....']), b.i, 1, 1, 0.003); p.drum('drum', 'dang', fill ? '....x.xx.x.x.x..' : '......o.....X.o.', b.i, 0.85, 1, 0.003);
    p.drum('tak', 'tak', fill ? 'x.xxx..x..xxxxxx' : steady(p, 't', ['..x.xgx...x.xgx.', '..x.x.xg..x.x.xg', '..xgx.x...xgx.x.']), b.i, 1, 1, 0.003); p.drum('tamb', 'tamb', e > 1 ? 'o.g.x.g.o.g.x.gg' : '....x.......x...', b.i); if (b.i === 0 && e > 2) p.drum('tamb', 'crash', 'o...............', 0);
    p.bass(b, fill ? 'r-..r-f-r-r-f-a-' : steady(p, 'b', ['r---..r-f---..a-', 'r-..r-o-f-..f-a-', 'r---r-..f-f-..a-']), 33, (w, m, len, v) => p.add('bass', new Fm(sr, w, m, v, len, { index: 1.3, idec: 0.09, dec: 0.7, rel: 0.05 })));
    for (const at of e > 1 ? [0.5, 1, 1.5, 2.5, 3, 3.5] : [1, 3]) strum(p, 'gtr', p.hand('gtr', b, at, 3, 60, 76, false), at, at % 1 ? 0.5 : 0.72, 0.005, { bright: 0.6, t60: 0.7, len: 0.13 }, at % 1 > 0);
    if (e > 1) for (const m of p.hand('str', b, 0, 3, 60, 77)) p.add('str', new Saws(sr, p.time(0), m, 0.55, p.secsOf(3.7), r, { det: [-8, 8], cut: () => 2300, a: 0.12, s: 0.9, r: 0.2 }));
    if (b.k === 'i' || b.k === 'I') for (const q of b.lead) { sing(p, 'biola', p.time(q.t, 0.003), p.secsOf(q.d * 0.85), q.m, 0.7 * q.v); p.add('mando', new Pluck(sr, p.time(q.t), q.m, 0.75, r, { bright: 0.8, t60: 0.9 })); }
    else if (b.k === 'C') for (const q of b.lead) p.add('mando', new Pluck(sr, p.time(q.t, 0.004), q.m, q.v, r, { bright: 0.85, t60: 1.4, from: q.d >= 1 ? -1 : 0, vib: 0.18, vibHz: 6 }));
    else { for (const q of b.lead) flick('suling', q, 0.6); if (e > 2 && b.i % 2 === 1) p.hand('str', b, 2, 3, 60, 77).forEach((m, i) => p.add('mando', new Pluck(sr, p.time(2.5 + i * 0.25), m + 12, 0.5, r, { bright: 0.8, t60: 0.7 }))); }
  },
};

// ================================================================ Hawker Hits 95: school-corridor guitar songs that found a drum machine
const hawker: Style = {
  id: 'hawker', name: 'Hawker Hits 95', freq: '95.0', dj: 'Mei Mei Lim',
  tracks: [
    { title: 'Neon Over Newton', key: 0, bpm: 108, a: 'Fmaj9 | Em7 | Dm9 | Cmaj9', b: 'Fmaj9 | G13 | Em7 | Am9 | Dm9 | G13 | Cmaj9 | C9', c: 'Abmaj7 | Bb6 | Gm7 | Cm7 | Abmaj7 | Bb6 | Dm9 | G9sus' },
    { title: 'Tray Return Love Song', key: 7, bpm: 102, a: 'Cmaj9 | Em7 | Fmaj9 | G9sus', b: 'Fmaj9 | E7 | Am9 | C9 | Fmaj9 | G13 | Cmaj9 | G9sus', c: 'Am9 | Em7 | Fmaj9 | Cmaj9 | Am9 | D9 | Dm9 | G9sus' },
    { title: 'Your Umbrella, My Heart', key: 2, bpm: 112, a: 'Cmaj9 | Am9 | Dm9 | G13', b: 'Am9 | D9 | Dm9 | G13 | Em7 | A7b9 | Dm9 | G13', c: 'Fmaj9 | Fm6 | Em7 | Am9 | Fmaj9 | Fm6 | Dm9 | G9sus' },
    { title: 'Satay by the Expressway', key: 9, bpm: 116, a: 'Am9 | Fmaj9 | G6 | Em7', b: 'Fmaj9 | G6 | Am9 | Am9 | Dm9 | Em7 | Fmaj9 | G9sus', c: 'Dm9 | G13 | Cmaj9 | Fmaj9 | Bm7b5 | E7 | Am9 | A7' },
    { title: 'Extra Chilli, Less Regret', key: 4, bpm: 106, a: 'Dm9 | G13 | Cmaj9 | Am9', b: 'Fmaj9 | Em7 A7b9 | Dm9 G13 | Cmaj9 | Fmaj9 | Em7 A7b9 | Dm9 | G9sus', c: 'Abmaj7 | Gm7 | Fm9 | Bb9 | Abmaj7 | Gm7 | Dm9 | G13' },
    { title: 'Queue First, Then See What They Selling', key: 5, bpm: 118, a: 'Cmaj9 | Fmaj9 | Cmaj9 | Fmaj9', b: 'Dm9 | Em7 | Fmaj9 | G6 | Dm9 | Em7 | Fmaj9 | G9sus', c: 'Am9 | Gm7 C9 | Fmaj9 | Fm6 | Am9 | Gm7 C9 | Fmaj9 | G9sus' },
    { title: 'Seventeen at the Library Steps', key: 10, bpm: 98, a: 'Cmaj9 | G/B | Am9 | Em7', b: 'Fmaj9 | Cmaj9 | Dm9 | G6 | Fmaj9 | E7 | Am9 | G9sus', c: 'Fmaj9 | G6 | Em7 | Am9 | Dm9 | Em7 | Fmaj9 | G9sus' },
  ],
  kit: ['kick', 'snare', 'hat', 'hat_open', 'clap', 'tom', 'crash', 'shaker', 'rim'], desk: { t60: 1.7, damp: 0.35, gain: 1.12, top: 13500 },
  swing: () => 0.535, scale: (t) => keyOf('major', t.key), tonic: (t) => t.key % 12,
  setup(p) {
    const d = p.desk; d.strip('kick', { g: 0.274 }); d.strip('sn', { g: 0.329, rev: 0.2 }); d.strip('hat', { g: 0.237, pan: 0.22 }); d.strip('perc', { g: 0.14, pan: -0.3, rev: 0.2 }); d.strip('bass', { g: 0.179, duck: 0.15 }); d.strip('ep', { g: 0.0684, chorus: 0.5, rev: 0.16, duck: 0.2, pan: -0.15 }); d.strip('gtr', { g: 0.185, pan: 0.36, rev: 0.16, hp: 180 }); d.strip('gtr2', { g: 0.226, pan: -0.42, rev: 0.16, hp: 220 });
    d.strip('str', { g: 0.065, chorus: 0.6, rev: 0.32, duck: 0.35, hp: 260 }); d.strip('brass', { g: 0.0891, rev: 0.22, pan: 0.1, hp: 200 }); d.strip('lead', { g: 0.189, rev: 0.26, dly: 0.24, hp: 250 }); d.strip('bell', { g: 0.06, rev: 0.4, dly: 0.35, pan: 0.3 });
    solo(p, 'lead', new Solo(p.sr, p.r, { wave: 'synth', glide: 0.022, vib: 0.008, vibHz: 5.7, vibAt: 0.24, att: 0.012, rel: 0.06, breath: 0 }));
  },
  form: (t, r) => { const up = r() < 0.55 ? 2 : 0; return [S('i', 8, 1, t.a), S('A', 8, 1, t.a, 'a'), S('A', 8, 1, t.a, 'a'), S('B', 8, 3, t.b, 'b'), S('I', 4, 2, t.a), S('A', 8, 2, t.a, 'a'), S('B', 8, 3, t.b, 'b'), S('C', 8, 2, t.c!, r() < 0.5 ? 'solo' : 'c'), S('B', 8, 3, t.b, 'b', up), S('B', 8, 3, t.b, 'b', up), S('o', 4, 1, t.a, undefined, up)]; },
  tuneFor: (id) => id === 'a' ? { cells: ['..x-x-x-x-x---x-x---x-x-x-------', 'x-x-x-x---x-x-x-..x-x-x---------', '..xxx-x-x---x-x-x-x-x-------x-x-', 'x---x-x-x-x-x-x-x-------....x-x-'], ends: ['..x-x-x-x-x-x-x-x---------------', 'x-x-x-x-x---x---x-----------....'], lo: 60, hi: 76, arc: 0.42 }
    : { cells: ['x-----x-----x-x-x-----x-x-------', 'x-----x-x-x-x---x-----x-----x-x-', '..x-x---x-----x-x-x-x-------x-x-', 'X--x--x---x-x-x-X--x--x---------'], ends: ['x-----x-x-x---x-x---------------', 'x--x--x---x--x--x---------------'], lo: 65, hi: 82, arc: 0.55 },
  bar(p, b) {
    const { sr, r } = p, e = b.e, end = b.k === 'o' && b.last, fill = b.last && !end, beat = !(b.k === 'i' && b.i < 4) && !(b.k === 'A' && b.pass === 0 && b.i < 0);
    const gopt = { bright: 0.58, t60: 2.2, pick: 0.2 }, gv = p.hand('gtr', b, 0, 4, 55, 74);
    if (end) { strum(p, 'gtr', gv, 0, 0.8, 0.035, gopt); p.add('bass', new Fm(sr, p.time(0), low((p.chord(b, 0).bass + b.up) % 12, 33), 0.8, 3, { index: 0.8, dec: 1.4 })); return; }
    if (beat) {
      p.drum('kick', 'kick', e > 2 ? steady(p, 'k', ['X.....x.X.x.....', 'X..x....X.x.....', 'X.....xxX.......']) : 'X.......X.x.....', b.i, 1, 1, 0.002, 0.7); p.drum('sn', e === 1 ? 'rim' : 'snare', fill ? '....X..o....X.xx' : '....X.......X..g', b.i, e === 1 ? 1.2 : 1, 1, 0.003); if (e > 2) p.drum('sn', 'clap', '....x.......x...', b.i, 0.6);
      p.drum('hat', 'hat', 'x.o.xgo.x.o.xgog', b.i, 1, 1, 0.003); if (e > 1) p.drum('hat', 'hat_open', '..o...o...o...o.', b.i, 0.6); if (fill && e > 1) [0, 1, 2, 3].forEach((i) => p.add('perc', new Samp(p.time(3 + i / 4), p.kit.tom, 0.8, 1.7 - i * 0.22))); if (b.i === 0 && e > 1) p.drum('perc', 'crash', 'o...............', 0, 0.6);
      p.bass(b, e > 1 ? steady(p, 'b' + b.k, ['r..r..o.r-.r..f.', 'r-.ro.r.f-.ro.a.', 'r-.r..o.r-o.f-a-', 'r.r-..ror-..o.a.']) : 'r-----r-r---f-a-', 33, (w, m, len, v, c) => p.add('bass', new Saws(sr, w, m, 0.85 * v, len, r, { sub: 0.8, cut: (t, vel) => 260 + (c === 'o' ? 2300 : 1250) * vel * Math.exp(-t * 13), q: 1.5, a: 0.004, d: 0.28, s: 0.5, r: 0.06 })));
    }
    // Two acoustic guitars: one picks, one strums. This is the xinyao half.
    if (e < 3) '0213121302131232'.split('').forEach((c, i) => { if (i % 2 === 0 || (e > 1 && i % 4 === 3)) { const ms = p.hand('gtr', b, i / 4, 4, 55, 74); p.add('gtr', new Pluck(sr, p.time(i / 4, 0.005), ms[+c] ?? ms[0], i % 4 ? 0.6 : 0.82, r, gopt)); } });
    else [[0, 0.8], [0.75, 0.5], [1, 0.75], [1.5, 0.55], [2.25, 0.5], [2.5, 0.7], [3, 0.75], [3.5, 0.55]].forEach(([at, v], i) => strum(p, 'gtr', p.hand('gtr', b, at, 4, 55, 74), at, v, 0.009, { bright: 0.66, t60: 1, len: 0.3 }, i % 2 === 1));
    if (b.k === 'A' && b.i % 2 === 1) strum(p, 'gtr2', p.hand('gtr', b, 2, 4, 55, 74).map((m) => m + 12), 2, 0.5, 0.03, gopt);
    // City-pop half: glassy piano pushes, strings, brass answers.
    if (e > 1 || b.k === 'i') for (const [at, len] of steady(p, 'e' + b.k, [[[0, 0.5], [0.75, 0.6], [1.75, 0.4], [2.5, 1.2]], [[0.5, 0.4], [1.5, 0.9], [2.75, 1]], [[0, 0.8], [1.5, 0.4], [2.25, 0.4], [3, 0.8]]])) for (const m of p.hand('ep', b, at, 4, 57, 76)) p.add('ep', new Fm(sr, p.time(at, 0.004), m, 0.7 + 0.12 * r(), p.secsOf(len), { ratio: 1, index: 0.9, idec: 0.3, tine: 0.75, dec: 1.2, rel: 0.07 }));
    if (e > 1) for (const m of p.hand('str', b, 0, 3, 62, 80)) p.add('str', new Saws(sr, p.time(0), m, 0.6, p.secsOf(3.95), r, { det: [-10, 0, 9], cut: () => 2600, a: 0.18, s: 1, r: 0.35 }));
    if ((b.k === 'B' && b.i % 4 === 3) || b.k === 'I') for (const [at, len] of [[2, 0.3], [2.75, 0.3], [3.5, 0.5]]) for (const m of p.hand('brass', b, at, 3, 60, 76)) p.add('brass', new Saws(sr, p.time(at), m, 0.85, p.secsOf(len), r, { det: [-6, 6], cut: (t, v) => 700 + 3400 * v * (1 - Math.exp(-t * 45)) * Math.exp(-t * 3), a: 0.012, s: 0.8, r: 0.08, bend: -1 }));
    if (b.k === 'A') for (const q of b.lead) { p.add('gtr2', new Pluck(sr, p.time(q.t, 0.004), q.m + 12, 2.3 * q.v, r, { bright: 0.5, t60: 1.9, from: q.d >= 1 && r() < 0.3 ? -2 : 0, vib: 0.08 })); if (b.pass > 0) sing(p, 'lead', p.time(q.t, 0.004), p.secsOf(q.d * 0.9), q.m, 0.42 * q.v); }
    else for (const q of b.lead) { sing(p, 'lead', p.time(q.t, 0.003), p.secsOf(q.d * 0.92), q.m, 0.7 * q.v, q.d >= 1 && r() < 0.3 ? -1 : 0); if (b.k === 'B' && b.pass > 0 && q.d >= 1) p.add('bell', new Fm(sr, p.time(q.t), q.m + 12, 0.5, 1, { ratio: 3.5, index: 0.8, idec: 0.2, dec: 0.9 })); }
  },
};

// ================================================================ Tabla Lane 96.8: eight-beat cycles over a sub-bass
const RAGA: Record<string, [Parameters<typeof keyOf>[0], number]> = { dorian: ['dorian', 0], mixo: ['mixo', 0], lydian: ['lydian', 0], charu: ['charu', 0], hamsa: ['hamsa', 0], bhim: ['bhim', 0] };
/** Strokes: D dha (both hands), N na, T tin, i te, k ke, g ge, H dhin (ge + tin). Sixteen sixteenths. */
const THEKA = ['D.gkN.i.N.kiH.N.', 'D.i.g.N.k.T.H.ik', 'H.H.D.ikT.T.N.ik', 'D.kiN.gkN.kiD.gi'], TIHAI = 'DikD.NDikD.NDikD'; // a tihai says its phrase three times to land on the next one
const tabla: Style = {
  id: 'tabla', name: 'Tabla Lane 96.8', freq: '96.8', dj: 'DJ Vela',
  tracks: [
    { title: 'Serangoon Bassline', key: 2, bpm: 104, fl: 'dorian', a: 'Cm7 | Cm7 | F9 | Cm7', b: 'Bb6 | F9 | Cm9 | Cm9', c: 'Ebmaj7 | F9 | Cm7 | Bb6' },
    { title: 'Ghee Thosai Groove', key: 0, bpm: 98, fl: 'mixo', a: 'C | Bb6 | F/C | C', b: 'Gm7 | F | C | C', c: 'Dm7 | F | Gm7 | Bb6' },
    { title: 'Murukku Machine', key: 4, bpm: 112, fl: 'bhim', a: 'Cm7 | Cm7 | Bb | Cm7', b: 'Eb | Bb | F7sus | Cm7', c: 'Eb | F7sus | Gm7 | Bb' },
    { title: 'Two Prata One Egg', key: 10, bpm: 106, fl: 'hamsa', a: 'C | G/B | Em7 | C', b: 'Cmaj7 | G | Em7 | G', c: 'Em7 | Cmaj7 | G | G' },
    { title: 'Teh Tarik Drop', key: 5, bpm: 110, fl: 'lydian', a: 'Cmaj9 | D/C | Cmaj9 | Em7', b: 'Am9 | D9 | Gmaj7 | Cmaj9', c: 'Em7 | D | Cmaj9 | Cmaj9' },
    { title: 'Jasmine Garland Subwoofer', key: 7, bpm: 96, fl: 'charu', a: 'C7 | Fm/C | C7 | Bb', b: 'Fm | C/E | Bb | C', c: 'Fm | Abmaj7 | Bb | C' },
    { title: 'Bus Lane Till 8pm', key: 9, bpm: 115, fl: 'dorian', a: 'Cm9 | Bb6 | Cm9 | F9', b: 'Ebmaj7 | Bb6 | F9 | Cm7', c: 'Gm7 | F | Ebmaj7 | Bb6' },
  ],
  kit: ['na', 'tin', 'te', 'ke', 'ge', 'kick', 'clap', 'hat', 'hat_open', 'shaker', 'crash'], desk: { t60: 2.1, damp: 0.35, gain: 0.81, top: 13500 },
  swing: () => 0.52, scale: (t) => keyOf(RAGA[t.fl!][0], t.key), tonic: (t) => t.key % 12,
  setup(p) {
    const d = p.desk; d.strip('drone', { g: 0.151, rev: 0.3, duck: 0.3, chorus: 0.4, hp: 90 }); d.strip('dayan', { g: 0.597, rev: 0.16, pan: 0.16 }); d.strip('bayan', { g: 0.32, rev: 0.06, pan: -0.12 }); d.strip('kick', { g: 0.36 }); d.strip('top', { g: 0.221, pan: -0.25, rev: 0.12 }); d.strip('sub', { g: 0.115, duck: 0.55, lp: 600 }); d.strip('pad', { g: 0.0911, chorus: 0.6, rev: 0.35, duck: 0.65, hp: 180 }); d.strip('veena', { g: 0.597, rev: 0.26, dly: 0.24, pan: -0.06, hp: 130 }); d.strip('arp', { g: 0.151, dly: 0.4, rev: 0.25, duck: 0.4, pan: 0.35, hp: 300 });
  },
  form: (t) => [S('i', 4, 0, t.a), S('A', 8, 1, t.a, 'a'), S('A', 8, 2, t.a, 'a'), S('B', 8, 3, t.b, 'b'), S('C', 8, 0, t.c!, 'solo'), S('A', 8, 2, t.a, 'a'), S('B', 8, 3, t.b, 'b'), S('D', 8, 2, t.c!, 'c'), S('B', 8, 3, t.b, 'b'), S('A', 8, 3, t.a, 'solo'), S('o', 4, 0, t.a)],
  tuneFor: (id) => ({ cells: id === 'b' ? ['x-----x-x---x---x-x-x-x-x-------', 'x---x-x-x-----x-x---x-x-x-------', 'X--x--x-x---x-x-X--x--x-x-------'] : ['x-----x-xxx-x---....x-x-xxx-x---', 'x-x-xxx-x-------x-xxx-x-x-------', '..x-xxx-x-x-x-------x-x-x---x-x-', 'x---xxx-x-x-x---x-------..x-xxx-'], ends: ['x-x-xxx-x-x-x---x---------------', 'xxx-x-x-xxx-x-x-x---------------'], lo: id === 'b' ? 60 : 55, hi: id === 'b' ? 79 : 74, arc: id === 'b' ? 0.55 : 0.45 }),
  bar(p, b) {
    const { sr, r } = p, e = b.e, sa = low(p.tr.key % 12, 48), tr = Math.pow(2, (((p.tr.key + 5) % 12) - 5) / 12), end = b.k === 'o' && b.last;
    // Tanpura: fifth, octave, octave, root, round and round, whatever else happens.
    if (!end) [[0, sa + 7], [1, sa + 12], [2, sa + 12], [3, sa]].forEach(([at, m]) => p.add('drone', new Pluck(sr, p.time(at, 0.02), m, 0.8, r, { bright: 0.75, t60: 5, pick: 0.08, buzz: 0.1, len: 4 })));
    const pat = end ? 'D...............' : b.last ? TIHAI : b.k === 'i' ? 'D.......N.......' : b.k === 'C' ? THEKA[(b.i >> 1) % 4] : b.i % 4 === 3 ? pick(r, THEKA) : steady(p, b.k, THEKA);
    if (b.k !== 'i' || b.i > 1) [...pat].forEach((c, i) => {
      if (c === '.') return; const w = p.time(i / 4, 0.004), v = (i % 4 === 0 ? 0.95 : 0.68) * (0.9 + 0.2 * r()), hit = (ch: string, n: string, g: number, rate = 1) => p.add(ch, new Samp(w, p.kit[n], v * g, rate));
      if (c === 'D' || c === 'N') hit('dayan', 'na', 0.9, tr); if (c === 'T' || c === 'H') hit('dayan', 'tin', 0.8, tr); if (c === 'i') hit('dayan', 'te', 0.55); if (c === 'k') hit('bayan', 'ke', 0.45); if (c === 'D' || c === 'H' || c === 'g') hit('bayan', 'ge', c === 'g' ? 0.65 : 0.9, 0.94 + 0.12 * r());
    });
    if (e > 1 && !(b.last && e > 2)) { p.drum('kick', 'kick', e > 2 ? 'X...X...X...X...' : 'X.......X.....o.', b.i, 0.9, 1, 0.001, 1); p.drum('top', 'hat', '..x...x...x...xg', b.i, 0.9); p.drum('top', 'shaker', 'g.o.g.o.g.o.g.o.', b.i, 1.1); if (e > 2) p.drum('top', 'clap', '....x.......x...', b.i, 1.5); if (b.i === 0) p.drum('top', 'crash', 'x...............', 0, 1); }
    if (e > 0) p.bass(b, b.last ? 'r-------........' : e > 2 ? steady(p, 's', ['r--r--r-..r-r-o-', 'r-..r-r-..r-o-r-', 'r--r--o-r--r--f-']) : steady(p, 'q', ['r-------..r-r---', 'r-----r-----f---']), 31, (w, m, len, v) => p.add('sub', new Saws(sr, w, m, v, len, r, { sub: 1.5, cut: (t) => 190 + 520 * Math.exp(-t * 9), q: 1, a: 0.006, d: 0.5, s: 0.8, r: 0.06 })));
    if (b.k !== 'i') for (const m of p.hand('pad', b, 0, 4, 55, 74)) p.add('pad', new Saws(sr, p.time(0), m, 0.6, p.secsOf(3.9), r, { det: [-11, 0, 10], cut: (t) => (e > 2 ? 2200 : 1100) + 500 * Math.sin(t * 1.3), q: 0.9, a: 0.2, s: 1, r: 0.5 }));
    if (e > 2) { const ms = p.hand('arp', b, 0, 4, 67, 84); for (let i = 0; i < 16; i += 1) if ('x.xx.xx.x.xx.x.x'[i] === 'x') p.add('arp', new Saws(sr, p.time(i / 4), ms[(i * 3) % ms.length], 0.6, 0.09, r, { cut: (t) => 600 + 3200 * Math.exp(-t * 24), q: 2, a: 0.003, d: 0.08, s: 0.2, r: 0.05, sq: 0.5 })); }
    // Veena: slides up into notes and shakes the long ones.
    for (const q of b.lead) { const long = q.d >= 1; p.add('veena', new Pluck(sr, p.time(q.t, 0.004), q.m, 1.05 * q.v, r, { bright: 0.5, t60: long ? 3.4 : 2, pick: 0.14, len: Math.max(0.3, p.secsOf(q.d) + 0.1), from: r() < (long ? 0.6 : 0.25) ? pick(r, [-2, -1, 2]) : 0, slide: 0.045, vib: long ? 0.38 : 0, vibHz: 4.4 + r(), vibAt: 0.2 })); if (b.k === 'B') p.add('veena', new Pluck(sr, p.time(q.t, 0.006), q.m - 12, 0.4 * q.v, r, { bright: 0.35, t60: 1.2, len: 0.4 })); }
  },
};

// ================================================================ NDP Forever: brass, choir, snare rolls and one shameless key change
const ndp: Style = {
  id: 'ndp', name: 'NDP Forever', freq: '96.5', dj: 'Encik Tan (Retired)',
  tracks: [
    { title: 'One People, One Queue', key: 0, bpm: 118, a: 'C | Em | F | G', b: 'F | G | Em | Am | Dm7 | G | C | G7sus' },
    { title: 'Stand Behind the Yellow Line', key: 5, bpm: 122, a: 'C | F/C | G/B | C', b: 'Am | F | C | G | Am | F | Dm7 | G7sus' },
    { title: 'Together We Tap In', key: 7, bpm: 116, a: 'C | Am | F | G7sus', b: 'C | G/B | Am | Em | F | C/E | Dm7 | G' },
    { title: 'Goodie Bag Glory', key: 3, bpm: 126, a: 'F | G | C | Am', b: 'C | C7 | F | Fm6 | C/G | G7 | C | G7sus' },
    { title: 'Reach Out for the Handrail', key: 10, bpm: 114, a: 'C | G | Am | Em', b: 'F | C/E | Dm7 | C | F | C/E | Bb | G7sus' },
    { title: 'Little Flag on Every Car', key: 2, bpm: 124, a: 'C | Dm7 | F | C', b: 'F | G | C | Am | F | G | Am | G7sus' },
  ],
  kit: ['kick', 'snare', 'hat', 'crash', 'clap', 'timp', 'tamb', 'tom'], desk: { t60: 2.4, damp: 0.3, gain: 0.78, top: 13500 },
  swing: () => 0.5, scale: (t) => keyOf('major', t.key), tonic: (t) => t.key % 12,
  setup(p) {
    const d = p.desk; d.strip('kick', { g: 0.38 }); d.strip('sn', { g: 0.402, rev: 0.26 }); d.strip('top', { g: 0.266, pan: 0.25, rev: 0.15 }); d.strip('timp', { g: 0.184, rev: 0.25, pan: -0.2 }); d.strip('bass', { g: 0.198, duck: 0.15 }); d.strip('piano', { g: 0.0501, rev: 0.16, pan: -0.25, hp: 160 });
    d.strip('choir', { g: 0.246, rev: 0.4, chorus: 0.6, form: [[620, 2.6, 0.8], [1080, 3.5, 0.6], [2650, 5, 0.22]], hp: 200, duck: 0.15 }); d.strip('brass', { g: 0.158, rev: 0.26, chorus: 0.25, hp: 170 }); d.strip('horn', { g: 0.224, rev: 0.3, dly: 0.08, hp: 180 }); d.strip('glock', { g: 0.05, rev: 0.4, pan: 0.3 });
    solo(p, 'horn', new Solo(p.sr, p.r, { wave: 'horn', glide: 0.016, vib: 0.006, vibHz: 5.2, vibAt: 0.3, att: 0.028, rel: 0.07, breath: 0 }));
  },
  form: (t) => [S('i', 4, 2, 'C | F/C | G/C | G7sus', 'f'), S('A', 8, 1, t.a, 'a'), S('A', 8, 2, t.a, 'a'), S('B', 8, 3, t.b, 'b'), S('I', 4, 2, 'C | F/C | G/C | G7sus', 'f'), S('A', 8, 2, t.a, 'a'), S('B', 8, 3, t.b, 'b'), S('C', 8, 1, 'Am | F | C | G | Dm7 | Em | F | A7sus', 'c'), S('B', 8, 3, t.b, 'b', 2), S('B', 8, 3, t.b, 'b', 2), S('o', 4, 3, 'C | F/C | G/C | C', 'f', 2)],
  tuneFor: (id) => id === 'f' ? { cells: ['X--xx-x-X-------X--xx-x-X---x---', 'X---xxx-X---x---X---xxx-X-------'], ends: ['X--xx-x-X-x-X---X---------------'], lo: 67, hi: 81, arc: 0.6, leap: 0.55 }
    : { cells: id === 'b' ? ['X--xX---x-xxx---', 'X---x-xxX-----x-', 'X--xX-x-X---x-xx'] : ['x-xxx-x-x---x-x-', 'xxxxx---x-x-x---', '..xxx-x-x-xxx---', 'x--xx-x-xxx-x---'], ends: ['X-x-X---X-------', 'x-xxX---X-------'], lo: id === 'b' ? 65 : 60, hi: id === 'b' ? 81 : 76, arc: id === 'b' ? 0.55 : 0.42 },
  bar(p, b) {
    const { sr, r } = p, e = b.e, end = b.k === 'o' && b.last;
    const brass = (at: number, len: number, v: number) => { for (const m of p.hand('brass', b, at, 3, 58, 75, false)) p.add('brass', new Saws(sr, p.time(at), m, v, p.secsOf(len), r, { det: [-7, 6], cut: (t, q) => 600 + 3000 * q * (1 - Math.exp(-t * 30)), a: 0.02, s: 0.85, r: 0.12, bend: -0.6 })); };
    const root = low((p.chord(b, 0).bass + b.up) % 12, 36), timp = (at: number, v: number) => p.add('timp', new Samp(p.time(at), p.kit.timp, v, Math.pow(2, (root - 43) / 12)));
    if (end) { brass(0, 3, 1); timp(0, 1); p.drum('top', 'crash', 'X...............', 0, 1.6); p.drum('kick', 'kick', 'X...............', 0); for (const q of b.lead.slice(0, 1)) sing(p, 'horn', p.time(0), p.secsOf(3), low((p.tr.key + b.up) % 12, 70), q.v); return; }
    const roll = b.last && b.k !== 'o', march = steady(p, 'm', ['x.gox.gox.gox.gg', 'x..gx.g.x.ggx.og']);
    if (roll) for (let i = 0; i < 32; i++) p.add('sn', new Samp(p.time(i / 8), p.kit.snare, (0.12 + 0.6 * (i / 32) ** 2) * (i % 2 ? 0.8 : 1), 1.05)); else p.drum('sn', 'snare', b.k === 'A' && e < 2 ? march : e > 2 ? '....X.......X..g' : 'x..gX.g.x.ggX.og', b.i, b.k === 'A' && e < 2 ? 0.45 : 0.9, 1, 0.003);
    p.drum('kick', 'kick', e > 2 ? 'X.....x.X...x...' : 'X.......X.......', b.i, 1, 1, 0.002, 0.6); if (e > 1) { p.drum('top', 'hat', 'x.x.x.x.x.x.x.x.', b.i, 0.8); p.drum('top', 'tamb', '....x.......x...', b.i, 1.2); } if (e > 2) p.drum('sn', 'clap', '....x.......x...', b.i, 0.7);
    if (b.i === 0 && e > 1) { p.drum('top', 'crash', 'X...............', 0, 1.4); timp(0, 0.9); } if (roll) { timp(3, 0.6); timp(3.5, 0.8); }
    p.bass(b, e > 1 ? 'r.r.o.r.r.r.o.a.' : 'r---..r-f---r-a-', 33, (w, m, len, v) => p.add('bass', new Saws(sr, w, m, 0.85 * v, len, r, { sub: 0.9, cut: (t) => 320 + 1100 * Math.exp(-t * 14), q: 1, a: 0.004, d: 0.25, s: 0.55, r: 0.06 })));
    for (const at of e > 2 ? [0, 1, 1.5, 2, 3, 3.5] : [0, 1, 2, 3]) for (const m of p.hand('piano', b, at, 4, 55, 74, false)) p.add('piano', new Fm(sr, p.time(at, 0.004), m, 0.72 + 0.15 * r(), p.secsOf(0.9), { ratio: 2, index: 0.8, idec: 0.12, tine: 0.2, tratio: 7, dec: 0.75, rel: 0.09 }));
    if (e > 1) for (const m of p.hand('choir', b, 0, 4, 57, 76, false)) p.add('choir', new Saws(sr, p.time(0), m, 0.6, p.secsOf(3.9), r, { det: [-12, 1, 11], cut: () => 4200, a: 0.16, s: 1, r: 0.35 }));
    if (e > 2) { if (b.i % 2) { brass(2.5, 0.35, 0.8); brass(3, 0.8, 0.95); } else brass(0, 0.5, 0.85); } else if (b.k === 'i' || b.k === 'I') brass(0, 3.6, 0.7);
    for (const q of b.lead) {
      const w = p.time(q.t, 0.003), len = p.secsOf(q.d * 0.92); sing(p, 'horn', w, len, q.m, (b.k === 'A' ? 0.62 : 0.8) * q.v);
      if (e > 2 || b.k === 'i' || b.k === 'I') p.add('glock', new Fm(sr, w, q.m + 12, 0.7 * q.v, 1.2, { ratio: 2.76, index: 0.5, idec: 0.08, dec: 0.7 }));
      // Second trumpet a third (or fourth) below, from the chord.
      if (b.k === 'B' || b.k === 'o') { const c = p.chord(b, q.t), s = c.pcs.map((x) => (x + b.up) % 12); let m = q.m - 3; while (!s.includes(m % 12)) m--; p.add('brass', new Saws(sr, w, m, 0.75 * q.v, len, r, { det: [-4, 4], cut: () => 2300, a: 0.03, s: 0.9, r: 0.08 })); }
    }
  },
};

export const STYLES: Style[] = [kopi, rasa, hawker, tabla, ndp];
export const STATIONS: StationInfo[] = STYLES.map(({ id, name, freq, dj }) => ({ id, name, freq, dj }));

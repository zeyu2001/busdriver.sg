// The place around you: beds of steady sound, and small events (birds, bells, woks) thrown in at random.
import type { LoopName } from './loops.ts';
import { Knob, type Loop, type Mixer } from './mixer.ts';
import type { SfxName } from './sfx.ts';

export interface AmbienceMix { green: number; city: number; water: number; crowd: number; hawker: number; temple: number; night: number; rain: number; inside: boolean }
const BEDS: [LoopName, 0 | 1 /* 1 = heard inside the bus as is */, (a: AmbienceMix, day: number, dry: number) => number][] = [
  ['city', 0, (a) => 0.12 + 0.5 * a.city * (1 - 0.35 * a.night)], ['traffic', 0, (a) => 0.5 * a.city * (1 - 0.5 * a.night)],
  ['cicadas', 0, (a, day, dry) => 0.55 * a.green * day * dry], ['crickets', 0, (a, day, dry) => (1.1 * a.green + 0.1) * (1 - day) * (0.25 + 0.75 * dry)],
  ['water', 0, (a) => 0.9 * a.water], ['crowd', 0, (a) => Math.min(0.9, 0.7 * a.crowd + 0.45 * a.hawker)], ['kitchen', 0, (a) => 0.85 * a.hawker],
  ['rain', 0, (a) => a.rain * 1.05], ['rainroof', 1, (a) => (a.inside ? a.rain * 0.4 : 0)], ['hush', 1, (a) => (a.inside ? 0.14 : 0)],
];
/** name, chance per second, least gap, level, farthest pan */
const EVENTS: [SfxName, (a: AmbienceMix, day: number, dry: number, dawn: number) => number, number, number][] = [
  ['mynah', (a, d, y) => (0.13 * a.green + 0.025 * a.city) * d * y, 1.5, 0.9], ['bulbul', (a, d, y) => 0.07 * a.green * d * y, 3, 0.9], ['koel', (a, d, y, dawn) => (dawn * 0.16 + 0.006 * d * a.green) * y, 9, 0.7],
  ['build_clank', (a, d) => 0.05 * a.city * d, 2, 0.8], ['build_pile', (a, d) => 0.018 * a.city * d, 14, 0.7], ['car_horn', (a) => 0.012 * a.city, 12, 0.8],
  ['wok', (a) => 0.3 * a.hawker, 0.9, 0.7], ['spoon', (a) => 0.2 * a.hawker, 1.4, 0.8], ['plates', (a) => 0.28 * a.hawker, 0.7, 0.8], ['temple_bell', (a) => 0.055 * a.temple, 9, 0.4],
];

const BED = 0.42; // beds as a whole; events are lifted by the same amount so that a bird still stands out
export class Ambience {
  private m: Mixer; private lp: BiquadFilterNode; private cut: Knob; private out: GainNode; private vol: Knob; private beds: (Loop | null)[] = BEDS.map(() => null); private quiet = BEDS.map(() => 0); private last = EVENTS.map(() => -99); private wasNight = -1; private dawn = 0; private piles = 0; private pileAt = 0; private pilePan = 0;
  a: AmbienceMix = { green: 0, city: 0, water: 0, crowd: 0, hawker: 0, temple: 0, night: 0, rain: 0, inside: false }; active = false;
  constructor(m: Mixer) { this.m = m; this.lp = m.ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 0.3; this.out = m.ctx.createGain(); this.lp.connect(this.out); this.out.connect(m.world); this.cut = new Knob(this.lp.frequency, 12000, 40); this.vol = new Knob(this.out.gain, BED); }
  set(a: AmbienceMix) { Object.assign(this.a, a); this.active = true; }
  /** Call a few times a second. */
  tick(now: number, dt: number) {
    if (!this.active) return; const a = this.a, day = 1 - a.night, dry = Math.max(0, 1 - a.rain * 1.6);
    // Koels start before sunrise: night is on its way out but not gone.
    if (this.wasNight >= 0 && a.night < this.wasNight - 1e-5) this.dawn = Math.min(1, this.dawn + dt * 0.5); else this.dawn = Math.max(0, this.dawn - dt * 0.02); this.wasNight = a.night; const dawn = a.night > 0.03 && a.night < 0.97 ? this.dawn : 0;
    this.cut.to(a.inside ? 850 : 12000, now, 0.15); this.vol.to(a.inside ? BED * 0.55 : BED, now, 0.15);
    BEDS.forEach(([k, near, f], i) => {
      const v = f(a, day, dry), on = v > (a.inside && !near ? 0.07 : 0.012); let b = this.beds[i]; // faint beds are not worth two nodes behind closed windows
      if (on && !b) { b = this.beds[i] = this.m.loop('loop/' + k, near ? this.m.world : this.lp, now, 1, Math.random() * 5); } if (!b) return; b.vol.to(on ? v : 0, now, 0.7);
      this.quiet[i] = on ? 0 : this.quiet[i] + dt; if (this.quiet[i] > 3) { this.m.end(b, now, 0.3); this.beds[i] = null; this.quiet[i] = 0; }
    });
    EVENTS.forEach(([n, chance, gap, wide], i) => {
      if (now - this.last[i] < gap || Math.random() > 1 - Math.exp(-chance(a, day, dry, dawn) * dt)) return; this.last[i] = now; const far = (0.35 + 0.65 * Math.random()) / BED / 1.3, pan = (Math.random() * 2 - 1) * wide;
      if (n === 'build_pile') { this.piles = 7; this.pileAt = now; this.pilePan = pan; } else this.m.shot(n, n === 'car_horn' ? far * 0.12 : far, 0.94 + 0.12 * Math.random(), pan, now + Math.random() * dt, this.lp);
    });
    if (this.piles && now >= this.pileAt) { this.piles--; this.pileAt = now + 1.7; this.m.shot('build_pile', 0.6 / BED, 0.97 + 0.04 * Math.random(), this.pilePan, now, this.lp); } // the pile driver keeps its own steady beat
  }
}

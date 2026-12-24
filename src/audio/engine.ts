// The bus under you: engine, gearbox noises, tyres and rattles, driven by EngineFeed.
import { clamp } from './dsp.ts';
import { RPMS, type LoopName } from './loops.ts';
import { Knob, type Loop, type Mixer } from './mixer.ts';

export interface EngineFeed { rpm: number /*0..1*/; load: number /*0..1*/; speed: number /*m/s, negative = reversing*/; retarder: number; electric: boolean; inside: boolean /* cockpit view: muffled, more rattle */; wetRoad: number }
const IDLE = 600, TOP = 2150, NB = RPMS.length;
const ROAD: LoopName[] = ['tyres', 'wetroad', 'rattle'];

export class Engine {
  private m: Mixer; private lp: BiquadFilterNode; private cut: Knob; private body: GainNode; private vol: Knob; private run: Partial<Record<LoopName, Loop>> = {}; private bands: Loop[] = []; private kind: '' | 'diesel' | 'electric' = ''; private beep: Loop | null = null;
  on = false; private t = -1; private boost = 0; private load = 0; private rpm = 0; private slowRpm = 0; private moving = false; private spin = 0; private hunt = 0; private level = 1;
  constructor(m: Mixer) {
    this.m = m; this.lp = m.ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 0.4; this.cut = new Knob(this.lp.frequency, 7000, 60); this.body = m.ctx.createGain(); this.vol = new Knob(this.body.gain, 0); this.lp.connect(this.body); this.body.connect(m.world);
  }
  power(on: boolean, now: number) { if (on === this.on) return; this.on = on; if (on) { if (this.kind !== 'electric') this.m.shot('starter', 1, 1, 0, now); this.spin = now + (this.kind === 'electric' ? 0.1 : 0.85); } else { this.vol.to(0, now, 0.22); this.m.shot('air_puff', 1.2, 0.9, 0, now + 0.35); } }
  /** Overall level, e.g. 0 while on foot far from the bus. */
  setLevel(v: number) { this.level = v; }
  private need(k: LoopName, now: number, to: AudioNode) { const l = this.run[k] ?? this.m.loop('loop/' + k, to, now); if (l) this.run[k] = l; return l; }
  private drop(k: LoopName, now: number) { const l = this.run[k]; if (l) { this.m.end(l, now, 0.4); delete this.run[k]; } }
  /** All eight engine loops start on the same sample and always bend by the same factor, so their firing strokes stay in step and blend instead of beating. */
  private build(kind: 'diesel' | 'electric', now: number) {
    const b = this.m.bank.bufs; if (kind === 'diesel' ? !b.has('loop/eng3p') || !b.has('loop/eng0c') : !b.has('loop/ev_motor')) return false;
    if (kind === 'diesel') { const at = now + 0.02, ls = RPMS.flatMap((r, i) => [this.m.loop(`loop/eng${i}c`, this.lp, at, IDLE / r), this.m.loop(`loop/eng${i}p`, this.lp, at, IDLE / r)]); if (ls.some((l) => !l)) return false; this.bands = ls as Loop[]; this.drop('ev_motor', now); this.drop('ev_hum', now); }
    else { this.bands.forEach((l) => this.m.end(l, now)); this.bands = []; this.drop('turbo', now); }
    this.kind = kind; return true;
  }
  feed(f: EngineFeed, now: number) {
    if (this.t >= 0 && now - this.t < 0.024) return; const dt = this.t < 0 ? 0.03 : Math.min(0.2, now - this.t); this.t = now; const kind = f.electric ? 'electric' : 'diesel'; if (this.kind !== kind && !this.build(kind, now)) return;
    const v = Math.abs(f.speed), going = this.on && now > this.spin, k = 1 - Math.exp(-dt * 9), was = this.load;
    this.load += (clamp(f.load, 0, 1) - this.load) * k; this.rpm += (clamp(f.rpm, 0, 1.1) - this.rpm) * (1 - Math.exp(-dt * 14)); this.slowRpm += (this.rpm - this.slowRpm) * (1 - Math.exp(-dt * 4)); this.hunt += dt;
    if (!f.electric) {
      const idle = Math.max(0, 1 - this.rpm * 9), R = (IDLE + (TOP - IDLE) * this.rpm) * (1 + idle * 0.014 * Math.sin(this.hunt * 2.1) * Math.sin(this.hunt * 0.63)) * (going ? 1 : 0.55); let i = 0; while (i < NB - 2 && R > RPMS[i + 1]) i++;
      const x = clamp(Math.log(R / RPMS[i]) / Math.log(RPMS[i + 1] / RPMS[i]), 0, 1), p = 0.12 + 0.88 * this.load;
      if (Math.abs(R - this.lastR) > 2) { this.lastR = R; for (let b = 0; b < NB; b++) for (let s = 0; s < 2; s++) this.bands[b * 2 + s].src.playbackRate.setTargetAtTime(R / RPMS[b], now, 0.05); }
      for (let b = 0; b < NB; b++) { const w = b === i ? Math.pow(1 - x, 0.7) : b === i + 1 ? Math.pow(x, 0.7) : 0; this.bands[b * 2].vol.to(w * (1 - p), now, 0.05); this.bands[b * 2 + 1].vol.to(w * p, now, 0.05); }
      this.boost += (this.load * clamp(this.rpm * 1.5, 0, 1) - this.boost) * (1 - Math.exp(-dt * 2.2)); const tb = this.need('turbo', now, this.lp); if (tb) { tb.rate.to(0.5 + 0.8 * this.boost, now, 0.12); tb.vol.to(going ? 0.075 * this.boost * this.boost : 0, now, 0.1); }
      if (going && this.boost > 0.42 && was - this.load > 0.05) { this.m.shot('air_puff', this.boost * 0.9, 1.25, 0, now); this.boost *= 0.6; }
      // The gearbox: revs drop fast while the bus is pulling.
      if (going && v > 2 && this.slowRpm - this.rpm > 0.075 && now - this.shiftAt > 1.1) { this.shiftAt = now; this.m.shot('shift', 0.7 + 0.5 * this.load, 1, 0, now); }
      this.vol.to(going ? this.level * (f.inside ? 0.41 : 0.41) * (0.42 + 0.3 * this.rpm + 0.38 * this.load) : 0, now, going ? 0.07 : 0.18);
    } else {
      const mo = this.need('ev_motor', now, this.lp), hu = this.need('ev_hum', now, this.lp); if (mo) { mo.rate.to(0.22 + v / 9.5, now, 0.08); mo.vol.to(clamp(v / 2.5, 0, 1) * (0.1 + 0.3 * this.load + 0.22 * f.retarder), now, 0.08); } if (hu) hu.vol.to(0.3, now, 0.2);
      this.vol.to(going ? this.level * (f.inside ? 0.62 : 0.6) : 0, now, 0.12);
    }
    this.cut.to(f.inside ? 620 + 900 * this.load * this.rpm + (f.electric ? 900 : 0) : 7000, now, 0.12);
    const rt = f.retarder > 0.02 && v > 1 && !f.electric ? this.need('retarder', now, this.m.world) : this.run.retarder; if (rt) { rt.rate.to(0.42 + v / 13, now, 0.08); rt.vol.to(this.on ? this.level * f.retarder * clamp((v - 1) / 6, 0, 1) * (f.inside ? 0.12 : 0.1) : 0, now, 0.1); }
    const s = clamp(v / 17, 0, 1.3); this.road(ROAD[0], v > 0.3, 0.55 + s * 0.65, Math.pow(s, 1.3) * (f.inside ? 0.17 : 0.22), now); this.road(ROAD[1], f.wetRoad > 0.03 && v > 0.5, 0.7 + s * 0.4, f.wetRoad * Math.pow(s, 1.1) * (f.inside ? 0.08 : 0.24), now);
    this.road(ROAD[2], f.inside && going, 0.85 + 0.3 * s, 0.08 + 0.12 * Math.max(0, 1 - this.rpm * 7) + 0.6 * Math.min(1, s * 1.2) + 0.12 * this.load, now);
    if (v > 1.5) this.moving = true; else if (this.moving && v < 0.1) { this.moving = false; if (this.on) this.m.shot('air_brake', this.level * (f.inside ? 0.6 : 1), 0.96 + 0.08 * Math.random(), 0, now + 0.12); }
    const back = f.speed < -0.25 && this.on; if (back && !this.beep) { this.beep = this.m.loop('reverse', this.m.world, now); this.beep?.vol.to(0.15 * (f.inside ? 0.5 : 1), now, 0.005); } else if (!back && this.beep) { this.m.end(this.beep, now, 0.05); this.beep = null; }
  }
  private lastR = IDLE; private shiftAt = -9;
  private road(k: LoopName, want: boolean, rate: number, vol: number, now: number) { const l = want ? this.need(k, now, this.m.world) : this.run[k]; if (!l) return; l.rate.to(rate, now, 0.1); l.vol.to(want ? vol * this.level : 0, now, 0.12); if (!want && l.vol.last === 0) { this.m.end(l, now, 0.5); delete this.run[k]; } }
}

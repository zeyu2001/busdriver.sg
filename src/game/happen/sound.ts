// Sounds nothing else in the game needs, made on the spot: lion drums, an otter's squeak, splashes, fireworks, an ice-cream bell, a whistle.
import type { Game } from '../api';

export type Noise = 'squeak' | 'splash' | 'boom' | 'crackle' | 'bell' | 'whistle' | 'rattle' | 'jet' | 'rotor' | 'drum' | 'rim' | 'cymbal' | 'meow' | 'ding' | 'rubber' | 'cheer' | 'hiss' | 'scrape';
export interface Sounds { at(n: Noise, x: number, y: number, z: number, gain?: number, pitch?: number): void; /** One bar player for the lion drums; call it while the troupe is near. */ drums(x: number, y: number, z: number, dt: number): void; /** The scooter uncle's loudspeaker: a cha-cha of our own, small and tinny. */ tune(x: number, y: number, z: number, dt: number): void }

export function createSounds(g: Game): Sounds {
  let white: AudioBuffer | null = null; const bar = { t: 0, i: 0 }, song = { t: 0, i: 0 };
  // a dry rolling pattern: D = drum, r = rim, c = cymbal, C = both
  const SCORE = 'C.rrD.rrC.DDC.rrDDrrC.D.CcCcD.rrCCC.';
  // eighth notes; letters are the five notes of the scale from low g upwards, '-' holds the note, '.' is a rest
  const MELODY = 'd-ef-dc-d--.a-c-e-fe-dc-a---..a-c-dc-ef-hf-e--.f-ed-ce-d---..' , SCALE = [0, 2, 5, 7, 9, 12, 14, 17, 19, 21], BASS = [5, 5, 0, 0, 2, 0, 0, 5];
  const noise = (c: AudioContext) => { if (white) return white; white = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return white; };
  /** Loudness by distance and a place between the ears. */
  function out(x: number, z: number, y: number, gain: number, far: number): { c: AudioContext; to: AudioNode; t: number } | null {
    const A = g.audio; if (!A || A.ctx.state !== 'running') return null; const p = g.camera.position, e = g.camera.matrixWorld.elements, dx = x - p.x, dy = y - p.y, dz = z - p.z, d = Math.hypot(dx, dy, dz), k = gain * (g.view === 'cockpit' ? 0.6 : 1) / (1 + (d / far) * (d / far) * 3); if (k < 0.004) return null;
    const c = A.ctx, v = c.createGain(), pan = c.createStereoPanner(); v.gain.value = k; pan.pan.value = d < 0.5 ? 0 : Math.max(-0.8, Math.min(0.8, (dx * e[0] + dy * e[1] + dz * e[2]) / d)); v.connect(pan).connect(A.out.sfx); return { c, to: v, t: c.currentTime + Math.min(3, d > 60 ? d / 340 : 0) };
  }
  const env = (c: AudioContext, to: AudioNode, t: number, peak: number, att: number, dec: number) => { const v = c.createGain(); v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(peak, t + att); v.gain.exponentialRampToValueAtTime(0.0001, t + att + dec); v.connect(to); return v; };
  const tone = (c: AudioContext, to: AudioNode, t: number, type: OscillatorType, f0: number, f1: number, peak: number, att: number, dec: number) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + att + dec); o.connect(env(c, to, t, peak, att, dec)); o.start(t); o.stop(t + att + dec + 0.05); };
  const hiss = (c: AudioContext, to: AudioNode, t: number, type: BiquadFilterType, f0: number, f1: number, q: number, peak: number, att: number, dec: number) => { const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = noise(c); s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + att + dec); s.connect(f).connect(env(c, to, t, peak, att, dec)); s.start(t, Math.random() * 0.8); s.stop(t + att + dec + 0.05); };
  const FAR: Partial<Record<Noise, number>> = { boom: 420, crackle: 320, jet: 500, rotor: 160, drum: 38, cymbal: 38, rim: 30, whistle: 40, rubber: 34, cheer: 34 };
  const S: Sounds = {
    at(n, x, y, z, gain = 1, pitch = 1) {
      const o = out(x, z, y, gain, FAR[n] ?? 22); if (!o) return; const { c, to, t } = o;
      if (n === 'squeak') { tone(c, to, t, 'triangle', 1900 * pitch, 3100 * pitch, 0.22, 0.02, 0.09); tone(c, to, t + 0.13, 'triangle', 2700 * pitch, 1700 * pitch, 0.18, 0.02, 0.12); }
      else if (n === 'meow') { const f = c.createBiquadFilter(), k = env(c, to, t, 0.5, 0.09, 0.5), s = c.createOscillator(); s.type = 'sawtooth'; s.frequency.setValueAtTime(430 * pitch, t); s.frequency.linearRampToValueAtTime(690 * pitch, t + 0.17); s.frequency.linearRampToValueAtTime(410 * pitch, t + 0.6); f.type = 'bandpass'; f.Q.value = 3.5; f.frequency.setValueAtTime(800, t); f.frequency.linearRampToValueAtTime(2100, t + 0.2); f.frequency.linearRampToValueAtTime(700, t + 0.58); s.connect(f).connect(k); s.start(t); s.stop(t + 0.65); }
      else if (n === 'ding') { tone(c, to, t, 'sine', 1568, 1566, 0.3, 0.002, 0.5); tone(c, to, t + 0.12, 'sine', 2093, 2091, 0.3, 0.002, 0.7); }
      else if (n === 'splash') { hiss(c, to, t, 'bandpass', 900, 300, 0.6, 0.9, 0.04, 0.7); hiss(c, to, t + 0.05, 'highpass', 2500, 5000, 0.5, 0.35, 0.08, 0.6); }
      else if (n === 'rubber') { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.value = 1500 * pitch; f.connect(to); tone(c, f, t, 'sawtooth', 620 * pitch, 1180 * pitch, 0.7, 0.015, 0.12); tone(c, f, t + 0.15, 'sawtooth', 1120 * pitch, 520 * pitch, 0.6, 0.015, 0.2); hiss(c, to, t, 'lowpass', 420, 160, 0.8, 0.5, 0.004, 0.14); }
      else if (n === 'cheer') { for (let i = 0; i < 7; i++) { const f = c.createBiquadFilter(), p = (1 + 0.55 * Math.random()) * pitch, s = t + Math.random() * 0.25; f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.value = 900 + 500 * Math.random(); f.connect(to); tone(c, f, s, 'sawtooth', 270 * p, 470 * p, 0.28, 0.12, 0.35); tone(c, f, s + 0.4, 'sawtooth', 480 * p, 350 * p, 0.2, 0.08, 0.6); } hiss(c, to, t, 'bandpass', 1500, 1200, 0.7, 0.16, 0.15, 1.1); }
      else if (n === 'hiss') hiss(c, to, t, 'highpass', 3200, 2400, 0.7, 0.3, 0.05, 1.6);
      else if (n === 'scrape') { hiss(c, to, t, 'bandpass', 420, 300, 3, 0.8, 0.03, 0.3); tone(c, to, t, 'sawtooth', 95, 78, 0.12, 0.03, 0.25); }
      else if (n === 'boom') { tone(c, to, t, 'sine', 90, 34, 1.3, 0.008, 1.1); hiss(c, to, t, 'lowpass', 900, 120, 0.5, 0.9, 0.006, 1.5); }
      else if (n === 'crackle') { for (let i = 0; i < 22; i++) hiss(c, to, t + 0.2 + Math.random() * 1.1, 'highpass', 2600, 2400, 0.7, 0.4 * Math.random(), 0.001, 0.03); }
      else if (n === 'bell') { for (let i = 0; i < 6; i++) { tone(c, to, t + i * 0.13, 'sine', 2093, 2090, 0.2, 0.002, 0.3); tone(c, to, t + i * 0.13, 'sine', 5600, 5590, 0.07, 0.002, 0.12); } }
      else if (n === 'whistle') { for (let i = 0; i < 9; i++) tone(c, to, t + i * 0.035, 'square', i % 2 ? 2650 : 2400, i % 2 ? 2640 : 2390, 0.05, 0.006, 0.05); hiss(c, to, t, 'bandpass', 2500, 2500, 6, 0.3, 0.02, 0.32); }
      else if (n === 'rattle') { for (let i = 0; i < 4; i++) hiss(c, to, t + i * 0.05 + Math.random() * 0.02, 'bandpass', 3200, 2600, 5, 0.35, 0.002, 0.05); }
      else if (n === 'jet') { hiss(c, to, t, 'lowpass', 380, 2200, 0.4, 0.75, 1.6, 0.6); hiss(c, to, t + 2, 'lowpass', 1500, 110, 0.4, 1, 0.3, 4.2); }
      else if (n === 'rotor') hiss(c, to, t, 'lowpass', 260, 120, 1.5, 0.8, 0.01, 0.07);
      else if (n === 'drum') { tone(c, to, t, 'sine', 135 * pitch, 62 * pitch, 0.9, 0.003, 0.22); hiss(c, to, t, 'lowpass', 1400, 300, 0.7, 0.35, 0.001, 0.06); }
      else if (n === 'rim') { tone(c, to, t, 'triangle', 820, 610, 0.25, 0.001, 0.045); hiss(c, to, t, 'bandpass', 1900, 1500, 2, 0.25, 0.001, 0.03); }
      else { hiss(c, to, t, 'bandpass', 5200, 4300, 1.2, 0.4, 0.002, 0.3); tone(c, to, t, 'square', 1370, 1355, 0.03, 0.002, 0.16); }
    },
    drums(x, y, z, dt) {
      bar.t -= dt; if (bar.t > 0) return; bar.t += 0.138; if (bar.t < -0.2) bar.t = 0; const k = SCORE[bar.i]; bar.i = (bar.i + 1) % SCORE.length; if (k === '.') return;
      if (k === 'D' || k === 'C') S.at('drum', x, y, z, 0.8, 0.95 + Math.random() * 0.1); if (k === 'r') S.at('rim', x, y, z, 0.5); if (k === 'c' || k === 'C') S.at('cymbal', x, y, z, 0.42);
    },
    tune(x, y, z, dt) {
      song.t -= dt; if (song.t > 0) return; song.t += 0.19; if (song.t < -0.2) song.t = 0; const i = song.i; song.i = (i + 1) % MELODY.length; const o = out(x, z, y, 0.55, 26); if (!o) return; const { c, t } = o, f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.value = 1350; f.connect(o.to); // a horn loudspeaker has no bass and no treble
      const k = MELODY[i], hz = (n: number) => 196 * 2 ** (n / 12); if (k >= 'a') { let l = 1; while (MELODY[(i + l) % MELODY.length] === '-') l++; const q = hz(SCALE[k.charCodeAt(0) - 97] + 12); tone(c, f, t, 'square', q, q * 1.002, 0.2, 0.012, 0.17 * l); tone(c, f, t, 'sawtooth', q * 1.006, q * 1.006, 0.1, 0.03, 0.17 * l); }
      if (i % 4 === 0 || i % 8 === 6) { const q = hz(BASS[(i >> 3) % 8]); tone(c, f, t, 'triangle', q, q * 0.99, 0.6, 0.006, 0.2); } if (i % 2) hiss(c, f, t, 'highpass', 5200, 4800, 0.7, i % 8 > 5 ? 0.4 : 0.2, 0.001, 0.04); // cha, cha, cha
    },
  };
  return S;
}

// Sound board: one button per sound, a pretend bus, the radio; and window.snd, which tools/testers/audio-render.mjs uses to render everything offline.
import { Ambience, type AmbienceMix } from '../audio/ambience';
import { createAudio } from '../audio/audio';
import { Bank } from '../audio/bank';
import { Engine, type EngineFeed } from '../audio/engine';
import { KEYS, LAP, Tuner, make } from '../audio/host';
import { Mixer } from '../audio/mixer';
import { STATIONS } from '../audio/music/stations';
import { chunk } from '../audio/radio';
import { HORNS, SFX, def, type HornId, type SfxName } from '../audio/sfx';
import { createEvents } from '../core/shared';

// Count what is really wired up, to hold the "under 60 nodes" budget.
const wired = new Set<AudioNode>(), con = AudioNode.prototype.connect, dis = AudioNode.prototype.disconnect, start = AudioBufferSourceNode.prototype.start;
AudioNode.prototype.connect = function (this: AudioNode, ...a: unknown[]) { if (this.context instanceof AudioContext) wired.add(this); return (con as (...x: unknown[]) => AudioNode).apply(this, a); } as typeof con;
AudioNode.prototype.disconnect = function (this: AudioNode, ...a: unknown[]) { wired.delete(this); return (dis as (...x: unknown[]) => void).apply(this, a); } as typeof dis;
AudioBufferSourceNode.prototype.start = function (...a) { this.addEventListener('ended', () => wired.delete(this)); return start.apply(this, a); };

/** Pretend bus with a six-speed automatic, for hearing the engine without the game. */
class Sim {
  v = 0; gear = 1; rpm = 0; hold = 0; f: EngineFeed = { rpm: 0, load: 0, speed: 0, retarder: 0, electric: false, inside: false, wetRoad: 0 };
  step(dt: number, gas: number, brake: number) {
    const top = [0, 3.2, 5.4, 8.2, 11.6, 15.6, 21], f = this.f; this.v = Math.max(0, this.v + (gas * 1.5 * (1 - this.v / 24) - brake * 2.1 - (this.v > 0 ? 0.08 : 0)) * dt); this.hold -= dt;
    const raw = this.v / top[this.gear]; if (this.hold < 0 && raw > 0.93 && this.gear < 6) { this.gear++; this.hold = 0.9; } else if (this.hold < 0 && this.gear > 1 && this.v / top[this.gear - 1] < 0.62) { this.gear--; this.hold = 0.6; }
    const want = Math.max(gas * 0.28 * Math.max(0, 1 - this.v / 2.5), Math.min(1, (this.v / top[this.gear]) * 0.95 - 0.12)); this.rpm += (Math.max(0, want) - this.rpm) * (1 - Math.exp(-dt * 6)); f.rpm = this.rpm; f.load = gas * (this.hold > 0.65 ? 0.25 : 1); f.speed = this.v; f.retarder = this.v > 2 ? brake : 0; return f;
  }
}

// ---------------------------------------------------------------- offline rendering for the tester
let bank: Bank | null = null; const kitchen = () => { if (!bank) { bank = new Bank(); for (const k of KEYS) bank.put(k, make(k)); } return bank; };
const pack = (b: AudioBuffer) => ({ sr: b.sampleRate, ch: Array.from({ length: b.numberOfChannels }, (_, i) => { const u = new Uint8Array(b.getChannelData(i).buffer); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768)); return btoa(s); }) });
const offline = async (sec: number, f: (c: OfflineAudioContext, m: Mixer) => void) => { const c = new OfflineAudioContext(2, sec * 48000, 48000), m = new Mixer(c, kitchen()); f(c, m); return pack(await c.startRendering()); };
/** Pull away, cruise, slow down, stop, wait; a stop every 34 seconds. */
const lap = (t: number): [number, number] => { const u = t % 34; return u < 3 ? [0, 0] : u < 15 ? [0.95, 0] : u < 20 ? [0.35, 0] : u < 29 ? [0, u < 21 ? 0.3 : 0.75] : [0, 0]; };
const runEngine = (e: Engine, sec: number, o: Partial<EngineFeed>, gas?: (t: number) => [number, number]) => { const s = new Sim(); Object.assign(s.f, o); e.power(true, 0); for (let t = 0.05; t < sec; t += 1 / 40) e.feed(s.step(1 / 40, ...(gas ?? lap)(t)), t); };
const PLACES: Record<string, Partial<AmbienceMix>> = { park_day: { green: 1, city: 0.15, water: 0.2 }, park_night: { green: 1, city: 0.15, night: 1 }, city_day: { city: 1, crowd: 0.35, green: 0.1 }, hawker: { hawker: 1, crowd: 0.7, city: 0.3 }, river: { water: 1, city: 0.3, crowd: 0.2 }, temple: { temple: 1, city: 0.4, crowd: 0.3 }, rain_street: { rain: 1, city: 0.5, green: 0.4 }, rain_bus: { rain: 1, city: 0.5, green: 0.4, inside: true }, dawn: { green: 0.8, city: 0.2, night: 0.8 } };
const EMPTY: AmbienceMix = { green: 0, city: 0, water: 0, crowd: 0, hawker: 0, temple: 0, night: 0, rain: 0, inside: false };
const runPlace = (m: Mixer, sec: number, p: Partial<AmbienceMix>, dawn = false) => { const a = new Ambience(m), mixd = { ...EMPTY, ...p }; for (let t = 0; t < sec; t += 0.2) { if (dawn) mixd.night = 0.8 - (0.7 * t) / sec; a.set(mixd); a.tick(t, 0.2); } };
const runRadio = (c: BaseAudioContext, to: AudioNode, i: number, sec: number, seed: number, from: number, song?: number) => { const sr = 32000, T = new Tuner(i, sr, seed, from, song), titles: string[] = []; for (let at = 0; at < sec; ) { const k = T.next(); if (titles[titles.length - 1] !== k.title) titles.push(k.title); chunk(c, k.L, k.R, sr, at, to); at += (k.L.length - LAP) / sr; } return titles; };

const snd = {
  keys: () => KEYS, places: () => Object.keys(PLACES), stations: () => STATIONS,
  /** Raw sound at its level in the mix; loops are repeated so that the seam is inside the file. */
  one: (key: string) => { const p = make(key), n = key.split('.')[0], g = key.startsWith('horn_') ? HORNS[key.slice(5) as HornId].g : key.startsWith('loop/') ? 1 : def(n as SfxName).g, len = p.ch[0].length, at = p.loopStart === undefined ? -1 : Math.round(p.loopStart * p.sr), total = at < 0 ? len : len + (len - at) * (key.startsWith('horn_') ? 1 : 1), b = new AudioBuffer({ length: total, numberOfChannels: p.ch.length, sampleRate: p.sr }); p.ch.forEach((x, c) => { const d = b.getChannelData(c); for (let i = 0; i < total; i++) d[i] = x[i < len ? i : at + (i - len)] * g; }); return { ...pack(b), seam: at < 0 ? -1 : len / p.sr }; },
  engine: (sec: number, o: Partial<EngineFeed>) => offline(sec, (_c, m) => runEngine(new Engine(m), sec, o)),
  idle: (sec: number, o: Partial<EngineFeed>) => offline(sec, (_c, m) => runEngine(new Engine(m), sec, o, () => [0, 0])),
  place: (sec: number, k: string) => offline(sec, (_c, m) => runPlace(m, sec, PLACES[k], k === 'dawn')),
  station: async (i: number, sec: number, seed = 1, from = 0, song?: number) => { let t: string[] = []; const r = await offline(sec, (c, m) => { t = runRadio(c, m.duckM, i, sec, seed, from, song); }); return { ...r, titles: t }; },
  /** The whole thing: driving in town with the radio on, a stop, taps, a horn, a crash and a line of talk's worth of ducking. */
  drive: (sec: number, inside: boolean) => offline(sec, (c, m) => { runEngine(new Engine(m), sec, { inside }); runPlace(m, sec, { city: 0.8, crowd: 0.3, green: 0.3, inside }); runRadio(c, m.duckM, 2, sec, 4, 3); m.duck(4, 12); for (let i = 0; i < 6; i++) m.shot('tap_adult', 1, 1, 0, 32 + i * 0.7); m.shot('door_open', 1, 1, 0, 31); m.shot('zai', 1, 1, 0, 30.5, m.ui); const h = m.loop('horn_standard', m.world, 20)!; h.g.gain.setValueAtTime(0, 0); h.g.gain.setValueAtTime(HORNS.standard.g, 20); h.g.gain.setValueAtTime(0, 21); h.src.stop(21.1); m.shot('crash_big', 1, 1, 0, 24); }),
  /** Gain of the limiter chain for a quiet signal: should be 1. */
  unity: async () => { const r = await offline(1, (c, m) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = 1000; g.gain.value = 0.05; o.connect(g); g.connect(m.ui); o.start(); }); const f = new Float32Array(Uint8Array.from(atob(r.ch[0]), (x) => x.charCodeAt(0)).buffer); let p = 0; for (let i = 24000; i < 48000; i++) p = Math.max(p, Math.abs(f[i])); return p / 0.05; },
  /** Microseconds and heap bytes of the per-frame engine call, on a changing drive. */
  cost: () => { const c = new OfflineAudioContext(2, 48000, 48000), e = new Engine(new Mixer(c, kitchen())), s = new Sim(); e.power(true, 0); e.feed(s.f, 0.01); e.feed(s.f, 1); const mem = () => (performance as unknown as { memory: { usedJSHeapSize: number } }).memory.usedJSHeapSize, m0 = mem(), t0 = performance.now(); for (let i = 0; i < 8000; i++) { const t = 1 + i / 40, [g, b] = i % 1200 < 700 ? [1, 0] : [0, 1]; e.feed(s.step(1 / 40, g, b), t); } return [((performance.now() - t0) / 8000) * 1000, mem() - m0]; },
  wired: () => wired.size,
};
Object.assign(window, { snd });

// ---------------------------------------------------------------- the board
const events = createEvents(), audio = createAudio(events), sim = new Sim(), app = document.getElementById('app')!, info = document.getElementById('info')!, amb: AmbienceMix = { ...EMPTY };
const row = (title: string) => { const h = document.createElement('h2'), d = document.createElement('div'); h.textContent = title; d.className = 'g'; app.append(h, d); return d; };
const btn = (to: HTMLElement, text: string, down: () => void, up?: () => void) => { const b = document.createElement('button'); b.textContent = text; b.onpointerdown = async (e) => { b.setPointerCapture(e.pointerId); await audio.unlock(); down(); }; if (up) b.onpointerup = b.onpointercancel = up; to.append(b); return b; };
const slide = (to: HTMLElement, text: string, set: (v: number) => void, v = 0) => { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'range'; i.min = '0'; i.max = '1'; i.step = '0.01'; i.value = String(v); i.oninput = () => set(+i.value); l.append(text, i); to.append(l); };
const flip = (to: HTMLElement, text: string, set: (on: boolean) => void) => { let on = false; const b = btn(to, text, () => { on = !on; b.classList.toggle('on', on); set(on); }); };

const bus = row('Bus'); let gas = 0, brake = 0; flip(bus, 'Engine', (on) => audio.engineOn(on)); btn(bus, 'Hold: accelerate', () => (gas = 1), () => (gas = 0)); btn(bus, 'Hold: brake', () => (brake = 1), () => (brake = 0)); flip(bus, 'Electric', (on) => (sim.f.electric = on)); flip(bus, 'Cockpit view', (on) => { sim.f.inside = on; amb.inside = on; }); flip(bus, 'Wet road', (on) => (sim.f.wetRoad = on ? 1 : 0));
flip(bus, 'Indicator', (on) => events.emit('bus:indicator', { side: on ? 1 : 0 })); btn(bus, 'Reverse', () => (sim.v = -1.5), () => (sim.v = 0));
const horns = row('Horns (hold)'); for (const id of Object.keys(HORNS) as HornId[]) btn(horns, id, () => audio.horn(id, true), () => audio.horn(id, false));
const radio = row('Radio'); btn(radio, 'On / off', () => audio.radio.toggle()); btn(radio, 'Next station', () => audio.radio.next()); btn(radio, 'Duck 3 s', () => audio.duck(3)); flip(radio, 'Pause', (on) => audio.pause(on));
const place = row('Place'); for (const k of ['green', 'city', 'water', 'crowd', 'hawker', 'temple', 'night', 'rain'] as const) slide(place, k, (v) => (amb[k] = v)); btn(place, 'Thunder near', () => events.emit('thunder', { dist: 400 })); btn(place, 'Thunder far', () => events.emit('thunder', { dist: 3500 }));
const vol = row('Volume'), vs = [1, 1, 1]; ['effects', 'music', 'voice'].forEach((n, i) => slide(vol, n, (v) => { vs[i] = v; audio.setVolumes(vs[0], vs[1], vs[2]); }, 1));
const shots = row('One-shots'); for (const n of Object.keys(SFX) as SfxName[]) btn(shots, n, () => audio.play(n));
const hum = row('Placed loops, circling (hold)'); let humming: SfxName | null = null; for (const n of ['siren', 'cross_wait', 'cross_walk'] as SfxName[]) btn(hum, n, () => (humming = n), () => (humming = null));

events.emit('mode', { mode: 'drive' }); audio.setListener(0, 0, 0, 0); let last = performance.now();
const frame = (t: number) => {
  const dt = Math.min(0.1, (t - last) / 1000); last = t; audio.setEngine(sim.v < 0 ? { ...sim.f, speed: sim.v } : sim.step(dt, gas, brake)); audio.setAmbience(amb); if (humming) audio.hum('test', humming, Math.sin(t / 900) * 9, 0, Math.cos(t / 900) * 9);
  info.textContent = `${audio.ctx.state} | ${wired.size} nodes | ${(sim.v * 3.6).toFixed(0)} km/h, gear ${sim.gear} | ${audio.radio.on ? STATIONS[audio.radio.index].name + ': ' + (audio.radio.nowPlaying || '...') : 'radio off'}`; requestAnimationFrame(frame);
};
requestAnimationFrame(frame); void audio.ready.then(() => Object.assign(window, { __ready: true, audio, events, sim, drive: (g: number, b: number) => { gas = g; brake = b; }, amb }));

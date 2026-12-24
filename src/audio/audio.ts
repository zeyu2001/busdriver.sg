// All game sound except spoken voices. Listens to the event bus by itself; the game only feeds it the engine, the place and the listener.
import type { EventBus, Mode } from '../core/types';
import { Ambience, type AmbienceMix } from './ambience.ts';
import { Bank } from './bank.ts';
import { clamp } from './dsp.ts';
import { Engine, type EngineFeed } from './engine.ts';
import { Mixer, RADIO, type Loop } from './mixer.ts';
import { BusRadio, type Radio } from './radio.ts';
import { HORNS, crashFor, def, loudness, type HornId, type SfxName } from './sfx.ts';
export type { AmbienceMix, EngineFeed, HornId, Radio, SfxName };

export interface Audio {
  ctx: AudioContext; out: { voice: GainNode; sfx: GainNode; music: GainNode; master: GainNode };
  /** Every sound has been made. The game may start earlier: missing sounds are simply skipped. */
  ready: Promise<void>;
  unlock(): Promise<void>;
  setEngine(f: EngineFeed): void; engineOn(on: boolean): void;
  setListener(x: number, y: number, z: number, heading: number): void;
  at(name: SfxName, x: number, y: number, z: number, gain?: number): void;
  play(name: SfxName, gain?: number, rate?: number): void;
  /** Keep a looping sound (siren, cross_wait, cross_walk, reverse) going at a place. Call every frame with the same key; it stops by itself when you stop calling. */
  hum(key: string, name: SfxName, x: number, y: number, z: number, gain?: number): void;
  setAmbience(a: AmbienceMix): void;
  duck(seconds: number): void; setVolumes(sfx: number, music: number, voice: number): void; pause(on: boolean): void;
  /** Also chooses the horn that 'bus:horn' events sound: horn('otter', false) fits it without a peep. */
  horn(id: HornId, on: boolean): void; radio: Radio;
}
/** Playback rates that walk up a major pentatonic. */
const PENTA = [0, 2, 4, 7, 9, 12].map((s) => Math.pow(2, s / 12));

export function createAudio(events: EventBus): Audio {
  const ctx = new AudioContext({ latencyHint: 'interactive' }), bank = new Bank(), mix = new Mixer(ctx, bank), eng = new Engine(mix), amb = new Ambience(mix), radio = new BusRadio(mix, bank); bank.start();
  let lx = 0, ly = 0, lz = 0, rx = -1, rz = 0, open = false, paused = false, mode: Mode = 'title', inside = false, fedAt = -1; const parked: EngineFeed = { rpm: 0, load: 0, speed: 0, retarder: 0, electric: false, inside: false, wetRoad: 0 };
  const now = () => ctx.currentTime;

  // ---- placing sounds: level by distance, left/right by bearing. No HRTF, no per-sound filter.
  const place = { g: 0, pan: 0 };
  const locate = (name: SfxName, x: number, y: number, z: number, gain: number) => { const d = def(name), dx = x - lx, dy = y - ly, dz = z - lz, r = Math.sqrt(dx * dx + dy * dy + dz * dz), ref = d.ref ?? 6, max = d.max ?? 70; if (r > max) { place.g = 0; return; } const fade = Math.min(1, ((max - r) / max) * 4); place.g = gain * fade * (r <= ref ? 1 : ref / (ref + 1.1 * (r - ref))) * (inside ? 0.6 : 1); place.pan = r < 0.5 ? 0 : clamp(((dx * rx + dz * rz) / r) * Math.min(1, r / 3), -1, 1) * 0.85; };
  const at = (name: SfxName, x: number, y: number, z: number, gain = 1) => { if (!open) return; locate(name, x, y, z, gain); if (place.g > 0) mix.shot(name, place.g, 0.97 + 0.06 * Math.random(), place.pan); };
  const play = (name: SfxName, gain = 1, rate = 1, delay = 0) => { if (open) mix.shot(name, gain, rate, 0, now() + delay, mix.ui); };
  const bus = (name: SfxName, gain = 1, rate = 1, delay = 0) => { if (open) mix.shot(name, gain, rate, 0, now() + delay); };

  type Hum = Loop & { pan: StereoPannerNode; seen: number }; const hums = new Map<string, Hum>();
  const hum = (key: string, name: SfxName, x: number, y: number, z: number, gain = 1) => {
    if (!open || paused) return; locate(name, x, y, z, gain); let h = hums.get(key); if (!h) { if (place.g <= 0.02 || hums.size >= 5) return; const pan = ctx.createStereoPanner(), l = mix.loop(name, pan, now()); if (!l) return; pan.connect(mix.world); h = Object.assign(l, { pan, seen: 0 }); hums.set(key, h); }
    h.seen = now(); h.vol.to(place.g * def(name).g, h.seen, 0.06); if (Math.abs(h.pan.pan.value - place.pan) > 0.03) h.pan.pan.setTargetAtTime(place.pan, h.seen, 0.06);
  };

  // ---- horn
  let hornId: HornId = 'standard', hornOn: { l: Loop; id: HornId; t: number } | null = null;
  const horn = (id: HornId, on: boolean) => {
    const t = now(), h = hornOn; if (h && (!on || h.id !== id)) { const d = HORNS[h.id], keep = Math.max(0, h.t + d.min - t); h.l.g.gain.setTargetAtTime(0, t + keep, d.rel / 3.5); h.l.src.stop(t + keep + d.rel * 1.8); hornOn = null; }
    hornId = id; if (!on || hornOn || !open || paused) return; const l = mix.loop('horn_' + id, mix.world, t); if (!l) return; l.src.loop = HORNS[id].hold || id === 'icecream'; l.src.onended = () => l.g.disconnect(); l.g.gain.cancelScheduledValues(0); l.g.gain.value = HORNS[id].g * (inside ? 0.75 : 1); hornOn = { l, id, t };
  };

  // ---- indicator relay
  let blink = 0, blinkAt = 0, tock = false;
  const tick = () => {
    if (!open) return; const t = now(); radio.pump(); if (paused) return; amb.tick(t, 0.2); if (fedAt >= 0 && t - fedAt > 0.4) eng.feed(parked, t); // nobody at the wheel: let it idle
    while (blink && blinkAt < t + 0.25) { mix.shot(tock ? 'tock' : 'tick', inside ? 1 : 0.5, 1, 0, Math.max(t, blinkAt)); tock = !tock; blinkAt = Math.max(t, blinkAt) + 0.36; }
    hums.forEach((h, k) => { if (t - h.seen > 0.5) { mix.end(h, t, 0.15); h.src.onended = () => { h.g.disconnect(); h.pan.disconnect(); }; hums.delete(k); } });
  };
  setInterval(tick, 200);

  const pause = (on: boolean) => { if (on === paused) return; paused = on; const t = now(); mix.world.gain.cancelScheduledValues(t); mix.world.gain.setTargetAtTime(on ? 0 : 1, t, on ? 0.06 : 0.2); radio.hold(on); if (on) horn(hornId, false); };

  // ---- events
  const E = events.on.bind(events); let fined = -9;
  E('bus:horn', (e) => horn(hornId, e.on));
  E('bus:door', (e) => bus(e.open ? 'door_open' : 'door_close', e.door === 'front' ? 1 : 0.7, e.door === 'front' ? 1 : 0.96));
  E('bus:brake', (e) => { if (e.hard > 0.35) bus('brake_squeal', clamp(e.hard, 0, 1), 0.92 + 0.14 * Math.random()); });
  E('bus:bump', (e) => {
    const v = Math.abs(e.speed), g = loudness(v), hit = (n: SfxName, k = 1) => at(n, e.x, ly, e.z, k * g / Math.max(0.35, inside ? 0.6 : 1));
    if (e.what === 'kerb') hit('kerb'); else if (e.what === 'prop') { hit(v > 5 || Math.random() < 0.5 ? 'prop' : 'cone'); if (v > 9) hit('crash_small', 0.6); } else if (e.what === 'person') hit('person'); else if (e.what === 'tree') { hit('tree'); if (v > 5) hit(crashFor(v), 0.8); } else { hit(crashFor(e.what === 'building' ? v * 1.2 : v)); if (v > 9) hit('glass'); if (v > 3) hit('kerb', 0.6); }
  });
  E('bus:indicator', (e) => { if (e.side && !blink) { blinkAt = now(); tock = false; } blink = e.side; if (blink) tick(); });
  E('stop:arrive', (e) => play(e.grade === 'zai' ? 'zai' : e.grade)); E('stop:missed', () => play('missed'));
  E('pax:tap', (e) => bus(!e.ok ? 'tap_error' : e.kind === 'adult' ? 'tap_adult' : 'tap_double')); E('pax:bell', () => bus('bell'));
  E('money', (e) => { if (e.delta > 0) play('coins'); }); E('score', (e) => { if (e.points > 0) play('points', 1, PENTA[Math.min(5, Math.floor(e.points / 60))]); });
  E('complaint', (e) => { if (e.delta > 0 && now() - fined > 0.6) play('complaint', clamp(0.6 + e.delta * 0.4, 0.6, 1)); }); E('offence', () => { fined = now(); play('summons'); });
  E('collect', (e) => { if (e.have >= e.of) play('collect_set'); else play('collect', 1, PENTA[Math.max(0, e.have - 1) % PENTA.length]); });
  E('hint', () => play('hint')); E('objective', (e) => { if (e.text && !('quiet' in e && e.quiet)) play('objective'); });
  E('shift:start', () => play('shift_start')); E('shift:end', (e) => { play('shift_end'); for (let i = 0; i < e.result.stars; i++) play('star', 0.8 + 0.1 * i, PENTA[i % PENTA.length], 1.3 + i * 0.42); });
  E('thunder', (e) => { const d = Math.max(0, e.dist), near = d < 900; if (open) mix.shot(near ? 'thunder_near' : 'thunder_far', clamp(1.15 - d / 6500, 0.15, 1) * (inside ? 0.6 : 1), 0.92 + 0.14 * Math.random(), Math.random() * 0.8 - 0.4, now() + Math.min(7, d / 340)); }); // light first, then sound
  E('foot:step', (e) => bus(`step_${e.surface}` as SfxName, e.run ? 1.35 : 0.85, (e.run ? 1.05 : 0.97) + 0.08 * Math.random()));
  E('ui:click', () => play('ui_click')); E('ui:open', () => play('ui_open')); E('ui:close', () => play('ui_close'));
  E('mode', (e) => {
    mode = e.mode; if (mode === 'walk') inside = false; if (mode !== 'menu') radio.setInBus(mode === 'drive'); eng.setLevel(mode === 'drive' ? 1 : mode === 'walk' ? 0.25 : 0.5); if (mode !== 'drive') { blink = 0; horn(hornId, false); }
    mix.duckM.gain.cancelScheduledValues(now()); /* the menu keeps the radio, but quietly */ mix.duckM.gain.setTargetAtTime(mode === 'menu' ? RADIO * 0.4 : RADIO, now(), 0.15);
  });

  // ---- waking up. Browsers keep sound asleep until a tap, and phones put it back to sleep after calls and app switches.
  let waking = false;
  const wake = async () => {
    if (waking) return; waking = true; const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(); // older iOS wants a sound started inside the tap itself
    try { await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 800))]); } catch { /* not allowed yet: the next tap tries again */ } waking = false; if (ctx.state === 'running' && !open) { open = true; radio.setUnlocked(); tick(); }
  };
  const again = () => { if (ctx.state !== 'running') void wake(); }; for (const t of ['pointerup', 'touchend', 'keydown']) addEventListener(t, again, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (!open) return; if (document.hidden) void ctx.suspend(); else void ctx.resume().catch(() => {}); });

  return {
    ctx, out: { voice: mix.voice, sfx: mix.sfx, music: mix.music, master: mix.master }, ready: bank.ready, unlock: wake, radio,
    setEngine(f) { inside = f.inside; parked.electric = f.electric; if (open && !paused) { fedAt = ctx.currentTime; eng.feed(f, fedAt); } }, engineOn(on) { if (open) eng.power(on, now()); else void bank.ready.then(() => eng.power(on, now())); },
    setListener(x, y, z, h) { lx = x; ly = y; lz = z; rx = -Math.cos(h); rz = Math.sin(h); }, at, play, hum, setAmbience(a) { amb.set(a); }, duck(s) { mix.duck(s, now()); },
    setVolumes(s, m, v) { const c = (x: number) => clamp(x, 0, 1) ** 1.5; mix.sfx.gain.setTargetAtTime(c(s), now(), 0.03); mix.music.gain.setTargetAtTime(c(m), now(), 0.03); mix.voice.gain.setTargetAtTime(c(v), now(), 0.03); }, pause, horn,
  };
}

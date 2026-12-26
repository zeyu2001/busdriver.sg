// Plays the recorded lines of src/game/lines.ts and shows their subtitles.
// Each file in public/voice is many small mp3 clips in a row; index.json holds [file, first byte, bytes, ms] per clip,
// so we keep only the packed 4 MB in memory and decode a clip when somebody opens their mouth.
import { LINES, fits, type Line, type Situation } from '../game/lines';
import type { EventBus, SpeakerKind } from '../core/types';

export type VoiceChannel = 'world' | 'bus' | 'radio' | 'announce';
type Pos = { x: number; y: number; z: number };
export interface VoicePlayer {
  /** A line for this moment, or null when nobody has one or the situation was used a moment ago. */
  pick(sit: Situation, who?: SpeakerKind): Line | null;
  /** pos = somebody in the street; without it: a passenger (or the radio, or the announcer). Emits 'say' when the line starts. */
  say(line: Line, who: SpeakerKind, pos?: Pos): void;
  announce(stopName: string, terminal?: boolean): void;
  busy(channel: VoiceChannel): boolean;
  /** Call every frame. heading as in the contract: forward = (sin h, cos h). */
  setListener(x: number, y: number, z: number, heading: number): void;
  load(): Promise<void>;
}
type Clip = [pack: string, at: number, bytes: number, ms: number];
interface Item { ch: VoiceChannel; who: SpeakerKind; text: string; key: string; pos?: Pos; until: number; rank: number }
interface Active { item: Item; gain?: GainNode; pan?: StereoPannerNode; tone?: BiquadFilterNode }

const EAR = 55;                                   // metres: beyond this nobody is heard
const MAX_STREET = 2;
const VOL: Record<VoiceChannel, number> = { radio: 0.95, announce: 0.85, bus: 0.9, world: 1.15 };
/** Seconds a line may wait for its turn. A late "my eggs!" is worse than none, a tutorial line must arrive. */
const PATIENCE = { boss: 25, announcer: 14, dj: 5, bus: 2.5 };
/** Seconds before a situation may speak again. */
const COOL: Partial<Record<Situation, number>> = { thank_you: 2.5, board_greet: 5, crash_person_near: 2, crash_car: 3, hard_brake: 5, sharp_turn: 9, smooth_ride: 25, announcements: 0, player_idle: 20, dj_banter: 20, durian_smell: 60, boss_radio: 45, boss_late: 40, boss_speeding: 20, boss_praise: 30, erp: 15, rain_start: 6 };
/** These people shout over anything. */
const URGENT = /^(crash|missed_bus|pavement)/;
/** Small talk with a punch line: not again within a quarter of an hour. */
const JOKE = /^(student_chat|nsf_tired|office_rush|tourist_|uncle_philosophy|seat_aunty|red_light)/;
/** Shouted the moment it happens, also over the next stop. */
const NOW = /^(hard_brake|sharp_turn)/;

const SHORT: [RegExp, string][] = [
  [/^(opp|bef|aft|before|after|opposite)\.? /, ''], [/ ?\bexit \w+$/, ''], [/\bstn\b/g, 'station'], [/\bctr\b/g, 'centre'], [/\bbldg\b/g, 'building'], [/\bsq\b/g, 'square'], [/\bpk\b/g, 'park'],
  [/\b(ter|term|int|interchange)\b/g, 'terminal'], [/\bhosp\b/g, 'hospital'], [/\bcplx\b/g, 'complex'], [/\bmkt\b/g, 'market'], [/\bst$/, 'street'], [/\bfc\b/, 'food centre'], [/\bkk\b/, 'kandang kerbau'], [/ women & children('s)?/, ''], [/^smu$/, 'singapore management university'], [/ mrt\b/, ''],
];

export function createVoices(events: EventBus, ctx: AudioContext, out: AudioNode): VoicePlayer {
  const packs = new Map<string, ArrayBuffer>(), decoded = new Map<string, AudioBuffer>(), stops = new Map<string, string>();
  let clips: Record<string, Clip> = {}, loading: Promise<void> | null = null;
  const lastUsed = new Map<string, number>(), coolUntil = new Map<Situation, number>();
  const saidAt = new Map<string, number>(); // seconds
  const ear = { x: 0, y: 0, z: 0, h: 0 };
  const queue: Item[] = [], active = new Set<Active>();
  let uses = 0, wake = 0;
  const bus = Object.fromEntries((Object.keys(VOL) as VoiceChannel[]).map((c) => { const g = ctx.createGain(); g.gain.value = VOL[c]; g.connect(out); return [c, g]; })) as Record<VoiceChannel, GainNode>;
  const now = () => performance.now() / 1000;
  const on = (ch: VoiceChannel) => [...active].filter((a) => a.item.ch === ch).length;
  const bossTalks = () => [...active].some((a) => a.item.who === 'boss');

  async function sound(key: string): Promise<AudioBuffer | null> {
    const hit = decoded.get(key);
    if (hit) { decoded.delete(key); decoded.set(key, hit); return hit; }
    const c = clips[key], pack = c && packs.get(c[0]);
    if (!pack) return null;
    try {
      const buf = await ctx.decodeAudioData(pack.slice(c[1], c[1] + c[2]));
      decoded.set(key, buf);
      if (decoded.size > 40) decoded.delete(decoded.keys().next().value!);
      return buf;
    } catch { return null; }
  }

  function place(a: Active, soon = 0.05) {
    if (!a.item.pos || !a.gain) return;
    const dx = a.item.pos.x - ear.x, dz = a.item.pos.z - ear.z, d = Math.hypot(dx, a.item.pos.y - ear.y, dz), t = ctx.currentTime;
    const right = (-dx * Math.cos(ear.h) + dz * Math.sin(ear.h)) / Math.max(d, 0.01);
    a.gain.gain.setTargetAtTime(d > EAR ? 0 : 1 / (1 + (d / 8) ** 1.7), t, soon);
    a.pan!.pan.setTargetAtTime(right * 0.85 * (d / (d + 2.5)), t, soon);
    a.tone!.frequency.setTargetAtTime(Math.max(1800, 11000 - d * 190), t, soon);
  }

  // the street and the passengers go quiet under Auntie Mei
  function duck() {
    const low = bossTalks();
    for (const c of ['world', 'bus'] as const) bus[c].gain.setTargetAtTime(VOL[c] * (low ? 0.3 : 1), ctx.currentTime, low ? 0.06 : 0.25);
  }

  function start(item: Item, silent = false) {
    const p = item.pos, clip = clips[item.key], a: Active = { item };
    events.emit('say', { who: item.who, line: item.text, x: p?.x, y: p?.y, z: p?.z, from: item.ch, clip: clip && item.key });
    if (silent) return;
    active.add(a); duck();
    // the timer, not the sound, ends the turn: it also works before the first tap, when the browser keeps audio asleep
    const done = (ms: number) => setTimeout(() => { active.delete(a); duck(); pump(); }, ms);
    const reading = 500 + item.text.length * 55;
    if (!clip || !packs.has(clip[0]) || ctx.state !== 'running') { done(reading); return; }
    void sound(item.key).then((buf) => {
      if (!buf) { done(reading); return; }
      const src = ctx.createBufferSource(); src.buffer = buf;
      a.gain = ctx.createGain(); a.pan = ctx.createStereoPanner();
      src.connect(a.gain).connect(a.pan);
      if (p) { a.tone = ctx.createBiquadFilter(); a.tone.type = 'lowpass'; a.pan.connect(a.tone).connect(bus.world); a.gain.gain.value = 0; place(a, 0.004); }
      else { a.pan.connect(bus[item.ch]); if (item.ch === 'bus') a.pan.pan.value = Math.random() * 0.9 - 0.45; }
      src.start(); src.onended = () => { a.pan!.disconnect(); a.tone?.disconnect(); };
      done(buf.duration * 1000 + (item.ch === 'announce' || item.ch === 'radio' ? 260 : 120));
    });
  }

  /** Radio and announcer share one turn; a passenger waits for both. */
  function free(i: Item) {
    if (i.ch === 'bus') return !on('bus') && !on('radio') && !on('announce');
    return !on('radio') && !on('announce') && (i.who === 'boss' || !on('bus'));
  }
  function pump() {
    clearTimeout(wake);
    const t = now();
    for (let i = queue.length - 1; i >= 0; i--) if (queue[i].until < t) queue.splice(i, 1);
    queue.sort((a, b) => a.rank - b.rank);        // stable: equal ranks keep their order
    const i = queue.findIndex(free);
    if (i >= 0) { start(queue.splice(i, 1)[0]); pump(); }
    else if (queue.length) wake = window.setTimeout(pump, 400);
  }
  function enqueue(who: SpeakerKind, ch: VoiceChannel, text: string, key: string) {
    const kind = who === 'boss' || who === 'dj' || who === 'announcer' ? who : 'bus';
    if (kind === 'bus' && queue.filter((q) => q.ch === 'bus').length > 1) return;
    queue.push({ who, ch, text, key, until: now() + PATIENCE[kind], rank: { boss: 0, announcer: 1, bus: 2, dj: 3 }[kind] });
    pump();
  }

  function stopKey(name: string) {
    const parts = name.split('/').map((s) => SHORT.reduce((t, [a, b]) => t.replace(a, b), s.toLowerCase().trim()).trim());
    for (const n of parts) for (const k of [n, `${n} station`, `the ${n}`, n.replace(/^the /, '')]) { const hit = stops.get(k); if (hit) return hit; }
    return '';
  }

  return {
    pick(sit, who) {
      const t = now();
      if ((coolUntil.get(sit) ?? 0) > t) return null;
      const all = LINES[sit].filter((l) => (!who || l.who.includes(who)) && fits(l.text));
      if (!all.length) return null;
      // least recently used half, then chance
      const old = all.slice().sort((a, b) => (lastUsed.get(a.id) ?? 0) - (lastUsed.get(b.id) ?? 0));
      const never = old.filter((l) => !lastUsed.has(l.id)), rest = sit.startsWith('boss_') && sit !== 'boss_radio' ? old : old.filter((l) => t - (saidAt.get(l.id) ?? -1e9) > (JOKE.test(sit) ? 900 : 240)); // a joke is not funny twice in a row; better nobody says anything
      const from = never.length ? never : rest.slice(0, Math.ceil(old.length / 2)); if (!from.length) return null;
      const line = from[Math.floor(Math.random() * from.length)];
      lastUsed.set(line.id, ++uses); saidAt.set(line.id, t);
      coolUntil.set(sit, t + (COOL[sit] ?? (sit.startsWith('boss_') ? 0 : 8)));
      return line;
    },
    say(line, who, pos) {
      const key = clips[`${line.id}@${who}`] ? `${line.id}@${who}` : `${line.id}@${line.who[0]}`;
      if (who === 'boss' || who === 'dj') return enqueue(who, 'radio', line.text, key);
      if (who === 'announcer') return enqueue(who, 'announce', line.text, key);
      if (!pos && NOW.test(line.id) && !on('radio') && !on('bus')) { queue.splice(0, queue.length, ...queue.filter((q) => q.ch !== 'bus')); return start({ ch: 'bus', who, text: line.text, key, until: 0, rank: 0 }); }
      if (!pos) return enqueue(who, 'bus', line.text, key);
      const near = Math.hypot(pos.x - ear.x, pos.z - ear.z) < EAR;
      const quiet = !near || on('world') >= MAX_STREET || (bossTalks() && !URGENT.test(line.id));
      start({ ch: 'world', who, text: line.text, key, pos: { ...pos }, until: 0, rank: 0 }, quiet);
    },
    announce(stopName, terminal) {
      const key = stopKey(stopName);
      enqueue('announcer', 'announce', `Next stop, ${key ? key.slice(5) : stopName}.`, key);
      if (terminal) { const l = LINES.announcements[LINES.announcements.length - 1]; enqueue('announcer', 'announce', l.text, l.id + '@announcer'); }
    },
    busy: (ch) => (ch === 'world' ? on('world') >= MAX_STREET : on(ch) > 0 || queue.some((q) => q.ch === ch)),
    setListener(x, y, z, heading) { ear.x = x; ear.y = y; ear.z = z; ear.h = heading; for (const a of active) place(a); },
    load() {
      const base = import.meta.env.BASE_URL + 'voice/';
      return (loading ??= (async () => {
        const get = async (f: string) => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r; };
        const index = (await (await get('index.json')).json()) as { packs: Record<string, number>; clips: Record<string, Clip> };
        clips = index.clips;
        for (const k in clips) if (k.startsWith('stop:')) stops.set(k.slice(5).toLowerCase(), k);
        // one after the other, the tutorial voice first, so that the game's own downloads keep some of the line
        for (const p of ['boss', 'passengers', 'radio', 'street']) if (index.packs[p]) packs.set(p, await (await get(`${p}.mp3?v=${index.packs[p]}`)).arrayBuffer());
      })().catch((e) => { loading = null; console.warn('voices not loaded, subtitles only', e); }));
    },
  };
}

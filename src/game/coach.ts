// How the game teaches itself: Auntie Mei, one card at a time, each thing when it first matters. The lessons are in coach/lessons.ts.
//
// Rules kept here: one card on screen, at least 6 s of peace between two, none in a rough moment, each at most twice ever,
// and none at all for what the player already does. What is known and shown is remembered in save.hints:
// 'id' shown once, 'id:2' twice, 'ok:id' the player can do it, 'see:x' this part of the screen has appeared.
import type { HudState } from '../core/types';
import type { Coach, Foot, Game, Objective } from './api';
import type { Situation } from './lines';
import { createFacts } from './coach/facts';
import { createLessons, type Card, type Lesson, type News } from './coach/lessons';
import { createMei } from './coach/mei';
import { rescue } from './coach/rescue';
import { createSuggest } from './coach/suggest';
import { createTrack } from './track';

export interface CoachPlus extends Coach {
  /** Which parts of the screen the player has met. The same object every time. */
  reveal(): HudState['reveal'];
  /** Set while the bus cannot get out by itself. Goes before foot.near. */
  prompt: Foot['near'];
  /** Put the bus back on the nearest lane. False when there is no road around. */
  rescue(): boolean;
}
const PAUSE = 6, AGAIN = 12, STEP = 0.1, ROOM = 250; // metres before the very first stop: enough to learn go, steer and brake one after the other

export function createCoach(g: Game): CoachPlus {
  const H = g.save.hints, f = createFacts(g), mei = createMei(g), more = createSuggest(g, f, mei), did = new Set<string>(), E = g.events;
  const news: News = { brake: Infinity, bell: Infinity, complaint: Infinity, missed: Infinity, collect: Infinity, pay: Infinity, result: Infinity };
  const seen: HudState['reveal'] = { minimap: !!H['see:minimap'], route: !!H['see:route'], comfort: !!H['see:comfort'], complaint: false, money: !!H['see:money'], radio: !!H['see:radio'], collect: !!H['see:collect'] }, shown = { ...seen };
  const prompt: NonNullable<Foot['near']> = { key: 'E', text: 'Back to the road', act: () => { self.rescue(); } };
  let errand: Objective | null = null, hide = false, first = false, cur: { L: Lesson; t: number; key: string; at: number; again: boolean; dev: string; points: number } | null = null, acc = 0, ended = -99, hush = 0, other = 0, towing = false, towX = 0, towZ = 0, towT = 0, towS = 0, view = g.view, cross = 0, reactT = -99;
  const early = new Map<string, number>(), at = new Map<string, number>(), asked: { L: Lesson; until: number }[] = [], refunded = new Set<string>(), spoke = new Set<string>();
  const lessons = createLessons(g, f, news, () => towing);

  const mark = (k: string) => { if (!H[k]) { H[k] = 1; g.persist(); } };
  const times = (id: string) => (H[id] ? 1 : 0) + (H[id + ':2'] ? 1 : 0);
  /** Before the first stop is done there is enough to learn: go, steer, stop, doors. Everything else waits. */
  const fresh = () => f.tut && f.passed === 0 && f.drive && !!g.shift.route;
  const open = (L: Lesson) => !H['ok:' + L.id] && times(L.id) < 2 && !(L.drill && f.old) && (L.drill || L.tough || !fresh()) && (L.drill || L.tough || f.T - (at.get(L.id) ?? -999) > 180) && L.when();

  // ---- the card
  function draw(c: Card) { cur!.key = c.text + c.keys + c.touch; cur!.at = f.T; cur!.dev = g.input.device; E.emit('hint', { id: cur!.L.id, text: c.text, keys: c.keys, touch: c.touch, sticky: true }); }
  function start(L: Lesson) {
    const again = times(L.id) > 0; at.set(L.id, f.T); cur = { L, t: 0, key: '', at: 0, again, dev: '', points: 0 }; mark(again ? L.id + ':2' : L.id); if (L.card) draw(L.card(again));
    if (L.say && !L.early && !spoke.has(L.id)) { spoke.add(L.id); mei.say(L.say[0], L.say[1], () => cur?.L === L); }
  }
  const life = (L: Lesson, again: boolean) => !L.card ? 4 : !L.hold ? 3.4 + L.card(again).text.length * 0.06 : L.drill || L.tough ? Infinity : 14;
  function end(rough = false) {
    if (!cur) return; const { L, t, again } = cur; if (!L.hold && !L.done && t > life(L, again) * 0.65) mark('ok:' + L.id); // something to know, not to do: once read is enough
    cur = null; ended = f.T; if (L.card) E.emit('hint:clear', { id: L.id });
    if (rough && t < 2.5 && !refunded.has(L.id)) { refunded.add(L.id); delete H[H[L.id + ':2'] ? L.id + ':2' : L.id]; } // nobody could read that: it does not count
  }
  function hold(dt: number) {
    const c = cur!, L = c.L, known = !!H['ok:' + L.id]; c.t += dt;
    if (f.safe < 0.15 && !L.tough) { end(true); return; }
    if (c.t < 1.4) return; if (known || (c.t > 2.8 && !L.when())) { end(); return; }
    if (c.t > life(L, c.again)) { end(); return; } if (!L.card) return;
    if (L.hold && !c.again && c.t > AGAIN && L.card(true).text !== L.card(false).text) { c.again = true; if (L.early && L.say) mei.say(L.say[0], undefined, () => cur?.L === L); }
    if (L.point && c.t > AGAIN * 2 + c.points * 20) { c.points++; L.point(); }
    const n = L.card(c.again); if (n.text + n.keys + n.touch !== c.key ? f.T - c.at > 3 : c.dev !== g.input.device) draw(n);
  }

  // ---- ten times a second
  function tick(dt: number) {
    f.tick(dt); if (!f.drive && !f.walk) return; for (const k in news) news[k as keyof News] += dt; other -= dt;
    if (g.view !== view) { if (g.view !== 'walk' && view !== 'walk') did.add('camera'); view = g.view; }
    if (!g.bus.hold) for (const L of lessons) if (!H['ok:' + L.id] && (did.has(L.id) || L.done?.())) { mark('ok:' + L.id); did.delete(L.id); }
    tow(dt); reveal(dt); later(); if (g.bus.hold) hush = Math.max(hush, f.T + 0.6); // being moved somewhere: black screen
    // some things she says at once; the card follows only if that was not enough
    for (const L of lessons) if (L.early) { const n = early.get(L.id) ?? 0; if (!open(L) && cur?.L !== L) { if (n) early.set(L.id, 0); } else if (n < 9) { const m = n + dt; early.set(L.id, m > 0.9 ? 9 : m); if (m > 0.9 && f.T > hush && !(spoke.has(L.id) && !L.hold)) { spoke.add(L.id); mei.say(L.say![0], L.say![1], () => L.when() && !H['ok:' + L.id]); } } }
    if (cur) hold(dt);
    else if (f.T > hush && f.T - ended > PAUSE && other <= 0) {
      const calm = f.safe > 2.5; let L = lessons.find((l) => l.tough && open(l)); while (!L && calm && asked.length && !fresh()) { const a = asked.shift()!; if (a.until > f.T) L = a.L; } L ??= calm ? lessons.find((l) => !l.tough && open(l)) : undefined; if (L) start(L);
    }
    more.tick(dt, !!cur || other > 0 || f.T < hush);
  }

  /** The bus cannot get out by itself: pushing for long without moving, or standing far from any road. */
  let gate = false;
  function tow(dt: number) {
    const b = g.bus, end = b.rim < 9 && f.v < 1.5; if (b.rim > 90) gate = false; if (f.drive && b.rim < 24 && !gate) { gate = true; E.emit('say', { who: 'boss', line: 'Stop there, captain! Outside they are still building. Turn round.', from: 'radio' }); } prompt.text = end ? 'Turn the bus round' : 'Back to the road';
    if (!towing) { if (f.drive && (end || b.stuck > 12 || f.jam > 20 || (f.wild > 25 && f.v < 1.5))) { towing = true; towS = 0; towX = b.x; towZ = b.z; towT = 25; } }
    else { towT = end || f.jam > 0 || b.stuck > 1 || f.wild > 0 && f.v < 1.5 ? 25 : towT - dt; if (towT < 0 || !f.drive || Math.hypot(b.x - towX, b.z - towZ) > (f.wild ? 20 : 7)) { towing = false; f.jam = 0; } /* she drives again, also on grass */
      else if ((towS += dt) > 12 && g.input.device === 'touch') self.rescue(); } // no key to press there: she says it, then does it
    self.prompt = towing ? prompt : null;
  }

  /** The very first metres: go and steer, nothing else to read. The errand (line on top, arrow) comes once the bus rolls. */
  function later() {
    if (hide && f.stop) { hide = false; if (f.togo > 150 && g.objective) { errand = g.objective; g.objective = null; E.emit('objective', { text: '' }); } }
    if (!errand || !(H['ok:steer'] && f.moved > 60 || f.togo < 130 || f.open > 0 || !g.shift.route || g.objective)) return;
    if (!g.objective && g.shift.route) { g.objective = errand; E.emit('objective', errand); } errand = null;
  }

  function reveal(dt: number) {
    const s = shown, old = f.old, on = !!g.shift.route; cross = g.law.level > 0.05 ? 8 : cross - dt; s.complaint = cross > 0;
    if (!old) {
      const see = (k: keyof typeof seen, now: boolean) => { if (now && !seen[k]) { seen[k] = true; mark('see:' + k); } };
      see('minimap', !on || f.passed > 0 && f.left > 2.5 || f.passed > 1); see('route', f.passed > 0 && f.left > 8 || f.passed > 1); see('comfort', on && (news.brake < 2 && f.moved > 60 || f.passed > 0 && f.open > 0.5 || f.passed > 1)); see('radio', !!g.audio?.radio.on || cur?.L.id === 'radio');
    }
    s.minimap = old || seen.minimap; s.route = old || seen.route; s.money = !fresh() && (old || seen.money || g.save.money > 0); s.radio = old || seen.radio; s.collect = !fresh() && (old || seen.collect); s.comfort = (old || seen.comfort) && (on || g.pax.aboard > 0) || !!g.jobs?.cup;
  }

  /** The very first shift. Shifts begin 34 m before the first stop: fine for everybody but somebody who has never touched the pedals. */
  function welcome() {
    first = false; const r = g.shift.route; if (!r) return; const s0 = g.world.stops[r.stops[0]], p = { x: 0, y: 0, z: 0, heading: 0 };
    if (Math.hypot(s0.bx - g.bus.x, s0.bz - g.bus.z) < 150) { createTrack(g.world, r).at(r.stopS[0] - ROOM, p); g.traffic.clear(p.x, p.z, 60); g.peds.clear(p.x, p.z, 30); g.bus.place(p.x, p.z, p.heading); g.shift.start(r); /* comes back here, far enough away */ return; }
    if (H.hello) return; mark('hello'); hush = f.T + 5; mei.say('boss_start', 0); mei.say('boss_start', 1, () => f.moved < 30);
  }

  // ---- what happens
  function begin(tut: boolean) { end(); asked.length = 0; early.clear(); spoke.clear(); did.clear(); for (const k in seen) seen[k as keyof typeof seen] = !!H['see:' + k]; mei.reset(); more.drop(); towing = false; self.prompt = null; errand = null; hide = tut; f.begin(tut); view = g.view; hush = f.T + 2; news.brake = news.bell = news.missed = news.collect = news.complaint = Infinity; self.tutorial = tut; }
  /** One remark now and then, not one for each scratch. */
  const said = new Map<Situation, number>(), react = (sit: Situation, n?: number, gap = 14, same = 60) => { if (g.time - reactT < gap || g.time - mei.last < 4 || g.time - (said.get(sit) ?? -999) < same) return; reactT = g.time; said.set(sit, g.time); mei.say(sit, n); };
  let modeWas = g.mode; E.on('mode', ({ mode }) => { if (mode === 'drive' && (modeWas === 'title' || modeWas === 'results')) begin(false); if (mode === 'title' || mode === 'results') { end(); more.drop(); self.tutorial = first = false; if (mode === 'title') mei.reset(); } modeWas = mode; }); // on the results page she still has her say about the stars
  E.on('shift:start', ({ route }) => { begin(route === g.world.routes[0] && !f.old); first = self.tutorial && !H['ok:slow']; });
  E.on('shift:end', ({ result }) => { self.tutorial = false; mei.reset(); if (result.stars > 0) news.result = 0; mei.say(result.stars >= 3 ? 'boss_stars3' : result.stars === 2 ? 'boss_stars2' : 'boss_stars1'); });
  E.on('hint', (e) => { if (e.id !== cur?.L.id) { if (cur) end(); other = 4 + e.text.length * 0.055; } }); // a card from somebody else
  E.on('bus:brake', (e) => { if (e.hard > 0.35 && f.drive) news.brake = 0; });
  E.on('pax:bell', () => { news.bell = 0; });
  E.on('stop:missed', () => { news.missed = 0; });
  E.on('collect', () => { news.collect = 0; if (!seen.collect) { seen.collect = true; mark('see:collect'); } });
  E.on('money', (e) => { if (e.delta > 0) { news.pay = 0; if (!seen.money) { seen.money = true; mark('see:money'); } } });
  E.on('complaint', (e) => { if (e.delta <= 0) return; if (!H.complaint) news.complaint = 0; else if (e.level > 1.5 && Math.floor(e.level) > Math.floor(e.level - e.delta)) react('boss_complaint', e.level > 3 ? 2 : 1); });
  E.on('bus:horn', (e) => { if (e.on && f.moved > 5) did.add('horn'); });
  E.on('offence', (e) => { if (e.kind === 'redlight') react('boss_red_light', 1); else if (e.kind === 'speeding') react('boss_speeding'); else if (e.kind === 'crash') react('boss_crash'); else if (e.kind === 'pavement') react('boss_pavement', undefined, 14, 150); });
  E.on('stop:arrive', (e) => { if (e.grade === 'zai' && H['ok:shut']) react('boss_praise', undefined, 4, 150); });
  E.on('stop:depart', (e) => { if (e.early) react('boss_early'); });

  const self: CoachPlus = {
    tutorial: false, prompt: null, reveal: () => shown, rescue: () => { const ok = rescue(g); if (ok) { towing = false; self.prompt = null; f.jam = f.wild = f.pavement = 0; end(); } return ok; },
    hint(id, text, keys, touch, again) { if (H[id] && !again) return; if (asked.some((a) => a.L.id === id)) return; asked.push({ L: { id, when: () => true, card: () => ({ text, keys, touch }) }, until: f.T + 12 }); if (again) { delete H[id]; delete H[id + ':2']; } },
    update(dt) {
      if (first && !g.bus.hold) welcome();
      if (g.jobs?.closed) { if (cur) end(); self.prompt = null; towing = false; mei.update(dt); return; } // race night: she only talks
      if (g.input.pressed('photo')) did.add('photo');
      if (self.prompt && !g.foot.near && g.input.pressed('use')) prompt.act(); // main.ts asks prompt first once it knows about it; then this finds nothing
      mei.update(dt); if ((acc += dt) >= STEP) { tick(acc); acc = 0; }
    },
  };
  return self;
}

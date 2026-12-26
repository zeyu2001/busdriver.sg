// The Marina Bay night race: once in a while the roads round the bay are closed, and six big slow things go round it twice. The lap is in prix/course, the rivals in prix/racers, walls and lamps in prix/scenery.
import * as THREE from 'three';
import { clamp } from '../core/shared';
import type { Game, Prix } from './api';
import type { Blip } from '../ui/hud';
import type { RouteDef, SpeakerKind } from '../core/types';
import type { HappenPlus } from './happen';
import { createBoard, lapTime, type Row } from './prix/board';
import { createCourse, type Course, type Spot } from './prix/course';
import { createCups, type Cups } from './prix/cups';
import { createFans, type Fans } from './prix/fans';
import { createField, type Field, type Racer } from './prix/racers';
import { createScenery, type Scenery } from './prix/scenery';

export const LAPS = 2, PAY = [40, 25, 15, 5, 5, 5], BUNCH = 13; // rounds; dollars for each place; metres between two rows of the grid
const HOUR = 19.75, KERB = 1.3 /* wall behind the room of a bus */, LAMP = 0.85, SLOT = 5 /* the player starts last: more to do */, KM = 3 /* of driving, or one shift, before she lets anybody race */;
const MEI = {
  grid: ['Captain, tonight they close the road for us. Big ones only, two rounds. Don\'t shame the depot!', 'Again ah? Okay. Same road, same uncles. This time drive in front of them.', 'Two rounds, captain. The bay is on your right. Please don\'t go and check.'],
  last: ['Last round, captain! Now then you press!', 'One more round! I already standing on my chair!'], lead: ['You are first! Don\'t look behind, look in front!', 'First! First! Nobody breathe!'], tail: ['Last place also got face, captain. But not a lot.', 'The view from behind is nice, is it?'],
  win: ['FIRST! I tell the whole depot already! I tell them before you even finish!', 'Number one! Tonight the kopi all on me. One cup each.'], podium: ['Top three! Steady, captain! Next time top one.', 'Not bad, not bad! The other depot very quiet now.'], rest: ['Never mind lah. Tomorrow you race the lift in my block.', 'Okay what, you finish. The bus also finish. Can already.'],
};
/** On the radio in free roam: the first time, and later. */
export const INVITE = ['Captain, good news! Tonight they close the road round Marina Bay for a race. Big ones only. I put your name down already.', 'Night race again tonight, captain. Uncle Seng go already. You going or not?', 'Marina Bay close the road again. Your starting place still there, last row.'];
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th'];
type Stage = '' | 'load' | 'grid' | 'run' | 'flag' | 'card';
/** For the testers. */
export interface PrixPlus extends Prix { readonly blips: Blip[]; readonly way: RouteDef | null; readonly prompt: Game['foot']['near']; readonly course: Course; readonly racers: Racer[]; readonly me: { s: number; lat: number; dist: number }; readonly clock: number; readonly boost: number; update(dt: number): void; readonly log: string[]; cups: Cups | null }

export function createPrix(g: Game, leave: () => void): PrixPlus {
  const L = () => course!.length, q: Spot = { x: 0, z: 0, heading: 0 }, v3 = new THREE.Vector3(), log: string[] = [], blips: Blip[] = [], R = () => g.random(), H = () => g.happen as HappenPlus; let course: Course | null = null, field: Field | null = null, scene: Scenery | null = null, fans: Fans | null = null, cups: Cups | null = null, board: ReturnType<typeof createBoard> | null = null;
  let stage: Stage = '', t = 0, clock = 0, dist = 0, s = 0, lat = 0, place = 6, seen = 6, lit = -1, off = 0, boost = 0, slip = 0, wrong = 0, bump = 0, pressed = 0, mine = 0, said = -99, turn = 0, lap = 1, best = 1e9, lapAt = 0, show = 0, count = 0, back = 0, blipT = 0, was = 0;
  const me = { s: 0, lat: 0, v: 0, half: 6, wide: 1.25, dist: 0 }, pick = (l: string[]) => l[Math.floor(R() * l.length)], mei = (l: string | string[]) => { const line = typeof l === 'string' ? l : pick(l); log.push(line); g.events.emit('say', { who: 'boss', line, from: 'radio' }); };
  const tell = (r: Racer, l: string[]) => { if (g.time - said < 7 || Math.hypot(r.x - g.bus.x, r.z - g.bus.z) > 45) return; said = g.time; const line = pick(l); log.push(`${r.who.name}: ${line}`); g.events.emit('say', { who: r.who.voice as SpeakerKind, line, x: r.x, y: 2.4, z: r.z, from: 'world' }); };
  const prompt = { key: 'E', text: 'Back on the course', act() { course!.at(s, clamp(lat, -course!.right(s) + 1, course!.left(s) - 1), q); g.bus.place(q.x, q.z, q.heading); back = wrong = 0; } };

  /** All of it away: walls, rivals, crowd. The town opens again. */
  function strip() { field?.clear(); fans?.clear(); cups?.clear(); scene?.dispose(); scene = null; cups = null; fans = null; board?.card(null); board?.show(false); g.bus.push = 0; g.traffic.density = 1; g.peds.density = 1; blips.length = 0; }
  function stop() { if (!stage) return; stage = ''; turn++; strip(); g.bus.hold = false; }

  async function start() {
    const my = ++turn, b = g.bus; course ??= createCourse(g.world); field ??= createField(g, course); board ??= createBoard(); board.card(null); board.show(false); stage = 'load'; b.doorsWant = false; b.push = 0; if (g.objective) { g.objective = null; g.events.emit('objective', { text: '' }); } g.hud.choice(null); g.law.reset(); g.traffic.density = 0; g.peds.density = 0;
    const slot = (i: number) => -(i * BUNCH) - 9; const at = slot(SLOT); course.at(at, SLOT % 2 ? -3 : 3, q); const [x, z, h] = [q.x, q.z, q.heading], gone = g.teleport(x, z, h);
    await new Promise((r) => setTimeout(r, 390)); if (my !== turn) return; // black now
    g.traffic.clear(x, z, 1e5); g.peds.clear(x, z, 1e5); g.sky.setHour(HOUR); H().clock.go('fair', 900); g.sky.setWeather('clear', true); g.env.wet = 0; if (!scene) { scene = createScenery(course, () => 0); g.scene.add(scene.group); } scene.lamps(0); scene.night(1); fans?.clear(); fans ??= createFans(g, course, H().sound); cups ??= createCups(g, course); cups.reset(); field.line([0, 1, 2, 3, 4].map(slot), Math.max(0, 0.15 - 0.035 * (g.save.prix?.wins ?? 0) + (g.save.prix?.wins ? 0 : 0.012 * Math.min(3, g.save.prix?.runs ?? 0))) /* kind until the first win, a little kinder after every try, and faster after every win */);
    await gone; if (my !== turn) return;
    b.hold = true; stage = 'grid'; t = clock = off = boost = slip = wrong = pressed = mine = back = 0; lit = -1; lap = 1; best = 1e9; lapAt = 0; place = seen = 6; bump = 0; dist = at; s = at + L(); lat = 0; count = 0; show = 2.4 + 5 * LAMP + 0.6 + R() * 1.3;
    board.show(true); board.place(6, 6); board.lap(`1/${LAPS}`); board.clock(lapTime(0)); board.gap('', ''); board.lamps(-1); board.wind(0); const p = g.save.prix; board.big('Marina Bay Night Race', p?.runs ? (p.place === 1 ? `Best time ${lapTime(p.time)}` : `Best so far: ${ORD[p.place - 1]}`) : 'Big ones only. Two rounds.', 2.5); mei(p?.runs ? MEI.grid.slice(1) : MEI.grid[0]);
  }

  /** The walls: whichever corner of the bus is through one is pushed back, and it scrapes along. */
  function walls(dt: number) {
    const b = g.bus, C = course!, S = b.spec, zf = S.wheelbase / 2 + S.frontOverhang, zr = -S.wheelbase / 2 - S.rearOverhang; bump -= dt; let f = 0, r = 0;
    for (const lz of [zf, zr]) for (const lx of [S.width / 2, -S.width / 2]) { b.toWorld(lx, 0, lz, v3); const p = C.find(v3.x, v3.z, s), o = p.lat > 0 ? p.lat - C.left(p.s) - KERB : p.lat + C.right(p.s) + KERB; if ((p.lat > 0 ? o > 0 : o < 0) && Math.abs(o) < 6) { if (lz > 0) { if (Math.abs(o) > Math.abs(f)) f = o; } else if (Math.abs(o) > Math.abs(r)) r = o; } }
    if (!f && !r) return; C.at(s, 0, q); const hc = Math.cos(q.heading), hs = Math.sin(q.heading), o = Math.abs(f) > Math.abs(r) ? f : r, side = Math.sign(o), into = side * (Math.sin(b.heading) * hc - Math.cos(b.heading) * hs) * b.speed; b.x -= hc * o; b.z += hs * o; if (f) b.heading -= clamp((f - r) / (zf - zr), -0.05, 0.05) * (b.speed >= 0 ? 1 : 0.3); const k = clamp(into / Math.max(3, Math.abs(b.speed)), 0, 1); /* one knock, then it scrapes along */ if (into > 0) b.speed *= bump <= 0 ? 1 - k * 0.6 : Math.exp(-dt * k * 5); b.speed *= Math.exp(-dt * 0.45);
    if (into > 1.2 && bump <= 0) { bump = 0.6; b.toWorld((S.width / 2) * side, 0, f ? zf : zr, v3); g.events.emit('bus:bump', { speed: into, what: 'barrier', x: v3.x, z: v3.z }); g.shake(clamp(into / 9, 0.12, 0.7)); }
  }
  /** Where everybody is, in order. */
  function order(): (Racer | null)[] { return [...field!.racers, null].sort((a, b) => { const ta = a ? a.time : mine, tb = b ? b.time : mine; if (ta || tb) return ta && tb ? ta - tb : ta ? -1 : 1; return (b ? b.dist : dist) - (a ? a.dist : dist); }); }

  function tower() {
    const l = order(), i = l.indexOf(null); place = i + 1; board!.place(place, 6); board!.lap(`${Math.min(LAPS, lap)}/${LAPS}`); board!.clock(lapTime(mine || clock)); const o = i > 0 ? l[i - 1] : l[1]; if (o) { const d = Math.abs(o.dist - dist) / Math.max(8, i > 0 ? g.bus.speed : o.v); board!.gap(i > 0 ? `Behind ${o.who.name}` : `Ahead of ${o.who.name}`, d > 99 ? 'Far' : `${d.toFixed(1)} s`); }
    if (stage !== 'run' || clock < 4) { seen = place; return; } if (place < seen) { const r = l[i + 1]; if (r) tell(r, r.who.gone); g.audio?.play('points', 1, 1 + (6 - place) * 0.09); if (place === 1 && clock > 12) { board!.big('You lead!', '', 1.3); if (g.time - said > 3 && R() < 0.8) mei(MEI.lead); } } else if (place > seen) { const r = l[i - 1]; if (r) tell(r, r.who.by); } seen = place;
  }

  function cross() {
    lap++; const time = clock - lapAt; lapAt = clock; if (lap > LAPS) { finish(); return; } best = Math.min(best, time); g.audio?.play('objective'); board!.big(lap === LAPS ? 'Last round!' : `Round ${lap}`, `Round ${lap - 1}: ${lapTime(time)}`, 2); if (lap === LAPS) mei(place === 1 ? MEI.lead : place === 6 ? MEI.tail : MEI.last);
  }
  function finish() {
    mine = clock; stage = 'flag'; t = 0; const l = order(); place = l.indexOf(null) + 1; best = Math.min(best, mine - (lapAt === clock ? mine - best : lapAt)); const p = (g.save.prix ??= { time: 1e9, place: 9, runs: 0, wins: 0 }), first = place === 1 && !p.wins, record = mine < p.time && p.runs > 0; p.time = Math.min(p.time, mine); p.place = Math.min(p.place, place); p.runs++; if (place === 1) p.wins++;
    g.money(PAY[place - 1], 'Night race'); g.points([400, 250, 150, 60, 40, 20][place - 1], `Night race, ${ORD[place - 1]}`); g.audio?.play(place <= 3 ? 'shift_end' : 'can'); board!.big(place === 1 ? 'You won!' : `You finish ${ORD[place - 1]}`, record ? `New best time: ${lapTime(mine)}` : lapTime(mine), 3.8); mei(place === 1 ? MEI.win : place <= 3 ? MEI.podium : MEI.rest); count = place <= 3 ? 22 - place * 4 : 3; show = 0;
    if (first && !g.save.ornaments.includes('cup')) { g.save.ornaments.push('cup'); g.save.equip.ornament = 'cup'; g.bus.setKind(g.save.equip.bus); g.hud.toast('The winner\'s cup', 'It stands on your dashboard now', 'good'); } g.persist();
  }
  function card() {
    stage = 'card'; g.bus.hold = true; const b = board!, l = order(), rows: Row[] = l.map((r, i) => { const time = r ? r.time || clock + (LAPS * L() - r.dist) / 21 : mine; return { name: r?.who.name ?? 'You', colour: r?.who.colour ?? '#e2a400', time: i ? `+${Math.max(0.1, time - (l[0] ? l[0].time : mine)).toFixed(1)} s` : lapTime(time), pay: r ? '' : `$${PAY[place - 1]}`, me: !r }; });
    b.wind(0); b.card({ title: place === 1 ? 'Number one!' : place <= 3 ? `${ORD[place - 1]} place. Podium!` : `${ORD[place - 1]} place`, note: place === 1 ? 'Six big slow things went round the bay. You were the least slow.' : place <= 3 ? 'The depot frames the photo. A small frame.' : 'Kopi on the road gives a push. So does the wind behind a big one.', rows, again() { b.card(null); g.audio?.play('ui_click'); void start(); }, leave() { b.card(null); g.audio?.play('ui_click'); void home(); } });
  }
  /** Back to work: a black moment, and the road is an ordinary road again. */
  async function home() { const my = turn, b = g.bus, p = course!.at(s, clamp(-lat, 0, 0) + Math.min(course!.left(s) - 0.4, 4), q), gone = g.teleport(p.x, p.z, p.heading); await new Promise((r) => setTimeout(r, 390)); if (my !== turn) return; stage = ''; turn++; strip(); await gone; b.hold = false; leave(); }

  /** Rockets over the bay, in front of the player. */
  function rockets(dt: number) { if (count <= 0 || (off -= dt) > 0) return; off = 0.35 + R() * 0.5; count--; const h = g.bus.heading + (R() - 0.5) * 0.9, d = 330 + R() * 160, x = g.bus.x + Math.sin(h) * d, z = g.bus.z + Math.cos(h) * d, y = 110 + R() * 60; H().fx.shell(x, y, z, (['ball', 'willow', 'palm', 'crackle', 'ring'] as const)[Math.floor(R() * 5)], [0xff3b30, 0xffffff, 0xffc53a, 0x46d8ff, 0x63ff8a, 0xff6fb1][Math.floor(R() * 6)], 75 + R() * 40); H().sound.at('boom', x, y, z, 1.4); }

  const self: PrixPlus = {
    get open() { return !!g.save.prix || (g.save.stats?.km ?? 0) >= KM || Object.values(g.save.routes).some((r) => r.plays > 0); }, get on() { return !!stage; }, get stage() { return stage; }, get place() { return place; }, get clock() { return mine || clock; }, get boost() { return boost; }, log, blips, get way() { return stage ? course!.route : null; }, get course() { return (course ??= createCourse(g.world)); }, get racers() { return field?.racers ?? []; }, me, get cups() { return cups; },
    get prompt() { return stage === 'run' && back > 2.2 ? prompt : null; }, start() { void start(); }, stop,
    update(dt) {
      if (!stage || stage === 'load') return; const b = g.bus, C = course!, F = field!, len = L(); t += dt; was = s; const p = C.find(b.x, b.z, Math.abs(lat) > 40 ? undefined : s); let ds = p.s - was; if (ds > len / 2) ds -= len; if (ds < -len / 2) ds += len; if (stage !== 'grid' && Math.abs(ds) < 60) dist += ds; s = p.s; lat = p.lat; me.s = s; me.lat = lat; me.v = b.speed; me.dist = dist; me.half = (b.spec.wheelbase + b.spec.frontOverhang + b.spec.rearOverhang) / 2; me.wide = b.spec.width / 2;
      const go = stage !== 'grid'; F.step(dt, go, me, LAPS * len, clock + dt); fans?.step(s, dt); scene?.night(g.env.night); if ((stage === 'grid' || stage === 'flag') && Math.min(s, len - s) < 130) { C.at(0, C.left(0) + 4, q); H().sound.drums(q.x, 1.5, q.z, dt); }
      if ((blipT -= dt) <= 0) { blipT = 0.1; blips.length = 0; for (const r of F.racers) blips.push({ x: r.x, z: r.z, kind: 'rival', label: r.who.name }); }
      if (stage === 'grid') {
        const n = Math.floor((t - 2.4) / LAMP); if (n !== lit && t > 2.4 && n <= 5) { lit = n; board!.lamps(Math.min(5, n)); scene!.lamps(Math.min(5, n)); if (n > 0) g.audio?.play('cross_wait', 1, 1); }
        pressed = g.input.throttle > 0.3 ? pressed + dt : 0; if (t >= show) { stage = 'run'; clock = 0; b.hold = false; scene!.lamps(0); board!.lamps(-1); board!.big('Go lah!', '', 1.1); g.audio?.play('bell', 1, 1.5); H().sound.at('cheer', b.x, 2, b.z, 1.4); off = 0; t = 0; if (pressed > 0) t = 9; /* the foot was down already: no prize */ if (!g.save.hints['prix:start']) { g.save.hints['prix:start'] = 1; g.persist(); } } return;
      }
      clock += dt; const wind = b.push; boost = Math.max(0, boost - dt); if (stage === 'run' && t < 0.45 && g.input.throttle > 0.5) { t = 9; boost = 2; board!.big('Steady start!', '', 1.2); g.audio?.play('steady'); }
      if (stage === 'run' || stage === 'flag') walls(dt); rockets(dt);
      if (stage === 'run') {
        if (cups!.take(s, lat, me.half, dt)) { boost = 3.4; g.audio?.play('collect', 1, 1.2); board!.big('Kopi-O!', '', 0.9); g.shake(0.1); }
        // the still air behind a big one
        let near = false; for (const r of F.racers) { let d = r.s - s; if (d < -len / 2) d += len; if (d > 0 && d < me.half + r.half + 24 && Math.abs(r.lat - lat) < 1.5 && b.speed > 13) near = true; } slip = clamp(slip + (near ? dt * 1.4 : -dt * 1.8), 0, 1); b.push = boost > 0 ? 3.4 : slip * 1.5; if (slip > 0.9 && !g.save.hints['prix:slip']) { g.save.hints['prix:slip'] = 1; g.persist(); mei('Stay close behind him, captain! No wind there. Then swing out!'); }
        if (!g.save.hints['prix:kopi'] && cups!.ahead(s) < 90 && clock > 6) { g.save.hints['prix:kopi'] = 1; g.persist(); mei('Kopi on the road! Drive over it, you go faster!'); }
        C.at(s, 0, q); const c = Math.cos(b.heading - q.heading); wrong = c < -0.2 ? wrong + dt : 0; if (wrong > 1.6 && Math.floor(wrong / 2.4) !== Math.floor((wrong - dt) / 2.4)) board!.big('Wrong way', 'Turn round, captain', 1.8); back = wrong > 3 || (Math.abs(b.speed) < 1 && clock > 5) || Math.abs(lat) > 14 ? back + dt : 0;
        while (stage === 'run' && dist >= lap * len) cross(); tower(); if (F.racers.every((r) => r.time > 0) && clock > Math.max(...F.racers.map((r) => r.time)) + 45) { board!.big('Race over', 'Everybody went home', 2); finish(); }
      } else b.push = 0;
      if (b.push !== wind || boost > 0) board!.wind(boost > 0 ? 2 : slip > 0.6 && stage === 'run' ? 1 : 0);
      if (stage === 'flag') { board!.clock(lapTime(mine)); if (t > 4.6) card(); }
    },
  };
  return self;
}

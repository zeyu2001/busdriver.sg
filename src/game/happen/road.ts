// Things that are wrong with the road today: works, a flood, a dead car, a dead signal, a trolley on the run.
import * as THREE from 'three';
import type { PropItem } from '../../world/props';
import { clamp, wrap } from '../../core/shared';
import { floodMesh } from './fx';
import type { Act, Pt, Soul } from './kit';

const pt: Pt = { x: 0, y: 0, z: 0, heading: 0 }, pick = <T>(r: number, l: T[]) => l[Math.floor(r * l.length)];
/** A soft thing in the road: knocked over when the bus covers it. */
interface Loose { x: number; z: number; r: number; kick(vx: number, vz: number): void; down: boolean }

export const roadworks: Act = {
  id: 'roadworks', weight: () => 1,
  start(t) {
    const { g, road, cast } = t, o = road.find({ min: 72, max: 130, lanes: 2, before: 34, after: 34, walk: true }); if (!o) return null;
    const LEN = 40, edge = -o.lw / 2 + 0.2, cones: PropItem[] = [], bars: PropItem[] = [], at = (a: number, l: number, list: PropItem[], turn = 0) => { road.pt(o, a, l, pt); list.push({ x: pt.x, y: o.y, z: pt.z, h: pt.heading + Math.PI + turn }); };
    for (let i = 0; i <= 5; i++) at(-LEN / 2 - 10 + i * 2.2, o.kerb - 0.5 - (i / 5) * (o.kerb - 0.5 - edge), cones); for (let a = -LEN / 2 + 4; a <= LEN / 2; a += 4) at(a, edge, cones); for (const l of [0.95, -0.6]) at(-LEN / 2 + 3.2, l, bars, l > 0 ? 0.12 : -0.08); at(LEN / 2 + 0.5, 0.3, bars, Math.PI);
    const cr = cast.props('cone', cones), br = cast.props('works_barrier', bars), loose: Loose[] = [...cones.map((c, i) => ({ x: c.x, z: c.z, r: 0.2, kick: cr[i].kick, down: false })), ...bars.map((c, i) => ({ x: c.x, z: c.z, r: 0.6, kick: br[i].kick, down: false }))];
    // one works, three watch
    road.pt(o, -LEN / 2 - 7, 0.75, pt); const flag = cast.person('worker', pt.x, pt.z, pt.heading + Math.PI, 'flag'); road.pt(o, 3, 0.2, pt); const hole = cast.add(new THREE.Group()); hole.position.set(pt.x, o.y, pt.z); hole.rotation.y = pt.heading; hole.add(t.models.heap()); road.pt(o, 0.9, 0.5, pt); const dig = cast.person('worker', pt.x, pt.z, pt.heading, 'wave'); for (let i = 0; i < 3; i++) { road.pt(o, 5.4 + (i % 2) * 0.5, 1 - i * 0.75, pt); cast.person(i === 1 ? 'uncle' : 'worker', pt.x, pt.z, pt.heading + Math.PI + (i - 1) * 0.35, i === 2 ? 'phone' : 'idle'); }
    for (const q of cast.souls) q.solid = false; road.pt(o, -LEN / 2 + 8.5, 0.1, pt); g.traffic.clear(pt.x, pt.z, 6); const truck = cast.car('lorry', pt.x, pt.z, pt.heading); if (truck) cast.stop(truck); let open = 0, hit = 0, close = 9, inside = 0, told = false, clank = 0; t.tell(g, 'boss', pick(g.random(), ['Road works ahead, left lane closed. Again. Yes, same road.', 'Left lane closed ahead. They dig, they cover, they dig again.']));
    return { step(dt) {
      const b = g.bus, v = b.speed, d = road.to(o.x, o.z, o.heading); if (!told && d < 74) { told = true; g.coach.hint('happen:roadworks', 'Left lane closed. Move right, slowly past the cones.'); }
      for (const c of loose) { if (c.down) continue; const gap = road.gap(c.x, c.z); if (gap < c.r && Math.abs(v) > 0.2) { c.down = true; hit++; c.kick(Math.sin(b.heading) * v + (g.random() - 0.5) * 2, Math.cos(b.heading) * v + (g.random() - 0.5) * 2); g.events.emit('bus:bump', { speed: Math.abs(v), what: 'prop', x: c.x, z: c.z }); if (hit <= 4) g.money(-1, 'New cone'); if (hit === 1) t.tell(g, 'anneh', ['Boss! That one is my cone!', 'Aiyo, boss! Cone also must eat, you know!', 'Aiyo! Sixteen cones, now fifteen only!'], flag?.h); if (hit === 4) t.tell(g, 'uncle', ['Bowling, is it? Got strike already.', 'You collect cones, is it?', 'Wah, spare. One more ball.']); } else if (d < 20 && d > -LEN) close = Math.min(close, gap); }
      if (Math.abs(d) < LEN / 2) inside += dt; if ((clank -= dt) <= 0 && Math.abs(d) < 90) { clank = 1.1 + g.random() * 1.6; if (dig) g.audio?.at('build_clank', dig.h.x, 1, dig.h.z, 0.5); }
      if (flag && flag.fled < 0) flag.face = d > -8 ? Math.atan2(b.x - flag.h.x, b.z - flag.h.z) : flag.face;
      // somebody who does not dare to go round is not left here: they close the hole and open the lane
      if (!open && t.hurry && d > -LEN / 2) { open = 0.01; t.tell(g, 'anneh', 'Okay, okay, boss! We cover back. Tomorrow dig again.', flag?.h); cast.souls.forEach((q, i) => { road.pt(o, (i - 2) * 3, o.kerb + 1.1 + (i % 2) * 0.6, pt); cast.go(q, pt.x, pt.z, 3, 'idle', o.heading - Math.PI / 2); }); }
      if (open) { open += dt; const s = Math.sin(o.heading), c = Math.cos(o.heading); for (let i = 0; i < loose.length; i++) { const l = loose[i]; if (l.down || open < 0.5 + i * 0.07) continue; l.down = true; l.kick(c * 3.4 + s * 0.4, -s * 3.4 + c * 0.4); } if (hole.visible && open > 1.3) { hole.visible = false; t.fx.steam(hole.position.x, o.y + 0.3, hole.position.z, 0.8, 0.5, 1.6); } if (truck && open > 1.4 && open - dt <= 1.4) cast.drive(truck); }
      if (d < -LEN / 2 - 14) { if (!open && !hit && inside > 0.5) { const k = close < 0.45; g.points(k ? 50 : 30, k ? 'Paper-thin squeeze' : 'Past the road works', { x: b.x, y: 3, z: b.z }); if (flag) t.tell(g, 'anneh', ['Wah, so near also never touch! Steady!', 'Nice one, boss! Like that must drive!', 'Correct, boss! Slowly also can reach!'], flag.h); } return true; } return false;
    } };
  },
};

export const flood: Act = {
  id: 'flood', weight: (t) => (t.g.env.wet > 0.75 && t.g.env.rain > 0.25 ? 3.5 : 0),
  start(t) {
    const { g, road, cast, fx, sound } = t, o = road.find({ min: 70, max: 125, before: 14, after: 14, walk: true }); if (!o) return null; const LEN = 19, W = Math.min(o.kerb + o.far, o.lw * 2 + 1.4), F = floodMesh(W, LEN), m = cast.add(F.mesh, () => { F.mesh.geometry.dispose(); (F.mesh.material as THREE.Material).dispose(); }); road.pt(o, 0, o.kerb - W / 2, pt); m.position.set(pt.x, o.y + 0.035, pt.z); m.rotation.y = o.heading;
    road.pt(o, 2.5, o.kerb + 1.25, pt); const uncle = cast.person('uncle', pt.x, pt.z, o.heading - Math.PI / 2 - 0.3, 'phone'); if (uncle) uncle.h.umbrella = false; road.pt(o, -LEN / 2 - 9, o.kerb - 0.55, pt); const board = cast.add(t.models.board('FLOOD', 'GO SLOW')); board.position.set(pt.x, o.y, pt.z); board.rotation.y = o.heading + Math.PI; let time = 0, spray = 0, top = 0, wet = false, through = false, told = false, ended = false, sat = 0; const L = { x: 0, z: 0 }, sn = Math.sin(o.heading), cs = Math.cos(o.heading);
    t.tell(g, 'boss', ['Flash flood ahead. The drain is full, not my fault. Go slow.', 'Water on the road. They call it ponding. I call it swimming pool. Slow down.', 'Flood in front. Go slow, later everybody bathe for free.']);
    const local = (x: number, z: number) => { const dx = x - o.x, dz = z - o.z; L.x = dx * cs - dz * sn; L.z = dx * sn + dz * cs; return Math.abs(L.z) < LEN / 2 - 1 && L.x < o.kerb && L.x > o.kerb - W + 0.6; };
    const wheels = (dt: number) => {
      const b = g.bus, S = b.spec, v = Math.abs(b.speed); let inIt = false, reach = 0; if ((spray -= dt) < -0.2) spray = 0;
      for (const [lx, lz] of [[S.width / 2 - 0.2, S.wheelbase / 2], [-S.width / 2 + 0.2, S.wheelbase / 2], [S.width / 2 - 0.2, -S.wheelbase / 2], [-S.width / 2 + 0.2, -S.wheelbase / 2]]) { const bs = Math.sin(b.heading), bc = Math.cos(b.heading), x = b.x + bc * lx + bs * lz, z = b.z - bs * lx + bc * lz; if (!local(x, z)) continue; inIt = true; if (v < 1.2) continue; const k = clamp(v / 11, 0.08, 1); if (spray <= 0) { const side = Math.sign(lx); for (let i = 0; i < (k > 0.45 ? 3 : 1); i++) fx.splash(x + bs * (i - 1) * 0.8, o.y + 0.1, z + bc * (i - 1) * 0.8, bc * side * k * 1.5 + bs * 0.35, -bs * side * k * 1.5 + bc * 0.35, k); if (lx > 0) reach = Math.max(reach, k); } }
      if (inIt) { top = Math.max(top, v); if (spray <= 0) { spray = 0.055; if (v > 1.2 && g.random() < 0.16) sound.at('splash', b.x, 0.3, b.z, clamp(v / 9, 0.15, 1)); } b.speed -= b.speed * Math.min(0.5, 0.13 * dt * (v > 6 ? 2.4 : 1)); } // deep water holds the bus back
      F.push.value += ((inIt ? clamp(v / 9, 0, 1) : 0) - F.push.value) * Math.min(1, dt * (inIt ? 6 : 0.8)); return inIt ? reach : -1;
    };
    return {
      step(dt) {
        time += dt; F.level.value = Math.min(1, time / 2.5); const b = g.bus, v = Math.abs(b.speed), d = road.to(o.x, o.z, o.heading), k = wheels(dt); if (!told && d < 60) { told = true; g.coach.hint('happen:flood', 'Deep water. Slow down, or somebody gets a shower.'); }
        for (const c of g.traffic.cars) if (c.speed > 2 && Math.abs(c.x - o.x) < 22 && Math.abs(c.z - o.z) < 22 && local(c.x, c.z)) { c.speed = Math.min(c.speed, 4.5); if (g.random() < dt * 6) fx.splash(c.x, 0.1, c.z, cs * 0.5, -sn * 0.5, 0.25); }
        if (uncle && !wet && k > 0.42 && v > 5) { local(b.x, b.z); const a = L.z + b.spec.wheelbase / 2; if (a > -4 && L.z < 6 && road.gap(uncle.h.x, uncle.h.z) < 6.5) { wet = true; sound.at('splash', uncle.h.x, 1, uncle.h.z, 1.4); for (let i = 0; i < 7; i++) fx.splash(uncle.h.x - cs * 1.5, 0.3, uncle.h.z + sn * 1.5, cs * 1.4, -sn * 1.4, 0.9); } }
        if (wet) { sat += dt; if (uncle && sat > 0.25 && sat < 5 && uncle.fled < 0) { cast.do(uncle, sat < 0.9 ? 'fall' : 'angry', Math.atan2(b.x - uncle.h.x, b.z - uncle.h.z)); uncle.h.anim = sat < 0.9 ? 'queue' : 'angry'; if (g.random() < dt * 14) fx.splash(uncle.h.x, 1.3, uncle.h.z, 0, 0, 0.05); } if (sat > 0.7 && !ended) { ended = true; t.tell(g, 'uncle', pick(g.random(), ['Wah lau! I bathe already this morning!', 'My newspaper! I haven\'t read the 4D result!', 'Eh! This is dry-clean only!']), uncle?.h); g.points(5, 'SPLASH', uncle ? { x: uncle.h.x, y: 2.2, z: uncle.h.z } : undefined); g.law.add(0.45, 'Gave an uncle a shower'); } }
        if (!through && d < -LEN / 2 - 8) { through = true; if (!wet && top > 0.5 && top < 5.4) { g.points(40, 'Uncle stays dry', uncle ? { x: uncle.h.x, y: 2.2, z: uncle.h.z } : undefined); cast.do(uncle, 'wave'); t.tell(g, 'uncle', ['Wah, this captain slow down for me. Got heart.', 'Dry! Still dry! I must buy 4D today.', 'Good, good. This one his mother teach him well.'], uncle?.h); } } return through && (!wet || sat > 1.2);
      },
      rest(dt) { wheels(dt); sat += dt; if (wet && uncle && sat > 7) cast.do(uncle, 'idle'); },
    };
  },
};

export const stalled: Act = {
  id: 'stalled', weight: () => 0.9,
  start(t) {
    const { g, road, cast, sound } = t, o = road.find({ min: 72, max: 125, lanes: 2, before: 16, after: 22, walk: true }); if (!o) return null; g.traffic.clear(o.x, o.z, 9); const car = cast.car(pick(g.random(), ['sedan', 'hatch', 'mpv'] as const), o.x, o.z, o.heading); if (!car) return null; cast.stop(car);
    const lamps = cast.add(t.models.lamps()), pos = lamps.geometry.attributes.position as THREE.BufferAttribute, S = car.h, lit = () => { const s = Math.sin(car.heading), c = Math.cos(car.heading); for (let i = 0; i < 4; i++) { const lx = (i & 1 ? 1 : -1) * (S.width / 2 - 0.14), lz = (i & 2 ? 1 : -1) * (S.length / 2 - 0.06); pos.setXYZ(i, car.x + c * lx + s * lz, S.y + 0.78, car.z - s * lx + c * lz); } pos.needsUpdate = true; g.renderer.getDrawingBufferSize(V2); (lamps.material as THREE.ShaderMaterial).uniforms.uH.value = V2.y; };
    road.pt(o, -S.length / 2 - 8, 0.2, pt); const tri = cast.add(t.models.triangle()); tri.position.set(pt.x, o.y, pt.z); tri.rotation.y = o.heading + Math.PI; const TX = pt.x, TZ = pt.z; road.pt(o, S.length / 2 + 0.2, o.kerb + 0.9, pt); const who = cast.person(pick(g.random(), ['office_m', 'uncle', 'office_f'] as const), pt.x, pt.z, o.heading + Math.PI, 'phone');
    let crash = 0, going = 0, told = false, smoke = 0, honked = false, tri0 = true; t.tell(g, 'boss', ['Car break down in your lane. Go round, or wait for him. He say two minutes.', 'Got one car stuck in your lane. Bonnet open, head inside, phone also inside. Go round.', 'Breakdown in front. He bought it second-hand. Third-hand, maybe. Go round.']);
    return { step(dt) {
      const b = g.bus, d = road.to(o.x, o.z, o.heading), v = Math.abs(b.speed); if (!going) { lit();  }
      if (!told && d < 62) { told = true; g.coach.hint('happen:stalled', 'Car broke down. Indicate right and go round it.', 'X', 'Right'); }
      if ((smoke -= dt) < 0 && !going) { smoke = 0.16; const s = Math.sin(car.heading), c = Math.cos(car.heading), k = S.length / 2 - 0.7; t.fx.steam(car.x + s * k + c * (g.random() - 0.5), S.y + 0.95, car.z + c * k - s * (g.random() - 0.5), 0.35, 0.3, 2.2); }
      if (tri0 && road.gap(TX, TZ) < 0.25) { tri0 = false; tri.visible = false; t.fx.bits(TX, 0.2, TZ, 9, 0xe2331f, 3, 0.1); g.audio?.at('cone', TX, 0.3, TZ); g.money(-1, 'New triangle'); }
      if (t.toot && d < 30 && d > -12 && !honked) { honked = true; if (who) { g.say('honked_at', undefined, who.h); cast.do(who, 'angry', Math.atan2(b.x - who.h.x, b.z - who.h.z)); } }
      if (car.hitX || car.hitZ) crash += dt;
      if (!going && (t.hurry || crash > 2)) { going = 0.01; cast.go(who, car.x + Math.cos(o.heading) * 1.2, car.z - Math.sin(o.heading) * 1.2, 2.6); t.tell(g, 'office_m', ['Can already, can already! Sorry ah, captain!', 'Start already! Don\'t ask me how!', 'Sorry, sorry! My brother-in-law\'s car, sorry!'], who?.h); sound.at('ding', car.x, 1, car.z); }
      if (going) { going += dt; if (going > 1.3) { if (who && who.h.visible) { who.h.visible = false; lamps.visible = false; cast.drive(car); tri.visible = false; } if (going > 4) { g.points(15, 'Patience', { x: b.x, y: 3, z: b.z }); return true; } } return false; }
      if (d < -22) { if (!car.hitX && !car.hitZ) g.points(25, 'Round the breakdown', { x: b.x, y: 3, z: b.z }); return true; } return false;
    }, rest(dt) { if (!going) lit(); } };
  },
};
const V2 = new THREE.Vector2();

export const marshal: Act = {
  id: 'marshal', weight: (t) => (t.g.env.night > 0.35 ? 0 : 0.9),
  start(t) {
    const { g, road, cast, sound } = t, W = g.world, b = g.bus; let node = -1, sx = 0, sz = 0, sh = 0;
    const T = road.track, here = road.here(); if (T && here >= 0) { for (const l of T.lights) { const d = l.s - here; if (d > 55 && d < 130) { T.at(l.s, pt); node = l.node; sx = pt.x; sz = pt.z; sh = l.heading; break; } } }
    else { const n = W.nearestEdge(b.x, b.z, 14, b.heading, b.y); if (n) { const dir = Math.cos(n.heading - b.heading) > 0 ? 1 : -1, back = dir === 1 ? n.edge.sb : n.edge.sa, left = (dir === 1 ? n.edge.len - n.s : n.s) - back; if (back >= 0 && left > 55 && left < 140) { W.lanePoint(n.edge, dir === 1 ? n.edge.len - back : back, 0, dir, pt); node = dir === 1 ? n.edge.b : n.edge.a; sx = pt.x; sz = pt.z; sh = pt.heading; } } } if (node < 0 || !W.nodes[node].signal) return null;
    road.found.x = sx; road.found.z = sz; let phase: 'stop' | 'go' | 'off' = 'stop', time = 0, held = 0, told = false, whis = 0, ran = false; const real = W.signalState, junction = W.nodes[node].junc;
    // while the lamps are out the marshal is the signal, for everybody
    // while he changes sides there is an amber and a moment of red for all, as with lamps: a car caught halfway would stop there and everybody would yield to it for ever
    type Lamp = 'green' | 'amber' | 'red'; const now = (h: number): Lamp => real.call(W, node, h), other = sh + Math.PI / 2; let mine = now(sh), cross = now(other), change = 0;
    const lamps = (dt: number) => {
      if (phase === 'off') return; const go = phase === 'go'; let yes = go ? mine : cross, no = go ? cross : mine; if (yes === 'amber') yes = 'red'; if (no === 'green') { no = 'amber'; change = 0; } change += dt;
      if (no === 'amber' && change > 2.4) { no = 'red'; change = 0; } else if (no === 'red' && yes === 'red' && change > 1.2) yes = 'green'; mine = go ? yes : no; cross = go ? no : yes;
    };
    W.signalState = (n, h) => (phase === 'off' || (n !== node && (junction < 0 || W.nodes[n]?.junc !== junction)) ? real.call(W, n, h) : Math.abs(Math.cos(h - sh)) > 0.7 ? mine : cross);
    const group = cast.add(new THREE.Group(), () => { W.signalState = real; }); group.position.set(sx, 0, sz); for (const l of road.lamps.values()) for (const p of l) { if (p.node === undefined || (p.node !== node && (junction < 0 || W.nodes[p.node]?.junc !== junction))) continue; const s = Math.sin(p.h), c = Math.cos(p.h), hang = (lx: number, ly: number, lz: number) => { const q = t.models.bag(); q.position.set(p.x + c * lx + s * lz - sx, p.y + ly, p.z - s * lx + c * lz - sz); q.rotation.y = p.h; group.add(q); }; hang(0, 3.12, 0.2); if (p.arm) hang(5.2 + ((p.sx ?? 5.5) - 5.5) * 0.95, 5.98, 0.16); }
    const s = Math.sin(sh), c = Math.cos(sh), board = cast.add(t.models.board('SIGNAL|SPOIL', 'LOOK AT|UNCLE')); board.position.set(sx + c * 2.6 + s * 0.6, W.groundY(sx + c * 2.6, sz - s * 2.6, 0.3), sz - s * 2.6 + c * 0.6); board.rotation.y = sh + Math.PI; const mx = sx + s * 5.5 + c * 1.9, mz = sz + c * 5.5 - s * 1.9, man = cast.person('worker', mx, mz, sh + Math.PI, 'flag'); if (man) man.solid = false;
    t.tell(g, 'boss', ['Traffic light spoil at the next junction. Got one uncle directing. Look at him, not at the light.', 'Next junction, light not working. One uncle in charge. Nobody asked him, but he is good.', 'Light spoil in front. Follow the uncle\'s hand, not your heart.']);
    return {
      step(dt) {
        time += dt; lamps(dt); const d = road.to(sx, sz, sh), v = Math.abs(b.speed); if (!told && d < 55) { told = true; g.coach.hint('happen:marshal', 'The lights are out. Stop at the line until the uncle waves you through.'); }
        if (man && man.fled < 0 && phase === 'stop') { man.face = Math.atan2(b.x - mx, b.z - mz); cast.do(man, 'flag'); } if (d < 90 && v < 1) held += t.toot ? 1.5 : dt; if ((whis -= dt) < 0 && d < 60 && d > -8) { whis = phase === 'go' ? 1.2 : 3.4; sound.at('whistle', mx, 1.6, mz, 0.7); }
        if (phase === 'stop' && (held > 2.6 || (d < -1 && d > -20))) { if (d < -1) { ran = true; t.tell(g, 'uncle', ['Oi! I wave stop, you think I wave hello?', 'Hello! This hand mean stop! Universal one!', 'You! Yes, you, big green one! Never see me ah?'], man?.h); g.law.add(0.2, 'Ignored the uncle'); } phase = 'go'; time = 0; if (man) { cast.do(man, 'wave', sh + Math.PI); if (!ran) t.tell(g, 'uncle', pick(g.random(), ['Come, come, come! Bus first!', 'Go, go! What you waiting for? Christmas?', 'Big bus first! Taxi, you wait!']), man.h); } }
        if (phase === 'go' && d < -13) { if (!ran) { g.points(30, 'Uncle waved you through', { x: mx, y: 2.4, z: mz }); } return true; } return phase === 'go' && time > 35;
      },
      rest(dt) { lamps(dt); time += dt; if (time > 5 && phase === 'go' && road.gap(sx, sz) > 8 && now(sh) === mine && now(other) === cross) phase = 'off'; }, // the lamps take over when they say the same as he does
      end() { W.signalState = real; },
    };
  },
};

export const trolley: Act = {
  id: 'trolley', weight: (t) => (t.g.env.rain > 0.5 ? 0.3 : 1),
  start(t) {
    const { g, road, cast, fx, sound } = t, W = g.world, o = road.find({ min: 62, max: 105, before: 34, after: 6, walk: true }); if (!o) return null; const cart = cast.add(t.models.trolley()); road.pt(o, 6, o.kerb + 1.2, pt); let x = pt.x, z = pt.z, y = road.y(o, x, z), vx = 0, vz = 0, h = o.heading + Math.PI, spin = 0, time = 0, state: 'wait' | 'roll' | 'fly' | 'still' = 'wait', vy = 0, roll = 0, rattle = 0, got = 0, told = false; const s = Math.sin(o.heading), c = Math.cos(o.heading);
    const auntie: Soul | null = cast.person('auntie', x + s * 1.2, z + c * 1.2, o.heading + Math.PI, 'phone'); let missed = false, home = -1, rolled = 0; cart.position.set(x, y, z); cart.rotation.y = h;
    return {
      step(dt) {
        time += dt; road.found.x = x; road.found.z = z; const b = g.bus, d = road.to(x, z, o.heading), v = Math.abs(b.speed);
        if (state === 'wait' && (d < 62)) { state = 'roll'; vx = -s * 1.2 - c * 0.75; vz = -c * 1.2 + s * 0.75; t.tell(g, 'auntie', ['My trolley! Stop the trolley! My kangkong!', 'Help! My trolley go without me!', 'Catch it! Inside got my whole week!'], auntie?.h); }
        if (state === 'roll') { rolled += dt;
          const sp = Math.hypot(vx, vz), k = Math.min(3.6, sp + dt * 0.9) / Math.max(sp, 0.01); vx *= k; vz *= k; const lat = (x - o.x) * c - (z - o.z) * s, aim = -0.2 + Math.sin(time * 0.6) * 0.5; const want = clamp((aim - lat) * 0.5, -1, 1), now = vx * c - vz * s; vx += c * (want - now) * Math.min(1, dt * 1.6); vz -= s * (want - now) * Math.min(1, dt * 1.6); x += vx * dt; z += vz * dt; h += wrap(Math.atan2(vx, vz) + Math.sin(time * 5) * 0.12 - h) * Math.min(1, dt * 5); cart.rotation.z = Math.sin(time * 23) * 0.012;
          if ((rattle -= dt) < 0) { rattle = 0.2; sound.at('rattle', x, 0.6, z, 0.8); } const gap = road.gap(x, z), along = (x - o.x) * s + (z - o.z) * c; if (!told && d < 52) { told = true; g.coach.hint('happen:trolley', 'Runaway trolley! Stop, and let the bus catch it.'); }
          if (road.car(x, z, 0.4)) { state = 'still'; missed = true; sound.at('rattle', x, 0.6, z, 1.2); }
          if (gap < 0.45) { if (v < 3.2) { got = 1; state = 'still'; sound.at('rattle', x, 0.6, z, 1.3); } else { state = 'fly'; got = -1; vx = Math.sin(b.heading) * b.speed * 1.15 + c * (road.side(x, z) > 0 ? 3 : -3); vz = Math.cos(b.heading) * b.speed * 1.15 - s * (road.side(x, z) > 0 ? 3 : -3); vy = 2.5 + v * 0.25; spin = 4 + v * 0.3; g.events.emit('bus:bump', { speed: v, what: 'prop', x, z }); fx.bits(x, 1, z, 16, 0x5aa244, 4, 0.12); fx.bits(x, 1, z, 6, 0xd23b2f, 4, 0.14); } }
          else if (along < -60 || d < -9 || (W.surface(x, z, o.y) !== 'road' && rolled > 5)) { state = 'still'; missed = true; }
        } else if (state === 'still' && got > 0 && road.gap(x, z) < 0.4 && v > 0.05) { x += Math.sin(b.heading) * b.speed * dt; z += Math.cos(b.heading) * b.speed * dt; // the bus pushes it along
        } else if (state === 'fly') { vy -= 9.8 * dt; x += vx * dt; z += vz * dt; y += vy * dt; roll += spin * dt; const g0 = W.groundY(x, z, 0.3); if (y < g0) { y = g0; vy = vy < -2 ? -vy * 0.35 : 0; vx *= 0.6; vz *= 0.6; spin *= 0.5; if (vy === 0 && Math.hypot(vx, vz) < 0.5) state = 'still'; } cart.rotation.z = vy === 0 && state === 'still' ? Math.PI / 2 : roll; }
        if (state !== 'fly') y = road.y(o, x, z); cart.position.set(x, y + (Math.abs(Math.sin(cart.rotation.z)) > 0.5 ? 0.28 : 0), z); cart.rotation.y = h; if (state === 'roll') cast.block.splice(0, 2, x, z); else cast.block.length = 0;
        if (auntie && auntie.fled < 0 && state !== 'wait') { const dx = x - auntie.h.x, dz = z - auntie.h.z, l = Math.hypot(dx, dz); if (l > 1.7) cast.go(auntie, x - (dx / l) * 1.3, z - (dz / l) * 1.3, 3.1, state === 'still' ? (got < 0 ? 'angry' : 'wave') : 'idle'); else if (state === 'still') {
          if (got > 0) { g.money(1, 'Trolley coin'); g.points(50, 'Saved the kangkong', { x, y: 1.8, z }); t.tell(g, 'auntie', ['Thank you ah, captain! The one dollar inside, you keep.', 'Wah, captain, you save my dinner!', 'So kind! Next time I bake pineapple tart for you.'], auntie.h); } else if (got < 0) { t.tell(g, 'auntie', ['My eggs! Sunny side up already!', 'My tofu! Now it is soup!', 'Aiyo, my watermelon! Now watermelon juice.'], auntie.h); g.law.add(0.2, 'Flying trolley'); } else if (missed) t.tell(g, 'auntie', ['Haiya. Every week also like that.', 'Never mind. The exercise is good for me.', 'This trolley got its own life, I tell you.'], auntie.h);
          cast.do(auntie, got < 0 ? 'angry' : 'wave', Math.atan2(g.bus.x - auntie.h.x, g.bus.z - auntie.h.z)); home = got < 0 ? 2.4 : 1.4; return true; } }
        return road.to(x, z, o.heading) < -45;
      },
      // she picks it up and pushes it to the pavement, whatever became of the eggs
      rest(dt) { if (home < 0) return; if (home > 0) { home = t.hurry ? 0 : Math.max(0, home - dt); return; } const a = (x - o.x) * s + (z - o.z) * c; if (auntie) { cart.rotation.z = 0; road.pt(o, a > 5 && got >= 0 ? 5 : a, o.kerb + 1.6, pt); const dx = pt.x - x, dz = pt.z - z, l = Math.hypot(dx, dz); if (l > 0.15) { const k = Math.min(1, ((t.hurry ? 2.8 : 1.5) * dt) / l); x += dx * k; z += dz * k; h += wrap(Math.atan2(dx, dz) - h) * Math.min(1, dt * 4); y = road.y(o, x, z); cart.position.set(x, y, z); cart.rotation.y = h; auntie.h.x = x - Math.sin(h) * 0.85; auntie.h.z = z - Math.cos(h) * 0.85; auntie.h.y = road.y(o, auntie.h.x, auntie.h.z); auntie.h.heading = h; auntie.h.anim = 'walk'; auntie.h.speed = t.hurry ? 2.8 : 1.5; } else { cast.do(auntie, 'idle'); home = -1; } } },
    };
  },
};
export const roads: Act[] = [roadworks, flood, stalled, marshal, trolley];

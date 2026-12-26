// What can be taught, in order of urgency. A lesson has a moment (when), a proof that the player can do it (done), and words.
// The first wording comes first; the second one after 12 s of nothing, or the second time ever. No card = Auntie Mei only says it.
import { Vector3 } from 'three';
import type { Device } from '../../core/input';
import type { Situation } from '../lines';
import type { Game } from '../api';
import type { Facts } from './facts';

export interface Card { text: string; keys?: string; touch?: string }
export interface Lesson {
  id: string;
  when(): boolean;
  /** Seen doing it: never taught again, or not at all. Horn, camera and photo are noticed in coach.ts. */ done?(): boolean;
  card?(again: boolean): Card;
  say?: [Situation, number?];
  /** Her voice does not wait for the pause between cards. */ early?: boolean;
  /** Stays up until done or no longer true. Others go after a reading time. */ hold?: boolean;
  /** Also in rough moments, because it is the way out of one. */ tough?: boolean;
  /** Only before the first route is finished. */ drill?: boolean;
  /** Still not done after both wordings: show where. */ point?(): void;
}
/** Things that happened and are worth a word when there is a quiet moment. Seconds since, Infinity = never. */
export interface News { brake: number; bell: number; complaint: number; missed: number; collect: number; pay: number; result: number }

export function createLessons(g: Game, f: Facts, news: News, tow: () => boolean): Lesson[] {
  const b = g.bus, by = <T>(o: Partial<Record<Device, T>> & { keys: T }): T => o[g.input.device] ?? o.keys, at = new Vector3();
  const steer = () => g.save.settings.steer, GO = () => by({ keys: 'W', pad: 'RT' }), STOP = () => by({ keys: 'S', pad: 'LT' });
  const lookAt = (x: number, y: number, z: number) => g.glance(x, y, z, 2.2), box = () => { if (f.stop) lookAt(f.stop.bx, f.stop.y + 0.5, f.stop.bz); }, door = () => { b.toWorld(1.3, 1.5, 4.5, at); lookAt(at.x, at.y, at.z); };
  const standing = () => f.drive && f.v < 0.6, /* a bit crooked also counts, once they have had a few seconds to do better */ canOpen = () => f.ready || f.reach && f.still > 5, shutDoors = () => b.doorF < 0.05 && b.doorR < 0.05, off = () => !g.shift.route, sight = (kind: RegExp, r: number) => g.places.find((p) => kind.test(p.kind) && Math.hypot(p.x - g.px, p.z - g.pz) < r);
  return [
    // ---- ways out of trouble
    { id: 'tow', tough: true, hold: true, when: () => f.drive && tow(), card: () => ({ text: 'Really stuck, ah? Never mind. I put you back on the road.', keys: 'E' }) },
    { id: 'stuck', tough: true, hold: true, when: () => f.drive && b.stuck > 4 && !tow(), done: () => f.reverse > 1 && f.jam > 1, card: () => ({ text: by({ keys: 'Stuck? Hold this to reverse, then steer away.', touch: 'Stuck? Hold Brake to reverse, then steer away.', pad: 'Stuck? Hold this to reverse, then steer away.' }), keys: STOP(), touch: 'Brake' }) },
    { id: 'pavement', tough: true, when: () => f.drive && f.pavement > 1.5 && f.v > 1, say: ['boss_pavement'], card: () => ({ text: 'Pavement is for people. Steer back to the road, slowly.' }) },
    { id: 'complaint', when: () => news.complaint < 30 && (f.drive || f.walk), say: ['boss_complaint', 0], card: () => ({ text: 'Angry faces are complaints. Be nice and they go away. Too many, and the police come.' }) },
    { id: 'missed', when: () => news.missed < 10 && news.missed > 3 && f.drive, card: () => ({ text: 'Cannot turn back for one stop. Catch the next one.' }) },

    // ---- the first stop: go, steer, slow down, stop in the box, doors, wait, shut
    { id: 'go', drill: true, hold: true, when: () => standing() && f.moved < 6 && shutDoors(), done: () => f.drive && b.speed > 2.2, say: ['boss_accelerate'], card: (again) => again
        ? { text: by({ keys: 'The bus is waiting for you, captain. Press W and don\'t let go.', touch: 'Right thumb on the Go pedal. Press, and keep pressing.', pad: 'Right trigger, captain. Squeeze it and hold.' }), keys: GO(), touch: 'Go' }
        : { text: by({ keys: 'Hold this to go.', touch: 'Hold the Go pedal.' }), keys: GO(), touch: 'Go' } },
    { id: 'steer', drill: true, hold: true, when: () => f.drive && f.v > 3 && f.moved > 10 && f.togo > Math.max(75, f.v * 13) /* over in time for the pause and the braking card */, done: () => f.steered > 0.5 || f.moved > 230 && f.pavement === 0, say: ['boss_steer', 0], card: (again) => {
        const how = steer() === 'tilt' ? 'Tilt the phone like a steering wheel.' : steer() === 'buttons' ? 'Left thumb on the arrows to steer.' : 'Turn the wheel with your left thumb.';
        return { text: again ? by({ keys: 'Try: a bit left, a bit right. She is long, but she listens.', touch: `${how} A bit left, a bit right.` }) : by({ keys: 'Steer left and right. Small small turns.', touch: `${how} Small small turns.` }), keys: by({ keys: 'A D', pad: 'w a s d' }), touch: steer() === 'wheel' ? 'wheel' : steer() === 'tilt' ? undefined : 'back' }; } },
    { id: 'slow', drill: true, hold: true, early: true, when: () => f.drive && f.near && f.togo > 6 && f.togo < Math.max(66, f.v * 6.5) && f.v > 5, done: () => f.drive && f.near && f.togo > -4 && f.togo < 50 && f.v < 4 && f.moved > 20, say: ['boss_stop_box', 0], point: box, card: (again) => ({ text: again
        ? by({ keys: 'Brake now, captain. Later you go past the stop.' }) : by({ keys: 'Bus stop coming. Let go, then brake early.', touch: 'Bus stop coming. Let go, then press Brake early.' }), keys: STOP(), touch: 'Brake' }) },
    { id: 'back', hold: true, early: true, when: () => f.drive && f.near && f.togo < -5.5 && f.togo > -26 && f.v < 1.5 && f.open === 0, done: () => f.reach && f.reverse > 0.8, say: ['boss_stop_box', 1], card: () => ({ text: by({ keys: 'Went past the box. Hold this and she comes back, slow slow.', touch: 'Went past the box. Hold Brake and she comes back, slow slow.' }), keys: STOP(), touch: 'Brake' }) },
    { id: 'box', drill: true, hold: true, when: () => f.drive && f.near && f.togo > -5.5 && f.togo < 34 && f.v < 7 && f.open === 0 && !(f.v < 0.5 && canOpen()), done: () => f.open > 0.3, point: box, card: (again) =>
        f.wide > 1.7 && f.togo < 12 ? f.v > 0.5 ? { text: 'Too far from the kerb. The aunties cannot jump. Closer, please.', keys: by({ keys: 'A', pad: 'w a s d' }), touch: steer() === 'wheel' ? 'wheel' : undefined }
          : { text: 'Too far from the kerb. Go back a bit, then come in closer.', keys: STOP(), touch: 'Brake' }
        : f.v < 0.5 && f.togo > 4.5 ? { text: 'Still short. A little bit more in front, into the bus stop box.', keys: GO(), touch: 'Go' }
        : { text: again ? 'Into the bus stop box, slow slow. The small picture says OK, then you stop.' : 'Roll in slowly. When the small picture says OK, stop.', keys: STOP(), touch: 'Brake' } },
    { id: 'doors', drill: true, hold: true, early: true, when: () => standing() && canOpen() && f.open === 0 && !b.doorsWant && !f.served, done: () => f.open > 0.3, say: ['boss_open_doors'], point: door, card: (again) => ({ text: again
        ? by({ keys: 'Everybody outside is looking at you, captain. Open the doors.' }) : f.good ? 'Nice. Now open the doors.' : 'A bit off, but can. Open the doors.', keys: 'F', touch: 'door' }) },
    { id: 'wait', drill: true, when: () => f.drive && f.open > 1.2 && !g.pax.done && (g.input.throttle > 0.3 || !b.doorsWant), say: ['boss_wait', 1], card: () => ({ text: b.doorsWant ? 'Wait first. Somebody still tapping the card.' : 'Eh, not everybody is in yet. Open again.', keys: b.doorsWant ? undefined : 'F', touch: b.doorsWant ? undefined : 'door' }) },
    { id: 'shut', drill: true, hold: true, early: true, when: () => f.drive && f.open > 2.5 && b.doorsWant && (g.pax.done && g.shift.late > -28 || f.open > 50), done: () => f.served && g.pax.done, say: ['boss_close_doors'], point: door, card: (again) => ({ text: again ? 'Same button as before. Doors shut first, then we go.' : 'Everybody in. Shut the doors.', keys: 'F', touch: 'door' }) },
    { id: 'off', drill: true, hold: true, when: () => f.drive && !!g.shift.route && f.served && f.still > 5 && shutDoors(), done: () => f.passed > 0 && f.v > 2, card: () => ({ text: by({ keys: 'Okay, off you go. Next stop is waiting.' }), keys: GO(), touch: 'Go' }) },

    // ---- the second stop and on: one new thing at a time
    { id: 'runner', when: () => f.drive && g.pax.runner > 0.5 && b.doorF > 0.3, card: () => ({ text: 'Somebody is running for your bus! Wait, or go. You are the captain.' }) },
    { id: 'red', drill: true, early: true, when: () => f.drive && f.red < 55 && f.v > 3, done: () => f.red < 14 && f.v < 0.4, say: ['boss_red_light', 0], card: () => ({ text: 'Stop before the white line. Easy easy.', keys: STOP(), touch: 'Brake' }) },
    { id: 'horn', hold: true, when: () => f.drive && f.block > 2.2 && f.moved > 60, card: (again) => ({ text: again ? 'Still blocking. Press the horn, say hello.' : 'Somebody in the way. One small horn will do.', keys: 'H', touch: 'horn' }) },
    { id: 'slowone', hold: true, when: () => f.drive && f.tail > 7 && f.passed >= (f.tut ? 1 : 0), done: () => b.horn && f.tail > 2, card: () => ({ text: 'Slow one in front. One horn, then he give way.', keys: 'H', touch: 'horn' }) },
    { id: 'bell', drill: true, when: () => f.drive && news.bell < 5 && f.v > 1, say: ['boss_bell'] },
    { id: 'strip', drill: true, when: () => f.drive && f.passed >= 1 && f.left > 9 && f.togo > 90 && f.v > 3, card: () => ({ text: 'See up there? Your next stop, and whether you are on time.' }) },
    { id: 'comfort', drill: true, when: () => f.drive && (news.brake < 14 && f.moved > 60 && f.v > 1 && f.togo > 40 || f.passed >= 1 && (f.open > 1.5 || f.passed > 1 && f.left < 8)), card: () => ({ text: news.brake < 14 ? 'See the kopi? Brake hard, it spills. The aunties also.' : 'The kopi is how your passengers feel. Smooth driving keeps it full.' }) },
    { id: 'signal', hold: true, when: () => f.drive && f.passed >= 2 && (f.open > 2 && g.pax.done || f.left < 4) && f.v < 6 && b.indicator !== 1, done: () => b.indicator === 1, card: () => ({ text: 'Leaving the stop? Signal right, let the cars know.', keys: 'X', touch: 'more indR' }) },
    { id: 'lane', drill: true, when: () => f.drive && f.passed >= 2 && f.busLane && f.calm > 5 && f.v > 6, say: ['boss_bus_lane'] },
    { id: 'camera', hold: true, when: () => f.drive && f.v > 5 && f.calm > 1.5 && (f.passed >= 1 || !f.tut && f.calmSum > 20), card: () => ({ text: 'Nice road, no jam. Want to sit in the driver\'s seat?', keys: 'C', touch: 'camera' }) },
    { id: 'radio', hold: true, when: () => f.drive && f.calm > 2 && f.passed >= (f.tut ? 2 : 1) && !!g.audio && !g.audio.radio.on, done: () => !!g.audio?.radio.on, card: () => ({ text: 'Too quiet, right? Put some music.', keys: 'Q', touch: 'more radio' }) },

    // ---- whenever it first happens, in any mode
    { id: 'night', hold: true, when: () => f.drive && g.env.night > 0.45 && !b.head && f.safe > 3, done: () => f.drive && b.head && g.env.night > 0.2, say: ['boss_night'], card: () => ({ text: 'Dark already. Put on the lights.', keys: 'L', touch: 'more lights' }) },
    { id: 'rain', when: () => f.drive && g.env.rain > 0.12, say: ['boss_rain'], card: () => ({ text: 'The wipers are automatic. The brakes are not.' }) },
    { id: 'reverse', when: () => f.drive && f.reverse > 0.8 && b.stuck < 1 && f.jam < 1 && !f.near, card: () => ({ text: 'Reversing. Slow slow, nobody can see behind a bus.' }) },
    { id: 'double', when: () => f.drive && b.kind === 'double' && f.v > 4, card: () => ({ text: 'Upstairs also got people. Slow down before the corner, not inside it.' }) },
    { id: 'collect', when: () => f.tut ? f.passed >= 3 && news.collect < 900 && f.calm > 3 : news.collect < 25, say: ['boss_collect'], card: () => ({ text: 'What you pick up goes in your album. There are more around.' }) },
    { id: 'walk', hold: true, when: () => f.walk, done: () => f.walked > 1, card: () => ({ text: by({ keys: 'Stretch your legs. The bus will wait.', touch: 'Left thumb to walk, right thumb to look around.', pad: 'Stretch your legs. The bus will wait.' }), keys: 'W A S D', touch: 'stick' }) },
    { id: 'talk', when: () => f.walk && !!g.foot.near && /talk|chat|ask|say|hello/i.test(g.foot.near.text), card: () => ({ text: 'You can talk to people, you know. Some even answer.', keys: 'E', touch: 'tap' }) },
    { id: 'run', when: () => f.walk && f.walked > 9, done: () => f.ran > 0.8, card: () => ({ text: by({ keys: 'In a hurry? Hold this and sprint.', touch: 'In a hurry? Tap the running man.', pad: 'In a hurry? Hold the right trigger and sprint.' }), keys: by({ keys: 'Shift', pad: 'RT' }), touch: 'run' }) },
    { id: 'free', when: () => f.drive && off() && !g.jobs?.busy && f.moved > 60, say: ['boss_walk'], card: () => ({ text: 'No timetable now. Drive anywhere you like.' }) },
    { id: 'result', when: () => news.result < 60 && f.drive && !off() && f.moved < 200, card: () => ({ text: 'New route, same idea. Want a break after? Free roam is on the first page.' }) },
    { id: 'pay', when: () => !f.tut && news.pay < 900 && g.save.money >= 5 && (off() || f.passed >= 1) && f.still < 20, card: () => ({ text: 'You got money already. The Depot, on the first page, sells paint, horns and other nonsense.' }) },
    { id: 'hawker', when: () => off() && !g.jobs?.busy && !!sight(/hawker|kopitiam/, f.walk ? 70 : 130) && f.safe > 3, say: ['boss_kopi'], card: () => ({ text: `${sight(/hawker|kopitiam/, 140)?.name ?? 'Food'} is just here. Park, get down, eat something.` }) },
    { id: 'photo', when: () => !!sight(/landmark/, 170) && (f.walk || off() && f.v < 3 || !off() && f.passed >= 1 && f.open > 2 && f.open < 12 && !g.pax.done), card: () => ({ text: `That one is ${sight(/landmark/, 180)?.name ?? 'famous'}. Take a photo, send your mother.`, keys: 'P', touch: f.walk ? 'photo' : 'more photo' }) },
  ];
}

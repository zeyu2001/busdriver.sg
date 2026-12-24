// The community cats: they look at whoever comes close, purr hearts at friends, and do not like the horn.
import type { Game } from '../api';
import { createSounds } from '../happen/sound';
import type { Burst } from './burst';
import type { Item, Shelf } from './shelf';
import { CATS, type Cat } from './things';
interface Live { cat: Cat; item: Item; hop: number; meow: number; heart: number; fled: number }
export interface Cats { live: Live[]; of(i: Item): Cat; /** Somebody new made friends. */ greet(i: Item): void; update(dt: number): void }

export function createCats(g: Game, shelf: Shelf, burst: Burst, known: (id: string) => boolean): Cats {
  const sound = createSounds(g), live: Live[] = CATS.map((cat) => ({ cat, item: { id: cat.id, kind: 'cat', x: cat.x, y: 0, z: cat.z, h: cat.h, seed: cat.seed, onGround: true, gone: false, ref: null }, hop: 0, meow: 0, heart: 0, fled: 0 })); shelf.add(live.map((l) => l.item));
  const floor = (l: Live) => g.world.groundY(l.item.x, l.item.z), love = (l: Live, n: number) => { l.heart = 14; burst.pop('heart', l.item.x, floor(l) + 0.45, l.item.z, n, 0xf0567a, 0, 0, 1.1); };
  /** A black cat is the only one that owns both poses: it sits up for visitors and lies down again after. */
  const pose = (l: Live, up: boolean) => { const s = l.cat.seed; if (s < 0.4 || s > 0.62) return; const seed = up ? 0.45 : s; if (seed !== l.item.seed) { l.item.seed = seed; shelf.redo(l.item); } };
  g.events.on('bus:horn', (e) => {
    if (!e.on || g.view === 'walk') return; for (const l of live) { const dx = l.item.x - g.bus.x, dz = l.item.z - g.bus.z, d = Math.hypot(dx, dz); if (d > 15 || !l.item.ref || l.fled) continue; l.fled = 25; l.item.ref.kick(dx / d, dz / d); g.say('cat_lady', 'makcik', { x: l.item.x, y: 1.5, z: l.item.z }); }
  });
  return {
    live, of: (i) => live.find((l) => l.item === i)!.cat,
    greet(i) { const l = live.find((x) => x.item === i)!; love(l, 7); l.hop = 1; l.meow = 6; sound.at('meow', i.x, 0.4, i.z, 1); },
    update(dt) {
      for (const l of live) {
        const i = l.item; if (!i.ref) { if (l.fled) { l.fled = 0; i.gone = false; } continue; } const dx = g.px - i.x, dz = g.pz - i.z, d = Math.hypot(dx, dz); if (l.meow > 0) l.meow -= dt; if (l.heart > 0) l.heart -= dt;
        if (l.fled) { i.gone = true; if ((l.fled -= dt) <= 0) { if (d < 45) l.fled = 1; else { l.fled = 0; i.gone = false; shelf.redo(i); } } continue; } // it comes home when nobody is looking
        if (d > 14) { pose(l, false); continue; } if (g.view !== 'walk') continue;
        if (d < 7) {
          pose(l, true); const a = Math.atan2(dx, dz) - i.h, turn = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(turn) > 0.25 || l.hop > 0) { i.h += Math.sign(turn) * Math.min(Math.abs(turn), dt * 2.4); l.hop = Math.max(0, l.hop - dt * 2.6); i.ref.set(i.x, floor(l) + Math.sin(l.hop * Math.PI) * 0.16, i.z, i.h); }
          if (d < 5 && l.meow <= 0) { l.meow = 9 + g.random() * 8; sound.at('meow', i.x, 0.4, i.z, 0.7); } if (d < 1.8 && l.heart <= 0 && known(i.id)) { love(l, 4); l.hop = 1; }
        }
      }
    },
  };
}

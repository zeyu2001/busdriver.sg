// Quiet moments: small talk, and in free roam one idea at a time for something nearby, with an arrow that goes away by itself.
import type { Game, Objective } from '../api';
import type { Facts } from './facts';
import { onDrink } from '../foot/perks';
import type { FootMore } from '../foot';
import type { Mei } from './mei';

interface Idea { key: string; kind: 'food' | 'cat' | 'view' | 'route'; x: number; z: number; name: string; d: number }
const GAP = 90, TALK = 55, STAY = 50;
const words = (told: Set<string>): Record<Idea['kind'], (n: string) => [objective: string, says: string]> => ({
  food: (n) => [`Kopi break: ${n}`, `${n} is near you. Eat already or not?`],
  cat: () => ['A cat, somewhere here', 'Captain, got one cat near you. Go and say hello.'],
  view: (n) => [`Go and see: ${n}`, told.size % 2 ? `${n} is that side. Tourists pay money to see, you know.` : `Not busy? ${n} is near. Go and see see look look.`],
  route: (n) => [`Service ${n} starts here`, `Service ${n} got no captain today. Just saying.`],
});

export function createSuggest(g: Game, f: Facts, mei: Mei) {
  const told = new Set<string>(), WORDS = words(told); let quiet = 0, since = GAP - 35, talk = 0, mine: Objective | null = null, left = 0, far = 0, was = '', place = '';
  const hush = () => { quiet = 0; };
  for (const k of ['score', 'bus:bump', 'offence', 'complaint', 'collect', 'stop:near', 'stop:arrive', 'bus:exit', 'bus:enter'] as const) g.events.on(k, hush);
  g.events.on('say', (e) => { if (e.who === 'boss') hush(); });
  onDrink.push(() => { if (place) drop(); });
  const show = (o: Objective | null) => { mine = o; g.objective = o; g.events.emit('objective', o ?? { text: '' }); };
  const drop = () => { if (mine && g.objective === mine) show(null); mine = null; };

  /** Where the drinks are, which can be on the other side of the building. Known exactly once the player is near. */
  const stall = (id: string) => { const s = (g.foot as Partial<FootMore>).town?.spots.find((q) => q.place.id === id); return s && (s.x ? { x: s.x, z: s.z } : s.at); };

  function ideas(): Idea[] {
    const near = f.walk ? 15 : 90, range = f.walk ? 260 : 1500, out: Idea[] = [], add = (key: string, kind: Idea['kind'], x: number, z: number, name: string) => { const d = Math.hypot(x - g.px, z - g.pz); if (!told.has(key) && d > near && d < range) out.push({ key, kind, x, z, name, d }); };
    for (const p of g.places) if (/hawker|kopitiam/.test(p.kind)) { const s = stall(p.id); add(p.id, 'food', s?.x ?? p.x, s?.z ?? p.z, p.name); } else if (p.kind === 'landmark') add(p.id, 'view', p.x, p.z, p.name);
    for (const b of g.finds.blips) if (/cat/i.test(b.kind + ' ' + (b.label ?? '')) && b.kind !== 'collect') add(`cat${Math.round(b.x)},${Math.round(b.z)}`, 'cat', b.x, b.z, '');
    if (!f.walk) g.world.routes.some((r, i) => { const sv = g.save.routes; if (i && !(sv[g.world.routes[i - 1].id]?.stars > 0)) return true; if (!(sv[r.id]?.stars > 0)) { const s = g.world.stops[r.stops[0]]; add('route' + r.id, 'route', s.bx, s.bz, r.service); } return false; });
    return out;
  }

  return {
    drop,
    tick(dt: number, busy: boolean) {
      if (!f.drive && !f.walk) return; since += dt; talk += dt; quiet = busy || f.safe < 1 ? 0 : quiet + dt;
      if (g.jobs?.busy) { drop(); hush(); return; } // a paid job is on offer or running
      if (mine) {
        if (g.objective !== mine) { mine.text = ''; mine = null; return; } // somebody else has something more important
        const s = place ? stall(place) : null; if (s) { mine.x = s.x; mine.z = s.z; } const d = Math.hypot(mine.x! - g.px, mine.z! - g.pz); far = Math.min(far, d); left -= dt; if (d < (f.walk ? 10 : 28) || d > far + 180 || left <= 0 || g.shift.route) drop(); return;
      }
      if (talk > TALK && quiet > 15 && f.still < 150 /* nobody there: no use talking */ && (g.shift.route ? f.passed >= 1 && f.togo > 90 : quiet > 30)) { talk = 0; mei.say('boss_radio'); }
      if (quiet < 22) return;
      if (since > GAP && !g.shift.route && !g.objective && !g.happen.current) {
        const all = ideas(), rest = all.filter((i) => i.kind !== was), i = (rest.length ? rest : all).sort((a, b) => a.d - b.d)[0]; since = 0;
        if (i) { told.add(i.key); was = i.kind; left = STAY; far = i.d; place = i.kind === 'food' ? i.key : ''; const [o, says] = WORDS[i.kind](i.name); show({ text: o, x: i.x, z: i.z }); mei.write(says); return; }
      }
    },
  };
}

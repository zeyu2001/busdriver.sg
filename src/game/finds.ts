// Everything there is to find in the city: tokens on the road, tissue packets, cats, old tickets, drinks and postcards. The parts are in finds/.
import type { Finds, Game } from './api';
import type { AlbumSet } from '../ui/menus';
import type { Blip } from '../ui/hud';
import { createBurst } from './finds/burst';
import { createCards } from './finds/cards';
import { createCats } from './finds/cats';
import { createCoins, MILES } from './finds/coins';
import { coin, drink as cup, LANDMARK } from './finds/pics';
import { createShelf, type Item } from './finds/shelf';
import { CATS, DRINKS, POSTCARDS, TICKETS, TISSUE, type Thing } from './finds/things';
import { onDrink } from './foot/perks';

export { DRINKS };
export interface FindsPlus extends Finds { /** A drink was bought at a stall: ids as in DRINKS, others are ignored. */ drink(id: string): void }
type SetId = 'tokens' | 'tissue' | 'cats' | 'tickets' | 'kopi' | 'postcards';
/** What a full set unlocks at the depot, and what one find pays. */
const PRIZE: Record<SetId, { kind: 'horn' | 'livery' | 'ornament'; id: string }> = { tokens: { kind: 'horn', id: 'huat' }, tissue: { kind: 'ornament', id: 'tissue' }, cats: { kind: 'ornament', id: 'cat' }, tickets: { kind: 'livery', id: 'national' }, kopi: { kind: 'livery', id: 'kopi' }, postcards: { kind: 'ornament', id: 'merlion' } };
const PAY: Record<SetId, number> = { tokens: 0, tissue: 0.5, cats: 2, tickets: 3, kopi: 0.5, postcards: 1 };
const OWN = { horn: 'horns', livery: 'liveries', ornament: 'ornaments' } as const;
const HEAD: Record<SetId, string> = { tokens: '', tissue: 'Choped!', cats: 'New friend', tickets: 'On the back of the ticket', kopi: 'In the kopi-dex', postcards: 'Postcard' };
const CAUGHT: Record<string, string> = { lion: 'The lion looked straight at you. Huat ah!', otters: 'Otter family portrait. Nobody blinked.', mynahs: 'Mynahs. They want a share of the profit.', icecream: 'Ice cream uncle. One dollar fifty, still.', cat: 'The cat did not agree to this photo.', roadworks: 'Six men, one shovel. A classic.', marshal: 'Uncle directing traffic. Nobody asked, everybody obeys.', stalled: 'Send to the group chat. Caption: sian.', trolley: 'A trolley, far from home.', tourist: 'A photo of somebody taking a photo.', flood: 'Ponding. Not flood. Ponding.', lizard: 'Two metres of lizard. His good side.', queue: 'So many people, zero idea.', uncle: 'His Majesty, at 12 km/h.', wedding: 'Eleven, twelve, twelve, twelve.', sofa: 'Open-air living room. No rent.', duck: 'It is only rented.' };
const NOTHING = ['Nice photo of the traffic.', 'Very artistic. Mostly road.', 'One finger in the picture. Try again.', 'Good photo of a tree. We have many.'];
const COINS = ['Twenty cents, found on the road. Finders keepers.', 'The coin box is getting heavy.', 'Pocket full. Please wear a belt.', 'The bank uncle knows your face already.', 'The coin machine asked you for change.', 'A thousand tokens. Somebody please count again.'];
const REACH = 1.9, LOOK = 0.25;

export function createFinds(g: Game): FindsPlus {
  const saved = g.save.collected, list = (s: SetId) => (saved[s] ??= []), known = (s: SetId, id: string) => list(s).includes(id), burst = createBurst(g.scene), shelf = createShelf(g);
  const item = (t: Thing) => ({ id: t.id, name: t.name, text: t.text, hint: t.hint });
  const sets: (AlbumSet & { id: SetId })[] = [
    { id: 'tokens', name: 'Bus tokens', items: MILES.map((n) => ({ id: 't' + n, name: n === 1 ? 'First token' : `${n} tokens`, icon: coin(n), text: COINS[MILES.indexOf(n)], hint: n === 1 ? 'Golden, floating, right on the road. Just drive.' : `${n} in total. They come back after ten minutes.` })) },
    { id: 'tissue', name: 'Choped!', line: 'On tables, counters and bus stop seats. Go on foot.', items: TISSUE.map((t) => ({ ...item(t), icon: 'tissue' })) },
    { id: 'cats', name: 'Community cats', line: 'Everybody feeds them, nobody owns them. Go close, slowly.', items: CATS.map((c) => ({ ...item(c), icon: 'cat:' + c.coat })) },
    { id: 'tickets', name: 'Old tickets', line: 'Golden paper, hidden in corners. Every ticket knows one true thing.', items: TICKETS.map((t) => ({ ...item(t), icon: `ticket:${t.paper}:${t.fare}` })) },
    { id: 'kopi', name: 'Kopi-dex', line: 'Order at a drinks stall. Every hawker centre has one.', items: DRINKS.map((d) => ({ id: d.id, name: d.name, text: d.text, icon: cup(d), hint: 'Ask the drinks uncle.' })) },
    { id: 'postcards', name: 'Postcards', line: 'Have a good look from close by, or take a photo from further away.', items: POSTCARDS.map((p) => ({ ...item(p), icon: LANDMARK[p.id] })) },
  ];

  /** Into the album, with pay, words and, for the last one, the prize. */
  function found(id: SetId, thing: { id: string; name: string; text: string }): boolean {
    if (known(id, thing.id)) return false; const s = sets.find((x) => x.id === id)!; list(id).push(thing.id); const have = s.items.filter((i) => known(id, i.id)).length;
    g.events.emit('collect', { set: id, id: thing.id, name: thing.name, have, of: s.items.length }); if (HEAD[id]) g.hud.toast(HEAD[id], thing.text, 'info'); if (PAY[id]) g.money(PAY[id], thing.name); if (have === s.items.length) prize(s); g.persist(); return true;
  }
  function prize(s: AlbumSet & { id: SetId }) {
    const p = PRIZE[s.id], shop = g.shop.find((i) => i.kind === p.kind && i.id === p.id)!, own = g.save[OWN[p.kind]];
    if (own.includes(p.id)) { g.money(shop.price, `${s.name}: all found`); g.hud.toast(`${s.name}: all found`, `You have the ${shop.name} already, so here is the money`, 'good'); } else { own.push(p.id); g.hud.toast(`${shop.name}${p.kind === 'livery' ? ' livery' : ''} is yours`, `All of "${s.name}" found. Waiting at the depot, free`, 'good'); }
  }

  const put = (kind: 'tissue' | 'ticket', set: SetId, all: Thing[]) => all.map((t): Item => ({ id: t.id, kind, x: t.x, y: t.y ?? 0, z: t.z, h: (t.x * 7) % 6.28, sy: 1, onGround: true, gone: known(set, t.id), ref: null }));
  const tokens = sets[0], count = () => { tokens.line = `${coins.total} so far. Drive through them; they come back after ten minutes.`; };
  const coins = createCoins(g, shelf, burst, (n) => found('tokens', tokens.items[MILES.indexOf(n)])); count(); shelf.add([...put('tissue', 'tissue', TISSUE.slice(1)), ...put('ticket', 'tickets', TICKETS)]);
  const cats = createCats(g, shelf, burst, (id) => known('cats', id)), cards = createCards(g, (id) => known('postcards', id), (p) => found('postcards', p));

  // ---- the first packet has no fixed place: it waits where somebody gets off the bus for the first time
  let first: Item | null = null; const out = { x: 0, z: 0, nx: 0, nz: 0, hit: null };
  function lead() {
    if (first && !first.gone && Math.hypot(first.x - g.px, first.z - g.pz) > 250) { shelf.hide(first); first = null; } // left behind: it waits at the next place
    if (first || known('tissue', 'first') || g.view !== 'walk' || !g.stream.ready(g.px, g.pz, 60)) return; let bd = 200, at: { x: number; z: number; y: number } | null = null;
    for (const s of g.world.stops) { // the third seat of a shelter; a stop without one has nothing solid there
      const d = Math.hypot(s.x - g.px, s.z - g.pz); if (d > bd || !g.stream.ready(s.x, s.z, 6)) continue; const lx = Math.cos(s.heading), lz = -Math.sin(s.heading), x = s.x + lx * 0.6, z = s.z + lz * 0.6; if (!g.world.pushOut(x, z, 0.15, 0.05, out) || out.hit !== 'prop') continue; const h = Math.atan2(-lx, -lz), c = Math.cos(h), n = Math.sin(h); bd = d; at = { x: x - c * 1.4 - n * 0.52, z: z + n * 1.4 - c * 0.52, y: -0.2 };
    }
    if (at && bd <= 70 && TISSUE.some((t) => !known('tissue', t.id) && Math.hypot(t.x - at!.x, t.z - at!.z) < 6)) return; // this stop has one already
    if (bd > 70) { bd = 80; for (const s of g.world.spots) { const d = Math.hypot(s.x - g.px, s.z - g.pz); if (s.kind === 0 && d > 12 && d < bd && g.world.clear(g.px, g.pz, s.x, s.z)) { bd = d; at = { x: s.x, z: s.z, y: 0 }; } } }
    if (at) { first = { id: 'first', kind: 'tissue', ...at, h: 0, sy: 1, onGround: true, gone: false, ref: null }; shelf.add([first]); }
  }

  const reach = (i: Item) => Math.hypot(i.x - g.px, i.z - g.pz) < REACH && Math.abs(g.me.y - (g.world.groundY(i.x, i.z, g.me.y) + i.y)) < 3;
  function touch(i: Item) {
    if (i.kind === 'token') { coins.touch(i); count(); return; }
    if (i.kind === 'cat') { if (found('cats', cats.of(i))) cats.greet(i); return; }
    const tissue = i.kind === 'tissue', t = (tissue ? TISSUE : TICKETS).find((x) => x.id === i.id)!; shelf.hide(i); burst.pop('coin', i.x, g.world.groundY(i.x, i.z) + i.y + 1, i.z, 8, tissue ? 0x7cc4ea : 0xf6c13a, 0, 0, 3.4); found(tissue ? 'tissue' : 'tickets', t); if (tissue && g.random() < 0.3) g.say('tissue_chope');
  }

  // ---- the map: tokens for the driver, small things for the walker, cats only as "somewhere here"
  const blips: Blip[] = [];
  function mark() {
    blips.length = 0; const walk = g.view === 'walk';
    if (!walk) for (const l of coins.lines) { let bd = 140, b: Item | null = null; for (const t of l) if (!t.gone) { const d = Math.hypot(t.x - g.px, t.z - g.pz); if (d < bd) { bd = d; b = t; } } if (b) blips.push({ x: b.x, z: b.z, kind: 'collect', label: 'Tokens' }); }
    else for (const i of shelf.near) if (i.kind === 'tissue' || i.kind === 'ticket') blips.push({ x: i.x, z: i.z, kind: 'collect', label: i.kind === 'tissue' ? 'Tissue packet' : 'Old ticket' });
    if (walk) for (const l of cats.live) if (!known('cats', l.cat.id) && Math.hypot(l.item.x - g.px, l.item.z - g.pz) < 60) blips.push({ x: l.item.x + Math.sin(l.cat.x) * 9, z: l.item.z + Math.cos(l.cat.x) * 9, kind: 'cat', label: 'A cat, somewhere here' });
  }

  function photo() {
    if (!g.input.pressed('photo')) return; shot = 0.8; g.hud.flash('photo'); g.audio?.play('shutter'); const p = cards.snap(); if (p && p !== 'old') found('postcards', p); else if (!p && g.happen.spot && CAUGHT[g.happen.current ?? '']) { const k = g.happen.current!; if (!caught.has(k)) { caught.add(k); g.points(25, 'Good photo'); } g.hud.toast(CAUGHT[k], '', 'info'); } else if (g.happen.current !== 'flypast' && g.happen.current !== 'fireworks') g.hud.toast(p ? 'Got that one already' : NOTHING[Math.floor(g.random() * NOTHING.length)], '', 'info');
  }
  const drink = (id: string) => { const d = DRINKS.find((x) => x.id === id); if (d) found('kopi', d); }; onDrink.push(drink);
  let t = 0, k = 0, shot = 0; const caught = new Set<string>(); const loc = { x: 0, z: 0 };
  return {
    sets, blips, drink,
    update(dt) {
      const play = g.mode === 'drive' || g.mode === 'walk', due = (t -= dt) <= 0; if (due) { t = LOOK; shelf.look(); } if (!play) return; // behind the title the things already stand there
      if (due) { coins.look(); cards.look(); lead(); if (++k % 2) mark(); } if (shot > 0) shot -= dt; else photo(); burst.update(dt); coins.update(dt); cats.update(dt);
      const b = g.bus, S = b.spec, walk = g.view === 'walk', front = S.wheelbase / 2 + S.frontOverhang + 0.5;
      for (let n = shelf.near.length - 1; n >= 0; n--) {
        const i = shelf.near[n]; if (i.gone) continue;
        if (walk) { if (reach(i) && !(i.kind === 'cat' && known('cats', i.id))) touch(i); } else if (i.kind === 'token' && Math.abs(i.y - b.y) < 3) { b.toLocal(i.x, i.z, loc); if (Math.abs(loc.x) < S.width / 2 + 0.5 && loc.z < front && loc.z > -S.wheelbase / 2) touch(i); }
      }
    },
  };
}

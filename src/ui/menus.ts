// Every screen outside the driving view.
//
// Call setData(d) once at start (the objects are read again each time a screen opens, so mutate d.save freely). Then title() and pause()
// open Routes, Depot, Album and Settings by themselves and come back. While a screen is up the menus hold input.capture().
//
//   setData(d: MenuData)
//   title({ save, onContinue, onRoute, onFree, next? })          next = the route behind "Start shift"; default: the first one without stars. A row of all services lets the player take another
//   routes({ onBack? })                                          picks call MenuData.onRoute (or title's onRoute when opened from there)
//   results(result, route, next, again)                          ShiftResult.onTime and .comfort are 0..1, .time in seconds
//   pause({ onResume, onRestart?, onRoute, onQuit, note? })               note = one line under the heading, e.g. the current objective
//   album({ onBack? })  depot({ onBack? })  settings({ onBack? })
//   loading(p, tip)                                              p 0..1; call it as often as you like
// Buying: the menu checks the price against save.money, calls onBuy(item); the game changes the save; the screen redraws itself.
import './theme.css';
import './menus.css';
import type { BusKind, BusStop, EventBus, RouteDef, SaveData, ShiftResult } from '../core/types';
import type { Action, Input, Nav } from '../core/input';
import { clamp } from '../core/shared';
import { calm, esc, h, mmss, money, stopName } from './dom';
import { busSide, ICON, picture, STAR, stars, type IconName } from './icons';
import { led, ledReady } from './led';

export interface AlbumItem { id: string; name: string; text: string; icon?: string /* see picture() in icons.ts */; hint?: string /* shown until found */ }
export interface AlbumSet { id: string /* key in save.collected */; name: string; line?: string; items: AlbumItem[] }
export type ShopKind = 'bus' | 'livery' | 'horn' | 'ornament';
export interface ShopItem { kind: ShopKind; id: string; name: string; text: string; price: number; colours?: string[] /* livery: body, second, trim */; icon?: string; needs?: string /* why it cannot be bought yet */ }
export interface MenuData {
  save: SaveData; routes: RouteDef[]; stops: BusStop[]; sets: AlbumSet[]; /** Newest first. */ photos?: readonly { url: string; title: string; note: string; stars: number }[]; shop: ShopItem[];
  onRoute(id: string): void; onBuy(i: ShopItem): void; onEquip(i: ShopItem): void; onTry?(i: ShopItem): void; onSettings(s: SaveData['settings']): void;
}
export interface TitleOptions { save: SaveData; onContinue(): void; onRoute(id: string): void; onFree(): void; /** The night race: shut until the first shift is done, new until it has been raced. */ race?: 'shut' | 'new' | 'open'; onRace?(): void; /** A service was touched: show it. */ onPick?(id: string): void; /** The service in the picture behind the menu. */ now?(): RouteDef | null; next?: RouteDef; /** a shift that was put away half way */ going?: { route: RouteDef; stop: string } }
export interface PauseOptions { /** What the restart button says, when it is not a route. */ again?: string; onResume(): void; onRestart?(): void; onRoute(id: string): void; onQuit(): void; note?: string; /** The captain is on foot. */ walk?: boolean }
export interface Menus {
  setData(d: MenuData): void;
  /** The picture behind the title went on to this service. */ tour(r: RouteDef): void; /** Hands are on the menu: leave it as it is. */ readonly busy: boolean;
  title(o: TitleOptions): void; routes(o?: { onBack?(): void; onPick?(id: string): void }): void; results(r: ShiftResult, route: RouteDef, next: () => void, again: () => void, to?: RouteDef, roam?: () => void, quit?: () => void): void;
  pause(o: PauseOptions): void; album(o?: { onBack?(): void }): void; depot(o?: { onBack?(): void }): void; settings(o?: { onBack?(): void }): void;
  loading(p: number, tip: string): void; hide(): void; readonly open: string | null;
}

const OWN: Record<ShopKind, keyof Pick<SaveData, 'buses' | 'liveries' | 'horns' | 'ornaments'>> = { bus: 'buses', livery: 'liveries', horn: 'horns', ornament: 'ornaments' };
const TABS: [ShopKind, string][] = [['bus', 'Buses'], ['livery', 'Liveries'], ['horn', 'Horns'], ['ornament', 'Dashboard']];
const KEYS: [string, string][] = [['W S', 'Go and brake'], ['A D', 'Steer'], ['F', 'Doors'], ['E', 'Get on or off, talk, pick up'], ['H', 'Horn'], ['Space', 'Handbrake, or jump on foot'], ['Z X', 'Signal left and right'], ['C', 'Camera'], ['L', 'Lights'], ['Q R', 'Radio'], ['K', 'Kneel the bus'], ['M', 'Map'], ['P', 'Photo'], ['Shift', 'Sprint'], ['Esc', 'Pause']];
const pct = (v: number) => Math.round((v > 1.001 ? v / 100 : v) * 100) + '%';
const tile = (r: RouteDef) => `<b class="ns-tile" style="--c:${esc(r.colour)}"><span>${esc(r.service)}</span></b>`;

const MADE = '<a href="https://analogue.computer" target="_blank" rel="noopener">Made by Zayne&nbsp;Zhang</a>', BY = MADE.replace('<a', '<a class="by"');
const CREDITS = `<p>Streets, stops, buildings and trees come from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>, © OpenStreetMap contributors, under the Open Database Licence. The city was built from it by our own scripts, with shapes simplified and many details made up.</p>
<p>Models, sounds and music are made in code by this game. Surface photos are from Poly Haven and ambientCG (CC0). The voices are synthetic, made with Google Gemini.</p>
<p>Drawn with <a href="https://threejs.org" target="_blank" rel="noopener">three.js</a> (MIT). Lettering: Overpass and Jersey 15 (SIL Open Font Licence).</p>
<p>BAS LAH, its captains, shops and passengers are invented. Real places and route numbers are used only to tell the story of the city. Not connected to any bus operator or public agency.</p>
<p>Inspired by <a href="https://bikenyc.netlify.app/" target="_blank" rel="noopener">BikeNYC</a>.</p>`;
export function createMenus(root: HTMLElement, events: EventBus, input: Input): Menus {
  const el = h('div', 'ns ns-menus'); el.hidden = true; root.appendChild(el);
  let open: string | null = null, screen: HTMLElement | null = null, data: MenuData | null = null, back: (() => void) | null = null, onAny: (() => boolean) | null = null, stopAnim: (() => void) | null = null, pick: ((id: string) => void) | null = null;

  el.addEventListener('click', (e) => { if ((e.target as Element).closest('button')) events.emit('ui:click', {}); });

  // ---- focus: arrows and the pad move to the nearest control in that direction
  const items = () => [...(screen?.querySelectorAll<HTMLElement>('button:not([disabled]), input') ?? [])].filter((x) => x.offsetParent);
  function move(dir: Nav) {
    const list = items(), cur = document.activeElement as HTMLElement; if (!list.length) return; if (!list.includes(cur)) { focus(); return; }
    if (cur instanceof HTMLInputElement && cur.type === 'range' && (dir === 'left' || dir === 'right')) { cur.value = String(+cur.value + (dir === 'left' ? -0.1 : 0.1)); cur.dispatchEvent(new Event('input', { bubbles: true })); return; }
    const a = cur.getBoundingClientRect(), v = dir === 'up' || dir === 'down', s = dir === 'up' || dir === 'left' ? -1 : 1; let best: HTMLElement | null = null, bd = 1e9;
    for (const x of list) { if (x === cur) continue; const b = x.getBoundingClientRect(), along = v ? (s > 0 ? b.top - a.bottom : a.top - b.bottom) : s > 0 ? b.left - a.right : a.left - b.right; if (along < -6) continue;
      const off = v ? Math.max(0, b.left - a.right, a.left - b.right) + Math.abs(b.left + b.width / 2 - a.left - a.width / 2) * 0.2 : Math.max(0, b.top - a.bottom, a.top - b.bottom) * 3 + Math.abs(b.top + b.height / 2 - a.top - a.height / 2) * 0.3, d = Math.max(0, along) + off * 1.4; if (d < bd) { bd = d; best = x; } }
    if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); }
  }
  const focus = () => { const f = screen?.querySelector<HTMLElement>('[data-first]') ?? items()[0]; if (f && input.device !== 'touch') f.focus({ preventScroll: true }); };
  function onKey(k: Action | Nav) {
    if (onAny?.()) return;
    if (k === 'up' || k === 'down' || k === 'left' || k === 'right') move(k);
    else if (k === 'ok') { const a = document.activeElement; if (a instanceof HTMLElement && screen?.contains(a)) a.click(); else focus(); }
    else if (k === 'back' || k === 'pause') back?.();
  }
  function show(name: string, cls: string, html: string, onBack: (() => void) | null): HTMLElement {
    stopAnim?.(); stopAnim = null; onAny = null; const was = open; if (was && was !== name) events.emit('ui:close', { panel: was });
    screen?.remove(); screen = h('div', 'screen ' + cls + (was === name ? ' still' : ''), html, el); el.hidden = false; open = name; back = onBack; input.capture(onKey); if (was !== name) events.emit('ui:open', { panel: name });
    screen.querySelector('.back')?.addEventListener('click', () => back?.()); return screen;
  }
  function hide() { if (!open) return; const was = open; stopAnim?.(); stopAnim = null; onAny = null; open = null; back = null; screen?.remove(); screen = null; el.hidden = true; input.capture(null); events.emit('ui:close', { panel: was }); }
  const on = (q: string, f: (b: HTMLElement) => void) => screen!.querySelectorAll<HTMLElement>(q).forEach((b) => b.addEventListener('click', () => f(b)));
  const head = (title: string, right = '') => `<header class="head"><button class="back" aria-label="Back">${ICON.back}</button><h1>${title}</h1><div class="right">${right}</div></header>`;
  const quiet = (id: string, icon: IconName, label: string) => `<button class="quiet" data-go="${id}">${ICON[icon]}<span>${label}</span></button>`;
  const need = () => { if (!data) throw new Error('menus: call setData first'); return data; };

  /** The blind over the windscreen: lamps come on in a scatter. */
  function blind(host: Element) {
    const b = led('NEXT STOP, LAH!', { dot: 6, pad: 5, rows: 23 }); host.appendChild(b.el); let t = 0, raf = 0, dead = false; if (calm()) { void ledReady().then(() => !dead && b.set('NEXT STOP, LAH!')); return () => { dead = true; }; }
    b.draw(0, 0); void ledReady().then(() => { if (dead) return; b.set('NEXT STOP, LAH!'); const step = () => { t += 1 / 60; const lit = clamp(t / 0.7, 0, 1); b.draw(0, lit); if (lit < 1) raf = requestAnimationFrame(step); }; step(); });
    return () => { dead = true; cancelAnimationFrame(raf); };
  }
  const defNext = () => data?.routes.find((r) => !data!.save.routes[r.id]?.stars) ?? data?.routes[0];

  let /** picked by hand on this title screen */ chosen: RouteDef | null = null, lastTitle: TitleOptions | null = null, lastPause: PauseOptions | null = null;
  let turn: ((r: RouteDef) => void) | null = null, over = false, touched = 0; for (const t of ['pointerdown', 'pointermove', 'keydown'] as const) addEventListener(t, (e) => { if (t !== 'pointermove') touched = performance.now(); else over = (e as PointerEvent).pointerType === 'mouse' && !!(e.target as Element).closest?.('.foot'); }, { passive: true });
  function title(o: TitleOptions) {
    if (o !== lastTitle) chosen = null; lastTitle = o; if (data) data.save = o.save; pick = o.onRoute; const n = o.going?.route ?? o.next ?? defNext(), film = o.now?.() ?? n, first = chosen ?? n;
    const go = (r?: RouteDef) => { const half = o.going && (!r || r === o.going.route); return `${r ? tile(r) : ''}<span class="tx"><b>${half ? 'Continue shift' : 'Start shift'}</b>${half ? `<small>Next stop ${esc(stopName(o.going!.stop))}</small>` : r ? `<small>${esc(stopName(r.from))} to ${esc(stopName(r.to))}</small>` : ''}</span><svg class="ahead" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l7.5 8.5h-4.7V22H9.2V10.5H4.5z" fill="currentColor"/></svg>`; };
    const line = (r?: RouteDef) => (r ? `<b>${esc(r.service)}: ${esc(r.name)}</b><span>${esc(r.blurb)}</span>` : '');
    show('title', 'title', `<div class="blind"></div><div class="foot"><p class="line">${line(film)}${film && film !== first ? `<em>Press ${esc(film.service)} to drive this one</em>` : ''}</p>${data ? `<div class="svcs" role="group" aria-label="Pick a service">${data.routes.map((r) => { const k = data!.save.routes[r.id]?.stars ?? 0; return `<button data-svc="${esc(r.id)}"${r === film ? ' class="on"' : ''} aria-pressed="${r === first}" aria-label="Service ${esc(r.service)}, ${esc(r.name)}, ${k} of 3 stars">${tile(r)}<i style="--k:${k}"></i></button>`; }).join('')}</div>` : ''}<button class="sign start" data-first>${go(first)}</button>
<nav>${quiet('free', 'wheel', 'Free roam')}${o.race ? `<button class="quiet race" data-go="race" data-race="${o.race}"${o.race === 'shut' ? ' aria-disabled="true"' : ''}>${ICON[o.race === 'shut' ? 'lock' : 'flag']}<span>Night race</span>${o.race === 'new' ? '<em>New</em>' : ''}</button>` : ''}${data ? quiet('routes', 'pin', 'Routes') + quiet('depot', 'door', 'Depot') + quiet('album', 'photo', 'Album') + quiet('settings', 'lights', 'Settings') : ''}</nav>${BY}</div>`, null);
    stopAnim = blind(screen!.querySelector('.blind')!); let sel = first; const start = screen!.querySelector<HTMLElement>('.start')!, text = screen!.querySelector<HTMLElement>('.line')!;
    const plates = (f: (x: HTMLElement) => void) => screen?.querySelectorAll<HTMLElement>('[data-svc]').forEach(f), choose = (r: RouteDef) => { sel = chosen = r; start.innerHTML = go(r); plates((x) => x.setAttribute('aria-pressed', String(x.dataset.svc === r.id))); };
    turn = (r) => { text.innerHTML = line(r) + (r !== sel ? `<em>Press ${esc(r.service)} to drive this one</em>` : ''); plates((x) => x.classList.toggle('on', x.dataset.svc === r.id)); }; // the films go round by themselves, the button never does
    on('[data-svc]', (b) => { const r = data!.routes.find((x) => x.id === b.dataset.svc); if (r) { choose(r); turn!(r); o.onPick?.(r.id); } });
    on('.start', () => (sel && sel !== n ? o.onRoute(sel.id) : o.onContinue())); on('[data-go]', (b) => { const g = b.dataset.go!, home = { onBack: () => title(o) }; if (g === 'free') o.onFree(); else if (g === 'race') { if (o.race === 'shut') text.innerHTML = '<b>Night race round Marina Bay</b><span>Finish one shift first. Then Auntie Mei puts your name down.</span>'; else o.onRace?.(); } else if (g === 'routes') routes({ ...home, onPick: (id) => { chosen = data?.routes.find((x) => x.id === id) ?? chosen; o.onPick?.(id); } }); else if (g === 'depot') depot(home); else if (g === 'album') album(home); else settings(home); }); focus();
  }

  function pause(o: PauseOptions) {
    lastPause = o; pick = o.onRoute; const again = { onBack: () => pause(o) };
    show('pause', 'pause', `<div class="card"><h1>Paused</h1>${o.note ? `<p>${esc(o.note)}</p>` : ''}<button class="sign" data-first data-a="resume"><span class="tx"><b>${o.walk ? 'Carry on walking' : 'Back to the bus'}</b></span></button><nav>${o.onRestart ? quiet('restart', 'wheel', o.again ?? 'Restart route') : ''}${data ? quiet('routes', 'pin', o.onRestart && !o.again ? 'Change route' : 'Pick a route') + quiet('album', 'photo', 'Album') + quiet('settings', 'lights', 'Settings') : ''}${quiet('quit', 'door', o.onRestart && !o.again ? 'End shift' : 'Main menu')}</nav></div>`, o.onResume);
    on('[data-a]', () => o.onResume()); on('[data-go]', (b) => { const g = b.dataset.go; if (g === 'restart') o.onRestart!(); else if (g === 'quit') o.onQuit(); else if (g === 'routes') routes(again); else if (g === 'album') album(again); else settings(again); }); focus();
  }

  // ---- routes: a bus-stop pole with one plate per service
  const names = (r: RouteDef) => { const m = new Map(need().stops.map((s) => [s.id, stopName(s.name)])); return r.stops.map((i) => m.get(i) ?? 'Stop'); };
  const lineMap = (r: RouteDef, full: boolean) => { const n = names(r); return `<div class="lmap${full ? ' full' : ''}" style="--c:${esc(r.colour)}"${full ? '' : ' aria-hidden="true"'}>${n.map((x) => `<i>${full ? `<span>${esc(x)}</span>` : ''}</i>`).join('')}</div>`; };
  function routes(o: { onBack?(): void; onPick?(id: string): void } = {}) {
    const d = need(); let sel = ((o.onPick && lastTitle?.now?.()) || (defNext() ?? d.routes[0]))?.id ?? '';
    const S = show('routes', 'routes', `${head('Choose your service')}<div class="ns-scroll"><div class="pole"><div class="cap">${ICON.bus}</div>${d.routes.map((r) => { const sv = d.save.routes[r.id]; return `<article class="plate" data-id="${esc(r.id)}"><button class="row" aria-expanded="false">${tile(r)}<span class="nm"><b>${esc(r.name)}</b><small>${esc(stopName(r.from))} to ${esc(stopName(r.to))}</small></span>${lineMap(r, false)}<span class="st">${stars(sv?.stars ?? 0)}</span></button>
<div class="more"><div><p>${esc(r.blurb)}</p>${lineMap(r, true)}<div class="act"><span>${(r.length / 1000).toFixed(1)} km, ${r.stops.length} stops${sv?.best ? `. Best score ${sv.best.toLocaleString('en-SG')}` : ''}</span><button class="sign small drive"><span class="tx"><b>Drive this one</b></span></button></div></div></div></article>`; }).join('')}</div></div>`, o.onBack ?? hide);
    const mark = () => S.querySelectorAll<HTMLElement>('.plate').forEach((p) => { const y = p.dataset.id === sel; p.classList.toggle('on', y); p.querySelector('.row')!.setAttribute('aria-expanded', String(y)); (p.querySelector('.more') as HTMLElement).inert = !y; }); mark();
    on('.row', (b) => { const p = b.closest<HTMLElement>('.plate')!, id = p.dataset.id!; sel = sel === id ? '' : id; mark(); if (sel) o.onPick?.(id); if (sel) setTimeout(() => p.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }), 240); });
    on('.drive', (b) => (pick ?? d.onRoute)(b.closest<HTMLElement>('.plate')!.dataset.id!)); S.querySelector('.plate.on .row')?.setAttribute('data-first', ''); focus(); setTimeout(() => S.querySelector('.plate.on')?.scrollIntoView({ block: 'nearest' }), 260);
  }

  // ---- results: a paper ticket, printed line by line, then punched
  function results(r: ShiftResult, route: RouteDef, next: () => void, again: () => void, to?: RouteDef, roam?: () => void, quit?: () => void, seen = false) {
    const row = (a: string, b: string) => `<div class="ln"><span>${a}</span><i></i><b>${b}</b></div>`, side = `<div class="side" aria-hidden="true">${Array.from({ length: 18 }, (_, i) => `<span>${i + 1}</span>`).join('')}</div>`;
    const S = show('results', 'results', `<div class="desk"><div class="slot"></div><div class="feed ns-scroll"><div class="ticket">${side}<div class="body"><div class="ln top"><b>Next Stop, Lah!</b></div><div class="ln svc"><b class="no">${esc(route.service)}</b><span>${esc(stopName(route.from))}<br>to ${esc(stopName(route.to))}</span></div><hr>
${row('Perfect stops', `${r.zai} of ${r.stops}`)}${row('On time', pct(r.onTime))}${row('Comfort', pct(r.comfort))}${row('Passengers', String(r.pax))}${row('Time', mmss(r.time))}${r.fines ? row('Pay', money(r.money)) + row('Fines', '-' + money(r.fines)) + row('You keep', money(r.money - r.fines)) : row('Pay', money(r.money))}<hr>
<div class="ln score"><span>Score${r.best ? '<em>New best</em>' : ''}</span><b>${r.score.toLocaleString('en-SG')}</b></div>${r.notes.slice(0, 3).map((n) => `<div class="ln note">${esc(n)}</div>`).join('')}
<div class="ln punch" role="img" aria-label="${r.stars} of 3 stars">${[0, 1, 2].map((i) => `<svg viewBox="0 0 24 24" data-i="${i}"><path class="o" d="${STAR}"/><path class="h" d="${STAR}"/></svg>`).join('')}</div></div>${side}</div></div></div>
<div class="acts"><button class="sign" data-first data-a="next">${to ? tile(to) : ''}<span class="tx"><b>${to && to.id !== route.id ? 'Next shift' : 'Next'}</b>${to ? `<small>${esc(to.name)}</small>` : ''}</span></button>${data ? `<button class="quiet" data-a="depot">${ICON.door}<span>Depot, you have ${money(data.save.money)}</span></button>` : ''}<button class="quiet" data-a="again">${ICON.wheel}<span>Drive it again</span></button>${data ? `<button class="quiet" data-a="pick">${ICON.pin}<span>Another route</span></button>` : ''}${roam ? `<button class="quiet" data-a="roam">${ICON.wheel}<span>Free roam</span></button>` : ''}</div>`, quit ?? next);
    const t = S.querySelector<HTMLElement>('.ticket')!, feed = S.querySelector<HTMLElement>('.feed')!, H = t.offsetHeight, holes = [...S.querySelectorAll<SVGElement>('.punch svg')], tops = [...t.querySelectorAll<HTMLElement>('.ln')].map((x) => x.offsetTop + x.offsetHeight); let i = 0, done = false; const timers: number[] = [];
    const finish = () => { if (done) return; done = true; timers.forEach(clearTimeout); t.style.transition = 'none'; t.style.translate = '0 0'; holes.forEach((x, k) => k < r.stars && x.setAttribute('data-on', '1')); S.dataset.done = '1'; };
    const step = () => { if (i < tops.length) { t.style.translate = `0 ${Math.min(0, tops[i] + 14 - H)}px`; i++; timers.push(window.setTimeout(step, i < 3 ? 260 : 170)); } else { t.style.translate = '0 0'; for (let k = 0; k < r.stars; k++) timers.push(window.setTimeout(() => { holes[k].setAttribute('data-on', '1'); events.emit('ui:click', {}); }, 420 + k * 380)); timers.push(window.setTimeout(finish, 420 + r.stars * 380)); } };
    if (calm() || seen) finish(); else { t.style.translate = `0 ${-H}px`; timers.push(window.setTimeout(step, 350)); }
    onAny = () => { if (done) return false; finish(); return true; }; feed.addEventListener('pointerdown', finish); stopAnim = () => timers.forEach(clearTimeout);
    on('[data-a]', (b) => (b.dataset.a === 'next' ? next() : b.dataset.a === 'depot' ? depot({ onBack: () => results(r, route, next, again, to, roam, quit, true) }) : b.dataset.a === 'pick' ? routes({ onBack: () => results(r, route, next, again, to, roam, quit, true) }) : b.dataset.a === 'roam' ? roam?.() : again())); focus();
  }

  // ---- album: a stamp album, and the player's own photos
  const rolls = (l: readonly { url: string; title: string; note: string; stars: number }[]) => `<section><h2>Your photos <small>${l.length ? l.length : ''}</small></h2><p>${l.length ? 'The best eighteen, kept on this device.' : 'Nothing yet. Press P, or on a phone get off the bus and tap the camera.'}</p>${l.length ? `<div class="grid shots">${l.map((p) => `<figure class="shot"><img src="${esc(p.url)}" alt="${esc(p.title)}"><figcaption><b>${esc(p.title)}</b>${stars(p.stars)}</figcaption></figure>`).join('')}</div>` : ''}</section>`;
  function album(o: { onBack?(): void } = {}) {
    const d = need(), got = (s: AlbumSet) => new Set(d.save.collected[s.id] ?? []), all = d.sets.reduce((n, s) => n + s.items.length, 0), have = d.sets.reduce((n, s) => n + s.items.filter((i) => got(s).has(i.id)).length, 0);
    show('album', 'album', `${head('Album', `<b>${have} of ${all}</b>`)}<div class="ns-scroll" tabindex="-1">${rolls(d.photos ?? [])}${d.sets.map((s) => { const g = got(s); return `<section><h2>${esc(s.name)} <small>${s.items.filter((i) => g.has(i.id)).length} of ${s.items.length}</small></h2>${s.line ? `<p>${esc(s.line)}</p>` : ''}<div class="grid">${s.items.map((i, k) => g.has(i.id) ? `<button class="stamp" style="--h:${(k * 67 + s.id.length * 40) % 360}"><span class="pic" data-c="${[10, 45, 30, 60, 20, 75][k % 6]}c">${picture(i.icon)}</span><b>${esc(i.name)}</b><small>${esc(i.text)}</small></button>` : `<button class="stamp miss" aria-label="Not found yet"><span class="pic">${picture(i.icon)}</span><b>Not found yet</b><small>${esc(i.hint ?? 'Keep your eyes open.')}</small></button>`).join('')}</div></section>`; }).join('')}</div>`, o.onBack ?? hide); focus();
  }

  // ---- depot
  let tab: ShopKind = 'bus';
  function depot(o: { onBack?(): void } = {}) {
    const d = need(), sv = d.save, eq = sv.equip, cols = d.shop.find((x) => x.kind === 'livery' && x.id === eq.livery)?.colours ?? ['#2c9a5b', '#1b7f49', '#ffffff'];
    const art = (i: ShopItem) => i.kind === 'bus' ? busSide(i.id as BusKind, cols) : i.kind === 'livery' ? busSide(eq.bus, i.colours ?? cols) : picture(i.icon ?? (i.kind === 'horn' ? 'horn' : i.id));
    const card = (i: ShopItem) => { const own = (sv[OWN[i.kind]] as string[]).includes(i.id), use = eq[i.kind] === i.id, poor = i.price > sv.money; return `<article class="item${use ? ' use' : ''}${own ? '' : ' new'}" data-id="${esc(i.id)}"><div class="art ${i.kind}">${art(i)}${use ? `<span class="tag">In use</span>` : ''}</div><h3>${esc(i.name)}</h3><p>${esc(!own && i.needs ? i.needs : i.text)}</p><div class="buy">${i.kind === 'horn' && d.onTry ? `<button class="mini" data-a="try" aria-label="Hear ${esc(i.name)}">${ICON.horn}</button>` : ''}${use ? '' : own ? '<button class="plain" data-a="equip">Use this</button>' : i.needs ? `<span class="price">${ICON.lock}${money(i.price)}</span>` : `<button class="plain pay" data-a="buy"${poor ? ' disabled' : ''}>${poor ? `Need ${money(i.price - sv.money)} more` : `Buy for ${money(i.price)}`}</button>`}</div></article>`; };
    const S = show('depot', 'depot', `${head('Depot', `<b>${money(sv.money)}</b>`)}<div class="tabs" role="tablist">${TABS.filter(([k]) => d.shop.some((x) => x.kind === k)).map(([k, n]) => `<button role="tab" aria-selected="${k === tab}" data-tab="${k}">${n}</button>`).join('')}</div><div class="ns-scroll"><div class="grid ${tab}">${d.shop.filter((x) => x.kind === tab).map(card).join('')}</div></div>`, o.onBack ?? hide);
    on('[data-tab]', (b) => { tab = b.dataset.tab as ShopKind; depot(o); screen!.querySelector<HTMLElement>(`[data-tab=${tab}]`)?.focus(); });
    on('[data-a]', (b) => { const id = b.closest<HTMLElement>('.item')!.dataset.id!, it = d.shop.find((x) => x.kind === tab && x.id === id)!, a = b.dataset.a; if (a === 'try') { d.onTry?.(it); return; } const at = S.querySelector('.ns-scroll')!.scrollTop; if (a === 'buy') d.onBuy(it); else d.onEquip(it); depot(o); screen!.querySelector('.ns-scroll')!.scrollTop = at; screen!.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"] button`)?.focus({ preventScroll: true }); });
    S.querySelector(`[data-tab=${tab}]`)?.setAttribute('data-first', ''); focus();
  }

  // ---- settings
  function settings(o: { onBack?(): void } = {}) {
    const d = need(), s = d.save.settings, touch = input.device === 'touch' || navigator.maxTouchPoints > 0;
    const seg = (k: string, name: string, opts: [string, string][], v: string, help = '') => `<fieldset class="set"><legend>${name}</legend>${help ? `<small>${help}</small>` : ''}<div class="seg">${opts.map(([id, n]) => `<button aria-pressed="${id === v}" data-k="${k}" data-v="${id}">${n}</button>`).join('')}</div></fieldset>`;
    const slide = (k: string, name: string, v: number) => `<label class="set"><span>${name}</span><span class="rng"><input type="range" min="0" max="1" step="0.05" value="${v}" data-k="${k}" style="--v:${v}"><output>${Math.round(v * 100)}</output></span></label>`, yes: [string, string][] = [['1', 'On'], ['', 'Off']];
    show('settings', 'settings', `${head('Settings')}<div class="ns-scroll"><div class="cols"><section><h2>Sound</h2>${slide('sound', 'Street and bus', s.sound)}${slide('music', 'Radio', s.music)}${slide('voice', 'Voices', s.voice)}${seg('subtitles', 'Subtitles', yes, s.subtitles ? '1' : '')}<h2>Picture</h2>${seg('quality', 'Detail', [['auto', 'Auto'], ['low', 'Low'], ['mid', 'Medium'], ['high', 'High']], s.quality, 'Pick Low if the game stutters.')}${document.fullscreenEnabled ? seg('full', 'Full screen', yes, document.fullscreenElement ? '1' : '') : ''}</section>
<section><h2>Controls</h2>${touch ? seg('steer', 'Steering on a phone', [['wheel', 'Wheel'], ['buttons', 'Buttons'], ['tilt', 'Tilt']], s.steer) : ''}${seg('invertY', 'Look up and down', [['', 'Normal'], ['1', 'Flipped']], s.invertY ? '1' : '')}${input.device === 'touch' ? '' : `<dl class="keys">${KEYS.map(([k, t]) => `<div><dt>${k.split(' ').map((c) => `<kbd class="ns-key"><span>${c}</span></kbd>`).join(' ')}</dt><dd>${t}</dd></div>`).join('')}</dl>`}</section><section class="credits"><h2>Credits</h2><p>${MADE}.</p>${CREDITS}</section></div></div>`, o.onBack ?? hide);
    const put = (k: string, v: unknown) => { d.save.settings = { ...d.save.settings, [k]: v }; if (k === 'steer' || k === 'invertY') input.configure({ [k]: v }); d.onSettings(d.save.settings); };
    on('[data-k][data-v]', (b) => { const k = b.dataset.k!, v = b.dataset.v!; if (k === 'full') { void (v ? document.documentElement.requestFullscreen({ navigationUI: 'hide' }) : document.exitFullscreen()).then(() => settings(o), () => settings(o)); return; } b.parentElement!.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); put(k, k === 'subtitles' || k === 'invertY' ? !!v : v); });
    screen!.querySelectorAll<HTMLInputElement>('input[type=range]').forEach((r) => r.addEventListener('input', () => { r.style.setProperty('--v', r.value); r.nextElementSibling!.textContent = String(Math.round(+r.value * 100)); put(r.dataset.k!, +r.value); })); focus();
  }

  // ---- loading: the strip map fills up
  const BEADS = 9;
  function loading(p: number, tip: string) {
    if (open !== 'loading') { show('loading', 'loading', `<div class="mid"><div class="blind"></div><div class="lmap" role="progressbar" aria-label="Loading">${'<i></i>'.repeat(BEADS)}<em></em><span class="bus">${ICON.bus}</span></div><p></p></div>`, null); stopAnim = blind(screen!.querySelector('.blind')!); }
    const S = screen!; p = clamp(p, 0, 1); S.querySelector<HTMLElement>('.lmap')!.style.setProperty('--p', String(p)); S.querySelector('.lmap')!.setAttribute('aria-valuenow', String(Math.round(p * 100))); S.querySelectorAll('.lmap i').forEach((b, i) => b.toggleAttribute('data-on', p >= i / (BEADS - 1) - 0.001)); const t = S.querySelector('p')!; if (t.textContent !== tip) t.textContent = tip;
  }

  return { setData(d) { data = d; if (open === 'title' && lastTitle) title(lastTitle); else if (open === 'pause' && lastPause) pause(lastPause); }, title, tour(r) { if (open === 'title') turn?.(r); }, get busy() { return open !== 'title' || over || performance.now() - touched < 6000; }, routes, results, pause, album, depot, settings, loading, hide, get open() { return open; } };
}

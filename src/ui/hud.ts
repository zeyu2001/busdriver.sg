// The driving screen. update() is called every frame and writes to the DOM only where a value really changed.
//
// Listens by itself to: say, hint, hint:clear, objective, complaint, collect, money, score, district, stop:arrive, stop:missed,
// offence, thunder, bus:bump, ui:open. The game must not call toast() for those again.
// Signs it expects: route.zone.along < 0 = bus still short of the mark, > 0 = rolled past; zone.across > 0 = too far from the kerb;
// zone.angle = bus heading minus stop heading; arrow.angle > 0 = to the right of where the camera looks.
import './theme.css';
import './hud.css';
import type { EventBus, GameEvents, HudState, SpeakerKind, World } from '../core/types';
import type { Input } from '../core/input';
import { clamp } from '../core/shared';
import { clock, css, esc, flag, h, metres, mmss, money, replay, text, stopName } from './dom';
import { face, ICON, KOPI, MEI, type IconName, stars } from './icons';
import { KEY_ACTION } from './touch';
import { createFullMap, createMini, Directory, type Blip, type Cover } from './map';

export type { Blip, BlipKind } from './map';
export type Tone = 'good' | 'bad' | 'info' | 'collect';
export interface Hud {
  el: HTMLElement;
  update(s: HudState, dt: number): void;
  toast(title: string, sub?: string, tone?: Tone): void;
  popScore(text: string, tone: 'good' | 'bad'): void;
  /** Speech bubble at a screen point in css pixels. Call every frame; it fades when you stop. */
  bubble(id: string, text: string, sx: number, sy: number, scale: number): void;
  /** Auntie Mei's card with two things to choose from: a tap, or the keys 1 and 2. null puts it away. The caller counts the seconds. */
  choice(o: { text: string; items: { text: string; note: string }[]; secs: number; pick(i: number): void } | null): void;
  flash(kind: 'damage' | 'photo' | 'thunder'): void;
  /** A photo comes out as a print for a few seconds. stars: 0 to 3, -1 = from a speed camera. */
  print(url: string, title: string, note: string, stars: number): void;
  setVisible(on: boolean): void;
  setBlips(b: Blip[]): void;
  /** Parks and water for the maps. Until this is called they show streets on plain land. */
  setGround(c: Cover): void;
  /** Big street directory. Also opens by M or a tap on the round map, and emits ui:open / ui:close { panel: 'map' }. */
  map(open: boolean): void; readonly mapOpen: boolean;
  configure(o: { subtitles?: boolean }): void;
}

const WHO: Record<SpeakerKind, [string, string]> = {
  uncle: ['Uncle', '#ffd27a'], auntie: ['Auntie', '#ff9fb5'], pakcik: ['Pakcik', '#a9e39a'], makcik: ['Makcik', '#f4b0e6'], anneh: ['Anneh', '#ffb27d'], akka: ['Akka', '#ffc9a1'], student_m: ['Student', '#9fd4ff'], student_f: ['Student', '#b9c8ff'], nsf: ['NSF', '#b9d98a'],
  office_m: ['Office guy', '#c4d3de'], office_f: ['Office lady', '#d9c9f2'], tourist: ['Tourist', '#8fe6dc'], rider: ['Delivery rider', '#9be8c0'], boss: ['Auntie Mei', '#7fe0cf'], announcer: ['Bus', '#ffc45c'], police: ['Traffic police', '#8fb7ff'], dj: ['Radio', '#ffd257'], ahboy: ['Ah Boy', '#ffe08a'],
};
const GRADE: Record<string, [string, string]> = { zai: ['Zai!', 'Perfect stop'], steady: ['Steady', 'Good stop'], can: ['Can lah', 'A bit off'], anyhow: ['Anyhow', 'Very far off'] };
const OFFENCE: Record<GameEvents['offence']['kind'], string> = { redlight: 'Beat the red light', speeding: 'Speeding', crash: 'Crash', wrongway: 'Wrong side of the road', pavement: 'Driving on the pavement', knockperson: 'Knocked someone down', 'ran-stop': 'Drove past a passenger' };
const PADKEY: Record<string, string> = { door: 'A', use: 'X', camera: 'Y', horn: 'L3', indL: 'LB', indR: 'RB', map: 'View', pause: 'Menu', lights: '↑', kneel: '↓', radio: '→', photo: 'R3', jump: 'A' };
const TOUCHKEY: Record<string, IconName> = { cam: 'camera', off: 'use', drag: 'look', go: 'pin' };

/** 'W A S D' or 'F' -> key caps, pad buttons or touch glyphs for the device in use. */
export function glyphs(keys: string | undefined, touch: string | undefined, device: Input['device']): string {
  const cap = (s: string, svg = false) => `<kbd class="ns-key"${svg ? ' data-round="1"' : ''}>${svg ? s : `<span>${esc(s)}</span>`}</kbd>`;
  if (device === 'touch') { if (!touch) return ''; return touch.split(' ').map((t) => ICON[t as IconName] ? cap(ICON[t as IconName], true) : TOUCHKEY[t] && t !== 'go' ? cap(ICON[TOUCHKEY[t]], true) : null).every(Boolean) ? touch.split(' ').map((t) => cap(ICON[(ICON[t as IconName] ? t : TOUCHKEY[t]) as IconName], true)).join(' ') : cap(touch[0].toUpperCase() + touch.slice(1)); }
  if (!keys) return '';
  if (device === 'pad') { if (/w|a s d|arrow/i.test(keys)) return cap(/w/i.test(keys) && !/d/i.test(keys) ? 'RT' : 'L stick'); return keys.split(' ').map((k) => cap(k.toLowerCase() === 'space' ? 'B' : PADKEY[KEY_ACTION[k.toUpperCase()] ?? ''] ?? k)).join(' '); }
  return keys.split(' ').map((k) => cap(({ up: '↑', down: '↓', left: '←', right: '→' } as Record<string, string>)[k.toLowerCase()] ?? (k.length > 1 ? k[0].toUpperCase() + k.slice(1).toLowerCase() : k.toUpperCase()))).join(' ');
}

export function createHud(root: HTMLElement, world: World, events: EventBus, input: Input): Hud {
  const el = h('div', 'ns ns-hud', `
<div class="fx"></div><div class="bubbles"></div>
<section class="top"><div class="strip" hidden><b class="ns-tile"><span></span></b><div class="mid"><div class="line1"><span class="nx">Next</span><span class="name"></span><span class="dist"></span></div><div class="rail"><div class="track"><i class="base"></i><i class="done"></i><i class="bus">${ICON.bus}</i></div></div></div><span class="late"><b></b><small></small></span></div>
<div class="lamp" aria-live="polite">Bus stopping</div><div class="objective"><span class="t"></span><small></small></div><div class="stamp"><b></b><small></small></div></section>
<section class="tr"><div class="purse rv"><span class="clock"></span><b class="cash"></b></div><div class="mood rv" role="img"><span class="faces">${[0, 1, 2, 3, 4].map((i) => `<i>${face(i)}</i>`).join('')}</span><small class="why"></small></div><div class="deltas"></div><div class="toasts" aria-live="polite"></div></section>
<section class="bl"><button class="mini rv" aria-label="Open the map"><canvas></canvas></button><div class="where"><div class="radio">${ICON.note}<span></span></div><div class="dist"></div><div class="road"><span class="ns-trim"></span></div></div></section>
<section class="br"><div class="kopi rv" role="img">${KOPI}</div><div class="dial"><div class="num"><i class="il">${ICON.indL}</i><i class="ir">${ICON.indR}</i><b class="spd">0</b><u class="sig"><s></s><s></s><s></s></u></div><div class="sub"><span class="limit"><b class="ns-trim"></b></span><span>km/h</span><span class="pax">${ICON.person}<span></span></span></div></div></section>
<section class="zone"><svg viewBox="-4.1 -10.4 8.2 20.8"><rect x="-4.1" y="-10.4" width="8.2" height="20.8" rx=".5" fill="#3a4043"/><path d="M-4.1 -9.9a.5.5 0 0 1 .5-.5H-2v20.8h-1.6a.5.5 0 0 1-.5-.5z" fill="#b9b2a2"/><path d="M-2 -10.4v20.8" stroke="#f1ede0" stroke-width=".22"/><rect x="-3.9" y="-1.5" width="1.3" height="7.5" rx=".2" fill="#00694c"/>
<g class="box" fill="none" stroke="#f6c21a"><rect x="-1.65" y="-6.9" width="3.3" height="13.8" stroke-width=".2"/><path d="M-1.65 -6.2h3.3" stroke-width=".5"/></g><g class="busy"><rect x="-1.25" y="-6" width="2.5" height="12" rx=".45" class="bb"/><rect x="-1" y="-5.7" width="2" height="1.1" rx=".25" class="bg"/><path d="M-1.25 -5.2v1.3M-1.25 -.3v1.3" class="bd"/></g></svg>
<div class="read"><b class="m"></b><span class="say"></span><i class="hold"><i></i></i></div></section>
<div class="prompt"><span class="k"></span><span class="t"></span></div>
<div class="hint" role="status"><div class="av">${MEI}</div><div class="bd"><small>Auntie Mei</small><p></p></div><div class="ks"></div></div>
<div class="choice" role="group" aria-label="Pick a job"><div class="av">${MEI}</div><p></p><div class="opts"></div><i class="left"></i></div>
<div class="arrow"><i><svg viewBox="0 0 24 24"><path d="M12 2l8.5 17.5L12 15.5 3.5 19.5z" fill="currentColor"/></svg></i><span><b></b><small></small></span></div>
<figure class="print" aria-live="polite"><img alt=""><figcaption><b></b><small></small></figcaption></figure><div class="pops"></div><div class="subs" aria-live="polite"></div>`);
  root.appendChild(el);
  const $ = <T extends HTMLElement = HTMLElement>(q: string) => el.querySelector<T>(q)!;
  const T = (q: string) => text($(q));
  const mode = flag(el, 'mode'), cam = flag(el, 'cam'), dev = flag(el, 'device'), night = flag(el, 'night'), docking = flag(el, 'docking');

  // ---- route strip
  const strip = $('.strip'), stripIn = flag(strip, 'in'), tile = T('.strip .ns-tile span'), nm = T('.strip .name'), dist = T('.strip .dist'), late = T('.late b'), lateSub = T('.late small'), lateTone = flag($('.late'), 'tone');
  const track = $('.track'), trackX = css(track, 'translate'), busX = css($('.track .bus'), 'translate'), doneW = css($('.track .done'), 'width'), lamp = flag($('.lamp'), 'in'); let routeId = '', beads: ((s: string) => void)[] = [], names: string[] = [];
  const GAP = 3.4; // rem between beads
  // ---- cells
  const cash = T('.cash'), tClock = T('.clock'), purse = flag($('.purse'), 'in'), mood = $('.mood'), moodIn = flag(mood, 'in'), moodLv = flag(mood, 'level'), faces = [...el.querySelectorAll<HTMLElement>('.faces i')].map((f) => css(f, '--on')), lit = [...el.querySelectorAll<HTMLElement>('.faces i')].map((f) => flag(f, 'lit')), why = $('.why');
  const mini = $<HTMLButtonElement>('.mini'), miniIn = flag(mini, 'in'), road = T('.road span'), roadOn = flag($('.road'), 'in'), district = T('.where .dist'), whereEl = $('.where .dist'), radio = $('.radio'), radioT = T('.radio span');
  const spd = T('.spd'), dial = $('.dial'), over = flag(dial, 'over'), ind = flag(dial, 'ind'), limit = T('.limit b'), limitOn = flag($('.limit'), 'in'), sig = flag($('.sig'), 'in'), pax = T('.pax span'), paxOn = flag($('.pax'), 'in');
  const kopi = $('.kopi'), kopiIn = flag(kopi, 'in'), kopiLv = css(kopi, '--lv');
  const zone = $('.zone'), zoneIn = flag(zone, 'in'), zoneOk = flag(zone, 'ok'), zBus = zone.querySelector<SVGGElement>('.busy')!, zM = T('.zone .m'), zSay = T('.zone .say'), zHold = css($('.hold i'), 'width'), holdOn = flag($('.hold'), 'in'); let zKey = '';
  const prompt = $('.prompt'), promptIn = flag(prompt, 'in'), pT = T('.prompt .t'); let pKey = '';
  const arrow = $('.arrow'), arrowIn = flag(arrow, 'in'), arrowAt = css(arrow, 'translate'), arrowRot = css($('.arrow i'), 'rotate'), aT = T('.arrow b'), aD = T('.arrow small');
  const el1 = $('.objective'), objT = T('.objective .t'), objS = T('.objective small'), objIn = flag(el1, 'in');
  const subs = $('.subs'), hint = $('.hint'), pops = $('.pops'), toasts = $('.toasts'), fx = $('.fx'), stamp = $('.stamp'), deltas = $('.deltas'), bubbles = $('.bubbles');

  const dir = new Directory(world, Math.max(48, Math.ceil((innerWidth / 280 + 2) * (innerHeight / 280 + 2)))), round = createMini(dir, mini.firstElementChild as HTMLCanvasElement), full = createFullMap(root, dir, input, events);
  let blips: Blip[] = [], objBlip: Blip | null = null, all: Blip[] = [], last: HudState | null = null, visible = true, subtitles = true, wide = innerWidth, tall = innerHeight, radioWas = '', radioT0 = 0, cupWas = 1, whyT = 0, hudT = 0, moodWas = 0;
  const merge = () => { const n = objBlip ? [...blips, objBlip] : blips; if (n.length !== all.length || n.some((b, i) => b.x !== all[i].x || b.z !== all[i].z || b.kind !== all[i].kind)) round.touch(); all = n; };
  const measure = () => { wide = innerWidth; tall = innerHeight; round.resize(mini.clientWidth || 150); round.touch(); }; addEventListener('resize', () => requestAnimationFrame(measure)); requestAnimationFrame(measure);
  mini.addEventListener('pointerdown', (e) => { e.preventDefault(); openMap(true); }); // not click: that needs the only finger, and one is on the wheel
  const openMap = (on: boolean) => { if (on && last && (last.mode === 'drive' || last.mode === 'walk')) full.show(last, all); else if (!on) full.hide(); };

  function buildStrip(s: HudState) {
    const d = s.route!.def; routeId = d.id; strip.style.setProperty('--c', d.colour); tile(d.service); track.querySelectorAll('.bead').forEach((b) => b.remove());
    const by = new Map(world.stops.map((x) => [x.id, stopName(x.name)])); names = d.stops.map((i) => by.get(i) ?? 'Stop');
    beads = d.stops.map((_, i) => { const b = h('i', 'bead', '', track); b.style.left = `${i * GAP}rem`; if (i === d.stops.length - 1) b.classList.add('end'); return flag(b, 'g'); }); track.style.width = `${(d.stops.length - 1) * GAP}rem`;
  }

  // ---- hints: one card and a queue. Sticky ones stay until cleared; one that waited too long is no longer news and drops out
  interface Hint { id: string; text: string; keys?: string; touch?: string; sticky?: boolean; age: number }
  let queue: Hint[] = [], cur: Hint | null = null, gap = 0, hintDev = '';
  const drawHint = () => { if (!cur) return; hintDev = input.device; const g = (k?: string, t?: string) => glyphs(k, t, input.device); let inline = false;
    hint.querySelector('p')!.innerHTML = esc(cur.text).replace(/\{([^}]+)\}/g, (_, k: string) => { inline = true; return g(k, KEY_ACTION[k.toUpperCase()] ?? k); }); hint.querySelector('.ks')!.innerHTML = inline ? '' : g(cur.keys, cur.touch); };
  const life = (x: Hint) => 3.6 + x.text.length * 0.055;
  function stepHints(dt: number) {
    for (let i = queue.length - 1; i >= 0; i--) if ((queue[i].age += dt) > 25 && !queue[i].sticky) queue.splice(i, 1);
    if (cur) { cur.age += dt; if (hintDev !== input.device) drawHint(); if (!cur.sticky && cur.age > life(cur)) endHint(); }
    else if (gap > 0) gap -= dt; else if (queue.length && !picked) { cur = queue.shift()!; cur.age = 0; drawHint(); hint.dataset.in = '1'; el.dataset.hint = '1'; }
  }
  const endHint = () => { cur = null; gap = 0.45; delete hint.dataset.in; delete el.dataset.hint; };

  // ---- the card with two jobs
  const card = $('.choice'); let picked: ((i: number) => void) | null = null;
  function choice(o: Parameters<Hud['choice']>[0]) {
    picked = o?.pick ?? null; card.toggleAttribute('data-in', !!o); el.toggleAttribute('data-choice', !!o); if (!o) return; card.querySelector('p')!.textContent = o.text; const box = card.querySelector('.opts')!; box.textContent = '';
    o.items.forEach((q, i) => { const b = h('button', '', `<kbd class="ns-key"><span>${i + 1}</span></kbd><span><b>${esc(q.text)}</b><small>${esc(q.note)}</small></span>`, box as HTMLElement); b.addEventListener('pointerdown', (e) => { e.preventDefault(); picked?.(i); }); }); const bar = card.querySelector<HTMLElement>('.left')!; bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = `ns-left ${o.secs}s linear both`;
  }
  addEventListener('keydown', (e) => { const i = ['Digit1', 'Digit2', 'Numpad1', 'Numpad2'].indexOf(e.code); if (i < 0 || e.repeat || !picked || !visible || last?.mode !== 'drive') return; picked(i % 2); });

  // ---- subtitles, toasts, pops
  const lines: { el: HTMLElement; left: number }[] = [];
  /** The prompt sits on top of the subtitles, however many lines they take. */
  const lift = () => subs.parentElement!.style.setProperty('--subs', lines.length ? `${subs.offsetHeight}px` : '0px');
  function stepLines(dt: number) { for (let i = lines.length - 1; i >= 0; i--) { const l = lines[i]; l.left -= dt; if (l.left < 0) { delete l.el.dataset.in; if (l.left < -0.4) { l.el.remove(); lines.splice(i, 1); lift(); } } } }
  const tq: { title: string; sub: string; tone: Tone }[] = [], shown: { el: HTMLElement; left: number }[] = [];
  const TICON: Record<Tone, string> = { good: ICON.check, bad: '<b>!</b>', info: '<b>i</b>', collect: `<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1.8l3.15 6.5 7.1.98-5.17 4.98 1.26 7.08L12 17.95l-6.34 3.39 1.26-7.08L1.75 9.28l7.1-.98z"/></svg>` };
  function stepToasts(dt: number) {
    for (let i = shown.length - 1; i >= 0; i--) { const t = shown[i]; t.left -= dt; if (t.left < 0) { delete t.el.dataset.in; if (t.left < -0.35) { t.el.remove(); shown.splice(i, 1); } } }
    if (tq.length && shown.length < (input.device === 'touch' ? 1 : 3)) { const t = tq.shift()!, e = h('div', 'toast ' + t.tone, `<i>${TICON[t.tone]}</i><span><b>${esc(t.title)}</b>${t.sub ? `<small>${esc(t.sub)}</small>` : ''}</span>`, toasts); void e.offsetWidth; e.dataset.in = '1'; shown.push({ el: e, left: 3 + (t.title.length + t.sub.length) * 0.03 }); }
  }
  const toast = (title: string, sub = '', tone: Tone = 'info') => { if (tq.some((t) => t.title === title && t.sub === sub)) return; tq.push({ title, sub, tone }); if (tq.length > 6) tq.shift(); };
  const popScore = (t: string, tone: 'good' | 'bad') => { while (pops.childElementCount > 2) pops.firstElementChild!.remove(); const last = pops.lastElementChild as HTMLElement | null, row = last ? (+last.dataset.row! + 1) % 3 : 0 /* each under the one before */; const p = h('span', tone, esc(t), pops); p.dataset.row = String(row); p.style.top = `${row * 1.3}em`; p.addEventListener('animationend', () => p.remove()); setTimeout(() => p.remove(), 1800); };
  const flash = (k: 'damage' | 'photo' | 'thunder') => { fx.className = 'fx'; replay(fx, k); };
  const paper = $('.print'); let paperT = 0;
  const print = (url: string, title: string, note: string, n: number) => { paper.querySelector('img')!.src = url; paper.querySelector('b')!.innerHTML = esc(title) + (n > 0 ? stars(n) : ''); paper.querySelector('small')!.textContent = note; paper.classList.toggle('fine', n < 0); delete paper.dataset.in; void paper.offsetWidth; paper.dataset.in = '1'; clearTimeout(paperT); paperT = window.setTimeout(() => delete paper.dataset.in, 3400 + note.length * 25); };
  const tag = (parent: HTMLElement, html: string, cls: string) => { while (parent.childElementCount > 2) parent.firstElementChild!.remove(); const d = h('span', cls, html, parent); setTimeout(() => d.remove(), 2600); };

  const bub = new Map<string, { el: HTMLElement; age: number; text: string; at: string }>();

  events.on('say', (e) => {
    if (!subtitles) return; const [n, c] = WHO[e.who] ?? ['', '#fff'];
    if (lines.length && lines[lines.length - 1].el.textContent === (n ? n + ' ' : '') + e.line) return;
    const p = h('p', '', `${n ? `<b style="color:${c}">${esc(n)}</b> ` : ''}${esc(e.line)}`, subs); void p.offsetWidth; p.dataset.in = '1'; lines.push({ el: p, left: 1.7 + e.line.length * 0.055 });
    const live = lines.filter((l) => l.left > 0); if (live.length > 2) live[0].left = 0; lift();
  });
  events.on('hint', (e) => { if (cur?.id === e.id) { cur = { ...e, age: 0 }; drawHint(); return; } const i = queue.findIndex((q) => q.id === e.id); if (i >= 0) queue[i] = { ...e, age: 0 }; else queue.push({ ...e, age: 0 }); });
  events.on('hint:clear', (e) => { queue = queue.filter((q) => q.id !== e.id); if (cur?.id === e.id) endHint(); });
  events.on('objective', (e) => { objIn(!!e.text); el1.toggleAttribute('data-stop', /^Drive to /.test(e.text ?? '')); if (e.text) { objT(e.text); objS('sub' in e && e.sub ? e.sub : ''); if (!('quiet' in e && e.quiet)) replay(el1, 'pulse'); } objBlip = e.text && 'x' in e && e.x !== undefined && e.z !== undefined ? { x: e.x, z: e.z, kind: 'objective', label: e.text } : null; merge(); });
  events.on('complaint', (e) => { if (!e.why) return; why.textContent = (e.delta < 0 ? 'Calmer: ' : '') + e.why; why.dataset.in = '1'; whyT = 3; });
  events.on('collect', (e) => toast(e.name, `${e.have} of ${e.of} found`, 'collect'));
  events.on('money', (e) => { if (Math.abs(e.delta) >= 0.01) tag(deltas, `<b>${e.delta > 0 ? '+' : ''}${money(e.delta)}</b> ${esc(e.why)}`, e.delta > 0 ? 'good' : 'bad'); });
  events.on('score', (e) => popScore(`${e.points > 0 ? '+' : ''}${e.points} ${e.why}`, e.points >= 0 ? 'good' : 'bad'));
  events.on('district', () => replay(whereEl, 'fresh'));
  events.on('stop:arrive', (e) => { const [a, b] = GRADE[e.grade]; stamp.dataset.g = e.grade; stamp.firstElementChild!.textContent = a; stamp.lastElementChild!.textContent = e.why ? `${b}. ${e.why}` : b; replay(stamp, 'hit'); });
  events.on('stop:missed', (e) => toast('Missed a stop', stopName(e.stop.name), 'bad'));
  events.on('offence', (e) => e.kind !== 'speeding' /* that one comes with a photo */ && toast(OFFENCE[e.kind], e.fine ? `${money(e.fine)} fine` : 'Don\'t do that again', 'bad'));
  events.on('thunder', (e) => { if (e.dist < 2500) flash('thunder'); });
  events.on('bus:bump', (e) => { if (e.what !== 'kerb' && e.speed > 2.5) flash('damage'); });
  events.on('ui:open', (e) => { if (e.panel !== 'map') full.hide(); });

  function update(s: HudState, dt: number) {
    last = s; hudT += dt; mode(s.mode); cam(s.cameraMode); dev(input.device); night(s.hour < 6.8 || s.hour > 19.1);
    if (input.pressed('map') && !full.open) openMap(true);
    const live = visible && (s.mode === 'drive' || s.mode === 'walk'), r = s.route, rv = s.reveal; stepToasts(dt); if (!live) return;
    stepHints(dt); stepLines(dt);

    if (r && rv.route) {
      if (r.def.id !== routeId) buildStrip(s); if (strip.hidden) { strip.hidden = false; void strip.offsetWidth; } stripIn(true);
      const n = Math.min(r.next, names.length - 1); nm(names[n] ?? ''); dist(metres(r.distToNext));
      for (let i = 0; i < beads.length; i++) beads[i](i === n ? 'next' : r.done[i] || (i < n ? 'past' : ''));
      const seg = n > 0 ? r.def.stopS[n] - r.def.stopS[n - 1] : Math.max(200, r.distToNext), p = n > 0 ? clamp(n - r.distToNext / Math.max(1, seg), n - 1, n) : 0; busX(`${(Math.round(p * GAP * 40) / 40).toFixed(3)}rem 0`); doneW(`${(p * GAP).toFixed(2)}rem`); trackX(`${(-(n > 0 ? n - 1 : 0) * GAP).toFixed(2)}rem 0`);
      const L = r.late; lateTone(L > 30 ? 'late' : L < -30 ? 'early' : 'ok'); late(L > 30 || L < -30 ? mmss(Math.abs(L) - Math.abs(L) % 5) : 'On'); lateSub(L > 30 ? 'late' : L < -30 ? 'early' : 'time');
    } else stripIn(false);
    lamp(s.bell && s.mode === 'drive');

    purse(rv.money); cash(money(s.money)); tClock(clock(Math.floor(s.hour * 12) / 12));
    moodIn(rv.complaint); const lv = Math.ceil(s.complaint - 0.02); moodLv(lv); for (let i = 0; i < 5; i++) { const on = Math.round(clamp(s.complaint - i, 0, 1) * 10) / 10; faces[i](String(on)); lit[i](on >= 0.5); } if (lv > moodWas) replay(mood, 'up'); moodWas = lv;
    if (whyT > 0 && (whyT -= dt) <= 0) delete why.dataset.in;

    miniIn(rv.minimap); if (rv.minimap) round.draw(s, all, dt, input.device === 'touch' ? 0.03 : 0);
    road(s.road); roadOn(!!s.road && rv.minimap); district(s.district);
    const rk = s.radio.on ? `${s.radio.station}: ${s.radio.track}` : 'Radio off'; if (rk !== radioWas) { if (rv.radio && radioWas) { radioT(rk); radio.dataset.in = '1'; radioT0 = hudT; } radioWas = rk; } else if (radioT0 && hudT - radioT0 > 5) { radioT0 = 0; delete radio.dataset.in; }

    if (s.mode === 'drive') {
      const v = Math.round(Math.abs(s.speed)); spd(String(v)); over(s.limit > 0 && s.speed > s.limit + 2); limit(String(s.limit)); limitOn(s.limit > 0); sig(s.signal ?? ''); ind(s.indicator === 0 ? '' : s.indicator < 0 ? 'l' : 'r'); pax(`${s.pax}/${s.cap}`); paxOn(rv.route && s.cap > 0);
      kopiIn(rv.comfort); const c = Math.round(s.comfort * 50) / 50; if (c < cupWas - 0.03) replay(kopi, 'spill'); if (Math.abs(c - cupWas) > 0.001) { cupWas = c; kopi.setAttribute('aria-label', `Comfort ${Math.round(c * 100)} percent`); } kopiLv(String(c));
    }

    const z = s.mode === 'drive' ? r?.zone ?? null : null; zoneIn(!!z); docking(!!z);
    if (z) {
      const a = clamp(z.along, -7.5, 5), x = clamp(z.across, -1.1, 2.8), k = `translate(${x.toFixed(2)} ${(-a).toFixed(2)}) rotate(${((-z.angle * 180) / Math.PI).toFixed(1)})`; if (k !== zKey) { zKey = k; zBus.setAttribute('transform', k); }
      zoneOk(z.ready); zM(z.ready ? 'OK' : metres(Math.abs(z.along))); holdOn(z.hold > 0); zHold(`${Math.round(z.hold * 100)}%`);
      zSay(z.hold > 0 ? 'Boarding' : z.ready ? (s.doorsOpen ? 'Doors open' : 'Open the doors') : z.along < -0.8 ? 'to the line' : z.along > 0.8 ? (z.along > 2.2 ? 'too far, hold brake to go back' : 'a bit too far') : z.across > 0.45 ? 'Closer to the kerb' : z.across < -0.35 ? 'Too near the kerb' : Math.abs(z.angle) > 0.06 ? 'Straighten up' : 'Stop here');
    }

    const p = s.prompt; promptIn(!!p); if (p) { const k = p.key + input.device; if (k !== pKey) { pKey = k; prompt.firstElementChild!.innerHTML = glyphs(p.key, KEY_ACTION[p.key.toUpperCase()], input.device === 'touch' ? 'keys' : input.device); } pT(p.text); }
    input.touchState({ prompt: p, doorsOpen: s.doorsOpen, indicator: s.indicator, doorReady: !!z?.ready });

    const A = s.arrow; arrowIn(!!A); if (A) { const q = Math.round(A.angle * 60) / 60, X = Math.sin(q) * Math.min(wide * 0.3, 500), Y = Math.min(-Math.cos(q) * tall * 0.2, input.device === 'touch' ? tall * 0.02 : tall /* the thumbs' buttons are below */); arrowAt(`${Math.round(X)}px ${Math.round(Y)}px`); arrowRot(`${((q * 180) / Math.PI).toFixed(0)}deg`); aT(A.label); aD(metres(A.dist)); }

    for (const [id, b] of bub) { b.age += dt; if (b.age > 0.6) { b.el.remove(); bub.delete(id); } else if (b.age > 0.15) delete b.el.dataset.in; }
  }

  return {
    el, update, toast, popScore, flash, print,
    bubble(id, t, sx, sy, scale) {
      let b = bub.get(id); if (!b) { b = { el: h('div', 'bubble', '<span></span>', bubbles), age: 0, text: '', at: '' }; bub.set(id, b); void b.el.offsetWidth; }
      b.age = 0; if (!b.el.dataset.in) b.el.dataset.in = '1'; if (b.text !== t) { b.text = t; b.el.firstElementChild!.textContent = t; }
      const at = `translate(${Math.round(sx * 2) / 2}px,${Math.round(sy * 2) / 2}px) scale(${clamp(scale, 0.55, 1.4).toFixed(2)})`; if (at !== b.at) { b.at = at; b.el.style.transform = at; }
    },
    setVisible(on) { visible = on; el.toggleAttribute('data-off', !on); if (!on) full.hide(); },
    setBlips(b) { blips = b.slice(); merge(); }, setGround: (c) => dir.setGround(c), map: openMap, choice, get mapOpen() { return full.open; },
    configure(o) { if (o.subtitles !== undefined) { subtitles = o.subtitles; if (!subtitles) { subs.replaceChildren(); lines.length = 0; lift(); } } },
  };
}

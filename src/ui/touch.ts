// Thumb controls. Built once, shown by CSS when the last thing used was a finger (html[data-device=touch]).
import './touch.css';
import type { HudState, Mode, SaveData } from '../core/types';
import type { Action } from '../core/input';
import { clamp, wrap } from '../core/shared';
import { css, flag, h, text } from './dom';
import { ICON, type IconName } from './icons';

export interface TouchState { prompt: HudState['prompt']; doorsOpen: boolean; indicator: -1 | 0 | 1; doorReady: boolean }
/** The action behind a key name in HudState.prompt.key and in hints. */
export const KEY_ACTION: Record<string, Action> = { E: 'use', F: 'door', ENTER: 'door', H: 'horn', C: 'camera', Z: 'indL', X: 'indR', L: 'lights', Q: 'radio', R: 'radio', M: 'map', ESC: 'pause', K: 'kneel', P: 'photo' };

const WHEEL = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="43" fill="none" stroke="#0d1113" stroke-opacity=".5" stroke-width="13.5"/><circle cx="50" cy="50" r="43" fill="none" stroke="#2a3135" stroke-width="10.5"/><circle cx="50" cy="50" r="45.4" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.6"/>
<path d="M12 47c12-3 20-6 26-10h24c6 4 14 7 26 10v8c-12 0-18 2-23 7l-6 27h-18l-6-27c-5-5-11-7-23-7z" fill="#2a3135" stroke="#0d1113" stroke-opacity=".5" stroke-width="1.4"/><circle cx="50" cy="50" r="12.5" fill="#1a2023" stroke="#fff" stroke-opacity=".2" stroke-width="1.2"/><path d="M50 3.5v7" stroke="#ffab2e" stroke-width="5"/>
<g fill="#cfd6d8"><circle cx="24" cy="50.5" r="1.7"/><circle cx="76" cy="50.5" r="1.7"/></g></svg>`;

export function createTouch(root: HTMLElement, press: (a: Action, down: boolean) => void) {
  const el = h('div', 'ns ns-touch'); root.appendChild(el);
  const openTray = (on: boolean) => { el.toggleAttribute('data-tray', on); document.documentElement.toggleAttribute('data-tray', on); };
  const look = h('div', 'look', '', el);
  const wheel = h('div', 'wheel drive', WHEEL, el), turn = css(wheel.firstElementChild as SVGElement, 'transform');
  const sides = h('div', 'sides drive', '', el), left = h('button', 'pad', ICON.back, sides), right = h('button', 'pad flip', ICON.back, sides); left.setAttribute('aria-label', 'Steer left'); right.setAttribute('aria-label', 'Steer right');
  const base = h('div', 'stick', '<i></i>', el), nub = base.firstElementChild as HTMLElement;
  const pedals = h('div', 'pedals drive', '', el), stop = h('button', 'pedal stop', '<b>Brake</b>', pedals), go = h('button', 'pedal go', '<b>Go</b>', pedals);
  const row = h('div', 'row', '', el), tray = h('div', 'tray drive', '', el);
  const round = (a: Action, label: string, cls: string, parent: HTMLElement) => { const b = h('button', 'round ' + cls, ICON[a as IconName], parent); b.setAttribute('aria-label', label); bind(b, a); return b; };
  const bind = (b: HTMLElement, a: Action | (() => Action)) => {
    let cur: Action | null = null;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); cur = typeof a === 'function' ? a() : a; b.dataset.down = '1'; press(cur, true); });
    const up = () => { if (cur) { press(cur, false); cur = null; delete b.dataset.down; } }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
  };
  const act = h('button', 'act', `<span class="ic"></span><span class="tx ns-trim"></span>`, el), actText = text(act.lastElementChild!), actIcon = act.firstElementChild as HTMLElement; let actKey: Action = 'use', actPic = '';
  bind(act, () => actKey);
  const more = h('button', 'round drive', ICON.more, row); more.setAttribute('aria-label', 'More controls'); more.addEventListener('pointerdown', (e) => { e.preventDefault(); openTray(!el.hasAttribute('data-tray')); });
  round('camera', 'Change camera', 'drive', row); round('horn', 'Horn', 'drive', row); const door = round('door', 'Doors', 'drive', row), doorOpen = flag(door, 'on'), doorReady = flag(door, 'ready');
  round('photo', 'Take a photo', 'walk', row); round('jump', 'Jump', 'walk', row);
  const dash = h('button', 'round walk', ICON.run, row), dashOn = flag(dash, 'on'); dash.setAttribute('aria-label', 'Sprint'); let fast = false; const sprint = (v: boolean) => { fast = v; dashOn(v); }; dash.addEventListener('pointerdown', (e) => { e.preventDefault(); sprint(!fast); if (sid >= 0) me.run = fast; }); // stays on until the left thumb lets go
  const il = round('indL', 'Signal left', '', tray), ir = round('indR', 'Signal right', '', tray), ilOn = flag(il, 'on'), irOn = flag(ir, 'on'); round('lights', 'Lights', '', tray); round('radio', 'Next radio station', '', tray); round('kneel', 'Kneel the bus', '', tray); round('photo', 'Take a photo', '', tray);
  [...tray.children].forEach((b, i) => { (b as HTMLElement).dataset.l = ['Left', 'Right', 'Lights', 'Radio', 'Kneel', 'Photo'][i]; });
  const pause = round('pause', 'Pause', 'corner', el);

  const me = { el, steer: 0, go: 0, stop: 0, moveX: 0, moveY: 0, run: false, lookX: 0, lookY: 0, setSteer, setMode, state, reset, step };
  let kind: SaveData['settings']['steer'] = 'wheel', mode: Mode = 'title', ang = 0, goDown = false, stopDown = false, lDown = false, rDown = false, tilt = 0, tiltOn = false, tiltSeen = false;
  const MAXA = 2.0; // wheel lock, radians of finger travel

  const holdBtn = (b: HTMLElement, set: (v: boolean) => void) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); b.dataset.down = '1'; set(true); }); const up = () => { delete b.dataset.down; set(false); }; b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up); };
  holdBtn(go, (v) => (goDown = v)); holdBtn(stop, (v) => (stopDown = v)); holdBtn(left, (v) => (lDown = v)); holdBtn(right, (v) => (rDown = v));

  let wid = -1, last = 0, lx0 = 0, cx = 0, cy = 0, rad = 1;
  wheel.addEventListener('pointerdown', (e) => { e.preventDefault(); if (wid >= 0) return; wid = e.pointerId; wheel.setPointerCapture(wid); wheel.dataset.down = '1'; const r = wheel.getBoundingClientRect(); cx = r.x + r.width / 2; cy = r.y + r.height / 2; rad = r.width / 2; last = Math.atan2(e.clientY - cy, e.clientX - cx); lx0 = e.clientX; });
  wheel.addEventListener('pointermove', (e) => {
    if (e.pointerId !== wid) return; const a = Math.atan2(e.clientY - cy, e.clientX - cx), far = Math.hypot(e.clientX - cx, e.clientY - cy) > rad * 0.35;
    ang = clamp(ang + (far ? wrap(a - last) : ((e.clientX - lx0) / rad) * 1.4), -MAXA, MAXA); last = a; lx0 = e.clientX; // near the hub an angle jumps about, so a sideways slide steers there
  });
  const wup = (e: PointerEvent) => { if (e.pointerId === wid) { wid = -1; delete wheel.dataset.down; } }; wheel.addEventListener('pointerup', wup); wheel.addEventListener('pointercancel', wup); wheel.addEventListener('lostpointercapture', wup);

  // free area: on foot the left part is a floating stick, everything else turns the camera
  let sid = -1, sx = 0, sy = 0, lid = -1, px = 0, py = 0; const R = 50;
  look.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return; e.preventDefault(); openTray(false);
    if (mode === 'walk' && sid < 0 && e.clientX < innerWidth * 0.45) { sid = e.pointerId; sx = Math.max(e.clientX, 70); sy = Math.min(e.clientY, innerHeight - 70); base.style.translate = `${sx}px ${sy}px`; base.dataset.on = '1'; stick(e); }
    else if (lid < 0) { lid = e.pointerId; px = e.clientX; py = e.clientY; } else return;
    look.setPointerCapture(e.pointerId);
  });
  const stick = (e: PointerEvent) => { const dx = e.clientX - sx, dy = e.clientY - sy, d = Math.hypot(dx, dy), k = d > R ? R / d : 1; nub.style.translate = `${dx * k}px ${dy * k}px`; const m = d < 7 ? 0 : 1; me.moveX = (dx * k * m) / R; me.moveY = (-dy * k * m) / R; me.run = fast || d > R * 1.25; base.toggleAttribute('data-run', me.run); };
  look.addEventListener('pointermove', (e) => { if (e.pointerId === sid) stick(e); else if (e.pointerId === lid) { me.lookX += (e.clientX - px) * 0.0052; me.lookY -= (e.clientY - py) * 0.0042; px = e.clientX; py = e.clientY; } });
  const lup = (e: PointerEvent) => { if (e.pointerId === sid) { sid = -1; me.moveX = me.moveY = 0; me.run = false; sprint(false); delete base.dataset.on; } if (e.pointerId === lid) lid = -1; };
  look.addEventListener('pointerup', lup); look.addEventListener('pointercancel', lup);

  const onTilt = (e: DeviceOrientationEvent) => { if (e.beta === null && e.gamma === null) return; tiltSeen = true; const a = screen.orientation?.angle ?? 0, v = a === 90 ? e.beta : a === 270 || a === -90 ? -(e.beta ?? 0) : e.gamma; tilt = clamp((v ?? 0) / 26, -1, 1); };
  function setSteer(k: SaveData['settings']['steer']) {
    kind = k; el.dataset.steer = k; const want = k === 'tilt'; if (want === tiltOn) return; tiltOn = want; tilt = 0;
    if (!want) { removeEventListener('deviceorientation', onTilt); return; }
    const D = (globalThis.DeviceOrientationEvent ?? {}) as unknown as { requestPermission?(): Promise<string> };
    Promise.resolve(D.requestPermission?.() ?? 'granted').then((r) => { if (r === 'granted' && tiltOn) { tiltSeen = false; addEventListener('deviceorientation', onTilt); setTimeout(() => { if (tiltOn && !tiltSeen) setSteer('wheel'); }, 1500); /* some frames and laptops never send any */ } else if (tiltOn) setSteer('wheel'); }, () => setSteer('wheel'));
  }
  function setMode(m: Mode, cam: string) { mode = m; el.dataset.mode = m; el.dataset.cam = cam; openTray(false); }
  function state(s: TouchState) {
    doorOpen(s.doorsOpen); doorReady(s.doorReady && !s.doorsOpen); ilOn(s.indicator === -1); irOn(s.indicator === 1);
    act.classList.toggle('in', !!s.prompt); if (!s.prompt) return;
    actText(s.prompt.touch || s.prompt.text); const k = KEY_ACTION[s.prompt.key.toUpperCase()] ?? 'use'; const ic: IconName = k !== 'use' ? (k as IconName) : /get (on|off)|board/i.test(s.prompt.touch || s.prompt.text) ? 'use' : 'tap'; if (k !== actKey || ic !== actPic) { actKey = k; actPic = ic; actIcon.innerHTML = ICON[ic] ?? ICON.tap; }
  }
  function reset() { goDown = stopDown = lDown = rDown = false; me.go = me.stop = me.moveX = me.moveY = 0; me.run = false; sprint(false); sid = lid = wid = -1; delete base.dataset.on; for (const b of [go, stop, left, right, wheel]) delete b.dataset.down; }
  function step(dt: number) {
    if (kind === 'wheel') { if (wid < 0) ang = Math.abs(ang) < 0.01 ? 0 : ang * Math.exp(-6 * dt); me.steer = Math.sign(ang) * Math.pow(Math.abs(ang) / MAXA, 1.15); turn(`rotate(${((ang * 180) / Math.PI).toFixed(1)}deg)`); }
    else if (kind === 'buttons') { const t = (rDown ? 1 : 0) - (lDown ? 1 : 0), d = t - me.steer; me.steer += clamp(d, -1, 1) * Math.min(1, dt * (t ? 3 : 7)); if (!t && Math.abs(me.steer) < 0.01) me.steer = 0; }
    else me.steer = Math.abs(tilt) < 0.06 ? 0 : tilt;
    me.go = goDown ? Math.min(1, me.go + dt * 3) : Math.max(0, me.go - dt * 7);
    me.stop = stopDown ? Math.min(1, me.stop + dt * (me.stop < 0.55 ? 3 : 0.9)) : Math.max(0, me.stop - dt * 8); // squeeze first, stamp only if held
  }
  setSteer('wheel'); pause.dataset.corner = '1';
  return me;
}

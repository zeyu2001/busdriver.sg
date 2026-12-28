// One place for keyboard, mouse look, gamepad and touch. Call read(dt) once per frame, also while a menu is open (the gamepad is polled there).
//
// Signs: steer and moveX are +1 to the RIGHT, moveY +1 forward, lookX > 0 looks right, lookY > 0 looks up (invertY flips it).
// pressed(a) is true in the one frame after the press, for everybody who asks in that frame.
// While a menu or the big map is open it holds capture(): the bus then gets zeros and no presses.
import '../ui/theme.css';
import { createTouch, type TouchState } from '../ui/touch';
import { clamp, damp } from './shared';
import type { Mode, SaveData } from './types';

export type Action = 'door' | 'horn' | 'use' | 'camera' | 'indL' | 'indR' | 'lights' | 'radio' | 'map' | 'pause' | 'kneel' | 'jump' | 'photo' | 'back' | 'ok';
export type Nav = 'up' | 'down' | 'left' | 'right';
export type Device = 'keys' | 'touch' | 'pad';
export interface Input {
  steer: number; throttle: number; brake: number; handbrake: boolean;
  moveX: number; moveY: number; run: boolean; lookX: number; lookY: number;
  pressed(a: Action): boolean; held(a: Action): boolean;
  /** A slow frame runs the game in several steps: presses count in the first one only, or one tap opens the doors and shuts them again. With a name: that press has been acted on, nobody else may. */ spent(a?: Action): void;
  device: Device; read(dt: number): void; setMode(m: Mode, cam: string): void; enabled: boolean;
  /** Last radio press: -1 = Q, 1 = R / next. */
  radioDir: -1 | 1;
  /** Press an action from code or an on-screen button. */
  tap(a: Action): void;
  /** Call at start and after settings change. Tilt asks iOS for permission, so call it from a click then. */
  configure(o: Partial<Pick<SaveData['settings'], 'steer' | 'invertY'>>): void;
  /** Menus take the controls: they get Esc/arrows/pad presses, the game gets nothing. null gives them back. */
  capture(fn: ((k: Action | Nav) => void) | null): void;
  /** What the touch buttons should show. The HUD calls this. */
  touchState(s: TouchState): void;
  /** Shake the pad or phone. strength 0..1 */
  rumble(strength: number, ms: number): void;
}

const KEYS: Record<string, Action> = { KeyF: 'door', Enter: 'door', KeyH: 'horn', KeyE: 'use', KeyC: 'camera', KeyZ: 'indL', KeyX: 'indR', KeyL: 'lights', KeyQ: 'radio', KeyR: 'radio', KeyM: 'map', Escape: 'pause', KeyK: 'kneel', KeyP: 'photo', Backspace: 'back' };
const NAV: Record<string, Nav> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const PAD: Record<number, Action> = { 0: 'door', 2: 'use', 3: 'camera', 4: 'indL', 5: 'indR', 8: 'map', 9: 'pause', 10: 'horn', 11: 'photo', 12: 'lights', 13: 'kneel', 14: 'radio', 15: 'radio' };
const PADWALK: Record<number, Action> = { 0: 'jump', 2: 'use', 3: 'camera', 8: 'map', 9: 'pause', 11: 'photo' };
const PADMENU: Record<number, Action | Nav> = { 0: 'ok', 1: 'back', 8: 'map', 9: 'pause', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
// A wheel is not a 'standard' pad: the browser hands over its axes and buttons in the maker's own order. These numbers are for the Logitech G29.
// Pedals rest at +1 and read -1 when floored. Axis numbers differ per browser and system: check yours on a gamepad tester and change them here.
const WHEEL = { id: /046d.*(c24f|c260)|G29/i, steer: 0, gas: 2, brake: 5, handbrake: 1 };
const WHEELPAD: Record<number, Action> = { 0: 'door', 2: 'use', 3: 'camera', 4: 'indR', 5: 'indL', 6: 'horn', 7: 'lights', 8: 'map', 9: 'pause', 10: 'radio', 11: 'photo' };
const WHEELWALK: Record<number, Action> = { 0: 'jump', 2: 'use', 3: 'camera', 8: 'map', 9: 'pause' };
const WHEELMENU: Record<number, Action | Nav> = { 0: 'ok', 2: 'back', 8: 'map', 9: 'pause' };
const dead = (v: number, p = 1.5) => { const a = Math.abs(v); return a < 0.12 ? 0 : Math.sign(v) * Math.pow((a - 0.12) / 0.88, p); };
const toward = (v: number, t: number, step: number) => (v < t ? Math.min(t, v + step) : Math.max(t, v - step));

export function createInput(root: HTMLElement): Input {
  const down = new Set<string>(), hold = new Map<Action, number>(); // hold counts sources, so key + touch together still release right
  let queue = new Set<Action>(), fresh = new Set<Action>(), mode: Mode = 'title', grab: ((k: Action | Nav) => void) | null = null;
  let mx = 0, my = 0, drag = false, locked = false, unlocking = false, invert = 1, padWas: boolean[] = [], navAt = 0, navWas = '';
  const pedalMoved: boolean[] = []; // the browser reports a pedal as 0 (half way) until it has really read it: it counts from then on
  const playing = () => (mode === 'drive' || mode === 'walk') && !grab && me.enabled;

  const root0 = document.documentElement, ring = (on: boolean) => root0.toggleAttribute('data-nav', on); // focus ring only for people who steer the menus without a pointer
  const setDevice = (d: Device) => { if (me.device === d) return; me.device = d; root0.dataset.device = d; };
  const press = (a: Action) => { if (grab) { grab(a); return; } if (!me.enabled) return; if (a === 'radio') me.radioDir = 1; queue.add(a); };
  const setHeld = (a: Action, on: boolean) => hold.set(a, Math.max(0, (hold.get(a) ?? 0) + (on ? 1 : -1)));
  const touch = createTouch(root, (a, on) => { setHeld(a, on); if (on) { press(a); if (a !== 'horn') navigator.vibrate?.(8); } });
  const letGo = () => { down.clear(); hold.clear(); drag = false; touch.reset(); padWas = []; };
  const unlock = () => { if (locked) { unlocking = true; document.exitPointerLock(); } };

  const me: Input = {
    steer: 0, throttle: 0, brake: 0, handbrake: false, moveX: 0, moveY: 0, run: false, lookX: 0, lookY: 0,
    device: matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0 ? 'touch' : 'keys', enabled: true, radioDir: 1,
    spent: (a) => { if (a) fresh.delete(a); else fresh.clear(); }, pressed: (a) => fresh.has(a), held: (a) => (hold.get(a) ?? 0) > 0,
    tap: press,
    setMode(m, cam) { if (m !== mode) { mode = m; letGo(); if (m !== 'walk') unlock(); } touch.setMode(m, cam); },
    configure(o) { if (o.steer) touch.setSteer(o.steer); if (o.invertY !== undefined) invert = o.invertY ? -1 : 1; },
    capture(fn) { grab = fn; letGo(); queue.clear(); if (fn) unlock(); touch.el.toggleAttribute('data-off', !!fn); },
    touchState: (s) => touch.state(s),
    rumble(k, ms) {
      if (me.device === 'touch') navigator.vibrate?.(Math.min(ms, 20 + k * 80));
      else if (me.device === 'pad') for (const p of navigator.getGamepads()) p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: k, weakMagnitude: k * 0.6 }).catch(() => undefined);
    },
    read(dt) {
      const pad = pollPad(dt); touch.step(dt);
      fresh = queue; queue = new Set();
      const on = playing(), k = (...c: string[]) => on && c.some((x) => down.has(x)) ? 1 : 0;
      const L = k('KeyA', 'ArrowLeft'), R = k('KeyD', 'ArrowRight'), U = k('KeyW', 'ArrowUp'), D = k('KeyS', 'ArrowDown'), drive = on && mode === 'drive', walk = on && mode === 'walk';
      // keys: the wheel turns at a hand's pace, comes back faster, and the pedals are squeezed, not stamped
      const want = R - L, opp = want !== 0 && Math.sign(want) !== Math.sign(me.steer) && me.steer !== 0;
      if (pad.active && drive) me.steer = damp(me.steer, pad.lx, 14, dt); else if (me.device === 'touch' && drive) me.steer = damp(me.steer, touch.steer, 18, dt);
      else me.steer = toward(me.steer, drive ? want : 0, dt * (want === 0 ? 4.2 : opp ? 6 : 2.3));
      const go = Math.max(drive ? U : 0, 0), st = drive ? D : 0;
      me.throttle = drive ? Math.max(toward(me.throttle, go, dt * (go ? 2.6 : 6)) * (pad.active || me.device === 'touch' ? 0 : 1), pad.rt, touch.go) : 0;
      me.brake = drive ? Math.max(toward(me.brake, st, dt * (!st ? 7 : me.brake < 0.55 ? 3 : 0.9)) * (pad.active || me.device === 'touch' ? 0 : 1), pad.lt, touch.stop) : 0;
      me.handbrake = drive && (down.has('Space') || pad.b);
      let x = walk ? R - L + pad.lx + touch.moveX : 0, y = walk ? U - D - pad.ly + touch.moveY : 0; const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; }
      me.moveX = x; me.moveY = y; me.run = walk && (down.has('ShiftLeft') || down.has('ShiftRight') || touch.run || pad.run);
      if (on) { me.lookX = clamp(mx + touch.lookX + pad.rx * dt * 2.6, -1.2, 1.2); me.lookY = clamp((my + touch.lookY - pad.ry * dt * 1.9) * invert, -0.8, 0.8); } else me.lookX = me.lookY = 0;
      mx = my = touch.lookX = touch.lookY = 0;
    },
  };

  let padSeen = false; addEventListener('gamepadconnected', () => { padSeen = true; });
  function pollPad(dt: number) {
    const o = { active: me.device === 'pad', lx: 0, ly: 0, rx: 0, ry: 0, rt: 0, lt: 0, b: false, run: false };
    if (!padSeen) return { ...o, active: false }; // asking the browser costs up to a millisecond, so wait for its first sign of a pad
    let p: Gamepad | null = null; for (const g of navigator.getGamepads()) if (g?.connected && (g.mapping === 'standard' || WHEEL.id.test(g.id))) { p = g; break; }
    if (!p) return { ...o, active: false };
    const btn = p.buttons.map((b) => b.pressed || b.value > 0.5), ax = p.axes;
    const wheel = p.mapping !== 'standard';
    const pedal = (i: number) => { const v = ax[i] ?? 0; if (v !== 0) pedalMoved[i] = true; return pedalMoved[i] ? clamp((1 - v) / 2, 0, 1) : 0; };
    const turn = wheel ? clamp(ax[WHEEL.steer] ?? 0, -1, 1) : 0, gas = wheel ? pedal(WHEEL.gas) : 0, stop = wheel ? pedal(WHEEL.brake) : 0;
    // a wheel's pedals sit at +1 all day, so only a press, a pedal or a turned rim counts as using it
    if (btn.some(Boolean) || (wheel ? gas > 0.1 || stop > 0.1 || Math.abs(turn) > 0.05 : ax.some((v) => Math.abs(v) > 0.35))) { setDevice('pad'); ring(true); o.active = true; }
    const map: Record<number, Action | Nav> = wheel ? (grab ? WHEELMENU : mode === 'walk' ? WHEELWALK : WHEELPAD) : grab ? PADMENU : mode === 'walk' ? PADWALK : PAD;
    btn.forEach((v, i) => {
      if (v === !!padWas[i]) return; const a = map[i]; if (!a) return;
      if (grab) { if (v) grab(a); return; }
      setHeld(a as Action, v); if (v && !(mode === 'title' || mode === 'results')) { press(a as Action); if (i === 14 && !wheel) me.radioDir = -1; }
    });
    padWas = btn;
    if (grab) { // stick moves the focus, with repeat (not on a wheel: its axes are the rim and the pedals)
      const dir = wheel ? '' : ax[1] < -0.5 ? 'up' : ax[1] > 0.5 ? 'down' : ax[0] < -0.5 ? 'left' : ax[0] > 0.5 ? 'right' : ''; navAt -= dt;
      if (dir && (dir !== navWas || navAt <= 0)) { grab(dir); navAt = dir !== navWas ? 0.4 : 0.13; } navWas = dir;
      return { ...o, active: false };
    }
    if (!o.active || !playing()) return { ...o, active: false };
    if (wheel) { if (mode === 'drive') { o.lx = turn; o.rt = gas; o.lt = stop; o.b = !!btn[WHEEL.handbrake]; } return o; } // no dead zone: the rim is the steering, one to one. On foot the keys walk.
    o.lx = dead(ax[0]); o.ly = dead(ax[1], 1.2); o.rx = dead(ax[2] ?? 0, 1.8); o.ry = dead(ax[3] ?? 0, 1.8); o.rt = mode === 'drive' ? p.buttons[7]?.value ?? 0 : 0; o.lt = mode === 'drive' ? p.buttons[6]?.value ?? 0 : 0; o.b = !!btn[1]; o.run = !!btn[10] || !!btn[7];
    return o;
  }

  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const el = e.target as HTMLElement, field = el instanceof HTMLInputElement;
    ring(true); if (e.code !== 'Tab') setDevice('keys');
    if (grab) {
      const nav = NAV[e.code];
      if (nav) { if (field && el.type === 'range' && (nav === 'left' || nav === 'right')) return; e.preventDefault(); grab(nav); }
      else if (!e.repeat && (e.code === 'Escape' || e.code === 'Backspace')) { e.preventDefault(); grab('back'); } else if (!e.repeat && e.code === 'KeyM') grab('map');
      return;
    }
    if (field || e.code === 'Tab') return;
    if (/^(Arrow|Space|Backspace|Enter)/.test(e.code)) { e.preventDefault(); if (el !== document.body) el.blur?.(); }
    if (e.repeat) return; down.add(e.code);
    const a = e.code === 'Space' ? (mode === 'walk' ? 'jump' : null) : e.code === 'Enter' && mode !== 'drive' ? 'ok' : KEYS[e.code]; if (!a) return;
    setHeld(a, true); press(a); if (e.code === 'KeyQ') me.radioDir = -1;
  });
  addEventListener('keyup', (e) => { if (!down.delete(e.code)) return; const a = e.code === 'Space' ? 'jump' : KEYS[e.code]; if (a) setHeld(a, false); if (e.code === 'Enter') hold.set('ok', 0); });
  addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); if (playing()) queue.add('pause'); } });

  // mouse look: hold a button and drag; on foot a click locks the pointer, Esc frees it and pauses
  const onUi = (t: EventTarget | null) => t instanceof Element && !!t.closest('button, input, .ns-menus, .ns-map');
  addEventListener('pointerdown', (e) => {
    ring(false);
    if (e.pointerType !== 'mouse') { setDevice('touch'); return; }
    if (onUi(e.target) || !playing()) return; setDevice('keys'); drag = true;
    if (mode === 'walk' && !locked) try { (root.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => undefined); } catch { /* not allowed here: dragging still works */ }
  });
  addEventListener('pointerup', () => (drag = false));
  addEventListener('mousemove', (e) => { if ((drag || locked) && me.device !== 'touch') { mx += e.movementX * 0.0024; my -= e.movementY * 0.0021; } });
  document.addEventListener('pointerlockchange', () => { const was = locked; locked = document.pointerLockElement === root; if (was && !locked && !unlocking && playing()) press('pause'); unlocking = false; });

  // no page zoom, scroll or long-press menu
  let vp = document.querySelector<HTMLMetaElement>('meta[name=viewport]'); if (!vp) { vp = document.createElement('meta'); vp.name = 'viewport'; document.head.appendChild(vp); }
  vp.content = 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
  document.body.style.touchAction = 'none';
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => { if (!(e.target instanceof Element && e.target.closest('.ns-scroll'))) e.preventDefault(); }, { passive: false });
  root0.dataset.device = me.device;
  return me;
}

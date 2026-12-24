// The title screen tours the city: every service has a short film (films.ts). Left alone it goes from one service to the next; once the
// player picks a service, its film plays and comes round again. The bus in the picture is pulled along the line of the route, without physics.
import * as THREE from 'three';
import { clamp, damp } from '../core/shared';
import type { RouteDef } from '../core/types';
import { stopName } from '../ui/dom';
import type { Game } from './api';
import type { Driven } from './drive';
import { FILMS, type Shot } from './films';
import { START } from './happen/clock';
import { createTrack, type Track } from './track';

export interface Intro {
  /** The film of this service. picked = the player asked for it: stay with it. */
  play(route: RouteDef, picked: boolean): void;
  /** The film ends. True when there was one: the bus is then somewhere along its line. */
  stop(): boolean;
  /** The title is up, with the bus at the kerb. After a while the tour begins behind this service; null = no tour. */
  home(after: RouteDef | null): void;
  readonly route: RouteDef | null;
  /** The bus is on the rails of a film: its own update has to wait. */
  readonly rails: boolean;
  /** Where people and cars are wanted. */
  readonly focus: { x: number; z: number } | null;
  update(dt: number): void;
  /** Puts the camera. False = no film, the usual title camera. */
  aim(cam: THREE.PerspectiveCamera): boolean;
  /** For tests. */ readonly shot: number; readonly loading: boolean; readonly t: number; cut(i: number): void;
}
interface Hooks { fade(on: boolean): void; frame(): Promise<void>; /** The menu shows this service now. */ show(r: RouteDef): void; /** Somebody is about to press something: do not change it under the finger. */ busy(): boolean; still: boolean }
/** Seconds of the bus at the kerb before the tour begins: the flight down takes 11. */
const FIRST = 17;
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

export function createIntro(g: Game, H: Hooks): Intro {
  const bus = g.bus as Driven, q = new URLSearchParams(location.search), tracks = new Map<string, Track>();
  let route: RouteDef | null = null, track: Track | null = null, k = 0, shot: Shot | null = null, t = 0, s = 0, v = 0, turn = 0, loading = false, after: RouteDef | null = null, wait = 0, wet = false, black = false;
  const focus = { x: 0, z: 0 }, A = { x: 0, y: 0, z: 0, heading: 0 }, B = { x: 0, y: 0, z: 0, heading: 0 }, p = new THREE.Vector3(), l = new THREE.Vector3(), stand = new THREE.Vector3();
  const trackOf = (r: RouteDef) => { let T = tracks.get(r.id); if (!T) tracks.set(r.id, (T = createTrack(g.world, r))); return T; };
  /** A piece of the line near s without traffic lights and sharp corners: the bus in a film does not wait. */
  const quiet = (T: Track, s0: number, len: number) => { let best = s0, bad = 1e9; for (let d = 0; d <= 90; d += 6) for (const e of d ? [s0 + d, s0 - d] : [s0]) { if (e < 12 || e + len > T.length - 12) continue; const n = T.lights.filter((x) => x.s > e + 4 && x.s < e + len + 10).length * 40 + T.bend(e, e + len) * 900 + d * 0.35; if (n < bad) { bad = n; best = e; } } return best; };
  const fade = (on: boolean) => { if (black !== on) { black = on; H.fade(on); } };
  const dry = () => { if (wet) { wet = false; g.sky.setWeather('clear', true); g.env.wet = 0; } };
  /** Middle of the bus on the line at s, the heading taken from the axles. */
  const rail = (dt: number) => { track!.at(s + 3, A); track!.at(s - 3, B); bus.glide((A.x + B.x) / 2, (A.z + B.z) / 2, Math.atan2(A.x - B.x, A.z - B.z), v, dt); };
  /** Metres of free road ahead of the bus. */
  const room = () => { let gap = 60; const c = Math.cos(bus.heading), n = Math.sin(bus.heading), F = bus.spec.wheelbase / 2 + bus.spec.frontOverhang; for (const o of g.traffic.cars) { const dx = o.x - bus.x, dz = o.z - bus.z, al = dx * n + dz * c; if (al > 0 && Math.abs(dx * c - dz * n) < 1.9) gap = Math.min(gap, al - o.h.length / 2 - F); } for (const d of [2, 6, 10]) if (gap > d && g.peds.near(bus.x + n * (F + d), bus.z + c * (F + d), 1.7)) gap = d; return gap; };

  /** A place by the road from where the bus can be seen all the way: no trunk, pillar or stall in front of the lens. */
  const place = (T: Track, w: NonNullable<Shot['pass']>) => {
    const eye = { x: 0, y: 0, z: 0, heading: 0 }, on = { x: 0, y: 0, z: 0, heading: 0 }, out = { x: 0, z: 0, nx: 0, nz: 0, hit: null }; let bad = 1e9;
    for (const side of [w.side, w.side + Math.sign(w.side) * 1.2, w.side < 0 ? 5 : -11]) for (const d of [0, 3, -3, 6, -6, 10, -10, 14]) {
      if (s + w.ahead + d > T.length - 4) continue; T.at(s + w.ahead + d, eye); const x = eye.x + Math.cos(eye.heading) * side, z = eye.z - Math.sin(eye.heading) * side, y = g.world.groundY(x, z, eye.y); let n = Math.abs(d) * 0.12 + (side === w.side ? 0 : Math.sign(side) === Math.sign(w.side) ? 1 : 4); if (g.world.pushOut(x, z, y, 1.3, out)) n += 30; if (g.world.surface(x, z, eye.y) === 'water') n += 60;
      for (const f of [0.1, 0.35, 0.6, 0.85, 1.05]) { T.at(s + w.ahead * f, on); const L = Math.hypot(on.x - x, on.z - z), m = L - 2.6; for (let q = 1; q < m; q += 0.7) if (g.world.pushOut(x + ((on.x - x) * q) / L, z + ((on.z - z) * q) / L, y, 0.2, out)) { n += q < 9 ? 6 : 2.5; break; } }
      if (n < bad) { bad = n; stand.set(x, y + w.up, z); }
    }
  };

  async function cut(i: number) {
    const my = ++turn, r = route!, F = FILMS[r.id], T = track!, n = F.shots[i], s1 = n.bus ? quiet(T, n.bus[0], n.bus[1] * n.t) : 0; let x: number, z: number;
    if (n.bus) T.at(s1, A); if (n.bus && !(n.orbit && Math.hypot(n.orbit.at[0] - A.x, n.orbit.at[1] - A.z) > 240)) { x = A.x; z = A.z; } else [x, z] = n.orbit!.at;
    const far = !shot || Math.hypot(x - g.px, z - g.pz) > 160 || !g.stream.ready(x, z, 200); loading = true;
    if (far) { fade(true); await new Promise((f) => setTimeout(f, 360)); if (my !== turn) return; }
    const h = F.hour ?? START[r.id]; if (h !== undefined && !q.has('hour')) g.sky.setHour(h); if (F.weather && !q.has('weather')) { wet = true; g.sky.setWeather(F.weather, true); } else dry();
    shot = n; k = i; t = 0; focus.x = g.px = x; focus.z = g.pz = z;
    if (n.bus) { s = s1; v = H.still ? 0 : n.bus[1]; T.at(s, A); bus.place(A.x, A.z, A.heading); bus.model.setBlind(r.service, stopName(r.to)); rail(1 / 60); if (n.pass) { place(T, n.pass); g.peds.clear(stand.x, stand.z, 5); } g.traffic.clear(A.x + Math.sin(A.heading) * 22, A.z + Math.cos(A.heading) * 22, far ? 60 : 42); g.peds.clear(A.x, A.z, far ? 30 : 5); }
    if (far) {
      const S = g.stream, t0 = performance.now(); S.eager = true; S.live = false; while (my === turn && !S.ready(x, z, 240) && performance.now() - t0 < 15000) await H.frame();
      for (let j = 0; j < 3 && my === turn; j++) await H.frame(); if (my !== turn) return; S.eager = false; S.live = true; g.sky.refreshFarShadows();
    }
    loading = false; t = 0; fade(false);
  }
  const behind = (r: RouteDef) => { const R = g.world.routes; return R[(R.indexOf(r) + 1) % R.length]; };
  const go = (r: RouteDef) => { route = r; track = trackOf(r); void cut(0); };
  const self: Intro = {
    get route() { return route; }, get rails() { return !!shot?.bus; }, get focus() { return shot ? focus : null; }, get shot() { return k; }, get loading() { return loading; }, get t() { return t; }, cut(i) { void cut(i); },
    play(r, picked) { if (picked) after = null; if (r !== route && FILMS[r.id]) go(r); },
    stop() { turn++; const was = !!route; route = null; shot = null; after = null; if (loading) { loading = false; g.stream.eager = false; g.stream.live = true; } fade(false); if (wet) setTimeout(() => { if (!route) dry(); }, 330); return was; }, // the sky clears behind the black screen
    home(a) { self.stop(); after = H.still ? null : a; wait = FIRST; },
    update(dt) {
      if (!route) { if (after && (wait -= dt) <= 0 && !H.busy()) { const r = behind(after); go(r); H.show(r); } return; }
      if (!shot) return; if (!loading) t += dt;
      if (shot.bus) { const gap = room(), want = loading || H.still || s > track!.length - 30 ? 0 : Math.min(shot.bus[1], Math.max(0, (gap - 3) * 0.8)); v = damp(v, want, want < v ? 3 : 1.2, dt); s += v * dt; rail(dt); if (!shot.orbit) { focus.x = bus.x; focus.z = bus.z; } }
      if (loading || H.still || t < shot.t) return;
      if (k + 1 < FILMS[route.id].shots.length) void cut(k + 1); else if (after && !H.busy()) { const r = behind(route); go(r); H.show(r); } else void cut(0);
    },
    aim(cam) {
      if (!shot) return false; const u = H.still ? 0.5 : clamp(t / shot.t, 0, 1.15), tall = cam.aspect < 0.8; let fov = mix(shot.fov[0], shot.fov[1], u) + (tall ? 16 : 0);
      if (shot.orbit) { const o = shot.orbit, R = mix(o.R[0], o.R[1], u) * (tall ? 1.15 : 1), a = mix(o.a[0], o.a[1], u), y0 = Math.max(0, g.world.groundY(o.at[0], o.at[1], 0)); p.set(o.at[0] + Math.sin(a) * R, 0, o.at[1] + Math.cos(a) * R); p.y = Math.max(y0 + mix(o.h[0], o.h[1], u), g.world.groundY(p.x, p.z, 0) + 1.3); l.set(o.at[0], y0 + o.y, o.at[1]); }
      else if (shot.ride) { const r = shot.ride, m = Math.min(1, u), e = m * m * (3 - 2 * m); bus.toWorld(mix(r.from[0], r.to[0], e), mix(r.from[1], r.to[1], e), mix(r.from[2], r.to[2], e), p); bus.toWorld(r.look[0], r.look[1], r.look[2], l); }
      else if (shot.pass) { p.copy(stand); bus.toWorld(0, 1.9, 2.5, l); if (tall) fov += 4; }
      cam.position.copy(p); cam.lookAt(l); if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } return true;
    },
  };
  return self;
}

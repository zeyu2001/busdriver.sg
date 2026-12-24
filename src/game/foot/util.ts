// Small helpers for everything that happens on foot: free ground, pavement lines, talking, bubbles.
import * as THREE from 'three';
import type { PedKind, PersonHandle, SolidKind, SpeakerKind } from '../../core/types';
import { clamp, wrap } from '../../core/shared';
import type { Game } from '../api';
import { LINES, type Situation } from '../lines';

/** Something the captain can do right here. foot.ts shows the nearest one. */
export interface Use { x: number; y: number; z: number; /** how close to come, metres */ r: number; text: string; act(): void; /** metres of advantage over others */ first?: number }
export interface P2 { x: number; z: number }
export interface Hit { x: number; z: number; nx: number; nz: number; hit: SolidKind | null }
export const newHit = (): Hit => ({ x: 0, z: 0, nx: 0, nz: 0, hit: null });
export const RADIUS = 0.32, STEP = 0.45, HEAD = 1.95; // of a person: half width, highest step, room needed
export const VOICE: Record<PedKind, SpeakerKind> = { uncle: 'uncle', auntie: 'auntie', pakcik: 'pakcik', makcik: 'makcik', anneh: 'anneh', akka: 'akka', student_m: 'student_m', student_f: 'student_f', nsf: 'nsf', office_m: 'office_m', office_f: 'office_f', tourist: 'tourist', rider: 'rider', worker: 'anneh', kid: 'ahboy', police: 'police', captain: 'uncle' };
export const NAME: Record<PedKind, string> = { uncle: 'uncle', auntie: 'auntie', pakcik: 'pakcik', makcik: 'makcik', anneh: 'anneh', akka: 'akka', student_m: 'student', student_f: 'student', nsf: 'NSF boy', office_m: 'office guy', office_f: 'office lady', tourist: 'tourist', rider: 'rider', worker: 'worker', kid: 'ah boy', police: 'officer', captain: 'captain' };

const out = newHit();
/** Top of whatever a person at height y would stand on at x, z. */
export const floor = (g: Game, x: number, z: number, y: number) => g.world.groundY(x, z, y + HEAD - 1.4);
/** Keep a circle out of walls, trees and furniture. On a flyover the trees and pillars below do not count. */
export function push(g: Game, x: number, z: number, y: number, r: number, o: Hit): boolean {
  if (!g.world.pushOut(x, z, y, r, o)) return false;
  if (y > 2 && o.hit !== 'building') { o.x = x; o.z = z; o.hit = null; return false; }
  return true;
}
/** Can somebody stand here, at about height y, with r metres of room? */
export function free(g: Game, x: number, z: number, y: number, r = RADIUS, road = true): boolean {
  const f = floor(g, x, z, y); if (Math.abs(f - y) > 0.5 || f < -0.5) return false;
  if (!road && g.world.surface(x, z, y) === 'road') return false;
  return !push(g, x, z, f, r, out);
}
/** Nearest free ground around a point, looked for in growing circles. */
export function freeNear(g: Game, x: number, z: number, y: number, r: number, max: number, road: boolean, ok?: (x: number, z: number) => boolean): P2 | null {
  for (let d = 0; d <= max; d += 0.7) { const n = d ? Math.max(6, Math.round(d * 5)) : 1; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + d, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (free(g, px, pz, y, r, road) && (!ok || ok(px, pz))) return { x: px, z: pz }; } }
  return null;
}

// ---------------------------------------------------------------- pavement lines
const CELL = 40; let cells: Map<number, number[]> | null = null; const cums = new Map<number, Float32Array>();
const key = (x: number, z: number) => (Math.floor(x / CELL) + 400) * 1000 + Math.floor(z / CELL) + 400;
/** Nearest pavement line within about 40 m: ring index, distance along it, how far away. */
export function onRing(g: Game, x: number, z: number): { ring: number; s: number; d: number } | null {
  const R = g.world.rings;
  if (!cells) { cells = new Map(); R.forEach((r, i) => { const p = r.pts; for (let k = 0; k + 3 < p.length; k += 2) { const n = Math.ceil(Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]) / 25) || 1; for (let q = 0; q <= n; q++) { const c = key(p[k] + ((p[k + 2] - p[k]) * q) / n, p[k + 1] + ((p[k + 3] - p[k + 1]) * q) / n), l = cells!.get(c); if (!l) cells!.set(c, [i, k]); else if (l[l.length - 2] !== i || l[l.length - 1] !== k) l.push(i, k); } } }); }
  let d = 45, ring = -1, s = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = cells.get(key(x + a * CELL, z + b * CELL)); if (!l) continue;
    for (let q = 0; q < l.length; q += 2) { const p = R[l[q]].pts, k = l[q + 1], dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], L2 = dx * dx + dz * dz || 1e-6, t = clamp(((x - p[k]) * dx + (z - p[k + 1]) * dz) / L2, 0, 1), e = Math.hypot(p[k] + dx * t - x, p[k + 1] + dz * t - z); if (e < d) { d = e; ring = l[q]; s = cum(g, ring)[k / 2] + Math.sqrt(L2) * t; } } }
  return ring < 0 ? null : { ring, s, d };
}
function cum(g: Game, i: number): Float32Array { let c = cums.get(i); if (!c) { const p = g.world.rings[i].pts; c = new Float32Array(p.length / 2); for (let k = 1; k < c.length; k++) c[k] = c[k - 1] + Math.hypot(p[k * 2] - p[k * 2 - 2], p[k * 2 + 1] - p[k * 2 - 1]); cums.set(i, c); } return c; }
/** Point at distance s along a ring; goes round when the ring is closed. */
export function ringAt(g: Game, i: number, s: number, o: P2): P2 {
  const r = g.world.rings[i], c = cum(g, i), L = c[c.length - 1]; s = r.closed ? ((s % L) + L) % L : clamp(s, 0, L); let a = 0, b = c.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (c[m] <= s) a = m; else b = m; }
  const t = (s - c[a]) / (c[a + 1] - c[a] || 1); o.x = r.pts[a * 2] + (r.pts[a * 2 + 2] - r.pts[a * 2]) * t; o.z = r.pts[a * 2 + 1] + (r.pts[a * 2 + 3] - r.pts[a * 2 + 1]) * t; return o;
}
/** Walk a stretch of pavement in the head: nothing in the way, no wall crossed, no flyover, no water. */
export function walkable(g: Game, ring: number, s0: number, s1: number): boolean {
  const n = Math.ceil(Math.abs(s1 - s0) / 0.8), q = { x: 0, z: 0 }; let px = NaN, pz = 0;
  for (let k = 0; k <= n; k++) { ringAt(g, ring, s0 + ((s1 - s0) * k) / n, q); if (push(g, q.x, q.z, 0.15, RADIUS, out)) { if (Math.hypot(out.x - q.x, out.z - q.z) > 1.1) return false; q.x = out.x; q.z = out.z; } const f = floor(g, q.x, q.z, 0.15); if (f < -0.5 || f > 0.6) return false; if (px === px && (Math.hypot(q.x - px, q.z - pz) > 1.9 || !g.world.clear(px, pz, q.x, q.z))) return false; px = q.x; pz = q.z; }
  return true;
}
/** A place to stand beside the pavement line, a little away from the road, so that others can pass. */
export function aside(g: Game, ring: number, s: number, r: number, off = 1.1): (P2 & { h: number }) | null {
  const p = ringAt(g, ring, s, { x: 0, z: 0 }), e = g.world.nearestEdge(p.x, p.z, 30); if (!e) return null; const dx = e.x - p.x, dz = e.z - p.z, L = Math.hypot(dx, dz) || 1, h = Math.atan2(dx, dz);
  for (const k of [off, off * 0.5, 0, off * 1.8]) { const x = p.x - (dx / L) * k, z = p.z - (dz / L) * k; if (free(g, x, z, 0.15, r, false) && g.world.clear(p.x, p.z, x, z)) return { x, z, h }; }
  return null;
}

// ---------------------------------------------------------------- talking
/** One written line in the street, shown as a subtitle. */
export const speak = (g: Game, who: SpeakerKind, line: string, at?: { x: number; y: number; z: number }) => g.events.emit('say', { who, line, ...(at ? { x: at.x, y: at.y + 1.5, z: at.z } : {}), from: 'world' });
const lately: string[] = [];
/** A recorded line. Before the sound is up (or with sound off) it still shows as a subtitle. */
export function recorded(g: Game, sit: Situation, who: SpeakerKind, at: { x: number; y: number; z: number }, match?: RegExp) {
  const all = LINES[sit].filter((q) => q.who.includes(who) && (!match || match.test(q.text))), l = all.filter((q) => !lately.includes(q.text)), line = (l.length ? l : all)[Math.floor(Math.random() * (l.length || all.length))]; if (!line) return false; lately.push(line.text); if (lately.length > 8) lately.shift();
  const pos = { x: at.x, y: at.y + 1.5, z: at.z }; if (g.voices) g.voices.say(line, who, pos); else speak(g, who, line.text, at); return true;
}
const v = new THREE.Vector3();
/** Speech bubble over somebody's head; call every step while it should show. */
export function bubble(g: Game, id: string, p: PersonHandle, text: string, max = 18) {
  const d = Math.hypot(p.x - g.camera.position.x, p.z - g.camera.position.z); if (d > max) return; v.set(p.x, p.y + p.height * p.scale + 0.1, p.z).project(g.camera); if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.1) return;
  g.hud.bubble(id, text, (v.x * 0.5 + 0.5) * innerWidth, (0.5 - v.y * 0.5) * innerHeight, clamp(6.5 / d, 0.62, 1.1));
}
export const face = (p: PersonHandle, x: number, z: number, dt: number) => { p.heading = wrap(p.heading + clamp(wrap(Math.atan2(x - p.x, z - p.z) - p.heading), -1, 1) * (1 - Math.exp(-7 * dt))); };

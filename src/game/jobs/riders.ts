// The people of a job on their way: they wait at a stop, climb in one by one, sit, and get down again at the other end. In the street the Cast looks after them (they jump away from a bus that comes too close); from the door on they walk inside the bus's own frame.
import * as THREE from 'three';
import type { BusStop, PedAnim, PedKind } from '../../core/types';
import type { Game } from '../api';
import type { Cast, Soul } from '../happen/kit';
import { arrived, newFolk, walk, type Folk } from '../pax/folk';
import { createInside } from '../pax/inside';
import { hasShelter, places, world } from '../pax/stop';

interface Rider extends Folk { soul: Soul | null; /** Something worn on the head. */ hat: THREE.Object3D | null; /** Joined the walk to the door. */ go: boolean }
const v3 = new THREE.Vector3(), pt = { x: 0, z: 0 }, spot = { x: 0, y: 0, z: 0, hd: 0 };

export class Riders {
  readonly all: Rider[] = []; private inside; private B = new THREE.Matrix4(); private doorT = 0; private last: Rider | null = null; private leaving: Rider[] = []; private edgeF = 0; private edgeR = 0; private wasOpen = false; private askT = 0; private offs: { x: number; z: number }[] = [];
  constructor(private g: Game, private cast: Cast, kinds: PedKind[]) { this.inside = createInside(g.bus.model); for (const k of kinds) this.all.push({ ...newFolk(k, Math.floor(g.random() * 9999)), soul: null, hat: null, go: false }); }
  get aboard() { let n = 0; for (const p of this.all) if (p.aboard) n++; return n; }
  /** How many are here at all: a full street has no room for more. */
  get here() { let n = 0; for (const p of this.all) if (p.h) n++; return n; }
  /** The first of a kind, to speak for the others. */
  one(k: PedKind) { return this.all.find((p) => p.kind === k)?.h ?? this.all.find((p) => p.h)?.h ?? null; }

  /** Bring everybody who has no place yet to the stop. Call it from far away, again and again: when the street is full some come later. */
  wait(s: BusStop, anim: PedAnim) {
    if (this.here === this.all.length || this.g.time < this.askT) return; this.askT = this.g.time + 0.7; const W = this.g.world, shelter = hasShelter(W, s), l = places(W, s, shelter, this.all.length + 3, s.id * 31, this.g.env.rain > 0.15).filter((q) => !q.sit);
    this.all.forEach((p, i) => { if (p.h) return; const q = l[i]; world(s, q?.u ?? 5 + (i % 4) * 0.9, q?.l ?? 3.6 + (i >> 2) * 0.8, pt); const m = this.cast.person(p.kind, pt.x, pt.z, (q?.hd ?? s.heading - 1.57), i % 3 === 0 ? anim : p.r < 0.5 ? 'idle' : 'phone', p.seed); if (!m) return; m.solid = false; p.h = m.h; p.soul = m; p.st = 'spot'; });
  }
  /** Is the front door close enough for them to walk to it? */
  close() { const b = this.g.bus; for (const p of this.all) if (p.soul && p.st === 'spot') { b.toLocal(p.soul.h.x, p.soul.h.z, pt); if (Math.abs(pt.z - this.inside.fz) > 16 || pt.x < 0 || pt.x > 11) return false; } return true; }

  /** The doors are open beside them: in they go. True once the last one is in the aisle. */
  board(open: boolean): boolean {
    let all = true; const b = this.g.bus;
    if (open !== this.wasOpen) { this.wasOpen = open; if (open) { this.frame(); this.edgeF = this.edge(this.inside.fz); this.last = null; } else for (const p of this.all) if (p.st === 'line') this.street(p, 'idle'); }
    if (open) { const D = b.toWorld(Math.max(this.edgeF, 1.7) + 0.5, 0, this.inside.fz, v3), dx = D.x, dz = D.z; let k = 0; const l = this.all.filter((p) => p.h && (p.st === 'spot' || p.st === 'line')).sort((a, c) => this.off(a, dx, dz) - this.off(c, dx, dz)); // the nearest one first, the others close up behind
      for (const p of l) { if (p.st === 'spot') { this.unsoul(p); p.st = 'line'; } p.turn = Math.atan2(dx - p.x, dz - p.z); const d = Math.hypot(dx - p.x, dz - p.z); if (d > 0.25 + k * 0.62) { if (p.path[0] !== dx || arrived(p)) { p.path = [dx, p.y, dz]; p.at = 0; } } else p.path.length = p.at = 0;
        if (k === 0 && d < 0.4 && this.doorT <= 0) { this.doorT = 0.55; this.enter(p); } k++; } }
    for (const p of this.all) if (p.h && (!p.aboard || p.st === 'door' || p.st === 'tap')) all = false; return all;
  }
  private off(p: Rider, x: number, z: number) { return p.soul ? Math.hypot(p.soul.h.x - x, p.soul.h.z - z) : Math.hypot(p.x - x, p.z - z); }

  /** Everybody down, through the rear door, and to a free place on the pavement of this stop (or beside the bus). True when the last one is out. */
  leave(open: boolean, s: BusStop | null, rest: PedAnim): boolean {
    const b = this.g.bus; if (open && !this.offs.length) { this.frame(); this.edgeR = this.edge(this.inside.rz); this.offs = s ? places(this.g.world, s, hasShelter(this.g.world, s), this.all.length + 4, s.id * 17, false).filter((q) => !q.sit).map((q) => { const o = { x: 0, z: 0 }; world(s, q.u, q.l, o); return o; }) : []; if (!this.offs.length) for (let i = 0; i < this.all.length; i++) { b.toWorld(Math.max(this.edgeR, 1.7) + 1.2 + (i % 2) * 0.8, 0, this.inside.rz - 3 + (i >> 1) * 1.3, v3); this.offs.push({ x: v3.x, z: v3.z }); } }
    if (!open) { this.offs.length = 0; return !this.aboard; } this.rest = rest;
    for (const p of this.all) if (p.aboard && (p.st === 'ride' || p.st === 'in') && !this.leaving.includes(p)) { p.st = 'exit'; p.side = p.z > this.inside.rz ? 1 : -1; p.gx = 1e9; p.pace = 1.35; this.leaving.push(p); } if (this.leaving.length > 1 && this.leaving[0].st === 'exit' && Math.abs(this.leaving[0].x - 0.84) > 0.3) this.leaving.sort((p, q) => Math.abs(p.z - this.inside.rz) - Math.abs(q.z - this.inside.rz));
    const p = this.leaving[0], I = this.inside; if (p && b.doorR > 0.55 && this.doorT <= 0 && Math.abs(p.x - 0.84) < 0.2 && Math.abs(p.z - I.rz) < 0.25) { this.leaving.shift(); this.doorT = 0.6; p.st = 'out'; p.path.length = p.at = 0; this.stepWay(this.edgeR, I.rz, 1, p.path); p.path.push(Math.max(this.edgeR, 1.8) + 0.45, this.boardY(2.4, this.edgeR ? b.y + 0.15 : b.y, I.rz), I.rz); }
    return !this.aboard;
  }
  private rest: PedAnim = 'idle';

  step(dt: number) {
    if (this.g.bus.model !== this.inside.model) return; this.doorT -= dt; let framed = false;
    for (const p of this.all) {
      const h = p.h; if (!h) continue; if (p.hat) this.wear(p);
      if (p.soul) continue; if (p.aboard && !framed) { framed = true; this.frame(); } const I = this.inside;
      if (p.st === 'line') { const y = p.y; walk(p, dt, 1.55); p.y = this.g.world.groundY(p.x, p.z, y + 0.3); if (p.y < -0.5) p.y = y; }
      else if (p.st === 'door') { const a = this.ahead(p); walk(p, dt, a ? 0 : p.pace); if (arrived(p)) { p.st = 'tap'; p.t = 0.18; p.turn = I.tap.hd; } }
      else if (p.st === 'tap') { walk(p, dt, 0); if ((p.t -= dt) <= 0) { this.g.bus.cab.tap?.(); this.g.events.emit('pax:tap', { kind: p.card, ok: true }); this.sit(p); } }
      else if (p.st === 'in') { walk(p, dt, 1.25); if (arrived(p)) { const s = I.seats[p.seat]; p.st = 'ride'; p.x = s.x; p.y = s.y; p.z = s.z; p.turn = p.hd = s.hd; p.v = 0; } }
      else if (p.st === 'exit') this.toDoor(p, dt);
      else if (p.st === 'out') { walk(p, dt, 1.35); if (arrived(p)) { v3.set(p.x, p.y, p.z).applyMatrix4(this.B); p.x = v3.x; p.z = v3.z; p.y = v3.y; p.hd += this.g.bus.heading; p.aboard = false; const o = this.offs[this.all.indexOf(p) % Math.max(1, this.offs.length)]; this.street(p, this.rest); if (o) this.cast.go(p.soul, o.x, o.z, 1.3, this.rest, Math.atan2(this.g.bus.x - o.x, this.g.bus.z - o.z)); } }
      this.show(p);
    }
  }
  /** Off the bus at once, without a scene: teleport, title page, somebody who never opened the doors. */
  clear() { for (const p of this.all) { p.hat?.removeFromParent(); if (p.h && !p.soul) this.g.crowd.free(p.h); p.h = null; } this.all.length = 0; this.leaving.length = 0; }

  // ---- inside
  private enter(p: Rider) { const b = this.g.bus, I = this.inside; b.toLocal(p.x, p.z, pt); p.y = this.boardY(pt.x, p.y, pt.z); p.x = pt.x; p.z = pt.z; p.hd -= b.heading; p.aboard = true; p.st = 'door'; p.pace = 1.3; p.path = []; p.at = 0; this.stepWay(this.edgeF, I.fz, -1, p.path); p.path.push(I.tap.x, I.tap.y, I.tap.z); p.after = this.last; this.last = p; }
  private ahead(p: Rider) { const a = p.after; return !!a && a.aboard && (a.st === 'tap' || a.st === 'door' || a.st === 'in') && Math.hypot(a.x - p.x, a.z - p.z) < 0.52 && (a.x < p.x || a.st === 'in'); }
  /** Downstairs, by a window if there is one, and never where a job before this one still has somebody. */
  private sit(p: Rider) { const S = this.inside.seats; let k = -1; for (let i = 0; i < S.length && k < 0; i++) if (S[i].y < 2 && !this.inside.wheel[i] && !this.all.some((o) => o !== p && o.aboard && o.seat === i)) k = i; p.seat = Math.max(0, k); p.st = 'in'; p.path = []; p.at = 0; this.inside.way(p.x, p.y, p.z, S[p.seat], p.path); }
  private toDoor(p: Rider, dt: number) {
    const i = this.leaving.indexOf(p), I = this.inside; let q = 0; for (let j = 2; j < i; j++) if (this.leaving[j].side === p.side) q++; I.exit(i, p.side, q, spot);
    if (Math.abs(spot.x - p.gx) + Math.abs(spot.z - p.gz) > 0.05 && (p.gx > 1e8 || arrived(p))) { p.gx = spot.x; p.gz = spot.z; p.path.length = p.at = 0; if (Math.abs(p.z - I.rz) < 0.3 && i < 2) p.path.push(spot.x, spot.y, spot.z); else I.way(p.x, p.y, p.z, spot, p.path); p.seat = -1; } p.turn = spot.hd; walk(p, dt, p.pace);
  }
  private frame() { const m = this.g.bus.model.group, body = m.children[0]; body.updateMatrix(); this.B.multiplyMatrices(m.matrixWorld, body.matrix); }
  private boardY(x: number, wy: number, z: number) { const e = this.B.elements; return wy - e[1] * x - e[9] * z - e[13]; }
  /** Where the pavement begins beside a door, metres from the middle of the bus; 0 = only road. */
  private edge(z: number) { const b = this.g.bus; for (let x = 1.35; x < 4; x += 0.08) { b.toWorld(x, 0, z, v3); if (this.g.world.groundY(v3.x, v3.z, b.y + 0.3) > b.y + 0.08) return x; } return 0; }
  /** The step between street and floor, dir -1 = climbing in. */
  private stepWay(e: number, z: number, dir: 1 | -1, out: number[]) {
    const old = this.inside.model.kind === 'retro', y = this.g.bus.y, f = this.inside.floor(z), a: [number, number][] = [[old ? 0.74 : 0.98, f]]; if (old) a.push([1.02, 0.6]); if (e && e < 1.7) a.push([Math.max(1.4, e + 0.02), this.boardY(1.5, y + 0.15, z)]); else { a.push([1.18, old ? 0.5 : f], [1.42, this.boardY(1.45, y, z)]); if (e) a.push([e - 0.1, this.boardY(e, y, z)], [e + 0.1, this.boardY(e, y + 0.15, z)]); }
    if (dir < 0) a.reverse(); for (const [x, h] of a) out.push(x, h, z);
  }

  // ---- between the Cast and us
  private unsoul(p: Rider) { const s = p.soul; if (!s) return; this.cast.souls.splice(this.cast.souls.indexOf(s), 1); p.soul = null; p.x = s.h.x; p.y = s.h.y; p.z = s.h.z; p.hd = p.turn = s.h.heading; p.v = 0; p.path.length = p.at = 0; }
  private street(p: Rider, rest: PedAnim) { const h = p.h!; h.x = p.x; h.y = p.y; h.z = p.z; h.heading = p.hd; h.anim = rest; h.speed = 0; p.st = 'spot'; p.path.length = p.at = 0; p.soul = { h, gx: NaN, gz: NaN, v: 1.3, rest, face: p.hd, fled: -1, sx: 1, down: false, solid: false }; this.cast.souls.push(p.soul); }
  private show(p: Rider) {
    const h = p.h!; if (p.soul) return; const moving = p.v > 0.12; if (!p.aboard) { h.x = p.x; h.y = p.y; h.z = p.z; h.heading = p.hd; h.speed = p.v; h.anim = moving ? 'walk' : 'queue'; return; }
    v3.set(p.x, p.y, p.z).applyMatrix4(this.B); h.x = v3.x; h.y = v3.y; h.z = v3.z; h.heading = this.g.bus.heading + p.hd; h.umbrella = false; h.speed = moving ? p.v : 0; h.anim = p.st === 'ride' ? 'sit' : p.st === 'tap' || (p.st === 'door' && p.x < 1.25) ? 'tap' : moving ? 'walk' : 'idle';
  }
  private wear(p: Rider) { const h = p.h!, m = p.hat!; m.visible = h.visible; m.position.set(h.x, h.y + h.height * h.scale - (h.anim === 'sit' ? 0.62 : 0.24), h.z); m.rotation.set(h.anim === 'dance' ? Math.sin(this.g.time * 6) * 0.25 : 0, h.heading, h.anim === 'dance' ? Math.sin(this.g.time * 4.3) * 0.2 : 0); }
}
export type { Rider };

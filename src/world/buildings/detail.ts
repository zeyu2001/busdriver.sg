// Things that stick out, hang, stand about: signs, awnings, shutters, washing, air-cons, plants, void-deck furniture, parapets.
// Only for buildings near the player. Uses the same survey and the same dice as the shells, so it always fits them.
import type { BuildingDef, Tier } from '../../core/types';
import { type Region, SIGNS, awning, fascia, letter, plainBack, prop, type Prop, square, tall } from './atlas';
import { Buf, type P2, hash, pick, sphere } from './geom';
import type { GeoArrays } from './index';
import { ARCADE, type Plan, type Unit, corridor, deckPlan, groundStyle, plan, plant, signFor, signOf, units } from './shell';
import { type Edge, type Site, survey } from './site';
import { PAINT, STYLES } from './styles';

type V3 = [number, number, number];
const WHITE = prop('white');
/** Collects boxes and sheets in a wall's own frame: u along the wall, y up, d out of it. */
class Kit3 {
  pos = new Buf(new Float32Array(96000)); nor = new Buf(new Int8Array(128000)); uv = new Buf(new Float32Array(64000)); col = new Buf(new Uint8Array(128000)); ext = new Buf(new Uint8Array(128000)); idx = new Buf(new Uint32Array(64000));
  /** how much lamp light from under the building falls on things at depth d (0 = wall face, minus = inside); below zero: everywhere alike */
  lamp = 0;
  n = 0; private o: V3 = [0, 0, 0]; private t: P2 = [1, 0]; private f: P2 = [0, 1]; private c: [number, number, number, number] = [255, 255, 255, 0]; private e = [0, 25, 0];
  at(x: number, y: number, z: number, t: P2, f: P2): this { this.o = [x, y, z]; this.t = t; this.f = f; return this; }
  /** paint, night glow 0..1, shine 0..1, sway 0..1 */
  ink(c: number, glow = 0, shine = 0.1, sway = 0): this { this.c = [c >> 16, (c >> 8) & 255, c & 255, glow * 255]; this.e = [0, shine * 255, sway * 255]; return this; }
  /** four corners, counter-clockwise from the side that faces out; sheets show on both sides */
  quad(a: V3, b: V3, c: V3, d: V3, r: Region = WHITE, sway = this.e[2]): this {
    const { pos, nor, uv, col, ext, idx, o, t, f } = this; pos.need(12); nor.need(16); uv.need(8); col.need(16); ext.need(16); idx.need(6);
    const ux = b[0] - a[0], uy = b[1] - a[1], ud = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vd = d[2] - a[2]; let nu = uy * vd - ud * vy, ny = ud * vx - ux * vd, nd = ux * vy - uy * vx; const l = Math.hypot(nu, ny, nd) || 1; nu /= l; ny /= l; nd /= l;
    const page = r.l + (r !== WHITE && plainBack(r) ? 8 : 0), nx = t[0] * nu + f[0] * nd, nz = t[1] * nu + f[1] * nd, i0 = r === WHITE ? 0.4 : 0.004, u0 = (r.x + r.w * i0) / 1024, u1 = (r.x + r.w * (1 - i0)) / 1024, v0 = 1 - (r.y + r.h * (1 - i0)) / 1024, v1 = 1 - (r.y + r.h * i0) / 1024;
    [a, b, c, d].forEach((p, i) => {
      pos.a[pos.n++] = o[0] + t[0] * p[0] + f[0] * p[2]; pos.a[pos.n++] = o[1] + p[1]; pos.a[pos.n++] = o[2] + t[1] * p[0] + f[1] * p[2];
      nor.a[nor.n] = nx * 127; nor.a[nor.n + 1] = ny * 127; nor.a[nor.n + 2] = nz * 127; nor.a[nor.n + 3] = 0; nor.n += 4; uv.a[uv.n++] = i === 1 || i === 2 ? u1 : u0; uv.a[uv.n++] = i > 1 ? v1 : v0;
      col.a.set(this.c, col.n); col.n += 4; ext.a[ext.n] = page; ext.a[ext.n + 1] = this.e[1]; ext.a[ext.n + 2] = i > 1 ? 0 : sway; ext.a[ext.n + 3] = 255 * (this.lamp < 0 ? -this.lamp : this.lamp * Math.min(1, Math.max(0, 0.75 - p[2] * 0.9))); ext.n += 4;
    });
    const k = this.n; idx.a[idx.n++] = k; idx.a[idx.n++] = k + 1; idx.a[idx.n++] = k + 2; idx.a[idx.n++] = k; idx.a[idx.n++] = k + 2; idx.a[idx.n++] = k + 3; this.n += 4; return this;
  }
  /** Box. faces: F front, K back, L, R, T top, B bottom. The picture goes on the faces named in `on`. */
  box(u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, faces = 'FLRT', r: Region = WHITE, on = 'F'): this {
    for (const s of faces) { const q = on.includes(s) ? r : WHITE; switch (s) {
      case 'F': this.quad([u0, y0, d1], [u1, y0, d1], [u1, y1, d1], [u0, y1, d1], q); break; case 'K': this.quad([u1, y0, d0], [u0, y0, d0], [u0, y1, d0], [u1, y1, d0], q); break;
      case 'L': this.quad([u0, y0, d0], [u0, y0, d1], [u0, y1, d1], [u0, y1, d0], q); break; case 'R': this.quad([u1, y0, d1], [u1, y0, d0], [u1, y1, d0], [u1, y1, d1], q); break;
      case 'T': this.quad([u0, y1, d1], [u1, y1, d1], [u1, y1, d0], [u0, y1, d0], q); break; default: this.quad([u0, y0, d0], [u1, y0, d0], [u1, y0, d1], [u0, y0, d1], q); } }
    return this;
  }
  /** upright drum */
  drum(u: number, d: number, y0: number, y1: number, r0: number, r1: number, n: number, lid = true): this {
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, p = (q: number, r: number, y: number): V3 => [u + Math.sin(q) * r, y, d + Math.cos(q) * r]; this.quad(p(a, r0, y0), p(b, r0, y0), p(b, r1, y1), p(a, r1, y1)); if (lid && i % 2 === 0) this.quad([u, y1, d], p(a, r1, y1), p(b, r1, y1), p(((i + 2) / n) * 6.2832, r1, y1)); }
    return this;
  }
  /** pot with a crossed leaf picture */
  pot(u: number, d: number, y: number, h: number, kind: Prop, pot = 0xa9583a): this { const w = h * 0.42; this.ink(pot).box(u - 0.13, u + 0.13, y, y + 0.24, d - 0.13, d + 0.13, 'FLRT'); this.ink(0xffffff, 0, 0.1, 0.5).quad([u - w, y + 0.16, d], [u + w, y + 0.16, d], [u + w, y + 0.16 + h, d], [u - w, y + 0.16 + h, d], prop(kind)).quad([u, y + 0.16, d + w], [u, y + 0.16, d - w], [u, y + 0.16 + h, d - w], [u, y + 0.16 + h, d + w], prop(kind)); return this; }
  out(): GeoArrays { const position = this.pos.done(); return { position, normal: this.nor.done(), index: this.idx.done(), uv: this.uv.done(), aC: this.col.done(), aX: this.ext.done(), sphere: sphere(position) }; }
}
/** The same dice the wall shader throws per window, so opened shutters meet opened windows. */
function windowDice(x: number, row: number, seed: number): [number, number] {
  const m = (a: number, b: number) => Math.imul(a, b), f = (v: number) => (m(v, 1664525) + 1013904223) | 0; let a = f(x + 4096), b = f(row + 4096), c = f(Math.floor(seed * 255));
  a = (a + m(b, c)) | 0; b = (b + m(c, a)) | 0; c = (c + m(a, b)) | 0; a ^= a >>> 16; b ^= b >>> 16; c ^= c >>> 16; a = (a + m(b, c)) | 0; b = (b + m(c, a)) | 0; return [(a >>> 0) / 4294967295, (b >>> 0) / 4294967295];
}
const CLOTH = [0xf2f0ea, 0xd8564a, 0x4a78b8, 0xe8c04a, 0x6fae8c, 0xd98fa8, 0x3d4a5c, 0xf0dcc0, 0x8f6fae, 0xe07c3c], RED = 0xc4291f, STEEL = 0xb9bcba, CREAM = 0xf3ecdc;
const WEAR: Prop[] = ['shirt', 'tee', 'towel', 'sarong', 'pants', 'dress', 'shirt', 'sheet'];

/** condenser on brackets with its trunking; `wall` = paint behind it, stained by years of dripping */
function aircon(k: Kit3, u: number, y: number, d = 0, pipe = 1.2, wall = -1): void { if (wall >= 0) k.ink(((wall >> 16) * 0.82) << 16 | (((wall >> 8) & 255) * 0.8) << 8 | (wall & 255) * 0.76).quad([u - 0.42, y - 1.25, d + 0.015], [u + 0.42, y - 1.25, d + 0.015], [u + 0.42, y, d + 0.015], [u - 0.42, y, d + 0.015], prop('stain')); k.ink(0xf0eee6).box(u - 0.41, u + 0.41, y, y + 0.58, d + 0.08, d + 0.4, 'FLRTB', prop('aircon')); k.ink(0x8d8f8c).box(u - 0.36, u - 0.32, y - 0.05, y, d, d + 0.42, 'FB').box(u + 0.32, u + 0.36, y - 0.05, y, d, d + 0.42, 'FB'); if (pipe > 0) k.ink(0xe9e6dc).box(u + 0.46, u + 0.55, y + 0.1, y + 0.1 + pipe, d, d + 0.07, 'FLR'); }
/** bamboo poles out of a window with the week's washing */
function poles(k: Kit3, u: number, y: number, d: number, n: number, r: number): void {
  for (let i = 0; i < n; i++) { const x = u + (i - (n - 1) / 2) * 0.42, L = 2.1 + hash(r * 1e6, i) * 0.7, y1 = y + 0.28; k.ink(0xc9a55c).quad([x - 0.025, y, d], [x + 0.025, y, d], [x + 0.025, y1, d + L], [x - 0.025, y1, d + L]).quad([x, y - 0.025, d], [x, y1 - 0.025, d + L], [x, y1 + 0.025, d + L], [x, y + 0.025, d]);
    let e = 0.25; for (let j = 0; j < 5 && e < L - 0.4; j++) { const q = hash(r * 1e6, i, j), w = pick(WEAR, hash(r * 1e6, j, i + 9)), wide = w === 'sheet' ? 1 : 0.5 + q * 0.16, h = w === 'sheet' ? 1.1 : w === 'pants' || w === 'dress' ? 0.85 : 0.68, f = Math.min(e + wide, L - 0.05), ya = y + (0.28 * e) / L, yb = y + (0.28 * f) / L; k.ink(pick(CLOTH, hash(r * 1e6, j, i)), 0, 0.05, 1).quad([x, ya - h, d + e], [x, yb - h, d + f], [x, yb, d + f], [x, ya, d + e], prop(w)); e = f + 0.06 + q * 0.12; } }
}
function bicycle(k: Kit3, u: number, d: number, y: number, c: number): void {
  k.ink(0xffffff); for (const x of [-0.5, 0.52]) k.quad([u + x - 0.33, y, d], [u + x + 0.33, y, d], [u + x + 0.33, y + 0.66, d], [u + x - 0.33, y + 0.66, d], prop('wheel'));
  const b = (x0: number, y0: number, x1: number, y1: number) => { const l = Math.hypot(x1 - x0, y1 - y0), a = ((y1 - y0) / l) * 0.02, e = ((x1 - x0) / l) * 0.02; k.quad([u + x0 + a, y + y0 - e, d], [u + x1 + a, y + y1 - e, d], [u + x1 - a, y + y1 + e, d], [u + x0 - a, y + y0 + e, d]); };
  k.ink(c, 0, 0.5); b(-0.5, 0.33, -0.18, 0.78); b(-0.18, 0.78, 0.38, 0.8); b(0.02, 0.3, 0.38, 0.8); b(0.02, 0.3, -0.18, 0.78); b(-0.5, 0.33, 0.02, 0.3); b(0.52, 0.33, 0.36, 0.95); k.ink(0x202224).box(u - 0.32, u - 0.08, y + 0.82, y + 0.88, d - 0.07, d + 0.07, 'FLRT').box(u + 0.32, u + 0.38, y + 0.95, y + 0.99, d - 0.26, d + 0.26, 'FLRT'); k.ink(0xffffff).box(u + 0.44, u + 0.72, y + 0.72, y + 0.94, d - 0.14, d + 0.14, 'FKLR', prop('mesh'), 'FKLR');
}
function stool(k: Kit3, u: number, d: number, y: number, c: number, fine: boolean): void { k.ink(c, 0, 0.35); if (fine) k.drum(u, d, y, y + 0.44, 0.19, 0.14, 6); else k.box(u - 0.15, u + 0.15, y, y + 0.44, d - 0.15, d + 0.15); }
function table(k: Kit3, u: number, d: number, y: number, fine: boolean): void { k.ink(0xe9e4d6, 0, 0.5); if (fine) k.drum(u, d, y + 0.7, y + 0.74, 0.42, 0.42, 10); else k.box(u - 0.36, u + 0.36, y + 0.7, y + 0.74, d - 0.36, d + 0.36); k.ink(0x8a8c8a).box(u - 0.04, u + 0.04, y, y + 0.7, d - 0.04, d + 0.04, 'FKLR'); k.ink(0x5a2c18).box(u + 0.08, u + 0.15, y + 0.74, y + 0.83, d, d + 0.07); k.ink(0xf4f0e6).box(u - 0.2, u - 0.09, y + 0.74, y + 0.8, d - 0.12, d - 0.01); }
function chairStack(k: Kit3, u: number, d: number, y: number, n: number, c = RED): void { k.ink(c, 0, 0.4); for (let i = 0; i < n; i++) { const h = y + 0.42 + i * 0.1; k.box(u - 0.2, u + 0.2, h, h + 0.035, d - 0.2, d + 0.2, 'FLRT').box(u - 0.2, u + 0.2, h + 0.03, h + 0.4, d - 0.22, d - 0.18, i === n - 1 ? 'FKLRT' : 'FLR'); } for (const x of [-0.18, 0.15]) k.box(u + x, u + x + 0.03, y, y + 0.42, d - 0.19, d + 0.19, 'FLRK'); }
function crate(k: Kit3, u: number, d: number, y: number, w: number, what: Prop, c: number): void { k.ink(c).box(u, u + w, y, y + 0.34, d, d + 0.5, 'FLR', prop('crate'), 'FLR'); k.ink(0xffffff).quad([u + 0.02, y + 0.3, d + 0.48], [u + w - 0.02, y + 0.3, d + 0.48], [u + w - 0.02, y + 0.42, d], [u + 0.02, y + 0.42, d], prop(what)); }
/** a sign board; lit ones glow at night */
function board(k: Kit3, u0: number, u1: number, y0: number, y1: number, d: number, i: number, thick = 0.1): void { const lit = SIGNS[i][4] === 'box' || SIGNS[i][4] === 'neon' || SIGNS[i][4] === 'band'; k.ink(0xffffff, lit ? 0.9 : 0.18, lit ? 0.45 : 0.1).quad([u0, y0, d + thick], [u1, y0, d + thick], [u1, y1, d + thick], [u0, y1, d + thick], fascia(i)); k.ink(0x55585a).box(u0, u1, y0, y1, d, d + thick - 0.004, 'LRTB'); }

type Stock = 'fruit' | 'dry' | 'cloth' | 'tyre' | 'flower' | 'bike' | 'joss' | 'hard' | 'cafe' | 'plain';
const STOCK: Partial<Record<number, Stock>> = { 1: 'dry', 2: 'tyre', 3: 'fruit', 12: 'cloth', 13: 'hard', 19: 'cloth', 21: 'flower', 23: 'dry', 27: 'joss', 34: 'dry', 45: 'bike', 47: 'cloth', 44: 'dry', 9: 'dry', 39: 'plain' };
/** Little India, Kampong Glam and Chinatown each hang their own kind of sign. */
function stock(k: Kit3, U: Unit, s: Stock, D: number, fine: boolean): void { // goods stand against the shop wall and leave the walkway free
  const y = ARCADE.step, d = -D + 0.06, W = U.w, r = (i: number) => hash(U.seed * 1e6, i, 77), x0 = 0.45, x1 = W - 0.45;
  if (s === 'fruit' || s === 'dry' || s === 'flower') { const set: Prop[] = s === 'fruit' ? ['fruitA', 'fruitB', 'veg', 'fruitA'] : s === 'dry' ? ['sacks', 'tins', 'veg', 'cartons'] : ['flowers']; let x = x0, i = 0; while (x < x1 - 0.7) { const w = 0.62 + r(i) * 0.12; if (r(i + 20) < 0.78) { crate(k, x, d, y + 0.38, w, set[i % set.length], pick([0x2f7fb8, 0x3f9a5a, 0xd8b23a, 0xc8452f], r(i + 9))); if (fine) crate(k, x, d + 0.34, y, w, pick(set, r(i + 5)), pick([0x2f7fb8, 0x3f9a5a, 0xd8b23a], r(i + 6))); else k.ink(0x8a6a44).box(x, x + w, y, y + 0.38, d, d + 0.45, 'FLR'); } x += w + 0.06; i++; } if (s === 'flower') for (let j = 0; j < 4; j++) k.ink(0xffffff, 0, 0, 0.3).box(x0 + j * 0.5, x0 + j * 0.5 + 0.09, 1.5, 2.6, d + 0.5, d + 0.56, 'FLR', prop('flowers'), 'FLR'); }
  else if (s === 'cloth') for (const [a, b] of [[x0, W / 2 - 0.35], [W / 2 + 0.35, x1]]) { k.ink(STEEL, 0, 0.5).box(a, b, y + 1.5, y + 1.53, d + 0.4, d + 0.43, 'FKTB').box(a, a + 0.03, y, y + 1.5, d + 0.4, d + 0.43, 'FKLR').box(b - 0.03, b, y, y + 1.5, d + 0.4, d + 0.43, 'FKLR'); const n = Math.floor((b - a) / (fine ? 0.11 : 0.22)); for (let i = 0; i < n; i++) { const u = a + 0.08 + ((b - a - 0.14) * i) / n; k.ink(pick(CLOTH, r(i + 30)), 0, 0.05, 0.4).quad([u, y + 0.62, d + 0.2], [u + 0.05, y + 0.62, d + 0.62], [u + 0.05, y + 1.5, d + 0.62], [u, y + 1.5, d + 0.2], prop(i % 3 ? 'sarong' : 'shirt')); } }
  else if (s === 'tyre') for (const [u, n] of [[x0 + 0.3, 6], [x0 + 1, 4], [x1 - 0.3, 5]]) for (let i = 0; i < n; i++) k.ink(0x232426).drum(u, d + 0.36, y + i * 0.21, y + i * 0.21 + 0.19, 0.31, 0.31, 8, i === n - 1);
  else if (s === 'bike') { for (let i = 0; i < 3; i++) bicycle(k, W * 0.3 + (i % 2) * 0.35, d + 0.2 + i * 0.34, y, pick(CLOTH, r(i))); k.pot(x1, d + 0.25, y, 0.9, 'plantA'); }
  else if (s === 'joss') { for (let i = 0; i < 5; i++) k.ink(0xffffff, 0.35).quad([x0 + i * 0.75, 2.2, d + 0.7], [x0 + i * 0.75 + 0.5, 2.2, d + 0.7], [x0 + i * 0.75 + 0.5, 2.8, d + 0.7], [x0 + i * 0.75, 2.8, d + 0.7], prop('lantern')); for (let i = 0; i < 4; i++) crate(k, x0 + i * 0.72, d, y + (i % 2) * 0.3, 0.66, pick<Prop>(['toys', 'cartons', 'books'], r(i)), 0xb3342a); }
  else if (s === 'hard') { for (let i = 0; i < 4; i++) k.ink(pick([0x3a6fa8, 0xc8452f, 0x8d9391, 0xe0b23a], r(i))).drum(x0 + 0.2 + i * 0.42, d + 0.25, y, y + 0.34, 0.14, 0.17, 6); k.ink(0xffffff).box(x1 - 1.1, x1, y, y + 1.5, d, d + 0.35, 'FLRT', prop('tins'), 'F'); for (let i = 0; i < 5; i++) k.ink(0xc9a55c).box(x0 + 1.9 + i * 0.07, x0 + 1.93 + i * 0.07, y, y + 1.7, d + 0.1, d + 0.13, 'FLR'); }
}

function shop(k: Kit3, U: Unit, ox: number, oz: number, q: number): void {
  const { a, w: W, t, n, gh, sh, floors, eave, paint } = U, A = ARCADE, r = (i: number) => hash(U.seed * 1e6, i, 31), D = Math.min(A.deep, U.depth * 0.3), head = Math.min(A.head, gh - 0.35), m = (W - U.bays * U.bw) / 2, fine = q > 1; if (W < 2.4) return;
  k.at(a[0], 0, a[1], t, n); k.lamp = 0;
  const id = signOf(U, ox, oz), wood = SIGNS[id][4] === 'wood';
  // undersides and back faces that only show from close by
  k.lamp = 1;
  k.ink(0xefebe0).quad([0, head, 0], [0, head, -D], [W, head, -D], [W, head, 0]); k.ink(0xb9b2a4).quad([0, -0.3, 0.01], [W, -0.3, 0.01], [W, A.step, 0.01], [0, A.step, 0.01]);
  { const lip = ((U.ridge - eave) / (U.main / 2)) * 0.4; k.ink(0xcfc6b4).quad([0, eave - lip * 0.6, 0.01], [W, eave - lip * 0.6, 0.01], [W, eave - lip, 0.4], [0, eave - lip, 0.4]); }
  k.ink(paint); for (const x of [0, W - A.pier]) k.quad([x + A.pier, -0.3, 0.04 - A.pierD], [x, -0.3, 0.04 - A.pierD], [x, head, 0.04 - A.pierD], [x + A.pier, head, 0.04 - A.pierD]);
  k.lamp = 0;
  // the name over the walkway
  const sy = Math.min(0.92, gh - head + 0.12), sw = Math.min(W - 0.7, sy * 4.4), sx = (W - sw) / 2; if (r(3) < 0.93) board(k, sx, sx + sw, head - 0.06, head - 0.06 + sy, 0.02, id, wood ? 0.07 : 0.14);
  // ledges, end strips and the gutter give the front its depth
  if (q > 0) {
    for (let j = 1; j < floors; j++) k.ink(CREAM).box(0, W, gh + j * sh - 0.17, gh + j * sh + (j === floors - 1 ? 0 : 0.03), 0, 0.17, 'FTB');
    if (floors > 1) { k.ink(CREAM).box(0, W, gh - 0.07, gh + 0.05, 0, 0.13, 'FTB'); k.ink(paint); for (const x of [0, W - 0.2]) k.box(x, x + 0.2, gh + 0.05, eave - 0.17, 0, 0.09, 'FLR'); }
    k.ink(paint); for (const x of [-0.01, W - A.pier - 0.01]) k.box(x, x + A.pier + 0.02, -0.1, 0.5, -A.pierD - 0.03, 0.07, 'FLRT'); k.ink(CREAM); for (const x of [-0.02, W - A.pier - 0.03]) k.box(x, x + A.pier + 0.05, head - 0.34, head - 0.24, -A.pierD - 0.03, 0.09, 'FLRTB');
    const lip = ((U.ridge - eave) / (U.main / 2)) * 0.4; k.ink(0x8f8d84, 0, 0.3).box(0, W, eave - lip - 0.1, eave - lip + 0.03, 0.38, 0.5, 'FBT'); if (U.first || r(4) < 0.35) k.ink(paint).box(0.06, 0.13, 0, eave - 0.3, 0.05, 0.12, 'FLR');
  }
  // arched head between the piers on the grander terraces
  if (fine && U.style === 'shA' && r(5) < 0.8) { const x0 = A.pier, x1 = W - A.pier, N = 8, h = 0.55; k.ink(paint); for (let i = 0; i < N; i++) { const p = (j: number): [number, number] => { const f = j / N; return [x0 + (x1 - x0) * f, head - h * (1 - Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2)))]; }, [ua, ya] = p(i), [ub, yb] = p(i + 1); k.quad([ua, ya, -0.03], [ub, yb, -0.03], [ub, head, -0.03], [ua, head, -0.03]).quad([ua, ya, -0.3], [ub, yb, -0.3], [ub, yb, -0.03], [ua, ya, -0.03]); } }
  // shutters thrown open beside the open windows
  if (q > 0 && U.style !== 'shC') { const o = STYLES[U.style].rect, seed = U.seed; for (let j = 0; j < floors - 1; j++) for (let i = 0; i < U.bays; i++) { const [h, f] = windowDice(i, 1 + j, seed), pane = Math.floor(h * 4); if (pane !== 1 && pane !== 2) continue; const u0 = m + (i + o[0]) * U.bw, u1 = m + (i + o[2]) * U.bw, y0 = gh + (j + o[1]) * sh, y1 = gh + (j + o[3]) * sh, L = (u1 - u0) / 2; k.ink(U.shutter); for (const s of pane === 2 ? [0, 1] : f > 0.5 ? [0] : [1]) { const g = 1.75 + hash(U.seed * 1e6, i * 9 + j, s) * 1.15, du = Math.cos(g) * L, dd = Math.sin(g) * L; if (s) k.quad([u1 - du, y0, 0.03 + dd], [u1, y0, 0.03], [u1, y1, 0.03], [u1 - du, y1, 0.03 + dd], prop('louvre')); else k.quad([u0, y0, 0.03], [u0 + du, y0, 0.03 + dd], [u0 + du, y1, 0.03 + dd], [u0, y1, 0.03], prop('louvre')); } } }
  // things hung on the upper front
  if (floors > 1) {
    const h = r(6), x = r(7) < 0.5 ? 0.12 : W - 0.2, y = gh + 0.55; k.ink(0x3a3d3f);
    if (h < 0.34) { k.box(x, x + 0.05, y + 1.06, y + 1.11, 0, 1.25, 'LRTB'); k.ink(0xffffff, 0.85, 0.4).box(x - 0.05, x + 0.1, y, y + 1.05, 0.15, 1.2, 'LRFTB', square(Math.floor(r(8) * 16)), 'LR'); }
    else if (h < 0.5) { k.box(x, x + 0.05, y + 2.45, y + 2.5, 0, 0.8, 'LRTB'); k.ink(0xffffff, 0.85, 0.4).box(x - 0.05, x + 0.1, y, y + 2.4, 0.12, 0.72, 'LRFTB', tall(Math.floor(r(8) * 8)), 'LR'); }
    if (q > 0 && r(9) < 0.3) aircon(k, m + (Math.floor(r(10) * U.bays) + 0.5) * U.bw, gh + 0.12, 0.1, 0); if (q > 0 && floors > 2 && r(11) < 0.16) poles(k, W * 0.5, gh + sh * (floors - 1.7), 0.05, 2, r(12)); if (q > 0 && r(13) < 0.3) for (let i = 0; i < 3; i++) k.pot(W * 0.3 + i * 0.5, 0.22, gh + 0.05, 0.5 + r(i + 40) * 0.3, pick<Prop>(['plantA', 'plantC', 'plantB'], r(i + 50))); if (q > 0 && r(14) < 0.07) k.ink(0xffffff, 0, 0, 0.8).quad([W * 0.5 - 0.8, gh + sh * 0.12, 0.2], [W * 0.5 + 0.8, gh + sh * 0.12, 0.2], [W * 0.5 + 0.8, gh + sh * 0.12 + 1.1, 0.2], [W * 0.5 - 0.8, gh + sh * 0.12 + 1.1, 0.2], prop('flag'));
  }
  // awning or roller blind over the kerb
  const aw = r(15); if (aw < 0.26) { const g = awning(Math.floor(r(16) * 4)), y = head - 0.1, x0 = 0.3, x1 = W - 0.3; k.ink(0xffffff, 0, 0.05).quad([x0, y - 0.55, 1.25], [x1, y - 0.55, 1.25], [x1, y, 0.08], [x0, y, 0.08], g).quad([x0, y - 0.8, 1.25], [x1, y - 0.8, 1.25], [x1, y - 0.55, 1.25], [x0, y - 0.55, 1.25], g); if (q > 0) k.ink(0x8d8f8c).box(x0, x0 + 0.03, y - 0.6, y - 0.57, 0, 1.25, 'LRB').box(x1 - 0.03, x1, y - 0.6, y - 0.57, 0, 1.25, 'LRB'); }
  else if (aw < 0.4 && q > 0) { const x0 = A.pier, x1 = W - A.pier, y = head - 0.9; k.ink(pick([0x2f6a4a, 0x2a5a8a, 0xb3342a, 0xd9b04a], r(16)), 0, 0.05, 0.2).quad([x0, y, 0.04], [x1, y, 0.04], [x1, head, -0.02], [x0, head, -0.02], prop('cloth')); }
  // light under the walkway, posters on the piers
  k.ink(0xf4f8f2, 1).box(W / 2 - 0.6, W / 2 + 0.6, head - 0.08, head - 0.03, -D * 0.5 - 0.03, -D * 0.5 + 0.03, 'FKB'); if (q > 0 && !U.first && r(4) >= 0.35 && r(17) < 0.4) k.ink(0xffffff).quad([0.01, 1.1, 0.055], [A.pier - 0.01, 1.1, 0.055], [A.pier - 0.01, 1.48, 0.055], [0.01, 1.48, 0.055], prop(pick<Prop>(['posterA', 'posterB', 'posterC'], r(18))));
  // the walkway itself
  const y = A.step, st = STOCK[id]; k.lamp = 1;
  if (q === 0) { if (U.shop === 'shopOpen') for (let i = 0; i < 3; i++) crate(k, W * 0.5 - 1.5 + i * 0.75 + (i ? 0.6 : 0), -D + 0.06, y, 0.7, pick<Prop>(['fruitA', 'veg', 'sacks', 'cartons', 'fruitB'], r(19 + i)), pick([0x3f9a5a, 0xd8b23a, 0xc8452f, 0x2f7fb8], r(25 + i))); if (U.shop === 'shopKopi') for (const x of [W * 0.3, W * 0.7]) { table(k, x, -D * 0.5, y, false); stool(k, x - 0.55, -D * 0.5, y, RED, false); } }
  else if (U.shop === 'shopKopi') { for (let i = 0; i < (W > 5 ? 2 : 1); i++) { const x = W * (W > 5 ? 0.28 + i * 0.44 : 0.5); table(k, x, -D * 0.55, y, fine); for (let j = 0; j < 4; j++) if (r(20 + i * 4 + j) < 0.85) stool(k, x + Math.cos(j * 1.57 + 0.5) * 0.66, -D * 0.55 + Math.sin(j * 1.57 + 0.5) * 0.6, y, r(60) < 0.7 ? RED : 0x2a6fb0, fine); } if (r(21) < 0.7) chairStack(k, W - 0.6, -D + 0.35, y, 5); k.ink(0xffffff).quad([0.35, 1.2, -D + 0.03], [1.05, 1.2, -D + 0.03], [1.05, 2, -D + 0.03], [0.35, 2, -D + 0.03], prop('menu')); }
  else if (st && (U.shop === 'shopOpen' || r(22) < 0.6)) stock(k, U, st, D, fine);
  else {
    const g = r(23); if (g < 0.34) k.ink(0xffffff).quad([0.7, y, -0.32], [1.3, y, -0.32], [1.3, y + 1, -0.6], [0.7, y + 1, -0.6], prop('board')); if (g > 0.25 && g < 0.8) { k.pot(0.55, -D + 0.3, y, 0.9 + r(24) * 0.5, pick<Prop>(['plantA', 'palm', 'plantB', 'plantC'], r(25)), pick([0xa9583a, 0x3d4a5c, 0xe4e0d4], r(26))); if (g > 0.5) k.pot(W - 0.55, -D + 0.3, y, 0.8 + r(27) * 0.5, pick<Prop>(['plantA', 'palm', 'plantB', 'plantC'], r(28))); }
    if (g > 0.72 && g < 0.86) bicycle(k, W * 0.55, -D + 0.28, y, pick(CLOTH, r(29))); if (g > 0.86) { chairStack(k, 0.8, -D + 0.4, y, 6, r(30) < 0.7 ? RED : 0x2a6fb0); k.ink(0xffffff).box(W - 1.4, W - 0.6, y, y + 0.7, -D + 0.05, -D + 0.6, 'FLRT', prop('cartons'), 'FLRT'); }
    if (U.shop === 'shopFold' && r(31) < 0.55) k.ink(0xffffff, 0.5).box(W - 0.95, W - 0.5, y, y + 0.55, -D + 0.02, -D + 0.32, 'FLRT', prop('altar'));
  }
  k.lamp = 0;
  // the back lane: doors, condensers, kitchen duct, drainpipes, bins, now and then a spiral stair
  if (U.rear.most < 2 && !q) { const c = U.c; k.at(c[0], 0, c[1], [-t[0], -t[1]], [-n[0], -n[1]]); k.ink(pick([0x7f9aa0, 0x9a6a4a, 0x6f8f6a], r(41))).quad([0.5, 0, 0.04], [1.4, 0, 0.04], [1.4, 2.1, 0.04], [0.5, 2.1, 0.04], prop('doorSteel')); if (r(44) < 0.6) k.ink(0xf0eee6).box(1.9, 2.7, 2.5, 3.1, 0, 0.35, 'FLR', prop('aircon')); }
  if (U.rear.most < 2 && q > 0) {
    const c = U.c, km = U.main / U.depth, back = km < 0.99 ? Math.max(3, eave - (floors > 1 ? sh * 0.75 : 0.5)) : eave; k.at(c[0], 0, c[1], [-t[0], -t[1]], [-n[0], -n[1]]);
    k.ink(pick([0x7f9aa0, 0x9a6a4a, 0x6f8f6a, 0xc9c5b8], r(41))).quad([0.5, 0, 0.03], [1.4, 0, 0.03], [1.4, 2.1, 0.03], [0.5, 2.1, 0.03], prop(r(42) < 0.6 ? 'doorSteel' : 'doorWood')); k.ink(0xb9b5aa).box(0.35, 1.55, 2.25, 2.33, 0, 0.7, 'FLRTB'); if (r(43) < 0.75) k.ink(0xffffff).quad([W - 2, 1.4, 0.03], [W - 1.1, 1.4, 0.03], [W - 1.1, 2.2, 0.03], [W - 2, 2.2, 0.03], prop('vent')); if (r(49) < 0.4) k.ink(0xffffff).box(1.75, 2.35, 1.1, 1.7, 0, 0.16, 'FLRT', prop('meter'));
    const na = 1 + Math.floor(r(44) * 4); for (let i = 0; i < na; i++) { const y = 2.55 + Math.floor(i / 2) * 0.95; if (y + 0.7 < back) aircon(k, 1.9 + (i % 2) * 1.35, y, 0, back - y - 0.4, U.wash); }
    k.ink(0xd8d4c8).box(W - 0.32, W - 0.22, 0, back, 0.02, 0.12, 'FLR'); if (r(45) < 0.4) { const x = W - 1; k.ink(0xc9ccc9, 0, 0.55).box(x - 0.25, x + 0.25, 2.5, back + 1.1, 0.06, 0.56, 'FLRK', prop('rust'), 'FLRK').box(x - 0.3, x + 0.3, back + 1.1, back + 1.6, 0.0, 0.9, 'FKLRTB'); } if (r(46) < 0.5) k.ink(r(47) < 0.7 ? 0x2f6b45 : 0x3a4a5c).box(1.8, 2.35, 0.05, 1, 0.1, 0.75, 'FLRT');
    if (fine && r(48) < 0.13 && floors > 1 && W > 4.5) { const cx = W * 0.5 + 0.6, cd = 1.05, N = 18, H = gh + 0.1; k.ink(0x4a5a58); k.box(cx - 0.05, cx + 0.05, 0, H + 1, cd - 0.05, cd + 0.05, 'FKLR'); for (let i = 0; i < N; i++) { const g = i * 0.42, h = g + 0.46, yy = ((i + 1) / N) * H, p = (e: number, R: number, y2: number): V3 => [cx + Math.sin(e) * R, y2, cd + Math.cos(e) * R]; k.quad(p(g, 0.05, yy), p(g, 0.85, yy), p(h, 0.85, yy), p(h, 0.05, yy)).quad(p(g, 0.85, yy + 0.86), p(h, 0.85, yy + 0.9), p(h, 0.85, yy + 0.96), p(g, 0.85, yy + 0.92)).quad(p(g, 0.85, yy), p(g + 0.04, 0.85, yy), p(g + 0.04, 0.85, yy + 0.9), p(g, 0.85, yy + 0.9)); } }
  }
  // exposed side wall of a corner house: condensers, a pipe, sometimes a poster row
  if (q > 0) for (const s of [0, 1]) { if (!(s ? U.last : U.first) || U.side[s].most > 1) continue; const e = U.side[s]; k.at(s ? U.b[0] : U.d[0], 0, s ? U.b[1] : U.d[1], [e.tx, e.tz], [e.nx, e.nz]); const L = U.depth, x = s ? L * 0.45 : L * 0.4; for (let i = 0; i < 3; i++) if (floors > 1 && r(70 + i + s * 5) < 0.7) aircon(k, x + i * 1.3, 2.7 + (i % 2) * 0.1, 0, 1.6, paint); k.ink(0xd8d4c8).box(x - 1.1, x - 1, 0, eave, 0.02, 0.12, 'FLR'); k.ink(CREAM); if (floors > 1) k.box(0, L, gh - 0.06, gh + 0.06, 0, 0.09, 'FTB'); for (let i = 0; i < 3; i++) if (r(80 + i + s * 5) < 0.4) k.ink(0xffffff).quad([x + 1 + i * 0.75, 1.2, 0.03], [x + 1.65 + i * 0.75, 1.2, 0.03], [x + 1.65 + i * 0.75, 1.95, 0.03], [x + 1 + i * 0.75, 1.95, 0.03], prop(pick<Prop>(['posterA', 'posterB', 'posterC'], r(90 + i)))); }
  // low party walls ride over the tiles
  if (fine) { const p = U.d, dx: P2 = [(U.a[0] - p[0]) / U.depth, (U.a[1] - p[1]) / U.depth]; k.at(U.a[0], 0, U.a[1], [-dx[0], -dx[1]], [-t[0], -t[1]]); k.ink(0xd9d3c4); const h = U.main / 2, z = 0.12, up = 0.2; for (const [x0, y0, x1, y1] of [[-0.2, eave, h, U.ridge], [h, U.ridge, U.main, eave]]) k.quad([x0, y0 + up, z], [x1, y1 + up, z], [x1, y1 + up, -z], [x0, y0 + up, -z]).quad([x0, y0 - 0.1, z], [x1, y1 - 0.1, z], [x1, y1 + up, z], [x0, y0 + up, z]).quad([x1, y1 - 0.1, -z], [x0, y0 - 0.1, -z], [x0, y0 + up, -z], [x1, y1 + up, -z]); k.quad([-0.2, eave - 0.1, -z], [-0.2, eave - 0.1, z], [-0.2, eave + up, z], [-0.2, eave + up, -z]); }
}

/** Map names that are a firm and not a building: the game shows no real companies, so these fronts stay without a name. */
const FIRMS = /^(BOC|HSBC|Maybank.*|OCBC Bank|RHB Bank|Bangkok Bank|Bank of (East Asia|India)|UOB Kay Hian.*|Mizuho|Prudential|Samsung|Caltex|Singapore Pools|Lazada One|Merrill Lynch.*|Wework.*|.* Jewellers|Univer ?[Cc]el+|Top Cash|Westin)$/;
/** The building's own name in raised letters; left off when it does not fit. */
function name(k: Kit3, text: string, u: number, y: number, h: number, max: number, d: number, c: number, glow: number): void {
  let L = 0; const g = [...text].map((ch) => (ch === ' ' ? null : letter(ch))); g.forEach((q) => (L += q ? q.w + 0.04 : 0.34)); if (!L || g.some((q, i) => !q && text[i] !== ' ')) return; const s = Math.min(h, max / L); if (s < 0.35) return; let x = u - (L * s) / 2; k.ink(c, glow, 0.4);
  for (const q of g) { if (!q) { x += 0.34 * s; continue; } const px = s / 84, w = q.r.w * px, H = q.r.h * px; k.quad([x - 8 * px, y - 24 * px, d], [x - 8 * px + w, y - 24 * px, d], [x - 8 * px + w, y - 24 * px + H, d], [x - 8 * px, y - 24 * px + H, d], q.r); x += (q.w + 0.04) * s; }
}
/** Metres of pavement in front of x,z (local). Streets come as centre lines without a width, so each counts as five lanes wide. */
function pavement(x: number, z: number, ox: number, oz: number, roads?: Float32Array): number {
  let b = Infinity; if (roads) for (let i = 0; i + 3 < roads.length; i += 4) { const x0 = roads[i] - ox - x, z0 = roads[i + 1] - oz - z, dx = roads[i + 2] - roads[i], dz = roads[i + 3] - roads[i + 1], t = Math.min(1, Math.max(0, -(x0 * dx + z0 * dz) / (dx * dx + dz * dz || 1))); b = Math.min(b, Math.hypot(x0 + dx * t, z0 + dz * t)); }
  return b - 8.8;
}
function blockDetail(k: Kit3, s: Site, ox: number, oz: number, q: number, roads?: Float32Array): void {
  k.lamp = 0; const P: Plan = plan(s), { K, y1, sh, n, top } = P, r = s.r, fr = s.edges[s.front]; if (s.y0 > 14) return;
  s.edges.forEach((e, ei) => {
    if (e.cover > 1.5 || e.len < 2.5) return; k.at(e.ax, 0, e.az, [e.tx, e.tz], [e.nx, e.nz]);
    const street = e.street < 40, g = s.y0 || P.deck ? '' : groundStyle(s, e, K), h = (i: number, j = 0) => hash(s.d.seed, ei * 131 + i, j + 400), L = e.len;
    if (g === 'mallShop') { // a row of shops: ledge, one sign to every bay or two
      const gn = Math.max(1, Math.floor((L - 2 * K.margin) / 3.6 + 0.35)), gb = (L - 2 * K.margin) / gn, hy = P.gh * 0.8, H = Math.min(0.95, P.gh * 0.2);
      const deep = s.cls === 'mall' || s.cls === 'office' ? 2.2 : 1.3; k.ink(s.cls === 'mall' ? 0x9aa0a2 : K.c1, 0, 0.3).box(0, L, y1 - 0.02, y1 + 0.14, 0, deep, 'FTBLR'); if (q > 0) for (let i = 0; i < gn; i++) k.ink(0xfff2d8, 1).box(K.margin + (i + 0.5) * gb - 0.12, K.margin + (i + 0.5) * gb + 0.12, y1 - 0.05, y1 - 0.02, deep * 0.5 - 0.12, deep * 0.5 + 0.12, 'B');
      for (let i = 0; i < gn;) { const two = h(i) < 0.35 && i + 1 < gn ? 2 : 1, w = Math.min(gb * two - 0.3, H * 4.2), x = K.margin + (i + two / 2) * gb, kind = pick(['shopGlass', 'shopGlass', 'shopOpen', 'shopKopi'], h(i, 1)); const id = signFor(kind, e.ax + ox, e.az + oz, i * 5 + ei * 3 + Math.floor(s.r(14) * 40), h(i, 3)); board(k, x - w / 2, x + w / 2, hy + 0.04, hy + 0.04 + w / 4.2, 0.02, id, 0.12);
        if (q > 0 && s.cls !== 'office') { const z = h(i, 4), u = K.margin + i * gb + 0.6; if (z < 0.16) k.pot(u, 0.5, 0, 1, 'palm', 0x3d4a5c); else if (z < 0.3) k.ink(0xffffff).quad([u, 0.02, 1], [u + 0.6, 0.02, 1], [u + 0.6, 1, 0.75], [u, 1, 0.75], prop('board')); else if (z < 0.42) for (let j = 0; j < 3; j++) crate(k, u + j * 0.66, 0.05, 0.3 * (j % 2), 0.62, pick<Prop>(['fruitA', 'veg', 'cartons', 'fruitB'], h(i, 5 + j)), 0x2f7fb8); else if (z < 0.5) { table(k, u + 0.6, 0.9, 0, q > 1); for (const o of [-0.62, 0.62]) stool(k, u + 0.6 + o, 0.9, 0, RED, q > 1); } }
        i += two; }
    } else if (g === 'base' && q > 0) { k.ink(0x8a8478).box(0.4, L - 0.4, 0, 0.55, 0, 0.7, 'FLRT'); k.ink(0xffffff, 0, 0, 0.2); for (let u = 0.7; u < L - 1; u += 1.05) k.quad([u - 0.35, 0.5, 0.36], [u + 0.85, 0.5, 0.36], [u + 0.85, 1.35 + h(Math.round(u)) * 0.3, 0.36], [u - 0.35, 1.35 + h(Math.round(u)) * 0.3, 0.36], prop(h(Math.round(u), 3) < 0.25 ? 'plantC' : 'plantA')); }
    // washing, condensers and plants up the wall
    if (s.cls === 'hdb' && n && q > 0) {
      const cor = corridor(s, e), N = cor ? Math.max(1, Math.round(L / 3.2)) : Math.floor((L - 1) / 3 + 0.35), end = Math.max(...s.edges.map((o) => o.len)) > 24 && L < 15 && L > 5; if (N < 1 || (end && !cor)) return; const bw = cor ? L / N : (L - 1) / N, m = cor ? 0 : 0.5, two = hash(s.d.seed, Math.round(e.ax * 3), 5) >= 0.5, max = Math.min(n, q > 1 ? 14 : 8);
      for (let j = 0; j < max; j++) for (let i = 0; i < N; i++) { const z = h(i, j), u = m + i * bw, y = y1 + j * sh;
        if (cor) { if (z < 0.13) { k.ink(pick([0xa9583a, 0x3f6f9c, 0xe4e0d4], h(i, j + 50))).box(u + 0.5, u + 1.3, y + 0.4 * sh, y + 0.4 * sh + 0.18, -0.16, 0.04, 'FLRT'); k.ink(0xffffff, 0, 0, 0.4).quad([u + 0.4, y + 0.4 * sh + 0.1, -0.05], [u + 1.4, y + 0.4 * sh + 0.1, -0.05], [u + 1.4, y + 0.4 * sh + 0.65, -0.05], [u + 0.4, y + 0.4 * sh + 0.65, -0.05], prop(z < 0.06 ? 'plantC' : 'plantA')); } else if (z < 0.2) { k.ink(pick(CLOTH, h(i, j + 60)), 0, 0, 0.7).quad([u + 1, y + 0.4 * sh - 0.55, 0.05], [u + 2, y + 0.4 * sh - 0.55, 0.05], [u + 2, y + 0.4 * sh + 0.03, 0.03], [u + 1, y + 0.4 * sh + 0.03, 0.03], prop('sheet')); } }
        else { if (z < 0.24) poles(k, u + bw * (two ? 0.63 : 0.5), y + sh * 0.27, 0.05, 1 + Math.floor(h(i, j + 70) * 3), h(i, j + 80)); if (two && q > 1) k.ink(0xf0eee6).box(u + bw * 0.42, u + bw * 0.77, y + sh * 0.094, y + sh * 0.305, 0, 0.36, 'FLRT', prop('aircon')); } }
    } else if ((s.cls === 'generic' || s.cls === 'industrial') && q > 0 && n && !street) { const N = Math.floor(L / 3.1); for (let j = 0; j < Math.min(n, 6); j++) for (let i = 0; i < N; i++) if (h(i, j) < 0.3) aircon(k, (i + 0.85) * 3.1, y1 + j * sh + 0.15, 0, h(i, j + 9) < 0.4 ? sh : 0, K.c1); }
    if (street && !P.hip && e === fr && s.d.name && L > 7 && s.cls !== 'hdb' && s.d.cls !== 'generic' && !FIRMS.test(s.d.name)) { const big = s.cls === 'mall', y = big ? Math.max(y1 + 1, top - 2.4) : y1 + 0.3; name(k, big ? s.d.name.toUpperCase() : s.d.name, L / 2, y, big ? 2.1 : s.levels < 4 ? 0.6 : 0.95, L * 0.7, 0.1, K.up.startsWith('curt') ? 0xffffff : big ? 0xb3261e : 0x3a3f42, 0.9); }
  });
  if (q > 0 && !s.y0 && fr && fr.cover < 1) { // front door
    k.at(fr.ax, 0, fr.az, [fr.tx, fr.tz], [fr.nx, fr.nz]); const c = fr.len / 2;
    if ((s.cls === 'office' || s.cls === 'hotel' || s.cls === 'condo' || s.cls === 'mall') && fr.len > 12) { const w = Math.min(6, fr.len * 0.3), y = Math.min(4.2, y1 - 0.4), full = s.cls === 'hotel' ? 5 : 3.4, room = Math.min(...[c - w, c, c + w].map((u) => pavement(fr.ax + fr.tx * u, fr.az + fr.tz * u, ox, oz, roads))), D = Math.min(full, Math.max(0.9, room - 0.3)); /* no room: a short slab without posts, or it stands in the bus lane */ k.ink(s.cls === 'condo' ? 0xe9e4d8 : 0x4a5054, 0, 0.5).box(c - w, c + w, y, y + 0.35, 0, D, 'FLRTB'); if (D === full) for (const u of [c - w + 0.4, c + w - 0.4]) k.ink(0xb9bdbd, 0, 0.6).drum(u, D - 0.5, 0, y, 0.16, 0.16, 8, false); for (let i = 0; i < 6; i++) k.ink(0xfff0d0, 1).box(c - w + 1 + (i * (w - 1)) / 2.5 - 0.1, c - w + 1 + (i * (w - 1)) / 2.5 + 0.1, y - 0.03, y, D * 0.5 - 0.1, D * 0.5 + 0.1, 'B'); if (room > 1.8) for (const u of [c - w - 0.8, c + w + 0.8]) k.pot(u, 0.8, 0, 1.6, 'palm', 0x3a3f42); }
    if (s.cls === 'civic' && fr.len > 12) { const w = Math.min(9, fr.len * 0.32), y = Math.min(top - 0.6, y1 + sh), N = 6; k.ink(0xf4f1e8).box(c - w - 0.4, c + w + 0.4, 0, 0.45, 0, 4, 'FLRT').box(c - w - 0.4, c + w + 0.4, y, y + 0.9, 0, 3.5, 'FLRTB'); for (let i = 0; i < N; i++) { const u = c - w + (i * 2 * w) / (N - 1); k.drum(u, 3, 0.45, y - 0.35, 0.42, 0.35, q > 1 ? 14 : 8, false).box(u - 0.5, u + 0.5, y - 0.35, y, 2.5, 3.5, 'FLRKB').box(u - 0.5, u + 0.5, 0.45, 0.7, 2.5, 3.5, 'FLRKT'); } const pk = y + 0.9 + w * 0.32; k.quad([c - w - 0.4, y + 0.9, 3.3], [c + w + 0.4, y + 0.9, 3.3], [c, pk, 3.3], [c, pk, 3.3]); k.ink(0xa9553a).quad([c - w - 0.6, y + 0.85, 3.6], [c, pk + 0.1, 3.6], [c, pk + 0.1, 0], [c - w - 0.6, y + 0.85, 0]).quad([c, pk + 0.1, 3.6], [c + w + 0.6, y + 0.85, 3.6], [c + w + 0.6, y + 0.85, 0], [c, pk + 0.1, 0]); }
    if (s.cls === 'house' && fr.len > 6) { k.ink(0xe9e2d4).box(c - 2.4, c + 2.4, 2.8, 3, 0, 4.2, 'FLRTB'); for (const u of [c - 2.2, c + 2.2]) k.box(u - 0.13, u + 0.13, 0, 2.8, 3.8, 4.06, 'FKLR'); k.pot(c - 3, 0.5, 0, 1.2, 'plantC'); k.pot(c + 3, 0.5, 0, 1.4, 'palm'); }
  }
  if (P.deck && q > 0) { deck(k, s, P, q); k.lamp = 0; }
  if (!P.hip && !s.y0 && s.h < 42 && K.roof === 'flat' && q > 0) { // parapet and roof clutter
    k.ink(K.pat ? K.c2 : K.c1); for (const e of s.edges) if (e.cover < s.h - 0.5 && e.len > 0.6) { k.at(e.ax, 0, e.az, [e.tx, e.tz], [e.nx, e.nz]); if (s.hut) k.box(-0.2, e.len + 0.2, top - 0.06, top + 0.14, -0.3, 0.45, 'FKLRTB'); else k.box(0, e.len, top, top + 0.95, -0.2, 0.03, 'FKT'); } // a hut has a thin slab with a small overhang
    const b = s.box; if (b.hs > 5) { k.at(b.cx, 0, b.cz, [b.ux, b.uz], [-b.uz, b.ux]); const N = Math.min(8, Math.floor(b.hl / 4)), busy = plant(s).length ? b.hs * 0.62 : 0; for (let i = 0; i < N; i++) { const u = (i - (N - 1) / 2) * 2.4, d = busy * (r(60) < 0.5 ? 1 : -1); if (r(61 + i) < 0.75) k.ink(0xd4d5d0).box(u - 0.9, u + 0.9, top + 0.15, top + 1.6, d - 0.7, d + 0.7, 'FKLRT', prop('vent'), 'FK').quad([u - 0.7, top + 1.62, d + 0.6], [u + 0.7, top + 1.62, d + 0.6], [u + 0.7, top + 1.62, d - 0.6], [u - 0.7, top + 1.62, d - 0.6], prop('fan')); } }
  }
}
/** Stone tables, letterboxes, bikes and a drinks machine under the block. */
function deck(k: Kit3, s: Site, P: Plan, q: number): void {
  k.lamp = -0.7; const b = s.box, { pillars, cores } = deckPlan(s), y = 0.14, r = s.r, T: P2 = [b.ux, b.uz], F: P2 = [-b.uz, b.ux];
  cores.forEach((c, i) => { const w = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]); for (const [p, t, f] of [[c[0], T, F], [c[2], [-T[0], -T[1]] as P2, [-F[0], -F[1]] as P2]] as const) { k.at(p[0], y, p[1], t, f); k.ink(0x9fa8aa, 0, 0.5); for (const u of [w * 0.3, w * 0.7]) if (w > 3) k.box(u - 0.55, u + 0.55, 0, 2.2, 0, 0.03, 'F', prop('doorSteel')); k.ink(0xffffff, 0.7).quad([w * 0.5 - 0.35, 2.4, 0.04], [w * 0.5 + 0.35, 2.4, 0.04], [w * 0.5 + 0.35, 2.75, 0.04], [w * 0.5 - 0.35, 2.75, 0.04]); if (i === 0) k.ink(0xffffff, 0, 0.4).box(0.1, Math.min(1.6, w * 0.22), 0.5, 2, 0, 0.3, 'FLRTB', prop('letterbox')); k.ink(0xf2f7f0, 1).box(w * 0.5 - 0.6, w * 0.5 + 0.6, P.gh - y - 0.1, P.gh - y - 0.04, 1.3, 1.36, 'FKB'); } });
  k.at(b.cx, y, b.cz, T, F); const m = b.hl > 26 ? 0 : b.hl * 0.6; const ok = (u: number, d: number) => { const x = b.cx + T[0] * u + F[0] * d, z = b.cz + T[1] * u + F[1] * d; let c = false; for (let i = 0, j = s.ring.length - 1; i < s.ring.length; j = i++) { const p = s.ring[i], w = s.ring[j]; if (p[1] > z !== w[1] > z && x < ((w[0] - p[0]) * (z - p[1])) / (w[1] - p[1]) + p[0]) c = !c; } return c; };
  for (const [u, d] of [[m - 1.6, b.hs * 0.45], [m + 2.2, -b.hs * 0.4], [m + 4.6, b.hs * 0.42], [-m - 4, -b.hs * 0.35]]) { if (!ok(u, d)) continue; k.ink(0xb9b2a2, 0, 0.3).drum(u, d, 0.7, 0.8, 0.5, 0.5, q > 1 ? 12 : 8).box(u - 0.14, u + 0.14, 0, 0.7, d - 0.14, d + 0.14, 'FKLR'); k.ink(0x3a3f42).quad([u - 0.25, 0.806, d + 0.25], [u + 0.25, 0.806, d + 0.25], [u + 0.25, 0.806, d - 0.25], [u - 0.25, 0.806, d - 0.25], prop('crate')); k.ink(0xa39c8c); for (let i = 0; i < 4; i++) k.drum(u + Math.cos(i * 1.57) * 0.9, d + Math.sin(i * 1.57) * 0.9, 0, 0.45, 0.17, 0.17, 7); }
  if (ok(m - 5, 0)) k.ink(0xffffff, 0.8, 0.5).box(m - 5.5, m - 4.5, 0, 1.85, -0.4, 0.4, 'FKLRT', prop('vending')); if (ok(m + 7.5, 0)) k.ink(0xffffff).box(m + 6.6, m + 8.2, 0.8, 1.9, -0.05, 0.05, 'FKLRT', prop('notice'), 'FK');
  pillars.forEach((p, i) => { const z = r(200 + i); k.at(p[0], y, p[1], T, F).ink(P.K.c2, 0, 0.3).box(-0.43, 0.43, 0, 1.15, -0.21, 0.21, 'FKLR'); if (z < 0.16) { k.at(p[0], y, p[1], T, F); bicycle(k, 0.95, z < 0.08 ? 0.4 : -0.4, 0, pick(CLOTH, r(300 + i))); } else if (z < 0.24) k.at(p[0], y, p[1], T, F).pot(0.7, 0, 0, 1, 'plantA'); });
}
const STEP: Record<Tier, number> = { low: 0, mid: 1, high: 2 };
/** Pass the same buildings and roads as for the shells, and name the wanted ones with `only`: which walls are shared or face the street comes from the neighbours. */
export function buildDetail(defs: BuildingDef[], ox: number, oz: number, tier: Tier, roads?: Float32Array, only?: (d: BuildingDef) => boolean): GeoArrays {
  const k = new Kit3(), q = STEP[tier];
  for (const s of survey(defs, ox, oz, roads, only)) { if (s.cls === 'roof') continue; const U = s.cls === 'shophouse' && !s.y0 ? units(s) : []; if (U.length) U.forEach((u) => shop(k, u, ox, oz, q)); else blockDetail(k, s, ox, oz, q, roads); }
  return k.out();
}

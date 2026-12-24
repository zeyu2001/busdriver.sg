// Everything drawn on canvas: the livery wrap, the sheet of logos and stickers, the destination blinds.
import * as THREE from 'three';
import type { BusKind } from '../../core/types';
import { makeCanvas } from '../../world/canvas';
import type { Form, Seg } from './form';
import type { V3 } from './geo';

export type LiveryId = 'lush' | 'white_red' | 'purple' | 'retro_red' | 'national' | 'cny' | 'deepavali' | 'raya' | 'xmas' | 'kopi';
type Ctx = CanvasRenderingContext2D;
/** One side of the bus to paint, in metres, y down, origin top left as you stand looking at it. */
interface Face { id: 'L' | 'R' | 'F' | 'B' | 'T'; w: number; h: number; X(z: number): number; Y(y: number): number; f: Form; mid: number; skirtTop: number }
interface Livery { name: string; note: string; kinds: BusKind[]; base: string; ink: string; heart: string; line: number; ad: 'kopi' | 'tauhuay' | 'mama'; /** plate colour behind logos that would sit on a busy pattern */ plate?: string; /** solid door panels of the old bus, default base */ door?: string; draw?(c: Ctx, f: Face): void }

const all: BusKind[] = ['single', 'double', 'retro'], modern: BusKind[] = ['single', 'double'];
const TAU = Math.PI * 2;
const rect = (c: Ctx, f: Face, y0: number, y1: number, col: string) => { c.fillStyle = col; c.fillRect(-0.2, f.Y(y1), f.w + 0.4, y1 - y0); };
const disc = (c: Ctx, x: number, y: number, r: number, col: string) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
const poly = (c: Ctx, p: number[], col: string) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.fill(); };
const star = (c: Ctx, x: number, y: number, r: number, n: number, k: number, col: string, rot = -Math.PI / 2) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + (i * Math.PI) / n, q = i % 2 ? r * k : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); };
const side = (f: Face) => f.id === 'L' || f.id === 'R';
/** Wave that rises towards the back of the bus. from/to = heights at front and back. */
const sweep = (c: Ctx, f: Face, front: number, back: number, col: string, dip = 0.35, floor = -1) => {
  if (!side(f)) { rect(c, f, floor, f.id === 'F' ? front : f.id === 'B' ? back : -5, col); if (f.id === 'T') { c.fillStyle = col; c.fillRect(f.X(f.f.zR + 1.6), -1, 9, 9); } return; }
  const a = f.X(f.f.zF + 0.3), b = f.X(f.f.zR - 0.3); c.fillStyle = col; c.beginPath(); c.moveTo(a, f.Y(floor)); c.lineTo(a, f.Y(front));
  c.bezierCurveTo(a + (b - a) * 0.45, f.Y(front - dip), a + (b - a) * 0.6, f.Y(front), b, f.Y(back)); c.lineTo(b, f.Y(floor)); c.fill();
};
/** Where shell.ts puts the operator's name on patterned parts: face, metres along (z on the sides, x at the ends), height, width. */
export const LOGOS: Record<BusKind, [Face['id'], number, number, number][]> = {
  double: [['F', 0, 0.735, 0.84], ['B', -0.12, 1.42, 0.62]],
  single: [['F', 0, 0.735, 0.84], ['B', -0.12, 0.88, 0.62], ['L', 1.7, 0.86, 1.16], ['R', 4.35, 0.84, 1.12]],
  retro: [['F', 0, 1.02, 0.72], ['L', 1.2, 0.78, 1.08], ['R', -3.93, 0.78, 1.08]],
};
const plate = (c: Ctx, x: number, y: number, w: number, col: string, edge: string) => { const h = w * 0.25 + 0.05, r = h / 2; c.fillStyle = col; c.strokeStyle = edge; c.lineWidth = 0.016; c.beginPath(); c.roundRect(x - w / 2 - 0.08, y - r, w + 0.16, h, r); c.fill(); c.stroke(); };
/** Repeat a motif along a side (or across the front/back) at height y. */
const along = (f: Face, step: number, y: number, fn: (x: number, y: number, i: number) => void) => { const n = Math.floor(f.w / step); for (let i = 0; i <= n; i++) fn((f.w - n * step) / 2 + i * step, f.Y(y), i); };

const cloud = (c: Ctx, x: number, y: number, s: number, col: string) => { // auspicious cloud, line work
  c.strokeStyle = col; c.lineWidth = s * 0.13; c.lineCap = 'round';
  for (const [dx, r, d] of [[-0.55, 0.34, 1], [0, 0.5, -1], [0.62, 0.32, -1]]) { c.beginPath(); for (let a = 0; a < 5.2; a += 0.25) { const q = r * (1 - a / 7), g = Math.PI * (d > 0 ? 0 : 1) + a * d - Math.PI / 2; c.lineTo(x + (dx + Math.cos(g) * q) * s, y + (Math.sin(g) * q - r) * s); } c.stroke(); }
  c.beginPath(); c.moveTo(x - s * 1.25, y); c.quadraticCurveTo(x, y + s * 0.12, x + s * 1.3, y); c.stroke();
};
const lantern = (c: Ctx, x: number, y: number, s: number) => { c.strokeStyle = '#f3c552'; c.lineWidth = s * 0.06; c.beginPath(); c.moveTo(x, y - s * 1.1); c.lineTo(x, y + s * 1.25); c.stroke(); c.fillStyle = '#ff5a33'; c.beginPath(); c.ellipse(x, y, s * 0.72, s * 0.56, 0, 0, TAU); c.fill(); c.strokeStyle = '#ffd36b'; for (const k of [0, 0.36, 0.72]) { c.beginPath(); c.ellipse(x, y, Math.max(0.001, s * k), s * 0.56, 0, 0, TAU); c.stroke(); } c.fillStyle = '#f3c552'; c.fillRect(x - s * 0.3, y - s * 0.66, s * 0.6, s * 0.14); c.fillRect(x - s * 0.3, y + s * 0.52, s * 0.6, s * 0.14); };
const kolam = (c: Ctx, x: number, y: number, r: number, cols: string[]) => { for (let k = 0; k < 3; k++) { const n = 8 * (k ? 2 : 1), q = r * (1 - k * 0.3); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; c.fillStyle = cols[k % cols.length]; c.beginPath(); c.ellipse(x + Math.cos(a) * q * 0.78, y + Math.sin(a) * q * 0.78, q * 0.24, q * (k ? 0.1 : 0.16), a, 0, TAU); c.fill(); } } star(c, x, y, r * 0.34, 8, 0.55, cols[1]); disc(c, x, y, r * 0.1, cols[0]); };
const diya = (c: Ctx, x: number, y: number, s: number) => { c.fillStyle = '#ffd76a'; c.beginPath(); c.moveTo(x, y - s * 1.35); c.quadraticCurveTo(x + s * 0.42, y - s * 0.45, x, y - s * 0.22); c.quadraticCurveTo(x - s * 0.42, y - s * 0.45, x, y - s * 1.35); c.fill(); c.fillStyle = '#ff8c2e'; c.beginPath(); c.ellipse(x, y - s * 0.5, s * 0.1, s * 0.26, 0, 0, TAU); c.fill(); c.fillStyle = '#c9552b'; c.beginPath(); c.moveTo(x - s * 0.75, y - s * 0.2); c.quadraticCurveTo(x, y + s * 0.95, x + s * 0.75, y - s * 0.2); c.fill(); c.fillStyle = '#f2b542'; c.fillRect(x - s * 0.75, y - s * 0.25, s * 1.5, s * 0.12); };
const ketupat = (c: Ctx, x: number, y: number, s: number, a: string, b: string) => { c.save(); c.translate(x, y); c.rotate(Math.PI / 4); const n = 4, q = s / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c.fillStyle = (i + j) % 2 ? a : b; c.fillRect(-s / 2 + i * q + q * 0.05, -s / 2 + j * q + q * 0.05, q * 0.9, q * 0.9); } c.restore(); c.strokeStyle = a; c.lineWidth = s * 0.05; for (const d of [-0.12, 0, 0.12]) { c.beginPath(); c.moveTo(x, y + s * 0.7); c.quadraticCurveTo(x + d * s, y + s * 0.95, x + d * s * 2, y + s * 1.2); c.stroke(); } };
const pine = (c: Ctx, x: number, y: number, s: number, col: string) => { for (let k = 0; k < 3; k++) poly(c, [x, y - s * (1.9 - k * 0.42), x + s * (0.34 + k * 0.17), y - s * (1.08 - k * 0.42), x - s * (0.34 + k * 0.17), y - s * (1.08 - k * 0.42)], col); c.fillStyle = col; c.fillRect(x - s * 0.08, y - s * 0.26, s * 0.16, s * 0.26); star(c, x, y - s * 1.95, s * 0.17, 5, 0.45, '#ffd44d'); };
const flake = (c: Ctx, x: number, y: number, r: number, col: string) => { c.strokeStyle = col; c.lineWidth = r * 0.16; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, X = Math.cos(a), Y = Math.sin(a); c.beginPath(); c.moveTo(x, y); c.lineTo(x + X * r, y + Y * r); for (const s of [-1, 1]) { const b = a + s * 0.75; c.moveTo(x + X * r * 0.55, y + Y * r * 0.55); c.lineTo(x + X * r * 0.55 + Math.cos(b) * r * 0.36, y + Y * r * 0.55 + Math.sin(b) * r * 0.36); } c.stroke(); } };
const cup = (c: Ctx, x: number, y: number, s: number) => { // the thick kopitiam cup with green flowers
  c.fillStyle = '#e9e2cf'; c.beginPath(); c.ellipse(x, y, s * 0.95, s * 0.17, 0, 0, TAU); c.fill(); c.fillStyle = '#fffaf0'; c.beginPath(); c.moveTo(x - s * 0.58, y - s * 0.95); c.quadraticCurveTo(x - s * 0.52, y - s * 0.05, x - s * 0.26, y); c.lineTo(x + s * 0.26, y); c.quadraticCurveTo(x + s * 0.52, y - s * 0.05, x + s * 0.58, y - s * 0.95); c.fill();
  c.strokeStyle = '#fffaf0'; c.lineWidth = s * 0.12; c.beginPath(); c.arc(x + s * 0.62, y - s * 0.55, s * 0.2, -1.4, 1.7); c.stroke(); c.fillStyle = '#3a1c0e'; c.beginPath(); c.ellipse(x, y - s * 0.95, s * 0.55, s * 0.11, 0, 0, TAU); c.fill();
  for (const d of [-0.26, 0.02, 0.28]) { star(c, x + d * s, y - s * 0.5, s * 0.12, 5, 0.5, '#2f7a4c'); disc(c, x + d * s, y - s * 0.5, s * 0.03, '#d8442f'); } c.strokeStyle = '#2f7a4c'; c.lineWidth = s * 0.03; c.beginPath(); c.moveTo(x - s * 0.52, y - s * 0.76); c.lineTo(x + s * 0.52, y - s * 0.76); c.stroke();
};
const word = (c: Ctx, t: string, x: number, y: number, size: number, col: string, font = '900', align: CanvasTextAlign = 'center', max = 1e9) => { c.save(); c.translate(x, y); c.scale(size / 100, size / 100); c.font = `${font} 100px "Trebuchet MS","DejaVu Sans",sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = col; const w = (c.measureText(t).width * size) / 100; if (w > max) c.scale(max / w, 1); c.fillText(t, 0, 4); c.restore(); };

export const LIVERIES: Record<LiveryId, Livery> = {
  lush: { name: 'Lush Green', note: 'The everyday green. Cannot miss one.', kinds: modern, base: '#7fcc00', ink: '#14201a', heart: '#e8412c', line: 0xdfe4e4, ad: 'kopi' },
  white_red: { name: 'Red Swoosh', note: 'White with a red tail, like the 2000s.', kinds: all, base: '#f1f1ee', ink: '#c9151e', heart: '#c9151e', line: 0xc9151e, ad: 'mama', door: '#b8000c', draw(c, f) { sweep(c, f, 0.62, f.h * 0.98, '#7d8388', 0.2); sweep(c, f, 0.52, f.h * 0.9, '#b8000c', 0.2); } },
  purple: { name: 'Purple Wave', note: 'White on top, plum below. Very neighbourhood.', kinds: modern, base: '#f3f1f0', ink: '#5b1f6e', heart: '#e23b4a', line: 0xf3f1f0, ad: 'tauhuay', draw(c, f) { sweep(c, f, 0.98, 1.75, '#e23b4a', -0.1); sweep(c, f, 0.86, 1.55, '#5e2275', -0.1); if (side(f)) sweep(c, f, 0.3, 0.75, '#481858', 0); } },
  retro_red: { name: 'Grandfather Red', note: 'Red and white, tin ticket days.', kinds: ['retro'], base: '#f0ebdf', ink: '#f6f1e4', heart: '#f2c14a', line: 0xf0ebdf, ad: 'kopi', door: '#a90f10', draw(c, f) { if (f.id === 'T') return; rect(c, f, -1, 1.12, '#a90f10'); rect(c, f, 1.12, 1.15, '#f0ebdf'); rect(c, f, 1.15, 1.2, '#a90f10'); rect(c, f, 2.4, 2.56, '#a90f10'); } },
  national: {
    name: 'Majulah', note: 'Red and white, five stars. For August.', kinds: all, base: '#b5000a', ink: '#ffffff', heart: '#ffffff', line: 0xffffff, ad: 'mama',
    draw(c, f) {
      const up = f.f.kind === 'double' ? 2.5 : 1.9; sweep(c, f, 0.62, up, '#ffffff', 0.1); sweep(c, f, 0.5, up - 0.45, '#b5000a', 0.1); sweep(c, f, 0.44, up - 0.62, '#ffffff', 0.1);
      if (!side(f)) return;
      // skyline in the white, then the crescent and stars on the red
      const x0 = f.X(-4.9), d = f.id === 'L' ? -1 : 1; let x = 0;
      for (const [w, h] of [[0.2, 0.2], [0.16, 0.34], [0.22, 0.27], [0.12, 0.42], [0.2, 0.3], [0.26, 0.2], [0.14, 0.38], [0.2, 0.25], [0.3, 0.16]]) { c.fillStyle = '#b5000a'; c.fillRect(x0 + d * x - (d < 0 ? w : 0), f.Y(0.34 + h), w * 0.9, h); x += w; }
      const y = f.Y(f.mid), s = f.f.kind === 'double' ? 0.17 : 0.1, mx = f.X(-3.6); disc(c, mx, y, s, '#fff'); disc(c, mx + s * 0.42, y, s * 0.88, '#b5000a'); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * TAU) / 5; star(c, mx + s * 0.95 + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.5, s * 0.2, 5, 0.4, '#fff'); }
    },
  },
  cny: {
    name: 'Huat Ah!', note: 'Lanterns, clouds and oranges for the new year.', kinds: all, base: '#9d000b', ink: '#ffd36b', heart: '#ffd36b', line: 0xf3c552, plate: '#9d000b', ad: 'mama',
    draw(c, f) {
      if (f.id === 'T') return; rect(c, f, -1, 0.42, '#6a0009'); rect(c, f, 0.42, 0.45, '#f3c552');
      along(f, 1.5, f.skirtTop - 0.34, (x, y, i) => cloud(c, x, y, i % 2 ? 0.2 : 0.27, '#e9b545')); along(f, 1.5, 0.52, (x, y) => { disc(c, x + 0.75, y - 0.1, 0.1, '#ff9d2b'); disc(c, x + 0.93, y - 0.08, 0.085, '#ff8a1c'); poly(c, [x + 0.75, y - 0.2, x + 0.88, y - 0.28, x + 0.8, y - 0.16], '#4c9a3f'); });
      if (f.f.kind === 'double' && side(f)) for (const z of [4.2, 3.3, -1.6, -2.6, -3.6, -4.6]) lantern(c, f.X(z), f.Y(f.mid), 0.17);
    },
  },
  deepavali: {
    name: 'Little Lights', note: 'Kolam and oil lamps, straight from Serangoon Road.', kinds: all, base: '#6d1f7c', ink: '#ffe7a6', heart: '#ff9d3c', line: 0xf2b542, plate: '#6d1f7c', door: '#c2286f', ad: 'tauhuay',
    draw(c, f) {
      if (f.id === 'T') return; const g = c.createLinearGradient(0, f.Y(2.9), 0, f.Y(0.2)); g.addColorStop(0, '#6d1f7c'); g.addColorStop(1, '#d42a6c'); c.fillStyle = g; c.fillRect(-0.3, 0, f.w + 0.6, f.h);
      along(f, 1.25, f.skirtTop - 0.38, (x, y, i) => kolam(c, x, y, 0.3, i % 2 ? ['#ffd45e', '#ffffff', '#ff8a3c'] : ['#4fd0c0', '#ffe7a6', '#ffffff']));
      along(f, 0.625, 0.42, (x, y, i) => { if (i % 2) diya(c, x, y - 0.02, 0.13); else for (const k of [-0.12, 0, 0.12]) disc(c, x + k, y - 0.05, 0.022, '#ffe7a6'); });
      if (f.f.kind === 'double' && side(f)) for (const z of [4.3, 3.4, -1.7, -2.6, -3.5, -4.4]) kolam(c, f.X(z), f.Y(f.mid), 0.17, ['#ffd45e', '#ffffff', '#ff8a3c']);
    },
  },
  raya: {
    name: 'Selamat Jalan', note: 'Ketupat weave and songket gold. Kuih not included.', kinds: all, base: '#0c6b52', ink: '#fbe9b0', heart: '#f4c64f', line: 0xe9c25a, plate: '#0c6b52', ad: 'mama',
    draw(c, f) {
      if (f.id === 'T') return; rect(c, f, -1, 0.5, '#084a3a'); const n = Math.round(f.w / 0.24), q = f.w / n;
      for (let i = 0; i < n; i++) { const x = (i + 0.5) * q, y = f.Y(0.41); poly(c, [x, y - 0.085, x + q * 0.42, y, x, y + 0.085, x - q * 0.42, y], '#e0b548'); poly(c, [x, y - 0.04, x + q * 0.2, y, x, y + 0.04, x - q * 0.2, y], '#084a3a'); }
      rect(c, f, 0.505, 0.52, '#e0b548'); along(f, 1.3, f.skirtTop - 0.32, (x, y, i) => { if (i % 2) ketupat(c, x, y, 0.27, '#f6dc83', '#3fa56c'); else { disc(c, x, y + 0.03, 0.2, '#f4c64f'); disc(c, x + 0.075, y, 0.17, '#0c6b52'); star(c, x + 0.1, y + 0.01, 0.075, 5, 0.42, '#f4c64f'); } });
      if (f.f.kind === 'double' && side(f)) for (const z of [4.3, 3.4, -1.7, -2.6, -3.5, -4.4]) ketupat(c, f.X(z), f.Y(f.mid) - 0.04, 0.17, '#f6dc83', '#3fa56c');
    },
  },
  xmas: {
    name: 'Orchard Lights', note: 'Snow, in 31 degrees.', kinds: all, base: '#8a0512', ink: '#ffffff', heart: '#ffd44d', line: 0xffffff, plate: '#8a0512', ad: 'tauhuay',
    draw(c, f) {
      if (f.id === 'T') return; along(f, 0.85, f.skirtTop - 0.2, (x, y, i) => flake(c, x, y + (i % 2) * 0.16, i % 3 ? 0.08 : 0.13, 'rgba(255,255,255,.88)'));
      c.fillStyle = '#f4f7f8'; c.beginPath(); c.moveTo(-0.3, f.h + 0.2); for (let x = -0.3; x <= f.w + 0.3; x += 0.1) c.lineTo(x, f.Y(0.47 + 0.05 * Math.sin(x * 2.1) + 0.03 * Math.sin(x * 5.3))); c.lineTo(f.w + 0.3, f.h + 0.2); c.fill();
      along(f, 1.1, 0.42, (x, y, i) => pine(c, x, y, i % 2 ? 0.2 : 0.27, i % 2 ? '#1f7a4a' : '#14593a')); if (f.f.kind === 'double' && side(f)) for (const z of [4.3, 3.5, -1.7, -2.5, -3.3, -4.1]) flake(c, f.X(z), f.Y(f.mid), 0.15, '#fff');
    },
  },
  kopi: {
    name: 'Kopitiam', note: 'Cream, brown and floor tiles. Siew dai please.', kinds: all, base: '#efe3c6', ink: '#4a2413', heart: '#2f7a4c', line: 0x4a2413, plate: '#efe3c6', door: '#5a2d18', ad: 'kopi',
    draw(c, f) {
      if (f.id === 'T') return; rect(c, f, -1, f.skirtTop - 0.12, '#5a2d18'); rect(c, f, f.skirtTop - 0.12, f.skirtTop - 0.085, '#efe3c6');
      const n = Math.round(f.w / 0.14), q = f.w / n; for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#2f7a4c' : '#efe3c6'; c.fillRect(i * q, f.Y(0.27 + (j + 1) * 0.1), q + 0.01, 0.1); } rect(c, f, 0.47, 0.485, '#efe3c6');
      along(f, 1.25, 0.58, (x, y) => cup(c, x, y, 0.24)); if (f.f.kind === 'double' && side(f)) for (const z of [4.3, 3.5, -1.8, -2.7, -3.6, -4.5]) { disc(c, f.X(z), f.Y(f.mid), 0.2, '#5a2d18'); cup(c, f.X(z), f.Y(f.mid - 0.09), 0.17); }
    },
  },
};

// ---- where each face sits in the wrap (pixels of a 1024 sheet)
const S = 1024, K1 = 84, K2 = 56;
export const tex2 = (cv: HTMLCanvasElement, srgb = true) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const canvas = makeCanvas;

/** Texture coordinate of a body point. n = its normal decides which picture it takes. */
export function wrapUv(f: Form, seg: Seg, p: V3, n: V3): [number, number] {
  if (n[1] > 0.75) return [(4 + 146 * 2 + 8 + (f.zF - p[2]) * K2) / S, 1 - (772 + (p[0] + 1.3) * K2) / S];
  if (seg === 'L' || seg === 'R' || Math.abs(n[0]) > 0.72) { const l = p[0] > 0; return [(4 + (l ? f.zF - p[2] : p[2] - f.zR) * K1) / S, 1 - ((l ? 0 : 384) + 380 - p[1] * K1) / S]; }
  const l = n[2] > 0; return [((l ? 4 : 154) + (1.3 + (l ? p[0] : -p[0])) * K2) / S, 1 - (1022 - p[1] * K2) / S];
}

/** Middle of the plain door-colour swatch in the wrap. */
export const DOOR_UV: [number, number] = [992 / S, 1 - 992 / S];

export function paintLivery(cv: HTMLCanvasElement, id: LiveryId, f: Form) {
  const c = cv.getContext('2d')!, L = LIVERIES[id], k = cv.width / S, h1 = 380 / K1, h2 = 250 / K2, len = f.zF - f.zR;
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = L.base; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = L.door ?? L.base; c.fillRect(960 * k, 960 * k, 64 * k, 64 * k); if (!L.draw) return;
  const mid = f.kind === 'double' ? (f.bandTop + f.upBelt) / 2 : f.bandTop + 0.07, skirtTop = f.belt;
  const go = (id2: Face['id'], x: number, y: number, s: number, w: number, h: number, X: Face['X']) => { c.save(); c.setTransform(k, 0, 0, k, 0, 0); c.beginPath(); c.rect(x - 4, y, w * s + 8, h * s + 4); c.clip(); c.setTransform(k * s, 0, 0, k * s, k * x, k * y); L.draw!(c, { id: id2, w, h, X, Y: (q) => h - q, f, mid, skirtTop }); if (L.plate) for (const [at, a, v, lw] of LOGOS[f.kind]) if (at === id2) plate(c, X(a), h - v, lw, L.plate, L.heart); c.restore(); };
  go('L', 4, 0, K1, len, h1, (z) => f.zF - z); go('R', 4, 384, K1, len, h1, (z) => z - f.zR);
  go('F', 4, 772, K2, 2.6, h2, (x) => 1.3 + x); go('B', 154, 772, K2, 2.6, h2, (x) => 1.3 - x); go('T', 304, 772, K2, len, 2.6, (z) => f.zF - z);
}

// ---- stickers. name -> [x, y, w, h] on a 1024 sheet
export const DECALS = {
  logo: [0, 0, 640, 160], small: [644, 0, 380, 95], ad: [0, 168, 1024, 140], plate: [0, 316, 256, 64], give: [264, 316, 300, 128], exit: [572, 316, 200, 72], limit: [780, 316, 72, 72], wheel: [860, 316, 72, 72], durian: [940, 316, 72, 72],
  louvre: [0, 450, 300, 200], fleet: [312, 450, 128, 40], load: [312, 496, 200, 64], enter: [312, 568, 160, 44], out: [480, 568, 160, 44], tap: [520, 450, 100, 110], flap: [648, 450, 128, 128], hatch: [784, 450, 128, 128], tick: [920, 450, 90, 128],
  joint: [664, 104, 40, 40], black: [712, 104, 40, 40], white: [760, 104, 40, 40], shade: [0, 660, 512, 256], grille: [520, 660, 500, 120], old: [520, 788, 500, 120], vent: [0, 920, 240, 100], how: [520, 916, 440, 100],
} as const;
export type DecalName = keyof typeof DECALS;
export const decalUv = (n: DecalName): [number, number, number, number] => { const [x, y, w, h] = DECALS[n]; return [(x + 1) / S, 1 - (y + h - 1) / S, (x + w - 1) / S, 1 - (y + 1) / S]; };

export function paintDecals(cv: HTMLCanvasElement, id: LiveryId, f: Form) {
  const c = cv.getContext('2d')!, L = LIVERIES[id], k = cv.width / S; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  const at = (n: DecalName, fn: (w: number, h: number) => void) => { const [x, y, w, h] = DECALS[n]; c.save(); c.setTransform(k, 0, 0, k, k * x, k * y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); fn(w, h); c.restore(); };
  const plain = (n: DecalName, col: string) => at(n, (w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); });
  const round = (x: number, y: number, w: number, h: number, r: number, col: string) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const mark = (w: number, h: number) => { // BAS (bubble) LAH
    c.font = '900 100px "Trebuchet MS","DejaVu Sans",sans-serif'; const s = Math.min(h * 1.08, (w * 0.385 * 100) / Math.max(c.measureText('BAS').width, c.measureText('LAH').width)); word(c, 'BAS', w * 0.395, h * 0.5, s, L.ink, '900', 'right'); word(c, 'LAH', w * 0.605, h * 0.5, s, L.ink, '900', 'left');
    // a red speech bubble that is also a bus face
    c.save(); c.translate(w * 0.5, h * 0.48); c.scale(h * 0.0088, h * 0.0088); c.fillStyle = L.heart; c.beginPath(); c.roundRect(-44, -44, 88, 78, 26); c.fill(); poly(c, [-22, 28, 6, 28, -26, 54], L.heart); c.fillStyle = L.base; c.beginPath(); c.roundRect(-30, -28, 60, 26, 8); c.fill(); disc(c, -26, 16, 6.5, L.base); disc(c, 26, 16, 6.5, L.base); c.restore();
  };
  at('logo', mark); at('small', mark);
  at('ad', (w, h) => {
    const kopi = L.ad === 'kopi', tau = L.ad === 'tauhuay';
    c.fillStyle = kopi ? '#7a3416' : tau ? '#f6e7bd' : '#1a6f86'; c.fillRect(0, 0, w, h);
    if (kopi) { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#8c3f1c' : '#6d2d12'; c.beginPath(); c.moveTo(150, h / 2); c.arc(150, h / 2, 1100, (i / 16) * TAU, ((i + 1) / 16) * TAU); c.fill(); } cup(c, 96, 118, 86); c.strokeStyle = 'rgba(255,244,220,.55)'; c.lineWidth = 4; for (const d of [-16, 6, 26]) { c.beginPath(); c.moveTo(92 + d, 28); c.bezierCurveTo(80 + d, 18, 104 + d, 12, 92 + d, 2); c.stroke(); } word(c, 'AH HUAT KOPI', 200, 50, 74, '#ffe9b5', '900', 'left', 640); word(c, 'Sock-pulled since 1965. Can wake up, can fight.', 202, 108, 27, '#ffd27a', '700', 'left', 640); round(872, 26, 130, 88, 12, '#f4c64f'); word(c, 'KOSONG', 937, 54, 30, '#4a2413'); word(c, '$1.30', 937, 88, 40, '#b3201b'); }
    else if (tau) { round(20, 88, 190, 40, 20, '#cfe3ea'); c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(115, 76, 92, 26, 0, 0, TAU); c.fill(); c.fillStyle = '#e8c06a'; c.beginPath(); c.ellipse(118, 72, 62, 14, 0, 0, TAU); c.fill(); word(c, 'MDM GOH TAU HUAY', 240, 50, 68, '#8d2c1f', '900', 'left', 640); word(c, 'So smooth, your boss also jealous.', 242, 106, 36, '#4b6b3a', '700', 'left', 640); round(890, 24, 112, 92, 46, '#e2574c'); word(c, 'HOT', 946, 54, 30, '#fff'); word(c, 'or COLD', 946, 84, 24, '#fff'); }
    else { for (let i = 0; i < 26; i++) { c.fillStyle = ['#f4c64f', '#e2574c', '#8bc34a', '#f4f0e4', '#f08a35'][i % 5]; c.beginPath(); c.roundRect(12 + (i % 9) * 22, 14 + Math.floor(i / 9) * 38, 18, 32, 4); c.fill(); } word(c, 'UNCLE RAJU MAMA SHOP', 232, 50, 62, '#fff4d0', '900', 'left', 640); word(c, 'Got everything. Except change for $50.', 234, 106, 30, '#bfe9ee', '700', 'left', 640); round(900, 30, 104, 80, 10, '#f4c64f'); word(c, '24', 952, 56, 46, '#1a6f86'); word(c, 'HOURS', 952, 92, 24, '#1a6f86'); }
    c.strokeStyle = '#c9cdcd'; c.lineWidth = 10; c.strokeRect(0, 0, w, h);
  });
  at('plate', (w, h) => { const old = f.kind === 'retro'; round(0, 0, w, h, 8, old ? '#101010' : '#f2f2ea'); c.strokeStyle = old ? '#d8d8d0' : '#222'; c.lineWidth = 3; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 6); c.stroke(); word(c, f.kind === 'double' ? 'SG 8106 L' : f.kind === 'single' ? 'SG 1965 T' : 'SBL 88 K', w / 2, h / 2 + 1, 46, old ? '#f0f0e8' : '#141414', '700'); });
  at('give', (w, h) => { round(0, 0, w, h, 10, '#ffd21f'); poly(c, [16, 24, 112, 24, 64, 108], '#d3121c'); poly(c, [36, 36, 92, 36, 64, 86], '#ffffff'); word(c, 'GIVE WAY', 206, 38, 34, '#141414', '900', 'center', 168); word(c, 'TO BUSES', 206, 74, 34, '#141414', '900', 'center', 168); word(c, 'Thank you ah', 206, 106, 21, '#141414', '700'); });
  at('exit', (w, h) => { round(0, 0, w, h, 6, '#0f8a4a'); word(c, 'EMERGENCY', w / 2, 24, 27, '#fff'); word(c, 'EXIT', w / 2, 51, 27, '#fff'); });
  at('limit', (w) => { disc(c, w / 2, w / 2, 35, '#d3121c'); disc(c, w / 2, w / 2, 27, '#fff'); word(c, '60', w / 2, w / 2, 33, '#141414'); });
  at('wheel', (w) => { round(0, 0, w, w, 8, '#1f5fb0'); c.strokeStyle = '#fff'; c.lineWidth = 5; c.lineCap = 'round'; disc(c, 32, 15, 5.5, '#fff'); c.beginPath(); c.moveTo(32, 24); c.lineTo(33, 41); c.lineTo(48, 41); c.lineTo(55, 56); c.stroke(); c.beginPath(); c.arc(32, 47, 14, 0.2, 4.0); c.stroke(); });
  at('durian', (w) => { disc(c, w / 2, w / 2, 35, '#d3121c'); disc(c, w / 2, w / 2, 28, '#fff'); star(c, w / 2, w / 2 + 2, 21, 14, 0.78, '#6d7a22'); c.fillStyle = '#6d5a22'; c.fillRect(w / 2 - 2.5, 9, 5, 10); c.strokeStyle = '#d3121c'; c.lineWidth = 7; c.beginPath(); c.moveTo(14, 14); c.lineTo(w - 14, w - 14); c.stroke(); });
  at('louvre', (w, h) => { round(0, 0, w, h, 8, '#0c0e0d'); for (let y = 10; y < h - 8; y += 16) { c.fillStyle = '#3a3f3d'; c.fillRect(10, y, w - 20, 3); c.fillStyle = '#1c1f1e'; c.fillRect(10, y + 3, w - 20, 5); } });
  at('grille', (w, h) => { round(0, 0, w, h, 18, '#0b0d0d'); c.strokeStyle = '#2b302f'; c.lineWidth = 3; for (let x = -h; x < w; x += 14) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + h, h); c.moveTo(x + h, 0); c.lineTo(x, h); c.stroke(); } c.strokeStyle = '#050606'; c.lineWidth = 8; c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, 18); c.stroke(); });
  at('old', (w, h) => { round(0, 0, w, h, 10, '#17191a'); for (let y = 12; y < h - 8; y += 18) { c.fillStyle = '#c6cacb'; c.fillRect(12, y, w - 24, 7); c.fillStyle = '#7d8385'; c.fillRect(12, y + 7, w - 24, 3); } });
  at('vent', (w, h) => { round(0, 0, w, h, 14, 'rgba(8,10,10,.9)'); c.fillStyle = '#4a504e'; for (let x = 14; x < w - 12; x += 15) c.fillRect(x, 12, 6, h - 24); });
  at('how', (w, h) => { round(0, 0, w, h, 8, '#f7f7f2'); word(c, 'HOW IS MY DRIVING?', w / 2, 32, 36, '#c9151e', '900', 'center', 410); word(c, 'Call 1800-BAS-LAH, but nicely', w / 2, 74, 25, '#141414', '700', 'center', 410); });
  const own = f.kind === 'retro' ? '#f6f1e4' : L.ink;
  at('fleet', (w, h) => word(c, f.kind === 'double' ? '8106' : f.kind === 'single' ? '1965' : '88', w / 2, h / 2, 34, own, '700'));
  at('load', (w) => { word(c, f.kind === 'double' ? 'SEATED 80' : f.kind === 'single' ? 'SEATED 34' : 'SEATED 40', w / 2, 18, 22, own, '700'); word(c, f.kind === 'retro' ? 'STANDING 25' : 'STANDING 50', w / 2, 44, 22, own, '700'); });
  at('enter', (w, h) => { round(0, 0, w, h, 6, '#f7f7f2'); word(c, 'ENTRANCE', w / 2, h / 2, 26, '#0f6a3b'); }); at('out', (w, h) => { round(0, 0, w, h, 6, '#f7f7f2'); word(c, 'EXIT ONLY', w / 2, h / 2, 26, '#c9151e'); });
  at('tap', (w, h) => { round(0, 0, w, h, 8, '#1d4f9e'); word(c, 'TAP', w / 2, 24, 30, '#fff'); word(c, 'IN & OUT', w / 2, 50, 18, '#ffd44d'); round(22, 64, 56, 34, 5, '#fff'); round(28, 72, 14, 10, 2, '#f4c64f'); });
  const edge = (x: number, y: number, w: number, h: number, r: number) => { c.strokeStyle = 'rgba(6,14,8,.62)'; c.lineWidth = 3; c.beginPath(); c.roundRect(x, y, w, h, r); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x + 2.5, y + 2.5, w - 5, h - 5, r); c.stroke(); };
  at('flap', (w, h) => { edge(6, 6, w - 12, h - 12, 12); disc(c, w * 0.8, h * 0.5, 7, 'rgba(6,14,8,.6)'); }); at('hatch', (w, h) => { edge(4, 4, w - 8, h - 8, 4); for (const x of [18, w - 18]) { c.fillStyle = 'rgba(6,14,8,.5)'; c.fillRect(x - 6, h - 18, 12, 5); } });
  at('tick', (w) => { word(c, 'NO', w / 2, 24, 26, '#fff'); word(c, 'SMOKING', w / 2, 50, 17, '#fff'); word(c, 'FINE $1000', w / 2, 72, 14, '#ffd44d'); });
  plain('joint', 'rgba(4,12,6,.55)'); plain('black', '#0a0b0b'); plain('white', '#f4f4f0');
  at('shade', (w, h) => { const s = 32; for (let i = 0; i < s; i++) { const t = i / (s - 1); c.fillStyle = `rgba(0,0,0,${0.085 * (0.3 + t)})`; const mx = 6 + t * w * 0.11, my = 6 + t * h * 0.24; c.beginPath(); c.roundRect(mx, my, w - mx * 2, h - my * 2, (1 - t) * 60 + 8); c.fill(); } });
}

// ---- blinds
const FONT: Record<string, string> = { ' ': '0000000000', '!': '00005F0000', '&': '3649562050', "'": '0008070300', '(': '001C224100', ')': '0041221C00', '+': '08083E0808', ',': '0080703000', '-': '0808080808', '.': '0000606000', '/': '2010080402', '0': '3E5149453E', '1': '00427F4000', '2': '7249494946', '3': '2141494D33', '4': '1814127F10', '5': '2745454539', '6': '3C4A494931', '7': '4121110907', '8': '3649494936', '9': '464949291E', A: '7C1211127C', B: '7F49494936', C: '3E41414122', D: '7F4141413E', E: '7F49494941', F: '7F09090901', G: '3E41415173', H: '7F0808087F', I: '00417F4100', J: '2040413F01', K: '7F08142241', L: '7F40404040', M: '7F021C027F', N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E', R: '7F09192946', S: '2649494932', T: '03017F0103', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463', Y: '0304780403', Z: '6159494D43' };
/** Blind sheet in dots. Kerb side and back carry only the number. */
export const BLIND = { w: 160, h: 48, front: [0, 0, 160, 28], side: [0, 28, 48, 20], rear: [48, 28, 48, 20] } as const;
export const blindUv = (n: 'front' | 'side' | 'rear'): [number, number, number, number] => { const [x, y, w, h] = BLIND[n]; return [x / BLIND.w, 1 - (y + h) / BLIND.h, (x + w) / BLIND.w, 1 - y / BLIND.h]; };

export function paintBlind(cv: HTMLCanvasElement, led: boolean, service: string, dest: string) {
  const c = cv.getContext('2d')!, k = cv.width / BLIND.w; c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = led ? '#000' : '#0b0b0b'; c.fillRect(0, 0, BLIND.w, BLIND.h);
  service = service.toUpperCase(); dest = dest.toUpperCase();
  const boxes = (['front', 'side', 'rear'] as const).map((n) => BLIND[n]);
  if (!led) {
    // painted cloth roll: number in its own window, place name beside it
    const t = (s: string, x: number, y: number, h: number, max: number, col: string) => { c.save(); c.translate(x, y); c.font = '700 20px "Arial Narrow","Liberation Sans Narrow","DejaVu Sans Condensed",sans-serif'; const q = Math.min(h / 20, max / c.measureText(s).width); c.scale(q, h / 20); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, 0, 1); c.restore(); };
    for (const [i, b] of boxes.entries()) { const [x, y, w, h] = b; if (i) { t(service, x + w / 2, y + h / 2, h * 0.86, w * 0.86, '#f6f0dc'); continue; } const nw = w * 0.26; t(service, x + nw / 2 + 1, y + h / 2, h * 0.88, nw * 0.84, '#ffd84a'); t(dest, x + nw + (w - nw) / 2, y + h / 2, h * 0.6, (w - nw) * 0.9, '#f6f0dc'); c.fillStyle = '#3a3a36'; c.fillRect(x + nw, y, 0.8, h); }
    return;
  }
  c.fillStyle = '#fff';
  const put = (s: string, x: number, y: number, sx: number, rows: number[], bold = false) => { for (const ch of s) { const g = FONT[ch] ?? FONT[' ']; for (let i = 0; i < 5; i++) { const b = parseInt(g.slice(i * 2, i * 2 + 2), 16); rows.forEach((r, j) => { if (b & (1 << r)) c.fillRect(x + i * sx, y + j, sx + (bold ? 1 : 0), 1); }); } x += 5 * sx + (sx > 1 ? sx : 1) + (bold ? 1 : 0); } };
  const rep = (n: number) => [0, 1, 2, 3, 4, 5, 6].flatMap((r) => new Array<number>(n).fill(r)), TALL = [0, 1, 2, 2, 3, 4, 4, 5, 6], wide = (s: string, sx: number, b = 0) => s.length * (5 * sx + (sx > 1 ? sx : 1) + b) - (sx > 1 ? sx : 1);
  for (const [x, y, w, h] of [BLIND.side, BLIND.rear]) { const z = service.length > 3 ? 1 : 2; put(service, x + Math.round((w - wide(service, z)) / 2), y + ((h - z * 7) >> 1), z, rep(z), z === 2); }
  {
    const [x, y, w, h] = BLIND.front, nw = wide(service, 3), room = w - nw - 7; put(service, x + w - nw - 2, y + ((h - 21) >> 1), 3, rep(3));
    if (wide(dest, 2) <= room) return put(dest, x + 2 + ((room - wide(dest, 2)) >> 1), y + ((h - 14) >> 1), 2, rep(2));
    if (wide(dest, 1, 1) <= room) return put(dest, x + 2 + ((room - wide(dest, 1, 1)) >> 1), y + ((h - 14) >> 1), 1, rep(2), true);
    const words = dest.split(' '); let cut = words.length, best = 1e9; for (let i = 1; i <= words.length; i++) { const m = Math.max(wide(words.slice(0, i).join(' '), 1), wide(words.slice(i).join(' '), 1)); if (m < best) { best = m; cut = i; } }
    const lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].filter(Boolean), bold = Math.max(...lines.map((s) => wide(s, 1, 1))) <= room, y0 = y + ((h - lines.length * 12 + 3) >> 1);
    lines.forEach((s, i) => put(s.slice(0, Math.floor((room + 1) / (bold ? 7 : 6))), x + 2, y0 + i * 12, 1, TALL, bold));
  }
}

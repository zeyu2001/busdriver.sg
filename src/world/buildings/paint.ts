// Paints every facade layer on a canvas at start-up. Main thread only.
// Drawing space is 256 x 256 per cell, y down. Each fill goes to a colour canvas and to a code canvas that ends up in alpha:
//   PAINT = takes the building's paint, RAW = keeps its own colour, CURT = lit cloth behind glass, GLASS = see-through and shiny.
import { rng } from '../../core/shared';
import { makeCanvas } from '../canvas';
import { FRONTS, ROOMS } from './goods';
import { GLYPHS, LAYERS, type Layer } from './styles';

type C2 = CanvasRenderingContext2D;
const PAINT = 255, RAW = 128, CURT = 64, GLASS = 0, W = 256;
export class Pen {
  constructor(public c: C2, public m: C2, public r: () => number) {}
  private k(v: number) { this.m.fillStyle = this.m.strokeStyle = `rgb(${v},${v},${v})`; }
  /** filled rectangle */
  b(x: number, y: number, w: number, h: number, col: string, k = PAINT): this { this.c.fillStyle = col; this.c.fillRect(x, y, w, h); this.k(k); this.m.fillRect(x, y, w, h); return this; }
  /** any filled path */
  p(f: (c: C2) => void, col: string, k = PAINT): this { this.k(k); this.c.fillStyle = col; for (const c of [this.c, this.m]) { c.beginPath(); f(c); c.fill(); } return this; }
  /** stroked path */
  l(f: (c: C2) => void, col: string, w: number, k = PAINT): this { this.k(k); this.c.strokeStyle = col; for (const c of [this.c, this.m]) { c.lineWidth = w; c.beginPath(); f(c); c.stroke(); } return this; }
  /** soft dark (or light) band, colour only: from alpha a0 to a1 downwards, or sideways */
  s(x: number, y: number, w: number, h: number, a0: number, a1: number, side = false, rgb = '0,0,0'): this { const g = side ? this.c.createLinearGradient(x, 0, x + w, 0) : this.c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `rgba(${rgb},${a0})`); g.addColorStop(1, `rgba(${rgb},${a1})`); this.c.fillStyle = g; this.c.fillRect(x, y, w, h); return this; }
  /** raised frame round a hole: light top-left, dark bottom-right */
  frame(x: number, y: number, w: number, h: number, t: number, col: string, k = PAINT): this { this.b(x - t, y - t, w + 2 * t, h + 2 * t, col, k); this.s(x - t, y + h + t - 2, w + 2 * t, 2, 0.35, 0.35); this.s(x + w + t - 2, y - t, 2, h + 2 * t, 0.2, 0.2); this.s(x - t - 3, y - t, 3, h + 2 * t, 0, 0.16, true); this.s(x - t, y + h + t, w + 2 * t, 7, 0.3, 0); return this; }
  text(t: string, x: number, y: number, size: number, col: string, k = RAW, font = '800', align: CanvasTextAlign = 'center', maxW?: number): this { this.k(k); for (const c of [this.c, this.m]) { c.font = `${font} ${size}px "Noto Sans CJK SC","PingFang SC","Microsoft YaHei",Arial,sans-serif`; c.textAlign = align; c.textBaseline = 'middle'; } this.c.fillStyle = col; this.c.fillText(t, x, y, maxW); this.m.fillText(t, x, y, maxW); return this; }
  /** vertical dirt runs */
  runs(n: number, a: number, y0 = 0, len = 120): this { for (let i = 0; i < n; i++) { const x = this.r() * W, w = 2 + this.r() * 9; this.s(x, y0, w, len * (0.4 + this.r()), a * this.r(), 0); } return this; }
}
const g = (v: number) => { const n = Math.round(v * 255); return `rgb(${n},${n},${n})`; };
const hsl = (h: number, s: number, l: number) => `hsl(${h},${s}%,${l}%)`;

/** two leaves of louvred shutter */
function leaf(p: Pen, x: number, w: number, y = 0, h = W, split = 0.56): void {
  p.b(x, y, w, h, g(0.93)); const st = Math.max(7, w * 0.11);
  for (const [a, b] of [[y + 9, y + h * split - 5], [y + h * split + 5, y + h - 11]]) { p.b(x + st, a, w - 2 * st, b - a, g(0.6)); for (let k = a; k < b - 3; k += 8.4) p.b(x + st, k, w - 2 * st, 5, g(1)).s(x + st, k + 4, w - 2 * st, 4.4, 0.25, 0.62); }
  p.s(x, y, 2, h, 0.25, 0.25).s(x + w - 2.5, y, 2.5, h, 0.4, 0.4).s(x, y + h - 3, w, 3, 0.4, 0.4);
}
/** a dim room behind plain glass, with or without curtains */
function dim(p: Pen, x: number, y: number, w: number, h: number, curtain = 0, tone = '#d9cdb4'): void {
  p.b(x, y, w, h, '#2c3840', GLASS); p.s(x, y, w, h * 0.5, 0.45, 0); p.s(x, y + h * 0.4, w, h * 0.6, 0, 0.3, false, '150,175,190');
  if (curtain > 0) for (const [a, b] of [[x, w * curtain], [x + w * (1 - curtain), w * curtain]]) { p.b(a, y, b, h, tone, CURT); for (let k = a; k < a + b; k += 9) p.s(k, y, 5, h, 0.28, 0, true); p.s(a, y, b, 14, 0.4, 0); }
}
function slide(p: Pen, n: number, frame: string, curtain: number, tone: string, grille: boolean): void {
  p.b(0, 0, W, W, frame, RAW); const w = (W - 8) / n;
  for (let i = 0; i < n; i++) { dim(p, 8 + i * w, 9, w - 8, W - 20, i % 2 ? 0 : curtain, tone); p.s(8 + i * w, 9, 3, W - 20, 0.5, 0, true); }
  if (grille) { for (let x = 14; x < W; x += 17) p.b(x, 9, 2.6, W - 20, '#e8e8e4', RAW); for (const y of [60, 128, 196]) p.b(6, y, W - 12, 3, '#e8e8e4', RAW); }
  p.s(0, 0, W, 9, 0.35, 0.1).b(0, W - 9, W, 9, frame, RAW);
}
const plaster = (p: Pen, v = 1) => { p.b(0, 0, W, W, g(v)); for (let i = 0; i < 26; i++) { const x = p.r() * W, y = p.r() * W, s = 20 + p.r() * 60; p.s(x - s, y, s * 2, s * 0.8, 0.012, 0); } };
/** arch of an ellipse sitting on y */
const arch = (cx: number, y: number, rx: number, ry: number) => (c: C2) => { c.moveTo(cx - rx, y); c.ellipse(cx, y, rx, ry, 0, Math.PI, 0); c.closePath(); };
function goods(p: Pen, x: number, y: number, w: number, h: number, hues: number[], sw = 10): void { for (let k = x; k < x + w - 3;) { const q = sw * (0.6 + p.r() * 0.9), v = h * (0.55 + p.r() * 0.42); p.b(k, y + h - v, Math.min(q, x + w - k), v, hsl(hues[Math.floor(p.r() * hues.length)], 55 + p.r() * 35, 38 + p.r() * 34), RAW); p.b(k + 1, y + h - v * 0.6, Math.min(q, x + w - k) - 2, v * 0.24, hsl(45, 40, 88), RAW); p.s(k, y + h - v, 1.5, v, 0.45, 0.45); k += q; } }
function people(p: Pen, x: number, y: number, h: number, shirt: string): void { p.b(x - h * 0.13, y - h * 0.8, h * 0.26, h * 0.42, shirt, RAW).b(x - h * 0.11, y - h * 0.4, h * 0.22, h * 0.4, '#2c2f38', RAW).p((c) => c.arc(x, y - h * 0.89, h * 0.085, 0, 7), '#8a5f45', RAW); }

const PAINTERS: Record<Layer, (p: Pen) => void> = {
  ...ROOMS, ...FRONTS,
  noise: () => {}, glyphs: () => {},
  o_plain: (p) => plaster(p),
  o_trim: (p) => { plaster(p); p.b(0, 0, W, 34, g(1)).s(0, 34, W, 16, 0.42, 0).s(0, 196, W, 5, 0.3, 0.05).b(0, 201, W, 22, g(1)).s(0, 223, W, 12, 0.35, 0); for (let x = 6; x < W; x += 20) { p.b(x, 52, 11, 26, g(1)).s(x + 11, 54, 5, 26, 0.28, 0, true).s(x, 78, 11, 6, 0.3, 0); } },
  o_end: (p) => { plaster(p, 0.99); p.s(0, 248, W, 3, 0.2, 0.2).s(0, 251, W, 5, 0.06, 0).s(0, 0, 2.5, W, 0.12, 0.12); p.runs(5, 0.05); },
  o_conc: (p) => { plaster(p, 0.96); for (const y of [0, 128]) p.s(0, y, W, 2.5, 0.2, 0.2); p.s(0, 0, 2, W, 0.14, 0.14); for (const x of [40, 216]) for (const y of [40, 88, 168, 216]) p.p((c) => c.ellipse(x, y, 2.6, 2.6, 0, 0, 7), g(0.72)); p.runs(9, 0.08); },
  o_shA: (p) => {
    plaster(p); const cream = '#f4ecda';
    p.b(0, 0, W, 15, cream, RAW).s(0, 15, W, 9, 0.5, 0); for (let x = 3; x < W; x += 16) p.b(x, 17, 9, 9, cream, RAW).s(x, 26, 9, 4, 0.3, 0);
    for (const x of [0, 236]) { p.b(x, 28, 20, 195, g(1.0)).s(x === 0 ? 20 : 231, 28, 5, 195, x ? 0 : 0.28, x ? 0.22 : 0, true); for (let k = 4; k < 18; k += 5) p.s(x + k, 104, 1.8, 112, 0.18, 0.18); p.b(x, 84, 20, 7, cream, RAW).b(x, 94, 20, 5, cream, RAW).s(x, 99, 20, 5, 0.3, 0); }
    p.p(arch(128, 84, 96, 52), cream, RAW).s(60, 84, 136, 3, 0.2, 0); p.l((c) => c.ellipse(128, 84, 97, 53, 0, Math.PI, 0), 'rgba(60,40,30,.35)', 2.5, RAW); p.l((c) => c.ellipse(128, 84, 86, 45, 0, Math.PI, 0), 'rgba(60,40,30,.25)', 2, RAW);
    p.p(arch(128, 84, 77, 39), '#eee6d2', RAW); for (let i = 0; i < 6; i++) { const a = Math.PI + (i / 6) * Math.PI + 0.06, b = a + Math.PI / 6 - 0.12; p.p((c) => { c.moveTo(128 + Math.cos(a) * 18, 84 + Math.sin(a) * 9); c.ellipse(128, 84, 70, 35, 0, a, b); c.lineTo(128 + Math.cos(b) * 18, 84 + Math.sin(b) * 9); c.closePath(); }, ['#3f7d6e', '#c08a3c', '#3c6f8c'][i % 3], 40); }
    p.b(119, 27, 18, 20, cream, RAW).s(137, 27, 4, 20, 0.3, 0, true).s(119, 46, 18, 5, 0.35, 0);
    for (const k of [-1, 1]) p.l((c) => { c.moveTo(128 + k * 108, 40); c.quadraticCurveTo(128 + k * 92, 66, 128 + k * 62, 34); }, cream, 5, RAW).l((c) => { c.moveTo(128 + k * 108, 43.5); c.quadraticCurveTo(128 + k * 92, 69.5, 128 + k * 62, 37.5); }, 'rgba(0,0,0,.28)', 1.6, RAW);
    p.b(46, 84, 164, 140, cream, RAW).b(38, 220, 180, 7, cream, RAW).s(38, 227, 180, 6, 0.4, 0);
    for (let i = 0; i < 8; i++) { const x = i * 32, y = 233; p.b(x + 0.5, y, 31, 22, '#e9efe6', RAW).s(x, y, 1, 23, 0.3, 0.3); const c0 = '#c4567a', c1 = '#3f8f78'; p.p((c) => c.ellipse(x + 16, y + 11, 8, 5.4, 0, 0, 7), c0, RAW).p((c) => c.ellipse(x + 16, y + 11, 3.4, 2.2, 0, 0, 7), '#f1cf6a', RAW); for (const [a, b] of [[3, 3], [29, 3], [3, 19], [29, 19]]) p.p((c) => c.ellipse(x + a, y + b, 4, 2.6, 0, 0, 7), c1, RAW); }
  },
  o_shB: (p) => {
    plaster(p); const w = '#f1ead9'; p.b(0, 0, W, 9, w, RAW).s(0, 9, W, 9, 0.42, 0).b(0, 240, W, 8, w, RAW).s(0, 248, W, 7, 0.36, 0);
    for (const x of [0, 243]) p.b(x, 18, 13, 222, g(1)).s(x ? 239 : 13, 18, 4, 222, x ? 0 : 0.2, x ? 0.2 : 0, true);
    p.frame(43, 61, 170, 144, 7, w, RAW); p.b(30, 45, 196, 9, w, RAW).s(30, 54, 196, 8, 0.4, 0).b(34, 206, 188, 8, w, RAW).s(34, 214, 188, 9, 0.36, 0);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) p.p((c) => { const x = 98 + i * 15, y = 26 + j * 8; c.moveTo(x - 5, y); c.lineTo(x, y - 3); c.lineTo(x + 5, y); c.lineTo(x, y + 3); c.closePath(); }, '#4a4038', RAW);
  },
  o_shC: (p) => { plaster(p); for (const y of [12, 22, 32]) p.s(0, y, W, 3, 0.34, 0.04); p.b(0, 46, W, 12, '#efe9dc', RAW).s(0, 58, W, 16, 0.5, 0.05); p.b(6, 168, 244, 8, '#efe9dc', RAW).s(6, 176, 244, 12, 0.4, 0); for (const y of [196, 206, 216, 226]) p.s(0, y, W, 2.5, 0.26, 0.03); for (const x of [0, 247]) p.b(x, 58, 9, 112, g(1)); p.runs(6, 0.08, 60); },
  o_shBack: (p) => { plaster(p, 0.95); p.frame(61, 61, 133, 103, 5, g(0.88)); p.b(214, 0, 9, W, '#c7c4ba', RAW).s(223, 0, 6, W, 0.25, 0, true).s(214, 0, 3, W, 0.2, 0, true); for (const y of [40, 168]) p.b(211, y, 15, 5, '#8f8c84', RAW); p.b(232, 0, 4, W, '#9c9a92', RAW); p.runs(16, 0.18); p.s(0, 250, W, 3, 0.2, 0.2); },
  o_shopFr: (p) => { p.b(0, 0, W, W, g(0.97)); p.b(4, 6, 248, 30, '#5a4636', RAW); for (let x = 8; x < 248; x += 7) p.b(x, 9, 4, 24, '#93765a', RAW).s(x + 4, 9, 3, 24, 0.5, 0.5); p.s(0, 36, W, 11, 0.45, 0.1).s(0, 46, 6, 210, 0.3, 0, true).s(250, 46, 6, 210, 0, 0.3, true); },
  o_hdbCorr: (p) => { plaster(p); p.s(0, 20, W, 6, 0, 0.25); p.b(0, 153, W, 11, g(1)).s(0, 164, W, 8, 0.34, 0).s(0, 153, W, 1.5, 0.15, 0.1); p.s(0, 166, 2.5, 90, 0.22, 0.22); p.b(120, 236, 9, 8, '#7d7a72', RAW).s(119, 244, 11, 12, 0.3, 0.12); p.s(0, 249, W, 7, 0.26, 0.05); p.runs(8, 0.09, 166, 80); },
  o_hdbWin: (p) => { plaster(p); p.frame(36, 38, 184, 126, 6, g(1)); p.b(26, 166, 204, 9, g(1)).s(26, 175, 204, 14, 0.42, 0); for (const x of [84, 128, 172]) p.b(x - 5, 190, 10, 12, '#b9b9b2', RAW).p((c) => c.ellipse(x, 197, 3.4, 4.2, 0, 0, 7), '#2b2b2a', RAW).s(x - 5, 202, 10, 6, 0.3, 0); p.b(240, 0, 8, W, '#e3e0d6', RAW).s(248, 0, 6, W, 0.26, 0, true).b(238, 120, 12, 4, '#a5a39b', RAW); p.s(0, 250, W, 3, 0.16, 0.16); p.runs(7, 0.08, 175, 80); },
  o_hdbWin2: (p) => {
    plaster(p); p.frame(92, 38, 138, 116, 6, g(1)); p.frame(24, 44, 40, 62, 5, '#dedcd4', RAW); for (let y = 46; y < 104; y += 9) p.b(25, y, 38, 7, '#6f8c90', 30).s(25, y + 5, 38, 4, 0.5, 0.7);
    p.b(96, 232, 116, 7, g(0.94)).s(96, 239, 116, 11, 0.4, 0); p.b(108, 178, 90, 54, '#dcdbd2', RAW).s(198, 180, 7, 54, 0.3, 0, true).p((c) => c.ellipse(140, 205, 21, 21, 0, 0, 7), '#4b4e4e', RAW); for (let i = 1; i < 4; i++) p.l((c) => c.ellipse(140, 205, i * 6, i * 6, 0, 0, 7), '#a9aba6', 1.4, RAW); for (let y = 186; y < 228; y += 6) p.b(170, y, 22, 2.5, '#9a9b95', RAW);
    p.b(70, 0, 8, W, '#e3e0d6', RAW).s(78, 0, 6, W, 0.24, 0, true); p.s(0, 250, W, 3, 0.16, 0.16); p.runs(8, 0.1, 160, 90);
  },
  o_balc: (p) => { plaster(p); p.b(0, 0, W, 18, g(0.98)).s(0, 12, W, 6, 0, 0.3); p.b(0, 235, W, 21, g(1)).s(0, 252, W, 4, 0.3, 0.3).s(0, 233, W, 3, 0.2, 0.2); },
  o_condoWin: (p) => { plaster(p); p.frame(26, 36, 204, 164, 5, g(0.9)); p.s(0, 222, W, 3, 0.3, 0.3).s(0, 225, W, 6, 0.1, 0); p.s(0, 0, 2.5, W, 0.2, 0.2); },
  o_curtA: (p) => { p.b(0, 0, W, W, '#8f9698', GLASS); p.b(0, 190, W, 66, '#5d6568', GLASS); for (const y of [0, 186, 250]) p.b(0, y, W, 5, '#cfd5d6', RAW).s(0, y + 5, W, 3, 0.5, 0.1); for (const x of [0, 249]) p.b(x, 0, 7, W, '#d6dbdc', RAW); p.s(7, 0, 4, W, 0.5, 0, true); },
  o_curtB: (p) => { p.b(0, 0, W, W, '#3a4144', RAW); p.s(0, 0, W, 3, 0.4, 0.4); },
  o_stone: (p) => { p.b(0, 0, W, W, g(0.97)); for (let i = 0; i < 900; i++) p.c.fillStyle = `rgba(${p.r() < 0.5 ? '0,0,0' : '255,255,255'},.10)`, p.c.fillRect(p.r() * W, p.r() * W, 2, 2); for (const y of [0, 128, 209]) p.s(0, y, W, 2.5, 0.38, 0.38); for (const x of [0, 128]) p.s(x, 209, 2.5, 47, 0.38, 0.38); p.s(0, 0, 2.5, W, 0.38, 0.38); p.s(38, 208, 180, 8, 0.32, 0); },
  o_brise: (p) => { plaster(p, 0.97); p.s(0, 0, W, 3, 0.25, 0.25).b(0, 236, W, 20, g(1)).s(0, 253, W, 3, 0.35, 0.35); p.b(0, 0, 14, W, g(1)).b(242, 0, 14, W, g(1)); p.s(0, 0, 2, W, 0.3, 0.3); p.runs(12, 0.16); },
  o_ribbon: (p) => { p.b(0, 0, W, W, g(0.8)); for (let y = 0; y < W; y += 8) for (let x = 0; x < W; x += 8) p.b(x + 0.7, y + 0.7, 7, 7, g(0.9 + p.r() * 0.1)); p.b(0, 30, W, 7, g(1)).b(0, 157, W, 9, g(1)).s(0, 166, W, 10, 0.4, 0); p.runs(7, 0.12, 166, 80); },
  o_mall: (p) => { for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128]]) { const v = 0.95 + p.r() * 0.05; p.b(x, y, 128, 128, g(v)).s(x, y, 128, 128, 0, 0.05); p.s(x, y, 128, 2.5, 0.42, 0.42).s(x, y, 2.5, 128, 0.42, 0.42).s(x + 2.5, y + 2.5, 124, 2, 0.5, 0, false, '255,255,255'); } },
  o_mallShop: (p) => { p.b(0, 0, W, 52, g(0.96)); p.b(0, 52, W, 204, '#33383a', RAW); p.s(0, 44, W, 8, 0.1, 0.4).s(0, 0, 2.5, 52, 0.3, 0.3); p.b(0, 47, W, 4, '#fff3d8', CURT); },
  o_civUp: (p) => {
    plaster(p); p.b(0, 0, W, 12, g(1)).s(0, 12, W, 10, 0.5, 0); for (let x = 3; x < W; x += 13) p.b(x, 16, 7, 9, g(1)).s(x, 25, 7, 4, 0.36, 0); p.s(0, 34, W, 3, 0.3, 0.1);
    for (const x of [0, 230]) { p.b(x, 38, 26, 206, g(1)).s(x ? 224 : 26, 38, 6, 206, x ? 0 : 0.34, x ? 0.26 : 0, true); for (let k = 5; k < 24; k += 5) p.s(x + k, 60, 2, 170, 0.2, 0.2); p.b(x - 3, 38, 32, 6, g(1)).s(x, 44, 26, 4, 0.36, 0).p((c) => { c.ellipse(x + 5, 52, 5, 5, 0, 0, 7); c.ellipse(x + 21, 52, 5, 5, 0, 0, 7); }, g(0.86)).b(x - 3, 236, 32, 10, g(1)); }
    p.p(arch(128, 99, 68, 52), g(1)); p.l((c) => c.ellipse(128, 99, 69, 53, 0, Math.PI, 0), 'rgba(0,0,0,.4)', 2.5); p.p(arch(128, 99, 54, 41), '#3d4a44', 30); for (let i = 1; i < 6; i++) { const a = Math.PI + (i / 6) * Math.PI; p.l((c) => { c.moveTo(128, 99); c.lineTo(128 + Math.cos(a) * 54, 99 + Math.sin(a) * 41); }, '#ece8dc', 2.6, RAW); }
    p.b(120, 42, 16, 22, g(1)).s(136, 42, 4, 22, 0.35, 0, true); p.b(60, 97, 14, 124, g(1)).b(182, 97, 14, 124, g(1)).s(196, 97, 5, 124, 0.3, 0, true); p.b(58, 220, 140, 6, g(1)).s(58, 226, 140, 3, 0.4, 0.2); for (let x = 64; x < 192; x += 10) p.b(x, 228, 5.5, 18, g(1)).s(x + 5.5, 228, 4.5, 18, 0.45, 0.35); p.b(26, 246, 204, 10, g(1)).s(0, 253, W, 3, 0.4, 0.4);
  },
  o_civGr: (p) => { plaster(p, 0.99); for (let j = 0; j < 8; j++) { const y = j * 32; p.s(0, y, W, 4, 0.42, 0.12); for (const x of j % 2 ? [40, 216] : [8, 248]) p.s(x, y, 3.4, 32, 0.34, 0.34); } for (let i = 0; i < 7; i++) { const x = 77 + i * 17; p.p((c) => { c.moveTo(x, 72); c.lineTo(x + 17, 72); c.lineTo(x + 17 + (i - 2.5) * 3, 44); c.lineTo(x + (i - 3.5) * 3, 44); c.closePath(); }, g(i === 3 ? 1 : 0.95)).s(x, 44, 2, 28, 0.3, 0.3); } p.b(66, 214, 124, 8, g(1)).s(66, 222, 124, 8, 0.4, 0); },
  o_indus: (p) => { plaster(p, 0.96); p.b(0, 0, 13, W, g(1)).b(243, 0, 13, W, g(1)).s(13, 0, 5, W, 0.25, 0, true); p.b(0, 0, W, 16, g(1)).s(0, 16, W, 6, 0.3, 0).b(6, 164, 244, 7, g(1)).s(6, 171, 244, 9, 0.36, 0); p.runs(16, 0.2, 170, 90); },
  o_indusGr: (p) => { plaster(p, 0.95); p.b(8, 20, 240, 26, '#d9d6cc', RAW).s(8, 46, 240, 6, 0.4, 0.2); for (const x of [6, 237]) for (let y = 60; y < 256; y += 24) p.b(x, y, 13, 12, '#e6b325', RAW).b(x, y + 12, 13, 12, '#26272a', RAW); p.runs(8, 0.16); },
  o_church: (p) => { plaster(p); const pt = (a: number, h: number) => (c: C2) => { c.moveTo(128 - a, 104); c.quadraticCurveTo(128 - a, 104 - h * 0.7, 128, 104 - h); c.quadraticCurveTo(128 + a, 104 - h * 0.7, 128 + a, 104); c.closePath(); }; p.b(76, 102, 104, 118, g(1)).p(pt(54, 72), g(1)); p.l(pt(54, 72), 'rgba(0,0,0,.3)', 2.4); p.p(pt(42, 58), '#5b4a6a', 20); p.l((c) => { c.moveTo(128, 48); c.lineTo(128, 104); c.moveTo(104, 104); c.lineTo(128, 66); c.lineTo(152, 104); }, '#efece2', 4, RAW); p.b(0, 0, 18, W, g(1)).s(18, 0, 7, W, 0.32, 0, true).b(238, 0, 18, W, g(1)).s(232, 0, 6, W, 0, 0.2, true); p.b(70, 216, 116, 8, g(1)).s(70, 224, 116, 8, 0.36, 0).s(0, 250, W, 4, 0.3, 0.3); },
  o_mosque: (p) => { plaster(p); p.b(0, 0, W, 30, '#2f7a62', RAW); for (let x = 10; x < W; x += 24) p.p((c) => { for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 ? 5 : 11; c.lineTo(x + Math.cos(a) * r, 15 + Math.sin(a) * r); } c.closePath(); }, '#e6cf7f', RAW); p.s(0, 30, W, 6, 0.4, 0); const og = (a: number, h: number) => (c: C2) => { c.moveTo(128 - a, 108); c.bezierCurveTo(128 - a * 1.25, 108 - h * 0.6, 128 - a * 0.3, 108 - h * 0.7, 128, 108 - h); c.bezierCurveTo(128 + a * 0.3, 108 - h * 0.7, 128 + a * 1.25, 108 - h * 0.6, 128 + a, 108); c.closePath(); }; p.b(66, 106, 124, 130, '#cfe0d2', RAW).p(og(62, 66), '#cfe0d2', RAW).p(og(51, 54), '#24443c', 20); p.s(0, 252, W, 4, 0.3, 0.3); },
  o_temple: (p) => { p.b(0, 0, W, W, g(0.9)); for (const [y, h, c] of [[0, 14, '#c9a13a'], [14, 26, '#2d6f8f'], [40, 6, '#e2c25a'], [46, 20, '#2f7d5b']] as const) p.b(0, y, W, h, c, RAW); for (let x = 8; x < W; x += 32) p.p((c) => c.ellipse(x + 8, 27, 9, 8, 0, 0, 7), '#e8d9b0', RAW).p((c) => c.ellipse(x + 8, 27, 5, 4.5, 0, 0, 7), '#c0392b', RAW).b(x, 50, 16, 11, '#d9b64a', RAW); p.s(0, 66, W, 9, 0.5, 0); for (const x of [0, 222]) p.b(x, 66, 34, 190, '#b5281e', RAW).s(x, 66, 34, 190, 0.3, 0, true).b(x, 240, 34, 16, '#b9b2a4', RAW); },
  o_house: (p) => { plaster(p); p.frame(51, 61, 154, 128, 7, '#f0ece2', RAW); p.b(40, 188, 176, 7, '#efeadd', RAW).s(40, 195, 176, 9, 0.36, 0); p.s(0, 250, W, 3, 0.2, 0.2); p.b(38, 40, 180, 12, '#e8e2d4', RAW).s(38, 52, 180, 10, 0.4, 0.05); },
  o_lobby: (p) => { p.b(0, 0, W, W, '#8f9594', RAW); p.b(0, 0, W, 31, '#a9afae', RAW).s(0, 26, W, 5, 0.1, 0.5).s(0, 0, W, 2, 0.3, 0.3); },

  o_base: (p) => { p.b(0, 0, W, W, g(0.9)); for (let i = 0; i < 700; i++) p.c.fillStyle = `rgba(${p.r() < 0.5 ? '0,0,0' : '255,255,255'},.08)`, p.c.fillRect(p.r() * W, p.r() * W, 2, 2); for (let j = 0; j < 6; j++) { p.s(0, j * 42 + 4, W, 2.5, 0.45, 0.45); for (const x of j % 2 ? [64, 192] : [0, 128]) p.s(x, j * 42 + 4, 2.5, 42, 0.4, 0.4); } p.b(0, 0, W, 14, g(1)).s(0, 14, W, 9, 0.4, 0).frame(77, 56, 102, 67, 5, '#8c908d', RAW); p.b(0, 222, W, 34, g(0.6)).s(0, 219, W, 4, 0.35, 0.35); },

  p_shut0: (p) => { leaf(p, 0, 127); leaf(p, 129, 127); p.b(126.5, 0, 3, W, g(0.12)); p.b(118, 138, 6, 12, '#c9b37a', RAW); p.s(0, 0, W, 16, 0.45, 0); },
  p_shut1: (p) => { dim(p, 0, 0, W, W, 0.3); p.b(126, 0, 5, W, '#e9e2d0', RAW).b(0, 118, W, 5, '#e9e2d0', RAW); leaf(p, 0, 118); p.s(118, 0, 22, W, 0.6, 0, true); p.s(0, 0, W, 16, 0.45, 0); },
  p_shut2: (p) => { p.b(0, 0, W, W, '#e9e2d0', RAW); for (const x of [30, 132]) for (const [y, h] of [[8, 66], [80, 92], [178, 72]]) dim(p, x, y, 94, h, 0.42, '#efe3c8'); leaf(p, 0, 24, 0, W); leaf(p, 232, 24, 0, W); p.s(24, 0, 12, W, 0.45, 0, true).s(222, 0, 10, W, 0, 0.35, true).s(0, 0, W, 16, 0.45, 0); },
  p_shut3: (p) => { dim(p, 0, 0, W, 118); p.b(0, 0, W, 7, g(0.9)); p.b(126, 0, 4, 118, g(0.9)); for (let x = 12; x < W; x += 16) p.b(x, 7, 3.4, 111, '#d8d3c6', RAW); leaf(p, 0, 127, 112, 144, 0.5); leaf(p, 129, 127, 112, 144, 0.5); p.s(0, 0, W, 16, 0.45, 0); },
  p_deco0: (p) => { p.b(0, 0, W, W, '#e8e4d8', RAW); for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const x = 6 + i * 50, y = 7 + j * 82, q = (i + j) % 4 === 0; p.b(x, y, 45, 76, q ? '#6fa08c' : '#33444a', q ? 30 : GLASS); if (!q && j) p.b(x, y, 45, 76, '#d8ccb2', i % 2 ? GLASS : CURT); } p.s(0, 0, W, 14, 0.4, 0); },
  p_deco1: (p) => { p.b(0, 0, W, W, '#5d6b6a', RAW); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) p.b(5 + i * 63, 5 + j * 63, 58, 57, j === 0 ? '#8fb3a0' : '#36444a', j === 0 ? 40 : GLASS); p.s(0, 0, W, 14, 0.4, 0); },
  p_slide0: (p) => slide(p, 3, '#e9ebe9', 0, '#d9cdb4', false),
  p_slide1: (p) => slide(p, 3, '#dfe2e1', 0.5, '#cdb9a0', true),
  p_slide2: (p) => slide(p, 4, '#6f5a48', 0.42, '#b9c6c9', false),
  p_corr0: (p) => { p.b(0, 0, W, W, '#e6ddca', RAW); p.b(22, 34, 78, 222, '#8a5a38', RAW).s(22, 34, 78, 222, 0.15, 0).b(30, 44, 62, 88, '#7a4d2e', RAW).b(30, 146, 62, 96, '#7a4d2e', RAW); for (let x = 24; x < 100; x += 10) p.b(x, 34, 2.8, 222, '#3e4a4e', RAW); for (const y of [36, 92, 150, 210]) p.b(22, y, 78, 3.4, '#3e4a4e', RAW); p.frame(130, 52, 100, 112, 5, '#f1eee6', RAW); for (let y = 54; y < 162; y += 12) p.b(131, y, 98, 9, '#5f7c80', 40).s(131, y + 7, 98, 5, 0.5, 0.7); p.b(140, 218, 78, 38, '#9b7a55', RAW).b(146, 226, 18, 12, '#d6463f', RAW).b(170, 226, 18, 12, '#f2f0ea', RAW).b(194, 240, 18, 12, '#3a6fa8', RAW); p.b(50, 14, 22, 16, '#c62f2a', RAW).text('福', 61, 22, 13, '#f3cf5c'); p.s(0, 0, W, 60, 0.35, 0); },
  p_corr1: (p) => { p.b(0, 0, W, W, '#dfe3dc', RAW); p.frame(18, 48, 132, 118, 5, '#efece4', RAW); for (const x of [18, 85]) dim(p, x + 2, 50, 62, 114, 0.4, '#d7b48c'); for (let x = 20; x < 150; x += 13) p.b(x, 48, 2.6, 118, '#f2f2ee', RAW); p.b(176, 34, 66, 222, '#4f6e78', RAW).b(184, 46, 50, 70, '#456068', RAW).p((c) => c.arc(230, 150, 4, 0, 7), '#e0c268', RAW); for (const [x, h] of [[24, 54], [52, 76], [84, 44], [118, 64]]) { p.b(x, 232, 22, 24, '#a9583a', RAW); for (let i = 0; i < 9; i++) p.p((c) => c.ellipse(x + 11 + (p.r() - 0.5) * 26, 232 - p.r() * h, 8, 10, p.r() * 3, 0, 7), hsl(95 + p.r() * 40, 45, 22 + p.r() * 18), RAW); } p.s(0, 0, W, 60, 0.35, 0); },
  p_corr2: (p) => { p.b(0, 0, W, W, '#eadfcf', RAW); p.b(150, 34, 78, 222, '#6a3f2a', RAW).b(158, 44, 62, 200, '#7c4c33', RAW); for (let y = 48; y < 240; y += 13) p.b(152, y, 74, 3, '#c8ccc8', RAW); for (const x of [150, 188, 224]) p.b(x, 34, 3.4, 222, '#c8ccc8', RAW); p.frame(24, 52, 98, 100, 5, '#f1eee6', RAW); dim(p, 25, 53, 96, 98, 0.5, '#a9c0b4'); p.b(20, 214, 100, 42, '#c9c4b8', RAW).p((c) => { c.arc(44, 226, 21, 0, 7); }, '#2a2a2c', RAW).p((c) => c.arc(44, 226, 17, 0, 7), '#c9c4b8', RAW).p((c) => c.arc(98, 226, 21, 0, 7), '#2a2a2c', RAW).p((c) => c.arc(98, 226, 17, 0, 7), '#c9c4b8', RAW).l((c) => { c.moveTo(44, 226); c.lineTo(62, 196); c.lineTo(88, 196); c.lineTo(98, 226); c.moveTo(62, 196); c.lineTo(72, 226); c.lineTo(88, 196); }, '#b8322c', 4, RAW); p.s(0, 0, W, 60, 0.35, 0); },
  p_corr3: (p) => { p.b(0, 0, W, W, '#d9dfe2', RAW); p.b(20, 34, 72, 222, '#c9cdcc', RAW); for (let y = 40; y < 250; y += 9) p.s(20, y, 72, 4, 0.3, 0.05); p.b(96, 60, 24, 60, '#f0eee8', RAW).b(99, 66, 18, 22, '#5a6a70', RAW); p.frame(140, 52, 98, 104, 5, '#8f9a9c', RAW); dim(p, 141, 53, 96, 102, 0.3, '#e7dcc4'); p.b(126, 30, 126, 4, '#a98a5a', RAW); [['#d9534a', 30], ['#f0ece2', 26], ['#3c78b0', 34], ['#e7b93c', 24]].forEach(([c, w], i) => p.b(132 + i * 30, 34, (w as number) * 0.8, 62 + (i % 2) * 20, c as string, RAW)); p.s(0, 0, W, 60, 0.35, 0); },
  p_balc0: (p) => { p.b(0, 0, W, W, '#c3c8c8', RAW); for (let i = 0; i < 3; i++) { p.b(6 + i * 83, 7, 77, 238, '#2e3a40', GLASS); } p.b(6, 7, 40, 238, '#ded3bd', CURT); for (let x = 6; x < 46; x += 8) p.s(x, 7, 5, 238, 0.24, 0, true); for (let i = 0; i < 14; i++) p.p((c) => c.ellipse(226 + (p.r() - 0.5) * 34, 170 + p.r() * 56, 7, 13, p.r() * 3, 0, 7), hsl(100 + p.r() * 35, 42, 20 + p.r() * 16), RAW); p.b(212, 224, 28, 32, '#8d8a82', RAW); p.s(0, 0, W, 50, 0.4, 0); },
  p_balc1: (p) => { p.b(0, 0, W, W, '#e2ddd2', RAW); for (let i = 0; i < 2; i++) p.b(56 + i * 98, 7, 92, 238, '#2e3a40', GLASS); p.b(160, 7, 60, 238, '#cfd6d6', CURT); for (let x = 160; x < 220; x += 8) p.s(x, 7, 5, 238, 0.24, 0, true); p.b(8, 150, 40, 70, '#dcdbd2', RAW).p((c) => c.arc(28, 182, 15, 0, 7), '#4b4e4e', RAW); p.b(84, 206, 50, 6, '#7a5a3c', RAW).b(88, 212, 5, 44, '#7a5a3c', RAW).b(126, 212, 5, 44, '#7a5a3c', RAW); p.s(0, 0, W, 50, 0.4, 0); },
  p_off0: (p) => { p.b(0, 0, W, W, '#555c5e', RAW); for (const x of [6, 130]) p.b(x, 6, 120, 242, '#2d3a40', GLASS); p.b(6, 6, 120, 70, '#d5d2c6', CURT); for (let y = 8; y < 76; y += 5) p.s(6, y, 120, 2, 0.3, 0.1); },
  p_off1: (p) => { p.b(0, 0, W, W, '#6a7072', RAW); for (const x of [6, 90, 174]) p.b(x, 6, 76, 242, '#2d3a40', GLASS); p.b(90, 6, 76, 170, '#dcd8cc', CURT); for (let y = 8; y < 176; y += 5) p.s(90, y, 76, 2, 0.3, 0.1); },
  p_off2: (p) => { p.b(0, 0, W, W, '#4a5052', RAW); for (const x of [6, 130]) p.b(x, 60, 120, 188, '#2d3a40', GLASS); for (const x of [6, 130]) p.b(x, 6, 120, 48, '#36474d', GLASS); p.b(20, 216, 40, 32, '#c9b48c', CURT); },
  p_curt0: (p) => { p.b(0, 0, W, W, '#4c585c', GLASS); },
  p_curt1: (p) => { p.b(0, 0, W, W, '#4c585c', GLASS); p.b(0, 0, W, 96, '#c9cac4', CURT); for (let y = 2; y < 96; y += 6) p.s(0, y, W, 2, 0.3, 0.1); },
  p_civ: (p) => { p.b(0, 0, W, W, '#ece7da', RAW); leaf(p, 8, 118, 6, 244, 0.5); leaf(p, 130, 118, 6, 244, 0.5); p.s(0, 0, W, 18, 0.5, 0); },
  p_shopRoll: (p) => { p.b(0, 0, W, W, '#c3c6c2', RAW); for (let y = 0; y < W; y += 9) p.s(0, y, W, 5, 0.34, 0).s(0, y + 6, W, 3, 0.35, 0, false, '255,255,255'); p.b(0, 0, 7, W, '#8a8d8a', RAW).b(249, 0, 7, W, '#8a8d8a', RAW).b(0, 246, W, 10, '#7f827f', RAW).b(112, 236, 32, 9, '#4a4c4c', RAW); p.b(164, 96, 50, 66, '#f3efe2', RAW).b(170, 102, 38, 20, '#d5452f', RAW).text('FOR RENT', 189, 112, 8, '#fff').b(172, 130, 34, 3, '#666', RAW).b(172, 138, 28, 3, '#666', RAW); p.runs(10, 0.2); },
  p_shopFold: (p) => { p.b(0, 0, W, W, '#2a2624', GLASS); for (let i = 0; i < 6; i++) { if (i === 2 || i === 3) continue; const x = 4 + i * 41.5; p.b(x, 4, 39, 250, g(0.9)); for (const [y, h] of [[12, 84], [104, 50], [162, 84]]) p.b(x + 6, y, 27, h, g(0.72)).s(x + 6, y, 27, 4, 0.5, 0).b(x + 10, y + 5, 19, h - 10, g(0.86)); p.s(x + 36, 4, 3, 250, 0.5, 0.5); } for (const x of [87, 128]) { p.b(x, 128, 40, 128, g(0.8)); for (let k = 0; k < 4; k++) p.b(x + 5 + k * 8.5, 136, 4, 108, g(0.55)); } p.s(0, 0, W, 20, 0.5, 0); },
  p_load: (p) => { p.b(0, 0, W, W, '#a9b0b0', RAW); for (let y = 0; y < W; y += 14) p.s(0, y, W, 7, 0.3, 0).s(0, y + 9, W, 4, 0.3, 0, false, '255,255,255'); p.b(100, 34, 56, 44, '#f1efe6', RAW).text('B' + 3, 128, 58, 34, '#2c4a7a'); p.b(0, 238, W, 18, '#54585a', RAW); p.runs(10, 0.24); },
  p_lobby: (p) => { p.b(0, 0, W, W, '#c2c7c7', RAW); for (const [x, y, w, h] of [[4, 4, 80, 64], [88, 4, 80, 64], [172, 4, 80, 64], [4, 72, 80, 184], [172, 72, 80, 184], [92, 76, 34, 180], [130, 76, 34, 180]]) p.b(x, y, w, h, '#33403f', GLASS); p.b(120, 150, 3, 46, '#fff', RAW).b(133, 150, 3, 46, '#fff', RAW); p.b(4, 160, 80, 5, '#e9ecea', CURT).b(172, 160, 80, 5, '#e9ecea', CURT); },
  p_stained: (p) => { p.b(0, 0, W, W, '#d9d5c8', RAW); const c = ['#7fa8a4', '#a9c2b4', '#d6cfae', '#5f8f94', '#cfd8d0', '#b99a5e']; for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) p.b(7 + i * 61.5, 4 + j * 31.5, 57, 28, c[(i * 3 + j * 5 + (j >> 1)) % 6], 40); },
  p_louvre: (p) => { p.b(0, 0, W, W, '#7f8a88', RAW); for (let i = 0; i < 4; i++) for (let y = 6; y < 248; y += 24) p.b(5 + i * 63, y, 57, 20, i === 1 ? '#8fb09c' : '#3b4a4c', i === 1 ? 40 : GLASS).s(5 + i * 63, y + 16, 57, 5, 0.4, 0.6); },

  r_off0: (p) => { p.b(0, 0, W, W, '#c9c8c0', RAW); p.b(0, 166, W, 90, '#8d8f8c', RAW); for (let i = 0; i < 4; i++) { const x = 8 + i * 62; p.b(x, 150, 30, 22, '#20282c', RAW).b(x + 2, 152, 26, 18, '#7fa8c0', RAW).b(x - 6, 178, 56, 5, '#d9d4c6', RAW); } p.b(150, 40, 60, 90, '#a88f6a', RAW).s(0, 0, W, 40, 0, 0.1); },
  r_off1: (p) => { p.b(0, 0, W, W, '#b9b6ac', RAW); for (let i = 0; i < 5; i++) goods(p, 10 + i * 49, 120, 42, 120, [32, 28, 210], 22); p.b(0, 100, W, 5, '#8a8880', RAW); },
  r_lobby: (p) => { p.b(0, 0, W, W, '#b39a78', RAW); for (let x = 0; x < W; x += 32) p.s(x, 0, 3, W, 0.4, 0.4); p.b(40, 60, 110, 90, '#d7cbb2', RAW).b(46, 66, 98, 30, '#4f7d86', RAW).p((c) => { c.moveTo(46, 144); c.lineTo(46, 108); c.quadraticCurveTo(76, 78, 104, 112); c.quadraticCurveTo(124, 128, 144, 100); c.lineTo(144, 144); c.closePath(); }, '#c98f4e', RAW).p((c) => { c.moveTo(62, 144); c.quadraticCurveTo(100, 104, 144, 126); c.lineTo(144, 144); c.closePath(); }, '#7a4a3a', RAW); p.b(20, 188, 150, 68, '#5c4a3a', RAW).b(16, 182, 158, 8, '#e9e2d2', RAW); people(p, 90, 186, 90, '#2c3a52'); for (let i = 0; i < 16; i++) p.p((c) => c.ellipse(218 + (p.r() - 0.5) * 40, 150 + p.r() * 60, 8, 18, p.r() * 3, 0, 7), hsl(110, 40, 20 + p.r() * 14), RAW); p.b(204, 210, 28, 46, '#e8e4da', RAW); },
  r_home: (p) => { p.b(0, 0, W, W, '#d9c8a6', RAW); p.b(20, 40, 60, 46, '#8f6a48', RAW).b(26, 46, 48, 34, '#d7e0dc', RAW); p.b(110, 60, 80, 50, '#1d2224', RAW); p.b(100, 170, 130, 50, '#7a8f8a', RAW).b(100, 200, 130, 40, '#64786f', RAW); p.b(30, 120, 44, 136, '#6b4a34', RAW); p.p((c) => c.arc(214, 34, 12, 0, 7), '#fff4d4', CURT); },

  f_clay: (p) => { p.b(0, 0, W, W, g(0.55)); const n = 8, m = 5, w = W / n, h = W / m; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const v = 0.8 + p.r() * 0.2, x = i * w, y = j * h; p.b(x, y, w, h, g(v)); p.s(x, y, w * 0.5, h, 0.5, 0, true).s(x + w * 0.5, y, w * 0.5, h, 0, 0.42, true).s(x, y, w, h * 0.24, 0.5, 0).s(x + w * 0.3, y + h * 0.55, w * 0.3, h * 0.45, 0, 0.16, false, '255,255,255').s(x, y + h - 2.5, w, 2.5, 0.5, 0.5); } },
  f_flat: (p) => { plaster(p, 0.97); for (const k of [0, 85, 170]) p.s(0, k, W, 1.6, 0.22, 0.22).s(k, 0, 1.6, W, 0.12, 0.12); for (let i = 0; i < 9; i++) { const x = p.r() * W, y = p.r() * W, r = 10 + p.r() * 26; p.c.fillStyle = 'rgba(40,38,30,.07)'; p.c.beginPath(); p.c.ellipse(x, y, r, r * 0.7, p.r() * 3, 0, 7); p.c.fill(); } },
  f_metal: (p) => { p.b(0, 0, W, W, g(0.95)); for (let x = 0; x < W; x += 32) p.b(x, 0, 9, W, g(1)).s(x + 9, 0, 6, W, 0.35, 0, true).s(x - 4, 0, 4, W, 0, 0.22, true); p.s(0, 0, W, 2, 0.2, 0.2); },
  f_green: (p) => { p.b(0, 0, W, W, '#c9beaa', RAW); for (const [x, y, w, h] of [[10, 10, 110, 70], [140, 10, 106, 120], [10, 100, 110, 146], [140, 200, 106, 46]]) { p.b(x, y, w, h, '#5f7f43', RAW); for (let i = 0; i < 60; i++) p.p((c) => c.ellipse(x + 5 + p.r() * (w - 10), y + 5 + p.r() * (h - 10), 6, 6, 0, 0, 7), hsl(85 + p.r() * 35, 40, 22 + p.r() * 20), RAW); } p.b(146, 142, 94, 46, '#4fa3b8', RAW).l((c) => c.rect(146, 142, 94, 46), '#efeadd', 5, RAW); },
  f_tiles: (p) => { const n = 6, w = W / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * w, y = j * w, c = x + w / 2, d = y + w / 2; p.b(x, y, w, w, '#a5977d', RAW); p.p((q) => { q.moveTo(c, y + 3); q.lineTo(x + w - 3, d); q.lineTo(c, y + w - 3); q.lineTo(x + 3, d); q.closePath(); }, g(1)).p((q) => q.arc(c, d, w * 0.2, 0, 7), '#a5977d', RAW).p((q) => q.arc(c, d, w * 0.1, 0, 7), '#3f4f56', RAW); for (const [a, b] of [[x, y], [x + w, y], [x, y + w], [x + w, y + w]]) p.p((q) => { q.moveTo(a, b); q.arc(a, b, w * 0.18, 0, 7); }, '#3f4f56', RAW); p.s(x, y, 1.4, w, 0.35, 0.35).s(x, y, w, 1.4, 0.35, 0.35); } },

  a_0: (p) => { p.b(0, 0, W, W, '#c8201e', RAW).p((c) => c.arc(178, 156, 78, 0, 7), '#f4b41a', RAW); p.b(132, 120, 86, 78, '#fff', RAW).p((c) => c.ellipse(175, 122, 43, 11, 0, 0, 7), '#3a1c10', RAW).l((c) => c.arc(222, 158, 20, -1.4, 1.4), '#fff', 11, RAW); p.text('KOPI', 14, 40, 54, '#fff', RAW, '900', 'left').text('KAW KAW', 14, 88, 36, '#ffe27a', RAW, '900', 'left').text('够力!', 14, 200, 44, '#fff', RAW, '900', 'left').text('Uncle approved.', 14, 238, 17, '#fff', RAW, '600', 'left'); },
  a_1: (p) => { p.s(0, 0, W, W, 1, 1, false, '28,120,190'); p.b(0, 0, W, W, '#2f8fd0', RAW).s(0, 0, W, W, 0, 0.7, false, '255,214,150'); for (const [x, y] of [[40, 190], [120, 206], [210, 184]]) p.p((c) => { c.ellipse(x, y, 46, 15, 0, 0, 7); c.ellipse(x + 20, y - 12, 26, 17, 0, 0, 7); }, '#fff', RAW); p.p((c) => { c.moveTo(20, 140); c.lineTo(200, 86); c.quadraticCurveTo(236, 78, 236, 92); c.quadraticCurveTo(230, 108, 196, 114); c.lineTo(60, 150); c.closePath(); c.moveTo(108, 118); c.lineTo(84, 60); c.lineTo(104, 58); c.lineTo(156, 108); c.closePath(); }, '#fff', RAW); p.text('BALIK KAMPUNG', 128, 30, 27, '#fff', RAW, '900', 'center', 240).text('fares from $88', 128, 236, 24, '#12486e', RAW, '800'); },
  a_2: (p) => { p.b(0, 0, W, W, '#19202c', RAW); for (let i = 0; i < 9; i++) p.l((c) => c.arc(200, 150, 20 + i * 17, 0, 7), hsl(165 + i * 14, 80, 55), 5, RAW); p.b(150, 60, 74, 150, '#0b0e13', RAW).b(156, 70, 62, 128, '#46e0c0', RAW).text('5G', 187, 134, 34, '#0b0e13'); p.text('SHIOK', 12, 60, 40, '#fff', RAW, '900', 'left').text('MOBILE', 12, 98, 30, '#46e0c0', RAW, '900', 'left').text('$10 / month', 12, 206, 20, '#fff', RAW, '700', 'left').text('no contract lah', 12, 232, 16, '#9fb0bd', RAW, '600', 'left'); },
  a_3: (p) => { p.b(0, 0, W, W, '#f2c81d', RAW); p.p((c) => { for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, r = i % 2 ? 70 : 84; c.lineTo(178 + Math.cos(a) * r, 166 + Math.sin(a) * r * 0.86); } c.closePath(); }, '#5c7a2a', RAW).p((c) => c.ellipse(176, 172, 44, 34, 0.2, 0, 7), '#fbe9a0', RAW).p((c) => c.ellipse(166, 168, 22, 16, 0.4, 0, 7), '#f7d24a', RAW); p.text('DURIAN FEST', 128, 34, 34, '#2f4212', RAW, '900', 'center', 240).text('猫山王', 14, 110, 38, '#b3261c', RAW, '900', 'left').text('All month', 14, 220, 22, '#2f4212', RAW, '800', 'left'); },
};

/** RGBA bytes for all layers, rows bottom-up as GL wants them. */
export function paintLayers(size: number): Uint8Array {
  const out = new Uint8Array(size * size * 4 * LAYERS.length), clamped = new Uint8ClampedArray(out.buffer);
  const mk = () => { const x = makeCanvas(size, size).getContext('2d', { willReadFrequently: true })!; x.scale(size / W, size / W); return x; };
  const c = mk(), m = mk(), r = rng(77), speck = Float32Array.from({ length: 65536 }, () => r() - 0.5); let q = 0;
  LAYERS.forEach((name, i) => {
    const o = i * size * size * 4;
    if (name === 'noise') { noise(out, o, size); return; } if (name === 'glyphs') { glyphs(out, o, size); return; }
    PAINTERS[name](new Pen(c, m, rng(i * 31 + 5)));
    const a = c.getImageData(0, 0, size, size).data, b = m.getImageData(0, 0, size, size).data, grain = /^[of]_/.test(name) ? 7 : 3;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const s = (y * size + x) * 4, d = o + ((size - 1 - y) * size + x) * 4, n = speck[q++ & 65535] * grain; clamped[d] = a[s] + n; clamped[d + 1] = a[s + 1] + n; clamped[d + 2] = a[s + 2] + n; clamped[d + 3] = b[s]; }
  });
  return out;
}
/** Tiling wear: alpha = soft patches, red = plaster grain, green = rain streaks, blue = hairline cracks and repairs. Colours are stored so that they read back linear. */
function noise(out: Uint8Array, o: number, size: number): void {
  const r = rng(9), oct = [4, 8, 16, 32, 64].map((n) => ({ n, v: Float32Array.from({ length: n * n }, r) }));
  const at = (nx: number, ny: number, v: Float32Array, n: number, x: number, y: number) => { const u = (x / size) * nx, w = (y / size) * ny, i = Math.floor(u), j = Math.floor(w), fu = u - i, fw = w - j, su = fu * fu * (3 - 2 * fu), sw = fw * fw * (3 - 2 * fw), q = (a: number, b: number) => v[((j + b) % ny % n) * n + ((i + a) % nx % n)]; return (q(0, 0) * (1 - su) + q(1, 0) * su) * (1 - sw) + (q(0, 1) * (1 - su) + q(1, 1) * su) * sw; };
  const x2 = makeCanvas(size, size).getContext('2d', { willReadFrequently: true })!; x2.fillStyle = '#fff'; x2.fillRect(0, 0, size, size); x2.scale(size / 256, size / 256);
  for (let i = 0; i < 5; i++) { x2.fillStyle = `rgba(0,0,0,${0.1 + r() * 0.14})`; x2.fillRect(20 + r() * 170, 20 + r() * 190, 14 + r() * 40, 8 + r() * 30); }
  for (let i = 0; i < 7; i++) { let x = 20 + r() * 210, y = 10 + r() * 120, a = 1.2 + r(); x2.strokeStyle = `rgba(0,0,0,${0.35 + r() * 0.4})`; x2.lineWidth = 0.8; x2.beginPath(); x2.moveTo(x, y); for (let k = 0; k < 16 && x > 4 && x < 252 && y < 250; k++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 7; y += Math.sin(a) * 7; x2.lineTo(x, y); } x2.stroke(); }
  const crack = x2.getImageData(0, 0, size, size).data, enc = (v: number) => { const u = Math.min(1, Math.max(0, v)); return (u <= 0.0031 ? u * 12.92 : 1.055 * u ** (1 / 2.4) - 0.055) * 255; };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let s = 0, a = 0.5; for (const { n, v } of oct) { s += a * at(n, n, v, n, x, y); a *= 0.5; }
    const d = o + (y * size + x) * 4, col = at(64, 2, oct[4].v, 64, x, y) * 0.55 + at(32, 4, oct[3].v, 32, x, y) * 0.45;
    out[d] = enc(0.5 + (at(64, 64, oct[4].v, 64, x, y) - 0.5) * 0.5 + (r() - 0.5) * 0.5); out[d + 1] = enc((col - 0.45) * 2.2); out[d + 2] = enc(crack[((size - 1 - y) * size + x) * 4] / 255); out[d + 3] = Math.min(255, Math.max(0, (s / 0.97 - 0.5) * 1.9 * 255 + 128));
  }
}
/** block-number characters as soft edges, sharpened again in the shader so they stay crisp from the road */
function glyphs(out: Uint8Array, o: number, size: number): void {
  const x = makeCanvas(size, size).getContext('2d', { willReadFrequently: true })!; x.fillStyle = '#000'; x.fillRect(0, 0, size, size); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; const q = size / 4; x.font = `800 ${q * 0.98}px Arial, Helvetica, sans-serif`;
  [...GLYPHS].forEach((ch, i) => x.fillText(ch, (i % 4 + 0.5) * q, (Math.floor(i / 4) + 0.54) * q, q * 0.84));
  const d = x.getImageData(0, 0, size, size).data; let a = new Float32Array(size * size), b = new Float32Array(size * size); for (let i = 0; i < a.length; i++) a[i] = d[i * 4] / 255;
  const R = Math.max(1, Math.round(size / 128)); for (let pass = 0; pass < 4; pass++) { const st = pass % 2 ? size : 1; for (let i = 0; i < a.length; i++) { let s = 0; for (let k = -R; k <= R; k++) s += a[Math.min(a.length - 1, Math.max(0, i + k * st))]; b[i] = s / (2 * R + 1); } [a, b] = [b, a]; }
  for (let y = 0; y < size; y++) for (let i = 0; i < size; i++) { const t = o + ((size - 1 - y) * size + i) * 4; out[t] = out[t + 1] = out[t + 2] = 128; out[t + 3] = a[y * size + i] * 255; }
}

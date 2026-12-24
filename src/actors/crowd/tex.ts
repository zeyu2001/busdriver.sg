// Pattern layers. Each texel says how much of the person's second, third and fourth colour covers the first (r, g, b) and how deep the shade is (a).
import * as THREE from 'three';
import { rng } from '../../core/shared';
import { makeCanvas } from '../../world/canvas';
import { part } from '../../world/parts';

type C = CanvasRenderingContext2D;
const R = '#f00', G = '#0f0', B = '#00f', O = '#000';
/** cloth layers */
export const L = { plain: 0, shirt: 1, uniform: 2, polo: 3, stripes: 4, check: 5, madras: 6, batik: 7, floral: 8, bloom: 9, camo: 10, sari: 11, border: 12, vest: 13, towel: 14, laju: 15, police: 16, news: 17, phone: 18, card: 19, blouse: 20, pleat: 21, hawaii: 22, panels: 23, trousers: 24, tee: 25, strand: 26, curls: 27 } as const;
/** face types; each has EXPR layers in a row */
export const FACE = { ym: 0, yf: 1, om: 2, of: 3, kid: 4 } as const;
export const EXPR = { calm: 0, blink: 1, happy: 2, angry: 3, ouch: 4 } as const;
export const NEXPR = 5;

/** a soft-edged dark stroke: cloth folds, wrinkles */
function soft(s: C, pts: number[], w: number, a: number) {
  s.lineCap = 'round'; s.lineJoin = 'round';
  for (let k = 5; k > 0; k--) { s.strokeStyle = `rgba(255,255,255,${a / 5})`; s.lineWidth = (w * k) / 5; s.beginPath(); s.moveTo(pts[0], pts[1]); if (pts.length === 6) s.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); else for (let i = 2; i < pts.length; i += 2) s.lineTo(pts[i], pts[i + 1]); s.stroke(); }
}
const line = (c: C, col: string, w: number, ...p: number[]) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(p[0], p[1]); if (p.length === 6) c.quadraticCurveTo(p[2], p[3], p[4], p[5]); else for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const disc = (c: C, col: string, x: number, y: number, rx: number, ry = rx, rot = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, 7); c.fill(); };
const rect = (c: C, col: string, x: number, y: number, w: number, h: number) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
/** Text, upright although y runs up. */
const text = (c: C, col: string, t: string, x: number, y: number, size: number, w?: number) => { c.save(); c.translate(x, y); c.scale(size / 100, -size / 100); c.fillStyle = col; c.font = '900 100px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 0, 0, w ? (w / size) * 100 : undefined); c.restore(); };
/** draw at every wrap so the tile has no seam */
const tiled = (x: number, y: number, r: number, f: (x: number, y: number) => void) => { for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (x + a > -r && x + a < 1 + r && y + b > -r && y + b < 1 + r) f(x + a, y + b); };

// Folds shared by everything worn on the trunk. u: 0/1 back, .25 left side, .5 front, .75 right side. v: hem to collar.
function folds(s: C, k = 1) {
  for (const [x0, y0, x1, y1, x2, y2, w, a] of [
    [0.3, 0.74, 0.37, 0.62, 0.42, 0.6, 0.05, 0.3], [0.7, 0.74, 0.63, 0.62, 0.58, 0.6, 0.05, 0.3], [0.27, 0.42, 0.36, 0.36, 0.45, 0.38, 0.05, 0.25], [0.73, 0.4, 0.64, 0.33, 0.55, 0.35, 0.05, 0.25],
    [0.24, 0.24, 0.32, 0.18, 0.42, 0.2, 0.05, 0.22], [0.76, 0.26, 0.68, 0.19, 0.6, 0.2, 0.05, 0.22], [0.2, 0.74, 0.12, 0.6, 0.06, 0.58, 0.05, 0.3], [0.8, 0.74, 0.88, 0.6, 0.94, 0.58, 0.05, 0.3],
    [0.22, 0.35, 0.12, 0.27, 0.03, 0.3, 0.06, 0.25], [0.78, 0.37, 0.88, 0.3, 0.97, 0.32, 0.06, 0.25], [0.36, 0.1, 0.35, 0.05, 0.36, 0, 0.05, 0.2], [0.64, 0.1, 0.66, 0.05, 0.65, 0, 0.05, 0.2],
  ]) soft(s, [x0, y0, x1, y1, x2, y2], w, a * k);
  soft(s, [0.25, 0.86, 0.25, 0.6], 0.09, 0.35 * k); soft(s, [0.75, 0.86, 0.75, 0.6], 0.09, 0.35 * k);
}
const placket = (c: C, s: C, from: number, n: number, col = B) => { soft(s, [0.516, from, 0.516, 0.97], 0.012, 0.8); soft(s, [0.484, from, 0.484, 0.97], 0.006, 0.4); for (let i = 0; i < n; i++) disc(c, col, 0.5, from + 0.04 + (i * (0.92 - from)) / n, 0.0065, 0.011); };
const pocket = (c: C, s: C, x: number, flap: boolean, fill?: string) => {
  if (fill) rect(c, fill, x - 0.045, 0.6, 0.09, 0.13);
  s.strokeStyle = 'rgba(255,255,255,.75)'; s.lineWidth = 0.006; s.strokeRect(x - 0.045, 0.6, 0.09, 0.13);
  if (flap) { soft(s, [x - 0.047, 0.695, x, 0.68, x + 0.047, 0.695], 0.014, 0.8); disc(c, B, x, 0.697, 0.006, 0.01); }
};

const CLOTH: Record<number, (c: C, s: C, r: () => number) => void> = {
  [L.plain]: () => {},
  [L.shirt]: (c, s) => { folds(s); placket(c, s, 0.02, 7); pocket(c, s, 0.4, false); soft(s, [0.0, 0.8, 0.2, 0.8], 0.01, 0.6); soft(s, [0.8, 0.8, 1, 0.8], 0.01, 0.6); },
  [L.uniform]: (c, s) => {
    folds(s, 0.9); placket(c, s, 0.02, 7); pocket(c, s, 0.4, true); pocket(c, s, 0.6, true); soft(s, [0, 0.8, 0.2, 0.8], 0.01, 0.7); soft(s, [0.8, 0.8, 1, 0.8], 0.01, 0.7);
    line(c, G, 0.007, 0.417, 0.71, 0.417, 0.755); rect(c, R, 0.565, 0.745, 0.075, 0.03); rect(c, B, 0.572, 0.754, 0.06, 0.006); // pen, name tag
  },
  [L.polo]: (c, s) => { folds(s); placket(c, s, 0.74, 2); rect(c, R, 0, 0, 1, 0.012); disc(c, R, 0.4, 0.71, 0.012, 0.016); },
  [L.stripes]: (c, s) => { for (const [y, h, k] of [[0.1, 0.05, R], [0.17, 0.02, G], [0.3, 0.05, R], [0.37, 0.02, G], [0.5, 0.05, R], [0.57, 0.02, G], [0.7, 0.05, R], [0.77, 0.02, G]] as [number, number, string][]) rect(c, k, 0, y, 1, h); folds(s); placket(c, s, 0.74, 2); },
  [L.check]: (c) => { c.globalAlpha = 0.55; for (const t of [0.1, 0.6]) { rect(c, R, t, 0, 0.22, 1); rect(c, R, 0, t, 1, 0.22); } c.globalAlpha = 1; for (const t of [0.42, 0.92]) { rect(c, G, t, 0, 0.035, 1); rect(c, G, 0, t, 1, 0.035); } },
  [L.madras]: (c) => { c.globalAlpha = 0.6; rect(c, R, 0.05, 0, 0.3, 1); rect(c, R, 0, 0.05, 1, 0.3); rect(c, G, 0.55, 0, 0.16, 1); rect(c, G, 0, 0.55, 1, 0.16); c.globalAlpha = 0.9; for (const t of [0.45, 0.85]) { rect(c, B, t, 0, 0.03, 1); rect(c, B, 0, t, 1, 0.03); } c.globalAlpha = 1; },
  [L.batik]: (c, _s, r) => {
    const leaf = (x: number, y: number, a: number, n: number, k: string) => { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = k; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(n * 0.5, n * 0.4, n, 0); c.quadraticCurveTo(n * 0.5, -n * 0.4, 0, 0); c.fill(); line(c, O, 0.008, 0.02, 0, n * 0.85, 0); c.restore(); };
    for (let i = 0; i < 90; i++) { const x = r(), y = r(); tiled(x, y, 0.02, (a, b) => disc(c, G, a, b, 0.007)); }
    for (const [x, y, t] of [[0.25, 0.25, 0.3], [0.75, 0.75, 1.1], [0.75, 0.22, 2.2], [0.25, 0.76, 2.9]]) tiled(x, y, 0.3, (a, b) => { for (let k = 0; k < 6; k++) leaf(a, b, t + k * 1.047, 0.2, k % 2 ? R : G); disc(c, B, a, b, 0.045); disc(c, O, a, b, 0.022); });
    for (const y of [0.0, 0.5]) for (let k = 0; k < 8; k++) tiled(k / 8 + 0.03, y + 0.01, 0.1, (a, b) => leaf(a, b, k % 2 ? 0.7 : -0.7, 0.085, B));
  },
  [L.floral]: (c, _s, r) => {
    const f = (x: number, y: number, n: number, k: string, m: string) => tiled(x, y, 0.15, (a, b) => { for (let i = 0; i < 5; i++) disc(c, k, a + Math.cos(i * 1.257) * n * 0.6, b + Math.sin(i * 1.257) * n * 0.6, n * 0.48); disc(c, m, a, b, n * 0.36); });
    for (let i = 0; i < 26; i++) { const x = r(), y = r(), t = r() * 6; tiled(x, y, 0.06, (a, b) => disc(c, G, a, b, 0.045, 0.016, t)); }
    for (let i = 0; i < 16; i++) f((i % 4) / 4 + r() * 0.14, Math.floor(i / 4) / 4 + r() * 0.14, 0.05 + r() * 0.045, i % 3 ? R : B, i % 3 ? B : R);
  },
  [L.bloom]: (c, _s, r) => {
    for (let i = 0; i < 6; i++) { const x = (i % 3) / 3 + 0.12 + r() * 0.1, y = (i > 2 ? 0.5 : 0) + 0.2 + r() * 0.12 + (i % 2) * 0.1, n = 0.11 + r() * 0.04; tiled(x, y, 0.32, (a, b) => {
      for (let k = 0; k < 3; k++) disc(c, G, a + Math.cos(k * 2.1 + i) * n * 1.35, b + Math.sin(k * 2.1 + i) * n * 1.35, n * 0.6, n * 0.24, k * 2.1 + i);
      for (let k = 0; k < 6; k++) disc(c, R, a + Math.cos(k * 1.047) * n * 0.58, b + Math.sin(k * 1.047) * n * 0.58, n * 0.45, n * 0.33, k * 1.047); disc(c, B, a, b, n * 0.3); }); }
    for (let i = 0; i < 30; i++) { const x = r(), y = r(); tiled(x, y, 0.02, (a, b) => disc(c, B, a, b, 0.01)); }
  },
  [L.camo]: (c, _s, r) => {
    for (const [k, n, z] of [[R, 11, 0.1], [G, 10, 0.075], [B, 9, 0.05]] as [string, number, number][]) for (let i = 0; i < n; i++) { const x = r(), y = r(), t = r() * 3, q = r(); tiled(x, y, 0.35, (a, b) => { for (let j = 0; j < 4; j++) disc(c, k, a + Math.cos(t + j * 0.5) * z * j * 0.9, b + Math.sin(t + q * j) * z * j * 0.6, z * (1.2 - j * 0.18), z * (0.65 - j * 0.08), t + j * 0.6); }); }
  },
  [L.sari]: (c) => { for (let i = 0; i < 32; i++) { const x = (i % 4) / 4 + (Math.floor(i / 4) % 2) * 0.125 + 0.06, y = Math.floor(i / 4) / 8 + 0.06; disc(c, R, x, y, 0.022, 0.03); disc(c, G, x, y, 0.009, 0.013); } },
  [L.border]: (c) => { rect(c, R, 0, 0, 1, 1); for (const y of [0.06, 0.9]) rect(c, G, 0, y, 1, 0.05); for (let i = 0; i < 8; i++) { c.fillStyle = G; c.beginPath(); c.moveTo(i / 8, 0.2); c.lineTo(i / 8 + 0.0625, 0.8); c.lineTo(i / 8 + 0.125, 0.2); c.fill(); disc(c, B, i / 8 + 0.0625, 0.36, 0.018, 0.09); } },
  [L.vest]: (c, s) => { folds(s, 0.8); for (const y of [0.2, 0.42]) { rect(c, R, 0, y - 0.012, 1, 0.074); rect(c, G, 0, y, 1, 0.05); } for (const x of [0.36, 0.64, 0.14, 0.86]) { rect(c, R, x - 0.024, 0.45, 0.048, 0.5); rect(c, G, x - 0.017, 0.45, 0.034, 0.5); } soft(s, [0.5, 0, 0.5, 0.8], 0.012, 1); },
  [L.towel]: (c) => { for (const y of [0.04, 0.09, 0.91, 0.96]) rect(c, y > 0.05 && y < 0.95 ? R : G, 0, y - 0.014, 1, 0.028); text(c, G, 'HUAT', 0.5, 0.31, 0.17, 0.8); text(c, G, 'AH!', 0.5, 0.19, 0.15, 0.6); },
  [L.laju]: (c, s) => { rect(c, R, 0, 0, 1, 0.16); text(c, G, 'LAJU', 0.5, 0.62, 0.36, 0.8); text(c, G, 'makan, fast fast', 0.5, 0.36, 0.1, 0.8); text(c, G, 'chope · cook · chiong', 0.5, 0.08, 0.06, 0.8); s.strokeStyle = 'rgba(255,255,255,.5)'; s.lineWidth = 0.02; s.strokeRect(0.05, 0.03, 0.9, 0.93); },
  [L.police]: (c, s) => { CLOTH[L.uniform](c, s, Math.random); rect(c, O, 0, 0.62, 0.17, 0.14); rect(c, O, 0.83, 0.62, 0.17, 0.14); for (const x of [0, 1]) { c.save(); c.translate(x, 0.69); c.scale(-1, 1); text(c, B, 'POLICE', 0, 0, 0.085, 0.27); c.restore(); } },
  [L.news]: (c, s) => { text(c, R, 'KOPITIAM TIMES', 0.5, 0.9, 0.1, 0.9); rect(c, R, 0.05, 0.83, 0.9, 0.008); text(c, R, 'BUS LATE AGAIN', 0.5, 0.76, 0.08, 0.86); rect(s, 'rgba(255,255,255,.5)', 0.07, 0.44, 0.5, 0.26); c.globalAlpha = 0.6; for (let y = 0.06; y < 0.7; y += 0.03) for (const x of [0.07, 0.38, 0.66]) if (!(x < 0.6 && y > 0.4)) rect(c, R, x, y, 0.25, 0.011); c.globalAlpha = 1; },
  [L.phone]: (c) => { rect(c, R, 0, 0, 1, 1); for (let i = 0; i < 4; i++) { rect(c, i % 2 ? G : B, 0.08, 0.08 + i * 0.21, 0.84, 0.15); disc(c, i % 2 ? B : G, 0.2, 0.155 + i * 0.21, 0.07, 0.04); } rect(c, G, 0, 0.92, 1, 0.08); },
  [L.card]: (c, s) => { rect(c, R, 0.06, 0.72, 0.88, 0.23); disc(c, G, 0.5, 0.5, 0.17, 0.12); rect(s, 'rgba(255,255,255,.6)', 0.2, 0.24, 0.6, 0.05); rect(s, 'rgba(255,255,255,.6)', 0.28, 0.14, 0.44, 0.04); },
  [L.blouse]: (c, s) => { folds(s, 0.8); placket(c, s, 0.3, 5); },
  [L.pleat]: (_c, s) => { for (let i = 0; i < 12; i++) soft(s, [i / 12 + 0.04, 0, i / 12 + 0.04, 1], 0.035, 0.55); },
  [L.hawaii]: (c, s, r) => { CLOTH[L.bloom](c, s, r); },
  [L.panels]: (c) => { for (let i = 0; i < 4; i++) rect(c, R, i / 4, 0, 0.125, 1); c.save(); c.translate(0.0625, 0.24); c.scale(-1, 1); text(c, G, 'HUAT', 0, 0, 0.07, 0.09); c.restore(); },
  [L.trousers]: (_c, s) => { for (const x of [0.25, 0.75]) soft(s, [x, 0.02, x, 0.98], 0.012, 0.4); for (const y of [0.52, 0.6, 0.04, 0.09, 0.93]) { soft(s, [0.3, y, 0.5, y + 0.03, 0.68, y - 0.01], 0.03, 0.3); soft(s, [0.9, y + 0.02, 1, y - 0.01, 1.1, y + 0.02], 0.03, 0.3); soft(s, [-0.1, y + 0.02, 0, y - 0.01, 0.1, y + 0.02], 0.03, 0.3); } },
  [L.tee]: (c, s) => { folds(s); disc(c, R, 0.5, 0.62, 0.075, 0.1); c.translate(1, 0); c.scale(-1, 1); text(c, G, 'LAH', 0.5, 0.62, 0.09, 0.12); }, // mirrored: shirts are wrapped from the wearer's back to their left
  [L.strand]: (_c, s, r) => { for (let i = 0; i < 46; i++) { const x = r(), w = 0.008 + r() * 0.022, a = 0.12 + r() * 0.4; tiled(x, 0.5, 0.05, (X, Y) => { if (Y === 0.5) soft(s, [X, -0.02, X + 0.012, 0.5, X, 1.02], w, a); }); } },
  [L.curls]: (_c, s, r) => { rect(s, 'rgba(255,255,255,.5)', 0, 0, 1, 1); for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) { const cx = (x + 0.5 * (y % 2) + 0.2 + r() * 0.12) / 5, cy = (y + 0.4 + r() * 0.2) / 4, t = r() * 6; tiled(cx, cy, 0.2, (X, Y) => { for (let k = 5; k > 0; k--) disc(s, `rgba(0,0,0,${0.3})`, X, Y, 0.022 * k, 0.027 * k); for (let k = 0; k < 3; k++) { const q = t + k * 2.1; soft(s, [X + Math.cos(q) * 0.09, Y + Math.sin(q) * 0.11, X + Math.cos(q + 0.9) * 0.08, Y + Math.sin(q + 0.9) * 0.1, X + Math.cos(q + 1.9) * 0.02, Y + Math.sin(q + 1.9) * 0.03], 0.02, 0.45); } }); } },
};

// Face, seen from the front: x -1..1 is 8 cm either side, y 0..1 is chin to crown. r = hair colour, g = white, b = lips, a = lines and shade.
function face(c: C, s: C, type: number, ex: number) {
  c.translate(0.5, 0); c.scale(0.5, 1); s.translate(0.5, 0); s.scale(0.5, 1);
  const old = type === FACE.om || type === FACE.of, fem = type === FACE.yf || type === FACE.of, kid = type === FACE.kid, ey = 0.47, ex0 = 0.385;
  // stretch: one unit of y is about 2.9 units of x
  const AY = 0.335;
  for (const m of [-1, 1]) {
    const x = m * ex0, big = kid ? 1.16 : fem ? 1.08 : old ? 0.88 : 1;
    disc(s, 'rgba(255,255,255,.10)', x, ey + 0.004, 0.2, 0.062); // socket
    if (ex === EXPR.blink || ex === EXPR.happy || ex === EXPR.ouch) {
      const d = ex === EXPR.happy ? 0.034 : ex === EXPR.ouch ? 0.02 : -0.018;
      if (ex === EXPR.ouch) { line(c, R, 0.04, x + m * 0.12, ey + 0.035, x - m * 0.1, ey, x + m * 0.12, ey - 0.03); }
      else line(c, R, fem ? 0.04 : 0.033, x - 0.135, ey - 0.004, x, ey - 0.004 + d * 1.7, x + 0.135, ey - 0.004);
    } else {
      disc(c, G, x, ey, 0.142 * big, 0.031 * big);
      disc(c, R, x - m * 0.008, ey + 0.001, 0.078 * big, 0.078 * big * AY * 1.12); disc(c, G, x + 0.028, ey + 0.012, 0.022, 0.0075);
      // upper lid cuts the eye, darker for women
      line(c, R, fem ? 0.042 : 0.028, x - 0.15 * big, ey + 0.004, x, ey + 0.062 * big, x + 0.15 * big, ey + 0.004);
      if (fem) line(c, R, 0.03, x + m * 0.13, ey + 0.012, x + m * 0.185, ey + 0.026);
      soft(s, [x - 0.14, ey - 0.026, x, ey - 0.046, x + 0.14, ey - 0.026], 0.03, 0.25);
    }
    const by = ey + (kid ? 0.115 : 0.105), t = fem ? 0.045 : old ? 0.075 : 0.065;
    if (ex === EXPR.angry) line(c, R, t, x - m * 0.17, by - 0.032, x - m * 0.02, by - 0.004, x + m * 0.17, by + 0.012);
    else line(c, R, t, x - m * 0.17, by - 0.004 + (ex === EXPR.happy ? 0.014 : 0), x, by + 0.03 + (ex === EXPR.happy ? 0.016 : 0), x + m * 0.19, by - 0.008);
    if (old) { soft(s, [x - m * 0.12, ey - 0.055, x, ey - 0.075, x + m * 0.14, ey - 0.05], 0.035, 0.55); soft(s, [x + m * 0.2, ey + 0.005, x + m * 0.3, ey + 0.025], 0.02, 0.45); soft(s, [x + m * 0.2, ey - 0.006, x + m * 0.31, ey - 0.014], 0.02, 0.45); soft(s, [m * 0.23, 0.35, m * 0.38, 0.28, m * 0.36, 0.19], 0.04, 0.6); }
    else soft(s, [m * 0.24, 0.34, m * 0.34, 0.29, m * 0.33, 0.23], 0.04, ex === EXPR.happy ? 0.5 : 0.18);
    c.globalAlpha = kid || fem ? 0.2 : 0.1; for (const k of [1, 0.8, 0.6]) disc(c, B, m * 0.48, 0.325, 0.2 * k, 0.062 * k); c.globalAlpha = 1; // warm cheeks
    disc(s, 'rgba(255,255,255,.55)', m * 0.075, 0.322, 0.04, 0.009); // nostril
  }
  if (old) for (const y of [0.7, 0.745]) soft(s, [-0.42, y, 0, y + 0.018, 0.42, y], 0.02, 0.35);
  const my = 0.205;
  if (ex === EXPR.happy) { c.fillStyle = R; c.beginPath(); c.moveTo(-0.27, my + 0.014); c.quadraticCurveTo(0, my - 0.012, 0.27, my + 0.014); c.quadraticCurveTo(0, my - 0.12, -0.27, my + 0.014); c.fill(); c.fillStyle = G; c.beginPath(); c.moveTo(-0.23, my + 0.008); c.quadraticCurveTo(0, my - 0.014, 0.23, my + 0.008); c.quadraticCurveTo(0, my - 0.05, -0.23, my + 0.008); c.fill(); disc(c, B, 0, my - 0.044, 0.1, 0.012); }
  else if (ex === EXPR.ouch) { disc(c, B, 0, my - 0.005, 0.13, 0.042); disc(c, R, 0, my - 0.005, 0.09, 0.028); }
  else {
    const d = ex === EXPR.angry ? 0.022 : -0.016, w = fem ? 0.2 : 0.235; c.globalAlpha = fem ? 0.9 : 0.5;
    c.fillStyle = B; c.beginPath(); c.moveTo(-w, my); c.quadraticCurveTo(-0.08, my + 0.034, 0, my + 0.02); c.quadraticCurveTo(0.08, my + 0.034, w, my); c.quadraticCurveTo(0, my - 0.062, -w, my); c.fill(); c.globalAlpha = 1;
    soft(s, [-w * 1.08, my - d * 0.4, 0, my + d, w * 1.08, my - d * 0.4], 0.024, 1); soft(s, [-w * 1.08, my - d * 0.4, 0, my + d, w * 1.08, my - d * 0.4], 0.018, 1);
  }
  soft(s, [-0.13, my - 0.056, 0, my - 0.067, 0.13, my - 0.056], 0.03, 0.3);
}

function layers(n: number, size: number, draw: (c: C, s: C, i: number) => void): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(size * size * 4 * n), mk = () => { return makeCanvas(size, size).getContext('2d', { willReadFrequently: true })!; }, c = mk(), s = mk();
  for (let i = 0; i < n; i++) {
    for (const g of [c, s]) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, size, size); g.setTransform(size, 0, 0, size, 0, 0); }
    draw(c, s, i);
    const a = c.getImageData(0, 0, size, size).data, b = s.getImageData(0, 0, size, size).data, o = i * size * size * 4;
    for (let q = 0; q < a.length; q += 4) { data[o + q] = a[q]; data[o + q + 1] = a[q + 1]; data[o + q + 2] = a[q + 2]; data[o + q + 3] = b[q]; }
  }
  return data;
}
function stack(data: Uint8Array<ArrayBuffer>, n: number, size: number, aniso: number): THREE.DataArrayTexture {
  const t = new THREE.DataArrayTexture(data, size, size, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
const NCLOTH = Object.keys(L).length, NFACE = 5 * NEXPR;
export const paintCloth = (size: number) => layers(NCLOTH, size, (c, s, i) => CLOTH[i](c, s, rng(i * 77 + 5)));
export const paintFaces = (size: number) => layers(NFACE, size, (c, s, i) => face(c, s, Math.floor(i / NEXPR), i % NEXPR));
export const clothTexture = (size: number, aniso: number) => stack(part('cloth', () => paintCloth(size)), NCLOTH, size, aniso);
export const faceTexture = (size: number, aniso: number) => stack(part('faces', () => paintFaces(size)), NFACE, size, aniso);

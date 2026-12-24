// Leaf, frond and bark pictures, painted on a canvas and stacked in one array texture so that every tree shares one material.
import * as THREE from 'three';
import { clamp, rng } from '../../core/shared';
import { makeCanvas } from '../canvas';
import { part } from '../parts';

export const L = {
  barkRain: 0, barkPale: 1, barkPalm: 2, rain: 3, broad: 4, temb: 5, massFine: 6, massBroad: 7,
  frond: 8, blade: 9, fern: 10, frangi: 11, bougain: 12, flame: 13, shrub: 14, hedge: 15,
} as const;
const LAYERS = 16;
type C = CanvasRenderingContext2D;
type R = () => number;
const { cos, sin, PI } = Math;

const hsl = (h: number, s: number, l: number, a = 1) => `hsla(${h.toFixed(1)},${s.toFixed(1)}%,${clamp(l, 0, 100).toFixed(1)}%,${a})`;

/** A leaf from its stalk (x, y) along angle a. wide = where it is widest, 0 stalk .. 1 tip. */
function leaf(c: C, x: number, y: number, a: number, len: number, wid: number, fill: string, rib = '', wide = 0.4) {
  const dx = cos(a) * len, dy = sin(a) * len, nx = -sin(a) * wid * 0.66, ny = cos(a) * wid * 0.66, p = wide * 0.55, q = wide * 0.55 + 0.45;
  c.beginPath(); c.moveTo(x, y);
  c.bezierCurveTo(x + dx * p + nx, y + dy * p + ny, x + dx * q + nx, y + dy * q + ny, x + dx, y + dy);
  c.bezierCurveTo(x + dx * q - nx, y + dy * q - ny, x + dx * p - nx, y + dy * p - ny, x, y);
  c.fillStyle = fill; c.fill();
  if (rib) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx * 0.92, y + dy * 0.92); c.strokeStyle = rib; c.lineWidth = Math.max(0.8, wid * 0.09); c.stroke(); }
}
function line(c: C, w: number, col: string, ...p: number[]) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); }

/** Rain tree / flame tree leaf: a stalk with pairs of side stalks, each with pairs of small oblong leaflets. */
function bipinnate(c: C, r: R, x: number, y: number, a: number, len: number, lum: number, size: number) {
  const n = 4, bend = (r() - 0.5) * 0.9, hue = 82 + r() * 13;
  let px = x, py = y;
  for (let i = 1; i <= n; i++) {
    const t = i / n, aa = a + bend * t, st = len / n * (i === 1 ? 1.3 : 0.9), qx = px + cos(aa) * st, qy = py + sin(aa) * st;
    line(c, 1.3, hsl(66, 26, lum * 0.85), px, py, qx, qy); px = qx; py = qy;
    for (const s of [-1, 1]) {
      const pa = aa + s * (1.05 - 0.45 * t) + (r() - 0.5) * 0.3, pl = len * (0.46 - 0.1 * Math.abs(t - 0.7)) * (0.8 + r() * 0.35), m = Math.round(pl / size / 0.68), l0 = lum + (r() - 0.5) * 5;
      line(c, 0.8, hsl(72, 28, lum * 0.85), px, py, px + cos(pa) * pl, py + sin(pa) * pl);
      for (let j = 1; j <= m; j++) for (const e of [-1, 1]) {
        const q = j / m, k = 0.75 + 0.4 * q;
        leaf(c, px + cos(pa) * pl * q, py + sin(pa) * pl * q, pa + e * (1.05 - 0.4 * q), size * 1.12 * k, size * 0.6 * k, hsl(hue + r() * 7, 38 + r() * 8, l0 + (r() - 0.5) * 8), '', 0.55);
      }
    }
  }
}
/** A twig that branches: calls put(x, y, angle, 0..1 along) wherever a leaf should sit. */
function twigs(c: C, r: R, side: number, reach: number, each: number, wood: string, put: (x: number, y: number, a: number, t: number) => void) {
  const run = (x: number, y: number, a: number, len: number, n: number, w: number, depth: number) => {
    const bend = (r() - 0.5) * 0.7; let px = x, py = y;
    for (let i = 1; i <= n; i++) {
      const t = i / n, aa = a + bend * t, qx = px + cos(aa) * len / n, qy = py + sin(aa) * len / n; line(c, w * (1.1 - 0.75 * t), wood, px, py, qx, qy); px = qx; py = qy; const s = i % 2 ? 1 : -1;
      if (depth && i < n) run(px, py, aa + s * (0.95 - 0.4 * t + r() * 0.2), len * (0.62 - 0.26 * t) * (0.85 + r() * 0.3), each, w * 0.55, 0); else if (!depth || i === n) put(px, py, i === n ? aa : aa + s * (0.75 + r() * 0.35), t);
    }
  };
  run(256, 508, -PI / 2 + (r() - 0.5) * 0.2, reach, side, 6, 1);
}
/** Paint the shaded leaves behind first, then the lit ones: gives one flat card some depth. */
function twice(c: C, seed: number, fn: (r: R, lum: number, k: number) => void) {
  c.save(); c.translate(256, 256); c.scale(0.94, 0.94); c.rotate(0.1); c.translate(-256, -250); fn(rng(seed), 17, 0.6); c.restore(); fn(rng(seed + 9), 27, 1);
}
const rainSpray = (c: C) => twice(c, 3, (r, lum, k) => twigs(c, r, 7, 345, 4, hsl(36, 22, lum * 0.8), (x, y, a) => { if (r() < 0.55 + 0.35 * k) bipinnate(c, r, x, y, a, 62 + r() * 26, lum + r() * 8, 7.4); }));
/** Angsana: feather leaves with broad pointed leaflets that alternate left and right. */
const broadSpray = (c: C) => twice(c, 12, (r, lum, k) => twigs(c, r, 7, 335, 3, hsl(45, 20, lum * 0.9), (x, y, a0) => {
  if (r() > 0.6 + 0.4 * k) return; const n = 7, len = 88 + r() * 34, l0 = lum + r() * 8, hue = 80 + r() * 15, bend = (r() - 0.5) * 1.1; let px = x, py = y;
  for (let j = 1; j <= n; j++) {
    const a = a0 + bend * j / n, qx = px + cos(a) * len / n, qy = py + sin(a) * len / n; line(c, 1.5, hsl(72, 30, l0), px, py, qx, qy); px = qx; py = qy;
    const e = j % 2 ? 1 : -1, s = j === n ? 1.15 : 0.8 + r() * 0.3; leaf(c, px, py, j === n ? a : a + e * (0.95 + r() * 0.35), 36 * s, 21 * s, hsl(hue + r() * 5, 40 + r() * 8, l0 + (r() - 0.5) * 8), hsl(hue - 8, 34, l0 + 9), 0.36);
  }
}));
/** Tembusu: upright tufts of narrow glossy leaves in opposite pairs, yellow-green at the tips. */
function tembSpray(c: C, r: R) {
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 9; i++) {
    const a0 = -PI / 2 + (i / 8 - 0.5) * 2.1 + (r() - 0.5) * 0.2, len = 250 + r() * 170 * (1 - Math.abs(i / 8 - 0.5)), lum = pass ? 27 + r() * 6 : 16 + r() * 4, n = 9;
    let px = 256, py = 506;
    for (let j = 1; j <= n; j++) {
      const a = a0 + (-PI / 2 - a0) * 0.4 * j / n, qx = px + cos(a) * len / n, qy = py + sin(a) * len / n; line(c, 3.4 - j * 0.25, hsl(50, 24, 27), px, py, qx, qy); px = qx; py = qy;
      if (j < 3) continue;
      const young = j / n;
      for (const e of [-1, 1]) leaf(c, px, py, a + e * (0.95 - 0.45 * young) + (r() - 0.5) * 0.3, 52 - 12 * young, 17, hsl(92 - 11 * young + r() * 6, 38 + 8 * young, lum + 6 * young * young + (r() - 0.5) * 6), hsl(74, 38, lum + 14), 0.5);
    }
  }
}
/** Small copies of a spray in a few loose clumps with sky between them: a whole bough on one card, for the middle distance. */
function mass(c: C, src: HTMLCanvasElement, r: R, clumps: number, each: number, scale: number) {
  const t = makeCanvas(src.width, src.width), d = t.getContext('2d')!;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < clumps; i++) {
    const a0 = i * 2.4 + 0.5, q0 = i ? 60 + 122 * Math.sqrt(i / clumps) : 0, x0 = 256 + cos(a0) * q0, y0 = 256 + sin(a0) * q0, turn = (i * 0.77) % 6;
    for (let j = 0; j < each; j++) {
      const a = turn + j / each * PI * 2 + (r() - 0.5) * 0.7, k = scale * (0.8 + r() * 0.4);
      d.globalCompositeOperation = 'copy'; d.drawImage(src, 0, 0); d.globalCompositeOperation = 'source-atop'; d.fillStyle = pass ? `rgba(${r() < 0.5 ? '170,186,90' : '28,46,16'},${r() * 0.22})` : 'rgba(12,22,7,.42)'; d.fillRect(0, 0, t.width, t.height);
      c.save(); c.translate(x0 + (pass ? 0 : 14), y0 + (pass ? 0 : 12)); c.rotate(a + (pass ? 0 : 0.5)); c.drawImage(t, -256 * k, -505 * k, 512 * k, 512 * k); c.restore();
    }
  }
}
/** Palm frond along the picture's height. The strip that wears it is about 1.3 m wide and 4.4 m long. */
function frond(c: C, r: R) {
  const n = 40;
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
    const t = (i + r() * 0.6) / n, y = 500 - t * 470, reach = 250 * Math.min(1, 0.42 + t * 3.2) * Math.sqrt(1 - Math.pow(t, 3.2) * 0.86), drop = 34 + 26 * t - pass * 6, lum = (pass ? 27 : 19) + r() * 9;
    const ex = 256 + s * reach * (0.86 + r() * 0.14), ey = y - drop - r() * 10, w = 2.5 + 0.8 * r();
    c.beginPath(); c.moveTo(256, y + w * 0.5); c.quadraticCurveTo(256 + s * reach * 0.5, y - drop * 0.66 + w * 1.5, ex, ey); c.quadraticCurveTo(256 + s * reach * 0.5, y - drop * 0.66 - w * 1.5, 256, y - w * 0.5);
    c.fillStyle = hsl(80 + r() * 12, 40, lum); c.fill();
  }
  c.beginPath(); c.moveTo(247, 512); c.lineTo(254, 26); c.lineTo(258, 26); c.lineTo(265, 512); c.fillStyle = hsl(68, 40, 42); c.fill();
}
/** Banana and traveller's palm leaf: side veins, torn along them by the wind. */
function blade(c: C, r: R) {
  const half = (t: number) => 236 * Math.pow(sin(PI * clamp(t * 0.93 + 0.055, 0, 1)), 0.55);
  let y = 494;
  while (y > 14) {
    const h = 9 + r() * r() * 62, t0 = 1 - y / 512, t1 = 1 - Math.max(10, y - h) / 512;
    for (const s of [-1, 1]) {
      const w0 = half(t0), w1 = half(t1), sag = 10 + r() * 14, cut = r() < 0.55 ? 3 + r() * 5 : 0, lum = 30 + r() * 6;
      const g = c.createLinearGradient(256, 0, 256 + s * 236, 0); g.addColorStop(0, hsl(82, 46, lum + 7)); g.addColorStop(0.6, hsl(90, 44, lum)); g.addColorStop(1, hsl(74, 42, lum - 3));
      c.beginPath(); c.moveTo(256, y + 1); c.lineTo(256 + s * w0, y - sag); c.lineTo(256 + s * w1 * (0.94 + r() * 0.06), y - h - sag + cut); c.lineTo(256, y - h); c.fillStyle = g; c.fill();
      for (let v = 0; v < h; v += 4.2) line(c, 0.9, hsl(88, 40, lum + (r() < 0.5 ? -6 : 6), 0.6), 256, y - v, 256 + s * (w0 - 4), y - v - sag);
    }
    y -= h;
  }
  c.beginPath(); c.moveTo(243, 512); c.lineTo(253, 12); c.lineTo(259, 12); c.lineTo(269, 512); c.fillStyle = hsl(70, 45, 52); c.fill();
}
/** Left half: bird's-nest fern blade. Right half: a feathery hanging fern. */
function ferns(c: C, r: R) {
  c.beginPath(); c.moveTo(122, 508);
  for (let i = 0; i <= 40; i++) { const t = i / 40, w = 96 * Math.pow(sin(PI * Math.min(1, t * 0.9 + 0.07)), 0.7) + sin(i * 1.3) * 5; c.lineTo(128 - w, 508 - t * 500); }
  for (let i = 40; i >= 0; i--) { const t = i / 40, w = 96 * Math.pow(sin(PI * Math.min(1, t * 0.9 + 0.07)), 0.7) + sin(i * 1.7) * 5; c.lineTo(128 + w, 508 - t * 500); }
  const g = c.createLinearGradient(24, 0, 232, 0); g.addColorStop(0, hsl(78, 52, 34)); g.addColorStop(0.46, hsl(84, 50, 42)); g.addColorStop(0.54, hsl(84, 50, 38)); g.addColorStop(1, hsl(76, 52, 32)); c.fillStyle = g; c.fill();
  for (let y = 40; y < 500; y += 7) for (const s of [-1, 1]) line(c, 1, hsl(82, 45, 28, 0.35), 128, y, 128 + s * 84, y - 22);
  line(c, 5, hsl(35, 40, 14), 128, 508, 128, 40);
  for (let i = 0; i < 34; i++) for (const s of [-1, 1]) { const t = i / 34, w = 104 * Math.pow(sin(PI * Math.min(1, t * 0.86 + 0.1)), 0.8); leaf(c, 384, 500 - t * 480, -PI / 2 + s * 1.2, w, 13, hsl(80 + r() * 12, 44, 27 + r() * 12), '', 0.3); }
  line(c, 4, hsl(50, 35, 28), 384, 508, 384, 24);
}
/** Left half: one frangipani leaf. Right half: a flower cluster. */
function frangi(c: C, r: R) {
  leaf(c, 128, 508, -PI / 2, 500, 205, hsl(92, 40, 27), '', 0.75);
  for (let i = 0; i < 24; i++) for (const s of [-1, 1]) { const t = 0.08 + i / 27, w = 96 * Math.pow(sin(PI * Math.min(1, t * 0.8 + 0.06)), 0.9); line(c, 1.8, hsl(86, 38, 38, 0.7), 128, 508 - t * 500, 128 + s * w, 490 - t * 500); }
  line(c, 7, hsl(78, 40, 50), 128, 508, 128, 14);
  for (let i = 0; i < 9; i++) line(c, 5, hsl(95, 30, 34), 384, 500, 300 + r() * 170, 130 + r() * 220);
  for (let i = 0; i < 13; i++) {
    const x = 384 + (r() - 0.5) * 170, y = 230 + (r() - 0.5) * 330, a0 = r() * 6, s = 40 + r() * 12;
    for (let k = 0; k < 5; k++) { const a = a0 + k * PI * 0.4; leaf(c, x, y, a, s, s * 0.72, hsl(48, 40, 88 + r() * 7), '', 0.62); }
    const g = c.createRadialGradient(x, y, 1, x, y, s * 0.55); g.addColorStop(0, 'rgba(250,178,30,.95)'); g.addColorStop(1, 'rgba(255,215,90,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, s * 0.55, 0, 7); c.fill();
  }
}
function bougain(c: C, r: R) {
  const at = (t: number): [number, number] => [256 + sin(t * 4) * 30, 508 - t * 460];
  for (let i = 0; i < 14; i++) line(c, 4 - i * 0.2, hsl(35, 25, 26), ...at(i / 14), ...at((i + 1) / 14));
  for (let i = 0; i < 46; i++) { const [x, y] = at(r()); leaf(c, x + (r() - 0.5) * 230, y + (r() - 0.5) * 60, r() * 7, 46, 26, hsl(92, 40, 19 + r() * 12), '', 0.4); }
  for (let i = 0; i < 118; i++) {
    const t = i / 118, [x0, y0] = at(t), w = 210 * (0.55 + 0.45 * sin(t * PI)), x = clamp(x0 + (r() + r() - 1) * w, 24, 488), y = clamp(y0 + (r() - 0.5) * 70, 24, 500), a = r() * 7, dark = i < 45 ? 14 : 0, hue = 318 + r() * 10;
    for (let k = 0; k < 3; k++) leaf(c, x, y, a + k * 2.1 + (r() - 0.5) * 0.4, 31, 30, hsl(hue, 74, 43 + r() * 12 - dark), hsl(hue, 60, 34 - dark * 0.4), 0.42);
    c.fillStyle = hsl(50, 60, 84); c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill();
  }
}
/** Flame of the forest: upright sprays of five-petalled orange-red flowers, one petal pale. */
function flame(c: C, r: R) {
  for (let i = 0; i < 9; i++) line(c, 4, hsl(80, 30, 28), 256, 508, 110 + r() * 290, 120 + r() * 200);
  for (let i = 0; i < 64; i++) {
    const a = r() * 7, q = Math.sqrt(r()), x = 256 + cos(a) * q * 200, y = 236 + sin(a) * q * 195, s = 30 + r() * 10, dark = i < 26 ? 13 : 0, a0 = r() * 7;
    for (let k = 0; k < 5; k++) leaf(c, x, y, a0 + k * 1.257, s, s * 0.82, k === 0 && r() < 0.5 ? hsl(30, 80, 72 - dark) : hsl(9 + r() * 11, 88, 47 + r() * 7 - dark), '', 0.72);
  }
}
function shrubSpray(c: C, r: R) {
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 74; i++) {
    const a = -PI / 2 + (r() - 0.5) * 2.5, q = 0.16 + 0.8 * Math.sqrt(r()), x = 256 + cos(a) * q * 238, y = 500 + sin(a) * q * 440, lum = [15, 23, 30][pass] + r() * 8, k = 0.8 + r() * 0.5;
    leaf(c, x, y, a + (r() - 0.5) * 1.5, 54 * k, 25 * k, hsl(86 + r() * 16, 38, lum), hsl(80, 34, lum + 10), 0.42);
  }
}
/** Clipped hedge face. Solid and tiling: every leaf is also drawn one tile over. */
function hedge(c: C, r: R) {
  c.fillStyle = hsl(95, 30, 8); c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1050; i++) {
    const x = r() * 512, y = r() * 512, a = r() * 7, lum = 12 + 19 * i / 1050 + r() * 8, k = 0.7 + r() * 0.5, col = hsl(88 + r() * 16, 38, lum), rib = hsl(80, 34, lum + 8);
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) if (x + ox > -50 && x + ox < 562 && y + oy > -50 && y + oy < 562) leaf(c, x + ox, y + oy, a, 40 * k, 20 * k, col, rib, 0.42);
  }
}
/** Bark, painted per pixel from noise that tiles. */
function bark(d: Uint8ClampedArray, S: number, kind: number, r: R) {
  const N = 64, g = Float32Array.from({ length: N * N }, r), at = (x: number, y: number) => g[((y % N) + N) % N * N + ((x % N) + N) % N];
  const noise = (x: number, y: number, fx: number, fy: number) => { x *= fx; y *= fy; const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), m = (k: number, f: number) => ((k % f) + f) % f; const p = (p: number, q: number) => at(m(p, fx), m(q, fy) + fx); return (p(i, j) * (1 - u) + p(i + 1, j) * u) * (1 - v) + (p(i, j + 1) * (1 - u) + p(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, big = noise(u, v, 4, 3), mid = noise(u, v, 16, 9), fine = noise(u, v, 61, 47); let l: number, R1: number, G1: number, B1: number;
    if (kind === 0) { // rain tree: near black furrows between corky ridges, green film and pale lichen
      const w = u + 0.05 * (noise(u, v, 4, 6) - 0.5) + 0.045 * (noise(u, v, 13, 15) - 0.5), row = noise(u, v, 9, 7), tri = (q: number) => Math.abs(((q % 1) + 1) % 1 - 0.5) * 2;
      const long = Math.pow(tri(w * 13), 4) * clamp(noise(u, v, 13, 6) * 2.2 - 0.35, 0.1, 1), fork = Math.pow(tri(w * 13 + v * 5 + row * 2), 7) * clamp(row * 2 - 0.5, 0, 1), over = Math.pow(tri(v * 9 + row * 3 + noise(u, v, 13, 9)), 9) * clamp(noise(u, v, 13, 11) * 2.4 - 0.9, 0, 1);
      const deep = clamp(Math.max(long, 0.9 * fork, 0.8 * over) + 0.25 * (0.5 - fine), 0, 1);
      l = clamp(1.05 - 0.8 * deep, 0.16, 1.1) * (0.62 + 0.3 * mid + 0.3 * fine);
      const moss = clamp((big - 0.45) * 2.6, 0, 1) * 0.6, lich = clamp((noise(u, v, 9, 8) - 0.74) * 6, 0, 1) * clamp(1 - deep * 2, 0, 1) * 0.6;
      R1 = 88 - 20 * moss + 60 * lich; G1 = 79 + 5 * moss + 66 * lich; B1 = 67 - 24 * moss + 54 * lich;
    } else if (kind === 1) { // pale flaky bark
      l = 0.72 + 0.26 * mid + 0.2 * fine - 0.35 * clamp((noise(u, v, 26, 8) - 0.7) * 5, 0, 1); const m = clamp((big - 0.5) * 3, 0, 1);
      R1 = 132 - 26 * m; G1 = 122 - 12 * m; B1 = 104 - 30 * m;
    } else { // palm: ring scars
      const w = v * 7 + 0.22 * (noise(u, v, 3, 7) - 0.5) + 0.1 * (noise(u, v, 9, 21) - 0.5), ring = Math.abs(((w % 1) + 1) % 1 - 0.5) * 2, faint = 0.12 + 0.3 * noise(u, v, 2, 7);
      l = 0.8 + 0.2 * mid + 0.16 * fine - faint * Math.pow(ring, 7) - 0.16 * clamp((noise(u, v, 34, 5) - 0.66) * 4, 0, 1); const m = clamp((big - 0.5) * 3, 0, 1); R1 = 150 - 20 * m; G1 = 145 - 12 * m; B1 = 132 - 26 * m;
    }
    const o = (y * S + x) * 4; d[o] = R1 * l; d[o + 1] = G1 * l; d[o + 2] = B1 * l; d[o + 3] = 255;
  }
}

/** The first three layers. */
export function paintBark(S: number): Uint8Array<ArrayBuffer> { const out = new Uint8Array(S * S * 12); for (let k = 0; k < 3; k++) bark(new Uint8ClampedArray(out.buffer, k * S * S * 4, S * S * 4), S, k, rng(k + 31)); return out; }
/** All layers, with room for the bark. */
export function paintLeaves(S: number): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(S * S * 4 * LAYERS), keep: HTMLCanvasElement[] = [];
  const paint = (layer: number, fn: (c: C, r: R) => void) => {
    const cv = makeCanvas(S, S), c = cv.getContext('2d', { willReadFrequently: true })!; c.scale(S / 512, S / 512);
    fn(c, rng(layer * 77 + 5)); keep[layer] = cv; const px = c.getImageData(0, 0, S, S).data;
    // see-through texels take the average leaf colour, else small mips get dark rims
    let a = 0, m0 = 0, m1 = 0, m2 = 0; for (let i = 0; i < px.length; i += 4) { const w = px[i + 3]; a += w; m0 += px[i] * w; m1 += px[i + 1] * w; m2 += px[i + 2] * w; }
    m0 /= a; m1 /= a; m2 /= a;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, o = ((S - 1 - y) * S + x + layer * S * S) * 4, k = px[i + 3] > 100; data[o] = k ? px[i] : m0; data[o + 1] = k ? px[i + 1] : m1; data[o + 2] = k ? px[i + 2] : m2; data[o + 3] = px[i + 3]; }
  };
  paint(L.rain, rainSpray); paint(L.broad, broadSpray); paint(L.temb, tembSpray);
  paint(L.massFine, (c, r) => mass(c, keep[L.rain], r, 9, 2, 0.25)); paint(L.massBroad, (c, r) => mass(c, keep[L.broad], r, 9, 2, 0.28));
  paint(L.frond, frond); paint(L.blade, blade); paint(L.fern, ferns); paint(L.frangi, frangi); paint(L.bougain, bougain); paint(L.flame, flame); paint(L.shrub, shrubSpray); paint(L.hedge, hedge);
  return data;
}
export function makeLeafTexture(S: number): THREE.DataArrayTexture {
  const data = part('leaves', () => paintLeaves(S)); data.set(part('bark', () => paintBark(S)));
  const t = new THREE.DataArrayTexture(data, S, S, LAYERS);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

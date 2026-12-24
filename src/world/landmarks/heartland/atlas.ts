// One canvas for every card in this folder: leaves, railings, clock face, shop shelves and all lettering. Drawn once, on first use.
import type * as THREE from 'three';
import { makeCanvas } from '../../canvas';
import { picture, pixels } from '../../flat';
import { part } from '../../parts';
import { rng } from '../../../core/shared';

interface Tile { u0: number; v0: number; u1: number; v1: number; ar: number }
const S = 1024, H = 1280;
type C = CanvasRenderingContext2D;
type Draw = (c: C, w: number, h: number) => void;

const LATIN = '"Helvetica Neue", Helvetica, Arial, "Liberation Sans", sans-serif', SERIF = '"Times New Roman", "Liberation Serif", Georgia, serif', HAN = '"Noto Serif CJK SC", "Songti SC", SimSun, "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", serif', TAMIL = '"Noto Sans Tamil", "Tamil Sangam MN", Latha, Nirmala UI, sans-serif', ARAB = '"Noto Naskh Arabic", "Geeza Pro", "Traditional Arabic", Arial, serif';
/** text, height px, ink, board colour ('' = loose letters), font, weight */
type Txt = [string, number, string, string?, string?, string?];
const TEXT: Record<string, Txt> = {
  sultan: ['MASJID SULTAN', 30, '#2d5a3c', '', SERIF], sultanJawi: ['مسجد سلطان', 38, '#c79a2e', '', ARAB],
  btrtHan: ['佛牙寺龍華院', 40, '#e7bd52', '#26120d', HAN], btrt: ['BUDDHA TOOTH RELIC TEMPLE', 26, '#e9c566', '#5a1713', SERIF],
  mari: ['SRI MARIAMMAN TEMPLE', 28, '#8c1f1a', '#f5ecd2'], mariT: ['ஸ்ரீ மாரியம்மன் கோவில்', 32, '#8c1f1a', '#f5ecd2', TAMIL],
  veera: ['SRI VEERAMAKALIAMMAN TEMPLE', 26, '#f4d35e', '#7a1d16'], veeraT: ['ஸ்ரீ வீரமாகாளியம்மன் ஆலயம்', 30, '#f4d35e', '#7a1d16', TAMIL],
  jamae: ['MASJID JAMAE (CHULIA)', 26, '#f4f1e2', '#1f6b48'],
  gaf: ['MASJID ABDUL GAFOOR', 28, '#f4efd8', '#2f7a4a'],
  pin: ['THE PINNACLE@DUXTON', 30, '#4b4a47', ''],
  ppc: ["PEOPLE'S PARK COMPLEX", 34, '#ffffff', '#c22f22'], ppcH: ['珍珠坊', 44, '#ffe28a', '#c22f22', HAN],
  lps: ['LAU PA SAT', 38, '#f7ecd0', '#5b2a1c', SERIF], lpsH: ['老巴刹', 38, '#f7ecd0', '#5b2a1c', HAN],
  gmc: ['GOLDEN MILE COMPLEX', 32, '#3d3a34', ''], gmcT: ['黄金坊', 40, '#d8a21c', '', HAN],
  tekka: ['TEKKA CENTRE 竹脚中心', 32, '#ffffff', '#1f5ea8'], baz: ['SALEEM CENTRE', 38, '#fff6da', '#0f6a3c'], baz24: ['OPEN 24 HOURS', 34, '#ffe24d', '#b3231c'], bazT: ['சலீம் சென்டர்', 32, '#fff6da', '#0f6a3c', TAMIL],
  ctc: ['CHINATOWN COMPLEX', 32, '#ffffff', '#a3262a'], ctcH: ['牛车水大厦', 38, '#ffe28a', '#a3262a', HAN], ctcF: ['MARKET & FOOD CENTRE 熟食中心', 26, '#ffffff', '#1c7a63'],
  malay: ['TAMAN WARISAN MELAYU', 26, '#6b4a18', '', SERIF], ell: ['ELLISON BUILDING', 28, '#8a7350', '', SERIF], ellY: ['1924', 34, '#8a7350', '', SERIF],
  tbm: ['TIONG BAHRU MARKET', 32, '#8f2f22', ''], tbmH: ['中峇鲁市场', 36, '#8f2f22', '', HAN], newton: ['NEWTON FOOD CENTRE', 34, '#ffffff', '#1c6b52'],
  sikh: ['CENTRAL SIKH TEMPLE', 28, '#8a6a2a', ''], guoco: ['TANJONG PAGAR CENTRE', 28, '#dfe6ea', ''], m1: ['MARINA ONE', 34, '#4c4f52', ''], duo: ['DUO', 38, '#e8dcc0', ''],
  gate: ['THE GATEWAY', 30, '#d9e2e8', ''], park: ['PARKVIEW SQUARE', 30, '#d8b26a', '', SERIF], uob: ['UOB PLAZA', 34, '#3c4248', ''], ocbc: ['OCBC CENTRE', 32, '#50545a', ''], rep: ['REPUBLIC PLAZA', 30, '#d9dee2', ''], cap: ['CAPITASPRING', 30, '#e9e4dc', ''], roy: ['PARKROYAL COLLECTION', 28, '#efe6d4', ''],
  bow: ['BOWYER BLOCK', 26, '#5a544a', '', SERIF], tanT: ['秀松', 40, '#e8c25a', '#1c1411', HAN], koon: ['MOH GUAN TERRACE', 24, '#7a2e22', ''],
  s1: ['HAI YAN PORRIDGE', 24, '#fff', '#b5281f'], s2: ['AH HOCK SATAY BBQ', 24, '#ffe14d', '#1b1b1b'], s3: ['ROJAK · POPIAH', 24, '#fff', '#c26a14'], s4: ['TEH TARIK STALL', 24, '#fff', '#1d6b8c'], s5: ['水果 FRUIT JUICE', 24, '#fff', '#3a8a35'], s6: ['LAKSA 叻沙', 24, '#fff', '#a81d4b'], s7: ['BRIYANI HOUSE', 24, '#ffe9a8', '#5d1f6e'], s8: ['GOLD & JEWELLERY', 24, '#ffdf7a', '#5a0f14'], s9: ['TAILOR · TEXTILES', 24, '#fff', '#274a8f'],
  b55: ['55', 34, '#8f2f22', ''], b57: ['57', 34, '#8f2f22', ''], b58: ['58', 34, '#8f2f22', ''], b78: ['78', 34, '#8f2f22', ''],
};

const leafy = (seed: number, n: number, long: number, cols: string[]): Draw => (c, w, h) => {
  const r = rng(seed); // dark leaves first, bright on top, thinning to the rim so the outline is ragged
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 0.40, x = w * (0.5 + Math.cos(a) * d), y = h * (0.52 + Math.sin(a) * d * 0.98), s = w * (0.045 + r() * 0.05);
    c.save(); c.translate(x, y); c.rotate(a + (r() - 0.5) * 1.6 + 1.57); c.fillStyle = cols[Math.min(cols.length - 1, Math.floor((i / n) * cols.length * 0.8 + r() * 1.4))];
    c.beginPath(); c.moveTo(0, -s * long); c.quadraticCurveTo(s * 0.62, -s * 0.2, 0, s * long * 0.7); c.quadraticCurveTo(-s * 0.62, -s * 0.2, 0, -s * long); c.fill(); c.restore();
  }
};
const TILES: [string, number, number, Draw][] = [
  ['leaf', 192, 192, leafy(3, 330, 1.3, ['#1f3512', '#2c4a18', '#3f6420', '#567d2c', '#769a3c'])],
  ['fern', 128, 128, leafy(9, 190, 2.5, ['#24421a', '#35602a', '#4d8238', '#73a64c'])],
  ['bloom', 104, 104, (c, w, h) => { leafy(5, 170, 1.2, ['#29481c', '#416a28', '#5d8a36'])(c, w, h); const r = rng(8); for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.4; c.fillStyle = ['#d43f86', '#e86aa5', '#b92a6c'][i % 3]; c.beginPath(); c.arc(w * (0.5 + Math.cos(a) * d), h * (0.5 + Math.sin(a) * d), 3.4, 0, 6.3); c.fill(); } }],
  ['vine', 128, 192, (c, w, h) => { const r = rng(12); for (let k = 0; k < 15; k++) { const x0 = w * (0.05 + 0.9 * (k + r() * 0.6) / 15), L = h * (0.35 + r() * 0.63); for (let y = 0; y < L; y += 5) { const s = 5.5 + r() * 4, x = x0 + Math.sin(y * 0.06 + k) * 3 + (r() - 0.5) * 7; c.fillStyle = ['#2b4a1b', '#3d6526', '#588434', '#77a045'][Math.floor(r() * 4)]; c.beginPath(); c.ellipse(x, y + 3, s * 0.5, s * 0.8, r() * 3, 0, 6.3); c.fill(); } } }],
  ['palm', 88, 192, (c, w, h) => { c.lineCap = 'round'; c.strokeStyle = '#6d7a34'; c.lineWidth = 5; c.beginPath(); c.moveTo(w / 2, h); c.lineTo(w / 2, 8); c.stroke(); for (let i = 0; i < 30; i++) { const t = i / 30, y = h * (0.99 - t * 0.95), L = w * 0.5 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.8)) * 0.98; for (const sd of [-1, 1]) { c.strokeStyle = ['#355a1e', '#456e27', '#587f31'][i % 3]; c.lineWidth = 4.2 - t * 1.6; c.beginPath(); c.moveTo(w / 2, y); c.quadraticCurveTo(w / 2 + sd * L * 0.6, y - 12, w / 2 + sd * L, y - 2 + 14 * (1 - t)); c.stroke(); } } }],
  ['rail', 192, 64, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, 9); c.fillRect(0, h - 8, w, 8); for (let i = 0; i < 8; i++) { const x = (i + 0.5) * w / 8; c.beginPath(); c.moveTo(x - 3, 8); c.bezierCurveTo(x - 4, 26, x - 9, 34, x - 8, 42); c.lineTo(x - 4, h - 8); c.lineTo(x + 4, h - 8); c.lineTo(x + 8, 42); c.bezierCurveTo(x + 9, 34, x + 4, 26, x + 3, 8); c.fill(); } }],
  ['bars', 192, 64, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 10, w, 5); for (let i = 0; i < 16; i++) c.fillRect((i + 0.5) * w / 16 - 2, 0, 4, h); }],
  ['fence', 192, 96, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 18, w, 6); c.fillRect(0, h - 16, w, 6); for (let i = 0; i < 12; i++) { const x = (i + 0.5) * w / 12; c.fillRect(x - 2.4, 10, 4.8, h); c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 5, 12); c.lineTo(x - 5, 12); c.fill(); } }],
  ['crest', 192, 56, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, h - 14, w, 14); for (let i = 0; i < 6; i++) { const x = (i + 0.5) * w / 6; c.beginPath(); c.moveTo(x - 7, h - 12); c.lineTo(x - 7, 34); c.bezierCurveTo(x - 17, 28, x - 11, 16, x, 1); c.bezierCurveTo(x + 11, 16, x + 17, 28, x + 7, 34); c.lineTo(x + 7, h - 12); c.fill(); } }],
  ['iron', 160, 80, (c, w, h) => { // cast-iron spandrel: scrolls between two rails
    c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); c.lineWidth = 5; for (let i = 0; i < 4; i++) { const x = (i + 0.5) * w / 4; c.beginPath(); c.arc(x, h / 2, 15, 0, 6.3); c.stroke(); c.beginPath(); c.arc(x, h / 2, 4, 0, 6.3); c.stroke(); c.beginPath(); c.moveTo(x - 20, 3); c.lineTo(x - 10, h / 2 - 12); c.moveTo(x + 20, 3); c.lineTo(x + 10, h / 2 - 12); c.moveTo(x - 20, h - 3); c.lineTo(x - 10, h / 2 + 12); c.moveTo(x + 20, h - 3); c.lineTo(x + 10, h / 2 + 12); c.stroke(); } }],
  ['clock', 104, 104, (c, w) => { const m = w / 2; c.fillStyle = '#3b332a'; c.beginPath(); c.arc(m, m, m - 1, 0, 6.3); c.fill(); c.fillStyle = '#f6f1e0'; c.beginPath(); c.arc(m, m, m - 7, 0, 6.3); c.fill(); c.fillStyle = '#221d18'; for (let i = 0; i < 12; i++) { c.save(); c.translate(m, m); c.rotate(i * Math.PI / 6); c.fillRect(i % 3 ? -1.4 : -2.6, -m + 11, i % 3 ? 2.8 : 5.2, i % 3 ? 7 : 12); c.restore(); } c.save(); c.translate(m, m); c.rotate(-1.05); c.fillRect(-2.6, -24, 5.2, 28); c.rotate(2.1); c.fillRect(-1.9, -36, 3.8, 41); c.restore(); }],
  ['shopA', 192, 104, (c, w, h) => { const r = rng(21); c.fillStyle = '#c9b58e'; c.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < w; ) { const s = 5 + r() * 9; c.fillStyle = `hsl(${[8, 22, 36, 45, 130, 205, 350][r() * 7 | 0]},${22 + r() * 38 | 0}%,${26 + r() * 40 | 0}%)`; const hh = 15 + r() * 9; c.fillRect(x, 27 * (y + 1) - hh, s - 1, hh); x += s; } c.fillStyle = '#7b6a4c'; for (let y = 1; y < 5; y++) c.fillRect(0, 27 * y, w, 3); }],
  ['shopB', 192, 104, (c, w, h) => { const r = rng(4); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f2e6c4'); g.addColorStop(1, '#6b5a43'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) { c.fillStyle = ['#b5281f', '#1d6b8c', '#c26a14', '#2f7a3a', '#7a2a6a', '#d0a020'][i]; c.fillRect(i * w / 6 + 3, 4, w / 6 - 6, 17); c.fillStyle = '#fff'; for (let k = 0; k < 4; k++) c.fillRect(i * w / 6 + 7 + k * 6, 9, 4, 7); c.fillStyle = '#d9d4c8'; c.fillRect(i * w / 6 + 2, 66, w / 6 - 4, 6); c.fillStyle = '#8d8b86'; c.fillRect(i * w / 6 + 2, 72, w / 6 - 4, 40); for (let k = 0; k < 5; k++) { c.fillStyle = `hsl(${20 + r() * 40 | 0},60%,${40 + r() * 30 | 0}%)`; c.fillRect(i * w / 6 + 5 + k * 6, 54 + r() * 5, 5, 12); } c.fillStyle = '#3a2d24'; c.beginPath(); c.arc(i * w / 6 + 19, 40, 5, 0, 6.3); c.fill(); c.fillStyle = '#e8e4da'; c.fillRect(i * w / 6 + 12, 45, 14, 18); } }],
  ['door', 72, 104, (c, w, h) => { c.fillStyle = '#5a3018'; c.fillRect(0, 0, w, h); c.fillStyle = '#7a4524'; for (const x of [4, w / 2 + 2]) for (let y = 0; y < 4; y++) c.fillRect(x, 4 + y * 27, w / 2 - 6, 23); c.fillStyle = '#d8ab3f'; for (const x of [8, 20, w / 2 + 6, w / 2 + 18]) for (let y = 0; y < 8; y++) { c.beginPath(); c.arc(x + 3, 9 + y * 13.4, 2.4, 0, 6.3); c.fill(); } c.fillStyle = '#1d0e07'; c.fillRect(w / 2 - 1, 0, 2, h); }],
  ['doorR', 72, 104, (c, w, h) => { c.fillStyle = '#7c1a12'; c.fillRect(0, 0, w, h); c.fillStyle = '#a02a1b'; for (const x of [4, w / 2 + 2]) for (let y = 0; y < 4; y++) c.fillRect(x, 4 + y * 27, w / 2 - 6, 23); c.fillStyle = '#d8ab3f'; for (const x of [8, 20, w / 2 + 6, w / 2 + 18]) for (let y = 0; y < 8; y++) { c.beginPath(); c.arc(x + 3, 9 + y * 13.4, 2.4, 0, 6.3); c.fill(); } c.fillStyle = '#2a0805'; c.fillRect(w / 2 - 1, 0, 2, h); }],
  ['lat', 96, 96, (c, w) => { c.fillStyle = '#2a1410'; c.fillRect(0, 0, w, w); c.strokeStyle = '#c99a3e'; c.lineWidth = 4; for (let i = 0; i <= 6; i++) { c.beginPath(); c.moveTo(i * w / 6, 0); c.lineTo(i * w / 6, w); c.moveTo(0, i * w / 6); c.lineTo(w, i * w / 6); c.stroke(); } c.lineWidth = 2; for (let i = -6; i < 6; i++) { c.beginPath(); c.moveTo(i * w / 6, 0); c.lineTo((i + 6) * w / 6, w); c.moveTo((i + 6) * w / 6, 0); c.lineTo(i * w / 6, w); c.stroke(); } }],
  ['white', 8, 8, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); }],
];

export const tiles: Record<string, Tile> = {};
/** Also fills `tiles`. */
export function paintAtlas(low: boolean) {
  const k = low ? 0.5 : 1, cv = makeCanvas(S * k, H * k), c = cv.getContext('2d')!; c.scale(k, k);
  const jobs: [string, number, number, Draw][] = [...TILES];
  for (const [key, [t, px, ink, board = '', font = LATIN, wt = 'bold']] of Object.entries(TEXT)) {
    c.font = `${wt} ${px}px ${font}`; const w = Math.min(500, Math.ceil(c.measureText(t).width) + (board ? 20 : 8)), h = Math.ceil(px * (board ? 1.5 : 1.3));
    jobs.push([key, w, h, (d) => { if (board) { d.fillStyle = board; d.fillRect(0, 0, w, h); d.strokeStyle = ink; d.globalAlpha = 0.45; d.lineWidth = 1.5; d.strokeRect(3, 3, w - 6, h - 6); d.globalAlpha = 1; } d.font = `${wt} ${px}px ${font}`; d.fillStyle = ink; d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillText(t, w / 2, h / 2 + px * 0.04, w - 6); }]);
  }
  jobs.sort((a, b) => b[2] - a[2]); const rows: { y: number; h: number; x: number }[] = []; let end = 2; // first shelf with room
  for (const [key, w, h, draw] of jobs) {
    let r = rows.find((q) => q.h >= h && q.x + w + 2 <= S); if (!r) { r = { y: end, h, x: 2 }; rows.push(r); end += h + 3; }
    if (r.y + h > H) { console.error('heartland atlas full at', key); break; }
    const { x, y } = r; r.x += w + 3; c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); draw(c, w, h); c.restore();
    tiles[key] = { u0: (x + 0.7) / S, u1: (x + w - 0.7) / S, v0: 1 - (y + h - 0.7) / H, v1: 1 - (y + 0.7) / H, ar: w / h };
  }
  return { art: pixels(cv), tiles };
}
let tex: THREE.Texture | null = null;
export function atlasTexture(low: boolean) {
  if (tex) return tex; const p = part('heartland', () => paintAtlas(low)); Object.assign(tiles, p.tiles);
  tex = picture(p.art); tex.anisotropy = 4; return tex;
}

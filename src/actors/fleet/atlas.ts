// One canvas picture for the whole fleet: number plate letters, lamps, grilles, liveries. Alpha 0 = the material's own colour shows.
import { makeCanvas } from '../../world/canvas';
import type { Rect } from './mesh';

type Ctx2 = CanvasRenderingContext2D;
const S = 1024, FONT = 'Arial, Helvetica, sans-serif';
export const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', GW = 32, GH = 48; // cell size, 18 to a row
export interface Atlas { r: Record<CellName, Rect>; glyph0: [number, number] }
/** Stacked cells (variants) return the first one; the shader steps down by one cell height. */
const CELLS = {
  glyphs: [576, 96, glyphs], headA: [192, 96, headA], headB: [192, 96, headB], headC: [96, 96, headC], tailA: [192, 96, tailA], tailB: [96, 128, tailB], tailC: [64, 112, tailC],
  bars: [192, 64, bars], mesh: [128, 64, meshGrille], hub: [96, 96, hub],
  taxi_blue: [256, 80, taxi('Biru Cab', '6555 2333', '#ffffff', '#ffd84a')], taxi_yellow: [256, 80, taxi('Lemon Cab', '6555 8181', '#14316b', '#14316b')], taxi_red: [256, 80, taxi('Cheng Cab', '6555 1668', '#ffffff', '#ffe9a8')],
  signs: [144, 132, signs], van: [288, 352, vans], truck: [448, 504, trucks], polis: [288, 72, polis], crest: [72, 72, crest],
  makan: [152, 152, makan], tapao: [152, 152, tapao], blinds: [224, 144, blinds], side: [192, 36, busName], weights: [160, 88, weights], disc: [64, 64, disc], stripes: [128, 32, stripes], louvre: [64, 64, louvre],
} satisfies Record<string, [number, number, (g: Ctx2, w: number, h: number) => void]>;
export type CellName = keyof typeof CELLS;

export function paintAtlas(): Atlas & { cv: HTMLCanvasElement } {
  const cv = makeCanvas(S, S);
  const g = cv.getContext('2d')!, Q = 8, N = S / Q, used = new Uint8Array(N * N), r = {} as Record<CellName, Rect>;
  used[0] = 1; // top left block stays empty: the uv of everything without a picture
  const names = (Object.keys(CELLS) as CellName[]).sort((a, b) => CELLS[b][1] - CELLS[a][1] || CELLS[b][0] - CELLS[a][0]);
  let glyph0: [number, number] = [0, 0];
  for (const n of names) {
    const [w, h, draw] = CELLS[n], bw = Math.ceil((w + 8) / Q), bh = Math.ceil((h + 8) / Q);
    const free = (x: number, y: number) => { for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) if (used[(y + j) * N + x + i]) return false; return true; };
    let ok = false;
    for (let y = 0; y + bh <= N && !ok; y++) for (let x = 0; x + bw <= N; x++) if (free(x, y)) {
      for (let j = 0; j < bh; j++) used.fill(1, (y + j) * N + x, (y + j) * N + x + bw);
      const px = x * Q + 4, py = y * Q + 4; if (n === 'glyphs') glyph0 = [px / S, py / S];
      g.save(); g.beginPath(); g.rect(px, py, w, h); g.clip(); g.translate(px, py); draw(g, w, h); g.restore();
      r[n] = [(px + 1) / S, (py + 1) / S, (px + w - 1) / S, (py + h - 1) / S]; ok = true; break;
    }
    if (!ok) console.error('fleet atlas full at', n);
  }
  return { cv, r, glyph0 };
}

const fill = (g: Ctx2, c: string | CanvasGradient, x: number, y: number, w: number, h: number, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const text = (g: Ctx2, s: string, x: number, y: number, px: number, c: string, o: { w?: number; align?: CanvasTextAlign; style?: string } = {}) => { g.font = `${o.style ?? 'bold'} ${px}px ${FONT}`; g.textAlign = o.align ?? 'left'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, x, y, o.w); };
const lin = (g: Ctx2, x0: number, y0: number, x1: number, y1: number, ...c: string[]) => { const k = g.createLinearGradient(x0, y0, x1, y1); c.forEach((q, i) => k.addColorStop(i / (c.length - 1), q)); return k; };

function glyphs(g: Ctx2) { for (let i = 0; i < 36; i++) { g.save(); g.translate((i % 18) * GW + GW / 2, Math.floor(i / 18) * GH + GH / 2 + 2); g.scale(0.82, 1); text(g, GLYPHS[i], 0, 0, 46, '#fff', { align: 'center', w: 36 }); g.restore(); } }
function bulb(g: Ctx2, x: number, y: number, r: number, inner = '#f6f9ff') {
  const k = g.createRadialGradient(x - r * 0.2, y - r * 0.25, r * 0.05, x, y, r); k.addColorStop(0, inner); k.addColorStop(0.35, '#aeb6c0'); k.addColorStop(0.7, '#3d444c'); k.addColorStop(0.85, '#9aa2aa'); k.addColorStop(1, '#1c2024');
  g.fillStyle = k; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
}
// u runs from the middle of the car outwards round the corner
function headA(g: Ctx2, w: number, h: number) {
  fill(g, lin(g, 0, 0, 0, h, '#1b2026', '#2e353c', '#15191d'), 0, 0, w, h);
  bulb(g, 58, 50, 27); bulb(g, 116, 50, 24);
  fill(g, '#f2f6ff', 6, 84, 150, 7, 3); fill(g, '#f2f6ff', 150, 24, 7, 66, 3);
  fill(g, lin(g, 160, 0, w, 0, '#e08a2a', '#c96f12'), 163, 22, 24, 60, 4);
  fill(g, 'rgba(255,255,255,.12)', 0, 0, w, 12);
}
function headB(g: Ctx2, w: number, h: number) {
  fill(g, lin(g, 0, 0, 0, h, '#7f8890', '#c3c9ce', '#6d757c'), 0, 0, w, h);
  for (let i = 0; i < 16; i++) fill(g, 'rgba(30,36,42,.18)', i * 12, 0, 2, h);
  bulb(g, 74, 50, 36, '#ffffff'); bulb(g, 134, 52, 22, '#ffffff');
  fill(g, lin(g, 158, 0, w, 0, '#ef9a34', '#d57a18'), 162, 8, 26, 80, 5); fill(g, 'rgba(20,24,28,.7)', 0, 0, w, 4); fill(g, 'rgba(20,24,28,.7)', 0, h - 4, w, 4);
}
function headC(g: Ctx2, w: number, h: number) { fill(g, '#23272b', 0, 0, w, h); fill(g, lin(g, 0, 0, 0, h, '#aeb5bb', '#e3e7ea', '#8c949a'), 4, 4, w - 8, h - 8, 12); bulb(g, w / 2, h / 2, 36, '#ffffff'); }
function tailA(g: Ctx2, w: number, h: number) {
  fill(g, lin(g, 0, 0, 0, h, '#5c0a0c', '#8d1013', '#3f0608'), 0, 0, w, h);
  fill(g, '#ff3b30', 8, 12, w - 20, 9, 4); fill(g, '#ff3b30', 8, 12, 9, 50, 4); fill(g, '#d81f1c', 24, 28, 84, 30, 4);
  for (let i = 0; i < 8; i++) fill(g, 'rgba(60,0,0,.45)', 26 + i * 10.4, 28, 2, 30);
  fill(g, '#d9862c', 116, 28, 62, 30, 4); fill(g, '#cfd3d6', 24, 66, 84, 18, 4); fill(g, 'rgba(255,255,255,.14)', 0, 0, w, 7);
}
function tailB(g: Ctx2, w: number, h: number) {
  fill(g, lin(g, 0, 0, w, 0, '#7d0e11', '#a11417', '#5a080a'), 0, 0, w, h); fill(g, '#ff3b30', 10, 8, 10, h - 16, 5); fill(g, '#e2231f', 28, 10, w - 38, 46, 5);
  fill(g, '#dd8a2e', 28, 62, w - 38, 28, 4); fill(g, '#d3d7da', 28, 96, w - 38, 22, 4); fill(g, 'rgba(255,255,255,.13)', 0, 0, 8, h);
}
function tailC(g: Ctx2, w: number, h: number) { fill(g, '#1b1d1f', 0, 0, w, h, 6); fill(g, '#c81c1a', 5, 5, w - 10, 42, 4); fill(g, '#dc862a', 5, 50, w - 10, 28, 4); fill(g, '#d6dadd', 5, 81, w - 10, 26, 4); for (let i = 0; i < 7; i++) fill(g, 'rgba(0,0,0,.16)', 5, 10 + i * 14, w - 10, 2); }
function bars(g: Ctx2, w: number, h: number) { fill(g, '#090a0b', 0, 0, w, h); for (let i = 0; i < 5; i++) fill(g, lin(g, 0, i * 13, 0, i * 13 + 7, '#8d9296', '#2d3033'), 0, i * 13 + 2, w, 5); }
function meshGrille(g: Ctx2, w: number, h: number) { fill(g, '#060707', 0, 0, w, h); g.fillStyle = '#26292c'; for (let j = 0; j < 11; j++) for (let i = 0; i < 22; i++) { g.beginPath(); g.ellipse(i * 6 + (j % 2) * 3, j * 6 + 3, 2.6, 1, 0, 0, 7); g.fill(); } }
function hub(g: Ctx2, w: number) { const c = w / 2; fill(g, '#9ea2a6', 0, 0, w, w); g.fillStyle = '#4c5054'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.arc(c + Math.cos(a) * 34, c + Math.sin(a) * 34, 6, 0, 7); g.fill(); } g.fillStyle = '#c9ccce'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39; g.beginPath(); g.arc(c + Math.cos(a) * 20, c + Math.sin(a) * 20, 3, 0, 7); g.fill(); } }
function taxi(name: string, tel: string, a: string, b: string) { return (g: Ctx2, w: number) => { text(g, name, w / 2, 27, 46, a, { align: 'center', w: w - 8, style: 'italic bold' }); text(g, tel, w / 2, 62, 28, b, { align: 'center' }); }; }
function signs(g: Ctx2, w: number) { ([['BIRU', '#0f3f9c'], ['LEMON', '#f3c613'], ['CHENG', '#b5161b']] as const).forEach(([n, c], i) => { fill(g, '#fbfaf2', 0, i * 44, w, 44); fill(g, c, 0, i * 44, w, 13); text(g, n, w / 2, i * 44 + 7, 12, i === 1 ? '#14316b' : '#fff', { align: 'center' }); text(g, 'TAXI', w / 2, i * 44 + 29, 29, '#15181b', { align: 'center' }); }); }
function vans(g: Ctx2, w: number) {
  const row = (i: number, f: () => void) => { g.save(); g.translate(0, i * 88); g.beginPath(); g.rect(0, 0, w, 88); g.clip(); f(); g.restore(); };
  row(0, () => { text(g, 'AH SENG', 4, 26, 42, '#15539e', { style: 'italic bold' }); text(g, 'AIRCON SERVICING', 4, 60, 23, '#d0282b'); text(g, 'Tel 6555 0912', 4, 80, 14, '#333'); g.strokeStyle = '#2f8fd8'; g.lineWidth = 5; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(240 - Math.cos(a) * 24, 32 - Math.sin(a) * 24); g.lineTo(240 + Math.cos(a) * 24, 32 + Math.sin(a) * 24); g.stroke(); } });
  row(1, () => { fill(g, '#1d7a46', 0, 4, w, 48, 6); text(g, 'Kopi Tiam Supplies', w / 2, 29, 28, '#fff6dc', { align: 'center' }); text(g, 'Coffee powder • Kaya • Cups', w / 2, 68, 17, '#1d5c38', { align: 'center' }); });
  row(2, () => { text(g, 'Lim & Daughters', 4, 26, 35, '#7a1d3a', { style: 'italic bold' }); text(g, 'FLORIST  •  SINCE 1974', 4, 60, 20, '#3f7d3a'); for (let k = 0; k < 5; k++) { const a = k * 1.257; g.fillStyle = '#e4568c'; g.beginPath(); g.arc(262 + Math.cos(a) * 11, 66 + Math.sin(a) * 11, 8, 0, 7); g.fill(); } g.fillStyle = '#ffd34d'; g.beginPath(); g.arc(262, 66, 6, 0, 7); g.fill(); });
  row(3, () => { text(g, 'CHUAN HUAT', 4, 24, 40, '#1a1a1a'); fill(g, '#ef7d18', 0, 46, w, 26); text(g, 'PLUMBING & ELECTRICAL', w / 2, 60, 19, '#fff', { align: 'center' }); });
}
function trucks(g: Ctx2, w: number) {
  const row = (i: number, f: () => void) => { g.save(); g.translate(0, i * 168); g.beginPath(); g.rect(0, 0, w, 168); g.clip(); f(); g.restore(); };
  row(0, () => { g.fillStyle = '#e4572e'; g.beginPath(); g.moveTo(0, 168); g.lineTo(0, 118); g.quadraticCurveTo(240, 168, w, 60); g.lineTo(w, 168); g.fill(); text(g, 'Pandan Movers', 16, 52, 54, '#1c2f55', { w: w - 30 }); text(g, 'House • Office • Piano also can', 18, 98, 22, '#e4572e'); });
  row(1, () => { fill(g, '#0f5fa8', 0, 0, w, 168); text(g, 'COLD KING', w / 2, 58, 66, '#fff', { align: 'center', style: 'italic bold' }); text(g, 'FROZEN SEAFOOD PTE LTD', w / 2, 112, 26, '#bfe4ff', { align: 'center' }); for (let i = 0; i < 9; i++) fill(g, '#fff', i * 52 - 6, 144, 30, 8, 4); });
  row(2, () => { fill(g, '#f7c51e', 0, 112, w, 56); text(g, 'Tan Brothers', 14, 46, 60, '#a01c1c', { w: w - 24 }); text(g, 'RICE • OIL • DRY GOODS', 16, 90, 24, '#222'); text(g, 'Tel 6555 7788', w / 2, 141, 32, '#a01c1c', { align: 'center' }); });
}
function polis(g: Ctx2, w: number, h: number) { text(g, 'POLIS', w / 2, h / 2 + 2, 74, '#ffffff', { align: 'center', w: w - 12, style: 'italic bold' }); }
function crest(g: Ctx2, w: number) { const c = w / 2; g.fillStyle = '#16356f'; g.beginPath(); g.arc(c, c, c - 2, 0, 7); g.fill(); g.strokeStyle = '#e8c860'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#e8c860'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 - Math.PI / 2, r = i % 2 ? 9 : 21; g.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r); } g.fill(); }
function makan(g: Ctx2, w: number) {
  fill(g, '#a6e01c', 0, 0, w, w); fill(g, '#14311a', 0, 118, w, 34); const c = w / 2; g.fillStyle = '#14311a'; g.beginPath(); g.arc(c, 46, 27, 0, Math.PI); g.fill(); fill(g, '#14311a', c - 32, 41, 64, 7, 3);
  g.strokeStyle = '#14311a'; g.lineWidth = 5; g.lineCap = 'round'; for (const x of [-12, 4]) { g.beginPath(); g.moveTo(c + x, 36); g.lineTo(c + x + 16, 8); g.stroke(); } text(g, 'MakanNow', c, 97, 29, '#14311a', { align: 'center', w: w - 10 }); text(g, 'hot hot, now now', c, 135, 16, '#d9ff7c', { align: 'center' });
}
function tapao(g: Ctx2, w: number) { const c = w / 2; fill(g, '#ef4f2f', 0, 0, w, w); g.fillStyle = '#fff3df'; g.beginPath(); g.moveTo(c - 30, 26); g.lineTo(c + 30, 26); g.lineTo(c + 23, 78); g.lineTo(c - 23, 78); g.fill(); g.strokeStyle = '#fff3df'; g.lineWidth = 5; g.beginPath(); g.arc(c, 25, 17, Math.PI, 0); g.stroke(); text(g, 'Tapao', c, 112, 46, '#fff3df', { align: 'center', style: 'italic bold' }); }
function blinds(g: Ctx2, w: number) { ([['190', 'Bt Panjang'], ['7', 'Clementi'], ['63', 'Rumah Tinggi'], ['980', 'Sembawang']] as const).forEach(([n, d], i) => { fill(g, '#0a0a09', 0, i * 36, w, 36); text(g, n, 8, i * 36 + 19, 32, '#ffb02e'); text(g, d, 84, i * 36 + 19, 22, '#ffb02e', { w: 134 }); }); }
function busName(g: Ctx2, w: number, h: number) { text(g, 'Pulau Transit', w / 2, h / 2 + 1, 28, '#ffffff', { align: 'center', w: w - 6 }); }
function weights(g: Ctx2) { ['ULW  2,480 KG', 'MLW  4,990 KG', '8 PAX'].forEach((s, i) => text(g, s, 4, 16 + i * 27, i === 2 ? 25 : 19, '#23262a')); }
function disc(g: Ctx2, w: number) { const c = w / 2; g.fillStyle = '#c8191e'; g.beginPath(); g.arc(c, c, c - 1, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(c, c, c - 9, 0, 7); g.fill(); text(g, '60', c, c + 2, 31, '#111', { align: 'center' }); }
function stripes(g: Ctx2, _w: number, h: number) { for (let i = -1; i < 8; i++) { g.fillStyle = i % 2 ? '#c81f1f' : '#f3efe4'; g.beginPath(); g.moveTo(i * 20, h); g.lineTo(i * 20 + 20, h); g.lineTo(i * 20 + 40, 0); g.lineTo(i * 20 + 20, 0); g.fill(); } }
function louvre(g: Ctx2, w: number, h: number) { fill(g, '#0c0d0e', 0, 0, w, h); for (let i = 0; i < 8; i++) fill(g, lin(g, 0, i * 8, 0, i * 8 + 6, '#55585b', '#1d1f21'), 0, i * 8, w, 5); }

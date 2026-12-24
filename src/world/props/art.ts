// Two 1024 atlases: fixed pictures (ads, menus, lamps, labels) and a pool of text slots that nearby signs borrow.
import * as THREE from 'three';
import { makeCanvas } from '../canvas';

export const SIZE = 1024;
type C2 = CanvasRenderingContext2D;
type Draw = (c: C2, w: number, h: number) => void;
const FONT = '"Helvetica Neue", Arial, Roboto, "Noto Sans", "PingFang SC", "Noto Sans CJK SC", sans-serif';
const font = (c: C2, px: number, weight = 700) => { c.font = `${weight} ${px}px ${FONT}`; };
const box = (c: C2, col: string, x: number, y: number, w: number, h: number, r = 0) => { c.fillStyle = col; if (!r) { c.fillRect(x, y, w, h); return; } c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const dot = (c: C2, col: string, x: number, y: number, r: number) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
/** One line of text squeezed to fit maxW. */
function line(c: C2, s: string, x: number, y: number, px: number, col: string, maxW: number, align: CanvasTextAlign = 'left', weight = 700) {
  font(c, px, weight); c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle';
  const w = c.measureText(s).width; if (w > maxW) { const k = Math.max(0.62, maxW / w); font(c, px * Math.max(k, maxW / w), weight); }
  c.fillText(s, x, y, maxW);
}
/** Split into at most n lines that fit, breaking at spaces. */
function wrapText(c: C2, s: string, px: number, maxW: number, n: number): string[] {
  font(c, px); const out: string[] = []; let cur = '';
  for (const w of s.split(' ')) { const t = cur ? cur + ' ' + w : w; if (cur && out.length < n - 1 && c.measureText(t).width > maxW) { out.push(cur); cur = w; } else cur = t; }
  out.push(cur); return out;
}
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

// ---- pictures ---------------------------------------------------------------------------------------------------
function busIcon(c: C2, x: number, y: number, s: number, col: string, hole: string) {
  box(c, col, x, y, s, s * 0.78, s * 0.14); box(c, hole, x + s * 0.12, y + s * 0.13, s * 0.76, s * 0.3, s * 0.05);
  dot(c, hole, x + s * 0.22, y + s * 0.6, s * 0.07); dot(c, hole, x + s * 0.78, y + s * 0.6, s * 0.07);
  box(c, col, x + s * 0.12, y + s * 0.72, s * 0.17, s * 0.18, s * 0.04); box(c, col, x + s * 0.71, y + s * 0.72, s * 0.17, s * 0.18, s * 0.04);
}
const ad: Draw = (c, w, h) => {
  const each = w / 4;
  for (let i = 0; i < 4; i++) {
    c.save(); c.translate(i * each, 0); c.beginPath(); c.rect(0, 0, each, h); c.clip(); const W = each, m = W / 2;
    if (i === 0) { // toast
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffd35c'); g.addColorStop(1, '#f08a24'); c.fillStyle = g; c.fillRect(0, 0, W, h);
      line(c, 'KAYA', m, 30, 42, '#6b2b0c', W - 14, 'center', 900); line(c, 'QUEEN', m, 66, 36, '#6b2b0c', W - 14, 'center', 900);
      c.save(); c.translate(m, 128); c.rotate(-0.07); dot(c, 'rgba(255,240,190,.45)', 0, 0, 50); for (const y of [-32, 10]) { box(c, '#7a3a12', -54, y, 108, 21, 8); box(c, '#c98a42', -51, y + 3, 102, 13, 6); for (let i = 0; i < 5; i++) box(c, '#8f4a1a', -44 + i * 21, y + 2, 7, 15, 3); } box(c, '#86a03c', -50, -10, 100, 11, 4); box(c, '#fff3b8', -40, -3, 80, 13, 3); dot(c, '#86a03c', -46, 4, 6); dot(c, '#86a03c', 45, 5, 5); c.restore();
      line(c, 'Crispy. Thick butter.', m, 180, 14, '#6b2b0c', W - 12, 'center'); box(c, '#6b2b0c', 24, 194, W - 48, 26, 13); line(c, 'SET $5.20', m, 208, 16, '#ffe9b0', W - 56, 'center', 800);
    } else if (i === 1) { // durian
      box(c, '#0e4a32', 0, 0, W, h); line(c, 'AH SENG', m, 26, 30, '#f5e663', W - 14, 'center', 900); line(c, 'DURIAN', m, 56, 34, '#ffffff', W - 14, 'center', 900);
      c.save(); c.translate(m, 122); for (let k = 0; k < 46; k++) { const a = k * 2.4, r = Math.sqrt(k / 46) * 44; c.fillStyle = k % 2 ? '#8da33a' : '#6c8229'; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r * 0.84, 12, 0, 7); c.fill(); c.fillStyle = '#b9c65a'; c.beginPath(); c.moveTo(Math.cos(a) * r - 5, Math.sin(a) * r * 0.84 + 3); c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.84 - 8); c.lineTo(Math.cos(a) * r + 5, Math.sin(a) * r * 0.84 + 3); c.fill(); }
      c.restore(); box(c, '#f2c230', 0, 176, W, 24); line(c, 'MAO SHAN WANG', m, 189, 15, '#0e4a32', W - 10, 'center', 900); line(c, 'Eat here. Not on the bus.', m, 214, 12.5, '#cfe7d2', W - 10, 'center', 600);
    } else if (i === 2) { // mattress
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#1b2a63'); g.addColorStop(1, '#4b66bf'); c.fillStyle = g; c.fillRect(0, 0, W, h); dot(c, '#fff3c4', W - 34, 34, 17); dot(c, '#22336f', W - 42, 29, 15);
      line(c, 'Sleep', 14, 34, 34, '#fff', 90, 'left', 900); line(c, 'until', 14, 66, 34, '#fff', 90, 'left', 900); line(c, 'interchange', 14, 98, 28, '#ffd35c', W - 24, 'left', 900);
      box(c, '#e9eefb', 14, 140, W - 28, 30, 9); box(c, '#ffffff', 20, 128, 44, 20, 8); box(c, '#d2705f', 62, 134, W - 78, 26, 9); box(c, '#0f1a44', 20, 170, 7, 10); box(c, '#0f1a44', W - 27, 170, 7, 10);
      line(c, 'LIM BROS MATTRESS', m, 206, 14, '#fff', W - 12, 'center', 800);
    } else { // tuition
      box(c, '#f7f4ec', 0, 0, W, h); box(c, '#d2273b', 0, 0, W, 92); line(c, 'A1', m, 48, 78, '#fff', W, 'center', 900); line(c, 'also can.', m, 112, 28, '#d2273b', W - 14, 'center', 900);
      for (let k = 0; k < 3; k++) { dot(c, ['#f0b429', '#2f7fb8', '#3a9b5c'][k], 36 + k * 44, 152, 15); box(c, '#3b3b44', 22 + k * 44, 168, 28, 16, 5); }
      box(c, '#23242c', 0, 190, W, 42); line(c, 'CHIONG TUITION', m, 204, 15, '#fff', W - 12, 'center', 800); line(c, 'PSLE · O · A Level', m, 221, 12, '#f0b429', W - 12, 'center', 600);
    }
    c.restore();
  }
};
const menu: Draw = (c, w, h) => {
  const H = h / 4, rows: [string, string, string, string, string][] = [
    ['#b3131f', '#fff2c9', 'HUP SENG ROAST DUCK', '合成烧腊', 'Duck Rice 5.00   Char Siew 4.50   Mix 6.50'], ['#f0b323', '#7a1210', 'AH FATT CHICKEN RICE', '阿发鸡饭', 'Steamed 4.00   Roasted 4.00   Half Bird 15'],
    ['#0f6b45', '#fff6d6', 'MAK TIMAH NASI PADANG', '', 'Rendang 4.50   Sotong 5.00   Sayur Lodeh 1.50'], ['#17407f', '#ffdf6e', 'TIONG FISHBALL NOODLE', '长记鱼圆面', 'Mee Pok 4.00   Kway Teow 4.00   Extra Chilli 0'] ];
  rows.forEach(([bg, fg, name, zh, food], i) => { const y = i * H; box(c, bg, 0, y, w, H); box(c, 'rgba(255,255,255,.12)', 0, y, w, 4);
    [0, 1].forEach((k) => { const x = k ? w - 36 : 36; dot(c, '#f6ecd8', x, y + 36, 27); dot(c, '#e8dcc0', x, y + 36, 21); dot(c, ['#8a3c17', '#e8c78a', '#6e2b12', '#efe3b0'][i], x - 5, y + 33, 13); dot(c, ['#d9b56b', '#7fa03f', '#e0ab3c', '#c93a22'][i], x + 8, y + 42, 9); });
    line(c, name, w / 2, y + (zh ? 24 : 32), zh ? 25 : 28, fg, w - 144, 'center', 900); if (zh) line(c, zh, w / 2, y + 50, 21, fg, w - 144, 'center', 700);
    box(c, 'rgba(0,0,0,.28)', 0, y + H - 21, w, 21); line(c, food, w / 2, y + H - 10, 12.5, '#fff', w - 12, 'center', 600); });
};
const erp: Draw = (c, w, h) => {
  box(c, '#0a0c10', 0, 0, w, h); box(c, '#1f59a8', 5, 5, 84, h - 10, 6); line(c, 'ERP', 47, h / 2, 36, '#fff', 74, 'center', 900);
  c.shadowColor = '#ff9a1f'; c.shadowBlur = 5; line(c, 'IN OPERATION', 206, 30, 28, '#ffae38', 216, 'center', 800); line(c, 'CAR  $2.00', 206, 66, 27, '#ffae38', 216, 'center', 800); c.shadowBlur = 0;
  c.fillStyle = 'rgba(10,12,16,.55)'; for (let x = 92; x < w; x += 4) c.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 4) c.fillRect(92, y, w, 1);
};
const vend: Draw = (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#e23b32'); g.addColorStop(1, '#a81c22'); c.fillStyle = g; c.fillRect(0, 0, w, h); line(c, 'SEJUK!', w / 2, 24, 32, '#fff', w - 20, 'center', 900);
  box(c, '#eef6fb', 12, 46, w - 24, 172, 6); const cans = ['#2f8f4e', '#e3b52c', '#c43a2c', '#3f74b5', '#efefe6', '#7b4a2a', '#d8762c', '#7fb3a2'];
  for (let r = 0; r < 4; r++) { for (let k = 0; k < 7; k++) { const x = 19 + k * 19, y = 53 + r * 41, q = cans[(r * 3 + k) % 8]; box(c, q, x, y, 14, 25, 3); box(c, 'rgba(255,255,255,.75)', x + 2, y + 8, 10, 7); box(c, 'rgba(0,0,0,.18)', x + 10, y, 4, 25, 2); } box(c, '#b9c6ce', 14, 80 + r * 41, w - 28, 3); for (let k = 0; k < 7; k++) box(c, k % 3 === r % 3 ? '#e2412e' : '#2a9d55', 21 + k * 19, 85 + r * 41, 10, 4); }
  box(c, '#7a1216', 12, 228, 96, 42, 5); line(c, 'Kopi · Teh · Bandung', 60, 242, 10, '#ffd9a0', 88, 'center', 600); line(c, '$1.40', 60, 258, 16, '#fff', 88, 'center', 800); box(c, '#23262b', 116, 228, 40, 62, 4); box(c, '#62d18c', 121, 234, 30, 14, 2); box(c, '#c9ced2', 129, 258, 14, 4); box(c, '#c9ced2', 134, 272, 5, 10);
  box(c, '#3a0b0e', 20, 286, 88, 30, 5); box(c, '#17090a', 24, 292, 80, 20, 3);
};
const coin: Draw = (c, w) => {
  const m = w / 2, g = c.createRadialGradient(m - 20, m - 24, 8, m, m, m); g.addColorStop(0, '#fff3b0'); g.addColorStop(0.55, '#f7c63a'); g.addColorStop(1, '#c98a12'); c.fillStyle = g; c.fillRect(0, 0, w, w);
  c.strokeStyle = '#a86c08'; c.lineWidth = 4; c.beginPath(); c.arc(m, m, m - 13, 0, 7); c.stroke(); c.strokeStyle = '#fff0a6'; c.lineWidth = 2; c.beginPath(); c.arc(m, m, m - 17, 0, 7); c.stroke();
  busIcon(c, m - 31, m - 33, 64, '#8a5606', '#ffe27a'); font(c, 13, 900); c.fillStyle = '#8a5606'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const s = 'BUS TOKEN · NEXT STOP LAH · '; for (let i = 0; i < s.length; i++) { const a = (i / s.length) * 6.283; c.save(); c.translate(m + Math.sin(a) * 53, m - Math.cos(a) * 53); c.rotate(a); c.fillText(s[i], 0, 0); c.restore(); }
};
const ticket: Draw = (c, w, h) => {
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ffe58a'); g.addColorStop(0.5, '#f4bd3a'); g.addColorStop(1, '#e29a1c'); c.fillStyle = g; c.fillRect(0, 0, w, h); const k = '#6b2a0a';
  c.strokeStyle = k; c.lineWidth = 3; c.strokeRect(9, 9, w - 18, h - 18); line(c, 'SINGAPORE', w / 2, 30, 17, k, w - 30, 'center', 800); busIcon(c, w / 2 - 24, 44, 48, k, '#f8cf5c'); line(c, '10¢', w / 2, 116, 42, k, w - 30, 'center', 900); line(c, 'No. 88 1965', w / 2, 148, 17, '#b3231c', w - 30, 'center', 800);
  box(c, k, 16, 162, w - 32, 2); font(c, 14, 700); c.textAlign = 'center'; c.fillStyle = k; for (let i = 0; i < 24; i++) c.fillText(String(i + 1), 32 + (i % 4) * 32, 182 + Math.floor(i / 4) * 20); dot(c, '#5b3200', 96, 200, 8); box(c, k, 16, 288, w - 32, 2); line(c, 'NOT TRANSFERABLE', w / 2, 300, 10, k, w - 30, 'center', 700);
  for (let y = 0; y < h; y += 12) { dot(c, '#b97810', 0, y, 3); dot(c, '#b97810', w, y, 3); }
};
const infoMap: Draw = (c, w, h) => {
  box(c, '#f4f5f2', 0, 0, w, h); box(c, '#0d4f57', 0, 0, w, 38); line(c, 'Your bus, your way', 12, 20, 19, '#fff', w - 24); const cols = ['#d33b3b', '#2a62b0', '#2c8c55', '#e08a1e', '#7b3fa0'];
  c.lineCap = 'round'; c.lineJoin = 'round'; box(c, '#e3edd9', 10, 48, w - 20, 150, 6); c.fillStyle = '#bcdcec'; c.beginPath(); c.moveTo(150, 198); c.quadraticCurveTo(175, 150, 246, 150); c.lineTo(246, 198); c.fill();
  cols.forEach((q, i) => { c.strokeStyle = q; c.lineWidth = 5; c.beginPath(); c.moveTo(18, 70 + i * 24); c.lineTo(80 + i * 12, 70 + i * 24); c.lineTo(130 + i * 10, 92 + ((i * 37) % 70)); c.lineTo(238, 64 + ((i * 53) % 90)); c.stroke(); for (let k = 0; k < 5; k++) dot(c, '#fff', 30 + k * 14, 70 + i * 24, 2.4); });
  dot(c, '#d2273b', 128, 120, 9); dot(c, '#fff', 128, 120, 4); line(c, 'You are here', 142, 112, 12, '#333', 90, 'left', 800);
  for (let i = 0; i < 5; i++) { const y = 212 + i * 24; box(c, cols[i], 10, y, 40, 18, 4); line(c, ['Every 8-12 min', 'Every 10-14 min', 'Every 6-10 min', 'Night: Fri, Sat', 'Peak hours only'][i], 58, y + 9, 13, '#333', 120, 'left', 600); for (let k = 0; k < 4; k++) box(c, '#9aa3a5', 180 + k * 17, y + 7, 12, 4); }
};
const mrtIn: Draw = (c, w, h) => {
  box(c, '#1d2024', 0, 0, w, h); box(c, '#0b5f8a', 0, 0, w, 44); line(c, 'To trains', 60, 23, 27, '#fff', 180, 'left', 800); c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.moveTo(32, 9); c.lineTo(32, 34); c.moveTo(21, 24); c.lineTo(32, 35); c.lineTo(43, 24); c.stroke();
  line(c, '往地铁', w - 14, 23, 20, '#cfe8f5', 90, 'right', 600); const col = ['#d42e12', '#009645', '#9900aa', '#fa9e0d']; col.forEach((q, i) => { c.strokeStyle = q; c.lineWidth = 5; c.beginPath(); c.moveTo(16, 60 + i * 14); c.lineTo(120 + i * 26, 60 + i * 14); c.lineTo(170 + i * 20, 104 - i * 13); c.lineTo(w - 14, 104 - i * 13); c.stroke(); for (let k = 0; k < 6; k++) dot(c, '#fff', 26 + k * 17, 60 + i * 14, 2.2); });
};
const iceCream: Draw = (c, w, h) => {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff5e4'); g.addColorStop(1, '#ffd9dc'); c.fillStyle = g; c.fillRect(0, 0, w, h); line(c, 'UNCLE CHAI', 12, 24, 27, '#c2283b', 200, 'left', 900); line(c, 'ICE CREAM', 12, 53, 27, '#1f5fa5', 200, 'left', 900); line(c, 'Wafer 1.70 · Bread 1.70 · Cup 2.00', 12, 80, 12.5, '#5a3a2a', 206, 'left', 700); line(c, 'Durian  Yam  Corn  Ripple  Chendol', 12, 100, 12, '#5a3a2a', 206, 'left', 600);
  [['#f3d27a', '#e7b942'], ['#b79ad6', '#8e6cbb'], ['#f59ab0', '#d8607e']].forEach(([a, b], i) => { const x = 238 + i * 34; box(c, '#e2b26a', x, 20, 28, 9, 2); box(c, a, x + 1, 29, 26, 34, 2); box(c, b, x + 1, 44, 26, 6); box(c, '#e2b26a', x, 62, 28, 9, 2); });
  for (let i = 0; i < 24; i++) box(c, ['#e2433e', '#f29f2e', '#f5dc3c', '#4aa85a', '#3a7cc4', '#8650a5'][i % 6], i * 15, h - 9, 15, 9);
};
const taxi: Draw = (c, w, h) => {
  box(c, '#f7c51e', 0, 0, w, h); box(c, '#15181c', 6, 6, w - 12, h - 12, 8); box(c, '#f7c51e', 11, 11, w - 22, h - 22, 6); c.fillStyle = '#15181c'; box(c, '#15181c', 24, 58, w - 48, 26, 8); c.beginPath(); c.moveTo(38, 60); c.lineTo(48, 36); c.lineTo(w - 48, 36); c.lineTo(w - 38, 60); c.fill(); box(c, '#f7c51e', 50, 41, w - 100, 16, 3); box(c, '#15181c', w / 2 - 12, 26, 24, 9, 2); dot(c, '#15181c', 42, 86, 9); dot(c, '#15181c', w - 42, 86, 9);
  line(c, 'TAXI', w / 2, 118, 38, '#15181c', w - 30, 'center', 900); line(c, 'STAND', w / 2, 148, 24, '#15181c', w - 30, 'center', 900);
};
/** LED look: keep only a grid of dots of what is drawn. */
const leds = (c: C2, w: number, h: number, step = 4) => { c.fillStyle = '#000'; for (let i = 0; i < w; i += step) c.fillRect(i, 0, 1, h); for (let i = 0; i < h; i += step) c.fillRect(0, i, w, 1); };
const black = (c: C2, w: number, h: number) => box(c, '#000', 0, 0, w, h);
function man(c: C2, w: number, walk: boolean) { // the figure on pedestrian lamps
  black(c, w, w); c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineJoin = 'round'; dot(c, '#fff', w / 2 + (walk ? 2 : 0), 12, 6); c.lineWidth = 9; c.beginPath(); c.moveTo(w / 2, 24); c.lineTo(w / 2, 36); c.stroke(); c.lineWidth = 6; c.beginPath();
  if (walk) { c.moveTo(32, 24); c.lineTo(20, 34); c.moveTo(32, 24); c.lineTo(43, 31); c.lineTo(48, 26); c.moveTo(32, 38); c.lineTo(22, 57); c.moveTo(32, 38); c.lineTo(42, 47); c.lineTo(46, 57); } else { c.moveTo(24, 25); c.lineTo(23, 40); c.moveTo(40, 25); c.lineTo(41, 40); c.moveTo(29, 38); c.lineTo(28, 57); c.moveTo(35, 38); c.lineTo(36, 57); }
  c.stroke(); leds(c, w, w);
}

type Rect = [number, number, number, number];
const CELLS: Record<string, [...Rect, Draw]> = {
  ads: [0, 0, 640, 232, ad], menu: [640, 0, 384, 352, menu], erp: [0, 232, 320, 96, erp],
  nameNo: [320, 232, 256, 64, (c, w, h) => { box(c, '#23292e', 0, 0, w, h); box(c, '#8b959b', 16, 20, 150, 10, 4); box(c, '#8b959b', 16, 38, 96, 8, 4); box(c, '#d9a92c', 190, 20, 50, 24, 4); }],
  greenNo: [320, 296, 256, 56, (c, w, h) => { box(c, '#0b6b3f', 0, 0, w, h); box(c, '#c9ddd0', 26, 21, 120, 13, 5); box(c, '#c9ddd0', 156, 21, 74, 13, 5); }],
  bin: [576, 232, 64, 120, (c, w, h) => { box(c, '#1d6b45', 0, 0, w, h); c.strokeStyle = '#eaf4ea'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeRect(20, 28, 24, 30); c.beginPath(); c.moveTo(14, 26); c.lineTo(50, 26); c.stroke(); dot(c, '#eaf4ea', 40, 12, 5); line(c, 'BIN IT', w / 2, 76, 16, '#eaf4ea', 56, 'center', 900); line(c, 'can or not?', w / 2, 95, 10, '#eaf4ea', 56, 'center', 600); }],
  ledNo: [0, 328, 256, 24, (c, w, h) => black(c, w, h)],
  vend: [0, 352, 168, 336, vend], ticket: [168, 352, 160, 320, ticket],
  tallNo: [328, 352, 168, 340, (c, w, h) => { stopPlate(c, w, h, 'Bus Stop||'); [['#c8303c', 0], ['#2460a8', 1], ['#2c8c55', 2], ['#df8420', 3]].forEach(([q, i]) => box(c, q as string, 10 + (+i % 2) * 76, 186 + Math.floor(+i / 2) * 42, 70, 36, 5)); }],
  map: [496, 352, 256, 340, infoMap], coin: [752, 352, 160, 160, coin],
  roundel: [912, 352, 112, 112, (c, w) => { box(c, '#101418', 0, 0, w, w); dot(c, '#ffffff', w / 2, w / 2, 53); dot(c, '#0f7f8c', w / 2, w / 2, 48); c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(26, 74); c.quadraticCurveTo(38, 26, 56, 56); c.quadraticCurveTo(74, 26, 86, 74); c.stroke(); box(c, '#f2b530', 24, 82, 64, 7, 3); }],
  lens: [912, 464, 48, 48, (c, w) => { black(c, w, w); dot(c, '#fff', w / 2, w / 2, 23); leds(c, w, w, 5); }],
  arrow: [960, 464, 48, 48, (c, w) => { black(c, w, w); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(44, 24); c.lineTo(26, 7); c.lineTo(26, 18); c.lineTo(5, 18); c.lineTo(5, 30); c.lineTo(26, 30); c.lineTo(26, 41); c.fill(); leds(c, w, w, 5); }],
  taxi: [752, 512, 136, 170, taxi],
  tissue: [888, 512, 136, 96, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#58c4e8'); g.addColorStop(1, '#2f7fc6'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 7; i++) { const x = 14 + ((i * 47) % 118), y = 14 + ((i * 29) % 74); for (let k = 0; k < 5; k++) dot(c, 'rgba(255,255,255,.55)', x + Math.cos(k * 1.257) * 6, y + Math.sin(k * 1.257) * 6, 4.5); dot(c, '#ffe27a', x, y, 3); } box(c, '#ffffff', 16, 28, w - 32, 38, 8); line(c, 'CHOPE!', w / 2, 41, 24, '#d2356b', w - 44, 'center', 900); line(c, 'seat reserved, thank you', w / 2, 58, 8.5, '#2f5f93', w - 40, 'center', 700); }],
  serve: [888, 608, 136, 74, (c, w, h) => { box(c, '#fbf7ea', 0, 0, w, h); line(c, 'TRAY RETURN', w / 2, 20, 16, '#c02431', w - 12, 'center', 900); line(c, 'your mother is', w / 2, 40, 12, '#333', w - 12, 'center', 600); line(c, 'not here, hor', w / 2, 57, 13, '#333', w - 12, 'center', 700); }],
  wideNo: [0, 692, 340, 170, (c, w, h) => { box(c, '#0b6b3f', 0, 0, w, h); c.strokeStyle = '#dfeee4'; c.lineWidth = 4; c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 12); c.stroke(); box(c, '#cfe2d6', 70, 44, 190, 18, 6); box(c, '#cfe2d6', 70, 104, 150, 18, 6); }],
  digits: [340, 692, 320, 48, (c, w, h) => { black(c, w, h); for (let i = 0; i < 10; i++) line(c, String(i), i * 32 + 16, 26, 46, '#fff', 30, 'center', 800); leds(c, w, h); }],
  manR: [340, 740, 64, 64, (c, w) => man(c, w, false)], manG: [404, 740, 64, 64, (c, w) => man(c, w, true)],
  lampNo: [468, 740, 64, 32, (c, w, h) => { box(c, '#f2c81e', 0, 0, w, h); line(c, '88B', w / 2, h / 2 + 1, 24, '#15181c', w - 8, 'center', 900); }],
  button: [532, 740, 64, 96, (c, w, h) => { box(c, '#e9ecec', 0, 0, w, h); man(((c.save(), c.beginPath(), c.rect(10, 8, 44, 44), c.clip(), c.translate(10, 8), c.scale(0.69, 0.69)), c), 64, true); c.restore(); line(c, 'PRESS', w / 2, 64, 15, '#15181c', 56, 'center', 900); line(c, 'then wait lah', w / 2, 80, 9, '#15181c', 58, 'center', 700); }],
  post: [596, 740, 96, 64, (c, w, h) => { box(c, '#f6f4ee', 0, 0, w, h); line(c, 'LETTERS', w / 2, 18, 18, '#b81f2b', w - 10, 'center', 900); line(c, 'Here', 24, 40, 12, '#333', 40, 'center', 700); line(c, 'Far far', w - 25, 40, 12, '#333', 42, 'center', 700); line(c, 'Collection 5pm', w / 2, 55, 9, '#666', w - 10, 'center', 600); }],
  mrtIn: [692, 692, 332, 120, mrtIn],
  busSign: [692, 812, 96, 96, (c, w) => { box(c, '#0d4f57', 0, 0, w, w); busIcon(c, 16, 16, 64, '#fff', '#0d4f57'); }],
  works: [788, 812, 236, 60, (c, w, h) => { box(c, '#f4f2ea', 0, 0, w, h); c.fillStyle = '#e2561e'; for (let x = -40; x < w; x += 60) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + 30, h); c.lineTo(x + 70, 0); c.lineTo(x + 40, 0); c.fill(); } }],
  cart: [0, 862, 340, 118, iceCream],
  marble: [340, 836, 180, 180, (c, w) => { box(c, '#e6e3da', 0, 0, w, w); c.lineCap = 'round'; for (let i = 0; i < 26; i++) { c.strokeStyle = `rgba(${i % 3 ? '120,120,118' : '160,140,115'},${0.12 + (i % 5) * 0.05})`; c.lineWidth = 0.8 + (i % 4) * 0.7; let x = (i * 71) % w, y = (i * 113) % w; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += 14 + ((i * k * 7) % 12); y += ((i + k * 3) % 7) * 6 - 18; c.lineTo(x, y); } c.stroke(); } }],
  tiles: [520, 836, 172, 172, (c, w) => { box(c, '#d8d5c8', 0, 0, w, w); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) box(c, ['#f3f0e6', '#eceadd', '#f7f5ee', '#e6efe9'][(x * 3 + y * 5) % 4], x * 21.5 + 1, y * 21.5 + 1, 19.5, 19.5, 2); }],
  works2: [788, 872, 236, 44, (c, w, h) => { box(c, '#f2b51d', 0, 0, w, h); line(c, 'ROAD WORKS · SORRY AH', w / 2, h / 2, 19, '#15181c', w - 12, 'center', 900); }],
};
/** uv box [u0, vTop, u1, vBottom] of a picture, pulled in a little against bleeding. */
export function cell(name: string): Rect { const [x, y, w, h] = CELLS[name], i = 1.5; return [(x + i) / SIZE, (y + i) / SIZE, (x + w - i) / SIZE, (y + h - i) / SIZE]; }
/** uv origin and size, for the shader */
export const cellBox = (name: string) => { const q = cell(name); return new THREE.Vector4(q[0], q[1], q[2] - q[0], q[3] - q[1]); };

function atlas(cv: HTMLCanvasElement, aniso: number) {
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
export function paintArt(): HTMLCanvasElement {
  const cv = makeCanvas(SIZE, SIZE), c = cv.getContext('2d')!; c.fillStyle = '#888'; c.fillRect(0, 0, SIZE, SIZE);
  for (const [x, y, w, h, d] of Object.values(CELLS)) { c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip(); d(c, w, h); c.restore(); }
  return cv;
}

// ---- text slots -------------------------------------------------------------------------------------------------
const SVC = ['#c8303c', '#2460a8', '#2c8c55', '#df8420', '#7b3fa0', '#0f7f8c'];
const svcCol = (s: string) => SVC[hash(s) % SVC.length];
function stopPlate(c: C2, w: number, h: number, text: string) { // "name|code|106,111"
  const [name = '', code = '', svc = ''] = text.split('|'); box(c, '#f7f8f6', 0, 0, w, h); box(c, '#0d4f57', 0, 0, w, 58); busIcon(c, 12, 11, 42, '#fff', '#0d4f57'); line(c, code || 'BUS', 62, 31, 32, '#fff', w - 70, 'left', 800);
  const rows = wrapText(c, name, 23, w - 18, 3), px = rows.length > 2 ? 21 : 24; rows.forEach((r, i) => line(c, r, 10, 80 + i * (px + 3), px, '#15262b', w - 18, 'left', 800));
  box(c, '#c9d1d0', 10, 154, w - 20, 2); const list = svc.split(',').filter(Boolean), cols = list.length > 8 ? 3 : 2, tw = (w - 20 - (cols - 1) * 6) / cols, nRow = Math.max(4, Math.ceil(list.length / cols)), th = Math.min(40, (h - 170) / nRow - 5);
  list.slice(0, 21).forEach((s, i) => { const x = 10 + (i % cols) * (tw + 6), y = 164 + Math.floor(i / cols) * (th + 5); box(c, svcCol(s), x, y, tw, th, 5); line(c, s, x + tw / 2, y + th / 2 + 1, Math.min(30, th * 0.82), '#fff', tw - 8, 'center', 800); });
}
const LINE: Record<string, string> = { NS: '#d42e12', EW: '#009645', CG: '#009645', NE: '#9900aa', CC: '#fa9e0d', CE: '#fa9e0d', DT: '#005ec4', TE: '#9d5b25' };
function drawText(c: C2, w: number, h: number, key: string) {
  const kind = key[0], text = key.slice(1); c.clearRect(0, 0, w, h);
  if (kind === 'T') stopPlate(c, w, h, text);
  else if (kind === 'N') { const [name, code = ''] = text.split('|'); box(c, '#1b2226', 0, 0, w, h); box(c, '#f2b530', w - 74, 0, 74, h); line(c, code, w - 37, h / 2 + 1, 24, '#1b2226', 66, 'center', 800); const r = wrapText(c, name, 25, w - 92, 2); r.forEach((s, i) => line(c, s, 10, h / 2 + 1 + (i - (r.length - 1) / 2) * 27, r.length > 1 ? 24 : 30, '#fff', w - 92, 'left', 700)); }
  else if (kind === 'S') { box(c, '#0b6b3f', 0, 0, w, h); c.strokeStyle = '#e7f3ea'; c.lineWidth = 2; c.strokeRect(4, 4, w - 8, h - 8); line(c, text.toUpperCase(), w / 2, h / 2 + 1, 34, '#fff', w - 22, 'center', 700); }
  else if (kind === 'M') { const [name, codes = ''] = text.split('|'), cs = codes.split(',').filter(Boolean), cw = 48; box(c, '#23272b', 0, 0, w, h); cs.slice(0, 3).forEach((s, i) => { box(c, LINE[s.slice(0, 2)] || '#5a6166', 10 + i * (cw + 3), h - 25, cw, 19, 9); line(c, s, 10 + i * (cw + 3) + cw / 2, h - 15, 14, '#fff', cw - 8, 'center', 800); }); line(c, name, 10, cs.length ? 21 : h / 2, cs.length ? 29 : 34, '#fff', w - 20, 'left', 700); }
  else if (kind === 'A') { // arrivals board: "106,111,123|minute"
    const [svc, min] = text.split('|'), t = +min, list = svc.split(','); box(c, '#0b0d10', 0, 0, w, h);
    for (let i = 0; i < 2 && i < list.length; i++) { const s = list[(Math.floor(t / 2) * 2 + i) % list.length], left = (((hash(s) % 11) - Math.floor(t / 3)) % 11 + 11) % 11, y = 17 + i * 31; line(c, s, 10, y, 29, '#ffb13b', 90, 'left', 800); line(c, left ? left + ' min' : 'Arriving', w - 10, y, 27, left ? '#ffb13b' : '#7be07f', 140, 'right', 700); }
    c.fillStyle = 'rgba(11,13,16,.5)'; for (let i = 0; i < w; i += 3) c.fillRect(i, 0, 1, h); for (let i = 0; i < h; i += 3) c.fillRect(0, i, w, 1);
  } else { // big green direction sign: lines split by |, each may start with < ^ > for its arrow
    box(c, '#0b6b3f', 0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 12); c.stroke(); const rows = text.split('|').slice(0, 3), rh = (h - 24) / rows.length;
    rows.forEach((r, i) => { const dir = '<^>'.indexOf(r[0]), s = dir < 0 ? r : r.slice(1), y = 12 + rh * (i + 0.5), right = dir === 2, px = Math.min(40, rh * 0.62), ax = right ? w - 40 : 40; if (i) box(c, 'rgba(255,255,255,.65)', 20, y - rh / 2 - 1, w - 40, 2);
      if (dir >= 0) { c.save(); c.translate(ax, y); c.rotate((dir - 1) * Math.PI / 2); const q = Math.min(20, rh * 0.36); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -q); c.lineTo(q * 0.85, -q * 0.05); c.lineTo(q * 0.3, -q * 0.05); c.lineTo(q * 0.3, q); c.lineTo(-q * 0.3, q); c.lineTo(-q * 0.3, -q * 0.05); c.lineTo(-q * 0.85, -q * 0.05); c.fill(); c.restore(); }
      /^(PIE|CTE|AYE|ECP|KPE|MCE|SLE|TPE|BKE|KJE)\b/.test(s) ? (box(c, '#f4f6f4', right ? w - 176 : 70, y - px * 0.6, 106, px * 1.2, 7), line(c, s, right ? w - 123 : 123, y + 1, px * 0.92, '#0b6b3f', 96, 'center', 900)) : line(c, s, dir < 0 ? w / 2 : right ? w - 72 : 72, y, px, '#fff', w - (dir < 0 ? 40 : 96), dir < 0 ? 'center' : right ? 'right' : 'left', 700); });
  }
}
/** Slot classes: position of the first slot, slot size, how many per row and in all. */
export const SLOTS = { tall: [0, 0, 168, 340, 6, 6], strip: [0, 340, 256, 64, 4, 32], wide: [0, 852, 340, 170, 3, 3] } as const;
export type SlotClass = keyof typeof SLOTS;
interface Slot { key: string; frame: number; dist: number; state: 0 | 1 | 2 } // 0 empty, 1 waiting to be drawn, 2 on the texture

export class TextSlots {
  readonly tex: THREE.CanvasTexture;
  private slots = {} as Record<SlotClass, Slot[]>; private index = new Map<string, Slot>(); private queue: { cls: SlotClass; i: number }[] = [];
  private pens = {} as Record<SlotClass, { c: C2; tex: THREE.CanvasTexture }>; private frame = 0; private pos = new THREE.Vector2();
  constructor(aniso: number) {
    this.tex = atlas(makeCanvas(SIZE, SIZE), aniso);
    for (const k of Object.keys(SLOTS) as SlotClass[]) { this.slots[k] = Array.from({ length: SLOTS[k][5] }, () => ({ key: '', frame: -1, dist: 0, state: 0 })); const cv = makeCanvas(SLOTS[k][2], SLOTS[k][3]); this.pens[k] = { c: cv.getContext('2d')!, tex: atlas(cv, 1) }; }
  }
  /** Slot number that shows this text, or -1 while there is none. Near signs may take slots from far ones. */
  get(cls: SlotClass, key: string, dist: number): number {
    const pool = this.slots[cls], had = this.index.get(key);
    if (had) { had.dist = had.frame === this.frame ? Math.min(had.dist, dist) : dist; had.frame = this.frame; return had.state === 2 ? pool.indexOf(had) : -1; }
    let best = -1, score = -Infinity;
    for (let i = 0; i < pool.length; i++) { const s = pool[i], age = this.frame - s.frame, q = s.state === 0 ? 1e9 : s.state === 1 ? -Infinity : age > 1 ? 1e6 + age : s.dist > dist * 1.3 + 3 ? s.dist : -Infinity; if (q > score) { score = q; best = i; } }
    if (best < 0) return -1;
    const s = pool[best]; this.index.delete(s.key); s.key = key; s.frame = this.frame; s.dist = dist; s.state = 1; this.index.set(key, s); this.queue.push({ cls, i: best }); return -1;
  }
  /** Draw at most n waiting texts and copy just those parts to the graphics card. */
  flush(renderer: THREE.WebGLRenderer, n: number) {
    this.frame++;
    for (; n > 0 && this.queue.length; n--) {
      const { cls, i } = this.queue.shift()!, s = this.slots[cls][i], [x, y, w, h, per] = SLOTS[cls], p = this.pens[cls];
      drawText(p.c, w, h, s.key); renderer.copyTextureToTexture(p.tex, this.tex, null, this.pos.set(x + (i % per) * w, y + Math.floor(i / per) * h)); s.state = 2;
    }
  }
  dispose() { this.tex.dispose(); }
}

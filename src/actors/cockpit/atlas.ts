// All flat pictures in the cab: dial faces, switch icons, signs, stickers (one 1024 canvas) and the live driver's screen (a small second canvas).
import * as THREE from 'three';
import { makeCanvas } from '../../world/canvas';
import type { Rect } from './kit';

const S = 1024;
const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });
const B = {
  speedo: box(0, 0, 320, 320), air: box(320, 0, 320, 320), rpm: box(640, 0, 192, 192), temp: box(832, 0, 192, 192),
  icons: box(640, 192, 384, 128), timetable: box(0, 320, 256, 352), rear: box(256, 320, 512, 160), durian: box(768, 320, 192, 192), flag: box(256, 480, 192, 128),
  reader: box(448, 480, 128, 176), step: box(576, 512, 448, 56), line: box(576, 572, 448, 60), hatch: box(256, 608, 192, 64), one: box(0, 672, 64, 64), two: box(64, 672, 64, 64), horn: box(128, 672, 64, 64),
  watch: box(192, 672, 96, 96), tell: box(288, 672, 512, 64), plate: box(800, 640, 224, 96), tissue: box(0, 768, 192, 128), exit: box(192, 768, 128, 128), note: box(320, 768, 128, 128), smile: box(448, 768, 192, 128), white: box(960, 960, 64, 64),
};
export type Pic = keyof typeof B;
/** Atlas rectangle of a picture; col/cols picks one cell of a strip, inset trims a hair to stop bleeding. */
export function pic(k: Pic, col = 0, cols = 1, row = 0, rows = 1, inset = 1): Rect {
  const b = B[k], w = b.w / cols, h = b.h / rows, x = b.x + col * w + inset, y = b.y + row * h + inset;
  return { u0: x / S, u1: (x + w - 2 * inset) / S, v0: 1 - (y + h - 2 * inset) / S, v1: 1 - y / S };
}
export const WHITE: [number, number] = [(B.white.x + 32) / S, 1 - (B.white.y + 32) / S];
export const SWEEP = (240 * Math.PI) / 180;           // every dial runs from 8 o'clock to 4 o'clock
export const TELL = ['left', 'right', 'door', 'beam', 'stop', 'brake', 'air', 'oil'] as const;
const FONT = '"Helvetica Neue", Arial, "Liberation Sans", sans-serif';

export function paintAtlas(): HTMLCanvasElement {
  const c = makeCanvas(S, S), g = c.getContext('2d')!;
  const inBox = (k: Pic, fn: (w: number, h: number) => void) => { const b = B[k]; g.save(); g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip(); g.translate(b.x, b.y); fn(b.w, b.h); g.restore(); };
  const text = (t: string, x: number, y: number, px: number, col = '#fff', al: CanvasTextAlign = 'center', w = 700, max?: number) => { g.font = `${w} ${px}px ${FONT}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, x, y, max); };
  g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);

  const dial = (k: Pic, max: number, step: number, minor: number, label: string, unit: string, o: { div?: number; red?: [number, number]; marks?: string[] } = {}) => inBox(k, (w) => {
    const R = w / 2, k1 = w / 320; g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, w, w); g.translate(R, R);
    const gr = g.createRadialGradient(0, 0, R * 0.2, 0, 0, R); gr.addColorStop(0, '#191b1e'); gr.addColorStop(1, '#08090a'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
    const an = (v: number) => -Math.PI / 2 - SWEEP / 2 + (v / max) * SWEEP;
    if (o.red) { g.strokeStyle = '#d1392b'; g.lineWidth = 9 * k1; g.beginPath(); g.arc(0, 0, R * 0.86, an(o.red[0]), an(o.red[1])); g.stroke(); }
    for (let i = 0; i <= max / minor + 1e-6; i++) { const v = i * minor, big = Math.abs(v / step - Math.round(v / step)) < 1e-6, a = an(v); g.strokeStyle = '#f2f1ea'; g.lineWidth = (big ? 5 : 2.4) * k1; g.beginPath(); g.moveTo(Math.cos(a) * R * 0.91, Math.sin(a) * R * 0.91); g.lineTo(Math.cos(a) * R * (big ? 0.77 : 0.84), Math.sin(a) * R * (big ? 0.77 : 0.84)); g.stroke();
      if (big) text(o.marks ? o.marks[Math.round(v / step)] : String(Math.round((v / (o.div ?? 1)) * 10) / 10), Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6, (o.marks ? 46 : 36) * k1, '#f2f1ea'); }
    text(label, 0, R * 0.42, 22 * k1, '#c9c8c0', 'center', 600); text(unit, 0, R * 0.62, 24 * k1, '#e8e7df', 'center', 600);
  });
  dial('speedo', 120, 20, 5, '', 'km/h'); dial('air', 12, 2, 0.5, 'AIR 1 · 2', 'bar', { red: [0, 5] });
  dial('rpm', 30, 5, 1, '', 'x100 r/min', { red: [24, 30] }); dial('temp', 4, 2, 0.5, 'WATER', '°C', { marks: ['40', '80', '120'], red: [3.4, 4] });

  // Rocker switch icons, white on black, 6 x 2.
  const icon: ((x: CanvasRenderingContext2D) => void)[] = [
    (x) => { x.beginPath(); x.arc(4, 0, 13, -Math.PI / 2, Math.PI / 2); x.closePath(); x.stroke(); for (const y of [-9, 0, 9]) { x.moveTo(-3, y); x.lineTo(-18, y); } x.stroke(); },                                    // head lamps
    (x) => { x.strokeRect(-17, -11, 34, 22); for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(-9 + i * 9, 6); x.lineTo(-9 + i * 9, -6); x.stroke(); } },                                                              // saloon lamps
    (x) => { for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3; x.beginPath(); x.ellipse(Math.cos(a) * 9, Math.sin(a) * 9, 9, 4.5, a, 0, 7); x.stroke(); } },                                      // fan
    (x) => { for (let i = 0; i < 3; i++) { x.save(); x.rotate((i * Math.PI) / 3); x.beginPath(); x.moveTo(-17, 0); x.lineTo(17, 0); x.moveTo(10, 0); x.lineTo(14, -5); x.moveTo(10, 0); x.lineTo(14, 5); x.moveTo(-10, 0); x.lineTo(-14, -5); x.moveTo(-10, 0); x.lineTo(-14, 5); x.stroke(); x.restore(); } }, // aircon
    (x) => { x.beginPath(); x.moveTo(0, -17); x.lineTo(18, 14); x.lineTo(-18, 14); x.closePath(); x.moveTo(0, -5); x.lineTo(8, 9); x.lineTo(-8, 9); x.closePath(); x.stroke(); },                                                    // hazard
    (x) => { x.beginPath(); x.moveTo(-18, 10); x.quadraticCurveTo(0, -20, 18, 10); x.closePath(); x.moveTo(2, 10); x.lineTo(-8, -6); x.stroke(); },                                                                                 // wiper
    (x) => { x.beginPath(); x.moveTo(-16, 4); x.lineTo(16, 4); x.moveTo(-10, 4); x.lineTo(-10, -8); x.lineTo(10, -8); x.lineTo(10, 4); x.moveTo(0, 8); x.lineTo(0, 17); x.moveTo(-5, 12); x.lineTo(0, 17); x.lineTo(5, 12); x.stroke(); },   // kneel
    (x) => { x.beginPath(); x.arc(-3, -12, 4, 0, 7); x.moveTo(-3, -6); x.lineTo(-3, 4); x.lineTo(8, 4); x.lineTo(13, 14); x.stroke(); x.beginPath(); x.arc(-2, 7, 10, 0.4, 3.9); x.stroke(); },                                     // wheelchair ramp
    (x) => { x.strokeRect(-14, -14, 28, 28); x.beginPath(); for (const i of [-6, 0, 6]) { x.moveTo(i, 9); x.quadraticCurveTo(i - 5, 3, i, -1); x.quadraticCurveTo(i + 5, -5, i, -10); } x.stroke(); },                               // demist
    (x) => { x.beginPath(); x.moveTo(-12, -5); x.lineTo(-5, -5); x.lineTo(5, -13); x.lineTo(5, 13); x.lineTo(-5, 5); x.lineTo(-12, 5); x.closePath(); x.stroke(); x.beginPath(); x.arc(7, 0, 10, -0.8, 0.8); x.stroke(); },                // PA
    (x) => { x.beginPath(); x.arc(0, 0, 9, 0, 7); x.stroke(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; x.beginPath(); x.moveTo(Math.cos(a) * 13, Math.sin(a) * 13); x.lineTo(Math.cos(a) * 18, Math.sin(a) * 18); x.stroke(); } }, // dash dim
    (x) => { x.strokeRect(-16, -10, 32, 20); x.beginPath(); x.moveTo(-10, 0); x.lineTo(-3, 0); x.moveTo(4, 0); x.lineTo(11, 0); x.moveTo(7.5, -4); x.lineTo(7.5, 4); x.stroke(); },                                               // battery
  ];
  inBox('icons', (w, h) => { g.fillStyle = '#121316'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f4f2ea'; g.lineWidth = 3.4; g.lineCap = g.lineJoin = 'round'; icon.forEach((f, i) => { g.save(); g.translate((i % 6) * 64 + 32, Math.floor(i / 6) * 64 + 32); g.beginPath(); f(g); g.restore(); }); });
  // Tell-tales: white shapes on black, coloured by the vertex colour and lit by their own lamp.
  inBox('tell', (w, h) => { g.fillStyle = '#0a0b0c'; g.fillRect(0, 0, w, h); g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 5;
    const arrow = (x: number, d: number) => { g.beginPath(); g.moveTo(x + 24 * d, 32); g.lineTo(x, 10); g.lineTo(x, 22); g.lineTo(x - 22 * d, 22); g.lineTo(x - 22 * d, 42); g.lineTo(x, 42); g.lineTo(x, 54); g.closePath(); g.fill(); };
    arrow(32, -1); arrow(96, 1);
    g.strokeRect(142, 10, 16, 44); g.strokeRect(162, 10, 16, 44);
    g.save(); g.translate(224, 32); g.scale(1.4, 1.4); g.lineWidth = 3.6; g.beginPath(); icon[0](g); g.restore();
    text('STOP', 288, 33, 23, '#fff', 'center', 800);
    g.beginPath(); g.arc(352, 32, 17, 0, 7); g.stroke(); text('P', 352, 34, 25, '#fff', 'center', 800);
    text('AIR', 416, 33, 27, '#fff', 'center', 800);
    text('OIL', 480, 33, 27, '#fff', 'center', 800); });

  inBox('timetable', (w, h) => { g.fillStyle = '#f3efe2'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f3f77'; g.fillRect(0, 26, w, 34); text('DUTY 14 · WEEKDAY', w / 2, 44, 19, '#fff');
    text('Dep', 34, 78, 13, '#444'); text('Stop', 112, 78, 13, '#444'); text('Arr', 218, 78, 13, '#444');
    const rows = ['Shenton Way', 'Chinatown', 'Clarke Quay', 'Bras Basah', 'Dhoby Ghaut', 'Orchard', 'Newton', 'Little India', 'Bugis', 'Suntec', 'Marina Ctr', 'TEA BREAK'];
    rows.forEach((r, i) => { const y = 98 + i * 19.5, t = 7 * 60 + 12 + i * 7, m = (q: number) => `${String(Math.floor(q / 60)).padStart(2, '0')}${String(q % 60).padStart(2, '0')}`; if (i % 2) { g.fillStyle = '#e4dfce'; g.fillRect(6, y - 9.5, w - 12, 19); } text(m(t), 34, y, 14, '#222', 'center', 500); text(r, 62, y, 14, i === 11 ? '#b3261e' : '#222', 'left', i === 11 ? 700 : 500); text(m(t + 6), 218, y, 14, '#222', 'center', 500); });
    g.strokeStyle = '#c22b22'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(132, 98 + 11 * 19.5, 82, 13, -0.04, 0, 7); g.stroke();
    g.save(); g.translate(150, 337); g.rotate(-0.05); g.font = `italic 600 17px "Comic Sans MS", "Segoe Print", ${FONT}`; g.fillStyle = '#1b3fae'; g.textAlign = 'center'; g.fillText('kopi first!', 0, 4); g.restore(); });

  inBox('rear', (w, h) => { g.fillStyle = '#f7f5ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#c6271d'; g.fillRect(8, 8, w - 16, 92); text('MOVE TO THE REAR PLEASE', w / 2, 56, 37, '#fff', 'center', 800, w - 40);
    text('Sila bergerak ke belakang', 20, 119, 17, '#222', 'left', 600); text('请往车后移动', w - 20, 119, 18, '#222', 'right', 600); text('Behind still got space lah', w / 2, 143, 16, '#1b3fae', 'center', 600); });

  inBox('durian', (w) => { g.fillStyle = '#fdfcf6'; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2 - 8);
    g.fillStyle = '#8a9a2c'; g.strokeStyle = '#5e6c17'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 44; i++) { const a = (i / 44) * Math.PI * 2, r = i % 2 ? 40 : 50; g.lineTo(Math.cos(a) * r * 1.02, Math.sin(a) * r * 0.9); } g.fill(); g.stroke();
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const x = i * 15 + (j % 2) * 7, y = j * 14; if (x * x + y * y > 1300) continue; g.beginPath(); g.moveTo(x - 6, y + 5); g.lineTo(x, y - 6); g.lineTo(x + 6, y + 5); g.stroke(); }
    g.fillStyle = '#6b4a22'; g.fillRect(-5, -62, 10, 18);
    g.strokeStyle = '#d0221b'; g.lineWidth = 13; g.beginPath(); g.arc(0, 0, 72, 0, 7); g.stroke(); g.beginPath(); g.moveTo(-51, -51); g.lineTo(51, 51); g.stroke();
    text('NO DURIANS', 0, 91, 21, '#111', 'center', 800); });

  inBox('flag', (w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#ee2536'; g.fillRect(0, 0, w, h / 2); g.fillStyle = '#fff'; g.beginPath(); g.arc(42, h / 4, 24, 0, 7); g.fill(); g.fillStyle = '#ee2536'; g.beginPath(); g.arc(54, h / 4, 24, 0, 7); g.fill(); g.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5, x = 62 + Math.cos(a) * 14, y = h / 4 + Math.sin(a) * 14; g.beginPath(); for (let k = 0; k < 10; k++) { const b = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 2.1 : 5.4; g.lineTo(x + Math.cos(b) * r, y + Math.sin(b) * r); } g.fill(); } });

  inBox('reader', (w, h) => { g.fillStyle = '#15181c'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9e6f2'; g.fillRect(12, 12, w - 24, 48); text('TAP CARD', w / 2, 29, 17, '#0c2b3a'); text('ketuk kad', w / 2, 48, 13, '#0c2b3a', 'center', 600);
    g.strokeStyle = '#e9f3f7'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, 116, 40, 0, 7); g.stroke(); g.lineWidth = 5; g.lineCap = 'round'; for (const r of [10, 19, 28]) { g.beginPath(); g.arc(w / 2 - 14, 116, r, -0.7, 0.7); g.stroke(); } });

  const strip = (k: Pic, t: string, bg: string, fg: string, px: number) => inBox(k, (w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); text(t, w / 2, h / 2 + 1, px, fg, 'center', 800, w - 20); });
  strip('step', 'MIND YOUR STEP  ·  JAGA-JAGA', '#e9b81f', '#17150c', 25); strip('line', 'DO NOT STAND FORWARD OF THIS LINE', '#e9b81f', '#17150c', 22);
  inBox('hatch', (w, h) => { g.fillStyle = '#dcd8c8'; g.fillRect(0, 0, w, h); text('DESTINATION SIGN', w / 2, 20, 16, '#222'); text('switch off before opening', w / 2, 43, 13, '#8c1d16', 'center', 600); });
  for (const [k, t] of [['one', '1'], ['two', '2']] as const) strip(k, t, '#e6e4da', '#1b1b1b', 46);
  inBox('horn', (w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8d8f92'; g.lineWidth = 4; g.lineJoin = 'round'; g.beginPath(); g.moveTo(10, 27); g.lineTo(24, 27); g.lineTo(52, 14); g.lineTo(52, 50); g.lineTo(24, 37); g.lineTo(10, 37); g.closePath(); g.stroke(); });
  inBox('watch', (w) => { g.fillStyle = '#e9e6da'; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2); for (let i = 0; i < 12; i++) { g.save(); g.rotate((i * Math.PI) / 6); g.fillStyle = '#22242a'; g.fillRect(-2, -42, 4, i % 3 ? 7 : 12); g.restore(); } g.strokeStyle = '#22242a'; g.lineCap = 'round'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(-17, -12); g.stroke(); g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(18, -27); g.stroke(); });
  inBox('plate', (w, h) => { g.fillStyle = '#c7c8c6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#555'; g.lineWidth = 2; g.strokeRect(5, 5, w - 10, h - 10); text('FLEET NO.  NL 1965 K', w / 2, 30, 18, '#222'); text('MAX HEIGHT  4.4 m', w / 2, 62, 18, '#8c1d16'); });
  inBox('tissue', (w, h) => { g.fillStyle = '#e8f1f6'; g.fillRect(0, 0, w, h); g.fillStyle = '#4fa3c7'; g.fillRect(0, 0, w, 34); g.fillRect(0, h - 20, w, 20); text('SOFT SOFT', w / 2, 18, 22, '#fff', 'center', 800); text('Tissue', w / 2, 62, 34, '#2a6f92', 'center', 800); text('chope your seat', w / 2, 91, 15, '#2a6f92', 'center', 600); });
  inBox('exit', (w, h) => { g.fillStyle = '#c6271d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(7, 7, w - 14, h - 14); text('EMERGENCY', w / 2, 34, 16); text('DOOR', w / 2, 62, 26, '#fff', 'center', 800); text('RELEASE', w / 2, 92, 20); });
  inBox('note', (w, h) => { g.fillStyle = '#f6e16a'; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, 0); g.rotate(-0.03); g.font = `600 21px "Comic Sans MS", "Segoe Print", ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#27356b'; ['Buy eggs,', 'kaya, bread', 'DON\'T FORGET', '♥'].forEach((t, i) => g.fillText(t, 0, 32 + i * 27, 116)); g.restore(); });
  inBox('smile', (w, h) => { g.fillStyle = '#f2c12e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a1a1a'; g.lineWidth = 5; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#1a1a1a'; g.fillRect(28, 38, 46, 28); g.beginPath(); g.moveTo(74, 52); g.lineTo(94, 38); g.lineTo(94, 66); g.fill(); text('CAMERA', 140, 42, 20, '#1a1a1a', 'center', 800); text('INSIDE', 140, 64, 20, '#1a1a1a', 'center', 800); text('Smile, can?', w / 2, 98, 21, '#1a1a1a'); });

  return c;
}

export interface ScreenInfo { service: string; nextStop: string; late: number; clock: string; pax: number; bell: boolean; gear: string; speed: number; limit: number }
/** The driver's console (upper part) and the small gear display between the dials (bottom strip). Redraws only when a shown value changes. */
export class Screen {
  readonly canvas = makeCanvas(512, 416); readonly tex: THREE.CanvasTexture; private key = ''; private g: CanvasRenderingContext2D;
  static readonly console: Rect = { u0: 0, u1: 1, v0: 96 / 416, v1: 1 };
  static readonly gear: Rect = { u0: 0, u1: 0.5, v0: 0, v1: 92 / 416 };
  constructor() { this.g = this.canvas.getContext('2d')!; this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; }
  draw(s: ScreenInfo) {
    const min = Math.round(Math.abs(s.late) / 60), when = min === 0 ? 'ON TIME' : `${min} MIN ${s.late > 0 ? 'LATE' : 'EARLY'}`, col = min === 0 ? '#59d98a' : s.late > 0 ? (min > 2 ? '#ff6b57' : '#ffb63d') : '#5fc3ff';
    const over = s.limit > 0 && s.speed > s.limit + 3, key = [s.service, s.nextStop, when, s.clock, s.pax, s.bell, s.gear, s.limit, over].join('|'); if (key === this.key) return; this.key = key;
    const g = this.g, T = (t: string, x: number, y: number, px: number, c: string, al: CanvasTextAlign = 'left', w = 700, max?: number) => { g.font = `${w} ${px}px ${FONT}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, x, y, max); };
    g.fillStyle = '#07131c'; g.fillRect(0, 0, 512, 416); g.fillStyle = '#10303f'; g.fillRect(0, 0, 512, 46);
    T(s.clock, 18, 25, 28, '#e8f4f8'); T(`${s.pax} on board`, 494, 25, 24, '#a9c9d6', 'right', 600);
    g.fillStyle = '#f0b429'; g.beginPath(); g.roundRect(16, 62, 178, 96, 10); g.fill(); T(s.service || '--', 105, 112, 70, '#141005', 'center', 800, 164);
    g.fillStyle = '#0d2532'; g.beginPath(); g.roundRect(208, 62, 288, 96, 10); g.fill(); T(when, 352, 112, 39, col, 'center', 800, 270);
    T('NEXT STOP', 18, 184, 19, '#7fa7b8', 'left', 600);
    // Long stop names wrap onto two lines rather than shrink.
    g.font = `700 40px ${FONT}`; const words = (s.nextStop || 'Not in service').split(' '), lines = ['']; for (const w of words) { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (g.measureText(t).width > 478 && lines[lines.length - 1] && lines.length < 2) lines.push(w); else lines[lines.length - 1] = t; }
    lines.forEach((l, i) => T(l, 18, lines.length > 1 ? 218 + i * 41 : 226, 40, '#ffffff', 'left', 700, 478));
    if (s.bell) { g.fillStyle = '#d8281c'; g.fillRect(0, 274, 512, 46); T('BELL  ·  STOPPING', 256, 298, 28, '#fff', 'center', 800); }
    else { g.fillStyle = '#0d2532'; g.fillRect(0, 274, 512, 46); T('MSG   No new message', 18, 298, 20, '#6f93a3', 'left', 600); }
    g.fillStyle = '#0a0f08'; g.fillRect(0, 324, 256, 92); T(s.gear, 14, 372, 74, '#d8f27a', 'left', 800); 
    g.strokeStyle = over ? '#ff5a45' : '#d8f27a'; g.lineWidth = 6; g.beginPath(); g.arc(196, 370, 37, 0, 7); g.stroke(); T(String(Math.round(s.limit)), 196, 373, 38, over ? '#ff5a45' : '#d8f27a', 'center', 800);
    this.tex.needsUpdate = true;
  }
}

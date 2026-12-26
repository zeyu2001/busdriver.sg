// The street directory: pale paper, yellow main roads, blue water. One tile cache feeds the round minimap and the full map.
import type { EventBus, HudState, RouteDef, World } from '../core/types';
import type { Input } from '../core/input';
import { clamp, wrap } from '../core/shared';
import { esc, h, stopName } from './dom';
import { ICON } from './icons';

export type BlipKind = 'collect' | 'mission' | 'objective' | 'food' | 'mrt' | 'landmark' | 'person' | 'bus' | (string & {});
export interface Blip { x: number; z: number; kind: BlipKind; label?: string }
const BLIP: Record<string, string> = { collect: '#e8a200', mission: '#b2378f', objective: '#d8262f', food: '#c65a1e', mrt: '#5b2d82', landmark: '#7a5a33', person: '#1b78a8', cat: '#d8262f', bus: '#00694c', rival: '#e8641b', police: '#2456d6' };

const TILE = 384; // tile side in pixels
/** Parks and water for the whole city, one byte per cell, rows from north to south, x0 z0 = middle of the first cell: 0 land, 1 green, 2 water. world.surface only knows the blocks loaded near the bus, so the map needs its own. */
export interface Cover { x0: number; z0: number; step: number; w: number; h: number; data: Uint8Array }
const ROAD: { fill: string; edge: string; min: number }[] = [
  { fill: '#ef8f4a', edge: '#b85f22', min: 3 }, { fill: '#f3a95a', edge: '#bd7528', min: 2.6 }, { fill: '#fbd24a', edge: '#b98d1d', min: 2.3 }, { fill: '#fde06f', edge: '#b9993f', min: 2 },
  { fill: '#fff6cf', edge: '#b3a67f', min: 1.5 }, { fill: '#ffffff', edge: '#b9b2a0', min: 1 }, { fill: '#fbd24a', edge: '#b98d1d', min: 1.4 }, { fill: '#f8f5ec', edge: '#cbc4b3', min: 0.6 }];

interface Tile { c: HTMLCanvasElement; used: number; ready: boolean }
export class Directory {
  private tiles = new Map<string, Tile>(); private queue: { k: string; ppm: number; ix: number; iz: number }[] = []; private busy = false; private tick = 0;
  private grid = new Map<number, number[]>();
  onTile: () => void = () => undefined;
  readonly labels: { name: string; x: number; z: number; a: number; len: number; cls: number }[] = [];
  readonly areas: { name: string; x: number; z: number; n: number }[] = [];
  constructor(readonly world: World, private cap = 48) {
        for (const e of world.edges) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < e.pts.length; i += 3) { x0 = Math.min(x0, e.pts[i]); x1 = Math.max(x1, e.pts[i]); z0 = Math.min(z0, e.pts[i + 2]); z1 = Math.max(z1, e.pts[i + 2]); }
      for (let cx = Math.floor((x0 - 20) / 256); cx <= Math.floor((x1 + 20) / 256); cx++) for (let cz = Math.floor((z0 - 20) / 256); cz <= Math.floor((z1 + 20) / 256); cz++) { const k = (cx + 512) * 1024 + cz + 512; let l = this.grid.get(k); if (!l) this.grid.set(k, (l = [])); l.push(e.id); } }
  }
  private byId = new Map<number, number>();
  private edge(id: number) { if (!this.byId.size) this.world.edges.forEach((e, i) => this.byId.set(e.id, i)); return this.world.edges[this.byId.get(id)!]; }
  /** Names along streets and district centres: only needed by the full map. */
  prepareLabels() {
    if (this.labels.length || !this.world.edges.length) return; const w = this.world;
    for (const e of w.edges) if (e.name && e.len > 45 && e.cls < 7) { const m = e.len / 2; let s = 0; for (let i = 3; i < e.pts.length; i += 3) { const dx = e.pts[i] - e.pts[i - 3], dz = e.pts[i + 2] - e.pts[i - 1], l = Math.hypot(dx, dz); if (s + l >= m || i === e.pts.length - 3) { const t = clamp((m - s) / (l || 1), 0, 1); let a = Math.atan2(dz, dx); if (a > Math.PI / 2) a -= Math.PI; if (a <= -Math.PI / 2) a += Math.PI; this.labels.push({ name: e.name, x: e.pts[i - 3] + dx * t, z: e.pts[i - 1] + dz * t, a, len: e.len, cls: e.cls === 6 ? 4 : e.cls }); break; } s += l; } }
    this.labels.sort((p, q) => p.cls - q.cls || q.len - p.len);
    const sum = new Map<string, { x: number; z: number; n: number }>(), b = w.bounds, st = Math.max(90, (b.maxX - b.minX) / 40);
    for (let x = b.minX + st / 2; x < b.maxX; x += st) for (let z = b.minZ + st / 2; z < b.maxZ; z += st) { const n = this.at(x, z) === 2 ? '' : w.district(x, z); if (!n) continue; const s = sum.get(n) ?? { x: 0, z: 0, n: 0 }; s.x += x; s.z += z; s.n++; sum.set(n, s); }
    for (const [name, s] of sum) this.areas.push({ name, x: s.x / s.n, z: s.z / s.n, n: s.n });
    this.areas.sort((p, q) => q.n - p.n);
  }
  private cover: Cover | null = null;
  setGround(c: Cover) { this.cover = c; this.tiles.clear(); this.queue.length = this.labels.length = this.areas.length = 0; this.onTile(); }
  private kind(ix: number, iz: number): number { const c = this.cover!, x = clamp(ix, 0, c.w - 1), z = clamp(iz, 0, c.h - 1), v = c.data[z * c.w + x]; return v === 1 && (x !== ix || z !== iz) ? 0 : v; } // the sea goes on past the edge, parks do not
  private at(x: number, z: number): number { const c = this.cover; return c ? this.kind(Math.round((x - c.x0) / c.step), Math.round((z - c.z0) / c.step)) : 0; }
  /** Outline of one ground kind: samples are averaged with their neighbours first, so shores come out smooth. */
  private blob(g: CanvasRenderingContext2D, kind: number, x0: number, z0: number, ppm: number, stride: number) {
    const b = this.cover!, st = b.step * stride, n = Math.ceil(TILE / ppm / st) + 3, ox = Math.floor((x0 - b.x0) / st) - 1, oz = Math.floor((z0 - b.z0) / st) - 1;
    const R = n + 3, raw = new Uint8Array(R * R), f = new Float32Array((n + 1) * (n + 1)); let any = 0; for (let j = 0; j < R; j++) for (let i = 0; i < R; i++) if (this.kind((ox + i - 1) * stride, (oz + j - 1) * stride) === kind) raw[j * R + i] = any = 1;
    if (!any) return; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const q = (j + 1) * R + i + 1; f[j * (n + 1) + i] = (raw[q] * 4 + (raw[q - 1] + raw[q + 1] + raw[q - R] + raw[q + R]) * 2 + raw[q - R - 1] + raw[q - R + 1] + raw[q + R - 1] + raw[q + R + 1]) / 16; }
    g.beginPath(); const X = (i: number) => (b.x0 + (ox + i) * st - x0) * ppm, Z = (j: number) => (b.z0 + (oz + j) * st - z0) * ppm;
    for (let j = 0; j < n; j++) for (let i = 0, from = -1; i <= n; i++) { // whole cells join into one strip per row, only the edge cells are cut
      const q = j * (n + 1) + i, c = i < n ? [f[q], f[q + 1], f[q + n + 2], f[q + n + 1]] : [0, 0, 0, 0], full = c.every((v) => v >= 0.5); if (full) { if (from < 0) from = i; continue; } if (from >= 0) { g.rect(X(from), Z(j), X(i) - X(from), st * ppm); from = -1; } if (c.every((v) => v < 0.5)) continue;
      const P = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; let first = true; const pt = (x: number, y: number) => { if (first) { g.moveTo(X(x), Z(y)); first = false; } else g.lineTo(X(x), Z(y)); };
      for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; if (c[k] >= 0.5) pt(P[k][0], P[k][1]); if ((c[k] >= 0.5) !== (c[m] >= 0.5)) { const t = (0.5 - c[k]) / (c[m] - c[k]); pt(P[k][0] + (P[m][0] - P[k][0]) * t, P[k][1] + (P[m][1] - P[k][1]) * t); } } g.closePath();
    }
    g.fill(); g.lineWidth = 0.8; g.stroke();
  }
  private paint(t: Tile, ppm: number, ix: number, iz: number) {
    const m = TILE / ppm, x0 = ix * m, z0 = iz * m, g = t.c.getContext('2d')!; g.fillStyle = '#ece5d3'; g.fillRect(0, 0, TILE, TILE);
    g.fillStyle = g.strokeStyle = '#c6dca6'; if (this.cover) { const stride = Math.max(1, Math.round(5 / (this.cover.step * ppm))); this.blob(g, 1, x0, z0, ppm, stride); g.fillStyle = g.strokeStyle = '#9fcbe0'; this.blob(g, 2, x0, z0, ppm, stride); }
    const ids = new Set<number>(); for (let cx = Math.floor(x0 / 256); cx <= Math.floor((x0 + m) / 256); cx++) for (let cz = Math.floor(z0 / 256); cz <= Math.floor((z0 + m) / 256); cz++) for (const id of this.grid.get((cx + 512) * 1024 + cz + 512) ?? []) ids.add(id);
    const list = [...ids].map((id) => this.edge(id)).filter((e) => e.cls < 5 || e.cls === 6 || ppm > 0.16).sort((a, b) => +a.bridge - +b.bridge || (b.cls === 6 ? 2.5 : b.cls) - (a.cls === 6 ? 2.5 : a.cls));
    g.lineJoin = 'round'; const trace = (p: Float32Array) => { g.beginPath(); for (let i = 0; i < p.length; i += 3) g.lineTo((p[i] - x0) * ppm, (p[i + 2] - z0) * ppm); };
    for (const up of [false, true]) for (const pass of [0, 1]) for (const e of list) { if (e.bridge !== up) continue; const r = ROAD[e.cls] ?? ROAD[5], w = Math.max(r.min * (ppm > 0.3 ? 1.6 : 1), e.width * ppm); g.lineCap = pass || !up ? 'round' : 'butt'; g.strokeStyle = pass ? r.fill : r.edge; g.lineWidth = pass ? w : w + (ppm > 0.5 ? 2.4 : 1.3); trace(e.pts); g.stroke(); }
  }
  private pump = () => {
    const t0 = performance.now(); // a few tiles per idle slice, never in the frame
    while (this.queue.length && performance.now() - t0 < 5) { const q = this.queue.pop()!, t = this.tiles.get(q.k); if (!t || t.ready) continue; this.paint(t, q.ppm, q.ix, q.iz); t.ready = true; }
    this.busy = false; this.onTile(); if (this.queue.length) this.kick();
  };
  private kick() { if (this.busy) return; this.busy = true; const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }; if (w.requestIdleCallback) w.requestIdleCallback(this.pump, { timeout: 200 }); else setTimeout(this.pump, 30); }
  private tile(ppm: number, ix: number, iz: number, want: boolean): Tile | null {
    const k = ppm.toFixed(4) + '/' + ix + '/' + iz; let t = this.tiles.get(k);
    if (!t) { if (!want) return null;
      if (this.tiles.size >= this.cap) { let old = '', o = 1e12; for (const [kk, tt] of this.tiles) if (tt.used < o) { o = tt.used; old = kk; } const dead = this.tiles.get(old)!; this.tiles.delete(old); t = { c: dead.c, used: 0, ready: false }; } else t = { c: Object.assign(document.createElement('canvas'), { width: TILE, height: TILE }), used: 0, ready: false };
      this.tiles.set(k, t); this.queue.push({ k, ppm, ix, iz }); if (this.queue.length > 60) this.queue.splice(0, 20).forEach((q) => { if (!this.tiles.get(q.k)?.ready) this.tiles.delete(q.k); }); this.kick(); }
    t.used = this.tick; return t.ready ? t : null;
  }
  /** Draw everything within r metres of cx,cz. The context must map 1 unit = 1 metre with x east, y south. ppm = wanted tile sharpness. */
  draw(g: CanvasRenderingContext2D, cx: number, cz: number, rx: number, rz: number, ppm: number) {
    this.tick++; const m = TILE / ppm, o = 0.6 / ppm;
    for (let ix = Math.floor((cx - rx) / m); ix <= Math.floor((cx + rx) / m); ix++) for (let iz = Math.floor((cz - rz) / m); iz <= Math.floor((cz + rz) / m); iz++) {
      const t = this.tile(ppm, ix, iz, true); if (t) { g.drawImage(t.c, ix * m, iz * m, m + o, m + o); continue; }
      const M = m * 2, jx = Math.floor(ix / 2), jz = Math.floor(iz / 2), p = this.tile(ppm / 2, jx, jz, false); // coarser tile stands in
      if (p) g.drawImage(p.c, ((ix - jx * 2) * TILE) / 2, ((iz - jz * 2) * TILE) / 2, TILE / 2, TILE / 2, ix * m, iz * m, M / 2 + o, M / 2 + o);
    }
  }
}

const path2d = new WeakMap<RouteDef, Path2D>();
function routePath(r: RouteDef) { let p = path2d.get(r); if (!p) { p = new Path2D(); let lx = 1e9, lz = 1e9; for (let i = 0; i < r.path.length; i += 3) { const x = r.path[i], z = r.path[i + 2]; if (i && i < r.path.length - 3 && Math.hypot(x - lx, z - lz) < 4) continue; if (i) p.lineTo(x, z); else p.moveTo(x, z); lx = x; lz = z; } path2d.set(r, p); } return p; }
/** Me: a bus from above when driving, an arrow on foot. Drawn pointing up. */
function drawMe(g: CanvasRenderingContext2D, s: number) { g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.72, s * 0.8); g.lineTo(0, s * 0.42); g.lineTo(-s * 0.72, s * 0.8); g.closePath(); g.lineJoin = 'round'; g.lineWidth = s * 0.42; g.strokeStyle = '#fff'; g.stroke(); g.fillStyle = '#00694c'; g.fill(); }
/** "Somewhere around here". */
function ring(g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.globalAlpha = 0.18; g.fillStyle = c; g.fill(); g.globalAlpha = 1; g.setLineDash([r * 0.5, r * 0.34]); g.lineWidth = r * 0.22; g.strokeStyle = c; g.stroke(); g.setLineDash([]); }
/** A cup with a handle. */
function cup(g: CanvasRenderingContext2D, x: number, y: number, r: number) { dot(g, x, y, r, BLIP.food, '#fff', r * 0.28); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - r * 0.48, y - r * 0.42); g.lineTo(x + r * 0.3, y - r * 0.42); g.lineTo(x + r * 0.2, y + r * 0.46); g.lineTo(x - r * 0.38, y + r * 0.46); g.fill(); g.lineWidth = r * 0.16; g.strokeStyle = '#fff'; g.beginPath(); g.arc(x + r * 0.32, y - r * 0.02, r * 0.2, -1.5, 1.5); g.stroke(); }
function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, ring: string, lw: number) { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = ring; g.stroke(); }

export function createMini(dir: Directory, canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')!, w = dir.world, stopById = new Map(w.stops.map((s) => [s.id, s])); let lx = NaN, lz = NaN, lh = NaN, lr = 130, ln = -2, px = 0, age = 0, dirty = true, size = 0, lw: RouteDef | null = null;
  dir.onTile = () => (dirty = true);
  return {
    resize(css: number) { if (css === size) return; size = css; px = Math.round(css * Math.min(devicePixelRatio || 1, 2)); canvas.width = canvas.height = px; dirty = true; },
    touch() { dirty = true; },
    draw(s: HudState, blips: readonly Blip[], dt: number, every: number) {
      if (!px) return; age += dt; const next = s.route?.next ?? -1, want = s.mode === 'walk' ? 85 : 120 + clamp(s.speed, 0, 70) * 0.9; lr += (want - lr) * Math.min(1, dt * 0.8);
      if (s.way !== lw) { lw = s.way; dirty = true; } if (!dirty && next === ln && Math.abs(s.x - lx) + Math.abs(s.z - lz) < 0.12 && Math.abs(wrap(s.heading - lh)) < 0.004) return; if (age < every) return; age = 0; dirty = false; lx = s.x; lz = s.z; lh = s.heading; ln = next;
      const R = px / 2, k = R / lr, rot = s.heading - Math.PI, u = px / 170; // u: one css pixel at the desktop size
      const ahead = s.mode === 'walk' ? 0 : lr * 0.28; // look further ahead than behind
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#ece5d3'; g.fillRect(0, 0, px, px); g.translate(R, R + ahead * k); g.rotate(rot); g.scale(k, k); g.translate(-s.x, -s.z);
      dir.draw(g, s.x + Math.sin(s.heading) * ahead, s.z + Math.cos(s.heading) * ahead, lr, lr, (px / 2) / 120);
      if (s.route) { const p = routePath(s.route.def); g.lineJoin = g.lineCap = 'round'; g.lineWidth = 7 * u / k; g.strokeStyle = '#fff'; g.stroke(p); g.lineWidth = 4.4 * u / k; g.strokeStyle = s.route.def.colour; g.stroke(p); } else if (s.way) { const p = routePath(s.way); g.lineJoin = g.lineCap = 'round'; g.lineWidth = 7 * u / k; g.strokeStyle = '#fff'; g.stroke(p); g.lineWidth = 4.4 * u / k; g.strokeStyle = s.way.colour; g.stroke(p); }
      g.setTransform(1, 0, 0, 1, 0, 0); const c = Math.cos(rot), n = Math.sin(rot), Y = R + ahead * k;
      const at = (x: number, z: number, pin: boolean): [number, number] | null => { const dx = (x - s.x) * k, dz = (z - s.z) * k; let X = R + dx * c - dz * n, Z = Y + dx * n + dz * c; const d = Math.hypot(X - R, Z - R), lim = R - 11 * u; if (d > lim) { if (!pin) return null; X = R + ((X - R) / d) * lim; Z = R + ((Z - R) / d) * lim; } return [X, Z]; };
      if (s.route) { const r = s.route; r.def.stops.forEach((id, i) => { const st = stopById.get(id); if (!st || i === r.next) return; const p = at(st.bx, st.bz, false); if (p) dot(g, p[0], p[1], 3.6 * u, i < r.next ? r.def.colour : '#fff', r.def.colour, 2 * u); });
        const st = stopById.get(r.def.stops[r.next]); if (st) { const p = at(st.bx, st.bz, true)!; dot(g, p[0], p[1], 7 * u, '#ffab2e', '#fff', 2.6 * u); g.beginPath(); g.arc(p[0], p[1], 2.4 * u, 0, 6.3); g.fillStyle = '#171c1f'; g.fill(); } }
      for (const b of blips) { const p = at(b.x, b.z, b.kind === 'mission' || b.kind === 'objective' || b.kind === 'bus'); if (p && b.kind === 'cat') ring(g, p[0], p[1], 9 * u, BLIP.cat); else if (p && b.kind === 'food') cup(g, p[0], p[1], 7.5 * u); else if (p) dot(g, p[0], p[1], (b.kind === 'collect' ? 4.2 : b.kind === 'bus' || b.kind === 'police' ? 7 : 5.2) * u, BLIP[b.kind] ?? '#1b78a8', '#fff', 1.8 * u); }
      g.translate(R, Y); drawMe(g, 9.5 * u); g.setTransform(1, 0, 0, 1, 0, 0);
      const na = rot - Math.PI / 2, nr = R - 9 * u, X = R + Math.cos(na) * nr, Z = R + Math.sin(na) * nr; dot(g, X, Z, 7 * u, '#171c1f', '#fff', 0.001); g.fillStyle = '#fff'; g.font = `800 ${10 * u}px Overpass, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', X, Z + 0.8 * u);
    },
  };
}

/** Full-screen street directory page. */
export function createFullMap(root: HTMLElement, dir: Directory, input: Input, events: EventBus) {
  const el = h('div', 'ns ns-map', `<canvas tabindex="0" aria-label="Map. Arrow keys move it, plus and minus zoom."></canvas><header><h2 class="ns-trim">Street directory</h2><p class="where"></p></header><nav><button class="x" aria-label="Close map">${ICON.close}</button><button class="in" aria-label="Zoom in">${ICON.plus}</button><button class="out" aria-label="Zoom out">${ICON.minus}</button><button class="me" aria-label="Go to where I am">${ICON.locate}</button></nav><footer></footer>`);
  el.hidden = true; root.appendChild(el); const cv = el.querySelector('canvas')!, g = cv.getContext('2d')!, w = dir.world, foot = el.querySelector('footer')!, where = el.querySelector('.where')!;
  let st: HudState | null = null, blips: readonly Blip[] = [], cx = 0, cz = 0, zoom = 0.35, raf = 0, W = 0, H = 0, D = 1, F = 1; let face = ''; const widths = new Map<string, number>(); const ptr = new Map<number, [number, number]>();
  const font = (f: string) => { g.font = face = f; }, wide = (t: string) => { const k = face + t; let v = widths.get(k); if (v === undefined) widths.set(k, (v = g.measureText(t).width)); return v; };
  let onRoute = new Set<object>(), onFor: RouteDef | null = null; // street names under the thick route line move to its side
  const markRoute = (r: RouteDef | null) => { if (r === onFor) return; onFor = r; onRoute = new Set(); if (r) for (const l of dir.labels) for (let i = 0; i < r.path.length; i += 3) if (Math.abs(r.path[i] - l.x) < 60 && Math.abs(r.path[i + 2] - l.z) < 60) { onRoute.add(l); break; } };
  const dirtyTile = dir.onTile; dir.onTile = () => { dirtyTile(); if (!el.hidden) ask(); };
  const ask = () => { if (!raf) raf = requestAnimationFrame(paint); };
  const minZoom = () => Math.max(0.05, Math.min(W / (w.bounds.maxX - w.bounds.minX), H / (w.bounds.maxZ - w.bounds.minZ)) * 0.9);
  const zoomBy = (f: number, sx = W / 2, sy = H / 2) => { const z = clamp(zoom * f, minZoom(), 2.4), ax = cx + (sx - W / 2) / zoom, az = cz + (sy - H / 2) / zoom; zoom = z; cx = ax - (sx - W / 2) / z; cz = az - (sy - H / 2) / z; ask(); };
  const size = () => { D = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; F = clamp(parseFloat(getComputedStyle(document.documentElement).fontSize) / 15, 1, 1.35); cv.width = W * D; cv.height = H * D; ask(); };
  function paint() {
    raf = 0; if (el.hidden) return; const b = w.bounds; cx = clamp(cx, b.minX, b.maxX); cz = clamp(cz, b.minZ, b.maxZ); const k = zoom * D, sx = (x: number) => (x - cx) * zoom + W / 2, sz = (z: number) => (z - cz) * zoom + H / 2;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#ece5d3'; g.fillRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, cv.width / 2 - cx * k, cv.height / 2 - cz * k);
    dir.draw(g, cx, cz, W / 2 / zoom, H / 2 / zoom, Math.pow(2, Math.round(Math.log2(k * 1.15)))); const R = st?.route;
    if (!R && st?.way) { const p = routePath(st.way); g.lineJoin = g.lineCap = 'round'; g.lineWidth = 9 / zoom; g.strokeStyle = '#fff'; g.stroke(p); g.lineWidth = 5.5 / zoom; g.strokeStyle = st.way.colour; g.stroke(p); }
    if (R) { const p = routePath(R.def); g.lineJoin = g.lineCap = 'round'; g.lineWidth = 9 / zoom; g.strokeStyle = '#fff'; g.stroke(p); g.lineWidth = 5.5 / zoom; g.strokeStyle = R.def.colour; g.stroke(p); }
    g.setTransform(D, 0, 0, D, 0, 0);
    const taken: [number, number, number, number][] = [[0, 0, 260, 66], [W - 70, 0, W, 240], [W - 190, H - 56, W, H - 24]];
    // directory grid: letters across, numbers down, 500 m squares
    g.lineWidth = 1; g.strokeStyle = 'rgba(40,70,120,.2)'; g.fillStyle = 'rgba(30,58,105,.75)'; font(`700 ${13 * F}px Overpass, sans-serif`); g.textAlign = 'center'; g.textBaseline = 'middle'; g.beginPath(); const q = 500;
    for (let i = Math.floor((cx - W / 2 / zoom) / q); i * q < cx + W / 2 / zoom; i++) { const x = Math.round(sx(i * q)) + 0.5; g.moveTo(x, 0); g.lineTo(x, H); const n = i - Math.floor(b.minX / q); if (n >= 0 && q * zoom > 40 && x + (q * zoom) / 2 < W - 70) { taken.push([x + (q * zoom) / 2 - 8, H - 22, x + (q * zoom) / 2 + 8, H]); g.fillText(String.fromCharCode(65 + (n % 26)), x + (q * zoom) / 2, H - 12); } }
    for (let i = Math.floor((cz - H / 2 / zoom) / q); i * q < cz + H / 2 / zoom; i++) { const y = Math.round(sz(i * q)) + 0.5; g.moveTo(0, y); g.lineTo(W, y); const n = i - Math.floor(b.minZ / q); if (n >= 0 && q * zoom > 40 && y + (q * zoom) / 2 > 80) g.fillText(String(n + 1), 13, y + (q * zoom) / 2); } g.stroke();
    const free = (x: number, y: number, a: number, bb: number) => { const r: [number, number, number, number] = [x - a, y - bb, x + a, y + bb]; if (r[2] < 0 || r[0] > W || r[3] < 0 || r[1] > H) return false; for (const t of taken) if (r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]) return false; taken.push(r); return true; };
    const say = (t: string, x: number, y: number, col: string, halo = 'rgba(250,247,238,.9)') => { g.lineJoin = 'round'; g.lineWidth = 3.4; g.strokeStyle = halo; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); };
    // my marker and stops claim their space first
    if (st) taken.push([sx(st.x) - 14, sz(st.z) - 14, sx(st.x) + 14, sz(st.z) + 14]);
    const routeStops = new Set(R?.def.stops ?? []), showAll = zoom > 0.42; font(`600 ${12.5 * F}px Overpass, sans-serif`); const later: (() => void)[] = [];
    for (const s of w.stops) { const on = routeStops.has(s.id); if (!on && !showAll) continue; const x = sx(s.bx), y = sz(s.bz); if (x < -20 || x > W + 20 || y < -20 || y > H + 20) continue; const i = on ? R!.def.stops.indexOf(s.id) : -1, nx = i >= 0 && i === R!.next;
      dot(g, x, y, nx ? 9 : on ? 5.5 : 3.6, nx ? '#ffab2e' : on ? (i < R!.next ? R!.def.colour : '#fff') : '#fff', nx ? '#171c1f' : on ? R!.def.colour : '#4c6a7d', on ? 2.6 : 1.8);
      if (nx || (on && zoom > 0.2) || zoom > 1.1) { const tw = wide(stopName(s.name)) / 2, side = x + tw * 2 + 20 > W ? -1 : 1, tx = x + side * (tw + 13); if (free(tx, y, tw + 3, 8)) later.push(() => { font(`${nx ? 800 : 600} ${12.5 * F}px Overpass, sans-serif`); say(stopName(s.name), tx, y + 1, '#171c1f'); }); } }
    font(`700 ${12 * F}px Overpass, sans-serif`); for (const bl of blips) { const x = sx(bl.x), y = sz(bl.z); if (bl.kind === 'cat') ring(g, x, y, 12, BLIP.cat); else if (bl.kind === 'food') cup(g, x, y - 17, 9); else dot(g, x, y, 6, BLIP[bl.kind] ?? '#1b78a8', '#fff', 2); if (bl.label) { const tw = wide(bl.label) / 2; if (free(x + tw + 12, y, tw + 3, 8)) say(bl.label, x + tw + 12, y + 1, BLIP[bl.kind] ?? '#1b78a8'); } }
    if (zoom < 0.75) for (const a of dir.areas) { font(`800 ${(zoom < 0.2 ? 13 : 16) * F}px Overpass, sans-serif`); const t = a.name.toUpperCase(), tw = wide(t) / 2 + 6, x = sx(a.x), y = sz(a.z); if (free(x, y, tw, 11)) say(t, x, y, 'rgba(108,58,40,.85)', 'rgba(250,247,238,.75)'); }
    if (zoom > 0.3) { font(`600 ${12 * F}px Overpass, sans-serif`); const said: [string, number, number][] = []; for (const p of w.places) { if (said.some((q) => q[0] === p.name && Math.hypot(q[1] - p.x, q[2] - p.z) < 500)) continue; const x = sx(p.x), y = sz(p.z), tw = wide(p.name) / 2; if (x < 0 || x > W || y < 0 || y > H || !free(x, y, tw + 4, 8)) continue; said.push([p.name, p.x, p.z]); say(p.name, x, y, /mrt/i.test(p.kind) ? '#5b2d82' : '#8a4b1d'); } }
    const lastAt = new Map<string, [number, number][]>();
    for (const l of dir.labels) { if ((l.cls >= 5 && zoom < 0.55) || (l.cls === 4 && zoom < 0.3) || (l.cls === 3 && zoom < 0.16)) continue; const x = sx(l.x), y = sz(l.z); if (x < 0 || x > W || y < 0 || y > H) continue; const seen = lastAt.get(l.name); if (seen?.some((p) => Math.hypot(p[0] - x, p[1] - y) < 300)) continue;
      font(`600 ${(l.cls < 4 ? 12.5 : 11.8) * F}px Overpass, sans-serif`); const tw = wide(l.name) / 2; if (tw * 2 > l.len * zoom * 2.6) continue; const c = Math.abs(Math.cos(l.a)), n = Math.abs(Math.sin(l.a)); if (!free(x, y, tw * c + 6 * n + 2, tw * n + 6 * c + 2)) continue;
      g.save(); g.translate(x, y); g.rotate(l.a); say(l.name, 0, onRoute.has(l) ? -12 : 1, '#33302a', 'rgba(255,253,244,.92)'); g.restore(); if (seen) seen.push([x, y]); else lastAt.set(l.name, [[x, y]]); }
    later.forEach((f) => f());
    if (st) { g.save(); g.translate(sx(st.x), sz(st.z)); g.rotate(Math.PI - st.heading); drawMe(g, 13); g.restore(); }
    const km = [100, 200, 500, 1000, 2000].find((m) => m * zoom > 70) ?? 2000, bx = W - 28 - km * zoom, by = H - 34; g.fillStyle = 'rgba(250,247,238,.85)'; g.fillRect(bx - 8, by - 20, km * zoom + 16, 28); g.fillStyle = '#171c1f'; g.fillRect(bx, by, km * zoom, 3); g.fillRect(bx, by - 5, 2, 8); g.fillRect(bx + km * zoom - 2, by - 5, 2, 8); font(`700 ${12 * F}px Overpass, sans-serif`); g.fillText(km < 1000 ? km + ' m' : km / 1000 + ' km', bx + (km * zoom) / 2, by - 9);
  }
  const me = {
    el, get open() { return !el.hidden; },
    show(s: HudState, bl: readonly Blip[]) {
      if (!el.hidden) return; st = s; blips = bl; dir.prepareLabels(); markRoute(s.route?.def ?? null); el.hidden = false; cx = s.x; cz = s.z; size(); zoom = clamp(W < 600 ? 0.42 : 0.6, minZoom(), 2.4);
      where.textContent = [s.road, s.district].filter(Boolean).join(', ');
      foot.innerHTML = (s.route ? `<span><i style="background:${esc(s.route.def.colour)}"></i>Service ${esc(s.route.def.service)}</span>` : '') + [...new Set(bl.map((b) => b.kind))].map((k) => `<span><i style="background:${BLIP[k] ?? '#1b78a8'}"></i>${({ cat: 'A cat, somewhere', collect: 'Something to find', mission: 'Job', objective: 'Go here', food: 'Kopi and food', mrt: 'MRT', landmark: 'Landmark', bus: 'Your bus', rival: 'The others', police: 'Traffic police', person: 'Somebody needs help' } as Record<string, string>)[k] ?? esc(k)}</span>`).join('');
      input.capture((k) => { const d = 70 / zoom; if (k === 'back' || k === 'map' || k === 'pause') me.hide(); else if (k === 'left') { cx -= d; ask(); } else if (k === 'right') { cx += d; ask(); } else if (k === 'up') { cz -= d; ask(); } else if (k === 'down') { cz += d; ask(); } else if (k === 'ok') zoomBy(1.5); else if (k === 'use') zoomBy(1 / 1.5); });
      cv.focus({ preventScroll: true }); events.emit('ui:open', { panel: 'map' });
    },
    hide() { if (el.hidden) return; el.hidden = true; ptr.clear(); input.capture(null); events.emit('ui:close', { panel: 'map' }); },
  };
  addEventListener('resize', () => { if (!el.hidden) size(); });
  addEventListener('keydown', (e) => { if (el.hidden) return; if (e.key === '+' || e.key === '=') zoomBy(1.35); else if (e.key === '-' || e.key === '_') zoomBy(1 / 1.35); });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0016), e.clientX, e.clientY); }, { passive: false });
  cv.addEventListener('pointerdown', (e) => { ptr.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { const p = ptr.get(e.pointerId); if (!p) return; const o = [...ptr.entries()].find(([i]) => i !== e.pointerId)?.[1];
    if (o) { const d0 = Math.hypot(p[0] - o[0], p[1] - o[1]), d1 = Math.hypot(e.clientX - o[0], e.clientY - o[1]); cx -= (e.clientX - p[0]) / 2 / zoom; cz -= (e.clientY - p[1]) / 2 / zoom; if (d0 > 5) zoomBy(d1 / d0, (e.clientX + o[0]) / 2, (e.clientY + o[1]) / 2); } else { cx -= (e.clientX - p[0]) / zoom; cz -= (e.clientY - p[1]) / zoom; ask(); }
    p[0] = e.clientX; p[1] = e.clientY; });
  for (const t of ['pointerup', 'pointercancel'] as const) cv.addEventListener(t, (e) => ptr.delete(e.pointerId));
  el.querySelector('.x')!.addEventListener('click', () => me.hide()); el.querySelector('.in')!.addEventListener('click', () => zoomBy(1.5)); el.querySelector('.out')!.addEventListener('click', () => zoomBy(1 / 1.5)); el.querySelector('.me')!.addEventListener('click', () => { if (st) { cx = st.x; cz = st.z; ask(); } });
  return me;
}

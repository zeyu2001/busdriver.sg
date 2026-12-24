// The tokens on the road: picking up, the rising notes, paying out when a line ends, and coming back later.
import type { Game } from '../api';
import type { Burst } from './burst';
import type { Item, Shelf } from './shelf';
import { LINES } from './tokens';
const NOTE = [0, 2, 4, 7, 9, 12, 14, 16, 19].map((s) => 2 ** (s / 12)), WORTH = 0.2, BACK = 10 /* minutes */, PAUSE = 4 /* seconds that end a run */;
/** Album milestones: tokens in total. */
export const MILES = [1, 50, 100, 250, 500, 1000];
interface Token extends Item { line: number; at: number /* minute it was taken */ }
export interface Coins { total: number; lines: Token[][]; touch(i: Item): void; update(dt: number): void; look(): void }

export function createCoins(g: Game, shelf: Shelf, burst: Burst, mile: (n: number) => void): Coins {
  const saved = g.save.collected, minute = () => Math.floor(Date.now() / 60000), lines = LINES.map((p, line) => { const l: Token[] = []; for (let i = 0; i < p.length; i += 3) l.push({ id: `${line}.${i / 3}`, kind: 'token', x: p[i], y: p[i + 1], z: p[i + 2], h: 0, onGround: false, gone: false, ref: null, line, at: 0 }); return l; });
  const all = lines.flat(), run = { line: -1, n: 0, t: 0 }; let slow = 0;
  for (const s of saved.token_taken ?? []) { const [id, at] = s.split(':'), t = all.find((x) => x.id === id); if (t && minute() - +at < BACK) { t.gone = true; t.at = +at; } }
  shelf.add(all);
  function pay() {
    if (!run.n) return; const whole = run.n === lines[run.line].length, n = run.n; run.n = 0; g.money((n + (whole ? 1 : 0)) * WORTH, whole ? 'whole line' : n === 1 ? 'token' : `${n} tokens`); if (whole) g.audio?.play('star');
    saved.token_total = [String(me.total)]; saved.token_taken = all.filter((t) => t.gone).map((t) => `${t.id}:${t.at}`); g.persist();
  }
  const me: Coins = {
    total: +(saved.token_total?.[0] ?? 0), lines,
    touch(i) {
      const t = i as Token; if (t.line !== run.line || !run.n) { pay(); run.line = t.line; } run.n++; run.t = 0; t.at = minute(); shelf.hide(t); me.total++;
      const v = g.view === 'walk' ? 0 : g.bus.speed * 0.75, s = Math.sin(g.bus.heading), c = Math.cos(g.bus.heading); burst.pop('coin', t.x, t.y + 1, t.z, 6, 0xf6c13a, s * v, c * v, 4.6); g.audio?.play('collect', 0.8, NOTE[Math.min(run.n, NOTE.length) - 1]);
      if (MILES.includes(me.total)) mile(me.total); if (run.n === lines[t.line].length) pay();
    },
    update(dt) { if (run.n && (run.t += dt) > PAUSE) pay(); },
    look() { if (slow++ % 10) return; const now = minute(); for (const t of all) if (t.gone && now - t.at >= BACK && Math.hypot(t.x - g.px, t.z - g.pz) > 150) shelf.show(t); },
  };
  return me;
}

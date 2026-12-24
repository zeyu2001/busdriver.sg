// Auntie Mei's voice. One line at a time; a line whose moment has passed is never said ("open the door" after the door is open).
import { LINES, type Line, type Situation } from '../lines';
import type { Game } from '../api';

export interface Mei {
  /** n = which line of the situation, in the order they are written; without it any. `ok` is asked again when her turn comes. */
  say(sit: Situation, n?: number, ok?: () => boolean): void;
  /** Words without a recording: subtitle only. */
  write(text: string): void;
  update(dt: number): void; reset(): void;
  /** Game time when she last opened her mouth, whoever asked her to. */
  readonly last: number;
}
interface Item { text: string; line?: Line; until: number; ok?: () => boolean }
const PATIENCE = 14;

export function createMei(g: Game): Mei {
  const queue: Item[] = [], heard = new Map<string, number>(); let last = -99, free = 0;
  g.events.on('say', (e) => { if (e.who === 'boss') { last = g.time; heard.set(e.line, g.time); } });
  const recent = (t: string, s: number) => g.time - (heard.get(t) ?? -999) < s;
  function speak(i: Item) {
    last = g.time; heard.set(i.text, g.time); free = g.time + 0.6 + i.text.length * 0.055;
    // no sound at all (muted page, no WebAudio): she still gets her subtitle
    if (i.line && g.voices) g.voices.say(i.line, 'boss'); else g.events.emit('say', { who: 'boss', line: i.text, from: 'radio' });
  }
  return {
    say(sit, n, ok) {
      const all = LINES[sit]; if (all.some((l) => recent(l.text, 9) || queue.some((q) => q.text === l.text)) && n === undefined) return;
      const line = n === undefined ? all.slice().sort((a, b) => (heard.get(a.text) ?? -1) - (heard.get(b.text) ?? -1))[0] : all[n]; if (!line || recent(line.text, 9)) return;
      queue.push({ text: line.text, line, until: g.time + PATIENCE, ok });
    },
    write(text) { if (!recent(text, 60)) queue.push({ text, until: g.time + 6 }); },
    update() {
      if (!queue.length || g.time < free || g.voices?.busy('radio')) return;
      while (queue.length) { const i = queue.shift()!; if (i.until < g.time || (i.ok && !i.ok())) continue; speak(i); return; }
    },
    reset() { queue.length = 0; },
    get last() { return last; },
  };
}

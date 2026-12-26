// The one line on top of the screen while on foot: what to do at the counter, the errand, or the way back to the bus, in that order.
// Whatever stood there before (the shift's line) comes back afterwards.
import type { Game, Objective } from '../api';

type Who = 'counter' | 'errand' | 'bus';
export interface Line { set(who: Who, o: Objective | null): void; /** Every step. on = false: leave the line to the others. */ update(on: boolean): void; readonly shown: Objective | null }
export function createLine(g: Game): Line {
  const want: Record<Who, Objective | null> = { counter: null, errand: null, bus: null }; let shown: Objective | null = null, theirs: Objective | null = null, fights = 0;
  const tell = (o: Objective | null) => g.events.emit('objective', o ?? { text: '' });
  return {
    get shown() { return shown; }, set(who, o) { want[who] = o; },
    update(on) {
      const o = on ? want.counter ?? want.errand ?? want.bus : null, soft = fights > 1;
      if (!o) { if (shown) { if (g.objective === shown) g.objective = theirs?.text ? theirs : null; shown = null; fights = 0; tell(g.objective); } return; }
      if (!shown) theirs = g.objective;
      // at a stop with the doors open the shift sets its line again every step: then only the words are ours, or the two would flicker
      else if (g.objective !== (soft ? theirs : shown)) { theirs = g.objective; fights++; shown = null; }
      if (o === shown) return; shown = o; if (fights < 2) g.objective = o; tell(o);
    },
  };
}

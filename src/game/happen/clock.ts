// The time of day and the weather. One game minute passes every two seconds while somebody plays. Mornings are hot and blue, clouds build after lunch,
// and when a storm comes it comes fast, stays four to six minutes, and leaves the road steaming.
import { clamp, wrap } from '../../core/shared';
import type { Game } from '../api';

type What = 'clear' | 'cloudy' | 'drizzle' | 'storm';
type Phase = 'fair' | 'build' | 'pour' | 'ease' | 'after';
/** When a shift begins, where it is not simply "whatever time it is". */
/** When a shift of this service begins. */
export const START: Record<string, number> = { '106': 8 + 20 / 60, '67': 18 + 40 / 60, '133': 20.5, '170': 17 + 50 / 60, '147': 10.6, '36': 13.4, '16': 7.3, '100': 11.8 };
export const PACE = 1 / 120; // game hours per real second

export interface Clock { update(dt: number, first: boolean): void; readonly phase: Phase; readonly storming: boolean; /** Jump to a phase, for tests. */ go(p: Phase, seconds?: number): void }
export function createClock(g: Game): Clock {
  const P = new URLSearchParams(location.search), fixedHour = P.has('hour'), fixedSky = P.has('weather'), R = () => g.random();
  let phase: Phase = 'fair', left = 500 + R() * 400, big = true, kind: What = (P.get('weather') as What) || 'clear', told: What = kind, toldRain = 0, target = -1, held = false, hotT = 60, wetT = 0, stormT = 0, sky = 0;
  const set = (k: What) => { if (k !== kind) { kind = k; g.sky.setWeather(k); } };
  const between = (a: number, b: number) => a + R() * (b - a);
  /** Seconds of peace before the next rain; afternoons are the likeliest. */
  const peace = (h: number) => between(420, 1000) * (h > 12.5 && h < 17.5 ? 0.45 : h > 18 || h < 6 ? 1.4 : 1.15);
  function enter(p: Phase) { phase = p; if (p === 'fair') left = peace(g.env.hour); else if (p === 'build') left = big ? between(55, 85) : between(35, 60); else if (p === 'pour') { left = big ? between(240, 360) : between(80, 140); stormT = 0; } else if (p === 'ease') left = big ? between(40, 65) : 0; else left = between(50, 90); }

  g.events.on('shift:start', ({ route }) => {
    const h = START[route.id]; if (h !== undefined && !fixedHour) { if (held) { g.sky.setHour(h); target = -1; } else target = h; } // behind the black screen the clock may jump; in view it runs there quickly
    if (fixedSky) return; const first = !g.save.routes[route.id]?.plays && !Object.values(g.save.routes).some((r) => r.plays > 0), t = h ?? g.env.hour; if (held || first) { phase = 'fair'; set('clear'); if (held) { g.sky.setWeather('clear', true); g.env.wet = 0; } }
    if (first) { left = 1e9; return; } if (phase !== 'fair') return; const wet = t > 11.5 && t < 17.7 ? 0.7 : t < 9 ? 0.22 : 0.35; big = R() < 0.75; left = R() < wet ? between(60, 230) : between(700, 1100); // rain somewhere in this shift, or none
  });
  const self: Clock = {
    get phase() { return phase; }, get storming() { return phase === 'pour' && big; }, go(p, s) { big = true; enter(p); if (s !== undefined) left = s; },
    update(dt, first) {
      held = g.bus.hold; const e = g.env; if (target >= 0) { const d = wrap(((target - e.hour) / 12) * Math.PI) * (12 / Math.PI), st = Math.max(0.25, Math.abs(d)) * 1.2 * dt; if (Math.abs(d) <= st) { g.sky.setHour(target); target = -1; } else g.sky.setHour((e.hour + Math.sign(d) * st + 24) % 24); }
      else g.sky.setHour((e.hour + dt * PACE) % 24);
      if (!fixedSky) {
        if ((left -= dt) <= 0) enter(phase === 'fair' ? ((big = R() < (e.hour > 11 && e.hour < 18.5 ? 0.8 : 0.45)), 'build') : phase === 'build' ? 'pour' : phase === 'pour' ? (big ? 'ease' : 'after') : phase === 'ease' ? 'after' : 'fair');
        if ((sky -= dt) <= 0) { sky = 1; set(phase === 'pour' ? (big ? 'storm' : 'drizzle') : phase === 'ease' ? 'drizzle' : phase === 'build' || phase === 'after' ? 'cloudy' : !first && e.hour > 13.2 && e.hour < 18 && left < 1e8 ? 'cloudy' : 'clear'); }
      }
      // tell the others when it can be felt, not when it was decided
      const now: What = e.rain > 0.55 ? 'storm' : e.rain > 0.08 ? 'drizzle' : kind === 'clear' ? 'clear' : 'cloudy';
      if (now !== told && !(now === 'drizzle' && kind === 'storm' && e.rain > toldRain)) { const dry = told === 'clear' || told === 'cloudy'; told = now; g.events.emit('weather', { rain: e.rain, what: now }); if (dry && (now === 'storm' || now === 'drizzle')) wetT = 1.2; } toldRain = e.rain;
      if (wetT > 0 && (wetT -= dt) <= 0) g.say('rain_start'); if (e.rain > 0.7) { const was = stormT; stormT += dt; if (was < 26 && stormT >= 26) g.say('storm'); }
      if ((hotT -= dt) <= 0) { hotT = between(170, 320); if (kind === 'clear' && e.hour > 10.3 && e.hour < 15.6 && g.pax.aboard > 1 && g.view !== 'walk') g.say('hot_day'); }
    },
  };
  return self;
}
export const peak = (h: number) => clamp(Math.min(h - 7.9, 10.1 - h) * 20, 0, 1) > 0 || clamp(Math.min(h - 16.9, 20.1 - h) * 20, 0, 1) > 0;

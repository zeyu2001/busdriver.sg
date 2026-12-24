// Small DOM helpers for the HUD and menus. Every "cell" remembers what it last wrote, so a frame with no change touches nothing.
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = '', parent?: Element): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; parent?.appendChild(e); return e;
}
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const text = (el: Element) => { let v: string | null = null; return (s: string) => { if (s !== v) { v = s; el.textContent = s; } }; };
/** data-<name> on an element, for CSS states. */
export const flag = (el: HTMLElement, name: string) => { let v: string | null = null; return (s: string | number | boolean) => { const n = s === true ? '1' : s === false ? '' : String(s); if (n !== v) { v = n; if (n) el.dataset[name] = n; else delete el.dataset[name]; } }; };
export const css = (el: HTMLElement | SVGElement, prop: string) => { let v = ''; return (s: string) => { if (s !== v) { v = s; el.style.setProperty(prop, s); } }; };
/** Restart a one-shot CSS animation class. */
export function replay(el: HTMLElement, cls: string) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const money = (n: number) => (n < 0 ? '-$' : '$') + (Math.abs(n) % 1 > 0.004 ? Math.abs(n).toFixed(2) : Math.abs(Math.round(n)).toLocaleString('en-SG'));
export const metres = (m: number) => m < 9.95 ? Math.max(0, m).toFixed(1) + ' m' : m < 995 ? Math.round(m / (m < 100 ? 1 : 10)) * (m < 100 ? 1 : 10) + ' m' : (m / 1000).toFixed(1) + ' km';
export const clock = (hour: number) => { const t = Math.floor(((hour % 24) + 24) % 24 * 60 + 1e-6), hh = Math.floor(t / 60); return `${hh % 12 || 12}:${String(t % 60).padStart(2, '0')} ${hh < 12 ? 'am' : 'pm'}`; };
export const mmss = (s: number) => { s = Math.round(Math.abs(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
/** Stop names the way the pole plates shorten them: Opp Somerset Stn. Room is short everywhere they appear. */
export const stopName = (s: string) => s.replace(/^((?:Opp|Aft|Bef) )?([^/]{6,})\/.*$/, '$1$2').replace(/ Exit \w+$/, '').replace(/\bKandang Kerbau Women & Children Hospital\b/, 'KK Hosp').replace(/\bSingapore General Hospital\b/, 'SGH').replace(/\bStation\b/, 'Stn').replace(/\bHospital\b/, 'Hosp').replace(/\bBlock\b/, 'Blk').replace(/\bSecondary School\b/, 'Sec Sch').replace(/\bInterchange\b/, 'Int').replace(/\bTerminal\b/, 'Ter').replace(/\bCentre\b/, 'Ctr');

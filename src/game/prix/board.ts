// What the screen shows during the night race: place, lap, time, the lamps, and the list at the end.
import './board.css';
import { esc, flag, h, replay, text } from '../../ui/dom';

export interface Row { name: string; colour: string; time: string; pay: string; me: boolean }
export const lapTime = (t: number) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
export interface Board { show(on: boolean): void; place(n: number, of: number): void; lap(s: string): void; clock(s: string): void; gap(label: string, s: string): void; /** -1 = put the lamps away. */ lamps(n: number): void; big(a: string, b?: string, seconds?: number): void; wind(k: 0 | 1 | 2): void; card(o: { title: string; note: string; rows: Row[]; again(): void; leave(): void } | null): void; readonly open: boolean }
export function createBoard(): Board {
  const el = h('div', 'ns ns-prix', `<div class="wind"></div><div class="bar" role="status"><div class="pos"><b></b><small></small></div><div class="lap"><small>Lap</small><b></b></div><div class="clk"><small>Time</small><b></b></div><div class="gap"><small></small><b></b></div></div><div class="lamps" hidden>${'<i></i>'.repeat(5)}</div><div class="big"></div><div class="card" role="dialog" aria-modal="true" hidden></div>`, document.getElementById('ui') ?? document.body);
  const $ = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!, off = flag(el, 'off'), first = flag(el, 'first'), wind = flag(el, 'wind'), pos = text($('.pos b')), of = text($('.pos small')), lap = text($('.lap b')), clk = text($('.clk b')), gl = text($('.gap small')), gb = text($('.gap b')), lamps = $('.lamps'), dots = [...lamps.children], big = $('.big'), card = $('.card'), bar = $('.bar'); let act: { again(): void; leave(): void } | null = null; off(true);
  addEventListener('keydown', (e) => { if (!act || e.repeat) return; const a = act; if (e.code === 'Enter' || e.code === 'Digit1' || e.code === 'KeyE') { e.preventDefault(); e.stopPropagation(); a.again(); } else if (e.code === 'Escape' || e.code === 'Digit2') { e.preventDefault(); e.stopPropagation(); a.leave(); } }, true);
  return {
    get open() { return !!act; },
    show(on) { off(!on); if (!on) { big.classList.remove('go'); lamps.hidden = true; } }, place(n, k) { pos(String(n)); of(`/${k}`); first(n === 1); }, lap(s) { lap(s); }, clock(s) { clk(s); }, gap(a, b) { gl(a); gb(b); },
    lamps(n) { lamps.hidden = n < 0; dots.forEach((d, i) => d.classList.toggle('on', i < n)); }, big(a, b = '', t = 1.6) { big.innerHTML = esc(a) + (b ? `<small>${esc(b)}</small>` : ''); big.style.setProperty('--t', `${t}s`); replay(big, 'go'); }, wind(k) { wind(k ? String(k) : ''); },
    card(o) {
      act = o; card.hidden = !o; bar.hidden = !!o; bar.style.display = o ? 'none' : ''; if (!o) return; big.classList.remove('go');
      card.innerHTML = `<div class="sheet"><h2>${esc(o.title)}</h2><p>${esc(o.note)}</p><ol>${o.rows.map((r, i) => `<li class="${r.me ? 'me' : ''}" style="--c:${r.colour}"><b>${i + 1}</b><i></i><span>${esc(r.name)}</span><span>${esc(r.time)}</span><span>${esc(r.pay)}</span></li>`).join('')}</ol><div class="acts"><button data-a="again">Race again</button><button data-a="leave">Back to work</button></div></div>`;
      card.querySelectorAll<HTMLButtonElement>('button').forEach((b) => b.addEventListener('click', () => { const a = act; if (a) (b.dataset.a === 'again' ? a.again : a.leave)(); }));
    },
  };
}

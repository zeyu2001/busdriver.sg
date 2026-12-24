// ?d=voices : every recorded line with a play button, to check the accents by ear.
// "Odd" marks a clip; "Copy marked" gives a list to send back.
import { createVoices } from '../../audio/voices';
import { LINES, type Line, type Situation } from '../../game/lines';
import type { SpeakerKind } from '../../core/types';
import type { Stage } from '../gallery';

const CSS = `
#vx{position:fixed;inset:0;overflow:auto;background:#f4efe4;color:#1f2a2c;font:15px/1.4 system-ui,sans-serif;touch-action:pan-y}
#vx header{position:sticky;top:0;z-index:2;background:#14505a;color:#fff;padding:10px 16px;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}
#vx h1{font-size:18px;margin:0 8px 0 0}#vx h2{font-size:15px;margin:22px 0 6px;display:flex;gap:10px;align-items:center}
#vx main{padding:0 16px 80px;max-width:980px;margin:auto}
#vx button{font:inherit;border:1px solid #14505a55;background:#fff;color:#14505a;border-radius:6px;padding:5px 11px;min-height:34px;cursor:pointer}
#vx button.on{background:#e8792b;color:#fff;border-color:#e8792b}#vx button.none{opacity:.4}
#vx .r{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:5px 0;border-top:1px solid #0001}
#vx .r span{flex:1 1 260px}#vx .r small{color:#667}#vx input,#vx select{font:inherit;padding:5px 8px;border-radius:6px;border:0;min-height:34px;box-sizing:border-box}
@media(max-width:600px){#vx .r small{display:none}#vx .r span{flex-basis:150px}}#vx .m{border-style:dashed}#vx .m.on{background:#b3261e;border-color:#b3261e}#vx #sub{flex:1 1 200px;min-height:21px}`;

export async function demo(s: Stage) {
  const ctx = new AudioContext(), v = createVoices(s.events, ctx, ctx.destination);
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const root = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'vx' }));
  root.innerHTML = `<header><h1>Voices</h1><input id="q" placeholder="Find words or a speaker" size="22"><select id="where"><option value="">In the bus</option><option value="6,0,3">Street, left, 7 m</option><option value="-14,0,14">Street, right, 20 m</option></select><button id="stop">Stop</button><button id="copy">Copy marked (0)</button><div id="sub" aria-live="polite">Loading…</div></header><main></main>`;
  const $ = <T extends HTMLElement>(q: string) => root.querySelector(q) as T, main = $('main'), sub = $('#sub');
  for (const e of ['pointerdown', 'pointermove', 'wheel']) root.addEventListener(e, (ev) => ev.stopPropagation());
  const index = (await (await fetch(import.meta.env.BASE_URL + 'voice/index.json')).json()) as { clips: Record<string, unknown[]> };
  await v.load();
  v.setListener(0, 0, 0, 0);
  sub.textContent = `${Object.keys(index.clips).length} clips ready. The browser starts sound at your first click.`;
  s.events.on('say', (e) => { sub.textContent = `${e.who}: ${e.line}${e.clip ? '' : '  (no clip)'}`; });

  let run = 0;
  const marked = new Set<string>();
  const idle = async () => { do await new Promise((r) => setTimeout(r, 90)); while ((['bus', 'radio', 'announce'] as const).some((c) => v.busy(c))); };
  type Item = { b: HTMLButtonElement; go: () => void };
  const play = async (items: Item[]) => {
    const me = ++run; await ctx.resume();
    for (const it of items) { if (me !== run) return; it.b.classList.add('on'); it.go(); await idle(); await new Promise((r) => setTimeout(r, 350)); it.b.classList.remove('on'); }
  };
  const section = (title: string, rows: { text: string; id: string; btn: { label: string; key: string; go: () => void }[] }[]) => {
    const all: Item[] = [], box = main.appendChild(document.createElement('section'));
    const h = box.appendChild(document.createElement('h2')); h.textContent = title.replace(/_/g, ' ');
    const pa = h.appendChild(Object.assign(document.createElement('button'), { textContent: 'Play all' })); pa.onclick = () => play(all);
    for (const r of rows) {
      const d = box.appendChild(Object.assign(document.createElement('div'), { className: 'r' })); d.dataset.t = `${title} ${r.text} ${r.btn.map((b) => b.label).join(' ')}`.toLowerCase();
      for (const x of r.btn) {
        const b = d.appendChild(Object.assign(document.createElement('button'), { textContent: x.label, className: index.clips[x.key] ? '' : 'none' })), it = { b, go: x.go };
        b.onclick = () => play([it]); all.push(it);
      }
      d.appendChild(Object.assign(document.createElement('span'), { textContent: r.text })); d.appendChild(Object.assign(document.createElement('small'), { textContent: r.id }));
      const m = d.appendChild(Object.assign(document.createElement('button'), { textContent: 'Odd', className: 'm' }));
      m.onclick = () => { m.classList.toggle('on'); const k = `${r.id}: ${r.text}`; if (!marked.delete(k)) marked.add(k); $('#copy').textContent = `Copy marked (${marked.size})`; };
    }
  };
  const pos = () => { const w = $<HTMLSelectElement>('#where').value; if (!w) return undefined; const [x, y, z] = w.split(',').map(Number); return { x, y, z }; };
  const say = (l: Line, who: SpeakerKind) => v.say(l, who, ['boss', 'dj', 'announcer'].includes(who) ? undefined : pos());
  for (const [sit, lines] of Object.entries(LINES) as [Situation, Line[]][])
    section(sit, lines.map((l) => ({ text: l.text, id: l.id, btn: l.who.map((w) => ({ label: w, key: `${l.id}@${w}`, go: () => say(l, w) })) })));
  section('stop names', Object.keys(index.clips).filter((k) => k.startsWith('stop:')).map((k) => { const n = k.slice(5); return { text: `Next stop, ${n}.`, id: k, btn: [{ label: 'announcer', key: k, go: () => v.announce(n) }] }; }));

  $('#stop').onclick = () => { run++; };
  $('#copy').onclick = () => { const t = [...marked].join('\n'); navigator.clipboard.writeText(t).then(() => { sub.textContent = 'Copied.'; }, () => { sub.textContent = t; }); };
  $<HTMLInputElement>('#q').oninput = (e) => {
    const t = (e.target as HTMLInputElement).value.toLowerCase();
    main.querySelectorAll<HTMLElement>('.r').forEach((r) => { r.style.display = r.dataset.t!.includes(t) ? '' : 'none'; });
    main.querySelectorAll<HTMLElement>('section').forEach((x) => { x.style.display = [...x.querySelectorAll<HTMLElement>('.r')].some((r) => !r.style.display) ? '' : 'none'; });
  };
  Object.assign(window, { voices: v, voiceCtx: ctx, voiceLines: LINES });
}

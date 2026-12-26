// All drawn pictures of the interface, as inline SVG strings.
import type { BusKind } from '../core/types';

const line = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
/** Line icons, 24 px grid, for buttons and prompts. */
export const ICON = {
  door: line('<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M12 3v18M9 11v3M15 11v3"/>'),
  horn: line('<path d="M3 10v4h3l7 4V6L6 10z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>'),
  /** Another view: an eye between two arrows that go round. */ camera: line('<path d="M4.5 12s2.8-4 7.5-4 7.5 4 7.5 4-2.8 4-7.5 4-7.5-4-7.5-4z"/><circle cx="12" cy="12" r="1.7"/><path d="M5 6.2A9.5 9.5 0 0 1 18.6 5.6M18.9 2.4v3.4h-3.4M19 17.8A9.5 9.5 0 0 1 5.4 18.4M5.1 21.6v-3.4h3.4"/>'),
  use: line('<circle cx="9" cy="4.5" r="1.8"/><path d="M9 8.5l-3.5 2.5v3M9 8.5l1 5-3.5 7M10 13.5l4 2.5 1 4.5M9.5 9.5l3 3h3M19 3v5M16.8 6L19 8.2 21.2 6"/>'),
  indL: line('<path d="M11 5l-7 7 7 7v-4h9V9h-9z" fill="currentColor"/>'),
  indR: line('<path d="M13 5l7 7-7 7v-4H4V9h9z" fill="currentColor"/>'),
  lights: line('<path d="M13 5c4.5 0 7 3 7 7s-2.5 7-7 7c-1.5-4-1.5-10 0-14z"/><path d="M9 7L4 8.5M9 12H3M9 17l-5-1.5"/>'),
  radio: line('<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M6 8l11-5"/><circle cx="8.5" cy="14" r="2.5"/><path d="M14.5 12h3.5M14.5 16h3.5"/>'),
  map: line('<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5zM9 4v13.5M15 6.5V20"/>'),
  pause: line('<path d="M8.5 5v14M15.5 5v14" stroke-width="3.5"/>'),
  kneel: line('<path d="M3 9h18v7H3zM3 12.5h18M12 2v4M10 4.5l2 2 2-2"/><circle cx="7.5" cy="18" r="2"/><circle cx="16.5" cy="18" r="2"/>'),
  photo: line('<path d="M3 8.5A1.5 1.5 0 0 1 4.5 7H7l1.5-2.5h7L17 7h2.5A1.5 1.5 0 0 1 21 8.5v9A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z"/><circle cx="12" cy="13" r="3.5"/>'),
  jump: line('<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 20h14"/>'),
  more: line('<path d="M5.5 12h.01M12 12h.01M18.5 12h.01" stroke-width="3.5"/>'),
  run: line('<circle cx="14.5" cy="4.5" r="1.8"/><path d="M8 9.5l4-2 3 2 1.5 2.5H20M12 7.5l-1.5 5.5 3.5 2.5-1 5M10.5 13L8 16.5H4"/>'),
  stick: line('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5" fill="currentColor"/>'),
  wheel: line('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M3.5 11h6M14.5 11h6M12 14.5V21"/>'),
  back: line('<path d="M14.5 5l-7 7 7 7"/>'),
  close: line('<path d="M6 6l12 12M18 6L6 18"/>'),
  plus: line('<path d="M12 5v14M5 12h14"/>'), minus: line('<path d="M5 12h14"/>'),
  locate: line('<circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'),
  lock: line('<rect x="5" y="10.5" width="14" height="10" rx="1.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>'),
  check: line('<path d="M5 12.5l4.5 4.5L19 7" stroke-width="2.6"/>'),
  person: line('<circle cx="12" cy="7" r="3.5"/><path d="M5 20c0-4.5 3-7 7-7s7 2.5 7 7"/>'),
  note: line('<path d="M9 18V5l10-2v13"/><circle cx="6.5" cy="18" r="2.5" fill="currentColor"/><circle cx="16.5" cy="16" r="2.5" fill="currentColor"/>'),
  look: line('<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11l5 1.2c1.3.3 2 1.3 1.8 2.6L18 21H10.5L6 15.5a1.5 1.5 0 0 1 2.3-1.9L9 14.5zM3 6h3M15 6h3"/>'),
  tap: line('<path d="M9.5 12V6.5a1.5 1.5 0 0 1 3 0V11l5 1.2c1.3.3 2 1.3 1.8 2.6L18.3 21H11l-4.5-5.5a1.5 1.5 0 0 1 2.3-1.9l.7.9z"/><path d="M6 8a5 5 0 1 1 10 0"/>'),
  flag: line('<path d="M5.5 21V3.5M5.5 4h13v9h-13"/><path d="M5.5 4h4.3v3H5.5zM14.2 4h4.3v3h-4.3zM9.8 7h4.4v3H9.8zM5.5 10h4.3v3H5.5zM14.2 10h4.3v3h-4.3z" fill="currentColor" stroke="none"/>'),
  pin: line('<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  bus: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M6 2.5h12A2.5 2.5 0 0 1 20.5 5v12.5a1.5 1.5 0 0 1-1.5 1.5v1.7a.8.8 0 0 1-.8.8h-1.9a.8.8 0 0 1-.8-.8V19h-7v1.7a.8.8 0 0 1-.8.8H5.8a.8.8 0 0 1-.8-.8V19a1.5 1.5 0 0 1-1.5-1.5V5A2.5 2.5 0 0 1 6 2.5zM8 4.2v1.6h8V4.2zM5.5 7.5v5.3h13V7.5zM7 14.8a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm10 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"/><path d="M1.5 8h1v4h-1zM21.5 8h1v4h-1z"/></svg>',
};
export type IconName = keyof typeof ICON;

export const STAR = 'M12 1.8l3.15 6.5 7.1.98-5.17 4.98 1.26 7.08L12 17.95l-6.34 3.39 1.26-7.08L1.75 9.28l7.1-.98z';
export const stars = (n: number, of = 3) => `<span class="ns-stars" role="img" aria-label="${n} of ${of} stars">${Array.from({ length: of }, (_, i) => `<svg viewBox="0 0 24 24"${i < n ? ' data-on="1"' : ''}><path d="${STAR}"/></svg>`).join('')}</span>`;

/** Complaint faces: 0 calm .. 4 furious. */
export const face = (i: number) => {
  const mouth = ['M8 14.8q4 2.6 8 0', 'M8.5 15.5h7', 'M8.3 16.3q3.7-2.2 7.4 0', 'M8 17q4-3.6 8 0', ''][i];
  const brow = ['', '', 'M6.8 8l3 .6M17.2 8l-3 .6', 'M6.5 7l3.4 1.6M17.5 7l-3.4 1.6', 'M6 6.4l4 2.4M18 6.4l-4 2.4'][i];
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="f" cx="12" cy="12" r="10.2"/><circle class="f2" cx="12" cy="12" r="10.2"/><g fill="none" stroke="var(--fi)" stroke-width="1.7" stroke-linecap="round"><path d="${mouth}"/><path d="${brow}"/></g><circle cx="8.7" cy="10.6" r="1.25" fill="var(--fi)"/><circle cx="15.3" cy="10.6" r="1.25" fill="var(--fi)"/>${i === 4 ? '<path d="M7.5 17.8q4.5-5.6 9 0z" fill="var(--fi)"/><path d="M9.8 16.6h4.4" stroke="#fff" stroke-width="1.1"/>' : ''}</svg>`;
};

/** Kopi in the glass mug, condensed milk at the bottom. --lv (0..1) is how much is left. */
export const KOPI = `<svg viewBox="0 0 64 56" aria-hidden="true">
<defs><clipPath id="nsMug"><path d="M13 8h30l-2.2 32.5a4 4 0 0 1-4 3.7H19.2a4 4 0 0 1-4-3.7z"/></clipPath></defs>
<ellipse cx="29" cy="48.5" rx="25" ry="4.8" fill="#f7f3ea"/><ellipse cx="29" cy="47.6" rx="17" ry="2.8" fill="#d9d2c2"/><ellipse class="puddle" cx="29" cy="47.6" rx="15" ry="2.3" fill="#6b3a17"/>
<path d="M42 15h5.5a6 6 0 0 1 6 6.5l-.4 5a7 7 0 0 1-7 6.5H41" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="3.4"/>
<path d="M13 8h30l-2.2 32.5a4 4 0 0 1-4 3.7H19.2a4 4 0 0 1-4-3.7z" fill="#fff" fill-opacity=".22"/>
<g clip-path="url(#nsMug)"><g class="kopi"><rect x="4" y="11" width="48" height="60" fill="#7a431b"/><rect x="4" y="11" width="48" height="2.6" fill="#c08a54"/></g><rect class="milk" x="4" y="39" width="48" height="8" fill="#ead3a8"/></g>
<path d="M13 8h30l-2.2 32.5a4 4 0 0 1-4 3.7H19.2a4 4 0 0 1-4-3.7z" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="1.6"/><path d="M18.5 13l1.3 24" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/>
<g class="drops" fill="#7a431b"><circle cx="10" cy="9" r="2.2"/><circle cx="46" cy="7" r="2.6"/><circle cx="51" cy="13" r="1.6"/></g></svg>`;

/** Auntie Mei, the dispatcher: permed hair, big glasses, headset. */
export const MEI = `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="#2f7f74"/><path d="M0 46h64v18H0z" fill="#28695f"/>
<g fill="#2b2230"><circle cx="17" cy="27" r="9"/><circle cx="19" cy="17" r="9"/><circle cx="29" cy="11.5" r="9"/><circle cx="40" cy="13" r="9"/><circle cx="47" cy="21" r="9"/><circle cx="47.5" cy="31" r="8.5"/><circle cx="16.5" cy="36" r="7.5"/><circle cx="48" cy="38" r="6.5"/></g>
<path d="M9 64c1-11 9-15.5 23-15.5S54 53 55 64z" fill="#d8475d"/><g fill="#f6cf6a"><circle cx="18" cy="58" r="2"/><circle cx="46" cy="57" r="2"/><circle cx="25" cy="62" r="1.6"/><circle cx="39" cy="61.5" r="1.6"/></g>
<path d="M26 44h12v6.5a6 6 0 0 1-12 0z" fill="#d79c74"/><path d="M19.5 27c0-9 5.5-12.5 12.5-12.5S44.5 18 44.5 27c0 12-5.5 20-12.5 20s-12.5-8-12.5-20z" fill="#ecb68d"/>
<path d="M19 24c3-7 9-9.5 14-9 5 .3 10 3 12 9-4-3-8-4.5-13-4.5S22.5 21 19 24z" fill="#2b2230"/>
<g fill="#fff" fill-opacity=".35" stroke="#7b2436" stroke-width="1.9"><rect x="20.5" y="25" width="10" height="8" rx="3.6"/><rect x="33.5" y="25" width="10" height="8" rx="3.6"/></g><path d="M30.5 28q1.5-1 3 0" stroke="#7b2436" stroke-width="1.7" fill="none"/>
<circle cx="25.5" cy="29.3" r="1.5" fill="#221b22"/><circle cx="38.5" cy="29.3" r="1.5" fill="#221b22"/><path d="M27 39.5q5 4.5 10 0-5 1-10 0z" fill="#a92a3a" stroke="#a92a3a" stroke-width="1.4" stroke-linejoin="round"/><path d="M31.5 32.5q-1.5 3 1 3" stroke="#c98a62" stroke-width="1.3" fill="none" stroke-linecap="round"/>
<path d="M14.5 28C14 12 23 5.5 32 5.5S50 12 49.5 28" fill="none" stroke="#e9edef" stroke-width="2.6"/><rect x="11.5" y="26" width="6.5" height="11" rx="3" fill="#e9edef"/><rect x="46" y="26" width="6.5" height="11" rx="3" fill="#e9edef"/><path d="M14.5 37c0 6 5 8 11 7.5" fill="none" stroke="#e9edef" stroke-width="1.8"/><circle cx="26" cy="44.3" r="2" fill="#22292c"/></svg>`;

/** Bus seen from the side, nose to the right. c = [body, second colour, trim]. */
export function busSide(kind: BusKind, c: string[]): string {
  const [body, two = body, trim = '#ffffff'] = c, top = kind === 'double' ? 6 : 30, glass = '#26343b';
  const win = (y: number, x0: number, x1: number, n: number, ht: number, r = 1.5) => { const w = (x1 - x0) / n; return Array.from({ length: n }, (_, i) => `<rect x="${(x0 + i * w).toFixed(1)}" y="${y}" width="${(w - 1.6).toFixed(1)}" height="${ht}" rx="${r}" fill="${glass}"/>`).join(''); };
  const wheel = (x: number) => `<path d="M${x - 9.5} 74a9.5 9.5 0 0 1 19 0z" fill="#15191b"/><circle cx="${x}" cy="74" r="7.6" fill="#1d2224"/><circle cx="${x}" cy="74" r="4" fill="${kind === 'retro' ? '#d9d3c4' : '#aab2b5'}"/><circle cx="${x}" cy="74" r="1.4" fill="#5b6366"/>`;
  const door = (x: number, w: number) => `<rect x="${x}" y="43" width="${w}" height="29" rx="1.2" fill="${glass}" stroke="${trim}" stroke-width="1.2"/><path d="M${x + w / 2} 43v29" stroke="${trim}" stroke-width="1"/>`;
  if (kind === 'retro') return `<svg viewBox="0 0 180 84" aria-hidden="true"><ellipse cx="90" cy="81" rx="78" ry="2.6" fill="#000" opacity=".25"/>
<path d="M14 40q0-9 9-9h134q9 0 10 9l1.5 20v12a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2z" fill="${body}"/><path d="M14 56h154.3l.2 9H14z" fill="${two}"/><path d="M14 55.3h154.3M14 65.5h154.5" stroke="${trim}" stroke-width="1.4"/><path d="M20 31.5q2-3 6-3h128q5 0 6 3z" fill="${trim}"/>
${win(37, 20, 98, 5, 14)}${win(37, 114, 138, 1, 14)}<path d="M157 37h7q2 0 2.2 2l1 12H157z" fill="${glass}"/>${door(98, 14)}${door(140, 14)}<rect x="165" y="60" width="4" height="4" rx="1.5" fill="#ffe9b0"/><rect x="13" y="58" width="2.5" height="6" fill="#d3222a"/>${wheel(46)}${wheel(126)}</svg>`;
  return `<svg viewBox="0 0 180 84" aria-hidden="true"><ellipse cx="90" cy="81" rx="80" ry="2.6" fill="#000" opacity=".25"/>
<path d="M11 ${top + 5}q0-5 5-5h143q7 0 8.5 7l3 ${kind === 'double' ? 34 : 14}V72a2.5 2.5 0 0 1-2.5 2.5H13.5A2.5 2.5 0 0 1 11 72z" fill="${body}"/><path d="M11 58h40c14 0 16 16.5 34 16.5H13.5A2.5 2.5 0 0 1 11 72z" fill="${two}"/><path d="M11 58h40c14 0 16 16.5 34 16.5" fill="none" stroke="${trim}" stroke-width="1.6"/>
${kind === 'double' ? win(11, 16, 158, 7, 16) + `<path d="M159.5 11h.5q4.5 0 5.5 4l2 12h-8z" fill="${glass}"/>` : `<rect x="40" y="26.5" width="60" height="4" rx="2" fill="${body}" stroke="#000" stroke-opacity=".12"/>`}
${win(kind === 'double' ? 38 : 36, 16, 78, 3, kind === 'double' ? 14 : 17)}${win(kind === 'double' ? 38 : 36, 97, 137, 2, kind === 'double' ? 14 : 17)}${door(79, 16)}${door(139, 15)}<path d="M157 40h8.8q1.2 0 1.5 1.5l1.7 17H157z" fill="${glass}"/><rect x="${kind === 'double' ? 150 : 148}" y="${kind === 'double' ? 30.5 : 32}" width="15" height="4.6" rx=".8" fill="#17130c"/><path d="M${kind === 'double' ? 152 : 150} ${kind === 'double' ? 32.8 : 34.3}h11" stroke="#ffa81f" stroke-width="1.8" stroke-dasharray="1.4 .8"/>
<rect x="167" y="63" width="4" height="4.5" rx="1.5" fill="#fff3cf"/><rect x="10" y="60" width="2.5" height="7" fill="#d3222a"/>${wheel(44)}${wheel(121)}</svg>`;
}

const pic = (d: string) => `<svg viewBox="0 0 64 64" aria-hidden="true">${d}</svg>`;
/** Pictures for things to find or buy. Use the name in AlbumItem.icon or ShopItem.icon. */
export const PIC: Record<string, string> = {
  cat: pic('<path d="M16 58c-4-12 0-24 9-27l-1-1V14l8 6h6l8-6v15c0 5-2 8-5 10 6 5 7 12 6 19z" fill="var(--k,#e79a45)"/><path d="M27 58c0-8 3-13 8-13s8 5 8 13z" fill="#fbeed8"/><path d="M47 58c8 0 10-7 6-12-2-3 1-6 4-4" stroke="var(--k,#e79a45)" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M28 21h3M33 18v4M38 21h3M18 42l6 2M17 49l6 1" stroke="#000" stroke-opacity=".3" stroke-width="2.4" stroke-linecap="round"/><circle cx="30.5" cy="27" r="1.8" fill="#2a2320"/><circle cx="39.5" cy="27" r="1.8" fill="#2a2320"/><path d="M33.5 30.5h3l-1.5 1.8z" fill="#a34a3a"/>'),
  otter: pic('<path d="M6 48c4-8 10-6 16-8 6-12 14-22 24-22 8 0 12 5 12 11 0 7-6 10-10 11 2 8-1 16-6 18H20C12 58 9 54 6 48z" fill="#7a5a43"/><path d="M40 33c4 5 10 6 15 3-1 3-4 4-7 4 1 7-1 13-5 16-4-5-6-15-3-23z" fill="#c9a987"/><circle cx="41" cy="20" r="3.5" fill="#7a5a43"/><circle cx="49" cy="25.5" r="1.8" fill="#1d1713"/><ellipse cx="57" cy="28" rx="2.8" ry="2.1" fill="#1d1713"/><path d="M52 31q3 2 5 0" stroke="#4a3527" stroke-width="1.5" fill="none"/><path d="M4 60q8-4 14 0t14 0 14 0 14 0" stroke="#4e9ab0" stroke-width="3.4" fill="none" stroke-linecap="round"/>'),
  mynah: pic('<path d="M14 34c2-12 12-20 22-18 8 1 11 7 11 12 4 14-6 22-16 22-6 0-9-2-11-5L6 56z" fill="#3b3034"/><path d="M20 40c8 2 16-1 20-8 1 9-5 16-12 17z" fill="#5d4a45"/><path d="M46 23l12 3-11 5z" fill="#f1b51c"/><path d="M36 20c4-2 9 1 9 5-4 2-8 1-9-5z" fill="#f1b51c"/><circle cx="41" cy="23" r="2" fill="#17110f"/><path d="M28 50v9M34 49v10M24 59h7M31 59h7" stroke="#f1b51c" stroke-width="2.6" stroke-linecap="round"/><path d="M8 54l10-8" stroke="#fff" stroke-width="2.6"/>'),
  ticket: pic('<path d="M18 6h28v5l-3 2.5 3 2.5v32l-3 2.5 3 2.5v5H18v-5l3-2.5-3-2.5V16l3-2.5-3-2.5z" fill="var(--k,#f2c6c4)"/><path d="M24 14h16M24 19h16" stroke="#8c3b45" stroke-width="2"/><text x="32" y="36" font-family="Overpass,sans-serif" font-weight="800" font-size="15" text-anchor="middle" fill="#8c3b45">45</text><path d="M24 42h16M24 46h10" stroke="#8c3b45" stroke-width="1.5"/><circle cx="41" cy="26" r="2.6" fill="#1c2023"/>'),
  tissue: pic('<rect x="8" y="22" width="48" height="26" rx="3" fill="#5fb7d8"/><path d="M8 30h48v10H8z" fill="#fff"/><path d="M22 22c2 8 18 8 20 0" fill="#fff" stroke="#c8dde4" stroke-width="1.5"/><text x="32" y="39" font-family="Overpass,sans-serif" font-weight="900" font-size="10" text-anchor="middle" fill="#d3222a">CHOPE</text>'),
  kopi: pic('<ellipse cx="29" cy="54" rx="24" ry="5" fill="#f4efe2"/><path d="M10 20h38l-3 24a8 8 0 0 1-8 7H21a8 8 0 0 1-8-7z" fill="#fbf8f0"/><path d="M47 26h5a6 6 0 0 1 0 14h-6" fill="none" stroke="#fbf8f0" stroke-width="4"/><ellipse cx="29" cy="20" rx="19" ry="5" fill="#e4dccb"/><ellipse cx="29" cy="20.5" rx="16" ry="3.7" fill="#5e3315"/><path d="M12 31q4-4 8.5 0t8.5 0 8.5 0 8.5 0" stroke="#2f7d4f" stroke-width="2.6" fill="none"/><circle cx="20" cy="38" r="2.4" fill="#d3222a"/><circle cx="38" cy="38" r="2.4" fill="#d3222a"/><circle cx="29" cy="40" r="2.4" fill="#d3222a"/><path d="M23 12q-3-3 0-6M33 12q-3-3 0-6" stroke="#fff" stroke-opacity=".7" stroke-width="2.2" fill="none" stroke-linecap="round"/>'),
  kueh: pic('<path d="M10 30l24-9 20 8-24 10z" fill="#f6a5b8"/><path d="M10 30l20 9v18L10 48z" fill="#e4577a"/><path d="M54 29L30 39v18l24-10z" fill="#c93c63"/><path d="M10 34.5l20 9 24-10M10 39l20 9 24-10M10 43.5l20 9 24-10" stroke="#fff" stroke-width="2.3" fill="none"/>'),
  chapteh: pic('<path d="M30 38C16 26 14 12 18 5c8 4 14 18 15 33z" fill="#d3222a"/><path d="M34 38c14-12 16-26 12-33-8 4-14 18-15 33z" fill="#1c8f63"/><path d="M32 38c-6-14-4-28 0-35 4 7 6 21 0 35z" fill="#f2b705"/><path d="M22 14l10 23M42 14L32 37M32 8v28" stroke="#fff" stroke-opacity=".45" stroke-width="1.3"/><rect x="26" y="36" width="12" height="7" rx="1.5" fill="#e8e2d2"/><ellipse cx="32" cy="48" rx="13" ry="4.5" fill="#33393c"/><ellipse cx="32" cy="53" rx="13" ry="4.5" fill="#22282a"/><ellipse cx="32" cy="45.5" rx="11" ry="3" fill="#50595d"/>'),
  stones: pic('<g stroke="#0002" stroke-width="1"><path d="M8 38l13-9 8 13-15 8z" fill="#d3222a"/><path d="M27 24l12-9 10 11-13 9z" fill="#1c7fb0"/><path d="M34 42l14-6 8 12-15 7z" fill="#f2b705"/><path d="M20 53l11-6 7 8-11 6z" fill="#1c8f63"/><path d="M10 18l11-8 8 10-11 7z" fill="#8a4fa3"/></g><g fill="#fff" fill-opacity=".7"><circle cx="19" cy="38" r="1.7"/><circle cx="37" cy="25" r="1.7"/><circle cx="45" cy="45" r="1.7"/><circle cx="29" cy="54" r="1.5"/><circle cx="19" cy="18" r="1.7"/></g>'),
  durian: pic('<path d="M30 12c-2-5 1-8 4-9l3 2c-2 2-2 4-1 7z" fill="#7b5b2e"/><path d="M32 11l5 3 6-1 2 6 6 3-1 6 4 5-4 5 1 6-6 3-2 6-6-1-5 4-5-4-6 1-2-6-6-3 1-6-4-5 4-5-1-6 6-3 2-6 6 1z" fill="#8a9a35"/><path d="M27 20c-7 6-8 20-2 29 6 2 11 1 15-1 3-10 1-22-5-28z" fill="#efe3b4"/><path d="M31 24c-4 1-6 7-4 11s8 3 9-2-1-10-5-9zM30 38c-3 1-4 5-2 8s8 2 8-2-3-7-6-6z" fill="#f4c33d"/>'),
  orchid: pic('<path d="M32 60c0-10 2-18 0-26" stroke="#3f8a4c" stroke-width="3" fill="none"/><g fill="#b254a8"><ellipse cx="32" cy="15" rx="7" ry="11"/><ellipse cx="17" cy="27" rx="11" ry="8" transform="rotate(-15 17 27)"/><ellipse cx="47" cy="27" rx="11" ry="8" transform="rotate(15 47 27)"/><ellipse cx="22" cy="41" rx="6" ry="10" transform="rotate(32 22 41)"/><ellipse cx="42" cy="41" rx="6" ry="10" transform="rotate(-32 42 41)"/></g><path d="M32 26c7 0 9 6 6 11s-9 5-12 0-1-11 6-11z" fill="#7a2473"/><circle cx="32" cy="29" r="3.5" fill="#f7d35b"/>'),
  icecream: pic('<path d="M10 22h40l4 8H6z" fill="#d3222a"/><path d="M14 22c0-10 8-16 16-16s16 6 16 16z" fill="#f2b705"/><path d="M22 22c0-9 3-15 8-16 5 1 8 7 8 16z" fill="#d3222a"/><path d="M30 6V3M30 30v8" stroke="#8b8f90" stroke-width="2.4"/><rect x="8" y="36" width="36" height="16" rx="2" fill="#e9eef0"/><path d="M8 41h36" stroke="#1c7fb0" stroke-width="3"/><circle cx="17" cy="55" r="5" fill="#23292b"/><circle cx="37" cy="55" r="5" fill="#23292b"/><path d="M44 40h8l4 8" stroke="#8b8f90" stroke-width="2.6" fill="none"/><rect x="24" y="44" width="10" height="5" rx="1" fill="#f6a5b8"/>'),
  cup: pic('<path d="M18 14c-9-1-12 3-10 9 2 6 7 8 13 9M46 14c9-1 12 3 10 9-2 6-7 8-13 9" fill="none" stroke="#c98f16" stroke-width="4"/><path d="M16 8h32c0 16-4 28-13 31v8h7v5H22v-5h7v-8C20 36 16 24 16 8z" fill="#f2bb35"/><path d="M20 12h6c0 10 1 17 5 22-7-3-11-11-11-22z" fill="#ffe08a"/><rect x="17" y="51" width="30" height="8" rx="1.5" fill="#5a2f18"/>'),
  luckycat: pic('<path d="M18 58c-5-10-2-20 4-24-5-6-4-14-3-22l8 5h10l8-5c1 8 2 16-3 22 6 4 9 14 4 24z" fill="#f6c437"/><path d="M42 34c6-2 9-9 8-17 4-1 7 1 7 5 0 9-4 17-11 20z" fill="#f6c437"/><path d="M22 38h20" stroke="#d3222a" stroke-width="4"/><circle cx="32" cy="42" r="3" fill="#fff4c8" stroke="#b27f12"/><path d="M25 24q2.5-3 5 0M34 24q2.5-3 5 0" stroke="#4d3207" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M30.5 28h3L32 30z" fill="#c0463a"/><ellipse cx="32" cy="51" rx="6" ry="5" fill="#fff4c8"/><path d="M29 51h6M32 48v6" stroke="#c78f13" stroke-width="1.5"/>'),
  flower: pic('<rect x="18" y="44" width="28" height="13" rx="2.5" fill="#e8ecec"/><rect x="22" y="47" width="20" height="4" rx="1" fill="#22343c"/><path d="M32 44V30M32 38c-6-6-11-5-13-3 3 5 8 6 13 3zM32 36c6-6 11-5 13-3-3 5-8 6-13 3z" stroke="#3f9a53" stroke-width="2.6" fill="#3f9a53"/><g fill="#fff"><circle cx="32" cy="10" r="5"/><circle cx="24" cy="15" r="5"/><circle cx="40" cy="15" r="5"/><circle cx="26" cy="24" r="5"/><circle cx="38" cy="24" r="5"/></g><circle cx="32" cy="18" r="6" fill="#f2b705"/><path d="M29.5 19.5q2.5 2 5 0" stroke="#5f4406" stroke-width="1.4" fill="none"/>'),
  bulldog: pic('<ellipse cx="32" cy="53" rx="22" ry="5" fill="#0003"/><path d="M14 52c-2-12 5-19 18-19s20 7 18 19z" fill="#c99a6b"/><path d="M13 17l7-5 5 4h14l5-4 7 5-3 8c1 9-6 16-16 16S15 34 16 25z" fill="#dcae7e"/><path d="M20 28c0-3 5-5 12-5s12 2 12 5-1 10-5 10c-3 0-5-1-7-3-2 2-4 3-7 3-4 0-5-7-5-10z" fill="#f7e6cf"/><circle cx="24" cy="22" r="2.4" fill="#251a14"/><circle cx="40" cy="22" r="2.4" fill="#251a14"/><ellipse cx="32" cy="26" rx="3.6" ry="2.6" fill="#251a14"/><path d="M22 41h20" stroke="#d3222a" stroke-width="4"/><circle cx="32" cy="44" r="3" fill="#f2b705"/>'),
  horn: pic('<path d="M8 26v12h9l22 12V14L17 26z" fill="#c9ced1"/><path d="M39 14v36c4-3 6-10 6-18s-2-15-6-18z" fill="#8e979b"/><path d="M50 24q5 8 0 16M55 18q9 14 0 28" stroke="#f2b705" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M12 38v10h7V39" fill="#8e979b"/>'),
  merlion: pic('<path d="M22 60c-5-3-6-9-2-12 8-5 11-8 10-14h13c3 10-2 18-7 21 4 0 7-2 9-5 1 7-5 11-13 11z" fill="#dfe5e4"/><path d="M27 40l13 1M25 46l12 2" stroke="#a9b5b5" stroke-width="1.8"/><path d="M22 32C16 26 17 13 27 8c9-4 20 0 21 10 0 4 2 6 2 9 0 4-4 5-8 5 1 3-1 5-4 5-6 1-12 0-16-5z" fill="#f4f6f4"/><path d="M22 31c-3-8 0-17 8-20-3 6-2 14 3 21z" fill="#cfd8d7"/><circle cx="41" cy="20" r="2" fill="#33434a"/><path d="M49 31c6 1 9 6 9 14" stroke="#5fb7d8" stroke-width="3.4" fill="none" stroke-linecap="round"/>'),
  none: pic('<circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="3"/><path d="M18 46l28-28" stroke="currentColor" stroke-opacity=".5" stroke-width="3"/>'),
};
/** An icon may be a PIC name, 'cat:#3a3a42' (own coat), 'ticket:#f3e2a0:60' (own paper and print), raw SVG, or an emoji. */
export const picture = (icon: string | undefined) => {
  if (!icon) return PIC.none; if (icon.startsWith('<svg')) return icon; const [n, k, t] = icon.split(':'), p = PIC[n];
  if (p) return (k ? p.replace('<svg ', `<svg style="--k:${k.replace(/[^#\w]/g, '')}" `) : p).replace(/>45</, t ? `>${t.replace(/[<&]/g, '')}<` : '>45<');
  return /^[\w-]+$/.test(icon) ? PIC.none : `<span class="ns-emoji">${icon}</span>`;
};

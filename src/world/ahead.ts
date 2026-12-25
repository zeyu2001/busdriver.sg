// The first code the page runs, small on purpose: while the big script is still on its way it picks the quality, opens the graphics context,
// and sets the workers and the city download going. Then it brings in the game.
import type { Tier } from '../core/types';
import { loadSave } from '../game/save';
import { startChunks } from './chunks';
import { loadGz } from './load';
import { startParts } from './parts';

export const params = new URLSearchParams(location.search), save = loadSave(), canvas = document.getElementById('view') as HTMLCanvasElement;
export const mobile = params.has('mobile') || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900);

let known!: (t: Tier) => void; startParts(new Promise<Tier>((r) => (known = r)), save.equip.bus); // the workers load while the context opens
let started!: (p?: unknown) => void;
export const city = loadGz('world/city.bin'), chunks = startChunks(new URL('world/blocks.bin', document.baseURI).href, Promise.all([city, new Promise((r) => (started = r))]));

canvas.style.visibility = 'hidden'; // until there is something on it: the page's own painting would wait for it
/** three finds this context on the canvas and takes it over; the settings are the ones it would ask for. */
const gl = canvas.getContext('webgl2', { alpha: true, depth: true, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false });

/** Which quality tier suits this machine. */
function guessTier(): Tier {
  const s = save.settings.quality; const p = params.get('q'); if (p === 'low' || p === 'mid' || p === 'high') return p; if (s !== 'auto') return s;
  const info = gl?.getExtension('WEBGL_debug_renderer_info'), name = String(info ? gl!.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER)).toLowerCase(), cores = navigator.hardwareConcurrency || 4;
  if (mobile) return 'low'; if (/swiftshader|llvmpipe|software|basic render/.test(name)) return 'low'; if (/intel/.test(name) && !/arc/.test(name)) return cores >= 8 ? 'mid' : 'low'; if (cores < 6) return 'mid'; return 'high';
}
export const tier = guessTier(); known(tier);
void import('../main').then(started, (e) => { if (e instanceof TypeError && /module/i.test(e.message)) (window as unknown as { again?: (url?: string) => void }).again?.(/https?:\S+\.js/.exec(e.message)?.[0]); /* index.html: the file was not there, not a mistake inside it */ throw e; });

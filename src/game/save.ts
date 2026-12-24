// What is remembered between visits. Storage can be missing (private windows, embedded pages): then the game just forgets.
import type { SaveData } from '../core/types';
const KEY = 'next-stop-lah';
export const fresh = (): SaveData => ({ v: 1, money: 0, xp: 0, hints: {}, routes: {}, collected: {}, buses: ['single'], liveries: ['lush'], horns: ['standard'], ornaments: [], equip: { bus: 'single', livery: 'lush', horn: 'standard', ornament: 'none' }, settings: { quality: 'auto', sound: 0.8, music: 0.5, voice: 1, subtitles: true, steer: 'wheel', invertY: false, units: 'kmh' }, stats: { km: 0, pax: 0, zai: 0, steps: 0, fines: 0 } });
export function loadSave(): SaveData {
  const f = fresh(); try { const o = JSON.parse(localStorage.getItem(KEY) ?? 'null') as SaveData | null; if (o?.v === 1) return { ...f, ...o, equip: { ...f.equip, ...o.equip }, settings: { ...f.settings, ...o.settings }, stats: { ...f.stats, ...o.stats } }; } catch { /* unreadable: start over */ } return f;
}
export function writeSave(s: SaveData) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* full or blocked */ } }

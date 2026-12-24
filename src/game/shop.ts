// Things money buys at the depot.
import { LIVERIES, type LiveryId } from '../actors/busModel';
import type { ShopItem } from '../ui/menus';
const price: Record<LiveryId, number> = { lush: 0, white_red: 40, purple: 40, retro_red: 0, national: 90, kopi: 120, xmas: 120, cny: 150, deepavali: 150, raya: 150 };
const two: Record<LiveryId, string[]> = { lush: ['#7fcc00', '#14201a', '#dfe4e4'], white_red: ['#f1f1ee', '#c9151e', '#c9151e'], purple: ['#f3f1f0', '#5b1f6e', '#e23b4a'], retro_red: ['#f0ebdf', '#a90f10', '#f2c14a'], national: ['#b5000a', '#ffffff', '#ffffff'], cny: ['#9d000b', '#ffd36b', '#f3c552'], deepavali: ['#6d1f7c', '#ff9d3c', '#c2286f'], raya: ['#0c6b52', '#f4c64f', '#fbe9b0'], xmas: ['#8a0512', '#ffffff', '#ffd44d'], kopi: ['#efe3c6', '#4a2413', '#2f7a4c'] };
export const SHOP: ShopItem[] = [
  { kind: 'bus', id: 'single', name: 'Single-decker', text: 'Twelve metres of patience. Turns like a bus, because it is one.', price: 0 },
  { kind: 'bus', id: 'retro', name: 'The 1980s one', text: 'No aircon, windows open, short and nimble. Uncles will cry.', price: 90 },
  { kind: 'bus', id: 'double', name: 'Double-decker', text: 'Twice the people, twice the lean. Slow down before corners.', price: 240 },
  ...(Object.keys(LIVERIES) as LiveryId[]).map((id): ShopItem => ({ kind: 'livery', id, name: LIVERIES[id].name, text: LIVERIES[id].note, price: price[id], colours: two[id], needs: undefined })),
  { kind: 'horn', id: 'standard', name: 'Standard horn', text: 'Pon. That is all.', price: 0 }, { kind: 'horn', id: 'aircon', name: 'Aircon-bus horn', text: 'Softer. Almost sorry.', price: 25 },
  { kind: 'horn', id: 'retro', name: '1980s horn', text: 'One note, very loud, no manners.', price: 35 }, { kind: 'horn', id: 'icecream', name: 'Ice-cream uncle', text: 'Children will run out of the park.', price: 80 },
  { kind: 'horn', id: 'huat', name: 'Huat horn', text: 'Brass and lion drums. Good luck for everyone in 200 metres.', price: 110 }, { kind: 'horn', id: 'otter', name: 'Otter squeak', text: 'Bishan family approved.', price: 95 },
  { kind: 'ornament', id: 'none', name: 'Nothing', text: 'A clean dashboard is a clear mind.', price: 0, icon: 'none' }, { kind: 'ornament', id: 'tissue', name: 'Tissue packet', text: 'Your dashboard is choped.', price: 5 },
  { kind: 'ornament', id: 'kopi', name: 'Kopi in a bag', text: 'Hangs, swings, never spills. Mostly.', price: 12 }, { kind: 'ornament', id: 'orchid', name: 'Orchid', text: 'National flower, plastic edition.', price: 18 },
  { kind: 'ornament', id: 'cat', name: 'Lucky cat', text: 'Waves at everyone you pass.', price: 38, icon: 'luckycat' }, { kind: 'ornament', id: 'merlion', name: 'Little Merlion', text: 'Spits only when you brake hard.', price: 45 },
  { kind: 'ornament', id: 'durian', name: 'Durian', text: 'Not allowed on the train. This is not the train.', price: 60 }, { kind: 'ornament', id: 'otter', name: 'Otter', text: 'Holds a fish. Judges your corners.', price: 60 },
];

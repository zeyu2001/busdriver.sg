// Puts things into the street near the player and takes them away again: one chunk of props for each kind in each 200 m of the city.
import type { Game } from '../api';
import type { PropKind, PropRef } from '../../world/props';
const CELL = 200, NEAR = 340, FAR = 440, CLOSE = 45;
/** y = above the ground when `onGround`, otherwise a height in the world. */
export interface Item { id: string; kind: PropKind; x: number; y: number; z: number; h: number; seed?: number; sy?: number; onGround: boolean; gone: boolean; ref: PropRef | null }
interface Group { key: string; kind: PropKind; cx: number; cz: number; items: Item[]; up: boolean }
export interface Shelf { near: Item[]; add(items: Item[]): void; /** Build this item's group again: its seed or place has changed. */ redo(i: Item): void; hide(i: Item): void; show(i: Item): void; /** A few times a second. */ look(): void }

export function createShelf(g: Game): Shelf {
  const groups = new Map<string, Group>(), near: Item[] = [], keyOf = (i: Item) => `finds:${Math.floor(i.x / CELL)}_${Math.floor(i.z / CELL)}:${i.kind}`;
  function up(o: Group) {
    for (const i of o.items) if (i.onGround && !g.stream.ready(i.x, i.z, 4)) return; // the ground is not there yet: next time
    const refs = g.stream.props.setChunk(o.key, o.kind, o.items.map((i) => ({ x: i.x, y: i.onGround ? g.world.groundY(i.x, i.z) + i.y : i.y, z: i.z, h: i.h, seed: i.seed, sy: i.sy })));
    o.items.forEach((i, n) => { i.ref = refs[n]; if (i.gone) refs[n].hide(); }); o.up = true;
  }
  function down(o: Group) { g.stream.props.dropChunk(o.key); for (const i of o.items) i.ref = null; o.up = false; }
  return {
    near,
    add(items) { for (const i of items) { const key = keyOf(i); let o = groups.get(key); if (!o) groups.set(key, (o = { key, kind: i.kind, cx: (Math.floor(i.x / CELL) + 0.5) * CELL, cz: (Math.floor(i.z / CELL) + 0.5) * CELL, items: [], up: false })); if (o.up) down(o); o.items.push(i); } },
    redo(i) { const o = groups.get(keyOf(i)); if (o?.up) up(o); },
    hide(i) { i.gone = true; i.ref?.hide(); }, show(i) { i.gone = false; i.ref?.show(); },
    look() {
      near.length = 0;
      for (const o of groups.values()) {
        const d = Math.max(Math.abs(o.cx - g.px), Math.abs(o.cz - g.pz)); if (o.up ? d > FAR : d < NEAR) { if (o.up) down(o); else up(o); }
        if (o.up && d < CELL / 2 + CLOSE) for (const i of o.items) if (!i.gone && Math.abs(i.x - g.px) < CLOSE && Math.abs(i.z - g.pz) < CLOSE) near.push(i);
      }
    },
  };
}

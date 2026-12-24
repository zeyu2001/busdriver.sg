// What makes ground out of the bare meshes of a chunk: worn edges on paint, covers and grates, blades of grass, and the plan that all of it is read from. Phones do without.
import * as THREE from 'three';
import type { Ctx, Quality, World } from '../../core/types';
import type { Ground } from '../groundMaterials';
import { Blades } from './blades';
import { letIn, paintEdges } from './decals';

/** What lies on top is drawn first, and the ground last of all solid things: then hardly a pixel of asphalt is worked out twice or behind something. Where depths tie, road and lanes give way (LessDepth). */
const ORDER: Record<string, number> = { paint: 1.1, iron: 1.2, lanes: 1.3, road: 1.4, walk: 1.4, plaza: 1.4, grass: 1.4, kerb: 1.4 };

/** The outlines of paving and lawn do not meet everywhere, and through the slits the sky shone as white lines. Dark soil far below shows there instead; deeper than the canals, and drawn last, so it costs nothing elsewhere. */
function soil(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CircleGeometry(240, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ name: 'soil', color: 0x0d0b08 })); m.name = 'soil'; m.renderOrder = 1.5; m.raycast = () => {}; return m;
}

export interface Dress { group: THREE.Group; add(key: string, layers: THREE.Group, solids: Float32Array, ox: number, oz: number, size: number): void; drop(key: string): void; update(dt: number, ctx: Ctx): void }
export function createDress(q: Quality, ground: Ground, world: World): Dress {
  const { plan, iron, blades } = ground, group = new THREE.Group(), grass = blades ? new Blades(blades, q) : null, under = soil(); group.name = 'dress'; group.add(under); if (grass) group.add(grass.group);
  return {
    group,
    /** After the world knows the surfaces of the chunk. */
    add(key, layers, solids, ox, oz, size) {
      for (const o of layers.children) o.renderOrder = ORDER[o.name] ?? 0;
      if (!plan || !iron) return; for (const o of layers.children as THREE.Mesh[]) if (o.name === 'paint') paintEdges(o.geometry); plan.add(key, layers.children, solids); grass?.forget();
      const g = letIn(world, ox, oz, size); if (!g) return; const m = new THREE.Mesh(g, iron); m.name = 'iron'; m.position.set(ox, 0, oz); m.receiveShadow = true; m.renderOrder = ORDER.iron; m.matrixAutoUpdate = false; m.updateMatrix(); layers.add(m);
    },
    drop(key) { plan?.drop(key); grass?.forget(); },
    update(dt, ctx) { const e = ctx.camera.matrixWorld.elements; under.position.set(e[12], -3.2, e[14]); plan?.update(dt, ctx.camera); grass?.update(ctx); },
  };
}

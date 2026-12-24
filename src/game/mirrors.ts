// Live pictures in the driver's mirrors: one small view of the street behind per drawn frame, in turn.
import * as THREE from 'three';
import { FAR_SHADOW_LAYER } from '../world/sky';
import type { Game } from './api';
export function createMirrors(g: Game) {
  if (g.quality.tier === 'low') return { update() {} };
  const hi = g.quality.tier === 'high', cam = new THREE.PerspectiveCamera(30, 0.55, 0.12, 900); cam.layers.disable(FAR_SHADOW_LAYER); const W = hi ? 200 : 128;
  const spec = { left: { w: W, h: Math.round(W * 1.83), fov: 38, yaw: -0.12, pitch: -0.1 }, right: { w: W, h: Math.round(W * 1.83), fov: 38, yaw: 0.12, pitch: -0.1 }, centre: { w: Math.round(W * 1.3), h: Math.round(W * 0.51), fov: 26, yaw: 0, pitch: -0.12 } } as const, names = Object.keys(spec) as (keyof typeof spec)[];
  const rt = Object.fromEntries(names.map((n) => { const t = new THREE.WebGLRenderTarget(spec[n].w, spec[n].h, { type: THREE.HalfFloatType, samples: hi ? 2 : 0 }); t.texture.wrapS = THREE.RepeatWrapping; t.texture.repeat.set(-1, 1); t.texture.offset.set(1, 0); return [n, t]; })) as Record<keyof typeof spec, THREE.WebGLRenderTarget>;
  let turn = 0, frame = 0; const p = new THREE.Vector3(), fwd = new THREE.Vector3(), m = new THREE.Matrix4(), e = new THREE.Euler(0, 0, 0, 'YXZ'), hung = new WeakSet<object>();
  return {
    /** Call before the main picture is drawn. */
    update(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
      if (g.view !== 'cockpit') return; const M = g.bus.cab.mirrors as unknown as Record<keyof typeof spec, THREE.Mesh> | undefined; if (!M) return;
      if (!hung.has(M)) { hung.add(M); for (const n of names) { const k = M[n].material as THREE.MeshBasicMaterial; k.map = rt[n].texture; k.color.setScalar(n === 'centre' ? 0.95 : 0.92); k.needsUpdate = true; } }
      if (!hi && frame++ % 2) return; const n = names[turn++ % 3], s = spec[n], mesh = M[n]; mesh.updateWorldMatrix(true, false); p.setFromMatrixPosition(mesh.matrixWorld);
      const h = g.bus.heading; fwd.set(Math.sin(h), 0, Math.cos(h)); if (n === 'centre') p.addScaledVector(fwd, -0.12); else g.bus.toWorld((n === 'left' ? 1 : -1) * (g.bus.spec.width / 2 + 0.3), 2.2, g.bus.spec.wheelbase / 2 + g.bus.spec.frontOverhang + 0.1, p); // the arm really reaches outside the glass
      cam.fov = s.fov; cam.aspect = s.w / s.h; cam.updateProjectionMatrix(); cam.position.copy(p); e.set(s.pitch + g.bus.pitch, h + s.yaw, 0); cam.rotation.copy(e); cam.updateMatrixWorld(); void m; // a camera looks along -Z: heading h turns it to face backwards
      const vis = names.map((q) => M[q].visible); names.forEach((q) => { M[q].visible = false; }); const auto = renderer.shadowMap.autoUpdate, was = renderer.getRenderTarget(); renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt[n]); renderer.render(scene, cam); renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = auto; names.forEach((q, i) => { M[q].visible = vis[i]; });
    },
  };
}

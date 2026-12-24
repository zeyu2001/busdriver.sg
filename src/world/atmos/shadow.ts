// One sharp shadow map that follows the focus, plus on high a wide one for buildings and trees that is redrawn only now and then.
import * as THREE from 'three';
import type { Quality } from '../../core/types';
import { DEPTH } from './haze'; // which also holds the shader side of both maps

/** Put big still things (buildings, flyovers, large trees) on this layer too (`mesh.layers.enable(1)`) and they shade the street up to ~300 m away on high. */
export const FAR_SHADOW_LAYER = 1;
const X = new THREE.Vector3(), Y = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), F = new THREE.Vector3();

export class Shadows {
  readonly sun = new THREE.DirectionalLight(0xffffff, 3); private wide: THREE.DirectionalLight | null = null;
  readonly half: number; private soft: number; private dir = new THREE.Vector3(0, 1, 0); private wideAt = new THREE.Vector3(1e9); private wideDir = new THREE.Vector3(); private wideAge = 0; private last = new THREE.Vector3(1e9); private speed = 0;
  constructor(scene: THREE.Scene, q: Quality) {
    this.half = q.tier === 'high' ? 46 : q.tier === 'mid' ? 38 : 28; this.soft = q.tier === 'high' ? 1.25 : 1.9; const s = this.sun; // coarse maps need more blur, or lamp posts throw dashes
    this.setup(s, this.half, q.shadowSize || 1024); s.castShadow = q.shadowSize > 0; s.name = 'sun'; scene.add(s, s.target);
    if (q.tier === 'high' && s.castShadow) { const w = this.wide = new THREE.DirectionalLight(0, 0); this.setup(w, 330, 2048); w.castShadow = true; w.shadow.autoUpdate = false; w.shadow.camera.layers.set(FAR_SHADOW_LAYER); w.shadow.normalBias = 0.35; w.shadow.radius = 1.2; w.name = 'sun-far-shadow'; scene.add(w, w.target); }
  }
  private setup(l: THREE.DirectionalLight, half: number, size: number) {
    l.shadow.mapSize.set(size, size); Object.assign(l.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: DEPTH }); l.shadow.camera.updateProjectionMatrix();
    const texel = (2 * half) / size; l.shadow.normalBias = texel * 1.1; l.shadow.bias = -(texel * 0.9 + 0.006) / DEPTH; l.shadow.radius = 1.25;
  }
  /** Centre a light on p, on a whole number of texels, so that a moving box never makes edges crawl. */
  private place(l: THREE.DirectionalLight, p: THREE.Vector3, dir: THREE.Vector3, half: number) {
    X.crossVectors(UP, dir).normalize(); Y.crossVectors(dir, X); const t = (2 * half) / l.shadow.mapSize.x;
    const x = Math.round(p.dot(X) / t) * t, y = Math.round(p.dot(Y) / t) * t, z = Math.round(p.dot(dir));
    l.target.position.set(0, 0, 0).addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(dir, z); l.position.copy(l.target.position).addScaledVector(dir, DEPTH * 0.55);
    l.updateMatrixWorld(); l.target.updateMatrixWorld();
  }
  update(dt: number, focus: THREE.Vector3, camera: THREE.Camera, want: THREE.Vector3, softness: number) {
    if (dt > 0) this.speed += (Math.min(60, this.last.distanceTo(focus) / dt) - this.speed) * Math.min(1, dt * 2); this.last.copy(focus);
    // The sun moves in small steps. While the player is moving nobody sees them; at rest wait until a step is worth it.
    const off = this.dir.angleTo(want) * 57.3; if (off > (this.speed > 2 ? 0.12 : 0.9)) this.dir.copy(want);
    camera.getWorldDirection(F); F.y = 0; const fl = F.length(); if (fl > 1e-3) F.divideScalar(fl); // more of the box ahead than behind
    this.place(this.sun, P.copy(focus).addScaledVector(F, this.half * 0.42), this.dir, this.half); this.sun.shadow.radius = this.soft + softness * 2.2;
    const w = this.wide; if (!w) return; this.wideAge += dt; P.copy(focus).addScaledVector(F, 120);
    if (P.distanceTo(this.wideAt) > 70 || (this.wideAge > 4 && this.wideDir.angleTo(this.dir) > 0.006)) { this.wideAt.copy(P); this.wideDir.copy(this.dir); this.wideAge = 0; this.place(w, P, this.dir, 330); w.shadow.needsUpdate = true; }
  }
  /** Ask for a fresh wide map, e.g. after a tile of buildings loaded. */
  refreshFar() { this.wideAt.setScalar(1e9); }
  dispose() { this.sun.dispose(); this.wide?.dispose(); }
}

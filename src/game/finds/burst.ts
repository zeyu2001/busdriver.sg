// The pop when something is picked up: a few small coins, hearts or paper tissues thrown up in the air. One instanced draw each, only while something flies.
import * as THREE from 'three';
const MAX = 36;
export interface Burst { /** vx, vz = speed of whoever picked it up, up = first speed upwards */ pop(kind: 'coin' | 'heart' | 'paper', x: number, y: number, z: number, n: number, colour: number, vx: number, vz: number, up: number): void; update(dt: number): void }
export function createBurst(scene: THREE.Scene): Burst {
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const heart = new THREE.Shape(); heart.moveTo(0, -0.1); heart.bezierCurveTo(-0.17, 0.02, -0.1, 0.14, 0, 0.06); heart.bezierCurveTo(0.1, 0.14, 0.17, 0.02, 0, -0.1);
  const pool = (geo: THREE.BufferGeometry, metal: number) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: metal, side: THREE.DoubleSide }), MAX); m.frustumCulled = false; m.count = 0; m.name = 'finds:burst'; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, C.set(0xffffff)); scene.add(m);
    return { m, p: Array.from({ length: MAX }, () => ({ t: 9, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, size: 1, c: 0 })), next: 0 };
  };
  const pools = { coin: pool(new THREE.CylinderGeometry(0.11, 0.11, 0.022, 12).rotateX(Math.PI / 2), 0.6), heart: pool(new THREE.ShapeGeometry(heart, 5), 0), paper: pool(new THREE.PlaneGeometry(0.1, 0.08), 0) }; let warm = 1; // drawn empty at first, so the shader is ready before the first coin
  return {
    pop(kind, x, y, z, n, colour, vx, vz, up) { const o = pools[kind]; for (let i = 0; i < n; i++) { const p = o.p[o.next]; o.next = (o.next + 1) % MAX; const a = (i / n) * 6.283 + Math.random(), r = kind === 'heart' ? 0.35 : kind === 'paper' ? 0.7 : 1.5; p.t = -i * 0.018; p.life = 0.8 + Math.random() * 0.35; p.x = x; p.y = y; p.z = z; p.vx = vx + Math.sin(a) * r; p.vz = vz + Math.cos(a) * r; p.vy = up * (0.82 + Math.random() * 0.3); p.spin = 6 + Math.random() * 8; p.size = 0.8 + Math.random() * 0.5; p.c = colour; } },
    update(dt) {
      warm -= dt;
      for (const k of ['coin', 'heart', 'paper'] as const) { const o = pools[k]; let n = 0;
        for (const p of o.p) { if (p.t >= p.life) continue; p.t += dt; if (p.t < 0) continue; const air = k === 'heart' ? 1.2 : k === 'paper' ? 3.6 : 9.8; p.vy -= air * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.t >= p.life) continue;
          const u = p.t / p.life, s = p.size * Math.min(1, u * 8) * Math.min(1, (1 - u) * 4); E.set(0, p.t * p.spin * (k === 'heart' ? 0.25 : k === 'paper' ? 0.6 : 1), k === 'heart' ? 0 : p.t * 3); M.compose(P.set(p.x, p.y, p.z), Q.setFromEuler(E), S.setScalar(s)); o.m.setMatrixAt(n, M); o.m.setColorAt(n, C.set(p.c)); n++; }
        o.m.count = n; o.m.visible = n > 0 || warm > 0; if (n) { o.m.instanceMatrix.needsUpdate = true; o.m.instanceColor!.needsUpdate = true; } }
    },
  };
}

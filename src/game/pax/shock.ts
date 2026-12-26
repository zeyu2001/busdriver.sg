// What a rough captain does to the people inside: a shout at once, small cries from the windows, those who stand go down, and somebody's oranges get loose. At the next stop the oranges get off first.
import * as THREE from 'three';
import { clamp } from '../../core/shared';
import type { Game } from '../api';
import type { Folk } from './folk';
import type { Inside } from './inside';
import type { Talk } from './talk';

const CRIES = ['Aiyo!', 'Walao!', 'Eh eh eh!', 'Alamak!', 'Slowly lah!', 'Adoi!', 'My kopi!', 'Oi, captain!', 'My phone!', 'Hold tight!', 'My knee!', 'Wah!', 'Seat belt got or not?', 'My egg tart!'];
const FRUIT = 9, R = 0.045, LIE = 1.7; // oranges in one bag; metres; seconds on the floor
interface Orange { x: number; y: number; z: number; vx: number; vy: number; vz: number; out: boolean; spin: THREE.Quaternion }
interface Cry { t: number; text: string; x: number; z: number; side: number }

export interface Shock { /** Thrown about: 1 = everybody holds on, 2 = like a crash. */ hit(k: 1 | 2, on: Folk[], sit?: 'hard_brake' | 'sharp_turn'): void; update(dt: number, on: Folk[], inside: Inside, frame: THREE.Matrix4): void; /** Is this rider on the floor? */ down(p: Folk): boolean; readonly loose: number; clear(): void }
export function createShock(g: Game, talk: Talk): Shock {
  const fell = new Map<Folk, number>(), cries: Cry[] = [], fruit: Orange[] = [], v = new THREE.Vector3(), m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1), axis = new THREE.Vector3(), dq = new THREE.Quaternion(); const bag: string[] = [], cry = () => { if (!bag.length) { bag.push(...CRIES); for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(g.random() * (i + 1)), t = bag[i]; bag[i] = bag[j]; bag[j] = t; } } return bag.pop()!; }; /* each once before one comes again */ let mesh: THREE.InstancedMesh | null = null, cool = 0, last = -1, age = 0, told = false, bags = 0, hardT = 0, topV = 0;
  function spill(on: Folk[]) { // one bag a stop is enough
    if (fruit.length || bags > 1 || g.time - last < 40) return; const p = on.find((q) => q.st === 'ride' && (q.who === 'auntie' || q.who === 'makcik' || q.who === 'akka') && q.y < 2) ?? on.find((q) => q.st === 'ride' && q.y < 2); if (!p) return;
    last = g.time; bags++; age = 0; told = false; for (let i = 0; i < FRUIT; i++) fruit.push({ x: clamp(p.x * 0.4, -0.3, 0.3) + (g.random() - 0.5) * 0.2, y: 0.9, z: p.z + (g.random() - 0.5) * 0.3, vx: (g.random() - 0.5) * 1.2, vy: 1 + g.random(), vz: 1 + g.random() * 2, out: false, spin: new THREE.Quaternion() });
    if (!mesh) { mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(R, 10, 8), new THREE.MeshStandardMaterial({ color: 0xf08a1c, roughness: 0.62 }), FRUIT); mesh.frustumCulled = false; mesh.castShadow = true; } mesh.count = fruit.length; g.scene.add(mesh);
  }
  function drop() { fruit.length = 0; if (mesh) g.scene.remove(mesh); }
  function roll(dt: number, inside: Inside, B: THREE.Matrix4) {
    age += dt; const b = g.bus, open = b.doorF > 0.6 || b.doorR > 0.6, dz = b.doorR > 0.6 && b.doorF <= 0.6 ? inside.rz : inside.fz, back = -b.spec.wheelbase / 2 - b.spec.rearOverhang + 1, front = b.spec.wheelbase / 2 + b.spec.frontOverhang - 1.2; let left = 0, seen = false;
    fruit.forEach((o, i) => {
      if (!o.out) { // in the frame of the bus: what the bus does, they do the other way round
        const fl = inside.floor(o.z) + R; o.vz += -b.acc * 0.75 * dt; o.vx += -b.lat * 0.75 * dt; o.vy -= 9.8 * dt; const slow = Math.exp(-0.7 * dt); o.vx *= slow; o.vz *= slow;
        if (open && Math.abs(b.speed) < 0.4) { const ax = 1.35 - o.x, az = dz - o.z, d = Math.hypot(ax, az) || 1, k = Math.abs(az) > 0.4 ? 0.25 : 1; o.vx += ((ax / d) * k * 1.6 - o.vx) * 2.2 * dt; o.vz += ((az / d) * 1.9 - o.vz) * 2.2 * dt; }
        o.x += o.vx * dt; o.z += o.vz * dt; o.y += o.vy * dt; if (o.y < fl) { o.y = fl; o.vy = o.vy < -0.6 ? -o.vy * 0.35 : 0; } const through = open && Math.abs(o.z - dz) < 0.6, side = through ? 9 : Math.abs(o.x) > 0.42 ? 0.95 : 0.4; if (Math.abs(o.x) > side) { o.x = Math.sign(o.x) * side; o.vx *= -0.4; } if (o.z > front) { o.z = front; o.vz *= -0.4; } if (o.z < back) { o.z = back; o.vz *= -0.4; }
        if (o.x > 1.3) { o.out = true; v.set(o.x, o.y, o.z).applyMatrix4(B); const s = Math.sin(b.heading), c = Math.cos(b.heading), x = 1 + g.random() * 1.6, z = (g.random() - 0.5) * 2.4; o.x = v.x; o.y = v.y; o.z = v.z; o.vx = c * x + s * z; o.vz = -s * x + c * z; o.vy = 0.4; }
      } else {
        o.vy -= 9.8 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const gy = Math.max(0, g.world.groundY(o.x, o.z, o.y)) + (g.world.surface(o.x, o.z, o.y) === 'road' ? 0 : 0.12) + R; if (o.y < gy) { o.y = gy; o.vy = o.vy < -0.8 ? -o.vy * 0.4 : 0; const f = Math.exp(-0.8 * dt); o.vx *= f; o.vz *= f; } left++;
      }
      const sp = Math.hypot(o.vx, o.vz); if (sp > 0.03) { axis.set(o.vz / sp, 0, -o.vx / sp); o.spin.premultiply(dq.setFromAxisAngle(axis, (sp * dt) / R)); }
      v.set(o.x, o.y, o.z); if (!o.out) v.applyMatrix4(B); m.compose(v, o.spin, one); mesh!.setMatrixAt(i, m); if (Math.hypot(v.x - g.px, v.z - g.pz) < 60) seen = true;
    });
    mesh!.instanceMatrix.needsUpdate = true; if (left > 2 && !told) { told = true; g.hud.toast('Somebody\'s oranges got off', 'Without tapping out', 'info'); g.points(10, 'Fruit delivery', { x: v.x, y: v.y + 1, z: v.z }); }
    if (!seen || (left && age > 90)) drop();
  }
  const self: Shock = {
    get loose() { return fruit.length; }, down: (p) => (fell.get(p) ?? 0) > 0,
    clear() { fell.clear(); cries.length = 0; drop(); cool = 0; bags = 0; last = -1e3; hardT = topV = 0; },
    hit(k, on, sit = 'hard_brake') {
      if (!on.length || cool > 0) return; cool = k === 2 ? 3 : 4.5; talk.say(sit, on, false, true);
      const n = Math.min(k === 2 ? 4 : 2, on.length), L = g.bus.spec.wheelbase / 2 + 1; for (let i = 0; i < n; i++) cries.push({ t: 1.7 + 0.12 + i * 0.28 + g.random() * 0.15, text: cry(), x: 0, z: L - (i + 0.5) * ((2 * L) / n), side: i % 2 ? -1 : 1 });
      for (const p of on) if (p.st === 'ride' && p.seat < 0 && (k === 2 ? g.random() < 0.7 : p.r < 0.2)) fell.set(p, LIE + g.random() * 0.8); if (k === 2 || g.random() < 0.6) spill(on); if (k === 2) g.shake(0.25);
    },
    update(dt, on, inside, B) {
      cool -= dt; for (const [p, t] of fell) if (t - dt <= 0 || p.st !== 'ride') fell.delete(p); else fell.set(p, t - dt);
      // braking: how hard, how long, and how much speed is gone
      const b = g.bus, a = -b.acc * Math.sign(b.speed || 1), av = Math.abs(b.speed); if (a > 4) { hardT += dt; if (hardT > 0.22 && topV > 3) self.hit(topV - av > 9 && a > 5 ? 2 : 1, on); } else { hardT = 0; if (a < 1) topV = av; else topV = Math.max(topV, av); }
      for (let i = cries.length - 1; i >= 0; i--) {
        const c = cries[i]; if ((c.t -= dt) <= 0) { cries.splice(i, 1); continue; } if (c.t > 1.7) continue; let sx = 0, sy = 0, k = 1;
        if (g.view === 'cockpit') { sx = innerWidth * (c.side > 0 ? 0.2 + 0.05 * (i % 3) : 0.8 - 0.05 * (i % 3)); sy = innerHeight * (0.5 + 0.07 * (i % 3)); } // from behind
        else { b.toWorld(c.side * (b.spec.width / 2 + 0.2), 2.1, c.z, v); const d = v.distanceTo(g.camera.position); v.project(g.camera); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) continue; sx = (v.x * 0.5 + 0.5) * innerWidth; sy = (0.5 - v.y * 0.5) * innerHeight; k = clamp(17 / d, 0.78, 1.15); }
        g.hud.bubble('cry' + c.z.toFixed(1) + c.side, c.text, sx, sy, k);
      }
      if (fruit.length) roll(dt, inside, B);
    },
  };
  return self;
}

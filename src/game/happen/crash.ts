// What a crash leaves behind: glass, leaves and sparks in the air, dents and scratches on the bus until the shift is over, smoke from an engine that has had enough.
import * as THREE from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import type { Game } from '../api';
import type { Fx } from './fx';
import type { Sounds } from './sound';

const MOST = 10, TIRED = 34, DONE = 70; // dents kept; damage from which the engine smokes a little, a lot
const LEAF = [0x5f8a34, 0x3f6b28, 0x86a548], FRUIT = ['A mango', 'A rambutan', 'Half a jackfruit', 'A bird\'s nest, empty'];

/** Four dents on one sheet: bent metal in shade and light, paint scraped to the primer. */
function sheet(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!; let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 4; k++) {
    g.save(); g.translate((k % 2) * 256 + 128, (k >> 1) * 256 + 128); g.beginPath(); g.rect(-126, -126, 252, 252); g.clip();
    for (let i = 0; i < 3; i++) { const x = (r() - 0.5) * 90, y = (r() - 0.5) * 60, R = 38 + r() * 40, d = g.createRadialGradient(x, y - R * 0.2, R * 0.1, x, y, R); d.addColorStop(0, 'rgba(10,12,14,.72)'); d.addColorStop(0.6, 'rgba(14,16,18,.38)'); d.addColorStop(0.86, 'rgba(255,255,255,.2)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.beginPath(); g.ellipse(x, y, R, R * 0.7, r(), 0, 6.3); g.fill(); }
    for (let i = 0; i < 22; i++) { const x = (r() - 0.5) * 190, y = (r() - 0.5) * 110, l = 16 + r() * 60, a = (r() - 0.5) * 0.35; g.strokeStyle = ['rgba(200,203,200,.6)', 'rgba(70,74,76,.7)', 'rgba(58,62,64,.6)', 'rgba(24,26,28,.6)'][Math.floor(r() * 4)]; g.lineWidth = 0.8 + r() * 2.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + (r() - 0.5) * 12, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

interface Dent { m: THREE.Mesh; /** on the body */ at: THREE.Vector3 }
export function createCrash(g: Game, fx: Fx, sound: Sounds): { update(dt: number): void; readonly dents: number; readonly hurt: number } {
  const dents: Dent[] = [], at = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Euler(), inv = new THREE.Matrix4(), ray = new THREE.Raycaster(), from = new THREE.Vector3(), way = new THREE.Vector3(), to = new THREE.Vector3(), L = { x: 0, y: 0, z: 0 } as THREE.Vector3; let mat: THREE.MeshStandardMaterial | null = null, hurt = 0, smoke = 0, fruit = false, n = 0; const wrecks: { car: { x: number; z: number }; t: number; p: number }[] = [];
  const body = () => g.bus.model.group.children[0];

  function dent(x: number, z: number, v: number) { // from outside towards the bus, on the paint itself
    const b = g.bus, S = b.spec, hw = S.width / 2, zf = S.wheelbase / 2 + S.frontOverhang, zr = -S.wheelbase / 2 - S.rearOverhang; b.toLocal(x, z, L); const lx = Math.max(-hw, Math.min(hw, L.x)), lz = Math.max(zr, Math.min(zf, L.z)), side = hw - Math.abs(lx), front = zf - lz, rear = lz - zr, y = 0.55 + g.random() * 0.55;
    if (Math.min(front, rear) < side) { const f = front < rear ? 1 : -1; b.toWorld(lx * 0.8, y, (f > 0 ? zf : zr) + f * 1.5, from); b.toWorld(lx * 0.8, y, 0, to); } else { const f = lx > 0 ? 1 : -1, q = Math.max(zr + 0.6, Math.min(zf - 0.6, lz)); b.toWorld(f * (hw + 1.5), y, q, from); b.toWorld(0, y, q, to); }
    ray.set(from, way.copy(to).sub(from).normalize()); ray.far = 2.4; const h = ray.intersectObject(body(), true).find((i) => i.face && (i.object as THREE.Mesh).isMesh && !i.object.userData.dent && i.object.visible); if (!h) return;
    const N = way.copy(h.face!.normal).transformDirection(h.object.matrixWorld), B = body(); if (N.dot(to.copy(from).sub(h.point)) < 0) N.negate(); at.copy(h.point); B.worldToLocal(at); if (dents.some((d) => d.at.distanceTo(at) < 0.45)) return;
    mat ??= new THREE.MeshStandardMaterial({ map: sheet(), transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    // cut out of the very surface it hit, so it follows every curve
    const k = 0.75 + Math.min(0.9, v * 0.1), cut = new DecalGeometry(h.object as THREE.Mesh, h.point, turn.set(0, Math.atan2(N.x, N.z), 0), size.set(k * 1.3, k * 0.8, 0.7)), uv = cut.attributes.uv, q = n++ % 4; if (!uv?.count) { cut.dispose(); return; }
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + (q % 2)) / 2, (uv.getY(i) + (q >> 1)) / 2); cut.applyMatrix4(inv.copy(B.matrixWorld).invert());
    const m = new THREE.Mesh(cut, mat); m.userData.dent = true; m.receiveShadow = true; m.renderOrder = 1; B.add(m); dents.push({ m, at: at.clone() }); if (dents.length > MOST) scrap(dents.shift()!);
  }
  const scrap = (d: Dent) => { d.m.removeFromParent(); d.m.geometry.dispose(); };
  function repair() { dents.forEach(scrap); dents.length = 0; hurt = 0; fruit = false; }

  g.events.on('shift:start', repair);
  g.events.on('bus:bump', (e) => {
    if (g.mode !== 'drive' || e.what === 'person' || e.what === 'kerb') return; const v = Math.abs(e.speed), y = g.bus.y, k = Math.min(1, v / 9);
    if (e.what === 'tree') {
      for (const c of LEAF) for (let i = 0; i < 5; i++) fx.bits(e.x + (g.random() - 0.5) * 5, y + 4.5 + g.random() * 2.5, e.z + (g.random() - 0.5) * 5, Math.round(3 + 5 * k), c, 0.9, 0.17); fx.bits(e.x, y + 1.2, e.z, Math.round(6 + 14 * k), 0x7a5a3a, 2.6, 0.09);
      if (v > 3 && !fruit && g.random() < 0.6) { fruit = true; const w = FRUIT[Math.floor(g.random() * FRUIT.length)]; setTimeout(() => { sound.at('drum', g.bus.x, y + 3, g.bus.z, 0.9, 1.3); g.shake(0.15); g.hud.toast(`${w} landed on the roof`, 'Finders keepers', 'good'); g.points(15, 'Free lunch', { x: g.bus.x, y: y + 3.6, z: g.bus.z }); }, 900); }
    } else if (e.what === 'prop') fx.bits(e.x, y + 0.8, e.z, Math.round(5 + 10 * k), 0xb9bfc2, 2.4 + 2 * k, 0.08);
    else {
      fx.bits(e.x, y + 1, e.z, Math.round(8 + 26 * k), e.what === 'car' ? 0xdfeaf0 : 0xc9c2b4, 2.2 + 3 * k, 0.07); if (e.what !== 'car') for (let i = 0; i < 5; i++) fx.steam(e.x + (g.random() - 0.5), y + 0.6 + g.random(), e.z + (g.random() - 0.5), 0.7, 0.3 * k + 0.1, 1.6);
      for (let i = 0; i < 6 + 22 * k; i++) { const a = g.random() * 6.283, w = 2 + g.random() * 5 * (0.4 + k); fx.glow.add(e.x, y + 0.7, e.z, Math.sin(a) * w, 1 + g.random() * 3.4, Math.cos(a) * w, 0.35 + g.random() * 0.4, 0.05, 0, 9, 0.8, 1, 0.62, 0.22, 0.95); }
      if (e.what === 'car' && v > 4.5) { let c: { x: number; z: number } | null = null, bd = 9; for (const o of g.traffic.cars) { const d = Math.hypot(o.x - e.x, o.z - e.z); if (d < bd) { bd = d; c = o; } } if (c) wrecks.push({ car: c, t: 5 + v * 0.4, p: 0 }); }
    }
    if (v > 1.4) { dent(e.x, e.z, v); hurt += v * (e.what === 'prop' ? 0.35 : 1); }
  });

  return {
    get dents() { return dents.length; }, get hurt() { return hurt; },
    update(dt) {
      for (let i = wrecks.length - 1; i >= 0; i--) { const w = wrecks[i]; if ((w.t -= dt) <= 0) { wrecks.splice(i, 1); continue; } if ((w.p -= dt) <= 0) { w.p = 0.13; fx.steam(w.car.x, g.world.groundY(w.car.x, w.car.z, 0.3) + 1.1, w.car.z, 0.5, 0.3 * Math.min(1, w.t / 3), 2.4); } }
      if (hurt > TIRED && g.mode !== 'title' && (smoke -= dt) <= 0) { const bad = Math.min(1, (hurt - TIRED) / (DONE - TIRED)), S = g.bus.spec; smoke = 0.24 - 0.14 * bad; g.bus.toWorld((g.random() - 0.5) * 1.2, 1.3, -S.wheelbase / 2 - S.rearOverhang - 0.1, to); const d = 0.55 - 0.35 * bad; fx.soft.add(to.x, to.y, to.z, (g.random() - 0.5) * 0.5, 0.9 + g.random() * 0.5, (g.random() - 0.5) * 0.5, 2.6 + bad * 1.6, 0.45, 0.55, -0.05, 0.3, d, d, d, 0.22 + 0.3 * bad); }
    },
  };
}

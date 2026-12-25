// The cameras: behind the bus, in the driver's seat, behind the captain on foot, and the slow flight over the city on the title screen.
import * as THREE from 'three';
import { clamp, damp, wrap } from '../core/shared';
import { COCKPIT_PITCH } from '../actors/cockpit';
import type { Game } from './api';
import { uSee } from '../world/flora/material';

export interface Cam { update(dt: number): void; shake(k: number): void; glance(x: number, y: number, z: number, s: number): void; /** On foot: turn there while nobody looks around. */ face(x: number, z: number): void; /** Jump, do not glide. */ snap(): void; /** Seconds of the opening flight left; the game waits for it. */ fly(seconds: number): void; readonly flying: boolean; yaw: number; reverse: boolean; /** Test tools: look from the first three numbers at the next three, fov. */ fix: number[] | null }
export function createCam(g: Game): Cam {
  const cam = g.camera, pos = new THREE.Vector3(), at = new THREE.Vector3(), wantP = new THREE.Vector3(), wantA = new THREE.Vector3(), t0 = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), out = { x: 0, z: 0, nx: 0, nz: 0, hit: null as never };
  let titleT = -1, trauma = 0, first = true, oy = 0, op = 0, idle = 0, head = 0, door = 0, seat = 0, flyT = 0, flyN = 1, view = '', back = 0, glT = 0, fov = 58, kick = 0, bob = 0, show = 0, rise = 0, high = 0, looks = false, squash = 1, lift = 0; let turnT = 0; const turnTo = new THREE.Vector3(), sp = new THREE.Vector3(); const gl = new THREE.Vector3(), flyP = new THREE.Vector3(), flyA = new THREE.Vector3();
  /** Where the camera may stand to look at the open doors, in metres from the bus: + = pavement side, height, ahead. The first with nothing in between. */
  const SEATS = [[5, 2.9, 13.2], [3.4, 3.1, 12], [2.1, 3.4, 12.6], [6.2, 3, 10], [4.4, 3, 9], [2.4, 3.8, 10.5], [0.4, 4.4, 14], [-2.4, 4.8, 13.5]] as const;
  /** Is there a wall, a trunk or a big sign between the doors and this seat, or right beside it? */
  const blind = (k: number, far: number, tall: number) => { const b = g.bus, s = SEATS[k]; b.toWorld(s[0] * far, s[1] + tall * 0.6, s[2] * far, q3); b.toWorld(1.5, 1.2 + tall * 0.3, 2.8, a3); for (let i = 3; i <= 10; i++) { const u = i / 10, x = a3.x + (q3.x - a3.x) * u, z = a3.z + (q3.z - a3.z) * u; if (g.world.pushOut(x, z, a3.y + (q3.y - a3.y) * u - 0.8, i > 7 ? 0.7 : 0.3, out) && ((out.hit as unknown) === 'building' || (out as { tall?: boolean }).tall)) return true; } return false; };
  const q3 = new THREE.Vector3(), a3 = new THREE.Vector3(), lb = new THREE.Vector3(), portrait = () => cam.aspect < 0.8;
  const self: Cam = {
    yaw: 0, reverse: false, fix: null, get flying() { return flyT > 0; },
    shake(k) { trauma = Math.min(1, trauma + k); }, glance(x, y, z, s) { gl.set(x, y, z); glT = s; }, face(x, z) { turnTo.set(x, 0, z); turnT = 0.1; }, snap() { first = true; oy = op = 0; },
    fly(s) { titleT = -1; flyT = flyN = s; flyP.copy(cam.position); cam.getWorldDirection(t0); flyA.copy(cam.position).addScaledVector(t0, 300); },
    update(dt) {
      if (self.fix) { const f = self.fix; cam.position.set(f[0], f[1], f[2]); cam.lookAt(f[3], f[4], f[5]); cam.fov = f[6] ?? 55; cam.updateProjectionMatrix(); return; }
      const b = g.bus, i = g.input; trauma = Math.max(0, trauma - dt * 1.7); glT = Math.max(0, glT - dt); const sh = trauma * trauma;
      if (view !== g.view) { view = g.view; first = true; oy = 0; op = 0; }
      const lx = i.lookX, ly = i.lookY; if (Math.abs(lx) + Math.abs(ly) > 0.0005) idle = 0; else idle += dt;
      if (g.mode === 'title') { // down from the sky over the city to the bus at the kerb, then a slow look around it
        if (first || titleT < 0) titleT = (first && g.time > 5) || g.save.going ? 9 : 0; first = false; titleT += dt; const u = clamp(titleT / 11, 0, 1), k = 1 - (1 - u) ** 3, tall = b.spec.decks === 2 ? 1.2 : 0, sway = Math.sin((titleT - 8) * 0.09), a = b.heading - 0.5 + sway * 0.34 + (1 - k) * 2.1, R = 13.5 + tall * 3 + (portrait() ? 9 : 0) + (1 - k) * 230, y = 1.25 + tall * 0.4 + (1 - k) * (1 - k) * 150 + (1 + sway) * 0.35;
        let near = R; if (titleT > 8.9) for (let r = 7; r <= R; r += 1.5) if (g.world.pushOut(b.x + Math.sin(a) * r, b.z + Math.cos(a) * r, b.y + y - 0.6, 0.6, out) && (out.hit as unknown) === 'building') { near = Math.max(7.5, r - 1.5); break; } // a shift put away between houses: do not look out of a wall
        const cx = b.x + Math.sin(a) * near, cz = b.z + Math.cos(a) * near; let over = 0; // what drives by must not go through the picture: look over its roof
        if (k > 0.97) for (const o of g.traffic.cars) { const dx = cx - o.x, dz = cz - o.z, sn = Math.sin(o.heading), cs = Math.cos(o.heading), f = dx * sn + dz * cs, hl = o.h.length / 2; if (Math.abs(dx * cs - dz * sn) < o.h.width / 2 + 1 && f > -hl - 1.5 && f < hl + 2 + Math.max(0, o.speed) * 1.7 && Math.abs(o.h.y - b.y) < 3) over = Math.max(over, o.h.height + 0.9 - y); }
        lift = damp(lift, Math.max(0, over), over > lift ? 3.2 : 0.9, dt); wantP.set(cx, b.y + y + lift, cz); wantA.set(b.x + Math.sin(b.heading) * 1.5, b.y + 2.1 + tall + (portrait() ? 0.4 : 0) + (1 - k) * 12, b.z + Math.cos(b.heading) * 1.5); cam.position.copy(wantP); cam.lookAt(wantA); fov = portrait() ? 50 : 40; pos.copy(wantP); at.copy(wantA); self.yaw = Math.atan2(wantA.x - wantP.x, wantA.z - wantP.z);
      } else if (g.view === 'cockpit') {
        oy = clamp(oy - lx, -2.3, 2.3); op = clamp(op + ly, -0.9, 0.6); if (idle > 1.1 && Math.abs(b.speed) > 1) { oy = damp(oy, 0, 3.5, dt); op = damp(op, 0, 3.5, dt); }
        head = damp(head, clamp(b.steer * 0.55, -0.35, 0.35), 3, dt); kick = damp(kick, clamp(-b.acc * 0.012, -0.06, 0.08), 6, dt); const [ex, ey, ez] = b.spec.eye; b.model.group.updateMatrixWorld(); cam.position.set(ex + clamp(-b.lat * 0.012, -0.05, 0.05), ey + (Math.random() - 0.5) * 0.012 * sh, ez + kick).applyMatrix4(b.model.group.matrixWorld);
        e.set(-(COCKPIT_PITCH + op), Math.PI + 0, 0); e.x = COCKPIT_PITCH + op; e.y = Math.PI + head + oy; e.z = (Math.random() - 0.5) * 0.05 * sh; q.setFromEuler(e); b.model.group.getWorldQuaternion(cam.quaternion); cam.quaternion.multiply(q); fov = damp(fov, portrait() ? 82 : 66 + Math.min(8, Math.abs(b.speed) * 0.35), 4, dt); pos.copy(cam.position); self.yaw = b.heading + head + oy; first = false;
      } else if (g.view === 'walk') {
        const m = g.me; if (first) { self.yaw = m.heading; op = -0.16; } self.yaw = wrap(self.yaw - lx); op = clamp(op + ly, -1.1, 0.75); if (turnT > 0) { turnT -= dt; if (idle > 0.35) { const k = 1 - Math.exp(-4.5 * dt); self.yaw = wrap(self.yaw + wrap(Math.atan2(turnTo.x - m.x, turnTo.z - m.z) - self.yaw) * k); op += (-0.05 - op) * k; } } if (g.input.device !== 'keys' && idle > 2 && m.speed > 1) self.yaw += clamp(wrap(m.heading - self.yaw), -1, 1) * dt * 0.9; back = damp(back, portrait() ? 4.6 : 3.9, 5, dt);
        t0.set(m.x, m.y + 1.62, m.z); const cp = Math.cos(op), dir = wantP.set(-Math.sin(self.yaw) * cp, -Math.sin(op), -Math.cos(self.yaw) * cp); let R = back; const S = b.spec, inBus = (x: number, z: number, side: number, nose: number) => { b.toLocal(x, z, lb); return Math.abs(lb.x) < S.width / 2 + side && lb.z < S.wheelbase / 2 + S.frontOverhang + nose && lb.z > -S.wheelbase / 2 - S.rearOverhang - 0.3; }, by = Math.abs(m.x - b.x) + Math.abs(m.z - b.z) < 24, tight = by && inBus(m.x, m.z, 0.5, 0.9); // the own bus counts as a wall, mirrors and all
        for (let k = 1; k <= 8; k++) { const r = (back * k) / 8, x = t0.x + dir.x * r, z = t0.z + dir.z * r; if (by && t0.y + dir.y * r < b.y + (S.decks === 2 ? 4.6 : 3.4) && inBus(x - Math.cos(self.yaw) * 0.42, z + Math.sin(self.yaw) * 0.42, tight ? 0.12 : 0.5, tight ? 0.12 : 0.9)) { R = Math.max(0.9, r - back / 8); break; }
          if (g.world.pushOut(x, z, t0.y + dir.y * r - 0.6, 0.22, out) && ((out.hit as unknown) === 'building' || (out as { tall?: boolean }).tall)) { R = Math.max(0.9, r - back / 8); break; } }
        const rx = -Math.cos(self.yaw), rz = Math.sin(self.yaw); pos.set(t0.x + dir.x * R + rx * 0.42, Math.max(g.world.groundY(t0.x, t0.z, m.y) + 0.3, t0.y + dir.y * R + 0.12), t0.z + dir.z * R + rz * 0.42); if (first) cam.position.copy(pos); else cam.position.lerp(pos, 1 - Math.exp(-22 * dt)); bob += m.speed * dt * 2.2; at.set(cam.position.x - dir.x * 10, cam.position.y - dir.y * 10, cam.position.z - dir.z * 10); cam.lookAt(at); fov = damp(fov, (portrait() ? 68 : 60) + clamp(m.speed - 4, 0, 4.5) * 2, 4, dt); first = false;
      } else {
        const S = b.spec, tall = S.decks === 2 ? 1.5 : 0; oy = wrap(oy - lx); op = clamp(op - ly, -0.35, 0.85); if (idle > 1.4 && Math.abs(b.speed) > 1.2) { oy = damp(oy, 0, 2.2, dt); op = damp(op, 0, 2.2, dt); }
        const doorOpen = b.doorF > 0.3 && Math.abs(b.speed) < 0.5 && idle > 0.6; door = clamp(door + (doorOpen ? dt / 1.15 : -dt / 0.85), 0, 1); const dk = door * door * (3 - 2 * door); self.reverse = b.speed < -0.8;
        head = first ? b.heading : head + clamp(wrap(b.heading - head), -1.2, 1.2) * (1 - Math.exp(-(2.4 + Math.min(3, Math.abs(b.speed) * 0.18)) * dt)); const yaw = head + oy; self.yaw = yaw;
        const v = Math.max(0, b.speed), D = (portrait() ? 19 : 14.6) + tall + v * 0.16, H = (portrait() ? 8.6 : 5.9) + tall + v * 0.02, ph = op, dist = D * Math.cos(ph), hy = H + Math.sin(ph) * 13;
        wantP.set(b.x - Math.sin(yaw) * dist, b.y + Math.max(1.2, hy), b.z - Math.cos(yaw) * dist); const ah = 3.4 + v * 0.34; wantA.set(b.x + Math.sin(head) * ah, b.y + 2.4 + tall * 0.5, b.z + Math.cos(head) * ah);
        // walls between bus and camera: come closer
        let k = 1; for (let j = 3; j <= 8; j++) { const u = j / 8, x = b.x + (wantP.x - b.x) * u, z = b.z + (wantP.z - b.z) * u; if (g.world.pushOut(x, z, b.y + (wantP.y - b.y) * u - 1, 0.5, out) && (out.hit as unknown) === 'building') { k = Math.max(0.45, u - 0.12); break; } } { // a lorry right behind the bus must not fill the picture with its roof: a little closer and a good deal higher, over it
          const dx = wantP.x - b.x, dz = wantP.z - b.z, d = Math.hypot(dx, dz) || 1; let c = 1; for (const o of g.traffic.cars) { const ox = o.x - b.x, oz = o.z - b.z; if (ox * ox + oz * oz > 900 || Math.abs(o.h.y - b.y) > 3) continue; const al = (ox * dx + oz * dz) / d, si = Math.abs(ox * dz - oz * dx) / d, hl = o.h.length / 2; if (al < 6 || al - hl > d + 1.5 || si > o.h.width / 2 + 1.1) continue; c = Math.min(c, clamp((al - hl - 0.8) / d, 0.8, 1)); }
          squash = first ? c : damp(squash, c, c < squash ? 4 : 1.6, dt); if (squash < 0.99) { wantP.x = b.x + dx * squash; wantP.z = b.z + dz * squash; wantP.y += (1 - squash) * 14; } }
        rise = clamp(rise + (g.happen.spot ? dt / 1.6 : -dt / 2.2), 0, 1); if (rise > 0) { const u = rise * rise * (3 - 2 * rise); wantP.x = b.x + (wantP.x - b.x) * (1 - 0.24 * u); wantP.z = b.z + (wantP.z - b.z) * (1 - 0.24 * u); const s = g.happen.spot; high = damp(high, s ? clamp((36 - Math.hypot(s.x - b.x, s.z - b.z)) / 16, 0, 1) : 0, 1.8, dt); wantP.y += (2.6 + 4.6 * high) * u; } else high = 0; // over the roof: the nearest 30 m of road are behind the bus otherwise
        if (k < 1) { wantP.x = b.x + (wantP.x - b.x) * k; wantP.z = b.z + (wantP.z - b.z) * k; wantP.y += (1 - k) * 5; }
        for (let j = 3; j <= 8; j++) { const u = j / 7, y = g.world.roofY(b.x + (wantP.x - b.x) * u, b.z + (wantP.z - b.z) * u, b.y + 4); if (y < 40) wantP.y = Math.min(wantP.y, Math.max(b.y + 3.4 + tall * 0.6, y - 2.2)); } // under a viaduct the camera stays under it too
        if (first) { pos.copy(wantP); at.copy(wantA); } else { pos.x = damp(pos.x, wantP.x, 9, dt); pos.z = damp(pos.z, wantP.z, 9, dt); pos.y = damp(pos.y, wantP.y, 5, dt); at.lerp(wantA, 1 - Math.exp(-11 * dt)); } first = false; cam.position.copy(pos); t0.copy(at);
        // doors open: over the roof to the front kerb corner, where faces, both doors, the queue and anybody running can be seen
        if (doorOpen && door < 0.05) { const far = portrait() ? 1.35 : 1; seat = 0; while (seat < SEATS.length && blind(seat, far, tall)) seat++; }
        if (dk > 0 && SEATS[seat]) { const far = portrait() ? 1.35 : 1, s = SEATS[seat]; b.toWorld(s[0] * far, s[1] + tall * 0.6, s[2] * far, q3); b.toWorld(1.5, 1.2 + tall * 0.3, 2.8, a3); cam.position.lerp(q3, dk); cam.position.y += Math.sin(dk * Math.PI) * (3.2 + tall); t0.lerp(a3, Math.min(1, dk * 1.15)); }
        // something going on ahead and the bus is waiting for it: over the nose of the bus, higher than any lorry, so that nothing is in front of it
        const spot = dk < 0.01 && idle > 0.8 ? g.happen.spot : null; if (spot) sp.set(spot.x, g.world.groundY(spot.x, spot.z, b.y) + 0.9, spot.z); looks = !!spot && b.speed < (looks ? 3.5 : 1.2); show = clamp(show + (looks ? dt / 1.1 : -dt / 0.8), 0, 1);
        if (show > 0) { const u = show * show * (3 - 2 * show); b.toWorld(-0.7, 5.7 + tall, 1.2 + clamp(12.5 - Math.hypot(sp.x - b.x, sp.z - b.z), 0, 3.5), q3); if (!g.world.pushOut(q3.x, q3.z, q3.y - 1, 0.6, out)) cam.position.lerp(q3, u); t0.lerp(sp, u * 0.8); }
        if (glT > 0) t0.lerp(gl, Math.min(0.6, glT)); cam.lookAt(t0); fov = damp(fov, (portrait() ? 66 : 54) + v * 0.55 - dk * 4, 3, dt);
        if (sh > 0.001) { cam.position.x += (Math.random() - 0.5) * sh * 0.9; cam.position.y += (Math.random() - 0.5) * sh * 0.7; cam.rotateZ((Math.random() - 0.5) * sh * 0.05); }
      }
      if (flyT > 0) { flyT = Math.max(0, flyT - dt); const u = 1 - flyT / flyN, k = u * u * (3 - 2 * u), kk = k * k * (3 - 2 * k); wantP.copy(cam.position); cam.getWorldDirection(wantA).multiplyScalar(30).add(wantP); cam.position.lerpVectors(flyP, wantP, kk); cam.position.y += Math.sin(kk * Math.PI) * 8; t0.lerpVectors(flyA, wantA, Math.min(1, kk * 1.6)); cam.lookAt(t0); }
      const see = g.view === 'chase' && g.mode === 'drive' && flyT <= 0; if (see) { cam.updateMatrixWorld(); a3.set(b.x, b.y + 1.5, b.z).applyMatrix4(cam.matrixWorldInverse); uSee.value.set(a3.x, a3.y, a3.z, 1); } else uSee.value.w = 0;
      if (Math.abs(cam.fov - fov) > 0.02) { cam.fov = fov; cam.updateProjectionMatrix(); }
    },
  };
  return self;
}

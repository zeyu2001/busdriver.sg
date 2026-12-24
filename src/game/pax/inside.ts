// Ways through the bus, in the bus's own frame (x left, z forward, y over the road): door, card reader, aisle, stairs, seats, places to stand.
import type { BusModel } from '../../actors/busModel';
import { DOORS, RETRO_DOORS, BUS } from '../../actors/specs';

export interface Spot { x: number; y: number; z: number; hd: number }
export interface Inside {
  model: BusModel; fz: number; rz: number; /** Where one stands to tap. */ tap: Spot;
  seats: Spot[]; /** No room for legs here: right over a wheel, toes would show in the arch. */ wheel: boolean[]; stands: Spot[]; up: number /* floor of the upper deck, 99 = none */;
  floor(z: number): number;
  /** Append the way from one point inside to another, x y z triples. The way to a seat ends in its leg room. */
  way(x: number, y: number, z: number, to: Spot, out: number[]): void;
  /** Where the k-th person waits for the rear door; side 1 = came from the front half. */
  exit(k: number, side: 1 | -1, q: number, o: Spot): Spot;
}
const LEG = 0.3; // from the middle of a cushion to the feet of somebody standing up from it

export function createInside(model: BusModel): Inside {
  const retro = model.kind === 'retro', dbl = model.kind === 'double', D = retro ? RETRO_DOORS : DOORS, fz = D.front.z, rz = D.rear.z, up = dbl ? 2.46 : 99;
  // Low floor in front, two steps up behind the rear door; the old bus is flat and high.
  const floor = retro ? () => 0.78 : (z: number) => (z > -1.72 ? 0.38 : z > -2 ? 0.53 : 0.72);
  // Elbows stay off the window; toes stay out of the front wheel box.
  const box = model.kind === 'retro' ? 2 : 2.3, seats = model.seats.map((p) => ({ x: Math.abs(p.x) > 0.8 ? Math.sign(p.x) * (Math.abs(p.x) - 0.07) : p.x, y: p.y, z: p.y < 2 && p.z < box && p.z > box - 0.6 ? p.z - 0.1 : p.z, hd: 0 }));
  const half = BUS[model.kind].wheelbase / 2, axles = dbl ? [half, -half, -half - 1.34] : [half, -half], wheel = seats.map((s) => s.y < 2 && Math.abs(s.x) > 0.7 && axles.some((a) => s.z + 0.5 > a - 0.585 && s.z + 0.3 < a + 0.585));
  // People stand with their back to the aisle, so others can pass, and leave the rear doorway free. Middle of the bus fills first.
  const stands = model.standing.map((p, i) => { const door = p.x > 0.4, s = door || (p.x === 0 ? i % 2 : p.x > 0) ? 1 : -1, z = door ? rz + Math.sign(p.z - rz) * 0.66 : p.z; return { x: door ? 0.66 : s * 0.19, y: p.y, z, hd: s * (1.57 - 0.3 * Math.sin(i * 2.4)) }; }).sort((a, b) => Math.abs(a.z - rz) - Math.abs(b.z - rz));
  const along = (y: number, z0: number, z1: number, out: number[]) => { // down the aisle, with the steps behind the rear door
    if (y < 2 && !retro) { const a = -1.66, b = -2.08; if (z0 > a && z1 < a) out.push(0, floor(a), a); if ((z0 > b && z1 < b)) out.push(0, floor(b), b); if (z0 < b && z1 > b) out.push(0, floor(b), b); if (z0 < a && z1 > a) out.push(0, floor(a), a); }
    out.push(0, y > 2 ? y : floor(z1), z1);
  };
  const inside: Inside = {
    model, fz, rz, up, floor, seats, wheel, stands, tap: { x: 0.66, y: retro ? 0.78 : 0.38, z: fz - 0.1, hd: -2 },
    way(x, y, z, to, out) {
      const high = y > 2, goHigh = to.y > 2; let cz = z;
      if (!high && z > 3.02 && x > 0.05) { if (z > fz - 0.55) out.push(0.2, floor(z), fz - 0.6); out.push(0.2, floor(z), fz - 1.1); cz = 3; out.push(0, floor(cz), cz); } // past the cab
      else if (Math.abs(x) > 0.36) { cz = !high && Math.abs(z - rz) < 0.72 && x > 0 ? rz : z + (Math.abs(x) > 0.4 && x !== 0.66 ? LEG : 0); if (cz !== z) out.push(x, y, cz); out.push(0, y, cz); }
      if (high !== goHigh) { // the stairs climb forwards on the driver's side
        const lo = -0.1, hi = 2.5; if (goHigh) { along(y, cz, lo, out); out.push(-0.86, floor(lo), lo, -0.86, floor(lo), 0.12, -0.86, up, 2.33, -0.86, up, hi, 0, up, hi); cz = hi; } else { along(y, cz, hi, out); out.push(-0.86, up, hi, -0.86, up, 2.33, -0.86, floor(lo), 0.12, -0.86, floor(lo), lo, 0, floor(lo), lo); cz = lo; }
      }
      if (Math.abs(to.x) > 0.36) { const door = !goHigh && to.x > 0 && Math.abs(to.z - rz) < 0.72, tz = door ? rz : to.z + LEG; along(to.y, cz, tz, out); out.push(to.x, to.y, tz); if (door && tz !== to.z) out.push(to.x, to.y, to.z); }
      else { along(to.y, cz, to.z, out); if (to.x) out.push(to.x, to.y, to.z); }
    },
    exit(k, side, q, o) { if (k < 2) { o.x = k ? 0.32 : 0.84; o.z = rz; } else { o.x = 0; o.z = rz + side * (0.5 + 0.5 * q); } o.y = floor(o.z); o.hd = k < 2 ? 1.57 : side > 0 ? Math.PI : 0; return o; },
  };
  return inside;
}

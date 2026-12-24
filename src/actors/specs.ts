// Bus dimensions. Owned by the lead; both the exterior and the cockpit agent build to these numbers.
import type { BusKind, BusSpec } from '../core/types';
// Origin of every bus model: on the ground, on the centre line, midway between the axles. Faces +Z. Left (kerb, doors) is +X, driver sits at -X.
// Front axle z = +wheelbase/2, rear axle z = -wheelbase/2. eye = driver's eye.
export const BUS: Record<BusKind, BusSpec> = {
  single: { id: 'single', label: 'Single-decker', length: 12.0, width: 2.5, height: 3.05, wheelbase: 5.9, frontOverhang: 2.7, rearOverhang: 3.4, wheelR: 0.48, decks: 1, seats: 34, stand: 50, mass: 12000, eye: [-0.62, 2.18, 4.65] },
  double: { id: 'double', label: 'Double-decker', length: 12.0, width: 2.5, height: 4.4, wheelbase: 5.9, frontOverhang: 2.7, rearOverhang: 3.4, wheelR: 0.48, decks: 2, seats: 80, stand: 50, mass: 17000, eye: [-0.62, 2.18, 4.65] },
  retro: { id: 'retro', label: 'The 1980s one', length: 10.6, width: 2.45, height: 2.95, wheelbase: 5.3, frontOverhang: 2.35, rearOverhang: 2.95, wheelR: 0.48, decks: 1, seats: 40, stand: 25, mass: 9500, eye: [-0.62, 2.12, 4.1] },
};
// Door openings on the +X side, z centre and width.
export const DOORS = { front: { z: 4.55, w: 1.25 }, rear: { z: -0.35, w: 1.35 } };
export const RETRO_DOORS = { front: { z: 4.0, w: 1.1 }, rear: { z: -0.3, w: 1.1 } };

// The opening films of the title screen: one per service, three shots each. intro.ts plays them.
// Metres. Places are x (east) and z (south). `bus` = where on the line of the route the bus is when the shot begins, and its speed in m/s.
export type V3 = [number, number, number];
export interface Shot {
  t: number; fov: [number, number]; bus?: [number, number];
  /** Round a place: distance, compass angle of the camera seen from there (0 = south, PI/2 = east) and height, each from .. to; y = height looked at. */
  orbit?: { at: [number, number]; y: number; R: [number, number]; a: [number, number]; h: [number, number] };
  /** With the bus: kerb side, up, ahead. */
  ride?: { from: V3; to: V3; look: V3 };
  /** Standing by the road while the bus goes past: metres ahead of where it starts, metres to the kerb side (minus = across the road), height. */
  pass?: { ahead: number; side: number; up: number };
}
export interface Film { weather?: 'drizzle' | 'cloudy'; /** Not the hour at which the shift begins. */ hour?: number; shots: [Shot, ...Shot[]] }
const P = Math.PI;
export const FILMS: Record<string, Film> = {
  106: { shots: [
    { t: 7, fov: [46, 40], bus: [330, 8], orbit: { at: [-2224, -1220], y: 34, R: [165, 142], a: [P * 1.14, P * 0.98], h: [58, 36] } },
    { t: 6, fov: [44, 50], bus: [520, 9], ride: { from: [-4.6, 1.5, 13], to: [-5.2, 2.6, 17], look: [0, 2.2, 0] } },
    { t: 6.5, fov: [40, 34], bus: [1010, 10], pass: { ahead: 46, side: -11, up: 1.5 } } ] },
  147: { shots: [
    { t: 7, fov: [46, 42], bus: [1300, 7], orbit: { at: [-434, 257], y: 12, R: [152, 136], a: [-P * 0.29, -P * 0.18], h: [24, 13] } },
    { t: 6, fov: [52, 46], bus: [1420, 9], ride: { from: [5.5, 7.5, -15], to: [-2, 5, -12], look: [0, 3, 14] } },
    { t: 6.5, fov: [40, 34], bus: [2140, 9], pass: { ahead: 44, side: -11, up: 1.6 } } ] },
  36: { shots: [
    { t: 7.5, fov: [44, 40], bus: [780, 8], orbit: { at: [360, 350], y: 16, R: [230, 190], a: [-P * 0.86, -P * 0.72], h: [62, 40] } },
    { t: 6, fov: [44, 50], bus: [470, 10], ride: { from: [-7.5, 1.2, 9], to: [-4.6, 3.2, 16], look: [0, 2.2, 0] } },
    { t: 6.5, fov: [42, 36], bus: [1310, 9], pass: { ahead: 44, side: 5, up: 2.5 } } ] },
  67: { hour: 18.4, shots: [
    { t: 7, fov: [44, 38], bus: [1870, 6], orbit: { at: [36, -1643], y: 10, R: [45, 40], a: [P * 0.64, P * 0.57], h: [13, 9] } },
    { t: 6, fov: [50, 44], bus: [1560, 7], ride: { from: [-6, 6.5, -14], to: [2, 4.4, -12], look: [0, 2.6, 14] } },
    { t: 6.5, fov: [40, 34], bus: [1720, 8], pass: { ahead: 42, side: 4.6, up: 2.4 } } ] },
  133: { shots: [
    { t: 8, fov: [40, 36], orbit: { at: [900, 960], y: 82, R: [780, 690], a: [-P * 0.66, -P * 0.56], h: [26, 60] } },
    { t: 6, fov: [44, 50], bus: [3420, 10], ride: { from: [-5.4, 1.5, 13], to: [-6, 3.4, 19], look: [0, 2.2, 0] } },
    { t: 6.5, fov: [48, 42], bus: [3700, 11], pass: { ahead: 48, side: 5, up: 2.7 } } ] },
  16: { hour: 7.9, shots: [
    { t: 7, fov: [44, 40], bus: [800, 7], orbit: { at: [-2177, 900], y: 9, R: [132, 112], a: [-P * 0.15, -P * 0.3], h: [34, 20] } },
    { t: 6, fov: [50, 46], bus: [900, 8], ride: { from: [-3.4, 4.6, 19], to: [-5.4, 1.6, 12], look: [0, 2.2, 0] } },
    { t: 6.5, fov: [40, 34], bus: [1840, 9], pass: { ahead: 44, side: -11, up: 1.5 } } ] },
  100: { shots: [
    { t: 7, fov: [42, 36], orbit: { at: [777, -1021], y: 20, R: [96, 78], a: [P * 0.94, P * 0.74], h: [34, 16] } },
    { t: 6, fov: [44, 50], bus: [930, 9], ride: { from: [-4.8, 1.4, 12.5], to: [-5.6, 3, 18], look: [0, 2.4, 0] } },
    { t: 7.5, fov: [46, 42], bus: [2440, 10], orbit: { at: [290, 690], y: 14, R: [190, 160], a: [P * 0.86, P * 0.7], h: [9, 24] } } ] },
  170: { weather: 'drizzle', shots: [
    { t: 7, fov: [46, 42], bus: [400, 6], orbit: { at: [192, -1265], y: 11, R: [66, 58], a: [P * 0.14, P * 0.33], h: [17, 13] } },
    { t: 6, fov: [44, 50], bus: [1500, 9], ride: { from: [-5, 1.3, 12], to: [-5.6, 2.4, 17], look: [0, 2.2, 0] } },
    { t: 6.5, fov: [40, 34], bus: [2360, 9], pass: { ahead: 44, side: 4.8, up: 2.4 } } ] },
};

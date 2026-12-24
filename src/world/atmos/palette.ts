// Sun and moon positions for Singapore, and the colours of light for every sun height.
import * as THREE from 'three';

const LAT = 1.3 * Math.PI / 180;
/** Hour 0..24 to a direction (+x east, +y up, +z south). Sun passes a little south of overhead so noon shadows keep a side. */
function heaven(hour: number, noon: number, decl: number, out: THREE.Vector3) {
  const H = ((hour - noon) / 24) * Math.PI * 2, d = decl * Math.PI / 180;
  return out.set(-Math.cos(d) * Math.sin(H), Math.sin(LAT) * Math.sin(d) + Math.cos(LAT) * Math.cos(d) * Math.cos(H), -(Math.cos(LAT) * Math.sin(d) - Math.sin(LAT) * Math.cos(d) * Math.cos(H))).normalize();
}
export const sunAt = (h: number, out: THREE.Vector3) => heaven(h, 13.05, -18, out);
export const moonAt = (h: number, out: THREE.Vector3) => heaven(h, 0.6, 12, out);

/** Linear colours. Sky values are radiance; sun is what a DirectionalLight takes (radiance of a white wall = sun / PI). */
export interface Tones { zenith: number[]; haze: number[]; hazeSun: number[]; band: number[]; sun: number[]; cloudSun: number[]; cloudTop: number[]; cloudBase: number[] }
type Key = [number, Tones];
const K: Key[] = [
  [-16, { zenith: [.0075, .0120, .0300], haze: [.066, .055, .056], hazeSun: [.070, .056, .055], band: [0, 0, 0], sun: [0, 0, 0], cloudSun: [.010, .012, .018], cloudTop: [.020, .021, .031], cloudBase: [.074, .058, .048] }],
  [-9.5, { zenith: [.0090, .0165, .0480], haze: [.066, .058, .072], hazeSun: [.095, .066, .078], band: [.004, .002, .006], sun: [0, 0, 0], cloudSun: [.022, .014, .024], cloudTop: [.024, .027, .046], cloudBase: [.068, .055, .052] }],
  [-5, { zenith: [.017, .036, .125], haze: [.085, .080, .145], hazeSun: [.46, .19, .155], band: [.070, .022, .055], sun: [0, 0, 0], cloudSun: [.42, .13, .17], cloudTop: [.060, .066, .125], cloudBase: [.075, .064, .095] }],
  [-2, { zenith: [.034, .078, .240], haze: [.20, .182, .258], hazeSun: [1.15, .45, .20], band: [.24, .085, .13], sun: [0, 0, 0], cloudSun: [1.25, .40, .28], cloudTop: [.15, .15, .25], cloudBase: [.15, .12, .17] }],
  [1.5, { zenith: [.055, .125, .345], haze: [.42, .365, .40], hazeSun: [1.65, .80, .30], band: [.25, .10, .11], sun: [1.6, .60, .20], cloudSun: [1.75, .78, .40], cloudTop: [.27, .27, .38], cloudBase: [.24, .20, .25] }],
  [6, { zenith: [.066, .160, .430], haze: [.56, .54, .58], hazeSun: [1.45, .95, .50], band: [.09, .045, .03], sun: [3.3, 1.75, .74], cloudSun: [1.85, 1.15, .66], cloudTop: [.38, .42, .54], cloudBase: [.30, .29, .34] }],
  [16, { zenith: [.056, .185, .470], haze: [.60, .67, .75], hazeSun: [1.10, 1.00, .80], band: [0, 0, 0], sun: [4.9, 3.45, 1.95], cloudSun: [1.60, 1.30, .96], cloudTop: [.45, .54, .68], cloudBase: [.34, .37, .43] }],
  [38, { zenith: [.046, .178, .470], haze: [.60, .72, .83], hazeSun: [.92, .95, .92], band: [0, 0, 0], sun: [5.5, 4.7, 3.5], cloudSun: [1.46, 1.37, 1.23], cloudTop: [.48, .58, .72], cloudBase: [.36, .41, .48] }],
  [72, { zenith: [.040, .165, .450], haze: [.60, .74, .86], hazeSun: [.84, .92, .94], band: [0, 0, 0], sun: [5.7, 5.2, 4.35], cloudSun: [1.45, 1.40, 1.30], cloudTop: [.50, .60, .74], cloudBase: [.37, .42, .50] }],
];
const names = ['zenith', 'haze', 'hazeSun', 'band', 'sun', 'cloudSun', 'cloudTop', 'cloudBase'] as const;
export type ToneName = (typeof names)[number];
export function tones(elevDeg: number, out: Record<ToneName, THREE.Vector3>) {
  let i = 0; while (i < K.length - 2 && elevDeg > K[i + 1][0]) i++;
  const [e0, a] = K[i], [e1, b] = K[i + 1], t = THREE.MathUtils.clamp((elevDeg - e0) / (e1 - e0), 0, 1);
  for (const n of names) out[n].set(a[n][0] + (b[n][0] - a[n][0]) * t, a[n][1] + (b[n][1] - a[n][1]) * t, a[n][2] + (b[n][2] - a[n][2]) * t);
  return out;
}
export const newTones = () => Object.fromEntries(names.map((n) => [n, new THREE.Vector3()])) as Record<ToneName, THREE.Vector3>;

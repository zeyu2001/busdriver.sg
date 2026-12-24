// Who is out on the street, where and when, how fast they walk, whom they walk with and whose voice they have.
import type { PedKind, SpeakerKind } from '../../core/types';
import { LINES, type Situation } from '../lines';

export type Quarter = 'mall' | 'cbd' | 'india' | 'china' | 'malay' | 'heart' | 'quay' | 'bay' | 'park' | 'edu';
const Q: Record<Quarter, string[]> = {
  mall: ['Orchard', 'Somerset', 'Dhoby Ghaut', 'Marina Centre', 'Bugis', 'HarbourFront', 'Novena'], cbd: ['Raffles Place', 'Shenton Way', 'Tanjong Pagar', 'Marina South'], india: ['Little India', 'Farrer Park'], china: ['Chinatown'], malay: ['Kampong Glam'],
  quay: ['Clarke Quay', 'Boat Quay', 'Robertson Quay', 'Duxton'], bay: ['Esplanade', 'Marina Bay', 'Bayfront', 'City Hall'], park: ['Fort Canning', 'Gardens by the Bay', 'Mount Faber'], edu: ['Bras Basah'], heart: [],
};
const OF = new Map<string, Quarter>(); for (const q of Object.keys(Q) as Quarter[]) for (const n of Q[q]) OF.set(n, q);
export const quarterOf = (district: string): Quarter => OF.get(district) ?? 'heart';

/** How full the pavements are, 0..1, at these hours. */
const HOURS = [0, 3, 6, 8, 10, 12.5, 15, 18, 20, 22, 24];
const BUSY: Record<Quarter, number[]> = {
  mall: [0.2, 0.05, 0.12, 0.6, 0.75, 0.95, 1, 1, 1, 0.75, 0.2], cbd: [0.05, 0.03, 0.15, 1, 0.55, 1, 0.5, 0.95, 0.22, 0.09, 0.05], india: [0.45, 0.08, 0.2, 0.65, 0.8, 0.9, 0.9, 1, 1, 0.9, 0.45], china: [0.3, 0.06, 0.25, 0.7, 0.85, 1, 0.9, 1, 1, 0.75, 0.3], malay: [0.45, 0.05, 0.1, 0.4, 0.6, 0.9, 0.9, 0.9, 1, 0.9, 0.45],
  heart: [0.1, 0.04, 0.35, 0.75, 0.6, 0.65, 0.5, 0.8, 0.6, 0.3, 0.1], quay: [0.75, 0.1, 0.1, 0.4, 0.4, 0.65, 0.5, 0.85, 1, 1, 0.75], bay: [0.15, 0.04, 0.25, 0.5, 0.6, 0.75, 0.8, 1, 1, 0.6, 0.15], park: [0.04, 0.02, 0.45, 0.6, 0.35, 0.3, 0.4, 0.8, 0.5, 0.2, 0.04], edu: [0.1, 0.03, 0.15, 0.85, 0.7, 0.9, 0.8, 0.9, 0.65, 0.35, 0.1],
};
export function busy(q: Quarter, hour: number): number { const b = BUSY[q]; let i = 0; while (i < HOURS.length - 2 && hour > HOURS[i + 1]) i++; const u = (hour - HOURS[i]) / (HOURS[i + 1] - HOURS[i]); return b[i] + (b[i + 1] - b[i]) * u; }

type Mix = Partial<Record<PedKind, number>>;
const MIX: Record<Quarter, Mix> = {
  mall: { student_f: 13, student_m: 10, office_f: 11, office_m: 7, tourist: 16, auntie: 9, uncle: 6, makcik: 5, pakcik: 3, akka: 5, anneh: 5, nsf: 4, rider: 3, worker: 1, police: 0.6 },
  cbd: { office_m: 30, office_f: 30, uncle: 4, auntie: 5, rider: 5, tourist: 5, worker: 4, anneh: 3, akka: 3, makcik: 3, pakcik: 2, student_m: 2, student_f: 2, nsf: 1 },
  india: { anneh: 22, akka: 20, uncle: 8, auntie: 9, tourist: 12, worker: 7, makcik: 4, pakcik: 3, student_m: 5, student_f: 5, office_m: 4, office_f: 4, rider: 3, nsf: 2, police: 0.6 },
  china: { auntie: 20, uncle: 18, tourist: 20, office_m: 7, office_f: 8, makcik: 3, pakcik: 2, anneh: 4, akka: 4, student_m: 4, student_f: 4, rider: 3, worker: 2, nsf: 1.5, police: 0.4 },
  malay: { makcik: 14, pakcik: 12, tourist: 20, student_m: 8, student_f: 9, office_m: 5, office_f: 6, anneh: 5, akka: 4, uncle: 5, auntie: 5, rider: 3, worker: 2, nsf: 2 },
  heart: { uncle: 15, auntie: 18, makcik: 8, pakcik: 6, anneh: 6, akka: 6, student_m: 9, student_f: 9, office_m: 7, office_f: 8, nsf: 4, rider: 4, worker: 3, tourist: 2 },
  quay: { tourist: 20, office_m: 16, office_f: 16, student_m: 4, student_f: 5, uncle: 6, auntie: 5, anneh: 4, akka: 4, makcik: 3, pakcik: 3, rider: 4, worker: 2, police: 1.2 },
  bay: { tourist: 34, office_m: 9, office_f: 10, student_m: 6, student_f: 7, uncle: 5, auntie: 6, makcik: 4, pakcik: 3, akka: 4, anneh: 4, nsf: 1, worker: 2, rider: 1.5 },
  park: { tourist: 22, uncle: 14, auntie: 14, student_m: 7, student_f: 8, makcik: 6, pakcik: 5, anneh: 4, akka: 4, office_f: 4, office_m: 4, worker: 3 },
  edu: { student_m: 26, student_f: 28, office_m: 8, office_f: 9, tourist: 10, auntie: 5, uncle: 4, akka: 3, anneh: 3, makcik: 2, pakcik: 2, rider: 3, nsf: 2 },
};
const between = (h: number, a: number, b: number) => h >= a && h < b;
function when(k: PedKind, h: number): number {
  if (k === 'student_m' || k === 'student_f') return between(h, 6.3, 7.8) || between(h, 13.5, 19) ? 1.7 : between(h, 23, 24) || h < 5.5 ? 0.1 : 0.8;
  if (k === 'office_m' || k === 'office_f') return between(h, 7.3, 9.6) || between(h, 11.8, 14) || between(h, 17.5, 20) ? 1.4 : h > 22 || h < 6 ? 0.35 : 0.5;
  if (k === 'uncle' || k === 'auntie') return between(h, 5.5, 10) ? 1.4 : h > 23 || h < 5 ? 0.5 : 1; if (k === 'nsf') return between(h, 18, 23) ? 1.8 : 0.8; if (k === 'tourist') return h < 8 ? 0.3 : 1; if (k === 'worker') return between(h, 7, 20) ? 1 : 0.3; return 1;
}
export function pickFrom(m: Mix, r: number, w: (k: PedKind) => number = () => 1): PedKind { let t = 0; for (const k in m) t += m[k as PedKind]! * w(k as PedKind); t *= r; for (const k in m) { t -= m[k as PedKind]! * w(k as PedKind); if (t <= 0) return k as PedKind; } return 'uncle'; }
export const pickKind = (q: Quarter, hour: number, r: number): PedKind => pickFrom(MIX[q], r, (k) => when(k, hour));

/** People who come along with the first one. */
export function company(k: PedKind, hour: number, q: Quarter, rnd: () => number): PedKind[] {
  const r = rnd(), again = (n: number, a: PedKind, b: PedKind): PedKind[] => Array.from({ length: n }, () => (rnd() < 0.5 ? a : b));
  switch (k) {
    case 'student_m': case 'student_f': return r < 0.7 ? again(1 + Math.floor(rnd() * 3), k, rnd() < 0.5 ? 'student_m' : 'student_f') : [];
    case 'office_m': case 'office_f': return between(hour, 11.8, 14) ? (r < 0.5 ? again(3, 'office_m', 'office_f') : r < 0.7 ? again(1, 'office_m', 'office_f') : []) : r < 0.14 ? again(1, 'office_m', 'office_f') : [];
    case 'tourist': return r < 0.5 ? ['tourist'] : r < 0.7 ? ['tourist', 'tourist'] : r < 0.78 ? ['tourist', 'kid'] : [];
    case 'auntie': return r < 0.16 && between(hour, 6, 21.5) ? ['kid'] : r < 0.32 ? ['auntie'] : r < 0.42 ? ['uncle'] : [];
    case 'makcik': return r < 0.2 ? ['pakcik'] : r < 0.32 && hour < 21.5 ? ['kid'] : r < 0.45 ? ['makcik'] : [];
    case 'akka': return r < 0.2 && hour < 21.5 ? ['kid'] : r < 0.4 ? ['anneh'] : r < 0.5 ? ['akka'] : [];
    case 'anneh': return r < 0.2 ? ['anneh'] : r < 0.28 ? ['anneh', 'anneh'] : []; case 'worker': return r < 0.5 ? ['worker'] : r < 0.65 ? ['worker', 'worker'] : [];
    case 'nsf': return r < 0.35 ? ['nsf'] : []; case 'police': return ['police']; case 'uncle': return r < 0.1 ? ['uncle'] : r < 0.15 && q === 'heart' ? ['kid'] : []; default: return [];
  }
}
const PACE: Record<PedKind, [number, number]> = { uncle: [1, 1.2], auntie: [1, 1.25], pakcik: [1, 1.2], makcik: [1, 1.15], anneh: [1.1, 1.35], akka: [1.05, 1.25], student_m: [1.15, 1.45], student_f: [1.1, 1.4], nsf: [1.25, 1.45], office_m: [1.42, 1.6], office_f: [1.38, 1.6], tourist: [1, 1.15], rider: [1.3, 1.6], worker: [1.1, 1.35], kid: [1.1, 1.4], police: [1.1, 1.2], captain: [1.2, 1.4] };
export const pace = (k: PedKind, r: number) => PACE[k][0] + (PACE[k][1] - PACE[k][0]) * r;
const PHONES: Mix = { student_m: 0.4, student_f: 0.42, office_m: 0.3, office_f: 0.3, nsf: 0.4, tourist: 0.14, rider: 0.35, worker: 0.12, anneh: 0.1, akka: 0.1, uncle: 0.05, auntie: 0.06 };
export const phoneOdds = (k: PedKind) => PHONES[k] ?? 0;
const RAIN: Mix = { auntie: 0.9, makcik: 0.85, akka: 0.8, office_f: 0.75, office_m: 0.55, student_f: 0.6, student_m: 0.4, tourist: 0.4, uncle: 0.55, pakcik: 0.55, anneh: 0.45, kid: 0.6 }, SUN: Mix = { auntie: 0.35, makcik: 0.25, akka: 0.22, office_f: 0.12, tourist: 0.06 };
/** Carries an umbrella against the rain / against the sun. Soldiers in uniform do not. */
export const rainOdds = (k: PedKind) => RAIN[k] ?? 0, sunOdds = (k: PedKind) => SUN[k] ?? 0;

const VOICE: Record<PedKind, SpeakerKind[]> = { uncle: ['uncle'], auntie: ['auntie'], pakcik: ['pakcik', 'uncle'], makcik: ['makcik', 'auntie'], anneh: ['anneh', 'uncle'], akka: ['akka', 'auntie'], student_m: ['student_m'], student_f: ['student_f'], nsf: ['nsf', 'student_m'], office_m: ['office_m', 'student_m'], office_f: ['office_f', 'student_f'], tourist: ['tourist'], rider: ['rider', 'student_m'], worker: ['anneh', 'pakcik', 'uncle'], kid: ['ahboy'], police: ['police'], captain: ['uncle'] };
/** The voice of this person for a situation, or null when nobody like that has a line for it. */
export function voice(k: PedKind, sit: Situation): SpeakerKind | null { for (const v of VOICE[k]) if (LINES[sit].some((l) => l.who.includes(v))) return v; return null; }

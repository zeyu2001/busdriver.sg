// What a drink or a plate of rice does for the driving afterwards, and the lists others can hook into.
// Read `perk` from the shift, passengers and law code: every factor is 1 when nothing is active, so just multiply.
export interface Perk { id: string; name: string; /** seconds of driving left */ left: number; /** how fast comfort falls */ comfort: number; /** points earned */ points: number; /** how fast complaints are forgotten */ cool: number }
export const perk: Perk = { id: '', name: '', left: 0, comfort: 1, points: 1, cool: 1 };
export const PERK_SECONDS = 180;
export function givePerk(id: string, name: string, o: Partial<Pick<Perk, 'comfort' | 'points' | 'cool'>>) { Object.assign(perk, { id, name, left: PERK_SECONDS, comfort: 1, points: 1, cool: 1 }, o); }
export const endPerk = () => Object.assign(perk, { id: '', name: '', left: 0, comfort: 1, points: 1, cool: 1 });

type Hook = (id: string, name: string) => void;
/** Called with every drink bought (see DRINKS in stalls.ts for all ids). Push your own function. */
export const onDrink: Hook[] = [];
/** Called with every cat patted; id is fixed per place. */
export const onPat: Hook[] = [];
/** Called when an errand is finished; id is the kind of errand. */
export const onErrand: Hook[] = [];
export const tell = (l: Hook[], id: string, name: string) => l.forEach((f) => f(id, name));

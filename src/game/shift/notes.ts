// The two or three lines at the bottom of the ticket: what people will remember of this very shift.
export interface Tally {
  stops: number; /** dollars, taken from the pay */ fines: number; zai: number; steady: number; missed: string[]; leftEarly: string; reds: number; cars: number; walls: number; props: number; people: number; pavement: string; police: boolean; waited: string; left: string; shaves: number;
  brakeAt: string; brakeBy: number; turnAt: string; turnBy: number; late: number; idle: number; pax: number; comfort: number; onTime: number; grief: number; sacked: boolean; to: string;
}
export const blankTally = (): Tally => ({ stops: 0, fines: 0, zai: 0, steady: 0, missed: [], leftEarly: '', reds: 0, cars: 0, walls: 0, props: 0, people: 0, pavement: '', police: false, waited: '', left: '', shaves: 0, brakeAt: '', brakeBy: 0, turnAt: '', turnBy: 0, late: 0, idle: 0, pax: 0, comfort: 1, onTime: 0, grief: 0, sacked: false, to: '' });

const n = (k: number, one: string, many: string) => (k === 1 ? `One ${one}` : `${k} ${many}`);
export function shiftNotes(t: Tally, random: () => number): string[] {
  const all: [number, string[]][] = [], add = (when: boolean, weight: number, ...text: string[]) => { if (when) all.push([weight + random() * 2, text]); }, min = Math.round(t.late / 60), rest = Math.round(t.idle / 60);
  if (t.sacked) add(true, 99, 'Control sent another captain to finish the route. They brought their own cushion.', 'Your bus went back to the depot without you. It did not look back.');
  add(t.police, 12, 'You met the traffic police. Very polite, very expensive.', 'The traffic police now know you by name.');
  add(t.people > 0, 11, 'Somebody jumped clear and left one slipper behind. They want it back.', 'One pedestrian now walks to work the long way, away from your route.');
  add(t.missed.length === 1, 10, `${t.missed[0]} waited, waved, then walked.`, `People at ${t.missed[0]} waved. You did not wave back.`);
  add(t.missed.length > 1, 10, `${t.missed.length} stops never saw your doors open. ${t.missed[0]} wrote a letter.`);
  add(t.walls > 0, 8, `One wall near ${t.to} has a new shape. It was there first.`, 'You touched a building. The building did not move.');
  add(t.cars > 0, 9, n(t.cars, 'driver has your number plate, your photo and a lot to say.', 'drivers have your number plate and a group chat.'));
  add(t.reds > 0, 9, n(t.reds, 'red light. The camera got your good side.', 'red lights. The cameras got you from every side.'));
  add(!!t.pavement, 8, `The pavement along ${t.pavement} would like an apology.`);
  add(t.props > 2, 6, `${t.props} pieces of street furniture retired early.`);
  add(!!t.left, 7, `Somebody ran for your bus at ${t.left}. You saw. They saw you see.`);
  add(!!t.waited, 7, `You waited for the runner at ${t.waited}. They told the whole bus.`);
  add(t.brakeBy > 0.05, 5 + t.brakeBy * 12, `The uncle at ${t.brakeAt} is still talking about your braking.`, `Near ${t.brakeAt}, one bubble tea became everybody's bubble tea.`);
  add(t.turnBy > 0.06, 5 + t.turnBy * 10, `One cabbage rolled to the back near ${t.turnAt}. It lives there now.`, `Auntie near ${t.turnAt} says that corner was free roller coaster.`);
  add(!!t.leftEarly, 5, `You left ${t.leftEarly} early. Somebody arrived exactly on time, to nothing.`);
  add(min >= 2, 6, `You reached ${t.to} ${min} minutes late. The kopi is cold already.`);
  add(rest >= 2, 6, `The bus rested for ${rest} minutes. The passengers also rested, not by choice.`);
  add(t.comfort < 0.5, 5, 'The kopi cup is empty. Most of it is on seat 14.');
  add(t.shaves > 3, 5, `${t.shaves} close shaves. The paint is fine. The passengers are not.`);
  add(t.zai === t.stops && t.stops > 3 && !t.missed.length, 9, `All ${t.stops} stops zai. Auntie Mei printed it out and framed it.`);
  add(t.zai > 1 && t.zai < t.stops, 3, `${t.zai} perfect stops. The bus stops feel appreciated.`);
  add(t.comfort > 0.92 && t.stops > 3, 4, 'Nobody held the handrail. One auntie slept past her stop.', 'So smooth that somebody did their eyeliner. Both eyes.');
  add(t.onTime > 0.95 && t.stops > 3, 4, 'On time at every stop. People checked their watches, then checked again.');
  add(t.stops > 0 && t.zai + t.steady === 0, 4, 'The bus stop box is a box, not a suggestion.');
  add(t.pax > 0, 1, `${t.pax} people rode with you. ${Math.max(1, Math.round(t.pax * (0.3 + t.comfort * 0.5)))} said thank you.`);
  add(true, 0, `${t.to} is still where it was. Good job.`); add(true, 0, 'The aircon was too cold. This one is not your fault.');
  return all.sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, x]) => x[Math.floor(random() * x.length)]);
}

// Puts the systems together. Order matters where one looks at another while it is being made.
import type { Game } from './api';
import { createFoot } from './foot';
import { createLaw } from './law';
import { createShift } from './shift';
import { createCoach } from './coach';
import { createPax } from './pax';
import { createPeds } from './peds';
import { createHappen } from './happen';
import { createTraffic } from './traffic';
import { createFinds } from './finds';
import { createJobs } from './jobs';
import * as stub from './stubs';
export function create(g: Game): Partial<Game> {
  void g; return { traffic: createTraffic(g), peds: createPeds(g), pax: createPax(g), shift: createShift(g), law: createLaw(g), foot: createFoot(g), finds: createFinds(g), coach: createCoach(g), happen: createHappen(g), jobs: createJobs(g) };
}

// Marina Bay landmarks, modelled in code at true size and place. One mesh and one shared material each (see marina/kit.ts).
import type { LandmarkDef } from '../../core/types';
import { bay } from './marina/bay';
import { city } from './marina/city';
import { esplanade } from './marina/esplanade';
import { flyer } from './marina/flyer';
import { fullerton } from './marina/fullerton';
import { gardens } from './marina/gardens';
import { mbs } from './marina/mbs';

export const marina: LandmarkDef[] = [mbs, flyer, esplanade, fullerton, ...bay, ...city, ...gardens];

// Civic District and Orchard landmarks, all at true position and size.
import type { LandmarkDef } from '../../core/types';
import { marina } from './civic/marina';
import { museum } from './civic/museum';
import { orchard } from './civic/orchard';
import { padang } from './civic/padang';

export const civic: LandmarkDef[] = [...orchard, ...museum, ...padang, ...marina];

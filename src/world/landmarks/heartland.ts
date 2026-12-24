// Chinatown, Little India, Kampong Glam and CBD landmarks. Each file in ./heartland holds one family.
import type { LandmarkDef } from '../../core/types';
import { mosques } from './heartland/mosques';
import { places } from './heartland/places';
import { cbd } from './heartland/cbd';
import { housing } from './heartland/housing';
import { temples } from './heartland/temples';

export const heartland: LandmarkDef[] = [...mosques, ...temples, ...housing, ...cbd, ...places];

import type { PlaceId } from '../game/state';
import { gym } from './gym';
import { hub } from './hub';
import { kitchen } from './kitchen';
import type { PlaceDef } from './types';

export const PLACES: Readonly<Record<PlaceId, PlaceDef>> = { hub, kitchen, gym };

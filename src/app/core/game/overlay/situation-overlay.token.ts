import { InjectionToken, Type } from '@angular/core';
import { SituationKind } from '../../../../domain/game/game-snapshot';

/** Component renderable for each of the six situation overlays (UI plan D16). */
export const SITUATION_OVERLAYS = new InjectionToken<Readonly<Record<SituationKind, Type<unknown>>>>(
  'SITUATION_OVERLAYS',
);

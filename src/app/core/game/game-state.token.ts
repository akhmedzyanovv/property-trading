import { InjectionToken } from '@angular/core';
import { GameStateSource } from '../../../application/game-state-source';

/**
 * Application port: read access to engine snapshots plus push subscription.
 * Infrastructure adapter wired here (composition root only, adr-0002).
 */
export const GAME_STATE_SOURCE = new InjectionToken<GameStateSource>('GAME_STATE_SOURCE');

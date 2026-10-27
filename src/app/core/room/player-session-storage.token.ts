import { InjectionToken } from '@angular/core';
import type { PlayerSessionStorage } from '../../../application/room/player-session-storage';

export const PLAYER_SESSION_STORAGE = new InjectionToken<PlayerSessionStorage>('PLAYER_SESSION_STORAGE');

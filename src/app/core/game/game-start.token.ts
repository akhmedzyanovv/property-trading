import { InjectionToken } from '@angular/core';
import type { GameStart } from '../../../application/game/game-start';

/**
 * Port (US-F2.2, D24): starts the game. The composition root supplies the
 * seat-ledger closure (room roster → deterministic initial state); specs
 * provide a spy — the lobby only calls `start()`.
 */
export const GAME_START = new InjectionToken<GameStart>('GAME_START');

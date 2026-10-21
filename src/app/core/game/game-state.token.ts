import { InjectionToken } from '@angular/core';
import { GameStateSource } from '../../../application/game-state-source';
import { CommandSink } from '../../../application/command-sink';

/**
 * Application port: read access to engine snapshots plus push subscription.
 * Infrastructure adapter wired here (composition root only, adr-0002).
 */
export const GAME_STATE_SOURCE = new InjectionToken<GameStateSource>('GAME_STATE_SOURCE');

/**
 * Application port: command submission from the controls bar (US-F13.3,
 * UI-14/NFR-5). The fixture adapter stands in until the real mesh transport
 * (F1+/F3) lands; wired in the composition root only, adr-0002.
 */
export const COMMAND_SINK = new InjectionToken<CommandSink>('COMMAND_SINK');

/**
 * US-F13.3: the viewer's seat id. Identity is a presentation concern (the room
 * session owns it — F1); engine snapshots stay identity-free. Strict: forgetting
 * a provider must fail loudly rather than silently render another seat's view.
 */
export const MY_PLAYER_ID = new InjectionToken<number>('MY_PLAYER_ID');

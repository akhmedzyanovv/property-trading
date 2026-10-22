import { InjectionToken } from '@angular/core';
import type { Signal } from '@angular/core';
import { GameStateSource } from '../../../application/game-state-source';
import { CommandSink } from '../../../application/command-sink';
import type { DiceSource } from '../../../application/game/dice-source';
import type { PlayerId } from '../../../domain/game/player';

/**
 * Application port: read access to engine snapshots plus push subscription.
 * Infrastructure adapter wired here (composition root only, adr-0002).
 */
export const GAME_STATE_SOURCE = new InjectionToken<GameStateSource>('GAME_STATE_SOURCE');

/**
 * Application port: command submission from the controls bar (US-F13.3,
 * UI-14/NFR-5). The GameSession store holds engine snapshots; command intake
 * itself lands with US-F2.3/F3.1 (its submit stub throws until then);
 * wired in the composition root only, adr-0002.
 */
export const COMMAND_SINK = new InjectionToken<CommandSink>('COMMAND_SINK');

/**
 * US-F13.3: the viewer's seat id as a signal, sourced from the room seat
 * ledger's self sentinel (RoomSessionStore.mySeat) — `null` while the peer
 * holds no seat. Identity is a presentation concern (the room session owns
 * it — F1); engine snapshots stay identity-free. Strict: forgetting a
 * provider must fail loudly rather than silently render another seat's view.
 */
export const MY_PLAYER_ID = new InjectionToken<Signal<PlayerId | null>>('MY_PLAYER_ID');

/**
 * US-F2.3: die randomness as a port (NFR-3/ADR-0001 — commands carry their own
 * randomness). The Infrastructure CryptoDiceSource supplies the Web Crypto
 * faces; wired in the composition root only, adr-0002.
 */
export const DICE_SOURCE = new InjectionToken<DiceSource>('DICE_SOURCE');

import type { PlayerId } from './player';

/**
 * US-F2.3 — engine commands carry their own dice results (NFR-3, ADR-0001
 * "commands carry their own randomness"): every peer replaying the same command
 * sequence derives the identical state, first player included.
 */

/** One 2d6 roll for the acting seat — dice are part of the command itself. */
export interface RollCommand {
  readonly kind: 'roll';
  readonly playerId: PlayerId;
  readonly dice: readonly [number, number];
}

/**
 * The full engine command family. Dispatch is state-based (`applyCommand`
 * inspects the snapshot, not the kind): the same 'roll' family already serves
 * the F2.3 roll-off and the F3.1 turn rolls, and stays valid as the game grows.
 */
export type GameCommand = RollCommand;

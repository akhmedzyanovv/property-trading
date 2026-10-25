/**
 * US-F1.2 / FR-A1: a room seats 2–6 human players. The ≥2 end of the range
 * is a game-start condition, not a room-admission rule — a room may sit
 * idle with a single occupant until the game-start flow (F2.2) opens the
 * table.
 */

/** Upper bound of FR-A1's 2–6 player range, enforced at room admission. */
export const MAX_PLAYERS = 6;

/**
 * Lower bound of FR-A1's 2–6 player range, enforced at game start (FR-A1/C1,
 * US-F2.2/D25): fewer than 2 seated players cannot start the game.
 */
export const MIN_PLAYERS = 2;

/** One seated participant: 0-based join-order position plus its peer id. */
export interface Seat {
  readonly seat: number;
  readonly peerId: string;
}

/**
 * True when `seatedCount` participants would push a room beyond FR-A1:
 * exactly `MAX_PLAYERS` may sit; anything more is refused. The 2-player
 * minimum is deliberately NOT modelled here (game-start scope, F2).
 */
export function isCapacityExceeded(seatedCount: number): boolean {
  return seatedCount > MAX_PLAYERS;
}

/**
 * US-F12.1 / D29: Deterministic lexicographic peer-id seat ordering (`[...admitted].sort()`).
 * Maps sorted unique peer IDs to 0-based consecutive Seats.
 */
export function sortPeersLexicographically(peerIds: readonly string[]): readonly Seat[] {
  return [...new Set(peerIds)]
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .map((peerId, seat) => ({ seat, peerId }));
}


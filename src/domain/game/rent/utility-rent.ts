import { BOARD_SPACES, TITLE_DEEDS } from '../../board/board-data';
import type { SpaceId } from '../../board/space';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerId } from '../player';
import type { LogEntry } from '../log-entry';
import { concludeLanding } from '../turn/conclude-landing';

/**
 * All Utility space IDs on the board (FR-B1).
 * Derived purely from the static board data (spaces 12, 28).
 */
export const UTILITY_SPACES: readonly SpaceId[] = BOARD_SPACES.filter(
  (space) => space.kind === 'utility',
).map((space) => space.id);

/**
 * US-F5.3: Counts all Utilities owned by `ownerId` (FR-F3, D14).
 *
 * Per D14 (resolved OQ5): the ownership count is total ownership — mortgaged
 * Utilities still count toward the multiplier of the landlord's unmortgaged Utility.
 */
export function countOwnedUtilities(state: GameSnapshot, ownerId: PlayerId): number {
  return UTILITY_SPACES.filter((spaceId) => state.ownership[spaceId] === ownerId).length;
}

/**
 * US-F5.3 / Decisions D8: Searches `state.log` backwards for the payer's most recent
 * moving turn-roll total.
 *
 * Excludes third-doubles jailing rolls which never move the token per US-F3.3/D28.
 * Returns `null` if no preceding moving turn roll is found.
 */
export function getLastMovingDiceTotal(state: GameSnapshot, playerId: PlayerId): number | null {
  for (let i = state.log.length - 1; i >= 0; i--) {
    const entry = state.log[i];
    if (entry.kind === 'roll' && entry.payload.kind === 'roll') {
      const payload = entry.payload;
      if (
        'context' in payload &&
        payload.context === 'turn' &&
        'playerId' in payload &&
        payload.playerId === playerId
      ) {
        // A third consecutive doubles roll sends the player directly to jail without moving.
        // It is followed immediately in state.log by a jail entry with source: 'doubles'.
        const nextEntry = state.log[i + 1];
        const isThirdDoublesJail =
          nextEntry !== undefined &&
          nextEntry.kind === 'jail' &&
          nextEntry.payload.kind === 'jail' &&
          nextEntry.payload.playerId === playerId &&
          nextEntry.payload.source === 'doubles';

        if (!isThirdDoublesJail) {
          const total =
            payload.total ??
            (payload.dice ? payload.dice[0] + payload.dice[1] : undefined);
          if (total !== undefined) {
            return total;
          }
        }
      }
    }
  }
  return null;
}

/**
 * US-F5.3: Computes the exact rent for a Utility space given the current state.
 *
 * Rules (FR-F3, FR-F5, D8, D14):
 * - Unowned properties or non-utilities charge £0 rent.
 * - Mortgaged utilities charge £0 rent (FR-F5; the mortgage zeroes only that
 *   Utility's own rent, per D14).
 * - Total ownership count includes mortgaged Utilities owned by the landlord (D14).
 * - Multiplier:
 *   - 1 utility owned   -> 4× dice total
 *   - 2 utilities owned  -> 10× dice total
 * - Dice total resolution:
 *   - Uses `diceTotal` when explicitly provided (e.g. direct turn roll landing).
 *   - Derives from the payer's last moving turn roll via `getLastMovingDiceTotal`
 *     when omitted (e.g. card-moved landing, D8).
 * - Pure and deterministic; identical on all peers (NFR-3).
 */
export function calculateUtilityRent(
  state: GameSnapshot,
  spaceId: SpaceId,
  diceTotal?: number,
): number {
  const space = BOARD_SPACES[spaceId];
  if (space.kind !== 'utility') {
    return 0;
  }

  const deed = TITLE_DEEDS[spaceId];
  if (!deed) {
    return 0;
  }

  const ownerId = state.ownership[spaceId];
  if (ownerId === undefined) {
    return 0;
  }

  // FR-F5: A mortgaged property collects £0 rent.
  if (state.mortgaged[spaceId] === true) {
    return 0;
  }

  const utilityCount = countOwnedUtilities(state, ownerId);
  if (utilityCount < 1) {
    return 0;
  }

  const multiplier = utilityCount >= 2 ? 10 : 4;

  let effectiveDiceTotal: number;
  if (diceTotal !== undefined) {
    effectiveDiceTotal = diceTotal;
  } else if (state.turn !== null) {
    const lastRoll = getLastMovingDiceTotal(state, state.turn.player);
    effectiveDiceTotal = lastRoll ?? 0;
  } else {
    effectiveDiceTotal = 0;
  }

  return multiplier * Math.max(0, effectiveDiceTotal);
}

/**
 * US-F5.3: Routine non-blocking auto-collection of Utility rent upon landing (decisions D9).
 *
 * When a player lands on an owned Utility:
 * - If the player is the owner, or rent is £0 (e.g. mortgaged), no money changes hands
 *   and landing concludes immediately via `concludeLanding`.
 * - If rent > 0:
 *   - Guard: player must have sufficient cash to pay (pre-F5.5/F11 debt flows).
 *   - Debits payer, credits owner.
 *   - Appends a structured `RentLogPayload` log entry.
 *   - Concludes landing via `concludeLanding` (retaining the turn on doubles or
 *     rotating to next seat; routine rent never delays the extra roll).
 */
export function applyUtilityRentLanding(
  state: GameSnapshot,
  dest: SpaceId,
  rolledDoubles: boolean,
  diceTotal?: number,
): GameSnapshot {
  const turn = state.turn;
  if (turn === null) {
    throw new Error('no turn is active — a landing rent collection needs a decided turn');
  }

  const payerId = turn.player;
  const ownerId = state.ownership[dest];

  // If unowned or self-owned, no rent is collected.
  if (ownerId === undefined || ownerId === payerId) {
    return concludeLanding(state, rolledDoubles);
  }

  // US-F5.4 (FR-F5, AC-1, AC-3): Landing on an opponent's mortgaged Utility charges £0 and logs explicit event.
  if (state.mortgaged[dest] === true) {
    const rentLog: LogEntry = {
      id: `rent-${state.log.length}-p${payerId}`,
      kind: 'rent',
      players: [payerId, ownerId],
      payload: {
        kind: 'rent',
        payerId,
        recipientId: ownerId,
        amount: 0,
        exemptReason: 'mortgaged',
      },
    };
    const stateWithLog: GameSnapshot = {
      ...state,
      log: [...state.log, rentLog],
    };
    return concludeLanding(stateWithLog, rolledDoubles);
  }

  const rent = calculateUtilityRent(state, dest, diceTotal);
  if (rent === 0) {
    return concludeLanding(state, rolledDoubles);
  }

  const payer = state.players.find((p) => p.id === payerId);
  if (!payer) {
    throw new Error(`player ${payerId} is not on the game roster`);
  }

  const owner = state.players.find((p) => p.id === ownerId);
  if (!owner) {
    throw new Error(`player ${ownerId} is not on the game roster`);
  }

  if (payer.cash < rent) {
    const debtLog: LogEntry = {
      id: `debt-${state.log.length}-p${payerId}`,
      kind: 'debt',
      players: [payerId, ownerId],
      blocking: true,
      payload: {
        kind: 'debt',
        event: 'pending',
        debtorId: payerId,
        creditorId: ownerId,
        amount: rent,
      },
    };
    return {
      ...state,
      flow: {
        kind: 'debt-resolution',
        debtor: payerId,
        creditor: ownerId,
        amount: rent,
        rolledDoubles,
        spaceId: dest,
      },
      log: [...state.log, debtLog],
    };
  }

  const rentLog: LogEntry = {
    id: `rent-${state.log.length}-p${payerId}`,
    kind: 'rent',
    players: [payerId, ownerId],
    payload: {
      kind: 'rent',
      payerId,
      recipientId: ownerId,
      amount: rent,
    },
  };

  const stateAfterRent: GameSnapshot = {
    ...state,
    players: state.players.map((p) => {
      if (p.id === payerId) return { ...p, cash: p.cash - rent };
      if (p.id === ownerId) return { ...p, cash: p.cash + rent };
      return p;
    }),
    log: [...state.log, rentLog],
  };

  return concludeLanding(stateAfterRent, rolledDoubles);
}

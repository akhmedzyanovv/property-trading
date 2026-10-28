import { BOARD_SPACES, TITLE_DEEDS } from '../../board/board-data';
import type { SpaceId } from '../../board/space';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerId } from '../player';
import type { LogEntry } from '../log-entry';
import { concludeLanding } from '../turn/conclude-landing';

/**
 * All Station space IDs on the board (FR-B1).
 * Derived purely from the static board data (spaces 5, 15, 25, 35).
 */
export const STATION_SPACES: readonly SpaceId[] = BOARD_SPACES.filter(
  (space) => space.kind === 'station',
).map((space) => space.id);

/**
 * US-F5.2: Counts all Stations owned by `ownerId` (FR-F4, D14).
 *
 * Per D14 (resolved OQ5): the ownership count is total ownership — mortgaged
 * Stations still count toward the scale of the landlord's unmortgaged Stations.
 */
export function countOwnedStations(state: GameSnapshot, ownerId: PlayerId): number {
  return STATION_SPACES.filter((spaceId) => state.ownership[spaceId] === ownerId).length;
}

/**
 * US-F5.2: Computes the exact rent for a Station space given the current state.
 *
 * Rules (FR-F4, FR-F5, D14):
 * - Unowned properties or non-stations charge £0 rent.
 * - Mortgaged stations charge £0 rent (FR-F5; the mortgage zeroes only that
 *   Station's own rent, per D14).
 * - Total ownership count includes mortgaged Stations owned by the landlord (D14).
 * - Scale factors from the Station Title Deed:
 *   - 1 station  -> £25  (index 0)
 *   - 2 stations -> £50  (index 1)
 *   - 3 stations -> £100 (index 2)
 *   - 4 stations -> £200 (index 3)
 * - Pure and deterministic; identical on all peers (NFR-3).
 */
export function calculateStationRent(state: GameSnapshot, spaceId: SpaceId): number {
  const space = BOARD_SPACES[spaceId];
  if (space.kind !== 'station') {
    return 0;
  }

  const deed = TITLE_DEEDS[spaceId];
  if (!deed || !('rentScale' in deed)) {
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

  const stationCount = countOwnedStations(state, ownerId);
  if (stationCount < 1) {
    return 0;
  }

  const scaleIndex = Math.min(stationCount - 1, deed.rentScale.length - 1);
  return deed.rentScale[scaleIndex];
}

/**
 * US-F5.2: Routine non-blocking auto-collection of Station rent upon landing (decisions D9).
 *
 * When a player lands on an owned Station:
 * - If the player is the owner, or rent is £0 (e.g. mortgaged), no money changes hands
 *   and landing concludes immediately via `concludeLanding`.
 * - If rent > 0:
 *   - Guard: player must have sufficient cash to pay (pre-F5.5/F11 debt flows).
 *   - Debits payer, credits owner.
 *   - Appends a structured `RentLogPayload` log entry.
 *   - Concludes landing via `concludeLanding` (retaining the turn on doubles or
 *     rotating to next seat; routine rent never delays the extra roll).
 */
export function applyStationRentLanding(
  state: GameSnapshot,
  dest: SpaceId,
  rolledDoubles: boolean,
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

  // US-F5.4 (FR-F5, AC-1, AC-3): Landing on an opponent's mortgaged Station charges £0 and logs explicit event.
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

  const rent = calculateStationRent(state, dest);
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

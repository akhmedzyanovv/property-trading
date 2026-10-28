import { BOARD_SPACES, TITLE_DEEDS } from '../../board/board-data';
import type { SpaceId } from '../../board/space';
import type { ColourGroupId } from '../../board/colour-group';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerId } from '../player';
import type { LogEntry } from '../log-entry';
import { concludeLanding } from '../turn/conclude-landing';

/**
 * All Site space IDs grouped by colour group (FR-B1).
 * Derived purely from the static board data.
 */
export const GROUP_SITES: Readonly<Record<ColourGroupId, readonly SpaceId[]>> = BOARD_SPACES.reduce(
  (acc, space) => {
    if (space.kind === 'site' && space.groupId) {
      acc[space.groupId] = [...(acc[space.groupId] ?? []), space.id];
    }
    return acc;
  },
  {} as Record<ColourGroupId, SpaceId[]>,
);

/**
 * US-F5.1: Checks whether all Sites in `groupId` are owned by `ownerId`.
 */
export function isColourGroupFullyOwned(
  state: GameSnapshot,
  groupId: ColourGroupId,
  ownerId: PlayerId,
): boolean {
  const sites = GROUP_SITES[groupId];
  if (!sites || sites.length === 0) return false;
  return sites.every((siteId) => state.ownership[siteId] === ownerId);
}

/**
 * US-F5.1: Checks whether any Site in `groupId` is mortgaged (FR-F2/FR-F5).
 */
export function isAnySiteInGroupMortgaged(
  state: GameSnapshot,
  groupId: ColourGroupId,
): boolean {
  const sites = GROUP_SITES[groupId];
  if (!sites || sites.length === 0) return false;
  return sites.some((siteId) => state.mortgaged[siteId] === true);
}

/**
 * US-F5.1: Computes the exact rent for a Site space given the current state.
 *
 * Rules (FR-F1, FR-F2, FR-F5, D3):
 * - Unowned properties or non-sites charge £0 rent.
 * - Mortgaged properties charge £0 rent (FR-F5).
 * - Improved sites (1–4 houses, or 'hotel') charge the exact deed schedule row.
 *   Doubling NEVER applies to improved sites.
 * - Unimproved sites (0 houses):
 *   - If the colour group is fully owned by the owner AND no site in the group
 *     is mortgaged, rent is doubled (2 * unimproved rent).
 *   - Otherwise, unimproved rent is the standard 0-house deed rent row.
 * - One or two built sites in the same group do not prevent the double rent on
 *   an unimproved site (FR-F2 / AC-3 constructed state).
 * - Pure and deterministic; identical on all peers (NFR-3).
 */
export function calculateSiteRent(state: GameSnapshot, spaceId: SpaceId): number {
  const space = BOARD_SPACES[spaceId];
  if (space.kind !== 'site' || !space.groupId) {
    return 0;
  }

  const deed = TITLE_DEEDS[spaceId];
  if (!deed || !('rentSchedule' in deed)) {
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

  const buildingLevel = state.buildings[spaceId] ?? 0;
  if (buildingLevel === 0) {
    const isGroupComplete = isColourGroupFullyOwned(state, space.groupId, ownerId);
    const anyMortgaged = isAnySiteInGroupMortgaged(state, space.groupId);
    if (isGroupComplete && !anyMortgaged) {
      return 2 * deed.rentSchedule[0];
    }
    return deed.rentSchedule[0];
  }

  // Improved sites: 1-4 houses (indices 1-4) or 'hotel' (index 5)
  const scheduleIndex = buildingLevel === 'hotel' ? 5 : buildingLevel;
  return deed.rentSchedule[scheduleIndex];
}

/**
 * US-F5.1: Routine non-blocking auto-collection of Site rent upon landing (decisions D9).
 *
 * When a player lands on an owned Site:
 * - If the player is the owner, or rent is £0 (e.g. mortgaged), no money changes hands
 *   and landing concludes immediately via `concludeLanding`.
 * - If rent > 0:
 *   - Guard: player must have sufficient cash to pay (pre-F5.5/F11 debt flows).
 *   - Debits payer, credits owner.
 *   - Appends a structured `RentLogPayload` log entry.
 *   - Concludes landing via `concludeLanding` (retaining the turn on doubles or
 *     rotating to next seat; routine rent never delays the extra roll).
 */
export function applySiteRentLanding(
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

  // US-F5.4 (FR-F5, AC-1, AC-3): Landing on an opponent's mortgaged Site charges £0 and logs explicit event.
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

  const rent = calculateSiteRent(state, dest);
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

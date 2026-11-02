import { TITLE_DEEDS } from '../../board/board-data';
import type { SpaceId } from '../../board/space';
import { getGroupOfSite, getSitesInGroup, numericBuildingLevel } from '../building/building-rules';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerId } from '../player';

export type MortgageRefusalReason =
  | 'not-a-property'
  | 'not-owner'
  | 'group-has-buildings'
  | 'already-mortgaged';

export type LiftMortgageRefusalReason =
  | 'not-a-property'
  | 'not-owner'
  | 'not-mortgaged'
  | 'insufficient-cash';

/**
 * US-F10.2/D37: exact redemption cost for an UNMARKED deed is mortgage
 * amount + 10% interest. Rounded to nearest whole integer pound per domain
 * rule: Math.round(mortgageValue * 1.1) (no Math.floor truncation).
 * e.g. £75 -> £83, £175 -> £193, £30 -> £33, £50 -> £55, £100 -> £110.
 *
 * US-F10.3/D37: pass `doubleInterest = true` for a deed carrying the
 * FR-L4(b) "double interest pending" marker — its later lift is ONE
 * canonical charge of round(m×1.2) (amount + 20%), rounded once from the
 * printed value and never reconciled against the round(m×0.1) instalment
 * already paid at FR-L4(b) transfer. £30 -> £36, £75 -> £90, £175 -> £210.
 */
export function calculateLiftCost(mortgageValue: number, doubleInterest = false): number {
  return Math.round(mortgageValue * (doubleInterest ? 1.2 : 1.1));
}

/**
 * US-F10.3/D37: the FR-L4(b) transfer-time interest instalment — an
 * immediate round(m×0.1) charge to the Bank when a mortgaged deed is taken
 * over under option (b). Total (b)-variant interest is therefore 30% of the
 * mortgage amount across the instalment plus the round(m×1.2) lift.
 * Half-up rounding; smallest printed mortgage value £30 -> smallest
 * instalment £3 (no rounding-to-zero exists).
 */
export function calculateL4Installment(mortgageValue: number): number {
  return Math.round(mortgageValue * 0.1);
}

/**
 * FR-L1 / US-F10.1: checks if a property may be mortgaged.
 * Clean Sites, Stations, and Utilities may be mortgaged.
 */
export function canMortgageProperty(
  state: GameSnapshot,
  spaceId: SpaceId,
  playerId: PlayerId,
):
  | { readonly allowed: true; readonly mortgageValue: number }
  | { readonly allowed: false; readonly reason: MortgageRefusalReason } {
  const deed = TITLE_DEEDS[spaceId];
  if (!deed) {
    return { allowed: false, reason: 'not-a-property' };
  }

  if (state.ownership[spaceId] !== playerId) {
    return { allowed: false, reason: 'not-owner' };
  }

  if (state.mortgaged[spaceId] === true) {
    return { allowed: false, reason: 'already-mortgaged' };
  }

  const groupId = getGroupOfSite(spaceId);
  if (groupId) {
    const groupSites = getSitesInGroup(groupId);
    const hasAnyBuildings = groupSites.some((id) => numericBuildingLevel(state.buildings[id]) > 0);
    if (hasAnyBuildings) {
      return { allowed: false, reason: 'group-has-buildings' };
    }
  }

  return { allowed: true, mortgageValue: deed.mortgageValue };
}

/**
 * FR-L2 / US-F10.2: checks if a mortgaged property may be unmortgaged (lifted).
 * Owner-only action (a third player can never pay); costs mortgageValue + 10%,
 * or the canonical round(m×1.2) for an FR-L4(b) marked deed (US-F10.3/D37).
 */
export function canLiftMortgage(
  state: GameSnapshot,
  spaceId: SpaceId,
  playerId: PlayerId,
):
  | { readonly allowed: true; readonly liftCost: number }
  | { readonly allowed: false; readonly reason: LiftMortgageRefusalReason; readonly liftCost?: number } {
  const deed = TITLE_DEEDS[spaceId];
  if (!deed) {
    return { allowed: false, reason: 'not-a-property' };
  }

  if (state.ownership[spaceId] !== playerId) {
    return { allowed: false, reason: 'not-owner' };
  }

  if (state.mortgaged[spaceId] !== true) {
    return { allowed: false, reason: 'not-mortgaged' };
  }

  const liftCost = calculateLiftCost(
    deed.mortgageValue,
    state.doubleInterestPending[spaceId] === true,
  );
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.cash < liftCost) {
    return { allowed: false, reason: 'insufficient-cash', liftCost };
  }

  return { allowed: true, liftCost };
}

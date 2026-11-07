import { BOARD_SPACES, TITLE_DEEDS } from '../../board/board-data';
import type { SpaceId } from '../../board/space';
import type { SiteDeed } from '../../board/title-deed';
import { numericBuildingLevel } from '../building/building-rules';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerId } from '../player';
import type { DebtRefusalReason } from './debt-rules';

export interface UnmortgagedPropertyValuation {
  readonly spaceId: SpaceId;
  readonly name: string;
  readonly mortgageValue: number;
  readonly hasBuildings: boolean;
}

export interface BuildingLiquidationValuation {
  readonly spaceId: SpaceId;
  readonly name: string;
  readonly count: number;
  readonly refundPerUnit: number;
  readonly totalRefund: number;
}

export interface ForcedSaleValuation {
  readonly cash: number;
  readonly unmortgagedProperties: readonly UnmortgagedPropertyValuation[];
  readonly mortgageTotal: number;
  readonly forcedSaleValue: number;
  readonly buildings: readonly BuildingLiquidationValuation[];
  readonly buildingRefundTotal: number;
  readonly totalPotentialValue: number;
  readonly debtAmount: number;
  readonly shortfall: number;
  readonly isSolvent: boolean;
  readonly canDeclareBankruptcy: boolean;
}

/**
 * Calculates the Decision D15 forced-sale valuation:
 * forcedSaleValue = debtor.cash + sum(mortgageValue of unmortgaged properties owned by debtor).
 * Buildings are NOT included until sold at half printed price (FR-K1 / D15).
 */
export function calculateForcedSaleValue(
  state: GameSnapshot,
  debtorId: PlayerId,
): ForcedSaleValuation {
  const debtor = state.players.find((p) => p.id === debtorId);
  const cash = debtor?.cash ?? 0;

  const flow = state.flow;
  const debtAmount =
    flow && flow.kind === 'debt-resolution' && flow.debtor === debtorId ? flow.amount : 0;

  const unmortgagedProperties: UnmortgagedPropertyValuation[] = [];
  const buildings: BuildingLiquidationValuation[] = [];

  let mortgageTotal = 0;
  let buildingRefundTotal = 0;

  for (const [idStr, ownerId] of Object.entries(state.ownership)) {
    if (ownerId === debtorId) {
      const spaceId = Number(idStr) as SpaceId;
      const deed = TITLE_DEEDS[spaceId];
      const space = BOARD_SPACES[spaceId];
      if (!deed || !space) continue;

      const name = space.names.en;
      const bLevel = numericBuildingLevel(state.buildings[spaceId]);
      const hasBuildings = bLevel > 0;

      if (state.mortgaged[spaceId] !== true) {
        unmortgagedProperties.push({
          spaceId,
          name,
          mortgageValue: deed.mortgageValue,
          hasBuildings,
        });
        mortgageTotal += deed.mortgageValue;
      }

      if (hasBuildings && 'houseCost' in deed) {
        const siteDeed = deed as SiteDeed;
        const refundPerUnit = Math.floor(siteDeed.houseCost / 2);
        const totalRefund = bLevel * refundPerUnit;
        buildings.push({
          spaceId,
          name,
          count: bLevel,
          refundPerUnit,
          totalRefund,
        });
        buildingRefundTotal += totalRefund;
      }
    }
  }

  const forcedSaleValue = cash + mortgageTotal;
  const totalPotentialValue = forcedSaleValue + buildingRefundTotal;
  const shortfall = Math.max(0, debtAmount - forcedSaleValue);
  const isSolvent = totalPotentialValue >= debtAmount;
  const canDeclareBankruptcy =
    flow !== null &&
    flow.kind === 'debt-resolution' &&
    flow.debtor === debtorId &&
    (flow.creditor === 'bank'
      ? buildings.length === 0 && forcedSaleValue < debtAmount
      : totalPotentialValue < debtAmount);

  return {
    cash,
    unmortgagedProperties,
    mortgageTotal,
    forcedSaleValue,
    buildings,
    buildingRefundTotal,
    totalPotentialValue,
    debtAmount,
    shortfall,
    isSolvent,
    canDeclareBankruptcy,
  };
}

/**
 * Validates whether the acting player may declare bankruptcy:
 * Allowed only in an active debt-resolution flow for the debtor,
 * when all buildings have been liquidated, and forced-sale value cannot cover the debt.
 */
export function canDeclareBankruptcy(
  state: GameSnapshot,
  playerId: PlayerId,
): { readonly allowed: true } | { readonly allowed: false; readonly reason: DebtRefusalReason } {
  const flow = state.flow;
  if (!flow || flow.kind !== 'debt-resolution') {
    return { allowed: false, reason: 'no-debt-resolution-active' };
  }

  if (playerId !== flow.debtor) {
    return { allowed: false, reason: 'not-debtor' };
  }

  const val = calculateForcedSaleValue(state, playerId);

  if (flow.creditor === 'bank') {
    if (val.buildings.length > 0) {
      return { allowed: false, reason: 'buildings-must-be-liquidated' };
    }
    if (val.forcedSaleValue >= flow.amount) {
      return { allowed: false, reason: 'not-insolvent' };
    }
  } else {
    // Player creditor (FR-M3): buildings auto-liquidate on bankruptcy declaration
    if (val.totalPotentialValue >= flow.amount) {
      return { allowed: false, reason: 'not-insolvent' };
    }
  }

  return { allowed: true };
}

import { TITLE_DEEDS } from '../../board/board-data';
import type { SpaceId } from '../../board/space';
import { getGroupOfSite, getSitesInGroup, numericBuildingLevel } from '../building/building-rules';
import type { GameSnapshot, TradeItems } from '../game-snapshot';
import type { PlayerId } from '../player';

export type TradePropertyRefusalReason = 'not-a-property' | 'not-owner' | 'group-has-buildings';

export function canTransferProperty(
  state: GameSnapshot,
  spaceId: SpaceId,
  playerId: PlayerId,
):
  | { readonly allowed: true; readonly isMortgaged: boolean }
  | { readonly allowed: false; readonly reason: TradePropertyRefusalReason } {
  const deed = TITLE_DEEDS[spaceId];
  if (!deed) {
    return { allowed: false, reason: 'not-a-property' };
  }

  if (state.ownership[spaceId] !== playerId) {
    return { allowed: false, reason: 'not-owner' };
  }

  const groupId = getGroupOfSite(spaceId);
  if (groupId) {
    const groupSites = getSitesInGroup(groupId);
    const hasAnyBuildings = groupSites.some((id) => numericBuildingLevel(state.buildings[id]) > 0);
    if (hasAnyBuildings) {
      return { allowed: false, reason: 'group-has-buildings' };
    }
  }

  return { allowed: true, isMortgaged: state.mortgaged[spaceId] === true };
}

export function canProposeTrade(
  state: GameSnapshot,
  from: PlayerId,
  to: PlayerId,
  offered: TradeItems,
  requested: TradeItems,
): { readonly allowed: true } | { readonly allowed: false; readonly reason: string } {
  if (from === to) return { allowed: false, reason: 'cannot-trade-with-self' };
  if (state.flow !== null) return { allowed: false, reason: 'flow-in-progress' };

  const playerFrom = state.players.find((p) => p.id === from);
  const playerTo = state.players.find((p) => p.id === to);
  if (!playerFrom || !playerTo) return { allowed: false, reason: 'invalid-player' };
  if (playerFrom.bankrupt || playerTo.bankrupt) return { allowed: false, reason: 'player-bankrupt' };

  if (offered.cash < 0 || requested.cash < 0) return { allowed: false, reason: 'negative-cash' };
  if (!Number.isInteger(offered.cash) || !Number.isInteger(requested.cash)) {
    return { allowed: false, reason: 'non-integer-cash' };
  }
  if (playerFrom.cash < offered.cash) return { allowed: false, reason: 'insufficient-cash-offered' };
  if (playerTo.cash < requested.cash) return { allowed: false, reason: 'insufficient-cash-requested' };

  for (const spaceId of offered.properties) {
    const check = canTransferProperty(state, spaceId, from);
    if (!check.allowed) return { allowed: false, reason: `offered-property-${check.reason}` };
  }

  for (const spaceId of requested.properties) {
    const check = canTransferProperty(state, spaceId, to);
    if (!check.allowed) return { allowed: false, reason: `requested-property-${check.reason}` };
  }

  if (playerFrom.goojfCards < offered.goojf.length) {
    return { allowed: false, reason: 'insufficient-goojf-offered' };
  }
  if (playerTo.goojfCards < requested.goojf.length) {
    return { allowed: false, reason: 'insufficient-goojf-requested' };
  }

  return { allowed: true };
}

export function canAcceptTrade(
  state: GameSnapshot,
  playerId: PlayerId,
): { readonly allowed: true } | { readonly allowed: false; readonly reason: string } {
  if (state.flow?.kind !== 'trade-offer') return { allowed: false, reason: 'no-active-trade' };
  const stage = state.flow.stage ?? 'proposed';
  if (stage === 'proposed') {
    if (state.flow.to !== playerId) return { allowed: false, reason: 'not-recipient' };
    return { allowed: true };
  }
  if (stage === 'awaiting-confirmation') {
    if (state.flow.from !== playerId) return { allowed: false, reason: 'not-initiator' };
    // Verify assets still valid
    const offered = state.flow.offered;
    const requested = state.flow.requested;
    if (offered && requested) {
      const from = state.flow.from;
      const to = state.flow.to;
      const playerFrom = state.players.find((p) => p.id === from);
      const playerTo = state.players.find((p) => p.id === to);
      if (!playerFrom || !playerTo) return { allowed: false, reason: 'invalid-player' };
      if (playerFrom.cash < offered.cash || playerTo.cash < requested.cash) {
        return { allowed: false, reason: 'insufficient-cash' };
      }
      for (const spaceId of offered.properties) {
        if (!canTransferProperty(state, spaceId, from).allowed) {
          return { allowed: false, reason: 'offered-property-no-longer-transferable' };
        }
      }
      for (const spaceId of requested.properties) {
        if (!canTransferProperty(state, spaceId, to).allowed) {
          return { allowed: false, reason: 'requested-property-no-longer-transferable' };
        }
      }
    }
    return { allowed: true };
  }
  return { allowed: false, reason: 'invalid-stage' };
}

export function canRejectTrade(
  state: GameSnapshot,
  playerId: PlayerId,
): { readonly allowed: true } | { readonly allowed: false; readonly reason: string } {
  if (state.flow?.kind !== 'trade-offer') return { allowed: false, reason: 'no-active-trade' };
  if (state.flow.from !== playerId && state.flow.to !== playerId) {
    return { allowed: false, reason: 'not-participant' };
  }
  return { allowed: true };
}

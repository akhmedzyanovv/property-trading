import type { GameSnapshot, PropertySettlementOffer } from '../game-snapshot';
import type { PlayerId } from '../player';
import { canTransferProperty, type TradePropertyRefusalReason } from '../trade/trade-rules';

export type DebtRefusalReason =
  | 'no-debt-resolution-active'
  | 'not-debtor'
  | 'not-creditor'
  | 'not-counterparty'
  | 'bank-debt-cash-only'
  | 'no-active-proposal'
  | 'cannot-accept-own-proposal'
  | 'cannot-reject-own-proposal'
  | 'cash-exceeds-balance'
  | 'negative-cash'
  | 'non-integer-cash'
  | 'invalid-valuation'
  | 'duplicate-property'
  | 'insufficient-cash-to-pay'
  | 'buildings-must-be-liquidated'
  | 'not-insolvent'
  | TradePropertyRefusalReason;

export function canProposeSettlement(
  state: GameSnapshot,
  playerId: PlayerId,
  cash: number,
  properties: readonly PropertySettlementOffer[],
): { readonly allowed: true } | { readonly allowed: false; readonly reason: DebtRefusalReason } {
  const flow = state.flow;
  if (!flow || flow.kind !== 'debt-resolution') {
    return { allowed: false, reason: 'no-debt-resolution-active' };
  }

  if (playerId !== flow.debtor) {
    return { allowed: false, reason: 'not-debtor' };
  }

  if (flow.creditor === 'bank') {
    return { allowed: false, reason: 'bank-debt-cash-only' };
  }

  if (cash < 0) return { allowed: false, reason: 'negative-cash' };
  if (!Number.isInteger(cash)) return { allowed: false, reason: 'non-integer-cash' };

  const debtor = state.players.find((p) => p.id === flow.debtor);
  if (!debtor || debtor.cash < cash) {
    return { allowed: false, reason: 'cash-exceeds-balance' };
  }

  const seenSpaces = new Set<number>();
  for (const offer of properties) {
    if (seenSpaces.has(offer.spaceId)) {
      return { allowed: false, reason: 'duplicate-property' };
    }
    seenSpaces.add(offer.spaceId);

    if (offer.valuation < 0 || !Number.isInteger(offer.valuation)) {
      return { allowed: false, reason: 'invalid-valuation' };
    }

    const check = canTransferProperty(state, offer.spaceId, flow.debtor);
    if (!check.allowed) {
      return { allowed: false, reason: check.reason };
    }
  }

  return { allowed: true };
}

export function canCounterSettlement(
  state: GameSnapshot,
  playerId: PlayerId,
  cash: number,
  properties: readonly PropertySettlementOffer[],
): { readonly allowed: true } | { readonly allowed: false; readonly reason: DebtRefusalReason } {
  const flow = state.flow;
  if (!flow || flow.kind !== 'debt-resolution') {
    return { allowed: false, reason: 'no-debt-resolution-active' };
  }

  if (playerId !== flow.creditor) {
    return { allowed: false, reason: 'not-creditor' };
  }

  if (!flow.proposal) {
    return { allowed: false, reason: 'no-active-proposal' };
  }

  if (cash < 0) return { allowed: false, reason: 'negative-cash' };
  if (!Number.isInteger(cash)) return { allowed: false, reason: 'non-integer-cash' };

  const debtor = state.players.find((p) => p.id === flow.debtor);
  if (!debtor || debtor.cash < cash) {
    return { allowed: false, reason: 'cash-exceeds-balance' };
  }

  const seenSpaces = new Set<number>();
  for (const offer of properties) {
    if (seenSpaces.has(offer.spaceId)) {
      return { allowed: false, reason: 'duplicate-property' };
    }
    seenSpaces.add(offer.spaceId);

    if (offer.valuation < 0 || !Number.isInteger(offer.valuation)) {
      return { allowed: false, reason: 'invalid-valuation' };
    }

    const check = canTransferProperty(state, offer.spaceId, flow.debtor);
    if (!check.allowed) {
      return { allowed: false, reason: check.reason };
    }
  }

  return { allowed: true };
}

export function canAcceptSettlement(
  state: GameSnapshot,
  playerId: PlayerId,
): { readonly allowed: true } | { readonly allowed: false; readonly reason: DebtRefusalReason } {
  const flow = state.flow;
  if (!flow || flow.kind !== 'debt-resolution') {
    return { allowed: false, reason: 'no-debt-resolution-active' };
  }

  if (!flow.proposal) {
    return { allowed: false, reason: 'no-active-proposal' };
  }

  if (flow.proposal.proposedBy === playerId) {
    return { allowed: false, reason: 'cannot-accept-own-proposal' };
  }

  // Must be the other party in the settlement
  if (playerId !== flow.debtor && playerId !== flow.creditor) {
    return { allowed: false, reason: 'not-counterparty' };
  }

  const debtor = state.players.find((p) => p.id === flow.debtor);
  if (!debtor || debtor.cash < flow.proposal.cash) {
    return { allowed: false, reason: 'cash-exceeds-balance' };
  }

  for (const offer of flow.proposal.properties) {
    const check = canTransferProperty(state, offer.spaceId, flow.debtor);
    if (!check.allowed) {
      return { allowed: false, reason: check.reason };
    }
  }

  return { allowed: true };
}

export function canRejectSettlement(
  state: GameSnapshot,
  playerId: PlayerId,
): { readonly allowed: true } | { readonly allowed: false; readonly reason: DebtRefusalReason } {
  const flow = state.flow;
  if (!flow || flow.kind !== 'debt-resolution') {
    return { allowed: false, reason: 'no-debt-resolution-active' };
  }

  if (!flow.proposal) {
    return { allowed: false, reason: 'no-active-proposal' };
  }

  if (flow.proposal.proposedBy === playerId) {
    return { allowed: false, reason: 'cannot-reject-own-proposal' };
  }

  if (playerId !== flow.debtor && playerId !== flow.creditor) {
    return { allowed: false, reason: 'not-counterparty' };
  }

  return { allowed: true };
}

export function canPayDebt(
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

  const debtor = state.players.find((p) => p.id === flow.debtor);
  if (!debtor || debtor.cash < flow.amount) {
    return { allowed: false, reason: 'insufficient-cash-to-pay' };
  }

  return { allowed: true };
}

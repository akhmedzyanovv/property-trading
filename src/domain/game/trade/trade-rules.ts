import { TITLE_DEEDS } from '../../board/board-data';
import type { SpaceId } from '../../board/space';
import { getGroupOfSite, getSitesInGroup, numericBuildingLevel } from '../building/building-rules';
import type { GameSnapshot, TradeItems, TradeMortgageOption } from '../game-snapshot';
import type { PlayerId } from '../player';
import type { CardDeckId } from '../../board/cards';
import { calculateL4Installment, calculateLiftCost } from '../mortgage/mortgage-rules';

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

  // US-F9.2: exact held-deck identification (not just counts).
  if (heldDecksMissing(playerFrom.goojfHeld, offered.goojf)) {
    return { allowed: false, reason: 'goojf-not-held-offered' };
  }
  if (heldDecksMissing(playerTo.goojfHeld, requested.goojf)) {
    return { allowed: false, reason: 'goojf-not-held-requested' };
  }

  return { allowed: true };
}

/** US-F9.2: a deck id is bad when duplicated in the list or not in the hand. */
function heldDecksMissing(
  held: readonly CardDeckId[],
  decks: readonly CardDeckId[],
): boolean {
  const seen = new Set<CardDeckId>();
  for (const deck of decks) {
    if (seen.has(deck) || !held.includes(deck)) return true;
    seen.add(deck);
  }
  return false;
}

/**
 * The FR-L4 batch charge one buyer of mortgaged deeds owes per their choice
 * (US-F10.3/D37/D38): `lift-now` → Σ round(m×1.1); `keep-mortgaged` →
 * Σ round(m×0.1). Every instalment is computed on the deed's own printed
 * value and rounded per deed — never round(Σm).
 */
function l4ChargeFor(
  state: GameSnapshot,
  spaceIds: readonly SpaceId[],
  option: TradeMortgageOption,
): number {
  const mortgagedDeeds = spaceIds.filter((id) => state.mortgaged[id] === true);
  if (option === 'lift-now') {
    return mortgagedDeeds.reduce<number>((sum, id) => {
      const deed = TITLE_DEEDS[id];
      if (!deed) return sum;
      // Re-reads the (b) marker so a marked deed traded again under (a)
      // prices its lift at the canonical round(m×1.2) (D37/F10.3).
      const doubleInterest = state.doubleInterestPending[id] === true;
      return sum + calculateLiftCost(deed.mortgageValue, doubleInterest);
    }, 0);
  }
  return mortgagedDeeds.reduce<number>(
    (sum, id) => sum + (TITLE_DEEDS[id] ? calculateL4Installment(TITLE_DEEDS[id].mortgageValue) : 0),
    0,
  );
}

/**
 * US-F9.1/F9.3/F10.3 acceptance guard, three phases:
 * - stage 'proposed' (recipient): requires the FR-L4 batch choice exactly
 *   when the deeds the recipient receives are mortgaged NOW, and budgets the
 *   chosen charges against her cash (D38/D39/D40).
 * - stage 'awaiting-confirmation' (initiator): same choice/budget check for
 *   the deeds the initiator receives, re-verifies the recorded recipient
 *   choice against her current cash, and refuses when the recomputed set of
 *   traded mortgaged deeds no longer matches the accept-time record (D41 —
 *   no balances move; the offer must be re-composed).
 */
export function canAcceptTrade(
  state: GameSnapshot,
  playerId: PlayerId,
  mortgageOption?: TradeMortgageOption,
): { readonly allowed: true } | { readonly allowed: false; readonly reason: string } {
  if (state.flow?.kind !== 'trade-offer') return { allowed: false, reason: 'no-active-trade' };
  const stage = state.flow.stage ?? 'proposed';
  const flow = state.flow;
  if (stage === 'proposed') {
    if (flow.to !== playerId) return { allowed: false, reason: 'not-recipient' };

    // US-F9.2 hardening: re-validate the composed assets at accept time too.
    const offered = flow.offered;
    const requested = flow.requested;
    if (offered && requested) {
      const playerTo = state.players.find((p) => p.id === flow.to);
      if (playerTo) {
        if (heldDecksMissing(playerTo.goojfHeld, requested.goojf)) {
          return { allowed: false, reason: 'goojf-not-held-requested' };
        }
      }
    }

    // US-F10.3 (D39/D40): the recipient's batch (a)/(b) choice.
    const offeredDeeds = offered?.properties ?? [];
    const mortgagedOffered = offeredDeeds.filter((id) => state.mortgaged[id] === true);
    if (mortgagedOffered.length > 0) {
      if (mortgageOption === undefined) {
        return { allowed: false, reason: 'mortgage-choice-required' };
      }
      const playerTo = state.players.find((p) => p.id === flow.to)!;
      // Chosen arithmetic, mirroring execution: the asset-and-cash transfers
      // credit the incoming price BEFORE settleBatch charges the interest, so
      // the guard requires the post-transfer balance to cover the batch:
      // cash + offered.cash − requested.cash − Σ per-deed charge ≥ 0.
      const postTransferCash =
        playerTo.cash + (offered?.cash ?? 0) - (requested?.cash ?? 0);
      if (postTransferCash < l4ChargeFor(state, mortgagedOffered, mortgageOption)) {
        return { allowed: false, reason: 'insufficient-cash-l4' };
      }
    }
    return { allowed: true };
  }
  if (stage === 'awaiting-confirmation') {
    if (flow.from !== playerId) return { allowed: false, reason: 'not-initiator' };

    const offered = flow.offered ?? { cash: 0, properties: [], goojf: [] };
    const requested = flow.requested ?? { cash: 0, properties: [], goojf: [] };
    const from = flow.from;
    const to = flow.to;
    const playerFrom = state.players.find((p) => p.id === from);
    const playerTo = state.players.find((p) => p.id === to);
    if (!playerFrom || !playerTo) return { allowed: false, reason: 'invalid-player' };

    // D41: the traded deeds that are mortgaged NOW must still be exactly the
    // set recorded at accept (any lift/new mortgage invalidates the offer).
    const tradedDeeds = [...offered.properties, ...requested.properties];
    const mortgagedNow = [...new Set(tradedDeeds.filter((id) => state.mortgaged[id] === true))].sort(
      (a, b) => a - b,
    );
    const recorded = [...(flow.mortgagedAtAccept ?? [])].sort((a, b) => a - b);
    const sameSet = mortgagedNow.length === recorded.length && mortgagedNow.every((id, i) => id === recorded[i]);
    if (!sameSet) {
      return { allowed: false, reason: 'mortgage-state-changed' };
    }

    // US-F3.4/D17 race guard: buildings (and any other canTransferProperty
    // condition) may arise between accept and confirm — building rules never
    // read state.flow, so a previously-refusable offer must refuse again here
    // instead of silently executing the composed trade (US-F9.1 hardening).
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

    // US-F9.2 hardening: held decks must still check out both ways.
    if (heldDecksMissing(playerFrom.goojfHeld, offered.goojf)) {
      return { allowed: false, reason: 'goojf-not-held-offered' };
    }
    if (heldDecksMissing(playerTo.goojfHeld, requested.goojf)) {
      return { allowed: false, reason: 'goojf-not-held-requested' };
    }

    if (playerFrom.cash < offered.cash || playerTo.cash < requested.cash) {
      return { allowed: false, reason: 'insufficient-cash' };
    }

    // US-F10.3 (D39/D40): the initiator's own batch (a)/(b) choice over the
    // deeds she receives; unset exactly when none of them is mortgaged NOW.
    // Same execution-mirroring arithmetic as the proposed stage: cash +
    // requested.cash (incoming) − offered.cash (outgoing) ≥ Σ per-deed charge.
    const mortgagedRequested = requested.properties.filter((id) => state.mortgaged[id] === true);
    if (mortgagedRequested.length > 0) {
      if (mortgageOption === undefined) {
        return { allowed: false, reason: 'mortgage-choice-required' };
      }
      const postTransferCash = playerFrom.cash + requested.cash - offered.cash;
      if (postTransferCash < l4ChargeFor(state, mortgagedRequested, mortgageOption)) {
        return { allowed: false, reason: 'insufficient-cash-l4' };
      }
    }

    // Re-verify the RECORDED recipient choice against her post-transfer cash,
    // so a confirmation cannot strand her chosen (a)/(b) charge unpaid. This
    // is execution-mirroring arithmetic (transfers credit before the charge),
    // not a D38 canon — D38 only fixes that interest goes to the Bank.
    const recordedMortgagedOffered = offered.properties.filter((id) => state.mortgaged[id] === true);
    const recordedOption = flow.offeredMortgageOption;
    if (recordedMortgagedOffered.length > 0 && recordedOption !== undefined) {
      const postTransferCash = playerTo.cash + offered.cash - requested.cash;
      if (postTransferCash < l4ChargeFor(state, recordedMortgagedOffered, recordedOption)) {
        return { allowed: false, reason: 'insufficient-cash-l4' };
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

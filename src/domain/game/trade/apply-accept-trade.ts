import type { AcceptTradeCommand } from '../commands';
import type { GameSnapshot, TradeMortgageOption, TradeOfferFlow } from '../game-snapshot';
import type { LogEntry, TradeL4Annex } from '../log-entry';
import { chargePlayerToBank } from '../bank';
import type { PlayerId } from '../player';
import type { SpaceId } from '../../board/space';
import { TITLE_DEEDS } from '../../board/board-data';
import { calculateL4Installment, calculateLiftCost } from '../mortgage/mortgage-rules';
import { canAcceptTrade } from './trade-rules';

export function applyAcceptTrade(state: GameSnapshot, command: AcceptTradeCommand): GameSnapshot {
  const check = canAcceptTrade(state, command.playerId, command.mortgageOption);
  if (!check.allowed) {
    throw new Error(`cannot accept trade: ${check.reason}`);
  }

  const flow = state.flow;
  if (!flow || flow.kind !== 'trade-offer') {
    throw new Error('no trade offer active');
  }

  const stage = flow.stage ?? 'proposed';
  if (stage === 'proposed') {
    // US-F10.3/D39: the recipient's FR-L4 batch choice is recorded on the
    // flow (replayed read-only to the initiator at confirm), together with
    // the accept-time set of mortgaged traded deeds — the D41 comparison
    // basis. Plain (mortgaged-free) trades keep their flow byte-identical.
    const mortgagedTraded = [
      ...new Set(
        [...(flow.offered?.properties ?? []), ...(flow.requested?.properties ?? [])].filter(
          (id) => state.mortgaged[id] === true,
        ),
      ),
    ].sort((a, b) => a - b);
    const option = command.mortgageOption;
    const updatedFlow: TradeOfferFlow =
      mortgagedTraded.length > 0
        ? { ...flow, stage: 'awaiting-confirmation', ...(option ? { offeredMortgageOption: option } : {}), mortgagedAtAccept: mortgagedTraded }
        : { ...flow, stage: 'awaiting-confirmation' };
    return {
      ...state,
      flow: updatedFlow,
    };
  }

  // stage === 'awaiting-confirmation': atomic double-confirmed execution (AC-4, FR-K5)
  const from = flow.from;
  const to = flow.to;
  const offered = flow.offered ?? { cash: 0, properties: [], goojf: [] };
  const requested = flow.requested ?? { cash: 0, properties: [], goojf: [] };

  const nextPlayers = state.players.map((p) => {
    if (p.id === from) {
      const remainingHeld = [...p.goojfHeld];
      for (const card of offered.goojf) {
        const idx = remainingHeld.indexOf(card);
        if (idx >= 0) remainingHeld.splice(idx, 1);
      }
      const updatedHeld = [...remainingHeld, ...requested.goojf];
      return {
        ...p,
        cash: p.cash - offered.cash + requested.cash,
        goojfCards: updatedHeld.length,
        goojfHeld: updatedHeld,
      };
    }
    if (p.id === to) {
      const remainingHeld = [...p.goojfHeld];
      for (const card of requested.goojf) {
        const idx = remainingHeld.indexOf(card);
        if (idx >= 0) remainingHeld.splice(idx, 1);
      }
      const updatedHeld = [...remainingHeld, ...offered.goojf];
      return {
        ...p,
        cash: p.cash - requested.cash + offered.cash,
        goojfCards: updatedHeld.length,
        goojfHeld: updatedHeld,
      };
    }
    return p;
  });

  const nextOwnership = { ...state.ownership };
  for (const spaceId of offered.properties) {
    nextOwnership[spaceId] = to;
  }
  for (const spaceId of requested.properties) {
    nextOwnership[spaceId] = from;
  }

  let next: GameSnapshot = {
    ...state,
    players: nextPlayers,
    ownership: nextOwnership,
    flow: null,
  };

  // US-F10.3/D37–D40: after the asset move, each buyer's FR-L4 batch choice
  // settles per deed — the recipient with her recorded choice, the initiator
  // with the choice carried on this very command.
  const l4: TradeL4Annex[] = [];
  const recipientSettlement = settleBatch(
    next,
    offered.properties,
    to,
    flow.offeredMortgageOption,
  );
  next = recipientSettlement.state;
  l4.push(...recipientSettlement.annexes);
  const initiatorSettlement = settleBatch(
    next,
    requested.properties,
    from,
    command.mortgageOption,
  );
  next = initiatorSettlement.state;
  l4.push(...initiatorSettlement.annexes);

  // Trades without mortgaged deeds keep the accepted log entry byte-identical
  // (no `l4` key; the pure asset move above is unchanged code).
  const entry: LogEntry = {
    id: `trade-accepted-${state.log.length}-p${command.playerId}`,
    kind: 'trade',
    payload: {
      kind: 'trade',
      event: 'accepted',
      playerA: from,
      playerB: to,
      offered,
      requested,
      ...(l4.length > 0 ? { l4 } : {}),
    },
    players: [from, to],
  };

  return {
    ...next,
    log: [...next.log, entry],
  };
}

/**
 * US-F10.3/D37 — FR-L4 settlement for one buyer's batch of mortgaged deeds,
 * one batch choice applied to every deed individually:
 * - (a) lift-now: the buyer pays round(m×1.1) — or the canonical round(m×1.2)
 *   when the deed already carries a (b) marker (re-traded marked deed) —
 *   to the Bank (D38), the deed turns face-up and any marker clears.
 * - (b) keep-mortgaged: the buyer pays round(m×0.1) to the Bank now, the
 *   deed stays face-down and gains its own "double interest pending"
 *   marker whose later lift costs the ONE round(m×1.2) charge.
 * Shape-only contract for the FR-M3 creditor path (F11.4 scope): callers
 * pass the deeds and the buyer's batch choice and receive the next state
 * plus the per-deed log annexes — no creditor logic lives here.
 */
export function settleBatch(
  state: GameSnapshot,
  deedIds: readonly SpaceId[],
  buyerId: PlayerId,
  option: TradeMortgageOption | undefined,
): { readonly state: GameSnapshot; readonly annexes: readonly TradeL4Annex[] } {
  const mortgagedDeeds = deedIds.filter((id) => state.mortgaged[id] === true);
  let next = state;
  const annexes: TradeL4Annex[] = [];
  if (mortgagedDeeds.length === 0) {
    return { state: next, annexes };
  }
  if (option === undefined) {
    throw new Error('cannot settle FR-L4 batch without a (a)/(b) choice');
  }

  for (const spaceId of mortgagedDeeds) {
    const deed = TITLE_DEEDS[spaceId];
    if (!deed) {
      continue;
    }
    if (option === 'lift-now') {
      const doubleInterest = next.doubleInterestPending[spaceId] === true;
      const charge = calculateLiftCost(deed.mortgageValue, doubleInterest);
      next = chargePlayerToBank(next, buyerId, charge);

      const nextMortgaged = { ...next.mortgaged };
      delete nextMortgaged[spaceId];
      const nextMarkers = { ...next.doubleInterestPending };
      delete nextMarkers[spaceId];
      next = {
        ...next,
        mortgaged: nextMortgaged,
        doubleInterestPending: nextMarkers,
      };
      annexes.push({
        spaceId,
        buyerId,
        variant: 'lifted',
        interestCharged: charge,
      });
    } else {
      const charge = calculateL4Installment(deed.mortgageValue);
      next = chargePlayerToBank(next, buyerId, charge);

      next = {
        ...next,
        doubleInterestPending: { ...next.doubleInterestPending, [spaceId]: true },
      };
      annexes.push({
        spaceId,
        buyerId,
        variant: 'kept',
        interestCharged: charge,
        liftTotal: calculateLiftCost(deed.mortgageValue, true),
      });
    }
  }
  return { state: next, annexes };
}

import type { DebtResolutionFlow, GameSnapshot, PendingObligation } from '../game-snapshot';
import type { PlayerId, PlayerState } from '../player';
import type { LogEntry } from '../log-entry';
import { returnCardToBottom } from '../cards/deck-state';
import { concludeLanding } from '../turn/conclude-landing';
import { resolveSpaceLanding } from '../turn/landing-resolution';

/**
 * Returns other active (non-bankrupt) players in clockwise turn order from drawer (US-F6.3).
 */
export function getOtherPlayersClockwise(
  players: readonly PlayerState[],
  fromPlayerId: PlayerId,
): readonly PlayerId[] {
  const activePlayers = players.filter((p) => !p.bankrupt);
  const n = activePlayers.length;
  if (n <= 1) return [];

  const fromIndex = activePlayers.findIndex((p) => p.id === fromPlayerId);
  if (fromIndex === -1) return [];

  const result: PlayerId[] = [];
  for (let i = 1; i < n; i++) {
    const idx = (fromIndex + i) % n;
    result.push(activePlayers[idx].id);
  }
  return result;
}

/**
 * Processes sequential obligations in a multi-player card mini-settlement queue (US-F6.3).
 */
export function processNextObligation(
  state: GameSnapshot,
  queue: readonly PendingObligation[],
  rolledDoubles: boolean,
): GameSnapshot {
  if (queue.length === 0) {
    let finalState = state;
    if (finalState.activeCard !== null && finalState.decks !== null) {
      const nextDecks = returnCardToBottom(
        finalState.decks,
        finalState.activeCard.deck,
        finalState.activeCard.cardNumber,
      );
      finalState = {
        ...finalState,
        decks: nextDecks,
        activeCard: null,
      };
    }
    return concludeLanding(finalState, rolledDoubles);
  }

  const [current, ...remaining] = queue;
  const debtor = state.players.find((p) => p.id === current.debtor);
  if (!debtor) {
    throw new Error(`debtor player ${current.debtor} not found in roster`);
  }

  if (debtor.cash >= current.amount) {
    // Solvent: auto-debit & auto-credit immediately
    const nextPlayers = state.players.map((p) => {
      if (p.id === current.debtor) return { ...p, cash: p.cash - current.amount };
      if (p.id === current.creditor) return { ...p, cash: p.cash + current.amount };
      return p;
    });

    const transferLog: LogEntry = {
      id: `card-transfer-${state.log.length}-p${current.debtor}`,
      kind: 'card',
      players: [current.debtor, current.creditor],
      payload: {
        kind: 'card',
        event: 'player-transfer',
        fromId: current.debtor,
        toId: current.creditor,
        amount: current.amount,
      },
    };

    const nextState: GameSnapshot = {
      ...state,
      players: nextPlayers,
      log: [...state.log, transferLog],
    };

    return processNextObligation(nextState, remaining, rolledDoubles);
  }

  // Debtor has insufficient cash -> escalate to DebtResolutionFlow
  const debtLog: LogEntry = {
    id: `debt-${state.log.length}-p${current.debtor}`,
    kind: 'debt',
    players: [current.debtor, current.creditor],
    blocking: true,
    payload: {
      kind: 'debt',
      event: 'pending',
      debtorId: current.debtor,
      creditorId: current.creditor,
      amount: current.amount,
    },
  };

  return {
    ...state,
    flow: {
      kind: 'debt-resolution',
      debtor: current.debtor,
      creditor: current.creditor,
      amount: current.amount,
      rolledDoubles,
      pendingQueue: remaining,
    },
    log: [...state.log, debtLog],
  };
}

/**
 * Concludes a debt resolution step, resuming remaining pendingQueue obligations if present,
 * or recirculating the in-flight card and concluding landing if queue is finished (US-F6.3).
 *
 * US-F7.5/D36: when the flow carries `resumeLanding` (escalated jail auto-fine
 * only) and the debtor did NOT go bankrupt, the deferred destination landing
 * resolves here instead of concluding the turn.
 */
export function concludeDebtResolution(
  state: GameSnapshot,
  flow: DebtResolutionFlow,
): GameSnapshot {
  const queue = flow.pendingQueue;
  if (queue && queue.length > 0) {
    return processNextObligation(state, queue, flow.rolledDoubles);
  }

  let finalState = state;
  if (finalState.activeCard !== null && finalState.decks !== null) {
    const nextDecks = returnCardToBottom(
      finalState.decks,
      finalState.activeCard.deck,
      finalState.activeCard.cardNumber,
    );
    finalState = {
      ...finalState,
      decks: nextDecks,
      activeCard: null,
    };
  }

  // D36 (US-F7.5): an escalated jail auto-fine defers its destination landing.
  // The debtor was released and the token moved by the third roll — now that
  // the fine debt has settled, the landing finally resolves. Existing
  // rent/tax/card escalations never set `resumeLanding`, so their conclusion
  // keeps the plain `concludeLanding` tail. The bankrupt guard is
  // defense-in-depth: completing insolvency (US-F11.3 Bankruptcy-to-bank, not
  // part of this story) will own that path and must NOT re-resolve a landing
  // for a debtor who went bankrupt on this debt.
  if (flow.resumeLanding !== undefined) {
    const bankrupt = finalState.players.find((p) => p.id === flow.debtor)?.bankrupt ?? false;
    if (!bankrupt) {
      return resolveSpaceLanding(
        finalState,
        flow.resumeLanding.spaceId,
        false,
        flow.resumeLanding.diceTotal,
      );
    }
  }

  return concludeLanding(finalState, flow.rolledDoubles);
}

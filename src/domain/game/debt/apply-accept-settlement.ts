import type { AcceptSettlementCommand } from '../commands';
import type { DebtResolutionFlow, GameSnapshot } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { concludeDebtResolution } from './conclude-debt-resolution';
import { canAcceptSettlement } from './debt-rules';

export function applyAcceptSettlement(
  state: GameSnapshot,
  command: AcceptSettlementCommand,
): GameSnapshot {
  const check = canAcceptSettlement(state, command.playerId);
  if (!check.allowed) {
    throw new Error(`cannot accept settlement: ${check.reason}`);
  }

  const flow = state.flow as DebtResolutionFlow;
  const proposal = flow.proposal!;
  const debtorId = flow.debtor;
  const creditorId = flow.creditor;
  if (creditorId === 'bank') {
    throw new Error('cannot accept settlement proposal: Bank does not accept barter');
  }

  const nextPlayers = state.players.map((p) => {
    if (p.id === debtorId) {
      return { ...p, cash: p.cash - proposal.cash };
    }
    if (p.id === creditorId) {
      return { ...p, cash: p.cash + proposal.cash };
    }
    return p;
  });

  const nextOwnership = { ...state.ownership };
  for (const offer of proposal.properties) {
    nextOwnership[offer.spaceId] = creditorId;
  }

  const entry: LogEntry = {
    id: `debt-settled-${state.log.length}-p${debtorId}`,
    kind: 'debt',
    players: [debtorId, creditorId],
    payload: {
      kind: 'debt',
      event: 'settled',
      debtorId,
      amount: flow.amount,
    },
  };

  const stateSettled: GameSnapshot = {
    ...state,
    players: nextPlayers,
    ownership: nextOwnership,
    flow: null,
    log: [...state.log, entry],
  };

  return concludeDebtResolution(stateSettled, flow);
}

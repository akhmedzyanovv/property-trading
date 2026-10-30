import type { PayDebtCommand } from '../commands';
import type { DebtResolutionFlow, GameSnapshot } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { concludeDebtResolution } from './conclude-debt-resolution';
import { canPayDebt } from './debt-rules';

export function applyPayDebt(
  state: GameSnapshot,
  command: PayDebtCommand,
): GameSnapshot {
  const check = canPayDebt(state, command.playerId);
  if (!check.allowed) {
    throw new Error(`cannot pay debt: ${check.reason}`);
  }

  const flow = state.flow as DebtResolutionFlow;
  const debtorId = flow.debtor;
  const creditorId = flow.creditor;
  const amount = flow.amount;

  const nextPlayers = state.players.map((p) => {
    if (p.id === debtorId) {
      return { ...p, cash: p.cash - amount };
    }
    if (creditorId !== 'bank' && p.id === creditorId) {
      return { ...p, cash: p.cash + amount };
    }
    return p;
  });

  const entry: LogEntry = {
    id: `debt-settled-${state.log.length}-p${debtorId}`,
    kind: 'debt',
    players: creditorId === 'bank' ? [debtorId] : [debtorId, creditorId],
    payload: {
      kind: 'debt',
      event: 'settled',
      debtorId,
      amount,
    },
  };

  const stateSettled: GameSnapshot = {
    ...state,
    players: nextPlayers,
    flow: null,
    log: [...state.log, entry],
  };

  return concludeDebtResolution(stateSettled, flow);
}

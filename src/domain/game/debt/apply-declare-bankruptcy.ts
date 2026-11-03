import type { DeclareBankruptcyCommand } from '../commands';
import type { DebtResolutionFlow, GameSnapshot } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { calculateForcedSaleValue, canDeclareBankruptcy } from './insolvency-rules';
import { concludeDebtResolution } from './conclude-debt-resolution';

export function applyDeclareBankruptcy(
  state: GameSnapshot,
  command: DeclareBankruptcyCommand,
): GameSnapshot {
  const check = canDeclareBankruptcy(state, command.playerId);
  if (!check.allowed) {
    throw new Error(`cannot declare bankruptcy: ${check.reason}`);
  }

  const flow = state.flow as DebtResolutionFlow;
  const debtorId = flow.debtor;
  const creditorId = flow.creditor;
  const amount = flow.amount;

  const valuation = calculateForcedSaleValue(state, debtorId);

  const nextPlayers = state.players.map((p) => {
    if (p.id === debtorId) {
      return { ...p, bankrupt: true };
    }
    return p;
  });

  // FR-M5: token removed from positions (bankrupt tokens never appear on board)
  const nextPositions = { ...state.positions };
  delete nextPositions[debtorId];

  const entry: LogEntry = {
    id: `debt-bankrupt-${state.log.length}-p${debtorId}`,
    kind: 'debt',
    players: creditorId === 'bank' ? [debtorId] : [debtorId, creditorId],
    payload: {
      kind: 'debt',
      event: 'bankrupt',
      debtorId,
      creditorId,
      amount,
      forcedSaleValue: valuation.forcedSaleValue,
      cash: valuation.cash,
      mortgageTotal: valuation.mortgageTotal,
    },
  };

  const stateBankrupt: GameSnapshot = {
    ...state,
    players: nextPlayers,
    positions: nextPositions,
    flow: null,
    log: [...state.log, entry],
  };

  return concludeDebtResolution(stateBankrupt, flow);
}

import type { CounterSettlementCommand } from '../commands';
import type { DebtResolutionFlow, GameSnapshot } from '../game-snapshot';
import { canCounterSettlement } from './debt-rules';

export function applyCounterSettlement(
  state: GameSnapshot,
  command: CounterSettlementCommand,
): GameSnapshot {
  const check = canCounterSettlement(state, command.playerId, command.cash, command.properties);
  if (!check.allowed) {
    throw new Error(`cannot counter settlement: ${check.reason}`);
  }

  const flow = state.flow as DebtResolutionFlow;
  const updatedFlow: DebtResolutionFlow = {
    ...flow,
    proposal: {
      cash: command.cash,
      properties: command.properties,
      proposedBy: command.playerId,
    },
  };

  return {
    ...state,
    flow: updatedFlow,
  };
}

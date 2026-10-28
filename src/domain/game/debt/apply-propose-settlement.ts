import type { ProposeSettlementCommand } from '../commands';
import type { DebtResolutionFlow, GameSnapshot } from '../game-snapshot';
import { canProposeSettlement } from './debt-rules';

export function applyProposeSettlement(
  state: GameSnapshot,
  command: ProposeSettlementCommand,
): GameSnapshot {
  const check = canProposeSettlement(state, command.playerId, command.cash, command.properties);
  if (!check.allowed) {
    throw new Error(`cannot propose settlement: ${check.reason}`);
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

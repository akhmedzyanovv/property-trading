import type { RejectSettlementCommand } from '../commands';
import type { DebtResolutionFlow, GameSnapshot } from '../game-snapshot';
import { canRejectSettlement } from './debt-rules';

export function applyRejectSettlement(
  state: GameSnapshot,
  command: RejectSettlementCommand,
): GameSnapshot {
  const check = canRejectSettlement(state, command.playerId);
  if (!check.allowed) {
    throw new Error(`cannot reject settlement: ${check.reason}`);
  }

  const flow = state.flow as DebtResolutionFlow;
  const updatedFlow: DebtResolutionFlow = {
    ...flow,
    proposal: null,
  };

  return {
    ...state,
    flow: updatedFlow,
  };
}

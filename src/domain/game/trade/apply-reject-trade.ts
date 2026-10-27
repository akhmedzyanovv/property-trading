import type { RejectTradeCommand } from '../commands';
import type { GameSnapshot } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { canRejectTrade } from './trade-rules';

export function applyRejectTrade(state: GameSnapshot, command: RejectTradeCommand): GameSnapshot {
  const check = canRejectTrade(state, command.playerId);
  if (!check.allowed) {
    throw new Error(`cannot reject trade: ${check.reason}`);
  }

  const flow = state.flow;
  if (!flow || flow.kind !== 'trade-offer') {
    throw new Error('no trade offer active');
  }

  const entry: LogEntry = {
    id: `trade-rejected-${state.log.length}-p${command.playerId}`,
    kind: 'trade',
    payload: {
      kind: 'trade',
      event: 'rejected',
      playerId: command.playerId,
    },
    players: [flow.from, flow.to],
  };

  return {
    ...state,
    flow: null,
    log: [...state.log, entry],
  };
}

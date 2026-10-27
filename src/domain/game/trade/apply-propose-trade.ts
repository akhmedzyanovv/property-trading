import type { ProposeTradeCommand } from '../commands';
import type { GameSnapshot, TradeOfferFlow } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { canProposeTrade } from './trade-rules';

export function applyProposeTrade(state: GameSnapshot, command: ProposeTradeCommand): GameSnapshot {
  const check = canProposeTrade(state, command.playerId, command.to, command.offered, command.requested);
  if (!check.allowed) {
    throw new Error(`cannot propose trade: ${check.reason}`);
  }

  const flow: TradeOfferFlow = {
    kind: 'trade-offer',
    from: command.playerId,
    to: command.to,
    offered: command.offered,
    requested: command.requested,
    stage: 'proposed',
  };

  const entry: LogEntry = {
    id: `trade-offer-${state.log.length}-p${command.playerId}`,
    kind: 'trade',
    payload: {
      kind: 'trade',
      event: 'offered',
      fromId: command.playerId,
      toId: command.to,
    },
    players: [command.playerId, command.to],
  };

  return {
    ...state,
    flow,
    log: [...state.log, entry],
  };
}

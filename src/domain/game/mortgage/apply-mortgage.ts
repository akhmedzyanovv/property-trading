import { BOARD_SPACES } from '../../board/board-data';
import { payPlayerFromBank } from '../bank';
import type { MortgageCommand } from '../commands';
import type { GameSnapshot } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { canMortgageProperty } from './mortgage-rules';

export function applyMortgage(state: GameSnapshot, command: MortgageCommand): GameSnapshot {
  const check = canMortgageProperty(state, command.spaceId, command.playerId);
  if (!check.allowed) {
    throw new Error(`cannot mortgage space ${command.spaceId}: ${check.reason}`);
  }

  const stateAfterPay = payPlayerFromBank(state, command.playerId, check.mortgageValue);

  const nextMortgaged = {
    ...stateAfterPay.mortgaged,
    [command.spaceId]: true as const,
  };

  const space = BOARD_SPACES[command.spaceId];
  const logEntry: LogEntry = {
    id: `mortgage-${state.log.length}-p${command.playerId}`,
    kind: 'mortgage',
    payload: {
      kind: 'mortgage',
      playerId: command.playerId,
      spaceId: command.spaceId,
      spaceName: space.names.en,
      amount: check.mortgageValue,
    },
    players: [command.playerId],
  };

  return {
    ...stateAfterPay,
    mortgaged: nextMortgaged,
    log: [...stateAfterPay.log, logEntry],
  };
}

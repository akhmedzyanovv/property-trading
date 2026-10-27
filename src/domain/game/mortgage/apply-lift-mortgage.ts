import { BOARD_SPACES } from '../../board/board-data';
import { chargePlayerToBank } from '../bank';
import type { LiftMortgageCommand } from '../commands';
import type { GameSnapshot } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { canLiftMortgage } from './mortgage-rules';

export function applyLiftMortgage(state: GameSnapshot, command: LiftMortgageCommand): GameSnapshot {
  const check = canLiftMortgage(state, command.spaceId, command.playerId);
  if (!check.allowed) {
    throw new Error(`cannot lift mortgage from space ${command.spaceId}: ${check.reason}`);
  }

  const stateAfterCharge = chargePlayerToBank(state, command.playerId, check.liftCost);

  const nextMortgaged = { ...stateAfterCharge.mortgaged };
  delete nextMortgaged[command.spaceId];

  const space = BOARD_SPACES[command.spaceId];
  const logEntry: LogEntry = {
    id: `lift-mortgage-${state.log.length}-p${command.playerId}`,
    kind: 'lift-mortgage',
    payload: {
      kind: 'lift-mortgage',
      playerId: command.playerId,
      spaceId: command.spaceId,
      spaceName: space.names.en,
      amount: check.liftCost,
    },
    players: [command.playerId],
  };

  return {
    ...stateAfterCharge,
    mortgaged: nextMortgaged,
    log: [...stateAfterCharge.log, logEntry],
  };
}

import { BOARD_SPACES } from '../../board/board-data';
import { chargePlayerToBank } from '../bank';
import type { BuildCommand } from '../commands';
import type { GameSnapshot } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { canBuildOnSite, numericBuildingLevel } from './building-rules';

export function applyBuild(state: GameSnapshot, command: BuildCommand): GameSnapshot {
  const check = canBuildOnSite(state, command.spaceId, command.playerId);
  if (!check.allowed) {
    throw new Error(`cannot build on space ${command.spaceId}: ${check.reason}`);
  }

  const stateAfterCharge = chargePlayerToBank(state, command.playerId, check.cost);
  const curNumeric = numericBuildingLevel(state.buildings[command.spaceId]);

  let nextStock = { ...stateAfterCharge.buildingStock };
  if (curNumeric === 4) {
    // 4 houses returned to Bank, 1 hotel consumed
    nextStock = {
      houses: nextStock.houses + 4,
      hotels: nextStock.hotels - 1,
    };
  } else {
    // 1 house consumed
    nextStock = {
      ...nextStock,
      houses: nextStock.houses - 1,
    };
  }

  const logEntry: LogEntry = {
    id: `build-${state.log.length}-p${command.playerId}`,
    kind: 'build',
    payload: {
      kind: 'build',
      playerId: command.playerId,
      spaceId: command.spaceId,
      spaceName: BOARD_SPACES[command.spaceId].names.en,
      level: check.nextLevel,
      amount: check.cost,
    },
    players: [command.playerId],
  };

  return {
    ...stateAfterCharge,
    buildings: {
      ...stateAfterCharge.buildings,
      [command.spaceId]: check.nextLevel,
    },
    buildingStock: nextStock,
    log: [...stateAfterCharge.log, logEntry],
  };
}

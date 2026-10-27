import { BOARD_SPACES } from '../../board/board-data';
import { payPlayerFromBank } from '../bank';
import type { SellCommand } from '../commands';
import type { GameSnapshot } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { canSellFromSite, numericBuildingLevel } from './building-rules';

export function applySell(state: GameSnapshot, command: SellCommand): GameSnapshot {
  const check = canSellFromSite(state, command.spaceId, command.playerId);
  if (!check.allowed) {
    throw new Error(`cannot sell from space ${command.spaceId}: ${check.reason}`);
  }

  const stateAfterPay = payPlayerFromBank(state, command.playerId, check.refund);
  const curNumeric = numericBuildingLevel(state.buildings[command.spaceId]);

  let nextStock = { ...stateAfterPay.buildingStock };
  if (curNumeric === 5) {
    // Hotel returned to Bank, 4 houses distributed from Bank
    nextStock = {
      houses: nextStock.houses - 4,
      hotels: nextStock.hotels + 1,
    };
  } else {
    // 1 house returned to Bank
    nextStock = {
      ...nextStock,
      houses: nextStock.houses + 1,
    };
  }

  const nextBuildings = { ...stateAfterPay.buildings };
  if (check.nextLevel === 0) {
    delete nextBuildings[command.spaceId];
  } else {
    nextBuildings[command.spaceId] = check.nextLevel;
  }

  const logEntry: LogEntry = {
    id: `sell-${state.log.length}-p${command.playerId}`,
    kind: 'sell',
    payload: {
      kind: 'sell',
      playerId: command.playerId,
      spaceId: command.spaceId,
      spaceName: BOARD_SPACES[command.spaceId].names.en,
      level: check.nextLevel,
      amount: check.refund,
    },
    players: [command.playerId],
  };

  return {
    ...stateAfterPay,
    buildings: nextBuildings,
    buildingStock: nextStock,
    log: [...stateAfterPay.log, logEntry],
  };
}

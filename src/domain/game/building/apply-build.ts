import { BOARD_SPACES, MIN_BUILDING_BID_FLOOR } from '../../board/board-data';
import { chargePlayerToBank } from '../bank';
import type { BuildCommand } from '../commands';
import type { GameSnapshot } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { canBuildOnSite, numericBuildingLevel } from './building-rules';

export function applyBuild(state: GameSnapshot, command: BuildCommand): GameSnapshot {
  const check = canBuildOnSite(state, command.spaceId, command.playerId);
  if (!check.allowed) {
    if (check.reason === 'finite-stock-houses' || check.reason === 'finite-stock-hotels') {
      const curNumeric = numericBuildingLevel(state.buildings[command.spaceId]);
      const buildingType: 'house' | 'hotel' = curNumeric === 4 ? 'hotel' : 'house';
      const logEntry: LogEntry = {
        id: `auction-${state.log.length}-shortage-p${command.playerId}`,
        kind: 'auction',
        blocking: true,
        payload: {
          kind: 'auction',
          event: 'shortage-opened',
          playerId: command.playerId,
          buildingType,
          floor: MIN_BUILDING_BID_FLOOR,
        },
        players: [command.playerId],
      };
      return {
        ...state,
        flow: {
          kind: 'auction',
          cause: 'stock-shortage',
          buildingType,
          floor: MIN_BUILDING_BID_FLOOR,
          currentBid: 0,
          highBidder: null,
          slot: command.playerId,
          passed: [],
        },
        log: [...state.log, logEntry],
      };
    }
    throw new Error(`cannot build on space ${command.spaceId}: ${check.reason}`);
  }

  const player = state.players.find((p) => p.id === command.playerId);
  const curNumeric = numericBuildingLevel(state.buildings[command.spaceId]);
  const isHotel = curNumeric === 4;
  const hasWonUnit = isHotel
    ? (player?.unplacedHotels ?? 0) > 0
    : (player?.unplacedHouses ?? 0) > 0;

  let stateAfterPlayerUpdate = state;
  if (hasWonUnit) {
    stateAfterPlayerUpdate = {
      ...state,
      players: state.players.map((p) =>
        p.id === command.playerId
          ? {
              ...p,
              unplacedHouses: isHotel ? p.unplacedHouses : Math.max(0, (p.unplacedHouses ?? 1) - 1),
              unplacedHotels: isHotel ? Math.max(0, (p.unplacedHotels ?? 1) - 1) : p.unplacedHotels,
            }
          : p,
      ),
    };
  }

  const stateAfterCharge = chargePlayerToBank(stateAfterPlayerUpdate, command.playerId, check.cost);

  let nextStock = { ...stateAfterCharge.buildingStock };
  if (hasWonUnit) {
    if (isHotel) {
      // 4 houses returned to Bank, hotel came from won player inventory
      nextStock = {
        ...nextStock,
        houses: nextStock.houses + 4,
      };
    }
    // won house: inventory consumed, Bank stock remains untouched
  } else {
    if (isHotel) {
      nextStock = {
        houses: nextStock.houses + 4,
        hotels: nextStock.hotels - 1,
      };
    } else {
      nextStock = {
        ...nextStock,
        houses: nextStock.houses - 1,
      };
    }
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

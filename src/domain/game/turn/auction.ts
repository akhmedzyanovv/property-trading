import type { GameSnapshot } from '../game-snapshot';
import type { BidCommand, PassCommand } from '../commands';
import type { LogEntry } from '../log-entry';
import type { PlayerId } from '../player';
import { BOARD_SPACES, MIN_BUILDING_BID_FLOOR } from '../../board/board-data';
import { chargePlayerToBank } from '../bank';
import { concludeLanding } from './conclude-landing';

/**
 * US-F4.2 — Pure domain reducers for the immediate auction (FR-E2, UI-1, D2, A2).
 *
 * Rules:
 * - Validate turn order: must be flow.slot, player must not already be in flow.passed.
 * - Opening bid has no minimum beyond £1 quantum (amount >= 1).
 * - Subsequent bid must be strictly greater than flow.currentBid and <= player.cash.
 * - Slot rotates in seat order to next standing bidder (skipping passed and bankrupt players).
 * - Automatic sale when 1 standing bidder remains and highBidder is set:
 *   debit winner's cash to Bank, transfer ownership, log won event, flow = null, concludeLanding.
 * - Automatic no-sale when all active players pass without placing any bid:
 *   deed remains unowned in Bank, flow = null, concludeLanding.
 *
 * Pure and immutable; zero external dependencies (NFR-2).
 */

function getNextSlot(
  players: GameSnapshot['players'],
  currentSlot: PlayerId,
  passed: readonly PlayerId[],
): PlayerId {
  const n = players.length;
  for (let offset = 1; offset < n; offset++) {
    const candidateId = (currentSlot + offset) % n;
    const candidate = players.find((p) => p.id === candidateId);
    if (candidate && !candidate.bankrupt && !passed.includes(candidateId)) {
      return candidateId;
    }
  }
  return currentSlot;
}

export function applyBid(state: GameSnapshot, command: BidCommand): GameSnapshot {
  const flow = state.flow;
  if (!flow || flow.kind !== 'auction') {
    throw new Error('no auction is currently open');
  }
  if (flow.slot !== command.playerId) {
    throw new Error(
      `it is player ${flow.slot}'s bidding slot, not player ${command.playerId}'s`,
    );
  }
  if (flow.passed.includes(command.playerId)) {
    throw new Error(`player ${command.playerId} has already passed this auction`);
  }

  const player = state.players.find((p) => p.id === command.playerId);
  if (!player) {
    throw new Error(`player ${command.playerId} is not on the game roster`);
  }
  if (player.bankrupt) {
    throw new Error(`player ${command.playerId} is bankrupt and cannot participate in auctions`);
  }

  const amount = command.amount;
  if (!Number.isInteger(amount) || amount < 1) {
    throw new Error(`bid amount must be a positive integer, got ${amount}`);
  }

  if (flow.cause === 'stock-shortage' && flow.currentBid === 0) {
    const floor = flow.floor ?? MIN_BUILDING_BID_FLOOR;
    if (amount < floor) {
      throw new Error(`opening bid £${amount} must be at least the floor £${floor}`);
    }
  }

  if (amount <= flow.currentBid) {
    throw new Error(
      `bid amount £${amount} must be strictly greater than current bid £${flow.currentBid}`,
    );
  }

  if (amount > player.cash) {
    throw new Error(
      `player ${player.name} cannot bid £${amount} with cash balance £${player.cash}`,
    );
  }

  const bidLog: LogEntry = {
    id: `auction-${state.log.length}-bid-p${command.playerId}`,
    kind: 'auction',
    blocking: true,
    payload: {
      kind: 'auction',
      event: 'bid',
      bidderId: command.playerId,
      amount,
    },
    players: [command.playerId],
  };

  const standing = state.players.filter(
    (p) => !p.bankrupt && !flow.passed.includes(p.id),
  );

  // If only 1 standing bidder remains (all other active players passed prior to this bid)
  if (standing.length === 1) {
    const spaceId = flow.space;
    const isShortage = flow.cause === 'stock-shortage';
    const isHotel = flow.buildingType === 'hotel';
    const spaceName = isShortage
      ? (isHotel ? 'Hotel' : 'House')
      : (spaceId !== undefined ? BOARD_SPACES[spaceId].names.en : 'Property');
    const stateWithBidLog: GameSnapshot = {
      ...state,
      log: [...state.log, bidLog],
    };
    const stateAfterDebit = chargePlayerToBank(stateWithBidLog, command.playerId, amount);

    const wonLog: LogEntry = {
      id: `auction-${stateAfterDebit.log.length}-won-p${command.playerId}`,
      kind: 'auction',
      payload: {
        kind: 'auction',
        event: 'won',
        winnerId: command.playerId,
        spaceName,
        amount,
      },
      players: [command.playerId],
    };

    if (isShortage) {
      return {
        ...stateAfterDebit,
        players: stateAfterDebit.players.map((p) =>
          p.id === command.playerId
            ? {
                ...p,
                unplacedHouses: isHotel ? p.unplacedHouses : (p.unplacedHouses ?? 0) + 1,
                unplacedHotels: isHotel ? (p.unplacedHotels ?? 0) + 1 : p.unplacedHotels,
              }
            : p,
        ),
        flow: null,
        log: [...stateAfterDebit.log, wonLog],
      };
    }

    const stateAfterWon: GameSnapshot = {
      ...stateAfterDebit,
      ownership:
        spaceId !== undefined
          ? { ...stateAfterDebit.ownership, [spaceId]: command.playerId }
          : stateAfterDebit.ownership,
      flow: null,
      log: [...stateAfterDebit.log, wonLog],
    };

    if (flow.cause === 'bankruptcy' && flow.remainingSpaces && flow.remainingSpaces.length > 0) {
      const [nextSpace, ...rest] = flow.remainingSpaces;
      const nextSlot = getNextSlot(stateAfterWon.players, command.playerId, []);
      return {
        ...stateAfterWon,
        flow: {
          kind: 'auction',
          space: nextSpace,
          highBidder: null,
          slot: nextSlot,
          passed: [],
          currentBid: 0,
          cause: 'bankruptcy',
          remainingSpaces: rest,
        },
      };
    }

    const rolledDoubles = state.turn?.doublesRollAgain ?? false;
    return concludeLanding(stateAfterWon, rolledDoubles);
  }

  const nextSlot = getNextSlot(state.players, command.playerId, flow.passed);

  return {
    ...state,
    flow: {
      ...flow,
      currentBid: amount,
      highBidder: command.playerId,
      slot: nextSlot,
    },
    log: [...state.log, bidLog],
  };
}

export function applyPass(state: GameSnapshot, command: PassCommand): GameSnapshot {
  const flow = state.flow;
  if (!flow || flow.kind !== 'auction') {
    throw new Error('no auction is currently open');
  }
  if (flow.slot !== command.playerId) {
    throw new Error(
      `it is player ${flow.slot}'s bidding slot, not player ${command.playerId}'s`,
    );
  }
  if (flow.passed.includes(command.playerId)) {
    throw new Error(`player ${command.playerId} has already passed this auction`);
  }

  const newPassed = [...flow.passed, command.playerId];
  const standing = state.players.filter(
    (p) => !p.bankrupt && !newPassed.includes(p.id),
  );

  const passLog: LogEntry = {
    id: `auction-${state.log.length}-pass-p${command.playerId}`,
    kind: 'auction',
    blocking: true,
    payload: {
      kind: 'auction',
      event: 'pass',
      passerId: command.playerId,
    },
    players: [command.playerId],
  };

  const stateWithPassLog: GameSnapshot = {
    ...state,
    log: [...state.log, passLog],
  };

  const rolledDoubles = state.turn?.doublesRollAgain ?? false;

  // Case 1: All active players passed without any bids -> No sale
  if (standing.length === 0 && (flow.highBidder == null)) {
    const stateAfterNoSale: GameSnapshot = {
      ...stateWithPassLog,
      flow: null,
    };
    if (flow.cause === 'bankruptcy' && flow.remainingSpaces && flow.remainingSpaces.length > 0) {
      const [nextSpace, ...rest] = flow.remainingSpaces;
      const nextSlot = getNextSlot(stateAfterNoSale.players, command.playerId, []);
      return {
        ...stateAfterNoSale,
        flow: {
          kind: 'auction',
          space: nextSpace,
          highBidder: null,
          slot: nextSlot,
          passed: [],
          currentBid: 0,
          cause: 'bankruptcy',
          remainingSpaces: rest,
        },
      };
    }
    if (flow.cause === 'stock-shortage') {
      return stateAfterNoSale;
    }
    return concludeLanding(stateAfterNoSale, rolledDoubles);
  }

  // Case 2: Exactly 1 standing bidder remains and there is a highBidder -> High bidder wins!
  if (standing.length === 1 && flow.highBidder != null) {
    const winnerId = flow.highBidder;
    const spaceId = flow.space;
    const isShortage = flow.cause === 'stock-shortage';
    const isHotel = flow.buildingType === 'hotel';
    const spaceName = isShortage
      ? (isHotel ? 'Hotel' : 'House')
      : (spaceId !== undefined ? BOARD_SPACES[spaceId].names.en : 'Property');
    const winningAmount = flow.currentBid;

    const stateAfterDebit = chargePlayerToBank(stateWithPassLog, winnerId, winningAmount);

    const wonLog: LogEntry = {
      id: `auction-${stateAfterDebit.log.length}-won-p${winnerId}`,
      kind: 'auction',
      payload: {
        kind: 'auction',
        event: 'won',
        winnerId,
        spaceName,
        amount: winningAmount,
      },
      players: [winnerId],
    };

    if (isShortage) {
      return {
        ...stateAfterDebit,
        players: stateAfterDebit.players.map((p) =>
          p.id === winnerId
            ? {
                ...p,
                unplacedHouses: isHotel ? p.unplacedHouses : (p.unplacedHouses ?? 0) + 1,
                unplacedHotels: isHotel ? (p.unplacedHotels ?? 0) + 1 : p.unplacedHotels,
              }
            : p,
        ),
        flow: null,
        log: [...stateAfterDebit.log, wonLog],
      };
    }

    const stateAfterWon: GameSnapshot = {
      ...stateAfterDebit,
      ownership:
        spaceId !== undefined
          ? { ...stateAfterDebit.ownership, [spaceId]: winnerId }
          : stateAfterDebit.ownership,
      flow: null,
      log: [...stateAfterDebit.log, wonLog],
    };

    if (flow.cause === 'bankruptcy' && flow.remainingSpaces && flow.remainingSpaces.length > 0) {
      const [nextSpace, ...rest] = flow.remainingSpaces;
      const nextSlot = getNextSlot(stateAfterWon.players, winnerId, []);
      return {
        ...stateAfterWon,
        flow: {
          kind: 'auction',
          space: nextSpace,
          highBidder: null,
          slot: nextSlot,
          passed: [],
          currentBid: 0,
          cause: 'bankruptcy',
          remainingSpaces: rest,
        },
      };
    }

    return concludeLanding(stateAfterWon, rolledDoubles);
  }

  // Case 3: More standing bidders remain (or standing === 1 but highBidder === null, waiting for remaining player to bid/pass)
  const nextSlot = getNextSlot(state.players, command.playerId, newPassed);

  return {
    ...stateWithPassLog,
    flow: {
      ...flow,
      passed: newPassed,
      slot: nextSlot,
    },
  };
}

import { TITLE_DEEDS, BOARD_SPACES } from '../../board/board-data';
import type { GameSnapshot } from '../game-snapshot';
import type { BuyCommand, DeclineBuyCommand } from '../commands';
import type { LogEntry } from '../log-entry';
import { chargePlayerToBank } from '../bank';
import { concludeLanding } from './conclude-landing';

/**
 * US-F4.1 — pure domain reducers for buying or declining landed properties (FR-E1, FR-E2, D2).
 *
 * Rules:
 * - `applyBuy`:
 *   - Only the landing player whose buy-decision is active can buy (FR-E1).
 *   - Debits the printed Title Deed price to the Bank (FR-A2) via `chargePlayerToBank`.
 *   - Transfers ownership to the buyer in `ownership`.
 *   - Appends a structured `log.buy` log entry.
 *   - Clears `flow`.
 *   - Concludes the turn: grants extra roll if `doublesRollAgain`, else rotates to next player.
 *
 * - `applyDeclineBuy`:
 *   - Only the landing player whose buy-decision is active can decline.
 *   - Title deed remains unowned (Bank-held, D2).
 *   - Appends a structured `log.auction_declined` log entry (`blocking: true`).
 *   - Transitions `flow` to mandatory immediate auction (`kind: 'auction'`).
 *   - Turn remains held at the landing player (`FR-D5`).
 *
 * Pure and immutable; zero external dependencies (NFR-2).
 */

export function applyBuy(state: GameSnapshot, command: BuyCommand): GameSnapshot {
  const flow = state.flow;
  if (!flow || flow.kind !== 'buy-decision') {
    throw new Error('no buy decision is currently pending');
  }
  if (flow.player !== command.playerId) {
    throw new Error(
      `it is player ${flow.player}'s buy decision, not player ${command.playerId}'s`,
    );
  }

  const spaceId = flow.space;
  const deed = TITLE_DEEDS[spaceId];
  if (!deed) {
    throw new Error(`corrupt state: space ${spaceId} has no Title Deed`);
  }

  const player = state.players.find((p) => p.id === command.playerId);
  if (!player) {
    throw new Error(`player ${command.playerId} is not on the game roster`);
  }

  if (player.cash < deed.price) {
    throw new Error(
      `player ${player.name} cannot afford ${BOARD_SPACES[spaceId].names.en} for £${deed.price} with cash £${player.cash}`,
    );
  }

  // Debit price to the Bank
  const stateAfterDebit = chargePlayerToBank(state, command.playerId, deed.price);

  const buyLog: LogEntry = {
    id: `buy-${state.log.length}-p${command.playerId}`,
    kind: 'buy',
    payload: {
      kind: 'buy',
      playerId: command.playerId,
      spaceName: BOARD_SPACES[spaceId].names.en,
      amount: deed.price,
    },
    players: [command.playerId],
  };

  const stateAfterBuy: GameSnapshot = {
    ...stateAfterDebit,
    ownership: {
      ...stateAfterDebit.ownership,
      [spaceId]: command.playerId,
    },
    flow: null,
    log: [...stateAfterDebit.log, buyLog],
  };

  const rolledDoubles = state.turn?.doublesRollAgain ?? false;
  return concludeLanding(stateAfterBuy, rolledDoubles);
}

export function applyDeclineBuy(state: GameSnapshot, command: DeclineBuyCommand): GameSnapshot {
  const flow = state.flow;
  if (!flow || flow.kind !== 'buy-decision') {
    throw new Error('no buy decision is currently pending');
  }
  if (flow.player !== command.playerId) {
    throw new Error(
      `it is player ${flow.player}'s buy decision, not player ${command.playerId}'s`,
    );
  }

  const spaceId = flow.space;

  const declineLog: LogEntry = {
    id: `auction-${state.log.length}-p${command.playerId}`,
    kind: 'auction',
    blocking: true,
    payload: {
      kind: 'auction',
      event: 'declined',
      playerId: command.playerId,
      spaceName: BOARD_SPACES[spaceId].names.en,
    },
    players: [command.playerId],
  };

  return {
    ...state,
    flow: {
      kind: 'auction',
      space: spaceId,
      highBidder: null,
      slot: command.playerId,
      passed: [],
      currentBid: 0,
      cause: 'decline',
    },
    log: [...state.log, declineLog],
  };
}

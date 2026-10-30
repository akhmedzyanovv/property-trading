import type { SpaceId } from '../../board/space';
import { TAX_AMOUNTS } from '../../board/space';
import type { GameSnapshot } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import { concludeLanding } from '../turn/conclude-landing';

/**
 * Maps tax space IDs to their fixed canon amounts (FR-H1, US-F7.1).
 * Space 4: Income Tax (£200)
 * Space 38: Luxury Tax (£100)
 */
export const TAX_SPACE_AMOUNTS: Readonly<Record<number, number>> = {
  4: TAX_AMOUNTS.incomeTax,
  38: TAX_AMOUNTS.luxuryTax,
};

/**
 * US-F7.1 — Income Tax and Luxury Tax landing resolution (FR-H1, D3, D13).
 *
 * Transfers the fixed amount from the landing player to the Bank.
 * If player cash is insufficient:
 * - No partial debit occurs;
 * - The entire tax debt escalates to a blocking DebtResolutionFlow with creditor: 'bank';
 * - A blocking debt log is appended, holding subsequent rolls (D13).
 *
 * Pure and immutable.
 */
export function applyTaxLanding(
  state: GameSnapshot,
  dest: SpaceId,
  rolledDoubles: boolean,
): GameSnapshot {
  const turn = state.turn;
  if (turn === null) {
    throw new Error('cannot resolve tax landing: no active turn');
  }
  const playerId = turn.player;
  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    throw new Error(`player ${playerId} not found in state`);
  }

  const taxAmount = TAX_SPACE_AMOUNTS[dest];
  if (taxAmount === undefined) {
    throw new Error(`space ${dest} is not a tax space`);
  }

  if (player.cash >= taxAmount) {
    const taxLog: LogEntry = {
      id: `tax-${state.log.length}-p${playerId}`,
      kind: 'tax',
      players: [playerId],
      payload: {
        kind: 'tax',
        playerId,
        amount: taxAmount,
      },
    };

    const nextPlayers = state.players.map((p) =>
      p.id === playerId ? { ...p, cash: p.cash - taxAmount } : p,
    );

    const stateWithDeduction: GameSnapshot = {
      ...state,
      players: nextPlayers,
      log: [...state.log, taxLog],
    };

    return concludeLanding(stateWithDeduction, rolledDoubles);
  }

  // Insufficient cash: escalate to DebtResolutionFlow with creditor: 'bank' (D13)
  const debtLog: LogEntry = {
    id: `debt-${state.log.length}-p${playerId}`,
    kind: 'debt',
    players: [playerId],
    blocking: true,
    payload: {
      kind: 'debt',
      event: 'pending',
      debtorId: playerId,
      creditorId: 'bank',
      amount: taxAmount,
    },
  };

  return {
    ...state,
    flow: {
      kind: 'debt-resolution',
      debtor: playerId,
      creditor: 'bank',
      amount: taxAmount,
      rolledDoubles,
      spaceId: dest,
    },
    log: [...state.log, debtLog],
  };
}

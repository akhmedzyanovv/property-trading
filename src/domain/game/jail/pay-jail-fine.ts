import type { PayJailFineCommand } from '../commands';
import type { GameSnapshot } from '../game-snapshot';
import type { LogEntry } from '../log-entry';

/**
 * US-F7.4 — paying £50 to the Bank before rolling to exit Jail (FR-I3, UI-7).
 *
 * Releases the player from jail, resets consecutive jailed turn count to 0,
 * debits £50 from player cash, and leaves the turn phase in 'awaiting-roll'
 * for the acting player to take their normal roll.
 *
 * Pure and immutable.
 */
export function applyPayJailFine(state: GameSnapshot, command: PayJailFineCommand): GameSnapshot {
  const turn = state.turn;
  if (turn === null) {
    throw new Error('cannot pay jail fine: no active turn');
  }
  if (turn.phase !== 'awaiting-roll') {
    throw new Error(`cannot pay jail fine: turn phase is ${turn.phase} (expected awaiting-roll)`);
  }
  if (turn.player !== command.playerId) {
    throw new Error(
      `cannot pay jail fine: it is player ${turn.player}'s turn, not player ${command.playerId}'s`,
    );
  }
  const player = state.players.find((p) => p.id === command.playerId);
  if (player === undefined) {
    throw new Error(`cannot pay jail fine: player ${command.playerId} is not in the game`);
  }
  if (!player.inJail) {
    throw new Error(`cannot pay jail fine: player ${player.name} is not in jail`);
  }
  if (player.cash < 50) {
    // Insufficient cash: escalate to DebtResolutionFlow with creditor: 'bank' (D13, US-F7.5 pattern)
    const debtLog: LogEntry = {
      id: `debt-${state.log.length}-p${player.id}`,
      kind: 'debt',
      players: [player.id],
      blocking: true,
      payload: {
        kind: 'debt',
        event: 'pending',
        debtorId: player.id,
        creditorId: 'bank',
        amount: 50,
      },
    };

    return {
      ...state,
      players: state.players.map((p) =>
        p.id === player.id
          ? {
              ...p,
              inJail: false,
              jailTurns: 0,
            }
          : p,
      ),
      flow: {
        kind: 'debt-resolution',
        debtor: player.id,
        creditor: 'bank',
        amount: 50,
        rolledDoubles: false,
      },
      log: [...state.log, debtLog],
    };
  }

  const logEntry: LogEntry = {
    id: `jail-${state.log.length}-p${player.id}`,
    kind: 'jail',
    players: [player.id],
    payload: {
      kind: 'jail',
      event: 'fine',
      playerId: player.id,
      amount: 50,
    },
  };

  const nextPlayers = state.players.map((p) =>
    p.id === player.id
      ? {
          ...p,
          cash: p.cash - 50,
          inJail: false,
          jailTurns: 0,
        }
      : p,
  );

  return {
    ...state,
    players: nextPlayers,
    log: [...state.log, logEntry],
  };
}

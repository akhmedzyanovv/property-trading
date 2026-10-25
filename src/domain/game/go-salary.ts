import { GO_SALARY } from '../board/board-data';
import type { GameSnapshot } from './game-snapshot';
import type { LogEntry } from './log-entry';
import type { MovementEvent } from './game-snapshot';
import type { PlayerId } from './player';
import { payPlayerFromBank } from './bank';

/**
 * US-F3.4 — GO salary rule (FR-D4/FR-G2): pays £200 from the Bank when a
 * movement path crosses or lands on GO (space 0). Never pays for jailing or
 * backwards moves — those either do not call this function or their path does
 * not include GO after the starting space.
 *
 * Pure and immutable; returns the input state unchanged when no salary is due.
 * Reusable by F6 (card-driven movement) — the salary rule is owned here,
 * only the card-movement trigger is F6 scope.
 */
export function applyGoSalary(
  state: GameSnapshot,
  movement: MovementEvent,
  playerId: PlayerId,
): GameSnapshot {
  // GO appears in the path after the starting space → crossed or landed on.
  // The starting space itself is excluded: beginning a turn on GO does not
  // trigger salary (only crossing or landing on it during movement does).
  if (!movement.path.slice(1).includes(0)) return state;

  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    throw new Error(`player ${playerId} is not a seat in this game`);
  }

  const salaryLog: LogEntry = {
    id: `salary-${state.log.length}-p${playerId}`,
    kind: 'salary',
    payload: {
      kind: 'salary',
      playerId,
      amount: GO_SALARY,
    },
    players: [playerId],
  };

  return {
    ...payPlayerFromBank(state, playerId, GO_SALARY),
    log: [...state.log, salaryLog],
  };
}

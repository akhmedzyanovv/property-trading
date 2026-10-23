import type { SpaceId } from '../../board/space';
import type { LogEntry } from '../log-entry';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerId } from '../player';
import type { RollCommand } from '../commands';
import { dieFace } from '../roll-dice';

/**
 * US-F3.1 — the turn roll reducer (FR-D1/FR-B3): the active player rolls 2d6
 * and their token advances clockwise by the sum. Dice arrive on the command
 * (NFR-3/ADR-0001 "commands carry their own randomness") — replaying the same
 * command sequence derives the identical state, with no RNG/Date/timers
 * anywhere in the derive path.
 *
 * User-confirmed interim resolutions (2026-10-23):
 * - Doubles confer nothing until F3.2 → the turn always rotates to the next
 *   seat in order, `doublesRollAgain: false`. That rotation tail is the one
 *   point F3.2 (extra roll) and F3.5 (barrier timing) will rewrite.
 * - GO crossing grants no salary and logs nothing about it (F3.4 scope).
 * - Two or more tokens may share a space — no displacement or merging (FR-D1).
 * - The log entry reads exactly `{name} rolled {a} + {b} = {total}.` mirroring
 *   the F2.3 roll-off engine precedent; the destination stays board-visible.
 * - F12 constraint: deterministic ids are derived from the PRE-append log
 *   length (`roll-{N}-p{k}` / `mvt-roll-{N}-p{k}`), so they assume an
 *   append-only log — self-heal must never reindex or prune history (lastMovement
 *   is last-wins, so its exposure is limited).
 *
 * Pure and immutable; no framework/network is touched (NFR-2).
 */

/** Name of a seat for honest guard messages (fallback mirrors the view helper). */
function nameOf(state: GameSnapshot, id: PlayerId): string {
  return state.players.find((p) => p.id === id)?.name ?? `player ${id}`;
}

/**
 * Applies one turn-roll `command` to `state` immutably: moves the acting
 * player's token clockwise by the die sum, records the movement event and one
 * roll log entry, and rotates the turn to the next seat in order
 * (`awaiting-roll`) — no landing outcomes exist in F3.1 (buy/rent/auction,
 * barrier, salary are F4/F5/F3.4/F3.5 scope). `rollOff` stays `null`; every
 * other interface field spreads unchanged.
 *
 * @throws Error unless `state` is a started game awaiting the active seat's
 * roll, the command belongs to that seat with fresh integer 1–6 faces, and the
 * acting player is neither jailed (F7) nor bankrupt (F11) with a recorded
 * position (corrupt state otherwise).
 */
export function applyTurnRoll(state: GameSnapshot, command: RollCommand): GameSnapshot {
  if (state.players.length === 0) {
    throw new Error('a turn roll needs a started game — the lobby has no players to roll');
  }
  const turn = state.turn;
  if (turn === null || turn.phase !== 'awaiting-roll') {
    throw new Error(
      turn === null
        ? 'no turn is active — a turn roll needs the US-F2.3 roll-off decision first'
        : `the turn of ${nameOf(state, turn.player)} is ${turn.phase} — a turn roll arrives only while awaiting-roll`,
    );
  }
  const playerId = command.playerId;
  if (playerId !== turn.player) {
    throw new Error(
      `it is ${nameOf(state, turn.player)}'s turn, not ${nameOf(state, playerId)}'s — turn rolls are the active seat's alone (NFR-5)`,
    );
  }
  const [dieA, dieB] = [dieFace(command.dice[0], 'first'), dieFace(command.dice[1], 'second')];
  const actor = state.players.find((p) => p.id === playerId);
  if (actor === undefined) {
    throw new Error(`${nameOf(state, playerId)} is not a seat in this game`);
  }
  if (actor.inJail) {
    throw new Error(
      `${actor.name} is in jail — jailed turn rolls land with US-F7 (jail turn rules)`,
    );
  }
  if (actor.bankrupt) {
    throw new Error(`${actor.name} is bankrupt — bankrupt turn rolls land with US-F11`);
  }
  const from = state.positions[playerId];
  if (from === undefined) {
    throw new Error(`corrupt state: ${actor.name} holds no token position (FR-M5 invariant)`);
  }

  const total = dieA + dieB;
  const dest = ((from + total) % 40) as SpaceId;
  const path: SpaceId[] = [];
  for (let space = from; ; space = ((space + 1) % 40) as SpaceId) {
    path.push(space as SpaceId);
    if (space === dest) break;
  }
  // Deterministic, monotonic, peer-identical event ids (NFR-3) — derived from
  // the pre-append log length and the acting seat index.
  const movement: GameSnapshot['lastMovement'] = {
    id: `mvt-roll-${state.log.length}-p${playerId}`,
    kind: 'roll',
    playerId,
    path,
    dice: [dieA, dieB],
  };
  const rollLog: LogEntry = {
    id: `roll-${state.log.length}-p${playerId}`,
    kind: 'roll',
    text: `${actor.name} rolled ${dieA} + ${dieB} = ${total}.`,
    players: [playerId],
  };

  return {
    ...state,
    positions: { ...state.positions, [playerId]: dest },
    lastMovement: movement,
    log: [...state.log, rollLog],
    turn: { player: (turn.player + 1) % state.players.length, phase: 'awaiting-roll', doublesRollAgain: false },
  };
}

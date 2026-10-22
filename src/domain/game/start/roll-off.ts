import { MIN_PLAYERS, MAX_PLAYERS } from '../../room/seats';
import type { PlayerId } from '../player';
import type { GameSnapshot, RollOffState } from '../game-snapshot';
import type { LogEntry } from '../log-entry';
import type { RollCommand } from '../commands';

/**
 * US-F2.3 — the opening roll-off reducer (FR-C2): every seated player rolls 2d6;
 * the unique highest total takes the first turn; players tied for the top total
 * re-roll while everyone else sits out (AC-1/AC-2). Doubles confer nothing here
 * — AC-2 re-rolls are for top ties only, and the derived first turn sets
 * `doublesRollAgain: false` (movement/turn game play is F3.x scope).
 *
 * Pure and deterministic (NFR-2/NFR-3): the dice arrive on the command, state is
 * never mutated and no RNG/Date/timers are touched. Relative to F12 (D26): a
 * stalled roll-off is an accepted v1 limitation — no recovery, re-prompt or seat
 * release is built; a nothing-happens re-roll is simply state-impossible (the
 * eligibility guards throw honestly).
 */

/** Validates both die faces; throws honestly on anything outside 1–6. */
function die(value: number, face: 'first' | 'second'): number {
  if (!Number.isInteger(value) || value < 1 || value > 6) {
    throw new Error(`invalid ${face} die face ${value}: a die shows an integer 1–6`);
  }
  return value;
}

/** Name of a seat for honest guard messages (fallback mirrors the view helper). */
function nameOf(state: GameSnapshot, id: PlayerId): string {
  return state.players.find((p) => p.id === id)?.name ?? `player ${id}`;
}

/**
 * Applies one roll-off `command` to `state` immutably. When all eligible seats
 * have rolled in the round, the totals are compared:
 * - unique top → the engine sets the first turn (`awaiting-roll`) and clears the
 *   roll-off, logging the decision (NFR-7 paraphrase);
 * - top tie → the roll-off advances to the next round with exactly the tied
 *   seats eligible (AC-2 — untied players never re-roll).
 *
 * @throws Error unless `state` is a started game with an active roll-off and
 * `command` is a fresh 2d6 pair from an eligible seat (untied seats and
 * duplicate rolls are rejected — no dedupe; stalled-posture scope is F12/D26).
 */
export function applyRollOffRoll(state: GameSnapshot, command: RollCommand): GameSnapshot {
  const rollOff = state.rollOff;
  if (state.players.length === 0) {
    throw new Error('a roll-off roll needs a started game — the lobby has no players to roll');
  }
  if (!rollOff) {
    throw new Error(
      'no roll-off is active — a roll was neither the opening roll-off nor a tie re-roll (the commanded roll lands with US-F3.1)',
    );
  }
  if (rollOff.round < 1 || rollOff.eligible.length < MIN_PLAYERS || rollOff.eligible.length > MAX_PLAYERS) {
    throw new Error(`corrupt roll-off round ${rollOff.round}: ${rollOff.eligible.length} eligible seats`);
  }
  const [dieA, dieB] = [die(command.dice[0], 'first'), die(command.dice[1], 'second')];
  const playerId = command.playerId;
  if (!rollOff.eligible.includes(playerId)) {
    throw new Error(
      rollOff.round === 1
        ? `${nameOf(state, playerId)} is not a seat in this game's roll-off`
        : `${nameOf(state, playerId)} did not tie for the top total — untied players do not re-roll (AC-2)`,
    );
  }
  if (rollOff.rolls[playerId] !== undefined) {
    throw new Error(`${nameOf(state, playerId)} already rolled this round — duplicate roll commands are rejected`);
  }

  const total = dieA + dieB;
  const rolls: RollOffState['rolls'] = { ...rollOff.rolls, [playerId]: [dieA, dieB] };
  const rollLog: LogEntry = {
    id: `rloff-r${rollOff.round}-p${playerId}`,
    kind: 'roll',
    text: `${nameOf(state, playerId)} rolled ${dieA} + ${dieB} = ${total} (opening roll-off)`,
    players: [playerId],
  };

  const allRolled = rollOff.eligible.every((seat) => rolls[seat] !== undefined);
  if (!allRolled) {
    return {
      ...state,
      rollOff: { ...rollOff, rolls },
      log: [...state.log, rollLog],
    };
  }

  let top = -1;
  for (const seat of rollOff.eligible) {
    const [a, b] = rolls[seat] as readonly [number, number];
    top = Math.max(top, a + b);
  }
  const tied = rollOff.eligible.filter((seat) => {
    const [a, b] = rolls[seat] as readonly [number, number];
    return a + b === top;
  });

  if (tied.length > 1) {
    // AC-2: only the top-tied seats roll again; the round counter marks the depth.
    const names = tied.map((seat) => nameOf(state, seat)).join(' and ');
    return {
      ...state,
      rollOff: { round: rollOff.round + 1, eligible: tied, rolls: {} },
      log: [
        ...state.log,
        rollLog,
        {
          id: `rloff-tie-r${rollOff.round}`,
          kind: 'roll',
          text: `${names} tied at the top with a ${total} — they roll again.`,
          players: tied,
        },
      ],
    };
  }

  const winner = tied[0];
  const winnerName = nameOf(state, winner);
  return {
    ...state,
    turn: { player: winner, phase: 'awaiting-roll', doublesRollAgain: false },
    rollOff: null, // decided: the strong turn starts (movement follows in F3.x)
    log: [
      ...state.log,
      rollLog,
      {
        id: `rloff-decision-r${rollOff.round}`,
        kind: 'setup',
        text:
          rollOff.round === 1
            ? `${winnerName} takes the first turn with the highest opening roll of ${total}.`
            : `${winnerName} wins the round-${rollOff.round} tie-break with a total of ${total} — first turn secured.`,
        players: [winner],
      },
    ],
  };
}

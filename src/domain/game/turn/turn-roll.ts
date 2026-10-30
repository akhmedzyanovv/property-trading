import type { SpaceId } from '../../board/space';
import type { LogEntry } from '../log-entry';
import type { GameSnapshot } from '../game-snapshot';
import type { PlayerId } from '../player';
import type { RollCommand } from '../commands';
import { dieFace } from '../roll-dice';
import { applyDirectJail } from '../jail/direct-jail';
import { applyGoSalary } from '../go-salary';
import { concludeLanding } from './conclude-landing';
import { resolveSpaceLanding } from './landing-resolution';

/**
 * US-F3.1 — the turn roll reducer (FR-D1/FR-B3): the active player rolls 2d6
 * and their token advances clockwise by the sum. Dice arrive on the command
 * (NFR-3/ADR-0001 "commands carry their own randomness") — replaying the same
 * command sequence derives the identical state, with no RNG/Date/timers
 * anywhere in the derive path.
 *
 * User-confirmed resolutions (2026-10-23):
 * - Doubles grant another roll (US-F3.2/FR-D2): a doubles roll concludes via
 *   `concludeLanding`'s doubles branch — the same seat stays `awaiting-roll`
 *   with `doublesRollAgain: true`; the extra roll is only granted after the
 *   landing space resolves (FR-D5, D9/D13 — see the plug-point doc there).
 * - Third consecutive doubles never move the token (US-F3.3/FR-D3, D18, D3):
 *   a doubles roll while `doublesCount >= 2` is intercepted before any
 *   destination/path computation — the standard roll entry is logged (D28:
 *   the roll happened, its movement did not), then the player is sent
 *   directly to Jail via the shared `applyDirectJail` (FR-I2: no GO salary
 *   for the jailing move — US-F3.4's boundary; that boundary must hold for
 *   `kind:'jail'` movements equally) and the turn rotates via
 *   `concludeLanding(state, false)`, which also resets the counter to 0 —
 *   the per-turn-sequence reset all subsequent turns inherit (AC-4).
 * - GO crossing/landing pays £200 salary via `applyGoSalary` (US-F3.4).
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
 * roll log entry, then concludes the landing via `concludeLanding` — a third
 * consecutive doubles never moves the token and jails the acting player
 * directly (US-F3.3/FR-D3, see the bullet below), a doubles roll keeps the
 * same player active (`awaiting-roll`, `doublesRollAgain`,
 * `doublesCount` +1; US-F3.2/FR-D2), any other roll rotates to the next seat
 * in order. No landing outcomes exist yet (buy/rent/auction/barrier are
 * F4/F5/F6/F3.5 scope), so every landing auto-resolves trivially today.
 * GO salary (F3.4) is applied to the movement by `applyGoSalary` before
 * `concludeLanding` runs.
 * `rollOff` stays `null`; every other interface field spreads unchanged.
 *
 * @throws Error unless `state` is a started game awaiting the active seat's
 * roll, the command belongs to that seat with fresh integer 1–6 faces, and the
 * acting player is neither jailed (F7) nor bankrupt (F11) with a recorded
 * position (corrupt state otherwise).
 */
export function applyTurnRoll(state: GameSnapshot, command: RollCommand): GameSnapshot {
  if (state.flow !== null) {
    throw new Error(
      `a turn roll is blocked while a resolution flow (${state.flow.kind}) is active (FR-D5)`,
    );
  }
  if (state.activeCard !== null) {
    throw new Error(
      `a turn roll is blocked while an active card (${state.activeCard.cardId}) is resolving (FR-D5)`,
    );
  }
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
  if (actor.bankrupt) {
    throw new Error(`${actor.name} is bankrupt — bankrupt turn rolls land with US-F11`);
  }
  const from = state.positions[playerId];
  if (from === undefined) {
    throw new Error(`corrupt state: ${actor.name} holds no token position (FR-M5 invariant)`);
  }

  const total = dieA + dieB;

  if (actor.inJail) {
    const rollLog: LogEntry = {
      id: `roll-${state.log.length}-p${playerId}`,
      kind: 'roll',
      payload: {
        kind: 'roll',
        event: 'turn-roll',
        context: 'turn',
        playerId,
        dice: [dieA, dieB],
        total,
      },
      players: [playerId],
    };

    // 1. Doubles rolled while in Jail -> release and move by this roll; turn concludes (no extra roll, FR-I3)
    if (dieA === dieB) {
      const dest = ((from + total) % 40) as SpaceId;
      const path: SpaceId[] = [];
      for (let space = from; ; space = ((space + 1) % 40) as SpaceId) {
        path.push(space as SpaceId);
        if (space === dest) break;
      }

      const movement: GameSnapshot['lastMovement'] = {
        id: `mvt-roll-${state.log.length}-p${playerId}`,
        kind: 'roll',
        playerId,
        path,
        dice: [dieA, dieB],
      };

      const stateAfterMove: GameSnapshot = {
        ...state,
        positions: { ...state.positions, [playerId]: dest },
        players: state.players.map((p) =>
          p.id === playerId ? { ...p, inJail: false, jailTurns: 0 } : p,
        ),
        lastMovement: movement,
        log: [...state.log, rollLog],
      };

      const stateWithSalary = applyGoSalary(stateAfterMove, movement, playerId);
      return resolveSpaceLanding(stateWithSalary, dest, false, total);
    }

    // 2. Non-doubles on Turns 1 and 2 (jailTurns < 2): no move, increment turn count, end turn
    const turnsSpent = actor.jailTurns ?? 0;
    if (turnsSpent < 2) {
      const stateWithUpdatedTurns: GameSnapshot = {
        ...state,
        players: state.players.map((p) =>
          p.id === playerId ? { ...p, jailTurns: turnsSpent + 1 } : p,
        ),
        log: [...state.log, rollLog],
      };
      return concludeLanding(stateWithUpdatedTurns, false);
    }

    // 3. Non-doubles on Turn 3 (turnsSpent >= 2): Auto-fine £50 and move by this 3rd roll (FR-I4)
    const dest = ((from + total) % 40) as SpaceId;
    const path: SpaceId[] = [];
    for (let space = from; ; space = ((space + 1) % 40) as SpaceId) {
      path.push(space as SpaceId);
      if (space === dest) break;
    }

    const movement: GameSnapshot['lastMovement'] = {
      id: `mvt-roll-${state.log.length}-p${playerId}`,
      kind: 'roll',
      playerId,
      path,
      dice: [dieA, dieB],
    };

    if (actor.cash >= 50) {
      const fineLog: LogEntry = {
        id: `jail-${state.log.length}-p${playerId}`,
        kind: 'jail',
        payload: {
          kind: 'jail',
          event: 'fine',
          playerId,
          amount: 50,
        },
        players: [playerId],
      };

      const stateAfterFineAndMove: GameSnapshot = {
        ...state,
        positions: { ...state.positions, [playerId]: dest },
        players: state.players.map((p) =>
          p.id === playerId ? { ...p, cash: p.cash - 50, inJail: false, jailTurns: 0 } : p,
        ),
        lastMovement: movement,
        log: [...state.log, rollLog, fineLog],
      };

      const stateWithSalary = applyGoSalary(stateAfterFineAndMove, movement, playerId);
      return resolveSpaceLanding(stateWithSalary, dest, false, total);
    }

    // Cash < 50: Auto fine escalates to debt resolution (D13)
    const debtLog: LogEntry = {
      id: `debt-${state.log.length}-p${playerId}`,
      kind: 'debt',
      blocking: true,
      payload: {
        kind: 'debt',
        event: 'pending',
        debtorId: playerId,
        creditorId: 'bank',
        amount: 50,
      },
      players: [playerId],
    };

    const stateAfterMoveToDebt: GameSnapshot = {
      ...state,
      positions: { ...state.positions, [playerId]: dest },
      players: state.players.map((p) =>
        p.id === playerId ? { ...p, inJail: false, jailTurns: 0 } : p,
      ),
      lastMovement: movement,
      flow: {
        kind: 'debt-resolution',
        debtor: playerId,
        creditor: 'bank',
        amount: 50,
        rolledDoubles: false,
        spaceId: dest,
        // D36 (US-F7.5): the token has moved and the player is released — the
        // destination landing resolves only after this fine debt settles.
        resumeLanding: { spaceId: dest, diceTotal: total },
      },
      log: [...state.log, rollLog, debtLog],
    };

    return applyGoSalary(stateAfterMoveToDebt, movement, playerId);
  }

  /**
   * US-F3.3/FR-D3 — the third consecutive doubles never moves the token. The
   * roll is still logged verbatim (D28: the roll happened, its movement did
   * not), then `applyDirectJail` sends the player straight to the Jail corner
   * (FR-I2: no GO salary for the jailing move — the US-F3.4 boundary holds for
   * every `kind:'jail'` movement; D18: one direct slide, no walk). The turn
   * rotates through the same `concludeLanding` path a non-doubles landing
   * uses — which resets `doublesCount` to 0, so the per-turn-sequence counter
   * cannot leak into any subsequent turn (AC-4).
   */
  if (dieA === dieB && turn.doublesCount >= 2) {
    const rollLog: LogEntry = {
      id: `roll-${state.log.length}-p${playerId}`,
      kind: 'roll',
      payload: {
        kind: 'roll',
        event: 'turn-roll',
        context: 'turn',
        playerId,
        dice: [dieA, dieB],
        total,
      },
      players: [playerId],
    };
    const jailing = applyDirectJail(
      { ...state, log: [...state.log, rollLog] },
      playerId,
      [dieA, dieB],
    );
    return concludeLanding(jailing, false);
  }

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
    payload: {
      kind: 'roll',
      event: 'turn-roll',
      context: 'turn',
      playerId,
      dice: [dieA, dieB],
      total,
    },
    players: [playerId],
  };

  // Append movement + log first, then apply GO salary (US-F3.4), then the
  // landing tail (US-F3.2): `concludeLanding` owns the doubles/rotation
  // decision and is the F3.5/F4/F6/F11 plug point.
  const stateAfterAppend: GameSnapshot = {
    ...state,
    positions: { ...state.positions, [playerId]: dest },
    lastMovement: movement,
    log: [...state.log, rollLog],
  };
  const stateWithSalary = applyGoSalary(stateAfterAppend, movement, playerId);
  return resolveSpaceLanding(stateWithSalary, dest, dieA === dieB, total);
}
